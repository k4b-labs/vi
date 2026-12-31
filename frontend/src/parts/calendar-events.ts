// Události kalendáře stejně, jak je bere Kalendář v HA (komenty O331–O333): načtení i s označením události (uid, kvůli
// mazání), barvy kalendářů podle HA a pravidlo opakování (RRULE). Služba calendar.get_events uid nevrací a
// calendar.create_event opakování neumí, proto REST /api/calendars a příkazy calendar/event/*.
import type { HomeAssistant } from "../core/types";

/** Co kalendář umí (supported_features). */
export const CAN_CREATE = 1;
export const CAN_DELETE = 2;

export type Repeat = "none" | "daily" | "weekly" | "biweekly" | "monthly" | "yearly";
export const REPEATS: Repeat[] = ["none", "daily", "weekly", "biweekly", "monthly", "yearly"];

const DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const RULE: Record<Exclude<Repeat, "none">, string> = {
  daily: "FREQ=DAILY",
  weekly: "FREQ=WEEKLY",
  biweekly: "FREQ=WEEKLY;INTERVAL=2",
  monthly: "FREQ=MONTHLY",
  yearly: "FREQ=YEARLY",
};

export const isWeekly = (r: unknown): boolean => r === "weekly" || r === "biweekly";

const z = (n: number) => String(n).padStart(2, "0");
/** Místní datum „2026-12-26“. */
export const ymd = (d: Date): string => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
/** Místní datum a čas „2026-12-26T09:00“ (pole datetime-local). */
export const ymdhm = (d: Date): string => `${ymd(d)}T${z(d.getHours())}:${z(d.getMinutes())}`;

/** První den od začátku, který je mezi vybranými dny týdne (0 = neděle): řada pak nezačne dnem mimo opakování. */
export function firstRepeatDay(start: Date, days: number[]): Date {
  if (!days.length) return start;
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    if (days.includes(d.getDay())) return d;
  }
  return start;
}

/** Pravidlo opakování; UNTIL má stejný tvar jako začátek (celý den jen datum, jinak místní čas začátku), jako v HA. */
export function repeatRule(repeat: Repeat, o: { start: Date; allDay: boolean; days?: number[]; until?: string }): string | undefined {
  if (repeat === "none" || !RULE[repeat]) return undefined;
  let rule = RULE[repeat];
  if (isWeekly(repeat)) {
    const days = o.days?.length ? o.days : [o.start.getDay()];
    // Pořadí od pondělí, ať je pravidlo vždy stejné.
    rule += `;BYDAY=${[...new Set(days)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DAYS[d]).join(",")}`;
  }
  if (o.until && /^\d{4}-\d{2}-\d{2}/.test(o.until)) {
    const first = ymd(o.start);
    const last = o.until.slice(0, 10) < first ? first : o.until.slice(0, 10);
    rule += `;UNTIL=${last.replace(/-/g, "")}${o.allDay ? "" : `T${z(o.start.getHours())}${z(o.start.getMinutes())}00`}`;
  }
  return rule;
}

// ---------- přidání události ----------

/** Co se přidává (jako v Googlu): událost, narozeniny (celý den, každý rok) nebo úkol do seznamu úkolů v HA. */
export type AddKind = "event" | "birthday" | "task";

export const isGoogle = (hass: HomeAssistant | undefined, id: string): boolean => hass?.entities?.[id]?.platform === "google";

/** Seznamy úkolů, do kterých jde přidat úkol s datem (např. Google Úkoly, Místní seznam úkolů). */
export function taskLists(hass: HomeAssistant | undefined): string[] {
  return Object.keys(hass?.states ?? {}).filter((id) => id.startsWith("todo.") && (Number(hass!.states[id]?.attributes?.supported_features) & 17) === 17 && !hass!.entities?.[id]?.hidden);
}

const BIRTHDAY = /narozen|birthday|geburtstag|cumple|anniversaire|complean|誕生|verjaar|urodzin|anivers|народжен/i;
/** Kalendář pro narozeniny: podle názvu, jinak první. */
export const birthdayCalendar = (cals: { entity: string; name: string }[]): string => (cals.find((c) => BIRTHDAY.test(`${c.name} ${c.entity}`)) ?? cals[0]).entity;

export interface NewEvent {
  summary: string;
  dtstart: string;
  dtend: string;
  rrule?: string;
}

/** Místní čas HA „20260731T170000“ → UTC „20260731T150000Z“. */
export function utcStamp(local: string, timeZone: string): string {
  const [, y, mo, d, h, mi, s] = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/.exec(local)!.map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi, s);
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  const offset = (at: number) => {
    const p = Object.fromEntries(fmt.formatToParts(at).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at;
  };
  // Druhý průchod kvůli dnům, kdy se mění letní čas.
  const at = wall - offset(wall - offset(wall));
  return `${new Date(at).toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;
}

/** Založí událost přes HA. Google chce konec opakování s časem v UTC a HA pravidlo předá beze změny. */
export async function createEvent(hass: HomeAssistant, cal: string, event: NewEvent): Promise<void> {
  const zone = (hass as { config?: { time_zone?: string } }).config?.time_zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const rrule = isGoogle(hass, cal) ? event.rrule?.replace(/UNTIL=(\d{8}T\d{6})$/, (_, t: string) => `UNTIL=${utcStamp(t, zone)}`) : event.rrule;
  await hass.callWS!({ type: "calendar/event/create", entity_id: cal, event: { ...event, ...(rrule ? { rrule } : {}) } });
}

type RawEvent = Record<string, unknown>;

/** Události kalendářů v období. Kalendář, který neodpoví, ostatní nezdrží; chyba je, jen když neodpoví žádný. */
export async function fetchRawEvents(hass: HomeAssistant, ids: string[], start: Date, end: Date): Promise<[string, RawEvent][]> {
  const pack = (cal: string, list: unknown): [string, RawEvent][] => (Array.isArray(list) ? list : []).filter((e) => e && typeof e === "object").map((e) => [cal, e as RawEvent]);
  if (hass.callApi) {
    const q = `?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`;
    const r = await Promise.allSettled(ids.map((id) => hass.callApi!<unknown>("GET", `calendars/${id}${q}`)));
    if (r.length && r.every((x) => x.status === "rejected")) throw new Error("calendar");
    return r.flatMap((x, i) => (x.status === "fulfilled" ? pack(ids[i], x.value) : []));
  }
  const r = await hass.callWS!<{ response?: Record<string, { events?: unknown }> }>({
    type: "call_service",
    domain: "calendar",
    service: "get_events",
    target: { entity_id: ids },
    service_data: { start_date_time: start.toISOString(), end_date_time: end.toISOString() },
    return_response: true,
  });
  return Object.entries(r?.response ?? {}).flatMap(([cal, v]) => pack(cal, v?.events));
}

// ---------- barvy ----------

/** Názvy barev, které HA nabízí u entity (barva kalendáře v nastavení entity). */
const HA_COLORS = new Set("primary accent red pink purple deep-purple indigo blue light-blue cyan teal green light-green lime yellow amber orange deep-orange brown light-grey grey dark-grey blue-grey black white".split(" "));
/** Kolik barev má řada --color-1 … v HA. */
const HA_COLOR_COUNT = 54;

function ownColor(c: unknown): string | undefined {
  if (typeof c !== "string" || !c) return undefined;
  if (HA_COLORS.has(c)) return `var(--${c}-color)`;
  if (/^#([0-9a-f]{3}){1,2}$/i.test(c)) return c;
  return typeof CSS !== "undefined" && CSS.supports?.("color", c) ? c : undefined;
}

/**
 * Barvy všech kalendářů: vlastní barva (calendarColorOptions), jinak jako na stránce Kalendář v HA podle pořadí mezi všemi viditelnými
 * kalendáři podle ID. `fallback` platí mimo HA (řada --color-N chybí).
 */
export function haCalendarColors(hass: HomeAssistant | undefined, own: Record<string, unknown>, fallback: (i: number) => string): Map<string, string> {
  const ids = Object.keys(hass?.states ?? {})
    .filter((id) => id.startsWith("calendar.") && hass!.states[id]?.state !== "unavailable" && hass!.entities?.[id]?.hidden !== true)
    .sort();
  return new Map(ids.map((id, i) => [id, ownColor(own[id]) ?? `var(--color-${(i % HA_COLOR_COUNT) + 1}, ${fallback(i)})`]));
}

/** Barvy kalendářů uložené u entit v HA (vybraná uživatelem, nebo uložená při přidání kalendáře). */
export async function calendarColorOptions(hass: HomeAssistant, ids: string[]): Promise<Record<string, unknown>> {
  const reg = await hass.callWS!<Record<string, { options?: { calendar?: { color?: unknown } } } | null>>({ type: "config/entity_registry/get_entries", entity_ids: ids }).catch(() => undefined);
  return Object.fromEntries(ids.map((id) => [id, reg?.[id]?.options?.calendar?.color]));
}
