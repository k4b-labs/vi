// Sdílené pole editoru: barvy podle rozsahů hodnoty (komenty O158–O160, 23. 12. 2026). Pruh s barvami,
// na kterém jdou hranice posouvat prstem i myší, seznam barev (úchyt ⠿ prohodí barvy, hranice zůstanou),
// přidání a odebrání barvy a přepínač prolínání. Výpočet barev core/color-ranges.ts; kruh karty Graf.
import { html, nothing, type TemplateResult } from "lit";
import { colorField, numberField, switchField } from "./fields";
import { listRow, moveItem } from "./row-drag";
import { sliderGuard } from "../parts/slider";
import { MAX_RANGES, RANGE_COLORS, rangeModel, rangeStrip, type RangeModel } from "../core/color-ranges";
import type { ValueGradient } from "../parts/graph";

/** Tažená hranice; pole se při tažení překresluje, proto mimo šablonu. */
let grabbed: { index: number; before: ValueGradient | undefined } | undefined;
/** Jak daleko od hranice (px) jde ještě chytit. */
const GRAB = 26;

const without = (g: ValueGradient | undefined, keys: string[]): ValueGradient => Object.fromEntries(Object.entries(g ?? {}).filter(([k]) => !keys.includes(k)));

export function colorRangesField(o: {
  t: (k: string, v?: Record<string, string>) => string;
  title: string;
  value: ValueGradient | undefined;
  /** Meze hodnoty (minimum a maximum entity). */
  lo: number;
  hi: number;
  unit?: string;
  onChange: (v: ValueGradient | undefined) => void;
}): TemplateResult {
  const { t, lo, hi } = o;
  const g = o.value;
  const on = g?.on === true;
  const raw = rangeModel(g, lo, hi, false);
  const m = rangeModel(g, lo, hi);
  const n = raw.colors.length;
  const step = hi - lo >= 20 ? 1 : hi - lo >= 2 ? 0.1 : 0.01;
  const fmt = (v: number) => String(+v.toFixed(2));
  const save = (x: RangeModel) => {
    o.onChange({ ...without(g, ["cold", "mid", "hot", "from", "to", "mid_pos"]), on: true, blend: x.blend, ranges: x.colors.map((color, i) => (i ? { from: x.bounds[i - 1], color } : { color })) });
  };
  const toggle = (v: boolean) => {
    if (v) return g?.ranges || g?.cold || g?.mid || g?.hot ? o.onChange({ ...g, on: true }) : save({ ...m, blend: false });
    const rest = without(g, ["on"]);
    o.onChange(Object.keys(rest).length ? rest : undefined);
  };
  /** Posun hranice mezi sousední. */
  const setBound = (i: number, v: number) => {
    const min = (m.bounds[i - 1] ?? lo) + step;
    const max = (m.bounds[i + 1] ?? hi) - step;
    const x = +Math.min(Math.max(v, min), Math.max(min, max)).toFixed(2);
    if (x !== m.bounds[i]) save({ ...m, bounds: m.bounds.map((b, j) => (j === i ? x : b)) });
  };
  const guard = sliderGuard({
    min: lo,
    max: hi,
    step,
    live: false,
    onInput: (v) => grabbed && setBound(grabbed.index, v),
    onCommit: (v) => {
      if (grabbed) setBound(grabbed.index, v);
      grabbed = undefined;
    },
    onCancel: () => {
      if (grabbed) o.onChange(grabbed.before);
      grabbed = undefined;
    },
  });
  const pct = (v: number) => Math.min(100, Math.max(0, ((v - lo) / (hi - lo || 1)) * 100));
  const down = (e: PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX - r.left;
    let best = -1;
    let dist = GRAB;
    m.bounds.forEach((b, i) => {
      const d = Math.abs((pct(b) / 100) * r.width - x);
      if (d < dist) [best, dist] = [i, d];
    });
    grabbed = best < 0 ? undefined : { index: best, before: g };
    if (grabbed) guard.down(e);
  };
  const key = (e: KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? step : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -step : 0;
    if (!d) return;
    e.preventDefault();
    setBound(i, m.bounds[i] + d);
  };
  const add = () => {
    const last = m.bounds[m.bounds.length - 1] ?? lo;
    const at = +(Math.round((last + (hi - last) / 2) / step) * step).toFixed(2);
    const color = RANGE_COLORS.find((c) => !m.colors.includes(c)) ?? RANGE_COLORS[m.colors.length % RANGE_COLORS.length];
    save({ ...m, colors: [...m.colors, color], bounds: [...m.bounds, at > last ? at : last + step] });
  };
  const remove = (i: number) =>
    save({ ...raw, colors: raw.colors.filter((_, j) => j !== i), bounds: raw.bounds.filter((_, j) => j !== Math.max(0, i - 1)) });
  /** Nová hranice i mezi barvou i a i + 1; prázdné pole = půlka mezi sousedními. */
  const typed = (i: number, v: number | undefined) =>
    save({ ...raw, bounds: raw.bounds.map((b, j) => (j === i ? (v ?? +(((raw.bounds[i - 1] ?? lo) + (raw.bounds[i + 1] ?? hi)) / 2).toFixed(2)) : b)) });
  const messy = raw.bounds.some((b, i) => i > 0 && b <= raw.bounds[i - 1]);
  const u = o.unit ? ` ${o.unit}` : "";
  return html`<details class="subsec">
    <summary><span>${o.title}</span></summary>
    ${switchField({ label: t("graph.ed_rc_on"), checked: on, onChange: toggle })}
    ${on
      ? html`<div class="crs">
            <div class="crs-bar" style=${`background: ${rangeStrip(m, lo, hi)}`} aria-hidden="true"></div>
            <div class="crs-hit" @pointerdown=${down} @pointermove=${guard.move} @pointerup=${guard.up} @pointercancel=${guard.cancel}></div>
            ${m.bounds.map(
              (b, i) => html`<span
                class="crs-h"
                role="slider"
                tabindex="0"
                style=${`left: ${pct(b)}%`}
                aria-label=${t("graph.ed_rc_bound", { n: String(i + 1) })}
                aria-valuemin=${lo}
                aria-valuemax=${hi}
                aria-valuenow=${b}
                @keydown=${(e: KeyboardEvent) => key(e, i)}
              ></span>`,
            )}
          </div>
          <div class="crs-lim"><span>${fmt(lo)}${u}</span><span>${fmt(hi)}${u}</span></div>
          <span class="hint">${t("graph.ed_rc_hint")}</span>
          ${switchField({ label: t("graph.ed_rc_blend"), checked: m.blend, hint: t("graph.ed_rc_blend_hint"), onChange: (v) => save({ ...m, blend: v }) })}
          <div class="crs-list">
            ${raw.colors.map((color, i) => {
              const a = i ? raw.bounds[i - 1] : lo;
              const b = i < raw.bounds.length ? raw.bounds[i] : Math.max(hi, a);
              const name = `${fmt(a)} – ${fmt(b)}${u}`;
              return listRow({
                drag: { label: t("editor.item_move"), index: i, count: n, move: (x, y) => save({ ...raw, colors: moveItem(raw.colors, x, y) }) },
                name: html`<i class="crs-sw" style=${`background: ${color}`}></i>${name}`,
                remove: n > 1 ? { label: `${t("graph.ed_rc_remove")}: ${name}`, onRemove: () => remove(i) } : undefined,
                body: html`<div class="crs-pair">
                    ${i ? numberField({ label: t("graph.ed_rc_from"), value: a, step, placeholder: null, onChange: (v) => typed(i - 1, v) }) : nothing}
                    ${i < raw.bounds.length ? numberField({ label: t("graph.ed_rc_to"), value: b, step, placeholder: null, onChange: (v) => typed(i, v) }) : nothing}
                  </div>
                  ${colorField({ label: t("sensor.th_color"), value: color, inherited: RANGE_COLORS[i % RANGE_COLORS.length], clearLabel: t("editor.use_default"), onChange: (v) => save({ ...raw, colors: raw.colors.map((c, j) => (j === i ? v || RANGE_COLORS[i % RANGE_COLORS.length] : c)) }) })}`,
              });
            })}
          </div>
          ${messy ? html`<span class="hint warn">${t("graph.ed_rc_order")}</span>` : nothing}
          ${n < MAX_RANGES ? html`<button type="button" class="add" @click=${add}>+ ${t("graph.ed_rc_add")}</button>` : nothing}`
      : nothing}
  </details>`;
}
