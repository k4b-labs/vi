// @vitest-environment happy-dom
// Koment O362: potvrzení přepínače musí jít nastavit i fungovat u každé karty, která přepínač má, v každé podobě.
import { describe, it, expect } from "vitest";
import { readdirSync } from "node:fs";
import { render, type TemplateResult } from "lit";
import "../src/index";
const st = (id: string, state: string, a = {}) => ({ entity_id: id, state, attributes: { friendly_name: id, ...a }, last_changed: "2026-01-01T00:00:00Z", last_updated: "2026-01-01T00:00:00Z" });
const DOM: Record<string, string> = { light: "light.a", strip: "light.a", thermostat: "climate.a", mode: "switch.a", switch: "switch.a", cover: "cover.a", media: "media_player.a", tv: "media_player.a", camera: "camera.a", lock: "lock.a", alarm: "alarm_control_panel.a", robot: "vacuum.a", fan: "fan.a", weather: "weather.a", person: "person.a", timer: "timer.a", calendar: "calendar.a", ventilation: "fan.a", irrigation: "valve.a" };
const states: Record<string, unknown> = {};
for (const e of [...new Set(Object.values(DOM)), "sensor.a"]) states[e] = st(e, e.startsWith("sensor") ? "12" : e.startsWith("climate") ? "heat" : e.startsWith("alarm") ? "armed_away" : e.startsWith("lock") ? "locked" : e.startsWith("timer") ? "active" : e.startsWith("vacuum") ? "docked" : "on", { hvac_modes: ["off", "heat"], supported_features: 447, min: 0, max: 100, step: 1 });
const cards = readdirSync("src/cards").filter((x) => /^vi-.*-card\.ts$/.test(x) && !/chooser|stack|popup|probe/.test(x)).map((x) => x.slice(0, -3));
type Ed = HTMLElement & { sectionIds(): string[]; renderSection(id: string): TemplateResult; setConfig(c: unknown): void; hass: unknown };
const tick = () => new Promise((r) => setTimeout(r, 5));
const POWER = ".rbtn.power, [part~='power'], [part~='power-button']";

describe("Potvrzení přepínače u všech karet", () => {
  for (const type of cards)
    it(type, async () => {
      const calls: string[] = [];
      const hass = { states, language: "cs", locale: { language: "cs" }, user: { is_admin: true, id: "u" }, services: {}, entities: {}, devices: {}, areas: {}, callService: async (d: string, s: string) => void calls.push(`${d}.${s}`), callWS: async () => ({}), callApi: async () => ({}), connection: { subscribeMessage: async () => () => {}, sendMessagePromise: async () => ({}) }, hassUrl: (x: string) => x, localize: () => "", formatEntityState: (s: { state: string }) => s.state };
      const k = type.replace(/^vi-|-card$/g, "");
      const C = customElements.get(type) as unknown as { getConfigElement(): Promise<Ed> };
      const base = { type: `custom:${type}`, entity: DOM[k] ?? "switch.a", rows: [{ entity: "switch.a" }], elements: { power_button: true }, confirm: { turn_on: "OPRAVDU", turn_off: "OPRAVDU", change: "OPRAVDU" } };
      let has = false;
      for (const layout of [undefined, "compact", "minimal"])
        for (const actions of [undefined, { power: { tap_action: { action: "toggle" } } }]) {
          const el = document.createElement(type) as HTMLElement & { setConfig(c: unknown): void; hass: unknown };
          el.setConfig({ ...base, layout, actions });
          el.hass = hass;
          document.body.appendChild(el);
          await tick();
          const b = el.shadowRoot!.querySelector<HTMLElement>(POWER);
          if (b) {
            has = true;
            calls.length = 0;
            b.click();
            await tick();
            const at = `${type} ${layout ?? "normal"} ${actions ? "vlastní Přepnout" : "výchozí"}`;
            expect.soft([at, el.shadowRoot!.querySelector("dialog.confirm")?.textContent?.includes("OPRAVDU") ?? false, calls]).toEqual([at, true, []]);
          }
          el.remove();
        }
      if (!has) return;
      const ed = await C.getConfigElement();
      ed.hass = hass;
      ed.setConfig(base);
      const box = document.createElement("div");
      render(ed.renderSection("behavior"), box);
      expect.soft([type, "editor", box.innerHTML.includes("OPRAVDU") || [...box.querySelectorAll("input,textarea")].some((i) => (i as HTMLInputElement).value === "OPRAVDU")]).toEqual([type, "editor", true]);
    });
  it("přepínač se opravdu našel (test nesmí projít naprázdno)", async () => {
    const el = document.createElement("vi-template-card") as HTMLElement & { setConfig(c: unknown): void; hass: unknown };
    el.setConfig({ type: "custom:vi-template-card", entity: "switch.a", elements: { power_button: true } });
    el.hass = { states, language: "cs" };
    document.body.appendChild(el);
    await tick();
    expect(el.shadowRoot!.querySelector(POWER)).toBeTruthy();
  });
});
