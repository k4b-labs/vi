// @vitest-environment happy-dom
import { describe, it, expect } from "vitest";
import { readdirSync } from "node:fs";
import { render, type TemplateResult } from "lit";
import "../src/index";
const st = (id: string, state: string, a = {}) => ({ entity_id: id, state, attributes: { friendly_name: id, ...a }, last_changed: "2026-01-01T00:00:00Z", last_updated: "2026-01-01T00:00:00Z" });
const DOM: Record<string, string> = { light: "light.a", strip: "light.a", thermostat: "climate.a", mode: "input_select.a", switch: "switch.a", cover: "cover.a", media: "media_player.a", camera: "camera.a", lock: "lock.a", alarm: "alarm_control_panel.a", robot: "vacuum.a", fan: "fan.a", weather: "weather.a", person: "person.a", timer: "timer.a", calendar: "calendar.a", scenes: "scene.a", ventilation: "fan.a", irrigation: "valve.a", notify: "sensor.a" };
const states: Record<string, unknown> = {};
for (const e of [...new Set(Object.values(DOM)), "sensor.a", "sensor.b", "input_boolean.z", "number.a"]) states[e] = st(e, e.startsWith("sensor") ? "12" : e.startsWith("climate") ? "heat" : "on", { options: ["a", "b"], hvac_modes: ["off", "heat"], supported_features: 15, min: 0, max: 100, step: 1, entity_picture: "/x.png" });
const hass = { states, language: "cs", locale: { language: "cs" }, user: { is_admin: true, id: "u" }, services: {}, entities: {}, devices: {}, areas: {}, callService: async () => {}, callWS: async () => ({}), callApi: async () => ({}), connection: { subscribeMessage: async () => () => {}, sendMessagePromise: async () => ({}) }, hassUrl: (x: string) => x, localize: () => "", formatEntityState: (s: { state: string }) => s.state } as never;
const cards = readdirSync("src/cards").filter((x) => /^vi-.*-card\.ts$/.test(x) && !/chooser|stack|popup|probe/.test(x)).map((x) => x.slice(0, -3));
type Ed = HTMLElement & { hasBlocks?(): boolean; sectionIds?(): string[]; renderSection(id: string): TemplateResult; setConfig(c: unknown): void; hass: unknown; config: { blocks?: unknown[] } };

// Bloky předvoleb a hodnot u všech karet (koment O233): co editor nabídne, karta také vykreslí.
describe("Bloky u všech karet", () => {
  for (const type of cards)
    it(type, async () => {
      const k = type.replace(/^vi-|-card$/g, "");
      const C = customElements.get(type) as unknown as { getConfigElement(): Promise<Ed>; getStubConfig?: (h: unknown, a: string[], b: string[]) => Promise<object> };
      const stub = (await C.getStubConfig?.(hass, Object.keys(states), Object.keys(states))) ?? {};
      const cfg = { ...stub, type: `custom:${type}`, entity: DOM[k] ?? "sensor.a", blocks: [{ id: "b1", kind: "presets", items: [{ entity: "input_boolean.z", action: "toggle", name: "PPP" }] }, { id: "b2", kind: "values", items: [{ entity: "sensor.b", name: "VVV" }] }] };
      const ed = await C.getConfigElement();
      ed.hass = hass;
      ed.setConfig(cfg);
      const has = ed.hasBlocks?.() === true;
      expect(has).toBe(!["button", "picture", "calendar", "network", "ports", "zigbee", "person", "settings", "energy", "heating", "heating-curve"].includes(k));
      if (!has) return;
      const box = document.createElement("div");
      render(ed.renderSection("values"), box);
      expect(box.querySelectorAll('[data-zone="presets:b1"], [data-zone="values:b2"], [data-zone="values:"]').length).toBe(3);
      const el = document.createElement(type) as HTMLElement & { setConfig(c: unknown): void; hass: unknown };
      el.setConfig(cfg);
      el.hass = hass;
      document.body.appendChild(el);
      await new Promise((r) => setTimeout(r, 5));
      const h = el.shadowRoot!.innerHTML;
      expect([h.includes("PPP"), h.includes("VVV")]).toEqual([true, true]);
      el.remove();
    });
});
