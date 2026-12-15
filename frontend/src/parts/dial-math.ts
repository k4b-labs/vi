// Geometrie kruhového ovladače (převzato z reference: viewBox 200 × 168, oblouk 200°).
// Oblouk může být i 270°: mezera dole je pak užší. Délku oblouku nastaví useArc()
// před kreslením a před výpočtem z bodu (vše probíhá synchronně, ovladače se nepletou).
export const R = 78;
export const CX = 100;
export const CY = 100;
export let A0 = 170;
export let SWEEP = 200;

/** Nastaví délku oblouku (200° nebo 270°) pro následující výpočty. */
export function useArc(deg: number | undefined): void {
  SWEEP = deg === 270 ? 270 : 200;
  A0 = 90 + (360 - SWEEP) / 2;
}
export const DISC_R = 52;

/**
 * Poloměr právě kresleného oblouku a měřítko jeho ozdob (čárky, čísla, tečky). Hlavní oblouk má R a 1;
 * druhý oblouk vlastní menší pásmo (24. 11. 2026: oblouky se nesmí překrývat). Nastaví useRadius()
 * před kreslením, vše probíhá synchronně.
 */
export let RR = 78;
export let KD = 1;
export function useRadius(r = 78, k = 1): void {
  RR = r;
  KD = k;
}
/** Klepnutí blíž ke středu než tato hodnota (v jednotkách viewBoxu) ovladač nemění. */
export const DEAD_R = 56;

/** Popisek hodnoty na stupnici (celé číslo, jinak jedno desetinné místo). */
export const scaleLabel = (v: number): string => (Math.abs(v) >= 100 || Number.isInteger(v) ? String(Math.round(v)) : v.toFixed(1));

export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

/** Zaokrouhlí na krok a omezí na rozsah (bez chyb desetinných čísel). */
export function snap(v: number, min: number, max: number, step: number): number {
  const s = step > 0 ? step : 1;
  const dec = (String(s).split(".")[1] || "").length;
  return clamp(+(Math.round((v - min) / s) * s + min).toFixed(dec), min, max);
}

export function pol(angleDeg: number, r = RR): [number, number] {
  const a = (angleDeg * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
}

/** Cesta oblouku od začátku po podíl t (0–1). */
export function arcPath(t: number): string {
  const tt = clamp(t, 0.0005, 1);
  const [x0, y0] = pol(A0);
  const [x1, y1] = pol(A0 + SWEEP * tt);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${RR} ${RR} 0 ${SWEEP * tt > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/** Cesta oblouku mezi dvěma podíly (rozsah od–do termostatu). */
export function arcBetween(t0: number, t1: number): string {
  const a = clamp(Math.min(t0, t1), 0, 1);
  const b = clamp(Math.max(t0, t1), a + 0.0005, 1);
  const [x0, y0] = pol(A0 + SWEEP * a);
  const [x1, y1] = pol(A0 + SWEEP * b);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${RR} ${RR} 0 ${SWEEP * (b - a) > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/** Úhel knoflíku pro podíl t. */
export const angleOf = (t: number): number => A0 + SWEEP * clamp(t, 0, 1);

/**
 * Podíl t (0–1) z bodu vůči středu (v jednotkách viewBoxu).
 * Mezera dole se přiřadí bližšímu konci oblouku.
 */
export function tFromPoint(dx: number, dy: number): number {
  let a = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (a < 0) a += 360;
  if (a < A0) a += 360;
  if (a > A0 + SWEEP) a = a < A0 + SWEEP + (360 - SWEEP) / 2 ? A0 + SWEEP : A0;
  return (a - A0) / SWEEP;
}

export interface NumRange {
  min: number;
  max: number;
  step: number;
}

export const tOf = (v: number, r: NumRange): number => clamp((v - r.min) / (r.max - r.min || 1), 0, 1);
export const valueOf = (t: number, r: NumRange): number => snap(r.min + t * (r.max - r.min), r.min, r.max, r.step);
