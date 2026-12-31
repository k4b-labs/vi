// @vitest-environment happy-dom
// Kalendář, komenty O331–O333: smazání události (i opakované), barvy podle HA a opakování při přidání.
import { afterEach, describe, expect, it, vi } from "vitest";
import { CALENDAR_CARD_TYPE, ViCalendarCard, parseEvent } from "../src/cards/vi-calendar-card";
import { firstRepeatDay, haCalendarColors, repeatRule } from "../src/parts/calendar-events";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get(CALENDAR_CARD_TYPE)) customElements.define(CALENDAR_CARD_TYPE, ViCalendarCard);
afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("opakování", () => {
  const start = new Date(2026, 11, 28, 9, 30); // pondělí
  it("pravidla a konec ve tvaru jako HA", () => {
    expect(repeatRule("none", { start, allDay: false })).toBeUndefined();
    expect(repeatRule("daily", { start, allDay: false, until: "2027-01-05" })).toBe("FREQ=DAILY;UNTIL=20270105T093000");
    expect(repeatRule("daily", { start, allDay: true, until: "2027-01-05" })).toBe("FREQ=DAILY;UNTIL=20270105");
    expect(repeatRule("weekly", { start, allDay: false })).toBe("FREQ=WEEKLY;BYDAY=MO");
    expect(repeatRule("biweekly", { start, allDay: false, days: [0, 3, 1] })).toBe("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE,SU");
    expect(repeatRule("yearly", { start, allDay: true, until: "2020-01-01" })).toBe("FREQ=YEARLY;UNTIL=20261228");
  });
  it("začátek se posune na první vybraný den", () => {
    expect(firstRepeatDay(start, [3]).getDate()).toBe(30);
    expect(firstRepeatDay(start, [1, 3]).getDate()).toBe(28);
  });
});

describe("barvy podle HA", () => {
  const states = Object.fromEntries(["calendar.c", "calendar.a", "calendar.b", "calendar.skryty", "calendar.mrtvy", "light.x"].map((id) => [id, { entity_id: id, state: id.endsWith("mrtvy") ? "unavailable" : "off", attributes: {} }]));
  it("nastavená barva, jinak pořadí mezi všemi viditelnými kalendáři", () => {
    const m = haCalendarColors({ states, entities: { "calendar.skryty": { hidden: true } } } as unknown as HomeAssistant, { "calendar.b": "deep-orange", "calendar.c": "#123456" }, () => "red");
    expect([...m]).toEqual([["calendar.a", "var(--color-1, red)"], ["calendar.b", "var(--deep-orange-color)"], ["calendar.c", "#123456"]]);
  });
});

type El = HTMLElement & { hass: unknown; setConfig(c: unknown): void; updateComplete: Promise<unknown>; shadowRoot: ShadowRoot };
async function mount(cfg: object = {}, features = 3, fail = false) {
  vi.useFakeTimers({ now: new Date(2026, 11, 26, 10), toFake: ["Date"] });
  const list = [
    { start: { dateTime: "2026-12-26T18:00:00" }, end: { dateTime: "2026-12-26T19:00:00" }, summary: "Zábava", uid: "u1", recurrence_id: null },
    { start: { date: "2026-12-26" }, end: { date: "2026-12-27" }, summary: "Řada", uid: "u2", recurrence_id: "20261226" },
    { start: { date: "2026-12-26" }, end: { date: "2026-12-27" }, summary: "Bez uid" },
  ];
  const callApi = vi.fn(async (_m: string, path: string) => {
    if (path.startsWith("calendars/calendar.zly")) throw new Error("500");
    return list;
  });
  const callWS = vi.fn(async (m: { type: string }) => {
    if (fail && m.type.startsWith("calendar/")) throw new Error("ne");
    return m.type.startsWith("config/") ? { "calendar.rodina": { options: { calendar: { color: "teal" } } } } : null;
  });
  const el = document.createElement(CALENDAR_CARD_TYPE) as El;
  el.setConfig({ type: `custom:${CALENDAR_CARD_TYPE}`, layout: "month", entities: ["calendar.rodina", "calendar.zly"], ...cfg });
  el.hass = { language: "cs", locale: { language: "cs", first_weekday: "monday" }, entities: {}, states: Object.fromEntries(["calendar.rodina", "calendar.zly"].map((id) => [id, { entity_id: id, state: "off", attributes: { friendly_name: id, supported_features: id.endsWith("rodina") ? features : 0 } }])), callWS, callApi, callService: vi.fn() };
  document.body.append(el);
  const flush = async () => {
    for (let i = 0; i < 3; i++) {
      await new Promise((r) => setTimeout(r, 0));
      await el.updateComplete;
    }
  };
  await flush();
  const $ = <T extends HTMLElement>(s: string) => [...el.shadowRoot.querySelectorAll<T>(s)];
  const open = async (title: string) => {
    $(".ag-ev").find((x) => x.textContent?.includes(title))!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await flush();
  };
  const sent = (t: string) => callWS.mock.calls.map((c) => c[0] as Record<string, unknown>).filter((m) => m.type === t);
  return { el, $, flush, open, sent };
}

describe("smazání události", () => {
  it("jednorázová: zeptá se a smaže podle uid; barva z nastavení entity", async () => {
    const { $, open, flush, sent } = await mount();
    expect($(".ag-ev")).toHaveLength(3);
    expect($(".ag-ev")[0].getAttribute("style")).toContain("--teal-color");
    await open("Zábava");
    $(".ag-del")[0].click();
    await flush();
    expect($("dialog.confirm .ok").map((b) => b.textContent)).toEqual(["Smazat"]);
    expect(sent("calendar/event/delete")).toHaveLength(0);
    $("dialog.confirm .ok")[0].click();
    await flush();
    expect(sent("calendar/event/delete")).toEqual([{ type: "calendar/event/delete", entity_id: "calendar.rodina", uid: "u1", recurrence_id: "", recurrence_range: "" }]);
  });
  it("opakovaná: jen tuto, nebo i další; Zrušit nic nesmaže", async () => {
    const { $, open, flush, sent } = await mount();
    await open("Řada");
    $(".ag-del")[0].click();
    await flush();
    $("dialog.confirm .cancel")[0].click();
    await flush();
    expect(sent("calendar/event/delete")).toHaveLength(0);
    $(".ag-del")[0].click();
    await flush();
    expect($("dialog.confirm .ok")).toHaveLength(2);
    $("dialog.confirm .ok")[1].click();
    await flush();
    expect(sent("calendar/event/delete")[0]).toMatchObject({ uid: "u2", recurrence_id: "20261226", recurrence_range: "THISANDFUTURE" });
  });
  it("bez uid, bez podpory nebo s delete: false tlačítko není; chyba se ukáže", async () => {
    const a = await mount();
    await a.open("Bez uid");
    expect(a.$(".ag-del")).toHaveLength(0);
    for (const b of [await mount({}, 1), await mount({ delete: false })]) {
      await b.open("Zábava");
      expect(b.$(".ag-del")).toHaveLength(0);
    }
    const c = await mount({}, 3, true);
    await c.open("Zábava");
    c.$(".ag-del")[0].click();
    await c.flush();
    c.$("dialog.confirm .ok")[0].click();
    await c.flush();
    expect(c.$(".err")).toHaveLength(1);
  });
});

describe("přidání události", () => {
  it("opakování ve vybraných dnech; celodenní i s posledním dnem", async () => {
    const { el, $, flush, sent } = await mount();
    const set = async (label: string, v: string) => {
      const i = el.shadowRoot.querySelector<HTMLInputElement>(`dialog [aria-label="${label}"]`)!;
      i.value = v;
      i.dispatchEvent(new Event(i.tagName === "SELECT" ? "change" : "input"));
      await flush();
    };
    const link = () => $(".nt-link").find((b) => b.textContent?.includes("Přidat"))!;
    link().click();
    await flush();
    expect($(".rp-days")).toHaveLength(0);
    await set("Název", "Trénink");
    await set("Začátek", "2026-12-28T17:00");
    expect(el.shadowRoot.querySelector<HTMLInputElement>('dialog [aria-label="Konec"]')!.value).toBe("2026-12-28T18:00");
    await set("Opakovat", "weekly");
    expect($(".rp-days .sel")).toHaveLength(1);
    $(".rp-days button")[2].click(); // středa
    await flush();
    await set("Opakovat do", "2027-01-31");
    $("dialog .ok")[0].click();
    await flush();
    expect(sent("calendar/event/create")[0]).toEqual({ type: "calendar/event/create", entity_id: "calendar.rodina", event: { summary: "Trénink", dtstart: "2026-12-28T17:00:00", dtend: "2026-12-28T18:00:00", rrule: "FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270131T170000" } });

    link().click();
    await flush();
    await set("Název", "Hory");
    const c = el.shadowRoot.querySelector<HTMLInputElement>('dialog [type="checkbox"]')!;
    c.checked = true;
    c.dispatchEvent(new Event("change"));
    await flush();
    await set("Začátek", "2026-12-28");
    await set("Konec", "2026-12-30");
    $("dialog .ok")[0].click();
    await flush();
    expect(sent("calendar/event/create")[1].event).toEqual({ summary: "Hory", dtstart: "2026-12-28", dtend: "2026-12-31" });
  });
  it("Google: narozeniny s barvou a připomenutím; úkol jde do seznamu úkolů", async () => {
    const { el, $, flush, sent } = await mount({ entities: ["calendar.rodina", "calendar.narozeniny", "calendar.vypis"] });
    const hass = el.hass as { states: Record<string, unknown>; callService: ReturnType<typeof vi.fn> };
    const cal = (id: string) => ({ entity_id: id, state: "off", attributes: { friendly_name: id, supported_features: 3 } });
    el.hass = { ...hass, entities: { "calendar.rodina": { platform: "local_calendar" }, "calendar.narozeniny": { platform: "google" }, "calendar.vypis": { platform: "google", translation_key: "birthdays" } }, states: { "calendar.vypis": cal("calendar.vypis"), "calendar.rodina": cal("calendar.rodina"), "calendar.narozeniny": cal("calendar.narozeniny"), "todo.nakup": { entity_id: "todo.nakup", state: "0", attributes: { supported_features: 15 } }, "todo.ukoly": { entity_id: "todo.ukoly", state: "0", attributes: { supported_features: 119 } } } };
    await flush();
    const set = async (label: string, v: string) => {
      const i = el.shadowRoot.querySelector<HTMLInputElement>(`dialog [aria-label="${label}"]`)!;
      i.value = v;
      i.dispatchEvent(new Event(i.tagName === "SELECT" ? "change" : "input"));
      await flush();
    };
    const start = async (kind: string) => {
      $(".nt-link").find((b) => b.textContent?.includes("Přidat"))!.click();
      await flush();
      $("dialog .lt-seg button").find((b) => b.textContent?.includes(kind))!.click();
      await flush();
    };
    await start("Narozeniny");
    // Seznam ukazuje kalendář, který se opravdu použije; výpis narozenin z hlavního kalendáře v něm není.
    const list = $<HTMLSelectElement>('dialog select[aria-label="Kalendář"]')[0];
    expect(list.value).toBe("calendar.narozeniny");
    expect([...list.options].map((o) => o.value)).toEqual(["calendar.rodina", "calendar.narozeniny"]);
    await set("Název", "Taťka");
    await set("Datum", "2026-12-28");
    $("dialog .ok")[0].click();
    await flush();
    expect(sent("calendar/event/create")).toEqual([{ type: "calendar/event/create", entity_id: "calendar.narozeniny", event: { summary: "Taťka", dtstart: "2026-12-28", dtend: "2026-12-29", rrule: "FREQ=YEARLY" } }]);
    await start("Úkol");
    await set("Název", "Kola");
    await set("Datum", "2026-12-30");
    $("dialog .ok")[0].click();
    await flush();
    expect(hass.callService).toHaveBeenCalledWith("todo", "add_item", { entity_id: "todo.ukoly", item: "Kola", due_date: "2026-12-30" });
    expect(sent("calendar/event/create")).toHaveLength(1);
  });
  it("Google dostane konec opakování v UTC, ostatní kalendáře místní čas", async () => {
    const { createEvent, utcStamp } = await import("../src/parts/calendar-events");
    const callWS = vi.fn(async (_: { event: { rrule?: string } }) => undefined);
    const hass = { entities: { "calendar.g": { platform: "google" }, "calendar.m": { platform: "local_calendar" } }, config: { time_zone: "Europe/Prague" }, callWS };
    const ev = { summary: "x", dtstart: "2026-07-01T17:00:00", dtend: "2026-07-01T18:00:00", rrule: "FREQ=DAILY;UNTIL=20260731T170000" };
    await createEvent(hass as never, "calendar.g", ev);
    await createEvent(hass as never, "calendar.m", ev);
    await createEvent(hass as never, "calendar.g", { ...ev, rrule: "FREQ=DAILY;UNTIL=20260731" });
    expect(callWS.mock.calls.map(([m]) => m.event.rrule)).toEqual(["FREQ=DAILY;UNTIL=20260731T150000Z", "FREQ=DAILY;UNTIL=20260731T170000", "FREQ=DAILY;UNTIL=20260731"]);
    // Zimní čas, den změny času a pásmo za půlnocí.
    expect(utcStamp("20261231T233000", "Europe/Prague")).toBe("20261231T223000Z");
    expect(utcStamp("20261025T040000", "Europe/Prague")).toBe("20261025T030000Z");
    expect(utcStamp("20261231T233000", "America/New_York")).toBe("20270101T043000Z");
  });
  it("REST i služba: stejné datum", () => {
    expect(parseEvent("calendar.a", { start: { date: "2026-12-26" }, end: { date: "2026-12-27" }, summary: "x" })?.allDay).toBe(true);
    expect(parseEvent("calendar.a", { start: "2026-12-26T10:00:00", end: null, summary: "x" })?.end.getHours()).toBe(10);
  });
});

describe("barvy ze zdroje a výběr kalendářů v editoru", () => {
  const ids = ["calendar.a", "calendar.b"];
  it("barva kalendáře je ta z HA; cizích přihlášení se karta neptá", async () => {
    const { calendarColorOptions } = await import("../src/parts/calendar-events");
    const callWS = vi.fn(async (_: { type: string }) => ({ "calendar.a": { options: { calendar: { color: "red" } } }, "calendar.b": null }));
    expect(await calendarColorOptions({ callWS } as never, ids)).toEqual({ "calendar.a": "red", "calendar.b": undefined });
    expect(callWS.mock.calls.map(([m]) => m.type)).toEqual(["config/entity_registry/get_entries"]);
    expect(await calendarColorOptions({ callWS: async () => Promise.reject(new Error("x")) } as never, ids)).toEqual({ "calendar.a": undefined, "calendar.b": undefined });
  });
  it("událost má barvu kalendáře; staré event_colors v nastavení nevadí", async () => {
    const hass = { entities: { "calendar.a": { platform: "google" } }, callWS: async () => ({}) };
    for (const cfg of [{}, { event_colors: true }, { event_colors: false }]) {
      const el = document.createElement(CALENDAR_CARD_TYPE) as El;
      const today = new Date();
      const iso = (h: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate(), h).toISOString();
      el.setConfig({ type: `custom:${CALENDAR_CARD_TYPE}`, layout: "month", entities: [{ entity: "calendar.a", color: "#111111" }], ...cfg });
      el.hass = { language: "cs", ...hass, states: { "calendar.a": { entity_id: "calendar.a", state: "off", attributes: {} } }, callApi: async () => [{ start: { dateTime: iso(1) }, end: { dateTime: iso(2) }, summary: "Popelnice", uid: "u", recurrence_id: "1" }] };
      document.body.append(el);
      for (let i = 0; i < 3; i++) {
        await new Promise((r) => setTimeout(r, 0));
        await el.updateComplete;
      }
      expect(el.shadowRoot.querySelector(".ag-ev")?.getAttribute("style")).toContain("#111111");
      expect(el.shadowRoot.querySelector(".mo-ev")?.getAttribute("style")).toContain("#111111");
      el.remove();
    }
  });
  it("vypnutí kalendáře si pamatuje jeho nastavení", async () => {
    const { ViCalendarCardEditor } = await import("../src/cards/vi-calendar-card-editor");
    if (!customElements.get("vi-calendar-card-editor")) customElements.define("vi-calendar-card-editor", ViCalendarCardEditor);
    const ed = document.createElement("vi-calendar-card-editor") as El;
    let cfg: Record<string, unknown> = {};
    ed.addEventListener("config-changed", (e) => (cfg = (e as CustomEvent).detail.config));
    ed.hass = { language: "cs", states: Object.fromEntries(ids.map((id) => [id, { entity_id: id, state: "off", attributes: {} }])), entities: { "calendar.a": { platform: "google" }, "calendar.b": { platform: "google" } }, callWS: async () => ({}) };
    ed.setConfig({ type: "custom:vi-calendar-card", entities: [{ entity: "calendar.a", name: "Moje" }] });
    document.body.append(ed);
    await ed.updateComplete;
    const sw = () => [...ed.shadowRoot.querySelectorAll<HTMLButtonElement>(".cal-pick .switch")];
    expect(sw().map((x) => x.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    sw()[0].click();
    await ed.updateComplete;
    expect(cfg.entities).toBeUndefined();
    sw()[1].click();
    await ed.updateComplete;
    sw()[0].click();
    await ed.updateComplete;
    expect(cfg.entities).toEqual(["calendar.b", { entity: "calendar.a", name: "Moje" }]);
    expect(cfg.kept).toBeUndefined();
  });
});
