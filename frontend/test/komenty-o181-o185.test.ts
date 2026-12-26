// @vitest-environment happy-dom
// Komenty O181–O185 (23. 12. 2026): posun Grafu bez skákání, vlastní délka období, osa Y bez mezery nahoře.
import { afterEach, describe, expect, it } from "vitest";
import "../src/index";
import { niceAxis } from "../src/parts/graph";
import type { HomeAssistant } from "../src/core/types";

afterEach(() => document.body.replaceChildren());

const hass = {
  language: "cs",
  locale: { language: "cs" },
  user: { is_admin: true },
  states: { "sensor.a": { entity_id: "sensor.a", state: "5", attributes: { unit_of_measurement: "kWh" }, last_changed: "", last_updated: "" } },
  callWS: async () => ({}),
} as unknown as HomeAssistant;
type El = HTMLElement & { hass: HomeAssistant; level: string; setConfig(c: unknown): void; updateComplete: Promise<unknown>; shiftBy(n: number): void };
const mount = async (tag: string, cfg: object) => {
  const el = document.createElement(tag) as El;
  el.hass = hass;
  el.level = "advanced";
  el.setConfig({ type: "custom:vi-graph-card", entities: ["sensor.a"], ...cfg });
  document.body.append(el);
  await el.updateComplete;
  return el;
};

describe("O185: osa Y", () => {
  it("nad poslední čárou nezůstane víc než třetina kroku a graf se nezploští", () => {
    for (let hi = 1; hi < 3000; hi *= 1.013) {
      const a = niceAxis(0, hi, 3);
      const v = a.ticks.values;
      expect(a.hi).toBeGreaterThanOrEqual(hi);
      expect(a.hi - hi, `hi ${hi}`).toBeLessThanOrEqual(hi * 0.2 + 1e-9);
      expect(a.hi - v[v.length - 1], `hi ${hi}`).toBeLessThanOrEqual(a.ticks.step * 0.35 + 1e-9);
      expect(v.length).toBeLessThanOrEqual(9);
    }
  });
  it("pevné maximum se nemění", () => {
    expect(niceAxis(0, 57, 3, true).hi).toBe(57);
    expect(niceAxis(0, 57, 3).hi).toBe(60);
  });
});

describe("O182 a O184: posun", () => {
  it("bez šipek; po posunu ikona přes graf a úsek v podtitulu, žádný řádek navíc", async () => {
    const el = await mount("vi-graph-card", { chart: "bars", period: "7d", period_nav: true });
    const r = el.shadowRoot!;
    expect(r.querySelector(".gnav")).toBeNull();
    expect(r.querySelector(".gnow")).toBeNull();
    const parts = r.querySelector(".card")!.children.length;
    el.shiftBy(1);
    await el.updateComplete;
    expect(r.querySelector(".gnav")).toBeNull();
    expect(r.querySelector(".gwrap > .gnow")).toBeTruthy();
    expect(r.querySelector(".state")!.textContent).toMatch(/^\d+\.\d+\.–\d+\.\d+\.$/);
    expect(r.querySelector(".card")!.children.length).toBe(parts);
    (r.querySelector(".gnow") as HTMLButtonElement).click();
    await el.updateComplete;
    expect(r.querySelector(".gnow")).toBeNull();
  });
});

describe("O183: vlastní délka", () => {
  it("sloupce za 3 dny", async () => {
    const el = await mount("vi-graph-card", { chart: "bars", hours: 72 });
    expect(el.shadowRoot!.querySelector(".state")!.textContent).toBe("3 dny");
  });
  it("editor sloupců ji nabídne ve dnech", async () => {
    const el = await mount("vi-graph-card-editor", { chart: "bars", hours: 72 });
    const r = el.shadowRoot!;
    expect(r.textContent).toContain("Vlastní délka");
    expect(r.textContent).toContain("Jednotka délky");
    expect([...r.querySelectorAll<HTMLInputElement>("input[type=number]")].some((i) => i.value === "3")).toBe(true);
  });
});
