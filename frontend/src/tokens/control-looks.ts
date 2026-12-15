// Styly posuvníků, kruhového ovladače a knoflíků v jeho středu (22. 11. 2026).
// Galerie vybírá styl (slider-style, dial-style, disc-style); tvar, výplň a další volby zůstávají
// a dolaďují se v úpravách (editor/control-settings.ts).
import type { TokenName, TokenValues } from "./tokens";

export type ControlPart = "slider" | "dial" | "disc" | "switch";

/** Tokeny, které patří k části (výběr vzhledu je smaže a nastaví podle vzoru). */
export const PART_TOKENS: Record<ControlPart, TokenName[]> = {
  slider: [
    "slider-style",
    "slider-fill",
    "slider-thumb",
    "slider-ticks",
    "slider-label",
    "slider-segments",
    "slider-glow",
    "slider-glass",
    "slider-numbers",
    "slider-value",
    "slider-length",
    "size-slider",
    "radius-slider",
    "size-thumb",
    "radius-thumb",
    "color-thumb",
    "color-track",
    "color-tick",
    "size-tick",
    "shadow-thumb",
  ],
  dial: ["dial-style", "dial-fill", "dial-fill-color", "dial-cap", "dial-knob", "dial-scale", "dial-bands", "dial-segments", "dial-glow", "dial-ends", "dial-numbers", "dial-arc", "size-dial-stroke"],
  disc: [
    "disc-style",
    "disc-fill",
    "disc-ring",
    "disc-scale",
    "disc-pointer",
    "disc-font",
    "disc-unit",
    "disc-caption",
    "disc-relief",
    "shadow-disc",
    "font-size-value",
  ],
  switch: ["switch-style", "switch-kind", "switch-shape", "switch-glow", "switch-glow-color", "switch-animation", "switch-speed"],
};

export interface ControlLook {
  id: string;
  tokens: TokenValues;
}

/**
 * Styly (22. 11. 2026): skutečně jiné provedení, stejné pro posuvník i kruhový ovladač.
 * Tvar (tloušťka, zaoblení, palec, výplň) je běžná volba v úpravách, ne styl.
 */
export const STYLE_IDS = [
  "vi",
  "ruler",
  "radio",
  "gauge",
  "segments",
  "dots",
  // Podle předloh (22. 11. 2026):
  "fine",
  "numbers",
  "duo",
  "bars",
  "neumorph",
  "metal",
] as const;
export const KNOB_IDS = [
  "white",
  "radio",
  "metal",
  "display",
  // Podle předloh (22. 11. 2026):
  "brushed",
  "bezel",
  "raised",
  "sunken",
  "ring-sunken",
  "studio",
  "gold",
  "neumorph",
  // 24. 11. 2026 (karta Audio): broušený hliník s ryskou.
  "alu",
  "none",
] as const;

export const SLIDER_LOOKS: ControlLook[] = STYLE_IDS.map((id) => ({ id, tokens: id === "vi" ? {} : { "slider-style": id } }));
export const DIAL_LOOKS: ControlLook[] = STYLE_IDS.map((id) => ({ id, tokens: id === "vi" ? {} : { "dial-style": id } }));
export const DISC_LOOKS: ControlLook[] = KNOB_IDS.map((id) => ({ id, tokens: id === "white" ? {} : { "disc-style": id } }));

/** Přepínač zapnutí (22. 11. 2026): Vi a vystouplý/zapuštěný kruh či prstenec s ikonou napájení. */
export const SWITCH_IDS = ["vi", "raised", "sunken", "press", "ring-sunken", "glow", "onoff"] as const;
export const SWITCH_LOOKS: ControlLook[] = SWITCH_IDS.map((id) => ({ id, tokens: id === "vi" ? {} : { "switch-style": id } }));

export const LOOKS: Record<ControlPart, ControlLook[]> = { slider: SLIDER_LOOKS, dial: DIAL_LOOKS, disc: DISC_LOOKS, switch: SWITCH_LOOKS };

/** Tokeny po výběru vzhledu: tokeny části smazané, vzoru nastavené. */
export function applyLook(style: Record<string, string> | undefined, part: ControlPart, look: ControlLook): Record<string, string> {
  const next = { ...(style ?? {}) };
  delete next[STYLE_TOKEN[part]];
  return { ...next, ...(look.tokens as Record<string, string>) };
}

/** Který vzhled odpovídá tokenům části (jen tokeny z vlastního nastavení); undefined = upravený. */
export function activeLook(style: Record<string, string> | undefined, part: ControlPart): string | undefined {
  const key = STYLE_TOKEN[part];
  const v = style?.[key];
  return LOOKS[part].find((l) => (l.tokens as Record<string, string>)[key] === v)?.id;
}

/** Token stylu části (galerie vybírá jen styl, ostatní volby zůstávají). */
export const STYLE_TOKEN: Record<ControlPart, TokenName> = { slider: "slider-style", dial: "dial-style", disc: "disc-style", switch: "switch-style" };

/** Volby vzhledu, které karta předá posuvníku a ovladači (čte je z tokenů karty). */
export interface SliderLook {
  style: string;
  fill: string;
  thumb: string;
  ticks: string;
  label: string;
  segments: number;
  glass: boolean;
  numbers: boolean;
  value: boolean;
}
export interface DialLook {
  style: string;
  fill: string;
  cap: string;
  knob: string;
  scale: string;
  /** Barevná pásma (výplň „bands“): [do podílu 0–1, barva]. */
  bands: [number, string][];
  segments: number;
  ends: boolean;
  numbers: boolean;
  /** Délka oblouku ve stupních (200 nebo 270). */
  arc: number;
  /** Tloušťka oblouku (jednotky kresby). */
  stroke: number;
  disc: { style: string; fill: string; scale: number; pointer: string; mono: boolean; unit: boolean; caption: boolean; relief: boolean };
}

/** Přepínač zapnutí: styl, druh (tlačítko / posuvný) a tvar. */
export interface SwitchLook {
  style: string;
  kind: string;
  shape: string;
  /** Světlo v drážce zapuštěného prstence: off, when-on (jen zapnuto), always. */
  glow: string;
  /** Animace světla: static, pulse, breathe, blink. */
  anim: string;
}
export function switchLook(v: (n: TokenName) => string): SwitchLook {
  return { style: v("switch-style"), kind: v("switch-kind"), shape: v("switch-shape"), glow: v("switch-glow"), anim: v("switch-animation") };
}

export function sliderLook(v: (n: TokenName) => string): SliderLook {
  return {
    style: v("slider-style"),
    fill: v("slider-fill"),
    thumb: v("slider-thumb"),
    ticks: v("slider-ticks"),
    label: v("slider-label"),
    segments: Math.round(parseFloat(v("slider-segments")) || 0),
    glass: v("slider-glass") === "on",
    numbers: v("slider-numbers") !== "hide",
    value: v("slider-value") !== "hide",
  };
}

/** „50:#3fcf7a,70:#ffd23a,100:#ff4f4f“ → [[0.5, barva], [0.7, barva], [1, barva]] (seřazeno, neplatné vynechá). */
export function parseBands(s: string | undefined): [number, string][] {
  const out: [number, string][] = [];
  for (const part of String(s ?? "").split(/,(?![^(]*\))/)) {
    const m = /^\s*(\d+(?:\.\d+)?)\s*:\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\)|[a-z]+)\s*$/i.exec(part);
    if (m) out.push([Math.min(1, Math.max(0, Number(m[1]) / 100)), m[2]]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/** Barva pásma pro podíl t (0–1). */
export function bandColor(bands: [number, string][], t: number): string | undefined {
  return (bands.find(([to]) => t <= to + 1e-9) ?? bands[bands.length - 1])?.[1];
}

export function dialLook(v: (n: TokenName) => string): DialLook {
  return {
    style: v("dial-style"),
    fill: v("dial-fill"),
    cap: v("dial-cap"),
    knob: v("dial-knob"),
    scale: v("dial-scale"),
    bands: parseBands(v("dial-bands")),
    segments: Math.round(parseFloat(v("dial-segments")) || 0),
    ends: v("dial-ends") !== "hide",
    numbers: v("dial-numbers") !== "hide",
    arc: v("dial-arc") === "270" ? 270 : 200,
    stroke: parseFloat(v("size-dial-stroke")) || 30,
    disc: {
      style: v("disc-style"),
      fill: v("disc-fill"),
      scale: Math.min(1.1, Math.max(0.6, parseFloat(v("disc-scale")) || 1)),
      pointer: v("disc-pointer"),
      mono: v("disc-font") === "mono",
      unit: v("disc-unit") !== "hide",
      caption: v("disc-caption") !== "hide",
      relief: v("disc-relief") === "on",
    },
  };
}
