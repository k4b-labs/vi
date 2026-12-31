// Karta Kamera (vi-camera-card, 7. 12. 2026, průzkum docs/vyzkum/kamera.md). Entita camera. Postavená na kartě
// Režim (dědí, nic se nekopíruje): záhlaví, štítky, Další hodnoty, předvolby (přepínače pod obrazem – světlo,
// brána), ťuknutí a podržení, potvrzení, podoby. Nové: obraz kamery (sdílený díl parts/camera-view.ts) –
// snímek obnovovaný po 10 s jen na viditelné kartě, volitelně živý obraz (HLS / MJPEG); ťuknutí na obraz =
// okno s velkým živým obrazem (Vi Popup), v okně celá obrazovka; PTZ šipky přes obraz (`ptz:`, akce HA);
// čidlo pohybu = štítek a obrys obrazu. Zjednodušená a minimalistická podoba: náhled snímku místo ikony.
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { ViModeCard, type CardPart, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import type { HaAction } from "../core/actions";
import type { ActionItem } from "../core/entity-actions";
import type { StatusChip } from "../parts/status-chips";
import { autoColumns, textPx, withWidth, type CardWidth, type EntityStatus } from "../core/card-base";
import { press } from "../parts/press";
import { closePopup, isPopupOpen, onSharedHass, openPopup } from "../parts/popup";
import { dashboardConfig, invalidateDashboardConfig } from "../parts/popup-router";
import { inHours, type ConfirmHours } from "../parts/confirm";
import { relTime } from "../core/value-items";
import { type CameraItem, cameraGridStyles, cameraItems, placedCameras, renderCameraGrid, type CameraGridLayout } from "../parts/camera-grid";
import { type EventCat, DETECT_ICONS, cameraSensors, frigateOf, loadDetections, recordingsRoot, withLive, type Detection } from "../parts/camera-events";
import { CAMERA_RECORDINGS, ViCameraRecordings } from "../parts/camera-recordings";
import { CAMERA_TIMELINE, SEGMENT, ViCameraTimeline, type TimelineCam, type TimelinePlay } from "../parts/camera-timeline";
import { protectVideoUrl } from "../parts/camera-events";
import { define } from "../core/define";
import { startVideo, unlockVideo } from "../core/video-start";
import { CAMERA_VIEW, ViCameraView, snapshotUrl, type CameraStream } from "../parts/camera-view";
import { overlayStyles, presetsOnImageStyles, thumbStyles } from "../parts/overlay-styles";
import { CAMERA_BAR_PATHS, cameraBarStyles, downloadSnapshot, renderCameraBar, toggleFullscreen } from "../parts/camera-bar";
import { tv } from "../tokens/tokens";

export const CAMERA_CARD_TYPE = "vi-camera-card";
export const CAMERA_CARD_EDITOR = "vi-camera-card-editor";
export const CAMERA_DOMAINS = ["camera"];

export const PTZ_KEYS = ["up", "down", "left", "right", "zoom_in", "zoom_out", "home"] as const;
export type PtzKey = (typeof PTZ_KEYS)[number];
/** Tvary šipek PTZ (kreslené, nezávisí na ikonách HA): cesty v rámečku 24 × 24. */
const PTZ_PATHS: Record<PtzKey, string> = {
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  left: "M15 6l-6 6 6 6",
  right: "M9 6l6 6-6 6",
  zoom_in: "M12 5v14M5 12h14",
  zoom_out: "M5 12h14",
  home: "M4 11l8-6 8 6M7 10v9h10v-9",
};

export interface CameraCardConfig extends ModeCardConfig {
  /** Obraz na kartě: auto = snímek obnovovaný po `refresh` s (výchozí), live = živý obraz. */
  camera_view?: "auto" | "live";
  /** Obnovení snímku v sekundách (výchozí 10). */
  refresh?: number;
  /** Živý obraz: automaticky (HLS, když jde, jinak MJPEG), nebo vždy MJPEG. */
  stream?: CameraStream;
  /** Poměr stran obrazu: 16:9 (výchozí), 4:3, 1:1, auto = podle kamery. */
  aspect_ratio?: string;
  /** Vyplnit (ořízne okraje, výchozí), nebo celý obraz. */
  fit?: "cover" | "contain";
  /** Čidlo pohybu / osoby (binary_sensor): štítek Pohyb a obrys obrazu. */
  motion_entity?: string;
  /** PTZ: akce HA pro šipky, přiblížení a výchozí polohu. */
  ptz?: Partial<Record<PtzKey, HaAction>>;
  /** Kde ukázat PTZ: v okně s živým obrazem (výchozí), i na kartě, nebo nikde. */
  ptz_show?: "popup" | "card" | "off";
  /** Karta v okně s živým obrazem (nastaví karta sama): ťuknutí na obraz = celá obrazovka. */
  in_popup?: boolean;
  texts?: ModeCardConfig["texts"] & { badge?: boolean };
  elements?: ModeCardConfig["elements"] & { image?: boolean; camera_power?: boolean; recordings?: boolean; detections?: boolean; hover_bar?: boolean; timeline_filter?: boolean; timeline_legend?: boolean };
  /** Návrh 39, bod 1: víc kamer v mřížce (snímky); ťuknutí zvětší kameru přes kartu / celá obrazovka / okno. */
  cameras?: (string | CameraItem)[];
  grid?: CameraGridLayout;
  grid_tap?: "expand" | "fullscreen" | "popup";
  /** Bod 2: čidla detekcí (osoba, auto, zvíře…) – řádky Poslední detekce pod obrazem. */
  detections?: (string | { entity: string; name?: string })[];
  detections_count?: number;
  /** Bod 3: tlačítko Záznamy (Média HA); vlastní cesta v Médiích. */
  recordings_root?: string;
  /** Bod 4: při detekci otevřít okno s živým obrazem na každé stránce dashboardu. */
  detect_popup?: true | (ConfirmHours & { entities?: string[]; close_after?: number });
  /** Bod 5: přepínače pod obrazem, nebo na obraze. */
  presets_place?: "below" | "overlay";
  /** Bod 6: záhlaví nad obrazem, nebo malým písmem přes spodek obrazu. */
  header_place?: "above" | "overlay";
  /** Bod 7: náhled v minimalistické podobě čtvereček, nebo široký 16 : 9. */
  thumb?: "square" | "wide";
  /** Bod 9: tlačítko zvuku v okně s živým obrazem (výchozí ano). */
  sound?: boolean;
  /** Koment O108: Záznamy jako tlačítko (okno), nebo časová osa pod obrazem (UniFi Protect). */
  recordings_view?: "button" | "timeline";
  /** Koment O109: časová osa u víc kamer – přepínač kamer, nebo osy pod sebou. */
  timeline_cameras?: "switch" | "stack";
  /** Filtr událostí osy: řada přes celou šířku (výchozí), nebo kolotoč (koment O122). */
  timeline_filter_layout?: "row" | "wheel";
  /** Druhy ve filtru (person, car, animal, package, ring, audio, motion); bez toho vše, co kamery umí (koment O127). */
  timeline_filters?: EventCat[];
}

/** Čidla detekcí z konfigurace. */
export function detectionIds(c: Pick<CameraCardConfig, "detections"> | undefined): string[] {
  return Array.isArray(c?.detections) ? c!.detections.map((x) => (typeof x === "string" ? x : x?.entity)).filter((x): x is string => typeof x === "string" && !!x) : [];
}

/** Čidla, která otevřou okno po detekci: vlastní, jinak čidla detekcí, jinak čidlo pohybu. */
export function detectPopupIds(c: CameraCardConfig | undefined): string[] {
  if (!c?.detect_popup) return [];
  const q = typeof c.detect_popup === "object" ? c.detect_popup : {};
  const own = Array.isArray(q.entities) ? q.entities.filter(Boolean) : [];
  return own.length ? own : detectionIds(c).length ? detectionIds(c) : c.motion_entity ? [c.motion_entity] : [];
}

/** Konfigurace karty v okně s živým obrazem (ťuknutí, okno po detekci, Zabezpečení, Zámek). */
export function liveCardConfig(c: CameraCardConfig, entity = c.entity): Record<string, unknown> {
  const same = entity === c.entity;
  // PTZ a přepínače pro každou kameru v mřížce: vlastní u kamery mají přednost, hlavní kamera má ty z karty.
  const item = cameraItems(c.cameras).find((x) => x.entity === entity);
  const ptz = item?.ptz && Object.keys(item.ptz).length ? (item.ptz as CameraCardConfig["ptz"]) : same ? c.ptz : undefined;
  const presets = Array.isArray(item?.presets) && item.presets.length ? item.presets : same && Array.isArray(c.presets) ? c.presets : undefined;
  return {
    type: `custom:vi-camera-card`,
    entity,
    ...(same && c.name ? { name: c.name } : {}),
    camera_view: "live",
    in_popup: true,
    ...(c.stream ? { stream: c.stream } : {}),
    ...(c.fit ? { fit: c.fit } : {}),
    aspect_ratio: c.aspect_ratio ?? "auto",
    ...(same && c.motion_entity ? { motion_entity: c.motion_entity } : {}),
    ...(ptz ? { ptz, ptz_show: c.ptz_show === "off" ? "off" : "card" } : {}),
    ...(presets ? { presets, presets_layout: c.presets_layout, presets_width: c.presets_width } : {}),
    ...(same && c.detections ? { detections: c.detections, detections_count: c.detections_count } : {}),
    ...(c.sound === false ? { sound: false } : {}),
    texts: { name: false, subtitle: false },
  };
}

// ---------- Bod 4: okno po detekci (na každé stránce dashboardu) ----------
/** Karty Kamera s detect_popup: z karet na stránce (registerDetect) a z celé konfigurace dashboardu. */
const detectCards = new Map<string, CameraCardConfig>();
/** Pořadí vypnutí a načtení dashboardu: starší načítání vypnuté hlídání nevrátí. */
const detectOff = new Map<string, number>();
/** Připojené karty s hlídáním; každá vlastní pouze svou registraci. */
const detectOwner = new Map<object, CameraCardConfig>();
const detectPrev = new Map<string, string | undefined>();
const detectQuiet = new Map<string, number>();
/** Naposledy známá konfigurace kamery: otevřené okno se zavře po klidu i když kartu už nikdo nezná (odpojená, mimo dashboard). */
const detectKnown = new Map<string, CameraCardConfig>();
let detectStarted = false;
let detectRevision = 0;
let detectDash: { at: number; seq: number; list: Promise<CameraCardConfig[]> } | undefined;

function walkCameraCards(o: unknown, out: CameraCardConfig[], seen = new Set<unknown>()): CameraCardConfig[] {
  if (!o || typeof o !== "object" || seen.has(o)) return out;
  seen.add(o);
  if (Array.isArray(o)) {
    o.forEach((x) => walkCameraCards(x, out, seen));
    return out;
  }
  const r = o as Record<string, unknown>;
  if (String(r.type ?? "").replace(/^custom:/, "") === "vi-camera-card" && r.detect_popup && !r.in_popup) out.push(r as CameraCardConfig);
  Object.values(r).forEach((v) => walkCameraCards(v, out, seen));
  return out;
}

const detectTimers = new Map<string, number>();
let detectHass: HomeAssistant | undefined;

let detectRun = 0;

async function checkDetect(hass: HomeAssistant): Promise<void> {
  detectHass = hass;
  const run = ++detectRun;
  if (!detectDash || Date.now() - detectDash.at > 15_000) {
    detectDash = {
      at: Date.now(),
      seq: ++detectRevision,
      list: dashboardConfig(hass).then((cfg) => walkCameraCards(cfg, [])).catch(() => []),
    };
  }
  const dash = detectDash;
  const fromDash = await dash.list;
  const stale = run !== detectRun;

  // Jen tyto kamery jsou stále známé kartě nebo aktuálně použitému dashboardu.
  const live = new Map<string, CameraCardConfig>(detectCards);
  for (const c of detectOwner.values()) if (c.entity) live.set(c.entity, c);
  for (const c of fromDash) {
    if (c.entity && !live.has(c.entity) && !((detectOff.get(c.entity) ?? -1) >= dash.seq)) {
      live.set(c.entity, c);
    }
  }

  const all = new Map(live);
  if (!stale) {
    for (const [cam, c] of live) detectKnown.set(cam, c);
    // Neznámou kameru zpracovat pouze kvůli jejímu dosud otevřenému oknu.
    for (const [cam, c] of detectKnown) {
      if (!live.has(cam) && !detectOff.has(cam) && isPopupOpen(`vi-camera-detect-${cam}`)) {
        all.set(cam, c);
      }
    }
  }

  for (const [cam, c] of all) {
    const ids = detectPopupIds(c);
    const id = `vi-camera-detect-${cam}`;
    let anyOn = false;
    let rising = false;

    for (const e of ids) {
      const now = hass.states?.[e]?.state;
      const key = `${cam}|${e}`;
      const had = detectPrev.has(key);
      const prev = detectPrev.get(key);

      if (stale) {
        // Odpověď z již zneplatněného načtení nesmí obnovit odstraněné stavy.
        if (dash === detectDash && !had) detectPrev.set(key, now);
        continue;
      }

      detectPrev.set(key, now);
      const on = ["on", "detected"].includes(String(now));
      if (on) anyOn = true;
      if (had && on && !["on", "detected"].includes(String(prev))) rising = true;
    }

    if (stale) continue;
    const q = typeof c.detect_popup === "object" ? c.detect_popup : {};
    const timeOk = !(q.from && q.to) || inHours(q);
    if (rising && timeOk && !isPopupOpen(id) && !isPopupOpen(`vi-camera-${cam}`)) {
      openPopup({
        id,
        title: String(c.name ?? hass.states?.[cam]?.attributes?.friendly_name ?? cam),
        icon: "mdi:cctv",
        hass,
        width: "min(960px, 96vw)",
        cards: [liveCardConfig(c)],
      });
    }

    if (anyOn || !isPopupOpen(id)) {
      detectQuiet.delete(id);
      window.clearTimeout(detectTimers.get(id));
      detectTimers.delete(id);
    } else {
      const since = detectQuiet.get(id) ?? Date.now();
      detectQuiet.set(id, since);
      const after = Math.max(5, Number(q.close_after) || 30) * 1000;
      if (Date.now() - since >= after) {
        closePopup(id);
        detectQuiet.delete(id);
      } else {
        window.clearTimeout(detectTimers.get(id));
        detectTimers.set(id, window.setTimeout(() => {
          detectTimers.delete(id);
          void checkDetect(detectHass ?? hass);
        }, after - (Date.now() - since) + 50));
      }
    }
  }

  if (!stale) {
    for (const key of [...detectPrev.keys()]) {
      if (!live.has(key.split("|")[0])) detectPrev.delete(key);
    }
    for (const cam of [...detectKnown.keys()]) {
      if (!live.has(cam) && !isPopupOpen(`vi-camera-detect-${cam}`)) {
        detectKnown.delete(cam);
      }
    }
  }
}

function registerDetect(c: CameraCardConfig, owner?: object): void {
  if (owner) {
    const before = detectOwner.get(owner);
    detectOwner.delete(owner);
    if (before?.entity && before.detect_popup && (before.entity !== c.entity || !c.detect_popup || c.in_popup) && ![...detectOwner.values()].some((x) => x.entity === before.entity)) {
      // Změna konfigurace vypne staré hlídání; pouhé odpojení karty nikoli (kamera může být na jiné stránce).
      detectOff.set(before.entity, ++detectRevision);
      const id = `vi-camera-detect-${before.entity}`;
      window.clearTimeout(detectTimers.get(id));
      detectTimers.delete(id);
      detectQuiet.delete(id);
    }
    if (!c.entity || c.in_popup || !c.detect_popup) return;
    detectOwner.set(owner, c);
    detectOff.delete(c.entity);
    return;
  }
  if (!c.entity || c.in_popup) return;
  if (!c.detect_popup) {
    // Volání bez vlastníka zůstává výslovným vypnutím (používají ho také stávající testy).
    for (const [key, value] of detectOwner) if (value.entity === c.entity) detectOwner.delete(key);
    detectCards.delete(c.entity);
    detectOff.set(c.entity, ++detectRevision);
    // Vypnuté hlídání zruší i už naplánované zavření okna.
    const id = `vi-camera-detect-${c.entity}`;
    window.clearTimeout(detectTimers.get(id));
    detectTimers.delete(id);
    detectQuiet.delete(id);
    return;
  }
  detectOff.delete(c.entity);
  detectCards.set(c.entity, c);
}

function unregisterDetect(owner: object): void {
  if (!detectOwner.delete(owner)) return;
  // Odpojená karta mohla být odebrána z konfigurace: dashboard se načte znovu a rozběhnutá kontrola už nic neotevře.
  detectDash = undefined;
  invalidateDashboardConfig();
  ++detectRun;
}

/** Hlídání detekcí běží od načtení Vi (okno se otevře na každé stránce dashboardu). */
function startDetect(): void {
  if (detectStarted) return;
  detectStarted = true;
  onSharedHass((h) => void checkDetect(h));
}
startDetect();

/** Jen pro testy. */
export const _checkDetect = checkDetect;
export const _detectTimerCount = (): number => detectTimers.size;
export const _registerDetect = registerDetect;
export function _resetDetect(): void {
  for (const t of detectTimers.values()) window.clearTimeout(t);
  detectTimers.clear();
  detectCards.clear();
  detectOff.clear();
  detectOwner.clear();
  detectPrev.clear();
  detectQuiet.clear();
  detectKnown.clear();
  detectDash = undefined;
  ++detectRun;
}

/** Je v Médiích HA zdroj záznamů? (jednou za načtení stránky) */
let recRoot: Promise<string | undefined> | undefined;

/** PTZ akce, které mají nastavenou akci (pořadí PTZ_KEYS). */
export function ptzKeys(c: Pick<CameraCardConfig, "ptz"> | undefined): PtzKey[] {
  const p = c?.ptz && typeof c.ptz === "object" ? c.ptz : {};
  return PTZ_KEYS.filter((k) => {
    const a = p[k];
    return !!a && typeof a === "object" && a.action !== "none";
  });
}

/** Nejmenší šířka: minimalistická čtvrtina, zjednodušená třetina, jinak polovina (obraz musí být čitelný). */
export function cameraMinWidth(c: Pick<CameraCardConfig, "layout"> | undefined): CardWidth {
  return c?.layout === "minimal" ? "quarter" : c?.layout === "compact" ? "third" : "half";
}

export class ViCameraCard extends ViModeCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(CAMERA_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    return { entity: Object.keys(hass?.states ?? {}).find((id) => id.startsWith("camera.")) ?? "" };
  }

  setConfig(config: CameraCardConfig): void {
    define(CAMERA_VIEW, ViCameraView);
    const c = (config && typeof config === "object" ? config : {}) as CameraCardConfig;
    // Kamera nemá kruhový ovladač, posuvník ani vypínač; přepínače pod obrazem ve výchozím stavu v jedné řadě.
    define(CAMERA_RECORDINGS, ViCameraRecordings);
    if (c.recordings_view === "timeline") define(CAMERA_TIMELINE, ViCameraTimeline);
    const cams = cameraItems(c.cameras);
    super.setConfig({
      ...c,
      // Mřížka bez vlastní kamery: záhlaví podle první kamery (stav), název „Kamery“.
      entity: c.entity || (cams.length ? cams[0].entity : c.entity),
      dial_entity: undefined,
      slider_entity: undefined,
      presets_layout: c.presets_layout ?? "inline",
      // Vypínač kamery jen po zapnutí v Rozložení (bod 8).
      elements: { ...(c.elements ?? {}), power_button: c.elements?.camera_power === true },
    } as CameraCardConfig);
    this.detectConfig = c;
    this.gridOwn = !c.entity && cams.length > 0;
    this.zoomed = -1;
    this.playback = undefined;
    this.tlOff = false;
    if (this.isConnected) {
      if (this.hasAttribute("data-in-editor")) unregisterDetect(this);
      else registerDetect(c, this);
    }
  }

  private detectConfig?: CameraCardConfig;
  /** Mřížka bez vlastní kamery (název „Kamery“, stav = počet a pohyb). */
  private gridOwn = false;
  /** Zvětšená kamera v mřížce (index), -1 = mřížka. */
  private zoomed = -1;
  private dets: Detection[] = [];
  private detKey = "";
  private hasRec = false;
  private tick?: number;
  /** Přehrávaný záznam z časové osy (místo živého obrazu); undefined = živě. */
  private playback?: TimelinePlay & { failed?: boolean; retried?: boolean };
  private unlocked?: TimelinePlay;
  private playAt?: number;
  /** Časová osa neumí zdroj záznamů (není UniFi Protect): místo ní tlačítko Záznamy. */
  private tlOff = false;

  connectedCallback(): void {
    super.connectedCallback();
    if (!this.hasAttribute("data-in-editor") && this.detectConfig) registerDetect(this.detectConfig, this);
    // Kdy naposledy (před 3 min) se obnoví po minutě.
    this.tick = window.setInterval(() => {
      if (detectionIds(this.cc).length) this.requestUpdate();
    }, 60_000);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.tick !== undefined) window.clearInterval(this.tick);
    this.tick = undefined;
    this.underRo?.disconnect();
    this.underRo = undefined;
    this.underEl = undefined;
    // Přesun v DOM kartu hned připojí zpět: hlídání ani časovač zavření se nesmí přerušit.
    queueMicrotask(() => {
      if (!this.isConnected) unregisterDetect(this);
    });
  }

  private underRo?: ResizeObserver;
  private underEl?: HTMLElement;

  /** Přepínače na obraze patří na obraz, i když jsou pod ním detekce nebo záznamy: zvednou se o jejich výšku. */
  private watchUnder(): void {
    const el = this.cc?.presets_place === "overlay" ? (this.renderRoot.querySelector<HTMLElement>(".under") ?? undefined) : undefined;
    if (el === this.underEl) return;
    this.underRo?.disconnect();
    this.underRo = undefined;
    this.underEl = el;
    const set = () => (this.underEl ? this.style.setProperty("--_pp-up", `${this.underEl.offsetHeight}px`) : this.style.removeProperty("--_pp-up"));
    set();
    if (el && typeof ResizeObserver === "function") {
      this.underRo = new ResizeObserver(set);
      this.underRo.observe(el);
    }
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    if (this.playback?.pending && this.unlocked !== this.playback) {
      this.unlocked = this.playback;
      unlockVideo(this.renderRoot.querySelector<HTMLVideoElement>(".pb video"));
    }
    const c = this.cc;
    this.watchUnder();
    if (!changed.has("hass") || !this.hass) return;
    // Host atributy pro varianty vzhledu (CSS): přepínače / záhlaví na obraze, široký náhled.
    this.toggleAttribute("data-pp", c.presets_place === "overlay" && !this.small());
    this.toggleAttribute("data-hp", c.header_place === "overlay" && !this.small() && c.elements?.image !== false);
    this.toggleAttribute("data-wide", c.thumb === "wide" && c.layout === "minimal");
    // Poslední detekce: znovu z historie, když se změní stav některého čidla.
    const ids = detectionIds(c);
    const key = ids.map((e) => `${e}:${this.hass?.states?.[e]?.last_changed ?? ""}`).join("|");
    if (ids.length && key !== this.detKey) {
      this.detKey = key;
      void loadDetections(this.hass, ids).then((d) => {
        this.dets = d;
        this.requestUpdate();
      });
    }
    // Tlačítko Záznamy: jen když jsou v Médiích HA (zjistí se jednou).
    if (c.elements?.recordings !== false && !this.small() && !this.hasRec) {
      recRoot ??= recordingsRoot(this.hass);
      void (c.recordings_root ? Promise.resolve(c.recordings_root) : recRoot).then((r) => {
        if (r && !this.hasRec) {
          this.hasRec = true;
          this.requestUpdate();
        }
      });
    }
  }

  private get cc(): CameraCardConfig {
    return (this.config ?? {}) as CameraCardConfig;
  }

  private small(): boolean {
    return this.cc.layout === "compact" || this.cc.layout === "minimal";
  }

  getCardSize(): number {
    return this.small() ? 1 : 5;
  }

  getGridOptions() {
    const c = this.cc;
    const min = cameraMinWidth(c);
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(120, textPx(this.cardTitle(), 15) + 40), "quarter"), min_columns: 3, rows: "auto" }, min);
    const head = 52 + 24 + Math.max(textPx(this.cardTitle(), 20), textPx(this.stateText(this.mainStatus()), 14)) + 24;
    return withWidth(c.width, { columns: autoColumns(Math.max(c.layout === "compact" ? 240 : 360, head), min), min_columns: c.layout === "compact" ? 4 : 6, rows: "auto" }, min);
  }

  protected watchedEntities() {
    const c = this.cc;
    // Čidla detekcí a kamery mřížky (i jejich čidla pohybu): karta se překreslí při jejich změně.
    return [...super.watchedEntities(), c.motion_entity, ...detectionIds(c), ...cameraItems(c.cameras).flatMap((x) => [x.entity, x.motion_entity])];
  }

  /** Kamera nemá výchozí předvolby; přepínače pod obrazem si uživatel přidá. */
  protected defaultPresets(): ActionItem[] {
    return [];
  }

  protected sectionDefaults(): CardSection[] {
    return ["camera", "values", "presets"];
  }

  protected extraPart(p: CardSection): unknown {
    if (p === "camera") {
      if (this.small()) return nothing;
      const c = this.cc;
      const cams = cameraItems(c.cameras);
      const img = c.elements?.image === false ? nothing : this.playback ? this.renderPlayback() : cams.length && !c.in_popup ? this.renderGrid(cams) : this.renderImage();
      const det = this.renderDetections();
      const rec = this.renderRecButton();
      return img === nothing && det === nothing && rec === nothing ? nothing : html`${img}${det === nothing && rec === nothing ? nothing : html`<div class="under">${det}${rec}</div>`}`;
    }
    return super.extraPart(p);
  }

  private motion(): boolean {
    const id = this.cc.motion_entity;
    return !!id && ["on", "detected"].includes(String(this.stateOf(id)?.state));
  }

  /** Pohyb (čidlo): štítek v barvě upozornění. */
  protected extraChips(): StatusChip[] {
    const out = [...super.extraChips()];
    if (this.motion()) out.push({ kind: "custom", entity: this.cc.motion_entity, name: this.t("camera.motion"), icon: "mdi:motion-sensor", color: "var(--vi-status-warn, #ffb43a)", show: "always" });
    return out;
  }

  /** Stav: Nečinná / Vysílá / Nahrává (podle kamery), nedostupná. */
  protected stateText(s: EntityStatus): string {
    if (this.gridOwn) {
      const cams = cameraItems(this.cc.cameras);
      const moving = cams.filter((x) => x.motion_entity && ["on", "detected"].includes(String(this.stateOf(x.motion_entity)?.state))).map((x) => this.camName(x));
      const n = cams.length;
      const count = this.t(n === 1 ? "camera.count_one" : n < 5 ? "camera.count_few" : "camera.count_many", { n: String(n) });
      return moving.length ? `${count} · ${this.t("camera.motion_at", { list: moving.join(", ") })}` : count;
    }
    if (s === "unavailable" || s === "missing" || s === "none") return this.t("card.unavailable");
    const st = String(this.stateOf(this.cc.entity)?.state ?? "");
    const text = ["idle", "streaming", "recording"].includes(st) ? this.t(`camera.state_${st}`) : super.stateText(s);
    return this.cc.state_text ? this.cc.state_text.replace(/\{state\}/g, text) : text;
  }

  protected headerIcon(icon: string): string {
    const c = this.cc;
    if (c.icon || typeof this.stateOf(c.entity)?.attributes?.icon === "string") return icon;
    return this.mainStatus() === "unavailable" || this.mainStatus() === "missing" ? "mdi:cctv-off" : "mdi:cctv";
  }

  /** Zjednodušená a minimalistická podoba: místo ikony náhled snímku (vlastní obrázek má přednost). */
  protected headerImage(): string | undefined {
    const c = this.cc;
    if (c.image) return c.image;
    if (!this.small() || c.elements?.image === false) return undefined;
    const st = this.stateOf(c.entity);
    return st && st.state !== "unavailable" && st.state !== "unknown" ? snapshotUrl(st) || undefined : undefined;
  }

  protected cardTitle(): string {
    if (this.gridOwn) return this.cc.name || this.t("camera.grid_title");
    return this.cc.entity ? super.cardTitle() : this.cc.name || this.t("camera.title");
  }

  private camName(x: CameraItem): string {
    return x.name || String(this.stateOf(x.entity)?.attributes?.friendly_name ?? x.entity.replace(/^camera\./, ""));
  }

  /** Bod 1: mřížka kamer; zvětšená kamera živě přes celou kartu (✕ nebo ťuknutí vrátí mřížku, táž buňka – koment O181). */
  private renderGrid(items: CameraItem[]): TemplateResult {
    const c = this.cc;
    const cams = placedCameras(items, c.grid);
    const texts = { live: this.t("camera.live"), off: this.t("camera.off"), failed: this.t("camera.no_image"), at: (time: string) => this.t("camera.at", { time }) };
    const big = this.zoomed >= 0 && !!cams[this.zoomed];
    const back = () => {
      this.zoomed = -1;
      this.requestUpdate();
    };
    const soundTexts = { on: this.t("camera.sound_on"), off: this.t("camera.sound_off") };
    return renderCameraGrid({
      hass: this.hass,
      items: cams,
      layout: c.grid,
      exact: this.hasAttribute("data-in-editor"),
      ratio: c.aspect_ratio,
      fit: c.fit,
      refresh: Number(c.refresh) || 10,
      live: c.camera_view === "live",
      badge: c.texts?.badge !== false,
      stream: c.stream ?? "auto",
      label: this.cardTitle(),
      texts,
      name: (x) => this.camName(x),
      ...(big
        ? {
            zoom: {
              index: this.zoomed,
              label: this.t("camera.grid_back"),
              ...(this.barOn() && c.sound !== false ? { sound: soundTexts } : {}),
              extra: (x: CameraItem) => html`${this.zoomPtz(x)}<button type="button" class="zclose ovb" aria-label=${this.t("camera.grid_back")} title=${this.t("camera.grid_back")} @click=${(e: Event) => (e.stopPropagation(), back())} @pointerdown=${(e: Event) => e.stopPropagation()} @pointerup=${(e: Event) => e.stopPropagation()} @keydown=${(e: Event) => e.stopPropagation()}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>
              </button>`,
            },
          }
        : {}),
      onTap: (x, i) => {
        if (big) return back();
        const how = c.grid_tap ?? "expand";
        if (this.hasAttribute("data-in-editor") && how !== "expand") return;
        if (how === "popup") this.openLive(x.entity);
        else if (how === "fullscreen") this.fullscreenCell(i);
        else {
          this.zoomed = i;
          this.requestUpdate();
        }
      },
      onHold: (x) => this.openMoreInfo(x.entity),
      ...(this.barOn()
        ? {
            bar: (x: CameraItem, i: number) => this.camBar(x.entity, this.camName(x), () => this.renderRoot.querySelectorAll(`.ccell ${CAMERA_VIEW}`)[i]),
            ...(c.camera_view === "live" && c.sound !== false ? { sound: soundTexts } : {}),
          }
        : {}),
    });
  }

  /** PTZ zvětšené kamery v mřížce: vlastní u kamery, u hlavní kamery ty z karty (vypnuto = `ptz_show: off`). */
  private zoomPtz(it: CameraItem): TemplateResult | typeof nothing {
    const c = this.cc;
    const own = it.ptz && Object.keys(it.ptz).length ? (it.ptz as CameraCardConfig["ptz"]) : it.entity === c.entity ? c.ptz : undefined;
    if (!own || c.ptz_show === "off") return nothing;
    return this.renderPtz(own, it.entity, ptzKeys({ ptz: own }).length > 0);
  }

  private fullscreenCell(i: number): void {
    // Celá obrazovka patří pohledu kamery (ukáže celý obraz bez ořezu, koment O110), ne buňce mřížky.
    toggleFullscreen(this.renderRoot.querySelectorAll(`.ccell ${CAMERA_VIEW}`)[i]);
  }

  /** Bod 2: Poslední detekce (druh, kdy); ťuknutí = záznamy (když jsou), jinak podrobnosti čidla. */
  private renderDetections(): TemplateResult | typeof nothing {
    const c = this.cc;
    if (!detectionIds(c).length || c.elements?.detections === false) return nothing;
    const max = Math.min(10, Math.max(1, Number(c.detections_count) || 3));
    const list = withLive(this.dets, detectionIds(c), this.hass?.states).slice(0, max);
    const names = new Map((c.detections ?? []).filter((x): x is { entity: string; name?: string } => typeof x === "object" && !!x?.name).map((x) => [x.entity, x.name!]));
    return html`<div class="dets" role="group" aria-label=${this.t("camera.detections")}>
      ${list.length
        ? list.map((d) => {
            const p = press(() => (this.hasRec ? this.openRecordings() : this.openMoreInfo(d.entity)), () => this.openMoreInfo(d.entity));
            return html`<div class="det" role="button" tabindex="0" @pointerdown=${p.down} @pointermove=${p.move} @pointerup=${p.up} @pointercancel=${p.up} @click=${p.click} @contextmenu=${p.contextmenu} @keydown=${p.keydown}>
              <vi-icon class="di" .icon=${DETECT_ICONS[d.kind]} still></vi-icon>
              <span class="dn">${names.get(d.entity) ?? this.t(`camera.kind_${d.kind}`)}</span>
              <span class="dt">${relTime(new Date(d.at).toISOString(), this.hass)}</span>
            </div>`;
          })
        : html`<span class="dnone">${this.t("camera.detections_none")}</span>`}
    </div>`;
  }

  /** Bod 3: tlačítko Záznamy (jen když jsou v Médiích HA). */
  private renderRecButton(): TemplateResult | typeof nothing {
    const c = this.cc;
    if (c.elements?.recordings === false || c.in_popup) return nothing;
    // Osa umí i kamery bez záznamů v Médiích HA (Frigate podle entity, jinak čidla).
    if (c.recordings_view === "timeline" && !this.tlOff && !this.small() && (this.hasRec || this.timelineCams().some((x) => x.sensors?.length || frigateOf(this.hass, x.entity)))) return this.renderTimeline();
    if (!this.hasRec) return nothing;
    return html`<div class="recrow"><button type="button" class="recb" @click=${() => this.openRecordings()}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h11v12H4zM15 10l5-3v10l-5-3"></path></svg>${this.t("camera.recordings")}
    </button></div>`;
  }

  /** Záznamy celé karty, nebo jedné kamery (`entity`, lišta po najetí u kamery v mřížce). */
  /** Kamery na časové ose: hlavní kamera a kamery mřížky (bez opakování). */
  private timelineCams(): TimelineCam[] {
    const c = this.cc;
    const out: TimelineCam[] = [];
    if (!this.gridOwn && c.entity) out.push({ entity: c.entity, name: this.cardTitle(), sensors: [c.motion_entity ?? ""] });
    for (const x of cameraItems(c.cameras)) if (!out.some((o) => o.entity === x.entity)) out.push({ entity: x.entity, name: this.camName(x), sensors: [x.motion_entity ?? ""] });
    // Čidla pro osu kamery bez záznamů: u jediné kamery i Čidla detekcí, u více kamer jen čidla stejného zařízení (koment O129).
    const devOf = (id: string) => this.hass?.entities?.[id]?.device_id;
    for (const o of out) {
      const det = detectionIds(c).filter((id) => out.length === 1 || (!!devOf(id) && devOf(id) === devOf(o.entity)));
      o.sensors = cameraSensors(this.hass, o.entity, [...(o.sensors ?? []), ...det]);
    }
    return out;
  }

  /** Koment O108: časová osa záznamů pod obrazem (sdílený díl camera-timeline). */
  private renderTimeline(): TemplateResult {
    const c = this.cc;
    return html`<div class="tlrow">
      <vi-camera-timeline
        .hass=${this.hass}
        .cameras=${this.timelineCams()}
        .mode=${c.timeline_cameras === "stack" ? "stack" : "switch"}
        .root=${c.recordings_root}
        .filters=${c.elements?.timeline_filter !== false}
        .filterKinds=${c.timeline_filters}
        .filterLayout=${c.timeline_filter_layout === "wheel" ? "wheel" : "row"}
        .legend=${c.elements?.timeline_legend !== false}
        .plain=${this.hlClass() === "nohl"}
        .playEntity=${this.playback?.entity}
        .playAt=${this.playAt}
        @vi-timeline-play=${(e: CustomEvent<TimelinePlay>) => this.onTimelinePlay(e.detail)}
        @vi-timeline-unsupported=${() => {
          this.tlOff = true;
          this.requestUpdate();
        }}
      ></vi-camera-timeline>
    </div>`;
  }

  private onTimelinePlay(p: TimelinePlay): void {
    this.playback = p.entity ? { ...p, failed: !p.url && !p.pending, retried: false } : undefined;
    this.playAt = p.entity ? p.at : undefined;
    this.requestUpdate();
  }

  /** Přehrávání záznamu z osy přes obraz karty; souvislý záznam navazuje po minutách. */
  private renderPlayback(): TemplateResult {
    const c = this.cc;
    const pb = this.playback!;
    const ratio = c.aspect_ratio && c.aspect_ratio !== "auto" ? c.aspect_ratio.replace(":", " / ") : "16 / 9";
    const next = async () => {
      if (!pb.cam || pb.at === undefined) return;
      const at = pb.at + SEGMENT;
      const end = Math.min(at + SEGMENT, Date.now() - 5_000);
      if (end <= at) return this.onTimelinePlay({});
      const url = await protectVideoUrl(this.hass, pb.cam, at, end);
      if (this.playback !== pb) return;
      const time = new Date(at);
      const label = (pb.label ?? "").replace(/\d{1,2}:\d{2}:\d{2}/, `${time.getHours()}:${String(time.getMinutes()).padStart(2, "0")}:${String(time.getSeconds()).padStart(2, "0")}`);
      this.onTimelinePlay({ ...pb, url, at, label });
    };
    const tu = (e: Event) => {
      if (pb.pending) return;
      const v = e.target as HTMLVideoElement;
      const at = (pb.at ?? 0) + v.currentTime * 1000;
      if (Math.abs(at - (this.playAt ?? 0)) >= 1000) {
        this.playAt = at;
        this.requestUpdate();
      }
    };
    return html`<div class="cam pb" style=${`aspect-ratio:${ratio}`}>
      ${!pb.failed
        ? html`<video
            src=${ifDefined(pb.url)}
            autoplay
            controls
            playsinline
            @timeupdate=${tu}
            @loadeddata=${(e: Event) => !pb.pending && void startVideo(e.target as HTMLVideoElement)}
            @ended=${() => void next()}
            @error=${(e: Event) => {
              if (this.playback !== pb || pb.pending) return;
              if (!pb.retried) {
                // Záznam čerstvé události nebývá hned hotový: jednou to zkusit znovu.
                pb.retried = true;
                const v = e.target as HTMLVideoElement;
                setTimeout(() => this.playback === pb && v.load(), 1500);
              } else {
                this.playback = { ...pb, failed: true };
                this.requestUpdate();
              }
            }}
          ></video>`
        : html`<div class="pbmsg">${this.t("camera.tl_failed")}</div>`}
      <span class="ocap ovcap pbcap">${pb.label ?? ""}</span>
    </div>`;
  }

  openRecordings(entity?: string, name?: string): void {
    const c = this.cc;
    if (this.hasAttribute("data-in-editor")) return;
    const cam = entity ?? (this.gridOwn ? undefined : c.entity);
    const title = name ?? this.cardTitle();
    openPopup({
      id: `vi-camera-rec-${cam ?? c.entity ?? ""}`,
      title: `${this.t("camera.recordings")} – ${title}`,
      icon: "mdi:filmstrip",
      hass: this.hass,
      width: "min(760px, 96vw)",
      cards: [{ type: `custom:${CAMERA_RECORDINGS}`, entity: cam, name: cam ? title : undefined, ...(c.recordings_root ? { root: c.recordings_root } : {}) }],
    });
  }

  /** Lišta po najetí myší (koment O98): Záznamy, Snímek, Celá obrazovka; vypíná `elements.hover_bar: false`. */
  private barOn(): boolean {
    return this.cc.elements?.hover_bar !== false && !this.small();
  }

  private camBar(entity: string | undefined, name: string, target: () => Element | null | undefined): TemplateResult | typeof nothing {
    if (!entity || !this.barOn()) return nothing;
    const st = this.stateOf(entity);
    const usable = !!st && st.state !== "unavailable" && st.state !== "unknown";
    const own = entity === this.cc.entity && !this.cc.in_popup;
    return renderCameraBar([
      ...(this.hasRec && this.cc.elements?.recordings !== false ? [{ path: CAMERA_BAR_PATHS.recordings, label: this.t("camera.recordings"), run: () => this.openRecordings(own || this.cc.in_popup ? undefined : entity, own || this.cc.in_popup ? undefined : name) }] : []),
      ...(usable ? [{ path: CAMERA_BAR_PATHS.snapshot, label: this.t("camera.snapshot"), run: () => void downloadSnapshot(this.hass, entity, name) }] : []),
      ...(usable ? [{ path: CAMERA_BAR_PATHS.fullscreen, label: this.t("camera.fullscreen"), run: () => toggleFullscreen(target()) }] : []),
    ]);
  }

  /** Na dotykovém displeji je lišta vidět stále jen v okně s živým obrazem (karta ťuknutím okno otevře). */
  private barPinned(): boolean {
    return this.cc.in_popup === true && typeof matchMedia === "function" && matchMedia("(hover: none)").matches;
  }

  /** Ve zjednodušené a minimalistické podobě otevře ťuknutí na náhled okno s živým obrazem. */
  protected gestures(part: CardPart, entity: string | undefined, name: string, fallback?: () => void): { tap?: () => void; hold?: () => void } {
    if (part === "icon" && this.small() && !this.cc.actions?.icon?.tap_action) {
      const g = super.gestures(part, entity, name, fallback);
      return { tap: () => this.openLive(), hold: g.hold ?? (() => this.openMoreInfo()) };
    }
    return super.gestures(part, entity, name, fallback);
  }

  /** Vypínač kamery (bod 8, camera.turn_on / turn_off s potvrzením); bez něj ťuknutí = okno s živým obrazem. */
  protected async togglePower(): Promise<void> {
    if (this.cc.elements?.camera_power === true) return super.togglePower();
    this.openLive();
  }

  /** Okno s velkým živým obrazem (Vi Popup): stejné PTZ, přepínače a detekce jako karta. */
  openLive(entity?: string): void {
    const c = this.cc;
    const cam = entity ?? c.entity;
    if (!cam || this.hasAttribute("data-in-editor")) return;
    const item = cameraItems(c.cameras).find((x) => x.entity === cam);
    openPopup({
      id: `vi-camera-${cam}`,
      title: item ? this.camName(item) : this.cardTitle(),
      icon: "mdi:cctv",
      hass: this.hass,
      width: "min(960px, 96vw)",
      cards: [liveCardConfig(this.gridOwn ? { ...c, entity: undefined } : c, cam)],
    });
  }

  /** Celá obrazovka (v okně s živým obrazem); bez podpory nic. */
  private fullscreen(): void {
    const el = this.renderRoot.querySelector<HTMLElement>(CAMERA_VIEW);
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void el?.requestFullscreen?.();
    } catch {
      // Prohlížeč celou obrazovku nedovolí.
    }
  }

  private ptzShown(): boolean {
    const c = this.cc;
    const show = c.ptz_show ?? "popup";
    return ptzKeys(c).length > 0 && (show === "card" || (show === "popup" && c.in_popup === true));
  }

  private renderPtz(ptz: CameraCardConfig["ptz"] = this.cc.ptz, entity = this.cc.entity, shown = this.ptzShown()): TemplateResult | typeof nothing {
    if (!shown) return nothing;
    const keys = ptzKeys({ ptz });
    const btn = (k: PtzKey) =>
      keys.includes(k)
        ? html`<button type="button" class="ptz-b ovb ptz-${k}" aria-label=${this.t(`camera.ptz_${k}`)} title=${this.t(`camera.ptz_${k}`)} @click=${(e: Event) => (e.stopPropagation(), this.runAction(ptz![k]!, entity, this.t(`camera.ptz_${k}`)))} @pointerdown=${(e: Event) => e.stopPropagation()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d=${PTZ_PATHS[k]}></path></svg>
          </button>`
        : nothing;
    const pad = keys.some((k) => ["up", "down", "left", "right", "home"].includes(k));
    const zoom = keys.includes("zoom_in") || keys.includes("zoom_out");
    return html`<div class="ptz" role="group" aria-label=${this.t("camera.ptz")} @click=${(e: Event) => e.stopPropagation()} @pointerdown=${(e: Event) => e.stopPropagation()}>
      ${pad ? html`<div class="ptz-pad">${btn("up")}${btn("left")}${btn("home")}${btn("right")}${btn("down")}</div>` : nothing}
      ${zoom ? html`<div class="ptz-zoom">${btn("zoom_in")}${btn("zoom_out")}</div>` : nothing}
    </div>`;
  }

  private renderImage(): TemplateResult {
    const c = this.cc;
    const title = this.cardTitle();
    // V celé obrazovce ťuknutí na obraz ukončí celou obrazovku, neotevře okno pod ní.
    const def = c.in_popup ? () => this.fullscreen() : () => (document.fullscreenElement ? this.fullscreen() : this.openLive());
    const g = this.gestures("image", c.entity, title, c.entity ? def : undefined);
    const vp = press(g.tap, g.hold ?? (c.entity ? () => this.openMoreInfo() : undefined));
    // Přepínače na obraze (bod 5): plocha pro ťuknutí končí nad nimi, ať jim nebere dotyk.
    const pp = c.presets_place === "overlay" && !this.small() && !c.in_popup && Array.isArray(c.presets) && c.presets.length > 0;
    const view = html`<vi-camera-view
      .hass=${this.hass}
      .entity=${c.entity ?? ""}
      .live=${c.camera_view === "live"}
      .refresh=${Number(c.refresh) || 10}
      .stream=${c.stream ?? "auto"}
      .fit=${c.fit === "contain" ? "contain" : "cover"}
      .ratio=${c.aspect_ratio ?? "16:9"}
      .badge=${c.texts?.badge !== false}
      .sound=${c.sound !== false && (c.in_popup === true || (this.barOn() && c.camera_view === "live"))}
      .soundTexts=${{ on: this.t("camera.sound_on"), off: this.t("camera.sound_off") }}
      .texts=${{ live: this.t("camera.live"), off: this.t("camera.off"), failed: this.t("camera.no_image"), at: (time: string) => this.t("camera.at", { time }) }}
    ></vi-camera-view>`;
    const inner = html`${this.renderPtz()}
      ${c.header_place === "overlay" && !c.in_popup ? html`<span class="ocap ovcap" part="camera-caption">${[this.cardTitle(), this.stateText(this.mainStatus())].filter(Boolean).join(" · ")}</span>` : nothing}`;
    const bar = this.camBar(c.entity, this.cardTitle(), () => this.renderRoot.querySelector(CAMERA_VIEW));
    // Zvuk v okně je vidět stále jako dřív; na kartě se ukáže s lištou po najetí.
    const host = this.barOn() ? (c.in_popup && !this.barPinned() ? "cbar-host popup" : `cbar-host ${this.barPinned() ? "pinned" : ""}`) : "";
    const hit = (cls: string, content: unknown) => html`<div
      class=${cls}
      role="button"
      tabindex="0"
      aria-label=${c.in_popup ? this.t("camera.fullscreen") : this.t("camera.open_live")}
      @pointerdown=${vp.down}
      @pointermove=${vp.move}
      @pointerup=${vp.up}
      @pointercancel=${vp.up}
      @click=${vp.click}
      @contextmenu=${vp.contextmenu}
      @keydown=${vp.keydown}
    >
      ${content}
    </div>`;
    const motion = this.motion() ? "motion" : "";
    return pp ? html`<div class="cam ${motion} ${host}">${view}${hit("hit", inner)}${bar}</div>` : hit(`cam ${motion} ${host}`, html`${view}${inner}${bar}`);
  }

  static styles = [
    ...ViModeCard.styles,
    cameraGridStyles,
    overlayStyles,
    cameraBarStyles,
    thumbStyles,
    presetsOnImageStyles("cam"),
    css`
      .cam {
        position: relative;
        width: 100%;
        /* Odstup od záhlaví (mezi částmi karty vždy mezera). */
        margin-top: ${tv("space-gap-small")};
        border-radius: ${tv("radius-panel")};
        cursor: pointer;
        outline: none;
        -webkit-tap-highlight-color: transparent;
      }
      .cam:focus-visible {
        box-shadow: 0 0 0 2px ${tv("color-highlight")};
      }
      /* Pohyb: obrys obrazu v barvě upozornění. */
      .cam.motion {
        box-shadow: 0 0 0 2px ${tv("status-warn")};
      }
      /* Zvětšená kamera z mřížky: název vlevo dole, ✕ vpravo nahoře (sklo jako šipky PTZ). */
      .ocap {
        position: absolute;
        left: ${tv("space-gap-small")};
        bottom: ${tv("space-gap-small")};
        max-width: calc(100% - 2 * ${tv("space-gap-small")});
      }
      .zclose {
        position: absolute;
        top: ${tv("space-gap-small")};
        right: ${tv("space-gap-small")};
      }
      .zclose svg,
      .recb svg {
        width: 22px;
        height: 22px;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      /* Bod 2: Poslední detekce – řádky v tmavém panelu (jako Další hodnoty). */
      /* Detekce a záznamy pod obrazem: výška i s odstupem (viz watchUnder). */
      .under {
        display: flow-root;
      }
      .dets {
        display: grid;
        gap: 2px;
        margin-top: ${tv("space-gap-small")};
        padding: ${tv("space-panel")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
      }
      .det {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        gap: ${tv("space-gap-small")};
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border-radius: ${tv("radius-preset")};
        cursor: pointer;
        font-size: ${tv("font-size-body")};
      }
      .det:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
      }
      .det .di {
        --vi-icon-size: ${tv("size-button-icon")};
        color: ${tv("status-warn")};
      }
      .det .dn {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .det .dt,
      .dnone {
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
      }
      .dnone {
        padding: ${tv("space-gap-small")} ${tv("space-preset-x")};
      }
      /* Bod 3: Záznamy – vedlejší tlačítko Vi (color-control, okraj). */
      /* Koment O108: časová osa záznamů a přehrávání záznamu přes obraz. */
      .tlrow {
        margin-top: ${tv("space-gap-small")};
      }
      .cam.pb {
        overflow: hidden;
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
      }
      .cam.pb video {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
        background: var(--vi-camera-video-bg, #000);
      }
      .pbmsg {
        display: grid;
        place-items: center;
        height: 100%;
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
      }
      .cam.pb .pbcap {
        top: ${tv("space-gap-small")};
        bottom: auto;
      }
      .recrow {
        display: flex;
        margin-top: ${tv("space-gap-small")};
      }
      .recb {
        display: inline-flex;
        align-items: center;
        gap: ${tv("space-gap-small")};
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-row")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        border-radius: ${tv("radius-row")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
        font-size: ${tv("font-size-body")};
        cursor: pointer;
      }
      /* Bod 6: záhlaví na obraze – karta bez záhlaví, obraz hned nahoře. */
      :host([data-hp]) .head {
        display: none;
      }
      :host([data-hp]) .cam {
        margin-top: 0;
      }
      /* Plocha pro ťuknutí nad přepínači na obraze (šipky PTZ a popisek jsou v ní). */
      .hit {
        position: absolute;
        inset: 0 0 calc(${tv("size-touch")} + 2 * ${tv("space-gap-small")}) 0;
        border-radius: ${tv("radius-panel")};
        cursor: pointer;
        outline: none;
        -webkit-tap-highlight-color: transparent;
      }
      .hit:focus-visible {
        box-shadow: 0 0 0 2px ${tv("color-highlight")};
      }
      /* Bod 7: minimalistická se širokým náhledem 16 : 9 přes šířku dlaždice. */
      :host([data-wide]) .card.min .tile {
        width: 100%;
        height: auto;
        aspect-ratio: 16 / 9;
      }
      :host([data-wide]) .card.min .mrow > * {
        flex: 1 1 auto;
      }
      /* Kamera nedostupná nebo obraz nejde: šipky nemají smysl a zakryly by hlášení. */
      vi-camera-view[data-off] + .ptz,
      vi-camera-view[data-off] + .hit .ptz {
        display: none;
      }
      .ptz {
        position: absolute;
        right: ${tv("space-gap-small")};
        bottom: ${tv("space-gap-small")};
        display: flex;
        align-items: flex-end;
        gap: ${tv("space-gap-small")};
      }
      .ptz-pad {
        display: grid;
        grid-template-columns: repeat(3, ${tv("size-touch")});
        grid-template-rows: repeat(3, ${tv("size-touch")});
        grid-template-areas: ". up ." "left home right" ". down .";
        /* Šipky se nedotýkají (dotykové plochy nepřesahují do souseda). */
        gap: 2px;
      }
      .ptz-zoom {
        display: grid;
        gap: 2px;
      }
      .ptz-b svg {
        width: 24px;
        height: 24px;
        fill: none;
        stroke: currentColor;
        stroke-width: 2.4;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .ptz-b:active {
        background: color-mix(in srgb, ${tv("color-surface-base")} 85%, transparent);
      }
      .ptz-up {
        grid-area: up;
      }
      .ptz-down {
        grid-area: down;
      }
      .ptz-left {
        grid-area: left;
      }
      .ptz-right {
        grid-area: right;
      }
      .ptz-home {
        grid-area: home;
      }
      /* Úzká karta: šipky pod obrazem, ať obraz nezakryjí (dotykové plochy zůstanou 44 px). */
      @container (max-width: 340px) {
        .ptz {
          position: static;
          justify-content: center;
          align-items: center;
          margin-top: ${tv("space-gap-small")};
        }
        .ptz-b {
          background: ${tv("color-tile")};
        }
      }
    `,
  ];
}
