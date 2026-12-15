// Sdílený díl editoru: stupnice s ideální zónou (přepínač a vlastní rozsah; prázdné = podle veličiny).
// Používá Senzor (návrh 37) a Rekuperace (návrh 46, CO₂ a vlhkost). Vytaženo z editoru Senzoru beze změny.
import { html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { rangeSpecFor, type RangeOverride } from "../parts/range-bar";
import { numberField, switchField } from "./fields";

export interface RangeFieldsOptions {
  t: (k: string, v?: Record<string, string>) => string;
  hass?: HomeAssistant;
  entity: string | undefined;
  value: RangeOverride | boolean | undefined;
  onChange: (v: RangeOverride | true | undefined) => void;
  /** Bez přepínače (stupnice je zapnutá jinou volbou, Rekuperace); jen meze. */
  noSwitch?: boolean;
  /** Veličina pro výchozí meze, když ji entita neprozradí (Rekuperace: CO₂, vlhkost). */
  attrs?: Record<string, unknown>;
}

export function rangeFields(o: RangeFieldsOptions): TemplateResult {
  const { t, value, onChange } = o;
  const on = !!value || !!o.noSwitch;
  const r: RangeOverride = value && typeof value === "object" ? value : {};
  const auto = o.entity ? rangeSpecFor(o.entity, { ...(o.hass?.states?.[o.entity]?.attributes ?? {}), ...(o.attrs ?? {}) }, true) : undefined;
  const put = (patch: Partial<RangeOverride>) => {
    const n: RangeOverride = { ...r, ...patch };
    (Object.keys(n) as (keyof RangeOverride)[]).forEach((k) => n[k] === undefined && delete n[k]);
    onChange(Object.keys(n).length ? n : o.noSwitch ? undefined : true);
  };
  const pair = (k: "ideal" | "warn", i: 0 | 1, v: number | undefined) => {
    const cur = r[k] ?? auto?.[k];
    if (v === undefined || Number.isNaN(v)) return put({ [k]: undefined });
    const a: [number, number] = cur ? [cur[0], cur[1]] : [v, v];
    a[i] = v;
    put({ [k]: a });
  };
  const num = (label: string, val: number | undefined, ph: number | undefined, set: (v: number | undefined) => void) =>
    numberField({ label, value: val, placeholder: ph, step: 0.1, onChange: (v) => set(v === null || v === undefined || Number.isNaN(v) ? undefined : v) });
  return html`${o.noSwitch ? nothing : switchField({ label: t("sensor.range_show"), checked: on, hint: on && !auto && !r.ideal ? t("sensor.range_need") : undefined, onChange: (v) => onChange(v ? true : undefined) })}
    ${on
      ? html`${num(t("sensor.range_ideal_from"), r.ideal?.[0], auto?.ideal[0], (v) => pair("ideal", 0, v))}
        ${num(t("sensor.range_ideal_to"), r.ideal?.[1], auto?.ideal[1], (v) => pair("ideal", 1, v))}
        ${num(t("sensor.range_min"), r.min, auto?.min, (v) => put({ min: v }))}
        ${num(t("sensor.range_max"), r.max, auto?.max, (v) => put({ max: v }))}`
      : nothing}`;
}
