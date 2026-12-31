// @vitest-environment happy-dom
// Koment O397: předvolba v bloku se musí zeptat u každé karty, která bloky ukazuje (Graf, Senzor a Šablona otázku nekreslily).
import { expect, it } from "vitest";
import { readdirSync } from "node:fs";
import "../src/index";
const cards = readdirSync("src/cards").filter((x) => /^vi-.*-card\.ts$/.test(x)).map((x) => x.slice(0, -3));
const states = Object.fromEntries(["switch.a", "sensor.a"].map((e) => [e, { entity_id: e, state: e === "sensor.a" ? "5" : "on", attributes: {} }]));
const wait = () => new Promise((r) => setTimeout(r, 30));
it("blok předvoleb se zeptá", async () => {
  const seen: string[] = [];
  const mute: string[] = [];
  for (const type of cards) {
    const el = document.createElement(type) as HTMLElement & { setConfig(c: unknown): void; hass: unknown };
    try {
      el.setConfig({ type: `custom:${type}`, entity: "switch.a", entities: ["sensor.a"], rows: ["switch.a"], content: "x", blocks: [{ id: "b1", kind: "presets", items: [{ entity: "switch.a", name: "BLOK", confirm: { turn_off: "OPRAVDU" } }] }] });
    } catch {
      continue;
    }
    el.hass = { states, language: "cs", user: { is_admin: true, id: "u" }, services: {}, entities: {}, devices: {}, areas: {}, callService: async () => {}, callWS: async () => ({}), callApi: async () => [], localize: () => "", connection: { subscribeMessage: async () => () => {}, addEventListener() {}, removeEventListener() {} } };
    document.body.appendChild(el);
    await wait();
    const b = [...(el.shadowRoot?.querySelectorAll<HTMLElement>('[part="preset"]') ?? [])].find((x) => x.textContent!.includes("BLOK"));
    if (b) {
      seen.push(type);
      b.click();
      await wait();
      if (el.shadowRoot!.querySelectorAll("dialog.confirm").length !== 1) mute.push(type);
    }
    el.remove();
  }
  expect(mute).toEqual([]);
  expect(seen).toEqual(expect.arrayContaining(["vi-graph-card", "vi-sensor-card", "vi-entities-card", "vi-mode-card"]));
}, 60000);
