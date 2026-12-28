// Skupinové karty Vi (22. 11. 2026): Vi – Vertical (vi-vertical-stack-card) a Vi – Horizontal
// (vi-horizontal-stack-card) – jako Vertical / Horizontal stack in card. Jedna skleněná karta Vi,
// uvnitř libovolné karty (Vi i jiné) bez vlastního pozadí a rámečku. Vnořené karty vytváří HA
// (loadCardHelpers), editor je vestavěný editor skupin karet HA (seznam karet se záložkami).
import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import type { HomeAssistant } from "../core/types";
import { tv } from "../tokens/tokens";
import { localize } from "../core/localize";
import { TOKENS_EVENT } from "../tokens/engine";
import { STACK_EVENT, withWidth } from "../core/card-base";
import { viEditorClosed, viEditorOpened } from "../core/custom-cards";
import { createCards, type CardEl, type CardHelpers } from "../core/create-card";
import { inPanelView, panelViewStyles } from "../core/panel-view";
import { CARD_WIDTHS, widthsFrom, type CardWidth } from "../core/card-base";
import { SECTION_ICONS, renderSections } from "../editor/editor-base";
import { segmentedField, switchField } from "../editor/fields";
import { editorStyles } from "../editor/editor-styles";
import { textStylesCss, type TextStyle } from "../core/text-styles";
import { renderTextStyle } from "../editor/font-settings";
import { iconField } from "../editor/fields";

export const VSTACK_CARD_TYPE = "vi-vertical-stack-card";
export const HSTACK_CARD_TYPE = "vi-horizontal-stack-card";

interface StackConfig {
  type: string;
  cards?: Record<string, unknown>[];
  title?: string;
  /** Ikona před názvem skupiny (koment O69). */
  icon?: string;
  /** Písmo názvu (Vzhled → Písmo → Název), jako u ostatních karet. */
  fonts?: { name?: TextStyle };
  /** Ohraničit vnořené karty (vlastní pozadí a rámeček), jinak jedna společná karta. */
  borders?: boolean;
  /** Rámeček a sklo samotné skupiny (výchozí zapnuto); false = jen neviditelný obal. */
  frame?: boolean;
  /** Boční okraj skupiny kolem spojených karet (výchozí zapnuto); false = obsah stejně velký jako u karty mimo skupinu. */
  side_padding?: boolean;
  /** Horizontal: karty se vykreslí v šířce card_width a zmenší se, aby se vešly (výchozí zapnuto). */
  scale?: boolean;
  card_width?: number;
  /** Šířka skupiny v sekcích HA (stejné možnosti jako u karet). */
  width?: string;
}

export const STACK_EDITOR = "vi-stack-card-editor";
type Helpers = CardHelpers;

export class ViStackCard extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @state() private config?: StackConfig;
  @state() private cards: CardEl[] = [];
  protected horizontal = false;
  /** Barva záře podle první zapnuté vnořené karty; undefined = nic nesvítí (koment O311). */
  @state() private glow?: string;
  private build = 0;

  /** Editor: volby Vi a pod nimi vestavěný editor skupin karet HA (karty se záložkami, výběr, YAML). */
  static getConfigElement(): HTMLElement {
    return document.createElement(STACK_EDITOR);
  }

  /** Vestavěný editor skupin karet HA. */
  static async haStackEditor(): Promise<HTMLElement> {
    const tag = "hui-vertical-stack-card";
    if (!customElements.get(tag)) {
      const load = (window as unknown as { loadCardHelpers?: () => Promise<Helpers> }).loadCardHelpers;
      if (load) (await load()).createCardElement({ type: "vertical-stack", cards: [] });
      await customElements.whenDefined(tag);
    }
    const C = customElements.get(tag) as unknown as { getConfigElement: () => Promise<HTMLElement> };
    return C.getConfigElement();
  }

  static getStubConfig(): Record<string, unknown> {
    return { cards: [] };
  }

  setConfig(config: StackConfig): void {
    this.config = { ...config, cards: Array.isArray(config?.cards) ? config.cards : [] };
    void this.buildCards();
  }

  getCardSize(): number {
    return this.horizontal ? 4 : Math.max(1, this.cards.length * 3);
  }

  getGridOptions() {
    return withWidth(this.config?.width, { columns: 12, min_columns: 6, rows: "auto" });
  }

  private async buildCards(): Promise<void> {
    const n = ++this.build;
    const list = this.config?.cards ?? [];
    const els = await createCards(list);
    if (n !== this.build) return;
    this.toggleAttribute("data-borders", this.config?.borders === true);
    this.toggleAttribute("data-noframe", this.config?.frame === false);
    this.toggleAttribute("data-noside", this.config?.side_padding === false);
    for (const el of els) {
      // Vnořená karta bez vlastního pozadí, rámečku a stínu (karty Vi i ha-card), pokud nechce ohraničení.
      if (!this.config?.borders) {
        el.setAttribute("data-in-stack", "");
        el.style.setProperty("--ha-card-background", "transparent");
        el.style.setProperty("--ha-card-border-width", "0");
        el.style.setProperty("--ha-card-box-shadow", "none");
      }
      el.addEventListener(STACK_EVENT, this.readGlow);
      if (this.hass) el.hass = this.hass;
    }
    this.cards = els;
  }

  protected updated(changed: PropertyValues): void {
    if (changed.has("hass")) for (const el of this.cards) el.hass = this.hass;
    if (changed.has("cards") || changed.has("config")) {
      this.observe();
      this.readGlow();
    }
    if (this.hasAttribute("data-in-stack")) this.dispatchEvent(new CustomEvent(STACK_EVENT));
  }

  /** Vnořené karty vlastní záři nemají, svítí za ně skupina: barva stavu první zapnuté karty. */
  private readGlow = (): void => {
    // Karta s obrácenou září (Zámek, glow_when) říká atributem data-glow, jestli právě svítí.
    const on = this.cards
      .map((el) => {
        const own = el.getAttribute("data-glow");
        return own === "off" ? null : el.shadowRoot?.querySelector<HTMLElement>(own === "on" ? ".card" : ".card.on");
      })
      .find((x) => !!x);
    this.glow = on ? on.style.getPropertyValue("--vi-state-color").trim() || on.style.getPropertyValue("--_state").trim() : undefined;
  };

  // ---------- Horizontal: karty v normální šířce, zmenšené, aby se vešly ----------
  private ro?: ResizeObserver;

  private scaling(): boolean {
    return this.horizontal && this.config?.scale !== false;
  }

  private observe(): void {
    this.ro?.disconnect();
    if (!this.horizontal || typeof ResizeObserver === "undefined") return;
    this.ro = new ResizeObserver(() => this.fit());
    for (const slot of this.renderRoot.querySelectorAll<HTMLElement>(".slot")) {
      this.ro.observe(slot);
      const inner = slot.firstElementChild as HTMLElement | null;
      if (inner) this.ro.observe(inner);
    }
    this.fit();
  }

  private fit(): void {
    const base = Math.max(200, Math.min(800, Number(this.config?.card_width) || 380));
    for (const slot of this.renderRoot.querySelectorAll<HTMLElement>(".slot")) {
      const inner = slot.firstElementChild as HTMLElement | null;
      if (!inner) continue;
      // Zmenšují se jen karty, které se jinak kreslí přes celou šířku (malé karty jako Tlačítko ne).
      const wide = this.columnsOf(inner.firstElementChild) >= 12;
      const w = slot.clientWidth;
      const s = this.scaling() && wide && w > 0 && w < base ? w / base : 1;
      // Zmenšená karta leží nad slotem (absolutně), slot má jen její zmenšenou výšku: nic se neořezává,
      // stín a záře karty zůstanou celé (rušivé pruhy u vnořených karet).
      inner.classList.toggle("scaled", s < 1);
      inner.style.width = s < 1 ? `${base}px` : "";
      inner.style.transform = s < 1 ? `scale(${s.toFixed(4)})` : "";
      slot.style.height = s < 1 ? `${Math.ceil(inner.offsetHeight * s)}px` : "";
    }
  }

  /** Šířka vnořené karty ve sloupcích (12 = celá). Cizí karty (HA) mají vždy celou šířku. */
  private columnsOf(el: Element | null | undefined): number {
    if (!el || !el.tagName.startsWith("VI-")) return 12;
    try {
      const cols = (el as HTMLElement & { getGridOptions?: () => { columns?: number | string } }).getGridOptions?.().columns;
      return typeof cols === "number" ? Math.max(1, Math.min(12, cols)) : 12;
    } catch {
      return 12;
    }
  }

  private onTokens = () => this.surface();

  /** Povrch: plný (výchozí) nebo sklo, podle tokenu glass-mode. */
  private surface(): void {
    let mode = "";
    try {
      mode = getComputedStyle(this).getPropertyValue("--vi-glass-mode").trim();
    } catch {
      // mimo prohlížeč
    }
    this.toggleAttribute("data-glass", mode === "glass");
  }

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener(TOKENS_EVENT, this.onTokens);
    this.toggleAttribute("data-panel-view", inPanelView(this));
    this.surface();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener(TOKENS_EVENT, this.onTokens);
    this.ro?.disconnect();
  }

  render(): TemplateResult {
    return html`<div class="card ${this.horizontal ? "h" : "v"} ${this.glow !== undefined ? "on" : ""}" part="card" style=${this.glow ? `--_state:${this.glow}` : nothing}>
      ${this.config?.fonts?.name ? html`<style>${textStylesCss([{ selector: ".title .tt", style: this.config.fonts.name }])}</style>` : nothing}
      ${this.config?.title || this.config?.icon
        ? html`<div class="title">${this.config.icon ? html`<vi-icon class="ti" .icon=${this.config.icon}></vi-icon>` : nothing}<span class="tt">${this.config.title ?? ""}</span></div>`
        : nothing}
      <div class="stack">
        ${this.cards.map((el) => {
          // Šířka karty: ve Vertical podíl šířky (úzké karty se řadí vedle sebe), v Horizontal poměr šířek.
          const cols = this.columnsOf(el);
          const style = this.horizontal ? `flex-grow:${cols}` : `--cols:${cols}`;
          return html`<div class="slot" style=${style}><div class="inner">${el}</div></div>`;
        })}
      </div>
    </div>`;
  }

  static styles = css`
    ${panelViewStyles}
    :host {
      display: block;
    }
    .card {
      --_state: ${tv("color-accent-2")};
      position: relative;
      padding: ${tv("space-panel")};
      border-radius: ${tv("radius-card")};
      border: ${tv("border-width")} solid ${tv("color-border")};
      background:
        linear-gradient(160deg, ${tv("color-surface-1")} 0%, ${tv("color-surface-2")} 40%, ${tv("color-surface-3")} 100%),
        ${tv("color-surface-base")};
      box-shadow:
        ${tv("shadow-card")},
        inset 0 1px 0 ${tv("color-highlight")};
      color: ${tv("color-text")};
      font-family: ${tv("font-body")};
    }
    .card > * {
      position: relative;
    }
    /* Záře v rohu jako u karet, jen když svítí některá vnořená karta. Ohraničené karty mají svou. */
    .card::before {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
      opacity: 0;
      transition: opacity ${tv("motion-slow")} ${tv("motion-ease")};
      background: radial-gradient(
        160% 115% at 0% 0%,
        color-mix(in srgb, var(--_state) min(100%, calc(${tv("glow-corner-opacity")} * 180%)), transparent),
        transparent 68%
      );
    }
    .card.on::before {
      opacity: var(--vi-glow-level, 1);
    }
    :host([data-borders]) .card::before,
    :host([data-noframe]) .card::before,
    :host([data-in-stack]) .card::before {
      display: none;
    }
    /* Povrch Sklo (Nastavení Vi → Povrch). */
    :host([data-glass]) .card {
      background:
        linear-gradient(160deg, ${tv("color-surface-1")} 0%, ${tv("color-surface-2")} 40%, ${tv("color-surface-3")} 100%),
        var(--vi-glass-underlay, transparent);
      backdrop-filter: var(--vi-glass-backdrop, blur(${tv("glass-blur")}) saturate(${tv("glass-saturate")}));
    }
    .title {
      display: flex;
      align-items: center;
      gap: ${tv("space-row")};
      padding: ${tv("space-panel")} ${tv("space-card")} 0;
      font-size: ${tv("font-size-title")};
      font-weight: ${tv("font-weight-title")};
    }
    .title .ti {
      flex: none;
      --vi-icon-size: 1.1em;
      color: ${tv("color-text-muted")};
    }
    /* Bez rámečku skupiny (frame: false) je skupina jen neviditelný obal. Vnořená skupina ve skupině
       nemá vlastní sklo. Rámeček skupiny a ohraničení vnořených karet jsou dvě nezávislé volby. */
    :host([data-noframe]) .card,
    :host([data-noframe][data-glass]) .card,
    :host([data-in-stack]) .card,
    :host([data-in-stack][data-glass]) .card {
      padding: 0;
      background: none;
      border-color: transparent;
      box-shadow: none;
      backdrop-filter: none;
    }
    /* Bez bočního okraje: spojené karty mají svůj. Ohraničené karty okraj od rámečku skupiny potřebují. */
    :host([data-noside]:not([data-borders])) .card {
      padding-inline: 0;
    }
    /* Text vnořené skupiny bez rámečku na tmavém povrchu skupiny (dědí se dovnitř). */
    :host(:not([data-noframe])) .stack {
      --_on-surface: ${tv("color-text")};
    }
    /* Skupina bez rámečku: nadpis leží na pozadí stránky, barvu má podle motivu HA (koment O193). */
    :host([data-noframe]) .title {
      padding-inline: ${tv("space-panel")};
      color: var(--_on-surface, var(--primary-text-color, ${tv("color-text")}));
    }
    :host([data-noframe]) .title .ti {
      color: inherit;
    }
    .stack {
      --gap: ${tv("space-panel")};
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: var(--gap);
    }
    :host([data-borders]) .stack {
      --gap: ${tv("space-gap-small")};
    }
    .card.v .slot {
      /* Podíl šířky podle šířky karty (12 sloupců = celá). */
      width: calc((100% + var(--gap)) * var(--cols, 12) / 12 - var(--gap));
      min-width: 0;
    }
    .card.h .stack {
      flex-wrap: nowrap;
    }
    .card.h .slot {
      flex-shrink: 1;
      flex-basis: 0;
      min-width: 0;
      position: relative;
    }
    .inner {
      transform-origin: top left;
    }
    .inner.scaled {
      position: absolute;
      top: 0;
      left: 0;
    }
  `;
}

export class ViVerticalStackCard extends ViStackCard {}
export class ViHorizontalStackCard extends ViStackCard {
  protected horizontal = true;
}

/**
 * Editor skupinové karty: nahoře volby Vi (ohraničení, zmenšení v Horizontal), pod nimi vestavěný
 * editor skupin karet HA. Tomu se předává konfigurace bez voleb Vi (jinak by ji odmítl) a jeho
 * změny se s volbami Vi zase spojí.
 */
export class ViStackCardEditor extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  /** Konfigurace dashboardu od HA: vestavěný editor ji potřebuje pro výběr karty po „+“ (jinak je prázdný). */
  @property({ attribute: false }) lovelace?: unknown;
  @state() private config?: StackConfig;
  /** Otevřené sekce (jako u ostatních karet). */
  @state() private open: Partial<Record<string, boolean>> = { cards: true };
  private inner?: HTMLElement & { hass?: HomeAssistant; lovelace?: unknown; setConfig?: (c: unknown) => void };

  setConfig(config: StackConfig): void {
    this.config = { ...config };
    this.inner?.setConfig?.(this.haPart());
  }

  /** Konfigurace pro editor HA (bez voleb Vi). */
  private haPart(): Record<string, unknown> {
    const { borders: _b, scale: _s, card_width: _w, width: _wd, frame: _f, side_padding: _sp, icon: _i, fonts: _fo, ...rest } = this.config ?? ({} as StackConfig);
    void _i;
    void _fo;
    void _f;
    void _sp;
    void _b;
    void _s;
    void _w;
    void _wd;
    return rest;
  }

  private emit(config: StackConfig): void {
    this.config = config;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }

  private set(key: "borders" | "scale" | "frame" | "side_padding" | "width" | "icon" | "fonts", value: boolean | string | object | undefined): void {
    const next = { ...(this.config ?? ({ type: "" } as StackConfig)) } as Record<string, unknown>;
    if (value === undefined) delete next[key];
    else next[key] = value;
    this.emit(next as unknown as StackConfig);
  }

  protected async firstUpdated(): Promise<void> {
    if (!(window as unknown as { loadCardHelpers?: unknown }).loadCardHelpers) return;
    const ed = (await ViStackCard.haStackEditor()) as HTMLElement & { hass?: HomeAssistant; lovelace?: unknown; setConfig?: (c: unknown) => void };
    ed.hass = this.hass;
    ed.lovelace = this.lovelace;
    ed.setConfig?.(this.haPart());
    ed.addEventListener("config-changed", (e) => {
      e.stopPropagation();
      const c = (e as CustomEvent<{ config: Record<string, unknown> }>).detail.config;
      const own = { borders: this.config?.borders, frame: this.config?.frame, side_padding: this.config?.side_padding, scale: this.config?.scale, card_width: this.config?.card_width, width: this.config?.width, icon: this.config?.icon, fonts: this.config?.fonts };
      const merged = { ...c, ...Object.fromEntries(Object.entries(own).filter(([, v]) => v !== undefined)) } as unknown as StackConfig;
      this.emit(merged);
    });
    this.inner = ed;
    this.renderRoot.querySelector(".ha")?.appendChild(ed);
  }

  protected updated(changed: PropertyValues): void {
    if (changed.has("hass") && this.inner) this.inner.hass = this.hass;
    if (changed.has("lovelace") && this.inner) this.inner.lovelace = this.lovelace;
  }

  connectedCallback(): void {
    super.connectedCallback();
    viEditorOpened(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    viEditorClosed();
  }

  render(): TemplateResult {
    // Sekce jako u ostatních karet (24. 11. 2026): Karty ve skupině, Vzhled, Rozložení.
    const t = (k: string) => localize(this.hass, k);
    const c = this.config;
    const horizontal = String(c?.type ?? "").includes("horizontal");
    const w = c?.width && (CARD_WIDTHS as string[]).includes(c.width) ? c.width : "auto";
    return renderSections(
      [
        {
          id: "cards",
          title: t("stack.ed_cards"),
          icon: "mdi:card-multiple-outline",
          // Koment O68: pole názvu v editoru HA nemá popisek – vlastní popisek nad ním (je v editoru HA první).
          body: html`${(window as unknown as { loadCardHelpers?: unknown }).loadCardHelpers ? html`<span class="label ha-title">${t("stack.title_label")}</span>` : nothing}<div class="ha">${(window as unknown as { loadCardHelpers?: unknown }).loadCardHelpers ? nothing : html`<p>${t("stack.yaml")}</p>`}</div>`,
        },
        {
          id: "appearance",
          title: t("editor.section_appearance"),
          icon: SECTION_ICONS.appearance,
          // Koment O69: ikona a písmo názvu jako u ostatních karet (název sám je v editoru HA nahoře).
          body: html`${iconField({ hass: this.hass, label: t("editor.icon"), value: c?.icon, onChange: (v) => this.set("icon", v || undefined) })}
            ${renderTextStyle({ t, label: t("editor.text_name"), value: c?.fonts?.name, sizeToken: "font-size-title", weightToken: "font-weight-title", onChange: (v) => this.set("fonts", v ? { ...(c?.fonts ?? {}), name: v } : undefined) })}
            ${switchField({ label: t("stack.frame"), checked: c?.frame !== false, onChange: (v) => this.set("frame", v ? undefined : false) })}
            ${switchField({ label: t("stack.borders"), checked: c?.borders === true, onChange: (v) => this.set("borders", v || undefined) })}
            ${c?.frame !== false && c?.borders !== true ? switchField({ label: t("stack.side_padding"), checked: c?.side_padding !== false, onChange: (v) => this.set("side_padding", v ? undefined : false) }) : nothing}`,
        },
        {
          id: "layout",
          title: t("editor.section_layout"),
          icon: SECTION_ICONS.layout,
          body: html`${segmentedField<"auto" | CardWidth>({
              ess: true, label: t("width.title"),
              value: w as "auto" | CardWidth,
              options: [{ value: "auto", label: t("width.auto") }, ...widthsFrom("half").map((v) => ({ value: v, label: t(`width.${v}`) }))],
              onChange: (v) => this.set("width", v === "auto" ? undefined : v),
            })}
            ${horizontal ? switchField({ label: t("stack.scale"), checked: c?.scale !== false, onChange: (v) => this.set("scale", v ? undefined : false) }) : nothing}`,
        },
      ],
      this.open,
      (open) => (this.open = open),
    );
  }

  static styles = [editorStyles];
}
