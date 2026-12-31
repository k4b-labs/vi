// Styly editoru. Editor leží v dialogu HA, proto barvy berou zálohu z motivu HA
// (pole, text, oddělovače); vlastní tokeny Vi mají přednost.
import { safeArea } from "../core/safe-area";
import { css } from "lit";
import { tv } from "../tokens/tokens";

export const editorStyles = css`
  :host {
    display: grid;
    gap: ${tv("space-row")};
    --_text: var(--vi-color-field-text, var(--primary-text-color, currentColor));
    --_muted: var(--vi-color-field-muted, var(--secondary-text-color, currentColor));
    --_line: var(--vi-color-field-border, var(--divider-color, rgba(127, 127, 127, 0.4)));
    --_field: var(--vi-color-field, var(--card-background-color, transparent));
    --_accent: var(--vi-color-field-accent, var(--primary-color, ${tv("color-accent-1")}));
    color: var(--_text);
  }
  * {
    box-sizing: border-box;
  }
  [hidden] {
    display: none !important;
  }
  /* Každá sekce je samostatný rámeček; otevřená má zvýrazněný nadpis (lepší orientace). */
  .section {
    border: ${tv("border-width")} solid var(--_line);
    border-radius: ${tv("radius-row")};
    background: color-mix(in srgb, var(--_text) 3%, transparent);
    /* Bez overflow: hidden – rozbalovací seznamy (výběr entity) musí přesahovat sekci. */
  }
  .sec-head {
    border-radius: ${tv("radius-row")};
  }
  .open .sec-head {
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }
  .section.open {
    border-color: color-mix(in srgb, var(--_accent) 55%, var(--_line));
  }
  .open .sec-head {
    background: color-mix(in srgb, var(--_accent) 14%, transparent);
    border-bottom: ${tv("border-width")} solid var(--_line);
  }
  .sec-title {
    display: inline-flex;
    align-items: center;
    gap: ${tv("space-row")};
  }
  .sec-icon {
    --vi-icon-size: ${tv("size-button-icon")};
    color: var(--_muted);
  }
  .open .sec-icon {
    color: var(--_accent);
  }
  h3 {
    margin: 0;
  }
  .sec-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    min-height: ${tv("size-touch")};
    padding: 0 ${tv("space-row")};
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    font-size: ${tv("font-size-body")};
    font-weight: ${tv("font-weight-title")};
    cursor: pointer;
  }
  .chev {
    transition: transform ${tv("motion-base")} ${tv("motion-ease")};
  }
  .open .chev {
    transform: rotate(90deg);
  }
  .sec-body {
    display: grid;
    /* Sloupec nikdy širší než sekce (kontrola editoru na telefonu, komentáře 329, 330). */
    grid-template-columns: minmax(0, 1fr);
    gap: ${tv("space-section")};
    /* Víc místa u okrajů sekce (připomínky 29–31). */
    padding: ${tv("space-section")} ${tv("space-section")} calc(${tv("space-section")} * 1.25);
  }
  .field {
    display: grid;
    gap: ${tv("space-panel")};
  }
  .field.row {
    grid-template-columns: 1fr auto;
    align-items: center;
  }
  .label {
    font-weight: ${tv("font-weight-label")};
  }
  .hint {
    font-size: ${tv("font-size-small")};
    color: var(--_muted);
  }
  .hint.full {
    grid-column: 1 / -1;
  }
  .hint.warn {
    color: var(--vi-color-field-warn, var(--warning-color, ${tv("status-warn")}));
  }
  /* Animace podle stavu: řádek předvolby jako v seznamu předvoleb (ikona / hodnota, název, entita). */
  .pr-title {
    display: flex;
    align-items: center;
    gap: ${tv("space-row")};
    min-width: 0;
  }
  /* Popisek řádku (návrh 23): název tučně, doplněk šedě hned za ním. */
  .pr-title > span:last-child {
    display: flex;
    align-items: baseline;
    gap: ${tv("space-row")};
    min-width: 0;
  }
  .pr-title b {
    flex: none;
  }
  .pr-title small {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--_muted);
    font-size: ${tv("font-size-small")};
    font-weight: normal;
  }
  .pr-icon {
    --vi-icon-size: ${tv("size-button-icon")};
    flex: none;
  }
  .pr-text {
    min-width: 2.5em;
    color: var(--_muted);
  }
  /* Písmo: pozice X a Y vedle sebe. */
  .xy {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: ${tv("space-row")};
  }
  /* Obsah: přepínač textu a pod ním jeho vlastní text patří k sobě. */
  .text-item {
    display: grid;
    gap: ${tv("space-status-top")};
    padding-bottom: ${tv("space-panel")};
    border-bottom: ${tv("border-width")} solid var(--_line);
  }
  .text-item:last-child {
    border-bottom: 0;
  }
  .group-title {
    margin: ${tv("space-label")} 0 0;
    font-size: ${tv("font-size-small")};
    font-weight: ${tv("font-weight-title")};
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--_muted);
  }
  /* Sekce Vzhled: každá skupina je rozbalovací panel se stavem (výchozí / vlastní). */
  /* Pole, která patří k sobě (položka seznamu, mez ekvitermy, stupeň, tlačítko…), jsou v jednom
     rámečku s nadpisem – na první pohled je vidět, co k čemu patří (připomínky 6, 13, 16). */
  .group {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: ${tv("space-section")};
    /* Víc místa nahoře a dole, ať se okraj nedotýká textů a polí (připomínka 27). */
    padding: calc(${tv("space-section")} * 1.25) ${tv("space-section")};
    border: ${tv("border-width")} solid var(--_line);
    border-left: 3px solid color-mix(in srgb, var(--_accent) 60%, var(--_line));
    border-radius: ${tv("radius-row")};
    background: color-mix(in srgb, var(--_text) 3%, transparent);
  }
  /* Jedna podmínka potrubí (koment O37): vlastní blok, i v úzkém editoru bez přesahu. */
  .cond {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: ${tv("space-section")};
  }
  .group.cond {
    padding: ${tv("space-panel")};
  }
  .group-head {
    margin: 0;
    font-size: ${tv("font-size-body")};
    font-weight: ${tv("font-weight-title")};
    color: var(--_text);
  }
  /* Části schématu (editor Topení): víc místa mezi ikonou a názvem (připomínka 49). */
  details.part-item > summary {
    min-height: ${tv("size-touch")};
    cursor: pointer;
  }
  /* Křížek pro odebrání části přímo v řádku (připomínka 56). */
  /* Řádek štítku stavu: přepínač a šipky pořadí (editor Topení, připomínka 62). */
  .tag-row {
    display: flex;
    align-items: center;
    gap: ${tv("space-row")};
  }
  .tag-row > :first-child {
    flex: 1;
  }
  /* Tělo položky schématu: mezery mezi poli (připomínky 80, 81). */
  .part-body {
    display: grid;
    gap: ${tv("space-section")};
  }
  /* Uzel s barvou jako ve schématu (připomínka 90). */
  .node-head {
    display: flex;
    align-items: center;
    gap: ${tv("space-row")};
  }
  .node-dot {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    border: 2px solid var(--_nc);
    flex: none;
  }
  /* Řádek s úchytem ⠿ vlevo (komentář 227, sdílený díl editor/row-drag.ts): jako vi-action-list. */
  .drow {
    display: grid;
    grid-template-columns: ${tv("size-touch")} minmax(0, 1fr);
    gap: ${tv("space-panel")};
    align-items: start;
    transition: transform ${tv("motion-fast")} ${tv("motion-ease")};
  }
  .drow + .drow {
    margin-top: ${tv("space-panel")};
  }
  .drow > details {
    min-width: 0;
    margin: 0;
  }
  .drow.dragging {
    position: relative;
    z-index: 2;
    transition: none;
    box-shadow: ${tv("shadow-control")};
    border-radius: ${tv("radius-row")};
  }
  .drag-handle {
    width: ${tv("size-touch")};
    min-height: ${tv("size-touch")};
    padding: 0;
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid var(--_line);
    background: var(--_field);
    color: inherit;
    font: inherit;
    font-size: 1.1em;
    cursor: grab;
    touch-action: none;
    -webkit-user-select: none;
    user-select: none;
    opacity: 0.7;
  }
  .drow.dragging > .drag-handle {
    cursor: grabbing;
  }
  /* Úpravy schématu Vlastní přes celou obrazovku (komentáře 213, 219, 220): obrázek nahoře, na PC pod ním seznamy. */
  .ifs:popover-open {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: calc(${tv("space-row")} + ${safeArea("top")}) max(${tv("space-row")}, ${safeArea("right")}) max(${tv("space-row")}, ${safeArea("bottom")}) max(${tv("space-row")}, ${safeArea("left")});
    border: 0;
    box-sizing: border-box;
    overflow: auto;
    background: ${tv("color-surface-base")};
    color: var(--_text);
  }
  .ifs-card > * {
    display: block;
  }
  /* Lišta celé obrazovky Zjednodušeného schématu (jako u schématu Vlastní). */
  .ifs-card > .sfs-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: ${tv("space-row")};
    margin-bottom: ${tv("space-row")};
  }
  .sfs-bar > button,
  .sfs-bar > .sadd,
  .sfs-bar > .spick {
    min-height: ${tv("size-touch")};
    margin: 0;
  }
  .sfs-bar > .sadd,
  .sfs-bar > .spick {
    /* Koment 496: výběr užší, vedle něj Přidat položku schématu. */
    max-width: min(260px, 40%);
    padding: 0 ${tv("space-row")};
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid var(--_accent);
    background: var(--_field);
    color: var(--_text);
    font: inherit;
  }
  .sfs-bar > button.done {
    padding: 0 ${tv("space-section")};
    border: 0;
    border-radius: ${tv("radius-row")};
    background: var(--_accent);
    color: ${tv("color-on-light")};
    font: inherit;
    font-weight: ${tv("font-weight-title")};
    cursor: pointer;
  }
  /* Komenty 531, 532: × Odstranit vždy červené (jako na fotce, komentáře 238, 239). */
  .sfs-bar > button.del {
    border: 0;
    background: color-mix(in srgb, var(--vi-color-danger, #ff5d5d) 85%, transparent);
    color: ${tv("color-on-light")};
  }
  .sfs-bar > .gear.on,
  .sfs-bar > button.on {
    background: var(--_accent);
    color: ${tv("color-on-light")};
  }
  /* Návrh 15: panel ⚙ vpravo vedle obrázku (dotyk na šířku), roluje se, Uložit přilepené dole. */
  .ifs.ipanel:popover-open {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 46%;
    gap: ${tv("space-row")};
    align-items: start;
    overflow: hidden;
  }
  /* #278: telefon na výšku – nastavení pod schématem, posouvá se jen panel. */
  @media (orientation: portrait) {
    .ifs.ipanel:popover-open {
      display: flex;
      flex-direction: column;
    }
    .ifs.ipanel:popover-open > .ifs-card {
      flex: none;
    }
    .ifs.ipanel:popover-open > .ifs-panel {
      flex: 1;
      min-height: 0;
      height: auto;
    }
  }
  .ifs-panel {
    height: calc(100vh - ${tv("space-row")} - ${safeArea("top")} - max(${tv("space-row")}, ${safeArea("bottom")}));
    overflow: auto;
    display: flex;
    flex-direction: column;
    border: ${tv("border-width")} solid var(--_line);
    border-radius: ${tv("radius-row")};
    background: var(--_field);
  }
  .ifp-head {
    padding: ${tv("space-row")};
    font-weight: ${tv("font-weight-title")};
    border-bottom: ${tv("border-width")} solid var(--_line);
  }
  .ifp-body {
    flex: 1;
    padding: 0 ${tv("space-row")} ${tv("space-row")};
  }
  .ifp-save {
    position: sticky;
    bottom: 0;
    display: flex;
    justify-content: flex-end;
    padding: ${tv("space-row")};
    background: var(--_field);
    border-top: ${tv("border-width")} solid var(--_line);
  }
  .ifp-save > button {
    min-height: ${tv("size-touch")};
    padding: 0 ${tv("space-section")};
    border: 0;
    border-radius: ${tv("radius-row")};
    background: var(--_accent);
    color: ${tv("color-on-light")};
    font: inherit;
    font-weight: ${tv("font-weight-title")};
    cursor: pointer;
  }
  .ifs-lists {
    max-width: 1100px;
    margin: ${tv("space-section")} auto 0;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(380px, 1fr));
    gap: ${tv("space-section")};
    align-items: start;
  }
  .ifs-lists > details.subsec {
    margin: 0;
  }
  /* Bazén (koment 485): třetí sloupec Plochy na fotce. */
  .ifs-lists.three {
    max-width: 1500px;
    grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  }
  .ifs-lists.three > details:not([open]) {
    align-self: start;
  }
  /* Komenty 510, 511, 516, 517: čtyři sloupce (Dlaždice, Potrubí, Tlačítka, Pilulky / Cesty, Štítky a pilulky, Tlačítka, Plochy). */
  .ifs-lists.wide {
    max-width: 1700px;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  }
  /* Komentář 251: na PC se seznamy posouvají samy, obrázek nahoře zůstane stát. */
  @media (min-width: 800px) {
    .ifs:not(.ipanel):popover-open {
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .ifs:not(.ipanel):popover-open > .ifs-card {
      flex: none;
    }
    .ifs:not(.ipanel):popover-open > .ifs-lists {
      flex: 1;
      min-height: 0;
      width: 100%;
      grid-template-rows: minmax(0, 1fr);
      align-items: stretch;
    }
    .ifs:not(.ipanel):popover-open > .ifs-lists > * {
      min-height: 0;
      max-height: 100%;
      overflow: auto;
      overscroll-behavior: contain;
    }
    /* Koment 518: sbalený sloupec nezůstane velkým prázdným rámečkem. */
    .ifs:not(.ipanel):popover-open > .ifs-lists > details:not([open]) {
      align-self: start;
    }
  }
  /* Koment 524: na PC seznamy vpravo vedle schématu, pod sebou, sbalené; posouvá se jen sloupec seznamů. */
  @media (min-width: 800px) and (pointer: fine) {
    .ifs:not(.ipanel):popover-open {
      display: grid;
      grid-template-columns: minmax(0, 1fr) clamp(320px, 26vw, 460px);
      grid-template-rows: minmax(0, 1fr);
      gap: ${tv("space-section")};
      align-items: start;
    }
    .ifs:not(.ipanel):popover-open > .ifs-card {
      min-width: 0;
      max-height: 100%;
      overflow: auto;
    }
    .ifs:not(.ipanel):popover-open > .ifs-lists,
    .ifs:not(.ipanel):popover-open > .ifs-lists.wide,
    .ifs:not(.ipanel):popover-open > .ifs-lists.three {
      max-width: none;
      max-height: 100%;
      margin: 0;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: none;
      align-content: start;
      align-items: start;
      gap: ${tv("space-row")};
      overflow: auto;
      overscroll-behavior: contain;
    }
    .ifs:not(.ipanel):popover-open > .ifs-lists > * {
      max-height: none;
      overflow: visible;
    }
  }
  .drow.gi.irow > details > summary {
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
  }
  /* Práh barvy u hodnoty na obrázku: hodnota a barva pod sebou, křížek vpravo. */
  .throw {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: ${tv("space-row")};
    align-items: end;
    padding: ${tv("space-row")} 0;
    border-bottom: ${tv("border-width")} solid var(--_line);
  }
  .throw > :not(button) {
    grid-column: 1;
  }
  .throw > button {
    grid-column: 2;
    grid-row: 1 / span 2;
    align-self: center;
  }
  /* Řádek cesty / hodnoty schématu Vlastní: úchyt, rozbalovací panel, tlačítka vpravo mimo panel (komentáře 199, 200). */
  /* Komentář 222: rozbalená cesta / hodnota je přes celou šířku řádku, oko a křížek zůstanou vpravo u lišty. */
  /* Zařízení › Na obrázku: přepínač Ukázat na obrázku a oko na jednom řádku (návrh 12). */
  .pill-row {
    display: flex;
    align-items: center;
    gap: ${tv("space-row")};
  }
  .pill-row > .field {
    flex: 1;
    min-width: 0;
  }
  /* Řádek cesty / hodnoty schématu Vlastní (Blok 2): oko vedle křížku; na telefonu a tabletu oko skryté (komentář 260). */
  .drow.gi > details > summary > [hidden] {
    display: none;
  }
  .drow.gi.shown > details > summary > .sbtn {
    border-color: var(--_accent);
  }
  /* Vybraná položka: oko zvýrazněné akcentem, bez fajfky (komentář 248). */
  .drow.gi .ishow.on {
    color: var(--_accent);
    background: color-mix(in srgb, var(--_accent) 18%, transparent);
  }
  /* Rozbalovací bloky (návrh 23, vzor editor Grafu): Blok 1 Podsekce (details.subsec) a Blok 2 Položka
     seznamu (details.part-item). Sbalený blok je rámeček s názvem a › vpravo; rozbalený má modrý pruh
     vlevo, jemné pozadí a čáru pod názvem, vnořený rozbalený blok je o odstín světlejší. Popisky: název
     tučně vlevo, doplněk a počet šedě hned za ním, stav (výchozí / vlastní) vpravo. */
  details.subsec,
  details.part-item {
    /* Výraznější rámeček než čára pole (v HA je --divider-color skoro neviditelná, koment 307). */
    border: ${tv("border-width")} solid color-mix(in srgb, var(--_text) 24%, transparent);
    border-radius: ${tv("radius-row")};
    padding: 0 ${tv("space-row")};
    margin: ${tv("space-status-top")} 0;
  }
  /* Bloky a podmenu v mřížce se nikdy neroztáhnou podle nejširšího pole (komentáře 329, 330: křížek
     a rozbalovací blok přes hranici rozbalené položky na telefonu). */
  details.subsec,
  details.part-item,
  .submenu,
  .submenu > *,
  .sec-body > *,
  .field,
  vi-action-list > [slot="open"],
  vi-action-list > [slot="open"] > * {
    min-width: 0;
  }
  /* Telefon (komentář 328): vnořené bloky s menším odsazením, ať zbude místo na pole. */
  @media (max-width: 460px) {
    details.subsec,
    details.part-item {
      padding: 0 ${tv("space-gap-small")};
    }
  }
  /* Přetahování položky mezi bloky (koment O226): cíl s rámečkem, zdroj nad ostatními. */
  details.subsec.drop-zone {
    outline: 2px solid var(--_accent);
    outline-offset: 2px;
  }
  details.subsec.drag-from {
    position: relative;
    z-index: 3;
  }
  details.subsec[open],
  details.part-item[open] {
    border-left: 4px solid var(--_accent);
    background: color-mix(in srgb, var(--_text) 3%, transparent);
    padding-bottom: ${tv("space-section")};
  }
  :is(details.subsec, details.part-item) :is(details.subsec, details.part-item)[open] {
    border-left-color: color-mix(in srgb, var(--_accent) 35%, var(--_line));
    background: color-mix(in srgb, var(--_text) 5%, transparent);
  }
  /* Obsah rozbalovacího panelu: stejné odstupy jako v sekci (nic nahňácané). */
  details.subsec > :not(summary) + :not(summary) {
    margin-top: ${tv("space-section")};
  }
  details.subsec > summary,
  details.part-item > summary {
    list-style: none;
    cursor: pointer;
    min-height: ${tv("size-touch")};
    display: flex;
    align-items: center;
    gap: ${tv("space-row")};
    font-weight: ${tv("font-weight-title")};
  }
  details.subsec[open] > summary,
  details.part-item[open] > summary {
    border-bottom: ${tv("border-width")} solid color-mix(in srgb, var(--_text) 18%, transparent);
    margin-bottom: ${tv("space-section")};
  }
  :is(details.subsec, details.part-item) > summary > span:first-child {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Doplněk a počet: šedě hned za názvem. */
  :is(details.subsec, details.part-item) > summary > small {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--_muted);
    font-size: ${tv("font-size-small")};
    font-weight: normal;
  }
  :is(details.subsec, details.part-item) > summary > .badge {
    margin-left: auto;
  }
  /* Šipka u všeho, co jde rozbalit. */
  details.subsec > summary,
  summary.group-title,
  .look-custom > summary {
    list-style: none;
  }
  :is(details.subsec, details.part-item) > summary::-webkit-details-marker,
  summary.group-title::-webkit-details-marker,
  .look-custom > summary::-webkit-details-marker {
    display: none;
  }
  :is(details.subsec, details.part-item) > summary::after,
  summary.group-title::after,
  .look-custom > summary::after {
    content: "›";
    flex: none;
    margin-left: auto;
    font-size: 1.3em;
    line-height: 1;
    color: var(--_muted);
    transition: transform ${tv("motion-fast")} ${tv("motion-ease")};
  }
  :is(details.subsec, details.part-item) > summary:has(> small, > .badge)::after {
    margin-left: 0;
  }
  details[open] > summary.group-title::after,
  :is(details.subsec, details.part-item)[open] > summary::after,
  .look-custom[open] > summary::after {
    transform: rotate(90deg);
  }
  @media (prefers-reduced-motion: reduce) {
    :is(details.subsec, details.part-item) > summary::after {
      transition: none;
    }
  }
  /* Blok 2 – Položka seznamu (návrh 23, vzor editor Grafu, koment 319): úchyt ⠿, tlačítko s názvem a ›
     a křížek × jsou tři samostatné prvky. Rozbalený řádek obepne rámeček s pruhem vlevo, nastavení je
     pod ním přes celou šířku. Sdílený díl listRow (editor/row-drag.ts). */
  .drow.gi {
    display: block;
  }
  .drow.gi + .drow.gi {
    margin-top: ${tv("space-panel")};
  }
  .drow.gi > details.part-item {
    border: 0;
    padding: 0;
    margin: 0;
    background: transparent;
  }
  .drow.gi > details.part-item > summary {
    gap: ${tv("space-row")};
    padding: 0;
    margin: 0;
    border: 0;
    cursor: default;
  }
  .drow.gi > details.part-item > summary::after {
    content: none;
  }
  .drow.gi > details.part-item > summary > .sbtn {
    flex: 1;
    min-width: 0;
    min-height: ${tv("size-touch")};
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: ${tv("space-row")};
    padding: 0 ${tv("space-row")};
    border: ${tv("border-width")} solid var(--_line);
    border-radius: ${tv("radius-row")};
    background: var(--_field);
    cursor: pointer;
  }
  .drow.gi > details.part-item > summary > .sbtn:hover {
    background: color-mix(in srgb, var(--_text) 6%, var(--_field));
  }
  .drow.gi > details.part-item[open] > summary > .sbtn {
    border-color: var(--_accent);
  }
  .drow.gi > details.part-item > summary > .sbtn > .nm {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .drow.gi > details.part-item > summary > .sbtn > small {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--_muted);
    font-size: ${tv("font-size-small")};
    font-weight: normal;
  }
  .drow.gi > details.part-item > summary > .sbtn > vi-icon {
    flex: none;
    margin: 0;
  }
  .drow.gi > details.part-item > summary > .sbtn::after {
    content: "›";
    flex: none;
    margin-left: auto;
    color: var(--_muted);
    transition: transform ${tv("motion-fast")} ${tv("motion-ease")};
  }
  .drow.gi > details.part-item > summary > .sbtn:has(> small)::after {
    margin-left: 0;
  }
  .drow.gi > details.part-item[open] > summary > .sbtn::after {
    transform: rotate(90deg);
  }
  .drow.gi > details.part-item > summary > :is(.drag-handle, .icon-btn) {
    flex: none;
  }
  /* Blok 2 s přepínačem (switchBlock, koment O133): přepínač ve vlastním rámečku jako u vi-action-list. */
  .drow.gi.swb > details > summary > .tog {
    flex: none;
    box-sizing: border-box;
    width: ${tv("size-touch")};
    height: ${tv("size-touch")};
    border: ${tv("border-width")} solid var(--_line);
    border-radius: ${tv("radius-row")};
    background: var(--_field);
    cursor: pointer;
  }
  .drow.gi.swb.off > details > summary > .sbtn::after {
    visibility: hidden;
  }
  /* Rozbalený řádek (koment 321): rámeček s pruhem vlevo obepíná řádek i obsah; sbalený rámeček nemá. */
  .drow.gi > details.part-item[open],
  .drow.gi details.part-item .drow.gi > details.part-item[open] {
    padding: ${tv("space-gap-small")} ${tv("space-row")} ${tv("space-section")};
    border: ${tv("border-width")} solid color-mix(in srgb, var(--_text) 24%, transparent);
    border-left: 4px solid var(--_accent);
    border-radius: ${tv("radius-row")};
    background: color-mix(in srgb, var(--_text) 4%, var(--_field));
  }
  .drow.gi details.part-item .drow.gi > details.part-item[open] {
    border-left-color: color-mix(in srgb, var(--_accent) 40%, var(--_line));
    background: color-mix(in srgb, var(--_text) 8%, var(--_field));
  }
  .drow.gi > details.part-item[open] > summary {
    margin-bottom: ${tv("space-section")};
  }
  .drow.gi > details.part-item[open] > :not(summary) + :not(summary) {
    margin-top: ${tv("space-section")};
  }
  .drow.gi > details.part-item[open] > .part-body {
    grid-template-columns: minmax(0, 1fr);
    padding: 0;
  }
  /* Vnořené bloky v rozbaleném řádku: o odstín světlejší (vzor Graf). */
  .drow.gi details.part-item :is(details.subsec, details.part-item),
  .drow.gi details.part-item .drow.gi > details.part-item {
    background: color-mix(in srgb, var(--_text) 3%, var(--_field));
  }
  .drow.gi details.part-item :is(details.subsec, details.part-item)[open],
  .drow.gi details.part-item .drow.gi > details.part-item[open] {
    background: color-mix(in srgb, var(--_text) 8%, var(--_field));
    border-left-color: color-mix(in srgb, var(--_accent) 40%, var(--_line));
  }
  @media (prefers-reduced-motion: reduce) {
    .drow.gi > details.part-item > summary > .sbtn::after {
      transition: none;
    }
  }
  .badge {
    font-size: ${tv("font-size-small")};
    font-weight: ${tv("font-weight-label")};
    color: var(--_muted);
  }
  .badge.custom {
    color: var(--_accent);
  }
  /* Rozbalovací skupiny palet a stylů (méně rolování). */
  summary.group-title {
    cursor: pointer;
    min-height: ${tv("size-touch")};
    display: flex;
    align-items: center;
    gap: ${tv("space-status-top")};
  }
  summary.group-title b {
    color: var(--_text, inherit);
    text-transform: none;
  }
  .pal-count {
    opacity: 0.6;
  }
  input[type="text"],
  input[type="number"],
  input[type="time"],
  select,
  textarea {
    width: 100%;
    min-height: ${tv("size-touch")};
    padding: ${tv("space-preset-y")} ${tv("space-row")};
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid var(--_line);
    background: var(--_field);
    color: inherit;
    font: inherit;
  }
  /* Výchozí hodnota v poli šedě, vlastní bíle (O377, prefill.ts). */
  input.is-def.is-def,
  textarea.is-def.is-def {
    color: var(--_muted);
  }
  textarea {
    resize: vertical;
    font-family: ${tv("font-mono")};
    font-size: ${tv("font-size-small")};
  }
  input[type="color"] {
    width: ${tv("size-touch")};
    height: ${tv("size-touch")};
    padding: ${tv("space-panel-gap")};
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid var(--_line);
    background: var(--_field);
    flex: none;
  }
  .input-row {
    display: flex;
    gap: ${tv("space-panel")};
    align-items: center;
  }
  .input-row > input,
  .input-row > select,
  .input-row > textarea {
    flex: 1;
    min-width: 0;
  }
  .input-row.top {
    align-items: flex-start;
  }
  .icon-btn.clear {
    flex: none;
    padding: 0;
  }
  .icon-btn.clear:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .token-row {
    display: flex;
    gap: ${tv("space-panel")};
    align-items: center;
  }
  button.secondary,
  .icon-btn,
  .seg button,
  .list-row button,
  .add {
    min-height: ${tv("size-touch")};
    min-width: ${tv("size-touch")};
    padding: 0 ${tv("space-row")};
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid var(--_line);
    background: var(--_field);
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .seg {
    display: flex;
    flex-wrap: wrap;
    gap: ${tv("space-status-top")};
  }
  .seg button[aria-checked="true"] {
    background: var(--_accent);
    border-color: var(--_accent);
    color: var(--vi-color-field-on-accent, var(--text-primary-color, ${tv("color-light")}));
    font-weight: ${tv("font-weight-label")};
  }
  .switch {
    position: relative;
    width: calc(${tv("size-switch")} * 1.625);
    height: ${tv("size-switch")};
    border-radius: calc(${tv("size-switch")} / 2);
    border: ${tv("border-width")} solid var(--_line);
    background: var(--_field);
    cursor: pointer;
    padding: 0;
  }
  .switch::after {
    content: "";
    position: absolute;
    inset: min(0px, calc((${tv("size-touch")} - ${tv("size-switch")}) / -2)) 0;
  }
  .switch .knob {
    position: absolute;
    top: calc(${tv("size-switch")} * 0.09);
    left: calc(${tv("size-switch")} * 0.09);
    width: calc(${tv("size-switch")} * 0.75);
    height: calc(${tv("size-switch")} * 0.75);
    border-radius: 50%;
    background: var(--_muted);
    transition: transform ${tv("motion-base")} ${tv("motion-ease")};
  }
  .switch[aria-checked="true"] {
    background: var(--_accent);
    border-color: var(--_accent);
  }
  .switch[aria-checked="true"] .knob {
    transform: translateX(calc(${tv("size-switch")} * 0.625));
    background: ${tv("color-light")};
  }
  button:focus-visible,
  input:focus-visible,
  textarea:focus-visible {
    outline: ${tv("focus-width")} solid var(--_accent);
    outline-offset: ${tv("focus-offset")};
  }
  .yaml {
    margin: 0;
    padding: ${tv("space-row")};
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid var(--_line);
    background: var(--_field);
    font-family: ${tv("font-mono")};
    font-size: ${tv("font-size-small")};
    white-space: pre-wrap;
    user-select: all;
    overflow-x: auto;
  }
  /* Náhled není pole: bez rámečku, se štítkem „Náhled zprávy“, odsazený a s pruhem vlevo. */
  .preview {
    display: grid;
    gap: ${tv("space-panel-gap")};
    margin: 0 0 ${tv("space-panel")} ${tv("space-row")};
    padding: 0 0 0 ${tv("space-row")};
    border-left: calc(${tv("border-width")} * 3) solid var(--_accent);
    font-size: ${tv("font-size-small")};
    color: var(--_muted);
  }
  .preview-label {
    font-size: ${tv("font-size-caption")};
    font-weight: ${tv("font-weight-label")};
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .preview q {
    font-style: italic;
    color: var(--_text);
  }
  /* ---------- palety: mřížka dlaždic ---------- */
  .pal-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(calc(${tv("size-editor-number")} + ${tv("space-row")}), 1fr));
    gap: ${tv("space-panel")};
  }
  .pal {
    position: relative;
    display: grid;
    gap: ${tv("space-status-top")};
    min-height: ${tv("size-touch")};
    padding: ${tv("space-panel")};
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid var(--_line);
    background: var(--_field);
    color: inherit;
    font: inherit;
    font-size: ${tv("font-size-small")};
    text-align: left;
    cursor: pointer;
  }
  .pal[aria-checked="true"] {
    border-color: var(--_accent);
    box-shadow: 0 0 0 ${tv("border-width")} var(--_accent);
  }
  .pal-check {
    position: absolute;
    top: ${tv("space-status-top")};
    right: ${tv("space-panel")};
    color: var(--_accent);
    font-weight: ${tv("font-weight-number")};
    visibility: hidden;
  }
  .pal[aria-checked="true"] .pal-check {
    visibility: visible;
  }
  .pal-card {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: end;
    gap: ${tv("space-status-top")};
    height: calc(${tv("size-touch")} + ${tv("space-row")});
    padding: ${tv("space-panel")};
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid var(--pborder, ${tv("color-border")});
    background:
      linear-gradient(160deg, var(--psurf, ${tv("color-surface-1")}), transparent),
      ${tv("color-low-base")};
  }
  .pal-default {
    display: grid;
    place-items: center;
    font-size: ${tv("font-size-title-small")};
    color: var(--_muted);
  }
  .pal-dot {
    position: absolute;
    top: ${tv("space-panel")};
    left: ${tv("space-panel")};
    width: ${tv("size-dot")};
    height: ${tv("size-dot")};
    border-radius: 50%;
    background: var(--paura, ${tv("color-accent-2")});
    box-shadow: 0 0 ${tv("size-dot-glow")} var(--paura, ${tv("color-accent-2")});
  }
  .pal-panel {
    height: calc(${tv("size-tick")} * 3);
    border-radius: ${tv("radius-thumb")};
    background: var(--ppanel, ${tv("color-panel")});
  }
  .pal-bar {
    height: calc(${tv("size-tick")} * 3);
    border-radius: ${tv("radius-thumb")};
    background: linear-gradient(
      90deg,
      var(--pa1, ${tv("color-accent-1")}),
      var(--pa2, ${tv("color-accent-2")}) 55%,
      var(--pa3, ${tv("color-accent-3")})
    );
  }
  .pal-name {
    font-weight: ${tv("font-weight-label")};
  }
  .shadow-parts {
    display: flex;
    flex-wrap: wrap;
    gap: ${tv("space-panel")};
    align-items: end;
  }
  .mini {
    display: grid;
    gap: ${tv("space-panel-gap")};
    font-size: ${tv("font-size-small")};
    color: var(--_muted);
  }
  .mini input {
    width: ${tv("size-editor-number")};
  }
  .list {
    display: grid;
    gap: ${tv("space-panel")};
  }
  .list-row {
    display: grid;
    grid-template-columns: 1fr ${tv("size-editor-number")} auto;
    gap: ${tv("space-panel")};
    align-items: center;
  }
  .add {
    justify-self: start;
  }
  /* Barvy podle rozsahů (editor/color-ranges-field.ts): pruh s posuvnými hranicemi. */
  .crs {
    position: relative;
    height: ${tv("size-touch")};
  }
  .crs-bar {
    position: absolute;
    inset: calc(50% - 8px) 0;
    border-radius: 8px;
  }
  .crs-h {
    position: absolute;
    top: 50%;
    width: 8px;
    height: 28px;
    margin: -14px 0 0 -4px;
    box-sizing: border-box;
    border: 2px solid var(--_field);
    border-radius: 4px;
    background: var(--_text);
    pointer-events: none;
  }
  .crs-h:focus-visible {
    outline: 2px solid var(--_accent);
    outline-offset: 2px;
  }
  .crs-hit {
    position: absolute;
    inset: 0;
    cursor: ew-resize;
    touch-action: pan-y;
  }
  .crs-lim {
    display: flex;
    justify-content: space-between;
    font-size: ${tv("font-size-small")};
    color: var(--_muted);
  }
  .crs-pair {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
    gap: ${tv("space-row")};
  }
  .crs-sw {
    display: inline-block;
    width: 18px;
    height: 18px;
    margin-right: 10px;
    border-radius: 5px;
    vertical-align: -4px;
  }
  /* Pravidla animace podle stavu (editor/anim-rules-editor.ts). */
  .rules {
    display: grid;
    gap: ${tv("space-row")};
  }
  .rule {
    display: grid;
    gap: ${tv("space-panel-gap")};
    padding: ${tv("space-panel")};
    border: ${tv("border-width")} solid var(--_line);
    border-radius: ${tv("radius-row")};
  }
  .rule-head {
    display: flex;
    align-items: center;
    gap: ${tv("space-panel-gap")};
  }
  .rule-head b {
    flex: 1;
  }
  .rule-btn {
    min-width: ${tv("size-touch")};
    min-height: ${tv("size-touch")};
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid var(--_line);
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .rule-btn:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .rule-cond {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: ${tv("space-panel-gap")};
  }
  /* Úzký vnořený blok (telefon, komentář 328): dvojice polí pod sebe, ať se texty nezkracují. */
  .rules {
    /* Dlouhý název entity v řádku nesmí roztáhnout sloupec přes blok. */
    grid-template-columns: minmax(0, 1fr);
    container-type: inline-size;
  }
  @container (max-width: 280px) {
    .rule-cond {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  /* Podmenu jedné předvolby (editor/action-item-editor.ts). */
  .submenu {
    display: grid;
    gap: ${tv("space-row")};
  }
  .submenu-head {
    display: flex;
    align-items: center;
    gap: ${tv("space-row")};
  }
  .back {
    min-height: ${tv("size-touch")};
    padding: 0 ${tv("space-row")};
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid var(--_line);
    background: var(--_field);
    color: inherit;
    font: inherit;
    cursor: pointer;
    flex: none;
  }
  .submenu-title {
    font-weight: ${tv("font-weight-title")};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Blok 3 (návrh 23): nastavení rozbalené pod řádkem seznamu (vi-action-list, slot="open"). Rámeček
     s pruhem kreslí seznam, takže vnitřní rámeček, nadpis a ‹ Zpět tu nejsou. */
  vi-action-list > [slot="open"] {
    display: grid;
    gap: ${tv("space-section")};
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
  }
  vi-action-list > [slot="open"] > :is(.group, .submenu) {
    padding: 0;
    border: 0;
    background: none;
    gap: ${tv("space-section")};
  }
  vi-action-list > [slot="open"] > :is(.group-head, .rule-head, .submenu-head),
  vi-action-list > [slot="open"] > :is(.group, .submenu) > :is(.group-head, .submenu-head) {
    display: none;
  }
  /* Pásma barev stupnice (editor/bands-field.ts). */
  .bands-bar {
    position: relative;
    height: 18px;
    margin: 10px 8px 2px;
    border-radius: 9px;
  }
  .bands-handle {
    position: absolute;
    top: -6px;
    width: 12px;
    height: 30px;
    margin-left: -6px;
    border-radius: 6px;
    background: ${tv("color-light")};
    box-shadow: ${tv("shadow-control")};
    cursor: ew-resize;
    touch-action: none;
  }
  .bands-handle::before {
    content: "";
    position: absolute;
    inset: -8px -10px;
  }
  .bands-handle:focus-visible {
    outline: ${tv("focus-width")} solid var(--_accent);
  }
  .bands-scale {
    position: relative;
    height: 16px;
    margin: 0 8px;
    font-size: 0.75em;
    opacity: 0.7;
  }
  .bands-scale span {
    position: absolute;
    transform: translateX(-50%);
  }
  .bands-scale span:first-child {
    left: 0;
  }
  .bands-scale span:last-child {
    left: 100%;
  }
  .bands-list {
    display: grid;
    gap: 6px;
    margin-top: 6px;
  }
  .bands-row {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 10px;
    align-items: center;
  }
`;
