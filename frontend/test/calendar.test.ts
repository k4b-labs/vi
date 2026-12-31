// @vitest-environment happy-dom
// Karta Kalendář a svoz odpadu: dny svozu z různých čidel, druhy odpadu, události, agenda, přidání, nikdy výjimka.
import { describe, expect, it } from "vitest";
import { ViCalendarCard, daysFrom, parseEvent, wasteDays, wasteKind } from "../src/cards/vi-calendar-card";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-calendar-card")) customElements.define("vi-calendar-card", ViCalendarCard);

const z = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
const inDays = (n: number) => new Date(Date.now() + n * 86400000);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {
  "calendar.rodina": { entity_id: "calendar.rodina", state: "off", attributes: { supported_features: 7 } },
  "calendar.svoz": { entity_id: "calendar.svoz", state: "off", attributes: {} },
  "sensor.plast": { entity_id: "sensor.plast", state: "2", attributes: { friendly_name: "Plast" } },
};
const calls: unknown[][] = [];
const hass = {
  language: "cs",
  states,
  entities: {},
  devices: {},
  callService: async (...a: unknown[]) => void calls.push(a),
  callWS: async () => ({ response: { "calendar.rodina": { events: [{ start: inDays(1).toISOString(), end: new Date(inDays(1).getTime() + 3600000).toISOString(), summary: "Zubař" }] }, "calendar.svoz": { events: [{ start: ymd(inDays(1)), end: ymd(inDays(2)), summary: "Papír" }] } } }),
} as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>) {
  const card = document.createElement("vi-calendar-card") as ViCalendarCard;
  card.setConfig({ type: "custom:vi-calendar-card", ...config } as never);
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  await new Promise((r) => setTimeout(r, 0));
  await card.updateComplete;
  return card;
}

describe("Kalendář", () => {
  it("dny svozu z čísla, textu, data a atributu", () => {
    const now = new Date(2026, 11, 14, 10);
    expect(wasteDays("3", {}, now)).toBe(3);
    expect(wasteDays("Zítra", {}, now)).toBe(1);
    expect(wasteDays("in 5 days", {}, now)).toBe(5);
    expect(wasteDays("2026-12-20", {}, now)).toBe(6);
    expect(wasteDays("20. 12. 2026", {}, now)).toBe(6);
    expect(wasteDays("", { daysTo: 4 }, now)).toBe(4);
    expect(wasteDays("unknown", {}, now)).toBeUndefined();
  });
  it("barva události podle názvu, jinak barva kalendáře", async () => {
    const entities = [{ entity: "calendar.rodina", color: "#112233" }];
    const color = async (event_colors: unknown) => ((await mount({ entities, event_colors })).shadowRoot!.querySelector(".ag-ev") as HTMLElement).style.getPropertyValue("--_cc").trim();
    expect(await color([{ match: "", color: "#000000" }, { match: "zub", color: "#f4511e" }])).toBe("#f4511e");
    expect(await color([{ match: "popelnice", color: "#f4511e" }])).toBe("#112233");
    expect(await color(true)).toBe("#112233");
  });
  it("druhy odpadu a události", () => {
    expect(wasteKind("Svoz plastů")?.kind).toBe("plastic");
    expect(wasteKind("Paper")?.kind).toBe("paper");
    expect(wasteKind("Směsný odpad")?.kind).toBe("mixed");
    const e = parseEvent("calendar.a", { start: "2026-12-14", end: "2026-12-15", summary: "Celý den" });
    expect(e?.allDay).toBe(true);
    expect(daysFrom(new Date(2026, 11, 15, 1), new Date(2026, 11, 14, 23))).toBe(1);
  });
  it("agenda, svoz, přidání události; nikdy výjimka", async () => {
    const card = await mount({ entities: ["calendar.rodina"], waste: ["sensor.plast", "calendar.svoz"] });
    const t = card.shadowRoot?.textContent ?? "";
    expect(t).toContain("Zubař");
    expect(t).toContain("Plast");
    expect(t).toContain("za 2 dny");
    expect(t).toContain("Papír");
    expect(t).toContain("Přidat událost");
    for (const cfg of [{}, { entities: ["calendar.chybi"] }, { entities: ["sensor.plast"] }, { layout: "waste", waste: [{ entity: "sensor.chybi" }] }, { entities: ["calendar.rodina"], layout: "compact" }, { entities: ["calendar.rodina"], layout: "minimal", days: -3 }]) await mount(cfg);
  });
});
