// Sdílený díl: animace podle stavu entity (22. 11. 2026).
// Pravidlo: když entita (nebo entita prvku) splní podmínku, prvek dostane animaci, rychlost a barvu.
// Platí první splněné pravidlo shora; žádné splněné = bez animace podle stavu.
// Použití: záře kolem karty (aura.rules), přepínač zapnutí (switch_rules), předvolby (animation_rules).
import type { HomeAssistant } from "./types";
import { readValue, type ValueKind } from "./value-source";

export type RuleOp = "eq" | "ne" | "gt" | "ge" | "lt" | "le";
export const RULE_OPS: readonly RuleOp[] = ["eq", "ne", "gt", "ge", "lt", "le"];

/** Animace (stejné jako u záře kolem karty) a „static“ = trvale rozsvíceno bez animace. */
// "off" = pravidlo nic nerozsvítí (koment 399): výjimka nad jiným pravidlem, např. roleta zavřená → bez animace, i když prší.
export const RULE_ANIMATIONS = ["static", "pulse", "breathe", "blink", "strobe", "double", "triple", "flicker", "heartbeat", "off"] as const;

export interface AnimRule {
  /** Entita podmínky; bez ní entita prvku (karty, předvolby). */
  entity?: string;
  /**
   * Co se porovnává: „state“ = stav entity, nebo hodnota (brightness, color_temp, percentage…).
   * Bez volby: u předvolby posuvníku či ovladače jejich hodnota, jinak stav (22. 11. 2026).
   */
  attribute?: string;
  op?: RuleOp;
  /** Hodnota k porovnání (stav „on“, číslo 22.5, text „heat“…). */
  value?: string;
  animation?: string;
  /** Délka jednoho cyklu (100 ms – 30 s), např. „1s“, „400ms“. */
  speed?: string;
  /** Barva záře (CSS barva); bez ní barva stavu. */
  color?: string;
  /** Šířka záře (px, 0–60). */
  size?: string;
  /** Intenzita záře v procentech (0–100). */
  intensity?: number;
}

/** Šířka záře omezená na 0–60 px; neplatná = undefined (výchozí). */
export function ruleSize(v: string | undefined): string | undefined {
  const m = /^(\d+(?:\.\d+)?)(px)?$/.exec((v ?? "").trim());
  return m ? `${Math.min(60, +m[1])}px` : undefined;
}

/** Intenzita 0–100 % jako průhlednost 0–1; bez hodnoty undefined. */
export function ruleOpacity(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n / 100)) : undefined;
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};

/**
 * Je podmínka pravidla splněná? Čísla se porovnávají číselně, jinak text. tol = tolerance rovnosti
 * (polovina kroku hodnoty: HA vrací např. teplotu barvy 2899 K místo nastavených 2900 K).
 */
export function ruleMatches(rule: AnimRule, state: string | undefined, tol = 0): boolean {
  if (state === undefined) return false;
  const op = rule.op ?? "eq";
  const want = (rule.value ?? "on").trim();
  const a = num(state);
  const b = num(want);
  const same = a !== undefined && b !== undefined ? Math.abs(a - b) <= tol + 1e-9 : state === want;
  if (op === "eq") return same;
  if (op === "ne") return !same;
  if (a === undefined || b === undefined) return false;
  return op === "gt" ? a > b : op === "ge" ? a >= b : op === "lt" ? a < b : a <= b;
}

/**
 * První splněné pravidlo (nebo undefined). Chybné pravidlo se přeskočí, nikdy nevyhodí výjimku.
 * fallbackKind: co prvek ovládá (předvolba posuvníku / ovladače) – porovná se jeho hodnota;
 * „auto“ = výchozí hodnota entity; bez něj stav.
 */
export function pickRule(
  rules: unknown,
  hass: HomeAssistant | undefined,
  fallbackEntity?: string,
  fallbackKind?: ValueKind | "auto",
): AnimRule | undefined {
  if (!Array.isArray(rules)) return undefined;
  for (const r of rules as AnimRule[]) {
    if (!r || typeof r !== "object") continue;
    const id = r.entity || fallbackEntity;
    const attr = r.attribute ?? (r.entity ? "state" : (fallbackKind ?? "state"));
    if (attr === "state") {
      if (ruleMatches(r, id ? hass?.states?.[id]?.state : undefined)) return r;
      continue;
    }
    const v = readValue(hass, id, attr === "auto" ? undefined : (attr as ValueKind));
    if (v && ruleMatches(r, String(v.value), v.step / 2)) return r;
  }
  return undefined;
}

/** Délka animace omezená na 100 ms – 30 s; neplatná = 2 s. */
export function ruleSpeed(v: string | undefined): string {
  const m = /^(\d+(?:\.\d+)?)(ms|s)?$/.exec((v ?? "").trim());
  if (!m) return "2s";
  const ms = m[2] === "ms" ? +m[1] : +m[1] * 1000;
  return `${Math.min(30000, Math.max(100, ms))}ms`;
}

/** Třída a proměnné pro prvek s animací podle stavu (CSS .ranim v core/card-styles.ts). */
export function ruleStyle(rule: AnimRule | undefined): { cls: string; style: string } {
  if (!rule || rule.animation === "off") return { cls: "", style: "" };
  const anim = rule.animation && rule.animation !== "static" ? rule.animation : "none";
  const color = rule.color && /^[#a-z0-9(),.%\s-]+$/i.test(rule.color) ? `--_ra-color: ${rule.color};` : "";
  const size = ruleSize(rule.size);
  const op = ruleOpacity(rule.intensity);
  return {
    cls: "ranim",
    style: `--_ra: ${anim}; --_ra-speed: ${ruleSpeed(rule.speed)}; ${color}${size ? ` --_ra-size: ${size};` : ""}${op !== undefined ? ` --_ra-opacity: ${op};` : ""}`,
  };
}
