// Karta Kalendář a svoz odpadu (vi-calendar-card, „Vi final“ fáze 2.7, průzkum docs/vyzkum/kalendar.md).
// Agenda po dnech z více kalendářů (barva kalendáře, celodenní, místo, klepnutím popis), týdenní pás s tečkami
// (výběr dne), přidání události i s opakováním a smazání (parts/calendar-events.ts, okno s poli z karty Graf) a svoz odpadu jako dlaždice „za N dní“ (čidla
// s dny nebo datem, nebo události kalendáře podle druhu odpadu). Události přes REST jako
// Kalendář v HA (kvůli uid pro smazání; bez něj služba calendar.get_events), načtení jednou za 15 min a po změně kalendáře; bez spojení tiše prázdné. Kostra ViModeCard
// (záhlaví, štítky, podoby) jako Upozornění; řádky seznamu ze stylu Upozornění (.nt-*).
// Podoby: normální, zjednodušená (záhlaví s nejbližší událostí a svoz), minimalistická, měsíc (layout: month, parts/calendar-month.ts), jen svoz (layout: waste).
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, withWidth, type EntityStatus } from "../core/card-base";
import { press } from "../parts/press";
import { FieldsController, renderFieldsDialog, type ScriptField } from "../parts/fields-dialog";
import { recall, remember } from "../core/last-data";
import { CAN_CREATE, CAN_DELETE, GOOGLE_EVENT_COLORS, REMINDERS_DAY, REMINDERS_TIMED, REPEATS, birthdayCalendar, calendarColorOptions, createEvent, fetchEventColors, fetchRawEvents, firstRepeatDay, haCalendarColors, isGoogle, isWeekly, repeatRule, taskLists, ymd, ymdhm, type AddKind, type Repeat } from "../parts/calendar-events";
import { addDays, calendarMonthStyles, firstWeekday, monthGrid, renderMonth, type MonthDay } from "../parts/calendar-month";
import { stateText, tv } from "../tokens/tokens";

export const CALENDAR_CARD_TYPE = "vi-calendar-card";
export const CALENDAR_CARD_EDITOR = "vi-calendar-card-editor";

export interface CalendarRef {
  entity: string;
  name?: string;
  color?: string;
  /** Jako události (výchozí), jméno dne u data, nebo svátek u data. */
  show?: "events" | "name" | "holiday";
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
  /** Tlačítko Smazat v rozbalené události (výchozí ano, jen u kalendářů, které to umí). */
  delete?: boolean;
  /** Vlastní barvy jednotlivých událostí z Googlu (výchozí ano). */
  event_colors?: boolean;
  waste?: (string | WasteRef)[];
  /** Měsíc: sloupec s čísly týdnů. */
  week_numbers?: boolean;
  /** Měsíc: přepínače kalendářů pod mřížkou (výchozí ano). */
  legend?: boolean;
}

export interface CalEvent {
  cal: string;
  summary: string;
  start: Date;
  end: Date;
  allDay: boolean;
  location?: string;
  description?: string;
  /** Označení události v kalendáři a jednoho opakování v řadě (kvůli smazání). */
  uid?: string;
  recurrenceId?: string;
  /** Vlastní barva události ze zdroje (v Googlu jde obarvit jednotlivá událost). */
  color?: string;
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

/** Datum z odpovědi: text (služba), nebo { date } / { dateTime } (REST). */
function rawDate(v: unknown): string {
  if (v && typeof v === "object") return String((v as { dateTime?: unknown }).dateTime ?? (v as { date?: unknown }).date ?? "");
  return String(v ?? "");
}

/** Událost z odpovědi HA (datum „2026-12-14“ = celý den, jinak čas). */
export function parseEvent(cal: string, e: Record<string, unknown>): CalEvent | undefined {
  const s = rawDate(e.start);
  const en = rawDate(e.end) || s;
  const allDay = /^\d{4}-\d{2}-\d{2}$/.test(s);
  const d = (x: string) => (allDay ? new Date(`${x}T00:00:00`) : new Date(x));
  const start = d(s);
  const end = d(en);
  if (!Number.isFinite(start.getTime())) return undefined;
  return { cal, summary: String(e.summary ?? ""), start, end: Number.isFinite(end.getTime()) ? end : start, allDay, location: e.location ? String(e.location) : undefined, description: e.description ? String(e.description) : undefined, uid: e.uid ? String(e.uid) : undefined, recurrenceId: e.recurrence_id ? String(e.recurrence_id) : undefined };
}

const isCal = (id: string) => id.startsWith("calendar.");

export class ViCalendarCard extends ViModeCard {
  private events: CalEvent[] = [];
  private loadedKey = "";
  private loadedAt = 0;
  private loading = false;
  private day?: number;
  /** Podoba Měsíc: zobrazený měsíc, vybraný den, události mřížky a skryté kalendáře. */
  private month?: Date;
  private sel?: Date;
  private monthEvents: CalEvent[] = [];
  private monthKey = "";
  private hiddenCals?: Set<string>;
  private openIdx?: string;
  private all = false;
  private addDlg = new FieldsController(this);
  private timer?: number;
  /** Barvy kalendářů podle HA (O332) a pro které registry se naposledy načetly. */
  private haColors = new Map<string, string>();
  private ownColors: Record<string, unknown> = {};
  private colorsFor?: { reg: unknown; key: string };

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
      .map((x, i) => ({ ...x, color: x.color || this.haColors.get(x.entity) || CAL_COLORS[i % CAL_COLORS.length] }));
  }

  /** Barvy kalendářů ze zdroje (Google…) nebo z HA, dočtené při změně registru a s událostmi. */
  private updateColors(): void {
    const ids = this.calendars().map((c) => c.entity);
    const key = ids.join();
    // Nově i s každým načtením událostí: změna barvy v HA se na otevřené kartě ukáže nejpozději za 15 min.
    const run = `${key}|${this.loadedAt}`;
    if (ids.length && this.hass?.callWS && (this.colorsFor?.reg !== this.hass.entities || this.colorsFor?.key !== run)) {
      this.colorsFor = { reg: this.hass.entities, key: run };
      this.ownColors = recall<Record<string, unknown>>(`calendar-colors|${key}`) ?? this.ownColors;
      void calendarColorOptions(this.hass, ids).then(
        (own) => {
          remember(`calendar-colors|${key}`, own);
          this.ownColors = own;
          this.requestUpdate();
        },
        () => undefined,
      );
    }
    this.haColors = haCalendarColors(this.hass, this.ownColors, (i) => CAL_COLORS[i % CAL_COLORS.length]);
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
    this.updateColors();
    const ids = [...new Set([...this.calendars().map((c) => c.entity), ...this.wasteRefs().map((w) => w.entity).filter(isCal)])];
    const key = ids.map((id) => `${id}:${this.hass?.states?.[id]?.last_changed ?? ""}:${this.hass?.states?.[id]?.state ?? ""}`).join("|") + `|${this.dayCount()}|${dayStart(Date.now()).getTime()}`;
    if (this.kc.layout === "month") void this.loadMonth(`${key}|${this.loadedAt}`);
    if (!ids.length || !this.hass?.callWS || this.loading) return;
    if (key === this.loadedKey && Date.now() - this.loadedAt < 15 * 60000) return;
    this.loadedKey = key;
    this.loadedAt = Date.now();
    if (!this.events.length) this.events = recall<CalEvent[]>(`calendar|${key}`) ?? [];
    void this.load(ids);
  }

  private async fetchEvents(ids: string[], start: Date, end: Date): Promise<CalEvent[]> {
    const [raw, colors] = await Promise.all([fetchRawEvents(this.hass!, ids, start, end), fetchEventColors(this.hass!, ids, start, end)]);
    const out = raw.map(([cal, e]) => parseEvent(cal, e)).filter((x): x is CalEvent => !!x);
    for (const e of out) e.color = colors[e.cal]?.[`${e.uid}|${e.recurrenceId ?? ""}`];
    return out.sort((a, b) => a.start.getTime() - b.start.getTime() || Number(b.allDay) - Number(a.allDay));
  }

  private grid(): Date[] {
    return monthGrid(this.month ?? new Date(), this.firstDay());
  }

  private firstDay(): number {
    return firstWeekday(this.hassLang(), (this.hass?.locale as { first_weekday?: string } | undefined)?.first_weekday);
  }

  /** Události zobrazeného měsíce; odpověď pro mezitím opuštěný měsíc se zahodí. */
  private async loadMonth(base: string): Promise<void> {
    const ids = this.calendars().map((c) => c.entity);
    const days = this.grid();
    const key = `${base}|${days[0].getTime()}|${days.length}`;
    if (!ids.length || !this.hass?.callWS || key === this.monthKey) return;
    this.monthKey = key;
    const kept = `calendar-month|${ids.join()}|${days[0].getTime()}`;
    this.monthEvents = recall<CalEvent[]>(kept) ?? [];
    try {
      const list = await this.fetchEvents(ids, days[0], addDays(days[days.length - 1], 1));
      if (this.monthKey !== key) return;
      this.monthEvents = list;
      remember(kept, list);
    } catch {
      return;
    }
    this.requestUpdate();
  }

  private async load(ids: string[]): Promise<void> {
    this.loading = true;
    try {
      const start = dayStart(Date.now());
      const wasteDaysAhead = this.wasteRefs().some((w) => isCal(w.entity)) ? 31 : 0;
      const end = new Date(start.getTime() + Math.max(this.dayCount(), wasteDaysAhead) * 86400000);
      this.events = await this.fetchEvents(ids, start, end);
      remember(`calendar|${this.loadedKey}`, this.events);
    } catch {
      this.events = [];
    }
    this.loading = false;
    this.requestUpdate();
  }

  /** Události kalendářů karty v období (bez kalendářů jen pro svoz). */
  agenda(now = new Date()): CalEvent[] {
    const cals = new Set(this.calendars().filter((c) => !c.show || c.show === "events").map((c) => c.entity));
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

  /** Barva události: její vlastní ze zdroje, jinak barva kalendáře. */
  private colorOf(e: CalEvent): string {
    return (this.kc.event_colors !== false && e.color) || this.calOf(e.cal)?.color || CAL_COLORS[0];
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
    return this.kc.layout === "compact" || this.kc.layout === "minimal" ? 1 : this.kc.layout === "month" ? 10 : 4;
  }

  getGridOptions() {
    if (this.kc.layout === "month") return withWidth(this.kc.width, { columns: autoColumns(620, "full"), min_columns: 6, rows: "auto" }, "full");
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
    if (c.layout === "month") return this.renderMonthView();
    if (c.week === false || c.layout === "compact" || c.layout === "minimal" || c.layout === "waste" || !this.calendars().length) return nothing;
    const now = new Date();
    const list = this.agenda(now);
    const days = Array.from({ length: 7 }, (_, i) => new Date(dayStart(now).getTime() + i * 86400000 + 3600000));
    return html`<div class="wk" role="tablist" aria-label=${this.t("calendar.week")}>
      ${days.map((d, i) => {
        const evs = list.filter((e) => daysFrom(e.start, now) <= i && daysFrom(new Date(e.end.getTime() - 1), now) >= i);
        const cols = [...new Set(evs.map((e) => this.colorOf(e)))].slice(0, 3);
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
    return this.addable().length > 0;
  }

  /** Jména a svátky dne z kalendářů, které se ukazují u data. */
  private dayNotes(d: Date, list: CalEvent[]): Pick<MonthDay, "names" | "holidays"> {
    const names: string[] = [];
    const holidays: MonthDay["holidays"] = [];
    // Při více kalendářích svátků má přednost ten, který je v seznamu výš.
    const rank = new Map(this.calendars().map((c, i) => [c.entity, i]));
    for (const e of this.onDay(list, d).sort((a, b) => (rank.get(a.cal) ?? 0) - (rank.get(b.cal) ?? 0))) {
      const cal = this.calOf(e.cal);
      if (cal?.show === "name" && !names.includes(e.summary)) names.push(e.summary);
      if (cal?.show === "holiday" && !holidays.some((h) => h.title === e.summary)) holidays.push({ title: e.summary, color: cal.color ?? CAL_COLORS[0] });
    }
    return { names, holidays };
  }

  private onDay(list: CalEvent[], d: Date): CalEvent[] {
    const a = dayStart(d).getTime();
    const b = addDays(d, 1).getTime();
    return list.filter((e) => e.start.getTime() < b && (e.end.getTime() > a || e.start.getTime() >= a));
  }

  private hiddenKey(): string {
    return `vi-calendar-hidden|${this.calendars().map((c) => c.entity).join()}`;
  }

  /** Kalendáře vypnuté přepínači pod měsícem (pamatuje si je tento prohlížeč). */
  private hiddenNow(): Set<string> {
    if (!this.hiddenCals) {
      let l: unknown;
      try {
        l = JSON.parse(localStorage.getItem(this.hiddenKey()) ?? "[]");
      } catch {
        l = [];
      }
      this.hiddenCals = new Set(Array.isArray(l) ? l.map(String) : []);
    }
    return this.kc.legend === false ? new Set() : this.hiddenCals;
  }

  private toggleCal(id: string): void {
    const h = new Set(this.hiddenNow());
    if (!h.delete(id)) h.add(id);
    this.hiddenCals = h;
    try {
      localStorage.setItem(this.hiddenKey(), JSON.stringify([...h]));
    } catch {
      // Bez úložiště platí výběr do obnovení stránky.
    }
    this.requestUpdate();
  }

  private renderMonthView(): TemplateResult | typeof nothing {
    const cals = this.calendars();
    if (!cals.length) return nothing;
    const c = this.kc;
    const hidden = this.hiddenNow();
    const all = this.monthEvents.filter((e) => !hidden.has(e.cal));
    const plain = (e: CalEvent) => !["name", "holiday"].includes(this.calOf(e.cal)?.show ?? "");
    const sel = this.sel ?? dayStart(Date.now());
    const go = (m: Date, d?: Date) => {
      this.month = m;
      this.sel = d ?? this.sel;
      this.openIdx = undefined;
      this.requestUpdate();
    };
    const list = this.onDay(all, sel).filter(plain);
    const note = this.dayNotes(sel, all);
    return html`<div class="mo-wrap">
      ${renderMonth({
        month: this.month ?? new Date(),
        first: this.firstDay(),
        selected: sel,
        lang: this.hassLang(),
        weeks: c.week_numbers === true,
        t: (k, v) => this.t(k, v),
        onMonth: (m) => {
          const now = new Date();
          go(m, m.getFullYear() === now.getFullYear() && m.getMonth() === now.getMonth() ? dayStart(now) : m);
        },
        // Den z vedlejšího měsíce přepne i měsíc.
        onDay: (d) => go(new Date(d.getFullYear(), d.getMonth(), 1), d),
        onToday: () => go(new Date(), dayStart(Date.now())),
        day: (d) => ({
          ...this.dayNotes(d, all),
          events: this.onDay(all, d)
            .filter(plain)
            .map((e) => ({ title: e.summary || this.t("calendar.untitled"), color: this.colorOf(e), time: e.allDay || e.start < dayStart(d) ? undefined : this.time(e.start) })),
        }),
      })}
      <div class="mo-side">
        <div class="ag" role="list" aria-label=${this.dayLabel(sel)}>
          ${this.dayHead(sel, note)}
          ${list.length ? list.map((e, i) => this.eventRow(e, i, new Date())) : html`<div class="ag-none" role="status">${this.t("calendar.nothing_day")}</div>`}
        </div>
        ${this.canAdd() ? html`<div class="nt-foot"><span></span>${this.addButton()}</div>` : nothing}
      </div>
      ${c.legend === false || cals.length < 2
        ? nothing
        : html`<div class="mo-cals" role="group" aria-label=${this.t("calendar.ed_calendars")}>
            ${cals.map((x) => html`<button type="button" class="mo-cal ${hidden.has(x.entity) ? "off" : ""}" aria-pressed=${hidden.has(x.entity) ? "false" : "true"} style="--_cc:${x.color}" @click=${() => this.toggleCal(x.entity)}><i></i><span>${x.name || String(this.hass?.states?.[x.entity]?.attributes?.friendly_name ?? x.entity)}</span></button>`)}
          </div>`}
      ${this.addDialog()}
    </div>`;
  }

  /** Nadpis dne v seznamu: den a za ním svátek a jména. */
  private dayHead(d: Date, note: Pick<MonthDay, "names" | "holidays">): TemplateResult {
    const extra = [...note.holidays.map((h) => h.title), ...note.names].join(" · ");
    return html`<div class="ag-day" role="presentation">${this.dayLabel(d)}${extra ? html`<em> · ${extra}</em>` : nothing}</div>`;
  }

  private addButton(): TemplateResult {
    return html`<button type="button" class="nt-link" @click=${() => void this.addEvent()}><vi-icon icon="mdi:plus" still></vi-icon> ${this.t("calendar.add")}</button>`;
  }

  private addDialog(): unknown {
    return renderFieldsDialog(this.addDlg, { cancel: this.t("confirm.cancel"), ok: this.t("calendar.add_ok") }, this.renderAddField);
  }

  private eventRow(e: CalEvent, i: number, now: Date): TemplateResult {
    const id = `${e.cal}|${e.start.getTime()}|${i}`;
    const open = this.openIdx === id;
    const live = !e.allDay && e.start <= now && e.end > now;
    const p = press(() => ((this.openIdx = open ? undefined : id), this.requestUpdate()));
    const del = this.canDelete(e);
    const stop = (x: Event) => x.stopPropagation();
    return html`<div class="ag-ev ${open ? "open" : ""} ${live ? "live" : ""}" role="listitem" tabindex="0" style="--_cc: ${this.colorOf(e)}" aria-expanded=${e.description || del ? String(open) : nothing} @pointerdown=${p.down} @pointermove=${p.move} @pointerup=${p.up} @pointercancel=${p.up} @click=${p.click} @contextmenu=${p.contextmenu} @keydown=${p.keydown}>
      <span class="ag-bar" aria-hidden="true"></span>
      <span class="ag-time">${e.allDay ? this.eventTime(e) : this.eventTime(e).split("–").map((p, i, a) => html`<span class="nw">${p}${i < a.length - 1 ? "–" : ""}</span>`)}</span>
      <span class="ag-txt">
        <span class="ag-title">${e.summary || this.t("calendar.untitled")}</span>
        ${e.location ? html`<span class="ag-sub">${e.location}</span>` : nothing}
        ${open && e.description ? html`<span class="ag-desc">${e.description}</span>` : nothing}
        ${open && del
          ? html`<button type="button" class="nt-link ag-del" part="delete" @pointerdown=${stop} @pointerup=${stop} @keydown=${stop} @contextmenu=${stop} @click=${(x: Event) => (stop(x), void this.deleteEvent(e))}><vi-icon icon="mdi:trash-can-outline" still></vi-icon> ${this.t("calendar.delete")}</button>`
          : nothing}
      </span>
    </div>`;
  }

  private renderAgenda(): TemplateResult | typeof nothing {
    const c = this.kc;
    if (c.layout === "month") return nothing;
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
        const d = this.day !== undefined ? addDays(now, this.day) : e.start < now ? now : e.start;
        rows.push(this.dayHead(d, this.dayNotes(d, this.events)));
        last = day;
      }
      rows.push(this.eventRow(e, i, now));
    });
    const add = this.canAdd();
    return html`${list.length ? html`<div class="ag" role="list" aria-label=${this.cardTitle()}>${rows}</div>` : html`<div class="nt-empty" role="status">${this.day !== undefined ? this.t("calendar.nothing_day") : this.loading ? "…" : this.t("calendar.nothing_long", { n: String(this.dayCount()) })}</div>`}
      ${rest > 0 || this.all || add
        ? html`<div class="nt-foot">
            ${rest > 0 ? html`<button type="button" class="nt-link" @click=${() => ((this.all = true), this.requestUpdate())}>${this.t("notify.more", { n: String(rest) })}</button>` : this.all && list.length > max ? html`<button type="button" class="nt-link" @click=${() => ((this.all = false), this.requestUpdate())}>${this.t("notify.less")}</button>` : html`<span></span>`}
            ${add ? this.addButton() : nothing}
          </div>`
        : nothing}
      ${this.addDialog()}`;
  }

  // ---------- smazání události (O331) ----------

  private canDelete(e: CalEvent): boolean {
    return this.kc.delete !== false && !!e.uid && this.can(e.cal, CAN_DELETE);
  }

  /** Vždy se zeptá; u opakované události jen tato, nebo tato a všechny další (stejné volby jako v HA). */
  private async deleteEvent(e: CalEvent): Promise<void> {
    const name = e.summary || this.t("calendar.untitled");
    const series = !!e.recurrenceId;
    const pick = await this.confirm.askChoice(this.t(series ? "calendar.delete_ask_series" : "calendar.delete_ask", { name }), series ? [this.t("calendar.delete_one"), this.t("calendar.delete_next")] : [this.t("calendar.delete")]);
    if (pick === undefined) return;
    await this.change({ type: "calendar/event/delete", entity_id: e.cal, uid: e.uid, recurrence_id: e.recurrenceId ?? "", recurrence_range: pick === 1 ? "THISANDFUTURE" : "" });
  }

  /** Změna kalendáře a nové načtení; chyba se ukáže na kartě jako u ostatních služeb. */
  private async change(run: Record<string, unknown> | (() => Promise<unknown>)): Promise<void> {
    if (this.controlDenied() || !this.hass?.callWS) return;
    this.serviceError = "";
    try {
      await (typeof run === "function" ? run() : this.hass.callWS(run));
      this.openIdx = undefined;
    } catch (err) {
      console.error("Vi:", err);
      this.serviceError = this.t("card.error_service");
    }
    this.loadedAt = 0;
    this.requestUpdate();
  }

  // ---------- přidání události ----------

  /** Začátek posune i konec, ať délka události zůstane (jako v HA). */
  private setStart(v: string): void {
    const old = new Date(String(this.addDlg.values.start));
    const end = new Date(String(this.addDlg.values.end));
    const start = new Date(v);
    this.addDlg.setValue("start", v, this);
    if ([old, end, start].some((d) => !Number.isFinite(d.getTime()))) return;
    const to = new Date(end.getTime() + start.getTime() - old.getTime());
    this.addDlg.setValue("end", v.length === 10 ? ymd(to) : ymdhm(to), this);
  }

  /** Celý den ↔ s časem: pole mají jiný tvar hodnoty, čas se doplní. */
  private setAllDay(on: boolean): void {
    const v = this.addDlg.values;
    const conv = (x: unknown, h: string) => (on ? String(x ?? "").slice(0, 10) : String(x ?? "").length === 10 ? `${x}T${h}` : x);
    this.addDlg.setValue("start", conv(v.start, "09:00"), this);
    this.addDlg.setValue("end", conv(v.end, "10:00"), this);
    this.addDlg.setValue("all_day", on, this);
    this.addDlg.setValue("reminder", "default", this);
  }

  private calName(c: CalendarRef): string {
    return c.name || String(this.hass?.states?.[c.entity]?.attributes?.friendly_name ?? c.entity);
  }

  /** Druh: u narozenin se rovnou vybere kalendář narozenin. */
  private setKind(kind: AddKind): void {
    const cals = this.addable();
    this.addDlg.setValue("kind", kind, this);
    this.addDlg.setValue("reminder", "default", this);
    if (cals.length) this.addDlg.setValue("calendar", kind === "birthday" ? birthdayCalendar(cals.map((c) => ({ entity: c.entity, name: this.calName(c) }))) : cals[0].entity, this);
  }

  private reminders(v: Record<string, unknown>): string[] {
    return ["default", "none", ...(v.kind === "birthday" || v.all_day === true ? REMINDERS_DAY : REMINDERS_TIMED)];
  }

  private renderColors(name: string, v: unknown): TemplateResult {
    const names = this.t("calendar.google_colors").split("|");
    const btn = (id: string, label: string, color: string) => html`<button type="button" class=${v === id ? "sel" : ""} style="--_cc: ${color}" title=${label} aria-label=${label} aria-pressed=${v === id ? "true" : "false"} @click=${() => this.addDlg.setValue("color", id, this)}><i></i></button>`;
    // Výchozí = barva kalendáře, do kterého se právě přidává; změní se s kalendářem i s druhem.
    const cal = this.calOf(String(this.addDlg.values.calendar || "")) ?? this.addable()[0];
    const picked = names[Number(v) - 1] ?? `${this.t("calendar.color_default")}: ${cal ? this.calName(cal) : ""}`;
    return html`<div class="gc-wrap"><span class="gc-name">${picked}</span><div class="gc-cols" role="group" aria-label=${name}>${btn("default", this.t("calendar.color_default"), cal?.color ?? CAL_COLORS[0])}${GOOGLE_EVENT_COLORS.map((c, i) => btn(String(i + 1), names[i] ?? c, c))}</div></div>`;
  }

  /** Vybrané dny týdne; dokud je uživatel nezmění, den začátku. */
  private repeatDays(): number[] {
    const d = this.addDlg.values.days;
    if (Array.isArray(d) && d.length) return d as number[];
    const s = new Date(`${String(this.addDlg.values.start).slice(0, 10)}T00:00:00`);
    return Number.isFinite(s.getTime()) ? [s.getDay()] : [];
  }

  private renderDays(name: string): TemplateResult {
    const on = this.repeatDays();
    const first = this.firstDay();
    // 4. 1. 2026 je neděle.
    return html`<div class="rp-days" role="group" aria-label=${name}>
      ${Array.from({ length: 7 }, (_, i) => (first + i) % 7).map((d) => {
        const day = new Date(2026, 0, 4 + d);
        const sel = on.includes(d);
        return html`<button type="button" class=${sel ? "sel" : ""} aria-pressed=${sel ? "true" : "false"} aria-label=${day.toLocaleDateString(this.hassLang(), { weekday: "long" })} @click=${() => this.addDlg.setValue("days", sel ? on.filter((x) => x !== d) : [...on, d], this)}>${day.toLocaleDateString(this.hassLang(), { weekday: "short" })}</button>`;
      })}
    </div>`;
  }

  private renderAddField = (f: ScriptField, v: unknown): TemplateResult => {
    if (f.key === "kind")
      return this.segment(
        (["event", ...(taskLists(this.hass).length ? ["task"] : []), "birthday"] as AddKind[]).map((k) => ({ label: this.t(`calendar.kind_${k}`), active: v === k, pick: () => this.setKind(k) })),
        f.name ?? f.key,
      );
    if (f.key === "color") return this.renderColors(f.name ?? f.key, v);
    if (f.key === "reminder" || f.key === "list") {
      const items = f.key === "list" ? taskLists(this.hass).map((id) => [id, String(this.hass?.states?.[id]?.attributes?.friendly_name ?? id)]) : this.reminders(this.addDlg.values).map((r) => [r, this.t(`calendar.remind_${r}`)]);
      return html`<select aria-label=${f.name ?? f.key} .value=${String(v)} @change=${(e: Event) => this.addDlg.setValue(f.key, (e.target as HTMLSelectElement).value, this)}>
        ${items.map(([id, label]) => html`<option value=${id} ?selected=${id === v}>${label}</option>`)}
      </select>`;
    }
    if (f.key === "calendar")
      return html`<select aria-label=${f.name ?? f.key} .value=${String(v)} @change=${(e: Event) => this.addDlg.setValue(f.key, (e.target as HTMLSelectElement).value, this)}>
        ${this.addable().map((c) => html`<option value=${c.entity} ?selected=${c.entity === v}>${this.calName(c)}</option>`)}
      </select>`;
    if (f.key === "all_day")
      return html`<input type="checkbox" aria-label=${f.name ?? f.key} .checked=${v === true} @change=${(e: Event) => this.setAllDay((e.target as HTMLInputElement).checked)} />`;
    if (f.key === "repeat")
      return html`<select aria-label=${f.name ?? f.key} @change=${(e: Event) => this.addDlg.setValue(f.key, (e.target as HTMLSelectElement).value, this)}>
        ${REPEATS.map((r) => html`<option value=${r} ?selected=${r === v}>${this.t(`calendar.repeat_${r}`)}</option>`)}
      </select>`;
    if (f.key === "days") return this.renderDays(f.name ?? f.key);
    const allDay = this.addDlg.values.all_day === true;
    const type = f.key === "summary" ? "text" : allDay || f.key === "until" || f.key === "date" ? "date" : "datetime-local";
    const val = v === undefined || v === null ? "" : String(v);
    return html`<input
      type=${type}
      aria-label=${f.name ?? f.key}
      .value=${type === "date" ? val.slice(0, 10) : val}
      min=${f.key === "until" ? String(this.addDlg.values.start).slice(0, 10) : nothing}
      @input=${(e: Event) => {
        const x = (e.target as HTMLInputElement).value;
        if (f.key === "start") this.setStart(x);
        else this.addDlg.setValue(f.key, x, this);
      }}
    />`;
  };

  /** Kalendáře, kam jde přidat. Google „Narozeniny“ je jen výpis z hlavního kalendáře: nová událost by v něm nebyla vidět. */
  private addable(): CalendarRef[] {
    return this.calendars().filter((c) => this.can(c.entity, CAN_CREATE) && !(isGoogle(this.hass, c.entity) && this.hass?.entities?.[c.entity]?.translation_key === "birthdays"));
  }

  private can(id: string, feature: number): boolean {
    return (Number(this.hass?.states?.[id]?.attributes?.supported_features) & feature) === feature;
  }

  private async addEvent(): Promise<void> {
    const cals = this.addable();
    if (!cals.length) return;
    const picked = this.kc.layout === "month" ? (this.sel && daysFrom(this.sel) !== 0 ? this.sel : undefined) : this.day !== undefined ? addDays(new Date(), this.day) : undefined;
    const start = new Date(picked ?? Date.now());
    start.setHours(picked ? 9 : new Date().getHours() + 1, 0, 0, 0);
    const end = new Date(start.getTime() + 3600000);
    const lists = taskLists(this.hass);
    const event = (x: Record<string, unknown>) => x.kind === "event";
    const google = (x: Record<string, unknown>) => x.kind !== "task" && isGoogle(this.hass, String(x.calendar || cals[0].entity));
    const fields: ScriptField[] = [
      { key: "kind", name: this.t("calendar.f_kind"), wide: true },
      { key: "summary", name: this.t("calendar.f_summary"), required: true },
      ...(cals.length > 1 ? [{ key: "calendar", name: this.t("calendar.f_calendar"), required: true, when: (x: Record<string, unknown>) => x.kind !== "task" }] : []),
      ...(lists.length > 1 ? [{ key: "list", name: this.t("calendar.f_list"), required: true, when: (x: Record<string, unknown>) => x.kind === "task" }] : []),
      { key: "date", name: this.t("calendar.f_date"), required: true, when: (x) => !event(x) },
      { key: "all_day", name: this.t("calendar.all_day"), when: event },
      { key: "start", name: this.t("calendar.f_start"), required: true, when: event },
      { key: "end", name: this.t("calendar.f_end"), required: true, when: event },
      { key: "repeat", name: this.t("calendar.f_repeat"), when: event },
      { key: "days", name: this.t("calendar.f_days"), wide: true, when: (x) => event(x) && isWeekly(x.repeat) },
      { key: "until", name: this.t("calendar.f_until"), when: (x) => event(x) && x.repeat !== "none" },
      { key: "reminder", name: this.t("calendar.f_reminder"), when: google },
      { key: "color", name: this.t("calendar.f_color"), wide: true, when: google },
    ];
    const v = await this.addDlg.askFields(this.t("calendar.add"), fields, { kind: "event", calendar: cals[0].entity, list: lists[0], date: ymd(start), reminder: "default", color: "default", start: ymdhm(start), end: ymdhm(end), all_day: false, repeat: "none" });
    if (!v || !v.summary) return;
    if (v.kind === "task") {
      await this.change(async () => this.hass!.callService!("todo", "add_item", { entity_id: String(v.list ?? lists[0]), item: String(v.summary), due_date: String(v.date) }));
      return;
    }
    const birthday = v.kind === "birthday";
    if (birthday) v.start = v.end = v.date;
    const cal = String(v.calendar ?? cals[0].entity);
    const allDay = birthday || v.all_day === true;
    const repeat: Repeat = birthday ? "yearly" : REPEATS.includes(v.repeat as Repeat) ? (v.repeat as Repeat) : "none";
    const at = (x: unknown) => new Date(allDay ? `${String(x).slice(0, 10)}T00:00:00` : String(x));
    let a = at(v.start);
    let b = at(v.end);
    if (!Number.isFinite(a.getTime())) return;
    if (!Number.isFinite(b.getTime()) || b < a || (!allDay && b <= a)) b = allDay ? a : new Date(a.getTime() + 3600000);
    // Začátek mimo vybrané dny týdne: první událost je až v nejbližší z nich, délka zůstane.
    const days = isWeekly(repeat) ? (Array.isArray(v.days) && v.days.length ? (v.days as number[]) : [a.getDay()]) : [];
    const first = firstRepeatDay(a, days);
    const shift = daysFrom(first, a);
    const moved = new Date(b);
    moved.setDate(moved.getDate() + shift);
    [a, b] = [first, moved];
    const rrule = repeatRule(repeat, { start: a, allDay, days, until: v.until ? String(v.until) : undefined });
    // HA: konec celodenní události je výlučný (den po posledním dni).
    const made = { summary: String(v.summary), dtstart: allDay ? ymd(a) : `${ymdhm(a)}:00`, dtend: allDay ? ymd(addDays(b, 1)) : `${ymdhm(b)}:00`, ...(rrule ? { rrule } : {}) };
    const remind = this.reminders(v).includes(String(v.reminder)) ? String(v.reminder) : "default";
    const color = Number(v.color);
    const extra = isGoogle(this.hass, cal) ? { ...(color > 0 ? { color_id: color } : {}), ...(remind !== "default" ? { reminder: remind === "none" ? null : Number(remind) } : {}) } : {};
    await this.change(() => createEvent(this.hass!, cal, made, extra));
  }

  protected extraPart(p: CardSection): unknown {
    if (p === "waste") return this.renderWaste();
    if (p === "schedule") return this.renderWeek();
    if (p === "more") return this.renderAgenda();
    return super.extraPart(p);
  }

  static styles = [
    ...ViModeCard.styles,
    calendarMonthStyles,
    css`
      :host {
        display: block;
      }
      .ag-none {
        padding: 6px 10px 10px;
        font-size: ${tv("font-size-status")};
        color: ${tv("color-text-muted")};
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
        --vi-icon-size: 18px;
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
        color: ${stateText("color-accent-1")};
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
      .ag-del {
        justify-self: start;
        margin-left: -8px;
      }
      .rp-days {
        flex: 1 1 auto;
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 4px;
      }
      .rp-days button {
        all: unset;
        box-sizing: border-box;
        min-height: ${tv("size-touch")};
        display: grid;
        place-items: center;
        cursor: pointer;
        border-radius: ${tv("radius-preset")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font-size: ${tv("font-size-small")};
      }
      .rp-days button.sel {
        background: ${tv("color-selected")};
        color: ${tv("color-on-selected")};
      }
      .rp-days button:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: calc(-1 * ${tv("focus-width")});
      }
      .fctl .lt-seg {
        margin-top: 0;
        flex: 1 1 auto;
      }
      .fctl .lt-seg button {
        flex: 1 1 auto;
        padding: 0 4px;
      }
      .gc-wrap {
        flex: 1 1 auto;
        min-width: 0;
      }
      .gc-name {
        display: block;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        overflow-wrap: anywhere;
      }
      .gc-cols {
        display: grid;
        grid-template-columns: repeat(6, minmax(0, 1fr));
      }
      .gc-cols button {
        all: unset;
        display: grid;
        place-items: center;
        min-height: ${tv("size-touch")};
        cursor: pointer;
        border-radius: ${tv("radius-preset")};
      }
      .gc-cols i {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        background: var(--_cc);
      }
      .gc-cols button.sel i {
        box-shadow: 0 0 0 2px ${tv("color-panel")}, 0 0 0 4px ${tv("color-text")};
      }
      .gc-cols button:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: calc(-1 * ${tv("focus-width")});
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
        --vi-icon-size: 18px;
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
