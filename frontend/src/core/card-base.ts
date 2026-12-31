// Sdílený díl: základ každé karty Vi.
//
// - stavy entity: zapnuto, vypnuto, nedostupné, chybějící entita, bez entity
// - karta nikdy nevyhodí výjimku: chyba konfigurace i vykreslení se vypíše do karty
// - nová hodnota se drží v kartě 2 s do potvrzení ze stavu HA (posuvníky neposkakují)
// - překreslí se jen při změně entit, které karta sleduje
// - volání služeb bezpečně, s vrácením držené hodnoty při chybě
// - přizpůsobení z YAML: style: (tokeny jen této karty) a css: (vlastní CSS)
import { inPanelView } from "./panel-view";
import { CHANGED_AT_EVENT, takeRelTime } from "./last-change";
import { addIconCard, removeIconCard, withTileIcon } from "./shown-icon";
import { markExplicitIcons } from "./explicit-icons";
import { guardScrollers } from "../parts/hscroll";
import { LIGHT_FADE_S, liveSend } from "../parts/live";
import { LitElement, html, type PropertyDeclaration, type PropertyValues, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import { localize } from "./localize";
import { applyCardTokens, applyCustomCss, cardTokens, sanitizeCss } from "./card-custom";
import type { HassEntity, HomeAssistant, LovelaceCardConfig } from "./types";
import { TOKEN_DEFAULTS, cssVar, type TokenName } from "../tokens/tokens";
import { pickRule, ruleOpacity, ruleSize, ruleSpeed, type AnimRule } from "./anim-rules";
import { shareHass } from "../parts/popup";
import { textStylesCss, type TextStyle } from "./text-styles";
import { TOKENS_EVENT, currentBackground, getTokens } from "../tokens/engine";
import { readableTokens } from "../tokens/readable";
import { connectionLost } from "./system-update";

export type EntityStatus = "on" | "off" | "unavailable" | "missing" | "none";

/** Záře kolem karty v konfiguraci karty (aura:). Barva, šířka, síla a animace jsou tokeny v style:. */
export interface AuraConfig {
  /** on = zapnout u této karty, off = vypnout, chybí = podle výchozího vzhledu. */
  mode?: "on" | "off";
  /** Kdy svítí: vždy, jen když je karta zapnutá, při výstraze z entity, nebo jen podle pravidel (state). */
  when?: "always" | "on" | "alert" | "state";
  /** Entita výstrahy (when: alert), např. switch.tc_nouzovy_provoz. */
  entity?: string;
  /** Stav entity, který znamená výstrahu (výchozí „on“). */
  state?: string;
  /** Animace podle stavu (první splněné pravidlo rozsvítí záři s jeho animací). */
  rules?: AnimRule[];
  /** Animace podle stavu vypnuté (pravidla zůstanou uložená). */
  rules_off?: boolean;
}

export const HOLD_MS = 2000;

/** Šířka karty (22. 11. 2026): pět možností, v sekcích HA sloupce mřížky, ve skupinách Vi podíl šířky. */
export type CardWidth = "quarter" | "third" | "half" | "two_thirds" | "full";
export const CARD_WIDTHS: CardWidth[] = ["quarter", "third", "half", "two_thirds", "full"];
export const WIDTH_COLUMNS: Record<CardWidth, number> = { quarter: 3, third: 4, half: 6, two_thirds: 8, full: 12 };

/** Šířky, které karta unese: od nejmenší možné (Režim v normální podobě až od poloviny). */
export function widthsFrom(min: CardWidth): CardWidth[] {
  return CARD_WIDTHS.filter((w) => WIDTH_COLUMNS[w] >= WIDTH_COLUMNS[min]);
}

/** Možnosti mřížky HA s šířkou z konfigurace (width, nejméně min), jinak výchozí možnosti karty. */
export function withWidth<T extends { columns: number; min_columns?: number }>(width: unknown, base: T, min: CardWidth = "quarter"): T {
  const set = WIDTH_COLUMNS[width as CardWidth];
  if (!set) return base;
  const cols = Math.max(set, WIDTH_COLUMNS[min]);
  return { ...base, columns: cols, min_columns: Math.min(base.min_columns ?? cols, cols) };
}

/**
 * Šířka Auto podle čitelnosti (24. 11. 2026): karta odhadne, kolik místa potřebuje její obsah
 * (px), a vybere nejmenší šířku mřížky HA, ve které se obsah vejde. Počítá se s užší sekcí na
 * telefonu (asi 380 px = 12 sloupců po 32 px), aby karta byla čitelná všude; výsledek se zaokrouhlí
 * na čtvrtinu, třetinu, polovinu, dvě třetiny nebo celou šířku.
 */
export const AUTO_COLUMN_PX = 32;
export function autoColumns(needPx: number, min: CardWidth = "quarter"): number {
  const want = Math.ceil(Math.max(0, needPx) / AUTO_COLUMN_PX);
  const steps = CARD_WIDTHS.map((w) => WIDTH_COLUMNS[w]).filter((c) => c >= WIDTH_COLUMNS[min]);
  return steps.find((c) => c >= want) ?? 12;
}

/** Odhad šířky textu v px (průměrná šířka znaku podle velikosti písma). */
export const textPx = (text: string | undefined, fontPx = 15): number => (text ?? "").length * fontPx * 0.58;

let measurer: CanvasRenderingContext2D | null | undefined;
let measureFamily = "";
const measured = new Map<string, number>();

/** Skutečná šířka textu v px písmem karty; bez plátna (testy) odhad textPx. */
export function measureText(text: string, fontPx: number, el?: Element, weight = 400): number {
  if (measurer === undefined) {
    try {
      measurer = document.createElement("canvas").getContext?.("2d") ?? null;
    } catch {
      measurer = null;
    }
  }
  if (!measurer) return textPx(text, fontPx);
  if (!measureFamily && el?.isConnected) measureFamily = getComputedStyle(el).fontFamily;
  const font = `${weight} ${fontPx}px ${measureFamily || "sans-serif"}`;
  const key = `${font}|${text}`;
  let w = measured.get(key);
  if (w === undefined) {
    measurer.font = font;
    w = measurer.measureText(text).width;
    if (!(w >= 0)) return textPx(text, fontPx);
    if (measured.size > 2000) measured.clear();
    measured.set(key, w);
  }
  return w;
}

/** Je karta v náhledu editoru karty HA (dialog úprav)? Prochází nahoru i přes shadow DOM. */
export function inEditorPreview(el: Element): boolean {
  let node: Node | null = el;
  while (node) {
    if (node instanceof Element && /^(HUI-CARD-PREVIEW|HUI-DIALOG-EDIT-CARD)$/.test(node.tagName)) return true;
    node = node.parentNode ?? (node instanceof ShadowRoot ? node.host : null);
  }
  return false;
}
const OFF_STATES = new Set(["off", "closed", "locked", "idle", "standby", "paused", "not_home"]);

/** Stav entity pro kartu. Neznámé stavy (čísla, „heat“…) se berou jako zapnuto. */
export function entityStatus(hass: HomeAssistant | undefined, entityId: string | undefined): EntityStatus {
  if (!entityId) return "none";
  const s = hass?.states?.[entityId];
  if (!s) return "missing";
  if (s.state === "unavailable" || s.state === "unknown") return "unavailable";
  return OFF_STATES.has(s.state) ? "off" : "on";
}

/** Události, které karta bez oprávnění (allowed_users) zadrží. */
const DENIED_EVENTS = ["pointerdown", "pointerup", "click", "dblclick", "contextmenu", "keydown", "keyup"];

interface Held {
  value: unknown;
  until: number;
}

/** Chyba kódu ze služby HA (zámek, ústředna): chybí kód, špatný kód, kód nemá tvar podle code_format. */
export function codeError(err: unknown): "code_required" | "invalid_code" | "code_format" | "" {
  const o = err && typeof err === "object" ? (err as { translation_key?: unknown; message?: unknown }) : undefined;
  const key = o?.translation_key;
  const msg = String(o?.message ?? "");
  if (key === "code_arm_required" || /requires a code/i.test(msg)) return "code_required";
  if (key === "invalid_code" || /invalid[_ ]code/i.test(msg)) return "invalid_code";
  if (key === "add_default_code" || /doesn't match pattern/i.test(msg)) return "code_format";
  return "";
}

/** Karta ve skupině se překreslila (parts skupiny: vi-stack-card.ts). */
export const STACK_EVENT = "vi-stack-card-updated";

export abstract class ViCardBase<C extends LovelaceCardConfig = LovelaceCardConfig> extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @state() protected config?: C;
  @state() protected configError = "";
  @state() protected serviceError = "";
  private held = new Map<string, Held>();
  private lastStates = new Map<string, HassEntity | undefined>();
  private holdTimer?: number;

  /** Ověří konfiguraci; vrátí klíč chybové hlášky (i18n), nebo "" když je v pořádku. */
  protected validateConfig(config: C): string {
    return config ? "" : "card.error_config";
  }

  /** Entity, jejichž změna kartu překreslí. */
  protected abstract watchedEntities(): (string | undefined)[];

  /** Vlastní obsah karty. */
  protected abstract renderCard(): TemplateResult;

  setConfig(config: C): void {
    // Nikdy nevyhazovat výjimku: chybu ukážeme v kartě.
    try {
      const error = config && typeof config === "object" ? this.validateConfig(config) : "card.error_config";
      this.configError = error;
      this.config = { ...config };
      markExplicitIcons(this, config);
    } catch (err) {
      this.configError = "card.error_config";
      console.error("Vi:", err);
    }
  }

  protected t(key: string, vars?: Record<string, string>): string {
    return localize(this.hass, key, vars);
  }

  protected stateOf(entityId: string | undefined): HassEntity | undefined {
    return entityId ? this.hass?.states?.[entityId] : undefined;
  }

  protected statusOf(entityId: string | undefined): EntityStatus {
    return entityStatus(this.hass, entityId);
  }

  /** Podrží novou hodnotu (např. po puštění posuvníku), dokud HA nepotvrdí, nejvýš 2 s. */
  protected hold(key: string, value: unknown, ms = HOLD_MS): void {
    this.held.set(key, { value, until: Date.now() + ms });
    window.clearTimeout(this.holdTimer);
    this.holdTimer = window.setTimeout(() => this.requestUpdate(), ms + 20);
    this.requestUpdate();
  }

  /** Vrátí drženou hodnotu, nebo skutečnou ze stavu HA (když ji HA potvrdil nebo čas vypršel). */
  protected heldValue<T>(key: string, actual: T): T {
    const h = this.held.get(key);
    if (!h) return actual;
    if (Date.now() > h.until || h.value === actual) {
      this.held.delete(key);
      return actual;
    }
    return h.value as T;
  }

  protected isHolding(key: string): boolean {
    const h = this.held.get(key);
    return !!h && Date.now() <= h.until;
  }

  /** Zavolá službu HA. Při chybě vrátí držené hodnoty a ukáže hlášku; nikdy nevyhodí výjimku. */
  protected async callService(
    domain: string,
    service: string,
    data: Record<string, unknown>,
    heldKeys: string[] = [],
  ): Promise<boolean> {
    if (this.controlDenied()) return false;
    try {
      if (!this.hass?.callService) throw new Error("callService not available");
      this.serviceError = "";
      // Během tažení světlo mezi kroky plynule prolíná (kdo prolnutí neumí, tomu ho HA odfiltruje).
      const fade = liveSend.active && domain === "light" && service === "turn_on";
      await this.hass.callService(domain, service, fade ? { transition: LIGHT_FADE_S, ...data } : data);
      return true;
    } catch (err) {
      if (domain === "update" && connectionLost(err)) return true;
      heldKeys.forEach((k) => this.held.delete(k));
      this.serviceError = this.serviceErrorText(err) || this.t("card.error_service");
      console.error("Vi:", err);
      this.requestUpdate();
      return false;
    }
  }

  /**
   * Srozumitelná hláška k chybě služby podle translation_key HA; "" = obecná „HA změnu nepřijal“. Chyby kódu
   * (zámek, ústředna) umí každá karta (návrh 38, bod 6); karta může přidat vlastní.
   */
  protected serviceErrorText(err: unknown): string {
    const k = codeError(err);
    return k ? this.t(`card.err_${k}`) : "";
  }

  /** Sledované entity karty a entita výstrahy záře kolem karty. */
  private allWatched(): (string | undefined)[] {
    const rules = this.auraConfig()?.rules;
    return [...this.watchedEntities(), this.auraConfig()?.entity, ...(Array.isArray(rules) ? rules.map((r) => r?.entity) : [])];
  }

  /** Kartu smí ovládat jen vybraní uživatelé (allowed_users, koment O141); omezuje kartu, ne entitu v HA. */
  protected controlDenied(): boolean {
    const list = (this.config as { allowed_users?: unknown } | undefined)?.allowed_users;
    return Array.isArray(list) && list.length > 0 && !list.includes(this.hass?.user?.id);
  }

  /** Bez oprávnění se ťuknutí, podržení ani klávesa k prvkům karty nedostanou; ťuknutí řekne proč. */
  private readonly onDenied = (e: Event): void => {
    if (!this.controlDenied()) return;
    if (e instanceof KeyboardEvent && !["Enter", " "].includes(e.key) && !e.key.startsWith("Arrow")) return;
    e.stopImmediatePropagation();
    if (e.type !== "pointerdown") e.preventDefault();
    if (e.type === "click") this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: this.t("card.denied") }, bubbles: true, composed: true }));
  };

  private lastLang?: string;

  /** Karta si sama řekla o překreslení (requestUpdate() beze jména: otevřené okno, časovač, chyba služby). */
  protected repaintAsked = false;

  requestUpdate(name?: PropertyKey, oldValue?: unknown, options?: PropertyDeclaration): void {
    if (name === undefined) this.repaintAsked = true;
    super.requestUpdate(name, oldValue, options);
  }

  protected shouldUpdate(changed: PropertyValues): boolean {
    // Karty v otevřených popupech dostanou nový hass i od ostatních karet Vi.
    if (changed.has("hass")) shareHass(this.hass);
    // Žádost beze jména není v changed vidět; nový hass ve stejném okamžiku ji nesmí spolknout.
    const asked = this.repaintAsked;
    this.repaintAsked = false;
    if (asked || !changed.has("hass") || changed.size > 1 || !this.lastStates.size) return true;
    // Jen hass: překreslit, když se změnila některá sledovaná entita nebo jazyk uživatele.
    const lang = this.hass?.locale?.language ?? this.hass?.language;
    if (lang !== this.lastLang) return true;
    return this.allWatched().some((id) => id && this.hass?.states?.[id] !== this.lastStates.get(id));
  }

  protected willUpdate(changed: PropertyValues): void {
    takeRelTime();
    this.lastStates.clear();
    this.lastLang = this.hass?.locale?.language ?? this.hass?.language;
    for (const id of this.allWatched()) if (id) this.lastStates.set(id, this.hass?.states?.[id]);
    // Tokeny karty (style:) se nastaví před vykreslením, aby je karta mohla číst (tokenValue).
    if (changed.has("config") && this.config) {
      const c = this.config as C & { style?: unknown };
      const own = cardTokens(c.style);
      // Vlastní barvy karty: dopočítat čitelnost proti výsledným tokenům (tokens/readable.ts).
      const fix = Object.keys(own).some((k) => /^(color-|status-|glass-|glow-corner-|text-dim)/.test(k)) ? readableTokens({ ...getTokens(), ...own }, currentBackground()) : {};
      this.customProps = applyCardTokens(this, { ...own, ...fix }, this.customProps);
    }
    const denied = this.controlDenied();
    this.toggleAttribute("data-denied", denied);
    // Text místo stavu kreslí styl (card-styles.ts), ať platí ve všech podobách a kartách stejně.
    if (denied) this.style.setProperty("--_denied", JSON.stringify(this.t("card.denied")));
    else this.style.removeProperty("--_denied");
    // Povrch karty: plný (výchozí) nebo sklo (Nastavení Vi → Povrch, nebo style: glass-mode).
    this.toggleAttribute("data-glass", this.tokenValue("glass-mode") === "glass");
  }

  /**
   * Výsledná hodnota tokenu pro tuto kartu (vlastní vzhled > můj vzhled > výchozí vzhled > vestavěná).
   * Pro volby, které mění obsah karty (styl ikon, probarvení), ne jen CSS.
   */
  protected tokenValue(name: TokenName): string {
    const own = (this.config as { style?: Record<string, unknown> } | undefined)?.style?.[name];
    if (typeof own === "string" && own) return own;
    try {
      const v = getComputedStyle(this).getPropertyValue(cssVar(name)).trim();
      if (v) return v;
    } catch {
      // mimo prohlížeč
    }
    return TOKEN_DEFAULTS[name];
  }

  private onTokens = () => this.requestUpdate();

  /** Ikona právě vykreslená v záhlaví (editor ji ukáže v poli Ikona, koment O192). */
  shownIcon?: string;

  shownIconConfig(): C | undefined {
    return this.config;
  }

  /** Obnovení textu „před 5 min“. */
  private agoTimer?: number;

  /** Historie upřesnila, kdy se stav změnil (core/last-change.ts). */
  private onChangedAt = (e: Event): void => {
    if (this.lastStates.has((e as CustomEvent<string>).detail)) this.requestUpdate();
  };

  /** Karta přes celou obrazovku (Fotorámeček): v záložce typu Panel bez odstupu. */
  protected fillsPanel(): boolean {
    return false;
  }

  connectedCallback(): void {
    super.connectedCallback();
    addIconCard(this);
    // V náhledu editoru HA bez rozmazaného skla: Chrome ho v dialogu přepočítává při každém
    // překreslení (i při najetí myší na odkaz) a karta problikává (22. 11. 2026).
    this.toggleAttribute("data-in-editor", inEditorPreview(this));
    this.toggleAttribute("data-panel-view", !this.fillsPanel() && inPanelView(this));
    window.addEventListener(TOKENS_EVENT, this.onTokens);
    window.addEventListener(CHANGED_AT_EVENT, this.onChangedAt);
    if (this.hasUpdated) this.requestUpdate();
    for (const k of DENIED_EVENTS) this.addEventListener(k, this.onDenied, true);
  }

  // ---------- záře kolem karty (DESIGN.md, Nastavení Vi bod 14) ----------

  protected auraConfig(): AuraConfig | undefined {
    const a = (this.config as { aura?: unknown } | undefined)?.aura;
    return a && typeof a === "object" ? (a as AuraConfig) : undefined;
  }

  /** Je karta „zapnutá“ pro záři s when: on. Výchozí: hlavní entita karty. */
  protected auraOn(): boolean {
    return this.statusOf((this.config as { entity?: string } | undefined)?.entity) === "on";
  }

  /** Svítí záře právě teď? (mode off → nikdy; when: always / on / alert) */
  protected auraActive(): boolean {
    const a = this.auraConfig();
    if (a?.mode === "off") return false;
    const when = a?.when ?? "always";
    if (when === "on") return this.auraOn();
    // Podle stavu: svítí jen se splněným pravidlem (vyřeší renderAura).
    if (when === "state") return false;
    if (when === "alert") {
      const s = this.stateOf(a?.entity);
      return !!s && s.state === (a?.state ?? "on");
    }
    return true;
  }

  protected renderAura(): TemplateResult {
    const a = this.auraConfig();
    const style = (this.config as { style?: Record<string, unknown> } | undefined)?.style;
    // mode: on bez vlastní síly: použije se rozumná síla 0,5 (výchozí vzhled může mít záři vypnutou = 0).
    const forcedOpacity = a?.mode === "on" && style?.["glow-aura-opacity"] === undefined ? "--vi-glow-aura-opacity: 0.5" : "";
    // Animace podle stavu: splněné pravidlo záři rozsvítí s vlastní animací, rychlostí a barvou.
    const rule = a?.mode === "off" || a?.rules_off ? undefined : pickRule(a?.rules, this.hass, (this.config as { entity?: string } | undefined)?.entity);
    // Pravidlo „Bez animace“ (koment 399): záře zhasne.
    if (rule?.animation === "off") return html`<div class="aura" part="aura" aria-hidden="true"></div>`;
    if (rule) {
      const anim = rule.animation && rule.animation !== "static" ? rule.animation : "none";
      const color = rule.color && /^[#a-z0-9(),.%\s-]+$/i.test(rule.color) ? `--vi-glow-aura-color: ${rule.color};` : "";
      const ro = ruleOpacity(rule.intensity);
      const rs = ruleSize(rule.size);
      const op =
        ro !== undefined ? `--vi-glow-aura-opacity: ${ro};` : style?.["glow-aura-opacity"] === undefined ? "--vi-glow-aura-opacity: 0.6;" : "";
      const size = rs ? `--vi-glow-aura-size: ${rs};` : "";
      return html`<div
        class="aura active"
        part="aura"
        aria-hidden="true"
        style="--vi-glow-aura-animation: ${anim}; --vi-glow-aura-speed: ${ruleSpeed(rule.speed)}; ${color} ${op} ${size}"
      ></div>`;
    }
    return html`<div class="aura ${this.auraActive() ? "active" : ""}" part="aura" aria-hidden="true" style=${forcedOpacity}></div>`;
  }

  render() {
    if (!this.config) return html``;
    if (this.configError) return this.renderMessage(this.t(this.configError));
    try {
      const fonts = this.textStyles();
      return html`${fonts ? html`<style .textContent=${fonts}></style>` : ""}${this.auraOutside() ? this.renderAura() : ""}${withTileIcon(this, () => this.renderCard())}`;
    } catch (err) {
      console.error("Vi:", err);
      return this.renderMessage(this.t("card.error_render"));
    }
  }

  /** Záře kolem karty se kreslí vedle karty (přes celého hostitele); Tlačítko s obrysem podle ikony si ji kreslí samo. */
  protected auraOutside(): boolean {
    return true;
  }

  /**
   * Písmo jednotlivých textů (Vzhled → Písmo, `fonts:`): karta vrátí své texty a selektory
   * (core/text-styles.ts). Výchozí: žádné.
   */
  protected textEntries(): { selector: string; style: TextStyle | undefined; svg?: boolean }[] {
    return [];
  }

  private textStyles(): string {
    try {
      return textStylesCss(this.textEntries());
    } catch {
      return "";
    }
  }

  /** Karta jen s hláškou (chybná konfigurace, chyba vykreslení). */
  protected renderMessage(text: string): TemplateResult {
    return html`<div class="card"><div class="err" role="alert">${text}</div></div>`;
  }

  private customProps: string[] = [];

  /** Přizpůsobení z YAML: tokeny karty (style:) a vlastní CSS (css:). */
  protected updated(changed: PropertyValues): void {
    window.clearTimeout(this.agoTimer);
    if (takeRelTime() && this.isConnected) this.agoTimer = window.setTimeout(() => this.requestUpdate(), 30_000);
    // Vodorovně posuvné pásy: ochrana proti posunutí při rolování stránky (koment 612).
    guardScrollers(this.renderRoot);
    // Skupina Vi podle toho rozsvítí svou záři (koment O311).
    if (this.hasAttribute("data-in-stack")) this.dispatchEvent(new CustomEvent(STACK_EVENT));
    if (!changed.has("config") || !this.config) return;
    const c = this.config as C & { css?: unknown };
    applyCustomCss(this.renderRoot as ShadowRoot, sanitizeCss(c.css));
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    removeIconCard(this);
    window.removeEventListener(TOKENS_EVENT, this.onTokens);
    window.removeEventListener(CHANGED_AT_EVENT, this.onChangedAt);
    for (const k of DENIED_EVENTS) this.removeEventListener(k, this.onDenied, true);
    window.clearTimeout(this.holdTimer);
    window.clearTimeout(this.agoTimer);
  }
}
