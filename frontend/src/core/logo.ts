// Logo Vi (27. 11. 2026): křivky z logo-shapes.ts, bez písem a obrázků (karty nesmí nic stahovat).
// Soubory pro HA, Marketplace a GitHub vyrábí scripts/brand.mjs (docs/brand, custom_components/vi/brand).
import { html, type TemplateResult } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { viLogoSvg, VI_ASPECT, VI_DARK } from "./logo-shapes";

let n = 0;

/** Značka Vi (záhlaví Nastavení Vi, karta „Vi“ ve výběru karet): logo pro tmavé sklo. */
export const viMark = (size: number): TemplateResult => {
  const id = `vimark${n++}`;
  return html`<span style="display:inline-flex;width:${size}px;height:${size}px;align-items:center" aria-hidden="true"
    >${unsafeSVG(viLogoSvg(VI_DARK, id, `width="${size}" height="${Math.round(size / VI_ASPECT)}"`))}</span
  >`;
};
