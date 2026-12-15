// Sdílený díl editoru: pásma barev stupnice (24. 11. 2026: „od 0–50 zelená, do 70 žlutá, do 100
// červená… potřebujeme vhodné posuvníky“). Proužek s pásmy, hranice se táhnou prstem nebo myší (pointer
// události, funguje i na Androidu s Chrome 119); pod ním barva každého pásma, odebrání a „Přidat pásmo“.
// Hodnota je text tokenu dial-bands: „50:#3fcf7a,70:#ffd23a,100:#ff4f4f“.
import { html, type TemplateResult } from "lit";
import { parseBands } from "../tokens/control-looks";

export interface BandsFieldOptions {
  label: string;
  value: string | undefined;
  inherited: string;
  onChange: (v: string | undefined) => void;
  t: (key: string) => string;
}

const fmt = (bands: [number, string][]) => bands.map(([to, c]) => `${Math.round(to * 100)}:${c}`).join(",");

export function bandsField(o: BandsFieldOptions): TemplateResult {
  const bands = parseBands(o.value ?? o.inherited);
  if (!bands.length || bands[bands.length - 1][0] < 1) bands.push([1, "#ff4f4f"]);
  const save = (b: [number, string][]) => o.onChange(fmt(b));
  const grad = (() => {
    let from = 0;
    return bands.map(([to, c]) => {
      const part = `${c} ${(from * 100).toFixed(1)}% ${(to * 100).toFixed(1)}%`;
      from = to;
      return part;
    }).join(", ");
  })();
  // Tažení hranice i: mezi sousedními hranicemi, po celých procentech.
  const drag = (i: number) => (e: PointerEvent) => {
    const handle = e.currentTarget as HTMLElement;
    const bar = handle.parentElement!;
    handle.setPointerCapture(e.pointerId);
    e.preventDefault();
    const lo = i ? bands[i - 1][0] + 0.01 : 0.01;
    const hi = bands[i + 1][0] - 0.01;
    const move = (ev: PointerEvent) => {
      const r = bar.getBoundingClientRect();
      const v = Math.round(Math.min(hi, Math.max(lo, (ev.clientX - r.left) / r.width)) * 100) / 100;
      handle.style.left = `${v * 100}%`;
      bands[i] = [v, bands[i][1]];
    };
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      save(bands);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  };
  return html`<div class="field bands">
    <span class="label">${o.label}</span>
    <div class="bands-bar" style=${`background: linear-gradient(90deg, ${grad})`}>
      ${bands.slice(0, -1).map(
        ([to], i) => html`<span
          class="bands-handle"
          role="slider"
          tabindex="0"
          aria-label=${`${o.label} ${i + 1}`}
          aria-valuemin="1"
          aria-valuemax="99"
          aria-valuenow=${Math.round(to * 100)}
          style=${`left: ${to * 100}%`}
          @pointerdown=${drag(i)}
          @keydown=${(e: KeyboardEvent) => {
            const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 0.01 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -0.01 : 0;
            if (!d) return;
            e.preventDefault();
            const lo = i ? bands[i - 1][0] + 0.01 : 0.01;
            const hi = bands[i + 1][0] - 0.01;
            bands[i] = [Math.round(Math.min(hi, Math.max(lo, to + d)) * 100) / 100, bands[i][1]];
            save(bands);
          }}
        ></span>`,
      )}
    </div>
    <div class="bands-scale"><span>0</span>${bands.slice(0, -1).map(([to]) => html`<span style=${`left: ${to * 100}%`}>${Math.round(to * 100)}</span>`)}<span>100</span></div>
    <div class="bands-list">
      ${bands.map(
        ([to, c], i) => html`<div class="bands-row">
          <vi-color-picker
            .label=${`${o.label} ${i + 1}`}
            .value=${c}
            @value-changed=${(e: CustomEvent<{ value: string }>) => save(bands.map((b, j) => (j === i ? [b[0], e.detail.value] : b)) as [number, string][])}
          ></vi-color-picker>
          <span>${Math.round((i ? bands[i - 1][0] : 0) * 100)}–${Math.round(to * 100)} %</span>
          ${bands.length > 1 && i < bands.length - 1
            ? html`<button type="button" class="icon-btn" aria-label="×" @click=${() => save(bands.filter((_, j) => j !== i))}>×</button>`
            : html`<span></span>`}
        </div>`,
      )}
    </div>
    <button
      type="button"
      class="secondary"
      ?disabled=${bands.length >= 8}
      @click=${() => {
        // Nové pásmo: rozpůlí největší pásmo.
        let best = 0;
        let size = 0;
        bands.forEach(([to], i) => {
          const s = to - (i ? bands[i - 1][0] : 0);
          if (s > size) [best, size] = [i, s];
        });
        const from = best ? bands[best - 1][0] : 0;
        const mid = Math.round((from + size / 2) * 100) / 100;
        const next = [...bands];
        next.splice(best, 0, [mid, bands[best][1]]);
        save(next);
      }}
    >
      ${o.t("looks.bands_add")}
    </button>
    <span class="hint">${o.t("looks.bands_hint")}</span>
  </div>`;
}
