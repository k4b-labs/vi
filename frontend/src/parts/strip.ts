// Sdílený díl: náhled LED pásku. Nový díl, žádný hotový nekreslí víc barevných úseků s pohybem.
// Úseky mají délku podle segmentů, barvu, jas a pohyb podle druhu efektu. Je to znázornění, ne živý obraz ze zařízení.
// Pohyb je jen transform a opacity (slabý tablet) a při omezeném pohybu, vypnutí nebo zmrazení stojí.
// Části pro vlastní CSS: strip, strip-segment.
import { css, html, nothing, type TemplateResult } from "lit";
import { rgbCss, type Rgb, type StripFx } from "../core/strip";
import { tv } from "../tokens/tokens";

export interface StripSeg {
  id: string;
  name: string;
  on: boolean;
  /** Jas 0–1. */
  level: number;
  colors: Rgb[];
  fx: StripFx;
  /** Jeden oběh pohybu v sekundách. */
  seconds: number;
  /** Díl délky (počet LED). */
  length: number;
  reverse?: boolean;
  still?: boolean;
}

export interface StripOptions {
  segments: StripSeg[];
  label: string;
  look: "leds" | "smooth";
  /** Výška v px, jinak token size-strip. */
  size?: number;
  selected?: string;
  onSelect?: (id: string) => void;
}

/** Rychlost 0–1 na délku oběhu: pomalu 9 s, rychle 0,9 s. */
export const fxSeconds = (speed: number): number => +(9 * Math.pow(0.1, Math.min(1, Math.max(0, speed)))).toFixed(2);

export function renderStrip(o: StripOptions): TemplateResult {
  const seg = (s: StripSeg) => {
    const c = s.colors.length ? s.colors.map(rgbCss) : [`var(--vi-color-lamp, #ffd9a6)`];
    const cls = `st-seg fx-${s.fx} ${s.on ? "on" : ""} ${s.reverse ? "rev" : ""} ${s.still || !s.on ? "still" : ""} ${o.selected === s.id ? "sel" : ""}`;
    const style = `flex-grow: ${Math.max(1, s.length)}; --_c1: ${c[0]}; --_c2: ${c[1] ?? c[0]}; --_c3: ${c[2] ?? c[1] ?? c[0]}; --_lvl: ${(0.35 + 0.65 * Math.min(1, Math.max(0, s.level))).toFixed(2)}; --_t: ${s.seconds}s`;
    const body = html`<span class="st-fill" aria-hidden="true"><i class="st-move"></i></span>`;
    return o.onSelect
      ? html`<button type="button" class=${cls} part="strip-segment" style=${style} aria-label=${s.name} aria-pressed=${o.selected === s.id ? "true" : "false"} @click=${() => o.onSelect!(s.id)}>${body}</button>`
      : html`<span class=${cls} part="strip-segment" style=${style}>${body}</span>`;
  };
  return html`<div class="strip look-${o.look}" part="strip" role=${o.onSelect ? "group" : "img"} aria-label=${o.label} style=${o.size ? `--_h: ${o.size}px` : nothing}>${o.segments.map(seg)}</div>`;
}

export const stripStyles = css`
  .strip {
    --_sh: var(--_h, ${tv("size-strip")});
    display: flex;
    gap: ${tv("space-status-top")};
    margin-top: ${tv("space-section")};
  }
  .st-seg {
    position: relative;
    display: flex;
    align-items: center;
    flex: 1 1 0;
    min-width: 0;
    /* Dotyková plocha 44 px i u tenkého pásku. */
    min-height: max(var(--_sh), 0px);
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
  }
  button.st-seg {
    min-height: max(var(--_sh), ${tv("size-touch")});
    cursor: pointer;
  }
  .st-fill {
    position: relative;
    display: block;
    width: 100%;
    height: var(--_sh);
    overflow: hidden;
    border-radius: ${tv("radius-row")};
    background: ${tv("color-control")};
    /* Vybraný segment: rámeček v barvě vybrané položky. */
    outline: calc(${tv("border-width")} * 2) solid transparent;
    outline-offset: calc(${tv("border-width")} * 2);
    transition: outline-color ${tv("motion-fast")} ${tv("motion-ease")};
  }
  .st-seg.sel .st-fill {
    outline-color: var(--vi-color-selected, ${tv("color-light")});
  }
  .st-seg.on .st-fill {
    box-shadow: 0 0 calc(var(--_sh) * 0.7) color-mix(in srgb, var(--_c1) 45%, transparent);
  }
  .st-move {
    position: absolute;
    inset: 0;
    opacity: 0;
    background: var(--_c1);
    transition: opacity ${tv("motion-base")} ${tv("motion-ease")};
  }
  .st-seg.on .st-move {
    opacity: var(--_lvl);
  }
  /* Jednotlivé LED: tmavé mezery mezi body přes barvu. */
  .look-leds .st-fill::after {
    content: "";
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at center, transparent 0 34%, ${tv("color-strip-gap")} 62%) 50% 50% / calc(var(--_sh) * 0.62) 100% repeat-x;
  }
  /* Pohyb: pás dvakrát delší než úsek, posun o polovinu = plynulá smyčka. */
  .fx-rainbow .st-move,
  .fx-wave .st-move,
  .fx-run .st-move,
  .fx-fire .st-move {
    right: auto;
    width: 200%;
    animation: vi-strip-run var(--_t) linear infinite;
  }
  .fx-rainbow .st-move {
    background: linear-gradient(90deg, hsl(0 95% 58%), hsl(60 95% 55%), hsl(120 85% 50%), hsl(180 90% 52%), hsl(240 95% 65%), hsl(300 95% 60%), hsl(0 95% 58%)) 0 0 / 50% 100% repeat-x;
  }
  .fx-wave .st-move {
    background: linear-gradient(90deg, var(--_c1), color-mix(in srgb, var(--_c2) 55%, transparent), var(--_c3), var(--_c1)) 0 0 / 50% 100% repeat-x;
  }
  .fx-run .st-move {
    background: linear-gradient(90deg, color-mix(in srgb, var(--_c2) 22%, transparent) 0 40%, var(--_c1) 78%, color-mix(in srgb, var(--_c2) 22%, transparent) 84%) 0 0 / 50% 100% repeat-x;
  }
  .fx-fire .st-move {
    background: linear-gradient(90deg, hsl(8 95% 45%), hsl(32 100% 55%), hsl(14 95% 48%), hsl(44 100% 60%), hsl(8 95% 45%)) 0 0 / 50% 100% repeat-x;
  }
  .fx-breathe .st-move {
    animation: vi-strip-breathe var(--_t) ease-in-out infinite alternate;
  }
  .fx-twinkle .st-move {
    background: radial-gradient(circle at 12% 50%, var(--_c1) 0 3%, transparent 7%), radial-gradient(circle at 38% 50%, var(--_c2) 0 3%, transparent 7%), radial-gradient(circle at 63% 50%, var(--_c1) 0 3%, transparent 7%), radial-gradient(circle at 88% 50%, var(--_c3) 0 3%, transparent 7%), color-mix(in srgb, var(--_c1) 38%, transparent);
    animation: vi-strip-breathe calc(var(--_t) / 2) ease-in-out infinite alternate;
  }
  .st-seg.rev .st-move {
    animation-direction: reverse;
  }
  .fx-breathe.rev .st-move,
  .fx-twinkle.rev .st-move {
    animation-direction: alternate;
  }
  .st-seg.still .st-move {
    animation-play-state: paused;
  }
  @keyframes vi-strip-run {
    from {
      transform: translateX(-50%);
    }
    to {
      transform: translateX(0);
    }
  }
  @keyframes vi-strip-breathe {
    from {
      opacity: calc(var(--_lvl) * 0.3);
    }
    to {
      opacity: var(--_lvl);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .st-move {
      animation: none !important;
    }
  }
`;
