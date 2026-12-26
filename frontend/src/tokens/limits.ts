// Rozsahy hodnot tokenů (DESIGN.md, „Rozsahy hodnot tokenů“; schválil 21. 11. 2026).
// Ruční úprava nesmí kartu rozbít, ale drobné prvky jsou dovolené.
// Hodnota mimo rozsah se posune na nejbližší mez; nesmyslná hodnota se zahodí.
import type { TokenName } from "./tokens";

export type Limit =
  | { kind: "px"; min: number; max: number }
  | { kind: "num"; min: number; max: number }
  | { kind: "pct"; min: number; max: number }
  | { kind: "time"; min: number; max: number } // v ms
  | { kind: "color" }
  | { kind: "enum"; values: string[] }
  | { kind: "free" };

const px = (min: number, max: number): Limit => ({ kind: "px", min, max });

/** Přesné rozsahy podle názvu tokenu. */
const EXACT: Partial<Record<TokenName, Limit>> = {
  "size-slider": px(4, 72),
  "size-thumb": px(6, 32),
  "size-tile": px(20, 120),
  "size-tile-compact": px(20, 120),
  "size-tile-minimal": px(20, 120),
  "size-tile-small": px(28, 80),
  "size-button": px(24, 64),
  "size-touch": px(44, 72),
  "size-icon": px(12, 48),
  "size-button-icon": px(12, 40),
  "size-end-icon": px(10, 32),
  "size-dial-max": px(120, 400),
  "size-dial-stroke": { kind: "num", min: 4, max: 44 },
  "size-dialog-max": px(260, 600),
  "size-preset-row": px(24, 64),
  "size-dot": px(4, 16),
  "size-dot-glow": px(0, 24),
  "size-tick": px(2, 10),
  "font-size-title": px(12, 40),
  "font-size-title-small": px(11, 36),
  "font-size-title-large": px(12, 48),
  "font-size-body": px(10, 24),
  "font-size-status": px(10, 24),
  "font-size-small": px(9, 18),
  "font-size-caption": px(9, 18),
  "font-size-value": px(16, 64),
  "font-size-value-off": px(12, 48),
  "font-size-unit": px(9, 32),
  "border-width": px(0, 4),
  "focus-width": px(1, 4),
  "focus-offset": px(0, 6),
  "page-bg-dim": { kind: "num", min: 0, max: 0.8 },
  "glass-mode": { kind: "enum", values: ["solid", "glass"] },
  "glass-blur": px(0, 40),
  "glass-saturate": { kind: "pct", min: 100, max: 200 },
  "opacity-unavail": { kind: "num", min: 0.2, max: 1 },
  "glow-opacity": { kind: "num", min: 0, max: 1 },
  "glow-corner-opacity": { kind: "num", min: 0, max: 1 },
  "font-weight-title": { kind: "num", min: 300, max: 900 },
  "font-weight-label": { kind: "num", min: 300, max: 900 },
  "font-weight-number": { kind: "num", min: 300, max: 900 },
  "font-weight-caption": { kind: "num", min: 300, max: 900 },
  "motion-glow-duration": { kind: "time", min: 4000, max: 60000 },
  "glow-aura-size": px(0, 60),
  "glow-aura-opacity": { kind: "num", min: 0, max: 1 },
  "glow-aura-animation": { kind: "enum", values: ["none",  "pulse",  "breathe",  "blink",  "strobe",  "double",  "triple",  "flicker",  "heartbeat"] },
  "glow-aura-speed": { kind: "time", min: 100, max: 30000 },
  "icon-tile-border": px(0, 4),
  "icon-scale": { kind: "num", min: 0.4, max: 1 },
  "icon-light-strength": { kind: "num", min: 0, max: 1.5 },
  "icon-style": { kind: "enum", values: ["vi", "classic"] },
  "icon-tint": { kind: "enum", values: ["off", "on"] },
  "icon-visible": { kind: "enum", values: ["on", "off"] },
  "dot-visible": { kind: "enum", values: ["block", "none"] },
  "icon-animation": { kind: "enum", values: ["running", "paused"] },
  "confirm-sensitive": { kind: "enum", values: ["card", "always"] },
  "motion-haptic": { kind: "enum", values: ["off", "on"] },
  "ha-theme": { kind: "enum", values: ["off", "on"] },
  "slider-style": { kind: "enum", values: ["vi", "ruler", "radio", "gauge", "segments", "dots", "fine", "numbers", "duo", "bars", "neumorph", "metal"] },
  "dial-style": { kind: "enum", values: ["vi", "ruler", "radio", "gauge", "segments", "dots", "fine", "numbers", "duo", "bars", "neumorph", "metal"] },
  "disc-style": {
    kind: "enum",
    values: ["white", "radio", "metal", "display", "brushed", "bezel", "raised", "sunken", "ring-sunken", "studio", "gold", "neumorph", "alu", "none"],
  },
  "slider-fill": { kind: "enum", values: ["solid", "gradient", "rainbow", "thermo"] },
  "slider-thumb": { kind: "enum", values: ["bar", "circle", "pill", "ring", "none"] },
  "slider-ticks": { kind: "enum", values: ["dot", "line", "none"] },
  "slider-label": { kind: "enum", values: ["above", "inside", "hidden"] },
  "slider-segments": { kind: "num", min: 0, max: 24 },
  "slider-glow": { kind: "num", min: 0, max: 1 },
  "slider-glass": { kind: "enum", values: ["off", "on"] },
  "switch-scale": { kind: "num", min: 0.6, max: 2 },
  "graph-line-width": { kind: "num", min: 0.5, max: 25 },
  "graph-fill-opacity": { kind: "num", min: 0, max: 1 },
  "graph-color": { kind: "color" },
  "graph-height": px(24, 240),
  "graph-axis-size": px(3, 25),
  "graph-stats-size": px(6, 25),
  "radius-button-from": { kind: "enum", values: ["icon", "card", "custom"] },
  "dial-fill": { kind: "enum", values: ["gradient", "solid", "rainbow", "thermo", "custom", "bands"] },
  "dial-fill-color": { kind: "color" },
  "dial-marker-color": { kind: "color" },
  "dial-cap": { kind: "enum", values: ["round", "butt"] },
  "dial-knob": { kind: "enum", values: ["circle", "ring", "dot", "line", "none"] },
  "dial-scale": { kind: "enum", values: ["none", "ticks", "hifi", "rays"] },
  "dial-bands": { kind: "free" },
  "dial-segments": { kind: "num", min: 0, max: 40 },
  "dial-glow": { kind: "num", min: 0, max: 1 },
  "dial-ends": { kind: "enum", values: ["show", "hide"] },
  "dial-numbers": { kind: "enum", values: ["show", "hide"] },
  "dial-arc": { kind: "enum", values: ["200", "270"] },
  "slider-length": px(80, 400),
  "slider-numbers": { kind: "enum", values: ["show", "hide"] },
  "slider-value": { kind: "enum", values: ["show", "hide"] },
  "switch-style": { kind: "enum", values: ["vi", "raised", "sunken", "press", "ring-sunken", "glow", "onoff"] },
  "switch-kind": { kind: "enum", values: ["button", "slide"] },
  "switch-glow": { kind: "enum", values: ["off", "when-on", "always"] },
  "switch-glow-color": { kind: "color" },
  "switch-animation": { kind: "enum", values: ["static", "pulse", "breathe", "blink"] },
  "switch-speed": { kind: "time", min: 300, max: 10000 },
  "switch-shape": { kind: "enum", values: ["circle", "rounded", "square", "pill"] },
  "disc-fill": { kind: "enum", values: ["light", "glass", "dark", "accent", "value", "none"] },
  "disc-ring": px(0, 8),
  "disc-scale": { kind: "num", min: 0.6, max: 1.1 },
  "disc-pointer": { kind: "enum", values: ["auto", "triangle", "dot", "line", "outer", "dimple", "led", "redline", "none"] },
  "disc-font": { kind: "enum", values: ["normal", "mono"] },
  "disc-unit": { kind: "enum", values: ["show", "hide"] },
  "disc-caption": { kind: "enum", values: ["show", "hide"] },
  "disc-relief": { kind: "enum", values: ["off", "on"] },
};

export function limitFor(name: TokenName): Limit {
  const exact = EXACT[name];
  if (exact) return exact;
  if (name.startsWith("radius-")) return px(0, 48);
  if (name.startsWith("space-")) return px(0, 48);
  if (name.startsWith("motion-") && name !== "motion-ease") return { kind: "time", min: 0, max: 2000 };
  if (name.startsWith("color-") || name.startsWith("status-") || name === "glow-aura-color") return { kind: "color" };
  return { kind: "free" };
}

export interface ClampResult {
  value: string;
  /** Hodnota byla posunuta na mez (pro upozornění v editoru). */
  adjusted?: { from: string; min: string; max: string };
}

const fmt = (n: number) => String(Math.round(n * 1000) / 1000);

function isColor(v: string): boolean {
  if (typeof CSS !== "undefined" && typeof CSS.supports === "function") return CSS.supports("color", v);
  return /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(.*\)|[a-z]+)$/i.test(v);
}

/**
 * Ověří hodnotu tokenu a případně ji posune do rozsahu.
 * Vrátí undefined, když hodnota nedává smysl (zahodí se a platí hodnota z vyšší vrstvy).
 */
export function clampToken(name: TokenName, raw: string, limit?: Limit): ClampResult | undefined {
  const v = raw.trim();
  if (!v) return undefined;
  const lim = limit ?? limitFor(name);
  switch (lim.kind) {
    case "free":
      return { value: v };
    case "color":
      return isColor(v) ? { value: v } : undefined;
    case "enum":
      return lim.values.includes(v) ? { value: v } : undefined;
    case "px":
    case "num":
    case "pct": {
      const unit = lim.kind === "px" ? "px" : lim.kind === "pct" ? "%" : "";
      // px a % lze psát i bez jednotky („24“ = 24 px); jiné jednotky se nepřijmou.
      const pattern = lim.kind === "px" ? /^(-?\d+(?:\.\d+)?)(?:px)?$/ : lim.kind === "pct" ? /^(-?\d+(?:\.\d+)?)%?$/ : /^(-?\d+(?:\.\d+)?)$/;
      const m = pattern.exec(v);
      if (!m) return undefined;
      const n = +m[1];
      const c = Math.min(lim.max, Math.max(lim.min, n));
      const value = `${fmt(c)}${unit}`;
      return c === n
        ? { value }
        : { value, adjusted: { from: v, min: `${fmt(lim.min)}${unit}`, max: `${fmt(lim.max)}${unit}` } };
    }
    case "time": {
      const m = /^(\d+(?:\.\d+)?)(ms|s)$/.exec(v);
      if (!m) return undefined;
      const ms = m[2] === "s" ? +m[1] * 1000 : +m[1];
      const c = Math.min(lim.max, Math.max(lim.min, ms));
      const value = c >= 1000 && c % 1000 === 0 ? `${c / 1000}s` : `${fmt(c)}ms`;
      return c === ms
        ? { value }
        : { value, adjusted: { from: v, min: `${fmt(lim.min)}ms`, max: `${fmt(lim.max)}ms` } };
    }
  }
}
