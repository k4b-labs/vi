// Úsporný režim (Low mode): vypíná drahé efekty, ne styl (docs/DESIGN.md, kapitola Výkon).
//
// Karty nepoužívají rozostření ani animaci přímo, ale přes tři odvozené tokeny:
//   --vi-glass-backdrop  backdrop-filter skla      (plný režim: rozostření, úsporný: none)
//   --vi-glass-underlay  podklad pod přechodem skla (plný režim: průhledný, úsporný: „malované sklo“)
//   --vi-glow-animation  animace záře              (plný režim: rotace odstínu, úsporný: none)
//   --vi-glow-filter     rozmazání záře            (plný režim: blur, úsporný: none)
//   --vi-glow-image      obraz záře                (úsporný: měkký radiální přechod, vypadá jako rozmazaná záře)
// (Na Tab S2 způsobovala rozmazaná záře i stojící problikávání a polovinu zátěže.)
// Barvy povrchu, okraje, stíny, zaoblení i akcenty zůstávají stejné, takže paleta platí dál.
//
// Celé HA: atribut data-vi-perf="low" na <html>; pravidlo je ve stylu motoru tokenů
// a proměnné se dědí do všech Shadow DOM.
// Jednotlivý prvek uvnitř Shadow DOM (porovnání v testu výkonu): pravidlo stylu dokumentu
// tam nedosáhne, proto prvek použije LOW_MODE_HOST_CSS ve svých vlastních stylech.
import { unsafeCSS } from "lit";

export const LOW_MODE_DECLARATIONS = `
  --vi-glass-backdrop: none !important;
  --vi-glass-underlay: color-mix(in srgb, var(--vi-color-accent-2, #ff4fa3) 8%, var(--vi-color-low-base, rgba(22, 25, 36, 0.9))) !important;
  --vi-glow-animation: none !important;
  --vi-glow-aura-animation: none !important;
  --vi-anim-play: paused !important;
  --vi-glow-filter: none !important;
  --vi-glow-image: radial-gradient(
    circle closest-side,
    var(--vi-color-accent-2, #ff4fa3) 0%,
    color-mix(in srgb, var(--vi-color-accent-3, #ffb43a) 75%, transparent) 40%,
    color-mix(in srgb, var(--vi-color-accent-1, #35c6ff) 30%, transparent) 70%,
    transparent 100%
  ) !important;
  --vi-glow-spread: 0px !important;
`;

/** Pro styl dokumentu (motor tokenů). */
export const LOW_MODE_CSS = `html:root[data-vi-perf="low"] {${LOW_MODE_DECLARATIONS}}`;

/** Pro styly prvku se Shadow DOM, který si úsporný režim přepíná sám atributem. */
export const LOW_MODE_HOST_CSS = unsafeCSS(`:host([data-vi-perf="low"]) {${LOW_MODE_DECLARATIONS}}`);
