// @vitest-environment happy-dom
// Komenty O191 (entity předpovědi u volby Do budoucna) a O192 (editor ukáže ikonu, kterou má karta).
import { afterEach, describe, expect, it } from "vitest";
import "../src/index";
import type { HomeAssistant } from "../src/core/types";

type El = HTMLElement & { level?: string; hass?: HomeAssistant; setConfig(c: unknown): void; updateComplete: Promise<unknown> };
const hass = {
  states: {
    "sensor.vykon": { entity_id: "sensor.vykon", state: "5", attributes: { unit_of_measurement: "W" } },
    "cover.zaluzie": { entity_id: "cover.zaluzie", state: "open", attributes: {} },
    "climate.dum": { entity_id: "climate.dum", state: "heat", attributes: {} },
  },
  language: "cs",
  locale: { language: "cs" },
  callWS: async () => ({}),
  callService: async () => undefined,
} as unknown as HomeAssistant;

async function pair(cfg: { type: string } & Record<string, unknown>): Promise<{ card: El; ed: El }> {
  const tag = cfg.type.slice(7);
  const ed = document.createElement(`${tag}-editor`) as El;
  const card = document.createElement(tag) as El;
  ed.level = "advanced";
  for (const e of [ed, card]) {
    e.setConfig(cfg);
    e.hass = hass;
    document.body.append(e);
    await e.updateComplete;
  }
  await new Promise((r) => setTimeout(r, 0));
  await ed.updateComplete;
  return { card, ed };
}

const icons = (root: ParentNode): string[] => [...root.querySelectorAll("vi-icon-picker")].map((p) => (p as unknown as { placeholder: string }).placeholder);

afterEach(() => document.body.replaceChildren());

describe("O192: pole Ikona ukazuje ikonu, kterou má karta", () => {
  for (const cfg of [
    { type: "custom:vi-graph-card", chart: "bars", entities: [{ entity: "sensor.vykon" }] },
    { type: "custom:vi-graph-card", chart: "share", entities: [{ entity: "sensor.vykon" }] },
    { type: "custom:vi-cover-card", entity: "cover.zaluzie" },
    { type: "custom:vi-thermostat-card", entity: "climate.dum" },
    { type: "custom:vi-sensor-card", entity: "sensor.vykon" },
  ]) {
    it(`${cfg.type} ${"chart" in cfg ? cfg.chart : ""}`, async () => {
      const { card, ed } = await pair(cfg);
      const shown = (card as unknown as { shownIcon?: string }).shownIcon;
      expect(shown).toBeTruthy();
      expect(shown).not.toBe("mdi:party-popper");
      (ed as unknown as { open: unknown }).open = { look: true, appearance: true, style: true };
      await ed.updateComplete;
      expect(icons(ed.shadowRoot!)).toContain(shown);
    });
  }
});

describe("O191: předpověď se vybere hned pod Do budoucna", () => {
  it("pole pro každou entitu grafu, jen když je Do budoucna zapnuté", async () => {
    const base = { type: "custom:vi-graph-card", entities: [{ entity: "sensor.vykon", name: "Panely" }] };
    const text = async (cfg: typeof base & { future?: string }) => {
      const { ed } = await pair(cfg);
      return JSON.stringify([...ed.shadowRoot!.querySelectorAll("*")].map((e) => (e as { label?: string }).label ?? (e.childElementCount ? "" : e.textContent)));
    };
    expect(await text(base)).not.toContain("Předpověď: Panely");
    expect(await text({ ...base, future: "day" })).toContain("Předpověď: Panely");
  });
});
