// Tok energie po kabelu při nabíjení (karta Auto, koment 626). Cesty obkreslené podle fotek auta od Vi:
// 3D obrázek auto-nabijeni.webp (960 × 354) a vrstva shora-charge.webp v pohledu shora; směr k autu.
import { cssVar, TOKEN_DEFAULTS } from "../tokens/tokens";

export const CABLE_3D =
  "M958 292.5 C935 295 912 295.5 894 291 C877 285.5 869 277 861.5 265 C852 248 847 232 844 213 C842 192 840.5 178 835.5 165 C830.5 150 825 143.5 819 137.5 C813 131.5 806 127.5 797 123";
export const CABLE_TOP = "M1009 756 C1005 740 1005 726 1006 712 C1008 695 1014 680 1017 667 C1021 648 1021 632 1020.5 615 L1020 596";

/**
 * Průhledný obrázek stejné velikosti jako 3D auto s běžícím tokem. Je to obrázek (ne SVG v kartě), aby šel
 * položit i do vložené Obrázkové karty jako vrstva; proto se barva z tokenu dosazuje hodnotou.
 */
export function cableImage(el: Element): string {
  const color = getComputedStyle(el).getPropertyValue(cssVar("status-ok")).trim() || TOKEN_DEFAULTS["status-ok"];
  const line = (width: number, extra: string) => `<path d="${CABLE_3D}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="354" viewBox="0 0 960 354">` +
    `<style>.f{stroke-dasharray:12 18;animation:f .9s linear infinite}@keyframes f{to{stroke-dashoffset:-30}}` +
    `@media (prefers-reduced-motion:reduce){.f{animation:none}}</style>` +
    line(9, 'class="f" opacity=".3"') +
    line(4, 'class="f"') +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
