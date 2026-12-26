// Editor karty Zabezpečení (7. 12. 2026): postavený na editoru Rolet stejně jako editor Zámku. Entity (ústředna,
// čidla oken a dveří – Blok 2), Chování (otázka na otevřená čidla, potvrzení, ťuknutí a podržení), Předvolby a
// hodnoty (režimy na kartě – Blok 2 s ⠿, Další hodnoty), Rozložení (podoba, tlačítka, seznam čidel, režim
// minimalistické podoby) a animace tlačítek režimů podle stavu.
import { html, nothing, type TemplateResult } from "lit";
import type { StatusKind } from "../parts/status-chips";
import { ViCoverCardEditor } from "./vi-cover-card-editor";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { ALARM_DOMAINS, ALARM_MODE_IDS, alarmModes, alarmNeedsCode, alarmSupports, type AlarmCardConfig, type AlarmMode, type AlarmSensor } from "./vi-alarm-card";
import type { CardSection } from "./vi-mode-card";
import type { SectionId } from "../editor/editor-base";
import { renderAnimRules } from "../editor/anim-rules-editor";
import { listRow, moveItem, switchBlock } from "../editor/row-drag";
import { entityField, segmentedField, selectField, switchField, textField } from "../editor/fields";
import { entityListBlock } from "../editor/entity-list";
import { batteryLowField, deviceBatteryBlock } from "../editor/device-blocks";

export class ViAlarmCardEditor extends ViCoverCardEditor {
  protected ownPresetsBlock(): boolean {
    return false;
  }

  private get ac(): AlarmCardConfig {
    return (this.config ?? {}) as AlarmCardConfig;
  }

  private attrs(): Record<string, unknown> | undefined {
    const id = this.ac.entity;
    return id ? (this.hass?.states?.[id]?.attributes as Record<string, unknown> | undefined) : undefined;
  }

  protected entityDomains(): string[] {
    return ALARM_DOMAINS;
  }

  protected entityLabelKey(): string {
    return "alarm.ed_entity";
  }

  /** Poplach a otevřená čidla jsou automaticky; navíc porucha a vlastní. */
  protected rainHint(): string {
    return "alarm.ed_rain_hint";
  }

  protected statusKinds(): StatusKind[] {
    return ["rain", "fault", "custom"];
  }

  protected confirmDefaults() {
    return { turn_on: this.t("alarm.confirm_arm"), turn_off: this.t("alarm.confirm_disarm"), change: this.t("confirm.change") };
  }

  protected confirmLabel(): string {
    return this.t("alarm.ed_confirm");
  }

  protected extraParts(): CardSection[] {
    const c = this.ac;
    const hasSensors = Array.isArray(c.sensors) && c.sensors.length > 0;
    return [
      ...(Array.isArray(c.cameras) && c.cameras.length && c.elements?.cameras !== false ? (["camera"] as CardSection[]) : []),
      ...(c.elements?.buttons !== false ? (["modes"] as CardSection[]) : []),
      ...(hasSensors && c.elements?.sensors !== false && c.sensors_show !== "hidden" ? (["covers"] as CardSection[]) : []),
      ...(this.valueItems().length ? (["values"] as CardSection[]) : []),
    ];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "camera" ? this.t("alarm.cameras") : p === "modes" ? this.t("alarm.buttons") : p === "covers" ? this.t("alarm.sensors") : super.orderName(p);
  }

  private modes(): AlarmMode[] {
    return alarmModes(this.ac, this.attrs());
  }

  /** Animace tlačítek režimů podle stavu. */
  protected extraAnimations(): TemplateResult | typeof nothing {
    const c = this.ac;
    if (c.elements?.buttons === false) return nothing;
    const count = (r: unknown) => (Array.isArray(r) && r.length ? html`<span class="badge custom">${r.length}</span>` : nothing);
    return html`<p class="group-title">${this.t("alarm.buttons")}</p>
      ${this.modes().map(
        (k) => html`<details class="subsec">
          <summary><span>${this.t(`alarm.${k}`)}</span>${count(c.alarm_rules?.[k])}</summary>
          ${renderAnimRules({
            hass: this.hass,
            t: (key, v) => this.t(key, v),
            rules: c.alarm_rules?.[k],
            key: `alarm-${k}`,
            entityHint: this.t("looks.rules_card_entity"),
            fallbackEntity: c.entity,
            onChange: (r) => this.set(`alarm_rules.${k}`, r),
          })}
        </details>`,
      )}`;
  }

  /** Režimy na kartě (Blok 2): řádky ⠿ s křížkem, pod nimi přidání režimů, které ústředna umí. */
  private modesBlock(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const a = this.attrs();
    const cur = this.modes();
    const put = (list: AlarmMode[]) => this.set("modes", list.length ? list : undefined);
    const rest = ALARM_MODE_IDS.filter((m) => !cur.includes(m) && alarmSupports(a, m));
    return html`<p class="group-title">${t("alarm.ed_modes")}</p>
      <span class="hint">${t("alarm.ed_modes_hint")}</span>
      ${cur.map((m, i) =>
        listRow({
          drag: { label: t("editor.item_move"), index: i, count: cur.length, move: (from, to) => put(moveItem(cur, from, to)) },
          name: t(`alarm.${m}`),
          icon: `vi:alarm-${m}`,
          remove: cur.length > 1 ? { label: t("alarm.ed_mode_remove"), onRemove: () => put(cur.filter((x) => x !== m)) } : undefined,
          body: html`<span class="hint">${t(`alarm.ed_mode_${m}`)}</span>`,
        }),
      )}
      ${rest.map((m) => html`<button type="button" class="add" @click=${() => put([...cur, m])}>+ ${t(`alarm.${m}`)}</button>`)}`;
  }

  private openSensorRow = -1;
  private openCamRow = -1;

  /** Návrh 39, bod 10: Kamery (Blok 2) – náhledy nad režimy, živý obraz v okně poplachu; u kamery čidlo. */
  private camerasBlock(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    return entityListBlock({
      t,
      hass: this.hass,
      title: t("alarm.cameras"),
      hint: t("alarm.ed_cameras_hint"),
      value: this.ac.cameras,
      domains: ["camera"],
      itemLabel: t("camera.ed_camera"),
      addLabel: t("camera.ed_camera_add"),
      removeLabel: t("camera.ed_camera_remove"),
      open: this.openCamRow,
      onOpen: (i) => {
        this.openCamRow = i;
        this.requestUpdate();
      },
      extra: (x, put) => entityField({ hass: this.hass, label: t("alarm.ed_camera_sensor"), value: x.sensor as string | undefined, domains: ["binary_sensor", "input_boolean"], onChange: (v) => put({ sensor: v || undefined }) }),
      onChange: (v) => this.set("cameras", v),
    });
  }

  private setSensors(list: AlarmSensor[] | undefined): void {
    this.set(
      "sensors",
      list?.map((x) => (x.name ? { entity: x.entity, name: x.name } : x.entity)),
    );
  }

  /** Čidla oken a dveří (Blok 2): řádky ⠿, u každého čidlo a vlastní název. */
  private sensorsBlock(): TemplateResult {
    const c = this.ac;
    const t = (k: string) => this.t(k);
    const raw: AlarmSensor[] = Array.isArray(c.sensors) ? c.sensors.map((x) => (typeof x === "string" ? { entity: x } : ({ entity: "", ...(x as object) } as AlarmSensor))) : [];
    const put = (i: number, patch: Partial<AlarmSensor>) => this.setSensors(raw.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    const fname = (id: string) => (this.hass?.states?.[id]?.attributes?.friendly_name as string | undefined) ?? id;
    return html`<p class="group-title">${t("alarm.sensors")}</p>
      <span class="hint">${t("alarm.ed_sensors_hint")}</span>
      ${raw.map((x, i) =>
        listRow({
          drag: { label: t("editor.item_move"), index: i, count: raw.length, move: (from, to) => this.setSensors(moveItem(raw, from, to)) },
          name: `${t("alarm.ed_sensor")} ${i + 1}`,
          sub: x.name || (x.entity ? fname(x.entity) : ""),
          open: this.openSensorRow === i,
          onToggle: (o) => {
            this.openSensorRow = o ? i : this.openSensorRow === i ? -1 : this.openSensorRow;
          },
          remove: { label: t("alarm.ed_sensor_remove"), onRemove: () => this.setSensors(raw.filter((_, j) => j !== i).length ? raw.filter((_, j) => j !== i) : undefined) },
          body: html`${entityField({ hass: this.hass, label: t("alarm.ed_sensor_entity"), value: x.entity, domains: ["binary_sensor", "input_boolean"], onChange: (v) => put(i, { entity: v }) })}
          ${textField({ label: this.t("editor.text_custom"), value: x.name, placeholder: x.entity ? fname(x.entity) : "", onChange: (v) => put(i, { name: v || undefined }) })}`,
        }),
      )}
      <button
        type="button"
        class="add"
        @click=${() => {
          this.openSensorRow = raw.length;
          this.setSensors([...raw, { entity: "" }]);
        }}
      >
        + ${t("alarm.ed_sensor_add")}
      </button>`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.ac;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const a = this.attrs();
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("alarm.ed_entity"), value: c.entity, domains: ALARM_DOMAINS, onChange: (v) => this.set("entity", v || undefined) })}
          ${a
            ? html`<span class="hint">${t("alarm.ed_features", {
                list: ALARM_MODE_IDS.filter((m) => alarmSupports(a, m)).map((m) => t(`alarm.${m}`)).join(", "),
                code: typeof a.code_format === "string" && a.code_format ? t(a.code_format === "number" ? "alarm.ed_code_number" : "alarm.ed_code_text") : t("alarm.ed_code_none"),
              })}</span>`
            : nothing}
          ${this.sensorsBlock()}
          ${this.camerasBlock()}
          ${deviceBatteryBlock(t, this.hass, c.entity, c, (p, v) => this.set(p, v))}
        `;
      case "content":
        return html`${super.renderSection(id) ?? nothing}
          ${switchField({ label: t("alarm.ed_changed"), checked: c.texts?.changed !== false, hint: t("alarm.ed_changed_hint"), onChange: (v) => this.set("texts.changed", v ? undefined : false) })}
          ${switchBlock({
            label: t("alarm.ed_changed_by"),
            checked: c.texts?.changed_by !== false,
            onChange: (v) => this.set("texts.changed_by", v ? undefined : false),
            body: () => html`<span class="hint">${t("alarm.ed_changed_by_hint")}</span>
              ${entityField({ hass: this.hass, label: t("lock.ed_by_entity"), value: c.by_entity, domains: ["sensor", "event", "input_text"], onChange: (v) => this.set("by_entity", v || undefined) })}`,
          })}`;
      case "behavior":
        return html`${c.device_chips !== false ? batteryLowField(t, c, (p, v) => this.set(p, v)) : nothing}${switchBlock({ label: t("alarm.ed_popup"), checked: c.alarm_popup === true, onChange: (v) => this.set("alarm_popup", v ? true : undefined), body: () => html`<span class="hint">${t("alarm.ed_popup_hint")}</span>` })}${Array.isArray(c.sensors) && c.sensors.length
          ? switchField({ label: t("alarm.ed_warn_open"), checked: c.warn_open !== false, hint: t("alarm.ed_warn_open_hint"), onChange: (v) => this.set("warn_open", v ? undefined : false) })
          : nothing}${(ViModeCardEditor.prototype as unknown as { renderSection(i: SectionId): TemplateResult | undefined }).renderSection.call(this, id) ?? nothing}`;
      case "values":
        return html`${this.modesBlock()}${this.blocksBlock()}`;
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        const small = c.layout === "compact" || c.layout === "minimal";
        const hasSensors = Array.isArray(c.sensors) && c.sensors.length > 0;
        return html`
          ${switchField({ label: t("alarm.buttons"), checked: el("buttons") !== false, onChange: (v) => this.set("elements.buttons", v ? undefined : false) })}
          ${el("buttons") !== false && !small
            ? segmentedField<"both" | "icon" | "text">({
                label: t("cover.buttons_show"),
                value: c.buttons_show ?? "both",
                options: [
                  { value: "both", label: t("cover.show_both") },
                  { value: "icon", label: t("cover.show_icon") },
                  { value: "text", label: t("cover.show_text") },
                ],
                onChange: (v) => this.set("buttons_show", v === "both" ? undefined : v),
              })
            : nothing}
          ${el("buttons") !== false && !small ? this.buttonsWidthField() : nothing}
          ${!small && hasSensors
            ? segmentedField<"open" | "all" | "hidden">({
                label: t("alarm.sensors"),
                value: c.sensors_show ?? "open",
                options: [
                  { value: "open", label: t("alarm.ed_show_open") },
                  { value: "all", label: t("alarm.ed_show_all") },
                  { value: "hidden", label: t("alarm.ed_show_hidden") },
                ],
                onChange: (v) => this.set("sensors_show", v === "open" ? undefined : v),
              })
            : nothing}
          ${!small && this.valueItems().length ? switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
          ${!small && this.valueItems().length && el("values") !== false ? this.valuesLayoutFields() : nothing}
          ${switchField({ label: t("editor.el_more"), checked: el("more_button") === true, hint: t("editor.el_more_hint"), onChange: (v) => this.set("elements.more_button", v ? true : undefined) })}
          ${small ? nothing : this.renderOrder()}
        `;
      }
      case "layout": {
        const small = c.layout === "compact" || c.layout === "minimal";
        const arms = this.modes().filter((m) => m !== "disarm");
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "compact" | "minimal">({
            ess: true, label: t("editor.layout"),
            value: small ? (c.layout as "compact" | "minimal") : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          <span class="hint">${t("alarm.layout_hint")}</span>
          ${small
            ? nothing
            : html`${segmentedField<"dialog" | "card">({
                label: t("alarm.ed_keypad"),
                value: c.keypad ?? "dialog",
                options: [
                  { value: "dialog", label: t("alarm.ed_keypad_dialog") },
                  { value: "card", label: t("alarm.ed_keypad_card") },
                ],
                onChange: (v) => this.set("keypad", v === "dialog" ? undefined : v),
              })}<span class="hint">${a && !this.modes().some((m) => alarmNeedsCode(a, m)) ? t("alarm.ed_keypad_none") : t("alarm.ed_keypad_hint")}</span>`}
          ${c.layout === "minimal" && arms.length > 1
            ? selectField({
                label: t("alarm.ed_minimal_mode"),
                value: c.minimal_mode ?? (arms.includes("away") ? "away" : arms[0]),
                options: arms.map((m) => ({ value: m, label: t(`alarm.${m}`) })),
                onChange: (v) => this.set("minimal_mode", v || undefined),
              })
            : nothing}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      default:
        return super.renderSection(id);
    }
  }
}
