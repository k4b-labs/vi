// Karta Režim se dvěma ovladači (vi-mode-card): vypínač, kruhový ovladač, posuvník a předvolby.
// Přenos referenční karty party-glass-card na sdílené díly a tokeny Vi.
// Starší názvy voleb z party-glass-card (brightness_entity, speed_entity) fungují dál.
import { placeIndicators } from "../parts/modes";
import { centerValues } from "../parts/values-center";
import { renderStepper } from "../parts/stepper";
import { valueOf, type ValueItem, type StatsOf } from "../core/value-items";
import { renderValues } from "../parts/values";
import { css, html, nothing, type TemplateResult, type PropertyValues } from "lit";
import type { TextSpec, TextStyle } from "../core/text-styles";
import { ViCardBase, withWidth, type CardWidth, type EntityStatus } from "../core/card-base";
import { cardBaseStyles } from "../core/card-styles";
import { pickRule, ruleStyle, type AnimRule } from "../core/anim-rules";
import { RunFeedback, runIcon, scriptRunning } from "../parts/run-feedback";
import { WheelController } from "../parts/wheel";
import { entityArea, entityName } from "../core/entity-filter";
import type { HomeAssistant, LovelaceCardConfig } from "../core/types";
import {
  ConfirmController,
  confirmText,
  inHours,
  keepRange,
  renderConfirm,
  type ConfirmConfig,
  type ConfirmHoursConfig,
} from "../parts/confirm";
import { DialController, renderDial, type DialOptions } from "../parts/dial";
import { snap, type NumRange } from "../parts/dial-math";
import { renderHeader, renderTile } from "../parts/header";
import { press } from "../parts/press";
import { tecomatTopic } from "../parts/step-entity";
import { renderModes } from "../parts/modes";
import { renderStatusChips, statusList, wrapStatusSide, type StatusChip, type StatusConfig, type StatusPos } from "../parts/status-chips";
import { RainWatch, isForecastChip } from "../parts/rain-chip";
import { partsStyles } from "../parts/parts-styles";
import { renderPresets, type PresetItem, type PresetsOptions } from "../parts/presets";
import { liveMs } from "../parts/live";
import { renderSlider, VFitController, type SliderOptions } from "../parts/slider";
import { clampToken } from "../tokens/limits";
import { dialLook, sliderLook, switchLook } from "../tokens/control-looks";
import { switchClasses, switchFace, switchWide } from "../parts/switch";
import {
  readValue,
  valueGradient,
  valueService,
  type ValueKind,
} from "../core/value-source";
import { runHaAction, type HaAction, type HaActionType } from "../core/actions";
import {
  confirmKey,
  isItemActive,
  itemKind,
  resolveItem,
  serviceFor,
  stateText,
  defaultsFor,
  domainOf,
  type ActionItem,
  type ResolvedItem,
} from "../core/entity-actions";
import { canInstall, updateText, updateTone } from "../core/system-update";
import { lightLook } from "../core/light-look";
import { tv, type TokenName } from "../tokens/tokens";
import { parseColor } from "../tokens/readable";
import { snapshotStates } from "../core/undo-snap";
import { UndoController, pickAttrs, undoStyles, UNDO_COLOR_ATTRS } from "../parts/undo";
import { HistoryLoader } from "../core/history";
import { GraphCursor } from "../parts/graph-cursor";
import { graphHours, graphStyles, renderGraphBox, renderSpark, sparkValue, type GraphLook } from "../parts/mini-graph";
import {
  consumableList,
  consumableStyles,
  consumablesChip,
  deviceChips,
  deviceSiblings,
  isPicture,
  lowConsumables,
  pictureStyles,
  renderConsumables,
  renderPicture,
  resetCall,
  type Consumable,
  type ConsumablesConfig,
  type DeviceChipsConfig,
} from "../parts/device-info";

export const MODE_CARD_TYPE = "vi-mode-card";
export const MODE_CARD_EDITOR = "vi-mode-card-editor";

/** Části karty, které mají vlastní ťuknutí a podržení. */
export type CardPart = "icon" | "name" | "power" | "more" | "dial" | "slider" | "value" | "graph" | "image" | "card";

/** Režim: aktivní, když má entita daný stav; přednost rozhodne, když platí víc režimů skupiny. */
/** Režimy ze skupin entit (27. 11. 2026). */
export interface ModeGroupItem {
  name?: string;
  icon?: string;
  entity?: string;
  state?: string;
  priority?: number;
  tap_action?: HaAction;
  /** Vzhled tlačítka (připomínka 183). */
  show?: "both" | "icon" | "text";
  icon_size?: number;
  text_size?: number;
  color?: string;
  /** Animace podle stavu; bez entity pravidla platí entita režimu. */
  rules?: AnimRule[];
}
export interface ModeGroup {
  name?: string;
  items?: ModeGroupItem[];
  confirm?: boolean;
  /** Jen ukazuje stav, tlačítka nejdou zmáčknout (připomínka 184). */
  readonly?: boolean;
}

export interface ModeCardConfig extends LovelaceCardConfig, StatusConfig, DeviceChipsConfig, ConsumablesConfig {
  /** Potvrzení v čase od–do (návrh 37, z Bazénu): v té době se zapnutí potvrdí vždy, s upozorněním; volitelně štítek. */
  confirm_hours?: ConfirmHoursConfig;
  /** Kolotoč: ťuknutí na boční položku ji otočí doprostřed a spustí (výchozí), nebo jen otočí (koment 412). */
  side_tap?: "run" | "rotate";
  /** Režimy ze skupin entit: řady tlačítek, aktivní podle stavu entity a přednosti. */
  mode_groups?: ModeGroup[];
  /** − / + kruhového ovladače přes Tecomat (výchozí ano u entit *.tc_*). */
  tecomat?: boolean;
  /** Svislé čáry mezi hodnotami v řadě (Další hodnoty, Senzor: víc senzorů). */
  values_dividers?: boolean;
  /** Šířka Dalších hodnot: celá šířka (výchozí), nebo podle obsahu (koment 394). */
  values_width?: BlockWidth;
  values_rows?: string | number[];
  /** Vlastní řady hodnot od kraje ke kraji karty (koment O302). */
  values_edges?: boolean;
  /** Minimalistická podoba: velikost Malá / Střední (výchozí) / Velká. */
  minimal_size?: "s" | "m" | "l";
  /** Šířka karty: v sekcích HA sloupce mřížky, ve skupinách Vi podíl šířky (výchozí podle podoby). */
  width?: CardWidth;
  entity?: string;
  dial_entity?: string;
  slider_entity?: string;
  /** Co ovládá kruhový ovladač a posuvník (jas, teplota barvy, barva, poloha…); bez volby obvyklá hodnota typu. */
  dial_attribute?: ValueKind;
  /** white_color = teplota bílé i barva, nad posuvníkem přepínač Bílá | Barva (23. 11. 2026). */
  slider_attribute?: ValueKind;
  /** Starší názvy z party-glass-card. */
  brightness_entity?: string;
  speed_entity?: string;
  name?: string;
  subtitle?: string;
  icon?: string;
  image?: string;
  /** Podoba Velký obrázek: velikost obrázku nebo ikony v px (koment 589). */
  picture_size?: number;
  dial_name?: string;
  dial_min_label?: string;
  dial_max_label?: string;
  slider_name?: string;
  /** Předvolby: true/false, nebo seznam položek s libovolnou entitou a akcí (core/entity-actions.ts). */
  presets?: boolean | ActionItem[];
  /** Šířka předvoleb: stejné řádky (výchozí) nebo Za sebou (návrh 13, bod 9). */
  /** Za sebou (inline), nebo kolotoč (wheel; návrh 33, bod 1 – zatím jen editor Audia). */
  presets_layout?: "inline" | "wheel" | "rows";
  /** Šířka tlačítek Za sebou (koment 575): fill = Auto, fixed = Pevná, bez = podle textu. */
  presets_width?: "fill" | "fixed" | "custom";
  /** presets_width: custom – počet předvoleb v řadách („1, 3, 2“, koment O230). */
  presets_rows?: string | number[];
  /** ↶ Vrátit předchozí nastavení (návrh 30 bod 5, návrh 32 bod 9): kolik sekund je tlačítko vidět; bez volby vypnuto. */
  undo?: number;
  /** Odezva ✓ u předvoleb se scénou, skriptem nebo tlačítkem (návrh 32, bod 7; výchozí vypnuto). */
  preset_feedback?: boolean;
  /** Mini graf pod ovládáním (Přepínač: příkon, Režim: hodnota ovladače; návrh 30 bod 6, návrh 32 bod 8). Výchozí vypnuto. */
  mini_graph?: GraphLook & { color?: string };
  confirm?: ConfirmConfig;
  /** Ťuknutí a podržení jednotlivých částí karty (zápis jako tap_action a hold_action v HA). */
  actions?: Partial<
    Record<CardPart, { tap_action?: HaAction; hold_action?: HaAction }>
  >;
  /** Zjednodušená podoba: kruhový ovladač → posuvník, předvolby skryté. */
  /** Podoba karty; chips = čipy (karta Entity). */
  layout?: "normal" | "compact" | "minimal" | "chips" | "graph" | "player" | "eq" | "browse" | "channels" | "picture" | "waste" | "month";
  /** Minimalistická podoba: ikona vpravo a posuvník vlevo, co posuvník ovládá, název a hodnota. */
  minimal?: { swap?: boolean; control?: "dial" | "slider"; name?: boolean; value?: boolean; full?: boolean; /** Nízká výška jako u Světla (návrh 48); bez volby běžná. */ height?: "low" };
  /** Tloušťky jednotlivých prvků: oblouk ovladače, posuvník jasu (zjednodušená podoba), posuvník. */
  sizes?: Partial<Record<"dial" | "dial_slider" | "slider", string | number>>;
  elements?: Partial<
    Record<
      "more_button" | "power_button" | "dial" | "presets" | "slider" | "values" | "graph" | "stepper" | "modes" | "mute" | "sources" | "playback" | "zones" | "players" | "favorites" | "channels" | "tv" | "fullscreen" | "cells" | "clock" | "weather" | "image" | "strip" | "segs" | "colors" | "fx" | "saved",
      boolean
    >
  >;
  /** Animace přepínače zapnutí podle stavu (core/anim-rules.ts). */
  switch_rules?: AnimRule[];
  /** Animace přepínače podle stavu vypnuté (pravidla zůstanou uložená). */
  switch_rules_off?: boolean;
  /** Další hodnoty pod záhlavím (core/value-items.ts, 24. 11. 2026). */
  values?: ValueItem[];
  /** Řady tlačítek (režimy, Bílá / Barva…): šířka Auto / Pevná a animace (24. 11. 2026).
   *  Výchozí šířka Pevná, jen Termostat má výchozí Auto. */
  buttons?: { width?: "auto" | "fixed" | "inline"; animate?: boolean; highlight?: boolean; /** Barva vybrané položky bez pozadí (komentář 370; zatím jen Scény). */ highlight_color?: string };
  /** Druhý oblouk ovladače: entita, rozsah a vlastní vzhled (tokeny dial-*); 24. 11. 2026. */
  second_entity?: string;
  second_min?: number;
  second_max?: number;
  dial_inner_tokens?: Record<string, string>;
  /** Ikona při vypnutí (Vzhled → Ikony → Hlavní ikona). */
  icon_off?: string;
  /** Animace hlavní ikony podle stavu (24. 11. 2026) a jejich vypnutí. */
  icon_rules?: AnimRule[];
  icon_rules_off?: boolean;
  /** Svislé posuvníky: hlavní posuvník a posuvník ovladače (zjednodušená podoba). */
  vertical?: Partial<Record<"slider" | "dial_slider", boolean>>;
  /** Otočený posuvník / ovladač (návrh 29, bod 14): víc = zavřeno (ventily, clony); hodnota se při odeslání přepočte. */
  invert_slider?: boolean;
  invert_dial?: boolean;
  /** Kruhový ovladač, nebo klasický posuvník místo něj (v jednoduché podobě vždy posuvník). */
  dial_type?: "round" | "slider";
  /** Pořadí částí pod záhlavím (editor Rozložení, přetahováním). */
  order?: CardSection[];
  /** Vlastní popisky mezi částmi karty (koment O147); místo určuje order: „label:<id>“. */
  captions?: CardLabel[];
  /** Další bloky předvoleb a hodnot (koment O203, zatím karta Domácí baterie). */
  blocks?: CardBlock[];
  /**
   * Zobrazit / skrýt texty karty (23. 11. 2026, Obsah): false = skrýt. name = název, state = stav,
   * subtitle = podtitul, dial_name = popisek kruhového ovladače, slider_name = popisek posuvníku,
   * slider_value = hodnota nad posuvníkem, slider_preset = název předvolby nad posuvníkem.
   */
  texts?: Partial<Record<"icon" | "name" | "state" | "subtitle" | "dial_name" | "slider_name" | "slider_value" | "slider_preset", boolean>>;
  /** Písmo jednotlivých textů (core/text-styles.ts): id textu → font, velikost, tloušťka, barva, posun. */
  fonts?: Record<string, TextStyle>;
  /** Vlastní text stavu ({state} = stav, např. „Hraje: {state}“). */
  state_text?: string;
  /** Vzhled jednotlivého posuvníku: styl a úpravy jen pro něj (jinak Vzhled → Posuvníky). */
  slider_tokens?: Partial<Record<"slider" | "dial_slider", Record<string, string>>>;
}

/** Texty karty Režim pro písmo (Vzhled → Písmo): id, klíč popisku, selektor, tokeny výchozích hodnot. */
export function modeTextSpecs(c: Pick<ModeCardConfig, "type" | "layout" | "dial_type" | "dial_entity" | "slider_entity" | "elements">): TextSpec[] {
  const dialSlider = c.layout === "compact" || c.dial_type === "slider";
  const hasDial = !!c.dial_entity && c.elements?.dial !== false;
  const hasSlider = !!c.slider_entity && c.elements?.slider !== false;
  // Minimalistický řádek Režimu a Světla: jen název a hodnota (komenty O4, O9–O11).
  if (c.layout === "minimal" && /vi-(mode|light|strip)-card$/.test(String(c.type ?? "")))
    return [
      { id: "name", label: "editor.text_name", selector: ".mname", sizeToken: "font-size-title", weightToken: "font-weight-title" },
      { id: "minimal_value", label: "editor.part_value", selector: ".mval, .mpval", sizeToken: "font-size-body", weightToken: "font-weight-number" },
    ];
  const specs: TextSpec[] = [
    { id: "name", label: "editor.text_name", selector: ".title, .mname", sizeToken: "font-size-title", weightToken: "font-weight-title" },
    { id: "state", label: "editor.text_state", selector: ".state", sizeToken: "font-size-status", weightToken: "font-weight-label" },
    { id: "subtitle", label: "editor.text_subtitle", selector: ".sub", sizeToken: "font-size-status", weightToken: "font-weight-label" },
  ];
  if (hasDial && !dialSlider)
    specs.push(
      { id: "dial_value", label: "editor.text_dial_value", selector: ".dial .num .n", sizeToken: "font-size-value", weightToken: "font-weight-number", svg: true },
      { id: "dial_unit", label: "editor.text_dial_unit", selector: ".dial .num .u", sizeToken: "font-size-unit", weightToken: "font-weight-label", svg: true },
      { id: "dial_caption", label: "editor.text_dial_name", selector: ".dial .cap", sizeToken: "font-size-caption", weightToken: "font-weight-caption", svg: true },
      { id: "dial_min", label: "editor.text_dial_min", selector: ".ends span:first-child", sizeToken: "font-size-caption", weightToken: "font-weight-caption" },
      { id: "dial_max", label: "editor.text_dial_max", selector: ".ends span:last-child", sizeToken: "font-size-caption", weightToken: "font-weight-caption" },
    );
  if (hasDial && dialSlider)
    specs.push(
      { id: "dial_slider_name", label: "editor.text_dial_slider_name", selector: ".sl-dial .slabel", sizeToken: "font-size-body", weightToken: "font-weight-label" },
      { id: "dial_slider_value", label: "editor.text_dial_slider_value", selector: ".sl-dial .sval b", sizeToken: "font-size-body", weightToken: "font-weight-number" },
      { id: "dial_slider_preset", label: "editor.text_dial_slider_preset", selector: ".sl-dial .sval .vn", sizeToken: "font-size-body", weightToken: "font-weight-label" },
    );
  if (hasSlider)
    specs.push(
      { id: "slider_name", label: "editor.text_slider_name", selector: ".sl-main .slabel", sizeToken: "font-size-body", weightToken: "font-weight-label" },
      { id: "slider_value", label: "editor.text_slider_value", selector: ".sl-main .sval b", sizeToken: "font-size-body", weightToken: "font-weight-number" },
      { id: "slider_preset", label: "editor.text_slider_preset", selector: ".sl-main .sval .vn", sizeToken: "font-size-body", weightToken: "font-weight-label" },
    );
  return specs;
}

/** Předvolba bez ikony a velikost její ikony (Vzhled → Ikony → Ikony předvoleb). */
const hideIcon = (r: { hideIcon?: boolean }) => r.hideIcon === true;
const iconSizeOf = (r: { iconSize?: string | number }): string | undefined => {
  const n = Number(r.iconSize);
  return Number.isFinite(n) && n > 0 ? `${Math.max(8, Math.min(64, n))}px` : undefined;
};

/** Části karty pod záhlavím, jejichž pořadí jde měnit. */
export type CardSection = "values" | "dial" | "presets" | "slider" | "effects" | "members" | "modes" | "fan" | "schedule" | "graph" | "more" | "zones" | "playback" | "volume" | "device" | "eq" | "volpresets" | "group" | "tv" | "tvguard" | "offtimer" | "tvbuttons" | "tvapps" | "viz" | "covers" | "auto" | "water" | "chem" | "devices" | "camera" | "rooms" | "map" | "progress" | "wear" | "photo" | "hourly" | "daily" | "minutes" | "range" | "charge" | "tires" | "topview" | "stats" | "picture" | "players" | "favorites" | "channels" | "cells" | "waste" | "clock" | "manual" | "strip" | "segs" | "colors" | "fx" | "saved" | `label:${string}` | `block:${string}`;

/** Popisek mezi částmi karty. */
export interface CardLabel {
  id: string;
  text?: string;
  font?: TextStyle;
}

/** Platné popisky karty a jejich části pro pořadí. */
export const cardLabels = (v: unknown): CardLabel[] => (Array.isArray(v) ? v : []).filter((x): x is CardLabel => !!x && typeof x === "object" && /^\w+$/.test(String((x as CardLabel).id ?? "")));
export const labelPart = (l: CardLabel): CardSection => `label:${l.id}`;

export type BlockWidth = "fill" | "fixed" | "inline" | "rows" | "custom";

/** Další blok předvoleb nebo hodnot (koment O203): vlastní pozadí a položky, místo určuje order: „block:<id>“. */
export interface CardBlock {
  id: string;
  kind: "presets" | "values";
  items?: (ActionItem | ValueItem)[];
  /** Předvolby pod sebou, nebo za sebou (výchozí) a jejich šířka. */
  layout?: "rows" | "inline";
  width?: BlockWidth;
  /** width: custom – počet položek v řadách, např. "1, 3, 2" (poslední číslo platí dál; koment O230). */
  rows?: string | number[];
  /** width: custom – řady hodnot od kraje ke kraji. */
  edges?: boolean;
  /** Čáry mezi hodnotami. */
  dividers?: boolean;
  /** false = celý blok skrytý, nastavení zůstane. */
  show?: boolean;
}
/** Šířka hodnot: za sebou podle textu, pod sebou, stejné sloupce, jinak přes celou šířku. */
export const valuesWidth = (w: unknown): boolean | "rows" | "fixed" => (w === "rows" || w === "fixed" ? w : w === "inline");
/** Počty v řadách jen u šířky Vlastní, jinak nic. */
export const customRows = (w: unknown, rows: unknown): string | number[] | undefined => (w === "custom" ? (Array.isArray(rows) || typeof rows === "string" ? rows : "1") : undefined);
export const cardBlocks = (v: unknown): CardBlock[] =>
  (Array.isArray(v) ? v : []).filter((x): x is CardBlock => !!x && typeof x === "object" && /^\w+$/.test(String((x as CardBlock).id ?? "")) && ["presets", "values"].includes((x as CardBlock).kind));
export const blockPart = (b: CardBlock): CardSection => `block:${b.id}`;
export const blockItems = <T = ActionItem & ValueItem>(b: CardBlock): T[] => (Array.isArray(b.items) ? b.items : []).filter((x) => x && typeof x === "object") as T[];
export const CARD_SECTIONS: readonly CardSection[] = ["values", "dial", "presets", "slider", "effects", "members", "modes", "fan", "schedule", "graph", "more", "zones", "playback", "volume", "device", "eq", "volpresets", "group", "tv", "tvguard", "offtimer", "tvbuttons", "tvapps", "viz", "covers", "auto", "water", "chem", "devices", "camera", "rooms", "map", "progress", "wear", "photo", "hourly", "daily", "minutes", "range", "charge", "tires", "topview", "stats", "picture", "players", "favorites", "channels", "cells", "waste", "clock", "manual", "strip", "segs", "colors", "fx", "saved"];

/** Výchozí pořadí: kruhový ovladač a předvolby nahoře; klasický posuvník ovladače pod předvolbami, svislý vlevo. */
export function defaultOrder(classicDial: boolean, verticalDial: boolean): CardSection[] {
  if (classicDial) return verticalDial ? ["values", "dial", "slider", "presets", "effects", "members"] : ["values", "presets", "dial", "slider", "effects", "members"];
  return ["values", "dial", "presets", "slider", "effects", "members"];
}

/** Pořadí z konfigurace doplněné o chybějící části (neznámé se zahodí). */
export function partOrder(order: unknown, fallback: CardSection[]): CardSection[] {
  const own = Array.isArray(order) ? (order.filter((p, i) => (CARD_SECTIONS.includes(p as CardSection) || (/^(label|block):/.test(String(p)) && fallback.includes(p as CardSection))) && order.indexOf(p) === i) as CardSection[]) : [];
  return [...own, ...fallback.filter((p) => !own.includes(p))];
}

/** Sjednotí konfiguraci (starší názvy voleb → nové). */
export function normalizeModeConfig(c: ModeCardConfig): ModeCardConfig {
  const out = { ...c };
  if (!out.dial_entity && out.brightness_entity)
    out.dial_entity = out.brightness_entity;
  if (!out.slider_entity && out.speed_entity)
    out.slider_entity = out.speed_entity;
  return out;
}

export interface Num extends NumRange {
  value: number;
  unit: string;
}

/** Číselná entita (input_number, number) jako rozsah a hodnota. */
/** Hodnota pro ovladač a posuvník: číslo, jas, teplota barvy, poloha… (core/value-source.ts). */
export function readNum(
  hass: HomeAssistant | undefined,
  id: string | undefined,
  kind?: ValueKind,
): Num | undefined {
  return readValue(hass, id, kind);
}

const DEFAULT_PRESETS = [
  { key: "slow", f: 0.2 },
  { key: "medium", f: 0.5 },
  { key: "fast", f: 0.8 },
] as const;

/** Předvolby: vlastní z konfigurace (libovolný počet), nebo výchozí tři rozložené po rozsahu (hezká čísla). */
export function presetList(
  cfg: { name: string; value: number }[] | boolean | undefined,
  r: NumRange,
  names: (key: string) => string,
): { name: string; value: number }[] {
  if (Array.isArray(cfg)) {
    return cfg
      .filter((p) => p && typeof p.name === "string" && isFinite(+p.value))
      .map((p) => ({
        name: p.name,
        value: snap(+p.value, r.min, r.max, r.step),
      }));
  }
  const range = r.max - r.min;
  return DEFAULT_PRESETS.map((p) => {
    let v = r.min + p.f * range;
    if (range >= 50) v = Math.round(v / 5) * 5;
    return { name: names(p.key), value: snap(v, r.min, r.max, r.step) };
  });
}

/** Nejmenší šířka podle podoby: normální a zjednodušená od poloviny, minimalistická od třetiny. */
export function minCardWidth(c: { layout?: string } | undefined): CardWidth {
  return c?.layout === "minimal" ? "third" : "half";
}

export class ViModeCard extends ViCardBase<ModeCardConfig> {
  protected sliderPreview?: number;
  private dialPreview?: number;
  protected confirm = new ConfirmController(this);
  protected dial = new DialController(
    this,
    () => {
      const n = this.num(this.config?.dial_entity, "dial");
      return n && { ...n, disabled: this.mainStatus() === "unavailable", arc: dialLook((k) => this.tokenValue(k)).arc, pair: this.dialPair() };
    },
    (v) => void this.setNumber(this.config?.dial_entity, "dial", v),
    (which, v) => void this.setPair(which, v),
    () => this.liveDrag("dial"),
  );

  /** Minimalistická podoba: ikony jsou v řadách částí (Světlo, ikona ke každému světlu), hlavní ikona odpadne. */
  protected minimalOwnIcons(): boolean {
    return false;
  }

  /** Posílat hodnotu už během tažení (rolety, ventily a zámky až po puštění). */
  protected liveDrag(key: "dial" | "slider"): number | false {
    return liveMs(key === "dial" ? this.config?.dial_entity : this.config?.slider_entity);
  }

  /** Rozsah od–do na ovladači (Termostat v režimu topení i chlazení); jinak žádný. */
  protected dialPair(): [number, number] | undefined {
    return undefined;
  }

  /** Odeslat jeden z jezdců rozsahu. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected async setPair(_which: 0 | 1, _value: number): Promise<void> {}

  static getConfigElement(): HTMLElement {
    return document.createElement(MODE_CARD_EDITOR);
  }

  /** Ukázkový ovladač a posuvník k vybrané entitě nepatří (koment O257). */
  static stubFor(): Record<string, unknown> {
    return { dial_entity: undefined, slider_entity: undefined };
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    const nums = ids.filter((id) => id.startsWith("input_number."));
    return {
      entity: ids.find((id) => id.startsWith("input_boolean.")) ?? "",
      dial_entity: nums[0] ?? "",
      slider_entity: nums[1] ?? nums[0] ?? "",
    };
  }

  /** Posuvník ovládá teplotu bílé i barvu (slider_attribute: white_color) a co je právě vybrané. */
  private whiteColor?: ModeCardConfig;
  private wcMode?: "color_temp" | "hue";

  setConfig(config: ModeCardConfig): void {
    const c = config ?? ({} as ModeCardConfig);
    this.whiteColor = (c.slider_attribute as string) === "white_color" ? c : undefined;
    super.setConfig(normalizeModeConfig(this.whiteColor ? { ...c, slider_attribute: this.wcKind() } : c));
  }

  /** Bílá, nebo Barva: volba uživatele, jinak podle aktuálního režimu světla. */
  private wcKind(): "color_temp" | "hue" {
    if (this.wcMode) return this.wcMode;
    const id = this.whiteColor?.slider_entity;
    const mode = id ? this.hass?.states?.[id]?.attributes?.color_mode : undefined;
    return mode === "hs" || mode === "xy" || mode === "rgb" || mode === "rgbw" || mode === "rgbww" ? "hue" : "color_temp";
  }

  /** Předpověď pro štítek deště před vykreslením, ať nový náhled v editoru neproblikne (koment O303). */
  protected willUpdate(changed: PropertyValues): void {
    super.willUpdate?.(changed);
    if (this.config) this.rain.update(this.hass, statusList(this.config as StatusConfig));
  }

  protected updated(changed: PropertyValues): void {
    // Velikost Minimalistické podoby (27. 11. 2026): Malá / Střední / Velká.
    // Přepínač si Minimalistickou převádí na Jednoduchou a označí se atributem data-minimal.
    const isMin = (this.config as { layout?: string } | undefined)?.layout === "minimal" || this.hasAttribute("data-minimal");
    const ms = isMin ? this.config?.minimal_size : undefined;
    if (ms === "s" || ms === "l") this.setAttribute("data-msize", ms);
    else this.removeAttribute("data-msize");
    super.updated(changed);
    placeIndicators(this.renderRoot);
    centerValues(this.renderRoot);
    // Po prvním hass se Bílá | Barva nastaví podle režimu světla.
    if (this.whiteColor && changed.has("hass") && !changed.get("hass")) this.setConfig(this.whiteColor);
  }

  /** Přepínač nad posuvníkem (Bílá | Barva, Horní | Dolní | Obě). */
  protected segment(items: { label: string; active: boolean; pick: () => void }[], label: string): TemplateResult {
    const b = this.config?.buttons;
    const anim = b?.animate !== false;
    return html`<div class="lt-seg ${b?.width === "auto" ? "fill" : ""} ${anim ? "anim" : ""}" role="radiogroup" aria-label=${label}>
      ${anim ? html`<span class="mode-ind" aria-hidden="true"></span>` : nothing}
      ${items.map(
        (it) => html`<button type="button" role="radio" aria-checked=${it.active ? "true" : "false"} class=${it.active ? "on" : ""} @click=${it.pick}>
          ${it.label}
        </button>`,
      )}
    </div>`;
  }

  getCardSize(): number {
    return this.config?.layout === "compact" ? 3 : 6;
  }

  getGridOptions() {
    // Jednoduchá podoba se svislými posuvníky je úzká: v sekcích zabere polovinu šířky.
    const c = this.config;
    const narrow =
      (c?.layout === "minimal" && c.minimal?.full !== true) ||
      (c?.layout === "compact" && (c.vertical?.slider === true || c.vertical?.dial_slider === true));
    return withWidth(c?.width, narrow ? { columns: 6, min_columns: 3, rows: "auto" } : { columns: 12, min_columns: 6, rows: "auto" }, minCardWidth(c));
  }

  protected watchedEntities() {
    const c = this.config;
    const presetEntities = Array.isArray(c?.presets)
      ? c.presets.flatMap((p) => [p?.entity, p?.state_entity, p?.entity_off])
      : [];
    const ruleEntities = [
      ...(Array.isArray(c?.switch_rules) ? c.switch_rules : []),
      ...(Array.isArray(c?.presets)
        ? c.presets.flatMap((p) =>
            Array.isArray(p?.animation_rules) ? p.animation_rules : [],
          )
        : []),
    ].map((r) => r?.entity);
    // Další hodnoty a jejich pravidla, pravidla ikony.
    const values = [...(Array.isArray(c?.values) ? c.values : []), ...cardBlocks(c?.blocks).flatMap((b) => blockItems(b))];
    const valueEntities = values.flatMap((v) => [v?.entity, (v as ActionItem | undefined)?.state_entity, (v as ActionItem | undefined)?.entity_off, ...(Array.isArray(v?.animation_rules) ? v.animation_rules.map((r) => r?.entity) : [])]);
    const iconRules = Array.isArray(c?.icon_rules) ? c.icon_rules.map((r) => r?.entity) : [];
    return [
      c?.entity,
      c?.dial_entity,
      c?.slider_entity,
      c?.second_entity,
      ...presetEntities,
      ...ruleEntities,
      ...valueEntities,
      ...iconRules,
      ...(Array.isArray(c?.mode_groups) ? c.mode_groups : []).flatMap((g) =>
        (Array.isArray(g?.items) ? g.items : []).flatMap((m) => [m?.entity, ...(Array.isArray(m?.rules) ? m.rules.map((r) => r?.entity) : [])]),
      ),
      // Návrh 40: baterie a problémy zařízení, spotřební díly.
      ...(this.deviceChipsOn() ? [c?.battery_entity, ...deviceSiblings(this.hass, c?.entity)] : []),
      ...(this.wearOn() ? this.wearList().map((x) => x.entity) : []),
    ];
  }

  /** Tloušťka jednoho prvku z konfigurace, ověřená rozsahem tokenu (jinak platí token). */
  protected sizeOf(
    v: string | number | undefined,
    token: TokenName,
  ): string | undefined {
    return v === undefined || v === ""
      ? undefined
      : clampToken(token, String(v))?.value;
  }

  /** Animace hlavní ikony podle stavu (icon_rules). */
  protected iconRanim(): { cls: string; style: string } | undefined {
    const c = this.config;
    return c?.icon_rules_off ? undefined : ruleStyle(pickRule(c?.icon_rules, this.hass, c?.entity));
  }

  protected mainStatus(): EntityStatus {
    return this.statusOf(this.config?.entity);
  }

  /** Vzhled ovladače; barva a teplota barvy světla mají vlastní barevný oblouk. */
  protected dialLookFor(kind: ValueKind | undefined) {
    const l = dialLook((n) => this.tokenValue(n));
    return kind === "hue"
      ? { ...l, fill: "hue" }
      : kind === "color_temp"
        ? { ...l, fill: "ct" }
        : l;
  }

  /** Vlastní tokeny jednoho posuvníku (ověřené rozsahy); neplatné se zahodí. */
  private ownSliderTokens(which: "slider" | "dial_slider"): Record<string, string> {
    const own = this.config?.slider_tokens?.[which];
    const out: Record<string, string> = {};
    if (own && typeof own === "object")
      for (const [k, v] of Object.entries(own)) {
        const r = typeof v === "string" ? clampToken(k as TokenName, v) : undefined;
        if (r) out[k] = r.value;
      }
    return out;
  }

  /** Vzhled posuvníku: tokeny karty, přes ně vlastní tokeny tohoto posuvníku (slider_tokens). */
  protected sliderLookFor(which: "slider" | "dial_slider") {
    const own = this.ownSliderTokens(which);
    return sliderLook((n) => own[n] ?? this.tokenValue(n));
  }

  /** Proměnné CSS vlastních tokenů posuvníku (tloušťka, zaoblení, barvy…). */
  protected sliderVars(which: "slider" | "dial_slider"): Record<string, string> {
    return this.ownSliderTokens(which);
  }

  /** Co ovládá ovladač nebo posuvník (key = dial / slider). */
  protected kindOf(key: string): ValueKind | undefined {
    return key === "dial"
      ? this.config?.dial_attribute
      : key === "slider"
        ? this.config?.slider_attribute
        : undefined;
  }

  protected num(id: string | undefined, key: string): Num | undefined {
    const n = readNum(this.hass, id, this.kindOf(key));
    if (!n) return n;
    const v = this.inverted(key) ? +(n.min + n.max - n.value).toFixed(6) : n.value;
    return { ...n, value: this.heldValue(key, v) };
  }

  /** Je předvolba aktivní; u otočeného ovladače se porovnává hodnota, kterou karta ukazuje. */
  protected itemActive(r: ResolvedItem): boolean {
    const id = this.config?.dial_entity;
    if (r.action === "set_value" && r.value !== undefined && this.inverted("dial") && id && (r.target ? r.target === "dial" : r.entity === id)) {
      const n = this.num(id, "dial");
      return !!n && Math.abs(n.value - r.value) < Math.max((Number(n.step) || 1) / 2, 1e-6) + 1e-9;
    }
    return isItemActive(r, this.stateOf(r.entity));
  }

  /** Otočený posuvník nebo ovladač karty Režim (invert_slider / invert_dial). */
  private inverted(key: string): boolean {
    const c = this.config;
    return (key === "slider" && c?.invert_slider === true) || (key === "dial" && c?.invert_dial === true);
  }

  protected async setNumber(
    id: string | undefined,
    key: string,
    value: number,
  ): Promise<void> {
    if (!id) return;
    const muted = this.undoMuted;   // předvolba zapisuje Vrátit sama; příznak spadne dřív, než doběhne dotaz
    let sent = value;
    if (this.inverted(key)) {
      const n = readNum(this.hass, id, this.kindOf(key));
      if (n) sent = +(n.min + n.max - value).toFixed(6);
    }
    const [domain, service, data] = valueService(
      this.hass,
      id,
      this.kindOf(key),
      this.adjustValue(key, sent),
    );
    // Posuvník, který světlo zapne nebo vypne (tažení z nuly či na nulu), se ptá jako přepínač.
    if ((service === "turn_on" || service === "turn_off") && (service === "turn_on") !== (this.statusOf(id) === "on") && !(await this.confirmPower(service))) {
      this.requestUpdate();
      return;
    }
    if (!muted) this.rememberChange(key, id);
    this.hold(key, value);
    await this.callService(domain, service, { ...data, ...this.serviceExtra(domain, service) }, [key]);
  }

  /** ↶ Vrátit (sdílený díl parts/undo.ts): každá změna zvlášť, víc změn = nabídka i s „Obojí / Vše“ (komenty 408, 411). */
  protected undoer = new UndoController(this, () => ({
    id: "md-undo",
    all: true,
    t: (k, v) => this.t(k, v),
    apply: async (states) => {
      if (Object.keys(states).length) await this.callService("scene", "apply", { entities: states });
    },
  }));
  /** Změny z předvolby se neukládají zvlášť (uloží je předvolba celou). */
  private undoMuted = false;

  /** ↶ Vrátit karty Režim jen u Režimu a Světla (Scény a Rolety mají vlastní záznamy). */
  protected hasModeUndo(): boolean {
    return this.constructor === ViModeCard;
  }

  /** Entity, jejichž stav ↶ Vrátit vrací (Světlo přidá druhé a propojená světla). */
  protected undoEntities(): (string | undefined)[] {
    const c = this.config;
    return [c?.entity, c?.dial_entity, c?.slider_entity];
  }

  private undoSecs(): number {
    const secs = Number(this.config?.undo ?? 0);
    return secs > 0 && this.hasModeUndo() ? secs : 0;
  }

  private undoIds(extra: (string | undefined)[]): string[] {
    const run = ["scene", "script", "button", "input_button", "automation"];
    return [...new Set(extra.filter((x): x is string => !!x && !run.includes(x.split(".")[0])))];
  }

  /** Zapamatuje stav před předvolbou (komenty 411, 420): každá předvolba zvlášť, jen entity, které mění.
   *  Scéna = její světla a zařízení; skript, tlačítko a automatizace nejdou vrátit (nevíme, co mění). */
  protected rememberPreset(r: ResolvedItem): void {
    const secs = this.undoSecs();
    if (!secs) return;
    const c = this.config;
    const dom = (r.entity ?? "").split(".")[0];
    let ids: (string | undefined)[];
    if (r.action === "set_value" && r.target === "dial") ids = [c?.dial_entity];
    else if (r.action === "set_value" && (r.target === "slider" || r.entity === c?.slider_entity)) ids = [c?.slider_entity];
    else if (dom === "scene") {
      const m = this.stateOf(r.entity)?.attributes?.entity_id;
      ids = Array.isArray(m) ? (m as string[]) : [];
    } else ids = r.entity === c?.entity ? this.undoEntities() : [r.entity];
    const states = snapshotStates(this.hass, this.undoIds(ids));
    const name = r.name || entityName(this.stateOf(r.entity), r.entity ?? "");
    this.undoer.push({ key: `preset:${name}`, label: name, text: "", title: name, states }, secs);
    this.undoMuted = true;
    queueMicrotask(() => (this.undoMuted = false));
  }

  /** Zapamatuje jednu změnu ovladače, posuvníku nebo efektu: jas, barva, efekt, jinak název ovladače. */
  protected rememberChange(key: string, id?: string): void {
    const secs = this.undoSecs();
    if (!secs || this.undoMuted) return;
    const kind = key === "effect" ? "effect" : this.kindOf(key);
    const light = kind === "brightness" || kind === "hue" || kind === "color_temp" || kind === "effect";
    const group = kind === "brightness" ? "bright" : kind === "hue" || kind === "color_temp" ? "color" : kind === "effect" ? "effect" : key;
    const attrs = group === "bright" ? ["brightness"] : group === "color" ? UNDO_COLOR_ATTRS : group === "effect" ? ["effect"] : undefined;
    const ids = this.undoIds(light ? this.undoEntities() : [id]);
    const all = snapshotStates(this.hass, ids);
    const states = attrs ? pickAttrs(all, attrs) : all;
    const label =
      group === "bright" || group === "color" || group === "effect"
        ? this.t(`undo.${group}`)
        : key === "dial"
          ? (this.config?.dial_name ?? this.dialNameDefault())
          : (this.config?.slider_name ?? this.sliderNameDefault());
    const n = key === "dial" || key === "slider" ? this.num(id, key) : undefined;
    const text = group === "bright" ? this.undoText() : n ? `${n.value}${n.unit ? ` ${n.unit}` : ""}` : group === "effect" ? String(this.stateOf(id ?? this.config?.entity)?.attributes?.effect ?? "") : "";
    this.undoer.push({ key: group, label, text, states, attrs }, secs);
  }

  /** Co ukáže ↶ Vrátit u předvolby: hodnota ovladače (nebo posuvníku) před změnou, jinak stav. */
  protected undoText(): string {
    const n = this.num(this.config?.dial_entity, "dial") ?? this.num(this.config?.slider_entity, "slider");
    return n ? `${n.value}${n.unit ? ` ${n.unit}` : ""}` : this.stateText(this.mainStatus());
  }

  /** ↶ Vrátit (vzhled jako u karet Scény a Rolety). */
  protected renderModeUndo(): TemplateResult | typeof nothing {
    return this.undoer.render();
  }

  /** Potvrzení hlavního vypínače (confirm, confirm_hours); false = uživatel akci zrušil. */
  protected async confirmPower(action: "turn_on" | "turn_off"): Promise<boolean> {
    const text = confirmText(
      this.config?.confirm,
      action,
      {
        turn_on: this.t("confirm.turn_on"),
        turn_off: this.t("confirm.turn_off"),
      },
      { name: this.cardTitle(), state: this.stateText(this.mainStatus()) },
    );
    return !(text || this.inConfirmHours(action === "turn_on")) || this.confirmGate(text, action === "turn_on", { name: this.cardTitle() });
  }

  protected async togglePower(): Promise<void> {
    const id = this.config?.entity;
    if (!id) return;
    const action = this.mainStatus() === "on" ? "turn_off" : "turn_on";
    if (!(await this.confirmPower(action))) return;
    const svc = serviceFor({ entity: id, action } as ResolvedItem);
    if (svc) await this.callService(svc[0], svc[1], svc[2]);
  }

  /** Třída „bez pozadí vybrané položky“ (Vzhled → Barvy; návrh 24: platí ve všech podobách karet). */
  protected hlClass(): string {
    return this.config?.buttons?.highlight === false && !this.config.buttons.highlight_color ? "nohl" : "";
  }

  /** Vlastní barva pozadí vybrané položky (komentáře 370, 373, 375: všechny karty): pozadí + čitelný text (tmavý na světlé, světlý na tmavé). */
  protected selBgStyle(): string {
    // Zvolená barva má přednost i před dřívějším vypnutím pozadí (komentář 374).
    const bg = this.config?.buttons?.highlight_color;
    const rgb = bg ? parseColor(bg) : undefined;
    if (!bg) return "";
    const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const light = rgb ? 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]) > 0.25 : true;
    return `;--vi-color-selected:${bg};--vi-color-on-selected:${light ? "var(--vi-color-on-light, #14161c)" : "var(--vi-color-text, #f4f5f8)"}`;
  }


  /** Provede akci ťuknutí nebo podržení (sdílený díl core/actions.ts) s potvrzením Vi. */
  protected runAction(
    a: HaAction,
    entity: string | undefined,
    name: string,
  ): void {
    void this.doAction(a, entity, name);
  }

  private async doAction(a: HaAction, entity: string | undefined, name: string): Promise<void> {
    // Zvolené „Přepnout“ na entitě karty se ptá stejně jako výchozí přepínač (koment O362); vlastní potvrzení akce má přednost.
    const own = this.config?.entity;
    if (a.action === "toggle" && !a.confirmation && own && (a.entity ?? entity) === own) {
      // Zámek, vrata a ústředna mají vlastní cestu (kód, směr, jedno relé).
      if (/^(lock|cover|alarm_control_panel)\./.test(own)) return this.togglePower();
      if (!(await this.confirmPower(this.mainStatus() === "on" ? "turn_off" : "turn_on"))) return;
    }
    await runHaAction(a, {
      el: this,
      hass: this.hass,
      entity,
      name,
      confirmText: this.t("confirm.change"),
      actionLabel: (t: HaActionType) => this.t(`tap.${t}`),
      ask: (text) => this.confirm.ask(text),
      call: (d, s, data) => this.callService(d, s, data),
    });
  }

  /** Ťuknutí a podržení části karty: nastavená akce, jinak výchozí chování (fallback). */
  protected gestures(
    part: CardPart,
    entity: string | undefined,
    name: string,
    fallback?: () => void,
  ): { tap?: () => void; hold?: () => void } {
    const cfg = this.config?.actions?.[part];
    const tap = cfg?.tap_action;
    const hold = cfg?.hold_action;
    return {
      tap: tap
        ? tap.action === "none"
          ? undefined
          : () => this.runAction(tap, entity, name)
        : fallback,
      hold:
        hold && hold.action !== "none"
          ? () => this.runAction(hold, entity, name)
          : undefined,
    };
  }

  // ---------- háčky pro karty, které Režim rozšiřují (karta Světlo) ----------

  /** Úprava hodnoty před odesláním (např. minimum jasu). */
  protected adjustValue(_key: string, value: number): number {
    return value;
  }

  /** Další data služby (např. přechod světla). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected serviceExtra(_domain: string, _service: string): Record<string, unknown> {
    return {};
  }

  /** Náhrada vodorovného posuvníku (Světlo: barevné kolo na kartě, návrh 34, bod 15); undefined = posuvník. */
  protected sliderReplace(): unknown {
    return undefined;
  }

  /** Obsah nad posuvníkem (např. Bílá | Barva a doporučení). */
  protected sliderHeader(): unknown {
    if (!this.whiteColor) return nothing;
    const k = this.wcKind();
    const pick = (m: "color_temp" | "hue") => {
      this.wcMode = m;
      this.setConfig(this.whiteColor!);
    };
    return html`<div class="lt-head">
      ${this.segment(
        [
          { label: this.t("light.white"), active: k === "color_temp", pick: () => pick("color_temp") },
          { label: this.t("light.color"), active: k === "hue", pick: () => pick("hue") },
        ],
        this.t("light.mode"),
      )}
    </div>`;
  }

  /** Obsah nad tělem karty (např. výběr Horní | Dolní | Obě). */
  protected bodyHeader(): unknown {
    return nothing;
  }

  /** Výchozí pořadí částí (Termostat přidá režimy a graf). */
  protected sectionDefaults(classicDial: boolean, verticalDial: boolean): CardSection[] {
    const d = defaultOrder(classicDial, verticalDial);
    return this.miniGraphOn() ? [...d, "graph"] : d;
  }

  /** Entita mini grafu (Přepínač: příkon, Režim: ovladač); bez ní karta mini graf nemá. */
  protected miniGraphSource(): string | undefined {
    const c = this.config;
    return this.constructor === ViModeCard ? (c?.dial_entity ?? c?.slider_entity) : undefined;
  }

  /** Hodnota při najetí na malý graf karty (koment O206). */
  protected sparkCursor = new GraphCursor(() => this.requestUpdate());

  private miniHistory = new HistoryLoader(() => this.requestUpdate());

  protected miniGraphOn(): boolean {
    const c = this.config;
    return !!this.miniGraphSource() && c?.mini_graph?.show === true && c.layout !== "compact" && c.layout !== "minimal";
  }

  /** Mini graf (sdílený díl Senzoru: hladká plocha bez os, výška tokenu graph-height). */
  protected renderMiniGraph(): TemplateResult | typeof nothing {
    const id = this.miniGraphSource();
    if (!id || !this.miniGraphOn()) return nothing;
    const { color, ...look } = this.config?.mini_graph ?? {};
    const hours = graphHours(look.hours);
    this.miniHistory.update(this.hass, [{ id }], hours);
    const label = entityName(this.stateOf(id), id);
    const points = this.miniHistory.points(this.hass, id, hours);
    // Vlastní nastavení grafu (osy, barva, druh, rozsah, výška; koment O229): sdílený graf Senzoru.
    if (color || Object.keys(look).some((k) => k !== "show" && k !== "hours")) {
      const fmt = sparkValue(this.hass, id);
      const lang = this.hass?.language;
      return renderGraphBox({
        cls: "mgraph own",
        part: "graph",
        id: "mg",
        label,
        look,
        hours,
        lines: [{ points, color: look.gradient?.on ? undefined : color }],
        fmt,
        axis: { lang, nowText: this.t("sensor.now") },
        cursor: { c: this.sparkCursor, names: [label], fmt, lang },
      });
    }
    return renderSpark({ cls: "mgraph", part: "graph", id: "mg", points, hours, label, cursor: { c: this.sparkCursor, fmt: sparkValue(this.hass, id), lang: this.hass?.language } });
  }

  /** Animace ikony v záhlaví: podle hlavní předvolby (main_icon); karta Ventilátor točí ikonou i bez ní. */
  protected tileAnim(main: ResolvedItem | undefined): ResolvedItem["animation"] | undefined {
    return main ? main.animation : undefined;
  }

  /** Výchozí popisek ovladače (název entity; Audio: „Hlasitost“). */
  protected dialNameDefault(): string {
    const c = this.config;
    return entityName(this.stateOf(c?.dial_entity), c?.dial_entity ?? "");
  }

  /** Výchozí popisek posuvníku (název entity; Rolety: „Poloha“). */
  protected sliderNameDefault(): string {
    const c = this.config;
    return entityName(this.stateOf(c?.slider_entity), c?.slider_entity ?? "");
  }

  /** Doplňky kruhového ovladače: druhý oblouk z druhé entity (Termostat přidá popisek a značku). */
  protected dialExtra(): Partial<DialOptions> {
    const c = this.config;
    if (!c?.second_entity) return {};
    const n = readValue(this.hass, c.second_entity);
    if (!n) return {};
    return {
      second: {
        value: n.value,
        min: c.second_min ?? n.min,
        max: c.second_max ?? n.max,
        step: n.step,
        look: this.innerLook(),
        scale: 1,
        stroke: this.innerStroke(),
        label: `${n.value} ${n.unit}`.trim(),
      },
    };
  }

  /** Vzhled druhého oblouku: vlastní tokeny, jinak hlavní oblouk; jezdec ve výchozím stavu žádný. */
  protected innerLook() {
    const own = this.config?.dial_inner_tokens ?? {};
    const look = dialLook((n) => own[n] ?? this.tokenValue(n));
    return { ...look, knob: own["dial-knob"] ?? "none" };
  }

  protected innerStroke(): number {
    const v = parseFloat(this.config?.dial_inner_tokens?.["size-dial-stroke"] ?? "");
    return Number.isFinite(v) ? Math.min(30, Math.max(2, v)) : 10;
  }

  /** Obsah pod kruhovým ovladačem: tlačítka − / + (Rozložení → Prvky karty; Termostat je má zapnutá). */
  protected dialBelow(): unknown {
    if (this.config?.elements?.stepper !== true) return nothing;
    return this.dialStepper(false);
  }

  /** Tlačítka − / + kruhového ovladače (o krok ovladače). */
  protected dialStepper(withValue: boolean, valueText?: string): TemplateResult {
    const id = this.config?.dial_entity;
    const n = this.num(id, "dial");
    const off = !n || this.mainStatus() === "unavailable";
    const nudge = (dir: 1 | -1) => {
      if (!n) return;
      // Šipky přes Tecomat (výchozí u entit *.tc_*): krok posílá regulátor sám.
      const topic = tecomatTopic(id, dir, this.config?.tecomat);
      if (topic) return void this.callService("mqtt", "publish", { topic, payload: "1" });
      const now = this.dialPreviewValue() ?? n.value;
      const v = Math.min(n.max, Math.max(n.min, Math.round((now + dir * n.step) / n.step) * n.step));
      void this.setNumber(id, "dial", +v.toFixed(3));
    };
    return renderStepper({
      onMinus: () => nudge(-1),
      onPlus: () => nudge(1),
      disabled: off,
      minusLabel: this.t("editor.stepper_minus"),
      plusLabel: this.t("editor.stepper_plus"),
      value: withValue ? valueText : undefined,
    });
  }

  /** Výchozí předvolby, když nejsou v konfiguraci (Termostat: předvolby termostatu). */
  protected defaultPresets(sliderNum: Num | undefined): ActionItem[] {
    return sliderNum ? presetList(undefined, sliderNum, (k) => this.t(`mode.preset_${k}`)) : [];
  }

  /** Další části karty (Další hodnoty; karta Světlo: efekty, světla skupiny); nothing = část se nezobrazí. */
  protected extraPart(p: CardSection): unknown {
    return p === "values" ? this.renderValueRow() : p === "graph" ? this.renderMiniGraph() : p === "wear" ? this.renderWearPart() : nothing;
  }

  /** Štítky baterie a problémů zařízení (návrh 40, bod 8: Zámek, Senzor, Zabezpečení). */
  protected deviceChipsOn(): boolean {
    return false;
  }

  /** Spotřební díly s proužkem a Vynulovat (návrh 40, bod 9: Termostat; Bazén a Topení ve svém vykreslení). */
  protected wearOn(): boolean {
    return false;
  }

  /** Podoba Velký obrázek (návrh 40, bod 11: Zámek, Termostat, Spínač; Robot má vlastní s mapou). */
  protected pictureOn(): boolean {
    return false;
  }

  protected wearList(): Consumable[] {
    return consumableList((this.config as ConsumablesConfig | undefined)?.consumables);
  }

  /** Seznam dílů (sdílený díl parts/device-info.ts, převzato z Robota). */
  protected renderWearPart(): unknown {
    const c = this.config as (ModeCardConfig & ConsumablesConfig) | undefined;
    if (!this.wearOn() || c?.layout === "compact" || c?.layout === "minimal") return nothing;
    const list = renderConsumables({
      hass: this.hass,
      list: this.wearList(),
      show: c?.consumables_show,
      low: c?.consumables_low ?? 10,
      t: (k) => this.t(k),
      onInfo: (id) => this.moreInfoOf(id),
      onReset: (x, b) => void this.resetWear(x, b),
    });
    return list === nothing ? nothing : html`<div class="vi-wear">${list}</div>`;
  }

  protected async resetWear(x: Consumable, button: string): Promise<void> {
    const name = x.name || String(this.stateOf(x.entity)?.attributes?.friendly_name ?? x.entity);
    if (!(await this.confirmGate(this.t("robot.confirm_reset", { name }), false, { name }))) return;
    await this.callService(...resetCall(button));
  }

  /** Další hodnoty do řádku (Fotorámeček část z nich ukazuje přes fotku). */
  protected rowValues(): ValueItem[] {
    const v = this.config?.values;
    return Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : [];
  }

  /** Právě vykreslené přepínače (Fotorámeček je ukazuje i přes celou obrazovku). */
  protected shownPresets?: PresetsOptions;

  /** Řádek Další hodnoty (sdílený díl parts/values.ts). */
  protected renderValueRow(): unknown {
    const c = this.config;
    const list = this.rowValues();
    if (!list.length || !this.shown("values") || c?.layout === "minimal") return nothing;
    return this.valuesView(list, c?.values_dividers === true, valuesWidth(c?.values_width), this.valuesSpread(), "", customRows(c?.values_width, c?.values_rows), c?.values_edges === true);
  }

  protected valuesView(list: ValueItem[], dividers: boolean, inline: boolean | "rows" | "fixed", spread: boolean, key = "", rows?: string | number[], edges = false): TemplateResult {
    const c = this.config;
    return renderValues(
      list.map((v) => {
        const r = valueOf(v, this.hass, c?.entity, (id) => this.valueStats(id));
        const act = (a: HaAction | undefined, dflt: () => void) => () => (a ? this.runAction(a, r.entity, r.name) : dflt());
        return {
          name: r.name,
          text: r.text,
          icon: v.hide_icon ? undefined : r.icon,
          hideName: v.show_name === false,
          ranim: v.animation_rules_off ? undefined : ruleStyle(pickRule(v.animation_rules, this.hass, r.entity, v.attribute && v.attribute !== "last_changed" && v.attribute !== "last_full" ? (v.attribute as ValueKind) : undefined)),
          onTap: act(v.tap_action, () => this.moreInfoOf(r.entity)),
          onHold: act(v.hold_action, () => this.moreInfoOf(r.entity)),
        };
      }),
      this.t("editor.values_title"),
      dividers,
      inline,
      spread,
      key,
      rows,
      edges,
    );
  }

  /** Hodnoty rozprostřené na šířku karty: krajní u okrajů, prostřední na střed (karta Graf, koment O197). */
  protected valuesSpread(): boolean {
    return false;
  }

  /** Statistiky za období (karta Senzor počítá z historie grafu); výchozí žádné. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected valueStats(_entity: string): ReturnType<StatsOf> {
    return undefined;
  }

  /** Podrobnosti libovolné entity (Další hodnoty). */
  /** Aktivní režim skupiny: odpovídající stav, při shodě víc režimů vyšší přednost, pak první. */
  protected modeActive(g: ModeGroup): number {
    let best = -1;
    let pr = -Infinity;
    (g.items ?? []).forEach((m, i) => {
      if (!m?.entity || m.state === undefined) return;
      const st = this.stateOf(m.entity)?.state;
      if (st === undefined || String(st).toLowerCase() !== String(m.state).toLowerCase()) return;
      const p = Number(m.priority) || 0;
      if (p > pr) { pr = p; best = i; }
    });
    return best;
  }

  protected async modeTap(g: ModeGroup, i: number): Promise<void> {
    const m = (g.items ?? [])[i];
    if (!m) return;
    const name = m.name ?? m.state ?? "";
    if (g.confirm && i !== this.modeActive(g)) {
      if (!(await this.confirm.ask(this.t("heat.mode_confirm", { name })))) return;
    }
    if (m.tap_action) return this.runAction(m.tap_action, m.entity, name);
    if (!m.entity || m.state === undefined) return;
    const dom = m.entity.split(".")[0];
    const id = { entity_id: m.entity };
    if (dom === "select" || dom === "input_select") return void this.callService(dom, "select_option", { ...id, option: m.state });
    if (["switch", "input_boolean", "light", "fan"].includes(dom)) return void this.callService("homeassistant", m.state === "off" ? "turn_off" : "turn_on", id);
    if (dom === "climate") {
      const hv = this.stateOf(m.entity)?.attributes?.hvac_modes;
      return void (Array.isArray(hv) && hv.includes(m.state) ? this.callService("climate", "set_hvac_mode", { ...id, hvac_mode: m.state }) : this.callService("climate", "set_preset_mode", { ...id, preset_mode: m.state }));
    }
    this.moreInfoOf(m.entity);
  }

  protected renderModeGroups(): TemplateResult | typeof nothing {
    const mg = this.config?.mode_groups;
    const groups = (Array.isArray(mg) ? mg : []).filter((g) => g && Array.isArray(g.items) && g.items.length);
    if (!groups.length) return nothing;
    return html`<div class="vmg" part="mode-groups">${groups.map((g) => {
      const act = this.modeActive(g);
      return renderModes({
        items: (g.items ?? []).map((m, i) => {
          const r = ruleStyle(pickRule(m.rules, this.hass, m.entity));
          return { id: String(i), label: m.name ?? m.state ?? "", icon: m.icon, show: m.show, iconSize: m.icon_size, textSize: m.text_size, color: m.color, cls: r.cls, style: r.style };
        }),
        active: act >= 0 ? String(act) : undefined,
        readonly: g.readonly === true,
        label: g.name ?? this.t("heat.modes"),
        lang: this.hass?.locale?.language ?? this.hass?.language,
        onSelect: (id) => void this.modeTap(g, Number(id)),
      });
    })}</div>`;
  }

  /**
   * Štítky, které karta přidá sama před nastavené (zamknutí rolet, Zaseknuto, otevřené okno; návrh 35).
   * Ukážou se i v malých podobách, kde jinak jen porucha.
   */
  protected extraChips(): StatusChip[] {
    const h = this.confirmHoursCfg();
    const id = this.config?.entity;
    const out: StatusChip[] = [];
    if (h?.chip && id && this.mainStatus() === "on" && inHours(h))
      out.push({ kind: "custom", entity: id, name: keepRange(this.t("confirm.chip_hours", { name: this.cardTitle(), from: h.from ?? "", to: h.to ?? "" })), icon: "mdi:clock-alert-outline", color: "var(--vi-status-warn, #ffb43a)", show: "always" });
    return [...out, ...this.deviceExtraChips()];
  }

  /** Štítky zařízení a dílů (návrh 40); karty s vlastními štítky (Rolety a odvozené) je přidají samy. */
  protected deviceExtraChips(): StatusChip[] {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const out: StatusChip[] = [];
    if (this.deviceChipsOn()) out.push(...deviceChips(this.hass, this.config?.entity, (this.config ?? {}) as DeviceChipsConfig, t));
    if (this.wearOn()) out.push(...consumablesChip(this.hass, lowConsumables(this.hass, this.wearList(), (this.config as ConsumablesConfig | undefined)?.consumables_low ?? 10), t));
    return out;
  }

  /** Logo za stavem v záhlaví (karta Televize). */
  protected headerStateLogo(): TemplateResult | undefined {
    return undefined;
  }

  /** Obrázek za obsahem celé karty (karta Televize: logo aplikace). */
  protected cardBackdrop(): TemplateResult | typeof nothing {
    return nothing;
  }

  /** Prvek v záhlaví před tlačítky (Přepínač: Ruční / Automatika). */
  protected headerExtra(): TemplateResult | typeof nothing {
    return nothing;
  }

  /** Potvrzení v čase od–do (Bazén ho řeší sám u zařízení, proto ho přepíše na undefined). */
  protected confirmHoursCfg(): ConfirmHoursConfig | undefined {
    const h = this.config?.confirm_hours;
    return h?.from && h?.to ? h : undefined;
  }

  /**
   * Potvrzení s časem od–do (návrh 37): mimo čas jako dřív (text = potvrdit, undefined = ne).
   * V čase se zapnutí (i spuštění, změna) potvrdí vždy, před text se dá upozornění.
   */
  /** Je teď čas potvrzení od–do pro tuto akci? (Rychlá cesta bez čekání, když se nepotvrzuje.) */
  protected inConfirmHours(turnOn: boolean): boolean {
    const h = this.confirmHoursCfg();
    return turnOn && !!h && inHours(h);
  }

  protected async confirmGate(text: string | undefined, turnOn: boolean, vars: { name: string }): Promise<boolean> {
    const h = this.confirmHoursCfg();
    const hours = this.inConfirmHours(turnOn);
    if (!hours) return text ? this.confirm.ask(text) : true;
    const hv = { from: h!.from ?? "", to: h!.to ?? "" };
    const warn = h!.text?.trim() ? h!.text.replace(/\{(from|to)\}/g, (_, k: "from" | "to") => hv[k]) : this.t("confirm.hours", hv);
    return this.confirm.ask(`${warn} ${text ?? this.t("confirm.turn_on", { name: vars.name })}`);
  }

  /** Stavové štítky (sdílený díl, 27. 11. 2026); pos = vynucená poloha, faultOnly = jen porucha. */
  protected statusChips(pos?: StatusPos, faultOnly = false): TemplateResult | typeof nothing {
    const extra = this.extraChips();
    let list = statusList(this.config as StatusConfig);
    const forecast = list.some(isForecastChip);
    if (forecast) list = this.rain.resolve(list, { hass: this.hass, locale: this.hass?.locale?.language ?? this.hass?.language ?? "en", t: (k, v) => this.t(k, v), suffix: this.rainSuffix() });
    const base = list.filter((x) => !faultOnly || !extra.length || x.kind === "fault");
    return renderStatusChips({
      host: this,
      config: extra.length || forecast ? { ...(this.config as StatusConfig), status: [...extra, ...base] } : (this.config as StatusConfig | undefined),
      hass: this.hass,
      t: (k) => this.t(k),
      pos,
      faultOnly: extra.length ? false : faultOnly,
      gest: (x, text) => {
        const tap = x.tap_action ? (x.tap_action.action === "none" ? undefined : () => this.runAction(x.tap_action!, x.entity, text)) : () => this.moreInfoOf(x.entity);
        const hold = x.hold_action && x.hold_action.action !== "none" ? () => this.runAction(x.hold_action!, x.entity, text) : undefined;
        const p = press(tap, hold);
        return { down: p.down, move: p.move, up: p.up, click: p.click, ctx: p.contextmenu, key: p.keydown };
      },
    });
  }

  /**
   * Štítky ve vlastních podobách karet (Jednoduchá, Minimalistická…): nahoře, nebo dole; vlevo / vpravo
   * i dole se tu ukážou nahoře. V Minimalistické jen porucha.
   */
  protected statusAt(where: "top" | "bottom", minimal = false): TemplateResult | typeof nothing {
    // Malé podoby mají štítky vždy nahoře (dole a po stranách na ně není místo).
    if (where !== "top") return nothing;
    return minimal ? this.statusChips("top", true) : this.statusChips("top");
  }

  protected moreInfoOf(entityId: string | undefined): void {
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  /** Inline styl karty (např. barva stavu podle barvy světla). */
  protected statusPosOf(): StatusPos {
    const p = (this.config as StatusConfig | undefined)?.status_pos;
    return p === "bottom" || p === "left" || p === "right" ? p : "top";
  }

  protected cardStyle(): string {
    return "";
  }

  /** Ikona záhlaví (např. podle dvou světel). */
  /** Obrázek místo ikony v záhlaví (Kamera: náhled snímku ve zjednodušené a minimalistické podobě). */
  /** Vlastní záhlaví místo ikony s názvem (Robot: podoba Velký obrázek); undefined = běžné záhlaví. */
  protected headerReplace(): unknown {
    const c = this.config;
    if (!this.pictureOn() || !isPicture(c)) return undefined;
    const status = this.mainStatus();
    const title = this.cardTitle();
    const g = this.gestures("icon", c?.entity, title, () => this.openMoreInfo());
    return renderPicture({
      title,
      icon: this.headerIcon(c?.icon || String(this.stateOf(c?.entity)?.attributes?.icon ?? "") || "mdi:image"),
      on: status === "on",
      image: this.headerImage(),
      size: c?.picture_size,
      showTitle: (c?.texts as { name?: unknown } | undefined)?.name === true,
      state: this.textShown("state") || status === "unavailable" || status === "missing" ? this.stateText(status === "missing" ? "unavailable" : status) : undefined,
      classic: this.tokenValue("icon-style") === "classic",
      still: this.tokenValue("icon-visible") === "off",
      tap: g.tap,
      hold: g.hold,
    });
  }

  /** Vrstvy přes obrázek v dlaždici (Obrázková karta). */
  protected headerOverlay(): unknown {
    return nothing;
  }

  protected headerImage(): string | undefined {
    return this.config?.image;
  }

  /** Podtitul v záhlaví (Počasí: datum u hodin). */
  protected headerSubtitle(text: string): string {
    return text;
  }

  /** Předpovědi pro štítky deště s entitou počasí (návrh 43). */
  private rain = new RainWatch(() => this.requestUpdate());

  /** Text za štítkem deště z předpovědi; null = neukázat (Zabezpečení: jen s otevřeným oknem). */
  protected rainSuffix(): string | null {
    return "";
  }

  protected headerIcon(icon: string): string {
    return icon;
  }

  /** Popisky konců kruhového ovladače. */
  protected dialEnds(): [string, string] {
    return [this.config?.dial_min_label ?? this.t("mode.min"), this.config?.dial_max_label ?? this.t("mode.max")];
  }

  /** Podrobnosti HA (volitelně jiné entity – kamera v mřížce, čidlo detekce). */
  protected openMoreInfo(entity?: string): void {
    this.dispatchEvent(
      new CustomEvent("hass-more-info", {
        detail: { entityId: entity ?? this.config?.entity },
        bubbles: true,
        composed: true,
      }),
    );
  }

  protected cardTitle(): string {
    const id = this.config?.entity;
    return (
      this.config?.name ||
      (id ? entityName(this.stateOf(id), id) : this.t("mode.name"))
    );
  }

  protected stateText(s: EntityStatus): string {
    const text = s === "on" ? this.t("card.on") : s === "off" ? this.t("card.off") : this.t("card.unavailable");
    // Vlastní text stavu jen u dostupné entity; nedostupnost se ukáže vždy.
    const own = this.config?.state_text;
    return own && (s === "on" || s === "off") ? own.replace(/\{state\}/g, text) : text;
  }

  /** Texty karty pro písmo (Vzhled → Písmo); karta Tlačítko má jen název a stav. */
  protected textSpecs(): TextSpec[] {
    return this.config ? modeTextSpecs(this.config) : [];
  }

  protected textEntries() {
    const c = this.config;
    if (!c) return [];
    const fonts = c.fonts ?? {};
    const out: { selector: string; style: TextStyle | undefined; svg?: boolean }[] = this.textSpecs().map((s) => ({ selector: s.selector, style: fonts[s.id], svg: s.svg }));
    for (const l of cardLabels(c.captions)) if (l.font) out.push({ selector: `.plabel[data-l="${l.id}"]`, style: l.font, svg: false });
    // Písmo dalších hodnot (název a hodnota), podle pořadí.
    (Array.isArray(c.values) ? c.values : []).forEach((v, i) => {
      if (!v?.fonts) return;
      out.push({ selector: `.vals .val[data-v="${i}"] .vn`, style: v.fonts.name, svg: false });
      out.push({ selector: `.vals .val[data-v="${i}"] .vv`, style: v.fonts.value, svg: false });
    });
    // Písmo jednotlivých předvoleb (název a hodnota), podle pořadí v seznamu.
    const presets = Array.isArray(c.presets) ? c.presets : [];
    presets.forEach((p, i) => {
      const f = (p as { fonts?: { name?: TextStyle; value?: TextStyle } }).fonts;
      if (!f) return;
      out.push({ selector: `.presets .preset[data-i="${i}"] .pn`, style: f.name, svg: false });
      out.push({ selector: `.presets .preset[data-i="${i}"] .v`, style: f.value, svg: false });
    });
    for (const b of cardBlocks(c.blocks))
      blockItems(b).forEach((p, i) => {
        if (!p.fonts) return;
        const [item, name, value] = b.kind === "values" ? [`.vals .val[data-v="${b.id}-${i}"]`, ".vn", ".vv"] : [`.presets .preset[data-i="${b.id}-${i}"]`, ".pn", ".v"];
        out.push({ selector: `${item} ${name}`, style: p.fonts.name, svg: false });
        out.push({ selector: `${item} ${value}`, style: p.fonts.value, svg: false });
      });
    return out;
  }

  /** Nižší minimalistická podoba s přepínačem (Světlo vždy, komenty O1–O3; ostatní volbou minimal.height, návrh 48). */
  protected minimalTight(): boolean {
    return this.config?.minimal?.height === "low";
  }

  /** Vypínač v nízké minimalistické podobě (Rolety a vrata ho nemají). */
  protected minimalPower(): boolean {
    return this.shown("power_button");
  }

  /** Posuvníky minimalistické podoby místo jednoho (Světlo: každá část svítidla svůj); undefined = jeden. */
  protected minimalSliders(): TemplateResult | undefined {
    return undefined;
  }

  /** Výchozí ťuknutí na plochu minimalistické karty (Světlo: okno s celým ovládáním). */
  protected minimalCardTap(): (() => void) | undefined {
    return undefined;
  }

  /** Je text karty zobrazený (Obsah → přepínače u textů)? */
  protected textShown(key: keyof NonNullable<ModeCardConfig["texts"]>): boolean {
    return this.config?.texts?.[key] !== false;
  }

  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    return this.config?.elements?.[key] !== false;
  }

  /** Po nastavení hodnoty posuvníku předvolbou (Rolety: lamely po dojetí). Ostatní karty nic. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected presetApplied(_r: ResolvedItem): void {}

  /** Další volby hlavního posuvníku (Rolety: výplň jako roleta, svislý dolů). Ostatní karty žádné. */
  protected sliderExtra(): Partial<SliderOptions> {
    return {};
  }

  /** Vlastní text hodnoty předvolby (Rolety: „0 · Lamely 50“); undefined = výchozí. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected presetText(_r: ResolvedItem): string | undefined {
    return undefined;
  }

  /** Předvolby se nerozsvěcují (Rolety: během jízdy, koment 380). */
  protected presetsPaused(): boolean {
    return false;
  }

  /** Předvolba, která svítí bez ohledu na hodnotu (Rolety: zvolená předvolba, dokud k ní roleta jede; koment 392). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected pinnedPreset(_resolved: ResolvedItem[]): number | undefined {
    return undefined;
  }

  /** Hodnota vypnuté minimalistické podoby (výchozí „Vyp.“; Rolety: „0 %“). */
  /** Hodnota minimalistické podoby bez ovladače (Počasí: teplota); jinak žádná. */
  protected minimalValue(): string | undefined {
    return undefined;
  }

  protected minimalOffText(): string {
    return this.t("card.off_short");
  }

  /** Úprava seznamu předvoleb před zobrazením (Audio: nejvýš „Kolik zdrojů ukázat“). Ostatní karty beze změny. */
  protected limitPresets(items: ActionItem[]): ActionItem[] {
    return items;
  }

  /** Předvolby jako akce: vlastní seznam, nebo výchozí tři hodnoty posuvníku. */
  private resolvedPresets(
    sliderNum: Num | undefined,
    dialNum: Num | undefined,
  ): ResolvedItem[] {
    const c = this.config!;
    if (c.presets === false || !this.shown("presets")) return [];
    const raw: ActionItem[] = this.limitPresets(Array.isArray(c.presets) ? (c.presets as ActionItem[]) : this.defaultPresets(sliderNum));
    return raw
      .filter((p) => p && typeof p === "object")
      .map((p) => {
        // Typ předvolby určí, ke které entitě patří: posuvník, kruhový ovladač, vlastní entita
        // (bez vybrané entity nic nedělá) nebo stav.
        const kind = itemKind(p, c.slider_entity, c.dial_entity);
        const r = resolveItem(
          p,
          this.hass,
          kind === "slider"
            ? c.slider_entity
            : kind === "dial" || kind === "light"
              ? c.dial_entity
              : undefined,
        );
        // Posuvník a ovladač mohou mít stejnou entitu (jas a teplota barvy jednoho světla), proto
        // se předvolba přiřadí podle typu, ne podle entity (22. 11. 2026).
        if (kind === "slider" || kind === "dial") r.target = kind;
        // Hodnota se zaokrouhlí na krok entity posuvníku nebo ovladače.
        const n =
          r.target === "slider"
            ? sliderNum
            : r.target === "dial"
              ? dialNum
              : r.entity === c.slider_entity
                ? sliderNum
                : r.entity === c.dial_entity
                  ? dialNum
                  : undefined;
        if (r.action === "set_value" && n && r.value !== undefined)
          r.value = snap(+r.value, n.min, n.max, n.step);
        return r;
      });
  }

  /** Předvolba pro sdílený díl (parts/presets.ts); on = svítí, i když není vybraná. */
  private presetView(r: ResolvedItem, on: boolean, classic: boolean): PresetItem {
    return {
      name: r.name,
      value: r.value ?? 0,
      valueText:
        r.text ??
        this.presetText(r) ??
        (domainOf(r.entity) === "update" && r.display === "state"
          ? updateText(this.stateOf(r.entity), (k, v) => this.t(k, v), this.hass?.locale?.language ?? this.hass?.language)
          : r.display === "state"
          ? stateText(this.stateOf(r.entity), this.hass, r.decimals)
          : r.display === "value" && r.value !== undefined
            ? String(r.value)
            : ""),
      icon: hideIcon(r) ? undefined : r.display === "icon" ? r.icon : undefined,
      lead: hideIcon(r) ? undefined : r.leadIcon,
      iconSize: iconSizeOf(r),
      tone: domainOf(r.entity) === "update" && r.display === "state" ? updateTone(this.stateOf(r.entity)) : undefined,
      on,
      off: r.blocked,
      still: r.animation === "none",
      classic,
      // Ikona barvou textu u všech karet (O237, O266); jen bez pozadí vybrané položky je její barva jediné, čím se zapnutá liší.
      plain: this.hlClass() !== "nohl",
      ...this.look(r),
      ...this.presetRunLook(r, hideIcon(r) ? undefined : r.display === "icon" ? r.icon : undefined),
      onHold:
        r.hold && r.hold.action !== "none"
          ? () => this.runAction(r.hold!, r.entity, r.name)
          : undefined,
    };
  }

  /** Další blok předvoleb nebo hodnot (koment O203); malé podoby ukazují jen to, co dosud. */
  protected renderBlock(b: CardBlock): unknown {
    const c = this.config!;
    if (c.layout === "minimal" || b.show === false || !blockItems(b).length) return nothing;
    if (b.kind === "values") return this.valuesView(blockItems<ValueItem>(b), b.dividers === true, valuesWidth(b.width), false, `${b.id}-`, customRows(b.width, b.rows), b.edges === true);
    if (c.layout === "compact") return nothing;
    const list = blockItems<ActionItem>(b).map((p) => resolveItem(p, this.hass, undefined));
    const one = (r: ResolvedItem) => r.action === "set_value" || r.action === "select_option";
    const active = this.presetsPaused() ? -1 : list.findIndex((r) => one(r) && this.itemActive(r));
    const classic = this.tokenValue("icon-style") === "classic";
    return renderPresets({
      items: list.map((r, i) => this.presetView(r, i !== active && this.itemActive(r), classic)),
      activeIndex: active,
      label: this.t("mode.presets"),
      disabled: ["unavailable", "missing"].includes(this.mainStatus()),
      inline: b.layout !== "rows",
      width: b.width === "fill" || b.width === "fixed" ? b.width : undefined,
      rows: customRows(b.width, b.rows),
      key: `${b.id}-`,
      onSelect: (_p, i) => void this.runPreset(list[i]),
    });
  }

  /** Bloky karet s vlastním vykreslením (Graf, Senzor, Entity, Scény); only = jen jeden blok. */
  protected blockRows(only?: string): unknown {
    const list = cardBlocks(this.config?.blocks).filter((b) => !only || blockPart(b) === only);
    return list.map((b) => {
      const tpl = this.renderBlock(b);
      return tpl === nothing ? nothing : html`<div class="controls blk">${tpl}</div>`;
    });
  }

  /** Otázka před provedením a chyba akce u karet, které je jinak neukazují (Graf a Senzor s bloky). */
  protected blockError(): unknown {
    const err = this.serviceError && cardBlocks(this.config?.blocks).length ? html`<div class="err" part="error" role="alert">${this.serviceError}</div>` : nothing;
    return html`${err}${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}`;
  }

  /** Vlastní provedení předvolby (Domácí baterie: ruční nabíjení hlídané Vi); undefined = běžná akce. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected presetOverride(_r: ResolvedItem): Promise<void> | undefined {
    return undefined;
  }

  /** Výchozí předvolby pro editor karty (koment O202): to, co karta ukazuje bez vlastního seznamu. */
  editorPresets(): ActionItem[] {
    return this.config ? this.defaultPresets(this.num(this.config.slider_entity, "slider")) : [];
  }

  /** Klepnutí na předvolbu: hodnota posuvníku, nebo akce entity (zapnout, scéna, skript…). */
  protected async runPreset(r: ResolvedItem | undefined): Promise<void> {
    if (!r || r.blocked) return;
    // Vlastní ťuknutí (tap_action) nahradí akci předvolby; „Žádná akce“ nic neudělá.
    if (r.tap) {
      if (r.tap.action !== "none") this.runAction(r.tap, r.entity, r.name);
      return;
    }
    const c = this.config!;
    // Aktualizace: není co instalovat, už běží, nebo to integrace neumí = podrobnosti entity; jinak se vždy zeptá.
    if (r.action === "install" && !canInstall(this.stateOf(r.entity))) r = { ...r, action: "more_info" };
    // Potvrzení předvolby (zapnutí, vypnutí nebo jiná změna), jako u hlavního vypínače.
    const key = confirmKey(r.action, this.stateOf(r.entity));
    const text = key
      ? confirmText(
          r.action === "install" ? { change: this.t("update.ask") } : r.confirm,
          key,
          {
            turn_on: this.t("confirm.turn_on"),
            turn_off: this.t("confirm.turn_off"),
            change: this.t("confirm.change"),
          },
          {
            name: r.name || entityName(this.stateOf(r.entity), r.entity ?? ""),
            action: this.t(`action.${r.action}`).toLowerCase(),
            state: "",
          },
        )
      : undefined;
    if ((text || this.inConfirmHours(key !== "turn_off")) && !(await this.confirmGate(text, key !== "turn_off", { name: r.name || entityName(this.stateOf(r.entity), r.entity ?? "") }))) return;
    const own = this.presetOverride(r);
    if (own) return own;
    this.rememberPreset(r);
    if (
      r.action === "set_value" &&
      r.target === "dial" &&
      r.value !== undefined
    ) {
      await this.setNumber(c.dial_entity, "dial", r.value);
      return;
    }
    if (
      r.action === "set_value" &&
      (r.target === "slider" || r.entity === c.slider_entity) &&
      r.value !== undefined
    ) {
      await this.setNumber(c.slider_entity, "slider", r.value);
      this.presetApplied(r);
      return;
    }
    if (
      r.action === "set_value" &&
      r.entity &&
      r.entity === c.dial_entity &&
      r.value !== undefined
    ) {
      await this.setNumber(c.dial_entity, "dial", r.value);
      return;
    }
    if (r.action === "more_info") {
      // Předvolba se stavem (např. teplota): klepnutí otevře podrobnosti entity v HA.
      if (r.entity)
        this.dispatchEvent(
          new CustomEvent("hass-more-info", {
            detail: { entityId: r.entity },
            bubbles: true,
            composed: true,
          }),
        );
      return;
    }
    const svc = serviceFor(r);
    if (!svc) return;
    const ok = await this.callService(svc[0], svc[1], svc[2]);
    if (this.presetRunLike(r)) this.presetFb.set(r.entity!, ok ? "ok" : "err", 2400);
  }

  private presetFb = new RunFeedback(this);
  /** Svislé posuvníky, které vyplní výšku (komenty 417, 418). */
  protected readonly vFit = new VFitController(this);
  private pWheel = new WheelController(this);

  /** Předvolby jako kolotoč (sdílený díl Scén a Entit): prostřední velká, boční menší; ťuknutí na boční ji otočí doprostřed. */
  protected renderPresetWheel(items: PresetItem[], activeIndex: number, disabled: boolean, onSelect: (i: number) => void): TemplateResult {
    const key = "presets";
    this.pWheel.ensure(key, activeIndex);
    this.pWheel.home(key, activeIndex);
    const h = this.pWheel.handlers(key);
    return html`<div class="pwheel-panel" part="presets">
      <div
        class="vwheel pwheel"
        data-wkey=${key}
        role="radiogroup"
        aria-label=${this.t("mode.presets")}
        @pointerdown=${h.pointerdown}
        @pointermove=${h.pointermove}
        @pointerup=${h.pointerup}
        @pointercancel=${h.pointerup}
        @wheel=${h.wheel}
        @keydown=${h.keydown}
      >
        ${items.map(
          (p, i) => html`<button
            type="button"
            class="preset wchip ${i === activeIndex ? "active" : ""} ${p.on ? "on" : ""} ${p.ranim?.cls ?? ""}"
            style=${p.ranim?.style ?? ""}
            part="preset"
            role="radio"
            aria-checked=${i === activeIndex ? "true" : "false"}
            ?disabled=${disabled || p.off}
            @click=${(e: Event) => {
              const n = (e.currentTarget as HTMLElement).parentElement?.children.length ?? 0;
              if (this.pWheel.tap(key, i, n, this.config?.side_tap === "rotate")) onSelect(i);
            }}
          >
            ${p.icon ? html`<vi-icon class="pi" .icon=${p.icon} .on=${p.on ?? false} .still=${p.still ?? false} .classic=${p.classic ?? false}></vi-icon>` : nothing}<span class="pn">${p.name}</span>
          </button>`,
        )}
      </div>
    </div>`;
  }

  /** Ikona a třída odezvy předvolby (✓ po spuštění, běžící skript pulzuje). */
  private presetRunLook(r: ResolvedItem, icon: string | undefined): { icon?: string; ranim: { cls: string; style: string } } {
    const ranim = ruleStyle(pickRule(r.rules, this.hass, r.entity, r.target ? (this.kindOf(r.target) ?? "auto") : undefined));
    if (!this.presetRunLike(r)) return { icon, ranim };
    const flash = this.presetFb.get(r.entity!);
    const running = scriptRunning(this.hass, r.entity);
    const cls = `${ranim.cls} ${running ? "rf-run" : ""} ${flash ? `rf-${flash}` : ""}`.trim();
    return { icon: icon ? runIcon(icon, flash, running, false) : icon, ranim: { cls, style: ranim.style } };
  }

  /** Předvolba spouští scénu, skript, automatizaci nebo tlačítko a odezva je zapnutá. */
  private presetRunLike(r: Pick<ResolvedItem, "entity">): boolean {
    const d = r.entity?.split(".")[0] ?? "";
    return this.config?.preset_feedback === true && ["scene", "script", "automation", "button", "input_button"].includes(d);
  }

  /**
   * Části karty pod záhlavím v pořadí z konfigurace (order, editor Rozložení – přetahováním).
   * Kruhový ovladač a předvolby vedle sebe tvoří „tělo“; svislé posuvníky a tělo jsou v jedné řadě,
   * vodorovné posuvníky jsou samostatné řádky (22. 11. 2026).
   */
  private renderParts(o: {
    compact: boolean;
    dialSlider: boolean;
    roundDial: boolean;
    showDial: boolean;
    vSlider: boolean;
    vDial: boolean;
    dialTpl: unknown;
    presetsTpl: unknown;
    hasPresets: boolean;
    hasSlider: boolean;
    dialSliderTpl: (vertical: boolean) => TemplateResult;
    mainSlider: (vertical: boolean) => TemplateResult;
  }): TemplateResult {
    const defs = this.sectionDefaults(o.dialSlider && !o.compact, o.vDial);
    const labels = cardLabels(this.config?.captions);
    const blocks = new Map(cardBlocks(this.config?.blocks).map((b) => [blockPart(b), this.renderBlock(b)] as const));
    const order = partOrder(this.config?.order, [...defs, ...(this.wearOn() && !defs.includes("wear") ? (["wear"] as CardSection[]) : []), ...labels.map(labelPart), ...blocks.keys()]).filter((p) =>
      p.startsWith("label:") ? true : blocks.has(p) ? blocks.get(p) !== nothing : p === "dial" ? o.showDial : p === "presets" ? o.hasPresets : p === "slider" ? o.hasSlider : this.extraPart(p) !== nothing,
    );
    const anyV = o.vSlider || o.vDial;
    const groupable = (p: CardSection) => (p === "dial" && o.roundDial) || p === "presets";
    const vertical = (p: CardSection) => (p === "dial" && !o.roundDial && o.vDial) || (p === "slider" && o.vSlider);
    const body = (ps: CardSection[]) =>
      html`<div class="body controls ${ps.length === 2 ? "" : "single"}" part="body">${ps.map((p) => (p === "dial" ? o.dialTpl : o.presetsTpl))}</div>`;
    const label = (p: CardSection) => {
      const l = labels.find((x) => labelPart(x) === p);
      return html`<div class="plabel" part="label" data-l=${l?.id ?? ""}>${l?.text || this.t("editor.label_item")}</div>`;
    };
    const row = (p: CardSection) =>
      p.startsWith("label:") ? label(p) : p === "dial" || p === "slider"
        ? html`<div class="controls">${p === "slider" ? this.sliderHeader() : nothing}${p === "dial" ? o.dialSliderTpl(false) : (this.sliderReplace() ?? o.mainSlider(false))}</div>`
        : html`<div class="controls ${blocks.has(p) ? "blk" : ""}">${blocks.has(p) ? blocks.get(p) : this.extraPart(p)}</div>`;
    // Úseky: tělo (ovladač + předvolby), řada se svislými posuvníky, nebo vodorovný posuvník.
    type Seg = { kind: "body" | "v" | "row"; parts: CardSection[] };
    const segs: Seg[] = [];
    for (const p of order) {
      const last = segs[segs.length - 1];
      if (anyV && (vertical(p) || groupable(p))) {
        const v = segs.find((x) => x.kind === "v");
        if (v) v.parts.push(p);
        else segs.push({ kind: "v", parts: [p] });
      } else if (groupable(p)) {
        if (last?.kind === "body") last.parts.push(p);
        else segs.push({ kind: "body", parts: [p] });
      } else segs.push({ kind: "row", parts: [p] });
    }
    return html`${segs.map((g) => {
      if (g.kind === "body") return body(g.parts);
      if (g.kind === "row") return row(g.parts[0]);
      // Svislá řada: sousední části těla zůstanou spolu.
      const items: unknown[] = [];
      let pending: CardSection[] = [];
      const flush = () => {
        if (pending.length) items.push(body(pending));
        pending = [];
      };
      for (const p of g.parts) {
        if (groupable(p)) pending.push(p);
        else {
          flush();
          items.push(p === "dial" ? o.dialSliderTpl(true) : o.mainSlider(true));
        }
      }
      flush();
      return html`${g.parts.includes("slider") ? this.sliderHeader() : nothing}<div class=${o.compact ? "controls vrow" : "vlayout"}>${items}</div>`;
    })}`;
  }

  /**
   * Minimalistická podoba (22. 11. 2026): vlevo ikona, hned vedle posuvník (nebo prohozené);
   * název nad ikonou, hodnota nad posuvníkem. Ťuknutí na ikonu ve výchozím stavu zapne / vypne.
   */
  private renderMinimal(o: {
    on: boolean;
    unavailable: boolean;
    missing: string[];
    icon: string;
    title: string;
    main: ResolvedItem | undefined;
    mainOn: boolean;
    headLook: { light?: string; level: number };
    classic: boolean;
    dialNum: Num | undefined;
    sliderNum: Num | undefined;
    sliderValue: number;
    ticks: number[];
    nearest: string | undefined;
    sliderG: { tap?: () => void; hold?: () => void };
  }): TemplateResult {
    const c = this.config!;
    const m = c.minimal ?? {};
    const useDial = m.control ? m.control === "dial" && !!o.dialNum : !!o.dialNum && this.shown("dial");
    const num = useDial ? o.dialNum : o.sliderNum;
    const iconG = this.gestures("icon", c.entity, o.title, () => void this.togglePower());
    const valueG = this.gestures("value", useDial ? c.dial_entity : c.slider_entity, o.title, c.entity ? () => this.openMoreInfo() : undefined);
    const vp = press(valueG.tap, valueG.hold);
    const value = useDial ? (this.dialPreviewValue() ?? num?.value) : o.sliderValue;
    const parts = this.minimalSliders();
    const tight = this.minimalTight();
    const slider = parts ?? (!num
      ? nothing
      : useDial
        ? this.renderDialSlider(num, o.on, o.unavailable)
        : renderSlider({
            ...num,
            value: o.sliderValue,
            label: o.title,
            valueName: o.nearest,
            look: this.sliderLookFor("slider"),
            vars: this.sliderVars("slider"),
            gradient: valueGradient(c.slider_attribute),
            valueText: `${o.sliderValue}${num.unit ? ` ${num.unit}` : ""}`,
            ticks: o.ticks,
            active: o.on,
            disabled: o.unavailable,
            pending: this.isHolding("slider"),
            size: this.sizeOf(c.sizes?.slider, "size-slider"),
            ...this.sliderExtra(),
            vertical: false,
            live: this.liveDrag("slider"),
            onInput: (v) => {
              this.sliderPreview = v;
              this.requestUpdate();
            },
            onCommit: (v) => {
              this.sliderPreview = undefined;
              void this.setNumber(c.slider_entity, "slider", v);
            },
          }));
    // Ťuknutí a podržení plochy karty mimo ikonu, hodnotu, přepínač a posuvník (koment O13).
    const cardG = this.gestures("card", c.entity, o.title, this.minimalCardTap());
    const cardTaps = !!(cardG.tap || cardG.hold);
    const cp = press(cardG.tap, cardG.hold);
    const onCard = <E extends Event>(fn: (e: E) => void) => (e: E) => {
      if (!cardTaps) return;
      const own = (e.composedPath() as Element[]).find((x) => x === e.currentTarget || x.matches?.(".tile, .slider, .clickable, .btns, .err, dialog, button, input"));
      if (own === e.currentTarget) fn(e);
    };
    const powerG = this.gestures("power", c.entity, o.title, () => void this.togglePower());
    const pp = press(powerG.tap, powerG.hold);
    const swLook = switchLook((n) => this.tokenValue(n));
    const swFace = switchFace(swLook, o.on, { on: this.t("looks.sw_on"), off: this.t("looks.sw_off") });
    const swAnim = c.switch_rules_off ? undefined : ruleStyle(pickRule(c.switch_rules, this.hass, c.entity));
    // Skrytá hlavní ikona (token icon-visible): ťuknutí a podržení ikony přejde na název.
    // Se skrytým názvem ikona zůstane, jinak by karta neměla čím zapnout (21. 12. 2026).
    const noIcon = (this.tokenValue("icon-visible") === "off" || this.minimalOwnIcons()) && m.name !== false;
    const ip = press(iconG.tap, iconG.hold);
    const nameTaps = noIcon && !!(iconG.tap || iconG.hold);
    return html`<div
      class="card min ${tight ? "tight" : ""} ${tight && m.height === "low" && !this.minimalPower() ? "nosw" : ""} ${noIcon ? "noic" : ""} ${cardTaps ? "taps" : ""} ${o.on ? "on" : "off"} ${o.unavailable ? "unavailable" : ""} ${m.swap ? "swap" : ""}"
      part="card"
      style=${this.cardStyle() + this.selBgStyle()}
      @pointerdown=${onCard(cp.down)}
      @pointermove=${onCard(cp.move)}
      @pointerup=${onCard(cp.up)}
      @pointercancel=${onCard(cp.up)}
      @click=${onCard(cp.click)}
      @contextmenu=${onCard(cp.contextmenu)}
    >
      <div class="mtop">
        ${m.name !== false
          ? nameTaps
            ? html`<span
                class="mname clickable"
                part="title"
                role="button"
                tabindex="0"
                @pointerdown=${ip.down}
                @pointermove=${ip.move}
                @pointerup=${ip.up}
                @pointercancel=${ip.up}
                @click=${ip.click}
                @contextmenu=${ip.contextmenu}
                @keydown=${ip.keydown}
                >${o.title}</span
              >`
            : html`<span
                class="mname"
                part="title"
                role=${cardTaps ? "button" : nothing}
                tabindex=${cardTaps ? 0 : nothing}
                @keydown=${cardTaps ? cp.keydown : nothing}
                >${o.title}</span
              >`
          : html`<span></span>`}
        ${!parts && m.value !== false && (num || this.minimalValue() !== undefined)
          ? html`<span
              class="mval ${valueG.tap || valueG.hold ? "clickable" : ""}"
              part="value"
              role=${valueG.tap || valueG.hold ? "button" : nothing}
              tabindex=${valueG.tap || valueG.hold ? 0 : nothing}
              @pointerdown=${vp.down}
              @pointermove=${vp.move}
              @pointerup=${vp.up}
              @pointercancel=${vp.up}
              @click=${vp.click}
              @contextmenu=${vp.contextmenu}
              @keydown=${vp.keydown}
              ><span class="mvt">${!num ? this.minimalValue() : o.on ? `${value}${num.unit ? ` ${num.unit}` : ""}` : this.minimalOffText()}</span></span
            >`
          : nothing}
      </div>
      <div class="mrow">
        ${noIcon ? nothing : renderTile(
          {
            icon: o.main?.icon ?? o.icon,
            tileRanim: this.iconRanim(),
            tileOn: o.mainOn,
            tileAnimation: this.tileAnim(o.main),
            iconOn: o.mainOn,
            iconLight: o.headLook.light,
            iconLevel: o.headLook.level,
            classicIcons: o.classic,
            image: this.headerImage(),
            imageOverlay: this.headerOverlay(),
            title: o.title,
            stateText: "",
            buttons: [],
            infoLabel: this.t("tap.toggle"),
          },
          iconG.tap,
          iconG.hold,
        )}
        <div class="mslider controls ${parts ? "mparts" : ""}">${slider}</div>
      </div>
      ${tight && this.minimalPower()
        ? html`<div class="btns">
            <button
              type="button"
              class="rbtn power ${swFace ? "bev" : ""} ${switchWide(swLook) ? "wide" : ""} shape-${swLook.shape} ${switchClasses(swLook)} ${o.on ? "on" : ""} ${swAnim?.cls ?? ""}"
              style=${swAnim?.style ?? ""}
              part="button-power"
              aria-label=${this.t(o.on ? "card.turn_off" : "card.turn_on")}
              aria-pressed=${o.on ? "true" : "false"}
              ?disabled=${o.unavailable}
              @pointerdown=${pp.down}
              @pointermove=${pp.move}
              @pointerup=${pp.up}
              @pointercancel=${pp.up}
              @click=${pp.click}
              @contextmenu=${pp.contextmenu}
            >
              ${swFace ?? html`<vi-icon .icon=${"mdi:power"}></vi-icon>`}
            </button>
          </div>`
        : nothing}
      ${o.missing.length
        ? html`<div class="err" part="error" role="alert">${this.t("card.missing", { entity: o.missing.join(", ") })}</div>`
        : nothing}
      ${this.serviceError ? html`<div class="err" part="error" role="alert">${this.serviceError}</div>` : nothing}
      ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
    </div>`;
  }

  /** Náhled hodnoty ovladače během tažení posuvníku ovladače. */
  protected dialPreviewValue(): number | undefined {
    return this.dialPreview;
  }

  /** Zjednodušená podoba: hodnota kruhového ovladače jako posuvník. */
  private renderDialSlider(
    n: Num,
    on: boolean,
    unavailable: boolean,
    vertical = false,
  ): TemplateResult {
    const c = this.config!;
    const value = this.dialPreview ?? n.value;
    return renderSlider({
      ...n,
      value,
      id: "dial",
      label:
        c.dial_name ??
        this.dialNameDefault(),
      hideLabel: !this.textShown("dial_name"),
      valueText: `${value}${n.unit ? ` ${n.unit}` : ""}`,
      ticks: [],
      active: on,
      disabled: unavailable,
      pending: this.isHolding("dial"),
      size: this.sizeOf(c.sizes?.dial_slider, "size-slider"),
      look: this.sliderLookFor("dial_slider"),
      vars: this.sliderVars("dial_slider"),
      gradient: valueGradient(c.dial_attribute),
      vertical,
      live: this.liveDrag("dial"),
      onInput: (v) => {
        this.dialPreview = v;
        this.requestUpdate();
      },
      onCommit: (v) => {
        this.dialPreview = undefined;
        void this.setNumber(c.dial_entity, "dial", v);
      },
    });
  }

  /** Jas a barva světla ikony položky (probarvení: volba položky, jinak volba karty icon_tint). */
  protected look(r: Pick<ResolvedItem, "entity" | "tint">): {
    light?: string;
    level: number;
  } {
    const l = lightLook(
      this.stateOf(r.entity),
      r.tint ?? this.tokenValue("icon-tint") === "on",
    );
    return { light: l.color, level: l.level };
  }

  protected renderCard(): TemplateResult {
    const c = this.config!;
    const status = this.mainStatus();
    if (status === "none") return this.renderMessage(this.t("card.no_entity"));
    const on = status === "on";
    const unavailable = status === "unavailable" || status === "missing";
    // Stejná entita (karta, ovladač i posuvník – Rekuperace, Ventilátor) se v hlášce neopakuje.
    const missing = [...new Set([c.entity, c.dial_entity, c.slider_entity])].filter(
      (id): id is string => !!id && !this.hass?.states?.[id],
    );
    const stateObj = this.stateOf(c.entity);
    const icon = this.headerIcon(
      (status === "off" && c.icon_off) ||
      c.icon ||
      (typeof stateObj?.attributes?.icon === "string"
        ? stateObj.attributes.icon
        : "") ||
      (c.entity ? defaultsFor(c.entity).icon : "mdi:party-popper"));
    const subtitle = this.headerSubtitle(
      c.subtitle ?? (c.entity ? entityArea(this.hass, c.entity) : ""));

    const dialNum = this.num(c.dial_entity, "dial");
    const sliderNum = this.num(c.slider_entity, "slider");
    const sliderValue = this.sliderPreview ?? sliderNum?.value ?? 0;
    const step = sliderNum?.step ?? 1;
    // Předvolby: libovolné entity s akcí podle typu (core/entity-actions.ts). Položka bez entity
    // patří posuvníku (stará předvolba „název + hodnota“).
    const resolved = this.resolvedPresets(sliderNum, dialNum);
    // Ikony Vi (kreslené) jsou výchozí; token icon-style: classic vrátí klasické ikony.
    const classic = this.tokenValue("icon-style") === "classic";
    const forSlider = (r: ResolvedItem) =>
      r.action === "set_value" &&
      r.value !== undefined &&
      (r.target ? r.target === "slider" : r.entity === c.slider_entity);
    const sliderPresets = resolved.filter(forSlider) as (ResolvedItem & {
      value: number;
    })[];
    // Vybraná předvolba (bílé zvýraznění): u voleb, kde platí vždy jen jedna – hodnota posuvníku,
    // ovladače nebo jiné entity (jas 40, rychlost 50) a režim zařízení (Doma / ECO / Pryč).
    // Vypínače a světla, která můžou svítit naráz, zůstávají tučně se svítící ikonou (24. 11. 2026).
    const pin = this.pinnedPreset(resolved);
    const paused = pin !== undefined || this.presetsPaused();
    const activeIndex = pin !== undefined ? pin : paused ? -1 : resolved.findIndex((r) =>
      forSlider(r)
        ? // Během tažení posuvníku předvolby neproblikávají; rozsvítí se až po puštění (koment 410).
          this.sliderPreview === undefined && Math.abs((r.value as number) - sliderValue) < step / 2 + 1e-9
        : (r.action === "set_value" || r.action === "select_option") && this.itemActive(r),
    );
    const nearest = paused ? undefined : sliderPresets.reduce<
      { name: string; value: number } | undefined
    >(
      (best, p) =>
        !best ||
        Math.abs(p.value - sliderValue) < Math.abs(best.value - sliderValue)
          ? p
          : best,
      undefined,
    );
    const items: PresetItem[] = resolved.map((r, i) => this.presetView(r, i !== activeIndex && !forSlider(r) && this.itemActive(r), classic));
    // Ťuknutí a podržení částí karty (Chování → Ťuknutí a podržení).
    const title = this.cardTitle();
    const info = c.entity ? () => this.openMoreInfo() : undefined;
    const iconG = this.gestures("icon", c.entity, title, info);
    const nameG = this.gestures("name", c.entity, title, info);
    const moreG = this.gestures("more", c.entity, title, () =>
      this.openMoreInfo(),
    );
    const powerG = this.gestures(
      "power",
      c.entity,
      title,
      () => void this.togglePower(),
    );
    const dialName =
      c.dial_name ??
      this.dialNameDefault();
    const dialG = this.gestures("dial", c.dial_entity, dialName);
    const sliderG = this.gestures(
      "slider",
      c.slider_entity,
      c.slider_name ??
        this.sliderNameDefault(),
    );
    const presets = sliderPresets;
    // Hlavní ikona karty: první předvolba s main_icon (ikona, stav a animace podle její entity).
    const main = resolved.find((r) => r.mainIcon);
    const mainOn = main
      ? isItemActive(main, this.stateOf(main.entity)) ||
        this.statusOf(main.entity) === "on"
      : on;
    const headLook = this.look(main ?? { entity: c.entity });
    if (c.layout === "minimal")
      return this.renderMinimal({ on, unavailable, missing, icon, title, main, mainOn, headLook, classic, dialNum, sliderNum, sliderValue, ticks: sliderPresets.map((p) => p.value), nearest: nearest?.name, sliderG });
    const compact = c.layout === "compact";
    const showDial = !!dialNum && this.shown("dial");
    // Zjednodušená podoba: předvolby se nevykreslí (zůstanou jen jako tečky a název na posuvníku).
    const panelItems = compact ? [] : items;

    // Svislé posuvníky: hlavní posuvník vedle těla karty, v jednoduché podobě v řadě.
    const vSlider = !!(sliderNum && this.shown("slider") && c.vertical?.slider);
    // Kruhový ovladač jako klasický posuvník: v jednoduché podobě vždy, jinak volba dial_type.
    const dialSlider = compact || c.dial_type === "slider";
    const roundDial = showDial && !dialSlider;
    const vDial = dialSlider && showDial && c.vertical?.dial_slider === true;
    const mainSlider = (vertical: boolean) =>
      renderSlider({
        ...sliderNum!,
        id: "main",
        value: sliderValue,
        label:
          c.slider_name ??
          this.sliderNameDefault(),
        valueName: nearest?.name,
        hideLabel: !this.textShown("slider_name"),
        hideValue: !this.textShown("slider_value"),
        hideValueName: !this.textShown("slider_preset"),
        look: this.sliderLookFor("slider"),
        vars: this.sliderVars("slider"),
        gradient: valueGradient(c.slider_attribute),
        onLabelTap: sliderG.tap,
        onLabelHold: sliderG.hold,
        valueText: `${sliderValue}${sliderNum?.unit ? ` ${sliderNum.unit}` : ""}`,
        ticks: presets.map((p) => p.value),
        active: on,
        disabled: unavailable,
        pending: this.isHolding("slider"),
        size: this.sizeOf(c.sizes?.slider, "size-slider"),
        ...this.sliderExtra(),
        vertical,
        live: this.liveDrag("slider"),
        onInput: (v) => {
          this.sliderPreview = v;
          this.requestUpdate();
        },
        onCommit: (v) => {
          this.sliderPreview = undefined;
          void this.setNumber(c.slider_entity, "slider", v);
        },
      });
    const below = this.dialBelow();
    const dialOne = () =>
      renderDial(
              {
                ...dialNum!,
                active: on,
                offText: this.t("card.off_short"),
                caption: this.textShown("dial_name")
                  ? (c.dial_name ?? this.dialNameDefault())
                  : "",
                label:
                  c.dial_name ??
                  this.dialNameDefault(),
                minLabel: this.dialEnds()[0],
                maxLabel: this.dialEnds()[1],
                minIcon: "mdi:brightness-5",
                maxIcon: "mdi:brightness-7",
                disabled: unavailable,
                pending: this.isHolding("dial"),
                stroke: this.sizeOf(c.sizes?.dial, "size-dial-stroke"),
                look: this.dialLookFor(c.dial_attribute),
                onCenterTap: dialG.tap,
                onCenterHold: dialG.hold,
                ...this.dialExtra(),
              },
              this.dial,
            );
    const dialTpl = roundDial ? (below === nothing ? dialOne() : html`<div class="dcol">${dialOne()}${below}</div>`) : nothing;
    const presetsTpl = panelItems.length
          ? c.presets_layout === "wheel"
            ? this.renderPresetWheel(panelItems, activeIndex, unavailable, (i) => void this.runPreset(resolved[i]))
            : renderPresets((this.shownPresets = {
              items: panelItems,
              activeIndex,
              label: this.t("mode.presets"),
              disabled: unavailable,
              inline: c.presets_layout === "inline",
              width: c.presets_width === "fill" || c.presets_width === "fixed" ? c.presets_width : undefined,
              rows: customRows(c.presets_width, c.presets_rows),
              onSelect: (_p, i) => void this.runPreset(resolved[i]),
            }))
          : nothing;
    return html`
      <div
        class="card ${on ? "on" : "off"} ${unavailable ? "unavailable" : ""} ${compact ? "compact" : ""} ${this.hlClass()}"
        part="card"
        style=${this.cardStyle() + this.selBgStyle()}
      >
        ${this.cardBackdrop()}${this.headerReplace() ?? renderHeader({
          icon: main?.icon ?? icon,
          tileRanim: this.iconRanim(),
          tileOn: mainOn,
          tileAnimation: this.tileAnim(main),
          iconOn: mainOn,
          // Ikona svítí podle jasu a barvy své entity: hlavní předvolby, jinak entity karty.
          iconLight: headLook.light,
          iconLevel: headLook.level,
          classicIcons: classic,
          hideIcon: this.tokenValue("icon-visible") === "off",
          image: this.headerImage(),
          imageOverlay: this.headerOverlay(),
          title: this.cardTitle(),
          hideTitle: !this.textShown("name"),
          stateText: this.stateText(
            status === "missing" ? "unavailable" : status,
          ),
          // Nedostupnost se ukáže i se skrytým stavem.
          hideState: !this.textShown("state") && (status === "on" || status === "off"),
          subtitle: this.textShown("subtitle") ? subtitle : undefined,
          onIconTap: iconG.tap,
          onIconHold: iconG.hold,
          onTitleTap: nameG.tap,
          onTitleHold: nameG.hold,
          infoLabel: this.t("card.more"),
          beforeButtons: this.headerExtra(),
          stateLogo: this.headerStateLogo(),
          buttons: [
            {
              id: "more",
              icon: "mdi:dots-horizontal",
              label: this.t("card.more"),
              // Jen to, co je potřeba: ⋯ je ve výchozím stavu skryté, podrobnosti otevře klepnutí na ikonu nebo název.
              hidden: this.config?.elements?.more_button !== true,
              onClick: () => moreG.tap?.(),
              onHold: moreG.hold,
            },
            {
              id: "power",
              icon: "mdi:power",
              label: on ? this.t("card.turn_off") : this.t("card.turn_on"),
              pressed: on,
              look: switchLook((n) => this.tokenValue(n)),
              texts: { on: this.t("looks.sw_on"), off: this.t("looks.sw_off") },
              ranim: c.switch_rules_off ? undefined : ruleStyle(pickRule(c.switch_rules, this.hass, c.entity)),
              hidden: !this.shown("power_button"),
              disabled: unavailable,
              onClick: () => powerG.tap?.(),
              onHold: powerG.hold,
            },
          ],
        })}
        ${this.statusPosOf() === "top" ? this.statusChips("top") : nothing}
        ${this.bodyHeader()}
        ${wrapStatusSide(this.statusPosOf() === "left" || this.statusPosOf() === "right" ? this.statusChips() : nothing, this.statusPosOf(), this.renderParts({ compact, dialSlider, roundDial, showDial, vSlider, vDial, dialTpl, presetsTpl, hasPresets: panelItems.length > 0, hasSlider: !!sliderNum && this.shown("slider"), dialSliderTpl: (v: boolean) => this.renderDialSlider(dialNum!, on, unavailable, v), mainSlider }))}
        ${this.renderModeGroups()}
        ${this.renderModeUndo()}
        ${this.statusPosOf() === "bottom" ? this.statusChips("bottom") : nothing}
        ${
          missing.length
            ? html`<div class="err" part="error" role="alert">
                ${this.t("card.missing", { entity: missing.join(", ") })}
              </div>`
            : nothing
        }
        ${this.serviceError ? html`<div class="err" part="error" role="alert">${this.serviceError}</div>` : nothing}
        ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
      </div>
    `;
  }

  static styles = [
    cardBaseStyles,
    partsStyles,
    graphStyles,
    undoStyles,
    consumableStyles,
    pictureStyles,
    css`
      /* Vlastní popisek mezi částmi karty (koment O147): blíž k části pod ním. */
      .plabel {
        margin: ${tv("space-section")} 0 calc(${tv("space-gap-small")} - ${tv("space-section")});
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
        overflow-wrap: anywhere;
      }
      /* Mini graf (Přepínač, Režim; vzhled grafu Termostatu a Senzoru). */
      /* Kolotoč předvoleb: panel a pás v partsWheelStyles (parts/parts-styles.ts). */
      .pwheel .preset {
        width: auto;
        justify-content: center;
        gap: ${tv("space-gap-small")};
        min-height: ${tv("size-touch")};
      }
      .pwheel .pn {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .card:not(.nohl) .pwheel .preset.active {
        background: var(--vi-color-selected, ${tv("color-light")});
      }
      .mgraph {
        position: relative;
        height: ${tv("graph-height")};
      }
      .mgraph.own {
        display: flex;
        flex-direction: column;
      }
      /* Horní popisek osy Y přesahuje nad graf: místo, ať se nedotýká bloku nad ním (koment O243). */
      .mgraph.own.has-y {
        margin-top: calc(${tv("graph-axis-size")} * 1.2);
        margin-bottom: calc(${tv("graph-axis-size")} * 1.8);
      }
      /* Nejnižší popisek celý pod grafem, ať se nedotýká čáry (koment O245). */
      .mgraph.own.has-y .ylab:first-of-type {
        transform: translateY(45%);
      }
      /* Osa času je pod grafem, ne na jeho úkor. */
      .mgraph.own.has-x {
        height: calc(${tv("graph-height")} + ${tv("graph-axis-size")} * 2.4);
      }
      /* S osou času je popisek mezi grafem a časy. */
      .mgraph.own.has-y.has-x {
        height: calc(${tv("graph-height")} + ${tv("graph-axis-size")} * 3.6);
        margin-bottom: 0;
      }
      .mgraph.own.has-y.has-x .xaxis {
        padding-top: calc(${tv("graph-axis-size")} * 1.4);
      }
    `,
  ];
}
