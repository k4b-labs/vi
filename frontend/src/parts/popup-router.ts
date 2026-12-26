// Sdílený díl: rozcestník popupů (23. 11. 2026). Hlídá adresu stránky: když končí #nazev,
// otevře popup s tou adresou, když ji ztratí, zavře ho. Popup se hledá:
//  1. mezi kartami Vi – Popup na právě zobrazené stránce dashboardu (registerPopup),
//  2. v celé konfiguraci dashboardu (lovelace/config) – takže tlačítko na stránce Obývák otevře popup
//     nadefinovaný na stránce Kuchyň, i když se ta stránka nevykresluje,
//  3. v ostatních panelech (koment O258).
import type { TextStyle } from "../core/text-styles";
import { navigateToPopup, normalizeHash, runHaAction, type HaAction } from "../core/actions";
import type { HomeAssistant } from "../core/types";
import { closePopup, currentHass, isPopupOpen, onSharedHass, openPopup, openPopupIds } from "./popup";

export const POPUP_CARD = "vi-popup-card";

export interface PopupDef {
  hash?: string;
  /** Název panelu, na kterém popup je (jen ve výběru adresy, u jiného než otevřeného panelu). */
  board?: string;
  name?: string;
  icon?: string;
  cards?: Record<string, unknown>[];
  width?: string | number;
  close_outside?: boolean;
  auto_close?: number;
  /** Zavřít po jakémkoli ťuknutí do karet v popupu. */
  close_on_action?: boolean;
  /** Akce při otevření a zavření (stejný zápis jako tap_action). */
  open_action?: HaAction;
  close_action?: HaAction;
  /** Otevřít, když entita přejde do stavu (výchozí "on"); trigger_close = zavřít, když ho opustí. */
  trigger_entity?: string;
  trigger_state?: string;
  trigger_close?: boolean;
  /** Vzhled okna: tokeny, vlastní CSS, zobrazení a písmo názvu. */
  style?: Record<string, unknown>;
  css?: string;
  show_name?: boolean;
  fonts?: { name?: TextStyle };
}

const registry = new Map<string, PopupDef>();

export function registerPopup(def: PopupDef): void {
  registry.set(normalizeHash(def.hash), def);
}

export function unregisterPopup(def: PopupDef): void {
  const h = normalizeHash(def.hash);
  if (registry.get(h) === def) registry.delete(h);
}

export const popupId = (hash: string): string => `hash:${hash}`;

/** Najde kartu Popup s danou adresou kdekoli v konfiguraci (stránky, sekce, vnořené skupiny). */
export function findPopupDef(config: unknown, hash: string): PopupDef | undefined {
  const seen = new Set<unknown>();
  const walk = (o: unknown): PopupDef | undefined => {
    if (!o || typeof o !== "object" || seen.has(o)) return undefined;
    seen.add(o);
    if (Array.isArray(o)) {
      for (const x of o) {
        const r = walk(x);
        if (r) return r;
      }
      return undefined;
    }
    const rec = o as Record<string, unknown>;
    if (String(rec.type ?? "").replace(/^custom:/, "") === POPUP_CARD && normalizeHash(rec.hash) === hash) return rec as PopupDef;
    for (const v of Object.values(rec)) {
      const r = walk(v);
      if (r) return r;
    }
    return undefined;
  };
  return walk(config);
}

/** Adresa dashboardu z cesty (/dashboard-zk/0 → dashboard-zk; výchozí /lovelace → null). */
export function dashboardPath(pathname: string): string | null {
  const first = pathname.split("/").filter(Boolean)[0] ?? "";
  return !first || first === "lovelace" ? null : first;
}

/** Všechny karty Popup v konfiguraci (pro výběr adresy v editoru). */
export function collectPopupDefs(config: unknown): PopupDef[] {
  const out: PopupDef[] = [];
  const seen = new Set<unknown>();
  const walk = (o: unknown): void => {
    if (!o || typeof o !== "object" || seen.has(o)) return;
    seen.add(o);
    if (Array.isArray(o)) return o.forEach(walk);
    const rec = o as Record<string, unknown>;
    if (String(rec.type ?? "").replace(/^custom:/, "") === POPUP_CARD) out.push(rec as PopupDef);
    Object.values(rec).forEach(walk);
  };
  walk(config);
  return out;
}

/** Popupy celého dashboardu a karty Popup na této stránce, bez opakování adres. */
export async function listPopups(hass?: HomeAssistant): Promise<PopupDef[]> {
  const all = [...registry.values(), ...collectPopupDefs(await dashboardConfig(hass))];
  const byHash = new Map<string, PopupDef>();
  for (const d of all) {
    const h = normalizeHash(d.hash);
    if (!byHash.has(h)) byHash.set(h, { ...d, hash: h });
  }
  return [...byHash.values()].sort((x, y) => String(x.hash).localeCompare(String(y.hash)));
}

interface Board {
  url_path: string | null;
  title?: string;
}

/** Ostatní panely, které smí uživatel vidět (bez právě otevřeného). */
async function otherBoards(hass: HomeAssistant): Promise<Board[]> {
  const here = dashboardPath(location.pathname);
  const list = (await hass.callWS!({ type: "lovelace/dashboards/list" }).catch(() => [])) as { url_path?: string; title?: string; require_admin?: boolean }[];
  const boards: Board[] = [{ url_path: null }];
  for (const d of Array.isArray(list) ? list : []) if (d?.url_path && (!d.require_admin || hass.user?.is_admin)) boards.push({ url_path: d.url_path, title: d.title });
  return boards.filter((b) => b.url_path !== here && !(b.url_path === "lovelace" && here === null));
}

/** Popupy z ostatních panelů (koment O258); při stejné adrese platí první. */
async function popupsElsewhere(hass?: HomeAssistant): Promise<PopupDef[]> {
  if (!hass?.callWS) return [];
  const boards = await otherBoards(hass);
  const configs = await Promise.all(boards.map((b) => boardConfig(hass, b.url_path)));
  return configs.flatMap((c, i) => collectPopupDefs(c).map((d) => ({ ...d, board: boards[i].title ?? boards[i].url_path ?? "Home Assistant" })));
}

/** Výběr adresy v editoru: popupy tohoto panelu a za nimi popupy z ostatních panelů. */
export async function listAllPopups(hass?: HomeAssistant): Promise<PopupDef[]> {
  const here = await listPopups(hass);
  const seen = new Set(here.map((d) => String(d.hash)));
  const rest: PopupDef[] = [];
  for (const d of await popupsElsewhere(hass)) {
    const hash = normalizeHash(d.hash);
    if (!hash || seen.has(hash)) continue;
    seen.add(hash);
    rest.push({ ...d, hash });
  }
  return [...here, ...rest];
}

const cache = new Map<string, { at: number; config: Promise<unknown> }>();

/** Zahodí uloženou konfiguraci dashboardu: příští čtení ji načte znovu (např. po odebrání karty). */
export function invalidateDashboardConfig(): void {
  cache.clear();
}

export async function dashboardConfig(given?: HomeAssistant): Promise<unknown> {
  const hass = given ?? currentHass();
  if (!hass?.callWS) return undefined;
  return boardConfig(hass, dashboardPath(location.pathname));
}

async function boardConfig(hass: HomeAssistant, url: string | null): Promise<unknown> {
  const key = url ?? "";
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 30_000) return hit.config;
  const config = hass.callWS!({ type: "lovelace/config", url_path: url }).catch(() => undefined);
  cache.set(key, { at: Date.now(), config });
  return config;
}

/** Adresa popupu z adresy stránky; chybně zapsané % nesmí vyhodit výjimku. */
function currentHash(): string {
  const raw = location.hash;
  if (raw.length < 2) return "";
  try {
    return normalizeHash(decodeURIComponent(raw));
  } catch {
    return normalizeHash(raw);
  }
}

let started = false;
let firstCheck = true;

/** Po zavření okna odebrat adresu popupu (zpět, když ji přidala akce; jinak jen nahradit). */
function clearHash(hash: string, byNavigation: boolean): void {
  if (currentHash() !== hash) return;
  if (byNavigation) {
    history.back();
    return;
  }
  history.replaceState(history.state, "", location.pathname + location.search);
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: true } }));
}

/** Akce popupu (při otevření, při zavření); cíl je celé HA, potvrzení jen když ho akce má nastavené. */
function runDefAction(a: HaAction | undefined, def: PopupDef): void {
  if (!a) return;
  const hass = currentHass();
  void runHaAction(a, {
    el: (document.querySelector("home-assistant") as HTMLElement | null) ?? document.body,
    hass,
    name: def.name ?? String(def.hash),
    confirmText: def.name ?? String(def.hash),
    actionLabel: (x) => x,
    // Akce s nastaveným potvrzením se zeptá (okno prohlížeče: popup nemá hostitele pro vlastní dialog).
    ask: async (text) => window.confirm(text),
    call: (d, s, data) => hass?.callService?.(d, s, data) ?? Promise.resolve(),
  }).catch(() => undefined);
}

/** Otevře popup podle definice (z karty na stránce, nebo nalezené v dashboardu). */
export function showPopupDef(def: PopupDef, opts: { byNavigation?: boolean; preview?: boolean } = {}): void {
  const hash = normalizeHash(def.hash);
  openPopup({
    id: popupId(hash),
    title: def.name,
    icon: def.icon,
    cards: Array.isArray(def.cards) ? def.cards : [],
    width: def.width !== undefined ? String(def.width) : undefined,
    closeOutside: def.close_outside !== false,
    autoClose: def.auto_close,
    closeOnAction: def.close_on_action === true,
    style: def.style,
    css: def.css,
    showTitle: def.show_name !== false,
    titleFont: def.fonts?.name,
    // Náhled z editoru: adresa se nemění, Zpět zavře jen okno; akce popupu se v náhledu nespouští.
    history: opts.preview === true,
    onOpened: opts.preview ? undefined : () => runDefAction(def.open_action, def),
    onClosed: opts.preview
      ? undefined
      : () => {
          runDefAction(def.close_action, def);
          clearHash(hash, opts.byNavigation === true);
        },
  });
}

async function check(): Promise<void> {
  const hash = currentHash();
  const byNavigation = !firstCheck;
  firstCheck = false;
  // Zavřít popupy z adresy, která už neplatí.
  for (const id of openPopupIds()) if (id.startsWith("hash:") && id !== popupId(hash)) closePopup(id);
  if (!hash || isPopupOpen(popupId(hash))) return;
  const def =
    registry.get(hash) ??
    findPopupDef(await dashboardConfig(), hash) ??
    (await popupsElsewhere(currentHass())).find((d) => normalizeHash(d.hash) === hash);
  if (!def || currentHash() !== hash || isPopupOpen(popupId(hash))) return;
  showPopupDef(def, { byNavigation });
}

// ---------- otevření podle stavu entity (např. zvonek) ----------
const lastTrigger = new Map<string, string | undefined>();
let triggerDefs: { at: number; defs: Promise<PopupDef[]> } | undefined;

/** Při každém novém hass: přechod entity do stavu otevře popup, odchod z něj (trigger_close) zavře. */
export async function checkTriggers(hass: HomeAssistant): Promise<void> {
  if (!triggerDefs || Date.now() - triggerDefs.at > 10_000) triggerDefs = { at: Date.now(), defs: listPopups(hass).catch(() => []) };
  const defs = await triggerDefs.defs;
  for (const def of defs) {
    if (!def.trigger_entity) continue;
    const hash = normalizeHash(def.hash);
    const key = `${hash}|${def.trigger_entity}`;
    const now = hass.states?.[def.trigger_entity]?.state;
    const had = lastTrigger.has(key);
    const prev = lastTrigger.get(key);
    lastTrigger.set(key, now);
    // První pohled jen zapamatuje stav (po načtení stránky se popup sám neotevře).
    if (!had || now === prev) continue;
    const want = now === (def.trigger_state ?? "on");
    if (want && !isPopupOpen(popupId(hash))) navigateToPopup(hash);
    else if (!want && def.trigger_close && isPopupOpen(popupId(hash))) closePopup(popupId(hash));
  }
}

/** Spustí rozcestník (jednou za načtení Vi). */
export function startPopupRouter(): void {
  if (started) return;
  started = true;
  const run = () => void check();
  window.addEventListener("location-changed", run);
  window.addEventListener("popstate", run);
  window.addEventListener("hashchange", run);
  onSharedHass((hass) => void checkTriggers(hass));
  // Odkaz s #nazev při načtení: počkat na karty a hass.
  window.setTimeout(run, 1500);
}

/** Jen pro testy. */
export function _resetPopupRouter(): void {
  registry.clear();
  cache.clear();
  lastTrigger.clear();
  triggerDefs = undefined;
  firstCheck = true;
}

export const _check = check;
