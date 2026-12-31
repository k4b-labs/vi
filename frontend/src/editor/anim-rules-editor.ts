// Sdílený díl editoru: seznam pravidel „animace podle stavu“ (core/anim-rules.ts).
// Každé pravidlo: entita (volitelná), podmínka, hodnota, animace, rychlost, barva.
// Pravidla jsou sbalená v seznamu, řadí se tažením a klepnutím se otevřou (připomínka 117).
import { html, nothing, type TemplateResult } from "lit";
import { RULE_ANIMATIONS, RULE_OPS, type AnimRule } from "../core/anim-rules";
import { VALUE_DOMAINS, kindsFor } from "../core/value-source";
import type { HomeAssistant } from "../core/types";
import { entityField, numberField, selectField, textField, tokenField } from "./fields";
import { tv } from "../tokens/tokens";

/** Které pravidlo je otevřené (podle klíče seznamu); -1 = žádné. */
const OPEN = new Map<string, number>();

function refresh(e: Event): void {
  const host = ((e.currentTarget as Element).getRootNode() as ShadowRoot).host as (Element & { requestUpdate?: () => void }) | undefined;
  host?.requestUpdate?.();
}

export function renderAnimRules(o: {
  hass?: HomeAssistant;
  t: (key: string, vars?: Record<string, string>) => string;
  rules: AnimRule[] | undefined;
  /** Text u pole entity, když se použije entita prvku. */
  entityHint: string;
  /** Entita prvku (pro nabídku „Co porovnat“, když pravidlo nemá vlastní entitu). */
  fallbackEntity?: string;
  /** Popisek automatické volby „Co porovnat“ (např. „Hodnota posuvníku“); bez něj stav. */
  autoLabel?: string;
  /** Klíč seznamu (pro zapamatování otevřeného pravidla, když je pravidel víc seznamů). */
  key?: string;
  onChange: (rules: AnimRule[] | undefined) => void;
}): TemplateResult {
  const rules = Array.isArray(o.rules) ? o.rules : [];
  const t = o.t;
  const put = (next: AnimRule[]) => o.onChange(next.length ? next : undefined);
  const set = (i: number, patch: Partial<AnimRule>) => {
    const next = rules.map((r, j) => (j === i ? { ...r, ...patch } : r));
    for (const k of Object.keys(patch) as (keyof AnimRule)[]) if (patch[k] === undefined || patch[k] === "") delete next[i][k];
    put(next);
  };
  const key = o.key ?? "";
  const open = OPEN.get(key) ?? -1;
  const summary = (r: AnimRule) => {
    const anim = r.animation === "static" ? t("looks.rules_static") : r.animation === "off" ? t("looks.rules_off") : t(`editor.anim_${r.animation ?? "pulse"}`);
    return `${r.entity ? r.entity.split(".")[1] + " " : ""}${t(`looks.op_${r.op ?? "eq"}`)} ${r.value ?? "on"} → ${anim}`;
  };
  /** Co porovnat: stav, nebo hodnota (jas, teplota barvy, rychlost…), podle entity pravidla. */
  const attrField = (r: AnimRule, i: number) => {
    const id = r.entity || o.fallbackEntity;
    const domain = (id ?? "").split(".")[0];
    const kinds = id && VALUE_DOMAINS.includes(domain) ? kindsFor(o.hass, id) : [];
    const auto = !r.entity && o.autoLabel ? o.autoLabel : undefined;
    if (!kinds.length && !auto) return nothing;
    const options = [
      ...(auto ? [{ value: "", label: auto }] : []),
      { value: "state", label: t("looks.rules_attr_state") },
      ...kinds.map((k) => ({ value: k, label: t(`value.${k}`) })),
    ];
    return selectField({
      label: t("looks.rules_attr"),
      value: r.attribute ?? (auto ? "" : "state"),
      options,
      onChange: (v) => set(i, { attribute: v || undefined }),
    });
  };
  return html`
    <div class="rules">
      <span class="hint">${t("looks.rules_hint")}</span>
      ${rules.length
        ? html`<vi-action-list
            .items=${rules.map((r, i) => ({ name: t("looks.rules_rule", { n: String(i + 1) }), sub: summary(r) }))}
            .labels=${{ move: t("editor.item_move"), remove: t("looks.rules_remove"), open: t("editor.item_open") }}
            @item-open=${(e: CustomEvent<{ index: number }>) => {
              OPEN.set(key, open === e.detail.index ? -1 : e.detail.index);
              refresh(e);
            }}
            @item-remove=${(e: CustomEvent<{ index: number }>) => {
              OPEN.set(key, -1);
              put(rules.filter((_, j) => j !== e.detail.index));
            }}
            @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
              const next = [...rules];
              const [x] = next.splice(e.detail.from, 1);
              next.splice(e.detail.to, 0, x);
              if (open === e.detail.from) OPEN.set(key, e.detail.to);
              put(next);
            }}
            .open=${open}
            >${rules.map((r, i) =>
        i !== open
          ? nothing
          : html`<div class="rule" slot="open">
          <div class="rule-head"><b>${t("looks.rules_rule", { n: String(i + 1) })}</b></div>
          ${entityField({ hass: o.hass, label: t("looks.rules_entity"), value: r.entity, onChange: (v) => set(i, { entity: v }) })}
          ${r.entity ? nothing : html`<span class="hint">${o.entityHint}</span>`}
          ${attrField(r, i)}
          <div class="rule-cond">
            ${selectField({
              label: t("looks.rules_op"),
              value: r.op ?? "eq",
              options: RULE_OPS.map((op) => ({ value: op, label: t(`looks.op_${op}`) })),
              onChange: (v) => set(i, { op: v as AnimRule["op"] }),
            })}
            ${textField({ label: t("looks.rules_value"), value: r.value, example: "on", onChange: (v) => set(i, { value: v }) })}
          </div>
          ${selectField({
            label: t("looks.rules_animation"),
            value: r.animation ?? "pulse",
            options: RULE_ANIMATIONS.map((a) => ({ value: a, label: a === "static" ? t("looks.rules_static") : a === "off" ? t("looks.rules_off") : t(`editor.anim_${a}`) })),
            onChange: (v) => set(i, { animation: v }),
          })}
          ${r.animation === "off" ? html`<span class="hint">${t("looks.rules_off_hint")}</span>` : html`${tokenField({ name: "glow-aura-speed", label: t("looks.rules_speed"), value: r.speed, inherited: "2s", t, onChange: (v) => set(i, { speed: v }) })}
          <span class="hint">${t("looks.rules_speed_hint")}</span>
          ${tokenField({ name: "glow-aura-color", label: t("looks.rules_color"), value: r.color, inherited: t("looks.rules_color_state"), color: true, preview: String(tv("color-light")), t, onChange: (v) => set(i, { color: v }) })}
          <span class="hint">${t("looks.rules_color_hint")}</span>
          <div class="rule-cond">
            ${tokenField({ name: "glow-aura-size", label: t("looks.rules_size"), value: r.size, inherited: "8px", t, onChange: (v) => set(i, { size: v }) })}
            ${numberField({ label: t("looks.rules_intensity"), value: r.intensity, min: 0, max: 100, step: 5, placeholder: null, onChange: (v) => set(i, { intensity: v }) })}
          </div>`}
        </div>`,
      )}</vi-action-list
          >`
        : nothing}
      <button type="button" class="add" @click=${() => (OPEN.set(key, rules.length), put([...rules, { op: "eq", value: "on", animation: "pulse", speed: "2s" }]))}>
        + ${t("looks.rules_add")}
      </button>
    </div>
  `;
}
