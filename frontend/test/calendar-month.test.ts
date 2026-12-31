// @vitest-environment happy-dom
// Kalendář, podoba Měsíc: mřížka, čísla týdnů, jména a svátky u data, listování, výběr dne a skrytí kalendáře.
import { afterEach, describe, expect, it, vi } from "vitest";
import { CALENDAR_CARD_TYPE, ViCalendarCard } from "../src/cards/vi-calendar-card";
import { firstWeekday, isoWeek, monthGrid } from "../src/parts/calendar-month";

if (!customElements.get(CALENDAR_CARD_TYPE)) customElements.define(CALENDAR_CARD_TYPE, ViCalendarCard);
afterEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
  vi.useRealTimers();
});

describe("výpočet měsíce", () => {
  it("mřížka od začátku týdne, celé týdny", () => {
    const g = monthGrid(new Date(2026, 11, 10), 1);
    expect([g[0].getDate(), g[0].getMonth(), g.length]).toEqual([30, 10, 35]);
    expect(monthGrid(new Date(2026, 1, 1), 1)).toHaveLength(35);
    expect(monthGrid(new Date(2026, 1, 1), 0)).toHaveLength(28);
    // Změna času 25. 10. 2026 nesmí den zdvojit.
    expect(new Set(monthGrid(new Date(2026, 9, 1), 1).map((d) => `${d.getMonth()}-${d.getDate()}`)).size).toBe(35);
  });
  it("čísla týdnů podle ISO na přelomu roku a první den týdne", () => {
    expect([new Date(2026, 11, 31), new Date(2027, 0, 3), new Date(2027, 0, 4), new Date(2025, 11, 29)].map(isoWeek)).toEqual([53, 53, 1, 1]);
    expect([firstWeekday("cs", "sunday"), firstWeekday("cs", "monday"), firstWeekday(undefined, "language") >= 0]).toEqual([0, 1, true]);
  });
});

type El = HTMLElement & { hass: unknown; setConfig(c: unknown): void; updateComplete: Promise<unknown>; shadowRoot: ShadowRoot };
const EV: Record<string, object[]> = {
  "calendar.rodina": [
    { start: "2026-12-28", end: "2026-12-31", summary: "Hory" },
    { start: "2026-12-28T18:00:00", end: "2026-12-28T19:00:00", summary: "Trénink" },
  ],
  "calendar.jmena": [{ start: "2026-12-26", end: "2026-12-27", summary: "Štěpán" }],
  "calendar.svatky": [{ start: "2026-12-26", end: "2026-12-27", summary: "2. svátek vánoční" }],
};
async function mount(cfg: object = {}) {
  vi.useFakeTimers({ now: new Date(2026, 11, 26, 10), toFake: ["Date"] });
  const callWS = vi.fn(async (m: { target: { entity_id: string[] } }) => ({ response: Object.fromEntries(m.target.entity_id.map((id) => [id, { events: EV[id] ?? [] }])) }));
  const el = document.createElement(CALENDAR_CARD_TYPE) as El;
  el.setConfig({ type: `custom:${CALENDAR_CARD_TYPE}`, layout: "month", entities: ["calendar.rodina", { entity: "calendar.jmena", show: "name" }, { entity: "calendar.svatky", show: "holiday" }], ...cfg });
  el.hass = { language: "cs", locale: { language: "cs", first_weekday: "monday" }, states: Object.fromEntries(Object.keys(EV).map((id) => [id, { entity_id: id, state: "off", attributes: { friendly_name: id, supported_features: id.endsWith("rodina") ? 1 : 0 } }])), callWS, callService: vi.fn() };
  document.body.append(el);
  const flush = async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
  };
  await flush();
  const day = (n: number) => [...el.shadowRoot.querySelectorAll<HTMLButtonElement>(".mo-d:not(.out)")].find((b) => b.querySelector("b")?.textContent === String(n))!;
  return { el, callWS, flush, day };
}

describe("karta Kalendář, Měsíc", () => {
  it("jméno a svátek u data, události v políčkách, i vícedenní", async () => {
    const { el, day } = await mount({ week_numbers: true });
    expect(el.shadowRoot.querySelectorAll(".mo-d")).toHaveLength(35);
    expect(day(26).className).toContain("today");
    expect(day(26).querySelector(".mo-name")?.textContent).toBe("2. svátek vánoční");
    expect(day(26).querySelectorAll(".mo-ev")).toHaveLength(0);
    expect(el.shadowRoot.querySelector(".ag-day")?.textContent).toBe("Dnes · 2. svátek vánoční · Štěpán");
    expect([28, 29, 30, 31].map((n) => day(n).querySelectorAll(".mo-ev").length)).toEqual([2, 1, 1, 0]);
    expect([...el.shadowRoot.querySelectorAll("span.mo-wn")].map((x) => x.textContent).filter(Boolean)).toEqual(["49", "50", "51", "52", "53"]);
  });

  it("nejbližší události pod dnem jen po zapnutí; událost vybraného dne se neopakuje (O379)", async () => {
    expect((await mount()).el.shadowRoot.querySelector(".mo-next")).toBeNull();
    const { el, day, flush } = await mount({ upcoming: true });
    const titles = () => [...el.shadowRoot.querySelectorAll(".mo-next .ag-title")].map((x) => x.textContent);
    const first = titles();
    expect(first.length).toBeGreaterThan(0);
    expect(first.length).toBeLessThanOrEqual(3);
    day(28).click();
    await flush();
    const top = [...el.shadowRoot.querySelectorAll(".ag:not(.mo-next) .ag-title")].map((x) => x.textContent);
    expect(top.length).toBe(2);
    expect(titles().filter((x) => top.includes(x))).toEqual([]);
  });

  it("výběr dne, listování a Dnes; vypnutý kalendář zmizí a pamatuje se", async () => {
    const { el, day, flush, callWS } = await mount();
    day(28).click();
    await flush();
    expect(el.shadowRoot.querySelectorAll(".ag-ev")).toHaveLength(2);
    const n = callWS.mock.calls.length;
    el.shadowRoot.querySelectorAll<HTMLButtonElement>(".mo-b")[1].click();
    await flush();
    expect(el.shadowRoot.querySelector(".mo-title")?.textContent).toContain("2027");
    expect(callWS.mock.calls.length).toBe(n + 1);
    (el.shadowRoot.querySelector(".mo-today") as HTMLButtonElement).click();
    await flush();
    expect(day(26).className).toContain("sel");
    (el.shadowRoot.querySelector(".mo-cal") as HTMLButtonElement).click();
    await flush();
    expect(day(28).querySelectorAll(".mo-ev")).toHaveLength(0);
    expect(localStorage.length).toBe(1);
  });

  it("dva kalendáře svátků: v políčku je ten, který je v seznamu výš", async () => {
    EV["calendar.cizi"] = [{ start: "2026-12-26", end: "2026-12-27", summary: "Boxing Day" }];
    const h = (entity: string) => ({ entity, show: "holiday" });
    for (const [order, want] of [[["calendar.svatky", "calendar.cizi"], "2. svátek vánoční"], [["calendar.cizi", "calendar.svatky"], "Boxing Day"]] as const) {
      const { day } = await mount({ entities: order.map(h) });
      expect(day(26).querySelector(".mo-name")?.textContent).toBe(want);
      document.body.innerHTML = "";
    }
    delete EV["calendar.cizi"];
  });

  it("jména ani svátky nejsou v agendě ani ve stavu, jen u dne", async () => {
    const { el } = await mount({ layout: undefined });
    expect([...el.shadowRoot.querySelectorAll(".ag-title")].map((x) => x.textContent)).toEqual(["Hory", "Trénink"]);
  });
});
