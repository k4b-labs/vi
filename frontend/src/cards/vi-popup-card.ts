// Karta Vi – Popup (krok B1, 23. 11. 2026; vzor Bubble Card pop-up, docs/vyzkum/popup.md).
// Na dashboardu je skrytá; otevře se, když adresa končí jejím hashem (např. #kuchyn) – akcí
// „Otevřít popup“ nebo „Přejít na“ #kuchyn z jakékoli karty, i z jiné stránky dashboardu
// (parts/popup-router.ts). Uvnitř libovolné karty (HA, Vi i cizí). V editoru a v režimu úprav
// dashboardu je vidět celý náhled (záhlaví a karty) s tlačítkem Otevřít.
// Okno samo je sdílený díl parts/popup.ts. Editor: volby Vi a vestavěný editor skupin karet HA
// (karty se přidávají tlačítkem +, mají záložky a jdou přesouvat).
import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import type { HomeAssistant } from "../core/types";
import { localize } from "../core/localize";
import { TOKEN_DEFAULTS, tv } from "../tokens/tokens";
import { shareHass } from "../parts/popup";
import { registerPopup, showPopupDef, unregisterPopup } from "../parts/popup-router";
import { normalizeHash, type HaAction } from "../core/actions";
import { createCards, type CardEl } from "../core/create-card";
import { ViStackCard } from "./vi-stack-card";
import { editorStyles } from "../editor/editor-styles";
import { SECTION_ICONS, renderSections } from "../editor/editor-base";
import { autosizeAreas } from "../editor/autosize";
import { clearButton, entityField, iconField, numberField, switchField, textField } from "../editor/fields";
import { inheritedValue, renderAppearance } from "../editor/appearance";
import { renderIconSettings } from "../editor/icon-settings";
import { controlSettingsStyles } from "../editor/control-settings";
import { renderTextStyle } from "../editor/font-settings";
import { applyCardTokens, cardTokens } from "../core/card-custom";
import { hasTextStyles, textDeclarations, type TextStyle } from "../core/text-styles";
import type { TokenGroup } from "../tokens/tokens";
import { actionField } from "../editor/action-field";
import { viEditorClosed, viEditorOpened } from "../core/custom-cards";

export const POPUP_CARD_TYPE = "vi-popup-card";
export const POPUP_CARD_EDITOR = "vi-popup-card-editor";

export interface PopupCardConfig {
  type: string;
  /** Adresa popupu, např. "#kuchyn". */
  hash?: string;
  name?: string;
  icon?: string;
  cards?: Record<string, unknown>[];
  /** Šířka okna uprostřed (px nebo CSS), jinak token size-popup-width. */
  width?: string | number;
  /** Klepnutí mimo okno ho zavře (výchozí ano). */
  close_outside?: boolean;
  /** Zavřít samo po tolika sekundách. */
  auto_close?: number;
  close_on_action?: boolean;
  open_action?: HaAction;
  close_action?: HaAction;
  trigger_entity?: string;
  trigger_state?: string;
  trigger_close?: boolean;
  /** Vzhled okna (tokeny), vlastní CSS, zobrazení a písmo názvu. */
  style?: Record<string, string>;
  css?: string;
  show_name?: boolean;
  fonts?: { name?: TextStyle };
}

export { normalizeHash };

export class ViPopupCard extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  /** HA: náhled v editoru a karty v režimu úprav dashboardu. */
  @property({ type: Boolean }) preview = false;
  @property({ type: Boolean }) editMode = false;
  @state() private config?: PopupCardConfig;
  /** Karty uvnitř pro náhled (jen v režimu úprav). */
  @state() private previewCards: CardEl[] = [];
  private built?: unknown;

  static getConfigElement(): HTMLElement {
    return document.createElement(POPUP_CARD_EDITOR);
  }

  static getStubConfig(): Record<string, unknown> {
    return { hash: "#popup", name: "Popup", cards: [] };
  }

  setConfig(config: PopupCardConfig): void {
    if (this.config) unregisterPopup(this.config);
    this.config = { ...config, hash: normalizeHash(config?.hash), cards: Array.isArray(config?.cards) ? config.cards : [] };
    if (this.isConnected) registerPopup(this.config);
  }

  getCardSize(): number {
    return this.editing() ? Math.max(1, (this.config?.cards?.length ?? 0) * 3) : 0;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 3, rows: "auto" };
  }

  private editing(): boolean {
    return this.preview || this.editMode || /[?&]edit=1/.test(location.search);
  }

  connectedCallback(): void {
    super.connectedCallback();
    // Na dashboardu karta jen ohlásí svou adresu; otevírá rozcestník (parts/popup-router.ts).
    if (this.config) registerPopup(this.config);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.config) unregisterPopup(this.config);
  }

  protected willUpdate(): void {
    // Náhled: karty uvnitř se vytvoří znovu jen po změně konfigurace karet.
    if (this.editing() && this.config && this.built !== this.config.cards) {
      const list = this.config.cards ?? [];
      this.built = list;
      void createCards(list).then((els) => {
        if (this.built !== list) return;
        for (const el of els) if (this.hass) el.hass = this.hass;
        this.previewCards = els;
      });
    }
  }

  private tokenProps: string[] = [];

  protected updated(changed: PropertyValues): void {
    if (changed.has("config")) this.tokenProps = applyCardTokens(this, cardTokens(this.config?.style), this.tokenProps);
    if (changed.has("hass")) {
      shareHass(this.hass);
      for (const el of this.previewCards) el.hass = this.hass;
    }
    // Skrytá karta nezabírá v sekci místo (HA skryje obal karty).
    const hidden = !this.editing();
    if (hidden !== this.hasAttribute("data-hidden")) {
      this.toggleAttribute("data-hidden", hidden);
      this.dispatchEvent(new CustomEvent("card-visibility-changed", { detail: { value: !hidden }, bubbles: true, composed: true }));
    }
  }

  /** Náhled v editoru a v režimu úprav: záhlaví popupu a karty uvnitř (vždy vidět, co upravuji). */
  render(): TemplateResult | typeof nothing {
    if (!this.editing()) return nothing;
    const c = this.config;
    const t = (k: string, v?: Record<string, string>) => localize(this.hass, k, v);
    return html`<div class="frame" part="card">
      <div class="head">
        ${c?.icon ? html`<vi-icon class="ticon" .icon=${c.icon} still></vi-icon>` : nothing}
        ${textDeclarations(c?.fonts?.name) ? html`<style .textContent=${`.ttext b { ${textDeclarations(c?.fonts?.name)} }`}></style>` : nothing}
        <span class="ttext">
          <b>${c?.show_name === false ? "" : c?.name || t("popup.name")}</b>
          <span>${c?.hash}</span>
        </span>
        <button type="button" class="open" @click=${() => c && showPopupDef(c, { preview: true })}>${t("popup.open")}</button>
      </div>
      <div class="body">
        ${this.previewCards.length ? this.previewCards.map((el) => html`<div class="slot">${el}</div>`) : html`<p class="empty">${t("popup.empty")}</p>`}
      </div>
    </div>`;
  }

  static styles = css`
    :host {
      display: block;
    }
    :host([data-hidden]) {
      display: none;
    }
    .frame {
      display: grid;
      gap: ${tv("space-panel")};
      padding: ${tv("space-panel")};
      border: ${tv("border-width")} dashed ${tv("color-border")};
      border-radius: ${tv("radius-card")};
      background:
        linear-gradient(160deg, ${tv("color-surface-1")}, ${tv("color-surface-3")}),
        ${tv("color-low-base")};
      color: ${tv("color-text")};
      font-family: ${tv("font-body")};
    }
    .head {
      display: flex;
      align-items: center;
      gap: ${tv("space-row")};
      padding-left: ${tv("space-panel")};
    }
    .ticon {
      --vi-icon-size: ${tv("size-button-icon")};
    }
    .ttext {
      display: grid;
      flex: 1;
      min-width: 0;
      font-size: ${tv("font-size-small")};
      color: ${tv("color-text-muted")};
    }
    .ttext b {
      font-size: ${tv("font-size-title")};
      color: ${tv("color-text")};
    }
    .body {
      display: grid;
      gap: ${tv("space-panel")};
    }
    .empty {
      margin: 0;
      padding: ${tv("space-section")};
      color: ${tv("color-text-muted")};
      text-align: center;
    }
    .open {
      min-height: ${tv("size-touch")};
      padding: 0 ${tv("space-section")};
      border: ${tv("border-width")} solid ${tv("color-border")};
      border-radius: ${tv("radius-row")};
      background: ${tv("color-control")};
      color: ${tv("color-text")};
      font: inherit;
      cursor: pointer;
    }
  `;
}

/** Editor: hash, název, ikona, šířka a zavírání; pod tím vestavěný editor skupin karet HA pro karty uvnitř. */
export class ViPopupCardEditor extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property({ attribute: false }) lovelace?: unknown;
  @state() private config?: PopupCardConfig;
  /** Otevřené sekce editoru (jako u ostatních karet). */
  @state() private open: Partial<Record<string, boolean>> = { content: true, cards: true };
  /** Skupiny Vzhledu otevřené k úpravám. */
  @state() private editingGroups = new Set<TokenGroup>();
  private inner?: HTMLElement & { hass?: HomeAssistant; lovelace?: unknown; setConfig?: (c: unknown) => void };

  setConfig(config: PopupCardConfig): void {
    this.config = { ...config };
    this.inner?.setConfig?.(this.haPart());
  }

  private haPart(): Record<string, unknown> {
    // Pole Název v editoru HA je název popupu (O261): bez předání by se psaný text hned smazal.
    return { type: "vertical-stack", ...(this.config?.name ? { title: this.config.name } : {}), cards: Array.isArray(this.config?.cards) ? this.config.cards : [] };
  }

  private emit(config: PopupCardConfig): void {
    this.config = config;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }

  private set(key: keyof PopupCardConfig, value: unknown): void {
    const next = { ...(this.config ?? ({ type: "" } as PopupCardConfig)) } as Record<string, unknown>;
    if (value === undefined || value === "") delete next[key];
    else next[key] = value;
    this.emit(next as unknown as PopupCardConfig);
    if (key === "name") this.inner?.setConfig?.(this.haPart());
  }

  protected async firstUpdated(): Promise<void> {
    if (!(window as unknown as { loadCardHelpers?: unknown }).loadCardHelpers) return;
    const ed = (await ViStackCard.haStackEditor()) as NonNullable<ViPopupCardEditor["inner"]>;
    ed.hass = this.hass;
    ed.lovelace = this.lovelace;
    ed.setConfig?.(this.haPart());
    ed.addEventListener("config-changed", (e) => {
      e.stopPropagation();
      const inner = (e as CustomEvent<{ config: { title?: string; cards?: Record<string, unknown>[] } }>).detail.config;
      const next: PopupCardConfig = { ...(this.config ?? ({ type: "" } as PopupCardConfig)), cards: inner.cards ?? [] };
      if (inner.title) next.name = inner.title;
      else delete next.name;
      this.emit(next);
      ed.setConfig?.(this.haPart());
    });
    this.inner = ed;
    this.renderRoot.querySelector(".ha")?.appendChild(ed);
  }

  protected updated(changed: PropertyValues): void {
    autosizeAreas(this.renderRoot);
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
    const t = (k: string) => localize(this.hass, k);
    const tt = (k: string, v?: Record<string, string>) => localize(this.hass, k, v);
    const c = this.config ?? ({ type: "" } as PopupCardConfig);
    const w = typeof c.width === "number" ? c.width : Number.parseFloat(String(c.width ?? ""));
    const S = SECTION_ICONS;
    return renderSections(
      [
        {
          id: "content",
          title: t("editor.section_content"),
          icon: S.content,
          body: html`
            ${textField({ label: t("popup.ed_hash"), value: c.hash, example: "#kuchyn", hint: t("popup.ed_hash_hint"), onChange: (v) => this.set("hash", v ? normalizeHash(v) : undefined) })}
            <div class="text-item">
              ${switchField({ label: t("editor.text_name"), checked: c.show_name !== false, onChange: (v) => this.set("show_name", v ? undefined : false) })}
              ${c.show_name === false ? nothing : textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: t("popup.name"), onChange: (v) => this.set("name", v) })}
            </div>
          `,
        },
        {
          id: "cards",
          title: t("popup.ed_cards"),
          icon: "mdi:card-multiple-outline",
          body: html`<div class="ha">${(window as unknown as { loadCardHelpers?: unknown }).loadCardHelpers ? nothing : html`<p>${t("stack.yaml")}</p>`}</div>`,
        },
        {
          id: "behavior",
          title: t("editor.section_behavior"),
          icon: S.behavior,
          body: html`
            ${switchField({ label: t("popup.ed_close_outside"), checked: c.close_outside !== false, onChange: (v) => this.set("close_outside", v ? undefined : false) })}
            ${switchField({ label: t("popup.ed_close_on_action"), checked: c.close_on_action === true, hint: t("popup.ed_close_on_action_hint"), onChange: (v) => this.set("close_on_action", v || undefined) })}
            ${numberField({ label: t("popup.ed_auto_close"), value: c.auto_close, min: 0, max: 3600, step: 1, hint: t("popup.ed_auto_close_hint"), placeholder: 0, onChange: (v) => this.set("auto_close", v || undefined) })}
            <p class="group-title">${t("popup.ed_actions")}</p>
            ${actionField({ t: tt, hass: this.hass, label: t("popup.ed_open_action"), value: c.open_action, defaultLabel: t("popup.ed_no_action"), onChange: (v) => this.set("open_action", v) })}
            ${actionField({ t: tt, hass: this.hass, label: t("popup.ed_close_action"), value: c.close_action, defaultLabel: t("popup.ed_no_action"), onChange: (v) => this.set("close_action", v) })}
            <p class="group-title">${t("popup.ed_trigger")}</p>
            <span class="hint">${t("popup.ed_trigger_hint")}</span>
            ${entityField({ hass: this.hass, label: t("popup.ed_trigger_entity"), value: c.trigger_entity, onChange: (v) => this.set("trigger_entity", v) })}
            ${c.trigger_entity
              ? html`${textField({ label: t("popup.ed_trigger_state"), value: c.trigger_state, placeholder: "on", onChange: (v) => this.set("trigger_state", v) })}
                ${switchField({ label: t("popup.ed_trigger_close"), checked: c.trigger_close === true, onChange: (v) => this.set("trigger_close", v || undefined) })}`
              : nothing}
          `,
        },
        {
          id: "appearance",
          title: t("editor.section_appearance"),
          icon: S.appearance,
          body: renderAppearance({
            style: c.style,
            editing: this.editingGroups,
            t: tt,
            setStyle: (st) => this.set("style", Object.keys(st).length ? st : undefined),
            setEditing: (g) => (this.editingGroups = g),
            groups: ["colors", "shape", "font", "effects", "icons"],
            hide: ["color-panel", "radius-panel", "radius-preset", "glow-corner-opacity"],
            groupCustom: { font: hasTextStyles(c.fonts) },
            onInherit: { font: () => this.set("fonts", undefined) },
            groupBody: {
              // Ikona záhlaví: jen styl ikon (Vi / klasické), velikosti dlaždic se popupu netýkají.
              icons: renderIconSettings({ style: c.style, inherited: inheritedValue, t: tt, setStyle: (st) => this.set("style", Object.keys(st).length ? st : undefined), only: "style" }),
              font: renderTextStyle({ t: tt, label: t("popup.ed_font_name"), value: c.fonts?.name, sizeToken: "font-size-title", weightToken: "font-weight-title", onChange: (v: TextStyle | undefined) => this.set("fonts", v ? { ...(c.fonts ?? {}), name: v } : undefined), open: true }),
            },
            extra: { icons: iconField({ hass: this.hass, label: t("popup.ed_icon"), value: c.icon, onChange: (v) => this.set("icon", v) }) },
          }),
        },
        {
          id: "layout",
          title: t("editor.section_layout"),
          icon: S.layout,
          body: numberField({ label: t("popup.ed_width"), value: Number.isFinite(w) ? w : undefined, min: 260, max: 1200, step: 10, hint: t("popup.ed_width_hint"), placeholder: parseInt(TOKEN_DEFAULTS["size-popup-width"], 10), onChange: (v) => this.set("width", v) }),
        },
        {
          id: "advanced",
          title: t("editor.section_advanced"),
          icon: S.advanced,
          body: html`<div class="field">
            <label class="label" for="vi-css">${t("editor.css")}</label>
            <div class="input-row top">
              <textarea id="vi-css" rows="4" spellcheck="false" placeholder=".title { font-size: 26px; }" .value=${c.css ?? ""} @input=${(e: Event) => this.set("css", (e.target as HTMLTextAreaElement).value)}></textarea>
              ${clearButton(c.css, () => this.set("css", undefined))}
            </div>
            <span class="hint">${t("popup.ed_css_hint")}</span>
          </div>`,
        },
      ],
      this.open,
      (open) => (this.open = open),
    );
  }

  static styles = [editorStyles, controlSettingsStyles];
}
