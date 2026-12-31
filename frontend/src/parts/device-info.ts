// Sdílený díl (návrh 40, 7. 12. 2026): co karta zjistí o zařízení své entity a ukáže bez nastavování.
// Vzniklo z karty Robot: entity téhož zařízení (registr HA), baterie, problémy hlášené zařízením,
// spotřební díly s proužkem a Vynulovat, podoba Velký obrázek. Používá Robot, Zámek, Senzor, Zabezpečení
// (baterie, problémy), Bazén, Termostat, Topení (díly) a Zámek, Termostat, Spínač (Velký obrázek).
import { css, html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant, HassEntity } from "../core/types";
import type { StatusChip } from "./status-chips";
import { press } from "./press";
import { stateText, tv } from "../tokens/tokens";

/** Entity téhož zařízení (registr HA). */
export function deviceSiblings(hass: HomeAssistant | undefined, entity: string | undefined): string[] {
  const reg = hass?.entities;
  const dev = entity ? reg?.[entity]?.device_id : undefined;
  if (!reg || !dev) return [];
  return Object.keys(reg).filter((id) => id !== entity && reg[id]?.device_id === dev);
}

/** Baterie v % (nastavená entita, senzor baterie zařízení, atribut battery_level). */
export function deviceBattery(hass: HomeAssistant | undefined, entity: string | undefined, batteryEntity?: string): { value?: number; entity?: string; charging?: boolean } {
  const sib = deviceSiblings(hass, entity);
  const id = batteryEntity || sib.find((x) => x.startsWith("sensor.") && hass?.states?.[x]?.attributes?.device_class === "battery");
  const st = id ? hass?.states?.[id] : undefined;
  const level = st ? st.state : hass?.states?.[entity ?? ""]?.attributes?.battery_level;
  // Number(null) i Number("") je 0: neznámá baterie by se hlásila jako vybitá.
  const raw = level === null || level === undefined || level === "" ? NaN : Number(level);
  const chg = sib.find((x) => x.startsWith("binary_sensor.") && hass?.states?.[x]?.attributes?.device_class === "battery_charging");
  return { value: Number.isFinite(raw) ? Math.round(raw) : undefined, entity: id || undefined, charging: chg ? hass?.states?.[chg]?.state === "on" : undefined };
}

/** Problémy hlášené zařízením (binární čidla „problem“, která jsou zapnutá) jako štítky. */
export function deviceProblemChips(hass: HomeAssistant | undefined, entity: string | undefined): StatusChip[] {
  return deviceSiblings(hass, entity)
    .filter((id) => id.startsWith("binary_sensor.") && hass?.states?.[id]?.attributes?.device_class === "problem" && hass?.states?.[id]?.state === "on")
    .map((id) => ({ kind: "custom", entity: id, name: String(hass?.states?.[id]?.attributes?.friendly_name ?? id), icon: "mdi:alert-outline", color: "var(--vi-status-warn, #ffb43a)", show: "always" }));
}

/** Nastavení „zařízení“ u karet Zámek, Senzor, Zabezpečení. */
export interface DeviceChipsConfig {
  /** Baterie (výchozí senzor baterie téhož zařízení, jinak atribut battery_level). */
  battery_entity?: string;
  /** Pod kolik % je baterie slabá (výchozí 20). */
  battery_low?: number;
  /** false = štítky baterie a problémů zařízení vypnuté. */
  device_chips?: boolean;
}

/** Štítky slabé baterie a problémů zařízení (Zámek, Senzor, Zabezpečení). */
export function deviceChips(hass: HomeAssistant | undefined, entity: string | undefined, c: DeviceChipsConfig, t: (k: string, v?: Record<string, string>) => string): StatusChip[] {
  if (c.device_chips === false || !entity) return [];
  const out: StatusChip[] = [];
  // Karta, která sama ukazuje baterii (senzor baterie), štítek nepotřebuje.
  if (hass?.states?.[entity]?.attributes?.device_class !== "battery") {
    const b = deviceBattery(hass, entity, c.battery_entity);
    if (b.value !== undefined && b.value <= (c.battery_low ?? 20) && !b.charging)
      out.push({ kind: "custom", entity: b.entity ?? entity, name: t("card.battery_low", { n: String(b.value) }), icon: "mdi:battery-alert-variant-outline", color: "var(--vi-status-warn, #ffb43a)", show: "always" });
  }
  return [...out, ...deviceProblemChips(hass, entity)];
}

// ---------- Spotřební díly ----------

export interface Consumable {
  entity: string;
  name?: string;
  /** Životnost v hodinách (u senzorů zbývajícího času); u % se nepoužije. */
  max?: number;
  /** Tlačítko (button, script, input_button) vynulování po výměně. */
  reset?: string;
}

/** Nastavení dílů (Robot, Bazén, Termostat, Topení). */
export interface ConsumablesConfig {
  /** Spotřební díly (Robot: bez volby najít u zařízení; prázdný seznam = žádné). */
  consumables?: (string | Consumable)[];
  /** Seznam dílů: jen opotřebené (výchozí), všechny, skrytý (štítek zůstane). */
  consumables_show?: "low" | "all" | "hidden";
  /** Pod kolik % životnosti je díl opotřebený (výchozí 10). */
  consumables_low?: number;
}

const CONSUMABLE_KEYS = ["main_brush", "side_brush", "filter", "sensor", "mop", "strainer", "dust", "blade", "brush", "pad"];
const CONSUMABLE_MAX: Record<string, number> = { main_brush: 300, side_brush: 200, filter: 150, sensor: 30, mop: 180, strainer: 300, dust: 300, blade: 100, brush: 300, pad: 180 };

/** Klíč dílu podle id nebo translation_key („main_brush“…), nebo undefined. */
export function consumableKey(id: string, tk?: string | null): string | undefined {
  // Jen část za tečkou: doména „sensor.“ by se jinak shodovala s dílem „sensor“ (čidla).
  const s = `${tk ?? ""} ${id.slice(id.indexOf(".") + 1)}`.toLowerCase();
  return CONSUMABLE_KEYS.find((k) => s.includes(k));
}

/** Životnost dílu v hodinách, když ji karta nemá nastavenou. */
export const consumableMax = (hass: HomeAssistant | undefined, id: string): number => CONSUMABLE_MAX[consumableKey(id, hass?.entities?.[id]?.translation_key) ?? ""] ?? 300;

/** Zbývající životnost dílu 0–1 (% nebo zbývající čas proti životnosti), nebo undefined. */
export function consumableLeft(st: HassEntity | undefined, max?: number, key?: string): number | undefined {
  const v = Number(st?.state);
  if (!st || !Number.isFinite(v)) return undefined;
  const unit = String(st.attributes?.unit_of_measurement ?? "");
  if (unit === "%") return Math.max(0, Math.min(1, v / 100));
  const h = unit === "s" ? v / 3600 : unit === "min" ? v / 60 : unit === "d" ? v * 24 : v;
  const life = max && max > 0 ? max : CONSUMABLE_MAX[key ?? ""] ?? 300;
  return Math.max(0, Math.min(1, h / life));
}

/** Nastavené díly (řetězce nebo objekty). */
export function consumableList(raw: unknown): Consumable[] {
  return Array.isArray(raw)
    ? raw
        .map((x) => (typeof x === "string" ? { entity: x } : x && typeof x === "object" && typeof (x as Consumable).entity === "string" ? (x as Consumable) : undefined))
        .filter((x): x is Consumable => !!x && !!x.entity)
    : [];
}

/** Opotřebené díly (zbývá nejvýš consumables_low %). */
export function lowConsumables(hass: HomeAssistant | undefined, list: Consumable[], low = 10): Consumable[] {
  return list.filter((x) => {
    const left = consumableLeft(hass?.states?.[x.entity], x.max, consumableKey(x.entity, hass?.entities?.[x.entity]?.translation_key));
    return left !== undefined && left <= low / 100;
  });
}

/** Název dílu: vlastní, známý (Hlavní kartáč, Filtr…), jinak název entity. */
export function consumableName(hass: HomeAssistant | undefined, x: Consumable, t: (k: string) => string): string {
  if (x.name) return x.name;
  const key = consumableKey(x.entity, hass?.entities?.[x.entity]?.translation_key);
  const known = key ? t(`robot.part_${key}`) : "";
  return known && !known.startsWith("robot.") ? known : String(hass?.states?.[x.entity]?.attributes?.friendly_name ?? x.entity);
}

/** Štítek opotřebených dílů („Vyměnit: Filtr“, „Vyměnit díly: 2“). */
export function consumablesChip(hass: HomeAssistant | undefined, low: Consumable[], t: (k: string, v?: Record<string, string>) => string): StatusChip[] {
  if (!low.length) return [];
  return [
    {
      kind: "custom",
      entity: low[0].entity,
      name: low.length > 1 ? t("robot.parts_low_n", { n: String(low.length) }) : t("robot.parts_low_one", { name: consumableName(hass, low[0], t) }),
      icon: "mdi:wrench-clock",
      color: "var(--vi-status-warn, #ffb43a)",
      show: "always",
    },
  ];
}

/** Seznam dílů: proužek životnosti, opotřebené oranžově, Vynulovat (s potvrzením přes onReset). */
export function renderConsumables(o: {
  hass?: HomeAssistant;
  list: Consumable[];
  show?: "low" | "all" | "hidden";
  low?: number;
  t: (k: string) => string;
  onInfo: (entity: string) => void;
  onReset: (x: Consumable, button: string) => void;
}): TemplateResult | typeof nothing {
  if (o.show === "hidden" || !o.list.length) return nothing;
  const lowSet = new Set(lowConsumables(o.hass, o.list, o.low).map((x) => x.entity));
  const list = o.show === "all" ? o.list : o.list.filter((x) => lowSet.has(x.entity));
  if (!list.length) return nothing;
  const rows = list.map((x) => {
    const st = o.hass?.states?.[x.entity];
    const key = consumableKey(x.entity, o.hass?.entities?.[x.entity]?.translation_key);
    const left = consumableLeft(st, x.max, key);
    const unit = String(st?.attributes?.unit_of_measurement ?? "");
    const v = Number(st?.state);
    // Dny (servis kotle) zůstanou ve dnech, ostatní čas v hodinách.
    const val = !Number.isFinite(v) ? o.t("card.unavailable") : unit === "%" ? `${Math.round(v)} %` : unit === "d" ? `${Math.round(v)} d` : `${Math.round(unit === "s" ? v / 3600 : unit === "min" ? v / 60 : v)} h`;
    const np = press(() => o.onInfo(x.entity));
    const low = lowSet.has(x.entity);
    const reset = x.reset;
    return html`<div class="cv-member ${low ? "on rb-low" : ""}" role="listitem">
      <div class="cv-mrow">
        <span class="cv-mname" role="button" tabindex="0" @pointerdown=${np.down} @pointermove=${np.move} @pointerup=${np.up} @pointercancel=${np.up} @click=${np.click} @keydown=${np.keydown}
          ><span class="cv-mtitle">${consumableName(o.hass, x, o.t)}</span><span class="cv-mstate">${val}</span></span
        >
        ${reset ? html`<button type="button" class="rb-reset" @click=${() => o.onReset(x, reset)}>${o.t("robot.reset")}</button>` : nothing}
      </div>
      ${left !== undefined ? html`<div class="rb-bar" aria-hidden="true"><span style="width: ${Math.round(left * 100)}%"></span></div>` : nothing}
    </div>`;
  });
  return html`<div class="cv-members" role="list" aria-label=${o.t("robot.parts")}>${rows}</div>`;
}

/** Proužek postupu s popiskem (Robot: průběh úklidu, Auto: baterie a palivo). marker = značka v % (limit nabití). */
export function renderProgressBar(o: { label: string; text: string; pct: number; marker?: number; low?: boolean; bare?: boolean }): TemplateResult {
  const pct = Math.max(0, Math.min(100, Math.round(o.pct)));
  return html`<div class="rb-prog ${o.low ? "rb-low" : ""}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pct} aria-label=${o.label}>
    ${o.bare ? nothing : html`<div class="rb-ptext"><span>${o.label}</span><span>${o.text}</span></div>`}
    <div class="rb-track">
      <div class="rb-bar"><span style="width: ${pct}%"></span></div>
      ${o.marker !== undefined ? html`<i class="rb-mark" style="left: ${Math.max(0, Math.min(100, o.marker))}%"></i>` : nothing}
    </div>
  </div>`;
}

/** Služba vynulování dílu podle domény tlačítka. */
export function resetCall(button: string): [string, string, Record<string, unknown>] {
  const d = button.split(".")[0];
  // Pomocník s datem (koment 689): vynulování = dnešní datum a čas.
  if (d === "input_datetime") {
    const n = new Date();
    const p = (x: number) => String(x).padStart(2, "0");
    return ["input_datetime", "set_datetime", { entity_id: button, datetime: `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())} ${p(n.getHours())}:${p(n.getMinutes())}:00` }];
  }
  return [d === "script" ? "script" : d === "input_button" ? "input_button" : "button", d === "script" ? "turn_on" : "press", { entity_id: button }];
}

export const consumableStyles = css`
  /* Seznam řádků (Rolety, díly Robota a dalších karet; vzhled jako seznam světel karty Světlo). */
  .cv-members {
    display: grid;
    gap: ${tv("space-gap-small")};
    margin-top: ${tv("space-section")};
    padding: ${tv("space-status-top")};
    border-radius: ${tv("radius-panel")};
    background: ${tv("color-panel")};
  }
  .cv-member {
    display: grid;
    padding: 0 0 0 ${tv("space-preset-x")};
    color: ${tv("color-text-muted")};
  }
  .cv-member.on {
    color: ${tv("color-text")};
  }
  .cv-mrow {
    display: flex;
    align-items: center;
    gap: ${tv("space-row")};
    min-height: ${tv("size-touch")};
  }
  .cv-mname {
    flex: 1;
    min-width: 0;
    display: grid;
    cursor: pointer;
  }
  .cv-mtitle,
  .cv-mstate {
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }
  .cv-mstate {
    font-size: ${tv("font-size-small")};
    color: ${tv("color-text-muted")};
  }
  .rb-low .cv-mstate {
    color: ${stateText("status-warn")};
    font-weight: ${tv("font-weight-label")};
  }
  /* Proužek končí stejně daleko od okraje jako začíná text (komenty 578, 579). */
  .rb-bar {
    height: 4px;
    /* Pod proužkem místo jako mezi řádky (koment 583). */
    margin: 2px ${tv("space-preset-x")} ${tv("space-gap-small")} 0;
    border-radius: 2px;
    background: ${tv("color-track")};
    overflow: hidden;
  }
  .rb-bar span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: ${tv("status-ok")};
  }
  .rb-low .rb-bar span {
    background: ${tv("status-warn")};
  }
  .rb-prog {
    display: grid;
    gap: 4px;
    margin-top: ${tv("space-section")};
  }
  .rb-track {
    position: relative;
    margin: 0 ${tv("space-preset-x")};
  }
  .rb-prog .rb-bar {
    margin: 0;
    height: 6px;
    border-radius: 3px;
  }
  .rb-prog .rb-bar span {
    background: linear-gradient(90deg, ${tv("color-accent-1")}, ${tv("color-accent-2")});
  }
  .rb-prog.rb-low .rb-bar span {
    background: ${tv("status-warn")};
  }
  .rb-mark {
    position: absolute;
    top: -3px;
    bottom: -3px;
    width: 2px;
    margin-left: -1px;
    border-radius: 1px;
    background: ${tv("color-text")};
  }
  .rb-ptext {
    display: flex;
    justify-content: space-between;
    gap: ${tv("space-gap-small")};
    padding: 0 ${tv("space-preset-x")};
    color: ${tv("color-text-muted")};
    font-size: ${tv("font-size-small")};
  }
  /* Menší tlačítko (koment 577); dotyková plocha zůstane na výšku řádku (::after). */
  .rb-reset {
    position: relative;
    min-height: 30px;
    margin-right: ${tv("space-preset-x")};
    padding: 0 ${tv("space-gap-small")};
    border: 0;
    border-radius: ${tv("radius-button")};
    background: ${tv("color-control")};
    color: ${tv("color-text")};
    font: inherit;
    font-size: ${tv("font-size-small")};
    cursor: pointer;
    flex: none;
  }
  .rb-reset::after {
    content: "";
    position: absolute;
    inset: -7px 0;
  }
`;

// ---------- Velký obrázek ----------

/** Podoba Velký obrázek (layout: picture): místo záhlaví velká ikona či fotka, pod ní stav. */
export const isPicture = (c: { layout?: unknown } | undefined): boolean => c?.layout === "picture";

/** Velký obrázek (koment 582 u Robota): ikona (pohybuje se, když je zapnuto) nebo obrázek, název na přání, stav. */
export function renderPicture(o: {
  title: string;
  icon: string;
  on: boolean;
  image?: string;
  /** Obrázek je mapa nebo snímek (celý, ne oříznutý). */
  contain?: boolean;
  showTitle: boolean;
  /** Velikost obrázku v px (picture_size, koment 589); bez ní 180 px, na úzké kartě 132 px. */
  size?: number;
  state?: string;
  classic: boolean;
  still: boolean;
  tap?: () => void;
  hold?: () => void;
}): TemplateResult {
  const np = press(o.tap, o.hold);
  const size = Number(o.size);
  return html`<div class="rb-pic" part="picture" style=${size > 0 ? `--vi-picture-size:${Math.round(size)}px` : nothing}>
    <div
      class="rb-img ${o.on ? "on" : ""} ${o.contain ? "map" : ""}"
      part="picture-image"
      role="button"
      tabindex="0"
      aria-label=${o.title}
      @pointerdown=${np.down}
      @pointermove=${np.move}
      @pointerup=${np.up}
      @pointercancel=${np.up}
      @click=${np.click}
      @contextmenu=${np.contextmenu}
      @keydown=${np.keydown}
    >
      ${o.image ? html`<img src=${o.image} alt="" loading="lazy" />` : html`<vi-icon .icon=${o.icon} .on=${o.on} .classic=${o.classic} .still=${o.still} trim></vi-icon>`}
    </div>
    ${o.showTitle ? html`<div class="rb-ptitle" part="title">${o.title}</div>` : nothing}
    ${o.state !== undefined ? html`<div class="rb-pstate" part="state">${o.state}</div>` : nothing}
  </div>`;
}

export const pictureStyles = css`
  /* Velký obrázek (koment 582): ikona nebo fotka uprostřed, pod ní stav. */
  .rb-pic {
    display: grid;
    justify-items: center;
    gap: ${tv("space-gap-small")};
  }
  .rb-img {
    width: min(100%, var(--vi-picture-size, 180px));
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    cursor: pointer;
    border-radius: ${tv("radius-panel")};
    overflow: hidden;
  }
  .rb-img vi-icon {
    --vi-icon-size: 100%;
    width: 100%;
    height: 100%;
  }
  /* Kreslená ikona bez prázdného místa nad a pod (koment 590): rámeček má výšku kresby. */
  .rb-img:has(vi-icon[trimmed]) {
    aspect-ratio: auto;
    overflow: visible;
  }
  .rb-img vi-icon[trimmed] {
    height: auto;
  }
  .rb-img img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .rb-img.map img {
    object-fit: contain;
  }
  @container (max-width: 300px) {
    .rb-img {
      width: min(100%, var(--vi-picture-size, 132px));
    }
  }
  .rb-ptitle {
    font-size: ${tv("font-size-title")};
    font-weight: ${tv("font-weight-title")};
    text-align: center;
  }
  .rb-pstate {
    color: ${tv("color-text-muted")};
    font-size: ${tv("font-size-status")};
    text-align: center;
  }
  .on .rb-pstate,
  .card.on .rb-pstate {
    color: ${tv("color-text")};
  }
`;
