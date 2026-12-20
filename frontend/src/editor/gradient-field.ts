// Sdílené pole: barva čáry podle hodnoty (27. 11. 2026) – rozsah od – do, poloha středu,
// tři barvy a náhled pruhu. Ekvitermní křivka (teplota vody), grafy Senzoru a Termostatu.
import { html, nothing, type TemplateResult } from "lit";
import { colorField, numberField, segmentedField, switchField } from "./fields";
import type { ValueGradient } from "../parts/graph";

export function gradientField(o: {
  t: (k: string, v?: Record<string, string>) => string;
  value: ValueGradient | undefined;
  onChange: (v: ValueGradient | undefined) => void;
  /** Výchozí meze (spodní a horní hodnota), když nejsou zadané. */
  lo?: number;
  hi?: number;
  unit?: string;
  /** Jiné výchozí barvy (teplota vody v Topení). */
  defaults?: { cold?: string; mid?: string; hot?: string };
  /** Zlom před horní mezí (požadovaná teplota): hodnota a barva do náhledu pruhu. */
  at?: number;
  atColor?: string;
  /** Přepínač zapnutí (grafy); křivka barvy má vždy. */
  toggle?: boolean;
  title?: string;
  /** Volba Výchozí / Jedna barva / Podle hodnoty místo přepínače (komentář 459): jedna barva = token graph-color. */
  single?: { value: string | undefined; onChange: (v: string | undefined) => void };
}): TemplateResult {
  const t = o.t;
  const k = o.value ?? {};
  const put = (patch: Partial<ValueGradient>) => {
    const next = { ...k, ...patch } as Record<string, unknown>;
    for (const x of Object.keys(next)) if (next[x] === undefined || next[x] === "") delete next[x];
    o.onChange(Object.keys(next).length ? (next as ValueGradient) : undefined);
  };
  const on = !o.toggle || k.on === true;
  const mid = k.mid_pos ?? 50;
  const cold = k.cold ?? o.defaults?.cold ?? "var(--vi-curve-cold, #35c6ff)";
  const midC = k.mid ?? o.defaults?.mid ?? "var(--vi-curve-mid, #ffd23f)";
  const hot = k.hot ?? o.defaults?.hot ?? "var(--vi-curve-hot, #ff4b3a)";
  const u = o.unit ?? "";
  // Náhled: se zlomem leží střed mezi spodní mezí a zlomem.
  const lo = Number(k.from ?? o.lo ?? 0);
  const hi = Number(k.to ?? o.hi ?? 100);
  const atP = o.at !== undefined && o.atColor ? Math.min(100, Math.max(0, ((o.at - lo) / (hi - lo || 1)) * 100)) : undefined;
  const stops = atP === undefined ? `${midC} ${mid}%` : `${midC} ${((mid * atP) / 100).toFixed(1)}%, ${o.atColor} ${atP.toFixed(1)}%`;
  const lim = (v: number | undefined, def: number | undefined) => (v ?? def ?? "–") + (u ? ` ${u}` : "");
  return html`<details class="subsec">
    <summary><span>${o.title ?? t("curve.ed_colors_value")}</span></summary>
    ${o.single
      ? html`${segmentedField<"auto" | "one" | "value">({
          label: t("curve.ed_colors_mode"),
          value: on ? "value" : o.single.value && o.single.value !== "auto" ? "one" : "auto",
          options: [
            { value: "auto", label: t("curve.ed_colors_auto") },
            { value: "one", label: t("curve.ed_colors_one") },
            { value: "value", label: t("curve.ed_colors_value_short") },
          ],
          onChange: (v) => {
            if (v !== "value" && on) put({ on: undefined });
            if (v === "value") put({ on: true });
            if (v === "one") o.single!.onChange(o.single!.value && o.single!.value !== "auto" ? o.single!.value : "#35c6ff");
            if (v === "auto") o.single!.onChange(undefined);
          },
        })}
        ${!on && o.single.value && o.single.value !== "auto" ? colorField({ label: t("curve.ed_color_one"), value: o.single.value, inherited: "#35c6ff", clearLabel: t("editor.use_default"), onChange: (v) => o.single!.onChange(v || undefined) }) : nothing}`
      : o.toggle
        ? switchField({ label: t("curve.ed_colors_on"), checked: on, onChange: (v) => put({ on: v || undefined }) })
        : nothing}
    ${on
      ? html`<div style=${`height:14px;border-radius:7px;background:linear-gradient(90deg, ${cold} 0%, ${stops}, ${hot} 100%)`} aria-hidden="true"></div>
          <div style="display:flex;justify-content:space-between;font-size:12px;opacity:.75"><span>${lim(k.from, o.lo)}</span><span>${lim(k.to, o.hi)}</span></div>
          <div class="pair">
            ${numberField({ label: t("curve.ed_colors_from_v"), value: k.from, step: 1, placeholder: o.lo, onChange: (v) => put({ from: v }) })}
            ${numberField({ label: t("curve.ed_colors_to_v"), value: k.to, step: 1, placeholder: o.hi, onChange: (v) => put({ to: v }) })}
          </div>
          ${numberField({ label: t("curve.ed_colors_mid"), value: k.mid_pos, min: 5, max: 95, step: 5, placeholder: 50, hint: t("curve.ed_colors_hint"), onChange: (v) => put({ mid_pos: v }) })}
          ${colorField({ label: t("curve.ed_color_cold"), value: k.cold, inherited: o.defaults?.cold ?? "#35c6ff", clearLabel: t("editor.use_default"), onChange: (v) => put({ cold: v || undefined }) })}
          ${colorField({ label: t("curve.ed_color_mid"), value: k.mid, inherited: o.defaults?.mid ?? "#ffd23f", clearLabel: t("editor.use_default"), onChange: (v) => put({ mid: v || undefined }) })}
          ${colorField({ label: t("curve.ed_color_hot"), value: k.hot, inherited: o.defaults?.hot ?? "#ff4b3a", clearLabel: t("editor.use_default"), onChange: (v) => put({ hot: v || undefined }) })}`
      : nothing}
  </details>`;
}
