// Editor karty Okno nastavení (25. 11. 2026): sekce Řádky – skupiny (nadpis, vypnout celou
// skupinu, pořadí), v každé řádky: druh (vypínač, hodnota − / +, výběr ◀ ▶, režimy, text, tlačítko,
// rozvrh, graf), entita, název, ikona, druhý řádek, potvrzení, krok a vlastní akce šipek, zobrazit
// jen když. Rozvrh: řádky od–do (entita a akce šipek u začátku i konce) a tlačítka dnů s entitou
// (skupiny Po–Pá / So–Ne nebo každý den zvlášť). Dále Obsah (nadpis), Vzhled, Rozložení, Pokročilé.
import { html, nothing, type TemplateResult } from "lit";
import { listRow, moveItem } from "../editor/row-drag";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import type { SectionId } from "../editor/editor-base";
import type { CardWidth } from "../core/card-base";
import type { HaAction } from "../core/actions";
import { actionField } from "../editor/action-field";
import { entityStep, entityField, iconField, numberField, selectField, switchField, textField } from "../editor/fields";
import { SETTINGS_TEXT_SPECS, ROW_TYPES, type ScheduleLine, type SettingsCardConfig, type SettingsRow, type SettingsSection } from "./vi-settings-card";
import type { StepTarget } from "../parts/step-entity";
import { mapText, parseMap } from "./vi-heating-card-editor";
import type { TextSpec } from "../core/text-styles";
import type { TokenGroup, TokenName } from "../tokens/tokens";

const clean = <T extends object>(o: T): T => {
  const out = { ...o } as Record<string, unknown>;
  for (const k of Object.keys(out)) if (out[k] === undefined || out[k] === "") delete out[k];
  return out as T;
};

export class ViSettingsCardEditor extends ViModeCardEditor {
  private get sc(): SettingsCardConfig {
    return (this.config ?? {}) as SettingsCardConfig;
  }

  protected minWidth(): CardWidth {
    return "third";
  }

  // Vzhled jen s tím, co karta má (připomínky 25. 11. 2026): bez posuvníků, hlavní ikony a předvoleb.
  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "switches"];
  }

  protected hiddenTokens(): TokenName[] {
    return ["color-panel", "radius-panel", "radius-preset", "font-size-dialog"];
  }

  protected textSpecs(): TextSpec[] {
    return SETTINGS_TEXT_SPECS;
  }

  protected hasMainIcon(): boolean {
    return false;
  }

  protected switchRulesLabel(): undefined {
    return undefined;
  }

  protected hasPresetBlock(): boolean {
    return false;
  }

  protected sectionIds(): SectionId[] {
    return ["rows", "content", "appearance", "layout", "advanced"];
  }

  private sections(): SettingsSection[] {
    return Array.isArray(this.sc.sections) ? this.sc.sections : [];
  }

  private saveSections(list: SettingsSection[]): void {
    this.set("sections", list);
  }

  private patchSection(i: number, patch: Partial<SettingsSection>): void {
    this.saveSections(this.sections().map((s, j) => (j === i ? clean({ ...s, ...patch }) : s)));
  }

  private patchRow(i: number, k: number, patch: Partial<SettingsRow>): void {
    const rows = [...(this.sections()[i]?.rows ?? [])];
    rows[k] = clean({ ...rows[k], ...patch });
    this.patchSection(i, { rows });
  }

  private act(label: string, value: HaAction | undefined, def: string, onChange: (v: HaAction | undefined) => void): TemplateResult {
    return actionField({ t: (k, v) => this.t(k, v), hass: this.hass, label, value, defaultLabel: def, onChange });
  }

  private stepFields(s: StepTarget | undefined, label: string, domains: string[], onChange: (v: StepTarget | undefined) => void): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const set = (patch: Partial<StepTarget>) => {
      const next = clean({ ...(s ?? {}), ...patch });
      onChange(Object.keys(next).length ? next : undefined);
    };
    return html`<div class="group">
      ${entityField({ hass: this.hass, label, value: s?.entity, domains, onChange: (v) => set({ entity: v || undefined }) })}
      ${numberField({ label: t("heat.ed_step_by"), value: s?.step, step: 0.1, placeholder: entityStep(this.hass, s?.entity), onChange: (v) => set({ step: v }) })}
      ${this.act(t("heat.ed_step_down"), s?.down_action, t("heat.ed_step_default"), (v) => set({ down_action: v }))}
      ${this.act(t("heat.ed_step_up"), s?.up_action, t("heat.ed_step_default"), (v) => set({ up_action: v }))}
    </div>`;
  }

  private scheduleEditor(i: number, k: number, r: SettingsRow): TemplateResult {
    const t = (key: string, v?: Record<string, string>) => this.t(key, v);
    const lines = r.lines ?? [];
    const save = (l: ScheduleLine[]) => this.patchRow(i, k, { lines: l.length ? l : undefined });
    const upd = (n: number, patch: Partial<ScheduleLine>) => save(lines.map((l, j) => (j === n ? clean({ ...l, ...patch }) : l)));
    const times = ["input_datetime", "select", "input_select", "number", "input_number", "sensor"];
    return html`${lines.map(
      (l, n) => html`<details class="part-item">
        <summary><span>${l.name ?? t("settings.line", { n: String(n + 1) })}</span></summary>
        <div class="part-body">
          ${textField({ label: t("settings.line_name"), value: l.name, placeholder: t("settings.line", { n: String(n + 1) }), onChange: (v) => upd(n, { name: v || undefined }) })}
          ${this.stepFields(l.start, t("settings.start"), times, (v) => upd(n, { start: v }))}
          ${this.stepFields(l.end, t("settings.end"), times, (v) => upd(n, { end: v }))}
          <p class="group-title">${t("settings.days")}</p>
          ${(l.days ?? []).map(
            (d, m) => html`<div class="pair">
              ${textField({ label: t("editor.text_name"), value: d.name, onChange: (v) => upd(n, { days: (l.days ?? []).map((x, j) => (j === m ? clean({ ...x, name: v || undefined }) : x)) }) })}
              ${entityField({ hass: this.hass, label: t("settings.day_entity_opt"), value: d.entity, domains: ["switch", "input_boolean"], onChange: (v) => upd(n, { days: (l.days ?? []).map((x, j) => (j === m ? clean({ ...x, entity: v || undefined }) : x)) }) })}
              <button type="button" class="secondary" @click=${() => upd(n, { days: (l.days ?? []).filter((_, j) => j !== m) })}>×</button>
            </div>`,
          )}
          <div class="row-buttons">
            <button type="button" class="secondary" @click=${() => upd(n, { days: [...(l.days ?? []), { name: t("settings.day_new") }] })}>${t("settings.day_add")}</button>
            <button type="button" class="secondary" @click=${() => upd(n, { days: [{ name: t("settings.weekdays") }, { name: t("settings.weekend") }] })}>${t("settings.days_groups")}</button>
            <button type="button" class="secondary" @click=${() => upd(n, { days: ["po", "ut", "st", "ct", "pa", "so", "ne"].map((d) => ({ name: t(`settings.d_${d}`) })) })}>${t("settings.days_each")}</button>
            <button type="button" class="secondary danger" @click=${() => save(lines.filter((_, j) => j !== n))}>${t("heat.ed_node_remove")}</button>
          </div>
        </div>
      </details>`,
    )}
      <button type="button" class="secondary" @click=${() => save([...lines, { days: [{ name: t("settings.weekdays") }, { name: t("settings.weekend") }] }])}>${t("settings.line_add")}</button>`;
  }

  private rowEditor(i: number, k: number, r: SettingsRow): TemplateResult {
    const t = (key: string, v?: Record<string, string>) => this.t(key, v);
    const set = (patch: Partial<SettingsRow>) => this.patchRow(i, k, patch);
    const rows = this.sections()[i]?.rows ?? [];
    const domains: Record<string, string[]> = {
      switch: ["switch", "input_boolean", "light", "fan", "automation", "script"],
      value: ["number", "input_number"],
      select: ["select", "input_select", "input_datetime", "number", "input_number"],
      modes: ["select", "input_select"],
    };
    return html`<div class="part-body">
      ${selectField({ label: t("settings.row_type"), value: r.type, options: ROW_TYPES.map((x) => ({ value: x, label: t(`settings.type_${x}`) })), onChange: (v) => set({ type: v as SettingsRow["type"] }) })}
      ${r.type !== "schedule" ? entityField({ hass: this.hass, label: t("settings.entity"), value: r.entity, domains: domains[r.type] ?? [], onChange: (v) => set({ entity: v || undefined }) }) : nothing}
      ${textField({ label: t("editor.text_name"), value: r.name, onChange: (v) => set({ name: v || undefined }) })}
      ${r.type !== "schedule" && r.type !== "graph" ? iconField({ hass: this.hass, label: t("heat.ed_icon"), value: r.icon, onChange: (v) => set({ icon: v || undefined }) }) : nothing}
      ${["switch", "value", "select", "text"].includes(r.type) ? textField({ label: t("settings.secondary"), value: r.secondary, placeholder: "{state}", onChange: (v) => set({ secondary: v || undefined }) }) : nothing}
      ${["switch", "modes", "button", "schedule"].includes(r.type) ? switchField({ label: t("heat.ed_confirm"), checked: r.confirm !== false, onChange: (v) => set({ confirm: v ? undefined : false }) }) : nothing}
      ${r.type === "value" || r.type === "select"
        ? html`${numberField({ label: t("heat.ed_step_by"), value: r.step, step: 0.1, placeholder: entityStep(this.hass, r.entity), onChange: (v) => set({ step: v }) })}
            ${this.act(t("heat.ed_step_down"), r.down_action, t("heat.ed_step_default"), (v) => set({ down_action: v }))}
            ${this.act(t("heat.ed_step_up"), r.up_action, t("heat.ed_step_default"), (v) => set({ up_action: v }))}`
        : nothing}
      ${r.type === "value" || r.type === "select" || r.type === "switch" ? entityField({ hass: this.hass, label: t("settings.active"), value: r.active?.entity, onChange: (v) => set({ active: v ? { entity: v } : undefined }) }) : nothing}
      ${r.type === "value" || r.type === "select" || r.type === "switch" ? html`<span class="hint">${t("settings.active_hint")}</span>` : nothing}
      ${r.type === "text"
        ? html`${switchField({ label: t("settings.since"), checked: r.since === true, onChange: (v) => set({ since: v || undefined }) })}
            ${textField({ label: t("heat.ed_map"), value: mapText(r.map), onChange: (v) => set({ map: parseMap(v) }) })}
            ${textField({ label: t("heat.ed_colors"), value: mapText(r.colors), example: "Manuální režim=#ffb43a", onChange: (v) => set({ colors: parseMap(v) }) })}`
        : nothing}
      ${r.type === "button" ? this.act(t("heat.ed_tap"), r.tap_action, t("tap.toggle"), (v) => set({ tap_action: v })) : nothing}
      ${r.type === "graph" ? numberField({ label: t("settings.hours"), value: r.hours, min: 1, max: 168, step: 1, placeholder: 6, onChange: (v) => set({ hours: v }) }) : nothing}
      ${r.type === "schedule" ? this.scheduleEditor(i, k, r) : nothing}
      ${entityField({ hass: this.hass, label: t("settings.visible"), value: r.visible?.entity, onChange: (v) => set({ visible: v ? { entity: v } : undefined }) })}
      <div class="row-buttons">
        <button type="button" class="secondary danger" @click=${() => this.patchSection(i, { rows: rows.filter((_, j) => j !== k) })}>${t("heat.ed_node_remove")}</button>
      </div>
    </div>`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const t = (key: string, v?: Record<string, string>) => this.t(key, v);
    switch (id) {
      case "rows":
        return html`<span class="hint">${t("settings.ed_hint")}</span>
          ${this.sections().map(
            (s, i) =>
              listRow({
                drag: { label: t("editor.item_move"), index: i, count: this.sections().length, move: (a, b) => this.saveSections(moveItem(this.sections(), a, b)) },
                name: s.title || t("settings.section", { n: String(i + 1) }),
                sub: s.hidden ? t("settings.hidden") : undefined,
                open: true,
                remove: { label: t("settings.section_remove"), onRemove: () => this.saveSections(this.sections().filter((_, j) => j !== i)) },
                body: html`
                ${textField({ label: t("settings.section_title"), value: s.title, onChange: (v) => this.patchSection(i, { title: v || undefined }) })}
                ${switchField({ label: t("settings.section_show"), checked: !s.hidden, onChange: (v) => this.patchSection(i, { hidden: v ? undefined : true }) })}
                ${switchField({ label: t("settings.section_fold"), checked: s.collapsible === true, hint: t("settings.section_fold_hint"), onChange: (v) => this.patchSection(i, { collapsible: v || undefined }) })}
                ${(s.rows ?? []).map((r, k) =>
                  listRow({
                    drag: { label: t("editor.item_move"), index: k, count: (s.rows ?? []).length, move: (a, b) => this.patchSection(i, { rows: moveItem(s.rows ?? [], a, b) }) },
                    icon: r.icon,
                    name: r.name ?? r.entity ?? t(`settings.type_${r.type}`),
                    sub: t(`settings.type_${r.type}`),
                    remove: { label: t("settings.row_remove"), onRemove: () => this.patchSection(i, { rows: (s.rows ?? []).filter((_, j) => j !== k) }) },
                    body: this.rowEditor(i, k, r),
                  }),
                )}
                ${selectField({ label: t("settings.row_add"), value: "", options: [{ value: "", label: "+" }, ...ROW_TYPES.map((x) => ({ value: x, label: t(`settings.type_${x}`) }))], onChange: (v) => v && this.patchSection(i, { rows: [...(s.rows ?? []), { type: v as SettingsRow["type"] }] }) })}`,
              }),
          )}
          <button type="button" class="secondary" @click=${() => this.saveSections([...this.sections(), { rows: [] }])}>${t("settings.section_add")}</button>`;
      case "content":
        return html`${textField({ label: t("curve.ed_title"), value: this.sc.title, onChange: (v) => this.set("title", v || undefined) })}
          ${switchField({ label: t("curve.ed_tecomat"), checked: (this.sc as { tecomat?: boolean }).tecomat !== false, hint: t("curve.ed_tecomat_hint"), onChange: (v) => this.set("tecomat", v ? undefined : false) })}`;
      case "parts":
        return undefined;
      case "layout":
        return this.widthField();
      case "advanced":
        return this.renderAdvanced([]);
      default:
        return super.renderSection(id);
    }
  }
}
