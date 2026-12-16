// Schéma Rekuperace (9. 12. 2026, komenty 638–639): tenká podtřída karty Topení, stejně jako Bazén a
// Energie. Karta Rekuperace ho vloží do své části Schéma (bez záhlaví). Části: jednotka (vlevo odtah a přívod,
// vpravo sání a výfuk), místnosti s přívodem a odtahem (ikona vyústění), venku. Vzduchovody jsou široké trubky
// s tokem uprostřed; barva podle teploty, rychlost podle procent ventilátoru. Za místnostmi obrys domu (jde
// vypnout nebo nahradit vlastním obrázkem). Uzly, kreslení potrubí, podržení na kraji dlaždice = nový výstup a
// zvětšení schématu při kreslení za okraj jsou ze schématu Topení.
import { css, html, nothing, svg } from "lit";
import { ViHeatingCard, type HeatPartConfig, type Layout } from "./vi-heating-card";
import type { PipeKind } from "../parts/heat-schema";

export const VENT_SCHEMA_TYPE = "vi-vent-schema";
export const VENT_SCHEMA_EDITOR = "vi-vent-schema-editor";

/** Co schématu dodá karta Rekuperace (neukládá se do schema_card). */
export interface VentSchemaHost {
  fan_entity?: string;
  /** Teploty vzduchovodů: sání, přívod, odtah, výfuk. */
  air_temps?: Partial<Record<"ao" | "as" | "ae" | "ax", string>>;
  /** Obrys domu za místnostmi (výchozí ano) a vlastní obrázek domu místo obrysu. */
  house?: boolean;
  house_image?: string;
}

export const VENT_HOST_KEYS = ["type", "fan_entity", "air_temps", "house", "house_image", "hide_tools", "embedded"];

/** Výchozí části: dvě místnosti s odtahem, dvě s přívodem, jednotka a venku (z entit karty Rekuperace). */
export function ventSchemaParts(o: { fan?: string; outdoor?: string; supply?: string; extract?: string; name?: string; t: (k: string) => string }): HeatPartConfig[] {
  const room = (id: string, type: "room_in" | "room_out", key: string, x: number, y: number): HeatPartConfig => ({ id, type, name: o.t(`vent.room_${key}`), x, y });
  // Dům 2 × 2: nahoře místnosti s odtahem, dole s přívodem; vedle jednotka a venku (koment 639: dům úzký).
  const parts: HeatPartConfig[] = [
    room("r1", "room_out", "kitchen", 30, 130),
    room("r2", "room_out", "bath", 140, 130),
    room("r3", "room_in", "living", 30, 260),
    room("r4", "room_in", "bedroom", 140, 260),
    { id: "hrv", type: "hrv", name: o.name || o.t("vent.unit"), x: 300, y: 190, ...(o.fan ? { run: { entity: o.fan } } : {}), ...(o.supply ? { value: { entity: o.supply } } : {}) },
    { id: "out", type: "outside", name: o.t("vent.outside"), x: 490, y: 190, ...(o.outdoor ? { value: { entity: o.outdoor } } : {}) },
  ];
  return parts;
}

type Cfg = VentSchemaHost & { parts?: HeatPartConfig[] };

export class ViVentSchema extends ViHeatingCard {
  private get vh(): Cfg {
    return (this.config ?? {}) as Cfg;
  }

  protected pushTiles(): boolean {
    return true;
  }

  /** Texty Rekuperace mají přednost (klíč s příponou _vent), jinak texty Topení. */
  protected t(key: string, vars?: Record<string, string>): string {
    const e = `${key}_vent`;
    const v = super.t(e, vars);
    return v && v !== e ? v : super.t(key, vars);
  }

  protected imageAllowed(): boolean {
    return false;
  }

  /** Barva vzduchovodu podle teploty: od studené modré (−5 °) po teplou oranžovou (25 °). */
  protected airTempColor(k: PipeKind): string | undefined {
    const id = this.vh.air_temps?.[k as "ao"];
    const v = Number(id ? this.hass?.states?.[id]?.state : NaN);
    if (!Number.isFinite(v)) return undefined;
    const f = Math.min(1, Math.max(0, (v + 5) / 30));
    return `color-mix(in srgb, var(--vi-color-heat, #ff8a3a) ${Math.round(f * 100)}%, var(--vi-color-cool, #35c6ff))`;
  }

  /** Rychlost toku podle procent ventilátoru. */
  protected airFlow(): number | undefined {
    const st = this.vh.fan_entity ? this.hass?.states?.[this.vh.fan_entity] : undefined;
    const p = st?.attributes?.percentage == null ? NaN : Number(st.attributes.percentage);
    return st && st.state !== "off" && Number.isFinite(p) ? p / 100 : undefined;
  }

  /** Obrys domu kolem místností (nebo vlastní obrázek domu na jeho místě). */
  protected stageBackdrop(L: Layout): unknown {
    const c = this.vh;
    if (c.house === false) return nothing;
    const rooms = L.geo.filter((g) => g.type === "room_in" || g.type === "room_out");
    if (!rooms.length) return nothing;
    const pad = 16;
    const x0 = Math.min(...rooms.map((g) => g.x)) - pad;
    const x1 = Math.max(...rooms.map((g) => g.x + g.w)) + pad;
    const y0 = Math.min(...rooms.map((g) => g.y)) - pad;
    const y1 = Math.max(...rooms.map((g) => g.y + g.h)) + pad;
    const roof = Math.min(90, Math.round((x1 - x0) * 0.42));
    const top = Math.max(0, y0 - roof);
    if (c.house_image)
      return html`<img class="vhouse-img" src=${c.house_image} alt="" draggable="false" style=${`left:${x0}px;top:${top}px;width:${x1 - x0}px;height:${y1 - top}px`} />`;
    return html`<svg class="vhouse" viewBox="0 0 ${L.W} ${L.H}" width=${L.W} height=${L.H} aria-hidden="true">
      ${svg`<path d=${`M${x0} ${y0} L${(x0 + x1) / 2} ${top} L${x1} ${y0} V${y1} H${x0} Z`} />`}
    </svg>`;
  }

  static getConfigElement(): HTMLElement {
    return document.createElement(VENT_SCHEMA_EDITOR);
  }

  static styles = [
    ...ViHeatingCard.styles,
    // Obrys domu: jemná plocha a obrys za místnostmi (pod potrubím a dlaždicemi).
    css`
      .vhouse,
      .vhouse-img {
        position: absolute;
        left: 0;
        top: 0;
        pointer-events: none;
      }
      .vhouse path {
        fill: var(--vi-color-tile, rgba(255, 255, 255, 0.1));
        fill-opacity: 0.35;
        stroke: var(--vi-color-border, rgba(255, 255, 255, 0.22));
        stroke-width: 2;
        stroke-linejoin: round;
      }
      .vhouse-img {
        object-fit: contain;
        opacity: 0.85;
      }
    `,
  ];
}
