// Karta Domácí baterie (vi-storage-card, „Vi final“ fáze 2, průzkum docs/vyzkum/domaci-baterie.md): úložiště u
// fotovoltaiky a BMS. Stav nabití s proužkem (značka cíle, rezerva), výkon a směr (nabíjí / vybíjí / klid, volba
// otočení znaménka), odhad času do nabití a vybití, statistiky (dnes nabito / vybito, teplota, SoH, cykly), mini graf
// stavu nabití, články (sdílený díl parts/cells.ts) s vyvažováním, režimy střídače (select) a spínače nabíjení ze sítě
// a vybíjení jako předvolby, cílové SoC posuvníkem. Čidla zařízení se najdou sama (jako Nabíječka a Ventilátor).
// Zjednodušená: záhlaví a proužek; minimalistická: název a stav nabití.
import { css, html, nothing } from "lit";
import { ViModeCard, blockItems, cardBlocks, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant, HassEntity } from "../core/types";
import { autoColumns, textPx, withWidth, type EntityStatus } from "../core/card-base";
import { type ActionItem, type ResolvedItem } from "../core/entity-actions";
import { MAX_BATTERY_MINUTES, minutesText, storageMinutes, storagePhase } from "../core/battery-time";
import { LastFull } from "../core/last-full";
import type { StatsOf, ValueItem } from "../core/value-items";
import { entityName } from "../core/entity-filter";
import { BATTERY_RANGES } from "./vi-heating-card";
import { deviceSiblings, renderProgressBar } from "../parts/device-info";
import { cellVolts, cellsStyles, renderCells, type Cell } from "../parts/cells";
import type { StatusChip } from "../parts/status-chips";
import { renderSlider } from "../parts/slider";
import { ManualChargeLink, chargeReady, chargeSteps, type ManualChargeConfig } from "../parts/manual-charge";

export { storageMinutes, storagePhase };

export const STORAGE_CARD_TYPE = "vi-storage-card";
export const STORAGE_CARD_EDITOR = "vi-storage-card-editor";

export interface StorageCardConfig extends ModeCardConfig {
  auto_find?: boolean;
  /** Výkon baterie (W / kW); kladný = nabíjí, s invert_power obráceně. */
  power_entity?: string;
  invert_power?: boolean;
  charge_today_entity?: string;
  discharge_today_entity?: string;
  temperature_entity?: string;
  soh_entity?: string;
  cycles_entity?: string;
  /** Režim střídače (select) – nabít ze sítě, vybíjet, vlastní spotřeba, záloha… */
  mode_entity?: string;
  /** Cílové SoC / limit nabití (number v %) – posuvník a značka na proužku. */
  target_entity?: string;
  /** Rezerva / minimální SoC (number nebo sensor v %). */
  reserve_entity?: string;
  /** Spínač nebo tlačítko „nabít ze sítě“ a „vybíjet“ (když střídač nemá režim). */
  force_charge_entity?: string;
  discharge_entity?: string;
  balancing_entity?: string;
  /** Články: seznam čidel napětí (jinak se najdou samy). */
  cells?: string[];
  /** Varování při rozdílu článků od tolika mV (výchozí 50). */
  cell_warn?: number;
  /** Kapacita v kWh (číslo) nebo entita – pro odhad času. */
  capacity?: number | string;
  /** Mini graf: stav nabití (výchozí) nebo výkon. */
  graph_source?: "soc" | "power";
  /** Automatické hodnoty (výkon, dnes nabito…); false = jen vlastní seznam values (koment O203). */
  values_auto?: boolean;
  /** Štítky, které karta přidává sama (koment O204); false = skrýt. */
  chips?: { balancing?: boolean; cells?: boolean };
  /** Ruční nabíjení „nabít do“ hlídané integrací Vi (komenty O209 a O210). */
  manual_charge?: ManualChargeConfig;
}

export interface StorageFound {
  power?: string;
  charge_today?: string;
  discharge_today?: string;
  temperature?: string;
  soh?: string;
  cycles?: string;
  mode?: string;
  target?: string;
  reserve?: string;
  force_charge?: string;
  discharge?: string;
  balancing?: string;
  capacity?: string;
  cells: string[];
}

const RE = {
  batt: /batt|bms|storage|akku|accu|baterie|luna|powerwall/i,
  cell: /cell|clanek|článek/i,
  cellSkip: /min|max|delta|diff|avg|average|averag|resist|balanc|count|number/i,
  charge: /charg|nabij|nabit/i,
  discharge: /discharg|vybij|vybit/i,
  today: /today|daily|dnes|day/i,
  soh: /soh|health|zdravi|zdraví/i,
  cycles: /cycle|cykl/i,
  mode: /mode|rezim|režim|work|ems|operation/i,
  // Noční, záložní a jiné vedlejší limity nejsou „nabít do“ (koment O210).
  targetSkip: /night|backup|back_up|feed.?in|peak|self.?use|discharg|min.?soc|export|noc|zaloh/i,
  target: /target|max.?soc|charge.?limit|upper|cil|cíl|end.?soc|charge.?to/i,
  reserve: /reserve|min.?soc|backup|shutdown|lower|rezerv|discharge.?limit|depth/i,
  force: /force|grid.?charg|forcible|ze.?sit/i,
  balance: /balanc|vyvaz/i,
  // Vyrovnání fází a výkonu střídače není vyvažování článků (koment O204).
  balanceSkip: /phase|(power|load|grid).?balanc|balanc\w*.?(power|load|grid)|faz|fáz/i,
  capacity: /capacity|kapacit/i,
};

const num = (s: string | undefined) => (s === undefined ? NaN : Number(s));

/** Čidla domácí baterie téhož zařízení (výkon, energie dnes, články, režim, cíl, rezerva…). */
export function storageFind(hass: HomeAssistant | undefined, entity: string | undefined): StorageFound {
  const out: StorageFound = { cells: [] };
  const power: string[] = [];
  const temps: string[] = [];
  const cells: { id: string; n: number }[] = [];
  const targets: string[] = [];
  for (const id of deviceSiblings(hass, entity)) {
    if (id === entity) continue;
    const st = hass?.states?.[id];
    if (!st) continue;
    const dom = id.split(".")[0];
    const dc = String(st.attributes?.device_class ?? "");
    const unit = String(st.attributes?.unit_of_measurement ?? "");
    const text = `${hass?.entities?.[id]?.translation_key ?? ""} ${id.slice(id.indexOf(".") + 1)} ${st.attributes?.friendly_name ?? ""}`;
    if (dom === "sensor") {
      if ((dc === "voltage" || /^m?V$/.test(unit)) && RE.cell.test(text) && !RE.cellSkip.test(text)) {
        const m = id.match(/(\d+)(?!.*\d)/);
        if (m) cells.push({ id, n: Number(m[1]) });
      } else if (dc === "power") power.push(id);
      else if (dc === "energy" && RE.today.test(text)) {
        if (RE.discharge.test(text)) out.discharge_today ??= id;
        else if (RE.charge.test(text)) out.charge_today ??= id;
      } else if (dc === "energy_storage" || (RE.capacity.test(text) && /Wh$/.test(unit))) out.capacity ??= id;
      else if (dc === "temperature") temps.push(id);
      else if (RE.soh.test(text) && unit === "%") out.soh ??= id;
      else if (RE.cycles.test(text)) out.cycles ??= id;
      else if (unit === "%" && RE.reserve.test(text)) out.reserve ??= id;
    } else if (dom === "binary_sensor" && RE.balance.test(text) && !RE.balanceSkip.test(text)) out.balancing = id;
    else if (dom === "switch" && RE.balance.test(text) && !RE.balanceSkip.test(text)) out.balancing ??= id;
    else if ((dom === "select" || dom === "input_select") && RE.mode.test(text)) out.mode ??= id;
    else if ((dom === "number" || dom === "input_number") && (unit === "%" || !unit)) {
      if (RE.target.test(text) && !RE.targetSkip.test(text)) targets.push(id);
      else if (RE.reserve.test(text)) out.reserve = id;
    } else if (["switch", "button", "input_boolean", "input_button", "script"].includes(dom) && RE.force.test(text)) {
      if (RE.discharge.test(text)) out.discharge ??= id;
      else if (RE.charge.test(text)) out.force_charge ??= id;
    }
  }
  // Výkon a teplota: střídač má víc čidel, přednost má to „baterie“.
  out.power = power.find((id) => RE.batt.test(id)) ?? (power.length === 1 ? power[0] : undefined);
  out.temperature = temps.find((id) => RE.batt.test(id) || RE.cell.test(id)) ?? (temps.length === 1 ? temps[0] : undefined);
  // Víc možných limitů: raději žádný než ten špatný, vybere ho uživatel v editoru.
  if (targets.length === 1) out.target = targets[0];
  out.cells = cells.sort((a, b) => a.n - b.n).map((c) => c.id);
  return out;
}

/** Výkon ve wattech (W / kW). */
export function powerWatts(st: HassEntity | undefined): number | undefined {
  const n = num(st?.state);
  if (!Number.isFinite(n)) return undefined;
  return String(st?.attributes?.unit_of_measurement ?? "W").toLowerCase() === "kw" ? n * 1000 : n;
}

/** Výkon bez znaménka: „850 W“, „2,4 kW“. */
export function fmtWatts(w: number, lang?: string): string {
  const a = Math.abs(w);
  return a >= 1000 ? `${(a / 1000).toLocaleString(lang, { maximumFractionDigits: 1 })} kW` : `${Math.round(a)} W`;
}

/** Klíč názvu režimu střídače (různé značky). */
export function modeKey(option: string): string {
  return option
    .toLowerCase()
    .replace(/\bmode\b/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Ikona režimu střídače (ze sady Vi). */
export function modeIcon(key: string): string {
  if (/discharg|export|feed/.test(key)) return "mdi:transmission-tower-export";
  if (/charg|grid/.test(key)) return "mdi:transmission-tower-import";
  if (/back|shield/.test(key)) return "mdi:shield-home";
  if (/self|general|consum/.test(key)) return "mdi:home-lightning-bolt";
  if (/tou|time|autonom|eco|peak/.test(key)) return "mdi:solar-power";
  if (/off|stop|standby/.test(key)) return "mdi:transmission-tower-off";
  return "mdi:home-battery";
}

export class ViStorageCard extends ViModeCard {
  private cellsOpen = false;
  /** Ruční nabíjení: stav z integrace, náhled cíle při tažení a čekání na odpověď. */
  private charge = new ManualChargeLink(() => this.requestUpdate());
  private chargePreview?: number;
  private chargeBusy = false;

  static getConfigElement(): HTMLElement {
    return document.createElement(STORAGE_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const states = hass?.states ?? {};
    const id = Object.keys(states).find((i) => i.startsWith("sensor.") && states[i]?.attributes?.device_class === "battery" && RE.batt.test(i) && /soc|level|state_of_charge|capacity/i.test(i));
    return { entity: id ?? "" };
  }

  setConfig(config: StorageCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as StorageCardConfig;
    // Minimalistická podoba ukazuje stav nabití, ne posuvník cíle.
    super.setConfig({ ...c, slider_entity: c.layout === "minimal" ? undefined : (c.target_entity ?? c.slider_entity), presets_layout: c.presets_layout ?? "inline" } as StorageCardConfig);
  }

  private get sc(): StorageCardConfig {
    return (this.config ?? {}) as StorageCardConfig;
  }

  private foundCache?: { states: unknown; entity?: string; f: StorageFound };

  private found(): StorageFound {
    if (this.sc.auto_find === false) return { cells: [] };
    const states = this.hass?.states;
    const hit = this.foundCache;
    if (hit && hit.states === states && hit.entity === this.sc.entity) return hit.f;
    const f = storageFind(this.hass, this.sc.entity);
    this.foundCache = { states, entity: this.sc.entity, f };
    return f;
  }

  private pick(k: Exclude<keyof StorageFound, "cells">): string | undefined {
    const c = this.sc as Record<string, unknown>;
    const own = c[`${k}_entity`];
    if (typeof own === "string" && own) return own;
    // S ručním nabíjením hlídá cíl Vi: nalezený limit střídače nesmí být druhý posuvník „Nabít do“.
    return k === "target" && this.manualReady() ? undefined : this.found()[k];
  }

  private cellIds(): string[] {
    return Array.isArray(this.sc.cells) && this.sc.cells.length ? this.sc.cells.filter((x) => typeof x === "string") : this.found().cells;
  }

  protected willUpdate(ch: Map<PropertyKey, unknown>): void {
    const tgt = this.pick("target");
    if (tgt && this.config && this.sc.layout !== "minimal" && this.config.slider_entity !== tgt && !this.sc.slider_entity) this.config = { ...this.config, slider_entity: tgt };
    super.willUpdate?.(ch as never);
    if (this.isConnected) this.charge.sync(this.hass, this.sc.entity, this.manualReady());
  }

  /** Ikona v záhlaví ukazuje nabití (koment O231): náplň, barva podle nabití, při nabíjení se doplňuje. */
  private fillIcon(): void {
    const s = this.soc();
    const ok = Number.isFinite(s);
    const put = (k: string, v: string) => (ok ? this.style.setProperty(k, v) : this.style.removeProperty(k));
    put("--_soc", String(Math.min(1, Math.max(0.04, s / 100))));
    put("--_soc-color", (BATTERY_RANGES.find((r) => s <= r.to) ?? BATTERY_RANGES[2]).color);
    put("--_soc-anim", this.phase() === "charging" && s < 99 ? "vi-icon-charge" : "none");
  }

  protected updated(ch: Map<PropertyKey, unknown>): void {
    this.fillIcon();
    super.updated?.(ch as never);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.charge.stop();
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.requestUpdate();
  }

  private manualReady(): boolean {
    return !!this.sc.entity && chargeReady(this.sc.manual_charge);
  }

  /** Nabíjení spuštěné z Vi běží (nebo se právě vypíná). */
  private manualActive(): boolean {
    return this.manualReady() && this.charge.state?.active === true;
  }

  /** Předvolba je tlačítko ručního nabíjení: stejná entita a hodnota jako některý krok zapnutí. */
  private isManualItem(r: ActionItem | ResolvedItem | undefined): boolean {
    if (!r?.entity || !this.manualReady()) return false;
    return chargeSteps(this.sc.manual_charge?.start).some((s) => s.entity === r.entity && (/^(input_)?select\./.test(s.entity) ? r.action === "select_option" && r.option === s.value : r.action !== "more_info"));
  }

  protected itemActive(r: ResolvedItem): boolean {
    if (this.manualActive()) {
      if (this.isManualItem(r)) return true;
      // Střídač přepnutí teprve potvrzuje: dosavadní režim už nesvítí.
      if (r.action === "select_option" && chargeSteps(this.sc.manual_charge?.start).some((s) => s.entity === r.entity)) return false;
    }
    return super.itemActive(r);
  }

  private lastFull = new LastFull(() => this.requestUpdate());

  /** Hodnota „Naposledy nabito na 100 %“ (attribute: last_full, koment O240). */
  protected valueStats(entity: string): ReturnType<StatsOf> {
    const wanted = [...(Array.isArray(this.sc.values) ? this.sc.values : []), ...cardBlocks(this.sc.blocks).flatMap((b) => blockItems<ValueItem>(b))].some((v) => v?.attribute === "last_full");
    return wanted ? { full: this.lastFull.get(this.hass, entity) } : undefined;
  }

  protected presetOverride(r: ResolvedItem): Promise<void> | undefined {
    return this.isManualItem(r) ? this.manualToggle() : super.presetOverride(r);
  }

  /** Název zámku střídače, když hlásí uzamčeno (Solax „Lock State“); zápis pak střídač odmítá (koment O221). */
  private lockedBy(): string | undefined {
    const step = chargeSteps(this.sc.manual_charge?.start)[0]?.entity;
    const id = deviceSiblings(this.hass, step).find((x) => /^(select|sensor)\..*lock_state/.test(x) && /^locked$/i.test(this.hass?.states?.[x]?.state ?? ""));
    return id ? entityName(this.hass?.states?.[id], id) : undefined;
  }

  private async chargeCall(msg: Record<string, unknown>): Promise<void> {
    if (this.controlDenied() || this.hasAttribute("data-in-editor") || this.chargeBusy) return;
    this.chargeBusy = true;
    this.serviceError = "";
    this.requestUpdate();
    try {
      if (!this.hass?.callWS) throw new Error("callWS not available");
      await this.hass.callWS({ ...msg, entity: this.sc.entity });
    } catch (err) {
      const code = String((err as { code?: unknown })?.code ?? "");
      const own = ["reached", "no_soc", "unavailable", "failed", "unknown_command", "not_loaded", "unauthorized"].includes(code);
      const lock = code === "failed" ? this.lockedBy() : undefined;
      const why = code === "failed" && !lock ? String((err as { message?: unknown })?.message ?? "") : "";
      this.serviceError = lock
        ? this.t("storage.mc_err_locked", { name: lock })
        : own
          ? `${this.t(`storage.mc_err_${code === "not_loaded" ? "unknown_command" : code}`)}${why ? ` (${why})` : ""}`
          : this.t("card.error_service");
      console.error("Vi:", err);
    } finally {
      this.chargeBusy = false;
      this.requestUpdate();
    }
  }

  /** Ťuknutí na ruční nabíjení: spustit, nebo vypnout to, které Vi hlídá. */
  private manualToggle(): Promise<void> {
    if (this.manualActive()) return this.charge.state?.phase === "stopping" ? Promise.resolve() : this.chargeCall({ type: "vi/charge/stop" });
    const m = this.sc.manual_charge!;
    // Cíl pod současným stavem by nabíjení hned ukončil: pak nabíjet do plna (posuvník se ukáže po spuštění).
    const want = Number(m.target ?? this.charge.state?.target ?? 100);
    const target = Number.isFinite(want) && want > this.soc() ? Math.min(100, want) : 100;
    const delay = Number(m.delay ?? 5);
    // Držení plné baterie posílat jen nastavené: výchozí hodinu zná integrace a starší verze pole nezná.
    const hold = m.hold === undefined || !Number.isFinite(Number(m.hold)) ? {} : { hold: Math.max(0, Math.min(720, Number(m.hold))) };
    return this.chargeCall({ type: "vi/charge/start", ...hold, target, start: chargeSteps(m.start), stop: chargeSteps(m.stop), delay: Number.isFinite(delay) ? Math.max(0, Math.min(60, delay)) : 5 });
  }

  private manualTarget(): number | undefined {
    const n = Number(this.charge.state?.target);
    return this.manualActive() && Number.isFinite(n) ? n : undefined;
  }

  /** Posuvník „Nabít do“: jen při běžícím ručním nabíjení; posílá se až po puštění a mění cíl ve Vi, ne ve střídači. */
  private renderManual(): unknown {
    if (!this.manualActive()) return nothing;
    const stopping = this.charge.state?.phase === "stopping";
    const v = this.chargePreview ?? this.manualTarget() ?? 100;
    const until = Number(this.charge.state?.hold_until);
    const holding = until > 0 ? this.t("storage.mc_holding", { time: new Date(until * 1000).toLocaleTimeString(this.hass?.locale?.language ?? this.hass?.language, { hour: "numeric", minute: "2-digit" }) }) : undefined;
    return renderSlider({
      min: 10,
      max: 100,
      step: 5,
      value: v,
      label: this.t("storage.target"),
      valueName: stopping ? this.t("storage.mc_stopping") : holding,
      valueText: `${v} %`,
      ticks: [],
      active: true,
      disabled: stopping,
      look: this.sliderLookFor("slider"),
      vars: this.sliderVars("slider"),
      live: false,
      onInput: (x) => {
        this.chargePreview = x;
        this.requestUpdate();
      },
      onCancel: () => {
        this.chargePreview = undefined;
        this.requestUpdate();
      },
      onCommit: (x) => {
        const st = this.charge.state;
        this.chargePreview = undefined;
        // Nová hodnota hned; když ji integrace odmítne, vrátí se ta předchozí.
        if (st) this.charge.state = { ...st, target: x };
        this.requestUpdate();
        void this.chargeCall({ type: "vi/charge/target", target: x }).then(() => {
          if (this.serviceError && this.charge.state?.target === x && st) this.charge.state = { ...this.charge.state, target: st.target };
          this.requestUpdate();
        });
      },
    });
  }

  soc(): number {
    return num(this.stateOf(this.sc.entity)?.state);
  }

  private pct(id: string | undefined): number | undefined {
    const n = num(this.stateOf(id)?.state);
    return Number.isFinite(n) ? n : undefined;
  }

  private watts(): number | undefined {
    return powerWatts(this.stateOf(this.pick("power")));
  }

  phase(): ReturnType<typeof storagePhase> {
    return storagePhase(this.watts(), this.sc.invert_power === true);
  }

  private capacityKwh(): number {
    const c = this.sc.capacity;
    if (typeof c === "number") return c;
    const id = typeof c === "string" && c.includes(".") ? c : this.found().capacity;
    const st = this.stateOf(id);
    const n = num(st?.state);
    if (!Number.isFinite(n)) return NaN;
    return String(st?.attributes?.unit_of_measurement ?? "kWh") === "Wh" ? n / 1000 : n;
  }

  /** Odhad „do nabití 1 h 20 min“ / „do vybití 5 h“. */
  private eta(): string | undefined {
    const ph = this.phase();
    const w = this.watts();
    if (w === undefined) return undefined;
    const m = storageMinutes({ soc: this.soc(), watts: w, capacityKwh: this.capacityKwh(), target: this.manualTarget() ?? this.pct(this.pick("target")), reserve: this.pct(this.pick("reserve")), phase: ph });
    if (m === undefined || m > MAX_BATTERY_MINUTES) return undefined;
    const time = minutesText(m, (k, v) => this.t(k, v));
    return this.t(ph === "charging" ? "storage.eta_full" : "storage.eta_empty", { time });
  }

  protected mainStatus(): EntityStatus {
    const s = super.mainStatus();
    if (s === "unavailable" || s === "missing" || s === "none") return s;
    const ph = this.phase();
    return ph === "charging" || ph === "discharging" ? "on" : "off";
  }

  getCardSize(): number {
    return this.sc.layout === "compact" || this.sc.layout === "minimal" ? 2 : 5;
  }

  getGridOptions() {
    const c = this.sc;
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(160, textPx(this.cardTitle(), 15) + 40), "third"), min_columns: 4, rows: "auto" }, "third");
    return withWidth(c.width, { columns: autoColumns(320, "half"), min_columns: 6, rows: "auto" }, "half");
  }

  protected watchedEntities() {
    const c = this.sc;
    const f = this.found();
    return [...super.watchedEntities(), ...Object.values(f).flat(), ...this.cellIds(), c.power_entity, c.charge_today_entity, c.discharge_today_entity, c.temperature_entity, c.soh_entity, c.cycles_entity, c.mode_entity, c.target_entity, c.reserve_entity, c.force_charge_entity, c.discharge_entity, c.balancing_entity, typeof c.capacity === "string" ? c.capacity : undefined] as (string | undefined)[];
  }

  /** Domácí baterie nemá vypínač. */
  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    if (key === "power_button") return false;
    return super.shown(key);
  }

  protected headerIcon(icon: string): string {
    const c = this.sc;
    if (c.icon) return icon;
    const s = this.soc();
    if (!Number.isFinite(s)) return "mdi:home-battery-outline";
    // Ikony ze sady Vi (úrovně po třetinách).
    // Kreslená baterie ukazuje nabití i nabíjení; „vi:“ ji nezamění s ikonou mdi zvolenou u některé předvolby (koment O234).
    if (this.tokenValue("icon-style") !== "classic") return "vi:battery";
    if (this.phase() === "charging") return "mdi:battery-charging";
    return s >= 95 ? "mdi:battery" : s >= 60 ? "mdi:battery-high" : s >= 25 ? "mdi:battery-medium" : "mdi:battery-low";
  }

  protected tileAnim(main: ResolvedItem | undefined): ResolvedItem["animation"] | undefined {
    return main ? main.animation : "pulse";
  }

  protected sectionDefaults(): CardSection[] {
    return ["charge", "values", "graph", "cells", "presets", "manual", "slider"];
  }

  /** Mini graf je u domácí baterie výchozí (stav nabití za 24 h). */
  protected miniGraphOn(): boolean {
    const c = this.sc;
    return !!this.miniGraphSource() && c.mini_graph?.show !== false && c.layout !== "compact" && c.layout !== "minimal";
  }

  protected miniGraphSource(): string | undefined {
    return this.sc.graph_source === "power" ? this.pick("power") : this.sc.entity;
  }

  protected sliderNameDefault(): string {
    return this.t("storage.target");
  }

  /** Režimy střídače (select) a spínače nabít ze sítě / vybíjet jako předvolby. */
  protected defaultPresets(): ActionItem[] {
    const out: ActionItem[] = [];
    const id = this.pick("mode");
    const opts = this.stateOf(id)?.attributes?.options;
    if (id && Array.isArray(opts))
      for (const o of (opts as string[]).slice(0, 8)) {
        const k = `storage.mode_${modeKey(String(o))}`;
        const n = this.t(k);
        out.push({ entity: id, action: "select_option", option: o, name: n !== k ? n : String(o).replace(/_/g, " "), icon: modeIcon(modeKey(String(o))) } as ActionItem);
      }
    // Spínač se stejným názvem jako režim (např. „Nabít ze sítě“) by se zdvojil: režim má přednost.
    const act = (eid: string | undefined, name: string, icon: string) => {
      if (!eid || out.some((o) => o.name === name)) return;
      const dom = eid.split(".")[0];
      const action = dom === "button" || dom === "input_button" ? "press" : dom === "script" ? "run" : "toggle";
      out.push({ entity: eid, action, name, icon } as ActionItem);
    };
    act(this.pick("force_charge"), this.t("storage.force_charge"), "mdi:transmission-tower-import");
    act(this.pick("discharge"), this.t("storage.discharge"), "mdi:transmission-tower-export");
    // Ruční nabíjení hlídané Vi: tlačítko režimu ho spustí celé, bez takového režimu přibude vlastní.
    if (this.manualReady()) {
      const own = { name: this.t("storage.manual_charge"), icon: "mdi:battery-charging" };
      const i = out.findIndex((o) => this.isManualItem(o));
      if (i >= 0) out[i] = { ...out[i], ...own };
      else {
        const s = chargeSteps(this.sc.manual_charge?.start)[0];
        const dom = s.entity.split(".")[0];
        out.push({ entity: s.entity, ...(/select$/.test(dom) ? { action: "select_option", option: s.value } : { action: /button$/.test(dom) ? "press" : dom === "script" ? "run" : "toggle" }), ...own } as ActionItem);
      }
    }
    return out;
  }

  /** Statistiky: výkon, dnes nabito a vybito, teplota, zdraví, cykly. */
  protected rowValues(): ValueItem[] {
    const own = super.rowValues();
    if (this.sc.values_auto === false) return own;
    const auto: ValueItem[] = [];
    const add = (id: string | undefined, name: string, icon: string) => id && auto.push({ entity: id, name, icon });
    add(this.pick("power"), this.t("storage.power"), "mdi:flash");
    add(this.pick("charge_today"), this.t("storage.charged_today"), "mdi:arrow-up");
    add(this.pick("discharge_today"), this.t("storage.discharged_today"), "mdi:arrow-down");
    add(this.pick("temperature"), this.t("storage.temperature"), "mdi:thermometer");
    add(this.pick("soh"), this.t("storage.soh"), "mdi:shield-check");
    add(this.pick("cycles"), this.t("storage.cycles"), "mdi:arrow-up-down");
    return [...auto.filter((v) => !own.some((o) => o.entity === v.entity)), ...own];
  }

  /** Hodnoty, které karta ukazuje, pro editor (koment O203). */
  editorValues(): ValueItem[] {
    return this.rowValues();
  }

  protected extraPart(p: CardSection): unknown {
    const c = this.sc;
    if (p === "charge") {
      const soc = this.soc();
      if (c.layout === "minimal" || !Number.isFinite(soc)) return nothing;
      const tgt = this.manualTarget() ?? this.pct(this.pick("target"));
      const res = this.pct(this.pick("reserve"));
      const parts = [`${Math.round(soc)} %`];
      if (tgt !== undefined) parts.push(this.t("storage.to", { n: String(Math.round(tgt)) }));
      if (res !== undefined) parts.push(this.t("storage.reserve_n", { n: String(Math.round(res)) }));
      const eta = this.eta();
      return html`<div class="st-soc" @click=${() => this.moreInfoOf(c.entity)}>
        ${renderProgressBar({ label: eta ?? this.t("storage.soc"), text: parts.join(" · "), pct: soc, marker: tgt, low: res !== undefined ? soc <= res + 5 : soc <= 15 })}
      </div>`;
    }
    if (p === "manual") return c.layout === "minimal" ? nothing : this.renderManual();
    if (p === "cells") {
      if (c.layout === "compact" || c.layout === "minimal" || c.elements?.cells === false) return nothing;
      const cells: Cell[] = this.cellIds().map((id) => ({ entity: id, v: cellVolts(this.hass, id) }));
      if (!cells.length) return nothing;
      return renderCells({
        cells,
        open: this.cellsOpen,
        warn: c.cell_warn,
        balancing: this.balancing(),
        lang: this.hass?.language,
        t: (k, v) => this.t(k, v),
        onToggle: () => ((this.cellsOpen = !this.cellsOpen), this.requestUpdate()),
        onCell: (id) => this.moreInfoOf(id),
      });
    }
    return super.extraPart(p);
  }

  private balancing(): boolean {
    return this.stateOf(this.pick("balancing"))?.state === "on";
  }

  protected minimalValue(): string | undefined {
    const s = this.soc();
    return Number.isFinite(s) ? `${Math.round(s)} %` : undefined;
  }

  protected minimalOffText(): string {
    return this.minimalValue() ?? this.t(`storage.ph_${this.phase() ?? "unknown"}`);
  }

  /** „Nabíjí · 2,4 kW · 76 %“, „Vybíjí · 1,1 kW“, „Klid“. */
  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const ph = this.phase();
    const parts = [this.t(`storage.ph_${ph ?? "unknown"}`)];
    const w = this.watts();
    if (ph && ph !== "idle" && w !== undefined) parts.push(fmtWatts(w, this.hass?.language));
    const soc = this.soc();
    if (Number.isFinite(soc) && (this.sc.layout === "compact" || ph === undefined)) parts.push(`${Math.round(soc)} %`);
    const mode = this.stateOf(this.pick("mode"))?.state;
    if (mode && !["unknown", "unavailable"].includes(mode) && this.sc.layout === "compact") {
      const k = `storage.mode_${modeKey(mode)}`;
      const n = this.t(k);
      parts.push(n !== k ? n : mode.replace(/_/g, " "));
    }
    const text = parts.filter(Boolean).join(" · ");
    const own = this.sc.state_text;
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  protected extraChips(): StatusChip[] {
    const out = [...super.extraChips()];
    const bal = this.pick("balancing");
    if (bal && this.sc.chips?.balancing !== false && this.balancing() && (this.sc.layout === "compact" || !this.cellIds().length)) out.push({ kind: "custom", entity: bal, name: this.t("storage.balancing"), icon: "mdi:tune-vertical", show: "active", state: "on" });
    const cells = this.cellIds().map((id) => cellVolts(this.hass, id)).filter((v) => Number.isFinite(v));
    if (this.sc.chips?.cells !== false && cells.length > 1 && (Math.max(...cells) - Math.min(...cells)) * 1000 >= (this.sc.cell_warn ?? 50) && this.sc.layout === "compact")
      out.push({ kind: "custom", entity: this.cellIds()[0], name: this.t("storage.cells_unbalanced"), icon: "mdi:alert-circle-outline", color: "var(--vi-status-warn, #ffb74d)", show: "always" });
    return out;
  }

  static styles = [
    ...ViModeCard.styles,
    cellsStyles,
    css`
      :host {
        display: block;
      }
      .tile-icon {
        --vi-icon-fill: var(--_soc);
        --vi-icon-fill-color: var(--_soc-color);
        --vi-icon-bolt-color: var(--vi-color-light, #fff);
        --vi-icon-fill-opacity: 0.75;
        --vi-icon-fill-anim: var(--_soc-anim, none);
      }
      .st-soc {
        cursor: pointer;
      }
    `,
  ];
}
