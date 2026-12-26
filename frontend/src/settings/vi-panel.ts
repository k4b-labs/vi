// Panel Nastavení Vi (položka „Vi“ v menu, adresa /vi), nová podoba podle DESIGN.md
// („Nastavení Vi“) a principu Fluvy (22. 11. 2026):
//  - horní lišta: logo, rozsah (Můj vzhled / Výchozí vzhled), Zpět, Znovu, Zahodit, Uložit;
//  - záložky Vzhled, Tvar a písmo, Ovládací prvky, Efekty, Zařízení, Správa;
//  - živý náhled ukázkových karet (na PC vpravo, na telefonu nahoře, jde sbalit).
// Změny se hned ukážou v náhledu, do HA se zapíšou až tlačítkem Uložit.
import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import { VI_BUILD, VI_VERSION } from "../const";
import { localize, languageOf } from "../core/localize";
import type { HomeAssistant, SettingsScope } from "../core/types";
import { getSettings, onSettingsChange, saveTokens } from "../core/settings-sync";
import { getAutoResult, getPerfChoice, getPerfMode, onPerfModeChange, setPerfChoice } from "../core/perf-mode";
import { calibrateNow } from "../core/perf-auto";
import { controlSettingsStyles } from "../editor/control-settings";
import { editorStyles } from "../editor/editor-styles";
import { sanitize } from "../tokens/engine";
import { TOKEN_DEFAULTS, type TokenName, type TokenValues } from "../tokens/tokens";
import { viMark } from "../core/logo";
import { renderBehaviorTab, renderControlsTab, renderEffectsTab, renderLookTab, renderShapeTab, type PanelCtx } from "./panel-sections";
import { BACKGROUND_EVENT } from "../tokens/engine";

type Tab = "look" | "shape" | "controls" | "effects" | "behavior" | "device" | "manage";
const TABS: Tab[] = ["look", "shape", "controls", "effects", "behavior", "device", "manage"];
type Layer = Record<string, string>;

const same = (a: Layer, b: Layer) => {
  const ka = Object.keys(a).sort();
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
};

export class ViPanel extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property({ type: Boolean, reflect: true }) narrow = false;
  @state() private tab: Tab = (() => {
    try {
      const t = sessionStorage.getItem("vi-panel-tab") as Tab | null;
      return t && TABS.includes(t) ? t : "look";
    } catch {
      return "look";
    }
  })();
  /** Kterou vrstvu panel upravuje. Ne-správce vždy jen "user". */
  @state() private scope: SettingsScope = "user";
  /** Neuložený návrh vrstvy. */
  @state() private draft: Layer = {};
  @state() private undoStack: Layer[] = [];
  @state() private redoStack: Layer[] = [];
  @state() private saving = false;
  @state() private error = "";
  @state() private notice = "";
  @state() private tick = 0;
  @state() private calibrating = false;
  /** Test výkonu skla (Zařízení, nebo adresa /vi?perf=1). */
  @state() private perf = new URLSearchParams(location.search).has("perf");
  /** Uložené hodnoty, ze kterých návrh vychází. */
  private base: Layer = {};
  private loadedScope?: SettingsScope;
  private unsubscribe?: () => void;
  private unsubscribePerf?: () => void;

  connectedCallback(): void {
    super.connectedCallback();
    this.unsubscribe = onSettingsChange(() => {
      // Nové uložené hodnoty (z jiného zařízení nebo po uložení): návrh se srovná, jen když v něm nic není rozpracované.
      // Porovnává se s tím, z čeho návrh vyšel: nové hodnoty už jsou v getSettings().
      if (!this.dirty || same(this.draft, this.base)) this.loadDraft();
      this.tick++;
    });
    this.unsubscribePerf = onPerfModeChange(() => this.tick++);
    window.addEventListener("beforeunload", this.onUnload);
    window.addEventListener(BACKGROUND_EVENT, this.onBackground);
  }

  /** Barva obrázku pozadí je známá: přepočítat Auto u skla a náhled. */
  private onBackground = () => {
    this.tick++;
    this.draft = { ...this.draft };
  };

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unsubscribe?.();
    this.unsubscribePerf?.();
    window.removeEventListener("beforeunload", this.onUnload);
    window.removeEventListener(BACKGROUND_EVENT, this.onBackground);
  }

  private onUnload = (e: BeforeUnloadEvent) => {
    if (this.dirty) e.preventDefault();
  };

  private t = (key: string, vars?: Record<string, string>): string => localize(this.hass, key, vars);

  private get effectiveScope(): SettingsScope {
    return this.hass?.user?.is_admin ? this.scope : "user";
  }

  private saved(scope: SettingsScope): Layer {
    const s = getSettings();
    return { ...((scope === "user" ? s?.user.tokens : s?.defaults.tokens) ?? {}) };
  }

  private get dirty(): boolean {
    return !same(this.draft, this.saved(this.effectiveScope));
  }

  private loadDraft(): void {
    this.loadedScope = this.effectiveScope;
    this.base = this.saved(this.effectiveScope);
    this.draft = { ...this.base };
    this.undoStack = [];
    this.redoStack = [];
  }

  protected willUpdate(): void {
    if (this.loadedScope !== this.effectiveScope && getSettings()) this.loadDraft();
  }

  protected updated(): void {
    this.toggleAttribute("perf", this.perf);
  }

  /** Změna návrhu (s historií pro Zpět / Znovu). */
  private setDraft = (next: Layer): void => {
    if (same(next, this.draft)) return;
    this.undoStack = [...this.undoStack.slice(-49), this.draft];
    this.redoStack = [];
    this.draft = next;
    this.notice = "";
  };

  private undo(): void {
    const prev = this.undoStack.at(-1);
    if (!prev) return;
    this.redoStack = [...this.redoStack, this.draft];
    this.undoStack = this.undoStack.slice(0, -1);
    this.draft = prev;
  }

  private redo(): void {
    const next = this.redoStack.at(-1);
    if (!next) return;
    this.undoStack = [...this.undoStack, this.draft];
    this.redoStack = this.redoStack.slice(0, -1);
    this.draft = next;
  }

  private async save(): Promise<void> {
    if (!this.hass) return;
    this.error = "";
    this.saving = true;
    try {
      await saveTokens(this.hass, this.effectiveScope, this.draft);
      this.notice = this.t("panel2.saved");
    } catch (err) {
      const code = (err as { code?: string })?.code;
      this.error = code === "unauthorized" ? this.t("probe3.unauthorized") : `${this.t("probe3.failed")} (${code ?? err})`;
    } finally {
      this.saving = false;
    }
  }

  private discard(): void {
    this.setDraft(this.saved(this.effectiveScope));
  }

  private setScope(scope: SettingsScope): void {
    if (scope === this.scope) return;
    if (this.dirty && !confirm(this.t("panel2.discard_confirm"))) return;
    this.scope = scope;
  }

  private setTab(tab: Tab): void {
    this.tab = tab;
    try {
      sessionStorage.setItem("vi-panel-tab", tab);
    } catch {
      // bez úložiště
    }
  }

  /** Hodnota, která platí bez návrhu: u mého vzhledu výchozí vzhled, u výchozího vestavěná. */
  private inherited = (n: TokenName): string =>
    (this.effectiveScope === "user" ? this.saved("defaults")[n] : undefined) ?? TOKEN_DEFAULTS[n];

  /** Výsledné tokeny pro náhled: výchozí vzhled (u mého vzhledu) a návrh. */
  private previewTokens(): TokenValues {
    const base = this.effectiveScope === "user" ? this.saved("defaults") : {};
    return { ...TOKEN_DEFAULTS, ...base, ...this.draft } as TokenValues;
  }

  // ---------- Správa: export, import, výchozí ----------

  private exportJson(): void {
    const data = JSON.stringify({ vi: VI_VERSION, scope: this.effectiveScope, tokens: this.draft }, null, 2);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    a.download = `vi-${this.effectiveScope === "user" ? "muj-vzhled" : "vychozi-vzhled"}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  private async importJson(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { tokens?: Record<string, unknown> };
      const raw = (parsed?.tokens ?? parsed) as Record<string, unknown>;
      const tokens = sanitize(raw) as Layer;
      // Úroveň editorů není token vzhledu, sanitize by ji zahodil.
      if (["essential", "basic", "advanced"].includes(String(raw?.["editor-level"]))) tokens["editor-level"] = String(raw["editor-level"]);
      this.setDraft(tokens);
      this.notice = this.t("panel2.imported", { count: String(Object.keys(tokens).length) });
    } catch {
      this.error = this.t("panel2.import_failed");
    }
  }

  // ---------- vykreslení ----------

  /** Stav a tlačítka Zahodit a Uložit (na telefonu ve vlastní liště, která při změně zůstane na očích). */
  private renderSave(): TemplateResult {
    const dirty = this.dirty;
    return html`<span class="status ${dirty ? "dirty" : ""}" role="status">${dirty ? this.t("panel2.unsaved") : this.notice || this.t("panel2.all_saved")}</span>
      <button type="button" class="pill" ?disabled=${!dirty || this.saving} @click=${this.discard}>${this.t("panel2.discard")}</button>
      <button type="button" class="pill primary" ?disabled=${!dirty || this.saving} @click=${() => void this.save()}>${this.t("panel2.save")}</button>`;
  }

  private renderTop(): TemplateResult {
    const admin = this.hass?.user?.is_admin;
    const scope = this.effectiveScope;
    return html`<header class="top block">
      <div class="brand">
        ${this.narrow
          ? html`<button type="button" class="icon-btn" aria-label=${this.t("panel.menu")} @click=${() =>
              this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }))}>☰</button>`
          : nothing}
        ${viMark(34)}
        <h1>${this.t("panel.title")}</h1>
      </div>
      <div class="scope" role="radiogroup" aria-label=${this.t("layers.editing")}>
        ${admin
          ? (["user", "defaults"] as const).map(
              (s) => html`<button type="button" role="radio" class="pill" aria-checked=${scope === s ? "true" : "false"} @click=${() => this.setScope(s)}>
                ${this.t(s === "user" ? "layers.mine" : "layers.house")}
              </button>`,
            )
          : html`<span class="pill static">${this.t("layers.mine")}</span>`}
      </div>
      <div class="actions">
        <!-- Převzít výchozí vzhled v záhlaví (komentář 189; dřív ve Správě). -->
        <button type="button" class="pill" title=${this.t(scope === "user" ? "panel2.inherit_hint" : "panel2.reset_house_hint")} ?disabled=${!Object.keys(this.draft).length} @click=${() => this.setDraft({})}>
          ${this.t(scope === "user" ? "layers.inherit" : "panel2.reset_house")}
        </button>
        <button type="button" class="icon-btn" aria-label=${this.t("panel2.undo")} title=${this.t("panel2.undo")} ?disabled=${!this.undoStack.length} @click=${this.undo}>↶</button>
        <button type="button" class="icon-btn" aria-label=${this.t("panel2.redo")} title=${this.t("panel2.redo")} ?disabled=${!this.redoStack.length} @click=${this.redo}>↷</button>
        <span class="wide">${this.renderSave()}</span>
      </div>
      <p class="hint scope-hint">${scope === "user" ? this.t("layers.mine_hint") : this.t("layers.house_hint")}</p>
      ${this.error ? html`<p class="error" role="alert">${this.error}</p>` : nothing}
    </header>`;
  }

  private renderTabs(): TemplateResult {
    return html`<nav class="tabs" role="tablist" aria-label=${this.t("panel.title")}>
      ${TABS.map(
        (tab) => html`<button type="button" role="tab" aria-selected=${this.tab === tab ? "true" : "false"} @click=${() => this.setTab(tab)}>
          ${this.t(`panel2.tab_${tab}`)}
        </button>`,
      )}
    </nav>`;
  }

  private renderDevice(): TemplateResult {
    const r = getAutoResult();
    const auto = this.calibrating
      ? this.t("device_perf.measuring")
      : r
        ? this.t("device_perf.measured", { fps: String(r.fps), mode: this.t(`device_perf.${r.mode}`) })
        : this.t("device_perf.not_measured");
    return html`
      <section class="block">
        <h2>${this.t("device_perf.title")}</h2>
        <p class="hint">${this.t("device_perf.hint")}</p>
        <div class="tiles" role="radiogroup" aria-label=${this.t("device_perf.title")}>
          ${(["auto", "full", "low"] as const).map(
            (c) => html`<button type="button" role="radio" class="tile" aria-checked=${getPerfChoice() === c ? "true" : "false"} @click=${() => setPerfChoice(c)}>
              <span class="tile-name">${this.t(`device_perf.${c}`)}</span>
            </button>`,
          )}
        </div>
        <p class="hint">${this.t("device_perf.now")}: <strong>${this.t(`device_perf.${getPerfMode()}`)}</strong></p>
        ${getPerfChoice() === "auto"
          ? html`<div class="row">
              <span class="hint">${auto}</span>
              <button
                type="button"
                class="pill"
                ?disabled=${this.calibrating}
                @click=${async () => {
                  this.calibrating = true;
                  await calibrateNow();
                  this.calibrating = false;
                }}
              >
                ${this.t("device_perf.remeasure")}
              </button>
            </div>`
          : nothing}
      </section>
      <section class="block">
        <h2>${this.t("perf.title")}</h2>
        <p class="hint">${this.t("perf.hint")}</p>
        <button type="button" class="pill" @click=${() => (this.perf = true)}>${this.t("perf.open")}</button>
      </section>
    `;
  }

  private renderManage(): TemplateResult {
    const user = this.hass?.user;
    // Úroveň editorů karet (návrh 13, bod 11): ukládá se jako hodnota „editor-level“ v Mém / Výchozím vzhledu.
    const lvl = this.draft["editor-level"] ?? (this.effectiveScope === "user" ? this.saved("defaults")["editor-level"] : undefined) ?? "basic";
    const setLvl = (v: string) => { const next = { ...this.draft }; next["editor-level"] = v; this.setDraft(next); };
    return html`
      <section class="block">
        <h2>${this.t("panel2.editor_level")}</h2>
        <p class="hint">${this.t("panel2.editor_level_hint")}</p>
        <div class="row" role="radiogroup" aria-label=${this.t("panel2.editor_level")}>
          ${(["essential", "basic", "advanced"] as const).map((v) => html`<button type="button" role="radio" class="pill" aria-checked=${lvl === v ? "true" : "false"} @click=${() => setLvl(v)}>${this.t(`editor.level_${v}`)}</button>`)}
        </div>
      </section>
      <section class="block">
        <h2>${this.t("panel2.backup")}</h2>
        <p class="hint">${this.t("panel2.backup_hint")}</p>
        <div class="row">
          <button type="button" class="pill" @click=${() => this.exportJson()}>${this.t("panel2.export")}</button>
          <label class="pill file">
            ${this.t("panel2.import")}
            <input type="file" accept="application/json,.json" @change=${(e: Event) => void this.importJson(e)} />
          </label>
        </div>
      </section>
      <section class="block">
        <h2>${this.t("panel2.info")}</h2>
        <dl>
          <dt>${this.t("panel.version")}</dt>
          <dd>${VI_VERSION}${VI_BUILD ? ` + ${VI_BUILD}` : ""}</dd>
          <dt>${this.t("panel.user")}</dt>
          <dd>${user ? `${user.name} (${user.is_admin ? this.t("panel.admin") : this.t("panel.not_admin")})` : "–"}</dd>
          <dt>${this.t("panel.language")}</dt>
          <dd>${languageOf(this.hass)}</dd>
          <dt>${this.t("probe1.theme")}</dt>
          <dd>
            ${this.hass?.themes?.theme ?? "–"} ·
            ${this.hass?.themes?.darkMode === undefined ? "–" : this.t(this.hass.themes.darkMode ? "probe1.dark" : "probe1.light")}
          </dd>
          <dt>${this.t("panel2.own_values")}</dt>
          <dd>${Object.keys(this.draft).length}</dd>
        </dl>
      </section>
    `;
  }

  private renderTab(): TemplateResult {
    const c: PanelCtx = { draft: this.draft, inherited: this.inherited, t: this.t, set: this.setDraft };
    if (this.effectiveScope === "defaults") {
      c.mine = this.saved("user");
      c.editMine = () => this.setScope("user");
    }
    switch (this.tab) {
      case "look":
        return renderLookTab(c);
      case "shape":
        return renderShapeTab(c);
      case "controls":
        return renderControlsTab(c);
      case "effects":
        return renderEffectsTab(c);
      case "behavior":
        return renderBehaviorTab(c);
      case "device":
        return this.renderDevice();
      default:
        return this.renderManage();
    }
  }

  render(): TemplateResult {
    if (this.perf) {
      return html`<vi-perf-probe .hass=${this.hass} @close=${() => (this.perf = false)}></vi-perf-probe>`;
    }
    const preview = html`<vi-panel-preview .hass=${this.hass} .tokens=${this.previewTokens()}></vi-panel-preview>`;
    return html`
      <div class="page" data-tick=${this.tick}>
        ${this.renderTop()}
        <div class="savebar block ${this.dirty ? "dirty" : ""}">${this.renderSave()}</div>
        ${this.renderTabs()}
        <div class="layout">
          <aside class="pv">
            <details class="block" ?open=${!this.narrow}>
              <summary>${this.t("panel2.preview")}</summary>
              ${preview}
            </details>
          </aside>
          <main class="content">${this.renderTab()}</main>
        </div>
      </div>
    `;
  }

  static styles = [
    editorStyles,
    controlSettingsStyles,
    css`
      :host {
        /* Barvy panelu z tokenů (stejný vzhled jako karty Vi). */
        --vi-panel-line: var(--vi-color-border, rgba(255, 255, 255, 0.22));
        --vi-panel-on: var(--vi-color-text, #fff);
        --vi-panel-on-text: var(--vi-color-surface-base, #16181e);
        /* Pole a dlaždice z editoru karet (editor-styles) v barvách Vi, ne v barvách HA. */
        --vi-color-field-text: var(--vi-color-text, #fff);
        --vi-color-field-muted: var(--vi-color-text-muted, rgba(255, 255, 255, 0.7));
        --vi-color-field-border: var(--vi-color-border, rgba(255, 255, 255, 0.22));
        --vi-color-field: var(--vi-color-panel, rgba(10, 12, 20, 0.38));
        --vi-color-field-accent: var(--vi-color-accent-1, #35c6ff);
        display: block;
        min-height: 100%;
        box-sizing: border-box;
        container-type: inline-size;
        background: var(--lovelace-background, var(--primary-background-color, #10131c));
        background-attachment: fixed;
        color: var(--vi-color-text, #fff);
        font-family: var(--vi-font-body, inherit);
      }
      :host([perf]) .page {
        padding: 0;
      }
      .page {
        display: grid;
        gap: 14px;
        max-width: 1500px;
        margin-inline: auto;
        padding: 16px;
      }
      .block {
        padding: var(--vi-space-card, 18px);
        border-radius: var(--vi-radius-card, 28px);
        border: var(--vi-border-width, 1px) solid var(--vi-color-border, rgba(255, 255, 255, 0.22));
        background:
          linear-gradient(
            160deg,
            var(--vi-color-surface-1, rgba(255, 255, 255, 0.22)) 0%,
            var(--vi-color-surface-2, rgba(255, 255, 255, 0.08)) 40%,
            var(--vi-color-surface-3, rgba(255, 255, 255, 0.05)) 100%
          ),
          var(--vi-color-surface-base, #16181e);
        box-shadow:
          var(--vi-shadow-card, 0 12px 32px rgba(0, 0, 0, 0.35)),
          inset 0 1px 0 var(--vi-color-highlight, rgba(255, 255, 255, 0.14));
        min-width: 0;
      }
      h1 {
        margin: 0;
        font-size: var(--vi-font-size-title, 22px);
        font-weight: var(--vi-font-weight-title, 650);
      }
      h2 {
        margin: 0 0 6px;
        font-size: 17px;
        font-weight: var(--vi-font-weight-title, 650);
      }
      .hint {
        margin: 0 0 12px;
        color: var(--vi-color-text-muted, rgba(255, 255, 255, 0.7));
      }
      .hint.warn,
      .error {
        color: var(--vi-status-crit, #ff6b6b);
      }
      .error {
        margin: 8px 0 0;
      }

      /* Horní lišta */
      .top {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px 16px;
        position: sticky;
        top: 8px;
        z-index: 3;
        padding-block: 12px;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-right: auto;
      }
      .scope,
      .actions,
      .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
      }
      .wide {
        display: contents;
      }
      .savebar {
        display: none;
      }
      .scope-hint {
        flex-basis: 100%;
        margin: 0;
        font-size: 13px;
      }
      .status {
        padding: 0 6px;
        font-size: 13px;
        color: var(--vi-color-text-muted, rgba(255, 255, 255, 0.7));
      }
      .status.dirty {
        color: var(--vi-status-warn, #ffb43a);
        font-weight: 600;
      }
      .pill,
      .icon-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        min-height: var(--vi-size-touch, 44px);
        padding: 0 16px;
        border-radius: 999px;
        border: var(--vi-border-width, 1px) solid var(--vi-panel-line);
        background: var(--vi-color-panel, rgba(10, 12, 20, 0.38));
        color: inherit;
        font: inherit;
        cursor: pointer;
      }
      .icon-btn {
        min-width: var(--vi-size-touch, 44px);
        padding: 0;
        font-size: 20px;
      }
      .pill.static {
        cursor: default;
      }
      .pill[aria-checked="true"],
      .pill.primary:not(:disabled) {
        background: var(--vi-panel-on);
        color: var(--vi-panel-on-text);
        border-color: transparent;
      }
      .pill.primary:not(:disabled) {
        background: linear-gradient(
          100deg,
          var(--vi-color-accent-1, #35c6ff),
          var(--vi-color-accent-2, #ff4fa3) 60%,
          var(--vi-color-accent-3, #ffb43a)
        );
        color: #fff;
        font-weight: 600;
      }
      button:disabled {
        opacity: 0.45;
        cursor: default;
      }
      button:focus-visible,
      .file:focus-within {
        outline: 2px solid var(--vi-color-accent-1, #35c6ff);
        outline-offset: 2px;
      }
      .file {
        position: relative;
        overflow: hidden;
      }
      .file input {
        position: absolute;
        inset: 0;
        opacity: 0;
        cursor: pointer;
      }

      /* Záložky */
      .tabs {
        display: flex;
        gap: 6px;
        overflow-x: auto;
        scrollbar-width: none;
        padding: 2px;
      }
      .tabs button {
        flex: none;
        min-height: var(--vi-size-touch, 44px);
        padding: 0 18px;
        border-radius: 999px;
        border: var(--vi-border-width, 1px) solid var(--vi-panel-line);
        background: var(--vi-color-surface-base, #16181e);
        color: var(--vi-color-text, #fff);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .tabs button[aria-selected="true"] {
        background: var(--vi-panel-on);
        color: var(--vi-panel-on-text);
      }

      /* Rozložení: na úzké obrazovce náhled nahoře, na široké vpravo (sticky). */
      .layout {
        display: grid;
        gap: 14px;
      }
      .content {
        display: grid;
        gap: 14px;
        min-width: 0;
        align-content: start;
      }
      .pv summary {
        cursor: pointer;
        color: var(--vi-color-text, #fff);
        font-weight: 650;
        min-height: 32px;
      }
      .pv details[open] summary {
        margin-bottom: 10px;
      }
      @container (min-width: 1000px) {
        .layout {
          grid-template-columns: minmax(0, 1fr) minmax(360px, 460px);
        }
        .pv {
          order: 2;
          position: sticky;
          top: 150px;
          align-self: start;
          max-height: calc(100vh - 170px);
          overflow: auto;
        }
      }

      /* Dlaždice voleb s náhledem */
      .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
        gap: 8px;
        margin-bottom: 10px;
      }
      .tiles.small {
        grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
      }
      .tile {
        display: grid;
        gap: 6px;
        justify-items: center;
        align-content: start;
        min-height: var(--vi-size-touch, 44px);
        padding: 10px 8px;
        border-radius: var(--vi-radius-panel, 18px);
        border: 2px solid transparent;
        background: var(--vi-color-panel, rgba(10, 12, 20, 0.38));
        color: inherit;
        font: inherit;
        text-align: center;
        cursor: pointer;
      }
      .tile[aria-checked="true"] {
        border-color: var(--vi-color-accent-1, #35c6ff);
        background: color-mix(in srgb, var(--vi-color-accent-1, #35c6ff) 14%, var(--vi-color-panel, rgba(10, 12, 20, 0.38)));
      }
      .tile-name {
        font-weight: 600;
      }
      .tile-hint {
        font-size: 12px;
        color: var(--vi-color-text-muted, rgba(255, 255, 255, 0.7));
      }
      .tile-prev {
        display: grid;
        place-items: center;
        width: 100%;
        height: 54px;
      }
      .swatch-big {
        width: 100%;
        height: 100%;
        border-radius: 10px;
        border: 1px solid var(--vi-panel-line);
      }
      .shape {
        width: 70%;
        height: 44px;
        border: 2px solid var(--vi-color-text, #fff);
        background: color-mix(in srgb, var(--vi-color-text, #fff) 12%, transparent);
      }
      .font-prev {
        font-size: 28px;
        font-weight: 600;
      }
      .shadow-prev {
        width: 64%;
        height: 36px;
        border-radius: 10px;
        background: var(--vi-color-surface-base, #16181e);
        border: 1px solid var(--vi-panel-line);
      }
      /* Povrch: plný a sklo na barevném pozadí */
      .surf {
        position: relative;
        display: grid;
        place-items: center;
        width: 100%;
        height: 100%;
        border-radius: 10px;
        overflow: hidden;
        background:
          radial-gradient(50% 70% at 20% 30%, #7b4dff, transparent 70%),
          radial-gradient(50% 70% at 85% 60%, #ff7a59, transparent 70%),
          #f2f2f2;
      }
      .surf-card {
        width: 62%;
        height: 60%;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.3);
      }
      .surf.solid .surf-card {
        background: var(--vi-color-surface-base, #16181e);
      }
      .surf.glass .surf-card {
        background: rgba(255, 255, 255, 0.18);
        backdrop-filter: blur(6px);
      }
      .group {
        display: grid;
        gap: 12px;
      }
      .field input[type="range"] {
        width: 100%;
        accent-color: var(--vi-color-accent-1, #35c6ff);
      }
      dl {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 6px 12px;
        margin: 0;
      }
      dt {
        color: var(--vi-color-text-muted, rgba(255, 255, 255, 0.7));
      }
      dd {
        margin: 0;
        overflow-wrap: anywhere;
      }
      @container (max-width: 520px) {
        .page {
          padding: 8px;
          gap: 10px;
        }
        .top {
          position: static;
        }
        /* Telefon: záhlaví odjede, Uložit ale musí být při změně pořád na očích (O260). */
        .wide {
          display: none;
        }
        .savebar {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 8px 12px;
        }
        .savebar .status {
          flex: 1;
          min-width: 0;
        }
        .savebar.dirty {
          position: sticky;
          top: 8px;
          z-index: 3;
        }
        .tiles {
          grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
        }
      }
      @media (prefers-reduced-motion: reduce) {
        * {
          transition: none !important;
        }
      }
    `,
  ];
}
