// Karta Rolety a pergola (vi-cover-card, 2. 12. 2026, průzkum docs/vyzkum/rolety.md): entity cover
// (rolety, žaluzie, markýzy, pergoly s lamelami, závěsy, garážová vrata, brány). Z karty Režim:
// záhlaví, posuvník polohy (s tečkami předvoleb), posuvník natočení lamel, předvolby poloh, Další
// hodnoty a stavové štítky. Nové: řada Otevřít / Stop / Zavřít (sdílený díl renderModes; směr pohybu
// = vybraná položka), stav „Zavírá se · 40 %“, ikona podle druhu (device_class) a stavu, otočený
// posuvník (invert: 100 % = zavřeno). Ovládání se ukáže jen to, které zařízení umí (supported_features).
// Podoby: normální, zjednodušená (jeden řádek se šipkami) a minimalistická (dlaždice se šipkami).
// Návrh 29 (2. 12. 2026): seznam rolet skupiny (covers), svislý posuvník jako okno (výplň shora, lamely),
// automatika stínění (přepínač), meze polohy, minimalistická s posuvníkem, animace tlačítek podle stavu,
// ↶ Vrátit, předvolba poloha + lamely, zamknutí otevírání (vítr, déšť), kreslené ikony šipek.
import { UndoController, type UndoStates } from "../parts/undo";
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import type { ResolvedItem } from "../core/entity-actions";
import { pickRule, ruleMatches, ruleStyle, type AnimRule, type RuleOp } from "../core/anim-rules";
import type { StatusChip } from "../parts/status-chips";
import { windowChip, windowIds } from "../parts/window-sensor";
import { renderPowerSwitch } from "../parts/switch";
import { renderSlider, type SliderOptions } from "../parts/slider";
import { switchLook } from "../tokens/control-looks";
import { coverIcon } from "../core/cover-icon";

export { coverIcon };
import { autoColumns, textPx, withWidth, type EntityStatus } from "../core/card-base";
import type { ActionItem } from "../core/entity-actions";
import type { TextSpec, TextStyle } from "../core/text-styles";
import { renderModes } from "../parts/modes";
import { renderTile } from "../parts/header";
import { press } from "../parts/press";
import { renderConfirm, confirmText, sensitiveConfirm, coverMembersDeep, type ConfirmConfig } from "../parts/confirm";
import { cssVar, TOKEN_DEFAULTS, tv } from "../tokens/tokens";

export const COVER_CARD_TYPE = "vi-cover-card";
export const COVER_CARD_EDITOR = "vi-cover-card-editor";
export const COVER_DOMAINS = ["cover"];

/** Funkce rolety (supported_features v HA). */
export const COVER_FEATURE = { open: 1, close: 2, position: 4, stop: 8, open_tilt: 16, close_tilt: 32, stop_tilt: 64, tilt: 128 } as const;

export interface CoverCardConfig extends ModeCardConfig {
  /** Otočený posuvník a předvolby: 0 % = otevřeno, 100 % = zavřeno (některé rolety a zvyk uživatele). */
  invert?: boolean;
  /** Nápisy u tlačítek Otevřít / Stop / Zavřít: both (výchozí v normální podobě), icon, text. */
  buttons_show?: "both" | "icon" | "text";
  /** Názvy posuvníků (výchozí Poloha a Lamely). */
  tilt_name?: string;
  elements?: ModeCardConfig["elements"] & { buttons?: boolean; tilt?: boolean; covers?: boolean; automation?: boolean };
  /** Seznam rolet (návrh 29, bod 1): další rolety; hlavní tlačítka a posuvník pak ovládají všechny. */
  covers?: (string | CoverMember)[];
  /**
   * Seznam rolet: řádky se šipkami (rows, výchozí), šipky a posuvník (sliders), jen posuvník (slider),
   * svislé posuvníky vedle sebe (vertical, komenty 398 a 402), nebo skrytý. Roleta smí mít vlastní `control`.
   */
  covers_layout?: "rows" | "sliders" | "slider" | "vertical" | "hidden";
  /** Seznam rolet: u rolet s lamelami i posuvník lamel (koment 398). */
  covers_tilt?: boolean;
  /** Automatika stínění (bod 4): automatizace, input_boolean nebo switch, a její název. */
  automation?: string;
  automation_name?: string;
  /** Meze polohy (bod 5, skutečná poloha HA 0–100); tlačítka Otevřít / Zavřít jedou jen na mez (výchozí ano). */
  min_position?: number;
  max_position?: number;
  limit_buttons?: boolean;
  /** Svislý posuvník polohy: výplň plná, nebo s kreslenými lamelami (bod 2). */
  blind_fill?: "solid" | "slats";
  /** Animace tlačítek Otevřít / Stop / Zavřít podle stavu (bod 7b). */
  button_rules?: Partial<Record<CoverCmd, AnimRule[]>>;
  /** ↶ Vrátit předchozí polohu (bod 7c): kolik sekund je tlačítko vidět (0 / bez volby = vypnuto). */
  undo?: number;
  /**
   * Zamknutí (bod 9, komenty 384 a 389): seznam podmínek; když entita splní podmínku, nejde otevírat,
   * zavírat, nebo obojí (block, výchozí open). Stop jde vždy. Jedna podmínka smí být i objekt.
   */
  lock?: CoverLock | CoverLock[];
  /**
   * Čidla oken (návrh 35, bod 2): štítek „Okno otevřené“. „Nezavírat při otevřeném okně“ v editoru jen
   * předvyplní zamknutí zavírání (lock) těmito čidly.
   */
  window_entities?: string[] | string;
  /** Souhrn v záhlaví se seznamem rolet „2 z 5 otevřeno“ (návrh 35, bod 3; výchozí ano). */
  members_summary?: boolean;
  /**
   * Doby a úhel polohy podle času, jak je uživatel naposled zadal v této kartě. Platí ty v integraci Vi; zápis
   * sem jen dá HA vědět o změně, jinak by v okně karty nešlo Uložit (koment O148).
   */
  timed?: { open_s: number; close_s: number; tilt_deg?: number };
}

export interface CoverLock {
  entity?: string;
  op?: RuleOp;
  value?: string;
  text?: string;
  icon?: string;
  /** Co zamknout: otevírání (výchozí), zavírání, nebo obojí. */
  block?: "open" | "close" | "both";
}

export type CoverCmd = "open" | "stop" | "close";

/** Ovládání rolety v seznamu: šipky, šipky a posuvník, jen posuvník, svislý posuvník. */
export type CoverMemberControl = "arrows" | "both" | "slider" | "vertical";

export interface CoverMember {
  entity: string;
  name?: string;
  /** Vlastní ovládání této rolety (jinak podle Rozložení → Seznam rolet). */
  control?: CoverMemberControl;
  /** Písmo názvu a stavu této rolety (koment O145). */
  fonts?: { name?: TextStyle; value?: TextStyle };
}

/** Texty jen pro Rolety (Zámek, Robot a další karty z Rolet je nemají): písmo seznamu rolet (O144). */
export function coverTextSpecs(c: CoverCardConfig, members: boolean): TextSpec[] {
  if (c.layout === "compact" || c.layout === "minimal") return [];
  return [
    ...(members
      ? ([
          { id: "member_name", label: "cover.font_member_name", selector: ".cv-mtitle", sizeToken: "font-size-body", weightToken: "font-weight-label" },
          { id: "member_state", label: "cover.font_member_state", selector: ".cv-mstate", sizeToken: "font-size-small", weightToken: "font-weight-label" },
        ] as TextSpec[])
      : []),
  ];
}

/** Je to karta s roletou (cover), nebo jen se seznamem rolet? */
export const isCoverConfig = (c: Pick<CoverCardConfig, "entity" | "covers">): boolean =>
  c.entity ? COVER_DOMAINS.includes(c.entity.split(".")[0]) : Array.isArray(c.covers);

/**
 * Rolety seznamu: členové skupiny (hlavní entita je skupina), kteří nejsou v covers, a za nimi covers v jejich
 * pořadí (⠿ v editoru; když jsou v covers všichni členové skupiny, pořadí určuje celé covers). Bez opakování.
 */
export function coverMembers(groupMembers: unknown, c: Pick<CoverCardConfig, "covers" | "entity"> | undefined): CoverMember[] {
  const own = (Array.isArray(c?.covers) ? c!.covers : [])
    .map((x) => (typeof x === "string" ? { entity: x } : x && typeof x === "object" && typeof x.entity === "string" ? x : undefined))
    .filter((x): x is CoverMember => !!x && x.entity.length > 0);
  const g = (Array.isArray(groupMembers) ? groupMembers.map((x) => ({ entity: String(x) }) as CoverMember) : []).filter((x) => !own.some((o) => o.entity === x.entity));
  const out: CoverMember[] = [];
  for (const x of [...g, ...own]) {
    if (x.entity === c?.entity || out.some((o) => o.entity === x.entity)) continue;
    out.push(x);
  }
  return out;
}

/** Ovládání rolety v seznamu: vlastní, jinak podle rozložení seznamu. */
export function coverMemberControl(m: CoverMember, layout: CoverCardConfig["covers_layout"]): CoverMemberControl {
  if (m.control && ["arrows", "both", "slider", "vertical"].includes(m.control)) return m.control;
  return layout === "sliders" ? "both" : layout === "slider" ? "slider" : layout === "vertical" ? "vertical" : "arrows";
}

/** Meze polohy (0–100, min ≤ max); bez nich 0 a 100. */
export function coverLimits(c: Pick<CoverCardConfig, "min_position" | "max_position"> | undefined): [number, number] {
  const n = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : d);
  const lo = n(c?.min_position, 0);
  const hi = n(c?.max_position, 100);
  return lo <= hi ? [lo, hi] : [hi, lo];
}

/** Podmínky zamknutí jako seznam (jedna podmínka smí být objekt). */
export function coverLocks(lock: CoverCardConfig["lock"]): CoverLock[] {
  return (Array.isArray(lock) ? lock : lock ? [lock] : []).filter((x): x is CoverLock => !!x && typeof x === "object");
}

/** Splněné podmínky zamknutí, které zamykají daný směr (bez směru = všechny splněné). Chybná podmínka = nezamčeno. */
export function coverActiveLocks(hass: HomeAssistant | undefined, lock: CoverCardConfig["lock"], dir?: "open" | "close"): CoverLock[] {
  return coverLocks(lock).filter((l) => {
    if (!l.entity) return false;
    const b = l.block ?? "open";
    if (dir && b !== "both" && b !== dir) return false;
    const st = hass?.states?.[l.entity]?.state;
    if (st === undefined || st === "unavailable" || st === "unknown") return false;
    return ruleMatches({ op: l.op ?? "eq", value: l.value ?? "on" }, st);
  });
}

/** Je směr (výchozí otevírání) zamčený? */
export function coverLocked(hass: HomeAssistant | undefined, lock: CoverCardConfig["lock"], dir: "open" | "close" = "open"): boolean {
  return coverActiveLocks(hass, lock, dir).length > 0;
}

/** Co roleta umí: z supported_features, jinak podle atributů (starší nebo ukázkové entity). */
export function coverFeatures(attrs: Record<string, unknown> | undefined): { position: boolean; tilt: boolean; stop: boolean; open: boolean; close: boolean } {
  const a = attrs ?? {};
  const f = typeof a.supported_features === "number" ? a.supported_features : undefined;
  if (f === undefined)
    return { position: typeof a.current_position === "number", tilt: typeof a.current_tilt_position === "number", stop: true, open: true, close: true };
  return {
    position: (f & COVER_FEATURE.position) !== 0,
    tilt: (f & COVER_FEATURE.tilt) !== 0,
    stop: (f & (COVER_FEATURE.stop | COVER_FEATURE.stop_tilt)) !== 0,
    open: (f & (COVER_FEATURE.open | COVER_FEATURE.open_tilt)) !== 0,
    close: (f & (COVER_FEATURE.close | COVER_FEATURE.close_tilt)) !== 0,
  };
}

/** Výchozí předvolby polohy (skutečná poloha HA: 100 = otevřeno). */
export const COVER_PRESETS = [
  { key: "open", value: 100 },
  { key: "shade", value: 30 },
  { key: "closed", value: 0 },
] as const;

export class ViCoverCard extends ViModeCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(COVER_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    return { entity: ids.find((id) => id.startsWith("cover.")) ?? "" };
  }

  setConfig(config: CoverCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as CoverCardConfig;
    // Posuvník = poloha, ovladač (vždy jako posuvník) = natočení lamel; obojí na entitě karty.
    super.setConfig({
      ...c,
      slider_entity: c.entity,
      slider_attribute: "position",
      dial_entity: c.entity,
      dial_attribute: "tilt",
      dial_type: c.dial_type ?? "slider",
      elements: { ...c.elements, power_button: false, dial: c.elements?.tilt },
    } as CoverCardConfig);
  }

  private get cc(): CoverCardConfig {
    return (this.config ?? {}) as CoverCardConfig;
  }

  /** ↶ Vrátit: poloha a lamely před první změnou (sdílený díl parts/undo.ts, jeden záznam). */
  private cvUndo = new UndoController(this, () => ({
    id: "cv-undo",
    t: (k, v) => this.t(k, v),
    apply: (states) => this.applyCoverUndo(states),
  }));
  /** Lamely čekající na dojetí, nejdéle 2 minuty (předvolba poloha + lamely; po Vrátit má každá roleta svou hodnotu). */
  private pendingTilt: { value: number; entities: string[]; from: number }[] = [];
  /** Náhled posuvníku řádku seznamu během tažení. */
  private rowPreview: Record<string, number> = {};

  /** Rolety seznamu: členové skupiny + covers; bez skupiny je první hlavní roleta (každá jde ovládat zvlášť). */
  protected members(): CoverMember[] {
    const c = this.cc;
    const g = this.stateOf(c.entity)?.attributes?.entity_id;
    const list = coverMembers(g, c);
    return list.length && !Array.isArray(g) && c.entity ? [{ entity: c.entity }, ...list] : list;
  }

  /** Komu jdou hlavní příkazy: skupina sama, nebo hlavní roleta a rolety seznamu. */
  private targets(): string[] {
    const c = this.cc;
    if (!c.entity) return [];
    const group = Array.isArray(this.stateOf(c.entity)?.attributes?.entity_id);
    const own = Array.isArray(c.covers) ? coverMembers(undefined, c).map((m) => m.entity) : [];
    return group || !own.length ? [c.entity] : [c.entity, ...own];
  }

  /** Je směr zamčený (otevírání, nebo zavírání)? */
  private locked(dir: "open" | "close" = "open"): boolean {
    return coverLocked(this.hass, this.cc.lock, dir);
  }

  /** Překreslit i při změně rolet seznamu, automatiky, podmínek zamknutí a entit animací tlačítek (komenty 384, 385). */
  protected watchedEntities() {
    const c = this.cc;
    const rules = Object.values(c.button_rules ?? {}).flatMap((r) => (Array.isArray(r) ? r.map((x) => x?.entity) : []));
    const members = this.members().map((m) => m.entity);
    return [...super.watchedEntities(), ...members, c.automation, ...coverLocks(c.lock).map((l) => l.entity), ...rules, ...windowIds(c)];
  }

  /** Roleta jede (otevírá / zavírá se): předvolby se při průjezdu nerozsvěcují (koment 380). */
  protected presetsPaused(): boolean {
    return this.moving() !== undefined;
  }

  /** Zvolená předvolba: svítí, dokud k ní roleta jede (a chvíli po klepnutí, než se rozjede); pak rozhodne skutečná poloha (koment 392). */
  private presetGoal?: { name?: string; value?: number; type?: string; from: number };

  protected pinnedPreset(resolved: ResolvedItem[]): number | undefined {
    const g = this.presetGoal;
    if (!g) return undefined;
    if (this.moving() === undefined && Date.now() - g.from > 2500) {
      this.presetGoal = undefined;
      return undefined;
    }
    const i = resolved.findIndex((r) => r.name === g.name && r.value === g.value && r.target === g.type);
    return i >= 0 ? i : undefined;
  }

  private posOf(id: string | undefined): number | undefined {
    const p = id ? this.stateOf(id)?.attributes?.current_position : undefined;
    return typeof p === "number" ? p : undefined;
  }

  /** Novější příkaz uživatele (i Stop) nebo odpojení karty zastaví rozběhnuté Vrátit a zahodí čekající lamely. */
  private cancelUndo(): void {
    this.undoGen++;
    this.pendingTilt = [];
  }

  /** Zapamatuje polohu a lamely před změnou (jen první změna v okně ↶ Vrátit). */
  private snapshot(entities: string[]): void {
    this.cancelUndo();
    const states: UndoStates = {};
    for (const e of entities) {
      const a = this.stateOf(e)?.attributes ?? {};
      const x: Record<string, unknown> = {};
      if (typeof a.current_position === "number") x.current_position = a.current_position;
      if (typeof a.current_tilt_position === "number") x.current_tilt_position = a.current_tilt_position;
      states[e] = x;
    }
    const p = this.posOf(entities[0]);
    const text = typeof p === "number" ? `${this.cc.invert ? 100 - p : p} %` : this.stateText(this.mainStatus());
    this.cvUndo.push({ key: "pos", label: text, text, states, attrs: ["current_position", "current_tilt_position"] }, Number(this.cc.undo ?? 0));
  }

  private undoGen = 0;

  private async applyCoverUndo(states: UndoStates): Promise<void> {
    this.pendingTilt = [];
    const gen = ++this.undoGen;
    for (const [entity, x] of Object.entries(states)) {
      const pos = x.current_position as number | undefined;
      const tilt = x.current_tilt_position as number | undefined;
      // Vrácení polohy respektuje směrový zámek: směr z aktuální polohy, bez ní jakýkoli zamčený směr blokuje.
      if (pos !== undefined) {
        const now = this.stateOf(entity)?.attributes?.current_position;
        const blocked = typeof now === "number" ? (pos > now && this.locked("open")) || (pos < now && this.locked("close")) : this.locked("open") || this.locked("close");
        if (blocked) continue;
      }
      const moved = pos === undefined ? undefined : await this.callService("cover", "set_cover_position", { entity_id: entity, position: pos });
      if (!this.isConnected || gen !== this.undoGen) return;   // karta zmizela nebo začala novější změna během volání: nic nezařazovat ani nenačasovat
      if (tilt !== undefined) {
        if (moved === false) continue;   // poloha se neobnovila: lamely se nesmí pohnout samy
        if (pos !== undefined) this.pendingTilt.push({ value: tilt, entities: [entity], from: Date.now() });
        else {
          await this.callService("cover", "set_cover_tilt_position", { entity_id: entity, tilt_position: tilt });
          if (!this.isConnected || gen !== this.undoGen) return;
        }
      }
    }
    if (this.isConnected && this.pendingTilt.length) window.setTimeout(() => this.requestUpdate(), 1600);
  }

  protected renderUndo(): TemplateResult | typeof nothing {
    return this.cvUndo.render();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.cancelUndo();   // opožděné lamely by po návratu karty mohly jet staré roletě
  }

  /** Lamely předvolby po dojetí: roleta už nejede a od odeslání uplynula chvíle (nebo 2 minuty). */
  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    if (!this.pendingTilt.length) return;
    const now = Date.now();
    const ready = this.pendingTilt.filter((p) => {
      const moving = p.entities.some((e) => ["opening", "closing"].includes(String(this.stateOf(e)?.state)));
      return (now - p.from > 1500 && !moving) || now - p.from > 120_000;
    });
    if (!ready.length) return;
    this.pendingTilt = this.pendingTilt.filter((p) => !ready.includes(p));
    for (const p of ready) {
      void this.callService("cover", "set_cover_tilt_position", { entity_id: p.entities.length === 1 ? p.entities[0] : p.entities, tilt_position: p.value });
    }
  }

  /** Předvolba polohy s lamelami (bod 8): lamely po dojetí. */
  protected presetApplied(r: ResolvedItem): void {
    if (typeof r.tilt !== "number" || !this.feats().tilt) return;
    const v = this.cc.invert ? 100 - r.tilt : r.tilt;
    this.undoGen++;   // rozběhnuté Vrátit už lamely nepřidá
    this.pendingTilt = [{ value: v, entities: this.targets(), from: Date.now() }];
    window.setTimeout(() => this.requestUpdate(), 1600);
  }

  /** Předvolba s lamelami: „0 · Lamely 50“. */
  protected presetText(r: ResolvedItem): string | undefined {
    return typeof r.tilt === "number" && r.value !== undefined && this.feats().tilt ? `${r.value} · ${this.t("cover.tilt")} ${r.tilt}` : undefined;
  }

  protected async runPreset(r: ResolvedItem | undefined): Promise<void> {
    if (r) this.snapshot(this.targets());
    if (r && typeof r.value === "number" && (r.target === "slider" || r.target === "dial")) {
      this.presetGoal = { name: r.name, value: r.value, type: r.target, from: Date.now() };
      window.setTimeout(() => this.requestUpdate(), 2600);
    }
    return super.runPreset(r);
  }

  /** Svislý posuvník polohy jako okno: zakrytá část shora; otočený roste dolů. */
  protected sliderExtra(): Partial<SliderOptions> {
    const c = this.cc;
    if (c.vertical?.slider !== true) return {};
    // Jen procenta: měnící se název předvolby posouval svislý posuvník (koment 383).
    return { blind: c.blind_fill === "slats" ? "slats" : "solid", down: c.invert === true, hideValueName: true };
  }

  protected minimalPower(): boolean {
    return false;
  }

  protected minimalOffText(): string {
    const p = this.posOf(this.cc.entity);
    return typeof p === "number" ? `${this.cc.invert ? 100 - p : p} %` : this.stateText(this.mainStatus());
  }

  /** Štítky, které karta přidá sama před nastavené (splněné podmínky zamknutí). */
  protected extraChips(): StatusChip[] {
    const locks = coverActiveLocks(this.hass, this.cc.lock);
    // Okno, které už zamyká zavírání, má štítek zamknutí (jinak by byl dvakrát).
    const win = windowChip((k, v) => this.t(k, v), this.hass, this.cc).filter((w) => !locks.some((l) => l.entity === w.entity));
    return [...locks.map((lk) => {
      const st = this.stateOf(lk.entity);
      const unit = typeof st?.attributes?.unit_of_measurement === "string" ? ` ${st.attributes.unit_of_measurement}` : "";
      const val = st && !["on", "off"].includes(st.state) ? ` · ${st.state}${unit}` : "";
      const b = lk.block ?? "open";
      const def = this.t(b === "open" ? "cover.locked" : `cover.locked_${b}`);
      return { kind: "custom", entity: lk.entity, name: `${lk.text || def}${val}`, icon: lk.icon || "mdi:lock-alert", color: "var(--vi-status-warn, #ffb43a)", show: "always" } as StatusChip;
    }), ...win, ...this.deviceExtraChips()];
  }

  private tOr(key: string, fallback: string): string {
    const v = this.t(key);
    return v === key ? fallback : v;
  }

  protected feats() {
    return coverFeatures(this.stateOf(this.cc.entity)?.attributes as Record<string, unknown> | undefined);
  }

  getCardSize(): number {
    return this.cc.layout === "compact" || this.cc.layout === "minimal" ? 1 : 4;
  }

  getGridOptions() {
    const c = this.cc;
    const name = this.cardTitle();
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(170, textPx(name, 15) + 40), "quarter"), min_columns: 3, rows: "auto" }, "quarter");
    if (c.layout === "compact") return withWidth(c.width, { columns: autoColumns(52 + Math.max(textPx(name, 18), textPx(this.stateText(this.mainStatus()), 14)) + 3 * 46 + 48, "third"), min_columns: 4, rows: "auto" }, "third");
    // Normální: tři tlačítka s nápisy a posuvník s popiskem „Poloha · Stín · 30 %“.
    return withWidth(c.width, { columns: autoColumns(300, "third"), min_columns: 4, rows: "auto" }, "third");
  }

  /** Otočení: posuvník a předvolby ukazují zavření (100 − poloha). */
  private flip(key: string): boolean {
    return this.cc.invert === true && (key === "slider" || key === "dial");
  }

  protected num(id: string | undefined, key: string) {
    const f = this.feats();
    if ((key === "slider" && !f.position) || (key === "dial" && !f.tilt)) return undefined;
    const n = super.num(id, key);
    if (!n) return n;
    const v = this.flip(key) ? 100 - n.value : n.value;
    if (key !== "slider") return { ...n, value: v };
    // Meze polohy (bod 5): posuvník a předvolby se drží v rozsahu.
    const [lo, hi] = coverLimits(this.cc);
    const [min, max] = this.flip(key) ? [100 - hi, 100 - lo] : [lo, hi];
    return { ...n, min, max, value: Math.min(max, Math.max(min, v)) };
  }

  /** Roleta se během tažení nerozjíždí. */
  protected liveDrag(): false {
    return false;
  }

  protected async setNumber(id: string | undefined, key: string, value: number): Promise<void> {
    // Posuvník posílá svou hodnotu; při otočení se převede na polohu HA (držená hodnota je pak také poloha HA).
    let v = this.flip(key) ? 100 - value : value;
    if (key === "slider") {
      const [lo, hi] = coverLimits(this.cc);
      v = Math.min(hi, Math.max(lo, v));
      // Zamknutí (bod 9): při zamčeném otevírání jde poloha jen dolů, při zamčeném zavírání jen nahoru.
      // Směr se vyhodnotí pro každý cíl zvlášť; cíl s neznámou polohou je při jakémkoli zámku zablokovaný.
      const lo2 = this.locked("open");
      const lc2 = this.locked("close");
      if (lo2 || lc2) {
        // Nativní skupina HA pošle polohu každému členovi: hlídají se členové (skupina sama má jen souhrnnou polohu).
        const all = coverMembersDeep(this.hass?.states, this.targets());
        const ids = all.filter((e) => !Array.isArray(this.stateOf(e)?.attributes?.entity_id));
        const blocked = (ids.length ? ids : [this.cc.entity]).some((e) => {
          const now = this.posOf(e);
          return now === undefined ? true : (lo2 && v > now) || (lc2 && v < now);
        });
        if (blocked) {
          this.requestUpdate();
          return;
        }
      }
    }
    const targets = this.targets();
    this.snapshot(targets);
    if (targets.length > 1 && (key === "slider" || key === "dial")) {
      this.hold(key, v);
      await this.callService("cover", key === "slider" ? "set_cover_position" : "set_cover_tilt_position", { entity_id: targets, [key === "slider" ? "position" : "tilt_position"]: v }, [key]);
      return;
    }
    return super.setNumber(id, key, v);
  }

  /** Popisky posuvníků: Poloha (při otočení Zavření) a Lamely. */
  protected sliderNameDefault(): string {
    return this.t(this.cc.invert ? "cover.closing_amount" : "cover.position");
  }

  protected dialNameDefault(): string {
    return this.cc.tilt_name ?? this.t("cover.tilt");
  }

  /** Předvolby polohy (Otevřeno, Stín, Zavřeno); roleta jen s lamelami dostane předvolby lamel. */
  protected defaultPresets(): ActionItem[] {
    const f = this.feats();
    const inv = this.cc.invert === true;
    if (f.position) return COVER_PRESETS.map((p) => ({ type: "slider", name: this.t(`cover.preset_${p.key}`), value: inv ? 100 - p.value : p.value }) as ActionItem);
    if (f.tilt) return COVER_PRESETS.map((p) => ({ type: "dial", name: this.t(`cover.tilt_${p.key}`), value: inv ? 100 - p.value : p.value }) as ActionItem);
    return [];
  }

  protected sectionDefaults(): CardSection[] {
    return ["values", "modes", "slider", "dial", "presets", "auto", "covers"];
  }

  /** Stav: Otevřeno / Zavírá se… a poloha v %. */
  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const st = this.stateOf(this.cc.entity);
    const raw = st?.state ?? "";
    const word = this.hass?.localize?.(`component.cover.entity_component._.state.${raw}`) || this.tOr(`cover.state_${raw}`, raw);
    const pos = st?.attributes?.current_position;
    const showPos = typeof pos === "number" && raw !== "closed" && !(raw === "open" && pos === 100);
    const members = this.membersShown() && this.cc.members_summary !== false ? this.members() : [];
    const openN = members.filter((m) => ["open", "opening"].includes(String(this.stateOf(m.entity)?.state))).length;
    const auto = this.cc.automation && this.cc.elements?.automation !== false && this.stateOf(this.cc.automation)?.state === "on" ? this.t("cover.auto_on") : "";
    // Poloha podle času (koment O86): u lamel i úhel natočení.
    const deg = st?.attributes?.tilt_degrees;
    const degText = !members.length && typeof deg === "number" && raw !== "closed" ? `${Math.round(deg)}°` : "";
    const text = [members.length ? this.t("cover.members_open", { open: String(openN), all: String(members.length) }) : word, !members.length && showPos ? `${pos} %` : "", degText, auto]
      .filter(Boolean)
      .join(" · ");
    const own = this.cc.state_text;
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  /** Ikona podle druhu a stavu (vlastní ikona má přednost). */
  protected headerIcon(icon: string): string {
    const c = this.cc;
    if (c.icon) return icon;
    const st = this.stateOf(c.entity);
    if (typeof st?.attributes?.icon === "string") return icon;
    return coverIcon(st?.attributes?.device_class as string | undefined, this.mainStatus() === "on");
  }

  /** Ťuknutí na ikonu minimalistické podoby s posuvníkem: otevřít / zavřít. */
  protected async togglePower(): Promise<void> {
    return this.press(this.mainStatus() === "on" ? "close" : "open");
  }

  /** Příkaz teď nesmí odejít (Zámek a vrata: jedno relé; koment O306). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected moveBlocked(_cmd: CoverCmd): boolean {
    return false;
  }

  /** Zvýrazněné tlačítko: směr jízdy. */
  protected activeCmd(): CoverCmd | undefined {
    return this.moving();
  }

  protected moving(): "open" | "close" | undefined {
    const s = this.stateOf(this.cc.entity)?.state;
    return s === "opening" ? "open" : s === "closing" ? "close" : undefined;
  }

  /** Otevřít / Stop / Zavřít (potvrzení jako zapnutí / vypnutí, třeba u garážových vrat). */
  /** Úzká dlaždice: po klepnutí na Stop zůstane Stop chvíli na místě, aby jeho bliknutí bylo vidět (koment 396). */
  private stopHeld?: { dir: "open" | "close"; until: number };

  /** Potvrzení Otevřít / Zavřít (celá karta i jednotlivá roleta v seznamu). */
  protected async confirmMove(entities: string | string[], cmd: CoverCmd, name: string, state: string, base?: ConfirmConfig): Promise<boolean> {
    // Garáž, brána a dveře: bez vlastního nastavení platí výchozí z Nastavení Vi (Chování → Potvrzení); stačí jedna taková roleta mezi ovládanými.
    // Skupina krytů HA nese členy v atributu entity_id: citlivý může být až člen.
    const all = coverMembersDeep(this.hass?.states, [entities].flat());
    const sensitive = all.some((e) => ["garage", "gate", "door"].includes(String(this.stateOf(e)?.attributes?.device_class ?? "")));
    const conf = sensitiveConfirm(base ?? this.cc.confirm, sensitive && this.tokenValue("confirm-sensitive") === "always");
    const text = confirmText(conf, cmd === "open" ? "turn_on" : "turn_off", { turn_on: this.t("cover.confirm_open"), turn_off: this.t("cover.confirm_close") }, { name, state });
    if (!text && !this.inConfirmHours(cmd === "open")) return true;
    return this.confirmGate(text, cmd === "open", { name });
  }

  protected async press(cmd: CoverCmd): Promise<void> {
    if (cmd === "stop") this.cancelUndo();   // Otevřít a Zavřít ruší Vrátit až po potvrzení a kontrole zámku (snapshot)
    const c = this.cc;
    if (!c.entity || this.moveBlocked(cmd)) return;
    const mv0 = this.moving();
    if (cmd === "stop" && mv0) {
      this.stopHeld = { dir: mv0, until: Date.now() + 1600 };
      window.setTimeout(() => this.requestUpdate(), 1650);
    }
    const f = this.feats();
    const tiltOnly = !f.position && f.tilt;
    if (cmd !== "stop") {
      if (!(await this.confirmMove([c.entity, ...this.targets()], cmd, this.cardTitle(), this.stateText(this.mainStatus())))) return;
    }
    // Znovu po dotazu: stav se mezitím mohl změnit.
    if ((cmd !== "stop" && this.locked(cmd)) || this.moveBlocked(cmd)) return;
    const targets = this.targets();
    const entity_id = targets.length === 1 ? targets[0] : targets;
    if (cmd !== "stop") this.snapshot(targets);
    // Meze (bod 5): Otevřít / Zavřít jede jen na mez (výchozí), když roleta umí polohu.
    const [lo, hi] = coverLimits(c);
    if (cmd !== "stop" && f.position && c.limit_buttons !== false && (cmd === "open" ? hi < 100 : lo > 0)) {
      await this.callService("cover", "set_cover_position", { entity_id, position: cmd === "open" ? hi : lo });
      return;
    }
    const svc = cmd === "stop" ? (tiltOnly ? "stop_cover_tilt" : "stop_cover") : `${cmd}_cover${tiltOnly ? "_tilt" : ""}`;
    await this.callService("cover", svc, { entity_id });
  }

  /** Ikona tlačítka: kreslená ikona Vi (bod 10), nebo klasická. */
  private cmdIcon(cmd: CoverCmd): string {
    const classic = this.tokenValue("icon-style") === "classic";
    return classic ? { open: "mdi:arrow-up", stop: "mdi:stop", close: "mdi:arrow-down" }[cmd] : `vi:cover-${cmd}`;
  }

  /** Řada tlačítek: jen ta, která roleta umí; Stop jen u rolet, které umí zastavit. */
  protected buttons(show: "both" | "icon" | "text", small = false): TemplateResult | typeof nothing {
    const c = this.cc;
    const f = this.feats();
    const st = this.stateOf(c.entity);
    const off = !st || st.state === "unavailable" || st.state === "unknown";
    const anim = (cmd: CoverCmd) => {
      const r = ruleStyle(pickRule(c.button_rules?.[cmd], this.hass, c.entity));
      return { cls: `${r.cls}${cmd !== "stop" && this.locked(cmd) || (this.moveBlocked(cmd) && this.activeCmd() !== cmd) ? " locked" : ""}`, style: r.style };
    };
    // Co už platí, říká tlačítko stavem („Otevřeno“, „Zavřeno“; koment O321); napůl otevřená roleta jde dál otevřít.
    const pos = st?.attributes?.current_position;
    const done = show === "icon" || (small && c.layout === "minimal") ? undefined : st?.state === "closed" ? "close" : st?.state === "open" && (typeof pos !== "number" || pos >= 100) ? "open" : undefined;
    const text = (cmd: CoverCmd) => this.t(cmd !== done ? `cover.${cmd}` : cmd === "open" ? "cover.state_open" : "cover.state_closed");
    const item = (cmd: CoverCmd) => ({ id: cmd, label: text(cmd), icon: this.cmdIcon(cmd), show, ...anim(cmd), disabled: this.moveBlocked(cmd) });
    const items = [f.open ? item("open") : undefined, f.stop ? item("stop") : undefined, f.close ? item("close") : undefined].filter(
      (x): x is ReturnType<typeof item> => !!x,
    );
    if (!items.length) return nothing;
    const held = this.stopHeld && this.stopHeld.until > Date.now() ? this.stopHeld.dir : undefined;
    const mv = this.moving() ?? held;
    return html`<div class="cbar ${small ? "small" : ""} ${mv ? `mv-${mv}` : ""} ${st?.state === "closed" ? "st-closed" : "st-open"}">${renderModes({
      items,
      active: this.activeCmd(),
      label: this.t("cover.buttons"),
      width: small ? "inline" : c.buttons?.width,
      animate: c.buttons?.animate,
      lang: this.hass?.locale?.language ?? this.hass?.language,
      disabled: off,
      flash: true,
      onSelect: (id) => void this.press(id as CoverCmd),
    })}</div>`;
  }

  /** Je seznam rolet vidět (skupina nebo covers:, normální podoba)? */
  protected membersShown(): boolean {
    const c = this.cc;
    return c.layout !== "compact" && c.layout !== "minimal" && c.covers_layout !== "hidden" && c.elements?.covers !== false && this.members().length > 0;
  }

  /** Posuvník rolety v seznamu (poloha nebo lamely), vodorovný tenký, nebo svislý jako okno. */
  private memberSlider(m: CoverMember, name: string, kind: "pos" | "tilt", vertical: boolean): TemplateResult | typeof nothing {
    const c = this.cc;
    const st = this.stateOf(m.entity);
    const a = st?.attributes ?? {};
    const raw = a[kind === "pos" ? "current_position" : "current_tilt_position"];
    const cur = typeof raw === "number" ? raw : undefined;
    const key = `${m.entity}|${kind}`;
    const inv = c.invert === true;
    const sv = this.rowPreview[key] ?? (cur !== undefined ? (inv ? 100 - cur : cur) : 0);
    return renderSlider({
      min: 0,
      max: 100,
      step: 1,
      value: sv,
      label: kind === "tilt" ? (vertical ? `${this.t("cover.tilt")} – ${name}` : this.t("cover.tilt")) : name,
      // Lamely: ve sloupci značka ∠ u hodnoty, v řádku popisek „Lamely“ (odliší je od polohy).
      hideLabel: vertical || kind === "pos",
      hideValue: !vertical && kind === "pos",
      valueText: kind === "tilt" && vertical ? `∠ ${sv} %` : `${sv} %`,
      ticks: [],
      active: st?.state !== "closed",
      look: this.sliderLookFor(kind === "pos" ? "slider" : "dial_slider"),
      vars: this.sliderVars(kind === "pos" ? "slider" : "dial_slider"),
      vertical,
      ...(vertical && kind === "pos" ? { blind: c.blind_fill === "slats" ? ("slats" as const) : ("solid" as const), down: inv } : {}),
      // Posuvník v řádku je tenčí (jako u světel v seznamu a v kartě Entity).
      size: vertical ? undefined : `var(${cssVar("size-member-slider")}, ${TOKEN_DEFAULTS["size-member-slider"]})`,
      onInput: (v: number) => {
        this.rowPreview = { ...this.rowPreview, [key]: v };
        this.requestUpdate();
      },
      // Tah převzalo rolování: náhled pryč, jinak by řádek dál nesledoval skutečnou polohu.
      onCancel: () => {
        const rest = { ...this.rowPreview };
        delete rest[key];
        this.rowPreview = rest;
        this.requestUpdate();
      },
      live: false,
      onCommit: async (v: number) => {
        const rest = { ...this.rowPreview };
        delete rest[key];
        this.rowPreview = rest;
        const target = inv ? 100 - v : v;
        if (kind === "pos") {
          // Směr z aktuální polohy; bez ní podle cíle. Zamčený směr neodešle nic, ostatní jdou přes stejné potvrzení jako šipky.
          const dirOf = (): "open" | "close" | undefined => {
            const now = this.stateOf(m.entity)?.attributes?.current_position;
            return typeof now !== "number" ? (target > 0 ? "open" : "close") : target > now ? "open" : target < now ? "close" : undefined;
          };
          const blockedFor = (d: "open" | "close" | undefined) => {
            const known = typeof this.stateOf(m.entity)?.attributes?.current_position === "number";
            return known ? d !== undefined && this.locked(d) : this.locked("open") || this.locked("close");
          };
          const dir = dirOf();
          if (blockedFor(dir)) return void this.requestUpdate();
          if (dir && !(await this.confirmMove(m.entity, dir, name, String(st?.state ?? "")))) return void this.requestUpdate();
          // Za čekání v dialogu se roleta mohla rozjet: směr se přepočítá z čerstvého stavu a musí sedět s potvrzeným.
          const again = dirOf();
          if (dir && again !== dir) return void this.requestUpdate();
          if (blockedFor(again)) return void this.requestUpdate();
        }
        this.snapshot([m.entity]);
        void this.callService("cover", kind === "pos" ? "set_cover_position" : "set_cover_tilt_position", { entity_id: m.entity, [kind === "pos" ? "position" : "tilt_position"]: target });
      },
    });
  }

  /**
   * Seznam rolet (bod 1, komenty 398 a 402): u každé rolety šipky, posuvník, obojí, nebo svislý posuvník
   * (svislé jdoucí za sebou stojí vedle sebe); volitelně i lamely. Název = podrobnosti.
   */
  private renderMembers(): TemplateResult | typeof nothing {
    if (!this.membersShown()) return nothing;
    const c = this.cc;
    const blocks: { vertical: boolean; items: TemplateResult[] }[] = [];
    for (const m of this.members()) {
      const st = this.stateOf(m.entity);
      const f = coverFeatures(st?.attributes as Record<string, unknown> | undefined);
      const name = m.name || (typeof st?.attributes?.friendly_name === "string" ? st.attributes.friendly_name : m.entity);
      const off = !st || st.state === "unavailable" || st.state === "unknown";
      const raw = st?.state ?? "unavailable";
      const word = off ? this.t("card.unavailable") : this.hass?.localize?.(`component.cover.entity_component._.state.${raw}`) || this.tOr(`cover.state_${raw}`, raw);
      const pos = typeof st?.attributes?.current_position === "number" ? (st.attributes.current_position as number) : undefined;
      const posText = pos !== undefined && raw !== "closed" && !(raw === "open" && pos === 100) ? `${c.invert ? 100 - pos : pos} %` : "";
      const moving = raw === "opening" ? "open" : raw === "closing" ? "close" : undefined;
      let ctl = coverMemberControl(m, c.covers_layout);
      // Roleta bez polohy (vrata, jen lamely) má vždy šipky.
      if (!f.position) ctl = "arrows";
      const tilt = c.covers_tilt === true && f.tilt && !off;
      const np = press(() => this.moreInfoOf(m.entity));
      const nameEl = (cls: string, stateShown = true) => html`<span
        class=${cls}
        role="button"
        tabindex="0"
        @pointerdown=${np.down}
        @pointermove=${np.move}
        @pointerup=${np.up}
        @pointercancel=${np.up}
        @click=${np.click}
        @keydown=${np.keydown}
        ><span class="cv-mtitle">${name}</span>${stateShown ? html`<span class="cv-mstate">${[word, posText].filter(Boolean).join(" · ")}</span>` : nothing}</span
      >`;
      if (ctl === "vertical" && !off) {
        const item = html`<div class="cv-col ${raw === "closed" ? "" : "on"}" role="listitem" data-m=${m.entity}>
          <div class="cv-vpair">${this.memberSlider(m, name, "pos", true)}${tilt ? this.memberSlider(m, name, "tilt", true) : nothing}</div>
          ${nameEl("cv-mname cv-cname", false)}
        </div>`;
        const last = blocks[blocks.length - 1];
        if (last?.vertical) last.items.push(item);
        else blocks.push({ vertical: true, items: [item] });
        continue;
      }
      const send = async (cmd: CoverCmd) => {
        if (cmd !== "stop" && this.locked(cmd)) return;
        if (cmd !== "stop" && !(await this.confirmMove(m.entity, cmd, name, word))) return;
        if (cmd !== "stop" && this.locked(cmd)) return;   // blokace mohla začít platit během dotazu
        if (cmd !== "stop") this.snapshot([m.entity]);
        else this.cancelUndo();
        const tiltOnly = !f.position && f.tilt;
        const svc = cmd === "stop" ? (tiltOnly ? "stop_cover_tilt" : "stop_cover") : `${cmd}_cover${tiltOnly ? "_tilt" : ""}`;
        void this.callService("cover", svc, { entity_id: m.entity });
      };
      const items = (["open", "stop", "close"] as CoverCmd[])
        .filter((k) => (k === "open" ? f.open : k === "stop" ? f.stop : f.close))
        .map((k) => ({ id: k, label: `${this.t(`cover.${k}`)} – ${name}`, icon: this.cmdIcon(k), show: "icon" as const, cls: k !== "stop" && this.locked(k) ? "locked" : "" }));
      const arrows = ctl === "arrows" || ctl === "both" || off;
      const slider = (ctl === "slider" || ctl === "both") && !off;
      const row = html`<div class="cv-member ${raw === "closed" || off ? "" : "on"}" role="listitem" data-m=${m.entity}>
        <div class="cv-mrow">
          ${nameEl("cv-mname")}
          ${arrows
            ? html`<div class="cbar small">
                ${renderModes({ items, active: moving, label: name, width: "inline", animate: c.buttons?.animate, disabled: off, flash: true, onSelect: (id) => void send(id as CoverCmd) })}
              </div>`
            : nothing}
        </div>
        ${slider ? this.memberSlider(m, name, "pos", false) : nothing}
        ${tilt ? this.memberSlider(m, name, "tilt", false) : nothing}
      </div>`;
      const last = blocks[blocks.length - 1];
      if (last && !last.vertical) last.items.push(row);
      else blocks.push({ vertical: false, items: [row] });
    }
    return html`<div class="cv-members" role="list">
      ${blocks.map((b) => (b.vertical ? html`<div class="cv-cols">${b.items}</div>` : b.items))}
    </div>`;
  }

  /** Automatika stínění (bod 4): řádek s přepínačem Vi. */
  private renderAutomation(): TemplateResult | typeof nothing {
    const c = this.cc;
    if (!c.automation || c.elements?.automation === false) return nothing;
    const st = this.stateOf(c.automation);
    const label = c.automation_name || this.t("cover.auto");
    const dom = c.automation.split(".")[0];
    const np = press(() => this.moreInfoOf(c.automation));
    return html`<div class="cv-auto">
      <vi-icon class="cv-aicon" .icon=${"mdi:sun-clock"} ?on=${st?.state === "on"} still></vi-icon>
      <span
        class="cv-aname"
        role="button"
        tabindex="0"
        @pointerdown=${np.down}
        @pointermove=${np.move}
        @pointerup=${np.up}
        @pointercancel=${np.up}
        @click=${np.click}
        @keydown=${np.keydown}
        >${label}</span
      >
      ${renderPowerSwitch({
        look: switchLook((n) => this.tokenValue(n)),
        on: st?.state === "on",
        label,
        texts: { on: this.t("looks.sw_on"), off: this.t("looks.sw_off") },
        disabled: !st || st.state === "unavailable",
        onTap: () => void this.callService(["automation", "input_boolean", "switch"].includes(dom) ? dom : "homeassistant", "toggle", { entity_id: c.automation }),
      })}
    </div>`;
  }

  protected extraPart(p: CardSection): unknown {
    if (p === "modes") {
      const b = this.cc.elements?.buttons === false ? nothing : this.buttons(this.cc.buttons_show ?? "both");
      const u = this.renderUndo();
      return b === nothing && u === nothing ? nothing : html`${b}${u}`;
    }
    if (p === "covers") return this.renderMembers();
    if (p === "auto") return this.renderAutomation();
    return super.extraPart(p);
  }

  protected textSpecs(): TextSpec[] {
    const c = this.cc;
    return isCoverConfig(c) ? [...super.textSpecs(), ...coverTextSpecs(c, this.membersShown())] : super.textSpecs();
  }

  /** Písmo karty a navíc názvů a stavů jednotlivých rolet seznamu. */
  protected textEntries() {
    const out = super.textEntries();
    for (const m of coverMembers(undefined, this.cc)) {
      if (!m.fonts || !/^[\w.]+$/.test(m.entity)) continue;
      out.push({ selector: `[data-m="${m.entity}"] .cv-mtitle`, style: m.fonts.name, svg: false });
      out.push({ selector: `[data-m="${m.entity}"] .cv-mstate`, style: m.fonts.value, svg: false });
    }
    return out;
  }

  /** Bez hlavní entity: název karty, výchozí „Rolety“. */
  protected cardTitle(): string {
    return this.cc.entity ? super.cardTitle() : this.cc.name || this.t("cover.list_title");
  }

  /**
   * Jen seznam rolet (bez hlavní entity, 2. 12. 2026): záhlaví „3 z 4 otevřeno“, štítky, automatika,
   * další hodnoty, ↶ Vrátit a seznam rolet; bez hlavních tlačítek, posuvníků a předvoleb.
   */
  private renderListOnly(): TemplateResult {
    const c = this.cc;
    const members = this.members();
    const openN = members.filter((m) => ["open", "opening"].includes(String(this.stateOf(m.entity)?.state))).length;
    const on = openN > 0;
    const title = this.cardTitle();
    const first = this.stateOf(members[0]?.entity);
    const icon = c.icon || coverIcon(first?.attributes?.device_class as string | undefined, on);
    const tile = this.tokenValue("icon-visible") === "off"
      ? nothing
      : renderTile({ icon, tileOn: on, iconOn: on, tileRanim: this.iconRanim(), classicIcons: this.tokenValue("icon-style") === "classic", image: c.image, title, stateText: "", buttons: [], infoLabel: this.t("card.more") }, () => undefined, () => undefined);
    const state = this.t("cover.members_open", { open: String(openN), all: String(members.length) });
    const auto = c.automation && c.elements?.automation !== false && this.stateOf(c.automation)?.state === "on" ? this.t("cover.auto_on") : "";
    const text = [state, auto].filter(Boolean).join(" · ");
    return html`<div class="card cover ${this.hlClass()} ${on ? "on" : "off"}" part="card" style=${this.cardStyle() + this.selBgStyle()}>
      ${this.statusAt("top")}
      <div class="head" part="head">
        <div class="info">
          ${tile}
          <div class="titles">
            ${this.textShown("name") ? html`<div class="title" part="title">${title}</div>` : nothing}
            ${this.textShown("state") ? html`<div class="status" part="status"><span class="stg"><span class="dot" part="dot"></span><span class="state" part="state">${c.state_text ? c.state_text.replace(/\{state\}/g, text) : text}</span></span></div>` : nothing}
          </div>
        </div>
      </div>
      ${this.renderValueRow()} ${this.renderAutomation()} ${this.renderMembers()} ${this.renderUndo()}
      ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
    </div>`;
  }

  /** Zjednodušená (jeden řádek se šipkami) a minimalistická (dlaždice se šipkami) podoba. */
  protected renderCard(): TemplateResult {
    const c = this.cc;
    // Bez hlavní entity, jen se seznamem rolet: karta je jen seznam.
    if (!c.entity && this.members().length) return this.renderListOnly();
    // Minimalistická s posuvníkem (bod 7): podoba karty Režim (ikona + posuvník polohy).
    const minSlider = c.layout === "minimal" && c.minimal?.control === "slider" && this.feats().position;
    if ((c.layout !== "compact" && c.layout !== "minimal") || minSlider) return super.renderCard();
    const status = this.mainStatus();
    if (status === "none") return this.renderMessage(this.t("card.no_entity"));
    const unavailable = status === "unavailable" || status === "missing";
    const on = status === "on";
    const title = this.cardTitle();
    const icon = this.headerIcon((status === "off" && c.icon_off) || c.icon || (typeof this.stateOf(c.entity)?.attributes?.icon === "string" ? (this.stateOf(c.entity)!.attributes.icon as string) : "") || "mdi:window-shutter");
    const info = () => this.openMoreInfo();
    const iconG = this.gestures("icon", c.entity, title, info);
    const nameG = this.gestures("name", c.entity, title, info);
    const tp = press(nameG.tap, nameG.hold);
    const tile = this.tokenValue("icon-visible") === "off"
      ? nothing
      : renderTile({ icon, tileOn: on, iconOn: on, tileRanim: this.iconRanim(), classicIcons: this.tokenValue("icon-style") === "classic", image: c.image, title, stateText: "", buttons: [], infoLabel: this.t("card.more") }, iconG.tap, iconG.hold);
    const minimal = c.layout === "minimal";
    const pos = this.stateOf(c.entity)?.attributes?.current_position;
    const minState = unavailable ? this.t("card.unavailable") : typeof pos === "number" ? `${c.invert ? 100 - pos : pos} %` : this.stateText(status);
    return html`<div class="card cover ${this.hlClass()} ${minimal ? "min cmin" : "compact ccompact"} ${on ? "on" : "off"} ${unavailable ? "unavailable" : ""}" part="card" style=${this.cardStyle() + this.selBgStyle()}>
      ${this.statusAt("top", minimal)}
      <div class=${minimal ? "ccol" : "head"} part="head">
        <div class="info">
          ${tile}
          <div class="titles" role="button" tabindex="0" @pointerdown=${tp.down} @pointermove=${tp.move} @pointerup=${tp.up} @pointercancel=${tp.up} @click=${tp.click} @contextmenu=${tp.contextmenu} @keydown=${tp.keydown}>
            ${this.textShown("name") ? html`<div class="title" part="title">${title}</div>` : nothing}
            ${this.textShown("state") ? html`<div class="status" part="status"><span class="stg"><span class="dot" part="dot"></span><span class="state" part="state">${minimal ? minState : this.stateText(status)}</span></span></div>` : nothing}
          </div>
        </div>
        ${c.elements?.buttons === false ? nothing : this.buttons("icon", true)}
      </div>
      ${minimal ? nothing : this.renderUndo()}
      ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
    </div>`;
  }

  static styles = [
    ...ViModeCard.styles,
    css`
      /* Malé podoby: šipky jen jako ikony v úzkém panelu, název dostane víc místa. */
      /* Tři tlačítka vždy v jedné řadě (i na úzké kartě), stejně široká. */
      .cbar .modes.fill {
        flex-wrap: nowrap;
      }
      .cbar .modes.fill .mode {
        flex: 1 1 0;
        min-width: 0;
      }
      /* Úzká karta: menší odsazení, aby se tučný nápis vybraného tlačítka („Otevřít“) nedělil uprostřed slova. */
      @container (max-width: 300px) {
        .cbar .modes.fill .mode {
          /* Delší slovo („Otevřeno“) dostane víc místa než Stop. */
          flex: 1 1 auto;
          gap: 3px;
          padding: 0 3px;
        }
      }
      .cbar.small .modes {
        margin-top: 0;
        flex-wrap: nowrap;
        gap: 0;
        padding: ${tv("space-gap-small")};
      }
      .cbar.small .modes .mode {
        flex: 0 0 ${tv("size-touch")};
        min-width: 0;
        padding: 0;
      }
      .card.cover .info {
        min-width: 0;
      }
      .ccompact .head {
        align-items: center;
        gap: ${tv("space-row")};
      }
      .ccompact .info,
      .ccompact .titles,
      .ccompact .stg {
        flex: 1;
        min-width: 0;
      }
      .ccompact .title,
      .ccompact .status,
      .ccompact .state {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      /* Záře tečky stavu uvnitř ořezu (#444, #447): odsazení kolem textu, polohu vrátí záporný okraj. */
      .ccompact .status {
        padding: calc(${tv("size-dot-glow")} + 2px);
        margin: calc(${tv("space-status-top")} - calc(${tv("size-dot-glow")} + 2px)) calc(-1 * calc(${tv("size-dot-glow")} + 2px)) calc(-1 * calc(${tv("size-dot-glow")} + 2px));
      }
      .ccompact .cbar {
        flex: none;
      }
      /* Úzká zjednodušená karta: šipky pod názvem na celou šířku, název zůstane čitelný. */
      @container (max-width: 300px) {
        .ccompact .head {
          flex-wrap: wrap;
        }
        .ccompact .info {
          flex-basis: 100%;
        }
        .ccompact .cbar {
          flex: 1 1 100%;
        }
        .ccompact .cbar.small .modes {
          justify-content: space-around;
          width: auto;
        }
      }
      /* Zamčené otevírání (bod 9): tlačítko Otevřít je ztlumené a nereaguje. */
      .mode.locked {
        opacity: 0.4;
        pointer-events: none;
      }
      .cv-member .slider {
        margin-top: ${tv("space-gap-small")};
        padding: 0 ${tv("space-preset-x")} ${tv("space-status-top")} 0;
      }
      /* Svislé posuvníky rolet vedle sebe (koment 398): pod každým název a stav; víc rolet se zalomí. */
      .cv-cols {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-around;
        gap: ${tv("space-row")};
        padding: ${tv("space-gap-small")} 0;
      }
      .cv-col {
        display: grid;
        justify-items: center;
        gap: ${tv("space-gap-small")};
        min-width: ${tv("size-touch")};
        max-width: calc(${tv("size-touch")} * 2.4);
        color: ${tv("color-text-muted")};
      }
      .cv-col.on {
        color: ${tv("color-text")};
      }
      .cv-vpair {
        display: flex;
        gap: ${tv("space-gap-small")};
      }
      .cv-cname {
        max-width: 100%;
        text-align: center;
      }
      .cv-member .cbar {
        flex: none;
      }
      /* Úzká karta: šipky řádku pod názvem, název zůstane čitelný. */
      @container (max-width: 300px) {
        .cv-mrow {
          flex-wrap: wrap;
          padding-top: ${tv("space-gap-small")};
        }
        .cv-mname {
          flex-basis: 100%;
        }
        .cv-member .cbar {
          flex: 1 1 100%;
        }
        .cv-member .cbar .modes {
          justify-content: space-around;
          width: auto;
        }
      }
      /* Automatika stínění (bod 4): řádek s přepínačem. */
      .cv-auto {
        display: flex;
        align-items: center;
        gap: ${tv("space-row")};
        margin-top: ${tv("space-section")};
        min-height: ${tv("size-touch")};
      }
      .cv-aicon {
        flex: none;
        --vi-icon-size: ${tv("size-button-icon")};
      }
      .cv-aname {
        flex: 1;
        min-width: 0;
        cursor: pointer;
      }
      /* Úzká minimalistická dlaždice (koment 376): dvě šipky; během jízdy se šipka ve směru jízdy změní na Stop. */
      @container (max-width: 170px) {
        .ccol .cbar.small .modes {
          padding: 0;
        }
        .ccol .cbar .mode[data-mode="stop"],
        .ccol .cbar.mv-open .mode[data-mode="open"],
        .ccol .cbar.mv-close .mode[data-mode="close"] {
          display: none;
        }
        .ccol .cbar.mv-open .mode[data-mode="stop"],
        .ccol .cbar.mv-close .mode[data-mode="stop"] {
          display: inline-flex;
        }
      }
      .ccol {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        justify-items: center;
        gap: ${tv("space-gap-small")};
        text-align: center;
      }
      .ccol .info {
        flex-direction: column;
        align-items: center;
      }
      /* Zkrácení textu na úzké dlaždici: sdílené v parts-styles.ts (Úzká dlaždice). */
      .ccol .status {
        justify-content: center;
        max-width: 100%;
      }
      /* Nejužší dlaždice (3 sloupce na telefonu, koment 427): jen jedno tlačítko podle stavu – zavřeno → Otevřít,
         otevřeno → Zavřít, během jízdy Stop. */
      @container (max-width: 120px) {
        .ccol .cbar.small .modes .mode[data-mode]:not(:only-of-type) {
          display: none;
        }
        .ccol .cbar.small.st-closed:not(.mv-open):not(.mv-close) .modes .mode[data-mode="open"],
        .ccol .cbar.small.st-open:not(.mv-open):not(.mv-close) .modes .mode[data-mode="close"],
        .ccol .cbar.small.mv-open .modes .mode[data-mode="stop"],
        .ccol .cbar.small.mv-close .modes .mode[data-mode="stop"] {
          display: inline-flex;
        }
      }
    `,
  ];
}
