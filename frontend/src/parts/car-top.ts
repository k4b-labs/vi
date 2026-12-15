// Auto shora (karta Auto, návrh 44 bod 1): otevřené dveře, okna, kufr, kapota a střecha červeně, tlaky
// pneumatik v rozích. Kam čidlo patří, určí pole `pos`, jinak odhad z názvu (cs i en).
import { css, html, nothing, svg, type TemplateResult } from "lit";
import { viAsset } from "../core/assets";
import { stateText, tv } from "../tokens/tokens";
import { CABLE_TOP } from "./car-cable";

export type CarPos = "fl" | "fr" | "rl" | "rr" | "wfl" | "wfr" | "wrl" | "wrr" | "trunk" | "hood" | "roof";
export const CAR_POS: CarPos[] = ["fl", "fr", "rl", "rr", "wfl", "wfr", "wrl", "wrr", "trunk", "hood", "roof"];
export type Corner = "fl" | "fr" | "rl" | "rr";

const strip = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[._-]+/g, " ");

/** Roh auta z názvu („Přední levá“, „front_left“, „rl“). */
export function guessCorner(name: string): Corner | undefined {
  const s = ` ${strip(name)} `;
  const short = / (fl|fr|rl|rr|lf|rf|lr) /.exec(s)?.[1];
  if (short) return ({ fl: "fl", lf: "fl", fr: "fr", rf: "fr", rl: "rl", lr: "rl", rr: "rr" } as Record<string, Corner>)[short];
  const rear = /zadn|rear| back|hinten/.test(s);
  const right = /prav|right|passenger|spolujez|rechts/.test(s);
  const front = /predn|front|vorn|driver|ridic/.test(s);
  const left = /lev|left|driver|ridic|links/.test(s);
  if (!rear && !front) return undefined;
  return `${rear ? "r" : "f"}${right && !left ? "r" : "l"}` as Corner;
}

/** Místo otevření z názvu a druhu čidla. */
export function guessPos(name: string, deviceClass?: string): CarPos | undefined {
  const s = strip(name);
  if (/kufr|trunk|boot|tailgate|liftgate|heck/.test(s)) return "trunk";
  if (/kapot|hood|bonnet|frunk/.test(s)) return "hood";
  if (/strech|stresn|sunroof|roof/.test(s)) return "roof";
  const corner = guessCorner(name);
  const window = deviceClass === "window" || /okn|window|fenster/.test(s);
  if (corner) return window ? (`w${corner}` as CarPos) : corner;
  // „Přední dveře“ bez strany = levé, „Zadní okno“ = vlevo vzadu.
  return undefined;
}

// Fotky auta shora (custom_components/vi/frontend/auto, vyrobené scripts/auto-foto.mjs): souřadnice
// v původním obrázku 1344 × 756, přídí doleva (spodní strana = levá). Otevřený díl = vrstva přes zavřené
// auto (u dveří a kapoty se zavřené auto v rámečku dílu skryje), okna a střecha jen červená plocha.
const BOX = { x: 182, y: 50, w: 982, h: 706 };
type Part = "fl" | "fr" | "rl" | "rr" | "hood" | "trunk";
const PARTS: Record<Part, string> = {
  fl: "484,494 740,494 731,560 731,722 610,722 484,582",
  rl: "740,494 968,494 968,582 900,582 900,722 731,722 731,560",
  fr: "484,264 740,264 731,198 731,36 610,36 484,176",
  rr: "740,264 968,264 968,176 900,176 900,36 731,36 731,198",
  hood: "184,190 452,190 452,215 420,300 420,455 452,545 452,570 184,570",
  trunk: "930,245 1162,245 1162,508 930,508",
};
const WINDOWS: Partial<Record<CarPos, [number, number, number, number]>> = {
  wfl: [570, 500, 170, 44],
  wrl: [765, 500, 170, 44],
  wfr: [570, 214, 170, 44],
  wrr: [765, 214, 170, 44],
  roof: [640, 295, 330, 170],
};
const TIRES: Record<Corner, [number, number, string]> = { fr: [200, 120, "start"], fl: [200, 660, "start"], rr: [1150, 120, "end"], rl: [1150, 660, "end"] };

let seq = 0;

export function renderCarTop(o: { open: Set<CarPos>; tires: { corner: Corner; text: string; low: boolean }[]; charging?: boolean; flow?: boolean; label: string }): TemplateResult {
  const parts = (Object.keys(PARTS) as Part[]).filter((p) => o.open.has(p));
  const id = `car-top-${(seq = (seq + 1) % 1e6)}`;
  const img = (name: string) => viAsset(`auto/${name}.webp`);
  const image = (name: string, mask?: string) => svg`<image href=${img(name)} x=${BOX.x} y=${BOX.y} width=${BOX.w} height=${BOX.h} mask=${mask ?? nothing} preserveAspectRatio="none"></image>`;
  return html`<svg class="car-top" viewBox="${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}" role="img" aria-label=${o.label}>
    <defs>
      <mask id="${id}-base" maskUnits="userSpaceOnUse" x=${BOX.x} y=${BOX.y} width=${BOX.w} height=${BOX.h}>
        <rect x=${BOX.x} y=${BOX.y} width=${BOX.w} height=${BOX.h} fill="white"></rect>
        ${parts.filter((p) => p !== "trunk").map((p) => svg`<polygon points=${PARTS[p]} fill="black"></polygon>`)}
      </mask>
      ${parts.map((p) => svg`<mask id="${id}-${p}" maskUnits="userSpaceOnUse" x=${BOX.x} y=${BOX.y} width=${BOX.w} height=${BOX.h} style="mask-type: alpha">${image(`shora-${p}`)}</mask>`)}
    </defs>
    ${image("shora", `url(#${id}-base)`)}
    ${parts.map((p) => svg`${image(`shora-${p}`)}<g mask="url(#${id}-${p})"><polygon class="open" points=${PARTS[p]}></polygon></g>`)}
    ${(Object.keys(WINDOWS) as CarPos[]).filter((p) => o.open.has(p)).map((p) => svg`<rect class="open" x=${WINDOWS[p]![0]} y=${WINDOWS[p]![1]} width=${WINDOWS[p]![2]} height=${WINDOWS[p]![3]} rx="16"></rect>`)}
    ${o.charging ? image("shora-charge") : nothing}
    ${o.charging && o.flow ? svg`<path class="cable" d=${CABLE_TOP}></path>` : nothing}
    ${o.tires.map((t) => svg`<text x=${TIRES[t.corner][0]} y=${TIRES[t.corner][1]} text-anchor=${TIRES[t.corner][2]} class=${t.low ? "low" : ""}>${t.text}</text>`)}
  </svg>`;
}

export const carTopStyles = css`
  .car-top {
    width: 100%;
    max-height: 220px;
    display: block;
    margin-top: ${tv("space-section")};
  }
  .car-top .open {
    fill: ${tv("status-crit")};
    opacity: 0.45;
    animation: car-blink 1.6s ease-in-out infinite;
  }
  .car-top .cable {
    fill: none;
    stroke: ${tv("status-ok")};
    stroke-width: 7;
    stroke-linecap: round;
    stroke-dasharray: 14 20;
    animation: car-flow 0.9s linear infinite;
  }
  @keyframes car-flow {
    to {
      stroke-dashoffset: -34;
    }
  }
  .car-top text {
    fill: ${tv("color-text")};
    font-size: 44px;
  }
  .car-top text.low {
    fill: ${stateText("status-warn")};
    font-weight: 700;
  }
  @keyframes car-blink {
    50% {
      opacity: 0.12;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .car-top .open,
    .car-top .cable {
      animation: none;
    }
  }
`;
