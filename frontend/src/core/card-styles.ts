// Sdílený díl: styly společné všem kartám Vi (jen tokeny, viz tokens/tokens.ts).
//
// --vi-state-color: barva stavu karty (světlo: barva světla; jinak akcent 2). Je registrovaná
// přes CSS.registerProperty (core/register-properties.ts), takže změna barvy plynule přejde.
import { css } from "lit";
import { tv } from "../tokens/tokens";
import { panelViewStyles } from "./panel-view";

export const cardBaseStyles = css`
  ${panelViewStyles}
  :host {
    position: relative;
    display: block;
    container-type: inline-size;
  }
  /* Karta uvnitř skupinové karty Vi (Pod sebou / Vedle sebe): bez vlastního pozadí, rámečku a záře. */
  :host([data-in-stack]) .card,
  :host([data-in-stack][data-glass]) .card {
    background: none;
    border-color: transparent;
    box-shadow: none;
    backdrop-filter: none;
  }
  :host([data-in-stack]) .aura,
  :host([data-in-stack]) .card::before {
    display: none;
  }
  /* Náhled v editoru HA: bez rozmazaného skla (v dialogu by problikávalo). */
  :host([data-in-editor]) .card,
  :host([data-in-editor][data-glass]) .card {
    backdrop-filter: none;
  }

  /* Záře kolem karty: samostatná vrstva za kartou se stínem, který kopíruje zaoblení.
     Animuje se jen průhlednost (levné i na Tab S2); úsporný režim animaci vypne. */
  .aura {
    --_ao: var(--vi-glow-aura-opacity, 0);
    position: absolute;
    inset: 0;
    border-radius: ${tv("radius-card")};
    pointer-events: none;
    /* Nad stínem karty (30. 11. 2026): jinak tmavý stín karty překryje záři a při slabém
       pulsu zbude u okraje světlá čára, tmavý pruh a teprve pak záře. Vnější stín nezakryje obsah. */
    z-index: 1;
    box-shadow: 0 0 ${tv("glow-aura-size")} calc(${tv("glow-aura-size")} / 4)
      var(--vi-glow-aura-color, ${tv("color-accent-2")});
    opacity: 0;
    transition: opacity ${tv("motion-slow")} ${tv("motion-ease")};
  }
  .aura.active {
    opacity: var(--_ao);
    animation-name: var(--vi-glow-aura-animation, none);
    animation-duration: ${tv("glow-aura-speed")};
    animation-timing-function: ease-in-out;
    animation-iteration-count: infinite;
  }
  @keyframes pulse {
    50% {
      opacity: calc(var(--_ao) * 0.3);
    }
  }
  @keyframes breathe {
    0%,
    100% {
      opacity: calc(var(--_ao) * 0.45);
      transform: scale(0.995);
    }
    50% {
      opacity: var(--_ao);
      transform: scale(1.01);
    }
  }
  /* Další animace záře (22. 11. 2026): blikání, stroboskop, 2× a 3× bliknutí s pauzou,
     mihotání, tep srdce. Délka jednoho cyklu = rychlost animace (100 ms až 30 s). */
  @keyframes blink {
    0%,
    49% {
      opacity: var(--_ao);
    }
    50%,
    100% {
      opacity: 0;
    }
  }
  @keyframes strobe {
    0%,
    12% {
      opacity: var(--_ao);
    }
    13%,
    100% {
      opacity: 0;
    }
  }
  @keyframes double {
    0%,
    8%,
    16%,
    24% {
      opacity: var(--_ao);
    }
    9%,
    15%,
    25%,
    100% {
      opacity: 0;
    }
  }
  @keyframes triple {
    0%,
    7%,
    14%,
    21%,
    28%,
    35% {
      opacity: var(--_ao);
    }
    8%,
    13%,
    22%,
    27%,
    36%,
    100% {
      opacity: 0;
    }
  }
  @keyframes flicker {
    0%,
    100% {
      opacity: var(--_ao);
    }
    8% {
      opacity: calc(var(--_ao) * 0.3);
    }
    12% {
      opacity: var(--_ao);
    }
    40% {
      opacity: calc(var(--_ao) * 0.8);
    }
    43% {
      opacity: calc(var(--_ao) * 0.15);
    }
    47% {
      opacity: var(--_ao);
    }
    75% {
      opacity: calc(var(--_ao) * 0.55);
    }
  }
  @keyframes heartbeat {
    0%,
    40%,
    100% {
      opacity: calc(var(--_ao) * 0.25);
    }
    10%,
    28% {
      opacity: var(--_ao);
    }
    18% {
      opacity: calc(var(--_ao) * 0.45);
    }
  }
  /* Animace podle stavu (core/anim-rules.ts): záře kolem prvku (přepínač, předvolba). */
  /* Jen záře za okrajem prvku (koment 301, 30. 11. 2026): bez vnitřního obrysu a bez mezery,
     jinak při slabém pulsu zůstala kolem okraje druhá hranice. */
  .ranim::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    --_ao: var(--_ra-opacity, 1);
    opacity: var(--_ao);
    box-shadow: 0 0 var(--_ra-size, calc(${tv("size-dot-glow")} * 1.5)) var(--_ra-color, var(--_state));
    animation: var(--_ra, none) var(--_ra-speed, 2s) ease-in-out infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    .aura.active,
    .ranim::before {
      animation: none;
    }
  }
  * {
    box-sizing: border-box;
  }
  [hidden] {
    display: none !important;
  }

  .card {
    /* Registrovaná proměnná má vždy hodnotu, záloha ve var() by se nepoužila: nastavuje se tady.
       Karta, která má vlastní barvu stavu (světlo), ji přepíše na stejném prvku. */
    --vi-state-color: ${tv("color-accent-2")};
    --_state: var(--vi-state-color);
    position: relative;
    overflow: hidden;
    padding: ${tv("space-card")} ${tv("space-card")} calc(${tv("space-card")} + ${tv("space-card-extra")});
    border-radius: ${tv("radius-card")};
    border: ${tv("border-width")} solid ${tv("color-border")};
    background:
      linear-gradient(160deg, ${tv("color-surface-1")} 0%, ${tv("color-surface-2")} 40%, ${tv("color-surface-3")} 100%),
      ${tv("color-surface-base")};
    color: ${tv("color-text")};
    font-family: ${tv("font-body")};
    box-shadow:
      ${tv("shadow-card")},
      inset 0 1px 0 ${tv("color-highlight")};
    -webkit-tap-highlight-color: transparent;
    transition:
      opacity ${tv("motion-base")} ${tv("motion-ease")},
      --vi-state-color ${tv("motion-base")} ${tv("motion-ease")};
  }
  /* Povrch Sklo (glass-mode: glass): poloprůhledný přechod a rozostření toho, co je pod kartou.
     Výchozí je plný povrch: přechod na neprůhledném podkladu palety, vypadá stejně na každém pozadí. */
  /* Kartu smí ovládat jen vybraní (allowed_users, koment O141): ztlumená, bez reakce. */
  :host([data-denied]) {
    cursor: not-allowed;
  }
  :host([data-denied]) .card {
    opacity: 0.6;
    pointer-events: none;
  }
  /* Místo stavu (v minimalistické podobě místo hodnoty) zámek a „Nemáte oprávnění“ (návrh 48). */
  :host([data-denied]) :is(.stg, .mval) {
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
    font-size: ${tv("font-size-status")};
  }
  :host([data-denied]) :is(.stg > *, .status .sub) {
    display: none;
  }
  :host([data-denied]) .mval {
    max-width: 60%;
  }
  :host([data-denied]) .mval .mvt {
    display: none;
  }
  :host([data-denied]) :is(.stg, .mval)::before {
    content: "";
    flex: none;
    width: 1.1em;
    height: 1.1em;
    background: currentcolor;
    mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 17a2 2 0 1 1 0-4 2 2 0 0 1 0 4m6-9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2h1V6a5 5 0 0 1 10 0v2zm-6-5a3 3 0 0 0-3 3v2h6V6a3 3 0 0 0-3-3'/%3E%3C/svg%3E") center / contain no-repeat;
  }
  :host([data-denied]) :is(.stg, .mval)::after {
    content: var(--_denied, "");
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Úzká minimalistická: na text není místo, zůstane jen zámek. */
  @container (max-width: 299px) {
    :host([data-denied]) .mval::after {
      display: none;
    }
  }
  /* Karta bez stavu (Scény bez záhlaví, skrytý stav nebo hodnota): zámek s textem jako poslední řádek.
     Zámek je výplň čtverce vlevo, maska ho vyřízne a zbytek (text) nechá být. */
  :host([data-denied]) .card:not(.btn, :has(.stg, .mval))::after {
    content: var(--_denied, "");
    position: relative;
    display: block;
    grid-column: 1 / -1;
    margin-top: ${tv("space-gap-small")};
    padding-left: 1.45em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: ${tv("font-size-status")};
    line-height: 1.4;
    background: linear-gradient(currentcolor, currentcolor) left center / 1.1em 1.1em no-repeat;
    mask:
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 17a2 2 0 1 1 0-4 2 2 0 0 1 0 4m6-9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2h1V6a5 5 0 0 1 10 0v2zm-6-5a3 3 0 0 0-3 3v2h6V6a3 3 0 0 0-3-3'/%3E%3C/svg%3E") left center / 1.1em 1.1em no-repeat,
      linear-gradient(currentcolor, currentcolor) 1.3em 0 / 100% 100% no-repeat;
  }
  :host([data-glass]) .card {
    background:
      linear-gradient(
        160deg,
        color-mix(in srgb, ${tv("color-surface-1")} var(--vi-glass-surface-k, 100%), transparent) 0%,
        color-mix(in srgb, ${tv("color-surface-2")} var(--vi-glass-surface-k, 100%), transparent) 40%,
        color-mix(in srgb, ${tv("color-surface-3")} var(--vi-glass-surface-k, 100%), transparent) 100%
      ),
      var(--vi-glass-underlay, color-mix(in srgb, ${tv("color-surface-base")} var(--vi-glass-under-k, 40%), transparent));
    backdrop-filter: var(--vi-glass-backdrop, blur(${tv("glass-blur")}) saturate(${tv("glass-saturate")}));
  }
  /* Měkká záře vlevo nahoře v barvě stavu, jen když je zapnuto. Velká přes půl karty jako v předloze
     (návrh 25, bod 1); síla dál podle Vzhled → Efekty → Síla záře v rohu (výchozí 0,3 ≈ 54 %). */
  .card::before {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0;
    transition: opacity ${tv("motion-slow")} ${tv("motion-ease")};
    background: radial-gradient(
      160% 115% at 0% 0%,
      color-mix(in srgb, var(--_state) min(100%, calc(${tv("glow-corner-opacity")} * 180%)), transparent),
      transparent 68%
    );
  }
  .card.on::before {
    opacity: var(--vi-glow-level, 1);
  }
  .card.unavailable {
    opacity: ${tv("opacity-unavail")};
  }
  .card.unavailable .controls {
    pointer-events: none;
  }
  .card > * {
    position: relative;
  }

  .err {
    margin-top: ${tv("space-gap-small")};
    padding: ${tv("space-gap-small")} ${tv("space-gap")};
    border-radius: ${tv("radius-row")};
    font-size: ${tv("font-size-small")};
    background: ${tv("status-error-bg")};
    /* Na světlých paletách je text karty tmavý: hláška se k němu přikloní, na tmavých zůstane růžová. */
    color: color-mix(in srgb, ${tv("status-error-text")} 25%, ${tv("color-text")});
  }
  .card > .err:first-child {
    margin-top: 0;
  }

  @container (max-width: 300px) {
    .card {
      padding: ${tv("space-card-small")} ${tv("space-card-small")} calc(${tv("space-card-small")} + ${tv("space-card-extra")});
    }
  }
  @container (min-width: 560px) {
    .card {
      padding: ${tv("space-card-large")} calc(${tv("space-card-large")} + ${tv("space-card-extra")}) calc(${tv("space-card-large")} + ${tv("space-card-extra")});
    }
  }
  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      transition: none !important;
      animation: none !important;
    }
  }
`;
