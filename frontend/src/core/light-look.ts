// Jak svítí kreslená ikona: jas podle žárovky a (volitelně) její skutečná barva.
// Výchozí barva světla je token --vi-color-lamp (teplá bílá); probarvení ji nahradí barvou z HA.
import type { HassEntity } from "./types";

export interface LightLook {
  /** Barva světla (CSS); undefined = výchozí teplá bílá z tokenu. */
  color?: string;
  /** Intenzita 0–1 podle jasu (vypnuté nebo bez jasu = 1). */
  level: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Teplota bílé v kelvinech → RGB (přibližný vzorec T. Hellanda, 1000–40000 K). */
export function kelvinToRgb(kelvin: number): [number, number, number] {
  const t = clamp(kelvin, 1000, 40000) / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [r, g, b].map((x) => Math.round(clamp(x, 0, 255))) as [number, number, number];
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

export function lightLook(st: HassEntity | undefined, tint: boolean): LightLook {
  if (!st || st.state !== "on") return { level: 1 };
  const a = st.attributes ?? {};
  const b = num(a.brightness);
  // Nejnižší jas jen jako slabý nádech (3 %); stínidlo zůstane lehce prosvícené, aby ikona nevypadala vypnutá.
  const level = b === undefined ? 1 : clamp(b / 255, 0.03, 1);
  if (!tint) return { level };
  const rgb = a.rgb_color;
  if (Array.isArray(rgb) && rgb.length >= 3 && rgb.every((x) => typeof x === "number")) {
    return { level, color: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})` };
  }
  const hs = a.hs_color;
  if (Array.isArray(hs) && hs.length >= 2 && hs.every((x) => typeof x === "number")) {
    return { level, color: `hsl(${hs[0]}, ${hs[1]}%, ${100 - hs[1] / 2}%)` };
  }
  const k = num(a.color_temp_kelvin) ?? (num(a.color_temp) ? 1e6 / (a.color_temp as number) : undefined);
  if (k) {
    const [r, g, bl] = kelvinToRgb(k);
    return { level, color: `rgb(${r}, ${g}, ${bl})` };
  }
  return { level };
}
