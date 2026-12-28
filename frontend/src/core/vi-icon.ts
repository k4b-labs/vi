// Sdílený díl: ikona.
// 1) Ikona Vi (kreslené SVG), když pro zadanou ikonu existuje a není zvolený klasický styl.
// 2) Jinak ha-icon, pokud ho HA nabízí (jediná povolená výjimka z prvků ha-*).
// 3) Jinak záložní varianta: kroužek s prvním písmenem názvu ikony. Karta tak nikdy nespadne.
// Atributy: on = entita je zapnutá (ikona svítí, točí se…), still = bez animace, classic = klasické ikony.
import { LitElement, css, html } from "lit";
import { property } from "lit/decorators.js";
import { viIconFor, renderViIcon } from "../icons/catalog";
import { isExplicitIcon } from "./explicit-icons";

export class ViIcon extends LitElement {
  @property() icon = "";
  @property({ type: Boolean, reflect: true }) on = false;
  @property({ type: Boolean, reflect: true }) still = false;
  @property({ type: Boolean, reflect: true }) classic = false;
  /** Ikona `mdi:…` vždy jako ikona HA, bez kresby Vi (výběr ikon, koment O72). */
  @property({ type: Boolean }) exact = false;
  /** Barva světla (probarvení podle žárovky); prázdná = teplá bílá z tokenu color-lamp. */
  @property() light = "";
  /** Intenzita světla 0–1 podle jasu. */
  @property({ type: Number }) level = 1;
  /** Bez prázdného místa nad a pod kresbou (Velký obrázek, koment 590); velikost kresby se nemění. */
  @property({ type: Boolean }) trim = false;

  private sizeObserver?: ResizeObserver;

  private waitVisible(): void {
    if (this.sizeObserver || !this.isConnected || typeof ResizeObserver === "undefined") return;
    this.sizeObserver = new ResizeObserver(() => {
      if (!this.offsetWidth) return;
      this.stopWaiting();
      this.trimSvg();
    });
    this.sizeObserver.observe(this);
  }

  private stopWaiting(): void {
    this.sizeObserver?.disconnect();
    this.sizeObserver = undefined;
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (this.trim && this.hasUpdated) this.trimSvg();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.stopWaiting();
  }

  /** Ořízne výřez kresby na výšku. Měří se jen po změně ikony, ať se karta se stavem nehýbe. */
  private trimSvg(): void {
    const svg = this.renderRoot.querySelector<SVGSVGElement>("svg.vi-svg");
    this.toggleAttribute("trimmed", this.trim && !!svg);
    if (!svg) return;
    let top = 0;
    let bottom = 48;
    if (this.trim) {
      const box = typeof svg.getBBox === "function" ? svg.getBBox() : undefined;
      // Ještě bez rozměru (skrytá karta): změřit, až se ukáže.
      if (!box?.height) {
        this.waitVisible();
        return;
      }
      top = Math.max(0, box.y - 2);
      bottom = Math.min(48, box.y + box.height + 2);
    }
    svg.setAttribute("viewBox", `0 ${top} 48 ${bottom - top}`);
  }

  protected updated(changed: Map<string, unknown>): void {
    if (changed.has("icon") || changed.has("trim") || changed.has("classic")) this.trimSvg();
    if (this.light) this.style.setProperty("--vi-icon-light", this.light);
    else this.style.removeProperty("--vi-icon-light");
    this.style.setProperty("--vi-icon-level", String(Math.min(1, Math.max(0, this.level))));
  }

  render() {
    if (!this.icon) return html``;
    const vi = viIconFor(this.icon);
    // Ikona mdi: zvolená v nastavení karty zůstane ikonou HA (koment O72).
    const own = this.icon.startsWith("mdi:") && (this.exact || isExplicitIcon(this, this.icon));
    if (vi && !this.classic && !own) return renderViIcon(vi);
    const icon = vi && this.icon.startsWith("vi:") ? vi.mdi : this.icon;
    if (customElements.get("ha-icon")) return html`<ha-icon .icon=${icon}></ha-icon>`;
    const letter = icon.replace(/^mdi:/, "").charAt(0).toUpperCase() || "?";
    return html`<span class="fallback" aria-hidden="true">${letter}</span>`;
  }

  static styles = css`
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--vi-icon-size, 24px);
      height: var(--vi-icon-size, 24px);
      color: inherit;
      --mdc-icon-size: var(--vi-icon-size, 24px);
      /* Barvy kreslené ikony: světlo podle barvy stavu, kov a stínidlo podle textu. */
      /* Barva světla: probarvení podle žárovky, jinak teplá bílá (token color-lamp). */
      --_light: var(--vi-icon-light, var(--vi-color-lamp, #ffd9a6));
      --_level: var(--vi-icon-level, 1);
      --_strength: var(--vi-icon-light-strength, 1);
      /* Kov a stínidlo: bílá namíchaná do plné barvy pozadí (dlaždice, na světlém stylu tmavá icon-metal-back
         z tokens/readable.ts). Nikdy do průhledné – díly ikony by přes sebe prosvítaly (koment O26). */
      --_mback: var(--vi-icon-metal-back, var(--vi-color-surface-base, #16181e));
      --_metal-light: color-mix(in srgb, var(--vi-color-light, #fff) 88%, var(--_mback));
      --_metal-dark: color-mix(in srgb, var(--vi-color-light, #fff) 42%, var(--_mback));
      --_shade: color-mix(in srgb, var(--vi-color-light, #fff) 78%, var(--_mback));
      --_shade-edge: color-mix(in srgb, var(--vi-color-light, #fff) 48%, var(--_mback));
      /* Černé tělo svítidla (Hue Ensis, Play…): tmavá barva textu na světlém, lehce zesvětlená, aby byla vidět na tmavém skle. */
      --_dark: color-mix(in srgb, var(--vi-color-on-light, #14161c) 78%, var(--vi-color-light, #fff));
      /* Spotřebiče: zapnutá kontrolka a obrazovka v barvě stavu, teplo (trouba, konvice) do oranžova. */
      --_on: var(--vi-state-color, var(--vi-color-accent-2, #ff4fa3));
      --_heat: color-mix(in srgb, var(--vi-status-warn, #ffb43a) 70%, var(--vi-color-lamp, #ffd9a6));
      /* Chlad a voda (klimatizace, bazén, zavlažování, sníh): vždy studená barva, ne akcent palety (koment O38). */
      --_cold: var(--vi-color-cool, #35c6ff);
      /* Elektřina (blesk v domě, náplň baterie): vždy žlutá, ne akcent palety (komenty O254, O255). */
      --_power: var(--vi-icon-power-color, var(--vi-color-power, #ffcb2e));
      /* Tmavé linky a symboly na bílém povrchu (dělení tlačítek, značky): šedá z tmavé barvy. */
      --_ink: color-mix(in srgb, var(--_dark) 65%, transparent);
      /* Dřevo (trojnožka, lišta): teplý tón světla ztlumený do hněda. */
      --_wood: color-mix(in srgb, var(--vi-color-lamp, #ffd9a6) 62%, var(--vi-color-on-light, #14161c));
      --_spill: calc(var(--vi-motion-slow, 500ms) * 1.6);
    }
    /* Ikona HA bez řádku textu: jinak ji výška řádku posune nahoru a není na středu kruhu (#437, #450). */
    ha-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      line-height: 0;
      --ha-icon-display: flex;
      /* Barva ikony bez kresby Vi podle žárovky: jen kde ji karta zapne (nikdy na bílém tlačítku; koment O361). */
      color: var(--vi-icon-plain-color, inherit);
    }
    .fallback {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
      border-radius: 50%;
      border: var(--vi-border-width, 1px) solid currentColor;
      font-size: calc(var(--vi-icon-size, 24px) * 0.55);
      font-weight: var(--vi-font-weight-number, 700);
    }

    /* ---------- kreslené ikony Vi ---------- */
    .vi-svg {
      width: 100%;
      height: 100%;
      overflow: visible;
      opacity: var(--vi-icon-off-opacity, 0.8);
      transition: opacity var(--vi-motion-base, 250ms) var(--vi-motion-ease, ease);
    }
    :host([on]) .vi-svg {
      opacity: 1;
    }
    :host([trimmed]),
    :host([trimmed]) .vi-svg {
      height: auto;
    }
    /* Svítit: stínidlo prosvítí a světlo se vylije dolů (kužel roste shora, jen transform a opacity). */
    .shade-lit,
    .bulb,
    .hub-glow {
      opacity: 0;
      transition: opacity var(--_spill) var(--vi-motion-ease, ease);
    }
    .beam {
      opacity: 0;
      transform: scaleY(0);
      transform-box: fill-box;
      transform-origin: 50% 0;
      transition:
        transform var(--_spill) var(--vi-motion-ease, ease),
        opacity var(--_spill) var(--vi-motion-ease, ease);
    }
    /* Intenzita podle jasu žárovky (--_level 0,15–1): slabší kužel a méně prosvícené stínidlo. */
    :host([on]) .shade-lit {
      opacity: calc((0.22 + 0.78 * var(--_level)) * min(1, var(--_strength)));
    }
    :host([on]) .bulb {
      opacity: calc((0.2 + 0.75 * var(--_level)) * min(1, var(--_strength)));
    }
    :host([on]) .hub-glow {
      opacity: 0.85;
    }
    /* Záře kolem žárovky: rozzáří se ze středu, síla podle jasu. */
    .halo {
      opacity: 0;
      transform: scale(0.6);
      transform-box: fill-box;
      transform-origin: center;
      transition:
        transform var(--_spill) var(--vi-motion-ease, ease),
        opacity var(--_spill) var(--vi-motion-ease, ease);
    }
    :host([on]) .halo {
      opacity: min(1, calc((0.12 + 0.88 * var(--_level)) * var(--_strength)));
      transform: none;
    }    :host([on]) .beam {
      /* Síla světla (token icon-light-strength, 0–1,5) zesílí nebo zeslabí kužel. */
      opacity: min(1, calc((0.03 + 0.77 * var(--_level)) * var(--_strength)));
      transform: none;
    }
    /* Druhá (dolní) část svítidla má vlastní jas (karta Světlo se dvěma částmi, koment O25). */
    :host([on]) .p2 {
      --_level: var(--vi-icon-level-2, var(--vi-icon-level, 1));
    }
    /* Točit: lopatky ventilátoru kolem středu, dokud je zapnutý. Úsporný režim otáčení zastaví. */
    .blades {
      transform-box: view-box;
      transform-origin: 24px 19px;
    }
    :host([on]:not([still])) .blades {
      animation: vi-icon-spin var(--vi-icon-spin-duration, 0.9s) linear infinite;
      animation-direction: var(--vi-icon-spin-dir, normal);
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    /* Šipky ventilu: opačný směr přes --vi-icon-arrows: -1 (koment 654). */
    .varrows {
      transform-box: fill-box;
      transform-origin: center;
      transform: scaleY(var(--vi-icon-arrows, 1));
    }
    /* Ventil shora: šipky ven (fouká), nebo dovnitř při --vi-icon-arrows: -1. */
    .vout {
      opacity: calc((1 + var(--vi-icon-arrows, 1)) / 2);
    }
    .vin {
      opacity: calc((1 - var(--vi-icon-arrows, 1)) / 2);
    }
    /* Klapka (bypass): vypnuto = zavřeno (list napříč vodorovným potrubím), zapnuto = otevřeno (komenty 682, 686). */
    .flap {
      transform-box: fill-box;
      transform-origin: center;
      transition: transform 0.8s var(--vi-motion-ease, ease);
      transform: rotate(90deg);
    }
    :host([on]) .flap {
      transform: rotate(0deg);
    }
    :host([still]) .flap {
      transition: none;
    }
    /* Točení kolem vlastního středu (buben pračky, kartáč vysavače). */
    .spin {
      transform-box: fill-box;
      transform-origin: center;
    }
    :host([on]:not([still])) .spin {
      animation: vi-icon-spin var(--vi-icon-spin-duration, 1.4s) linear infinite;
      animation-direction: var(--vi-icon-spin-dir, normal);
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    /* Vlny (zvuk, voda): zapnuté se objeví a pulzují; d2 = s odstupem. */
    .pulse {
      opacity: 0;
      transition: opacity var(--vi-motion-base, 250ms) var(--vi-motion-ease, ease);
    }
    :host([on]) .pulse {
      opacity: 0.9;
    }
    :host([on]:not([still])) .pulse {
      animation: vi-icon-pulse 1.2s ease-in-out infinite alternate;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    :host([on]:not([still])) .d2 {
      animation-delay: 0.4s;
    }
    /* Topná spirála a radiátor (karta Topení, připomínka 118): rozžhavené pulzují. */
    :host([on]:not([still])) .heatwave {
      animation: vi-icon-heat 1.6s ease-in-out infinite alternate;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    /* Šipka ventilu popojíždí ve směru proudu. */
    :host([on]:not([still])) .nudge {
      animation: vi-icon-nudge 1.1s ease-in-out infinite alternate;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    /* Šipky karty Rolety (návrh 29): během jízdy popojíždí nahoru / dolů. */
    :host([on]:not([still])) .rise {
      animation: vi-icon-rise 0.9s ease-in-out infinite alternate;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    :host([on]:not([still])) .sink {
      animation: vi-icon-rise 0.9s ease-in-out infinite alternate-reverse;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    /* Pára (kávovar, konvice): stoupá a mizí. */
    .steam {
      opacity: 0;
    }
    :host([on]) .steam {
      opacity: 0.7;
    }
    :host([on]:not([still])) .steam {
      animation: vi-icon-steam 2.4s ease-in-out infinite;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    /* Pohyb (robotický vysavač, sekačka): jemně popojíždí. */
    :host([on]:not([still])) .move {
      animation: vi-icon-move 1.8s ease-in-out infinite alternate;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    /* Oběh po elipse: značka na okraji talíře nebo nože obíhá dokola, takže to vypadá jako
       vodorovné otáčení (talíř v mikrovlnce, nůž sekačky). Prvek má pathLength="50". */
    .orbit {
      opacity: 0;
      stroke-dasharray: 7 43;
    }
    :host([on]) .orbit {
      opacity: 1;
    }
    :host([on]:not([still])) .orbit {
      animation: vi-icon-orbit 2.4s linear infinite;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    /* Opačný směr otáčení (pravý kartáč vysavače, kola jedoucí doleva). */
    :host([on]:not([still])) .rev {
      animation-direction: reverse;
    }
    /* Posun (tráva ubíhá pod jedoucí sekačkou); vzor se opakuje po 6 jednotkách. */
    :host([on]:not([still])) .scroll {
      animation: vi-icon-scroll 0.9s linear infinite;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    /* Plamen (krb, bojler): zapnutý se objeví a mihotá (natahuje se od spodku). */
    .flicker {
      opacity: 0;
      transform-box: fill-box;
      transform-origin: 50% 100%;
      transition: opacity var(--vi-motion-base, 250ms) var(--vi-motion-ease, ease);
    }
    :host([on]) .flicker {
      opacity: 1;
    }
    :host([on]:not([still])) .flicker {
      animation: vi-icon-flicker 0.45s ease-in-out infinite alternate;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    @keyframes vi-icon-flicker {
      from {
        transform: scale(0.94, 0.86);
      }
      to {
        transform: scale(1.03, 1.06);
      }
    }
    /* Otevírání (stínění, dveře, brány, zámky). Zapnuto = otevřeno / odemčeno (stav open, unlocked).
       open-y: vytáhne se nahoru (roleta, garážová vrata); open-x / open-x-r: křídlo se otočí
       na pantu vlevo / vpravo (dveře, okno, závěs); tilt: lamely se natočí; grow-y: vysune se
       dolů (markýza); slide: posune se o --d (posuvná brána); shackle: třmen zámku se zvedne;
       turn: knoflík se otočí o 90°. */
    .open-y,
    .open-x,
    .open-x-r,
    .tilt,
    .grow-y,
    .slide,
    .shackle,
    .turn {
      transform-box: fill-box;
      transition: transform var(--_spill) var(--vi-motion-ease, ease);
    }
    .open-y,
    .grow-y {
      transform-origin: 50% 0;
    }
    .open-x {
      transform-origin: 0 50%;
    }
    .open-x-r {
      transform-origin: 100% 50%;
    }
    .tilt,
    .turn {
      transform-origin: center;
    }
    .grow-y {
      transform: scaleY(0.18);
    }
    :host([on]) .open-y {
      transform: scaleY(0.14);
    }
    :host([on]) .open-x,
    :host([on]) .open-x-r {
      transform: scaleX(0.35);
    }
    :host([on]) .tilt {
      transform: scaleY(0.3);
    }
    :host([on]) .grow-y {
      transform: none;
    }
    :host([on]) .slide {
      transform: translateX(var(--d, -20px));
    }
    /* Odemčený zámek: třmen se zvedne, levá nožička zůstane v těle a pravá skončí s mezerou nad tělem (koment 587:
       pootočení bylo málo vidět). Tvar otevřeného třmenu dává ikona v --_open (path()). */
    .shackle {
      transition: d var(--_spill) var(--vi-motion-ease, ease);
    }
    :host([on]) .shackle {
      d: var(--_open);
    }
    /* Vzdálenější nožička pootočeného třmenu ztmavne (koment 591). */
    .shackle-far {
      stop-color: var(--_metal-light);
    }
    :host([on]) .shackle-far {
      stop-color: var(--_metal-dark);
    }
    :host([on]) .turn {
      transform: rotate(90deg);
    }
    /* Lopatky v rovině (stropní ventilátor z boku): obíhají po elipse, viditelné i vypnuté. */
    :host([on]:not([still])) .rotor {
      animation: vi-icon-orbit 0.9s linear infinite;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    /* Lamely pergoly (běží zepředu dozadu): otevřené se natočí, tedy zúží do šířky. */
    .tilt-x {
      transform-box: fill-box;
      transform-origin: center;
      transition: transform var(--_spill) var(--vi-motion-ease, ease);
    }
    :host([on]) .tilt-x {
      transform: scaleX(0.3);
    }
    /* Kapka (odvlhčovač): padá do nádržky a mizí. */
    .drip {
      opacity: 0;
    }
    :host([on]) .drip {
      opacity: 1;
    }
    :host([on]:not([still])) .drip {
      animation: vi-icon-drip 1.6s ease-in infinite;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    @keyframes vi-icon-drip {
      0% {
        opacity: 0;
        transform: translateY(-2px);
      }
      20% {
        opacity: 1;
      }
      100% {
        opacity: 0;
        transform: translateY(5px);
      }
    }
    /* Počasí: kapky a vločky jsou vidět pořád, u rozsvícené ikony padají; slunce se pomalu otáčí, blesk bliká. */
    :host([on]:not([still])) .wfall {
      animation: vi-icon-drip 1.8s linear infinite;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    :host([on]:not([still])) .wfall.d2 {
      animation-delay: 0.6s;
    }
    .wsun {
      transform-box: fill-box;
      transform-origin: center;
    }
    :host([on]:not([still])) .wsun {
      animation: vi-icon-spin 24s linear infinite;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    :host([on]:not([still])) .wflash {
      animation: vi-icon-heat 0.9s steps(2, jump-none) infinite alternate;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    @keyframes vi-icon-scroll {
      to {
        transform: translateX(6px);
      }
    }
    @keyframes vi-icon-orbit {
      to {
        stroke-dashoffset: -50;
      }
    }
    @keyframes vi-icon-heat {
      from {
        opacity: 0.35;
      }
      to {
        opacity: 1;
      }
    }
    @keyframes vi-icon-nudge {
      from {
        transform: translateX(-1.5px);
      }
      to {
        transform: translateX(1.5px);
      }
    }
    /* Baterie: náplň podle nabití (--vi-icon-fill 0–1, koment O231), při nabíjení se od něj doplňuje. */
    .bfill {
      width: calc(26px * var(--vi-icon-fill, 0.77));
      transition: width var(--vi-motion-slow, 400ms) var(--vi-motion-ease, ease);
    }
    :host(:not([still])) .bfill {
      animation: var(--vi-icon-fill-anim, none) 2.4s ease-in-out infinite;
      animation-play-state: var(--vi-anim-play, var(--vi-icon-animation, running));
    }
    @keyframes vi-icon-charge {
      70%,
      100% {
        width: 26px;
      }
    }
    @keyframes vi-icon-pulse {
      to {
        opacity: 0.25;
      }
    }
    @keyframes vi-icon-steam {
      0% {
        opacity: 0;
        transform: translateY(2px);
      }
      40% {
        opacity: 0.7;
      }
      100% {
        opacity: 0;
        transform: translateY(-5px);
      }
    }
    @keyframes vi-icon-rise {
      from {
        transform: translateY(2px);
      }
      to {
        transform: translateY(-2px);
      }
    }
    @keyframes vi-icon-move {
      to {
        transform: translateX(3px);
      }
    }
    :host([still]) * {
      transition: none;
    }
    @keyframes vi-icon-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      * {
        transition: none !important;
        animation: none !important;
      }
    }
  `;
}
