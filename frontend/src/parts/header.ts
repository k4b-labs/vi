// Sdílený díl: hlavička karty (dlaždice se září, název, stavový řádek, kulatá tlačítka).
// Části pro vlastní CSS: head, tile, tile-glow, tile-icon, titles, title, status, dot, state,
// subtitle, buttons, button-more, button-power.
import { noteTileIcon } from "../core/shown-icon";
import { html, nothing, type TemplateResult } from "lit";
import { viIconFor } from "../icons/catalog";
import { press } from "./press";
import { switchClasses, switchFace, switchWide, type SwitchTexts } from "./switch";
import type { SwitchLook } from "../tokens/control-looks";

export interface HeaderButton {
  id: "more" | "power";
  icon: string;
  label: string;
  /** ⏻ zapnuto: bílé tlačítko */
  pressed?: boolean;
  hidden?: boolean;
  disabled?: boolean;
  onClick: () => void;
  /** Podržení (hold_action). */
  onHold?: () => void;
  /** Vzhled přepínače zapnutí (switch-style, switch-kind, switch-shape). */
  look?: SwitchLook;
  /** Nápisy přepínače ON/OFF. */
  texts?: SwitchTexts;
  /** Animace podle stavu (core/anim-rules.ts ruleStyle). */
  ranim?: { cls: string; style: string };
}

export interface HeaderOptions {
  icon: string;
  /** Hlavní ikona svítí (výchozí: podle stavu karty). */
  tileOn?: boolean;
  /** Animace hlavní ikony: světlo z lampy dolů, otáčení, pulzování. */
  tileAnimation?: "light" | "spin" | "pulse" | "none";
  /** Ikona svítí (kreslená ikona Vi: rozsvícená lampa, točící se ventilátor). */
  iconOn?: boolean;
  /** Barva světla ikony (probarvení) a intenzita 0–1 podle jasu. */
  iconLight?: string;
  iconLevel?: number;
  /** Klasické ikony místo ikon Vi. */
  classicIcons?: boolean;
  /** Animace ikony podle stavu (core/anim-rules.ts): záře kolem dlaždice. */
  tileRanim?: { cls: string; style: string };
  /** Bez hlavní ikony (Vzhled → Ikony → Tvar dlaždice: Žádná). */
  hideIcon?: boolean;
  /** Volitelný obrázek místo ikony (cesta v HA, např. /local/lampa.webp). */
  image?: string;
  /** Vrstvy přes obrázek v dlaždici (Obrázková karta: rozsvícená světla v náhledu). */
  imageOverlay?: unknown;
  title: string;
  /** Skrýt název (Obsah); název zůstane pro čtečky obrazovky. */
  hideTitle?: boolean;
  stateText: string;
  /** Skrýt stav a tečku stavu (Obsah). */
  hideState?: boolean;
  /** Logo za stavem (karta Televize: aplikace, ze které se hraje). */
  stateLogo?: TemplateResult;
  subtitle?: string;
  buttons: HeaderButton[];
  /** Klepnutí na ikonu nebo název (výchozí: podrobnosti entity). */
  onInfo?: () => void;
  infoLabel?: string;
  /** Ťuknutí a podržení zvlášť pro ikonu a název (jinak onInfo). */
  onIconTap?: () => void;
  onIconHold?: () => void;
  onTitleTap?: () => void;
  onTitleHold?: () => void;
  /** Prvek před tlačítky vpravo (Přepínač: pilulka Ruční / Automatika, návrh 37). */
  beforeButtons?: TemplateResult | typeof nothing;
}

/** Dlaždice s ikonou (záhlaví karty a minimalistická podoba): záře, světlo, ťuknutí a podržení. */
export function renderTile(o: HeaderOptions, iconTap?: () => void, iconHold?: () => void): TemplateResult {
  noteTileIcon(o.icon);
  const drawn = !o.image && !o.classicIcons && viIconFor(o.icon) !== undefined;
  const ip = press(iconTap, iconHold);
  const active = (tap?: () => void, hold?: () => void) => !!(tap || hold);
  const tile = html`      <div
        class="tile ${o.tileOn === undefined ? "" : o.tileOn ? "tile-on" : "tile-off"} anim-${drawn ? "none" : (o.tileAnimation ?? "none")} ${drawn ? "drawn" : ""}"
        part="tile"
        role=${active(iconTap, iconHold) ? "button" : nothing}
        tabindex=${active(iconTap, iconHold) ? 0 : nothing}
        aria-label=${active(iconTap, iconHold) && o.infoLabel ? `${o.infoLabel}: ${o.title}` : nothing}
        @pointerdown=${ip.down}
        @pointermove=${ip.move}
        @pointerup=${ip.up}
        @pointercancel=${ip.up}
        @click=${ip.click}
        @contextmenu=${ip.contextmenu}
        @keydown=${ip.keydown}
      >
        <span class="glow" part="tile-glow"></span>
        ${o.tileAnimation === "light" && !drawn ? html`<span class="spill" part="tile-light" aria-hidden="true"></span>` : nothing}
        ${o.image
          ? html`<img class="tile-image" part="tile-icon" src=${o.image} alt="" loading="lazy" />${o.imageOverlay ?? nothing}`
          : html`<vi-icon
              part="tile-icon"
              .icon=${o.icon}
              .on=${o.iconOn ?? false}
              .still=${o.tileAnimation === "none"}
              class=${drawn ? "tile-icon drawn" : "tile-icon"}
              .classic=${o.classicIcons ?? false}
              .light=${o.iconLight ?? ""}
              .level=${o.iconLevel ?? 1}
            ></vi-icon>`}
      </div>`;
  // Animace podle stavu: kroužek kolem dlaždice (dlaždice sama ořezává svůj obsah).
  return o.tileRanim?.cls ? html`<span class="tile-ring ${o.tileRanim.cls}" part="tile-ring" style=${o.tileRanim.style}>${tile}</span>` : tile;
}

export function renderHeader(o: HeaderOptions): TemplateResult {
  // Ikona a název mají každý své ťuknutí a podržení (výchozí ťuknutí: podrobnosti).
  const iconTap = o.onIconTap ?? o.onInfo;
  const titleTap = o.onTitleTap ?? o.onInfo;
  const tp = press(titleTap, o.onTitleHold);
  const active = (tap?: () => void, hold?: () => void) => !!(tap || hold);
  return html`
    <div class="head" part="head">
      <div class="info ${active(iconTap, o.onIconHold) || active(titleTap, o.onTitleHold) ? "clickable" : ""}">
      ${o.hideIcon ? nothing : renderTile(o, iconTap, o.onIconHold)}
      <div
        class="titles"
        part="titles"
        role=${active(titleTap, o.onTitleHold) ? "button" : nothing}
        tabindex=${active(titleTap, o.onTitleHold) ? 0 : nothing}
        aria-label=${active(titleTap, o.onTitleHold) && o.infoLabel ? `${o.infoLabel}: ${o.title}` : nothing}
        @pointerdown=${tp.down}
        @pointermove=${tp.move}
        @pointerup=${tp.up}
        @pointercancel=${tp.up}
        @click=${tp.click}
        @contextmenu=${tp.contextmenu}
        @keydown=${tp.keydown}
      >
        ${o.hideTitle ? nothing : html`<div class="title" part="title">${o.title}</div>`}
        ${o.hideState && !o.subtitle
          ? nothing
          : html`<div class="status" part="status">
              ${o.hideState ? nothing : html`<span class="stg"><span class="dot" part="dot"></span><span class="state" part="state">${o.stateText}</span>${o.stateLogo ?? nothing}</span>`}
              ${o.subtitle ? html`<span class="sub ${o.hideState ? "alone" : ""}" part="subtitle">${o.subtitle}</span>` : nothing}
            </div>`}
      </div>
      </div>
      <div class="btns" part="buttons">
        ${o.beforeButtons ?? nothing}
        ${o.buttons
          .filter((b) => !b.hidden)
          .map((b) => {
            const bp = press(b.onClick, b.onHold);
            const look = b.id === "power" ? b.look : undefined;
            const face = look ? switchFace(look, !!b.pressed, b.texts ?? { on: "ON", off: "OFF" }) : undefined;
            return html`
              <button
                type="button"
                class="rbtn ${b.id} ${face ? "bev" : ""} ${look && switchWide(look) ? "wide" : ""} ${look ? `shape-${look.shape} ${switchClasses(look)}` : ""} ${b.pressed ? "on" : ""} ${b.ranim?.cls ?? ""}"
                style=${b.ranim?.style ?? ""}
                part="button-${b.id}"
                aria-label=${b.label}
                aria-pressed=${b.id === "power" ? (b.pressed ? "true" : "false") : nothing}
                ?disabled=${b.disabled}
                @pointerdown=${bp.down}
                @pointermove=${bp.move}
                @pointerup=${bp.up}
                @pointercancel=${bp.up}
                @click=${bp.click}
                @contextmenu=${bp.contextmenu}
              >
                ${face ?? html`<vi-icon .icon=${b.icon}></vi-icon>`}
              </button>
            `;
          })}
      </div>
    </div>
  `;
}
