// Karta Světlo (vi-light-card): jas na kruhovém ovladači, teplota barvy nebo barva na posuvníku,
// předvolby, barva stavu podle světla. Staví na kartě Režim a jejích sdílených dílech (22. 11. 2026,
// průzkum docs/vyzkum/svetlo.md, předloha „Reference 2“ v DESIGN.md).
// Navíc: Bílá | Barva, čip „Doporučeno teď“, minimum jasu, přechod, skrytí ovládání při vypnutí
// a dvě světla v jedné kartě (např. Hue Resonate: horní a dolní) s výběrem Horní | Dolní | Obě.
import { LIGHT_MS } from "../parts/live";
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViModeCard, type CardPart, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import { POPUP_ACTION, type HaAction } from "../core/actions";
import { openPopup } from "../parts/popup";
import { press } from "../parts/press";
import { renderPresets } from "../parts/presets";
import { renderSlider } from "../parts/slider";
import { lightHs, renderColorWheel, wheelButton } from "../parts/color-wheel";
import { closeFloat, floatSupported, renderFloat, toggleFloat } from "../parts/floating";
import type { ActionItem } from "../core/entity-actions";
import type { TextStyle } from "../core/text-styles";
import { pickRule, ruleStyle, type AnimRule } from "../core/anim-rules";
import type { HomeAssistant } from "../core/types";
import { kindsFor, type ValueKind } from "../core/value-source";
import { lightLook } from "../core/light-look";
import { entityName } from "../core/entity-filter";
import { viIconFor } from "../icons/catalog";
import { cssVar, TOKEN_DEFAULTS, tv } from "../tokens/tokens";
import { withPower } from "./vi-switch-card";
import type { EntityStatus } from "../core/card-base";

export const LIGHT_CARD_TYPE = "vi-light-card";
export const LIGHT_CARD_EDITOR = "vi-light-card-editor";

/** Výchozí předvolby světla: jas na kruhovém ovladači. */
export function lightPresets(t: (key: string) => string): ActionItem[] {
  return [
    { type: "dial", name: t("light.preset_night"), value: 10 },
    { type: "dial", name: t("light.preset_evening"), value: 40 },
    { type: "dial", name: t("light.preset_bright"), value: 100 },
  ];
}

/** Další světlo v seznamu světel; linked = ovládá se spolu s hlavní entitou (23. 11. 2026). */
export interface LightLink {
  entity: string;
  linked?: boolean;
}

/** Další světla ze zápisu `lights:` (řetězec nebo { entity, linked }), bez prázdných. */
export function extraLights(c: Pick<LightCardConfig, "lights"> | undefined): LightLink[] {
  if (!Array.isArray(c?.lights)) return [];
  return c.lights
    .map((x) => (typeof x === "string" ? { entity: x } : x && typeof x === "object" ? x : undefined))
    .filter((x): x is LightLink => !!x && typeof x.entity === "string" && x.entity.length > 0);
}

/** Světla seznamu: světla skupiny (hlavní entita je skupina) a za nimi další světla, bez opakování. */
export function memberIds(groupMembers: unknown, c: Pick<LightCardConfig, "lights" | "entity"> | undefined): string[] {
  const g = Array.isArray(groupMembers) ? groupMembers.map(String) : [];
  const ids = [...g, ...extraLights(c).map((x) => x.entity)].filter((x) => x !== c?.entity);
  return [...new Set(ids)];
}

/** Jedna část svítidla (koment O73): světlo, název a vlastní ikona. */
export interface LightPart {
  entity: string;
  name?: string;
  icon?: string;
}

/** Části svítidla: `parts` (všechny, i první), jinak `entity` + `entity_2` s `entity_names`. */
export function lightParts(c: Partial<LightCardConfig> | undefined): LightPart[] {
  if (!c) return [];
  if (Array.isArray(c.parts) && c.parts.length)
    return c.parts.map((x) => (typeof x === "string" ? { entity: x } : { ...(x as LightPart) })).filter((x) => typeof x.entity === "string" && x.entity !== "");
  if (c.entity && c.entity_2) return [{ entity: c.entity, name: c.entity_names?.[0] }, { entity: c.entity_2, name: c.entity_names?.[1] }];
  return [];
}

export interface LightCardConfig extends ModeCardConfig {
  /** Části svítidla, libovolný počet (koment O73); první je hlavní světlo karty. Starší zápis entity_2. */
  parts?: (string | LightPart)[];
  /** Ikona ke každé části (řada posuvníku), jinak jedna společná ikona karty. */
  part_icons?: boolean;
  /** Barva (návrh 34, bod 15): posuvník odstínu (výchozí), kolo v okně, kolo na kartě místo posuvníku, kolo pod kartou. */
  color_wheel?: "slider" | "popup" | "card" | "below";
  /** Druhé světlo stejného svítidla (např. dolní světlo Resonate). */
  entity_2?: string;
  /** Další světla v seznamu světel (jen zobrazení; s linked: true se ovládají s hlavní entitou). */
  lights?: (string | LightLink)[];
  /** Názvy obou světel ve výběru (jinak „Horní“ a „Dolní“). */
  entity_names?: [string?, string?];
  /** Nejnižší jas v % – ovladač ani posuvník světlo na nule nevypnou. */
  min_brightness?: number;
  /** Příkon (W) světla nebo chytré zásuvky (návrh 30, bod 2); co ukázat ve stavu: state (výchozí), power, both. */
  power_entity?: string;
  state_show?: "power" | "state" | "both";
  /** Přechod změn v sekundách (light.turn_on transition). */
  transition?: number;
  /** Skrýt ovladač, posuvník a předvolby, když je světlo vypnuté. */
  hide_when_off?: boolean;
  elements?: ModeCardConfig["elements"] & { recommendation?: boolean; effects?: boolean; members?: boolean };
  /** Souhrn v záhlaví se seznamem světel „Svítí 2 z 5“ (návrh 35, bod 3; ze Zámku). Výchozí vypnuto. */
  members_summary?: boolean;
  /** Podoba výběru efektu: menu (rozbalovací), chips (tlačítka), list (seznam). */
  effect_style?: "menu" | "chips" | "list";
  /** Ťuknutí a podržení světla ve skupině (výchozí: přepnout / podrobnosti). */
  member_tap_action?: HaAction;
  member_hold_action?: HaAction;
  /** Značka světla ve skupině: dot (tečka), square, rounded, icon (ikona světla), none. */
  member_marker?: "dot" | "square" | "rounded" | "icon" | "none";
  /** Ťuknutí a podržení jednotlivého světla seznamu (přednost před member_tap_action / member_hold_action). */
  member_actions?: Record<string, { tap_action?: HaAction; hold_action?: HaAction }>;
  /** Světla seznamu v minimalistické podobě (název, ikona a posuvník jasu) – entity (23. 11. 2026). */
  member_minimal?: string[];
  /** Velikost značky v px (4–32). */
  member_marker_size?: number;
  /** Hodnota vpravo: brightness (jas, jinak stav), state, none. */
  member_value?: "brightness" | "state" | "none";
  /**
   * Volby jednotlivých světel seznamu (sekce Seznam světel, 24. 11. 2026): název, ikona, hodnota
   * vpravo, písmo a animace podle stavu – stejně jako u předvoleb. Klíč = entita světla.
   */
  member_items?: Record<string, MemberItem>;
}

export interface MemberItem {
  name?: string;
  show_name?: boolean;
  icon?: string;
  hide_icon?: boolean;
  icon_size?: number;
  value?: "brightness" | "state" | "none";
  fonts?: { name?: TextStyle; value?: TextStyle };
  animation_rules?: AnimRule[];
  animation_rules_off?: boolean;
}


/** Karta do okna z minimalistické podoby: normální podoba se stejným nastavením světla (koment O13). */
export function lightControlConfig(c: LightCardConfig, group: boolean): LightCardConfig {
  // Okno ovládání je u všech světel stejné (koment O62, 21. 12. 2026): kruhový ovladač jasu, Bílá / Barva nebo
  // posuvník teploty bílé podle světla. Podoba ovladače, pořadí, velikosti a styl posuvníků karty se nepřebírají.
  const { layout: _l, minimal: _m, minimal_size: _s, width: _w, texts: _t, actions: _a, css: _c, grid_options: _g, dial_type: _d, order: _o, slider_tokens: _st, sizes: _z, ...rest } = c as LightCardConfig & {
    css?: unknown;
    grid_options?: unknown;
    dial_type?: unknown;
    order?: unknown;
    slider_tokens?: unknown;
    sizes?: unknown;
  };
  void [_l, _m, _s, _w, _t, _a, _c, _g, _d, _o, _st, _z];
  const { power_button: _p, ...el } = c.elements ?? {};
  void _p;
  return { ...rest, type: `custom:${LIGHT_CARD_TYPE}`, elements: { ...el, members: el.members ?? (group || extraLights(c).length > 0) } } as LightCardConfig;
}

/** Doporučená teplota bílé podle denní doby (předloha: „Doporučeno teď · Teplá · 3000 K“). */
export function recommendedKelvin(hour: number): { key: string; kelvin: number } {
  if (hour >= 5 && hour < 9) return { key: "neutral", kelvin: 3500 };
  if (hour >= 9 && hour < 17) return { key: "daylight", kelvin: 5000 };
  if (hour >= 17 && hour < 21) return { key: "warm", kelvin: 3000 };
  return { key: "very_warm", kelvin: 2200 };
}

/** Slovní popis teploty bílé. */
export function kelvinName(k: number): string {
  return k < 2600 ? "very_warm" : k < 3300 ? "warm" : k < 4200 ? "neutral" : k < 5500 ? "daylight" : "cool";
}

export class ViLightCard extends ViModeCard {
  private lc?: LightCardConfig;
  /** Co ovládá posuvník: teplota bílé, nebo barva (Bílá | Barva). */
  private colorMode?: "color_temp" | "hue";
  /** Které světlo ovládá ovladač a posuvník u dvou světel: horní, dolní, obě. */
  /** Pořadí části, nebo -1 = všechny (výchozí). */
  private target = -1;
  /** Barevné kolo rozbalené pod posuvníkem (podoba „below“). */
  private wheelOpen = false;
  /** Rozbalené menu efektů (podoba „menu“). */
  private effectsOpen = false;
  /** Jas světla v seznamu během tažení posuvníku (minimalistická podoba). */
  private memberPreview = new Map<string, number>();

  static getConfigElement(): HTMLElement {
    return document.createElement(LIGHT_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const id = Object.keys(hass?.states ?? {}).find((x) => x.startsWith("light.")) ?? "";
    return { entity: id };
  }

  setConfig(config: LightCardConfig): void {
    this.lc = { ...(config ?? ({} as LightCardConfig)) };
    // Seznam částí (koment O73): první a druhá jako dosud entity a entity_2, další navíc.
    const parts = Array.isArray(this.lc.parts) ? lightParts(this.lc) : [];
    if (parts.length) {
      this.lc.entity = parts[0].entity;
      this.lc.entity_2 = parts[1]?.entity;
      this.lc.entity_names = [parts[0].name, parts[1]?.name];
    }
    if (this.target >= Math.max(2, parts.length)) this.target = -1;
    super.setConfig(this.mapped());
  }

  /** Konfigurace karty Režim pro aktuální výběr (světlo, Bílá | Barva). */
  private mapped(): ModeCardConfig {
    const c = this.lc ?? ({} as LightCardConfig);
    const ids = [c.entity, c.entity_2];
    const id = this.targetId();
    const kinds = id ? kindsFor(this.hass, id) : [];
    const slider = this.sliderKind(id, kinds);
    const defaults = lightPresets((k) => this.t(k));
    return {
      ...c,
      entity: ids[0],
      dial_entity: c.dial_entity ?? id,
      dial_attribute: c.dial_attribute ?? "brightness",
      slider_entity: c.slider_entity ?? (slider ? id : undefined),
      slider_attribute: c.slider_attribute ?? slider,
      presets: c.presets ?? defaults,
      dial_name: c.dial_name ?? this.t("light.brightness"),
      slider_name: c.slider_name ?? this.t(slider === "hue" ? "light.color" : "light.temperature"),
    } as ModeCardConfig;
  }

  /** Posuvník: teplota bílé, nebo barva (podle volby Bílá | Barva, jinak podle režimu světla). */
  private sliderKind(id: string | undefined, kinds = id ? kindsFor(this.hass, id) : []): ValueKind | undefined {
    const ct = kinds.includes("color_temp");
    const hue = kinds.includes("hue");
    if (ct && hue) {
      if (this.colorMode) return this.colorMode;
      const mode = id ? this.hass?.states?.[id]?.attributes?.color_mode : undefined;
      return mode === "hs" || mode === "xy" || mode === "rgb" || mode === "rgbw" || mode === "rgbww" ? "hue" : "color_temp";
    }
    return ct ? "color_temp" : hue ? "hue" : undefined;
  }

  private remap(): void {
    super.setConfig(this.mapped());
    this.requestUpdate();
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    // Po prvním hass se dopočítá, co světlo umí (posuvník teploty / barvy, předvolby v jazyce).
    if (changed.has("hass") && !changed.get("hass") && this.lc) this.remap();
  }

  protected watchedEntities() {
    const c = this.lc;
    const st = c?.entity ? this.hass?.states?.[c.entity] : undefined;
    return [...super.watchedEntities(), c?.entity_2, ...this.partIds(), c?.power_entity, ...memberIds(st?.attributes?.entity_id, c)];
  }

  /** Další světla ovládaná spolu s hlavní entitou. */
  private linkedIds(): string[] {
    return extraLights(this.lc)
      .filter((x) => x.linked)
      .map((x) => x.entity);
  }

  // ---------- háčky karty Režim ----------

  /** Stav s příkonem (návrh 30, bod 2): výchozí Obojí, jen stav nebo jen příkon. */
  protected stateText(s: EntityStatus): string {
    const c = this.lc;
    const sum = s === "on" || s === "off" ? this.membersSummary() : "";
    if (sum) return c?.state_text ? c.state_text.replace(/\{state\}/g, sum) : sum;
    const base = super.stateText(s);
    if (!c?.power_entity || (s !== "on" && s !== "off")) return base;
    return withPower(base, c, this.hass, "both");
  }

  /** „Svítí 2 z 5“: jen se zapnutou volbou a viditelným seznamem; skupina se počítá podle svých světel. */
  private membersSummary(): string {
    const c = this.lc;
    if (c?.members_summary !== true || c.layout === "minimal") return "";
    const main = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const members = memberIds(main?.attributes?.entity_id, c);
    const shown = c.elements?.members ?? extraLights(c).length > 0;
    if (!shown || !members.length) return "";
    const ids = Array.isArray(main?.attributes?.entity_id) ? members : [c.entity!, ...members];
    const on = ids.filter((id) => this.stateOf(id)?.state === "on").length;
    return this.t("light.members_on", { on: String(on), all: String(ids.length) });
  }

  /** ↶ Vrátit předchozí nastavení (návrh 30, bod 5): po předvolbě, efektu nebo barvě; jen se zapnutou volbou. */
  protected hasModeUndo(): boolean {
    return true;
  }

  protected undoEntities(): (string | undefined)[] {
    return [...super.undoEntities(), this.lc?.entity_2, ...this.partIds(), ...this.linkedIds()];
  }

  /** Před změnou: jas (%) a barva; text ↶ Vrátit ukáže jas. */
  protected undoText(): string {
    const st = this.stateOf(this.lc?.entity);
    const b = st?.attributes?.brightness;
    return st?.state === "on" && typeof b === "number" ? `${Math.round(b / 2.55)} %` : this.stateText(this.mainStatus());
  }

  protected adjustValue(key: string, value: number): number {
    const min = this.lc?.min_brightness;
    if (min && this.kindOf(key) === "brightness") return Math.max(Math.min(100, min), value);
    return value;
  }

  protected serviceExtra(domain: string, service: string): Record<string, unknown> {
    const tr = this.lc?.transition;
    return domain === "light" && service === "turn_on" && typeof tr === "number" && tr >= 0 ? { transition: tr } : {};
  }

  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    // Minimalistická podoba má posuvník vždy (skrytí při vypnutí by ho přehodilo na teplotu bílé).
    if (this.lc?.hide_when_off && this.lc.layout !== "minimal" && (key === "dial" || key === "slider" || key === "presets") && this.mainStatus() === "off") return false;
    return super.shown(key);
  }

  protected mainStatus() {
    // Víc částí: karta je zapnutá, když svítí aspoň jedna.
    const s = super.mainStatus();
    return s === "on" || this.partIds().some((id) => this.statusOf(id) === "on") ? "on" : s;
  }

  protected async togglePower(): Promise<void> {
    if (!this.lc?.entity_2 && !this.linkedIds().length) return super.togglePower();
    // Zapnout / vypnout podle hlavní entity, i druhé světlo a propojená světla (ne přepnout každé zvlášť).
    const service = this.mainStatus() === "on" ? "turn_off" : "turn_on";
    if (!(await this.confirmPower(service))) return;
    await this.callService("light", service, { entity_id: this.lc?.entity }, undefined, true);
  }

  protected async callService(domain: string, service: string, data: Record<string, unknown>, keys?: string[], power = false): Promise<boolean> {
    const c = this.lc;
    const parts = this.partIds();
    const main = data.entity_id === c?.entity || (!!c?.entity_2 && data.entity_id === c.entity_2) || parts.includes(String(data.entity_id));
    if (!c || domain !== "light" || !main) return super.callService(domain, service, data, keys);
    // „Vše“ (nebo vypínač): změna prvního světla jde na všechny části.
    const ids = [String(data.entity_id)];
    if (parts.length && (this.target < 0 || power)) ids.splice(0, 1, ...parts);
    // Propojená další světla jdou s hlavní entitou; efekt jen na hlavní (jiná světla ho nemusí umět).
    if (!("effect" in data)) ids.push(...this.linkedIds());
    const list = [...new Set(ids)];
    return super.callService(domain, service, { ...data, entity_id: list.length > 1 ? list : list[0] }, keys);
  }

  /** Všechny části svítidla (aspoň dvě), jinak prázdné. */
  private parts(): LightPart[] {
    const p = lightParts(this.lc);
    return p.length >= 2 ? p : [];
  }

  /** Světla všech částí. */
  private partIds(): string[] {
    return this.parts().map((x) => x.entity);
  }

  /** Světlo, které ovládá ovladač a posuvník: vybraná část, jinak hlavní (u „Vše“ jde změna na všechny). */
  private targetId(): string | undefined {
    const ids = this.partIds();
    return this.target >= 0 && ids[this.target] ? ids[this.target] : this.lc?.entity;
  }

  /** Svítí jen některá z dalších částí (ne první): barva karty podle první svítící. */
  private firstOn(): string | undefined {
    return this.partIds().find((id) => this.statusOf(id) === "on");
  }

  protected dialEnds(): [string, string] {
    return [this.lc?.dial_min_label ?? this.t("light.dim"), this.lc?.dial_max_label ?? this.t("light.bright")];
  }

  protected dialLookFor(kind: ValueKind | undefined) {
    // Jas: oblouk od bílé k barvě světla, pokud uživatel nevybral jinou výplň.
    const l = super.dialLookFor(kind);
    return kind === "brightness" && l.fill === "gradient" ? { ...l, fill: "lamp" } : l;
  }

  /** U dvou částí svítí jen druhá: barva karty a ikony podle ní (koment O25). */
  private onlySecond(): boolean {
    const c = this.lc;
    return !!c?.entity_2 && this.statusOf(c.entity) !== "on" && !!this.firstOn();
  }

  protected cardStyle(): string {
    // Barva stavu = barva světla (teplá bílá jantarová, barevné světlo jeho barvou).
    const c = this.lc;
    const st = this.stateOf(this.target > 0 ? this.targetId() : this.onlySecond() ? this.firstOn() : c?.entity);
    const color = lightLook(st, true).color;
    const out = color ? [`--vi-state-color: ${color}`] : [];
    // Dolní část ikony má vlastní barvu a jas (koment O25).
    if (c?.entity_2 && this.statusOf(c.entity_2) === "on") {
      const low = this.look({ entity: c.entity_2 });
      if (low.light) out.push(`--vi-icon-light-2: ${low.light}`);
      out.push(`--vi-icon-level-2: ${low.level}`);
    }
    return out.length ? `${out.join("; ")};` : "";
  }

  protected look(r: { entity?: string; tint?: boolean }) {
    const c = this.lc;
    if (!c?.entity_2 || (r.entity !== c.entity && r.entity !== c.entity_2)) return super.look(r);
    // Dvě části: každá svou barvou i jasem, i když mají ostatní ikony jednotné teplé světlo (jde vypnout ve stylu karty).
    const tint = r.tint ?? (c.style as Record<string, string> | undefined)?.["icon-tint"] !== "off";
    return super.look({ ...r, tint, entity: r.entity === c.entity && this.onlySecond() ? this.firstOn() : r.entity });
  }

  protected headerIcon(icon: string): string {
    // Dvě světla a ikona s variantami (-upper a -lower, Ensis -up a -down): ikona ukáže, které svítí.
    const c = this.lc;
    // Jen svítidlo ze dvou částí (horní a dolní); víc částí = jedna společná ikona (koment O73).
    const base = c?.entity_2 && this.partIds().length === 2 ? viIconFor(icon)?.id : undefined;
    if (!base) return icon;
    const a = this.statusOf(c!.entity) === "on";
    const b = this.statusOf(c!.entity_2) === "on";
    if (a === b) return icon;
    for (const [up, down] of [["upper", "lower"], ["up", "down"]])
      if (viIconFor(`vi:${base}-${up}`) && viIconFor(`vi:${base}-${down}`)) return `vi:${base}-${a ? up : down}`;
    return icon;
  }

  // ---------- minimalistická podoba (komenty O1–O3, O13, O24) ----------

  protected minimalTight(): boolean {
    return true;
  }

  protected minimalOwnIcons(): boolean {
    return this.lc?.part_icons === true && this.parts().length > 0;
  }

  /** Ťuknutí na kartu otevře okno s celým ovládáním (jas, barva, předvolby, světla skupiny). */
  protected minimalCardTap(): (() => void) | undefined {
    return this.lc?.entity && this.mainStatus() !== "unavailable" ? () => this.controlPopup() : undefined;
  }

  protected gestures(part: CardPart, entity: string | undefined, name: string, fallback?: () => void) {
    const g = super.gestures(part, entity, name, fallback);
    const own = this.lc?.actions?.[part];
    const popup = (a: HaAction | undefined) => a?.action === POPUP_ACTION;
    return { tap: popup(own?.tap_action) ? () => this.controlPopup() : g.tap, hold: popup(own?.hold_action) ? () => this.controlPopup() : g.hold };
  }

  private controlPopup(): void {
    const c = this.lc;
    if (!c?.entity) return;
    const title = this.cardTitle();
    openPopup({ id: `light-control:${c.entity}`, title, cards: [lightControlConfig(c, Array.isArray(this.stateOf(c.entity)?.attributes?.entity_id))], hass: this.hass, history: true });
  }

  /** Svítidlo ze dvou částí: každá část svůj posuvník jasu s názvem. */
  protected minimalSliders(): TemplateResult | undefined {
    const c = this.lc;
    const parts = this.parts();
    if (!c?.entity || !parts.length) return undefined;
    const defNames = [this.t("light.upper"), this.t("light.lower")];
    const each = c.part_icons === true;
    return html`${parts.map((p, i) => {
      const id = p.entity;
      const st = this.stateOf(id);
      const on = st?.state === "on";
      const color = on ? lightLook(st, true).color : undefined;
      const pct = this.lightPct(id);
      const name = p.name ?? (parts.length === 2 ? defNames[i] : entityName(st, id));
      // Ikona ke každé části (koment O73): vlastní, jinak ikona karty; svítí podle své části.
      const icon = each ? p.icon || c.icon || (typeof st?.attributes?.icon === "string" ? st.attributes.icon : "mdi:lightbulb") : "";
      return html`<div class="mpart ${on || pct ? "on" : "off"}" style=${color ? `--_state: ${color}` : ""}>
        <span class="mpname">${each ? html`<vi-icon class="mpicon" .icon=${icon} .on=${on} .light=${this.look({ entity: id }).light ?? ""} .level=${this.look({ entity: id }).level}></vi-icon>` : nothing}${name}</span>
        ${this.brightnessSlider(id, name, { size: this.sizeOf(c.sizes?.dial_slider, "size-slider"), look: this.sliderLookFor("dial_slider"), vars: this.sliderVars("dial_slider"), disabled: !st || st.state === "unavailable" })}
        ${c.minimal?.value === false ? nothing : html`<span class="mpval">${on || pct ? `${pct} %` : this.t("card.off_short")}</span>`}
      </div>`;
    })}`;
  }

  /** Jas světla v % (během tažení hodnota pod prstem). */
  private lightPct(id: string): number {
    const st = this.stateOf(id);
    const bri = st?.attributes?.brightness;
    return this.memberPreview.get(id) ?? (st?.state === "on" ? (typeof bri === "number" ? Math.max(1, Math.round(bri / 2.55)) : 100) : 0);
  }

  /** Posuvník jasu jednoho světla (světlo seznamu i část svítidla): mění jen toto světlo. */
  private brightnessSlider(id: string, name: string, o: { size?: string; look?: ReturnType<ViLightCard["sliderLookFor"]>; vars?: ReturnType<ViLightCard["sliderVars"]>; disabled?: boolean }): TemplateResult {
    const pct = this.lightPct(id);
    return renderSlider({
      min: 0,
      max: 100,
      step: 1,
      value: pct,
      label: name,
      valueText: `${pct} %`,
      ticks: [],
      active: this.stateOf(id)?.state === "on" || this.memberPreview.has(id),
      ...o,
      live: LIGHT_MS,
      onInput: (v) => {
        this.memberPreview.set(id, v);
        this.requestUpdate();
      },
      onCommit: async (raw) => {
        this.memberPreview.delete(id);
        const v = id === this.lc?.entity || id === this.lc?.entity_2 || this.partIds().includes(id) ? this.adjustValue("dial", raw) : raw;
        // Světlo se zapíná nebo vypíná jako přepínač: stejné potvrzení karty.
        const act = v > 0 ? "turn_on" : "turn_off";
        if ((act === "turn_on") !== (this.statusOf(id) === "on") && !(await this.confirmPower(act))) return void this.requestUpdate();
        // super: jen toto světlo, ne „Obě“ ani propojená světla.
        void super.callService("light", act, v > 0 ? { entity_id: id, brightness_pct: v, ...this.serviceExtra("light", "turn_on") } : { entity_id: id });
      },
    });
  }

  protected bodyHeader(): unknown {
    const parts = this.parts();
    if (!parts.length || this.mainStatus() === "unavailable") return nothing;
    const defNames = [this.t("light.upper"), this.t("light.lower")];
    const names = parts.map((p, i) => p.name ?? (parts.length === 2 ? defNames[i] : entityName(this.stateOf(p.entity), p.entity)));
    const items = names.map((n, i) => ({ label: n, active: this.target === i, pick: () => ((this.target = i), this.remap()) }));
    items.push({ label: this.t(parts.length === 2 ? "light.both" : "light.all"), active: this.target < 0, pick: () => ((this.target = -1), this.remap()) });
    return this.segment(items, this.t("light.which"));
  }

  /** Barevné kolo pro světlo, které ovládá posuvník (sdílený díl parts/color-wheel.ts). */
  private wheel(id: string): TemplateResult {
    const st = this.hass?.states?.[id];
    const [h, sat] = lightHs(st);
    return renderColorWheel({
      h,
      s: sat,
      label: this.t("light.color"),
      disabled: !st || st.state === "unavailable",
      onPick: (h, s) => {
        const ids = this.partIds().length && this.target < 0 ? this.partIds() : [id];
        void this.callService("light", "turn_on", { entity_id: ids, hs_color: [h, s] });
      },
    });
  }

  /** Kolo na kartě místo posuvníku odstínu. */
  protected sliderReplace(): unknown {
    const c = this.lc;
    const wm = c?.color_wheel;
    if (wm !== "card" && wm !== "below" && !(wm === "popup" && floatSupported)) return undefined;
    const id = this.targetId();
    if (!id || this.sliderKind(id) !== "hue") return undefined;
    // Kolo v okně / pod kartou (#434): barevný posuvník odpadne, barvu volí jen kolo (tlačítko 🎨).
    if (wm !== "card") return nothing;
    return html`<div class="lt-wheel">${this.wheel(id)}</div>`;
  }

  protected sliderHeader(): unknown {
    const c = this.lc;
    const id = this.targetId();
    const kinds = id ? kindsFor(this.hass, id) : [];
    const both = kinds.includes("color_temp") && kinds.includes("hue");
    const kind = this.sliderKind(id, kinds);
    const rec = c?.elements?.recommendation === true && kinds.includes("color_temp") ? this.recommendation() : nothing;
    // Kolo v okně / pod kartou: tlačítko 🎨 vedle Bílá | Barva, jen když posuvník ovládá barvu.
    const wm = c?.color_wheel;
    const wbtn = id && kind === "hue" && (wm === "popup" || wm === "below");
    if (!both && rec === nothing && !wbtn) return nothing;
    // Sdílené tlačítko 🎨 (parts/color-wheel.ts, také řádek světla v Entitách).
    const btn = wbtn
      ? wheelButton({
          label: this.t("light.wheel"),
          dialogLabel: this.t("light.color"),
          mode: wm === "popup" ? "popup" : "below",
          floatId: "lt-wheel",
          open: this.wheelOpen,
          onToggle: () => {
            this.wheelOpen = !this.wheelOpen;
            this.requestUpdate();
          },
          content: () => this.wheel(id!),
        })
      : nothing;
    return html`${this.renderLtHead(both, kind, rec, btn)}${wbtn && wm === "below" && this.wheelOpen ? html`<div class="lt-wheel">${this.wheel(id!)}</div>` : nothing}`;
  }

  private renderLtHead(both: boolean, kind: ValueKind | undefined, rec: unknown, btn: unknown): TemplateResult {
    return html`<div class="lt-head">
      ${both
        ? this.segment(
            [
              { label: this.t("light.white"), active: kind === "color_temp", pick: () => ((this.colorMode = "color_temp"), this.remap()) },
              { label: this.t("light.color"), active: kind === "hue", pick: () => ((this.colorMode = "hue"), this.remap()) },
            ],
            this.t("light.mode"),
          )
        : nothing}
      ${rec}
      ${btn}
    </div>`;
  }

  /** Vykresluje se právě obsah efektů pro vypnuté světlo (ztlumený obal). */
  private fxOffInner = false;

  /** Efekty (menu, tlačítka nebo seznam) a světla skupiny – části karty, jejichž pořadí jde měnit. */
  protected extraPart(p: CardSection): unknown {
    if (p === "values") return super.extraPart(p);
    const c = this.lc;
    const id = this.targetId();
    const st = id ? this.hass?.states?.[id] : undefined;
    if (!c || !st || st.state === "unavailable") return nothing;
    if (p === "effects") {
      const effects = Array.isArray(st.attributes?.effect_list) ? (st.attributes.effect_list as unknown[]).map(String) : [];
      if (!c.elements?.effects || !effects.length) return nothing;
      // Vypnuté světlo: efekty zůstanou na místě ztlumené a nejdou zmáčknout, aby karta neměnila výšku
      // a karty pod ní neposkakovaly (komentáře 332, 337).
      if (st.state !== "on" && c.hide_when_off) return nothing;
      if (st.state !== "on" && !this.fxOffInner) {
        this.fxOffInner = true;
        try {
          return html`<div class="lt-fxoff" inert aria-disabled="true">${this.extraPart(p)}</div>`;
        } finally {
          this.fxOffInner = false;
        }
      }
      const cur = String(st.attributes?.effect ?? "");
      const pick = (v: string) => {
        this.rememberChange("effect", id);
        void this.callService("light", "turn_on", { entity_id: id, effect: v });
      };
      const style = c.effect_style ?? "menu";
      // Vi styl: seznam efektů vypadá jako předvolby (bílý zvýrazněný řádek), menu se rozbalí pod tlačítkem.
      const list = () =>
        renderPresets({
          items: effects.map((x) => ({ name: x, value: 0, valueText: "" })),
          activeIndex: effects.indexOf(cur),
          label: this.t("light.effect"),
          onSelect: (_it, i) => {
            if (floatSupported) closeFloat(this, "lt-fx");
            else this.effectsOpen = false;
            pick(effects[i]);
          },
        });
      if (style === "menu")
        // Seznam efektů plove nad kartou u šipky (parts/floating.ts); starší prohlížeč ho
        // ukáže postaru v kartě.
        return html`<button
            type="button"
            class="lt-menu ${this.effectsOpen ? "open" : ""}"
            aria-expanded=${this.effectsOpen ? "true" : "false"}
            aria-haspopup=${floatSupported ? "dialog" : nothing}
            @click=${(e: Event) => {
              if (floatSupported) return toggleFloat(e.currentTarget as HTMLElement, "lt-fx");
              this.effectsOpen = !this.effectsOpen;
              this.requestUpdate();
            }}
          >
            <span>${this.t("light.effect")}</span>
            <b>${cur || this.t("light.effect_none")}</b>
            <span class="lt-chev" aria-hidden="true">›</span>
          </button>
          ${floatSupported
            ? renderFloat({
                id: "lt-fx",
                label: this.t("light.effect"),
                content: list(),
                onToggle: (open) => {
                  this.effectsOpen = open;
                  this.requestUpdate();
                },
              })
            : this.effectsOpen
              ? html`<div class="lt-menu-list">${list()}</div>`
              : nothing}`;
      if (style === "list") return html`<span class="lt-etitle">${this.t("light.effect")}</span>${list()}`;
      return html`<div class="lt-effects ${style}" role="radiogroup" aria-label=${this.t("light.effect")}>
        ${effects.map(
          (x) => html`<button type="button" role="radio" aria-checked=${cur === x ? "true" : "false"} class=${cur === x ? "on" : ""} @click=${() => pick(x)}>${x}</button>`,
        )}
      </div>`;
    }
    if (p === "members") {
      // Seznam: světla skupiny a další světla. Bez volby v Rozložení se ukáže sám, jsou-li další světla.
      const main = c.entity ? this.hass?.states?.[c.entity] : undefined;
      const members = memberIds(main?.attributes?.entity_id, c);
      const show = c.elements?.members ?? extraLights(c).length > 0;
      if (!show || !members.length) return nothing;
      const marker = c.member_marker ?? "dot";
      const size = typeof c.member_marker_size === "number" ? Math.min(32, Math.max(4, c.member_marker_size)) : undefined;
      const value = c.member_value ?? "brightness";
      return html`<div class="lt-members" role="list">
        ${members.map((m) => {
          const ms = this.hass?.states?.[m];
          const on = ms?.state === "on";
          const it = c.member_items?.[m] ?? {};
          const name = it.name || (typeof ms?.attributes?.friendly_name === "string" ? ms.attributes.friendly_name : m);
          const ra = it.animation_rules_off ? undefined : ruleStyle(pickRule(it.animation_rules, this.hass, m));
          const mk = it.hide_icon ? "none" : it.icon ? "icon" : marker;
          const isz = typeof it.icon_size === "number" ? Math.min(64, Math.max(4, it.icon_size)) : size;
          const val = it.value ?? value;
          // Ťuknutí: přepnout (nebo nastavená akce); podržení: podrobnosti světla (nebo nastavená akce).
          // Akce světla, jinak akce všech světel seznamu, jinak přepnout / podrobnosti.
          const own = c.member_actions?.[m];
          const tap = own?.tap_action ?? c.member_tap_action;
          const hold = own?.hold_action ?? c.member_hold_action;
          const act = (a: HaAction) => (a.action === POPUP_ACTION ? this.lightPopup(m, name) : this.runAction(a, m, name));
          const pp = press(
            () => (tap ? act(tap) : void this.callService("light", "toggle", { entity_id: m })),
            () => (hold ? act(hold) : this.moreInfoFor(m)),
          );
          if (Array.isArray(c.member_minimal) && c.member_minimal.includes(m) && ms && ms.state !== "unavailable" && kindsFor(this.hass, m).includes("brightness"))
            return this.memberMinimal(m, ms, name, on, pp, it, ra);
          return html`<button
            type="button"
            role="listitem"
            data-m=${m}
            aria-label=${name}
            style=${ra?.style ?? ""}
            class="lt-member ${on ? "on" : ""} ${ra?.cls ?? ""}"
            aria-pressed=${on ? "true" : "false"}
            @pointerdown=${pp.down}
            @pointermove=${pp.move}
            @pointerup=${pp.up}
            @pointercancel=${pp.up}
            @click=${pp.click}
            @contextmenu=${pp.contextmenu}
          >
            ${mk === "none"
              ? nothing
              : mk === "icon"
                ? html`<vi-icon
                    class="lt-micon"
                    style=${isz ? `--vi-icon-size: ${isz}px` : ""}
                    .icon=${it.icon || (typeof ms?.attributes?.icon === "string" ? ms.attributes.icon : "mdi:lightbulb")}
                    .on=${on}
                    .light=${lightLook(ms, true).color ?? ""}
                    .level=${lightLook(ms, true).level}
                  ></vi-icon>`
                : html`<span
                    class="lt-dot ${mk}"
                    style=${[on ? `background: ${lightLook(ms, true).color ?? "var(--_state)"}` : "", isz ? `width: ${isz}px; height: ${isz}px` : ""].filter(Boolean).join("; ")}
                  ></span>`}
            <span class="lt-mname">${it.show_name === false ? nothing : name}</span>
            ${val === "none"
              ? nothing
              : html`<span class="lt-mstate">${val === "brightness" && ms?.state === "on" && typeof ms.attributes?.brightness === "number" ? `${Math.round((ms.attributes.brightness as number) / 2.55)} %` : this.t(on ? "card.on" : ms?.state === "unavailable" ? "card.unavailable" : "card.off")}</span>`}
          </button>`;
        })}
      </div>`;
    }
    return nothing;
  }

  /** Světlo seznamu v minimalistické podobě: název a jas nahoře, ikona (ťuknutí / podržení) a posuvník jasu. */
  private memberMinimal(
    m: string,
    ms: NonNullable<HomeAssistant["states"][string]>,
    name: string,
    on: boolean,
    pp: ReturnType<typeof press>,
    it: MemberItem = {},
    ra?: { cls: string; style: string },
  ): TemplateResult {
    const look = lightLook(ms, true);
    const pct = this.lightPct(m);
    const shown = on || this.memberPreview.has(m);
    return html`<div role="listitem" data-m=${m} class="lt-mmin ${shown ? "on" : ""} ${ra?.cls ?? ""}" style=${`${shown && look.color ? `--_state: ${look.color};` : ""}${ra?.style ?? ""}`}>
      <div class="lt-mmtop">
        <span class="lt-mname">${it.show_name === false ? nothing : name}</span>
        <span class="lt-mstate">${shown ? `${pct} %` : this.t("card.off")}</span>
      </div>
      <div class="lt-mmrow">
        <button
          type="button"
          class="lt-mmicon"
          aria-label=${name}
          aria-pressed=${on ? "true" : "false"}
          @pointerdown=${pp.down}
          @pointermove=${pp.move}
          @pointerup=${pp.up}
          @pointercancel=${pp.up}
          @click=${pp.click}
          @contextmenu=${pp.contextmenu}
        >
          <vi-icon .icon=${it.icon || (typeof ms.attributes?.icon === "string" ? ms.attributes.icon : "mdi:lightbulb")} .on=${on} .light=${look.color ?? ""} .level=${look.level}></vi-icon>
        </button>
        <div class="lt-mmslider">
          ${this.brightnessSlider(m, name, { size: `var(${cssVar("size-member-slider")}, ${TOKEN_DEFAULTS["size-member-slider"]})` })}
        </div>
      </div>
    </div>`;
  }

  /** Písmo karty a navíc názvů a hodnot světel seznamu (member_items.<světlo>.fonts). */
  protected textEntries() {
    const out = super.textEntries();
    for (const [m, it] of Object.entries(this.lc?.member_items ?? {})) {
      if (!it?.fonts || !/^[\w.]+$/.test(m)) continue;
      out.push({ selector: `[data-m="${m}"] .lt-mname`, style: it.fonts.name, svg: false });
      out.push({ selector: `[data-m="${m}"] .lt-mstate`, style: it.fonts.value, svg: false });
    }
    return out;
  }

  /** Karta Světlo pro jedno světlo seznamu ve vyskakovacím okně (akce „Karta světla v popupu“). */
  private lightPopup(entityId: string, name: string): void {
    openPopup({ id: `light:${entityId}`, title: name, cards: [{ type: `custom:${LIGHT_CARD_TYPE}`, entity: entityId }], hass: this.hass, history: true });
  }

  private moreInfoFor(entityId: string): void {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  /** Čip „Doporučeno teď“: klepnutím nastaví doporučenou teplotu bílé. */
  private recommendation(): TemplateResult {
    const r = recommendedKelvin(new Date().getHours());
    return html`<button
      type="button"
      class="lt-chip"
      @click=${() => {
        this.colorMode = "color_temp";
        this.remap();
        void this.setNumber(this.config?.slider_entity, "slider", r.kelvin);
      }}
    >
      ☼ ${this.t("light.recommended")} · <b>${this.t(`light.k_${r.key}`)} · ${r.kelvin} K</b>
    </button>`;
  }

  static styles = [
    ...ViModeCard.styles,
    css`
      .lt-title {
        font-weight: ${tv("font-weight-label")};
      }
      .lt-desc {
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
      }
      .lt-desc b {
        color: ${tv("color-text")};
      }
      .lt-chip {
        display: inline-flex;
        align-items: center;
        gap: ${tv("space-status-top")};
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        border-radius: ${tv("radius-row")};
        background: ${tv("color-panel")};
        color: ${tv("color-text-muted")};
        font: inherit;
        font-size: ${tv("font-size-small")};
        cursor: pointer;
      }
      .lt-chip b {
        color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
      }
      .lt-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: ${tv("space-row")};
        margin-top: ${tv("space-section")};
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
      }
      .lt-select {
        min-height: ${tv("size-touch")};
        max-width: 60%;
        padding: 0 ${tv("space-preset-x")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        border-radius: ${tv("radius-row")};
        background: ${tv("color-panel")};
        color: ${tv("color-text")};
        font: inherit;
      }
      .lt-effects {
        display: flex;
        flex-wrap: wrap;
        gap: ${tv("space-status-top")};
        margin-top: ${tv("space-section")};
      }
      .lt-effects button {
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        border-radius: ${tv("radius-row")};
        background: ${tv("color-panel")};
        color: ${tv("color-text-muted")};
        font: inherit;
        cursor: pointer;
      }
      .lt-fxoff {
        opacity: ${tv("opacity-unavail")};
        pointer-events: none;
      }
      .lt-effects button.on {
        background: var(--vi-color-selected, ${tv("color-light")});
        color: var(--vi-color-on-selected, ${tv("color-on-light")});
      }
      .lt-etitle {
        display: block;
        margin: ${tv("space-section")} 0 ${tv("space-label")};
        font-weight: ${tv("font-weight-label")};
      }
      .lt-members {
        display: grid;
        margin-top: ${tv("space-section")};
        padding: ${tv("space-status-top")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
      }
      .lt-member {
        position: relative;
        display: flex;
        align-items: center;
        gap: ${tv("space-row")};
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border: 0;
        border-radius: ${tv("radius-row")};
        background: transparent;
        color: ${tv("color-text-muted")};
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      .lt-member.on {
        color: ${tv("color-text")};
      }
      .lt-dot {
        flex: none;
        width: ${tv("size-tick")};
        height: ${tv("size-tick")};
        border-radius: 50%;
        background: ${tv("color-text-muted")};
      }
      .lt-dot.square {
        border-radius: 0;
      }
      .lt-dot.rounded {
        border-radius: 30%;
      }
      .lt-micon {
        flex: none;
        --vi-icon-size: ${tv("size-button-icon")};
      }
      .lt-mname {
        flex: 1;
      }
      .lt-mstate {
        font-size: ${tv("font-size-small")};
      }
      /* Světlo seznamu v minimalistické podobě. */
      .lt-mmin {
        position: relative;
        border-radius: ${tv("radius-row")};
        display: grid;
        gap: ${tv("space-status-top")};
        padding: ${tv("space-status-top")} ${tv("space-preset-x")};
        color: ${tv("color-text-muted")};
      }
      .lt-mmin.on {
        color: ${tv("color-text")};
      }
      .lt-mmtop {
        display: flex;
        align-items: baseline;
        gap: ${tv("space-row")};
      }
      .lt-mmrow {
        display: flex;
        align-items: center;
        gap: ${tv("space-row")};
      }
      .lt-mmicon {
        flex: none;
        display: grid;
        place-items: center;
        width: ${tv("size-touch")};
        height: ${tv("size-touch")};
        padding: 0;
        border: ${tv("border-width")} solid ${tv("color-border")};
        border-radius: ${tv("radius-row")};
        background: ${tv("color-control")};
        color: inherit;
        cursor: pointer;
        --vi-icon-size: ${tv("size-button-icon")};
      }
      .lt-mmslider {
        flex: 1;
        min-width: 0;
      }
      .lt-mmslider .slider {
        margin-top: 0;
      }
      .lt-mmslider .srow {
        display: none;
      }
    `,
  ];
}
