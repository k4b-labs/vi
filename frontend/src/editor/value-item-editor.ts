// Editor jedné položky Další hodnoty (sdílený díl core/value-items.ts): podmenu jako u předvoleb.
// Entita (bez ní entita karty), atribut, název, desetinná místa, jednotka, ťuknutí, podržení a písmo.
// Ikona je ve Vzhled → Ikony, animace podle stavu ve Vzhled → Efekty (stejně jako u předvoleb).
import { html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { valueOf, type ValueItem } from "../core/value-items";
import type { TextStyle } from "../core/text-styles";
import { entityField, numberField, selectField, switchField, textField } from "./fields";
import { actionField } from "./action-field";
import { renderTextStyle } from "./font-settings";

export function renderValueItemEditor(o: {
  hass?: HomeAssistant;
  t: (key: string, vars?: Record<string, string>) => string;
  item: ValueItem;
  cardEntity?: string;
  /** Karta umí statistiky za období (minimum, maximum, průměr). */
  stats?: boolean;
  onChange: (item: ValueItem) => void;
  onBack: () => void;
}): TemplateResult {
  const { t, item, hass } = o;
  const set = (patch: Partial<ValueItem>) => o.onChange({ ...item, ...patch });
  const r = valueOf(item, hass, o.cardEntity);
  const id = item.entity || o.cardEntity;
  const attrs = Object.keys((id ? hass?.states?.[id]?.attributes : undefined) ?? {}).filter((k) => !["friendly_name", "icon", "entity_picture", "supported_features", "unit_of_measurement", "device_class", "state_class"].includes(k));
  const setF = (k: "name" | "value", v: TextStyle | undefined) => set({ fonts: { ...(item.fonts ?? {}), [k]: v } });
  return html`<div class="submenu">
    <div class="submenu-head">
      <button type="button" class="back" @click=${o.onBack}>‹ ${t("editor.back")}</button>
      <span class="submenu-title">${r.name || t("editor.value_new")}</span>
    </div>
    ${entityField({ hass, label: t("editor.value_entity"), value: item.entity, onChange: (v) => set({ entity: v || undefined, attribute: undefined }) })}
    <span class="hint">${t("editor.value_entity_hint")}</span>
    ${selectField({
      label: t("editor.value_attribute"),
      value: item.attribute ?? "",
      options: [
        { value: "", label: t("editor.value_attr_state") },
        { value: "last_changed", label: t("editor.value_attr_changed") },
        ...(o.stats
          ? [
              { value: "stat_min", label: t("editor.value_stat_min") },
              { value: "stat_max", label: t("editor.value_stat_max") },
              { value: "stat_mean", label: t("editor.value_stat_mean") },
            ]
          : []),
        ...attrs.map((a) => ({ value: a, label: a })),
      ],
      onChange: (v) => set({ attribute: v || undefined }),
    })}
    ${switchField({ label: t("editor.item_show_name"), checked: item.show_name !== false, onChange: (v) => set({ show_name: v ? undefined : false }) })}
    ${item.show_name === false ? nothing : textField({ label: t("editor.item_name"), value: item.name, placeholder: r.name, onChange: (v) => set({ name: v || undefined }) })}
    ${item.attribute === "last_changed"
      ? nothing
      : html`${numberField({ label: t("editor.value_decimals"), value: item.decimals, min: 0, max: 4, step: 1, onChange: (v) => set({ decimals: v }) })}
          ${textField({ label: t("editor.value_unit"), value: item.unit, placeholder: "W", hint: t("editor.value_unit_hint"), onChange: (v) => set({ unit: v || undefined }) })}`}
    ${actionField({ t, hass, label: t("editor.tap_action"), value: item.tap_action, defaultLabel: t("tap.more-info"), onChange: (v) => set({ tap_action: v }) })}
    ${actionField({ t, hass, label: t("editor.hold_action"), value: item.hold_action, defaultLabel: t("tap.more-info"), onChange: (v) => set({ hold_action: v }) })}
    ${renderTextStyle({ t, label: t("editor.font_value_name"), value: item.fonts?.name, sizeToken: "font-size-small", weightToken: "font-weight-label", onChange: (v) => setF("name", v) })}
    ${renderTextStyle({ t, label: t("editor.font_value_value"), value: item.fonts?.value, sizeToken: "font-size-body", weightToken: "font-weight-number", onChange: (v) => setF("value", v) })}
    <span class="hint">${t("editor.value_where")}</span>
  </div>`;
}
