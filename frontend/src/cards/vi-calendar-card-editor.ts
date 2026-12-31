// Editor karty Kalendář a svoz odpadu: sdílené bloky editoru; v Entitě kalendáře (sdílený seznam entit s barvou)
// a svoz odpadu (čidla nebo kalendář svozu, text pro výběr událostí); v Obsahu dny dopředu a počet událostí;
// v Rozložení podoba (normální, zjednodušená, minimalistická, jen svoz), týdenní pás a přidání události.
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { MONTH_NEXT, type CalendarCardConfig, type EventColor } from "./vi-calendar-card";
import { itemList } from "../editor/item-list";
import type { CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { colorField, numberField, resolveColor, segmentedField, switchField, textField } from "../editor/fields";
import { entityListBlock, toEntries } from "../editor/entity-list";
import { calendarColorOptions, haCalendarColors } from "../parts/calendar-events";
import type { StatusKind } from "../parts/status-chips";
import type { TokenGroup } from "../tokens/tokens";

export class ViCalendarCardEditor extends ViModeCardEditor {
  @state() private openCal = -1;
  @state() private openWaste = -1;
  private openIdx: Record<string, number> = {};

  /** Barvy nastavené u entit v HA (náhled barvy, kterou karta převezme). */
  @state() private ownColors: Record<string, unknown> = {};
  private colorIds = "";
  private titlesFor = "";

  private haColor(id: string): string {
    const ids = Object.keys(this.hass?.states ?? {}).filter((x) => x.startsWith("calendar."));
    if (this.hass?.callWS && ids.length && ids.join() !== this.colorIds) {
      this.colorIds = ids.join();
      void calendarColorOptions(this.hass, ids).then((own) => (this.ownColors = own), () => undefined);
    }
    return haCalendarColors(this.hass, this.ownColors, () => "").get(id) ?? "";
  }

  /** Zaškrtávání kalendářů podle účtu (integrace); odškrtnutý si pamatuje název, barvu a způsob zobrazení. */
  private renderPick(): TemplateResult | typeof nothing {
    const states = this.hass?.states ?? {};
    const ids = Object.keys(states).filter((id) => id.startsWith("calendar.") && this.hass?.entities?.[id]?.hidden !== true);
    if (!ids.length) return nothing;
    const raw: unknown[] = Array.isArray(this.kc.entities) ? this.kc.entities : this.kc.entity ? [this.kc.entity] : [];
    const list = toEntries(raw);
    const on = (id: string) => list.some((x) => x.entity === id);
    const name = (id: string) => String(states[id]?.attributes?.friendly_name ?? id);
    const groups = new Map<string, string[]>();
    for (const id of ids) {
      const p = this.hass?.entities?.[id]?.platform ?? "";
      groups.set(p, [...(groups.get(p) ?? []), id]);
    }
    const platforms = [...groups.keys()].filter(Boolean);
    if (platforms.join() !== this.titlesFor) {
      this.titlesFor = platforms.join();
      void this.hass?.loadBackendTranslation?.("title", platforms).then(() => this.requestUpdate(), () => undefined);
    }
    const title = (p: string) => (p && this.hass?.localize?.(`component.${p}.title`)) || (p ? p.charAt(0).toUpperCase() + p.slice(1).replace(/_/g, " ") : this.t("calendar.ed_pick_other"));
    const toggle = (id: string, v: boolean) => {
      if (v) this.set("entities", [...raw, this.takeKept(`calendar:${id}`) ?? id]);
      else {
        const i = list.findIndex((x) => x.entity === id);
        if (typeof raw[i] === "object") this.keepValue(`calendar:${id}`, raw[i]);
        const rest = raw.filter((_, j) => list[j].entity !== id);
        this.set("entities", rest.length ? rest : undefined);
      }
      this.openCal = -1;
    };
    return html`<details class="subsec cal-pick">
      <summary><span>${this.t("calendar.ed_pick")}</span><small>${this.t("calendar.ed_pick_count", { n: String(ids.filter(on).length), m: String(ids.length) })}</small></summary>
      <span class="hint">${this.t("calendar.ed_pick_hint")}</span>
      ${[...groups]
        .map(([p, l]) => ({ title: title(p), ids: l.sort((a, b) => name(a).localeCompare(name(b))) }))
        .sort((a, b) => a.title.localeCompare(b.title))
        .map(
          (g) => html`<p class="group-title">${g.title}</p>
            ${g.ids.map((id) =>
              switchField({
                label: html`<i style="display:inline-block;width:.75em;height:.75em;margin-inline-end:.5em;border-radius:50%;background:${this.haColor(id)}"></i>${name(id)}`,
                checked: on(id),
                onChange: (v) => toggle(id, v),
              }),
            )}`,
        )}
    </details>`;
  }

  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["custom"];
  }

  private get kc(): CalendarCardConfig {
    return (this.config ?? {}) as CalendarCardConfig;
  }

  protected minWidth(): CardWidth {
    return this.kc.layout === "minimal" ? "third" : "half";
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls"];
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "appearance", "layout", "advanced"];
  }

  protected extraParts(): CardSection[] {
    const c = this.kc;
    if (c.layout === "month") return [...(c.waste?.length ? (["waste"] as CardSection[]) : []), "schedule"];
    return [...(c.waste?.length ? (["waste"] as CardSection[]) : []), ...(c.week !== false ? (["schedule"] as CardSection[]) : []), "more"];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "waste" ? this.t("calendar.waste") : p === "schedule" ? this.t(this.kc.layout === "month" ? "calendar.ed_layout_month" : "calendar.week") : p === "more" ? this.t("calendar.agenda") : undefined;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.kc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    switch (id) {
      case "entity":
        return html`
          ${this.renderPick()}
          ${entityListBlock({
            t,
            hass: this.hass,
            title: t("calendar.ed_calendars"),
            hint: t("calendar.ed_calendars_hint"),
            value: c.entities,
            domains: ["calendar"],
            itemLabel: t("calendar.ed_calendar"),
            addLabel: t("calendar.ed_add_calendar"),
            removeLabel: t("calendar.ed_remove"),
            open: this.openCal,
            onOpen: (i) => (this.openCal = i),
            extra: (x, put) => html`${segmentedField<"events" | "name" | "holiday">({
                label: t("calendar.ed_show"),
                value: x.show === "name" || x.show === "holiday" ? x.show : "events",
                options: (["events", "name", "holiday"] as const).map((v) => ({ value: v, label: t(`calendar.ed_show_${v}`) })),
                onChange: (v) => put({ show: v === "events" ? undefined : v }),
              })}
              <span class="hint">${t("calendar.ed_show_hint")}</span>
              ${colorField({ label: t("calendar.ed_color"), value: typeof x.color === "string" ? x.color : undefined, inherited: t("calendar.ed_color_ha"), preview: resolveColor(this.haColor(String(x.entity))), hint: t("calendar.ed_color_ha_hint"), clearLabel: t("editor.use_default"), onChange: (v) => put({ color: v }) })}`,
            onChange: (v) => this.set("entities", v),
          })}
          ${itemList<EventColor>(
            {
              id: "event_colors",
              title: t("calendar.ed_event_colors"),
              hint: t("calendar.ed_event_colors_hint"),
              items: Array.isArray(c.event_colors) ? c.event_colors : [],
              name: (x) => x.match || t("calendar.ed_event_color_new"),
              body: (x, put) => html`${textField({ label: t("calendar.ed_event_match"), value: x.match, onChange: (v) => put({ ...x, match: v }) })}
                ${colorField({ label: t("calendar.ed_color"), value: x.color, inherited: "", clearLabel: t("editor.use_default"), onChange: (v) => put({ ...x, color: v ?? "" }) })}`,
              save: (l) => this.set("event_colors", l.length ? l : undefined),
              add: [{ label: t("calendar.ed_add_event_color"), make: () => ({ match: "", color: "#f4511e" }) }],
            },
            { moveLabel: t("editor.item_move"), removeLabel: t("calendar.ed_remove"), openIdx: this.openIdx, update: () => this.requestUpdate() },
          )}
          ${entityListBlock({
            t,
            hass: this.hass,
            title: t("calendar.waste"),
            hint: t("calendar.ed_waste_hint"),
            value: c.waste,
            domains: ["sensor", "calendar", "input_datetime", "input_number"],
            itemLabel: t("calendar.ed_waste_item"),
            addLabel: t("calendar.ed_add_waste"),
            removeLabel: t("calendar.ed_remove"),
            open: this.openWaste,
            onOpen: (i) => (this.openWaste = i),
            extra: (x, put) => html`${String(x.entity).startsWith("calendar.") ? textField({ label: t("calendar.ed_match"), value: typeof x.match === "string" ? x.match : undefined, note: t("calendar.ed_match_ph"), hint: t("calendar.ed_match_hint"), onChange: (v) => put({ match: v || undefined }) }) : nothing}
            ${colorField({ label: t("calendar.ed_color"), value: typeof x.color === "string" ? x.color : undefined, inherited: t("calendar.ed_color_auto"), clearLabel: t("editor.use_default"), onChange: (v) => put({ color: v }) })}`,
            onChange: (v) => this.set("waste", v),
          })}
        `;
      case "content": {
        const shown = (k: "name" | "state") => c.texts?.[k] !== false;
        return html`
          <div class="text-item">
            ${switchField({ label: t("editor.text_name"), checked: shown("name"), onChange: (v) => this.set("texts.name", v ? undefined : false) })}
            ${shown("name") ? textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: t("calendar.title"), onChange: (v) => this.set("name", v) }) : nothing}
          </div>
          <div class="text-item">
            ${switchField({ label: t("editor.text_state"), checked: shown("state"), onChange: (v) => this.set("texts.state", v ? undefined : false) })}
            ${shown("state") ? textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) }) : nothing}
          </div>
          ${numberField({ label: t("calendar.ed_days"), value: c.days, min: 1, max: 31, step: 1, placeholder: 7, onChange: (v) => this.set("days", v) })}
          ${numberField({ label: t("calendar.ed_max"), value: c.max_events, min: 1, max: 50, step: 1, placeholder: c.layout === "month" ? MONTH_NEXT : 8, hint: t("calendar.ed_max_hint"), onChange: (v) => this.set("max_events", v) })}
        `;
      }
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        return html`
          ${c.layout === "month"
            ? html`${switchField({ label: t("calendar.ed_week_numbers"), checked: c.week_numbers === true, onChange: (v) => this.set("week_numbers", v || undefined) })}
                ${switchField({ label: t("calendar.ed_legend"), checked: c.legend !== false, hint: t("calendar.ed_legend_hint"), onChange: (v) => this.set("legend", v ? undefined : false) })}
                ${switchField({ label: t("calendar.upcoming"), checked: c.upcoming === true, hint: t("calendar.ed_upcoming_hint"), onChange: (v) => this.set("upcoming", v || undefined) })}`
            : nothing}
          ${switchField({ label: t("calendar.week"), checked: c.week !== false, onChange: (v) => this.set("week", v ? undefined : false) })}
          ${switchField({ label: t("calendar.add"), checked: c.add !== false, hint: t("calendar.ed_add_hint"), onChange: (v) => this.set("add", v ? undefined : false) })}
          ${switchField({ label: t("calendar.ed_delete"), checked: c.delete !== false, hint: t("calendar.ed_delete_hint"), onChange: (v) => this.set("delete", v ? undefined : false) })}
          ${this.renderOrder()}
        `;
      }
      case "layout":
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "month" | "compact" | "minimal" | "waste">({
            ess: true, label: t("editor.layout"),
            value: c.layout === "compact" || c.layout === "minimal" || c.layout === "waste" || c.layout === "month" ? c.layout : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "month", label: t("calendar.ed_layout_month") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
              { value: "waste", label: t("calendar.ed_layout_waste") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          <span class="hint">${t("calendar.ed_layout_hint")}</span>
          <button type="button" class="secondary" @click=${() => ["layout", "order", "width", "week", "add", "delete", "week_numbers", "legend"].forEach((k) => this.set(k, undefined))}>${t("editor.layout_reset")}</button>
        `;
      case "advanced":
        return this.renderAdvanced(["entities", "waste", "days"]);
      default:
        return super.renderSection(id);
    }
  }
}
