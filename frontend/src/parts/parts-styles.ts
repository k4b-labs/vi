// Styly sdílených dílů (hlavička, kruhový ovladač, posuvník, předvolby) podle referenční karty.
// Jen tokeny přes tv(); animují se jen transform, opacity a registrované barvy (DESIGN.md, Animace).
import { css } from "lit";
import { tv } from "../tokens/tokens";

/** Tlačítka režimů (renderModes) a posuvné zvýraznění; samostatně pro prvky s vlastním Shadow DOM (časová osa kamery). */
export const modesStyles = css`
  /* Řada režimů (parts/modes.ts). */
  /* Režimy se zalamují do více řad, žádný text přes sebe (24. 11. 2026). */
  .modes {
    /* Odstup od části nad řadou (ovladač, tlačítka − / +): nesmí se dotýkat (24. 11. 2026). */
    margin-top: ${tv("space-section")};
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(calc(${tv("size-touch")} * 2.1), 1fr));
    gap: ${tv("space-panel-gap")};
    padding: ${tv("space-panel")};
    border-radius: ${tv("radius-panel")};
    background: ${tv("color-panel")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
  }
  /* Animace tlačítek (24. 11. 2026): zvýraznění vybraného tlačítka sklouzne na nové,
     tlačítko se při stisku krátce zmáčkne. Bez JS nebo do prvního umístění platí obyčejné pozadí. */
  .modes.anim,
  .lt-seg.anim {
    position: relative;
  }
  .mode-ind {
    position: absolute;
    left: 0;
    top: 0;
    width: 0;
    height: 0;
    border-radius: ${tv("radius-preset")};
    /* Vybraný režim: pozadí vybrané položky (bílé, jde změnit i vypnout; návrh 24, bod 5). */
    background: var(--vi-color-selected, ${tv("color-light")});
    pointer-events: none;
    transition:
      transform ${tv("motion-base")} ${tv("motion-ease")},
      width ${tv("motion-base")} ${tv("motion-ease")},
      height ${tv("motion-base")} ${tv("motion-ease")};
  }
  .lt-seg .mode-ind {
    border-radius: ${tv("radius-row")};
    background: var(--vi-color-selected, ${tv("color-light")});
  }
  .mode-ind.jump {
    transition: none;
  }
  .modes.anim.placed .mode.active,
  .lt-seg.anim.placed button.on {
    background: transparent;
  }
  .modes.anim .mode,
  .lt-seg.anim button {
    position: relative;
    transition:
      transform ${tv("motion-fast")} ${tv("motion-ease")},
      color ${tv("motion-base")} ${tv("motion-ease")};
  }
  .modes.anim .mode:active:not(:disabled),
  .lt-seg.anim button:active {
    transform: scale(0.95);
  }
  @media (prefers-reduced-motion: reduce) {
    .mode-ind,
    .modes.anim .mode,
    .lt-seg.anim button {
      transition: none;
    }
    .modes.anim .mode:active:not(:disabled),
    .lt-seg.anim button:active {
      transform: none;
    }
  }
  /* Šířka Auto: tlačítka v každé řadě si rozdělí celou šířku. */
  .modes.fill {
    display: flex;
    flex-wrap: wrap;
  }
  /* Za sebou: řada jen tak široká jako tlačítka (27. 11. 2026). */
  .modes.inline {
    display: flex;
    flex-wrap: wrap;
    width: fit-content;
    max-width: 100%;
    box-sizing: border-box;
  }
  .modes.inline .mode {
    flex: 0 1 auto;
    padding-inline: ${tv("space-row")};
  }
  .modes.fill .mode {
    flex: 1 1 calc(${tv("size-touch")} * 2.1);
  }
  .mode {
    min-width: 0;
    min-height: ${tv("size-touch")};
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: ${tv("space-panel")};
    padding: 0 ${tv("space-panel")};
    border: 0;
    border-radius: ${tv("radius-preset")};
    background: transparent;
    color: ${tv("color-text-muted")};
    font: inherit;
    font-size: ${tv("font-size-small")};
    cursor: pointer;
    text-align: center;
    line-height: 1.15;
  }
  /* Dlouhý název režimu na dva řádky, pak tři tečky. */
  .mode span {
    min-width: 0;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    /* Slova se nedělí uprostřed („Automatick-y“); dlouhé slovo rozdělí jen pravidla dělení jazyka. */
    overflow-wrap: break-word;
    hyphens: auto;
    -webkit-hyphens: auto;
  }
  /* Jazyky s delšími povely (Déverrouiller, Відкрити): užší okraje, ať se slovo na úzké kartě nerozdělí. */
  .modes.modes:not(.inline):lang(fr) .mode,
  .modes.modes:not(.inline):lang(uk) .mode {
    gap: calc(${tv("space-panel")} * 0.2);
    padding-inline: 0;
  }
  .mode vi-icon {
    flex: none;
    --vi-icon-size: ${tv("size-button-icon")};
  }
  /* Animace podle stavu u tlačítka režimu (připomínka 183). */
  .mode.ranim {
    position: relative;
  }
  /* Skupina jen ukazuje stav (připomínka 184): bez stisku a bez ukazatele ruky. */
  .modes.ro .mode {
    cursor: default;
  }
  .modes.anim.ro .mode:active:not(:disabled) {
    transform: none;
  }
  /* Bliknutí po klepnutí (Rolety, komenty 377–382): pozadí vybrané položky na chvíli, pak zmizí. */
  /* Ikona Vi: barvy se spočítají na tlačítku (--_fbg, --_ffg) a ikona je převezme bez odkazu sama na sebe,
     jinak by se kov ikony nakreslil barvou pozadí a na bílém zmizel (komenty 391, 397). */
  .mode:is([data-flash], [data-hold]) {
    --_fbg: var(--vi-color-selected, ${tv("color-light")});
    --_ffg: var(--vi-color-on-selected, ${tv("color-on-light")});
    animation: vi-mode-flash 1.6s ${tv("motion-ease")};
  }
  /* Během potvrzení nebo zadání kódu zůstane tlačítko zvýrazněné (modes.ts holdButton, koment 421). */
  .mode[data-hold] {
    animation: none;
    background: var(--_fbg);
    color: var(--_ffg);
  }
  .mode:is([data-flash], [data-hold]) vi-icon {
    --vi-color-light: var(--_ffg);
    --vi-color-on-light: var(--_fbg);
    --vi-icon-metal-back: var(--_fbg);
  }
  /* Bílé pozadí svítí po potvrzení chvíli (koment 393), pak pomalu zmizí. */
  @keyframes vi-mode-flash {
    0%,
    70% {
      background: var(--vi-color-selected, ${tv("color-light")});
      color: var(--vi-color-on-selected, ${tv("color-on-light")});
    }
  }
  .mode.active {
    background: var(--vi-color-selected, ${tv("color-light")});
    color: var(--vi-color-on-selected, ${tv("color-on-light")});
    font-weight: ${tv("font-weight-label")};
  }
`;

/** Přepínač voleb Bílá / Barva, Teď / Dnes (.lt-seg); samostatně jako modesStyles. */
export const segmentStyles = css`
  .lt-seg {
    display: inline-flex;
    gap: ${tv("space-status-top")};
    padding: ${tv("space-status-top")};
    border-radius: ${tv("radius-row")};
    background: ${tv("color-panel")};
    margin-top: ${tv("space-gap")};
  }
  /* Šířka Auto: přepínač přes celou šířku, tlačítka napůl / na třetiny. */
  .lt-seg.fill {
    display: flex;
    width: 100%;
    box-sizing: border-box;
  }
  .lt-seg.fill button {
    flex: 1 1 0;
    min-width: 0;
  }
  .lt-seg button {
    min-height: ${tv("size-touch")};
    padding: 0 ${tv("space-preset-x")};
    border: 0;
    border-radius: ${tv("radius-row")};
    background: transparent;
    color: ${tv("color-text-muted")};
    font: inherit;
    font-weight: ${tv("font-weight-label")};
    cursor: pointer;
  }
  .lt-seg button.on {
    background: var(--vi-color-selected, ${tv("color-light")});
    color: var(--vi-color-on-selected, ${tv("color-on-light")});
  }
  /* Malý přepínač v záhlaví (Teď / Dnes u Energie, časová osa kamery): menší než Bílá / Barva u Světla,
     jen tak široký jako text; plocha nepřesahuje tlačítko (návrh 20). */
  .tdtog .lt-seg {
    margin-top: 0;
  }
  .tdtog .lt-seg button {
    position: relative;
    min-height: calc(${tv("size-touch")} * 0.75);
    padding: 0 calc(${tv("space-preset-x")} * 0.7);
    min-width: ${tv("size-touch")};
    font-size: ${tv("font-size-small")};
  }
`;

/** Panel a pás kolotoče (parts/wheel.ts): předvolby, filtr časové osy kamery. */
export const partsWheelStyles = css`
  /* Kolotoč předvoleb (návrh 33, bod 1): stejný jako u Scén a Entit. */
  .pwheel-panel {
    margin-top: ${tv("space-gap")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
    border-radius: ${tv("radius-panel")};
    background: ${tv("color-panel")};
  }
  .pwheel {
    display: grid;
    grid-template-columns: 100%;
    justify-items: center;
    align-items: center;
    overflow: hidden;
    /* Odsazení uvnitř ořezu: animace podle stavu (záře) se nahoře a dole neořízne (koment 474). */
    padding: ${tv("space-panel")} 0;
    touch-action: pan-y;
    user-select: none;
    perspective: calc(${tv("size-touch")} * 14);
    -webkit-mask-image: linear-gradient(90deg, transparent, black ${tv("space-panel")}, black calc(100% - ${tv("space-panel")}), transparent);
    mask-image: linear-gradient(90deg, transparent, black ${tv("space-panel")}, black calc(100% - ${tv("space-panel")}), transparent);
    cursor: grab;
  }
  .pwheel.drag {
    cursor: grabbing;
  }
  .pwheel > * {
    grid-area: 1 / 1;
    will-change: transform, opacity;
    max-width: min(calc(${tv("size-touch")} * 4), 46%);
  }
  /* Položky jako dlaždice Scén (komenty 359–361, 134): šířka podle karty, vlastní pozadí, sousedé u okrajů. */
  .pwheel.wide > * {
    box-sizing: border-box;
    width: clamp(calc(${tv("size-touch")} * 2.6), 36%, calc(${tv("size-touch")} * 3.5));
    max-width: none;
    font-size: ${tv("font-size-body")};
  }
  /* Málo položek: vidět je jen jeden soused na každé straně, dlaždice proto rostou s kartou. */
  .pwheel.wide.few > * {
    width: max(36%, calc(${tv("size-touch")} * 2.6));
  }
  .pwheel.wide > :not(.active) {
    background: color-mix(in srgb, ${tv("color-text")} 8%, transparent);
    color: ${tv("color-text")};
  }
`;

export const partsStyles = css`
  /* ---------- hlavička ---------- */
  .head {
    display: flex;
    align-items: center;
    gap: ${tv("space-gap")};
  }
  /* Ikona a název: klepnutím se otevřou podrobnosti (místo samostatného tlačítka ⋯). */
  .info {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: ${tv("space-gap")};
    border-radius: ${tv("radius-tile")};
  }
  /* Skrytá ikona: název patří k hornímu okraji karty (komenty O271, O277); za jinou částí má odstup. */
  .head.noicon {
    margin-top: calc(${tv("space-status-top")} * -1.5);
  }
  .card > :is(.vals, .legend, .gstats) + .head {
    margin-top: ${tv("space-gap")};
  }
  .info.clickable {
    cursor: pointer;
  }
  .info:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  .tile-ring {
    position: relative;
    flex: none;
    display: grid;
    border-radius: ${tv("radius-tile")};
  }
  .tile {
    position: relative;
    flex: none;
    overflow: hidden;
    width: ${tv("size-tile")};
    height: ${tv("size-tile")};
    border-radius: ${tv("radius-tile")};
    display: grid;
    place-items: center;
    background: ${tv("color-tile")};
    border: ${tv("icon-tile-border")} solid ${tv("color-border")};
  }
  .tile-icon {
    position: relative;
    --vi-icon-size: ${tv("size-icon")};
    color: ${tv("color-text-muted")};
    transition: color ${tv("motion-base")} ${tv("motion-ease")};
  }
  /* Kreslená ikona Vi je větší než klasická a světlo z ní dopadá až ke spodní hraně dlaždice. */
  .tile-icon.drawn {
    /* Podíl z dlaždice (platí i pro menší dlaždici v úzké kartě). */
    --vi-icon-size: calc(${tv("icon-scale")} * 100%);
  }
  .tile-image {
    position: relative;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  /* Záře za ikonou: při zapnutí „vyteče“ z ikony (zvětšení 60 % → 100 %). */
  .glow {
    position: absolute;
    inset: -30%;
    opacity: 0;
    transform: scale(0.6);
    transition:
      opacity ${tv("motion-slow")} ${tv("motion-ease")},
      transform ${tv("motion-slow")} ${tv("motion-ease")};
    background: radial-gradient(circle at 50% 55%, var(--_state), transparent 62%);
  }
  /* Otáčení odstínu bez filtru: pootáčí se vícebarevná vrstva (levné, transform). */
  .glow::after {
    content: "";
    position: absolute;
    inset: 15%;
    border-radius: 50%;
    opacity: 0.55;
    background: conic-gradient(${tv("color-accent-1")}, ${tv("color-accent-2")}, ${tv("color-accent-3")}, ${tv("color-accent-1")});
    /* Maska bere jen průhlednost (black = viditelné), barvu nevykresluje. */
    -webkit-mask: radial-gradient(circle, black 20%, transparent 70%);
    mask: radial-gradient(circle, black 20%, transparent 70%);
    animation: var(--vi-glow-animation, vi-spin ${tv("motion-glow-duration")} linear infinite);
  }
  .card.mono .glow::after {
    display: none;
  }
  .card.on .glow {
    opacity: calc(${tv("glow-opacity")} * var(--vi-glow-level, 1));
    transform: scale(1);
  }
  .card.on .tile-icon {
    color: ${tv("color-light")};
  }
  /* Hlavní ikona podle předvolby (main_icon): svítí podle své entity, ne podle karty. */
  .card .tile.tile-on .glow {
    opacity: calc(${tv("glow-opacity")} * var(--vi-glow-level, 1));
    transform: scale(1);
  }
  .card .tile.tile-on .tile-icon {
    color: ${tv("color-light")};
  }
  .card .tile.tile-off .glow {
    opacity: 0;
    transform: scale(0.6);
  }
  .card .tile.tile-off .tile-icon {
    color: ${tv("color-text-muted")};
  }
  /* Lampa: světlo se „vylije“ z ikony dolů (kužel světla, roztažení shora, jen transform a opacity). */
  .spill {
    position: absolute;
    left: 12%;
    right: 12%;
    top: 46%;
    bottom: -6%;
    clip-path: polygon(32% 0, 68% 0, 100% 100%, 0 100%);
    background: linear-gradient(to bottom, color-mix(in srgb, var(--_state) 85%, ${tv("color-light")}), transparent);
    transform: scaleY(0);
    transform-origin: top;
    opacity: 0;
    transition:
      transform ${tv("motion-slow")} ${tv("motion-ease")},
      opacity ${tv("motion-slow")} ${tv("motion-ease")};
  }
  .tile.tile-on .spill {
    transform: scaleY(1);
    opacity: 0.75;
  }
  /* Ventilátor: ikona se točí, dokud je zapnutý. Úsporný režim otáčení zastaví. */
  .tile.anim-spin.tile-on .tile-icon {
    /* --_spin: rychlost točení podle otáček (karta Ventilátor); bez ní stejné jako dosud. */
    animation: vi-spin var(--_spin, calc(${tv("motion-glow-duration")} / 10)) linear infinite;
    animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
  }
  .tile.anim-pulse.tile-on .glow {
    animation: vi-pulse calc(${tv("motion-slow")} * 3) ease-in-out infinite alternate;
    animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
  }

  /* Ikona před názvem (předvolba se stavem). */
  .preset .pn {
    display: inline-flex;
    align-items: center;
    gap: ${tv("space-panel")};
    min-width: 0;
  }
  .preset .pl {
    --vi-icon-size: var(--_pi-size, ${tv("size-button-icon")});
    color: ${tv("color-text-muted")};
    flex: none;
  }
  /* Předvolba s ikonou (vypínač, scéna…): zapnutá svítí barvou stavu. */
  .preset .pi {
    --vi-icon-size: var(--_pi-size, ${tv("size-button-icon")});
    color: ${tv("color-text-muted")};
    transition: color ${tv("motion-base")} ${tv("motion-ease")};
  }
  .preset.on .pi {
    color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
    filter: drop-shadow(0 0 calc(${tv("size-dot-glow")} / 2) var(--_state));
  }
  .preset.on {
    color: ${tv("color-text")};
    font-weight: ${tv("font-weight-label")};
  }
  @keyframes vi-spin {
    to {
      transform: rotate(360deg);
    }
  }

  .titles {
    flex: 1;
    min-width: 0;
  }
  .title {
    font-size: ${tv("font-size-title")};
    font-weight: ${tv("font-weight-title")};
    line-height: 1.15;
    letter-spacing: -0.01em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .status {
    margin-top: ${tv("space-status-top")};
    display: flex;
    align-items: center;
    gap: ${tv("space-gap-small")};
    flex-wrap: wrap;
    font-size: ${tv("font-size-status")};
    color: ${tv("color-text-muted")};
  }
  .dot {
    display: ${tv("dot-visible")};
    width: ${tv("size-dot")};
    height: ${tv("size-dot")};
    border-radius: 50%;
    background: ${tv("status-off")};
    flex: none;
    transition: background-color ${tv("motion-base")} ${tv("motion-ease")};
  }
  .card.on .dot {
    background: var(--_state);
    box-shadow: 0 0 ${tv("size-dot-glow")} var(--_state);
  }
  .card.unavailable .dot {
    background: ${tv("status-unavail")};
  }
  /* Tečka a stav drží spolu; dlouhý stav se zalomí vedle tečky (24. 11. 2026). */
  .stg {
    display: inline-flex;
    align-items: center;
    gap: ${tv("space-gap-small")};
    min-width: 0;
  }
  .state {
    font-weight: ${tv("font-weight-label")};
  }
  .card.on .state {
    color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
  }
  .sub {
    white-space: nowrap;
  }
  .sub::before {
    content: "·";
    margin-right: ${tv("space-gap-small")};
  }
  .sub.alone::before {
    content: none;
  }

  .btns {
    display: flex;
    gap: ${tv("space-buttons")};
    flex: none;
  }
  /* Tlačítko je vidět 40 px, dotyková plocha má 44 px (průhledný okraj kolem). */
  .rbtn {
    position: relative;
    width: ${tv("size-button")};
    height: ${tv("size-button")};
    padding: 0;
    border-radius: 50%;
    display: grid;
    place-items: center;
    cursor: pointer;
    border: ${tv("border-width")} solid ${tv("color-border")};
    background: ${tv("color-control")};
    color: ${tv("color-text")};
    --vi-icon-size: ${tv("size-button-icon")};
    transition:
      background-color ${tv("motion-base")} ${tv("motion-ease")},
      color ${tv("motion-base")} ${tv("motion-ease")},
      transform ${tv("motion-fast")} ${tv("motion-ease")};
  }
  .rbtn::after {
    content: "";
    position: absolute;
    /* Zvětší dotykovou plochu na size-touch; větší tlačítko ji nezmenšuje. */
    inset: min(0px, calc((${tv("size-touch")} - ${tv("size-button")}) / -2));
  }
  .rbtn:active {
    transform: scale(0.94);
  }
  .rbtn:focus-visible,
  .preset:focus-visible,
  .dial:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  /* Vypínač v záhlaví svítí podle stavu karty; vypínače v řádcích (Entity, renderPowerSwitch = .vsw) podle
     vlastního stavu (komentář 331, koment 690: vypnutý zámek TV u zapnuté TV nesmí být bílý). */
  .card.on .rbtn.power:not(.erbtn):not(.vsw) {
    background: ${tv("color-light")};
    color: ${tv("color-on-light")};
    border-color: ${tv("color-light")};
  }

  /* ---------- tělo: kruhový ovladač + předvolby ---------- */
  .body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
    gap: ${tv("space-gap")};
    margin-top: ${tv("space-gap")};
    align-items: center;
  }
  .body.single {
    grid-template-columns: 1fr;
  }

  .dialwrap {
    position: relative;
    width: 100%;
    max-width: ${tv("size-dial-max")};
    margin: 0 auto;
  }
  .dial {
    display: block;
    width: 100%;
    height: auto;
    /* Svislý pohyb prstu roluje stránku, do strany ovládá (parts/dial.ts DialController). */
    touch-action: pan-y;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    overflow: visible;
  }
  .dial[aria-disabled="true"] {
    cursor: default;
  }
  .stop-1 {
    stop-color: var(--vi-dial-stop-1, ${tv("color-accent-1")});
  }
  .stop-2 {
    stop-color: var(--vi-dial-stop-2, ${tv("color-accent-2")});
  }
  .stop-3 {
    stop-color: var(--vi-dial-stop-3, ${tv("color-accent-3")});
  }
  /* Zastávky duhy a termostatu (vzhledy Duha, Termostat). */
  .rb-1 { stop-color: var(--vi-rainbow-1, #ff5f5f); }
  .rb-2 { stop-color: var(--vi-rainbow-2, #ffb43a); }
  .rb-3 { stop-color: var(--vi-rainbow-3, #f6e05e); }
  .rb-4 { stop-color: var(--vi-rainbow-4, #5fd38d); }
  .rb-5 { stop-color: var(--vi-rainbow-5, #35c6ff); }
  .rb-6 { stop-color: var(--vi-rainbow-6, #8b7bff); }
  .rb-7 { stop-color: var(--vi-rainbow-7, #ff4fa3); }
  .lp-1 { stop-color: ${tv("color-light")}; }
  .lp-2 { stop-color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8)); }
  .ct-1 { stop-color: var(--vi-ct-warm, #ffa757); }
  .ct-2 { stop-color: var(--vi-ct-mid, #fff1e0); }
  .ct-3 { stop-color: var(--vi-ct-cold, #cfe3ff); }
  .hu-1 { stop-color: var(--vi-hue-1, #ff0000); }
  .hu-2 { stop-color: var(--vi-hue-2, #ffff00); }
  .hu-3 { stop-color: var(--vi-hue-3, #00ff00); }
  .hu-4 { stop-color: var(--vi-hue-4, #00ffff); }
  .hu-5 { stop-color: var(--vi-hue-5, #0000ff); }
  .hu-6 { stop-color: var(--vi-hue-6, #ff00ff); }
  .hu-7 { stop-color: var(--vi-hue-7, #ff0000); }
  .th-1 { stop-color: ${tv("color-accent-1")}; }
  .th-2 { stop-color: ${tv("color-light")}; }
  .th-3 { stop-color: ${tv("status-warn")}; }
  .th-4 { stop-color: ${tv("status-crit")}; }
  .relief-1 { stop-color: ${tv("color-light")}; stop-opacity: 0.9; }
  .relief-2 { stop-color: ${tv("color-on-light-muted")}; stop-opacity: 0.15; }
  .track {
    fill: none;
    stroke: ${tv("color-track")};
    stroke-width: ${tv("size-dial-stroke")};
    stroke-linecap: round;
  }
  .val {
    fill: none;
    stroke-width: ${tv("size-dial-stroke")};
    stroke-linecap: round;
    transition: opacity ${tv("motion-slow")} ${tv("motion-ease")};
  }
  .knob {
    fill: ${tv("color-light")};
    stroke: var(--_state);
    stroke-width: 3.5;
  }
  .disc {
    fill: ${tv("color-light")};
    stroke: var(--_state);
    stroke-width: ${tv("disc-ring")};
  }
  /* ---------- vzhledy ovladače a středu (tokens/control-looks.ts) ---------- */
  /* ---------- knoflíky ve středu ovladače ---------- */
  .km-1 {
    stop-color: ${tv("color-light")};
  }
  .km-2 {
    stop-color: ${tv("color-on-light-muted")};
  }
  /* Rádiový knoflík: vroubkovaný okraj a hladký vršek. */
  .dial .kn-ridge {
    fill: ${tv("color-light")};
    stroke: ${tv("color-on-light-muted")};
    stroke-width: 5;
    stroke-dasharray: 1.6 1.6;
  }
  .dial .kn-cap {
    fill: ${tv("color-light")};
    stroke: ${tv("color-on-light-muted")};
    stroke-width: 1;
    stroke-opacity: 0.4;
  }
  .dial .kn-metal {
    fill: url(#knob-metal);
    stroke: ${tv("color-on-light-muted")};
    stroke-width: 1.5;
  }
  .kn-ring {
    fill: none;
    stroke: ${tv("color-light")};
    stroke-opacity: 0.6;
    stroke-width: 1.5;
  }
  .dial .kn-display {
    fill: ${tv("color-panel")};
    stroke: ${tv("color-highlight")};
    stroke-width: 1.5;
  }
  /* Kartáčovaný kov (klíny s kruhovým leskem). */
  .dial .kn-bbase {
    fill: ${tv("color-on-light-muted")};
    stroke: none;
  }
  .kn-w {
    fill: ${tv("color-light")};
  }
  .dial .kn-bdark {
    fill: ${tv("color-on-light")};
    stroke: none;
  }
  .kn-wdark {
    fill: ${tv("color-on-light-muted")};
  }
  .kn-rim {
    fill: none;
    stroke: ${tv("color-light")};
    stroke-opacity: 0.7;
    stroke-width: 1.5;
  }
  /* Bílý rámeček, měkký bílý a neumorfní knoflík: vystouplé stínem. */
  .dial .kn-bezel {
    fill: ${tv("color-light")};
    stroke: ${tv("color-on-light-muted")};
    stroke-opacity: 0.2;
    stroke-width: 1;
    filter: drop-shadow(${tv("shadow-disc")});
  }
  .dial .kn-neu {
    fill: ${tv("color-surface-2")};
    stroke: ${tv("color-highlight")};
    stroke-width: 1;
    filter: drop-shadow(calc(${tv("border-width")} * -3) calc(${tv("border-width")} * -3) calc(${tv("border-width")} * 4) ${tv("color-highlight")})
      drop-shadow(${tv("shadow-disc")});
  }
  .kn-lift {
    fill: ${tv("color-on-light-muted")};
    filter: drop-shadow(${tv("shadow-disc")});
  }
  .km-3 {
    stop-color: ${tv("color-on-light")};
  }
  .kn-edge {
    fill: none;
    stroke: ${tv("color-on-light")};
    stroke-opacity: 0.35;
    stroke-width: 1;
  }
  .dial .kn-chamfer {
    fill: url(#knob-chamfer);
    stroke: none;
    filter: drop-shadow(${tv("shadow-disc")});
  }
  /* Vystouplý a zapuštěný tvar na desce (parts/bevel.ts): světlo zleva shora. */
  .bv-plate {
    fill: color-mix(in srgb, ${tv("color-light")} 90%, ${tv("color-on-light-muted")});
    filter: drop-shadow(${tv("shadow-disc")});
  }
  .bv-hi {
    stop-color: ${tv("color-light")};
  }
  .bv-lo {
    stop-color: color-mix(in srgb, ${tv("color-light")} 35%, ${tv("color-on-light-muted")});
  }
  .bv-face-1 {
    stop-color: ${tv("color-light")};
  }
  .bv-face-2 {
    stop-color: color-mix(in srgb, ${tv("color-light")} 86%, ${tv("color-on-light-muted")});
  }
  .bv-shadow {
    fill: ${tv("color-on-light")};
    opacity: 0.45;
  }
  .bv-sunk {
    fill: color-mix(in srgb, ${tv("color-light")} 84%, ${tv("color-on-light-muted")});
  }
  .bv-inner {
    fill: ${tv("color-on-light")};
    opacity: 0.5;
  }
  /* Přepínač zapnutí se stínováním: ikona napájení šedá, zapnuto v barvě stavu se září. */
  .rbtn.bev {
    border: none;
    background: transparent;
  }
  .rbtn.bev svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .sw-glyph {
    stroke: ${tv("color-on-light-muted")};
    transition: stroke ${tv("motion-base")} ${tv("motion-ease")};
  }
  /* Zapnuto na světlé desce: tmavší odstín barvy stavu, aby byl čitelný i u bledé barvy
     (teplá bílá světla). Na tmavém tlačítku (Svítící ikona) čistá barva se září. */
  .rbtn.bev.on .sw-glyph {
    stroke: color-mix(in srgb, var(--_state) 50%, ${tv("color-on-light")});
    filter: drop-shadow(0 0 1px var(--_state));
  }
  .rbtn.bev.on .sw.st-glow .sw-glyph {
    stroke: var(--_state);
    filter: drop-shadow(0 0 3px var(--_state));
  }
  /* Tvar tlačítka Vi a šířka posuvného přepínače / pilulky. */
  .rbtn.shape-rounded {
    border-radius: 28%;
  }
  .rbtn.shape-square {
    border-radius: 12%;
  }
  .rbtn.wide {
    width: calc(${tv("size-button")} * 1.7);
    border-radius: ${tv("size-button")};
  }
  /* Velikost přepínače zapnutí (Vzhled → Přepínače, token switch-scale; 24. 11. 2026). */
  .rbtn.power {
    width: calc(${tv("size-button")} * ${tv("switch-scale")});
    height: calc(${tv("size-button")} * ${tv("switch-scale")});
    --vi-icon-size: calc(${tv("size-button-icon")} * ${tv("switch-scale")});
  }
  .rbtn.power.wide {
    width: calc(${tv("size-button")} * 1.7 * ${tv("switch-scale")});
    border-radius: calc(${tv("size-button")} * ${tv("switch-scale")});
  }
  .rbtn.power.wide.shape-rounded {
    border-radius: calc(${tv("size-button")} * 0.27 * ${tv("switch-scale")});
  }
  .rbtn.power.wide.shape-square {
    border-radius: calc(${tv("size-button")} * 0.1 * ${tv("switch-scale")});
  }
  .rbtn.wide.shape-rounded {
    border-radius: calc(${tv("size-button")} * 0.27);
  }
  .rbtn.wide.shape-square {
    border-radius: calc(${tv("size-button")} * 0.1);
  }
  /* Řádkový přepínač (renderPowerSwitch): o něco menší, zapnutý styl Vi v barvě stavu. */
  .rbtn.vsw {
    --vi-switch-scale: 0.8;
    flex: none;
    margin-left: auto;
  }
  .rbtn.vsw.on:not(.bev) {
    background: ${tv("color-light")};
    color: ${tv("color-on-light")};
    border-color: ${tv("color-light")};
  }
  .rbtn.vsw:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .rbtn.bev:active {
    transform: scale(0.97);
  }
  /* Tmavé tlačítko se svítící ikonou. */
  .sw-dark {
    fill: ${tv("color-on-light")};
    stroke: ${tv("color-highlight")};
    stroke-width: 1;
    filter: drop-shadow(${tv("shadow-disc")});
  }
  .sw-knob-dark {
    fill: color-mix(in srgb, ${tv("color-light")} 14%, ${tv("color-on-light")});
    stroke: ${tv("color-highlight")};
    stroke-width: 1;
    filter: drop-shadow(${tv("shadow-disc")});
  }
  .sw.st-glow .sw-glyph {
    stroke: ${tv("color-text-muted")};
  }
  .rbtn.on .sw.st-glow .sw-dark {
    filter: drop-shadow(0 0 4px var(--_state));
  }
  /* ON/OFF: světlé tlačítko s barevným rámečkem (zapnuto barva stavu). */
  .sw-rim {
    fill: ${tv("color-light")};
    stroke: ${tv("color-on-light-muted")};
    stroke-width: 4;
    filter: drop-shadow(${tv("shadow-disc")});
  }
  .rbtn.on .sw-rim {
    stroke: var(--_state);
  }
  .sw-text {
    fill: ${tv("color-on-light-muted")};
    font-size: 13px;
    font-weight: ${tv("font-weight-title")};
    text-anchor: middle;
  }
  .rbtn.on .sw-text {
    fill: color-mix(in srgb, var(--_state) 50%, ${tv("color-on-light")});
  }
  /* Posuvný přepínač: dráha, palec jezdí. */
  .sw-move {
    transition: transform ${tv("motion-base")} ${tv("motion-ease")};
  }
  .sw-track {
    fill: ${tv("color-control")};
    stroke: ${tv("color-border")};
    stroke-width: 1;
    transition: fill ${tv("motion-base")} ${tv("motion-ease")};
  }
  .rbtn.on .sw-track {
    fill: var(--_state);
  }
  .sw-thumb {
    fill: ${tv("color-light")};
    filter: drop-shadow(${tv("shadow-disc")});
  }
  /* Nápis na barevné dráze: bílý s tmavým obrysem, čitelný na světlé i tmavé barvě stavu. */
  .sw.slide .sw-text,
  .rbtn.on .sw.slide .sw-text {
    fill: ${tv("color-light")};
    font-size: 12px;
    paint-order: stroke;
    stroke: color-mix(in srgb, ${tv("color-on-light")} 55%, transparent);
    stroke-width: 2.5px;
  }
  .rbtn.on .sw.st-glow .sw-dark {
    fill: color-mix(in srgb, var(--_state) 30%, ${tv("color-on-light")});
  }
  /* Světlo v drážce zapuštěného prstence (barva, zapnutí, animace a rychlost volí uživatel). */
  .bv-glow {
    color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
    fill: ${tv("switch-glow-color")};
    opacity: 0;
    transition: opacity ${tv("motion-base")} ${tv("motion-ease")};
  }
  .rbtn.glow-always .bv-glow,
  .rbtn.on.glow-when-on .bv-glow {
    opacity: 0.9;
    animation-duration: ${tv("switch-speed")};
    animation-iteration-count: infinite;
    animation-timing-function: ease-in-out;
    animation-direction: alternate;
  }
  .rbtn.anim-pulse .bv-glow {
    animation-name: vi-sw-pulse;
  }
  .rbtn.anim-breathe .bv-glow {
    animation-name: vi-sw-breathe;
  }
  .rbtn.anim-blink .bv-glow {
    animation-name: vi-sw-blink;
    animation-timing-function: steps(1, end);
    animation-direction: normal;
  }
  @keyframes vi-sw-pulse {
    from {
      opacity: 0.9;
    }
    to {
      opacity: 0.35;
    }
  }
  @keyframes vi-sw-breathe {
    0% {
      opacity: 0.15;
    }
    100% {
      opacity: 1;
    }
  }
  @keyframes vi-sw-blink {
    0% {
      opacity: 0.9;
    }
    50% {
      opacity: 0.1;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .bv-glow {
      animation: none !important;
    }
  }
  .rbtn.power.on:not(.bev) {
    background: ${tv("color-light")};
    color: ${tv("color-on-light")};
    border-color: ${tv("color-light")};
  }
  /* Čísla stupnice a hodnota lze skrýt. */
  .slider.no-nums .nums,
  .dial.no-nums .rn,
  .dial.no-nums .nn {
    display: none;
  }
  .slider.no-value .sval {
    display: none;
  }
  .kn-darktop {
    fill: ${tv("color-on-light")};
  }
  .dial .kn-gold {
    fill: url(#knob-gold);
    stroke: ${tv("color-on-light")};
    stroke-opacity: 0.4;
    stroke-width: 1;
    filter: drop-shadow(${tv("shadow-disc")});
  }
  .kg-1 {
    stop-color: color-mix(in srgb, ${tv("status-warn")} 75%, ${tv("color-light")});
  }
  .kg-2 {
    stop-color: color-mix(in srgb, ${tv("status-warn")} 70%, ${tv("color-on-light")});
  }
  /* Ukazatele knoflíků: důlek, LED tečka, červená ryska. */
  .dial .p-dimple {
    fill: ${tv("color-on-light-muted")};
    fill-opacity: 0.18;
    stroke: ${tv("color-on-light-muted")};
    stroke-opacity: 0.35;
    stroke-width: 1;
  }
  .dial.knob-neumorph .p-dimple {
    fill: ${tv("color-panel")};
    stroke: ${tv("color-highlight")};
  }
  .dial .p-led {
    fill: var(--_state);
    filter: drop-shadow(0 0 3px var(--_state));
  }
  .dial .p-red {
    fill: ${tv("status-crit")};
    filter: drop-shadow(0 0 2px ${tv("status-crit")});
  }
  /* Vrstva nad knoflíkem: za knoflík jde prstem táhnout hned, i nahoru a dolů. */
  .dial .grab {
    touch-action: none;
  }
  .dial.knob-studio .pointer,
  .dial.knob-gold .pointer {
    fill: ${tv("color-light")};
  }
  /* Tmavé a neumorfní knoflíky: světlé číslo. */
  .dial.knob-studio .num,
  .dial.knob-gold .num,
  .dial.knob-none .num,
  .dial.knob-neumorph .num,
  .dial.knob-neumorph .pointer {
    fill: ${tv("color-text")};
  }
  .dial.knob-studio .num .u,
  .dial.knob-studio .cap,
  .dial.knob-gold .num .u,
  .dial.knob-gold .cap,
  .dial.knob-none .num .u,
  .dial.knob-none .cap,
  .dial.knob-neumorph .num .u,
  .dial.knob-neumorph .cap {
    fill: ${tv("color-text-muted")};
  }

  /* Čočka a displej: světlé číslo; displej digitálním písmem v barvě stavu. */
  .dial.knob-display .num {
    fill: var(--_state);
    font-family: ${tv("font-mono")};
  }
  .dial.knob-display .num .u,
  .dial.knob-display .cap {
    fill: ${tv("color-text-muted")};
  }

  /* ---------- styly kruhového ovladače ---------- */
  .rt {
    stroke: ${tv("color-tick")};
    stroke-width: 2;
    stroke-linecap: round;
    opacity: 0.55;
  }
  .rt.big {
    stroke-width: 3;
  }
  .rt.on {
    stroke: var(--_state);
    opacity: 1;
    filter: drop-shadow(0 0 calc(${tv("size-tick")} / 2) var(--_state));
  }
  .rband {
    fill: none;
    stroke: ${tv("color-panel")};
    stroke-width: 34;
  }
  .rn {
    fill: ${tv("color-text-muted")};
    font-size: ${tv("font-size-caption")};
    text-anchor: middle;
  }
  .rneedle,
  .gneedle {
    stroke: ${tv("status-crit")};
    stroke-width: 3;
    stroke-linecap: round;
    filter: drop-shadow(0 0 calc(${tv("size-tick")} / 2) ${tv("status-crit")});
  }
  .gneedle {
    stroke: ${tv("color-light")};
    filter: drop-shadow(0 0 calc(${tv("size-tick")} / 2) var(--_state));
  }
  .gzone {
    fill: none;
    stroke-width: 10;
    stroke-linecap: round;
  }
  .seg {
    fill: none;
    stroke: ${tv("color-track")};
    stroke-width: ${tv("size-dial-stroke")};
  }
  .seg.on {
    stroke: var(--_state);
    filter: drop-shadow(0 0 calc(${tv("size-tick")} / 2) var(--_state));
  }
  .dt {
    fill: ${tv("color-track")};
  }
  .dt.on {
    fill: var(--_state);
    filter: drop-shadow(0 0 calc(${tv("size-tick")} / 2) var(--_state));
  }
  /* Jemná stupnice, čísla kolem, dvoubarevné tečky, zvuková vlna, neumorfní a kovový. */
  .ft {
    stroke: ${tv("color-tick")};
    stroke-width: 1;
    opacity: 0.6;
  }
  .ft.big {
    stroke-width: 2;
  }
  .ft.on {
    stroke: var(--_state);
    opacity: 1;
  }
  .nn {
    fill: ${tv("color-text-muted")};
    font-size: 10px;
    font-weight: ${tv("font-weight-number")};
    text-anchor: middle;
  }
  .nn.on {
    fill: var(--_state);
  }
  .nmark {
    fill: ${tv("color-thumb")};
    stroke: var(--_state);
    stroke-width: 2;
  }
  .duo {
    fill: ${tv("color-track")};
  }
  .duo.small {
    fill: ${tv("status-crit")};
    opacity: 0.6;
  }
  .duo.on {
    fill: var(--_state);
    opacity: 1;
    filter: drop-shadow(0 0 2px var(--_state));
  }
  .bar {
    stroke: ${tv("color-tick")};
    stroke-width: 4;
    stroke-linecap: round;
    opacity: 0.45;
  }
  .bar.on {
    stroke: var(--_state);
    opacity: 1;
  }
  .neu-groove {
    fill: none;
    stroke: ${tv("color-panel")};
    stroke-width: ${tv("size-dial-stroke")};
    stroke-linecap: round;
    filter: drop-shadow(0 0 ${tv("border-width")} ${tv("color-highlight")});
  }
  .neu-val {
    fill: none;
    stroke: var(--_state);
    stroke-opacity: 0.55;
    stroke-width: calc(${tv("size-dial-stroke")} * 0.45);
    stroke-linecap: round;
  }
  .neu-knob {
    fill: color-mix(in srgb, ${tv("color-light")} 22%, ${tv("color-on-light")});
    stroke: ${tv("color-highlight")};
    stroke-width: 1;
    filter: drop-shadow(${tv("shadow-disc")});
  }
  .mknob {
    stroke: ${tv("color-on-light-muted")};
    stroke-width: 1;
    filter: drop-shadow(${tv("shadow-disc")});
  }
  /* Tlačítka − / + (parts/stepper.ts). */
  .stepper {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: ${tv("space-row")};
  }
  .stp {
    width: ${tv("size-touch")};
    height: ${tv("size-touch")};
    flex: none;
    border-radius: 50%;
    border: ${tv("border-width")} solid ${tv("color-border")};
    background: ${tv("color-control")};
    color: ${tv("color-text")};
    font: inherit;
    font-size: ${tv("font-size-title")};
    line-height: 1;
    cursor: pointer;
  }
  /* Pod kruhem: tlačítka nepřesáhnou sloupec. Vedle předvoleb se o šířku podělí (velké dotykové plochy),
     přes celou kartu se pět tlačítek (EQ, časovač) zalomí. */
  .dcol:has(> .stepper) {
    grid-template-columns: minmax(0, 100%);
  }
  .body:not(.single) > .dcol:has(> .stepper > .stp:nth-of-type(3)) {
    grid-template-columns: max(100%, calc(var(--vi-size-touch-tight, 44px) * 3 + ${tv("space-row")} * 2));
  }
  .dcol > .stepper {
    max-width: 100%;
    flex-wrap: wrap;
  }
  .body:not(.single) > .dcol > .stepper {
    flex-wrap: nowrap;
  }
  .body:not(.single) > .dcol > .stepper > .stp {
    flex: 0 1 ${tv("size-touch")};
    min-width: var(--vi-size-touch-tight, 44px);
    height: auto;
    aspect-ratio: 1;
  }
  .stepper.small {
    gap: ${tv("space-gap-small")};
  }
  .stepper.small .stp {
    width: calc(${tv("size-touch")} * 0.75);
    height: calc(${tv("size-touch")} * 0.75);
    font-size: ${tv("font-size-body")};
  }
  .stepper.small .stv {
    min-width: 0;
    font-size: ${tv("font-size-body")};
  }
  .stp:active {
    transform: scale(0.95);
  }
  /* Úzká dlaždice (minimalistické podoby .ccol / .tcol / .acol): obsah na střed, dlouhý název i stav se
     zkrátí třemi tečkami a nic nepřeteče přes okraj (komenty 376, 426, 427). */
  :is(.ccol, .tcol, .acol) {
    grid-template-columns: minmax(0, 1fr);
  }
  :is(.ccol, .tcol, .acol) > *,
  :is(.ccol, .tcol, .acol) :is(.info, .titles, .stg) {
    min-width: 0;
    max-width: 100%;
  }
  :is(.ccol, .tcol, .acol) :is(.title, .state) {
    display: block;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Nejužší dlaždice (3 sloupce na telefonu): hodnota nad tlačítky − / +, tlačítka menší, ať se vejdou. */
  @container (max-width: 120px) {
    :is(.tcol, .acol) .stepper {
      flex-wrap: wrap;
      gap: ${tv("space-gap-small")};
    }
    :is(.tcol, .acol) .stv {
      order: -1;
      flex-basis: 100%;
      text-align: center;
    }
    :is(.tcol, .acol) .stp {
      width: calc(${tv("size-touch")} * 0.7);
      height: calc(${tv("size-touch")} * 0.7);
      font-size: ${tv("font-size-body")};
    }
  }
  .stp:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .stp:focus-visible,
  .mode:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  .stv {
    min-width: calc(${tv("size-touch")} * 1.4);
    text-align: center;
    font-size: ${tv("font-size-title")};
    font-weight: ${tv("font-weight-number")};
    font-variant-numeric: tabular-nums;
  }
  /* Stavové štítky (parts/status-chips.ts, 27. 11. 2026): barva podle předvolby, porucha první a červeně. */
  .vstat {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: ${tv("space-section")};
  }
  /* Odstup od záhlaví (ikona karty se štítků nesmí dotknout, 27. 11. 2026). */
  .vstat.p-top {
    margin-top: ${tv("space-gap")};
  }
  .vstat.p-bottom {
    margin: ${tv("space-section")} 0 0;
  }
  .vstat.fill .vchip {
    flex: 1 1 auto;
    justify-content: center;
  }
  .vstat.side {
    flex-direction: column;
    flex-wrap: nowrap;
    margin: 0;
  }
  .vstat-row {
    margin-top: ${tv("space-gap")};
    display: flex;
    gap: ${tv("space-gap-small")};
    align-items: flex-start;
  }
  .vstat-main {
    flex: 1;
    min-width: 0;
  }
  .vchip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 30px;
    padding: 0 10px;
    border-radius: 15px;
    font-size: ${tv("font-size-small")};
    font-weight: 600;
    color: color-mix(in srgb, var(--_c) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
    background: color-mix(in srgb, var(--_c) 13%, transparent);
    border: 1px solid color-mix(in srgb, var(--_c) 45%, transparent);
    cursor: pointer;
    position: relative;
    --vi-icon-size: 16px;
  }
  /* Plocha jen do stran: o 7 px nahoru a dolů brala dotyk souhrnu nad štítky (kontrola dotykových ploch, návrh 20). */
  .vchip::after {
    content: "";
    position: absolute;
    inset: 0 -2px;
  }
  .vstat.icons .vchip {
    padding: 0 7px;
  }
  .vchip.off {
    opacity: 0.5;
    color: ${tv("color-text-muted")};
    background: transparent;
    border-color: ${tv("color-border")};
  }
  .vchip.pulse {
    animation: vchippulse 1.6s ease-in-out infinite;
  }
  @keyframes vchippulse {
    50% {
      box-shadow: 0 0 12px color-mix(in srgb, var(--_c) 60%, transparent);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .vchip.pulse {
      animation: none;
    }
  }
  /* Režimy ze skupin entit (řady pod obsahem karty). */
  .vmg {
    display: grid;
    gap: ${tv("space-gap-small")};
    margin-top: ${tv("space-section")};
  }
  .vmg .modes {
    margin-top: 0;
  }
  ${modesStyles}
  /* Velikost Minimalistické podoby (Malá / Velká) celou kartou, šířka zůstává. */
  :host([data-msize="s"]) .card {
    zoom: 0.85;
  }
  :host([data-msize="l"]) .card {
    zoom: 1.2;
  }
  .dcol {
    display: grid;
    gap: ${tv("space-panel")};
    justify-items: center;
  }
  /* Druhý oblouk (parts/dial.ts): zmenšená kresba přes hlavní, vystředěná na stejný střed. */
  .dbox {
    position: relative;
  }
  /* Čísla stupnice druhého oblouku jsou menší (jeho pásmo je užší). */
  .dial.arc2 .rn,
  .dial.arc2 .nn {
    font-size: calc(10px * var(--_kd, 1));
  }
  .dial.arc2 {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: auto;
    pointer-events: none;
  }
  /* Značka druhé hodnoty na oblouku (aktuální teplota). */
  .dmark {
    fill: ${tv("dial-marker-color")};
    stroke: ${tv("color-surface-base")};
    stroke-width: 1.5;
    pointer-events: none;
  }
  .dial.fill-solid .val {
    stroke: var(--_state);
  }
  .dial.fill-custom .val {
    stroke: ${tv("dial-fill-color")};
  }
  .dial .kline {
    stroke: ${tv("color-light")};
    stroke-width: 4;
    stroke-linecap: round;
    filter: drop-shadow(${tv("shadow-thumb")});
  }
  .dial.cap-butt .track,
  .dial.cap-butt .val {
    stroke-linecap: butt;
  }
  .dial.thumb-ring .knob {
    fill: transparent;
    stroke: ${tv("color-light")};
    stroke-width: 4;
  }
  .dial.thumb-dot .knob {
    stroke-width: 0;
  }
  /* Záře jen oblouku ciferníku, ne tlačítek Dalších hodnot (koment 406: barevná čára mezi hodnotami). */
  .dial .val {
    filter: drop-shadow(0 0 calc(${tv("dial-glow")} * ${tv("size-dot-glow")}) var(--_state));
  }
  .scale {
    stroke: ${tv("color-text-muted")};
    stroke-width: 1.5;
    stroke-linecap: round;
  }
  .dial.disc-glass .disc {
    fill: ${tv("color-surface-1")};
  }
  .dial.disc-dark .disc {
    fill: ${tv("color-panel")};
  }
  .dial.disc-accent .disc {
    fill: var(--_state);
  }
  .dial.disc-none .disc {
    fill: transparent;
  }
  /* Barva podle hodnoty: tmavý střed se s hodnotou rozsvěcuje barvou stavu. */
  .dial.disc-value .vbase {
    fill: ${tv("color-panel")};
  }
  .dial.disc-value .vtop {
    fill: var(--_state);
  }
  /* Tmavý, skleněný, barevný a průhledný střed: světlé číslo. */
  .dial.disc-glass .num,
  .dial.disc-dark .num,
  .dial.disc-accent .num,
  .dial.disc-none .num,
  .dial.disc-value .num,
  .dial.disc-glass .pointer,
  .dial.disc-dark .pointer,
  .dial.disc-accent .pointer,
  .dial.disc-none .pointer,
  .dial.disc-value .pointer {
    fill: ${tv("color-text")};
  }
  .dial.disc-glass .num .u,
  .dial.disc-dark .num .u,
  .dial.disc-accent .num .u,
  .dial.disc-none .num .u,
  .dial.disc-value .num .u,
  .dial.disc-glass .cap,
  .dial.disc-dark .cap,
  .dial.disc-accent .cap,
  .dial.disc-none .cap,
  .dial.disc-value .cap {
    fill: ${tv("color-text-muted")};
  }
  .dial.mono .num {
    font-family: ${tv("font-mono")};
  }
  .dial.relief .disc {
    filter: drop-shadow(${tv("shadow-disc")});
  }
  .dial.off .val {
    opacity: 0.5;
  }
  .dial.off .knob {
    stroke: ${tv("status-off")};
  }
  .dial.pending .knob {
    animation: vi-pulse 0.9s ease-in-out infinite alternate;
  }
  @keyframes vi-pulse {
    to {
      opacity: 0.55;
    }
  }
  /* Knoflík Hliník: světlý broušený kov, stín pod knoflíkem, odlesk. */
  .dial .kn-alu {
    fill: color-mix(in srgb, ${tv("color-light")} 72%, ${tv("color-on-light-muted")});
    filter: drop-shadow(${tv("shadow-disc")});
  }
  .knob-alu .kn-w path {
    fill: ${tv("color-light")};
  }
  .kn-alu-hl {
    fill: ${tv("color-light")};
    opacity: 0.18;
    pointer-events: none;
  }
  .knob-alu .pointer,
  .knob-alu .num .u,
  .knob-alu .cap {
    fill: ${tv("color-on-light")};
  }
  /* Stupnice Hi-Fi a Paprsky kolem knoflíku. */
  .hf {
    stroke: ${tv("color-text")};
    stroke-opacity: 0.45;
    stroke-width: 1.1;
    stroke-linecap: round;
  }
  .hf.big {
    stroke-width: 1.8;
    stroke-opacity: 0.75;
  }
  .hf.on {
    stroke-opacity: 1;
  }
  .dial.off .hf.on {
    stroke-opacity: 0.45;
  }
  .hn {
    fill: ${tv("color-text-muted")};
    font-size: 9px;
    text-anchor: middle;
    font-variant-numeric: tabular-nums;
  }
  .hn.on {
    fill: ${tv("color-text")};
  }
  /* Pásma barev na oblouku: do hodnoty plně, za ní tlumeně. */
  .band {
    fill: none;
    stroke-width: var(--vi-size-dial-stroke, 30);
    stroke-opacity: 0.25;
  }
  .band.on {
    stroke-opacity: 1;
  }
  .dial.off .band.on {
    stroke-opacity: 0.45;
  }
  /* Malý ukazatel v kruhu obíhá ke knoflíku. */
  .pointer {
    transform-box: view-box;
    /* Střed kruhu v souřadnicích viewBoxu (200 × 168), ne v pixelech obrazovky. */
    transform-origin: 100px 100px;
    transition: transform ${tv("motion-base")} cubic-bezier(0.34, 1.4, 0.64, 1);
    fill: ${tv("color-on-light")};
  }
  .dial.off .pointer {
    fill: ${tv("color-on-light-muted")};
  }
  .num {
    fill: ${tv("color-on-light")};
    text-anchor: middle;
  }
  .dial.off .num {
    fill: ${tv("color-on-light-muted")};
  }
  .num .n {
    font-size: ${tv("font-size-value")};
    font-weight: ${tv("font-weight-number")};
  }
  /* Vypnuto: menší šedý text („Vyp.“) bez popisku, jako v referenci 2. */
  .dial.off .num .n {
    font-size: ${tv("font-size-value-off")};
    font-weight: ${tv("font-weight-label")};
  }
  .num .u {
    font-size: ${tv("font-size-unit")};
    font-weight: ${tv("font-weight-label")};
    fill: ${tv("color-on-light-muted")};
  }
  .cap {
    fill: ${tv("color-on-light-muted")};
    font-size: ${tv("font-size-caption")};
    font-weight: ${tv("font-weight-caption")};
    text-anchor: middle;
  }
  /* Popisky konců pod obloukem (ne přes něj): ikony se oblouku nikdy nedotknou (24. 11. 2026). */
  .ends {
    position: relative;
    margin-top: ${tv("space-panel-gap")};
    display: flex;
    justify-content: space-between;
    pointer-events: none;
    font-size: ${tv("font-size-caption")};
    color: ${tv("color-text-muted")};
    --vi-icon-size: ${tv("size-end-icon")};
  }
  .ends span {
    width: 24%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: calc(${tv("space-panel-gap")} / 2);
  }

  /* Řádek, který otevře plovoucí seznam (efekt světla, další zdroje Audia). */
  .lt-menu {
    display: flex;
    align-items: center;
    gap: ${tv("space-row")};
    width: 100%;
    min-height: ${tv("size-preset-row")};
    margin-top: ${tv("space-section")};
    padding: 0 ${tv("space-preset-x")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
    border-radius: ${tv("radius-panel")};
    background: ${tv("color-panel")};
    color: ${tv("color-text")};
    font: inherit;
    font-size: ${tv("font-size-body")};
    cursor: pointer;
  }
  .lt-menu b {
    margin-left: auto;
    font-weight: ${tv("font-weight-label")};
    color: ${tv("color-text")};
  }
  /* Hodnota stojí hned u vypínače za ní; dvě automatická odsazení by volné místo rozdělila (koment O324). */
  .lt-menu b ~ .rbtn.vsw {
    margin-left: 0;
  }
  .lt-chev {
    color: ${tv("color-text-muted")};
    transition: transform ${tv("motion-fast")} ${tv("motion-ease")};
  }
  .lt-menu.open .lt-chev {
    transform: rotate(90deg);
  }
  .lt-menu-list {
    margin-top: ${tv("space-status-top")};
  }
  /* ---------- předvolby ---------- */
  /* Další hodnoty (parts/values.ts): řádek malých hodnot na tmavém panelu, zalamuje se. */
  .vals {
    /* Odstup od záhlaví jako u ostatních částí karty (ikona a panel se nesmí dotýkat). */
    margin-top: ${tv("space-gap")};
    display: flex;
    flex-wrap: wrap;
    gap: ${tv("space-panel-gap")};
    padding: ${tv("space-panel")};
    border-radius: ${tv("radius-panel")};
    background: ${tv("color-panel")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
  }
  /* Šířka Podle obsahu (koment 394): panel jen tak široký jako hodnoty, vystředěný. */
  .vals.w-rows .val {
    flex-basis: 100%;
  }
  .vals.w-fixed {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(${tv("size-touch")} * 3)), 1fr));
  }
  .vals.inline {
    width: fit-content;
    max-width: 100%;
    margin-inline: auto;
  }
  .vals.inline .val {
    flex: 0 1 auto;
  }
  /* Rozprostřené hodnoty (koment O197): první u levého okraje, poslední u pravého s textem vpravo,
     prostřední na střed karty; u čtyř a více se prostřední rozdělí rovnoměrně. Texty pod sebou vlevo. */
  /* display je v .vals: tady by přebil mřížku z vlastního CSS karty (koment O244). */
  .vals.spread {
    justify-content: space-between;
  }
  .vals.spread .val {
    flex: 0 0 auto;
  }
  /* Dlouhý název se zkrátí, ať hodnota nepřeteče z karty. */
  .vals.spread .vn {
    max-width: 60cqi;
  }
  /* Krajní dvě si berou stejně místa, prostřední je proto na středu; co se nevejde, zalomí se. */
  .vals.spread.n2 .val,
  .vals.spread.n3 .val:not(:nth-child(2)) {
    flex: 1 1 0;
    min-width: max-content;
  }
  /* Hodnota u pravého okraje má text vpravo u všech karet, i v zalomených řadách (data-end, parts/values-center.ts). */
  .val[data-end] {
    justify-content: flex-end;
    text-align: right;
  }
  .val[data-end] .vt,
  .val[data-end] .vr {
    justify-items: end;
    justify-content: flex-end;
  }
  /* Dlouhý název se zkrátí ve své hodnotě, nepřeteče do sousední (Déchargé aujourd’hui). */
  .val[data-end] .vn {
    max-width: 100%;
  }
  /* První část karty: okraj karty stačí, mezera navíc by dělala díru nahoře (koment O276). */
  :where(.card) > .vals:first-child {
    margin-top: 0;
  }
  /* Svislé čáry mezi hodnotami (27. 11. 2026). */
  .vals.divs .val + .val::before {
    content: "";
    position: absolute;
    left: calc(${tv("space-panel-gap")} / -2);
    top: 20%;
    bottom: 20%;
    border-left: 1px solid ${tv("color-border")};
  }
  .val {
    position: relative;
    flex: 1 1 calc(${tv("size-touch")} * 2);
    display: flex;
    align-items: center;
    gap: ${tv("space-label")};
    min-height: ${tv("size-touch")};
    /* --_vp okraj na úzké kartě, --_cx posun sloupce na střed (parts/values-center.ts, komenty O236, O244). */
    padding: ${tv("space-panel")} var(--_vp, ${tv("space-preset-x")});
    padding-left: calc(var(--_vp, ${tv("space-preset-x")}) + var(--_cx, 0px));
    border: 0;
    border-radius: ${tv("radius-preset")};
    background: transparent;
    color: ${tv("color-text")};
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  /* Jediná hodnota s animací podle stavu (koment 301): hodnota vyplní celý panel, záře obepne
     panel a mezi září a okrajem panelu nezůstane tmavý pruh pozadí. Rozměry zůstanou stejné. */
  .vals:has(> .val.ranim:only-child) {
    padding: 0;
  }
  .vals > .val.ranim:only-child {
    padding: calc(${tv("space-panel")} * 2) calc(${tv("space-preset-x")} + ${tv("space-panel")});
    border-radius: ${tv("radius-panel")};
  }
  /* Vlastní rozložení (koment O230): --_n položek v řadě, řada vždy vyplní celou šířku. */
  .vals.w-custom .val {
    flex: 1 1 calc(100% / var(--_n, 1) - ${tv("space-panel-gap")});
    min-width: 0;
  }
  /* Počet v řadách z editoru platí, i když vlastní CSS karty mění .vals na mřížku (koment O244). */
  .vals.w-custom {
    display: flex;
    column-gap: ${tv("space-panel-gap")};
  }
  .vals[data-tight] .vicon {
    display: none;
  }
  :where(.vals.mid, .vals[data-tight]) .val {
    justify-content: center;
    text-align: center;
  }
  :where(.vals.mid, .vals[data-tight]) .vr {
    justify-content: center;
  }
  :where(.vals.w-custom) .vv {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Vlastní řady od kraje ke kraji (koment O302): první vlevo, poslední vpravo (data-end), prostřední na střed. */
  .vals.edges .val:not(.rf, [data-end]) {
    justify-content: center;
    text-align: center;
  }
  .vals.edges .val:not(.rf, [data-end]) .vr {
    justify-content: center;
  }
  .vals.divs.w-custom .val.rf::before {
    display: none;
  }
  .val:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: calc(-1 * ${tv("focus-width")});
  }
  .vicon {
    flex: none;
    --vi-icon-size: ${tv("size-button-icon")};
    color: ${tv("color-text-muted")};
  }
  .vt {
    display: grid;
    min-width: 0;
  }
  /* Mezera mezi ikonou a hodnotou; větší by na telefonu zalomila řady (komenty O307, O308). */
  .vr {
    display: flex;
    align-items: center;
    gap: calc(${tv("space-label")} * 0.6);
  }
  /* Jen vlastní řady zkracují číslo; jinde drží šířku hodnoty, ať se nepřekryje se sousedem. */
  :where(.vals.w-custom) .vr {
    min-width: 0;
  }
  .vn {
    font-size: ${tv("font-size-small")};
    color: ${tv("color-text-muted")};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .vv {
    font-size: calc(${tv("font-size-body")} * var(--_vf, 1));
    font-weight: ${tv("font-weight-number")};
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  /* Blok předvoleb má od předchozí části stejný odstup jako blok hodnot. */
  .blk > .presets {
    margin-top: ${tv("space-gap")};
  }
  .presets {
    --_gap: ${tv("space-panel-gap")};
    --_pad: ${tv("space-panel")};
    position: relative;
    display: grid;
    grid-auto-rows: 1fr;
    gap: var(--_gap);
    padding: var(--_pad);
    border-radius: ${tv("radius-panel")};
    background: ${tv("color-panel")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
  }
  .phl {
    position: absolute;
    left: var(--_pad);
    right: var(--_pad);
    top: var(--_pad);
    height: calc((100% - 2 * var(--_pad) - (var(--count) - 1) * var(--_gap)) / var(--count));
    border-radius: ${tv("radius-preset")};
    /* Pozadí vybrané položky: vlastní barva (Vzhled → Barvy), jinak bílá jako ostatní světlé plochy. */
    background: var(--vi-color-selected, ${tv("color-light")});
    transform: translateY(calc(var(--active) * (100% + var(--_gap))));
    transition: transform ${tv("motion-base")} ${tv("motion-ease")};
  }
  /* Předvolby Za sebou (návrh 13, bod 9): podle textu, zalomení, vybraná má vlastní pozadí místo klouzání. */
  .presets.inline {
    display: flex;
    flex-wrap: wrap;
  }
  .presets.inline .phl {
    display: none;
  }
  /* Za sebou: šířka podle textu, ale řádek se vyplní celý, takže vybraná má pozadí jako u běžných
     předvoleb až k okraji tmavého panelu (komenty 472, 475). */
  .presets.inline .preset {
    width: auto;
    flex: 1 1 auto;
    justify-content: center;
    gap: ${tv("space-gap-small")};
  }
  .card:not(.nohl) .presets.inline .preset.active {
    background: var(--vi-color-selected, ${tv("color-light")});
  }
  /* Tlačítko podle stavu, které teď nemá co spustit (koment O317). */
  .preset.noact {
    opacity: ${tv("opacity-unavail")};
    cursor: default;
  }
  /* Šířka tlačítek Za sebou (koment 575): Auto = řada rozdělená rovným dílem, Pevná = stejné sloupce. */
  /* Stejný díl, ale delší text dostane víc místa a nezalomí se; když se nevejdou, přejde tlačítko na další řádek (koment O235). */
  .presets.inline.w-fill .preset {
    flex: 1 1 0;
    max-width: 100%;
  }
  .presets.inline.w-fill .pn {
    white-space: nowrap;
    overflow: hidden;
  }
  .presets.inline.w-fixed {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(calc(${tv("size-touch")} * 2.6), 1fr));
  }
  .presets.inline.w-custom .preset {
    flex: 1 1 calc(100% / var(--_n, 1) - var(--_gap));
    min-width: 0;
    padding-inline: ${tv("space-panel")};
  }
  /* Úzké tlačítko: text se zalomí nebo zkrátí, ikona se nezmenší ani nepřekryje text. */
  .presets.inline.w-custom .pn {
    min-width: 0;
    text-wrap: balance;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .presets.inline.w-custom :is(.pi, .v) {
    flex: none;
  }
  /* Tři a více v řadě na úzké kartě: ikona nad textem, text má celou šířku tlačítka. */
  @container (max-width: 420px) {
    .presets.inline.w-custom .preset.tight {
      flex-direction: column-reverse;
      gap: ${tv("space-panel-gap")};
      text-align: center;
    }
    .presets.inline.w-custom .preset.tight .pn {
      max-width: 100%;
    }
  }
  /* Přepínače (Kamera, koment 574): bílé pozadí jen u zapnutého tlačítka; ikona na světlém jako u vybrané
     předvolby (světlé části barvou textu, zapnutá ztmavená barva stavu). */
  .card:not(.nohl) .presets.onbg .preset.on {
    --_selbg: var(--vi-color-selected, ${tv("color-light")});
    --_selfg: var(--vi-color-on-selected, ${tv("color-on-light")});
    background: var(--_selbg);
    color: var(--_selfg);
    font-weight: ${tv("font-weight-label")};
  }
  .card:not(.nohl) .presets.onbg .preset.on vi-icon {
    --vi-color-light: var(--_selfg);
    --vi-color-on-light: var(--_selbg);
    --vi-icon-metal-back: var(--_selbg);
  }
  .card:not(.nohl) .presets.onbg .preset.on .pl {
    color: var(--_selfg);
  }
  /* Zapnuté tlačítko u všech karet: bílé pozadí, ikona barvou textu, nikdy barvou stavu (O237, O266). */
  .card:not(.nohl) .presets.onbg .preset.on .pi {
    color: var(--_selfg);
    filter: none;
  }
  /* Ikona bez barvy stavu (koment 581): barvou textu tlačítka, i na bílém pozadí. */
  .preset.plain .pi,
  .card:not(.nohl) .presets.onbg .preset.plain.on .pi {
    color: inherit;
    filter: none;
  }
  .phl.none {
    opacity: 0;
  }
  .preset {
    position: relative;
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    min-height: ${tv("size-preset-row")};
    padding: ${tv("space-preset-y")} ${tv("space-preset-x")};
    border: 0;
    border-radius: ${tv("radius-preset")};
    cursor: pointer;
    background: transparent;
    color: ${tv("color-text")};
    font: inherit;
    font-size: ${tv("font-size-body")};
    text-align: left;
    transition: color ${tv("motion-base")} ${tv("motion-ease")};
  }
  .preset .v {
    font-size: ${tv("font-size-small")};
    opacity: ${tv("text-dim")};
  }
  /* Aktualizace (koment O397): název i hodnota tučně a naplno, čekající balíčky a restart barvou upozornění. */
  .preset.tone,
  .preset.tone .v {
    font-weight: ${tv("font-weight-label")};
  }
  .preset.tone .v {
    opacity: 1;
  }
  .preset.tone .pl {
    color: inherit;
  }
  /* Stav se nezalomí a název neuřízne: když se nevejdou, má tlačítko vlastní řádek (Pevná vždy, Vlastní stav pod názvem). */
  .preset.tone .v {
    white-space: nowrap;
  }
  /* Volné místo rovným dílem kolem textů, ať jsou okraje řady vlevo a vpravo stejné. */
  .presets.inline.w-fill:has(.preset.tone) .preset {
    flex: 1 1 auto;
  }
  .presets.inline.w-fixed .preset.tone {
    grid-column: 1 / -1;
  }
  .presets.inline.w-custom .preset.tone {
    flex-wrap: wrap;
    row-gap: 0;
  }
  .preset.tone-warn:not(.active) .v {
    color: ${tv("status-warn")};
  }
  /* Bez pozadí vybrané položky (Vzhled → Barvy, 24. 11. 2026): vybraná zůstane tučně
     a s hodnotou v barvě stavu, jen bez bílé plochy. */
  .card.nohl .phl,
  .card.nohl .lt-seg .mode-ind {
    display: none;
  }
  .card.nohl .preset.active,
  .card.nohl .lt-seg button.on {
    background: transparent;
    color: ${tv("color-text")};
  }
  /* Bez pozadí vybrané položky (návrh 24, bod 4): platí i pro režimy, efekty, Ztlumit a Časovač –
     vybraná je tučně v barvě stavu. */
  .card.nohl .modes .mode-ind {
    display: none;
  }
  .card.nohl .mode.active,
  .card.nohl .lt-effects button.on,
  .card.nohl .stp.mute.on,
  .card.nohl .stp.sleepb.on,
  .card.nohl .eqc.on {
    background: transparent;
    color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
    font-weight: ${tv("font-weight-title")};
  }
  /* Ikona Vi na pozadí vybrané položky (návrh 24, bod 5: „ikony na bílé dobře vidět“): světlé části
     ikony (kov, stínidlo) se kreslí barvou textu vybrané položky, tmavé barvou pozadí. */
  .card:not(.nohl) :is(.preset.active, .mode.active, .lt-seg button.on, .lt-effects button.on, .stp.mute.on, .stp.sleepb.on, .eqc.on, .sel) {
    /* Mezikrok: barvy se spočítají na tlačítku, ikona je pak převezme (bez odkazu sama na sebe). */
    --_selbg: var(--vi-color-selected, ${tv("color-light")});
    --_selfg: var(--vi-color-on-selected, ${tv("color-on-light")});
  }
  .card:not(.nohl) :is(.preset.active, .mode.active, .lt-seg button.on, .lt-effects button.on, .stp.mute.on, .stp.sleepb.on, .eqc.on, .sel) vi-icon {
    --vi-color-light: var(--_selfg);
    --vi-color-on-light: var(--_selbg);
    --vi-icon-metal-back: var(--_selbg);
  }
  .card.nohl .preset.active .v {
    color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
  }
  .preset.active {
    color: var(--vi-color-on-selected, ${tv("color-on-light")});
    font-weight: ${tv("font-weight-label")};
  }
  /* Aktivní řádek je bílý: světlé barvy stavu (Grafit, Pastel) by na něm nešly přečíst,
     proto se barva stavu ztmaví smícháním s tmavým textem. */
  .preset.active .v {
    color: color-mix(in srgb, var(--_state) 42%, var(--vi-color-on-selected, ${tv("color-on-light")}));
    opacity: 1;
  }
  .card:not(.on) .preset.active .v {
    color: ${tv("color-on-light-muted")};
  }
  /* Ikona vybrané předvolby (28. 11. 2026): na světlém řádku tmavá, zapnutá ztmavená barva stavu;
     bez pozadí vybrané položky (.nohl) zůstává jako ostatní. */
  /* Barva z tlačítka (--_selfg): na samotné ikoně je --vi-color-on-light prohozená na barvu pozadí
     (kreslení ikon Vi), mdi ikona by pak byla bílá na bílé (koment 690). */
  .card:not(.nohl) .preset.active .pi,
  .card:not(.nohl) .preset.active .pl {
    color: var(--_selfg, var(--vi-color-on-selected, ${tv("color-on-light")}));
  }
  .card:not(.nohl) .preset.active.on .pi {
    color: color-mix(in srgb, var(--_state) 42%, var(--_selfg, var(--vi-color-on-selected, ${tv("color-on-light")})));
    filter: none;
  }

  /* ---------- posuvník ---------- */
  .slider {
    margin-top: ${tv("space-section")};
  }
  .srow {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: ${tv("space-row")};
    margin-bottom: ${tv("space-label")};
    font-size: ${tv("font-size-body")};
  }
  .slabel {
    font-weight: ${tv("font-weight-label")};
  }
  .sval {
    color: ${tv("color-text-muted")};
    white-space: nowrap;
  }
  .sval b {
    color: ${tv("color-text")};
    font-weight: ${tv("font-weight-number")};
  }
  .strack {
    position: relative;
    height: ${tv("size-slider")};
    border-radius: ${tv("radius-slider")};
    /* Běžný posuvník je neutrální: vyplněný jednou barvou stavu po palec, zbytek dráha.
       Barevný přechod jen u posuvníku barvy nebo teploty světla (--vi-slider-gradient),
       aby posuvník nesváděl k myšlence, že se jím vybírá barva (21. 11. 2026). */
    --_tw: ${tv("size-thumb")};
    --_th: ${tv("size-slider")};
    --_fill: calc(var(--_tw) / 2 + var(--p, 0) * (100% - var(--_tw)));
    background: var(
      --vi-slider-gradient,
      linear-gradient(
        90deg,
        var(--vi-slider-fill-color, var(--_state)) 0,
        var(--vi-slider-fill-color, var(--_state)) var(--_fill),
        ${tv("color-track")} var(--_fill),
        ${tv("color-track")} 100%
      )
    );
    box-shadow:
      inset 0 0 0 ${tv("border-width")} ${tv("color-highlight")},
      ${tv("shadow-control")},
      0 0 calc(${tv("slider-glow")} * ${tv("size-dot-glow")} * 2) color-mix(in srgb, var(--_state) 70%, transparent);
  }
  /* Vypnuto: odbarvený posuvník. Šedá vrstva přes přechod (opacity), bez animovaného filtru. */
  .strack::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    /* Vlastní token: změna tmavého panelu předvoleb nemění vypnutý posuvník. */
    background: ${tv("color-disabled")};
    opacity: 0;
    transition: opacity ${tv("motion-slow")} ${tv("motion-ease")};
  }
  .slider.off .strack::before {
    opacity: 1;
  }
  .ticks {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .tick {
    position: absolute;
    top: 50%;
    left: calc(var(--_tw) / 2 + var(--f) * (100% - var(--_tw)));
    width: ${tv("size-tick")};
    height: ${tv("size-tick")};
    margin: calc(${tv("size-tick")} / -2) 0 0 calc(${tv("size-tick")} / -2);
    border-radius: 50%;
    background: ${tv("color-tick")};
  }
  /* Dotyková plocha posuvníku je vždy aspoň size-touch (44 px), i když je posuvník tenký:
     neviditelný input je vyšší než viditelná dráha a je vystředěný. */
  .strack {
    --_hit: max(${tv("size-slider")}, ${tv("size-touch")});
  }
  .strack input {
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    width: 100%;
    height: var(--_hit);
    transform: translateY(-50%);
    margin: 0;
    cursor: pointer;
    background: transparent;
    -webkit-appearance: none;
    appearance: none;
    touch-action: pan-y;
    outline: none;
  }
  /* Čára „teď“ v mini grafu s předpovědí (návrhy 31–33). */
  .gnow {
    stroke: ${tv("color-text-muted")};
    stroke-width: 1;
    opacity: 0.6;
  }
  /* Dotyková vrstva nad posuvníkem (parts/slider.ts sliderGuard): stejná plocha jako input. */
  .sguard {
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: var(--_hit);
    transform: translateY(-50%);
    cursor: pointer;
    touch-action: pan-y;
    -webkit-tap-highlight-color: transparent;
  }
  .strack input::-webkit-slider-runnable-track {
    height: var(--_hit);
    background: transparent;
  }
  .strack input::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: var(--_tw);
    height: var(--_th);
    margin-top: calc((var(--_hit) - var(--_th)) / 2);
    border-radius: var(--_tr, ${tv("radius-thumb")});
    border: var(--_tb, 0) solid ${tv("color-thumb")};
    background: var(--_tbg, ${tv("color-thumb")});
    box-shadow: ${tv("shadow-thumb")};
    transition: transform ${tv("motion-fast")} ${tv("motion-ease")};
  }
  .strack input:active::-webkit-slider-thumb {
    transform: scale(1.05);
  }
  .strack input::-moz-range-track {
    height: var(--_hit);
    background: transparent;
  }
  .strack input::-moz-range-thumb {
    width: var(--_tw);
    height: var(--_th);
    border-radius: var(--_tr, ${tv("radius-thumb")});
    border: var(--_tb, 0) solid ${tv("color-thumb")};
    background: var(--_tbg, ${tv("color-thumb")});
    box-shadow: ${tv("shadow-thumb")};
  }
  /* Rámeček fokusu kolem viditelné dráhy, ne kolem vyšší dotykové plochy. */
  .strack:has(input:focus-visible) {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  .slider.pending .strack input::-webkit-slider-thumb {
    animation: vi-pulse 0.9s ease-in-out infinite alternate;
  }

  /* ---------- vzhledy posuvníku (tokens/control-looks.ts) ---------- */
  /* Palec: kolečko (aspoň tak velké jako dráha), pilulka, kroužek, žádný. */
  .slider.thumb-circle .strack,
  .slider.thumb-ring .strack {
    --_tw: max(${tv("size-slider")}, calc(${tv("size-thumb")} * 1.4));
    --_th: var(--_tw);
    --_tr: 50%;
  }
  .slider.thumb-ring .strack {
    --_tb: calc(${tv("size-thumb")} / 4);
    --_tbg: transparent;
  }
  .slider.thumb-pill .strack {
    --_tw: calc(${tv("size-thumb")} * 2.4);
    --_tr: ${tv("size-slider")};
  }
  .slider.thumb-none .strack input::-webkit-slider-thumb {
    opacity: 0;
  }
  .slider.thumb-none .strack input::-moz-range-thumb {
    opacity: 0;
  }
  /* Výplň: přechod akcentů, duha, termostat (horní vrstva zakryje zbytek dráhy). */
  .slider.fill-gradient .strack,
  .slider.fill-rainbow .strack,
  .slider.fill-thermo .strack {
    background:
      linear-gradient(90deg, transparent var(--_fill), ${tv("color-track")} var(--_fill)),
      var(--_fillbg);
  }
  .slider.fill-gradient .strack {
    --_fillbg: linear-gradient(90deg, ${tv("color-accent-1")}, ${tv("color-accent-2")}, ${tv("color-accent-3")});
  }
  .slider.fill-rainbow .strack {
    --_fillbg: var(--vi-gradient-rainbow, linear-gradient(90deg, #ff5f5f, #ffb43a, #f6e05e, #5fd38d, #35c6ff, #8b7bff, #ff4fa3));
  }
  .slider.fill-thermo .strack {
    --_fillbg: linear-gradient(90deg, ${tv("color-accent-1")}, ${tv("color-light")} 45%, ${tv("status-warn")} 75%, ${tv("status-crit")});
  }
  /* Tečky předvoleb jako čárky, nebo žádné. */
  .slider.ticks-line .tick {
    width: calc(${tv("border-width")} * 2);
    height: 60%;
    margin: 0 0 0 calc(${tv("border-width")} * -1);
    top: 20%;
    border-radius: ${tv("border-width")};
  }
  .slider.ticks-none .ticks {
    display: none;
  }
  /* Popisek: skrytý, nebo uvnitř dráhy (čte se nad výplní). */
  /* Svislý posuvník: celá dráha se otočí o 90° (styly, tečky i táhnutí zůstanou stejné),
     popisek a hodnota jsou pod ní. Délka = token slider-length. */
  .slider.vertical {
    display: grid;
    justify-items: center;
    gap: ${tv("space-row")};
  }
  .slider.vertical .vbox {
    position: relative;
    width: max(${tv("size-slider")}, ${tv("size-touch")});
    height: ${tv("slider-length")};
  }
  .slider.vertical .strack {
    position: absolute;
    left: 50%;
    top: 50%;
    width: ${tv("slider-length")};
    transform: translate(-50%, -50%) rotate(-90deg);
  }
  .slider.vertical .strack input {
    touch-action: none;
  }
  /* Přes svislý posuvník se roluje stránka; tah z palce nebo po podržení zastaví sliderGuard (koment 407). */
  .slider.vertical .sguard {
    touch-action: manipulation;
  }
  .slider.vertical .nums span {
    transform: translateX(-50%) rotate(90deg);
  }
  .slider.vertical .srow {
    flex-direction: column;
    align-items: center;
    gap: 0;
    margin: 0;
    text-align: center;
    font-size: ${tv("font-size-small")};
  }
  /* Svislý posuvník rostoucí dolů (Rolety otočené: zavření shora, návrh 29). */
  .slider.vertical.down .strack {
    transform: translate(-50%, -50%) rotate(90deg);
  }
  .slider.vertical.down .nums span {
    transform: translateX(-50%) rotate(-90deg);
  }
  /* Výplň jako roleta (návrh 29, bod 2): zakrytá část je nad palcem, otevřeno = prázdné okno. */
  .slider.blind.bend .strack {
    background: linear-gradient(
      90deg,
      ${tv("color-track")} 0,
      ${tv("color-track")} var(--_fill),
      var(--vi-slider-fill-color, var(--_state)) var(--_fill),
      var(--vi-slider-fill-color, var(--_state)) 100%
    );
  }
  /* Kreslené lamely ve výplni: příčné čárky jen přes zakrytou část. */
  .slider.blind.slats .strack::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    background: repeating-linear-gradient(
      90deg,
      transparent 0,
      transparent calc(var(--vi-slider-slat, 7px) - ${tv("border-width")} * 1.5),
      color-mix(in srgb, ${tv("color-track")} 75%, transparent) calc(var(--vi-slider-slat, 7px) - ${tv("border-width")} * 1.5),
      color-mix(in srgb, ${tv("color-track")} 75%, transparent) var(--vi-slider-slat, 7px)
    );
    clip-path: inset(0 calc(100% - var(--_fill)) 0 0);
  }
  .slider.blind.slats.bend .strack::after {
    clip-path: inset(0 0 0 var(--_fill));
  }
  /* Karta se svislými posuvníky: vedle těla karty (ovladač a předvolby), nebo v řadě vedle sebe. */
  .vlayout {
    display: flex;
    align-items: center;
    gap: ${tv("space-gap")};
    margin-top: ${tv("space-gap")};
  }
  .vlayout > .body {
    flex: 1;
    min-width: 0;
    margin-top: 0;
  }
  /* Svislý posuvník, který vyplní výšku sousedního obsahu (komenty 417, 418): dráha je dlouhá jako
     místo nad popisem (VFitController v parts/slider.ts), popis je hned pod ní. Termostat: rodič .vfill. */
  .vfill > .slider.vertical {
    display: flex;
    flex-direction: column;
    align-items: center;
    margin: 0;
  }
  .vfill > .slider.vertical > .vbox,
  .vlayout:has(> .slider.vertical:first-child + .body > .presets:only-child) > .slider.vertical > .vbox {
    flex: 1 1 auto;
    height: auto;
    min-height: calc(${tv("size-touch")} * 2);
    contain: size;
  }
  /* Svislý posuvník vedle samotných předvoleb (komenty 414, 415, 418): panel má výšku podle předvoleb,
     dráha posuvníku je stejně vysoká jako panel (aspoň 2,5 dotykové plochy) a popis je pod ní. */
  .vlayout:has(> .slider.vertical:first-child + .body > .presets:only-child) {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    column-gap: ${tv("space-gap")};
    row-gap: ${tv("space-row")};
    align-items: stretch;
  }
  .vlayout:has(> .slider.vertical:first-child + .body > .presets:only-child) > .slider.vertical {
    display: contents;
  }
  .vlayout:has(> .slider.vertical:first-child + .body > .presets:only-child) > .slider.vertical > .vbox {
    grid-area: 1 / 1;
    min-height: calc(${tv("size-touch")} * 2.5);
  }
  .vlayout:has(> .slider.vertical:first-child + .body > .presets:only-child) > .slider.vertical > .srow {
    grid-area: 2 / 1;
  }
  .vlayout:has(> .slider.vertical:first-child + .body > .presets:only-child) > .body {
    grid-area: 1 / 2;
  }
  .vlayout > .body > .presets.inline:only-child {
    height: 100%;
    align-content: center;
  }
  .vrow {
    display: flex;
    justify-content: center;
    gap: ${tv("space-gap")};
  }
  .slider.label-hidden .srow {
    display: none;
  }
  .slider.label-inside .strack .srow {
    position: absolute;
    inset: 0;
    margin: 0;
    padding: 0 calc(var(--_tw) + ${tv("space-row")});
    align-items: center;
    z-index: 1;
    pointer-events: none;
    font-size: ${tv("font-size-small")};
    text-shadow: 0 0 ${tv("size-tick")} color-mix(in srgb, ${tv("color-on-light")} 70%, transparent);
  }
  /* Dílky dráhy: maska (barva masky nic nebarví, určuje jen průhlednost), mezera = 3× okraj. */
  .slider.seg .strack {
    --_gap: calc(${tv("border-width")} * 3);
    -webkit-mask-image: repeating-linear-gradient(90deg, ${tv("color-light")} 0, ${tv("color-light")} calc(100% / var(--_seg) - var(--_gap)), transparent calc(100% / var(--_seg) - var(--_gap)), transparent calc(100% / var(--_seg)));
    mask-image: repeating-linear-gradient(90deg, ${tv("color-light")} 0, ${tv("color-light")} calc(100% / var(--_seg) - var(--_gap)), transparent calc(100% / var(--_seg) - var(--_gap)), transparent calc(100% / var(--_seg)));
  }
  /* Skleněná dráha. */
  .slider.glass .strack {
    -webkit-backdrop-filter: blur(${tv("glass-blur")});
    backdrop-filter: blur(${tv("glass-blur")});
  }

  /* ---------- styly posuvníku (Pravítko, Rádio, Měřák, LED, Tečky) ----------
     Dráhu kreslí styl; neviditelný posuvník nad ní se táhne stejně (palec bez šířky). */
  .slider:not(.st-vi):not(.st-neumorph):not(.st-metal) .strack {
    --_tw: 0px;
    background: transparent;
    box-shadow: none;
  }
  .slider:not(.st-vi):not(.st-neumorph):not(.st-metal) .strack input::-webkit-slider-thumb {
    opacity: 0;
  }
  .slider:not(.st-vi):not(.st-neumorph):not(.st-metal) .strack input::-moz-range-thumb {
    opacity: 0;
  }
  .slider:not(.st-vi):not(.st-neumorph):not(.st-metal) .ticks {
    display: none;
  }
  /* Stupnice z jednotlivých čárek (Pravítko, Jemná, Rádio, Čísla): čárky, čísla i značka
     sdílejí stejné polohy, takže čísla sedí přesně pod dlouhými čárkami. */
  .slider.st-ruler .strack,
  .slider.st-fine .strack,
  .slider.st-radio .strack,
  .slider.st-numbers .strack {
    --_pad: 5%;
  }
  .scale,
  .nums {
    position: absolute;
    top: 0;
    bottom: 0;
    left: var(--_pad);
    right: var(--_pad);
    pointer-events: none;
  }
  .scale i {
    position: absolute;
    bottom: 0;
    height: 50%;
    width: ${tv("border-width")};
    transform: translateX(-50%);
    border-radius: ${tv("border-width")};
    background: ${tv("color-tick")};
  }
  .scale i.big {
    height: 100%;
    width: calc(${tv("border-width")} * 2);
  }
  .scale i.on {
    background: var(--_state);
  }
  .nums span {
    position: absolute;
    bottom: 0;
    transform: translateX(-50%);
    font-size: ${tv("font-size-caption")};
    font-weight: ${tv("font-weight-number")};
    line-height: 1;
    color: ${tv("color-text-muted")};
  }
  .nums span.on {
    color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
  }
  .marker,
  .needle {
    position: absolute;
    top: -12%;
    bottom: -12%;
    left: var(--_fill);
    width: calc(${tv("border-width")} * 3);
    transform: translateX(-50%);
    border-radius: ${tv("border-width")};
    background: ${tv("color-light")};
    box-shadow: 0 0 ${tv("size-dot-glow")} var(--_state);
    pointer-events: none;
    transition: left ${tv("motion-fast")} ${tv("motion-ease")};
  }
  /* Rádio: tmavá stupnice s čísly a červenou ručičkou. */
  .slider.st-radio .strack {
    background: ${tv("color-panel")};
    border-radius: ${tv("radius-thumb")};
    box-shadow: inset 0 0 0 ${tv("border-width")} ${tv("color-highlight")};
  }
  /* Značka stupnice jede po stejné dráze jako čárky (odsazení --_pad). */
  .slider.st-ruler .marker,
  .slider.st-fine .marker,
  .slider.st-numbers .marker,
  .slider.st-radio .needle {
    left: calc(var(--_pad) + var(--p, 0) * (100% - 2 * var(--_pad)));
  }
  .slider.st-radio .scale {
    top: 10%;
    bottom: 50%;
  }
  .slider.st-radio .scale i {
    background: ${tv("color-text-muted")};
  }
  .slider.st-radio .nums {
    bottom: 8%;
  }
  /* Ryska rádia: stejně velká jako dlouhá čárka a zarovnaná dole, jen zvýrazněná. */
  .slider.st-radio .needle {
    top: 10%;
    bottom: 50%;
    width: calc(${tv("border-width")} * 2);
    border-radius: ${tv("border-width")};
    background: ${tv("status-crit")};
    box-shadow: 0 0 ${tv("size-tick")} ${tv("status-crit")};
  }
  /* Ručičkový měřák: barevné pásmo a ručička. */
  .zone {
    position: absolute;
    left: 0;
    right: 0;
    top: 38%;
    height: 24%;
    border-radius: ${tv("radius-slider")};
    background: linear-gradient(90deg, ${tv("color-accent-1")}, ${tv("color-accent-2")}, ${tv("color-accent-3")});
    pointer-events: none;
  }
  .slider.st-gauge .needle {
    top: 0;
    bottom: 0;
    width: calc(${tv("border-width")} * 4);
  }
  /* LED segmenty a tečky: rozsvícené po hodnotu. */
  .blocks {
    position: absolute;
    inset: 0;
    display: flex;
    gap: calc(${tv("border-width")} * 3);
    align-items: stretch;
    pointer-events: none;
  }
  .blocks i {
    flex: 1;
    border-radius: calc(${tv("radius-slider")} / 3);
    background: ${tv("color-track")};
    transition: background ${tv("motion-fast")} ${tv("motion-ease")};
  }
  .blocks i.lit {
    background: var(--_state);
    box-shadow: 0 0 ${tv("size-tick")} color-mix(in srgb, var(--_state) 60%, transparent);
  }
  .slider.st-dots .blocks {
    justify-content: space-between;
    align-items: center;
  }
  .slider.st-dots .blocks i {
    flex: 0 1 calc(${tv("size-slider")} * 0.45);
    min-width: 0;
    aspect-ratio: 1;
    border-radius: 50%;
  }

  /* Jemná stupnice: hustší a tenčí čárky než Pravítko. */
  .slider.st-fine .scale {
    top: 20%;
    bottom: 20%;
  }
  .slider.st-fine .scale i {
    height: 40%;
  }
  .slider.st-fine .scale i.big {
    height: 100%;
    width: ${tv("border-width")};
  }
  /* Čísla pod stupnicí (rozsvícená po hodnotu) a kulatá značka. */
  .slider.st-numbers .scale {
    bottom: 50%;
  }
  .slider.st-numbers .marker {
    top: 0;
    bottom: 50%;
  }
  /* Dvoubarevné tečky: velké a malé se střídají. */
  .slider.st-duo .blocks {
    justify-content: space-between;
    align-items: center;
  }
  /* Velikost i podle délky dráhy, aby se tečky vešly i do krátkého (svislého) posuvníku. */
  .slider.st-duo .blocks i {
    flex: none;
    width: min(calc(${tv("size-slider")} * 0.3), 5.5%);
    aspect-ratio: 1;
    border-radius: 50%;
  }
  .slider.st-duo .blocks i:nth-child(even) {
    width: min(calc(${tv("size-slider")} * 0.14), 2.6%);
    background: ${tv("status-crit")};
    opacity: 0.6;
  }
  .slider.st-duo .blocks i.lit {
    background: var(--_state);
    opacity: 1;
  }
  /* Sloupce: stoupající výška jako u hlasitosti. */
  .slider.st-bars .blocks {
    align-items: flex-end;
    gap: calc(${tv("border-width")} * 3);
  }
  .slider.st-bars .blocks i {
    height: calc(var(--h) * 100%);
    border-radius: ${tv("border-width")};
    background: ${tv("color-track")};
  }
  .slider.st-bars .blocks i.lit {
    background: var(--_state);
    opacity: 1;
    box-shadow: none;
  }
  /* Neumorfní: vtlačená dráha a vystouplý palec. */
  .slider.st-neumorph .strack {
    --_tw: calc(${tv("size-slider")} * 1.6);
    --_tr: ${tv("size-slider")};
    --_tbg: color-mix(in srgb, ${tv("color-light")} 22%, ${tv("color-on-light")});
    border-radius: ${tv("size-slider")};
    background: linear-gradient(
      90deg,
      color-mix(in srgb, var(--_state) 45%, transparent) var(--_fill),
      transparent var(--_fill)
    ),
      ${tv("color-panel")};
    box-shadow:
      inset calc(${tv("border-width")} * 2) calc(${tv("border-width")} * 2) calc(${tv("border-width")} * 5) ${tv("color-panel")},
      inset 0 0 0 ${tv("border-width")} ${tv("color-highlight")};
  }
  .slider.st-neumorph .strack input::-webkit-slider-thumb {
    border: ${tv("border-width")} solid ${tv("color-highlight")};
    box-shadow: ${tv("shadow-disc")};
  }
  .slider.st-neumorph .strack input::-moz-range-thumb {
    border: ${tv("border-width")} solid ${tv("color-highlight")};
    box-shadow: ${tv("shadow-disc")};
  }
  /* Kovový palec (kartáčovaný lesk). */
  .slider.st-metal .strack {
    --_tw: calc(${tv("size-slider")} * 1.2);
    --_th: calc(${tv("size-slider")} * 1.2);
    --_tr: 50%;
    --_tbg: conic-gradient(
      ${tv("color-light")},
      ${tv("color-on-light-muted")},
      ${tv("color-light")},
      ${tv("color-on-light-muted")},
      ${tv("color-light")}
    );
  }

  /* Barevná dráha (barva a teplota barvy světla) má přednost před výplní vzhledu. */
  .slider.has-grad .strack {
    background: var(--vi-slider-gradient);
  }

  /* Zjednodušená podoba karty: posuvníky blíž k sobě. */
  .card.compact .slider {
    margin-top: ${tv("space-row")};
  }

  /* ---------- potvrzovací dialog ---------- */
  .confirm {
    /* Pevně k obrazovce: s absolutní polohou (tak ho dává HA / nový Chrome) zaostření tlačítka
       posunulo celou stránku HA nahoru (27. 11. 2026). */
    position: fixed;
    max-width: min(92vw, ${tv("size-dialog-max")});
    padding: ${tv("space-card")};
    border-radius: ${tv("radius-card")};
    border: ${tv("border-width")} solid ${tv("color-border")};
    background:
      linear-gradient(160deg, ${tv("color-surface-1")}, ${tv("color-surface-3")}),
      linear-gradient(${tv("color-low-base")}, ${tv("color-low-base")}),
      ${tv("color-surface-base")};
    color: ${tv("color-text")};
    font-family: ${tv("font-body")};
    box-shadow: ${tv("shadow-card")};
  }
  .confirm::backdrop {
    /* Bez podbarvení stránky (koment O49). */
    background: transparent;
  }
  .confirm p {
    margin: 0 0 ${tv("space-section")};
    font-size: ${tv("font-size-dialog")};
    font-weight: ${tv("font-weight-label")};
  }
  .cbtns {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: ${tv("space-buttons")};
  }
  .cbtns button {
    min-height: ${tv("size-touch")};
    padding: 0 ${tv("space-section")};
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid ${tv("color-border")};
    background: ${tv("color-control")};
    color: ${tv("color-text")};
    font: inherit;
    cursor: pointer;
  }
  /* Potvrzovací OK (komentář 333): bílé jako vybraná položka (Vzhled → Barvy), nebezpečné akce červeně. */
  .cbtns .ok {
    background: var(--vi-color-selected, ${tv("color-light")});
    border-color: var(--vi-color-selected, ${tv("color-light")});
    color: var(--vi-color-on-selected, ${tv("color-on-light")});
    font-weight: ${tv("font-weight-label")};
  }
  .confirm.danger .ok {
    background: ${tv("status-warn")};
    border-color: ${tv("status-warn")};
  }
  .cbtns button:disabled {
    opacity: ${tv("opacity-unavail")};
    cursor: default;
  }
  /* Okno s poli skriptu (parts/fields-dialog.ts, návrh 26): název vlevo, ovládání vpravo, na úzkém pod sebou. */
  .confirm.fields {
    width: min(92vw, ${tv("size-dialog-max")});
    box-sizing: border-box;
  }
  .fgrid {
    display: grid;
    gap: ${tv("space-panel-gap")};
    margin-bottom: ${tv("space-section")};
    padding: ${tv("space-panel")};
    border-radius: ${tv("radius-panel")};
    background: ${tv("color-panel")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
  }
  .frow {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: ${tv("space-row")};
    min-height: ${tv("size-touch")};
    padding: 0 ${tv("space-panel-gap")};
  }
  .fname {
    min-width: 0;
    font-size: ${tv("font-size-body")};
    font-weight: ${tv("font-weight-label")};
  }
  .fname b {
    color: ${tv("color-text-muted")};
  }
  .fctl {
    display: flex;
    justify-content: flex-end;
    min-width: 0;
    margin-left: auto;
  }
  .frow.wide .fctl {
    flex: 1 1 100%;
  }
  .fctl input,
  .fctl select {
    min-height: ${tv("size-touch")};
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
    padding: 0 ${tv("space-preset-x")};
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid ${tv("color-border")};
    background: ${tv("color-control")};
    color: ${tv("color-text")};
    font: inherit;
  }
  .fctl input:focus-visible,
  .fctl select:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  .cbtns button:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }

  /* ---------- barevné kolo (parts/color-wheel.ts, návrh 34, bod 15) ---------- */
  .cwheel {
    position: relative;
    width: var(--_cw, min(240px, 100%));
    aspect-ratio: 1;
    margin: 0 auto;
    border-radius: 50%;
    background: radial-gradient(circle closest-side, white, transparent), conic-gradient(red, yellow, lime, cyan, blue, magenta, red);
    touch-action: none;
    cursor: crosshair;
  }
  .cwheel[aria-disabled="true"] {
    opacity: ${tv("opacity-unavail")};
    cursor: default;
  }
  .cwheel:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  .cwthumb {
    position: absolute;
    width: calc(${tv("size-thumb")} + 6px);
    height: calc(${tv("size-thumb")} + 6px);
    transform: translate(-50%, -50%);
    border-radius: 50%;
    border: 3px solid ${tv("color-light")};
    box-shadow: ${tv("shadow-thumb")};
    pointer-events: none;
  }

  /* ---------- odezva spuštění (parts/run-feedback.ts, návrh 26) ---------- */
  .rf-run .rf-ico,
  .preset.rf-run .pi,
  .card.rf-run .tile-icon {
    /* Stejný rytmus jako dýchající obrys (vi-rf-breath): ikona i obrys nejjasnější zároveň. */
    animation: vi-rf-run var(--vi-run-pulse-speed, 2.4s) ease-in-out infinite;
  }
  .rf-ok .rf-ico,
  .preset.rf-ok .pi,
  .card.rf-ok .tile-icon {
    animation: vi-rf-ok 0.35s ease-out;
  }
  /* Obal ikony: ✓ leží nad ikonou předem připravená (skrytá), takže se při výměně nic nenačítá a
     nic neprobliká (komenty 348, 350); ukáže se jen třídou rf-on. */
  .rfw {
    position: relative;
    display: inline-grid;
    place-items: center;
    flex: none;
  }
  .rfw > * {
    grid-area: 1 / 1;
  }
  .rfw > .rf-alt,
  .rfw.rf-on > :first-child {
    visibility: hidden;
  }
  .rfw.rf-on > .rf-alt {
    visibility: visible;
  }
  /* Dýchající obrys kruhu za ikonou / čipu (návrh 27, varianta E): po spuštění jeden nádech za 2,4 s,
     během běhu skriptu dýchá dál. Obrys se nerozšiřuje. Barva textu: na tmavém bílá, na světlém tmavá. */
  .erow.rf-ok .eic,
  .echip.rf-ok,
  .card.btn.rf-ok .tile {
    animation: vi-rf-breath var(--vi-run-pulse-speed, 2.4s) ease-in-out 1;
  }
  .erow.rf-run .eic,
  .echip.rf-run,
  .card.btn.rf-run .tile {
    animation: vi-rf-breath var(--vi-run-pulse-speed, 2.4s) ease-in-out infinite;
  }
  @keyframes vi-rf-breath {
    0%,
    100% {
      box-shadow: 0 0 0 calc(${tv("border-width")} * 1.5) color-mix(in srgb, ${tv("color-text")} 15%, transparent);
    }
    50% {
      box-shadow: 0 0 0 calc(${tv("border-width")} * 1.5) color-mix(in srgb, ${tv("color-text")} 85%, transparent);
    }
  }
  .rf-err .rf-ico,
  .preset.rf-err .pi,
  .card.rf-err .tile-icon {
    color: ${tv("status-error-text")};
  }
  @keyframes vi-rf-run {
    0%,
    100% {
      opacity: 0.45;
    }
    50% {
      opacity: 1;
    }
  }
  @keyframes vi-rf-ok {
    from {
      transform: scale(0.6);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .rf-run .rf-ico,
    .preset.rf-run .pi,
    .preset.rf-ok .pi,
    .rf-ok .rf-ico,
    .card.rf-run .tile-icon,
    .card.rf-ok .tile-icon,
    .erow.rf-ok .eic,
    .echip.rf-ok,
    .card.btn.rf-ok .tile,
    .erow.rf-run .eic,
    .echip.rf-run,
    .card.btn.rf-run .tile {
      animation: none;
    }
  }

  /* ---------- plovoucí vrstva (parts/floating.ts) ---------- */
  .float {
    --_gap: ${tv("space-float-gap")};
    --_edge: ${tv("space-float-edge")};
    --_min: ${tv("size-float-min")};
    --_sheet-below: ${tv("size-float-sheet-below")};
    position: fixed;
    inset: auto;
    margin: 0;
    padding: ${tv("space-panel")};
    box-sizing: border-box;
    max-width: calc(100vw - 2 * var(--_edge));
    overflow: auto;
    overscroll-behavior: contain;
    border-radius: ${tv("radius-card")};
    border: ${tv("border-width")} solid ${tv("color-border")};
    background:
      linear-gradient(160deg, ${tv("color-surface-1")}, ${tv("color-surface-3")}),
      ${tv("color-low-base")};
    color: ${tv("color-text")};
    font-family: ${tv("font-body")};
    box-shadow: ${tv("shadow-card")};
    backdrop-filter: blur(${tv("glass-blur")}) saturate(${tv("glass-saturate")});
  }
  .float:popover-open {
    animation: vi-float-in ${tv("motion-fast")} ${tv("motion-ease")};
  }
  .float.up:popover-open {
    animation-name: vi-float-up;
  }
  .float.sheet {
    left: 0;
    right: 0;
    bottom: 0;
    width: auto;
    max-width: none;
    max-height: ${tv("size-float-sheet-max")};
    border-bottom: 0;
    border-radius: ${tv("radius-card")} ${tv("radius-card")} 0 0;
  }
  .float.sheet:popover-open {
    animation-name: vi-float-sheet;
  }
  .float::backdrop {
    background: transparent;
  }
  .float.sheet::backdrop {
    /* Bez podbarvení stránky (koment O49). */
    background: transparent;
  }
  .float .preset {
    min-height: ${tv("size-touch")};
  }
  @keyframes vi-float-in {
    from {
      opacity: 0;
      transform: translateY(calc(-1 * var(--_gap)));
    }
  }
  @keyframes vi-float-up {
    from {
      opacity: 0;
      transform: translateY(var(--_gap));
    }
  }
  @keyframes vi-float-sheet {
    from {
      transform: translateY(100%);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .float:popover-open {
      animation: none;
    }
  }

  /* ---------- přepínač nad posuvníkem (Bílá | Barva, Horní | Dolní | Obě) ---------- */
  .lt-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: ${tv("space-row")};
    /* Odstup od ovladače nahoře stejný jako od posuvníku dole. */
    margin: ${tv("space-section")} 0 0;
    font-size: ${tv("font-size-body")};
  }
  .lt-head + .slider {
    margin-top: ${tv("space-section")};
  }
  ${segmentStyles}
  .lt-head .lt-seg {
    margin-top: 0;
  }
  /* Tlačítko barevného kola vedle Bílá | Barva (návrh 34, bod 15): přepínač se zúží, tlačítko zůstane v řádku. */
  .lt-head:has(.lt-wbtn) .lt-seg.fill {
    width: auto;
    flex: 1 1 0;
  }
  .lt-wbtn {
    flex: none;
    display: grid;
    place-items: center;
    width: ${tv("size-touch")};
    height: ${tv("size-touch")};
    padding: 0;
    border: ${tv("border-width")} solid ${tv("color-border")};
    border-radius: 50%;
    background: ${tv("color-control")};
    cursor: pointer;
  }
  .lt-wbtn.on {
    border-color: ${tv("color-light")};
  }
  .lt-wbtn:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  .lt-wico {
    width: 60%;
    height: 60%;
    border-radius: 50%;
    background: radial-gradient(circle closest-side, white, transparent), conic-gradient(red, yellow, lime, cyan, blue, magenta, red);
  }
  .lt-wheel {
    margin-top: ${tv("space-section")};
    padding: ${tv("space-gap-small")};
  }
  .float .lt-wheel {
    margin: 0;
    width: min(240px, 70vw);
  }

  /* ---------- minimalistická podoba: ikona a posuvník v řadě, název a hodnota nad nimi ---------- */
  .card.min .mtop {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: ${tv("space-row")};
    margin-bottom: ${tv("space-label")};
  }
  .card.min.swap .mtop {
    flex-direction: row-reverse;
  }
  .card.min .mname {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: var(--vi-font-size-title-small, calc(var(--vi-font-size-title, 22px) * 0.86));
    font-weight: ${tv("font-weight-title")};
  }
  .card.min .mval {
    flex: none;
    font-size: ${tv("font-size-body")};
    font-weight: ${tv("font-weight-number")};
    color: ${tv("color-text")};
  }
  .card.min .mval.clickable {
    cursor: pointer;
  }
  .card.min .mrow {
    display: flex;
    align-items: center;
    gap: ${tv("space-gap")};
  }
  .card.min.swap .mrow {
    flex-direction: row-reverse;
  }
  .card.min .mslider {
    flex: 1;
    min-width: 0;
  }
  .card.min .mslider .slider {
    margin-top: 0;
  }
  .card.min .mslider .srow {
    display: none;
  }

  /* Nízká minimalistická podoba (Světlo, komenty O1–O3, O57, O58, O60): nahoře název od levého okraje
     a přepínač vpravo (výška řady podle tvaru přepínače), pod nimi menší ikona v rovině s posuvníkem, který
     se roztáhne až k pravému okraji; u dvou posuvníků je ikona na jejich středu.
     Malá / Střední / Velká mění rozměry, ne zvětšení celé karty, ať text zůstane čitelný. */
  .card.min.tight {
    --_mk: 0.62;
    --_ms: 0.66;
    --_mpad: 0.62;
    --_mslider: ${tv("size-slider")};
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-areas: "top top sw" "ic sl sl";
    align-items: center;
    column-gap: calc(${tv("space-gap")} * 0.8);
    row-gap: calc(${tv("space-label")} * 0.5);
    /* Koment O65: vodorovně o něco víc vzduchu (dřív +0,15). */
    padding: calc(${tv("space-card")} * var(--_mpad)) calc(${tv("space-card")} * (var(--_mpad) + 0.4));
    zoom: 1;
  }
  :host([data-msize="s"]) .card.min.tight {
    --_mk: 0.52;
    --_ms: 0.48;
    --_mpad: 0.42;
    row-gap: calc(${tv("space-label")} * 0.3);
  }
  :host([data-msize="l"]) .card.min.tight {
    --_mk: 0.78;
    --_ms: 0.85;
    --_mpad: 0.8;
  }
  .card.min.tight.swap {
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-areas: "sw top top" "sl sl ic";
  }
  /* Skrytá hlavní ikona: posuvník od levého okraje. */
  .card.min.tight.noic {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: "top sw" "sl sl";
  }
  .card.min.tight.noic.swap {
    grid-template-areas: "sw top" "sl sl";
  }
  /* Nízká bez vypínače (návrh 48): hodnota končí v rovině s posuvníkem. */
  .card.min.tight.nosw {
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas: "top top" "ic sl";
  }
  .card.min.tight.nosw.swap {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: "top top" "sl ic";
  }
  .card.min.tight.nosw.noic,
  .card.min.tight.nosw.noic.swap {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: "top" "sl";
  }
  .card.min.tight.taps {
    cursor: pointer;
  }
  .card.min.tight .mname[role="button"]:focus-visible {
    outline: 2px solid ${tv("color-accent-1")};
    outline-offset: 2px;
  }
  .card.min.tight .mtop {
    grid-area: top;
    margin-bottom: 0;
  }
  .card.min.tight .mname {
    font-size: ${tv("font-size-body")};
    line-height: 1.25;
  }
  :host([data-msize="l"]) .card.min.tight .mname {
    font-size: var(--vi-font-size-title-small, calc(var(--vi-font-size-title, 22px) * 0.86));
  }
  .card.min.tight .mrow {
    display: contents;
  }
  .card.min.tight .tile,
  .card.min.tight .tile-ring {
    grid-area: ic;
  }
  .card.min.tight .tile {
    width: calc(var(--vi-size-tile-minimal, ${tv("size-tile")}) * var(--_mk));
    height: calc(var(--vi-size-tile-minimal, ${tv("size-tile")}) * var(--_mk));
  }
  .card.min.tight .mslider {
    grid-area: sl;
    --vi-size-slider: calc(var(--_mslider) * var(--_ms));
  }
  .card.min.tight .btns {
    grid-area: sw;
    align-self: center;
  }
  .card.min.tight .err {
    grid-column: 1 / -1;
  }
  /* Dotyková plocha jen do mezery pod názvem, nesahá do názvu ani do druhého posuvníku. */
  .card.min.tight .mslider .strack {
    --_hit: var(--vi-size-slider);
  }
  .card.min.tight:has(.mparts) .rbtn::after {
    inset: min(0px, calc((min(${tv("size-touch")}, var(--vi-size-touch-tight, 44px)) - ${tv("size-button")}) / -2));
  }
  /* Těsné řady (dva posuvníky pod sebou): při velkých dotykových plochách nejvýš základních 44 px, ať plocha
     nesahá do souseda. */
  .card.min .mparts .strack,
  .erow .strack {
    --_hit: max(var(--vi-size-slider, ${tv("size-slider")}), min(${tv("size-touch")}, var(--vi-size-touch-tight, 44px)));
  }
  /* Dvě části svítidla: řada = název, posuvník, hodnota (koment O24). */
  .card.min .mparts {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: calc(${tv("space-label")} * 0.5) ${tv("space-label")};
  }
  /* Skrytá hodnota: bez prázdného sloupce, posuvníky končí pod přepínačem jako u jednoho světla (Jídelní stůl). */
  .card.min .mparts:not(:has(.mpval)) {
    grid-template-columns: auto minmax(0, 1fr);
  }
  .card.min .mpart {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
  }
  .card.min .mpart .slider {
    grid-column: 2;
  }
  /* Ikona ke každému světlu (koment O73): před názvem části, svítí podle svého světla. */
  .card.min .mpname:has(.mpicon) {
    display: inline-flex;
    align-items: center;
    gap: calc(${tv("space-label")} * 0.6);
  }
  .card.min .mpicon {
    flex: none;
    --vi-icon-size: calc(var(--vi-size-tile-minimal, ${tv("size-tile")}) * 0.5);
  }
  /* Ikona bez kresby Vi (ikona HA nebo jiné sady) svítí aspoň barvou žárovky (koment O361). */
  .card.min .mpart.on .mpicon {
    --vi-icon-plain-color: var(--_state);
  }
  .card.min .mpname,
  .card.min .mpval {
    font-size: ${tv("font-size-small")};
    color: ${tv("color-text-muted")};
    white-space: nowrap;
  }
  /* Zapnutá karta: názvy a hodnoty leží přímo v barevné záři, tlumený text by na ní zanikl. */
  .card.min.on .mpart.on :is(.mpname, .mpval) {
    color: ${tv("color-text")};
  }
  .card.min .mpval {
    font-weight: ${tv("font-weight-number")};
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .card.min .mpart.on .mpval {
    color: ${tv("color-text")};
  }

  /* Velikost ikony pro zjednodušenou a minimalistickou podobu (bez volby jako normální). */
  .card.compact .tile {
    width: var(--vi-size-tile-compact, ${tv("size-tile")});
    height: var(--vi-size-tile-compact, ${tv("size-tile")});
  }
  .card.min .tile {
    width: var(--vi-size-tile-minimal, ${tv("size-tile")});
    height: var(--vi-size-tile-minimal, ${tv("size-tile")});
  }

  /* ---------- šířka karty ---------- */
  @container (max-width: 300px) {
    .body {
      grid-template-columns: 1fr;
    }
    .title {
      font-size: var(--vi-font-size-title-small, calc(var(--vi-font-size-title, 22px) * 0.86));
    }
    .rbtn.more {
      display: none;
    }
    .tile {
      width: var(--vi-size-tile-small, calc(var(--vi-size-tile, 56px) * 0.86));
      height: var(--vi-size-tile-small, calc(var(--vi-size-tile, 56px) * 0.86));
      border-radius: ${tv("radius-tile-small")};
    }
  }
  /* Se svislým posuvníkem vedle je na ovladač a předvolby vedle sebe málo místa. */
  @container (max-width: 459px) {
    .vlayout > .body {
      grid-template-columns: 1fr;
    }
  }
  @container (min-width: 560px) {
    .title {
      font-size: var(--vi-font-size-title-large, calc(var(--vi-font-size-title, 22px) * 1.09));
    }
    .body {
      gap: ${tv("space-gap-large")};
    }
  }
  ${partsWheelStyles}
`;
