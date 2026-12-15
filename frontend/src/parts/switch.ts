// Sdílený díl: přepínač zapnutí (tlačítko nebo posuvný přepínač). (22. 11. 2026)
// Styl (switch-style): vi, raised (vystouplý), sunken (zapuštěný), ring-sunken (zapuštěný
// prstenec), glow (tmavé tlačítko se svítící ikonou), onoff (nápis ON/OFF).
// Druh (switch-kind): button (tlačítko), slide (palec jezdí). Tvar (switch-shape): circle,
// rounded, square, pill. Stínování je ze sdíleného dílu bevel.ts (světlo zleva shora).
import { html, svg, type TemplateResult } from "lit";
import { bevelBox, bevelDefs, powerGlyph, raisedShape, roundRect, type BevelKind, type Box } from "./bevel";
import type { SwitchLook } from "../tokens/control-looks";

export interface SwitchTexts {
  on: string;
  off: string;
}

/** Třídy přepínače: světlo v drážce (glow-off / glow-when-on / glow-always) a jeho animace. */
export const switchClasses = (l: SwitchLook): string => `glow-${l.glow} anim-${l.anim}`;

/** Přepínač je širší než kulaté tlačítko (posuvný nebo pilulka). */
export const switchWide = (l: SwitchLook): boolean => l.kind === "slide" || l.shape === "pill";

/** Poloměr rohů podle tvaru a výšky (kruh a pilulka mají plně kulaté konce). */
const corner = (shape: string, h: number) => (shape === "square" ? h * 0.1 : shape === "rounded" ? h * 0.27 : h / 2);

/** Druh stínování; „press“ je vypnutý vystouplý a zapnutý zapuštěný (tlačítko se zamáčkne). */
const bevelKind = (style: string, on: boolean): BevelKind | undefined =>
  style === "press" ? (on ? "sunken" : "raised") : style === "raised" || style === "sunken" || style === "ring-sunken" ? style : undefined;

/** Obsah přepínače (SVG); styl Vi u tlačítka kreslí karta ikonou (vrací undefined). */
export function switchFace(l: SwitchLook, on: boolean, tx: SwitchTexts): TemplateResult | undefined {
  if (l.kind === "slide") return slide(l, on, tx);
  if (l.style === "vi") return undefined;
  const wide = l.shape === "pill";
  const W = wide ? 72 : 48;
  const H = wide ? 44 : 48;
  const b: Box = { x: 1, y: 1, w: W - 2, h: H - 2, rx: corner(l.shape, H - 2) };
  const cx = W / 2;
  const cy = H / 2;
  const kind = bevelKind(l.style, on);
  let body;
  if (kind) body = svg`${bevelBox(kind, b, "sb", true, l.glow !== "off")}${powerGlyph(cx, cy, kind === "ring-sunken" ? 6 : 7.5)}`;
  else if (l.style === "glow") body = svg`<path class="sw-dark" d=${roundRect(b.x, b.y, b.w, b.h, b.rx)}></path>${powerGlyph(cx, cy, 8.5)}`;
  else
    body = svg`<path class="sw-rim" d=${roundRect(b.x + 2.5, b.y + 2.5, b.w - 5, b.h - 5, Math.max(0, b.rx - 2.5))}></path>
      <text class="sw-text" x=${cx} y=${cy + 4.5}>${on ? tx.on : tx.off}</text>`;
  return html`<svg class="sw st-${l.style}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${body}</svg>`;
}

/** Posuvný přepínač: dráha a palec, zapnuto vpravo. */
function slide(l: SwitchLook, on: boolean, tx: SwitchTexts): TemplateResult {
  const W = 76;
  const H = 44;
  const track: Box = { x: 1, y: 1, w: W - 2, h: H - 2, rx: corner(l.shape, H - 2) };
  const t = 34;
  const ty = (H - t) / 2;
  const tx0 = ty;
  const shift = W - 2 * ty - t;
  const thumbD = roundRect(tx0, ty, t, t, corner(l.shape, t));
  const cx = tx0 + t / 2;
  const cy = H / 2;
  const kind = bevelKind(l.style, on);
  const glyph = powerGlyph(cx, cy, 6.5);
  let trackSvg;
  let thumb;
  if (kind) {
    // Vystouplý: plochá deska; zapuštěný: drážka. Palec je vždy vystouplý s ikonou napájení.
    trackSvg =
      kind === "raised"
        ? svg`<path class="bv-plate" d=${roundRect(track.x, track.y, track.w, track.h, track.rx)}></path>`
        : bevelBox(kind, track, "st", true, l.glow !== "off");
    thumb = svg`${bevelDefs("sth", t / 2)}${raisedShape(thumbD, t / 2, "sth")}${glyph}`;
  } else if (l.style === "glow") {
    trackSvg = svg`<path class="sw-dark" d=${roundRect(track.x, track.y, track.w, track.h, track.rx)}></path>`;
    thumb = svg`<path class="sw-knob-dark" d=${thumbD}></path>${glyph}`;
  } else if (l.style === "onoff") {
    trackSvg = svg`<path class="sw-track" d=${roundRect(track.x, track.y, track.w, track.h, track.rx)}></path>
      <text class="sw-text" x=${on ? W * 0.3 : W * 0.7} y=${cy + 4}>${on ? tx.on : tx.off}</text>`;
    thumb = svg`<path class="sw-thumb" d=${thumbD}></path>`;
  } else {
    trackSvg = svg`<path class="sw-track" d=${roundRect(track.x, track.y, track.w, track.h, track.rx)}></path>`;
    thumb = svg`<path class="sw-thumb" d=${thumbD}></path>`;
  }
  return html`<svg class="sw slide st-${l.style}" viewBox="0 0 ${W} ${H}" aria-hidden="true">
    ${trackSvg}
    <g class="sw-move" style="transform: translateX(${on ? shift : 0}px)">${thumb}</g>
  </svg>`;
}

export interface PowerSwitchOptions {
  look: SwitchLook;
  on: boolean;
  label: string;
  texts: SwitchTexts;
  onTap: () => void;
  disabled?: boolean;
  /** Další třídy (např. velikost v řádku). */
  cls?: string;
}

/**
 * Celé tlačítko přepínače podle galerie přepínačů (návrh 20, s3 a s4): druh, tvar, styl i záře
 * z tokenů jako u Topení a Entit. Styl Vi kreslí ikonu napájení. Třída `vsw` = řádkový přepínač.
 */
export function renderPowerSwitch(o: PowerSwitchOptions): TemplateResult {
  const face = switchFace(o.look, o.on, o.texts);
  const k = `rbtn power vsw ${face ? "bev" : ""} ${switchWide(o.look) ? "wide" : ""} shape-${o.look.shape} ${switchClasses(o.look)} ${o.on ? "on" : ""} ${o.cls ?? ""}`;
  return html`<button type="button" class=${k} role="switch" aria-checked=${o.on ? "true" : "false"} aria-label=${o.label} ?disabled=${!!o.disabled}
    @click=${(e: Event) => {
      e.stopPropagation();
      o.onTap();
    }}>${face ?? html`<vi-icon .icon=${"mdi:power"}></vi-icon>`}</button>`;
}
