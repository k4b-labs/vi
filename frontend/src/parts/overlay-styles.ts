// Sdílený díl: prvky položené přes obraz (Kamera, Fotorámeček) – průsvitný štítek s textem, kulaté
// tlačítko a náhled obrázku místo ikony v malých podobách.
import { css, unsafeCSS } from "lit";
import { tv } from "../tokens/tokens";

/** `.ovcap` = štítek s textem přes obraz, `.ovb` = kulaté tlačítko přes obraz. */
export const overlayStyles = css`
  .ovcap {
    box-sizing: border-box;
    padding: 2px ${tv("space-gap-small")};
    border-radius: ${tv("radius-tile-small")};
    background: color-mix(in srgb, ${tv("color-surface-base")} 70%, transparent);
    color: ${tv("color-text")};
    font-size: ${tv("font-size-small")};
    font-weight: ${tv("font-weight-label")};
    line-height: 1.4;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    pointer-events: none;
  }
  .ovb {
    display: grid;
    place-items: center;
    width: ${tv("size-touch")};
    height: ${tv("size-touch")};
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: color-mix(in srgb, ${tv("color-surface-base")} 62%, transparent);
    color: ${tv("color-text")};
    cursor: pointer;
  }
`;

/** Náhled obrázku místo ikony (zjednodušená a minimalistická podoba bez ovládání). */
export const thumbStyles = css`
  /* Minimalistická podoba nemá ovládání: název a náhled uprostřed dlaždice (koment 571). */
  .card.min .mtop,
  .card.min .mrow {
    justify-content: center;
  }
  .card.min .mslider:empty {
    display: none;
  }
  /* Náhled vyplní dlaždici. */
  .tile-image {
    object-fit: cover;
  }
`;

/**
 * Přepínače na obraze (`presets_place: overlay`, atribut `data-pp` na kartě): průsvitné čipy přes spodek obrazu,
 * jen když jsou hned pod ním. `image` = třída obalu obrazu v kartě.
 */
export function presetsOnImageStyles(image: string) {
  const at = unsafeCSS(`:host([data-pp]) .controls:has(> .${image}) + .body.controls`);
  return css`
    ${at} {
      position: relative;
      z-index: 1;
      margin-top: calc(-1 * (${tv("size-touch")} + 2 * ${tv("space-gap-small")} + var(--_pp-gap, ${tv("space-gap-small")}) + var(--_pp-up, 0px)));
      margin-bottom: var(--_pp-up, 0px);
      pointer-events: none;
    }
    ${at} .presets {
      flex-wrap: nowrap;
      overflow-x: auto;
      justify-content: flex-start;
      padding: ${tv("space-gap-small")};
      border: 0;
      background: transparent;
      gap: ${tv("space-gap-small")};
      scrollbar-width: none;
    }
    ${at} .preset {
      flex: 0 0 auto;
      min-height: ${tv("size-touch")};
      pointer-events: auto;
      border-radius: ${tv("radius-row")};
      background: color-mix(in srgb, ${tv("color-surface-base")} 62%, transparent);
    }
    /* Zapnutý přepínač na obraze je bílý jako pod obrazem (jinak tmavý text na tmavém). */
    ${at} .presets.onbg .preset.on {
      background: var(--vi-color-selected, ${tv("color-light")});
    }
  `;
}
