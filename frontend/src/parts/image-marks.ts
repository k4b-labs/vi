// Prvky na obrázku (Obrázková karta a schémata Energie, Bazénu): podmínka zobrazení, přichytávání a barva
// světla. Čisté funkce (návrh 42).

/** Kdy je prvek vidět; bez objektu vždy. */
export interface MarkVisible {
  by?: "state" | "value";
  /** Entita podmínky; prázdné = entita prvku. */
  entity?: string;
  /** Stav (i víc, oddělené čárkou); prázdné = zapnuto, otevřeno, hraje nebo > 0. */
  state?: string;
  above?: number;
  below?: number;
}

/** Je stav „aktivní“ (nebo jeden z chtěných)? */
export function stateMatches(state: string, wanted?: string): boolean {
  const list = String(wanted ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  if (list.length) return list.includes(state);
  return ["on", "open", "playing", "home"].includes(state) || Number(state) > 0;
}

/**
 * Má se prvek ukázat? `state` = stav entity (undefined = prvek bez entity, rozhodne `active`),
 * `num` = hodnota pro porovnání.
 */
export function markShown(v: MarkVisible | undefined, state: string | undefined, num: number, active: boolean): boolean {
  if (!v || typeof v !== "object") return true;
  if (state === "unavailable" || state === "unknown") return false;
  if (v.by === "value") {
    const above = typeof v.above === "number" ? v.above : undefined;
    const below = typeof v.below === "number" ? v.below : undefined;
    if (above === undefined && below === undefined) return true;
    if (!Number.isFinite(num)) return false;
    return (above === undefined || num > above) && (below === undefined || num < below);
  }
  return state === undefined ? active : stateMatches(state, v.state);
}

/** Nejbližší cíl přichycení do vzdálenosti `lim`. */
export function snapValue(v: number, targets: number[], lim: number): number | undefined {
  let best: number | undefined;
  for (const t of targets) if (Math.abs(t - v) <= lim && (best === undefined || Math.abs(t - v) < Math.abs(best - v))) best = t;
  return best;
}

/** Barva záře světla: barva světla, jinak teplota bílé, jinak teplá žlutá. */
export function lightRgb(attr: Record<string, unknown> | undefined): [number, number, number] {
  const rgb = attr?.rgb_color;
  if (Array.isArray(rgb) && rgb.length >= 3 && rgb.slice(0, 3).every((x) => Number.isFinite(Number(x)))) return [Number(rgb[0]), Number(rgb[1]), Number(rgb[2])];
  const k = Number(attr?.color_temp_kelvin);
  if (k > 0) {
    // Teplá (2000 K) až studená (6500 K) bílá.
    const t = Math.min(1, Math.max(0, (k - 2000) / 4500));
    return [Math.round(255 - 40 * t), Math.round(165 + 70 * t), Math.round(80 + 175 * t)];
  }
  return [255, 200, 110];
}
