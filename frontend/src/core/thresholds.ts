// Sdílený díl: Barvy podle hodnoty (prahy, 24. 11. 2026). Seznam prahů „od hodnoty → barva“
// (jakákoli barva včetně rgba) a volitelně animace. Platí poslední práh, kterého hodnota dosáhla;
// u textového stavu (binární senzor) práh se stejným textem („on“, „off“).
//   thresholds:
//     - { value: 19, color: "#35c6ff" }
//     - { value: 24, color: "#ff4f4f", animation: pulse }
export interface Threshold {
  value: number | string;
  color?: string;
  animation?: string;
  speed?: string;
}

// Barva: kód, rgb(), hsl(), název, nebo token Vi s výchozí hodnotou (var(--vi-status-warn, #ffb43a); karta Baterie).
const COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%/]+\)|hsla?\([\d\s.,%deg/]+\)|[a-z]+|var\(--vi-[a-z0-9-]+(,\s*#[0-9a-f]{3,8})?\))$/i;

/** Prahy z konfigurace: jen platné, číselné seřazené vzestupně. */
export function cleanThresholds(list: unknown): Threshold[] {
  if (!Array.isArray(list)) return [];
  return (list as Threshold[])
    .filter((t) => t && typeof t === "object" && (typeof t.value === "number" || (typeof t.value === "string" && t.value.trim() !== "")))
    .map((t) => ({ ...t, color: typeof t.color === "string" && COLOR.test(t.color.trim()) ? t.color.trim() : undefined }))
    .sort((a, b) => (typeof a.value === "number" && typeof b.value === "number" ? a.value - b.value : 0));
}

/** Práh pro hodnotu (číslo nebo text stavu). */
export function thresholdFor(list: Threshold[], value: number | string | undefined): Threshold | undefined {
  if (value === undefined) return undefined;
  const n = typeof value === "number" ? value : Number(value);
  if (typeof value === "string" && !Number.isFinite(n)) return list.find((t) => String(t.value) === value);
  let hit: Threshold | undefined;
  for (const t of list) {
    const tv = typeof t.value === "number" ? t.value : Number(t.value);
    if (Number.isFinite(tv) && n >= tv) hit = t;
  }
  return hit ?? list.find((t) => typeof t.value === "number");
}
