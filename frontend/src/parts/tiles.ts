// Dlaždice v panelu (sdílený díl, 3. 12. 2026): vznikly u karty Scény a skripty, převzala je karta Bazén
// (zařízení). Jen přesunuté CSS, vzhled Scén se nemění (CLAUDE.md bod 8).
import { css } from "lit";
import { tv } from "../tokens/tokens";

export const tileStyles = css`
  /* Vzhled Vi (komentáře 323, 324): dlaždice leží v panelu jako předvolby karty Režim, bez vlastních
     barevných obrysů. Vybraná (aktivní) má pozadí vybrané položky (Vzhled → Barvy), zapnutá nebo běžící
     svítí ikonou v barvě stavu. Bez pozadí vybrané položky (.nohl) zůstane vybraná tučně s ikonou v barvě. */
  .sgrid {
    margin-top: ${tv("space-gap")};
    padding: ${tv("space-panel")};
    gap: ${tv("space-panel-gap")};
    border-radius: ${tv("radius-panel")};
    background: ${tv("color-panel")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
  }
  .sgrid.nohead {
    margin-top: 0;
  }
  /* Dlaždice: sloupce podle šířky karty (nejméně 76 px, na úzké kartě 64 px). */
  .g-tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
  }
  @container (max-width: 299px) {
    .g-tiles {
      grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
    }
  }
  @container (min-width: 560px) {
    .g-tiles {
      grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
    }
  }
  .g-chips,
  .g-icons {
    display: flex;
    flex-wrap: wrap;
  }
  .stile,
  .schip,
  .sicon {
    position: relative;
    border: 0;
    background: transparent;
    color: ${tv("color-text")};
    font: inherit;
    cursor: pointer;
    transition:
      background-color ${tv("motion-base")} ${tv("motion-ease")},
      color ${tv("motion-base")} ${tv("motion-ease")};
  }
  .stile {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: ${tv("space-status-top")};
    min-width: 0;
    min-height: calc(${tv("size-touch")} * 1.7);
    padding: ${tv("space-preset-y")} ${tv("space-panel-gap")};
    border-radius: ${tv("radius-preset")};
  }
  .schip {
    display: inline-flex;
    align-items: center;
    gap: ${tv("space-panel-gap")};
    min-height: ${tv("size-touch")};
    max-width: 100%;
    padding: 0 ${tv("space-preset-x")};
    border-radius: ${tv("radius-preset")};
  }
  .sicon {
    display: grid;
    place-items: center;
    width: ${tv("size-touch")};
    height: ${tv("size-touch")};
    padding: 0;
    border-radius: ${tv("radius-preset")};
  }
  .sic {
    flex: none;
    --vi-icon-size: ${tv("size-button-icon")};
    color: ${tv("color-text-muted")};
    transition: color ${tv("motion-base")} ${tv("motion-ease")};
  }
  .sn {
    max-width: 100%;
    overflow: hidden;
    font-size: ${tv("font-size-small")};
    font-weight: ${tv("font-weight-label")};
    line-height: 1.25;
    text-align: center;
    overflow-wrap: normal;
    word-break: normal;
    hyphens: manual;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
  .schip .sn {
    display: block;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: ${tv("font-size-body")};
  }
  .ss {
    max-width: 100%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: ${tv("font-size-small")};
    color: ${tv("color-text-muted")};
  }
  /* Zapnutá entita nebo běžící skript: ikona plnou barvou textu, bez záře a bez barvy stavu (#445,
     #477). Barevná jen u dlaždice s barvou zvolenou uživatelem (.tinted). */
  .on .sic,
  .fl-ok .sic {
    color: ${tv("color-text")};
  }
  .on.tinted .sic,
  .fl-ok.tinted .sic {
    color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
  }
  /* Vybraná (aktivní scéna): pozadí vybrané položky, tmavý text; ikona ztmavenou barvou dlaždice. */
  .card:not(.nohl) .sel {
    background: var(--vi-color-selected, ${tv("color-light")});
    color: var(--vi-color-on-selected, ${tv("color-on-light")});
  }
  /* Ikona na bílé dlaždici: barvou textu, jako ikona vybrané předvolby Režimu (komentář 338). Barevná je
     jen u dlaždice s vlastní barvou (ztmavená, aby byla čitelná). */
  /* --_selfg spočítá dlaždice (parts-styles); na samotné ikoně jsou proměnné světlé a tmavé prohozené. */
  .card:not(.nohl) .sel .sic,
  .card:not(.nohl) .sel .ss {
    color: var(--_selfg);
    filter: none;
  }
  .card:not(.nohl) .sel.tinted .sic {
    color: color-mix(in srgb, var(--_tint) 42%, var(--_selfg));
  }
  .card.nohl .sel .sic {
    color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
  }
  .sel .sn {
    font-weight: ${tv("font-weight-title")};
  }
  .fl-err .sic {
    color: ${tv("status-error-text")};
  }
  .unavailable {
    opacity: ${tv("opacity-unavail")};
    cursor: default;
  }
  .stile:focus-visible,
  .schip:focus-visible,
  .sicon:focus-visible,
  .titles:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
`;
