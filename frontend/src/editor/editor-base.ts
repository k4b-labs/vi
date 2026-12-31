// Sdílený editor karet Vi (DESIGN.md, kapitola „Editor každé karty“).
//
// Sedm sekcí ve stejném pořadí u všech karet: Entity, Obsah, Chování, Předvolby a hodnoty,
// Vzhled, Rozložení, Pokročilé. Karta dodá obsah sekcí; prázdná sekce ukáže krátkou poznámku.
// Každá změna pošle config-changed (živý náhled). Do YAML jde jen to, co se liší od výchozího
// stavu; neznámé klíče, které uživatel dopsal ručně, zůstávají.
import { autosizeAreas } from "./autosize";
import { SHOWN_ICON_EVENT, shownIconOf } from "../core/shown-icon";
import { viEditorClosed, viEditorOpened } from "../core/custom-cards";
import { LitElement, html, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import { localize } from "../core/localize";
import type { HomeAssistant, LovelaceCardConfig } from "../core/types";
import { editorStyles } from "./editor-styles";
import { togStyles } from "./vi-action-list";
import { controlSettingsStyles } from "./control-settings";
import { LoginNotice, loginNoticeStyles } from "./login-notice";
import { clearButton, segmentedField } from "./fields";
import { getSettings, mergeLayers } from "../core/settings-sync";
import { css } from "lit";
import { applyLayoutHidden, hiddenSections, layoutHidden } from "./layout-hidden";

/** Skrytí polí podle úrovně (viz fieldFilter); :has je v Chromiu od 105. */
const levelStyles = css`
  :host([lvl="essential"]) :is(#sec-content, #sec-layout) > :not(.lv-ess):not(:has(.lv-ess)),
  :host([lvl="basic"]) #sec-layout > :not(.lv-ess, .lv-bas):not(:has(.lv-ess, .lv-bas)) {
    display: none !important;
  }
  /* Prvky karty a pořadí částí jsou Pokročilé (v Obsahu od 23. 12. 2026, dřív v Rozložení). */
  :host([lvl="basic"]) #sec-content > .card-parts:not(:has(.lv-ess, .lv-bas)) {
    display: none !important;
  }
  [data-lh] {
    display: none !important;
  }
`;

/** Úrovně editoru (návrh 13, bod 11): kolik sekcí editor ukazuje. Výchozí z Nastavení Vi (Můj / Výchozí vzhled). */
export type EditorLevel = "essential" | "basic" | "advanced";
const LEVEL_SECTIONS: Record<Exclude<EditorLevel, "advanced">, SectionId[]> = {
  essential: ["entity", "schema", "curve", "content", "layout"],
  basic: ["entity", "schema", "curve", "content", "behavior", "values", "members", "dial", "modes", "graph", "rows", "scenes", "playback", "eq", "windows", "screen", "remote", "channels", "guard", "layout"],
};
/** Výchozí úroveň pro nové uživatele je Základní (Vi final, fáze 3); Nastavení Vi ji může změnit. */
export function defaultEditorLevel(): EditorLevel {
  const v = mergeLayers(getSettings())["editor-level"];
  return v === "essential" || v === "advanced" ? v : "basic";
}
/**
 * Úroveň po polích: v Nezbytné se v sekcích Obsah a Rozložení ukážou jen pole označená `ess`
 * (název, ikona, podoba, šířka), v Základní totéž v Rozložení (Prvky karty a pořadí v Obsahu jsou Pokročilé).
 * Pole `bas` (mřížka kamer, Výška minimalistické podoby) je v Rozložení už od Základní.
 * Když karta už má nastavené něco z toho, co by se skrylo, filtr se nepoužije (nic nezmizí).
 */
const ADVANCED_KEYS = ["style", "css", "elements", "order", "part_order", "anim_rules", "sizes", "fonts", "aura", "marks", "presets_layout", "buttons_show", "minimal", "vertical", "picture_size", "values_dividers", "values_width", "values_rows", "presets_rows", "mini_graph", "strip_look", "strip_size", "strip_motion", "effect_style"];
const BASIC_KEYS = ["texts", "subtitle", "state_text", "secondary", "title"];
export function fieldFilter(level: EditorLevel, config: Record<string, unknown> | undefined): EditorLevel {
  if (level === "advanced" || !config) return "advanced";
  const has = (keys: string[]) => keys.some((k) => config[k] !== undefined);
  // Šířka tlačítek (buttons.width) je v Rozložení; pole buttons jako seznam tlačítek sem nepatří.
  const buttons = config.buttons as { width?: unknown } | undefined;
  if (has(ADVANCED_KEYS) || (buttons && !Array.isArray(buttons) && buttons.width !== undefined)) return "advanced";
  if (level === "essential" && has(BASIC_KEYS)) return "basic";
  return level;
}

/** „parts“ = Prvky karty a pořadí částí: není samostatná sekce, vykreslí se jako sbalený blok na konci Obsahu. */
export type SectionId = "parts" | "entity" | "content" | "behavior" | "values" | "members" | "dial" | "modes" | "graph" | "rows" | "scenes" | "playback" | "eq" | "schema" | "curve" | "windows" | "screen" | "remote" | "channels" | "guard" | "appearance" | "layout" | "advanced";
export const SECTIONS: SectionId[] = ["entity", "content", "behavior", "values", "appearance", "layout", "advanced"];
/** Ikona sekce v nadpisu (lepší orientace v editoru). */
export const SECTION_ICONS: Record<SectionId, string> = {
  entity: "mdi:link-variant",
  parts: "mdi:eye-outline",
  content: "mdi:format-text",
  behavior: "mdi:gesture-tap",
  values: "mdi:tune-variant",
  appearance: "mdi:palette-outline",
  layout: "mdi:view-dashboard-outline",
  advanced: "mdi:code-braces",
  members: "mdi:lightbulb-group",
  dial: "mdi:gauge",
  modes: "mdi:thermostat-auto",
  graph: "mdi:chart-line",
  rows: "mdi:format-list-bulleted",
  scenes: "mdi:palette-outline",
  playback: "mdi:play-circle-outline",
  eq: "mdi:equalizer",
  schema: "mdi:pipe",
  curve: "mdi:chart-bell-curve-cumulative",
  windows: "mdi:dock-window",
  screen: "mdi:television",
  remote: "mdi:remote-tv",
  channels: "mdi:television-guide",
  guard: "mdi:lock-clock",
};

/** Rozbalovací sekce editoru (rámeček, ikona, nadpis) – stejné ve všech editorech Vi. */
export function renderSections(
  sections: { id: string; title: string; icon: string; body: unknown }[],
  open: Partial<Record<string, boolean>>,
  setOpen: (open: Partial<Record<string, boolean>>) => void,
): TemplateResult {
  return html`${sections.map(({ id, title, icon, body }) => {
    const isOpen = !!open[id];
    return html`
      <section class="section ${isOpen ? "open" : ""}">
        <h3>
          <button type="button" class="sec-head" aria-expanded=${isOpen ? "true" : "false"} aria-controls="sec-${id}" @click=${() => setOpen({ ...open, [id]: !isOpen })}>
            <span class="sec-title"><vi-icon class="sec-icon" .icon=${icon} classic aria-hidden="true"></vi-icon>${title}</span
            ><span class="chev" aria-hidden="true">›</span>
          </button>
        </h3>
        <div class="sec-body" id="sec-${id}" ?hidden=${!isOpen}>${body}</div>
      </section>
    `;
  })}`;
}

/** Odstraní prázdné hodnoty (undefined, "", prázdné objekty) do hloubky. */
/**
 * Nová karta (koment O67): první konfigurace nemá nic navíc proti výchozí konfiguraci karty (getStubConfig).
 * Karta, kterou už uživatel upravil, má klíče navíc. Bez výchozí konfigurace: jen typ, entita a název.
 */
export function isNewCard(config: Record<string, unknown> | undefined, hass?: HomeAssistant): boolean {
  try {
    if (!config) return true;
    const tag = String(config.type ?? "").replace(/^custom:/, "");
    const C = tag ? (customElements.get(tag) as unknown as { getStubConfig?: (h?: HomeAssistant) => unknown } | undefined) : undefined;
    const stub = C?.getStubConfig?.(hass);
    const allowed = new Set(["type", "entity", "name", "grid_options", "view_layout", "layout_options", ...(stub && typeof stub === "object" ? Object.keys(stub) : [])]);
    return Object.keys(config).every((k) => allowed.has(k));
  } catch {
    return true;
  }
}

/**
 * Nová karta se drží vybrané entity (koment O257): ukázkové entity z výchozí konfigurace, na které uživatel
 * nesáhl, po výběru entity zmizí. Co a za co vymění, říká karta (statická `stubFor`).
 */
export function followEntity(prev: Record<string, unknown>, next: Record<string, unknown>, entity: string, hass?: HomeAssistant): Record<string, unknown> {
  const C = customElements.get(String(next.type ?? prev.type ?? "").replace(/^custom:/, "")) as unknown as
    | { getStubConfig?: (h?: HomeAssistant) => Record<string, unknown>; stubFor?: (id: string) => Record<string, unknown> }
    | undefined;
  if (!C?.stubFor || !C.getStubConfig || !isNewCard(prev, hass)) return next;
  const stub = pruneConfig(C.getStubConfig(hass));
  const same = (k: string) => stub[k] !== undefined && JSON.stringify(pruneConfig(prev[k])) === JSON.stringify(stub[k]);
  const out = { ...next };
  for (const [k, v] of Object.entries(C.stubFor(entity)))
    if (same(k)) {
      if (v === undefined) delete out[k];
      else out[k] = v;
    }
  return out;
}

export function pruneConfig<T>(value: T): T {
  if (Array.isArray(value)) return value.map(pruneConfig) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const p = pruneConfig(v);
      if (p === undefined || p === null || p === "") continue;
      if (p && typeof p === "object" && !Array.isArray(p) && !Object.keys(p).length) continue;
      out[k] = p;
    }
    return out as T;
  }
  return value;
}

/** Nastaví hodnotu na cestě „a.b.c“ (nový objekt, původní se nemění). */
export function setPath<T extends Record<string, unknown>>(obj: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split(".");
  const copy: Record<string, unknown> = { ...obj };
  copy[head] = rest.length ? setPath((obj[head] as Record<string, unknown>) ?? {}, rest.join("."), value) : value;
  return copy as T;
}

export function getPath(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);
}

export abstract class ViEditorBase<C extends LovelaceCardConfig> extends LitElement {
  connectedCallback(): void {
    super.connectedCallback();
    viEditorOpened(this);
    window.addEventListener(SHOWN_ICON_EVENT, this.onShownIcon);
    this.loginNotice.connect();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    viEditorClosed();
    window.removeEventListener(SHOWN_ICON_EVENT, this.onShownIcon);
    this.loginNotice.disconnect();
  }

  private loginNotice = new LoginNotice(() => this.requestUpdate());

  /** Entity, které mohou potřebovat vlastní přihlášení Vi (Kodi, UniFi Protect); chybí-li, je nahoře pruh. */
  protected loginEntities(): (string | undefined)[] {
    return [];
  }

  private onShownIcon = (): void => this.requestUpdate();
  private lastIcon?: string;

  /** Ikona, kterou karta v náhledu ukazuje bez vlastní volby; když ji náhled ještě neohlásil, `fallback`. */
  protected shownIcon(fallback: string): string {
    const c = this.config as { icon?: string; icon_off?: string } | undefined;
    const now = shownIconOf(this.config);
    if (now && !c?.icon && now !== c?.icon_off) this.lastIcon = now;
    return this.lastIcon ?? fallback;
  }

  @property({ attribute: false }) hass?: HomeAssistant;
  @state() protected config?: C;
  /** Rozbalené sekce; bez volby jen první sekce editoru (koment 549: vždy jen jedna, první). */
  @state() protected open?: Partial<Record<SectionId, boolean>>;

  setConfig(config: C): void {
    // Koment O67: první sekce rozbalená jen u nové karty; úprava vložené karty začne se vším sbaleným.
    if (!this.config && this.open === undefined && !isNewCard(config as Record<string, unknown>, this.hass)) this.open = {};
    this.config = { ...config };
  }

  protected t(key: string, vars?: Record<string, string>): string {
    return localize(this.hass, key, vars);
  }

  /** Změní hodnotu (cesta s tečkami) a pošle novou konfiguraci HA. */
  protected set(path: string, value: unknown): void {
    if (!this.config) return;
    let next = pruneConfig(setPath(this.config as Record<string, unknown>, path, value)) as C;
    if (path === "entity" && typeof value === "string" && value) next = followEntity(this.config as Record<string, unknown>, next as Record<string, unknown>, value, this.hass) as C;
    next.type = this.config.type;
    this.config = next;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: next }, bubbles: true, composed: true }));
  }

  /**
   * Vypínač, pod kterým je nastavení (koment O272): vypnutí ho schová do `kept` v konfiguraci karty, zapnutí vrátí,
   * jak bylo. Bez schovaného nastavení platí `make()`.
   */
  protected keepSwitch(path: string, on: boolean, make: () => unknown): void {
    if (on) this.set(path, this.takeKept(path) ?? make());
    else {
      this.keepValue(path, this.get(path));
      this.set(path, undefined);
    }
  }

  protected keepValue(key: string, value: unknown): void {
    if (value !== undefined) this.set("kept", { ...((this.get("kept") as Record<string, unknown> | undefined) ?? {}), [key]: value });
  }

  /** Vrátí schované nastavení a smaže ho z konfigurace. */
  protected takeKept<T>(key: string): T | undefined {
    const all = this.get("kept") as Record<string, unknown> | undefined;
    if (all?.[key] === undefined) return undefined;
    const { [key]: value, ...rest } = all;
    this.set("kept", Object.keys(rest).length ? rest : undefined);
    return value as T;
  }

  /** Změní jeden token vzhledu karty (style), prázdné = převzít. */
  protected setStyleToken(name: string, value: string | undefined): void {
    const next = { ...((this.get("style") as Record<string, string> | undefined) ?? {}) };
    if (value === undefined || value === "") delete next[name];
    else next[name] = value;
    this.set("style", Object.keys(next).length ? next : undefined);
  }

  protected get(path: string): unknown {
    return getPath(this.config, path);
  }

  /** Obsah sekce, nebo undefined, když karta v sekci nic nemá. */
  protected abstract renderSection(id: SectionId): TemplateResult | undefined;

  /** Výchozí obsah sekce Pokročilé: vlastní CSS a reset. YAML je v HA pod „Zobrazit editor kódu“. */
  protected renderAdvanced(keep: string[]): TemplateResult {
    return html`
      <div class="field">
        <label class="label" for="vi-css">${this.t("editor.css")}</label>
        <div class="input-row top">
          <textarea
            id="vi-css"
            rows="4"
            spellcheck="false"
            placeholder=".title { font-size: 26px; }"
            .value=${(this.get("css") as string) ?? ""}
            @input=${(e: Event) => this.set("css", (e.target as HTMLTextAreaElement).value)}
          ></textarea>
          ${clearButton(this.get("css") as string | undefined, () => this.set("css", undefined))}
        </div>
        <span class="hint">${this.t("editor.css_hint")}</span>
      </div>
      <button type="button" class="secondary" @click=${() => this.resetCard(keep)}>${this.t("editor.reset")}</button>
    `;
  }

  /** Reset: zůstanou jen entity (a typ), vše ostatní se smaže. */
  protected resetCard(keep: string[]): void {
    if (!this.config) return;
    const next: Record<string, unknown> = { type: this.config.type };
    for (const k of keep) if (this.config[k] !== undefined) next[k] = this.config[k];
    this.config = next as C;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: next }, bubbles: true, composed: true }));
  }

  /** Úroveň jen pro tento editor (přepínač nahoře); bez volby platí výchozí z Nastavení Vi. */
  @state() protected level?: EditorLevel;

  protected editorLevel(): EditorLevel {
    return this.level ?? defaultEditorLevel();
  }

  /** Sekce s vlastním nastavením se ukáže v každé úrovni (nic nezmizí). */
  protected sectionHasCustom(id: SectionId): boolean {
    const c = (this.config ?? {}) as Record<string, unknown>;
    if (id === "advanced") return !!c.css;
    if (id === "behavior") return !!(c.actions || c.confirm || c.allowed_users);
    if (id === "appearance") return !!(c.style && Object.keys(c.style as object).length);
    return false;
  }

  /** Sekce editoru: sedm společných; karta může některou vynechat nebo přidat svou (Seznam světel). */
  protected sectionIds(): SectionId[] {
    return SECTIONS;
  }

  /** Doplněk na konec sekce (např. Stavové štítky v Obsahu u karet, které je mají). */
  protected sectionExtra(id: SectionId): TemplateResult | typeof nothing {
    void id;
    return nothing;
  }

  /** Prvky karty (zobrazit / skrýt, pořadí částí): u všech karet stejný sbalený blok v Obsahu (komenty O165, O166). */
  private cardParts(): TemplateResult | typeof nothing {
    const b = this.renderSection("parts");
    return b ? html`<div class="card-parts"><details class="subsec"><summary><span>${this.t("editor.elements")}</span></summary>${b}${this.sectionExtra("parts")}</details></div>` : nothing;
  }

  protected updated(changed: Map<PropertyKey, unknown>): void {
    super.updated?.(changed);
    autosizeAreas(this.shadowRoot);
    if (this.config) this.setAttribute("lvl", fieldFilter(this.editorLevel(), this.config as Record<string, unknown>));
    // Editor podle podoby: pole, která se ve zvolené podobě karty neuplatní (layout-hidden-table.ts).
    applyLayoutHidden(this.shadowRoot, layoutHidden(this.config as Record<string, unknown>), (k) => this.t(k));
  }

  render() {
    if (!this.config) return nothing;
    const lvl = this.editorLevel();
    const dead = hiddenSections(layoutHidden(this.config as Record<string, unknown>));
    const all = this.sectionIds().filter((id) => !dead.includes(id));
    const ids = lvl === "advanced" ? all : all.filter((id) => LEVEL_SECTIONS[lvl].includes(id) || this.sectionHasCustom(id));
    const hidden = all.filter((id) => !ids.includes(id));
    const levelBar = segmentedField<EditorLevel>({ label: this.t("editor.level"), value: lvl, options: (["essential", "basic", "advanced"] as const).map((v) => ({ value: v, label: this.t(`editor.level_${v}`) })), onChange: (v) => (this.level = v) });
    const filtered = fieldFilter(lvl, this.config as Record<string, unknown>) !== "advanced";
    const more = hidden.length || filtered
      ? html`<p class="hint">${hidden.length ? this.t("editor.level_hidden", { list: hidden.map((id) => this.t(`editor.section_${id}`)).join(", ") }) : nothing} ${filtered ? this.t("editor.level_fields") : nothing}</p>`
      : nothing;
    return html`${this.loginNotice.render(this.hass, this.loginEntities(), (k) => this.t(k))}${levelBar}${renderSections(
      ids.map((id) => ({ id, title: this.t(`editor.section_${id}`), icon: SECTION_ICONS[id], body: (() => {
        const b = this.renderSection(id);
        const x = this.sectionExtra(id);
        const parts = id === "content" ? this.cardParts() : nothing;
        if (parts !== nothing) return html`${b ?? nothing}${parts}${x}`;
        return b ? html`${b}${x}` : x !== nothing ? x : html`<p class="hint">${this.t("editor.section_empty")}</p>`;
      })() })),
      this.open ?? (ids[0] ? { [ids[0]]: true } : {}),
      (open) => (this.open = open),
    )}${more}`;
  }

  static styles = [editorStyles, togStyles, controlSettingsStyles, levelStyles, loginNoticeStyles];
}
