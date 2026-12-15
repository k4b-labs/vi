// Statistiky karty Auto (návrh 44): vlastní prvek s volbou období (Dnes, Týden, Měsíc, Rok, vlastní) a bloky
// v pořadí z editoru: spotřeba, tankování, kniha tankování, nabíjení, baterie, jízdy. Grafy sdíleným dílem
// parts/chart.ts, přepínač sdíleným parts/modes.ts. Data jen z HA (dlouhodobé statistiky, kniha v integraci Vi).
import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { loadStatistics, type StatPoint } from "../core/history";
import { chartRange, chartStyles, renderChart, type ChartSeries } from "./chart";
import { renderModes } from "./modes";
import { partsStyles } from "./parts-styles";

import { localize } from "../core/localize";
import { stateText, tv } from "../tokens/tokens";
import {
  CAR_PERIODS,
  buckets,
  cellDelta,
  drops,
  fullRange,
  increments,
  levelHabits,
  logConsumption,
  periodOf,
  refuels,
  sessions,
  standbyDrain,
  sum,
  sumByBucket,
  val,
  type CarPeriod,
  type FuelEntry,
  type Win,
} from "./car-stats";

/** „use“ a „service_log“ kreslí karty Bazén a Topení (parts/care.ts); v nabídce karty Auto nejsou. */
export type CarStat = "consumption" | "refuel" | "fuel_log" | "charging" | "battery" | "trips" | "use" | "service_log";
export const CAR_STATS: CarStat[] = ["consumption", "refuel", "fuel_log", "charging", "battery", "trips"];

export type BatteryStat = "level" | "soh" | "capacity" | "temp" | "cells" | "v12" | "range_full" | "drain" | "habits" | "cycles";
export const BATTERY_STATS: BatteryStat[] = ["level", "soh", "capacity", "temp", "cells", "v12", "range_full", "drain", "habits", "cycles"];
export const BATTERY_DEFAULT: BatteryStat[] = ["level", "soh", "temp", "habits"];

export interface CarStatsConfig {
  stats: CarStat[];
  period?: CarPeriod;
  battery: BatteryStat[];
  /** Entity podle rolí karty Auto. */
  ent: Partial<Record<string, string>>;
  tank?: number;
  capacity?: number;
  priceKwh?: number | string;
  priceL?: number | string;
  currency?: string;
  /** Klíč knihy tankování nebo servisní knihy v integraci Vi. */
  logKey: string;
  /** Nabízené úkony servisní knihy. */
  tasks?: string[];
}

/** Zápis servisní knihy. */
export interface ServiceEntry {
  id: string;
  date: string;
  task: string;
  note?: string;
  cost?: number;
}

type Data = Record<string, StatPoint[]>;

export const logKeyOk = (k: string) => k.toLowerCase().replace(/[^a-z0-9_.]+/g, "_");

export class ViCarStats extends LitElement {
  static properties = { hass: { attribute: false }, config: { attribute: false }, period: { state: true }, data: { state: true }, log: { state: true }, form: { state: true }, entry: { state: true } };

  declare hass?: HomeAssistant;
  declare config?: CarStatsConfig;
  declare period?: CarPeriod;
  declare data: Data;
  declare log?: FuelEntry[];
  declare form?: { litres: string; price: string; odometer: string; date: string; id?: string };
  /** Rozepsaný zápis servisní knihy. */
  declare entry?: { task: string; note: string; cost: string; date: string; id?: string };

  private custom: { from?: string; to?: string } = {};
  private loadedKey = "";
  private logLoaded = "";
  private logError = false;

  constructor() {
    super();
    this.data = {};
  }

  private t(key: string, vars?: Record<string, string>): string {
    return localize(this.hass, key, vars);
  }

  private loc(): string {
    return this.hass?.locale?.language ?? this.hass?.language ?? "cs";
  }

  private n(v: number | undefined, digits = 0): string {
    return v === undefined || !Number.isFinite(v) ? "–" : new Intl.NumberFormat(this.loc(), { maximumFractionDigits: digits }).format(v);
  }

  private win(): Win {
    return periodOf(this.period ?? this.config?.period ?? "month", Date.now(), this.custom);
  }

  private num(role: string): number | undefined {
    const id = this.config?.ent[role];
    const st = id ? this.hass?.states?.[id] : undefined;
    const v = Number(st?.state);
    return st && st.state !== "" && Number.isFinite(v) ? v : undefined;
  }

  private price(p: number | string | undefined): number | undefined {
    if (typeof p === "number") return p;
    if (typeof p !== "string" || !p) return undefined;
    const v = Number(p.includes(".") && this.hass?.states?.[p] ? this.hass.states[p].state : p);
    return Number.isFinite(v) ? v : undefined;
  }

  private money(v: number | undefined): string {
    return v === undefined ? "–" : `${this.n(v, v < 20 ? 2 : 0)} ${this.config?.currency ?? "Kč"}`;
  }

  protected updated(): void {
    void this.load();
    void this.loadLog();
  }

  private async load(): Promise<void> {
    const c = this.config;
    if (!c || !this.hass?.callWS) return;
    const w = this.win();
    const key = JSON.stringify([w, c.ent, c.stats, c.battery]);
    if (key === this.loadedKey) return;
    this.loadedKey = key;
    const roles = ["level", "fuel", "odometer", "range", "consumption", "energy", "home_energy", "solar_energy", "soh", "capacity", "temp", "cell_min", "cell_max", "v12"].filter((r) => c.ent[r]);
    const hourly = (r: string) => ["level", "fuel", "odometer", "range", "energy", "home_energy", "solar_energy"].includes(r) || w.unit === "hour";
    const out: Data = {};
    await Promise.all(
      roles.map(async (r) => {
        out[r] = await loadStatistics(this.hass, c.ent[r]!, w.from - 3600_000, w.to, hourly(r) ? "hour" : "day").catch(() => []);
        out[r] = out[r].filter((p) => p.t >= w.from - 3600_000);
      }),
    );
    if (key === this.loadedKey) this.data = out;
  }

  private async loadLog(): Promise<void> {
    const c = this.config;
    if (!(c?.stats.includes("fuel_log") || c?.stats.includes("service_log")) || !this.hass?.callWS || this.logLoaded === c.logKey) return;
    this.logLoaded = c.logKey;
    try {
      const r = await this.hass.callWS<{ entries?: FuelEntry[] }>({ type: "vi/log/get", key: logKeyOk(c.logKey) });
      this.log = Array.isArray(r?.entries) ? r.entries : [];
      this.logError = false;
    } catch {
      this.logError = true;
      this.log = [];
    }
  }

  private async saveLog(entries: FuelEntry[] | ServiceEntry[]): Promise<void> {
    const c = this.config;
    if (!c || !this.hass?.callWS) return;
    try {
      await this.hass.callWS({ type: "vi/log/set", key: logKeyOk(c.logKey), entries });
      this.log = entries as FuelEntry[];
      this.form = undefined;
      this.entry = undefined;
      this.logError = false;
    } catch {
      this.logError = true;
      this.requestUpdate();
    }
  }

  // ---------- Stavební kousky ----------

  private tiles(list: { label: string; value: string; warn?: boolean }[]): TemplateResult | typeof nothing {
    if (!list.length) return nothing;
    return html`<div class="tiles">${list.map((x) => html`<span class=${x.warn ? "warn" : ""}><b>${x.value}</b><small>${x.label}</small></span>`)}</div>`;
  }

  private dateLabel(t: number, unit: Win["unit"]): string {
    return new Date(t).toLocaleString(this.loc(), unit === "hour" ? { hour: "2-digit", minute: "2-digit" } : unit === "month" ? { month: "short", year: "2-digit" } : { day: "numeric", month: "numeric" });
  }

  private chart(id: string, title: string, points: { t: number; v: number }[], w: Win, kind: "bars" | "line", unit: string, digits = 0, color?: string): TemplateResult | typeof nothing {
    const pts = points.filter((p) => Number.isFinite(p.v));
    if (!pts.some((p) => p.v !== 0)) return html`<div class="chart"><p class="cap">${title}</p><p class="empty">${this.t("car.st_no_data")}</p></div>`;
    const bucket = (t: number) => (w.unit === "month" ? 30 * 86400_000 : w.unit === "day" ? 86400_000 : 3600_000) - (t ? 0 : 0);
    const series: ChartSeries[] = [{ points: pts.map((p) => ({ ...p, s: String(p.v) })), kind: kind === "bars" ? "bars" : "line", bucket: kind === "bars" ? bucket : undefined, color }];
    const range = chartRange(series, { fromZero: kind === "bars" });
    const max = Math.max(...pts.map((p) => p.v));
    const min = Math.min(...pts.map((p) => p.v));
    return html`<div class="chart">
      <p class="cap"><span>${title}</span><span>${kind === "bars" ? `max ${this.n(max, digits)}` : `${this.n(min, digits)}–${this.n(max, digits)}`} ${unit}</span></p>
      <div class="plot">${renderChart({ id: `car-${id}`, series, from: w.from, to: w.to, ranges: [range], label: title })}</div>
      <p class="axis"><span>${this.dateLabel(w.from, w.unit)}</span><span>${this.dateLabel(w.to - 1, w.unit)}</span></p>
    </div>`;
  }

  private perBucket(items: { t: number; v: number }[], w: Win): { t: number; v: number }[] {
    const keys = buckets(w);
    return sumByBucket(items, w).map((v, i) => ({ t: keys[i], v }));
  }

  private km(w: Win): number {
    return sum(sumByBucket(increments(this.data.odometer ?? []), w));
  }

  private usedKwh(): { t: number; v: number }[] {
    const cap = this.config?.capacity;
    return cap ? drops(this.data.level ?? []).map((x) => ({ t: x.t, v: (x.v / 100) * cap })) : [];
  }

  private usedLitres(): { t: number; v: number }[] {
    const tank = this.config?.tank;
    return tank ? drops(this.data.fuel ?? []).map((x) => ({ t: x.t, v: (x.v / 100) * tank })) : [];
  }

  // ---------- Bloky ----------

  private consumption(w: Win): TemplateResult {
    const km = this.km(w);
    const kwh = sum(sumByBucket(this.usedKwh(), w));
    const l = sum(sumByBucket(this.usedLitres(), w));
    const sensor = (this.data.consumption ?? []).map(val).filter((v): v is number => v !== undefined);
    const avgSensor = sensor.length ? sum(sensor) / sensor.length : undefined;
    const sUnit = String(this.hass?.states?.[this.config?.ent.consumption ?? ""]?.attributes?.unit_of_measurement ?? "");
    const pKwh = this.price(this.config?.priceKwh);
    const pL = this.price(this.config?.priceL);
    const cost = [...this.usedKwh().map((x) => ({ t: x.t, v: x.v * (pKwh ?? 0) })), ...this.usedLitres().map((x) => ({ t: x.t, v: x.v * (pL ?? 0) }))];
    const total = sum(sumByBucket(cost, w));
    const tiles = [
      ...(avgSensor !== undefined ? [{ label: sUnit || this.t("car.st_consumption"), value: this.n(avgSensor, 1) }] : []),
      ...(avgSensor === undefined && kwh > 0 && km > 0 ? [{ label: "kWh/100 km", value: this.n((kwh / km) * 100, 1) }] : []),
      ...(l > 0 && km > 0 ? [{ label: "l/100 km", value: this.n((l / km) * 100, 1) }] : []),
      { label: this.t("car.st_distance"), value: `${this.n(km)} km` },
      ...(total > 0 ? [{ label: this.t("car.st_cost"), value: this.money(total) }] : []),
    ];
    // Graf spotřeby: z čidla po dnech, jinak spotřebované kWh (nebo litry) v úsecích.
    const fromSensor = sensor.length ? (this.data.consumption ?? []).map((p) => ({ t: p.t, v: val(p)! })).filter((p) => p.v !== undefined) : undefined;
    const energy = this.usedKwh().length ? { items: this.usedKwh(), unit: "kWh" } : { items: this.usedLitres(), unit: "l" };
    return html`${this.tiles(tiles)}
      ${fromSensor ? this.chart("cons", this.t("car.st_consumption"), fromSensor, w, "line", sUnit, 1) : this.chart("used", this.t("car.st_used"), this.perBucket(energy.items, w), w, "bars", energy.unit, 1)}
      ${total > 0 ? this.chart("cost", this.t("car.st_cost_chart"), this.perBucket(cost, w), w, "bars", this.config?.currency ?? "Kč", 0, "var(--vi-color-accent-2, #ff4fa3)") : nothing}`;
  }

  private refuel(w: Win): TemplateResult {
    const list = refuels(this.data.fuel ?? [], this.config?.tank, this.data.odometer ?? []).filter((r) => r.t >= w.from);
    const pL = this.price(this.config?.priceL);
    if (!list.length) return html`<p class="empty">${this.t("car.st_no_refuel")}</p>`;
    const cons = list.filter((r) => r.consumption !== undefined).map((r) => ({ t: r.t, v: r.consumption! }));
    return html`${this.chart("ref", this.config?.tank ? this.t("car.st_refuel_litres") : this.t("car.st_refuel_pct"), list.map((r) => ({ t: r.t, v: r.litres ?? r.pct })), w, "bars", this.config?.tank ? "l" : "%")}
      ${cons.length > 1 ? this.chart("refc", this.t("car.st_refuel_cons"), cons, w, "line", "l/100 km", 1, "var(--vi-color-accent-2, #ff4fa3)") : nothing}
      <div class="list">
        ${[...list].reverse().slice(0, 5).map(
          (r) => html`<div><span>${this.dateLabel(r.t, "day")}${r.odometer !== undefined ? ` · ${this.n(r.odometer)} km` : ""}</span><span>${[r.litres !== undefined ? `≈ ${this.n(r.litres)} l` : `+${this.n(r.pct)} %`, r.litres !== undefined && pL ? this.money(r.litres * pL) : "", r.consumption !== undefined ? `${this.n(r.consumption, 1)} l/100` : ""].filter(Boolean).join(" · ")}</span></div>`,
        )}
      </div>`;
  }

  private openForm(e?: FuelEntry): void {
    const odo = this.num("odometer");
    this.form = e
      ? { id: e.id, date: e.date, litres: String(e.litres), price: e.price !== undefined ? String(e.price) : "", odometer: e.odometer !== undefined ? String(e.odometer) : "" }
      : { date: new Date().toISOString().slice(0, 10), litres: "", price: "", odometer: odo !== undefined ? String(Math.round(odo)) : "" };
  }

  private submit(): void {
    const f = this.form;
    if (!f) return;
    const num = (s: string) => {
      const v = Number(s.replace(",", ".").trim());
      return s.trim() && Number.isFinite(v) ? v : undefined;
    };
    const litres = num(f.litres);
    if (!litres || litres <= 0) return;
    const entry: FuelEntry = { id: f.id ?? `${Date.now()}`, date: f.date, litres, price: num(f.price), odometer: num(f.odometer) };
    void this.saveLog([...(this.log ?? []).filter((x) => x.id !== entry.id), entry]);
  }

  private fuelLog(w: Win): TemplateResult {
    const list = logConsumption(this.log ?? []);
    const shown = list.filter((e) => Date.parse(e.date) >= w.from - 86400_000);
    const litres = sum(shown.map((e) => e.litres));
    const cost = sum(shown.map((e) => e.price ?? 0));
    const f = this.form;
    const field = (key: "date" | "litres" | "price" | "odometer", label: string, type = "text") => html`<label><span>${label}</span><input
        type=${type}
        inputmode=${type === "date" ? nothing : "decimal"}
        .value=${f![key]}
        @input=${(e: Event) => {
          this.form = { ...this.form!, [key]: (e.target as HTMLInputElement).value };
        }}
      /></label>`;
    return html`<button type="button" class="act" @click=${() => (this.form ? (this.form = undefined) : this.openForm())}>${this.t(f ? "car.log_close" : "car.log_add")}</button>
      ${f
        ? html`<div class="form">
            ${field("date", this.t("car.log_date"), "date")}${field("litres", this.t("car.log_litres"))}${field("price", `${this.t("car.log_price")} (${this.config?.currency ?? "Kč"})`)}${field("odometer", this.t("car.log_odometer"))}
            <button type="button" class="act" @click=${() => this.submit()}>${this.t("car.log_save")}</button>
          </div>`
        : nothing}
      ${this.logError ? html`<p class="empty">${this.t("car.log_error")}</p>` : nothing}
      ${shown.length ? this.tiles([{ label: this.t("car.st_refuel_litres"), value: `${this.n(litres)} l` }, ...(cost ? [{ label: this.t("car.st_cost"), value: this.money(cost) }] : [])]) : nothing}
      <div class="list">
        ${[...list].reverse().slice(0, 8).map(
          (e) => html`<div>
            <button type="button" class="link" @click=${() => this.openForm(e)}>${this.dateLabel(Date.parse(e.date), "day")}${e.odometer !== undefined ? ` · ${this.n(e.odometer)} km` : ""}</button>
            <span>${[`${this.n(e.litres, 1)} l`, e.price !== undefined ? this.money(e.price) : "", e.consumption !== undefined ? `${this.n(e.consumption, 1)} l/100` : ""].filter(Boolean).join(" · ")}</span>
            <button type="button" class="link del" aria-label=${this.t("car.log_delete")} @click=${() => void this.saveLog((this.log ?? []).filter((x) => x.id !== e.id))}>×</button>
          </div>`,
        )}
        ${!list.length && !f ? html`<p class="empty">${this.t("car.log_empty")}</p>` : nothing}
      </div>`;
  }

  private charging(w: Win): TemplateResult {
    const list = sessions(this.data.level ?? [], this.config?.capacity).filter((s) => s.start >= w.from);
    const counter = increments(this.data.energy ?? []);
    const energy = counter.length ? counter : list.filter((s) => s.kwh !== undefined).map((s) => ({ t: s.start, v: s.kwh! }));
    const kwh = sum(sumByBucket(energy, w));
    const home = sum(sumByBucket(increments(this.data.home_energy ?? []), w));
    const solar = sum(sumByBucket(increments(this.data.solar_energy ?? []), w));
    const price = this.price(this.config?.priceKwh);
    const dc = list.filter((s) => s.dc).length;
    const tiles = [
      { label: "kWh", value: this.n(kwh) },
      { label: this.t("car.st_sessions"), value: this.n(list.length) },
      ...(home > 0 && kwh > 0 ? [{ label: this.t("car.st_home"), value: `${this.n(Math.min(100, (home / kwh) * 100))} %` }] : []),
      ...(solar > 0 && kwh > 0 ? [{ label: this.t("car.st_solar"), value: `${this.n(Math.min(100, (solar / kwh) * 100))} %` }] : []),
      ...(dc ? [{ label: this.t("car.st_dc"), value: `${this.n((dc / list.length) * 100)} %` }] : []),
      ...(price !== undefined && kwh > 0 ? [{ label: this.t("car.st_cost"), value: this.money(kwh * price) }] : []),
    ];
    return html`${this.tiles(tiles)}
      ${this.chart("chg", this.t("car.st_charged"), this.perBucket(energy, w), w, "bars", "kWh", 1)}
      ${price !== undefined ? this.chart("chgc", this.t("car.st_charge_cost"), this.perBucket(energy.map((x) => ({ t: x.t, v: x.v * price })), w), w, "bars", this.config?.currency ?? "Kč", 0, "var(--vi-color-accent-2, #ff4fa3)") : nothing}
      <div class="list">
        ${[...list].reverse().slice(0, 4).map(
          (s) => html`<div><span>${this.dateLabel(s.start, "day")} ${this.dateLabel(s.start, "hour")}${s.dc ? " · DC" : ""}</span><span>${[`${this.n(s.from)} → ${this.n(s.to)} %`, s.kwh !== undefined ? `${this.n(s.kwh, 1)} kWh` : "", `${this.n(s.hours)} h`].filter(Boolean).join(" · ")}</span></div>`,
        )}
      </div>`;
  }

  private battery(w: Win): TemplateResult {
    const c = this.config!;
    const d = this.data;
    const line = (role: string, id: string, title: string, unit: string, digits = 0) =>
      this.chart(id, title, (d[role] ?? []).map((p) => ({ t: p.t, v: val(p)! })).filter((p) => p.v !== undefined), w, "line", unit, digits);
    const unit = (role: string, def: string) => String(this.hass?.states?.[c.ent[role] ?? ""]?.attributes?.unit_of_measurement ?? def);
    const part = (b: string): unknown => {
      if (b === "level" && c.ent.level) return line("level", "lvl", this.t("car.bat_level"), "%");
      if (b === "soh" && c.ent.soh) return html`${this.tiles([{ label: this.t("car.bat_soh"), value: `${this.n(this.num("soh"), 1)} %`, warn: (this.num("soh") ?? 100) < 80 }])}${line("soh", "soh", this.t("car.bat_soh_chart"), "%", 1)}`;
      if (b === "capacity" && c.ent.capacity) return html`${this.tiles([{ label: this.t("car.bat_capacity"), value: `${this.n(this.num("capacity"), 1)} ${unit("capacity", "kWh")}` }])}${line("capacity", "cap", this.t("car.bat_capacity"), unit("capacity", "kWh"), 1)}`;
      if (b === "temp" && c.ent.temp) return line("temp", "tmp", this.t("car.bat_temp"), unit("temp", "°C"), 1);
      if (b === "cells" && c.ent.cell_min && c.ent.cell_max) {
        const delta = cellDelta(this.num("cell_min"), this.num("cell_max"));
        const max = new Map((d.cell_max ?? []).map((p) => [p.t, val(p)]));
        const series = (d.cell_min ?? []).map((p) => ({ t: p.t, v: cellDelta(val(p), max.get(p.t))! })).filter((p) => p.v !== undefined);
        const bal = c.ent.balancing ? this.hass?.states?.[c.ent.balancing]?.state : undefined;
        return html`${this.tiles([
          { label: this.t("car.bat_cell_min"), value: `${this.n(this.num("cell_min"), 3)} ${unit("cell_min", "V")}` },
          { label: this.t("car.bat_cell_max"), value: `${this.n(this.num("cell_max"), 3)} ${unit("cell_max", "V")}` },
          { label: this.t("car.bat_delta"), value: delta !== undefined ? `${delta} mV` : "–", warn: (delta ?? 0) > 30 },
          ...(bal !== undefined ? [{ label: this.t("car.bat_balancing"), value: this.t(bal === "on" ? "card.on" : "card.off") }] : []),
        ])}${this.chart("cell", this.t("car.bat_delta_chart"), series, w, "line", "mV")}`;
      }
      if (b === "v12" && c.ent.v12) return html`${this.tiles([{ label: this.t("car.bat_12v"), value: `${this.n(this.num("v12"), 1)} ${unit("v12", "V")}`, warn: unit("v12", "V") === "V" && (this.num("v12") ?? 13) < 12.2 }])}${line("v12", "v12", this.t("car.bat_12v"), unit("v12", "V"), 2)}`;
      if (b === "range_full" && c.ent.range && c.ent.level) return this.chart("full", this.t("car.bat_range_full"), fullRange(d.range ?? [], d.level ?? []), w, "line", "km");
      if (b === "drain" && c.ent.level) {
        const v = standbyDrain(d.level ?? [], d.odometer ?? []);
        return this.tiles([{ label: this.t("car.bat_drain"), value: v !== undefined ? `${this.n(v, 1)} %/d` : "–", warn: (v ?? 0) > 3 }]);
      }
      if (b === "habits" && c.ent.level) {
        const h = levelHabits(d.level ?? []);
        return h
          ? html`<div class="chart"><p class="cap"><span>${this.t("car.bat_habits")}</span></p>
              <div class="split" aria-hidden="true"><i class="low" style="flex:${h.low}"></i><i class="mid" style="flex:${h.mid}"></i><i class="high" style="flex:${h.high}"></i></div>
              <p class="axis"><span>&lt;20 %: ${h.low} %</span><span>20–80 %: ${h.mid} %</span><span>&gt;80 %: ${h.high} %</span></p></div>`
          : nothing;
      }
      if (b === "cycles" && c.capacity) {
        const total = sum(increments(d.energy ?? []).map((x) => x.v)) || sum(sessions(d.level ?? [], c.capacity).map((s) => s.kwh ?? 0));
        return this.tiles([{ label: this.t("car.bat_cycles"), value: this.n(total / c.capacity, 1) }]);
      }
      return nothing;
    };
    return html`${c.battery.map(part)}`;
  }

  private trips(w: Win): TemplateResult {
    const c = this.config!;
    const st = (role: string) => (c.ent[role] ? this.hass?.states?.[c.ent[role]!] : undefined);
    const tile = (role: string, label: string) => {
      const s = st(role);
      return s && this.num(role) !== undefined ? [{ label, value: `${this.n(this.num(role), 1)} ${String(s.attributes?.unit_of_measurement ?? "")}`.trim() }] : [];
    };
    const last = [...tile("trip_distance", this.t("car.trip_distance")), ...tile("trip_duration", this.t("car.trip_duration")), ...tile("trip_speed", this.t("car.trip_speed")), ...tile("trip_consumption", this.t("car.st_consumption"))];
    const km = this.km(w);
    const pKwh = this.price(c.priceKwh);
    const pL = this.price(c.priceL);
    const cost = sum(sumByBucket(this.usedKwh(), w)) * (pKwh ?? 0) + sum(sumByBucket(this.usedLitres(), w)) * (pL ?? 0);
    return html`${last.length ? html`<p class="cap"><span>${this.t("car.trip_last")}</span></p>${this.tiles(last)}` : nothing}
      ${this.tiles([{ label: this.t("car.st_distance"), value: `${this.n(km)} km` }, ...(cost > 0 && km > 0 ? [{ label: this.t("car.st_per_km"), value: this.money(cost / km) }] : [])])}
      ${this.chart("odo", this.t("car.st_mileage"), this.perBucket(increments(this.data.odometer ?? []), w), w, "bars", "km")}`;
  }

  // ---------- Bazén a Topení (návrh 45) ----------

  /** Spotřeba a cena za období z počítadla energie. */
  private use(w: Win): TemplateResult {
    const unit = String(this.hass?.states?.[this.config?.ent.energy ?? ""]?.attributes?.unit_of_measurement ?? "kWh");
    const k = unit === "Wh" ? 0.001 : unit === "MWh" ? 1000 : 1;
    const items = increments(this.data.energy ?? []).map((x) => ({ t: x.t, v: x.v * k }));
    const kwh = sum(sumByBucket(items, w));
    const price = this.price(this.config?.priceKwh);
    return html`${this.tiles([{ label: "kWh", value: this.n(kwh, kwh < 20 ? 1 : 0) }, ...(price !== undefined ? [{ label: this.t("car.st_cost"), value: this.money(kwh * price) }] : [])])}
      ${this.chart("use", this.t("car.st_used"), this.perBucket(items, w), w, "bars", "kWh", 1)}`;
  }

  private openEntry(e?: ServiceEntry): void {
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    this.entry = { task: e?.task ?? "", note: e?.note ?? "", cost: e?.cost !== undefined ? String(e.cost) : "", date: e?.date ?? today, id: e?.id };
  }

  private submitEntry(): void {
    const f = this.entry;
    if (!f?.task.trim() || !f.date) return;
    const cost = Number(f.cost.replace(",", "."));
    const row: ServiceEntry = { id: f.id ?? `${Date.now()}`, date: f.date, task: f.task.trim(), ...(f.note.trim() ? { note: f.note.trim() } : {}), ...(f.cost && Number.isFinite(cost) ? { cost } : {}) };
    const rest = ((this.log ?? []) as unknown as ServiceEntry[]).filter((x) => x.id !== row.id);
    void this.saveLog([...rest, row].sort((a, b) => a.date.localeCompare(b.date)));
  }

  private serviceLog(): TemplateResult {
    const list = (this.log ?? []) as unknown as ServiceEntry[];
    const f = this.entry;
    const field = (key: "date" | "task" | "note" | "cost", label: string, type = "text") => html`<label><span>${label}</span><input
        type=${type}
        inputmode=${key === "cost" ? "decimal" : nothing}
        .value=${f![key]}
        @input=${(e: Event) => {
          this.entry = { ...this.entry!, [key]: (e.target as HTMLInputElement).value };
        }}
      /></label>`;
    return html`<button type="button" class="act" @click=${() => (this.entry ? (this.entry = undefined) : this.openEntry())}>${this.t(f ? "confirm.cancel" : "car.book_add")}</button>
      ${f
        ? html`<div class="form">
            ${this.config?.tasks?.length ? html`<div class="picks">${this.config.tasks.map((x) => html`<button type="button" class="act" aria-pressed=${f.task === x ? "true" : "false"} @click=${() => (this.entry = { ...this.entry!, task: x })}>${x}</button>`)}</div>` : nothing}
            ${field("date", this.t("car.log_date"), "date")}${field("task", this.t("car.book_task"))}${field("note", this.t("car.book_note"))}${field("cost", `${this.t("car.log_price")} (${this.config?.currency ?? "Kč"})`)}
            <button type="button" class="act" @click=${() => this.submitEntry()}>${this.t("car.log_save")}</button>
          </div>`
        : nothing}
      ${this.logError ? html`<p class="empty">${this.t("car.log_error")}</p>` : nothing}
      <div class="list">
        ${[...list].reverse().slice(0, 20).map(
          (e) => html`<div>
            <button type="button" class="link" @click=${() => this.openEntry(e)}>${new Date(e.date).toLocaleDateString(this.loc())} · ${e.task}</button>
            <span>${[e.note ?? "", e.cost !== undefined ? this.money(e.cost) : ""].filter(Boolean).join(" · ")}</span>
            <button type="button" class="link del" aria-label=${this.t("car.log_delete")} @click=${() => void this.saveLog(list.filter((x) => x.id !== e.id))}>×</button>
          </div>`,
        )}
        ${!list.length && !f ? html`<p class="empty">${this.t("car.log_empty")}</p>` : nothing}
      </div>`;
  }

  render(): unknown {
    const c = this.config;
    if (!c || !c.stats.length) return nothing;
    const w = this.win();
    const p = this.period ?? c.period ?? "month";
    const dateInput = (key: "from" | "to", fallback: number) => html`<label><span>${this.t(`car.period_${key}`)}</span><input
        type="date"
        .value=${this.custom[key] ?? new Date(fallback - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)}
        @change=${(e: Event) => {
          this.custom = { ...this.custom, [key]: (e.target as HTMLInputElement).value };
          this.requestUpdate();
        }}
      /></label>`;
    const timed = c.stats.some((s) => s !== "service_log");
    return html`<div class="stats">
      ${timed
        ? renderModes({
            items: CAR_PERIODS.map((x) => ({ id: x, label: this.t(`car.period_${x}`), show: "text" as const })),
            active: p,
            label: this.t("car.period"),
            lang: this.loc(),
            onSelect: (id) => (this.period = id as CarPeriod),
          })
        : nothing}
      ${timed && p === "custom" ? html`<div class="form two">${dateInput("from", w.from)}${dateInput("to", w.to - 86400_000)}</div>` : nothing}
      ${c.stats.map((s) => {
        const body = s === "use" ? this.use(w) : s === "service_log" ? this.serviceLog() : s === "consumption" ? this.consumption(w) : s === "refuel" ? this.refuel(w) : s === "fuel_log" ? this.fuelLog(w) : s === "charging" ? this.charging(w) : s === "battery" ? this.battery(w) : this.trips(w);
        return html`<section part="stat"><h3>${this.t(`car.stat_${s}`)}</h3>${body}</section>`;
      })}
    </div>`;
  }

  static styles = [
    partsStyles,
    chartStyles,
    css`
      :host {
        display: block;
        container-type: inline-size;
      }
      .stats {
        display: grid;
        gap: ${tv("space-section")};
        margin-top: ${tv("space-section")};
      }
      .stats .modes {
        margin-top: 0;
      }
      section {
        display: grid;
        gap: ${tv("space-gap-small")};
        min-width: 0;
      }
      h3 {
        margin: 0;
        padding: 0 ${tv("space-preset-x")};
        font-size: ${tv("font-size-status")};
        font-weight: ${tv("font-weight-title")};
      }
      .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(76px, 1fr));
        gap: ${tv("space-gap-small")};
      }
      .tiles span {
        display: grid;
        justify-items: center;
        text-align: center;
        gap: 2px;
        padding: ${tv("space-gap-small")} 4px;
        border-radius: ${tv("radius-button")};
        background: ${tv("color-panel")};
        min-width: 0;
      }
      .tiles b {
        font-weight: ${tv("font-weight-title")};
        overflow-wrap: anywhere;
      }
      .tiles small,
      .cap,
      .axis,
      .empty,
      .form span {
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
      }
      .tiles .warn b {
        color: ${stateText("status-warn")};
      }
      .cap,
      .axis {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 4px ${tv("space-gap-small")};
        margin: 0;
        padding: 0 ${tv("space-preset-x")};
      }
      .empty {
        margin: 0;
        padding: 0 ${tv("space-preset-x")};
      }
      .chart {
        display: grid;
        gap: 4px;
        min-width: 0;
      }
      .plot {
        position: relative;
        height: ${tv("graph-height")};
      }
      .plot svg {
        width: 100%;
        height: 100%;
        display: block;
      }
      .split {
        display: flex;
        height: 10px;
        border-radius: 5px;
        overflow: hidden;
        margin: 0 ${tv("space-preset-x")};
        background: ${tv("color-track")};
      }
      .split .low {
        background: ${tv("status-warn")};
      }
      .split .mid {
        background: ${tv("status-ok")};
      }
      .split .high {
        background: ${tv("color-accent-2")};
      }
      .list {
        display: grid;
        font-size: ${tv("font-size-small")};
      }
      .list > div {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 4px ${tv("space-gap-small")};
        padding: 4px ${tv("space-preset-x")};
        border-top: ${tv("border-width")} solid ${tv("color-panel-border")};
      }
      .act {
        min-height: ${tv("size-touch")};
        border: 0;
        border-radius: ${tv("radius-button")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
        cursor: pointer;
      }
      .link {
        min-height: ${tv("size-touch")};
        padding: 0;
        border: 0;
        background: none;
        color: ${tv("color-text")};
        font: inherit;
        cursor: pointer;
      }
      .link.del {
        min-width: ${tv("size-touch")};
      }
      .form {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: ${tv("space-gap-small")};
      }
      .form label {
        display: grid;
        gap: 2px;
        min-width: 0;
      }
      .form .act,
      .form .picks {
        grid-column: 1 / -1;
      }
      .picks {
        display: flex;
        flex-wrap: wrap;
        gap: ${tv("space-gap-small")};
      }
      .picks .act {
        padding: 0 ${tv("space-preset-x")};
      }
      .picks .act[aria-pressed="true"] {
        background: ${tv("color-text")};
        color: ${tv("color-surface-base")};
      }
      input {
        min-width: 0;
        width: 100%;
        box-sizing: border-box;
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-gap-small")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: ${tv("radius-button")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
        color-scheme: dark light;
      }
    `,
  ];
}
