// Karta Rekuperace (vi-ventilation-card, 9. 12. 2026, průzkum docs/vyzkum/rekuperace.md): větrací
// jednotka s rekuperací (Zehnder, Atrea, Vallox, Systemair, Dantherm…) jako entita ventilátoru (fan) s
// procenty a předvolbami. Na kartě: stupeň větrání (posuvník v %), předvolby (Auto, Boost, Noc…), čtyři
// teploty (venku, přívod, odtah, výfuk) s účinností ve stavu, štítek filtru, bypassu a poruchy, CO₂ a
// vlhkost. Entity téhož zařízení se najdou samy (bez značky v kódu), vše jde v editoru přepsat.
// Vše ze sdílených dílů karty Režim (posuvník, předvolby, Další hodnoty, spotřební díly, štítky).
import { ICON_CHOICES } from "./vi-heating-card";
import { css, html, nothing, type PropertyValues } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, inEditorPreview, textPx, withWidth, type EntityStatus } from "../core/card-base";
import type { ActionItem } from "../core/entity-actions";
import { valueOf, type ValueItem } from "../core/value-items";
import { press } from "../parts/press";
import { closeFloat, floatSupported, renderFloat, toggleFloat } from "../parts/floating";
import { renderPresets } from "../parts/presets";
import { intervalDue, serviceChips, type ServiceConfig } from "../parts/service";
import { careOn, type CareConfig } from "../parts/care";
import { logKeyOk } from "../parts/car-stats-view";
import { timerText } from "./vi-entities-card";
import type { ResolvedItem } from "../core/entity-actions";
import type { HaAction } from "../core/actions";
import { rangeLevel, rangeSpecFor, rangeStyles, renderRangeBar, type RangeOverride } from "../parts/range-bar";
import { consumableKey, deviceSiblings, type Consumable, type ConsumablesConfig } from "../parts/device-info";
import type { StatusChip } from "../parts/status-chips";
import { viAsset } from "../core/assets";
import { tv } from "../tokens/tokens";
import { EmbeddedPicture } from "../parts/embedded-picture";
import { pictureEntities } from "./vi-picture-card";
import { VENT_SCHEMA_TYPE, ventSchemaParts } from "./vi-vent-schema";


export const VENT_CARD_TYPE = "vi-ventilation-card";
export const VENT_CARD_EDITOR = "vi-ventilation-card-editor";
export const VENT_DOMAINS = ["fan"];

export interface VentCardConfig extends ModeCardConfig, ConsumablesConfig, ServiceConfig, CareConfig {
  /** Boost na čas (návrh 46 bod 1): výchozí délka v minutách (30) a délky v nabídce podržení. */
  boost_minutes?: number;
  boost_durations?: number[];
  /** false = Boost běží, dokud ho někdo nevypne (bez časovače Vi). */
  boost_timed?: boolean;
  /** Zbývající čas Boostu hlášený jednotkou (minuty nebo čas konce); pak vrací jednotka sama. */
  boost_remaining_entity?: string;
  /** Graf teplot vzduchu (karta Graf): ne (výchozí), pod schématem, nebo v okně po klepnutí na teplotu. */
  graph?: "none" | "schema" | "details";
  /** Období grafu (výchozí 24 h; v grafu jde přepnout 24 h / týden). */
  graph_period?: "24h" | "7d";
  /** Výměna filtru podle data: interval v měsících od poslední výměny (Vynulovat nebo zápis v knize). */
  filter_months?: number;
  /** Najít čidla a štítky u téhož zařízení (výchozí ano). */
  auto_find?: boolean;
  /** Čtyři teploty vzduchu (entita čidla); bez volby se najdou u zařízení. */
  temps?: { outdoor?: string; supply?: string; extract?: string; exhaust?: string };
  /** Teploty zobrazit (výchozí ano). */
  show_temps?: boolean;
  /** Účinnost: vlastní čidlo, jinak se spočítá z teplot (venku, přívod, odtah). */
  efficiency_entity?: string;
  /** Účinnost ve stavu (výchozí ano). */
  show_efficiency?: boolean;
  co2_entity?: string;
  humidity_entity?: string;
  /** Stupnice ideální zóny pod Dalšími hodnotami (návrh 46 bod 2; výchozí obě, když čidlo je). */
  scales?: "none" | "co2" | "humidity" | "both";
  /** Vlastní meze zón stupnice (prázdné = podle veličiny). */
  co2_range?: RangeOverride | true;
  humidity_range?: RangeOverride | true;
  /** Čidlo filtru: zbývající % nebo čas; bez volby se najde u zařízení. */
  filter_entity?: string;
  /** Životnost filtru ve dnech u čidel v časových jednotkách (výchozí 180). */
  filter_days?: number;
  /** Tlačítko vynulování po výměně filtru. */
  filter_reset?: string;
  /** Čidlo „bypass otevřený“ (binární čidlo). */
  bypass_entity?: string;
  /** Přepínač, tlačítko nebo skript Boost (když ho jednotka nemá jako předvolbu). */
  boost_entity?: string;
  /** Čidlo poruchy (binární čidlo „problém“). */
  fault_entity?: string;
  /** Dům ve výchozím schématu (výchozí ano); false = jen jednotka a cesty. */
  house?: boolean;
  /** Schéma: Potrubí (výchozí, jako Topení), Obrázek, nebo žádné. */
  schema?: "pipes" | "image" | "none";
  /** Schéma Potrubí: části, uzly, potrubí a další volby schématu Topení. */
  schema_card?: Record<string, unknown>;
  /** Vlastní obrázek domu místo obrysu za místnostmi (Potrubí). */
  house_image?: string;
  /** Schéma: vlastní obrázek jednotky a na něm nakreslené cesty vzduchu, popisky, hodnoty a ovládání (Obrázková karta). */
  picture_card?: Record<string, unknown>;
}

type Role = "outdoor" | "supply" | "extract" | "exhaust";

/** Předvolba ventilátoru, která je Boost. */
const BOOST_RE = /boost|intens|turbo|party/i;

/** Zbývající sekundy z entity jednotky: minuty, sekundy (jednotka s) nebo čas konce. */
export function boostLeftFromEntity(st: { state: string; attributes?: Record<string, unknown> } | undefined, now = Date.now()): number | undefined {
  if (!st || ["unknown", "unavailable", ""].includes(st.state)) return undefined;
  if (/^\d{4}-\d{2}-\d{2}T/.test(st.state)) {
    const t = Date.parse(st.state);
    return Number.isFinite(t) ? Math.max(0, Math.round((t - now) / 1000)) : undefined;
  }
  const v = Number(st.state);
  if (!Number.isFinite(v) || v <= 0) return undefined;
  const u = String(st.attributes?.unit_of_measurement ?? "min").toLowerCase();
  return Math.round(u === "s" ? v : u === "h" ? v * 3600 : v * 60);
}

/** Jak Boost spustit a jak se vrátit (služby nad entitou časovače); undefined = na čas nejde. */
export function boostCalls(
  kind: "preset" | "switch",
  preset: string | undefined,
  st: { state: string; attributes?: Record<string, unknown> } | undefined,
): { start: { service: string; data?: Record<string, unknown> }; restore: { service: string; data?: Record<string, unknown> } } | undefined {
  if (kind === "switch") return { start: { service: "turn_on" }, restore: { service: "turn_off" } };
  if (!preset || !st) return undefined;
  const prev = typeof st.attributes?.preset_mode === "string" ? st.attributes.preset_mode : undefined;
  const pct = Number(st.attributes?.percentage);
  const restore =
    st.state === "off"
      ? { service: "turn_off" }
      : prev && prev !== "none" && !BOOST_RE.test(prev)
        ? { service: "set_preset_mode", data: { preset_mode: prev } }
        : Number.isFinite(pct) && pct > 0
          ? { service: "set_percentage", data: { percentage: Math.round(pct) } }
          : { service: "turn_on" };
  return { start: { service: "set_preset_mode", data: { preset_mode: preset } }, restore };
}

/** Role čidla teploty podle názvu a překladového klíče (venku, přívod, odtah, výfuk). */
export function tempRole(text: string): Role | undefined {
  const s = text.toLowerCase();
  if (/exhaust|vyfuk|výfuk|fortluft|waste/.test(s)) return "exhaust";
  if (/outdoor|outside|exterior|fresh|venk|aussen|außen|oda\b/.test(s)) return "outdoor";
  if (/supply|privod|přívod|zuluft|\bsup\b/.test(s)) return "supply";
  if (/extract|odtah|abluft|return|\beta\b/.test(s)) return "extract";
  return undefined;
}

/** Druh schématu: Potrubí (výchozí), Obrázek, nebo žádné (i starší elements.picture: false). */
export function ventSchemaKind(c: { schema?: unknown; elements?: unknown } | undefined): "pipes" | "image" | "none" {
  if ((c?.elements as Record<string, unknown> | undefined)?.picture === false) return "none";
  return c?.schema === "image" || c?.schema === "none" ? c.schema : "pipes";
}

export interface VentFound {
  outdoor?: string;
  supply?: string;
  extract?: string;
  exhaust?: string;
  co2?: string;
  humidity?: string;
  filter?: string;
  bypass?: string;
  fault?: string;
}

/** Entity téhož zařízení: teploty podle názvu, CO₂, vlhkost, filtr, bypass, porucha. */
export function ventFind(hass: HomeAssistant | undefined, entity: string | undefined): VentFound {
  const out: VentFound = {};
  for (const id of deviceSiblings(hass, entity)) {
    const st = hass?.states?.[id];
    if (!st) continue;
    const dom = id.split(".")[0];
    const dc = String(st.attributes?.device_class ?? "");
    const text = `${hass?.entities?.[id]?.translation_key ?? ""} ${id.slice(id.indexOf(".") + 1)} ${String(st.attributes?.friendly_name ?? "")}`;
    if (dom === "sensor" && dc === "temperature") {
      const r = tempRole(text);
      if (r && !out[r]) out[r] = id;
    } else if (dom === "sensor" && (dc === "carbon_dioxide" || /co2/i.test(text)) && !out.co2) out.co2 = id;
    else if (dom === "sensor" && dc === "humidity" && !out.humidity) out.humidity = id;
    else if ((dom === "sensor" || dom === "binary_sensor") && consumableKey(id, hass?.entities?.[id]?.translation_key) === "filter" && !out.filter) out.filter = id;
    else if (dom === "binary_sensor" && /bypass/i.test(text) && !out.bypass) out.bypass = id;
    else if (dom === "binary_sensor" && dc === "problem" && !out.fault) out.fault = id;
  }
  return out;
}

/** Účinnost zpětného získávání tepla v % z teplot (venku, přívod, odtah); bez dobrých dat undefined. */
export function ventEfficiency(outdoor: number | undefined, supply: number | undefined, extract: number | undefined): number | undefined {
  if (outdoor === undefined || supply === undefined || extract === undefined) return undefined;
  const span = extract - outdoor;
  if (Math.abs(span) < 3) return undefined;
  const e = ((supply - outdoor) / span) * 100;
  return e >= 0 && e <= 110 ? Math.min(100, Math.round(e)) : undefined;
}

/** Nastavení schématu Potrubí: vlastní části (schema_card), jinak výchozí místnosti, jednotka a venku; k tomu teploty vzduchovodů a ventilátor. */
export function ventSchemaConfigOf(c: VentCardConfig, hass: HomeAssistant | undefined, t: (k: string) => string, title: string): Record<string, unknown> {
  const f = c.auto_find === false ? {} : ventFind(hass, c.entity);
  const pick = (r: "outdoor" | "supply" | "extract" | "exhaust") => c.temps?.[r] || f[r];
  const own = (c.schema_card ?? {}) as Record<string, unknown>;
  const parts = Array.isArray(own.parts) && own.parts.length ? own.parts : ventSchemaParts({ fan: c.entity, outdoor: pick("outdoor"), supply: pick("supply"), name: title, t });
  return {
    ...own,
    type: `custom:${VENT_SCHEMA_TYPE}`,
    parts,
    fan_entity: c.entity,
    air_temps: { ao: pick("outdoor"), as: pick("supply"), ae: pick("extract"), ax: pick("exhaust") },
    house: c.house,
    house_image: c.house_image,
    elements: { ...((own.elements as Record<string, unknown> | undefined) ?? {}), header: false },
    hide_tools: true,
  };
}

/**
 * Výchozí schéma Obrázek od Vi: dům (jde smazat nebo nahradit), jednotka s výměníkem jako vrstva, cesty vzduchu
 * až do místností (široká trubka s tokem uprostřed, barva podle teploty), obtok bypassu (teče, když je otevřený)
 * a teploty u cest.
 */
export function ventPictureDefaults(c: VentCardConfig, hass: HomeAssistant | undefined, t: (k: string) => string = (k) => k.replace(/^vent\.temp_/, "")): Record<string, unknown> {
  const f = c.auto_find === false ? {} : ventFind(hass, c.entity);
  const pick = (r: "outdoor" | "supply" | "extract" | "exhaust") => c.temps?.[r] || f[r];
  // Souřadnice v % obrázku 680 × 400 (dům vlevo, jednotka uprostřed, venku vpravo).
  const X = (px: number) => Math.round((px / 680) * 10000) / 100;
  const Y = (px: number) => Math.round((px / 400) * 10000) / 100;
  const P = (pts: [number, number][]) => pts.map(([x, y]) => [X(x), Y(y)] as [number, number]);
  const spots: ["outdoor" | "supply" | "extract" | "exhaust", number, number][] = [["extract", 285, 88], ["outdoor", 640, 88], ["supply", 285, 320], ["exhaust", 640, 320]];
  const marks: Record<string, unknown>[] = spots.flatMap(([role, x, y]) => {
    const entity = pick(role);
    return entity ? [{ id: `m-${role}`, own: true, entity, x: X(x), y: Y(y), show: "value" }] : [];
  });
  // Prvky jednotky jako ikony Vi (koment 648): ventilátory podle výkonu, filtry, klapka bypassu, ventily v místnostech.
  const icon = (id: string, ic: string, x: number, y: number, extra: Record<string, unknown> = {}) => marks.push({ id, kind: "icon", icon: ic, x: X(x), y: Y(y), ...extra });
  const fan = c.entity ? { entity: c.entity, spin: "value" } : {};
  icon("i-fan-sup", "vi:duct-fan", 345, 280, { ...fan, size: 85 });
  icon("i-fan-exh", "vi:duct-fan", 515, 280, { ...fan, size: 85 });
  icon("i-flt-eta", "vi:duct-filter", 345, 120, { size: 75 });
  icon("i-flt-oda", "vi:duct-filter", 515, 120, { size: 75 });
  for (const [k, x, y] of [["1", 78, 182], ["2", 192, 182], ["3", 78, 317], ["4", 192, 317]] as const)
    // Nahoře odtah (ventil odsává, šipky do něj a do červena), dole přívod (fouká, modře).
    icon(`i-valve${k}`, "vi:air-valve", x, y, { ...(c.entity ? { entity: c.entity } : {}), size: 100, ...(y < 250 ? { reverse: true } : {}) });
  // Počasí místo pevného slunce (koment 663): ikona podle entity počasí; jde smazat nebo nastavit pevnou ikonu.
  const weather = Object.keys(hass?.states ?? {}).find((id) => id.startsWith("weather."));
  icon("i-weather", "vi:weather-sunny", 645, 42, { ...(weather ? { weather_entity: weather } : {}), size: 80 });
  const bypass = c.bypass_entity || f.bypass;
  if (bypass) {
    icon("i-bypass", "vi:damper", 430, 80, { entity: bypass, name: "Bypass", size: 75 });
    marks.push({ id: "m-bypass", own: true, entity: bypass, name: "Bypass", x: X(430), y: Y(28), show: "both", icon: "mdi:swap-horizontal-bold" });
  }
  const flow = (id: string, color: string, points: [number, number][], role: "outdoor" | "supply" | "extract" | "exhaust") => {
    const temp = pick(role);
    const name = `${t(`vent.temp_${role}`)}${id.endsWith("2") ? " 2" : ""}`;
    return { id, name, color, points: P(points), width: 16, flow_width: 5, duct: true, anim: "dots", ...(temp ? { color_temp_entity: temp, temp_cold: -5, temp_warm: 25 } : {}) };
  };
  const flows: Record<string, unknown>[] = [
    flow("f-extract", "var(--vi-color-heat, #ff8a3a)", [[192, 172], [192, 120], [370, 120], [430, 200]], "extract"),
    flow("f-extract2", "var(--vi-color-heat, #ff8a3a)", [[78, 172], [78, 120], [192, 120]], "extract"),
    flow("f-supply", "var(--vi-color-warm, #ffc14a)", [[430, 200], [370, 280], [192, 280], [192, 308]], "supply"),
    flow("f-supply2", "var(--vi-color-warm, #ffc14a)", [[192, 280], [78, 280], [78, 308]], "supply"),
    flow("f-outdoor", "var(--vi-color-cool, #35c6ff)", [[680, 120], [490, 120], [430, 200]], "outdoor"),
    flow("f-exhaust", "var(--vi-color-cool-soft, #7fd0ff)", [[430, 200], [490, 280], [680, 280]], "exhaust"),
  ];
  // Bypass (vzor od uživatele): venkovní vzduch jde nahoře kolem výměníku přes klapku; teče jen při otevřeném bypassu.
  if (bypass) flows.push({ id: "f-bypass", name: "Bypass", entity: bypass, color: "var(--vi-color-cool, #35c6ff)", points: P([[490, 120], [490, 80], [328, 80], [328, 280]]), width: 12, flow_width: 4, duct: true, anim: "dots", direction: "forward" });
  // Dům, jednotka a venkovní stěna jako posuvné prvky Obrázek na prázdném plátně (koment 647).
  const pic = (id: string, file: string, x: number, y: number, w: number, name: string) => ({ id, kind: "image", image: viAsset(`rekuperace/${file}`), x: X(x), y: Y(y), w: Math.round((w / 680) * 10000) / 100, name });
  const pics = [
    ...(c.house === false ? [] : [pic("p-house", "dum-prvek.svg", 135, 205, 240, t("vent.img_house"))]),
    pic("p-unit", "jednotka-prvek.svg", 430, 191, 230, t("vent.unit")),
    pic("p-wall", "venku-prvek.svg", 600, 225, 10, t("vent.outside")),
  ];
  return {
    image: viAsset("rekuperace/prazdno.svg"),
    flows,
    marks: [...pics, ...marks],
  };
}

/** Volby vložené Obrázkové karty u Rekuperace: nová cesta je trubka, bez šipek posunu (komenty 651, 657). */
export const VENT_PICTURE_EXTRA = { flow_defaults: { width: 16, flow_width: 5, duct: true, anim: "dots" }, nudge: false, polar: true, pipe_split: true, icon_choices: ICON_CHOICES, grow: true, flow_hint: "vent.img_flow_fan" };

/** Hotové obrázky pro výběr v celé obrazovce (dům od Vi, bez domu). */
export function ventImagePresets(t: (k: string) => string): { name: string; image: string }[] {
  return [
    { name: t("vent.img_house"), image: viAsset("rekuperace/dum.svg") },
    { name: t("vent.img_no_house"), image: viAsset("rekuperace/prazdno.svg") },
  ];
}

export class ViVentilationCard extends ViModeCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(VENT_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    return { entity: ids.find((id) => /^fan\./.test(id) && /rekuper|recup|ventil|hrv|erv|vzduch/i.test(id)) ?? ids.find((id) => id.startsWith("fan.")) ?? "" };
  }

  setConfig(config: VentCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as VentCardConfig;
    // Stupeň větrání je posuvník v % na samotném ventilátoru; kruhový ovladač karta nemá.
    super.setConfig({ ...c, dial_entity: undefined, slider_entity: c.entity, layout: c.layout === "minimal" ? "compact" : c.layout } as VentCardConfig);
    this.toggleAttribute("data-minimal", c.layout === "minimal");
  }

  private get vc(): VentCardConfig {
    return (this.config ?? {}) as VentCardConfig;
  }

  private found(): VentFound {
    return this.vc.auto_find === false ? {} : ventFind(this.hass, this.vc.entity);
  }

  /** Entita role: vybraná v editoru, jinak nalezená. */
  private pick(role: Role): string | undefined {
    return this.vc.temps?.[role] || this.found()[role];
  }

  private temp(role: Role): number | undefined {
    const id = this.pick(role);
    const n = id ? Number(this.hass?.states?.[id]?.state) : NaN;
    return Number.isFinite(n) ? n : undefined;
  }

  /** Účinnost: vlastní čidlo, jinak výpočet z teplot. */
  private efficiency(): number | undefined {
    const c = this.vc;
    if (c.show_efficiency === false) return undefined;
    if (c.efficiency_entity) {
      const n = Number(this.hass?.states?.[c.efficiency_entity]?.state);
      return Number.isFinite(n) ? Math.round(n) : undefined;
    }
    return ventEfficiency(this.temp("outdoor"), this.temp("supply"), this.temp("extract"));
  }

  getCardSize(): number {
    return this.vc.layout === "compact" || this.vc.layout === "minimal" ? 1 : 4;
  }

  getGridOptions() {
    const c = this.vc;
    const name = this.cardTitle();
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(160, textPx(name, 15) + 40), "third"), min_columns: 4, rows: "auto" }, "third");
    if (c.layout === "compact") return withWidth(c.width, { columns: autoColumns(52 + textPx(name, 18) + 200 + 60, "half"), min_columns: 6, rows: "auto" }, "half");
    return withWidth(c.width, { columns: autoColumns(340, "half"), min_columns: 6, rows: "auto" }, "half");
  }

  protected watchedEntities() {
    const c = this.vc;
    const f = this.found();
    const schema = ventSchemaKind(c) === "pipes" ? ((this.pipes as { configuredEntities?: () => (string | undefined)[] } | undefined)?.configuredEntities?.() ?? []) : pictureEntities(this.pictureCfg());
    return [...super.watchedEntities(), ...schema, ...Object.values(c.temps ?? {}), ...Object.values(f), c.efficiency_entity, c.co2_entity, c.humidity_entity, c.filter_entity, c.bypass_entity, c.boost_entity, c.fault_entity, c.filter_reset, c.boost_remaining_entity];
  }

  /** Teploty, CO₂ a vlhkost: nalezené (nebo vybrané) před ručně přidanými; stejná entita se neopakuje. */
  protected rowValues(): ValueItem[] {
    const c = this.vc;
    const f = this.found();
    const t = (k: string) => this.t(`vent.${k}`);
    const auto: ValueItem[] = [];
    // Se schématem jsou teploty u cest vzduchu; řádek pod ním se ukáže jen na přání (show_temps: true).
    if (c.show_temps === true || (c.show_temps !== false && !this.schemaOn())) {
      const add = (role: Role, icon: string) => {
        const entity = this.pick(role);
        if (entity) auto.push({ entity, name: t(`temp_${role}`), icon });
      };
      add("outdoor", "mdi:thermometer-low");
      add("supply", "mdi:home-import-outline");
      add("extract", "mdi:home-export-outline");
      add("exhaust", "mdi:thermometer-chevron-up");
    }
    const co2 = c.co2_entity || f.co2;
    const hum = c.humidity_entity || f.humidity;
    const sc = this.scaleKinds();
    if (co2 && !sc.includes("co2")) auto.push({ entity: co2, name: t("co2"), icon: "mdi:molecule-co2" });
    if (hum && !sc.includes("humidity")) auto.push({ entity: hum, name: t("humidity"), icon: "mdi:water-percent" });
    const own = super.rowValues();
    return [...auto.filter((v) => !own.some((o) => o.entity === v.entity)), ...own];
  }

  /** Čidla CO₂ a vlhkosti (vlastní, jinak nalezená u zařízení). */
  private airEntity(k: "co2" | "humidity"): string | undefined {
    const c = this.vc;
    const f = this.found();
    return k === "co2" ? c.co2_entity || f.co2 : c.humidity_entity || f.humidity;
  }

  /** Stupnice, které se ukážou: podle volby, jen s čidlem, ne ve zjednodušené podobě. */
  protected scaleKinds(): ("co2" | "humidity")[] {
    const c = this.vc;
    if (c.layout === "compact" || c.layout === "minimal" || !this.shown("values")) return [];
    const s = c.scales ?? "both";
    const want: ("co2" | "humidity")[] = s === "both" ? ["co2", "humidity"] : s === "co2" || s === "humidity" ? [s] : [];
    return want.filter((k) => !!this.airEntity(k));
  }

  /** Další hodnoty a pod nimi stupnice CO₂ a vlhkosti (sdílený díl range-bar.ts z Bazénu a Senzoru). */
  protected renderValueRow(): unknown {
    const row = super.renderValueRow();
    const kinds = this.scaleKinds();
    if (!kinds.length) return row;
    const bars = kinds.map((k) => {
      const id = this.airEntity(k)!;
      const st = this.hass?.states?.[id];
      const spec = rangeSpecFor(id, { ...(st?.attributes ?? {}), device_class: k === "co2" ? "carbon_dioxide" : "humidity" }, this.vc[k === "co2" ? "co2_range" : "humidity_range"] ?? true);
      if (!spec) return nothing;
      const num = Number(st?.state);
      const known = !!st && Number.isFinite(num);
      const r = valueOf({ entity: id }, this.hass, this.vc.entity);
      const text = known ? `${r.text} · ${this.t(`vent.lvl_${k}_${rangeLevel(num, spec)}`)}` : "–";
      return renderRangeBar({ name: this.t(`vent.${k}`), value: known ? num : undefined, text, spec, icon: k === "co2" ? "mdi:molecule-co2" : "mdi:water-percent", handlers: press(() => this.moreInfoOf(id)) });
    });
    return html`${row}<div class="vscales" part="scales">${bars}</div>`;
  }

  /** Stav: vypnuto, nebo „Větrá 60 % · Boost · účinnost 92 %“. */
  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const st = this.stateOf(this.vc.entity);
    const bl = this.boostLeft();
    if (!st || st.state === "off") return bl ? `${this.t("card.off")} · ${this.t("vent.boost")} · ${this.t("vent.boost_left", { n: String(Math.ceil(bl / 60)) })}` : this.t("card.off");
    // Ventilátor jen s předvolbami má percentage null: to není 0 %.
    const pct = st.attributes?.percentage == null ? NaN : Number(st.attributes.percentage);
    const preset = typeof st.attributes?.preset_mode === "string" && !["none", "auto"].includes(st.attributes.preset_mode) ? this.presetName(st.attributes.preset_mode) : "";
    const eff = this.efficiency();
    const left = bl;
    const text = [Number.isFinite(pct) ? this.t("vent.running", { n: String(Math.round(pct)) }) : this.t("card.on"), preset, left ? this.t("vent.boost_left", { n: String(Math.ceil(left / 60)) }) : "", eff !== undefined ? this.t("vent.efficiency", { n: String(eff) }) : ""].filter(Boolean).join(" · ");
    const own = this.vc.state_text;
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  private presetName(p: string): string {
    const k = `vent.preset_${p.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
    const v = this.t(k);
    if (v !== k) return v;
    return p.charAt(0).toUpperCase() + p.slice(1).replace(/_/g, " ");
  }

  /** Předvolby ventilátoru (auto, boost, noc…) a případně tlačítko Boost vlastní entity. */
  protected defaultPresets(): ActionItem[] {
    const c = this.vc;
    const list = this.stateOf(c.entity)?.attributes?.preset_modes;
    const hold = { action: "more-info", vi_boost: true } as unknown as HaAction;
    // Běžící Boost: místo ikony odpočet (hodnota předvolby).
    const running = !!this.boostLeft();
    const items: ActionItem[] = Array.isArray(list)
      ? (list as string[]).filter((p) => p !== "none").map((p) => ({ entity: c.entity, action: "select_option", option: p, name: this.presetName(p), ...(p === this.boostTarget()?.preset && this.boostTimed() ? { hold_action: hold, ...(running ? { display: "value" } : {}) } : {}) }) as ActionItem)
      : [];
    if (c.boost_entity) {
      const dom = c.boost_entity.split(".")[0];
      items.push({ entity: c.boost_entity, action: dom === "button" || dom === "input_button" ? "press" : dom === "script" ? "run" : "toggle", name: this.t("vent.boost"), icon: "mdi:fan-speed-3", ...(this.boostTimed() && /^(switch|input_boolean)\./.test(c.boost_entity) ? { hold_action: hold, ...(running ? { display: "value" } : {}) } : {}) } as ActionItem);
    }
    return items;
  }

  protected deviceChipsOn(): boolean {
    return this.vc.auto_find !== false;
  }

  /** Spotřební díl: filtr (životnost ve dnech u čidel v časových jednotkách). */
  protected wearOn(): boolean {
    return true;
  }

  protected wearList(): Consumable[] {
    const c = this.vc;
    const own = super.wearList();
    if (Array.isArray(c.consumables)) return own;
    const id = c.filter_entity || this.found().filter;
    if (!id || id.startsWith("binary_sensor.")) return own;
    return [{ entity: id, name: this.t("vent.filter"), max: (c.filter_days ?? 180) * 24, reset: c.filter_reset }];
  }

  /** Štítky: bypass otevřený, porucha, filtr binárním čidlem „vyměnit“. */
  protected extraChips(): StatusChip[] {
    const c = this.vc;
    const f = this.found();
    const out: StatusChip[] = [...super.extraChips()];
    const by = c.bypass_entity || f.bypass;
    if (by && this.stateOf(by)?.state === "on") out.push({ kind: "custom", entity: by, name: this.t("vent.bypass_open"), icon: "mdi:swap-horizontal-bold", color: "var(--vi-color-cool, #35c6ff)", show: "always" });
    // Poruchu hlášenou zařízením (binární čidlo „problém“) ukazuje už štítek zařízení; tady jen vlastní čidlo.
    const fault = c.fault_entity && c.fault_entity !== f.fault ? c.fault_entity : undefined;
    if (fault && this.stateOf(fault)?.state === "on") out.push({ kind: "custom", entity: fault, name: this.t("vent.fault"), icon: "mdi:alert-outline", color: "var(--vi-status-warn, #ffb43a)", show: "always" });
    const filt = c.filter_entity || f.filter;
    out.push(...serviceChips(this.hass, c, (k, v) => this.t(k, v)), ...this.filterDateChips());
    if (filt?.startsWith("binary_sensor.") && this.stateOf(filt)?.state === "on") out.push({ kind: "custom", entity: filt, name: this.t("vent.filter_replace"), icon: "mdi:air-filter", color: "var(--vi-status-warn, #ffb43a)", show: "always" });
    return out;
  }

  /** Servisní kniha karty: klíč a úkony (výchozí úkony Rekuperace). */
  private careCfg(): VentCardConfig {
    const c = this.vc;
    return c.service_book && !c.service_tasks ? { ...c, service_tasks: ["task_filter", "task_exchanger", "task_service"].map((k) => this.t(`vent.${k}`)) } : c;
  }

  private bookKey(): string {
    return logKeyOk(this.vc.service_key || `service.${this.vc.entity || "vent"}`);
  }

  /** Data výměn filtru ze servisní knihy (načtená jednou za 5 minut). */
  private bookFilter?: { key: string; at: number; dates: string[] };

  private loadBookFilter(): void {
    const key = this.bookKey();
    const b = this.bookFilter;
    if (!this.hass?.callWS || (b && b.key === key && Date.now() - b.at < 300000)) return;
    this.bookFilter = { key, at: Date.now(), dates: b?.key === key ? b.dates : [] };
    this.hass
      .callWS<{ entries?: { date?: string; task?: string }[] }>({ type: "vi/log/get", key })
      .then((r) => {
        const dates = (r?.entries ?? []).filter((e) => /filt/i.test(String(e.task ?? ""))).map((e) => String(e.date ?? ""));
        this.bookFilter = { key, at: Date.now(), dates };
        this.requestUpdate();
      })
      .catch(() => undefined);
  }

  /** Štítek blížící se výměny filtru podle data (návrh 46 bod 5). */
  private filterDateChips(): StatusChip[] {
    const c = this.vc;
    if (!c.filter_months) return [];
    if (c.service_book) this.loadBookFilter();
    const reset = c.filter_reset && /^((input_)?button|input_datetime)\./.test(c.filter_reset) ? this.stateOf(c.filter_reset)?.state : undefined;
    const due = intervalDue([reset, ...(c.service_book ? this.bookFilter?.dates ?? [] : [])], c.filter_months);
    const warn = Number(c.service_warn ?? 30);
    if (!due || due.days > warn) return [];
    const name = this.t("vent.filter");
    const key = due.days < 0 ? "service.late" : due.days === 0 ? "service.today" : due.days === 1 ? "service.tomorrow" : due.days < 5 ? "service.few" : "service.many";
    const ent = c.filter_reset || c.entity || "";
    // Štítek je aktivní, když „stav“ = skutečný stav entity (jako termíny servisu v parts/service.ts).
    return [{ kind: "custom", entity: ent, state: this.stateOf(ent)?.state ?? "", name: this.t(key, { name, n: String(Math.abs(due.days)) }), icon: "mdi:air-filter", color: due.days < 0 ? "var(--vi-status-crit, #ff6b6b)" : "var(--vi-status-warn, #ffb43a)", show: "always" }];
  }

  // ——— Boost na čas (návrh 46 bod 1) ———
  private boostTimed(): boolean {
    return this.vc.boost_timed !== false && !this.vc.boost_remaining_entity;
  }

  /** Časovače z integrace Vi: {entita: konec v ms}. */
  private boostEnds: Record<string, number> = {};
  private boostMins: Record<string, number> = {};
  private boostFetched = 0;
  private boostTick?: number;
  private boostMenu = false;

  private boostTarget(): { entity: string; kind: "preset" | "switch"; preset?: string } | undefined {
    const c = this.vc;
    if (c.boost_entity && /^(switch|input_boolean)\./.test(c.boost_entity)) return { entity: c.boost_entity, kind: "switch" };
    if (c.boost_entity) return undefined;
    const list = this.stateOf(c.entity)?.attributes?.preset_modes;
    const preset = Array.isArray(list) ? (list as string[]).find((p) => BOOST_RE.test(p)) : undefined;
    return c.entity && preset ? { entity: c.entity, kind: "preset", preset } : undefined;
  }

  /** Položka, kterou řídí časovač: právě cíl Boostu (vlastní přepínač, jinak předvolba ventilátoru). */
  private isBoostItem(r: ResolvedItem | undefined): boolean {
    const t = this.boostTarget();
    return !!r && !!t && r.entity === t.entity && (t.kind === "switch" || (r.action === "select_option" && r.option === t.preset));
  }

  /** Zbývající sekundy Boostu (časovač Vi, jinak entita jednotky). */
  protected boostLeft(): number | undefined {
    const own = this.vc.boost_remaining_entity;
    if (own) return boostLeftFromEntity(this.stateOf(own));
    const t = this.boostTarget();
    const end = t ? this.boostEnds[t.entity] : undefined;
    if (!t || !end) return undefined;
    // Jednotku mezitím někdo přepnul jinam: odpočet se neukazuje (integrace ho po uplynutí zahodí).
    const st = this.stateOf(t.entity);
    if (t.kind === "switch" ? st?.state !== "on" : st?.attributes?.preset_mode !== t.preset) return undefined;
    return Math.max(0, Math.round((end - Date.now()) / 1000));
  }

  private applyBoost(r: { timers?: Record<string, { end: number; minutes?: number }>; now?: number } | undefined): void {
    const skew = r?.now ? Date.now() - r.now * 1000 : 0;
    this.boostEnds = Object.fromEntries(Object.entries(r?.timers ?? {}).map(([k, v]) => [k, v.end * 1000 + skew]));
    this.boostMins = Object.fromEntries(Object.entries(r?.timers ?? {}).map(([k, v]) => [k, Number(v.minutes) || 30]));
    this.requestUpdate();
  }

  connectedCallback(): void {
    super.connectedCallback();
    // Po návratu na stránku znovu rozběhnout odpočet Boostu.
    if (this.hasUpdated) this.requestUpdate();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.boostTick) clearInterval(this.boostTick);
    this.boostTick = undefined;
  }

  private boostRefresh(): void {
    if (!this.hass?.callWS || !this.boostTimed() || !this.boostTarget() || Date.now() - this.boostFetched < 30000) return;
    this.boostFetched = Date.now();
    const gen = this.boostGen;
    // Čtení, které začalo před spuštěním či zastavením Boostu, jeho výsledek nepřepíše.
    this.hass.callWS<{ timers?: Record<string, { end: number }>; now?: number }>({ type: "vi/boost/get" }).then((r) => (gen === this.boostGen ? this.applyBoost(r) : undefined), () => undefined);
  }

  private boostGen = 0;

  private async boostStart(minutes: number): Promise<void> {
    const gen = ++this.boostGen;
    const t = this.boostTarget();
    const calls = t ? boostCalls(t.kind, t.preset, this.stateOf(t.entity)) : undefined;
    if (!t || !calls || !this.hass?.callWS) return;
    try {
      const r = await this.hass.callWS<{ timers?: Record<string, { end: number }>; now?: number }>({ type: "vi/boost/start", entity: t.entity, minutes, start: calls.start, restore: calls.restore });
      if (gen === this.boostGen) this.applyBoost(r);   // pozdní odpověď po novějším startu či zastavení se zahodí
    } catch {
      if (gen !== this.boostGen) return;
      // Integrace bez časovače (starší verze): Boost aspoň zapnout.
      void this.callService(t.entity.split(".")[0], calls.start.service, { entity_id: t.entity, ...(calls.start.data ?? {}) });
    }
  }

  private async boostStop(): Promise<void> {
    const gen = ++this.boostGen;
    const t = this.boostTarget();
    if (!t || !this.hass?.callWS) return;
    try {
      const r = await this.hass.callWS<{ timers?: Record<string, { end: number }>; now?: number }>({ type: "vi/boost/stop", entity: t.entity });
      if (gen === this.boostGen) this.applyBoost(r);
    } catch {
      /* nic */
    }
  }

  protected async runPreset(r: ResolvedItem | undefined): Promise<void> {
    if (!r?.tap && this.isBoostItem(r) && this.boostTimed() && this.boostTarget()) {
      if (this.boostLeft()) return this.boostStop();
      return this.boostStart(this.vc.boost_minutes ?? 30);
    }
    return super.runPreset(r);
  }

  protected runAction(a: HaAction, entity: string | undefined, name: string): void {
    if ((a as { vi_boost?: boolean }).vi_boost) {
      // Koment 688: nabídka délek plove u tlačítka Boost jako nabídka efektů u Světla (parts/floating.ts).
      const btn = [...(this.shadowRoot?.querySelectorAll<HTMLElement>(".presets button") ?? [])].find((b) => b.textContent?.includes(name));
      if (floatSupported && btn) return toggleFloat(btn, "vent-boost");
      this.boostMenu = true;
      this.requestUpdate();
      return;
    }
    super.runAction(a, entity, name);
  }

  protected presetText(r: ResolvedItem): string | undefined {
    const left = this.isBoostItem(r) ? this.boostLeft() : undefined;
    return left ? timerText(left) : super.presetText(r);
  }

  private boostDurations(): number[] {
    const d = this.vc.boost_durations;
    return Array.isArray(d) && d.length ? d.filter((x) => Number.isFinite(x) && x > 0).slice(0, 6) : [15, 30, 60];
  }

  /** Proužek zbývajícího času pod řadou předvoleb. */
  private renderBoostBar(): unknown {
    const left = this.boostLeft();
    if (!left || this.vc.layout === "minimal") return nothing;
    const t = this.boostTarget();
    const total = Math.max(left, (t && this.boostMins[t.entity] ? this.boostMins[t.entity] : (this.vc.boost_minutes ?? 30)) * 60);
    return html`<div class="vboost" part="boost-bar" role="progressbar" aria-label=${this.t("vent.boost_left", { n: String(Math.ceil(left / 60)) })} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(Math.min(1, left / total) * 100)}><i style=${`width:${Math.min(100, (left / total) * 100)}%`}></i></div>`;
  }

  /** Délky Boostu jako seznam předvoleb (bílý řádek = právě běžící délka); poslední Zastavit. */
  private boostList(): unknown {
    const t = this.boostTarget();
    const running = this.boostLeft() ? (t ? this.boostMins[t.entity] : undefined) : undefined;
    const mins = this.boostDurations();
    const items = [...mins.map((m) => ({ name: this.t("vent.boost_min", { n: String(m) }), value: m, valueText: "" })), ...(running ? [{ name: this.t("vent.boost_stop"), value: 0, valueText: "" }] : [])];
    return renderPresets({
      items,
      activeIndex: running ? mins.indexOf(running) : -1,
      label: this.t("vent.boost_for"),
      onSelect: (it) => {
        closeFloat(this, "vent-boost");
        void (it.value ? this.boostStart(it.value) : this.boostStop());
      },
    });
  }

  private renderBoostMenu(): unknown {
    if (floatSupported && !this.boostMenu && this.boostTarget() && this.boostTimed()) return renderFloat({ id: "vent-boost", label: this.t("vent.boost_for"), content: html`${this.boostList()}` as never });
    if (!this.boostMenu) return nothing;
    const close = (e: Event) => (e.currentTarget as HTMLElement).closest("dialog")?.close();
    return html`<dialog class="vent-dlg boost" @close=${() => ((this.boostMenu = false), this.requestUpdate())} @click=${(e: Event) => e.target === e.currentTarget && (e.target as HTMLDialogElement).close()}>
      <div class="vent-dlg-in">
        <p class="vboost-title">${this.t("vent.boost_for")}</p>
        <div class="vboost-opts">${this.boostDurations().map((m) => html`<button type="button" class="vent-dlg-close" @click=${(e: Event) => (close(e), void this.boostStart(m))}>${this.t("vent.boost_min", { n: String(m) })}</button>`)}</div>
        ${this.boostLeft() ? html`<button type="button" class="vent-dlg-close" @click=${(e: Event) => (close(e), void this.boostStop())}>${this.t("vent.boost_stop")}</button>` : nothing}
        <button type="button" class="vent-dlg-close" @click=${close}>${this.t("car.log_close")}</button>
      </div>
    </dialog>`;
  }

  protected sectionDefaults(): CardSection[] {
    return ["picture", "values", "slider", "presets", "wear"];
  }

  /** Schéma jednotky: vložená Obrázková karta s cestami vzduchu (teče, když jednotka větrá). */
  private pictureBox = new EmbeddedPicture(() => this.requestUpdate());

  /** Výchozí schéma od Vi: dům (jde smazat nebo nahradit vlastním obrázkem), jednotka s výměníkem jako vrstva, cesty vzduchu až do místností a teploty u cest. */
  private defaultSchema(): Record<string, unknown> {
    return ventPictureDefaults(this.vc, this.hass, (k) => this.t(k));
  }

  /** Úpravy schématu: tlačítko nad kartou v náhledu editoru (koment 640, jako u ostatních karet). */
  protected renderCard() {
    this.boostRefresh();
    const running = !!this.boostLeft();
    if (running && !this.boostTick && this.isConnected) this.boostTick = window.setInterval(() => this.requestUpdate(), 1000);
    if (!running && this.boostTick) {
      clearInterval(this.boostTick);
      this.boostTick = undefined;
    }
    const card = html`${super.renderCard()}${this.renderGraphDialog()}${this.renderBoostMenu()}`;
    if (!inEditorPreview(this) || !this.schemaOn()) return card;
    const open = () => {
      const el = this.shadowRoot?.querySelector(".vent-pic > *") as (HTMLElement & { openSchemaEdit?: () => void }) | null;
      el?.openSchemaEdit?.();
    };
    return html`<div class="vstools"><button type="button" class="done" @click=${open}>✎ ${this.t("vent.ed_edit_schema")}</button></div>${card}`;
  }

  /** Schéma je zapnuté (výchozí), jen v normální podobě. */
  private schemaOn(): boolean {
    const c = this.vc;
    return ventSchemaKind(c) !== "none" && c.layout !== "compact" && c.layout !== "minimal";
  }

  protected extraPart(p: CardSection): unknown {
    // Proužek Boostu hned pod předvolbami; spotřeba a servisní kniha (sdílený díl z Bazénu a Topení) se spotřebními díly.
    if (p === "wear") {
      const care = this.vc.layout !== "compact" && this.vc.layout !== "minimal" && careOn(this.vc);
      return html`${this.renderBoostBar()}${super.extraPart(p)}${care ? html`<vi-care .hass=${this.hass} .config=${this.careCfg()} .owner=${this.vc.entity || "vent"}></vi-care>` : nothing}`;
    }
    if (p !== "picture") return super.extraPart(p);
    return html`${this.schemaPart()}${this.renderGraphBlock()}`;
  }

  private schemaPart(): unknown {
    const c = this.vc;
    if (!this.schemaOn()) return nothing;
    // Vlastní nastavení (obrázek, cesty, popisky) přepíše vestavěné po částech; bez něj je schéma od Vi.
    if (ventSchemaKind(c) === "pipes") {
      const el = this.pipesEl();
      return el ? html`<div class="vent-pic" part="picture" @hass-more-info=${this.onInnerInfo}>${el}</div>` : nothing;
    }
    const el = this.pictureBox.get(this.pictureCfg(), this.hass);
    return el ? html`<div class="vent-pic" part="picture" @hass-more-info=${this.onInnerInfo}>${el}</div>` : nothing;
  }

  /** Graf teplot vzduchu: vložená karta Graf (sdílený díl, kurzor a období 24 h / týden). */
  private graphBox = new EmbeddedPicture(() => this.requestUpdate(), "custom:vi-graph-card");
  private graphOpen = false;

  private tempIds(): string[] {
    return (["outdoor", "supply", "extract", "exhaust"] as Role[]).map((r) => this.pick(r)).filter((x): x is string => !!x);
  }

  private graphEl(): HTMLElement | undefined {
    const items = (["outdoor", "supply", "extract", "exhaust"] as Role[]).flatMap((r) => {
      const id = this.pick(r);
      return id ? [{ entity: id, name: this.t(`vent.temp_${r}`) }] : [];
    });
    if (!items.length) return undefined;
    return this.graphBox.get({ entities: items, period: this.vc.graph_period ?? "24h", period_switch: true, periods: ["24h", "7d"], cursor: true, elements: { header: false }, texts: { stats: false }, y_axis: "minmax", x_axis: "time", decimals: 1 }, this.hass);
  }

  /** Graf pod schématem. */
  private renderGraphBlock(): unknown {
    if (this.vc.graph !== "schema" || this.vc.layout === "compact" || this.vc.layout === "minimal") return nothing;
    const el = this.graphEl();
    return el ? html`<div class="vent-graph" part="graph">${el}</div>` : nothing;
  }

  /** Graf v okně (Graf: v podrobnostech), otevřený klepnutím na teplotu. */
  private renderGraphDialog(): unknown {
    if (this.vc.graph !== "details" || !this.graphOpen) return nothing;
    const el = this.graphEl();
    return html`<dialog class="vent-dlg" @close=${() => ((this.graphOpen = false), this.requestUpdate())} @click=${(e: Event) => e.target === e.currentTarget && (e.target as HTMLDialogElement).close()}>
      <div class="vent-dlg-in"><div class="vent-graph">${el ?? nothing}</div><button type="button" class="vent-dlg-close" @click=${(e: Event) => (e.currentTarget as HTMLElement).closest("dialog")?.close()}>${this.t("car.log_close")}</button></div>
    </dialog>`;
  }

  protected updated(ch: PropertyValues): void {
    super.updated(ch);
    // Odpojená karta: showModal by vyhodil výjimku.
    if (this.isConnected) this.shadowRoot?.querySelectorAll<HTMLDialogElement>("dialog.vent-dlg").forEach((d) => !d.open && d.showModal?.());
  }

  /** Klepnutí na teplotu (v Dalších hodnotách i ve schématu) otevře graf, když je v podrobnostech. */
  protected moreInfoOf(id: string | undefined): void {
    if (this.vc.graph === "details" && id && this.tempIds().includes(id)) {
      this.graphOpen = true;
      this.requestUpdate();
      return;
    }
    super.moreInfoOf(id);
  }

  private onInnerInfo = (e: Event): void => {
    const id = (e as CustomEvent<{ entityId?: string }>).detail?.entityId;
    if (this.vc.graph !== "details" || !id || !this.tempIds().includes(id)) return;
    e.stopPropagation();
    this.graphOpen = true;
    this.requestUpdate();
  };

  private pictureCfg(): Record<string, unknown> {
    const c = this.vc;
    return { ...this.defaultSchema(), ...(c.picture_card ?? {}), allow_flows: true, flow_entity: c.entity, hide_tools: true, areas: false, icons: true, ...VENT_PICTURE_EXTRA };
  }

  /** Nastavení schématu Potrubí (sdílí ho editor karty). */
  ventSchemaConfig(): Record<string, unknown> {
    return ventSchemaConfigOf(this.vc, this.hass, (k) => this.t(k), this.cardTitle());
  }

  /** Vložené schéma Potrubí: prvek se založí jednou, nastavení dostane jen při změně. */
  private pipes?: HTMLElement & { hass?: unknown; setConfig?(c: unknown): void };
  private pipesKey = "";

  private pipesEl(): HTMLElement | undefined {
    if (!this.pipes) this.pipes = document.createElement(VENT_SCHEMA_TYPE) as NonNullable<ViVentilationCard["pipes"]>;
    if (typeof this.pipes.setConfig !== "function") return undefined;
    const cfg = this.ventSchemaConfig();
    const key = JSON.stringify(cfg);
    if (key !== this.pipesKey) {
      this.pipesKey = key;
      try {
        this.pipes.setConfig(cfg);
      } catch {
        return undefined;
      }
    }
    this.pipes.hass = this.hass;
    return this.pipes;
  }

  static styles = [
    ...ViModeCard.styles,
    rangeStyles,
    css`
      .vstools {
        display: flex;
        margin-bottom: ${tv("space-gap-small")};
      }
      .vstools button {
        min-height: ${tv("size-touch")};
        padding: 0 12px;
        border-radius: ${tv("radius-row")};
        border: 1px solid color-mix(in srgb, ${tv("color-accent-1")} 55%, transparent);
        background: ${tv("color-surface-2")};
        color: ${tv("color-text")};
        font: inherit;
        font-size: ${tv("font-size-small")};
        cursor: pointer;
      }
      /* Schéma: vložená Obrázková karta bez vlastního pozadí, přes celou šířku karty. */
      .vent-pic {
        display: block;
        width: 100%;
        /* Schéma se nedotýká ikony v záhlaví (koment 677). */
        margin-top: ${tv("space-gap")};
      }
      .vent-pic vi-vent-schema,
      .vent-pic vi-picture-card {
        display: block;
        width: 100%;
        min-width: 100%;
      }
      .vent-graph {
        display: block;
        margin-top: ${tv("space-gap")};
      }
      .vent-graph vi-graph-card {
        display: block;
        width: 100%;
      }
      /* Okno jako servisní kniha (parts/care.ts): plné pozadí, uprostřed obrazovky. */
      .vent-dlg {
        width: min(640px, calc(100vw - 32px));
        max-height: min(80vh, 640px);
        margin: auto;
        padding: 0;
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: ${tv("radius-card")};
        background: ${tv("color-surface-base")};
        color: ${tv("color-text")};
      }
      .vent-dlg.boost {
        width: min(420px, calc(100vw - 32px));
      }
      .vboost {
        height: 3px;
        margin-top: ${tv("space-gap-small")};
        border-radius: 2px;
        background: color-mix(in srgb, ${tv("color-text")} 12%, transparent);
        overflow: hidden;
      }
      .vboost i {
        display: block;
        height: 100%;
        background: ${tv("color-accent-1")};
        transition: width 1s linear;
      }
      @media (prefers-reduced-motion: reduce) {
        .vboost i {
          transition: none;
        }
      }
      .vboost-title {
        margin: 0 0 ${tv("space-gap-small")};
        font-weight: 600;
      }
      .vboost-opts {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(90px, 1fr));
        gap: ${tv("space-gap-small")};
      }
      .vboost-opts .vent-dlg-close {
        margin-top: 0;
      }
      .vent-dlg::backdrop {
        background: rgba(0, 0, 0, 0.5);
      }
      .vent-dlg-in {
        padding: ${tv("space-card")};
      }
      .vent-dlg-close {
        width: 100%;
        min-height: ${tv("size-touch")};
        margin-top: ${tv("space-section")};
        border: 0;
        border-radius: ${tv("radius-button")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
        cursor: pointer;
      }
      .vent-graph vi-graph-card::part(card),
      .vent-pic vi-vent-schema::part(card),
      .vent-pic vi-picture-card::part(card) {
        background: none;
        border: 0;
        box-shadow: none;
        padding: 0;
        backdrop-filter: none;
      }
    `,
  ];
}
