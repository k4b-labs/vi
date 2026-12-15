// Sdílený díl editoru: Barvy podle hodnoty (prahy „od hodnoty → barva a animace“). Karta Senzor
// (Předvolby a hodnoty) a řádek karty Entity (návrh 31, bod 2).
import { html, type TemplateResult } from "lit";
import { selectField, textField, tokenField } from "./fields";
import { RULE_ANIMATIONS } from "../core/anim-rules";
import type { Threshold } from "../core/thresholds";

export interface ThresholdsFieldOptions {
  t: (key: string, vars?: Record<string, string>) => string;
  list: Threshold[];
  onChange: (list: Threshold[] | undefined) => void;
}

/** Seznam prahů s přidáním a odebráním. */
export function thresholdsField(o: ThresholdsFieldOptions): TemplateResult {
  const { t, list } = o;
  const put = (i: number, patch: Partial<Threshold>) => o.onChange(list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return html`<div class="rules">
    ${list.map(
      (x, i) => html`<div class="rule">
        <div class="rule-head">
          <b>${t("sensor.th_item")} ${i + 1}</b>
          <button type="button" class="rule-btn" aria-label=${t("sensor.th_remove")} @click=${() => o.onChange(list.filter((_, j) => j !== i).length ? list.filter((_, j) => j !== i) : undefined)}>×</button>
        </div>
        ${textField({
          label: t("sensor.th_value"),
          value: x.value === undefined ? "" : String(x.value),
          placeholder: "20",
          onChange: (v) => {
            const n = Number(v.replace(",", "."));
            put(i, { value: v.trim() !== "" && Number.isFinite(n) ? n : v.trim() });
          },
        })}
        ${tokenField({ name: "color-accent-1", label: t("sensor.th_color"), value: x.color, inherited: "", color: true, t, onChange: (v) => put(i, { color: v }) })}
        ${selectField({
          label: t("sensor.th_animation"),
          value: x.animation ?? "",
          options: [{ value: "", label: t("sensor.th_anim_none") }, ...RULE_ANIMATIONS.filter((a) => a !== "static").map((a) => ({ value: a, label: t(`editor.anim_${a}`) }))],
          onChange: (v) => put(i, { animation: v || undefined }),
        })}
      </div>`,
    )}
    <button type="button" class="add" @click=${() => o.onChange([...list, { value: list.length ? Number(list[list.length - 1].value) + 5 || 0 : 20, color: "" }])}>+ ${t("sensor.th_add")}</button>
  </div>`;
}
