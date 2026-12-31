// Stavová lišta, výřez kamery a spodní lišta telefonu (koment O366). Aplikace HA kreslí stránku i pod ně a velikost
// posílá v proměnných HA; samotné env() v aplikaci může být 0. Jediné místo, kde se env(safe-area-…) smí psát.

import { unsafeCSS, type CSSResult } from "lit";

export type SafeSide = "top" | "right" | "bottom" | "left";

/** Okraj do CSS, uvnitř calc() nebo max(). */
export const safeArea = (side: SafeSide): CSSResult => unsafeCSS(`var(--safe-area-inset-${side}, env(safe-area-inset-${side}, 0px))`);

/** Okraje v px pro výpočty velikosti. Mimo HA (bez jeho proměnných) nuly. */
export function safeInsets(): Record<SafeSide, number> {
  const cs = getComputedStyle(document.documentElement);
  const px = (s: SafeSide): number => Math.max(0, parseFloat(cs.getPropertyValue(`--safe-area-inset-${s}`)) || 0);
  return { top: px("top"), right: px("right"), bottom: px("bottom"), left: px("left") };
}
