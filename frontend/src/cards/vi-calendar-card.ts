// Karta Kalendář a svoz odpadu (vi-calendar-card, „Vi final“ fáze 2.7, průzkum docs/vyzkum/kalendar.md).
// Agenda po dnech z více kalendářů (barva kalendáře, celodenní, místo, klepnutím popis), týdenní pás s tečkami
// (výběr dne), přidání události (sdílené okno s poli z karty Graf) a svoz odpadu jako dlaždice „za N dní“ (čidla
// s dny nebo datem, nebo události kalendáře podle druhu odpadu). Události přes službu calendar.get_events
// (návratová odpověď), načtení jednou za 15 min a po změně kalendáře; bez spojení tiše prázdné. Kostra ViModeCard
// (záhlaví, štítky, podoby) jako Upozornění; řádky seznamu ze stylu Upozornění (.nt-*).
// Podoby: normální, zjednodušená (záhlaví s nejbližší událostí a svoz), minimalistická, jen svoz (layout: waste).
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, withWidth, type EntityStatus } from "../core/card-base";
import { press } from "../parts/press";
import { FieldsController, renderFieldsDialog, type ScriptField } from "../parts/fields-dialog";
import { tv } from "../tokens/tokens";

export const CALENDAR_CARD_TYPE = "vi-calendar-card";
export const CALENDAR_CARD_EDITOR = "vi-calendar-card-editor";

export interface CalendarRef {
  entity: string;
  name?: string;
  color?: string;
}

export interface WasteRef {
  /** Čidlo (dny, datum, text „zítra“) nebo kalendář svozu. */
  entity: string;
  name?: string;
  color?: string;
  icon?: string;
  /** U kalendáře: jen události s tímto textem (např. „plast“). */
  match?: string;
}

export interface CalendarCardConfig extends ModeCardConfig {
  entities?: (string | CalendarRef)[];
  /** Kolik dní dopředu (výchozí 7). */
  days?: number;
  /** Nejvýš událostí v agendě, zbytek „+N dalších“ (výchozí 8). */
  max_events?: number;
  /** Týdenní pás nad agendou (výchozí ano). */
  week?: boolean;
  /** Tlačítko Přidat událost (výchozí ano, jen u kalendářů, které to umí). */
  add?: boolean;
  waste?: (string | WasteRef)[];
}

export interface CalEvent {
  cal: string;
  summary: string;
  start: Date;
  end: Date;
  allDay: boolean;
  location?: string;
  description?: string;
}

export interface WasteItem {
  entity: string;
  name: string;
  kind: WasteKind;
  days: number;
  date?: Date;
  color: string;
  icon: string;
}

export type WasteKind = "mixed" | "plastic" | "paper" | "bio" | "glass" | "metal" | "other";

const WASTE: { kind: WasteKind; re: RegExp; icon: string; color: string }[] = [
  { kind: "plastic", re: /plast|plastic|pet|yellow|žlut|zlut|gelb/i, icon: "mdi:recycle", color: "var(--vi-waste-plastic, #f2c94c)" },
  { kind: "paper", re: /papír|papir|paper|cardboard|blue|modr|papier|karton/i, icon: "mdi:newspaper-variant-outline", color: "var(--vi-waste-paper, #4f8ff7)" },
  { kind: "bio", re: /bio|organic|garden|green waste|kompost|hněd|hned|zelen|tráv|trav/i, icon: "mdi:leaf", color: "var(--vi-waste-bio, #8bc34a)" },
  { kind: "glass", re: /sklo|glass|glas/i, icon: "mdi:bottle-wine-outline", color: "var(--vi-waste-glass, #26a69a)" },
  { kind: "metal", re: /kov|metal|plech|dose/i, icon: "mdi:silverware-fork-knife", color: "var(--vi-waste-metal, #b0bec5)" },
  { kind: "mixed", re: /směs|smes|komun|zbyt|rest|mixed|general|black|černá|cerna|popel|household|landfill/i, icon: "mdi:trash-can-outline", color: "var(--vi-waste-mixed, #9e9e9e)" },
];

const CAL_COLORS = ["var(--vi-color-accent-1, #ff5fa2)", "var(--vi-color-accent-2, #4f8ff7)", "var(--vi-status-ok, #4caf50)", "var(--vi-status-warn, #ffb74d)", "var(--vi-color-accent-3, #b388ff)", "var(--vi-color-cool, #4dd0e1)"];

export function wasteKind(text: string): (typeof WASTE)[number] | undefined {
  return WASTE.find((w) => w.re.test(text));
}

/** Začátek dne (místní čas). */
export function dayStart(d: Date | number): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Dny mezi dnem a dneškem (0 = dnes, 1 = zítra). */
export function daysFrom(d: Date, now = new Date()): number {
  return Math.round((dayStart(d).getTime() - dayStart(now).getTime()) / 86400000);
}

/** Datum ze stavu čidla svozu: číslo dní, datum, „dnes“, „zítra“, „in 3 days“, „za 3 dny“, atributy daysTo / days. */
export function wasteDays(state: string | undefined, attrs: Record<string, unknown> = {}, now = new Date()): number | undefined {
  for (const k of ["daysTo", "days_to", "days", "days_until", "daysUntil"]) {
    const n = Number(attrs[k]);
    if (attrs[k] !== undefined && attrs[k] !== null && attrs[k] !== "" && Number.isFinite(n)) return n;
  }
  const s = String(state ?? "").trim().toLowerCase();
  if (!s || s === "unknown" || s === "unavailable") return undefined;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Math.round(Number(s));
  if (/^(today|dnes|heute)\b/.test(s)) return 0;
  if (/^(tomorrow|zítra|zitra|morgen)\b/.test(s)) return 1;
  const iso = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return daysFrom(new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])), now);
  const cz = s.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  if (cz) return daysFrom(new Date(Number(cz[3]), Number(cz[2]) - 1, Number(cz[1])), now);
  // Až po datech: „bin 2026-12-20“ není „in 2026“.
  const m = s.match(/(?:^|[\s([,:;–—-])(?:in|za)\s+(\d+)(?!\d*[.,]\d)/);
  if (m) return Number(m[1]);
  return undefined;
}

/** Událost z odpovědi calendar.get_events (datum „2026-12-14“ = celý den, jinak čas). */
export function parseEvent(cal: string, e: Record<string, unknown>): CalEvent | undefined {
  const s = String(e.start ?? "");
  const en = String(e.end ?? s);
  const allDay = /^\d{4}-\d{2}-\d{2}$/.test(s);
  const d = (x: string) => (allDay ? new Date(`${x}T00:00:00`) : new Date(x));
  const start = d(s);
  const end = d(en);
  if (!Number.isFinite(start.getTime())) return undefined;
  return { cal, summary: String(e.summary ?? ""), start, end: Number.isFinite(end.getTime()) ? end : start, allDay, location: e.location ? String(e.location) : undefined, description: e.description ? String(e.description) : undefined };
}

const isCal = (id: string) => id.startsWith("calendar.");

export class ViCalendarCard extends ViModeCard {
  private events: CalEvent[] = [];
  private loadedKey = "";
  private loadedAt = 0;
  private loading = false;
  private day?: number;
  private openIdx?: string;
  private all = false;
  private addDlg = new FieldsController(this);
  private timer?: number;

  static getConfigElement(): HTMLElement {
    return document.createElement(CALENDAR_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const cals = Object.keys(hass?.states ?? {}).filter(isCal).slice(0, 2);
    return { entities: cals };
  }

  private get kc(): CalendarCardConfig {
    return (this.config ?? {}) as CalendarCardConfig;
  }

  protected validateConfig(): string {
    return "";
  }

  calendars(): CalendarRef[] {
    const raw = Array.isArray(this.kc.entities) ? this.kc.entities : this.kc.entity ? [this.kc.entity] : [];
    return raw
      .map((x) => (typeof x === "string" ? { entity: x } : x && typeof x === "object" && typeof x.entity === "string" ? x : undefined))
      .filter((x): x is CalendarRef => !!x && isCal(x.entity))
      .map((x, i) => ({ ...x, color: x.color || CAL_COLORS[i % CAL_COLORS.length] }));
  }

  private wasteRefs(): WasteRef[] {
    return (Array.isArray(this.kc.waste) ? this.kc.waste : [])
      .map((x) => (typeof x === "string" ? { entity: x } : x && typeof x === "object" && typeof x.entity === "string" ? x : undefined))
      .filter((x): x is WasteRef => !!x);
  }

  private dayCount(): number {
    const n = Number(this.kc.days);
    return Number.isFinite(n) && n >= 1 ? Math.min(31, Math.round(n)) : 7;
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.timer = window.setInterval(() => ((this.loadedAt = 0), this.requestUpdate()), 15 * 60000);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.timer) window.clearInterval(this.timer);
    this.timer = undefined;
  }

  protected watchedEntities() {
    return [...super.watchedEntities(), ...this.calendars().map((c) => c.entity), ...this.wasteRefs().map((w) => w.entity)];
  }

  /** Načte události, když se změní kalendáře (stav, poslední změna) nebo uplyne 15 min. */
  protected willUpdate(ch: PropertyValues): void {
    super.willUpdate?.(ch);
    const ids = [...new Set([...this.calendars().map((c) => c.entity), ...this.wasteRefs().map((w) => w.entity).filter(isCal)])];
    const key = ids.map((id) => `${id}:${this.hass?.states?.[id]?.last_changed ?? ""}:${this.hass?.states?.[id]?.state ?? ""}`).join("|") + `|${this.dayCount()}|${dayStart(Date.now()).getTime()}`;
    if (!ids.length || !this.hass?.callWS || this.loading) return;
    if (key === this.loadedKey && Date.now() - this.loadedAt < 15 * 60000) return;
    this.loadedKey = key;
    this.loadedAt = Date.now();
    void this.load(ids);
  }

  private async load(ids: string[]): Promise<void> {
    this.loading = true;
    try {
      const start = dayStart(Date.now());
      const wasteDaysAhead = this.wasteRefs().some((w) => isCal(w.entity)) ? 31 : 0;
      const end = new Date(start.getTime() + Math.max(this.dayCount(), wasteDaysAhead) * 86400000);
      const r = await this.hass!.callWS!<{ response?: Record<string, { events?: Record<string, unknown>[] }> }>({
        type: "call_service",
        domain: "calendar",
        service: "get_events",
        target: { entity_id: ids },
        service_data: { start_date_time: start.toISOString(), end_date_time: end.toISOString() },
        return_response: true,
      });
      const out: CalEvent[] = [];
      for (const [cal, v] of Object.entries(r?.response ?? {})) for (const e of Array.isArray(v?.events) ? v.events : []) {
        const x = e && typeof e === "object" ? parseEvent(cal, e) : undefined;
        if (x) out.push(x);
      }
      this.events = out.sort((a, b) => a.start.getTime() - b.start.getTime() || Number(b.allDay) - Number(a.allDay));
    } catch {
      this.events = [];
    }
    this.loading = false;
    this.requestUpdate();
  }

  /** Události kalendářů karty v období (bez kalendářů jen pro svoz). */
  agenda(now = new Date()): CalEvent[] {
    const cals = new Set(this.calendars().map((c) => c.entity));
    const from = now.getTime();
    const to = dayStart(now).getTime() + this.dayCount() * 86400000;
    return this.events.filter((e) => cals.has(e.cal) && e.end.getTime() > from && e.start.getTime() < to && !(e.allDay && e.end.getTime() <= dayStart(now).getTime()));
  }

  /** Svoz odpadu: nejbližší termín každého druhu, seřazené od nejbližšího. */
  waste(now = new Date()): WasteItem[] {
    const out: WasteItem[] = [];
    for (const w of this.wasteRefs()) {
      const st = this.hass?.states?.[w.entity];
      if (isCal(w.entity)) {
        const seen = new Set<string>();
        for (const e of this.events) {
          if (e.cal !== w.entity || (w.match && !e.summary.toLowerCase().includes(w.match.toLowerCase()))) continue;
          const days = daysFrom(e.start, now);
          if (days < 0) continue;
          const k = wasteKind(e.summary);
          const id = w.match ? w.match : (k?.kind ?? e.summary);
          if (seen.has(id)) continue;
          seen.add(id);
          out.push({ entity: w.entity, name: w.name || e.summary, kind: k?.kind ?? "other", days, date: e.start, color: w.color || k?.color || CAL_COLORS[1], icon: w.icon || k?.icon || "mdi:trash-can-outline" });
        }
        continue;
      }
      if (!st) continue;
      const days = wasteDays(st.state, st.attributes, now);
      if (days === undefined || days < 0) continue;
      const name = w.name || String(st.attributes?.friendly_name ?? w.entity);
      const k = wasteKind(`${name} ${w.entity}`);
      out.push({ entity: w.entity, name, kind: k?.kind ?? "other", days, color: w.color || k?.color || CAL_COLORS[1], icon: w.icon || k?.icon || "mdi:trash-can-outline" });
    }
    return out.sort((a, b) => a.days - b.days);
  }

  private calOf(id: string): CalendarRef | undefined {
    return this.calendars().find((c) => c.entity === id);
  }

  private hassLang(): string | undefined {
    return this.hass?.language;
  }

  private time(d: Date): string {
    return d.toLocaleTimeString(this.hassLang(), { hour: "numeric", minute: "2-digit" });
  }

  /** „Dnes“, „Zítra“, „St 16. 12.“ */
  dayLabel(d: Date, now = new Date()): string {
    const n = daysFrom(d, now);
    if (n === 0) return this.t("calendar.today");
    if (n === 1) return this.t("calendar.tomorrow");
    return d.toLocaleDateString(this.hassLang(), { weekday: "short", day: "numeric", month: "numeric" });
  }

  /** „dnes“, „zítra“, „za 5 dní“. */
  inDays(n: number): string {
    return n === 0 ? this.t("calendar.w_today") : n === 1 ? this.t("calendar.w_tomorrow") : this.t(n >= 2 && n <= 4 ? "calendar.w_in_few" : "calendar.w_in", { n: String(n) });
  }

  private eventTime(e: CalEvent): string {
    if (e.allDay) return this.t("calendar.all_day");
    return `${this.time(e.start)}–${this.time(e.end)}`;
  }

  protected mainStatus(): EntityStatus {
    if (!this.calendars().length && !this.wasteRefs().length) return "none";
    const now = Date.now();
    return this.agenda().some((e) => e.start.getTime() <= now && e.end.getTime() > now) ? "on" : "off";
  }

  protected cardTitle(): string {
    return this.kc.name || (this.kc.layout === "waste" ? this.t("calendar.waste") : this.t("calendar.title"));
  }

  protected headerIcon(icon: string): string {
    if (this.kc.icon) return icon;
    return this.kc.layout === "waste" ? "mdi:trash-can-outline" : "mdi:calendar";
  }

  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    return key === "power_button" ? false : super.shown(key);
  }

  getCardSize(): number {
    return this.kc.layout === "compact" || this.kc.layout === "minimal" ? 1 : 4;
  }

  getGridOptions() {
    return withWidth(this.kc.width, { columns: autoColumns(this.kc.layout === "minimal" ? 200 : 320, this.kc.layout === "minimal" ? "third" : "half"), min_columns: 4, rows: "auto" }, this.kc.layout === "minimal" ? "third" : "half");
  }

  protected sectionDefaults(): CardSection[] {
    return ["waste", "schedule", "more", "values"];
  }

  /** „Teď: Porada“, „Další: Porada · 14:00“, „Zítra plast“, „Dnes nic“. */
  protected stateText(s: EntityStatus): string {
    if (s === "missing" || s === "unavailable") return this.t("card.unavailable");
    const own = this.kc.state_text;
    const text = this.summaryText();
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  private summaryText(): string {
    const now = new Date();
    if (this.kc.layout === "waste") {
      const w = this.waste(now)[0];
      return w ? `${w.name} · ${this.inDays(w.days)}` : this.t("calendar.no_waste");
    }
    const list = this.agenda(now);
    const cur = list.find((e) => !e.allDay && e.start <= now && e.end > now);
    if (cur) return this.t("calendar.now", { name: cur.summary });
    const next = list.find((e) => e.start > now || e.allDay);
    if (!next) return this.loading && !this.loadedAt ? "…" : this.t("calendar.nothing");
    const when = next.allDay ? this.dayLabel(next.start, now) : daysFrom(next.start, now) === 0 ? this.time(next.start) : `${this.dayLabel(next.start, now)} ${this.time(next.start)}`;
    return this.t("calendar.next", { name: next.summary, when });
  }

  /** Minimalistická: jen čas nejbližší události nebo „Teď“, u svozu „zítra“. */
  protected minimalValue(): string | undefined {
    const now = new Date();
    if (this.kc.layout === "waste") {
      const w = this.waste(now)[0];
      return w ? this.inDays(w.days) : "–";
    }
    const list = this.agenda(now);
    if (list.some((e) => !e.allDay && e.start <= now && e.end > now)) return this.t("calendar.now_short");
    const next = list.find((e) => e.start > now);
    if (!next) return "–";
    return daysFrom(next.start, now) === 0 ? this.time(next.start) : this.dayLabel(next.start, now);
  }

  protected minimalOffText(): string {
    return this.minimalValue() ?? "–";
  }

  // ---------- svoz ----------

  private renderWaste(): TemplateResult | typeof nothing {
    const c = this.kc;
    if (c.layout === "minimal") return nothing;
    const list = this.waste();
    if (!list.length) return c.layout === "waste" ? html`<div class="nt-empty" role="status">${this.t("calendar.no_waste")}</div>` : nothing;
    const shown = c.layout === "compact" ? list.slice(0, 3) : list;
    return html`<div class="ws" role="list" aria-label=${this.t("calendar.waste")}>
      ${shown.map(
        (w) => {
          const p = press(() => this.moreInfoOf(w.entity));
          return html`<div class="ws-tile ${w.days <= 1 ? "soon" : ""}" role="listitem" tabindex="0" style="--_wc: ${w.color}" @pointerdown=${p.down} @pointermove=${p.move} @pointerup=${p.up} @pointercancel=${p.up} @click=${p.click} @contextmenu=${p.contextmenu} @keydown=${p.keydown}>
          <span class="ws-ic"><vi-icon .icon=${w.icon} still></vi-icon></span>
          <span class="ws-txt"><span class="ws-name">${w.name}</span><span class="ws-when">${this.inDays(w.days)}</span></span>
        </div>`;
        },
      )}
    </div>`;
  }

  // ---------- týden a agenda ----------

  private renderWeek(): TemplateResult | typeof nothing {
    const c = this.kc;
    if (c.week === false || c.layout === "compact" || c.layout === "minimal" || c.layout === "waste" || !this.calendars().length) return nothing;
    const now = new Date();
    const list = this.agenda(now);
    const days = Array.from({ length: 7 }, (_, i) => new Date(dayStart(now).getTime() + i * 86400000 + 3600000));
    return html`<div class="wk" role="tablist" aria-label=${this.t("calendar.week")}>
      ${days.map((d, i) => {
        const evs = list.filter((e) => daysFrom(e.start, now) <= i && daysFrom(new Date(e.end.getTime() - 1), now) >= i);
        const cols = [...new Set(evs.map((e) => this.calOf(e.cal)?.color ?? CAL_COLORS[0]))].slice(0, 3);
        const sel = this.day === i;
        return html`<button type="button" role="tab" class="wk-d ${sel ? "sel" : ""} ${i === 0 ? "today" : ""}" aria-selected=${sel ? "true" : "false"} @click=${() => ((this.day = sel ? undefined : i), (this.all = false), this.requestUpdate())}>
          <span class="wk-n">${d.toLocaleDateString(this.hassLang(), { weekday: "short" })}</span>
          <b>${d.getDate()}</b>
          <span class="wk-dots">${cols.map((col) => html`<i style="background: ${col}"></i>`)}</span>
        </button>`;
      })}
    </div>`;
  }

  private canAdd(): boolean {
    if (this.kc.add === false) return false;
    return this.calendars().some((c) => (Number(this.hass?.states?.[c.entity]?.attributes?.supported_features) & 1) === 1);
  }

  private renderAgenda(): TemplateResult | typeof nothing {
    const c = this.kc;
    if (c.layout === "compact" || c.layout === "minimal" || c.layout === "waste" || !this.calendars().length) return nothing;
    const now = new Date();
    let list = this.agenda(now);
    if (this.day !== undefined) list = list.filter((e) => daysFrom(e.start, now) <= this.day! && daysFrom(new Date(e.end.getTime() - 1), now) >= this.day!);
    const max = Number.isFinite(c.max_events) && Number(c.max_events) > 0 ? Number(c.max_events) : 8;
    const shown = this.all ? list : list.slice(0, max);
    const rest = list.length - shown.length;
    const rows: TemplateResult[] = [];
    let last = "";
    shown.forEach((e, i) => {
      const day = this.day !== undefined ? this.dayLabel(new Date(dayStart(now).getTime() + this.day * 86400000 + 3600000), now) : this.dayLabel(e.start < now ? now : e.start, now);
      if (day !== last) {
        rows.push(html`<div class="ag-day" role="presentation">${day}</div>`);
        last = day;
      }
      const id = `${e.cal}|${e.start.getTime()}|${i}`;
      const open = this.openIdx === id;
      const cal = this.calOf(e.cal);
      const live = !e.allDay && e.start <= now && e.end > now;
      const p = press(() => ((this.openIdx = open ? undefined : id), this.requestUpdate()));
      rows.push(html`<div class="ag-ev ${open ? "open" : ""} ${live ? "live" : ""}" role="listitem" tabindex="0" style="--_cc: ${cal?.color ?? CAL_COLORS[0]}" aria-expanded=${e.description || e.location ? String(open) : nothing} @pointerdown=${p.down} @pointermove=${p.move} @pointerup=${p.up} @pointercancel=${p.up} @click=${p.click} @contextmenu=${p.contextmenu} @keydown=${p.keydown}>
        <span class="ag-bar" aria-hidden="true"></span>
        <span class="ag-time">${e.allDay ? this.eventTime(e) : this.eventTime(e).split("–").map((p, i, a) => html`<span class="nw">${p}${i < a.length - 1 ? "–" : ""}</span>`)}</span>
        <span class="ag-txt">
          <span class="ag-title">${e.summary || this.t("calendar.untitled")}</span>
          ${e.location ? html`<span class="ag-sub">${e.location}</span>` : nothing}
          ${open && e.description ? html`<span class="ag-desc">${e.description}</span>` : nothing}
        </span>
      </div>`);
    });
    const add = this.canAdd();
    return html`${list.length ? html`<div class="ag" role="list" aria-label=${this.cardTitle()}>${rows}</div>` : html`<div class="nt-empty" role="status">${this.day !== undefined ? this.t("calendar.nothing_day") : this.loading ? "…" : this.t("calendar.nothing_long", { n: String(this.dayCount()) })}</div>`}
      ${rest > 0 || this.all || add
        ? html`<div class="nt-foot">
            ${rest > 0 ? html`<button type="button" class="nt-link" @click=${() => ((this.all = true), this.requestUpdate())}>${this.t("notify.more", { n: String(rest) })}</button>` : this.all && list.length > max ? html`<button type="button" class="nt-link" @click=${() => ((this.all = false), this.requestUpdate())}>${this.t("notify.less")}</button>` : html`<span></span>`}
            ${add ? html`<button type="button" class="nt-link" @click=${() => void this.addEvent()}><vi-icon icon="mdi:plus" still></vi-icon> ${this.t("calendar.add")}</button>` : nothing}
          </div>`
        : nothing}
      ${renderFieldsDialog(this.addDlg, { cancel: this.t("confirm.cancel"), ok: this.t("calendar.add_ok") }, this.renderAddField)}`;
  }

  // ---------- přidání události ----------

  private renderAddField = (f: ScriptField, v: unknown): TemplateResult => {
    if (f.key === "calendar")
      return html`<select aria-label=${f.name ?? f.key} @change=${(e: Event) => this.addDlg.setValue(f.key, (e.target as HTMLSelectElement).value, this)}>
        ${this.addable().map((c) => html`<option value=${c.entity} ?selected=${c.entity === v}>${c.name || String(this.hass?.states?.[c.entity]?.attributes?.friendly_name ?? c.entity)}</option>`)}
      </select>`;
    if (f.key === "all_day")
      return html`<input type="checkbox" aria-label=${f.name ?? f.key} .checked=${v === true} @change=${(e: Event) => this.addDlg.setValue(f.key, (e.target as HTMLInputElement).checked, this)} />`;
    const allDay = this.addDlg.values.all_day === true;
    const type = f.key === "summary" ? "text" : allDay ? "date" : "datetime-local";
    const val = v === undefined || v === null ? "" : String(v);
    return html`<input
      type=${type}
      aria-label=${f.name ?? f.key}
      .value=${type === "date" ? val.slice(0, 10) : val}
      @input=${(e: Event) => this.addDlg.setValue(f.key, (e.target as HTMLInputElement).value, this)}
    />`;
  };

  private addable(): CalendarRef[] {
    return this.calendars().filter((c) => (Number(this.hass?.states?.[c.entity]?.attributes?.supported_features) & 1) === 1);
  }

  private async addEvent(): Promise<void> {
    const cals = this.addable();
    if (!cals.length) return;
    const z = (n: number) => String(n).padStart(2, "0");
    const base = this.day !== undefined ? new Date(dayStart(Date.now()).getTime() + this.day * 86400000) : new Date();
    const start = new Date(base);
    start.setHours(this.day !== undefined ? 9 : new Date().getHours() + 1, 0, 0, 0);
    const end = new Date(start.getTime() + 3600000);
    const loc = (d: Date) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`;
    const fields: ScriptField[] = [
      { key: "summary", name: this.t("calendar.f_summary"), required: true },
      ...(cals.length > 1 ? [{ key: "calendar", name: this.t("calendar.f_calendar"), required: true }] : []),
      { key: "all_day", name: this.t("calendar.all_day") },
      { key: "start", name: this.t("calendar.f_start"), required: true },
      { key: "end", name: this.t("calendar.f_end"), required: true },
    ];
    const v = await this.addDlg.askFields(this.t("calendar.add"), fields, { calendar: cals[0].entity, start: loc(start), end: loc(end), all_day: false });
    if (!v || !v.summary) return;
    const cal = String(v.calendar ?? cals[0].entity);
    const data: Record<string, unknown> = { summary: String(v.summary) };
    if (v.all_day === true) {
      const a = String(v.start).slice(0, 10);
      let b = String(v.end ?? v.start).slice(0, 10);
      // HA: konec celodenní události je výlučný (den po).
      if (b <= a) {
        const d = new Date(`${a}T00:00:00`);
        d.setDate(d.getDate() + 1);
        b = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
      }
      Object.assign(data, { start_date: a, end_date: b });
    } else {
      const a = new Date(String(v.start));
      let b = new Date(String(v.end));
      if (!Number.isFinite(a.getTime())) return;
      if (!(b > a)) b = new Date(a.getTime() + 3600000);
      Object.assign(data, { start_date_time: loc(a), end_date_time: loc(b) });
    }
    await this.callService("calendar", "create_event", { entity_id: cal, ...data });
    this.loadedAt = 0;
    this.requestUpdate();
  }

  protected extraPart(p: CardSection): unknown {
    if (p === "waste") return this.renderWaste();
    if (p === "schedule") return this.renderWeek();
    if (p === "more") return this.renderAgenda();
    return super.extraPart(p);
  }

  static styles = [
    ...ViModeCard.styles,
    css`
      :host {
        display: block;
      }
      .ws {
        display: flex;
        flex-wrap: wrap;
        gap: ${tv("space-gap-small")};
        margin-top: ${tv("space-section")};
      }
      .ws-tile {
        flex: 1 1 120px;
        min-width: 0;
        min-height: 44px;
        display: flex;
        align-items: center;
        gap: ${tv("space-gap-small")};
        padding: 6px 10px;
        border-radius: ${tv("radius-tile")};
        background: ${tv("color-panel")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        cursor: pointer;
      }
      .ws-tile:focus-visible,
      .ag-ev:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: calc(-1 * ${tv("focus-width")});
      }
      .ws-tile.soon {
        border-color: var(--_wc);
      }
      .ws-ic {
        flex: 0 0 auto;
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: var(--_wc);
        color: ${tv("color-on-light")};
        --mdc-icon-size: 18px;
      }
      .ws-txt {
        min-width: 0;
        display: grid;
      }
      .ws-name {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ws-when {
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
        color: ${tv("color-text")};
        white-space: nowrap;
      }
      .wk {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 2px;
        margin-top: ${tv("space-section")};
      }
      .wk-d {
        all: unset;
        box-sizing: border-box;
        min-height: 52px;
        display: grid;
        justify-items: center;
        align-content: center;
        gap: 2px;
        border-radius: ${tv("radius-preset")};
        cursor: pointer;
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
      }
      .wk-d b {
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
        color: ${tv("color-text")};
      }
      .wk-d.today b {
        color: ${tv("color-accent-1")};
      }
      .wk-d.sel {
        background: ${tv("color-selected")};
      }
      .wk-d.sel,
      .wk-d.sel b {
        color: ${tv("color-on-selected")};
      }
      .wk-d:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
      }
      .wk-dots {
        display: flex;
        gap: 2px;
        height: 5px;
      }
      .wk-dots i {
        width: 5px;
        height: 5px;
        border-radius: 50%;
      }
      .ag {
        display: grid;
        gap: 2px;
        margin-top: ${tv("space-section")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
        overflow: hidden;
        padding-bottom: 4px;
      }
      .ag-day {
        padding: 8px 10px 2px;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        text-transform: capitalize;
      }
      .ag-ev {
        display: grid;
        grid-template-columns: 3px 6.6em 1fr;
        gap: ${tv("space-gap-small")} ${tv("space-gap")};
        align-items: start;
        min-height: 44px;
        padding: 6px 10px;
        cursor: pointer;
        border-radius: ${tv("radius-panel")};
      }
      .ag-bar {
        align-self: stretch;
        border-radius: 2px;
        background: var(--_cc);
      }
      .ag-time {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        font-variant-numeric: tabular-nums;
        padding-top: 2px;
      }
      /* Začátek a konec zůstanou celé; 12hodinový čas („10:00 AM–11:00 AM“) se zalomí za pomlčkou. */
      .ag-time .nw {
        white-space: nowrap;
      }
      .ag-ev.live .ag-time {
        color: ${tv("color-text")};
      }
      .ag-txt {
        min-width: 0;
        display: grid;
        gap: 2px;
      }
      .ag-title {
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
        color: ${tv("color-text")};
        overflow-wrap: anywhere;
      }
      .ag-sub,
      .ag-desc {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        overflow-wrap: anywhere;
      }
      .ag-desc {
        white-space: pre-line;
      }
      .nt-foot {
        display: flex;
        justify-content: space-between;
        gap: ${tv("space-gap")};
        margin-top: 4px;
      }
      .nt-link {
        font: inherit;
        color: ${tv("color-text-muted")};
        background: none;
        border: 0;
        cursor: pointer;
        border-radius: ${tv("radius-panel")};
        min-height: 44px;
        padding: 0 8px;
        font-size: ${tv("font-size-small")};
        display: inline-flex;
        align-items: center;
        gap: 4px;
        --mdc-icon-size: 18px;
      }
      .nt-link:hover {
        color: ${tv("color-text")};
      }
      .nt-empty {
        font-size: ${tv("font-size-status")};
        color: ${tv("color-text-muted")};
        padding: 4px 2px;
        margin-top: ${tv("space-section")};
      }
      @container (max-width: 299px) {
        .ag-ev {
          grid-template-columns: 3px 1fr;
        }
        .ag-time {
          grid-column: 2;
          padding-top: 0;
        }
        .ag-txt {
          grid-column: 2;
        }
        .wk-n {
          display: none;
        }
      }
    `,
  ];
}
