// Stupnice s ideální zónou (karta Bazén, 3. 12. 2026; průzkum docs/vyzkum/bazen.md). Nový sdílený díl: žádný
// hotový díl neukazuje hodnotu na pásu s barevnými pásmy (ideál zeleně, varování oranžově, mimo červeně).
// Hodí se i Senzoru a Entitám (nabídnout návrhem). Vše přes tokeny Vi, barevný text přes stateTextStr.
import { css, html, nothing, type TemplateResult } from "lit";
import { tv, stateTextStr } from "../tokens/tokens";

/** Výchozí rozsahy podle veličiny (pH, ORP, chlor…): stupnice, ideál a varovné pásmo. */
export interface RangeSpec {
  min: number;
  max: number;
  /** Ideální rozsah [od, do]. */
  ideal: [number, number];
  /** Varovné pásmo kolem ideálu [od, do] (mimo něj = kritické); bez něj ideál ± čtvrtina šířky ideálu. */
  warn?: [number, number];
  unit?: string;
  icon?: string;
  decimals?: number;
}

export type RangeKind = "ph" | "orp" | "chlorine" | "salt" | "tds" | "pressure" | "temperature" | "humidity" | "co2" | "room_temperature" | "pm25";

/** Doporučené hodnoty bazénové vody (pH 7,0–7,4, ORP 650–750 mV, volný chlor 1–3 mg/l…). */
export const RANGE_KINDS: Record<RangeKind, RangeSpec> = {
  ph: { min: 6.4, max: 8.4, ideal: [7.0, 7.4], warn: [6.8, 7.8], icon: "mdi:ph", decimals: 1 },
  orp: { min: 400, max: 900, ideal: [650, 750], warn: [600, 800], unit: "mV", icon: "mdi:flash-triangle-outline", decimals: 0 },
  chlorine: { min: 0, max: 5, ideal: [1, 3], warn: [0.5, 4], unit: "mg/l", icon: "mdi:flask-outline", decimals: 1 },
  salt: { min: 2000, max: 7000, ideal: [3500, 5000], warn: [3000, 6000], unit: "mg/l", icon: "mdi:shaker-outline", decimals: 0 },
  tds: { min: 0, max: 3000, ideal: [250, 1500], warn: [100, 2000], unit: "ppm", icon: "mdi:water-opacity", decimals: 0 },
  pressure: { min: 0, max: 2.5, ideal: [0.6, 1.4], warn: [0.4, 1.8], unit: "bar", icon: "mdi:gauge", decimals: 1 },
  temperature: { min: 15, max: 35, ideal: [27, 30], warn: [24, 32], unit: "°C", icon: "mdi:pool-thermometer", decimals: 1 },
  // Návrh 37 (Senzor, Entity): ovzduší v místnosti.
  humidity: { min: 0, max: 100, ideal: [40, 60], warn: [30, 70], unit: "%", icon: "mdi:water-percent", decimals: 0 },
  co2: { min: 400, max: 2000, ideal: [400, 1000], warn: [400, 1400], unit: "ppm", icon: "mdi:molecule-co2", decimals: 0 },
  room_temperature: { min: 14, max: 30, ideal: [20, 23], warn: [18, 25], unit: "°C", icon: "mdi:thermometer", decimals: 1 },
  pm25: { min: 0, max: 75, ideal: [0, 12], warn: [0, 35], unit: "µg/m³", icon: "mdi:blur", decimals: 0 },
};

/** Veličiny vody (výběr v editoru Bazénu; místnost tam nepatří). */
export const POOL_RANGE_KINDS: RangeKind[] = ["ph", "orp", "chlorine", "salt", "tds", "pressure", "temperature"];

/** Ruční rozsah stupnice z konfigurace (Senzor, Entity): přepíše výchozí hodnoty druhu. */
export interface RangeOverride {
  min?: number;
  max?: number;
  ideal?: [number, number];
  warn?: [number, number];
}

/** Veličina ovzduší v místnosti (Senzor, Entity): vlhkost, CO₂, teplota, PM2,5. */
export function guessRoomKind(attrs: Record<string, unknown> | undefined, id = ""): RangeKind | undefined {
  const dc = String(attrs?.device_class ?? "");
  const unit = String(attrs?.unit_of_measurement ?? "").toLowerCase();
  const name = `${id} ${String(attrs?.friendly_name ?? "")}`.toLowerCase();
  if (dc === "humidity" || (unit === "%" && /humid|vlhk|feucht/.test(name))) return "humidity";
  if (dc === "carbon_dioxide" || unit === "ppm") return "co2";
  if (dc === "temperature" || unit === "°c") return "room_temperature";
  if (dc === "pm25") return "pm25";
  return undefined;
}

/**
 * Stupnice pro obecný senzor: výchozí rozsah podle veličiny (místnost, pak bazén), přepsaný ručním rozsahem.
 * Bez známé veličiny a bez ideálu vrátí undefined (stupnice se neukáže).
 */
export function rangeSpecFor(id: string, attrs: Record<string, unknown> | undefined, o?: RangeOverride | boolean): RangeSpec | undefined {
  const own = o && typeof o === "object" ? o : {};
  const kind = guessRoomKind(attrs, id) ?? guessKind(id, attrs);
  const base = kind ? RANGE_KINDS[kind] : undefined;
  const ideal = own.ideal ?? base?.ideal;
  if (!ideal || !Number.isFinite(ideal[0]) || !Number.isFinite(ideal[1])) return undefined;
  const span = Math.max(1e-9, ideal[1] - ideal[0]);
  const min = own.min ?? base?.min ?? ideal[0] - span;
  const max = own.max ?? base?.max ?? ideal[1] + span;
  if (!(max > min)) return undefined;
  return { ...(base ?? {}), min, max, ideal, warn: own.warn ?? (own.ideal ? undefined : base?.warn) };
}

/** Veličina podle entity (device_class, jednotka, název): pH, ORP, chlor… */
export function guessKind(id: string, attrs: Record<string, unknown> | undefined): RangeKind | undefined {
  const dc = String(attrs?.device_class ?? "");
  const unit = String(attrs?.unit_of_measurement ?? "").toLowerCase();
  const name = `${id} ${String(attrs?.friendly_name ?? "")}`.toLowerCase();
  if (dc === "ph" || /\bph\b|_ph\b/.test(name)) return "ph";
  if (unit === "mv" || /orp|redox/.test(name)) return "orp";
  if (/chlor|cl2|chlore/.test(name)) return "chlorine";
  if (/salt|sůl|sul\b|salin/.test(name)) return "salt";
  if (/tds|conduct|vodivost/.test(name)) return "tds";
  if (dc === "pressure" || unit === "bar") return "pressure";
  if (dc === "temperature" || unit === "°c") return "temperature";
  return undefined;
}

export type RangeLevel = "ok" | "warn" | "crit";

/** Pásmo hodnoty: v ideálu, ve varovném pásmu, mimo. */
export function rangeLevel(v: number, s: Pick<RangeSpec, "ideal" | "warn">): RangeLevel {
  const [a, b] = s.ideal;
  if (v >= a && v <= b) return "ok";
  const w = s.warn ?? [a - (b - a) / 4, b + (b - a) / 4];
  return v >= w[0] && v <= w[1] ? "warn" : "crit";
}

export const RANGE_COLORS: Record<RangeLevel, string> = {
  ok: "var(--vi-status-ok, #4fd18b)",
  warn: "var(--vi-status-warn, #ffb43a)",
  crit: "var(--vi-status-crit, #ff6b6b)",
};

const pct = (v: number, min: number, max: number) => Math.max(0, Math.min(100, ((v - min) / Math.max(1e-9, max - min)) * 100));

export interface RangeBarOptions {
  name: string;
  /** Hodnota (undefined = neznámá: pás bez značky, text „–“). */
  value: number | undefined;
  /** Hotový text hodnoty (s jednotkou). */
  text: string;
  spec: RangeSpec;
  icon?: string;
  /** Značka cíle (např. požadovaná teplota). */
  target?: number;
  /** Popisek pod pásem (např. „cíl 29 °C“). */
  note?: string;
  /** Velká hodnota (teplota vody). */
  big?: boolean;
  /** Jen pás bez názvu a hodnoty (Senzor, Entity: hodnota je jinde na kartě). */
  bare?: boolean;
  onTap?: () => void;
  onHold?: () => void;
  handlers?: { down: (e: PointerEvent) => void; move: (e: PointerEvent) => void; up: (e: PointerEvent) => void; click: (e: MouseEvent) => void; keydown: (e: KeyboardEvent) => void };
}

/** Jedna stupnice: název a hodnota nahoře, pod nimi pás s pásmy a značkou hodnoty. */
export function renderRangeBar(o: RangeBarOptions): TemplateResult {
  const s = o.spec;
  const w = s.warn ?? [s.ideal[0] - (s.ideal[1] - s.ideal[0]) / 4, s.ideal[1] + (s.ideal[1] - s.ideal[0]) / 4];
  const zone = (a: number, b: number, cls: string) => {
    const l = pct(a, s.min, s.max);
    const r = pct(b, s.min, s.max);
    return r > l ? html`<span class="rb-zone ${cls}" style="left:${l}%;width:${r - l}%"></span>` : nothing;
  };
  const known = o.value !== undefined && Number.isFinite(o.value);
  const lvl = known ? rangeLevel(o.value!, s) : undefined;
  const h = o.handlers;
  return html`<div
    class="rb ${o.big ? "big" : ""} ${lvl ? `lv-${lvl}` : "lv-none"}"
    part="range"
    role=${h ? "button" : "group"}
    tabindex=${h ? "0" : "-1"}
    aria-label=${`${o.name}: ${o.text}`}
    @pointerdown=${h?.down}
    @pointermove=${h?.move}
    @pointerup=${h?.up}
    @pointercancel=${h?.up}
    @click=${h?.click}
    @keydown=${h?.keydown}
  >
    ${o.bare ? nothing : html`<div class="rb-head">
      ${o.icon ? html`<vi-icon class="rb-ic" .icon=${o.icon}></vi-icon>` : nothing}
      <span class="rb-name">${o.name}</span>
      <span class="rb-val" style=${lvl && lvl !== "ok" && !o.big ? `color:${stateTextStr(RANGE_COLORS[lvl])}` : ""}>${o.text}</span>
    </div>`}
    <div class="rb-track" aria-hidden="true">
      ${zone(s.min, s.max, "crit")}${zone(w[0], w[1], "warn")}${zone(s.ideal[0], s.ideal[1], "ok")}
      ${o.target !== undefined && Number.isFinite(o.target) ? html`<span class="rb-target" style="left:${pct(o.target, s.min, s.max)}%"></span>` : nothing}
      ${known ? html`<span class="rb-mark" style="left:${pct(o.value!, s.min, s.max)}%"></span>` : nothing}
    </div>
    ${o.note ? html`<div class="rb-note">${o.note}</div>` : nothing}
  </div>`;
}

export const rangeStyles = css`
  /* Stupnice pod Dalšími hodnotami (Rekuperace, Ventilátor): pod sebou, od 560 px vedle sebe. */
  .vscales {
    display: grid;
    gap: ${tv("space-gap-small")};
    grid-template-columns: 1fr;
  }
  @container (min-width: 560px) {
    .vscales {
      grid-template-columns: 1fr 1fr;
    }
  }
  .rb {
    display: grid;
    gap: calc(${tv("space-status-top")} + 2px);
    min-width: 0;
    border-radius: ${tv("radius-preset")};
    outline: none;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .rb[role="group"] {
    cursor: default;
  }
  .rb:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  .rb-head {
    display: flex;
    align-items: baseline;
    gap: ${tv("space-panel-gap")};
    min-width: 0;
  }
  .rb-ic {
    flex: none;
    align-self: center;
    --vi-icon-size: calc(${tv("size-button-icon")} * 0.8);
    color: ${tv("color-text-muted")};
  }
  .rb-name {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: ${tv("font-size-small")};
    font-weight: ${tv("font-weight-label")};
    color: ${tv("color-text-muted")};
  }
  .rb-val {
    flex: none;
    font-size: ${tv("font-size-body")};
    font-weight: ${tv("font-weight-title")};
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .rb.big .rb-head {
    align-items: center;
  }
  .rb.big .rb-name {
    font-size: ${tv("font-size-body")};
  }
  .rb.big .rb-val {
    font-size: ${tv("font-size-value")};
    line-height: 1;
  }
  .rb-track {
    position: relative;
    height: 8px;
    border-radius: 999px;
    background: ${tv("color-track")};
    overflow: visible;
  }
  .rb-zone {
    position: absolute;
    top: 0;
    bottom: 0;
    border-radius: 999px;
  }
  .rb-zone.crit {
    background: color-mix(in srgb, ${tv("status-crit")} 30%, transparent);
  }
  .rb-zone.warn {
    background: color-mix(in srgb, ${tv("status-warn")} 45%, transparent);
  }
  .rb-zone.ok {
    background: color-mix(in srgb, ${tv("status-ok")} 70%, transparent);
  }
  .rb-target {
    position: absolute;
    top: -3px;
    bottom: -3px;
    width: 2px;
    margin-left: -1px;
    border-radius: 1px;
    background: ${tv("color-text-muted")};
  }
  .rb-mark {
    position: absolute;
    top: 50%;
    width: 14px;
    height: 14px;
    margin: -7px 0 0 -7px;
    border-radius: 50%;
    background: ${tv("color-thumb")};
    box-shadow: 0 0 0 2px ${tv("color-surface-base")};
    transition: left ${tv("motion-base")} ${tv("motion-ease")};
  }
  .rb-note {
    font-size: ${tv("font-size-caption")};
    color: ${tv("color-text-muted")};
  }
  @media (prefers-reduced-motion: reduce) {
    .rb-mark {
      transition: none;
    }
  }
`;
