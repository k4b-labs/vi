// Karta Okno nastavení (vi-settings-card, 25. 11. 2026, schválený návrh karty Topení
// https://claude.ai/artifact/6kFbNHzRbeg7UFkmFgk9oS): okno poskládané z řádků ve skupinách (sekce jdou
// vypnout). Řádky: vypínač (s potvrzením ZAPNOUT / VYPNOUT), hodnota − / +, výběr ◀ ▶ (čas, režim),
// režimy (segmentový přepínač), text (např. aktivní režim s barvou podle stavu), tlačítko akce,
// rozvrh (řádky od–do se šipkami a tlačítka dnů s vlastní entitou) a graf za posledních pár hodin.
// Šipky i tlačítka umí vlastní akci (např. mqtt.publish). Karta jde dát na plochu, do Popupu,
// a karta Topení ji otevře podržením na části (Komfort a úspora, Noční režim, Cirkulace TUV, Režim).
import { fmtDecimals } from "../core/format-number";
import { graphStyles, renderSpark, sparkValue } from "../parts/mini-graph";
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViModeCard, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, withWidth } from "../core/card-base";
import type { TextSpec } from "../core/text-styles";
import type { HaAction } from "../core/actions";
import { HistoryLoader } from "../core/history";
import { renderConfirm } from "../parts/confirm";
import { renderModes } from "../parts/modes";
import { renderPowerSwitch } from "../parts/switch";
import { stepEntity, type StepTarget } from "../parts/step-entity";
import { switchLook } from "../tokens/control-looks";
import { tv } from "../tokens/tokens";
import { fitTextOn } from "../tokens/readable";
import { renderStepper } from "../parts/stepper";

export const SETTINGS_CARD_TYPE = "vi-settings-card";
export const SETTINGS_CARD_EDITOR = "vi-settings-card-editor";

export type RowType = "switch" | "value" | "select" | "modes" | "text" | "button" | "schedule" | "graph";
export const ROW_TYPES: RowType[] = ["switch", "value", "select", "modes", "text", "button", "schedule", "graph"];

export interface ScheduleLine {
  /** Popisek řádku (např. „Po–Pá“); bez něj „Řádek 1“. */
  name?: string;
  start?: StepTarget;
  end?: StepTarget;
  days?: { entity?: string; name?: string }[];
}

export interface SettingsRow extends StepTarget {
  type: RowType;
  name?: string;
  icon?: string;
  /** Druhý řádek pod názvem (text, {state} = stav entity). */
  secondary?: string;
  unit?: string;
  decimals?: number;
  confirm?: boolean;
  /** Režimy: volby (jinak všechny volby selectu) s vlastním názvem a ikonou. */
  options?: { option: string; name?: string; icon?: string }[];
  /** Text: barvy a přejmenování podle stavu. */
  colors?: Record<string, string>;
  map?: Record<string, string>;
  tap_action?: HaAction;
  /** Rozvrh. */
  lines?: ScheduleLine[];
  /** Graf: počet hodin. */
  hours?: number;
  /** Zobrazit jen když entita je ve stavu. */
  visible?: { entity?: string; state?: string };
  /** Pod názvem „platí teď“, když entita je ve stavu (např. Komfort podle binary_sensor). */
  active?: { entity?: string; state?: string };
  /** Text: za stavem „od 9:12“ (kdy se stav naposledy změnil). */
  since?: boolean;
}

export interface SettingsSection {
  title?: string;
  hidden?: boolean;
  /** Rozklikávací skupina: zpočátku sbalená, klepnutí na nadpis ukáže řádky. */
  collapsible?: boolean;
  rows?: SettingsRow[];
}

export interface WindowConfig {
  title?: string;
  sections?: SettingsSection[];
}

export interface SettingsCardConfig extends ModeCardConfig {
  title?: string;
  /** Šipky přes Tecomat (výchozí ano u entit *.tc_*). */
  tecomat?: boolean;
  sections?: SettingsSection[];
}

const isOnState = (s: string | undefined) => s === "on" || s === "home" || s === "open" || s === "true";

/** Texty karty pro Vzhled → Písmo (připomínky 25. 11. 2026: jen to, co karta má). */
export const SETTINGS_TEXT_SPECS: TextSpec[] = [
  { id: "name", label: "curve.ed_title", selector: ".title", sizeToken: "font-size-title", weightToken: "font-weight-title" },
  { id: "section", label: "entities.text_section", selector: ".sgroup > i, .sfold > i", sizeToken: "font-size-status", weightToken: "font-weight-label" },
  { id: "row_name", label: "entities.text_row_name", selector: ".sname", sizeToken: "font-size-body", weightToken: "font-weight-label" },
  { id: "row_value", label: "entities.text_row_value", selector: ".sval, .stext", sizeToken: "font-size-value", weightToken: "font-weight-number" },
];

export class ViSettingsCard extends ViModeCard {
  private history = new HistoryLoader(() => this.requestUpdate());
  /** Rozbalené skupiny (pořadí v configu); platí do obnovení stránky. */
  private unfolded = new Set<number>();

  static getConfigElement(): HTMLElement {
    return document.createElement(SETTINGS_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    const sw = ids.find((id) => id.startsWith("input_boolean.") || id.startsWith("switch."));
    const num = ids.find((id) => id.startsWith("input_number.") || id.startsWith("number."));
    return { title: "", sections: [{ rows: [...(sw ? [{ type: "switch", entity: sw }] : []), ...(num && !sw ? [{ type: "value", entity: num }] : [])] }] };
  }

  protected textSpecs(): TextSpec[] {
    return SETTINGS_TEXT_SPECS;
  }

  private get sc(): SettingsCardConfig {
    return (this.config ?? {}) as SettingsCardConfig;
  }

  getCardSize(): number {
    return 4;
  }

  getGridOptions() {
    // Auto podle čitelnosti (připomínka 22): řádek s názvem a ovládáním potřebuje asi 340 px.
    return withWidth(this.sc.width, { columns: autoColumns(340, "third"), min_columns: 4, rows: "auto" }, "third");
  }

  protected mainStatus() {
    return "on" as const;
  }

  private rows(): SettingsRow[] {
    return (this.sc.sections ?? []).flatMap((s) => s?.rows ?? []);
  }

  protected watchedEntities() {
    const ids: (string | undefined)[] = [];
    for (const r of this.rows()) {
      ids.push(r.entity, r.visible?.entity);
      for (const l of r.lines ?? []) ids.push(l.start?.entity, l.end?.entity, ...(l.days ?? []).map((d) => d.entity));
    }
    return [...super.watchedEntities(), ...ids];
  }

  private uiLang(): string | undefined {
    return this.hass?.locale?.language ?? this.hass?.language;
  }

  private nameOf(r: { name?: string; entity?: string }): string {
    return r.name ?? (r.entity ? String(this.stateOf(r.entity)?.attributes?.friendly_name ?? r.entity) : "");
  }

  /** Hodnota entity: číslo s jednotkou, jinak stav (přejmenovaný). */
  valueText(r: SettingsRow | StepTarget & { unit?: string; decimals?: number; map?: Record<string, string> }): string {
    if (!r.entity) return "—";
    const st = this.stateOf(r.entity);
    const raw = st?.state;
    if (raw === undefined || raw === "unavailable" || raw === "unknown") return "—";
    const map = (r as SettingsRow).map;
    if (map?.[raw] !== undefined) return map[raw];
    const n = Number(raw);
    if (raw !== "" && Number.isFinite(n) && !/^\d{1,2}:\d{2}/.test(raw)) {
      const unit = (r as SettingsRow).unit ?? String(st?.attributes?.unit_of_measurement ?? "");
      const dec = (r as SettingsRow).decimals ?? (Number.isInteger(n) && !unit.includes("°") ? 0 : 1);
      return fmtDecimals(n, this.uiLang(), dec) + (unit === "°C" ? "°" : unit ? ` ${unit}` : "");
    }
    // Čas „06:30:00“ → „6:30“.
    const tm = /^(\d{1,2}):(\d{2})(:\d{2})?$/.exec(raw);
    if (tm) return `${Number(tm[1])}:${tm[2]}`;
    return raw;
  }

  private async toggle(r: { entity?: string; name?: string; confirm?: boolean }): Promise<void> {
    if (!r.entity) return;
    const on = isOnState(this.stateOf(r.entity)?.state);
    if (r.confirm !== false) {
      const text = this.t(on ? "heat.confirm_off" : "heat.confirm_on", { name: this.nameOf(r) });
      if (!(await this.confirm.ask(text))) return;
    }
    await this.callService("homeassistant", on ? "turn_off" : "turn_on", { entity_id: r.entity });
  }

  private step(s: StepTarget, dir: 1 | -1): void {
    void stepEntity(this.hass, { ...s, tecomat: s.tecomat ?? (this.config as { tecomat?: boolean } | undefined)?.tecomat }, dir, (a, e) => this.runAction(a, e, ""), (d, sv, data) => this.callService(d, sv, data));
  }

  private sw(entity: string, name: string, onClick: () => void): TemplateResult {
    // Podle galerie přepínačů jako ostatní karty (návrh 20, s3; „Ano, podle galerie“).
    return renderPowerSwitch({ look: switchLook((n) => this.tokenValue(n)), on: isOnState(this.stateOf(entity)?.state), label: name, texts: { on: "ON", off: "OFF" }, onTap: onClick });
  }

  private arrows(s: StepTarget, label: string, value: string, kind: "pm" | "lr"): TemplateResult {
    // Sdílený díl − / + (návrh 20, s2); ◀ ▶ jen jiné znaky.
    return html`<div class="sarrows ${kind}">
      ${renderStepper({ onMinus: () => this.step(s, -1), onPlus: () => this.step(s, 1), minusLabel: this.t("settings.less", { name: label }), plusLabel: this.t("settings.more", { name: label }), minusText: kind === "pm" ? "−" : "◀", plusText: kind === "pm" ? "+" : "▶", value, valueClass: "sval" })}
    </div>`;
  }

  private head(r: SettingsRow, sub?: string): TemplateResult {
    return html`${r.icon ? html`<span class="sic"><vi-icon .icon=${r.icon}></vi-icon></span>` : nothing}
      <span class="sname">${this.nameOf(r)}${sub ? html`<small>${sub}</small>` : nothing}</span>`;
  }

  private renderRow(r: SettingsRow): TemplateResult | typeof nothing {
    if (r.visible?.entity && this.stateOf(r.visible.entity)?.state !== (r.visible.state ?? "on")) return nothing;
    const isActive = !!r.active?.entity && this.stateOf(r.active.entity)?.state === (r.active.state ?? "on");
    const sub = r.secondary ? r.secondary.replace(/\{state\}/g, this.valueText(r)) : isActive ? this.t("settings.active_now") : undefined;
    const name = this.nameOf(r);
    switch (r.type) {
      case "switch":
        return html`<div class="srow">${this.head(r, sub)}${r.entity ? this.sw(r.entity, name, () => void this.toggle(r)) : nothing}</div>`;
      case "value":
        return html`<div class="srow">${this.head(r, sub)}${this.arrows(r, name, this.valueText(r), "pm")}</div>`;
      case "select":
        return html`<div class="srow">${this.head(r, sub)}${this.arrows(r, name, this.valueText(r), "lr")}</div>`;
      case "text": {
        const raw = r.entity ? this.stateOf(r.entity)?.state : undefined;
        const color = fitTextOn(raw !== undefined ? r.colors?.[raw] : undefined, this);
        const at = r.since && r.entity ? this.stateOf(r.entity)?.last_changed : undefined;
        const since = at ? ` · ${this.t("heat.since", { time: new Date(at).toLocaleTimeString(this.uiLang(), { hour: "numeric", minute: "2-digit" }) })}` : "";
        return html`<div class="srow">${this.head(r, sub)}<b class="stext" style=${color ? `color:${color}` : ""}>${this.valueText(r)}${since}</b></div>`;
      }
      case "button":
        return html`<button type="button" class="sbig" @click=${() => (r.tap_action ? this.runAction(r.tap_action, r.entity, name) : r.entity ? void this.toggle(r) : undefined)}>
          ${r.icon ? html`<vi-icon .icon=${r.icon}></vi-icon>` : nothing}<span>${name}</span>
        </button>`;
      case "modes": {
        const st = r.entity ? this.stateOf(r.entity) : undefined;
        const all = (Array.isArray(st?.attributes?.options) ? (st!.attributes.options as string[]) : []).map((o) => ({ option: o }));
        const list = r.options?.length ? r.options : all;
        if (!r.entity || list.length < 2) return nothing;
        return html`<div class="smodes">${renderModes({
          items: list.map((o) => ({ id: o.option, label: (o as { name?: string }).name ?? o.option, icon: (o as { icon?: string }).icon })),
          active: st?.state,
          label: name,
          lang: this.uiLang(),
          onSelect: async (opt) => {
            if (r.confirm !== false && opt !== st?.state && !(await this.confirm.ask(this.t("settings.confirm_select", { name, option: opt })))) return;
            await this.callService(r.entity!.split(".")[0] === "input_select" ? "input_select" : "select", "select_option", { entity_id: r.entity, option: opt });
          },
        })}</div>`;
      }
      case "schedule":
        return html`<div class="ssched">
          ${(r.lines ?? []).map(
            (l, i) => html`<div class="sline">
              <span class="slabel">${l.name ?? this.t("settings.line", { n: String(i + 1) })}</span>
              <div class="stimes">
                ${l.start ? this.arrows(l.start, this.t("settings.start"), this.valueText(l.start), "lr") : nothing}
                <span class="sdash">–</span>
                ${l.end ? this.arrows(l.end, this.t("settings.end"), this.valueText(l.end), "lr") : nothing}
              </div>
              <div class="sdays">
                ${(l.days ?? []).map((d) => {
                  // Den bez entity je jen popisek (Tecomat: cirkulace má pevné řádky Po–Pá a So–Ne).
                  if (!d.entity) return html`<span class="sday fixed">${d.name ?? ""}</span>`;
                  const on = isOnState(d.entity ? this.stateOf(d.entity)?.state : undefined);
                  const dn = d.name ?? this.nameOf(d);
                  return html`<button type="button" class="sday ${on ? "on" : ""}" aria-pressed=${on ? "true" : "false"} @click=${() => void this.toggle({ entity: d.entity, name: `${this.t("settings.line", { n: String(i + 1) })} ${dn}`, confirm: r.confirm })}>${dn}</button>`;
                })}
              </div>
            </div>`,
          )}
        </div>`;
      case "graph": {
        if (!r.entity) return nothing;
        const hours = r.hours ?? 6;
        return renderSpark({ cls: "sgraph", id: `sg${r.entity}`, points: this.history.points(this.hass, r.entity, hours), hours, raw: true, label: name, cursor: { c: this.sparkCursor, fmt: sparkValue(this.hass, r.entity), lang: this.hass?.language } });
      }
    }
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    const graphs = this.rows().filter((r) => r.type === "graph" && r.entity);
    if (graphs.length && (changed.has("hass") || changed.has("config"))) this.history.update(this.hass, graphs.map((r) => ({ id: r.entity! })), Math.max(...graphs.map((r) => r.hours ?? 6)));
  }

  private toggleSection(i: number): void {
    if (!this.unfolded.delete(i)) this.unfolded.add(i);
    this.requestUpdate();
  }

  private renderGroup(s: SettingsSection, i: number): TemplateResult {
    const rows = () => (s.rows ?? []).map((r) => this.renderRow(r));
    if (!s.collapsible) return html`<div class="sgroup" part="section">${s.title ? html`<i>${s.title}</i>` : nothing}${rows()}</div>`;
    const open = this.unfolded.has(i);
    return html`<div class="sgroup fold" part="section">
      <button type="button" class="sfold" aria-expanded=${open ? "true" : "false"} @click=${() => this.toggleSection(i)}>
        <i>${s.title || this.t("settings.section", { n: String(i + 1) })}</i><vi-icon .icon=${open ? "mdi:chevron-up" : "mdi:chevron-down"} still></vi-icon>
      </button>
      ${open ? rows() : nothing}
    </div>`;
  }

  protected renderCard(): TemplateResult {
    const c = this.sc;
    const sections = (c.sections ?? []).map((s, i) => ({ s, i })).filter(({ s }) => s && !s.hidden);
    return html`<div class="card settings" part="card">
      ${c.title ? html`<div class="title" part="title">${c.title}</div>` : nothing}
      ${sections.length ? nothing : html`<p class="sempty">${this.t("settings.empty")}</p>`}
      ${sections.map(({ s, i }) => this.renderGroup(s, i))}
      ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
    </div>`;
  }

  static styles = [
    ...ViModeCard.styles,
    graphStyles,
    css`
      .settings {
        display: grid;
        gap: ${tv("space-section")};
      }
      .sempty {
        margin: 0;
        color: ${tv("color-text-muted")};
      }
      .sgroup {
        display: grid;
        padding: 6px 12px;
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
      }
      .sgroup > i,
      .sfold > i {
        font-style: normal;
        font-size: ${tv("font-size-small")};
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: ${tv("color-text-muted")};
        padding: 6px 0 2px;
      }
      .sfold {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: ${tv("space-gap-small")};
        min-height: 44px;
        padding: 0;
        border: 0;
        background: transparent;
        color: ${tv("color-text-muted")};
        font: inherit;
        text-align: start;
        cursor: pointer;
        --vi-icon-size: 20px;
      }
      .sfold > i {
        padding: 0;
      }
      .srow {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: ${tv("space-gap-small")};
        min-height: 56px;
        border-top: 1px solid ${tv("color-border")};
        --vi-icon-size: 24px;
      }
      .sgroup > i + .srow,
      .sfold + .srow,
      .sgroup > .srow:first-child {
        border-top: 0;
      }
      .sic {
        width: 40px;
        height: 40px;
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 12px;
        background: ${tv("color-surface-2")};
      }
      .sname {
        flex: 1 1 90px;
        min-width: 0;
        font-size: ${tv("font-size-body")};
      }
      .sname small {
        display: block;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .sarrows {
        display: flex;
        align-items: center;
        gap: 2px;
        margin-left: auto;
      }
      .sarrows .stepper {
        gap: ${tv("space-gap-small")};
      }
      .sarrows.lr .stp {
        font-size: ${tv("font-size-body")};
      }
      .sval {
        min-width: 50px;
        text-align: center;
        font-size: 1.1rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .stext {
        margin-left: auto;
        font-weight: 600;
        text-align: right;
      }
      .sbig {
        min-height: 48px;
        margin: 8px 0;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        border-radius: ${tv("radius-button")};
        border: 1px solid ${tv("color-border")};
        background: ${tv("color-surface-2")};
        color: ${tv("color-text")};
        font: inherit;
        font-weight: 700;
        cursor: pointer;
        --vi-icon-size: 20px;
      }
      .smodes {
        padding: 8px 0;
      }
      .smodes .modes {
        margin-top: 0;
      }
      .ssched {
        display: grid;
      }
      .sline {
        display: grid;
        gap: 6px;
        padding: 8px 0;
        border-top: 1px solid ${tv("color-border")};
      }
      .sgroup > i + .ssched .sline:first-child {
        border-top: 0;
      }
      .slabel {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .stimes {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
      }
      .stimes .sarrows {
        margin-left: 0;
      }
      .stimes .sval {
        min-width: 48px;
      }
      .sdash {
        color: ${tv("color-text-muted")};
      }
      .sdays {
        display: flex;
        gap: 4px;
      }
      .sday.fixed {
        cursor: default;
        border-style: dashed;
      }
      .sday {
        flex: 1 1 0;
        min-width: 0;
        min-height: 44px;
        border-radius: 12px;
        border: 1px solid ${tv("color-border")};
        background: transparent;
        color: ${tv("color-text-muted")};
        font: inherit;
        font-size: ${tv("font-size-small")};
        cursor: pointer;
      }
      .sday.on {
        background: ${tv("color-selected")};
        color: ${tv("color-on-selected")};
        font-weight: 700;
        border-color: transparent;
      }
      .sgraph {
        height: ${tv("graph-height")};
        padding: 6px 0;
      }
    `,
  ];
}
