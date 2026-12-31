// Editor karty Graf (30. 11. 2026): bloky z editorů Senzoru a Režimu. Entity: řady (až 8)
// jako rozbalovací řádky s úchytem ⠿ (sdílené editor/row-drag.ts); u řady jen to, co se u zvoleného
// druhu uplatní. Obsah: název, hodnota, podtitul, min / průměr / max. Chování: ťuknutí a podržení
// u ikony, názvu, hodnoty a grafu. Předvolby a hodnoty: Další hodnoty a Barvy podle hodnoty.
// Sekce Graf: druh, období (i přepínač na kartě), seskupení, osy, kurzor, porovnání, pásma.
import type { StatusKind } from "../parts/status-chips";
import { css, html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { GRAPH_CHARTS, GRAPH_DOMAINS, GRAPH_TEXT_SPECS, MAX_SERIES, RING_SIZE, axisTitle, graphItemRange, graphItems, graphPartOrder, monthsOf, type GraphPanel, type GraphPart, type GraphBand, type GraphCardConfig, type GraphChart, type GraphEvent, type GraphItem, type GraphValue } from "./vi-graph-card";
import { blockPart, cardBlocks, type CardPart } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, iconField, numberField, segmentedField, selectField, switchField, textField, tokenField } from "../editor/fields";
import { actionField } from "../editor/action-field";
import { entityArea, entityName } from "../core/entity-filter";
import { RULE_ANIMATIONS } from "../core/anim-rules";
import type { Threshold } from "../core/thresholds";
import { gradientField } from "../editor/gradient-field";
import { colorRangesField } from "../editor/color-ranges-field";
import { forecastField } from "../editor/forecast-field";
import { listAttributes } from "../core/list-attribute";
import { dragHandle, moveItem } from "../editor/row-drag";
import { GROUP_FUNCS, GROUP_UNITS, PERIODS, type PeriodId } from "../core/series";
import type { TextSpec } from "../core/text-styles";
import { tv, type TokenGroup } from "../tokens/tokens";
import { CHART_COLORS, RING_ENDS, RING_WIDTH, type RingEnd } from "../parts/chart";
import "../editor/vi-action-list";

export class ViGraphCardEditor extends ViModeCardEditor {
  /** Otevřená hodnota pod pruhem podle pořadí entity (koment O316). */
  @state() private openRowValue: Record<number, number | undefined> = {};
  protected ownPresetsBlock(): boolean {
    return false;
  }

  static styles = [
    ...ViModeCardEditor.styles,
    css`
      /* Rozbalovací bloky a řádky seznamu jsou sdílené (editor/editor-styles.ts, návrh 23). */
      .pnum {
        flex: none;
        color: var(--_muted);
        font-variant-numeric: tabular-nums;
      }
      /* Graf bez vlastního názvu: „Graf 1“ je celý název. */
      .pnum:last-child {
        color: inherit;
      }
      /* Graf nad sebou: blok s entitami a nastavením grafu (návrh 21, bod 1). */
      .panel-body {
        display: grid;
        gap: ${tv("space-gap-small")};
      }
      /* Hodnoty v záhlaví: řádky hodnot a pod nimi Rozložení/Zarovnání s odstupem (koment O105). */
      .vals {
        display: grid;
        gap: ${tv("space-gap-small")};
      }
      .vals > .field {
        margin-top: ${tv("space-label")};
      }
      .panel-body > .group-title {
        margin-top: ${tv("space-gap-small")};
      }
    `,
  ];

  /** Stavové štítky Graf nemá (koment 305): u grafů je uživatelé nechtějí, stav ukazují pásma na pozadí. */
  /** Graf: porucha a vlastní (koment 388). */
  protected statusKinds(): StatusKind[] {
    return ["fault", "custom"];
  }

  protected hasStatusChips(): boolean {
    return false;
  }

  @state() private gesturePart: CardPart = "icon";

  private get gc(): GraphCardConfig {
    return (this.config ?? {}) as GraphCardConfig;
  }

  private chart(): GraphChart {
    const k = this.gc.chart;
    return k && GRAPH_CHARTS.includes(k) ? k : "history";
  }

  protected minWidth(): CardWidth {
    return "third";
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "graph", "appearance", "layout", "advanced"];
  }

  protected hasPresetBlock(): boolean {
    return false;
  }

  protected switchRulesLabel(): undefined {
    return undefined;
  }

  /** Jen texty, které zvolený druh grafu ukazuje; už nastavené zůstanou vidět, ať jdou smazat. */
  protected textSpecs(): TextSpec[] {
    const c = this.gc;
    const share = this.chart() === "share";
    const lists = this.chart() === "progress" || this.chart() === "ring" || this.chart() === "rank";
    const legend = share || (!lists && c.legend !== false && (c.legend === true || graphItems(c).length > 1));
    const center = share && c.share_shape !== "pie" && c.share_center !== "none";
    return GRAPH_TEXT_SPECS.filter((s) => {
      if ((c.fonts as Record<string, unknown> | undefined)?.[s.id]) return true;
      if (s.id === "legend_value" || s.id === "legend_name") return legend;
      if (s.id === "center") return center;
      return !share || s.id === "name" || s.id === "state";
    });
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "graph"];
  }

  protected resetLayout(): void {
    for (const k of ["layout", "order", "captions", "parts_order", "elements", "width"]) this.set(k, undefined);
  }

  /** Graf nemá vybrané tlačítko: volba „Pozadí vybrané položky“ by nic nedělala (#292). */
  protected highlightField(): typeof nothing {
    return nothing;
  }

  /** Řady: celý seznam do entities (hlavní entita = první řada, entity se smaže). */
  private saveItems(list: GraphItem[]): void {
    this.set("entity", undefined);
    this.set("entities", list.length ? list.map((x) => (Object.keys(x).filter((k) => (x as unknown as Record<string, unknown>)[k] !== undefined).length === 1 ? x.entity : x)) : undefined);
  }

  private rawItems(): GraphItem[] {
    const raw = Array.isArray(this.gc.entities) ? this.gc.entities.map((x) => (typeof x === "string" ? { entity: x } : { ...x, entity: x.entity ?? "" })) : [];
    if (this.gc.entity && raw[0]?.entity !== this.gc.entity) raw.unshift({ entity: this.gc.entity });
    return raw;
  }

  private numericAttrs(id: string): string[] {
    const a = this.hass?.states?.[id]?.attributes ?? {};
    return Object.keys(a).filter((k) => typeof a[k] === "number" && !["supported_features", "min", "max", "step", "min_temp", "max_temp", "target_temp_step", "precision"].includes(k));
  }

  private cats(): boolean {
    return this.chart() === "rank" || this.chart() === "share";
  }

  private panelsOn(): boolean {
    const ch = this.chart();
    return Array.isArray(this.gc.panels) && this.gc.panels.length > 1 && (ch === "history" || ch === "bars");
  }

  /** Entita v seznamu: rozbalovací blok s nastavením, které se u zvoleného druhu grafu uplatní. */
  private renderItem(x: GraphItem, i: number, count: number, drag?: { index: number; count: number; move: (a: number, b: number) => void }): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const chart = this.chart();
    const lists = chart === "progress" || chart === "ring";
    const st = this.hass?.states?.[x.entity];
    const attrs = x.entity ? this.numericAttrs(x.entity) : [];
    const lists2 = x.entity ? listAttributes(st?.attributes) : [];
    const put = (patch: Partial<GraphItem>) => {
      const raw = this.rawItems();
      this.saveItems(raw.map((y, j) => (j === i ? ({ ...y, ...patch } as GraphItem) : y)));
    };
    const panels = this.panelsOn() ? (this.gc.panels as GraphPanel[]) : [];
    const d = drag ?? { index: i, count, move: (a2: number, b2: number) => this.saveItems(moveItem(this.rawItems(), a2, b2)) };
    return html`<div class="drow gi"><details class="part-item" ?open=${!x.entity}>
      <summary>${dragHandle(t("editor.item_move"), d.index, d.count, d.move)}<span class="sbtn"><span class="nm">${x.entity ? x.name || entityName(st, x.entity) : t("graph.ed_series_new")}</span><small>${t("graph.ed_series")} ${i + 1}${i === 0 ? ` · ${t("graph.ed_main")}` : ""}</small></span>
        <button type="button" class="icon-btn part-del" aria-label=${t("graph.ed_remove")} title=${t("graph.ed_remove")} @click=${(e: Event) => {
          e.preventDefault();
          e.stopPropagation();
          this.saveItems(this.rawItems().filter((_, j) => j !== i));
        }}>×</button></summary>
      <div class="part-body">
        ${entityField({ hass: this.hass, label: t("sensor.ed_entity_short"), value: x.entity, domains: GRAPH_DOMAINS, onChange: (v) => put({ entity: v, attribute: undefined }) })}
        ${textField({ label: t("editor.item_name"), value: x.name, placeholder: entityName(st, x.entity), onChange: (v) => put({ name: v || undefined }) })}
        ${panels.length
          ? selectField({
              label: t("graph.ed_item_panel"),
              value: String(Math.min(panels.length - 1, Math.max(0, Number(x.panel) || 0))),
              options: panels.map((p, k) => ({ value: String(k), label: p.name || `${t("graph.ed_panel")} ${k + 1}` })),
              onChange: (v) => put({ panel: Number(v) || undefined }),
            })
          : nothing}
        ${(attrs.length || lists2.length) && !lists
          ? selectField({
              label: t("graph.ed_attribute"),
              value: x.attribute ?? "",
              options: [{ value: "", label: t("graph.ed_attribute_state") }, ...attrs.map((a2) => ({ value: a2, label: a2 })), ...lists2.map((a2) => ({ value: a2, label: t("graph.ed_attribute_list", { name: a2 }) }))],
              onChange: (v) => put({ attribute: v || undefined }),
            })
          : nothing}
        ${lists2.length && !lists ? html`<span class="hint">${t("graph.ed_attribute_list_hint")}</span>` : nothing}
        ${chart === "history" ? this.forecastFields(x, put) : nothing}
        ${tokenField({ name: "color-accent-1", label: t("sensor.ed_color"), value: x.color, inherited: count === 1 && !lists ? t("graph.color_gradient") : "", preview: count === 1 ? undefined : CHART_COLORS[i % CHART_COLORS.length], color: true, t, onChange: (v) => put({ color: v || undefined }) })}
        ${chart === "history"
          ? segmentedField<string>({
              label: t("sensor.g_kind"),
              value: x.kind ?? "",
              options: [
                { value: "", label: t("graph.auto") },
                { value: "line", label: t("sensor.g_line") },
                { value: "area", label: t("sensor.g_area") },
                { value: "step", label: t("graph.k_step") },
                { value: "bars", label: t("sensor.g_bars") },
              ],
              onChange: (v) => put({ kind: (v || undefined) as GraphItem["kind"] }),
            })
          : nothing}
        ${chart === "history" && x.kind === "step" ? switchField({ label: t("graph.ed_fill"), checked: x.fill === true, onChange: (v) => put({ fill: v || undefined }) }) : nothing}
        ${chart === "bars"
          ? segmentedField<string>({
              label: t("sensor.g_kind"),
              value: x.kind === "line" ? "line" : "bars",
              options: [
                { value: "bars", label: t("sensor.g_bars") },
                { value: "line", label: t("sensor.g_line") },
              ],
              onChange: (v) => put({ kind: v === "line" ? "line" : undefined }),
            })
          : nothing}
        ${(chart === "history" || chart === "bars") && count > 1
          ? segmentedField<"left" | "right">({
              label: t("graph.ed_axis"),
              value: x.axis ?? "left",
              options: [
                { value: "left", label: t("graph.axis_left") },
                { value: "right", label: t("graph.axis_right") },
              ],
              onChange: (v) => put({ axis: v === "left" ? undefined : v }),
            })
          : nothing}
        ${chart === "rank" && this.gc.two_sided
          ? segmentedField<"left" | "right">({
              label: t("graph.ed_side"),
              value: x.side ?? "left",
              options: [
                { value: "left", label: t("graph.axis_left") },
                { value: "right", label: t("graph.axis_right") },
              ],
              onChange: (v) => put({ side: v === "left" ? undefined : v }),
            })
          : nothing}
        ${chart === "history" || chart === "bars" || chart === "rank"
          ? switchField({ label: t("graph.ed_invert"), checked: x.invert === true, hint: t("graph.ed_invert_hint"), onChange: (v) => put({ invert: v || undefined }) })
          : nothing}
        ${!lists && count > 1 ? switchField({ label: t("graph.ed_hidden"), checked: x.hidden === true, hint: t("graph.ed_hidden_hint"), onChange: (v) => put({ hidden: v || undefined }) }) : nothing}
        ${chart === "bars" || this.gc.value_mode === "period" || (chart === "history" && this.gc.group && this.gc.group !== "none" && this.gc.group !== "auto")
          ? selectField({
              label: t("graph.ed_func"),
              value: x.func ?? "",
              options: [{ value: "", label: t("graph.func_card") }, ...GROUP_FUNCS.map((f) => ({ value: f, label: t(`graph.f_${f}`) }))],
              onChange: (v) => put({ func: (v || undefined) as GraphItem["func"] }),
            })
          : nothing}
        ${lists
          ? html`${chart === "progress" ? iconField({ hass: this.hass, label: t("graph.ed_icon"), value: x.icon, placeholder: typeof st?.attributes?.icon === "string" ? st.attributes.icon : "", onChange: (v) => put({ icon: v || undefined }) }) : nothing}
              ${x.entity.startsWith("timer.")
                ? html`<span class="hint">${t("graph.ed_timer_hint")}</span>`
                : html`${numberField({ label: t("graph.ed_min"), value: x.min, placeholder: 0, onChange: (v) => put({ min: v }) })}
                    ${textField({ label: t("graph.ed_max"), value: x.max === undefined ? "" : String(x.max), placeholder: "100", hint: t("graph.ed_max_hint"), onChange: (v) => put({ max: v.trim() === "" ? undefined : Number.isFinite(Number(v.replace(",", "."))) ? Number(v.replace(",", ".")) : v.trim() }) })}`}`
          : nothing}
        ${textField({ label: t("editor.value_unit"), value: x.unit, placeholder: typeof st?.attributes?.unit_of_measurement === "string" ? st.attributes.unit_of_measurement : "", onChange: (v) => put({ unit: v || undefined }) })}
        ${numberField({ label: t("editor.value_decimals"), value: x.decimals, min: 0, max: 4, step: 1, placeholder: t("graph.auto"), onChange: (v) => put({ decimals: v }) })}
        ${chart === "progress"
          ? html`<details class="subsec">
              <summary><span>${t("graph.ed_row_values")}</span>${x.values?.length ? html`<span class="badge custom">${x.values.length}</span>` : nothing}</summary>
              <span class="hint">${t("graph.ed_row_values_hint")}</span>
              ${this.valueList(x.values ?? [], (l) => put({ values: l.length ? l : undefined }), this.openRowValue[i], (n) => (this.openRowValue = { ...this.openRowValue, [i]: n }), false)}
              ${x.values?.length && !(this.gc.values?.length) ? this.valuesWidthOf(this.gc.values_width, (w) => this.set("values_width", w), this.gc.values_rows, (v) => this.set("values_rows", v), this.gc.values_edges === true, (v) => this.set("values_edges", v)) : nothing}
            </details>`
          : nothing}
        <div class="row-buttons">
          <button type="button" class="secondary danger" @click=${() => this.saveItems(this.rawItems().filter((_, j) => j !== i))}>${t("graph.ed_remove")}</button>
        </div>
      </div>
    </details></div>`;
  }

  private renderEntity(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const raw = this.rawItems();
    const chart = this.chart();
    const canPanels = chart === "history" || chart === "bars";
    return html`
      ${segmentedField<GraphChart>({
        label: t("graph.ed_chart"),
        value: chart,
        options: GRAPH_CHARTS.map((k) => ({ value: k, label: t(`graph.c_${k}`) })),
        onChange: (v) => this.set("chart", v === "history" ? undefined : v),
      })}
      <span class="hint">${t(`graph.c_${chart}_hint`)}</span>
      ${canPanels
        ? switchField({
            label: t("graph.ed_panels"),
            checked: this.panelsOn(),
            hint: t("graph.ed_panels_hint"),
            onChange: (v) => {
              const items = this.rawItems();
              if (v) {
                const old = this.takeKept<{ panels: unknown; items: Record<string, unknown> }>("panels");
                this.set("panels", old?.panels ?? [{}, {}]);
                if (old) this.saveItems(items.map((x) => ({ ...x, panel: old.items?.[x.entity] as typeof x.panel })));
              } else {
                this.keepValue("panels", { panels: this.gc.panels, items: Object.fromEntries(items.map((x) => [x.entity, x.panel])) });
                this.set("panels", undefined);
                this.saveItems(items.map((x) => ({ ...x, panel: undefined })));
              }
            },
          })
        : nothing}
      ${this.panelsOn()
        ? this.renderPanels()
        : html`<p class="group-title">${t("graph.ed_series_title")}</p>
            ${raw.map((x, i) => this.renderItem(x, i, raw.length))}
            ${raw.length < MAX_SERIES ? html`<button type="button" class="add" @click=${() => this.saveItems([...raw, { entity: "" }])}>+ ${t("graph.ed_add")}</button>` : nothing}`}
      ${chart === "history" || chart === "bars" ? this.renderEvents() : nothing}
    `;
  }

  /** Předpověď u entity (návrh 22, bod 3): entita počasí nebo senzor s předpovědí, hodnota. */
  private forecastFields(x: GraphItem, put: (patch: Partial<GraphItem>) => void): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    return forecastField({ t, hass: this.hass, entity: x.forecast, attribute: x.forecast_attribute, onChange: put, hint: html`<span class="hint">${t(this.gc.future === undefined ? "graph.ed_forecast_future" : "graph.ed_forecast_hint")}</span>` });
  }

  /** Entity předpovědi hned pod „Do budoucna“ (koment O191); stejné pole je i u entity v sekci Entity. */
  private futureEntities(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const raw = this.rawItems();
    return html`${raw.map((x, i) =>
      x.attribute && listAttributes(this.hass?.states?.[x.entity]?.attributes).includes(x.attribute)
        ? nothing
        : forecastField({
            t,
            hass: this.hass,
            label: `${t("graph.ed_forecast")}: ${x.name || String(this.hass?.states?.[x.entity]?.attributes?.friendly_name ?? x.entity)}`,
            entity: x.forecast,
            attribute: x.forecast_attribute,
            onChange: (patch) => this.saveItems(raw.map((y, j) => (j === i ? { ...y, ...patch } : y))),
          }),
    )}`;
  }

  /** Pruhy událostí pod grafem (návrh 22, bod 4): každý pruh má vlastní nastavení. */
  private renderEvents(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const list = (Array.isArray(this.gc.events) ? this.gc.events : []).filter((e) => e && typeof e === "object");
    const save = (next: GraphEvent[]) => this.set("events", next.length ? next : undefined);
    return html`<p class="group-title">${t("graph.ed_events")}</p>
      <span class="hint">${t("graph.ed_events_hint")}</span>
      ${list.map((e, i) => {
        const st = this.hass?.states?.[e.entity];
        const put = (patch: Partial<GraphEvent>) => save(list.map((y, j) => (j === i ? ({ ...y, ...patch } as GraphEvent) : y)));
        const mode = Array.isArray(e.states) ? "pick" : e.show === "all" ? "all" : "on";
        return html`<div class="drow gi"><details class="part-item" ?open=${!e.entity}>
          <summary>${dragHandle(t("editor.item_move"), i, list.length, (a2, b2) => save(moveItem(list, a2, b2)))}<span class="sbtn"><span class="nm">${e.entity ? e.name || entityName(st, e.entity) : t("graph.ed_event_new")}</span><small>${t("graph.ed_event")} ${i + 1}${e.hidden ? ` · ${t("graph.ed_event_hidden")}` : ""}</small></span>
            <button type="button" class="icon-btn part-del" aria-label=${t("graph.ed_remove")} title=${t("graph.ed_remove")} @click=${(ev: Event) => {
              ev.preventDefault();
              ev.stopPropagation();
              save(list.filter((_, j) => j !== i));
            }}>×</button></summary>
          <div class="part-body">
            ${entityField({ hass: this.hass, label: t("graph.ed_event_entity"), value: e.entity, onChange: (v) => put({ entity: v, states: undefined, ...(e.color ? {} : { color: this.sameEntityColor(v) }) }) })}
            ${textField({ label: t("editor.item_name"), value: e.name, placeholder: entityName(st, e.entity), onChange: (v) => put({ name: v || undefined }) })}
            ${switchField({ label: t("graph.ed_event_label"), checked: e.label !== false, onChange: (v) => put({ label: v ? undefined : false }) })}
            ${segmentedField<string>({
              label: t("graph.ed_event_show"),
              value: mode,
              options: [
                { value: "on", label: t("graph.ev_on") },
                { value: "all", label: t("graph.ev_all") },
                { value: "pick", label: t("graph.ev_pick") },
              ],
              onChange: (v) => put({ show: v === "all" ? "all" : undefined, states: v === "pick" ? (Array.isArray(e.states) ? e.states : st?.state ? [st.state] : []) : undefined }),
            })}
            ${mode === "pick"
              ? textField({
                  label: t("graph.ed_event_states"),
                  value: (e.states ?? []).join(", "),
                  example: st?.state ?? "on",
                  hint: t("graph.ed_event_states_hint", { state: st?.state ?? "—" }),
                  onChange: (v) => put({ states: v.split(",").map((q) => q.trim()).filter(Boolean) }),
                })
              : nothing}
            ${mode === "all" ? nothing : tokenField({ name: "color-accent-1", label: t("graph.ed_event_color"), value: e.color, inherited: "", color: true, t, onChange: (v) => put({ color: v || undefined }) })}
            ${segmentedField<string>({
              label: t("graph.ed_event_size"),
              value: e.size ?? "m",
              options: [
                { value: "s", label: t("graph.ev_s") },
                { value: "m", label: t("graph.ev_m") },
                { value: "l", label: t("graph.ev_l") },
              ],
              onChange: (v) => put({ size: v === "m" ? undefined : (v as GraphEvent["size"]) }),
            })}
            ${switchField({ label: t("graph.ed_event_hide"), checked: e.hidden === true, onChange: (v) => put({ hidden: v || undefined }) })}
          </div>
        </details></div>`;
      })}
      ${list.length < 6 ? html`<button type="button" class="add" @click=${() => save([...list, { entity: "" }])}>+ ${t("graph.ed_event_add")}</button>` : nothing}`;
  }

  /** Grafy nad sebou (návrh 21, bod 1): blok pro každý graf s entitami a vlastním nastavením, pořadí ⠿. */
  /** Délka vlastního období v hodinách, dnech (koment O183, ukládá se v hodinách) nebo měsících (koment O195, `months`). */
  private lengthUnits = new Map<string, "h" | "d" | "m">();
  private lengthFields(key: string, hours: number, months: number | undefined, set: (h: number | undefined, m: number | undefined) => void): TemplateResult {
    const t = (k: string) => this.t(k);
    const unit = months ? "m" : (this.lengthUnits.get(key) ?? (hours >= 24 && hours % 24 === 0 ? "d" : "h"));
    return html`${numberField({ placeholder: null,
        label: t("graph.ed_length"),
        value: unit === "m" ? months : unit === "d" ? Math.round((hours / 24) * 100) / 100 : hours,
        min: unit === "h" ? 0.05 : 1,
        max: unit === "m" ? 60 : unit === "d" ? 365 : 8760,
        step: unit === "h" ? 0.05 : 1,
        hint: unit === "m" ? (this.chart() === "bars" ? t("graph.ed_months_hint") : undefined) : unit === "d" ? undefined : t("graph.ed_hours_hint"),
        onChange: (v) => (unit === "m" ? set(undefined, v && v > 0 ? Math.round(v) : undefined) : set(v && v > 0 ? (unit === "d" ? v * 24 : v) : undefined, undefined)),
      })}
      ${segmentedField<"h" | "d" | "m">({
        label: t("graph.ed_length_unit"),
        value: unit,
        options: [
          { value: "h", label: t("graph.unit_hours") },
          { value: "d", label: t("graph.unit_days") },
          { value: "m", label: t("graph.unit_months") },
        ],
        onChange: (v) => {
          if (v === unit) return;
          this.lengthUnits.set(key, v);
          const h = months ? months * 30 * 24 : hours;
          if (v === "m") set(undefined, h >= 60 * 24 ? Math.min(60, Math.round(h / 24 / 30)) : 6);
          else set(v === "d" ? Math.min(365, Math.max(1, Math.round(h / 24))) * 24 : Math.min(8760, h), undefined);
          this.requestUpdate();
        },
      })}`;
  }

  /** Období a body za hodinu jednoho grafu nad sebou (koment 322); prázdné = podle sekce Graf. */
  private panelPeriodFields(p: GraphPanel, put: (patch: Partial<GraphPanel>) => void): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const c = this.gc;
    const chart = this.chart();
    const smoothOn = chart === "history" && (p.kind ?? c.kind) !== "step" && (p.kind ?? c.kind) !== "bars" && (p.smooth ?? c.smooth) !== false;
    return html`${selectField({
        label: t("graph.ed_period"),
        value: Number(p.hours) > 0 || monthsOf(p.months) ? "custom" : (p.period ?? ""),
        options: [
          { value: "", label: t("graph.ed_panel_period_card") },
          ...PERIODS.map((q) => ({ value: q, label: t(`graph.p_${q}`) })),
          { value: "custom", label: t("graph.p_custom") },
        ],
        onChange: (v) => put(v === "custom" ? (monthsOf(p.months) ? { period: undefined } : { period: undefined, hours: Number(p.hours) > 0 ? p.hours : chart === "history" ? 1 : 72 }) : { hours: undefined, months: undefined, period: (v || undefined) as PeriodId | undefined }),
      })}
      ${Number(p.hours) > 0 || monthsOf(p.months)
        ? this.lengthFields(`p${this.gc.panels?.indexOf(p) ?? 0}`, Number(p.hours) || 0, monthsOf(p.months), (hours, months) => put({ hours, months }))
        : nothing}
      ${p.period || Number(p.hours) > 0 || monthsOf(p.months) ? html`<span class="hint">${t("graph.ed_panel_period_hint")}</span>` : nothing}
      ${smoothOn
        ? numberField({
            label: t("graph.ed_pph"),
            value: p.points_per_hour,
            min: 0.1,
            max: 600,
            step: 0.1,
            placeholder: Number(c.points_per_hour) > 0 ? String(c.points_per_hour) : t("graph.ed_pph_ph"),
            hint: t("graph.ed_pph_hint"),
            onChange: (v) => put({ points_per_hour: v && v > 0 ? v : undefined }),
          })
        : nothing}`;
  }

  private renderPanels(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const c = this.gc;
    const panels = (c.panels ?? []) as GraphPanel[];
    const raw = this.rawItems();
    const idx = (x: GraphItem) => Math.min(panels.length - 1, Math.max(0, Math.floor(Number(x.panel) || 0)));
    const putPanel = (k: number, patch: Partial<GraphPanel>) => this.set("panels", panels.map((p, j) => (j === k ? Object.fromEntries(Object.entries({ ...p, ...patch }).filter(([, v]) => v !== undefined)) : p)));
    const movePanel = (from: number, to: number) => {
      const order = moveItem(panels.map((_, k) => k), from, to);
      this.set("panels", order.map((k) => panels[k]));
      this.saveItems(raw.map((x) => ({ ...x, panel: order.indexOf(idx(x)) || undefined })));
    };
    const removePanel = (k: number) => {
      const next = panels.filter((_, j) => j !== k);
      this.saveItems(raw.map((x) => {
        const p = idx(x);
        return { ...x, panel: (p === k ? 0 : p > k ? p - 1 : p) || undefined };
      }));
      if (next.length === 1) {
        // Zbývá jediný graf: jeho vlastní nastavení přejde na kartu, jinak by se ztratilo.
        const own: Partial<GraphPanel> = { ...next[0] };
        // Ťuknutí a podržení přejdou do Chování → Graf (i výslovné „none“), název a výška patřily jen panelu.
        for (const key of ["name", "height", "tap_action", "hold_action"] as const) delete own[key];
        for (const key of ["tap_action", "hold_action"] as const) if (next[0]?.[key] !== undefined) this.set(`actions.graph.${key}`, next[0][key]);
        if (k === 0) for (const key of ["min", "max", "bands", "y_title", "y2_title", "y2_min", "y2_max"] as const) if (c[key] !== undefined && own[key] === undefined) this.set(key, undefined);
        for (const [key, v] of Object.entries(own)) if (v !== undefined) this.set(key, v);
      }
      this.set("panels", next.length > 1 ? next : undefined);
    };
    return html`<p class="group-title">${t("graph.ed_panels_title")}</p>
      ${panels.map((p, k) => {
        const mine = raw.map((x, i) => ({ x, i })).filter((q) => idx(q.x) === k);
        const moveIn = (a2: number, b2: number) => {
          const globals = mine.map((q) => q.i);
          const order = moveItem(globals, a2, b2);
          const next = [...raw];
          globals.forEach((g, j) => (next[g] = raw[order[j]]));
          this.saveItems(next);
        };
        const kind = p.kind ?? "";
        return html`<div class="drow gi"><details class="part-item" ?open=${!mine.length}>
          <summary>${dragHandle(t("graph.ed_panel_move"), k, panels.length, movePanel)}<span class="sbtn"><span class="pnum">${t("graph.ed_panel")} ${k + 1}</span>${p.name ? html`<span class="nm">${p.name}</span>` : nothing}${mine.length ? nothing : html`<small>${t("graph.ed_panel_empty")}</small>`}</span>
            ${panels.length > 1
              ? html`<button type="button" class="icon-btn part-del" aria-label=${t("graph.ed_panel_remove")} title=${t("graph.ed_panel_remove")} @click=${(e: Event) => {
                  e.preventDefault();
                  e.stopPropagation();
                  removePanel(k);
                }}>×</button>`
              : nothing}</summary>
          <div class="part-body panel-body">
            <p class="group-title">${t("graph.ed_series_title")}</p>
            ${mine.map((q, j) => this.renderItem(q.x, q.i, raw.length, { index: j, count: mine.length, move: moveIn }))}
            ${raw.length < MAX_SERIES ? html`<button type="button" class="add" @click=${() => this.saveItems([...raw, { entity: "", panel: k || undefined }])}>+ ${t("graph.ed_add")}</button>` : nothing}
            ${textField({ label: t("graph.ed_panel_name"), value: p.name, placeholder: `${t("graph.ed_panel")} ${k + 1}`, onChange: (v) => putPanel(k, { name: v || undefined }) })}
            ${segmentedField<string>({
              label: t("graph.ed_panel_height"),
              value: String(p.height ?? 1),
              options: [
                { value: "0.5", label: "½" },
                { value: "1", label: "1×" },
                { value: "1.5", label: "1½" },
                { value: "2", label: "2×" },
              ],
              onChange: (v) => putPanel(k, { height: v === "1" ? undefined : Number(v) }),
            })}
            <details class="part-item">
              <summary><span>${t("graph.ed_panel_settings")}</span></summary>
              <div class="part-body">
                ${this.panelPeriodFields(p, (patch) => putPanel(k, patch))}
                ${this.chart() === "history"
                  ? segmentedField<string>({
                      label: t("sensor.g_kind"),
                      value: kind,
                      options: [
                        { value: "", label: t("graph.auto") },
                        { value: "line", label: t("sensor.g_line") },
                        { value: "area", label: t("sensor.g_area") },
                        { value: "step", label: t("graph.k_step") },
                        { value: "bars", label: t("sensor.g_bars") },
                      ],
                      onChange: (v) => putPanel(k, { kind: (v || undefined) as GraphPanel["kind"] }),
                    })
                  : nothing}
                ${this.chart() === "history" && kind === "step" ? switchField({ label: t("graph.ed_fill"), checked: p.fill === true, onChange: (v) => putPanel(k, { fill: v || undefined }) }) : nothing}
                ${this.stackField(p.stack, (v) => putPanel(k, { stack: v }))}
                ${this.labelsField(p.labels, (v) => putPanel(k, { labels: v }))}
                ${segmentedField<string>({
                  label: t("sensor.g_y"),
                  value: p.y_axis ?? "",
                  options: [
                    { value: "", label: t("graph.auto") },
                    { value: "none", label: t("sensor.ax_none") },
                    { value: "minmax", label: t("sensor.ax_minmax") },
                    { value: "grid", label: t("sensor.ax_grid") },
                  ],
                  onChange: (v) => putPanel(k, { y_axis: (v || undefined) as GraphPanel["y_axis"] }),
                })}
                ${numberField({ label: t("sensor.g_min"), value: p.min, placeholder: t("graph.auto"), onChange: (v) => putPanel(k, { min: v }) })}
                ${numberField({ label: t("sensor.g_max"), value: p.max, hint: t("sensor.g_minmax_hint"), placeholder: t("graph.auto"), onChange: (v) => putPanel(k, { max: v }) })}
                ${graphItems(c).some((x) => x.axis === "right" && idx(x) === k)
                  ? html`${numberField({ label: t("graph.ed_y2_min"), value: p.y2_min, placeholder: t("graph.auto"), onChange: (v) => putPanel(k, { y2_min: v }) })}
                    ${numberField({ label: t("graph.ed_y2_max"), value: p.y2_max, hint: t("graph.ed_y2_minmax_hint"), placeholder: t("graph.auto"), onChange: (v) => putPanel(k, { y2_max: v }) })}`
                  : nothing}
                ${axisTitle(c) ? textField({ label: t("graph.ed_y_title"), value: p.y_title, note: t("graph.ed_y_title_ph"), onChange: (v) => putPanel(k, { y_title: v || undefined }) }) : nothing}
                ${this.bandsEditor(p.bands ?? [], (list) => putPanel(k, { bands: list.length ? list : undefined }))}
              </div>
            </details>
            <details class="part-item">
              <summary><span>${t("graph.ed_panel_actions")}</span>${p.tap_action || p.hold_action ? html`<small>${t("graph.ed_panel_actions_own")}</small>` : nothing}</summary>
              <div class="part-body">
                <span class="hint">${t("graph.ed_panel_actions_hint")}</span>
                ${actionField({ t, hass: this.hass, label: t("editor.tap_action"), value: p.tap_action, defaultLabel: t("graph.ed_panel_action_default"), onChange: (v) => putPanel(k, { tap_action: v }) })}
                ${actionField({ t, hass: this.hass, label: t("editor.hold_action"), value: p.hold_action, defaultLabel: t("graph.ed_panel_action_default"), onChange: (v) => putPanel(k, { hold_action: v }) })}
              </div>
            </details>
          </div>
        </details></div>`;
      })}
      <button type="button" class="add" @click=${() => this.set("panels", [...panels, {}])}>+ ${t("graph.ed_panel_add")}</button>
      <span class="hint">${t("graph.ed_panels_order_hint")}</span>`;
  }

  private stackField(value: GraphPanel["stack"], set: (v: GraphPanel["stack"]) => void): TemplateResult {
    const t = (k: string) => this.t(k);
    return segmentedField<string>({
      label: t("graph.ed_stack"),
      value: value ?? "",
      options: [
        { value: "", label: t("graph.stack_none") },
        { value: "stack", label: t("graph.stack_stack") },
        { value: "percent", label: t("graph.stack_percent") },
      ],
      onChange: (v) => set((v || undefined) as GraphPanel["stack"]),
    });
  }

  private labelsField(value: GraphPanel["labels"], set: (v: GraphPanel["labels"]) => void): TemplateResult {
    const t = (k: string) => this.t(k);
    return html`${segmentedField<string>({
        label: t("graph.ed_labels"),
        value: value ?? "",
        options: [
          { value: "", label: t("graph.labels_off") },
          { value: "on", label: t("graph.labels_on") },
          { value: "inside", label: t("graph.labels_inside") },
        ],
        onChange: (v) => set((v || undefined) as GraphPanel["labels"]),
      })}
      <span class="hint">${t("graph.ed_labels_hint")}</span>`;
  }

  /** Trend u hodnoty (návrh 22, bod 5): druh, za jak dlouho, barvy roste / klesá. */
  private trendFields(): TemplateResult {
    const c = this.gc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    return html`<div class="text-item">
      ${segmentedField<string>({
        label: t("graph.ed_trend"),
        value: c.trend ?? "",
        options: [
          { value: "", label: t("graph.tr_off") },
          { value: "arrow", label: t("graph.tr_arrow") },
          { value: "delta", label: t("graph.tr_delta") },
        ],
        onChange: (v) => this.set("trend", v || undefined),
      })}
      ${c.trend
        ? html`${segmentedField<string>({
              label: t("graph.ed_trend_span"),
              value: c.trend_span === undefined ? "3" : String(c.trend_span),
              options: [
                { value: "1", label: t("graph.p_hours", { n: "1" }) },
                { value: "3", label: t("graph.p_hours", { n: "3" }) },
                { value: "24", label: t("graph.p_hours", { n: "24" }) },
                { value: "period", label: t("graph.tr_period") },
              ],
              onChange: (v) => this.set("trend_span", v === "3" ? undefined : v === "period" ? "period" : Number(v)),
            })}
            ${tokenField({ name: "color-accent-3", label: t("graph.ed_trend_up"), value: c.trend_up_color, inherited: "", color: true, t, onChange: (v) => this.set("trend_up_color", v || undefined) })}
            ${tokenField({ name: "color-accent-3", label: t("graph.ed_trend_down"), value: c.trend_down_color, inherited: "", color: true, t, onChange: (v) => this.set("trend_down_color", v || undefined) })}`
        : nothing}
    </div>`;
  }

  private renderContent(): TemplateResult {
    const c = this.gc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const main = graphItems(c)[0];
    const st = main ? this.hass?.states?.[main.entity] : undefined;
    const lists = this.chart() === "progress" || this.chart() === "ring";
    const noPlot = lists || this.cats();
    const on = (k: "name" | "value" | "subtitle" | "stats" | "ring") => c.texts?.[k] !== false;
    const toggle = (k: "name" | "value" | "subtitle" | "stats" | "ring", label: string, field?: TemplateResult, hint?: string) => html`<div class="text-item">
      ${switchField({ label, checked: on(k), hint, onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) })}
      ${on(k) && field ? field : nothing}
    </div>`;
    return html`
      ${this.mainIconField(t("editor.text_icon"), true)}
      ${toggle("name", t("editor.text_name"), textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: entityName(st, main?.entity ?? ""), onChange: (v) => this.set("name", v) }))}
      ${noPlot ? nothing : toggle("value", t("sensor.text_value"), this.valuesFields(), t("graph.ed_value_hint"))}
      ${toggle("subtitle", t("editor.text_subtitle"), textField({ label: t("editor.text_custom"), value: c.subtitle, placeholder: lists ? entityArea(this.hass, main?.entity ?? "") : undefined, note: lists ? undefined : t("graph.ed_subtitle_ph"), onChange: (v) => this.set("subtitle", v) }))}
      ${this.chart() === "ring" ? toggle("ring", t("graph.ed_ring_name"), undefined, t("graph.ed_ring_name_hint")) : nothing}
      ${noPlot ? nothing : toggle("stats", t("graph.ed_stats"), undefined, t("graph.ed_stats_hint"))}
      ${this.chart() === "history" && on("value") ? this.trendFields() : nothing}
      ${noPlot
        ? nothing
        : selectField({
            label: t("graph.ed_legend"),
            value: c.legend === true ? "on" : c.legend === false ? "off" : "auto",
            options: [
              { value: "auto", label: t("graph.legend_auto") },
              { value: "on", label: t("graph.legend_on") },
              { value: "off", label: t("graph.legend_off") },
            ],
            onChange: (v) => this.set("legend", v === "on" ? true : v === "off" ? false : undefined),
          })}
      ${!noPlot && c.legend !== false && (c.legend === true || graphItems(c).length > 1)
        ? segmentedField<"inline" | "fill">({
            label: t("graph.ed_legend_layout"),
            value: c.legend_layout === "fill" ? "fill" : "inline",
            options: [
              { value: "inline", label: t("graph.legend_inline") },
              { value: "fill", label: t("graph.legend_fill") },
            ],
            onChange: (v) => this.set("legend_layout", v === "fill" ? v : undefined),
          })
        : nothing}
      ${!noPlot && c.legend !== false && (c.legend === true || graphItems(c).length > 1) ? switchField({ label: t("graph.ed_legend_value_color"), checked: c.legend_value_color === true, onChange: (v) => this.set("legend_value_color", v || undefined) }) : nothing}
    `;
  }

  private renderBehavior(): TemplateResult {
    const c = this.gc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const lists = this.chart() === "progress" || this.chart() === "ring" || this.cats();
    const parts: CardPart[] = lists ? ["icon", "name"] : ["icon", "name", "value", "graph"];
    const part = parts.includes(this.gesturePart) ? this.gesturePart : "icon";
    const cfg = c.actions?.[part];
    return html`
      <div class="group-title">${t("editor.gestures")}</div>
      ${segmentedField<CardPart>({
        label: t("editor.gesture_part"),
        value: part,
        options: parts.map((p) => ({ value: p, label: p === "value" ? t("sensor.text_value") : p === "graph" ? t("editor.section_graph") : t(`editor.part_${p}`) })),
        onChange: (v) => (this.gesturePart = v),
      })}
      ${actionField({ t, hass: this.hass, label: t("editor.tap_action"), value: cfg?.tap_action, defaultLabel: t("tap.more-info"), onChange: (v) => this.set(`actions.${part}.tap_action`, v) })}
      ${actionField({ t, hass: this.hass, label: t("editor.hold_action"), value: cfg?.hold_action, defaultLabel: t("tap.none"), onChange: (v) => this.set(`actions.${part}.hold_action`, v) })}
      <span class="hint">${t(lists ? "graph.ed_rows_gesture_hint" : "graph.ed_gesture_hint")}</span>
      ${this.panelsOn() && !lists ? html`<span class="hint">${t("graph.ed_panels_gesture_hint")}</span>` : nothing}
    `;
  }

  /** Barvy podle hodnoty (jako Senzor): prahy s barvou a animací, co obarvit. */
  private renderThresholds(): TemplateResult {
    const c = this.gc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const list: Threshold[] = Array.isArray(c.thresholds) ? c.thresholds : [];
    const put = (i: number, patch: Partial<Threshold>) => this.set("thresholds", list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    const target = (k: "value" | "icon" | "graph", label: string) =>
      switchField({ label, checked: c.threshold_targets?.[k] !== false, onChange: (v) => this.set(`threshold_targets.${k}`, v ? undefined : false) });
    return html`<p class="group-title">${t("sensor.th_title")}</p>
      <span class="hint">${t("graph.th_hint")}</span>
      <div class="rules">
        ${list.map(
          (x, i) => html`<div class="rule">
            <div class="rule-head">
              <b>${t("sensor.th_item")} ${i + 1}</b>
              <button type="button" class="rule-btn" aria-label=${t("sensor.th_remove")} @click=${() => this.set("thresholds", list.filter((_, j) => j !== i).length ? list.filter((_, j) => j !== i) : undefined)}>×</button>
            </div>
            ${textField({
              label: t("sensor.th_value"),
              value: x.value === undefined ? "" : String(x.value),
              example: "20",
              onChange: (v) => {
                const n = Number(v.replace(",", "."));
                put(i, { value: v.trim() !== "" && Number.isFinite(n) ? n : v.trim() });
              },
            })}
            ${tokenField({ name: "color-accent-1", label: t("sensor.th_color"), value: x.color, inherited: "", color: true, t, onChange: (v) => put(i, { color: v }) })}
            ${selectField({
              label: t("sensor.th_animation"),
              value: x.animation ?? "",
              options: [{ value: "", label: t("sensor.th_anim_none") }, ...RULE_ANIMATIONS.filter((a2) => a2 !== "static").map((a2) => ({ value: a2, label: t(`editor.anim_${a2}`) }))],
              onChange: (v) => put(i, { animation: v || undefined }),
            })}
          </div>`,
        )}
        <button type="button" class="add" @click=${() => this.set("thresholds", [...list, { value: list.length ? Number(list[list.length - 1].value) + 5 || 0 : 20, color: "" }])}>+ ${t("sensor.th_add")}</button>
      </div>
      ${list.length ? html`${target("value", t("sensor.th_target_value"))}${target("icon", t("sensor.th_target_icon"))}${target("graph", t("graph.th_target_graph"))}` : nothing}`;
  }

  /** Pásma na pozadí (karta nebo jeden graf nad sebou). */
  /**
   * Koment O102: velké hodnoty nahoře – zaškrtnuté řady (pořadí úchytem ⠿), barva u každé (výchozí,
   * podle čáry, vlastní), rozložení víc hodnot (Auto přes šířku / Za sebou) a zarovnání jedné hodnoty.
   */
  private valuesFields(): TemplateResult | undefined {
    const c = this.gc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const items = graphItems(c).filter((x, i, all) => x?.entity && all.findIndex((y) => y.entity === x.entity) === i);
    if (!items.length) return undefined;
    const cur: GraphValue[] = Array.isArray(c.head_values) ? c.head_values.filter((v) => items.some((x) => x.entity === v?.entity)) : [{ entity: items[0].entity }];
    const save = (list: GraphValue[]) => this.set("head_values", list);
    const put = (entity: string, patch: Partial<GraphValue>) => save(cur.map((v) => (v.entity === entity ? { ...v, ...patch } : v)));
    // Vypnutá hodnota si pamatuje barvu, název i místo v pořadí (koment O272).
    const toggle = (v: GraphValue, on: boolean) => {
      const key = `head_values:${v.entity}`;
      if (!on) {
        this.keepValue(key, { ...v, at: cur.indexOf(v) });
        return save(cur.filter((q) => q.entity !== v.entity));
      }
      const { at, ...old } = this.takeKept<GraphValue & { at?: number }>(key) ?? { entity: v.entity };
      const next = [...cur];
      next.splice(Math.min(at ?? next.length, next.length), 0, old);
      return save(next);
    };
    const rest = items.filter((x) => !cur.some((v) => v.entity === x.entity)).map((x) => ({ entity: x.entity }) as GraphValue);
    const nameOf = (e: string) => {
      const x = items.find((y) => y.entity === e);
      return x?.name || entityName(this.hass?.states?.[e], e);
    };
    const lineColor = (e: string) => {
      const i = graphItems(c).findIndex((x) => x.entity === e);
      return graphItems(c)[i]?.color || CHART_COLORS[Math.max(0, i) % CHART_COLORS.length];
    };
    const row = (v: GraphValue, on: boolean, k: number) => {
      const mode = v.color === "line" ? "line" : v.color ? "custom" : "";
      return html`<div class="drow gi">
        <details class="part-item">
          <summary>${on ? dragHandle(t("editor.item_move"), k, cur.length, (a, b) => save(moveItem(cur, a, b))) : nothing}<span class="sbtn"><span class="nm">${nameOf(v.entity)}</span><small>${on ? `${k + 1}` : t("graph.ed_value_off")}</small></span></summary>
          <div class="part-body">
            ${switchField({ label: t("graph.ed_value_show"), checked: on, onChange: (x) => toggle(v, x) })}
            ${on ? switchField({ label: t("editor.item_show_name"), checked: v.show_name !== false, onChange: (x) => put(v.entity, { show_name: x ? undefined : false }) }) : nothing}
            ${on
              ? segmentedField<"" | "line" | "custom">({
                  label: t("graph.ed_value_color"),
                  value: mode,
                  options: [
                    { value: "", label: t("graph.ed_value_color_default") },
                    { value: "line", label: t("graph.ed_value_color_line") },
                    { value: "custom", label: t("graph.ed_value_color_custom") },
                  ],
                  onChange: (m) => put(v.entity, { color: m === "line" ? "line" : m === "custom" ? (mode === "custom" ? v.color : lineColor(v.entity)) : undefined }),
                })
              : nothing}
            ${on && mode === "custom" ? tokenField({ name: "color-text", label: t("sensor.th_color"), value: v.color, inherited: "", color: true, t, onChange: (x) => put(v.entity, { color: x || undefined }) }) : nothing}
          </div>
        </details>
      </div>`;
    };
    return html`<div class="vals">
      ${cur.map((v, k) => row(v, true, k))}
      ${rest.map((v) => row(v, false, -1))}
      ${cur.length > 1
        ? html`${segmentedField<"auto" | "inline">({
            label: t("graph.ed_values_layout"),
            value: c.head_values_layout === "inline" ? "inline" : "auto",
            options: [
              { value: "auto", label: t("graph.values_auto") },
              { value: "inline", label: t("graph.values_inline") },
            ],
            onChange: (x) => this.set("head_values_layout", x === "inline" ? "inline" : undefined),
          })}<span class="hint">${t("graph.ed_values_layout_hint")}</span>`
        : cur.length === 1
          ? segmentedField<"left" | "center" | "right">({
              label: t("graph.ed_values_align"),
              value: c.head_values_align ?? "right",
              options: [
                { value: "left", label: t("graph.values_left") },
                { value: "center", label: t("graph.values_center") },
                { value: "right", label: t("graph.values_right") },
              ],
              onChange: (x) => this.set("head_values_align", x === "right" && !Array.isArray(c.head_values) ? undefined : x),
            })
          : nothing}
    </div>`;
  }

  /** Koment O103: entita, která už v grafu barvu má (řada, pruh události, pásmo), dostane stejnou. */
  private sameEntityColor(entity: string): string | undefined {
    if (!entity) return undefined;
    const c = this.gc;
    const all: { entity?: string; color?: string }[] = [
      ...graphItems(c),
      ...(Array.isArray(c.events) ? c.events : []),
      ...(Array.isArray(c.bands) ? c.bands : []),
      ...(Array.isArray(c.panels) ? c.panels.flatMap((p) => (Array.isArray(p?.bands) ? p.bands : [])) : []),
    ];
    return all.find((x) => x?.entity === entity && x.color)?.color || undefined;
  }

  private bandsEditor(list: GraphBand[], save: (list: GraphBand[]) => void): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const put = (i: number, patch: Partial<GraphBand>) => save(list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    return html`<details class="part-item">
      <summary><span>${t("graph.ed_bands")}</span>${list.length ? html`<small>${list.length}</small>` : nothing}</summary>
      <div class="part-body">
        <span class="hint">${t("graph.ed_bands_hint")}</span>
        <div class="rules">
          ${list.map(
            (b2, i) => html`<div class="rule">
              <div class="rule-head">
                <b>${t("graph.ed_band")} ${i + 1}</b>
                <button type="button" class="rule-btn" aria-label=${t("graph.ed_band_remove")} @click=${() => save(list.filter((_, j) => j !== i))}>×</button>
              </div>
              ${entityField({ hass: this.hass, label: t("sensor.ed_entity_short"), value: b2.entity, domains: ["binary_sensor", "input_boolean", "switch", "sensor", "input_select", "select", "sun", "schedule"], onChange: (v) => put(i, { entity: v, ...(b2.color ? {} : { color: this.sameEntityColor(v) }) }) })}
              ${textField({ label: t("graph.ed_band_state"), value: b2.state, example: "on", onChange: (v) => put(i, { state: v || undefined }) })}
              ${tokenField({ name: "color-accent-3", label: t("sensor.th_color"), value: b2.color, inherited: "", color: true, t, onChange: (v) => put(i, { color: v || undefined }) })}
            </div>`,
          )}
          <button type="button" class="add" @click=${() => save([...list, { entity: "" }])}>+ ${t("graph.ed_band_add")}</button>
        </div>
      </div>
    </details>`;
  }

  /** Sekce Graf: nahoře období a druh, další volby v rozbalovacích blocích (sbalené). */
  /** Kruhy (koment O155): velikost, šířka čáry, značka na konci a barvy podle rozsahů hodnoty. */
  private ringFields(): TemplateResult {
    const c = this.gc;
    const t = (k: string) => this.t(k);
    const items = graphItems(c);
    const end = c.ring_end && RING_ENDS.includes(c.ring_end) ? c.ring_end : "none";
    // Meze pruhu barev = rozsah entity (u víc entit první).
    const one = items.length === 1 ? items[0] : undefined;
    const unit = one ? one.unit || String(this.hass?.states?.[one.entity]?.attributes?.unit_of_measurement ?? "") : "";
    const [lo, hi] = one ? graphItemRange(this.hass, one, unit) : graphItemRange(this.hass, items[0] ?? { entity: "" }, "");
    return html`${c.layout === "compact"
        ? nothing
        : numberField({ label: t("graph.ed_ring_size"), value: c.ring_size, min: RING_SIZE.min, max: RING_SIZE.max, step: 10, placeholder: RING_SIZE.base, hint: t("graph.ed_ring_size_hint"), onChange: (v) => this.set("ring_size", v) })}
      ${numberField({ label: t("graph.ed_ring_width"), value: c.ring_width, min: 2, max: 24, step: 1, placeholder: RING_WIDTH, hint: t("graph.ed_ring_width_hint"), onChange: (v) => this.set("ring_width", v) })}
      ${segmentedField<RingEnd>({
        bas: true,
        label: t("graph.ed_ring_end"),
        value: end,
        options: RING_ENDS.map((v) => ({ value: v, label: t(`graph.re_${v}`) })),
        onChange: (v) => this.set("ring_end", v === "none" ? undefined : v),
      })}
      ${end !== "none" ? tokenField({ name: "color-text", label: t("graph.ed_ring_end_color"), value: c.ring_end_color, inherited: "", color: true, t, onChange: (v) => this.set("ring_end_color", v || undefined) }) : nothing}
      ${colorRangesField({ t: (k, v) => this.t(k, v), title: t("graph.ed_ring_colors"), value: c.gradient, lo, hi, unit, onChange: (v) => this.set("gradient", v) })}
      <span class="hint">${t("graph.ed_ring_steps_hint")}</span>`;
  }

  private renderGraph(): TemplateResult {
    const c = this.gc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const chart = this.chart();
    if (chart === "progress" || chart === "ring") return html`<span class="hint">${t("graph.ed_lists_hint")}</span>${chart === "ring" ? this.ringFields() : nothing}`;
    const cats = this.cats();
    const panels = this.panelsOn();
    const picked = Array.isArray(c.periods) ? c.periods : [];
    const usesPeriod = !cats || c.value_mode === "period" || c.two_sided;
    const sub = (title: string, body: unknown, small?: string) => html`<details class="part-item"><summary><span>${title}</span>${small ? html`<small>${small}</small>` : nothing}</summary><div class="part-body">${body}</div></details>`;
    const periodBlock = html`
      <!-- Koment 321: přepínač období na kartě nahoře, výchozí období pod ním. -->
      ${switchField({ label: t("graph.ed_period_switch"), checked: c.period_switch === true, hint: t("graph.ed_period_switch_hint"), onChange: (v) => this.set("period_switch", v || undefined) })}
      ${c.period_switch
        ? sub(
            t("graph.ed_periods"),
            html`<span class="hint">${t("graph.ed_periods_hint")}</span>
              ${PERIODS.map((p) =>
                switchField({
                  label: t(`graph.p_${p}`),
                  checked: picked.includes(p),
                  onChange: (v) => {
                    const next = v ? PERIODS.filter((q) => q === p || picked.includes(q)) : picked.filter((q) => q !== p);
                    this.set("periods", next.length ? (next.slice(0, 5) as PeriodId[]) : undefined);
                  },
                }),
              )}`,
            (picked.length ? picked : chart === "bars" ? ["today", "7d", "30d"] : ["24h", "7d", "30d"]).map((p) => t(`graph.p_${p}`)).join(" · "),
          )
        : nothing}
      ${c.period_switch && (chart === "history" || chart === "bars")
        ? switchField({ label: t("graph.ed_range"), checked: c.period_range === true, hint: t("graph.ed_range_hint"), onChange: (v) => this.set("period_range", v || undefined) })
        : nothing}
      ${selectField({
        label: t("graph.ed_period"),
        value: Number(c.hours) > 0 || monthsOf(c.months) ? "custom" : (c.period ?? ""),
        options: [
          { value: "", label: `${t("graph.auto")} (${t(chart === "bars" ? "graph.p_7d" : "graph.p_24h")})` },
          ...PERIODS.map((p) => ({ value: p, label: t(`graph.p_${p}`) })),
          { value: "custom", label: t("graph.p_custom") },
        ],
        onChange: (v) => {
          // Vlastní délka v hodinách (návrh 22, hours_to_show 0,2 / 1).
          if (v === "custom") {
            this.set("period", undefined);
            if (!monthsOf(c.months)) this.set("hours", Number(c.hours) > 0 ? c.hours : chart === "history" ? 1 : 72);
          } else {
            this.set("hours", undefined);
            this.set("months", undefined);
            this.set("period", v || undefined);
          }
        },
      })}
      ${Number(c.hours) > 0 || monthsOf(c.months)
        ? this.lengthFields("card", Number(c.hours) || 0, monthsOf(c.months), (h, m) => {
            this.set("months", m);
            this.set("hours", h);
          })
        : nothing}
      ${chart === "history" || chart === "bars"
        ? html`${switchField({ label: t("graph.ed_nav"), checked: c.period_nav === true, hint: t("graph.ed_nav_hint"), onChange: (v) => this.set("period_nav", v || undefined) })}
            ${c.period_nav ? switchField({ label: t("graph.ed_nav_arrows"), checked: c.nav_arrows === true, hint: t("graph.ed_nav_arrows_hint"), onChange: (v) => this.set("nav_arrows", v || undefined) }) : nothing}
            ${switchField({ label: t("graph.ed_zoom"), checked: c.zoom === true, hint: t("graph.ed_zoom_hint"), onChange: (v) => this.set("zoom", v || undefined) })}
            ${switchField({ label: t("graph.ed_source"), checked: c.source_badge === true, hint: t("graph.ed_source_hint"), onChange: (v) => this.set("source_badge", v || undefined) })}`
        : nothing}
      ${chart === "history"
        ? html`${selectField({
              label: t("graph.ed_future"),
              value: c.future === undefined ? "" : String(c.future),
              options: [
                { value: "", label: t("graph.future_off") },
                { value: "6", label: t("graph.p_hours", { n: "6" }) },
                { value: "12", label: t("graph.p_hours", { n: "12" }) },
                { value: "24", label: t("graph.p_hours", { n: "24" }) },
                { value: "48", label: t("graph.p_hours", { n: "48" }) },
                { value: "day", label: t("graph.future_day") },
                { value: "tomorrow", label: t("graph.future_tomorrow") },
              ],
              onChange: (v) => this.set("future", v === "" ? undefined : v === "day" || v === "tomorrow" ? v : Number(v)),
            })}
            ${c.future !== undefined && !graphItems(c).some((x) => x.forecast || listAttributes(this.hass?.states?.[x.entity]?.attributes).includes(x.attribute ?? "")) ? html`<span class="hint">${t("graph.ed_future_hint")}</span>` : nothing}
            ${c.future !== undefined ? this.futureEntities() : nothing}`
        : nothing}
`;
    const shortField = switchField({ label: t("graph.ed_short"), checked: c.short_numbers === true, hint: t("graph.ed_short_hint"), onChange: (v) => this.set("short_numbers", v || undefined) });
    const negField = tokenField({ name: "status-crit", label: t("graph.ed_neg_color"), value: c.negative_color, inherited: "", color: true, t, onChange: (v) => this.set("negative_color", v || undefined) });
    if (cats) {
      // Porovnání a Podíly: hodnota (aktuální / za období), řazení, dvě strany, tvar.
      return html`
        ${segmentedField<string>({
          label: t("graph.ed_value_mode"),
          value: c.value_mode === "period" ? "period" : "current",
          options: [
            { value: "current", label: t("graph.vm_current") },
            { value: "period", label: t("graph.vm_period") },
          ],
          onChange: (v) => this.set("value_mode", v === "period" ? v : undefined),
        })}
        <span class="hint">${t("graph.ed_value_mode_hint")}</span>
        ${usesPeriod ? periodBlock : nothing}
        ${chart === "rank"
          ? html`${segmentedField<string>({
                label: t("graph.ed_sort"),
                value: c.sort ?? "",
                options: [
                  { value: "", label: t("graph.sort_none") },
                  { value: "desc", label: t("graph.sort_desc") },
                  { value: "asc", label: t("graph.sort_asc") },
                ],
                onChange: (v) => this.set("sort", v || undefined),
              })}
              ${switchField({ label: t("graph.ed_two_sided"), checked: c.two_sided === true, hint: t("graph.ed_two_sided_hint"), onChange: (v) => this.set("two_sided", v || undefined) })}
              ${negField}`
          : html`${segmentedField<string>({
                label: t("graph.ed_share_shape"),
                value: c.share_shape === "pie" ? "pie" : "ring",
                options: [
                  { value: "ring", label: t("graph.shape_ring") },
                  { value: "pie", label: t("graph.shape_pie") },
                ],
                onChange: (v) => this.set("share_shape", v === "pie" ? v : undefined),
              })}
              ${c.share_shape !== "pie"
                ? segmentedField<string>({
                    label: t("graph.ed_share_center"),
                    value: c.share_center === "none" ? "none" : "total",
                    options: [
                      { value: "total", label: t("graph.center_total") },
                      { value: "none", label: t("graph.center_none") },
                    ],
                    onChange: (v) => this.set("share_center", v === "none" ? v : undefined),
                  })
                : nothing}
              ${segmentedField<string>({
                label: t("graph.ed_share_labels"),
                value: c.share_labels ?? "both",
                options: [
                  { value: "value", label: t("graph.sl_value") },
                  { value: "percent", label: t("graph.sl_percent") },
                  { value: "both", label: t("graph.sl_both") },
                ],
                onChange: (v) => this.set("share_labels", v === "both" ? undefined : v),
              })}
              ${segmentedField<string>({
                label: t("graph.ed_share_legend"),
                value: c.share_legend === "top" ? "top" : "side",
                options: [
                  { value: "side", label: t("graph.slg_side") },
                  { value: "top", label: t("graph.slg_top") },
                ],
                onChange: (v) => this.set("share_legend", v === "top" ? v : undefined),
              })}
              ${switchField({ label: t("graph.ed_legend_value_color"), checked: c.legend_value_color === true, onChange: (v) => this.set("legend_value_color", v || undefined) })}`}
        ${shortField}
      `;
    }
    const single = graphItems(c).length === 1;
    return html`
      ${periodBlock}
      ${chart === "history" && !panels
        ? segmentedField<string>({
            label: t("sensor.g_kind"),
            value: c.kind ?? "area",
            options: [
              { value: "line", label: t("sensor.g_line") },
              { value: "area", label: t("sensor.g_area") },
              { value: "step", label: t("graph.k_step") },
              { value: "bars", label: t("sensor.g_bars") },
            ],
            onChange: (v) => this.set("kind", v === "area" ? undefined : v),
          })
        : nothing}
      ${chart === "history" && !panels && c.kind === "step" ? switchField({ label: t("graph.ed_fill"), checked: c.fill === true, onChange: (v) => this.set("fill", v || undefined) }) : nothing}
      ${chart === "history" && c.kind !== "step" && c.kind !== "bars"
        ? segmentedField<string>({
            label: t("sensor.g_smooth"),
            value: c.smooth === false ? "off" : c.smooth === "light" || c.smooth === "strong" ? c.smooth : "medium",
            options: [
              { value: "off", label: t("graph.sm_off") },
              { value: "light", label: t("graph.sm_light") },
              { value: "medium", label: t("graph.sm_medium") },
              { value: "strong", label: t("graph.sm_strong") },
            ],
            onChange: (v) => this.set("smooth", v === "off" ? false : v === "medium" ? undefined : v),
          })
        : nothing}
      ${chart === "history" && c.kind !== "step" && c.kind !== "bars" && c.smooth !== false
        ? numberField({
            label: t("graph.ed_pph"),
            value: c.points_per_hour,
            min: 0.1,
            max: 600,
            step: 0.1,
            placeholder: t("graph.ed_pph_ph"),
            hint: t("graph.ed_pph_hint"),
            onChange: (v) => this.set("points_per_hour", v && v > 0 ? v : undefined),
          })
        : nothing}
      ${panels ? html`<span class="hint">${t("graph.ed_panels_where")}</span>` : html`${this.stackField(c.stack, (v) => this.set("stack", v))}${this.labelsField(c.labels, (v) => this.set("labels", v))}`}
      ${sub(
        t("graph.ed_colors"),
        html`${single
            ? tokenField({
                name: "color-accent-1",
                label: t("graph.ed_color_single"),
                value: graphItems(c)[0].color,
                inherited: t("graph.color_gradient"),
                color: true,
                t,
                onChange: (v) => {
                  const raw = this.rawItems();
                  if (raw[0]) this.saveItems([{ ...raw[0], color: v || undefined }, ...raw.slice(1)]);
                },
              })
            : html`<span class="hint">${t("graph.ed_colors_hint")}</span>`}
          ${single && !graphItems(c)[0].color ? gradientField({ t, value: c.gradient, toggle: true, unit: String(this.hass?.states?.[graphItems(c)[0].entity]?.attributes?.unit_of_measurement ?? ""), onChange: (v) => this.set("gradient", v) }) : nothing}
          ${negField}`,
      )}
      ${sub(
        t("graph.ed_axes"),
        html`${panels
            ? nothing
            : segmentedField<"none" | "minmax" | "grid">({
                label: t("sensor.g_y"),
                value: c.y_axis ?? "grid",
                options: [
                  { value: "none", label: t("sensor.ax_none") },
                  { value: "minmax", label: t("sensor.ax_minmax") },
                  { value: "grid", label: t("sensor.ax_grid") },
                ],
                onChange: (v) => this.set("y_axis", v === "grid" ? undefined : v),
              })}
          ${segmentedField<"full" | "between">({
            label: t("graph.ed_plot_area"),
            value: c.plot_area === "between" ? "between" : "full",
            options: [
              { value: "full", label: t("graph.pa_full") },
              { value: "between", label: t("graph.pa_between") },
            ],
            onChange: (v) => this.set("plot_area", v === "between" ? v : undefined),
          })}
          <span class="hint">${t("graph.ed_plot_area_hint")}</span>
          ${switchField({ label: t("graph.ed_axis_title"), checked: axisTitle(c) === true, hint: t("graph.ed_axis_title_hint"), onChange: (v) => this.set("axis_title", v ? undefined : false) })}
          ${segmentedField<"off" | "top" | "bottom">({
            label: t("graph.ed_axis_title_h"),
            value: c.axis_title === "top" || c.axis_title === "bottom" ? c.axis_title : "off",
            options: [
              { value: "off", label: t("graph.ath_off") },
              { value: "top", label: t("graph.ath_top") },
              { value: "bottom", label: t("graph.ath_bottom") },
            ],
            onChange: (v) => this.set("axis_title", v !== "off" ? v : c.axis_title === false ? false : undefined),
          })}
          <span class="hint">${t("graph.ed_axis_title_h_hint")}</span>
          ${axisTitle(c) && !panels
            ? html`${textField({ label: t("graph.ed_y_title"), value: c.y_title, note: t("graph.ed_y_title_ph"), onChange: (v) => this.set("y_title", v || undefined) })}
                ${textField({ label: t("graph.ed_y2_title"), value: c.y2_title, note: t("graph.ed_y_title_ph"), onChange: (v) => this.set("y2_title", v || undefined) })}`
            : nothing}
          ${shortField}
          ${segmentedField<"none" | "time">({
            label: t("sensor.g_x"),
            value: c.x_axis ?? "time",
            options: [
              { value: "none", label: t("sensor.ax_none") },
              { value: "time", label: t("sensor.ax_time") },
            ],
            onChange: (v) => this.set("x_axis", v === "time" ? undefined : v),
          })}
          ${c.x_axis !== "none" ? switchField({ label: t("graph.ed_x_dates"), checked: c.x_dates === true, hint: t("graph.ed_x_dates_hint"), onChange: (v) => this.set("x_dates", v || undefined) }) : nothing}
          ${panels
            ? nothing
            : html`${chart === "history" ? switchField({ label: t("sensor.g_zero"), checked: c.from_zero === true, onChange: (v) => this.set("from_zero", v || undefined) }) : nothing}
                ${numberField({ label: t("sensor.g_min"), value: c.min, placeholder: t("graph.auto"), onChange: (v) => this.set("min", v) })}
                ${numberField({ label: t("sensor.g_max"), value: c.max, hint: t("sensor.g_minmax_hint"), placeholder: t("graph.auto"), onChange: (v) => this.set("max", v) })}
                ${graphItems(c).some((x) => x.axis === "right")
                  ? html`${numberField({ label: t("graph.ed_y2_min"), value: c.y2_min, placeholder: t("graph.auto"), onChange: (v) => this.set("y2_min", v) })}
                    ${numberField({ label: t("graph.ed_y2_max"), value: c.y2_max, hint: t("graph.ed_y2_minmax_hint"), placeholder: t("graph.auto"), onChange: (v) => this.set("y2_max", v) })}`
                  : nothing}`}
          ${numberField({ label: t("sensor.g_height"), value: c.height, min: 60, max: 400, step: 10, placeholder: 160, onChange: (v) => this.set("height", v) })}`,
      )}
      ${sub(
        t("graph.ed_data"),
        html`${selectField({
            label: t("graph.ed_group"),
            value: c.group ?? "auto",
            options: [
              { value: "auto", label: t(chart === "bars" ? "graph.g_auto_bars" : "graph.g_auto_line") },
              ...(chart === "bars" ? [] : [{ value: "none", label: t("graph.g_none") }]),
              ...GROUP_UNITS.map((u) => ({ value: u, label: t(`graph.u_${u}`) })),
            ],
            onChange: (v) => this.set("group", v === "auto" || v === "" ? undefined : v),
          })}
          ${chart === "bars" || (c.group && c.group !== "auto" && c.group !== "none")
            ? selectField({
                label: t("graph.ed_func"),
                value: c.func ?? "",
                options: [{ value: "", label: t("graph.func_auto") }, ...GROUP_FUNCS.map((f) => ({ value: f, label: t(`graph.f_${f}`) }))],
                onChange: (v) => this.set("func", v || undefined),
              })
            : nothing}`,
      )}
      ${sub(
        t("graph.ed_cursor_compare"),
        html`${switchField({ label: t("graph.ed_cursor"), checked: c.cursor !== false, hint: t("graph.ed_cursor_hint"), onChange: (v) => this.set("cursor", v ? undefined : false) })}
          ${switchField({ label: t("graph.ed_compare"), checked: c.compare === true, hint: t("graph.ed_compare_hint"), onChange: (v) => this.set("compare", v || undefined) })}`,
      )}
      ${panels ? nothing : this.bandsEditor(Array.isArray(c.bands) ? c.bands : [], (list) => this.set("bands", list.length ? list : undefined))}
    `;
  }

  private renderLayout(): TemplateResult {
    const c = this.gc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    return html`
      ${this.widthField()}
      ${segmentedField<"normal" | "compact" | "minimal">({
        ess: true, label: t("editor.layout"),
        value: c.layout === "compact" || c.layout === "minimal" ? c.layout : "normal",
        options: [
          { value: "normal", label: t("editor.layout_normal") },
          { value: "compact", label: t("editor.layout_compact") },
          ...(["progress", "ring", "rank", "share"].includes(c.chart ?? "") ? [] : [{ value: "minimal" as const, label: t("editor.layout_minimal") }]),
        ],
        onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
      })}
      <span class="hint">${t("graph.ed_layout_hint")}</span>
      ${this.partsList()}
      <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
    `;
  }

  /** Části karty (#295, #299): pořadí přetažením ⠿, přepínačem skrýt / ukázat. */
  private partsList(): TemplateResult {
    const c = this.gc;
    const t = (k: string) => this.t(k);
    const lists = this.chart() === "progress" || this.chart() === "ring";
    const cats = this.cats();
    const el = (c.elements ?? {}) as Record<string, boolean>;
    const multi = graphItems(c).length > 1;
    const avail = (p: GraphPart) =>
      lists ? p === "head" || p === "plot" || (p === "values" && this.valueItems().length > 0) : cats ? p === "head" || p === "plot" || (p === "switch" && (c.value_mode === "period" || !!c.two_sided)) || (p === "values" && this.valueItems().length > 0) : p !== "values" || this.valueItems().length > 0;
    const blocks = cardBlocks(c.blocks);
    const blockOf = (p: GraphPart) => blocks.find((b) => blockPart(b) === p);
    const bparts = blocks.map(blockPart) as GraphPart[];
    const parts = graphPartOrder(c.parts_order, bparts).filter((p) => !!blockOf(p) || avail(p));
    const isOn = (p: GraphPart) =>
      blockOf(p) ? blockOf(p)!.show !== false : p === "head" ? el.header !== false : p === "switch" ? c.period_switch === true : p === "plot" ? el.plot !== false : p === "legend" ? c.legend === true || (c.legend !== false && multi) : p === "stats" ? c.texts?.stats !== false : el.values !== false;
    const setOn = (p: GraphPart, v: boolean) => {
      if (blockOf(p)) this.set("blocks", blocks.map((b) => (blockPart(b) === p ? { ...b, show: v ? undefined : false } : b)));
      else if (p === "head") this.set("elements.header", v ? undefined : false);
      else if (p === "switch") this.set("period_switch", v || undefined);
      else if (p === "plot") this.set("elements.plot", v ? undefined : false);
      else if (p === "legend") this.set("legend", v ? (multi ? undefined : true) : false);
      else if (p === "stats") this.set("texts.stats", v ? undefined : false);
      else this.set("elements.values", v ? undefined : false);
    };
    const name = (p: GraphPart) => blockOf(p) ? this.blockName(blocks.indexOf(blockOf(p)!), blocks) : p === "values" && blocks.some((b) => b.kind === "values") ? `${t("editor.block_values")} 1` : t(p === "plot" && (lists || cats) ? `graph.part_plot_${this.chart()}` : `graph.part_${p}`);
    return html`<p class="group-title">${t("graph.ed_parts")}</p>
      <vi-action-list
        toggles
        fixed
        .items=${parts.map((p) => ({ name: name(p), sub: blockOf(p) ? this.blockSub(blockOf(p)!) || undefined : undefined, on: isOn(p) }))}
        .labels=${{ move: t("editor.item_move"), remove: "", open: "" }}
        @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
          const all = graphPartOrder(c.parts_order, bparts);
          const next = [...parts];
          const [m] = next.splice(e.detail.from, 1);
          next.splice(e.detail.to, 0, m);
          const full = [...next, ...all.filter((p) => !next.includes(p))];
          this.set("parts_order", full.join() === graphPartOrder(undefined, bparts).join() ? undefined : full);
        }}
        @item-toggle=${(e: CustomEvent<{ index: number }>) => {
          const p = parts[e.detail.index];
          setOn(p, !isOn(p));
        }}
      ></vi-action-list>
      <span class="hint">${t("graph.ed_parts_hint")}</span>`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    switch (id) {
      case "entity":
        return this.renderEntity();
      case "content":
        return this.renderContent();
      case "behavior":
        return this.renderBehavior();
      case "values":
        return html`${this.blocksBlock()}${this.renderThresholds()}`;
      case "graph":
        return this.renderGraph();
      case "parts":
        return undefined;
      case "layout":
        return this.renderLayout();
      case "advanced":
        return this.renderAdvanced(["entity", "entities", "chart"]);
      default:
        return super.renderSection(id);
    }
  }
}
