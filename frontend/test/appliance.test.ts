// @vitest-environment happy-dom
// Karta Spotřebič („Vi final“ fáze 2.3): čidla zařízení, zbývající čas, stavy programu, zásuvka, chyby.
import { describe, expect, it } from "vitest";
import { ViApplianceCard, applianceFind, applianceKind, phaseKey, remainingSec } from "../src/cards/vi-appliance-card";
import type { HassEntity, HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-appliance-card")) customElements.define("vi-appliance-card", ViApplianceCard);

const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const entities: Record<string, { device_id: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, dev = "w") => {
  states[id] = { entity_id: id, state, attributes };
  entities[id] = { device_id: dev };
};
add("sensor.w_operation_state", "run", { device_class: "enum" });
add("select.w_program", "Bavlna 40");
add("sensor.w_finish_time", new Date(Date.now() + 42 * 60000).toISOString(), { device_class: "timestamp" });
add("sensor.w_program_progress", "64", { unit_of_measurement: "%" });
add("binary_sensor.w_door", "off", { device_class: "door" });
add("button.w_pause", "unknown");
add("sensor.d_state", "finished", {}, "d");
add("binary_sensor.d_door", "on", { device_class: "door" }, "d");
add("switch.plug", "on", {}, "p");
add("sensor.plug_power", "3", { device_class: "power", unit_of_measurement: "W" }, "p");
const hass = { language: "cs", states, entities, devices: {}, callService: async () => undefined } as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>) {
  const card = document.createElement("vi-appliance-card") as ViApplianceCard;
  card.setConfig({ type: "custom:vi-appliance-card", ...config } as never);
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

describe("Spotřebič", () => {
  it("najde čidla u zařízení a druh", () => {
    expect(applianceFind(hass, "sensor.w_operation_state")).toMatchObject({ program: "select.w_program", remaining: "sensor.w_finish_time", progress: "sensor.w_program_progress", door: "binary_sensor.w_door", buttons: ["button.w_pause"] });
    expect(applianceKind("sensor.mycka_stav")).toBe("dishwasher");
    expect(applianceKind("Sušička")).toBe("dryer");
    expect(applianceKind("washer")).toBe("washer");
  });
  it("zbývající čas: konec, minuty, hodiny, H:MM:SS", () => {
    const now = Date.now();
    expect(remainingSec({ state: new Date(now + 600000).toISOString(), attributes: { device_class: "timestamp" } } as unknown as HassEntity, now)).toBe(600);
    expect(remainingSec({ state: "75", attributes: { unit_of_measurement: "min" } } as unknown as HassEntity)).toBe(4500);
    expect(remainingSec({ state: "1.5", attributes: { unit_of_measurement: "h" } } as unknown as HassEntity)).toBe(5400);
    expect(remainingSec({ state: "0:42:00", attributes: {} } as unknown as HassEntity)).toBe(2520);
    expect(remainingSec({ state: "unknown", attributes: {} } as unknown as HassEntity)).toBeUndefined();
  });
  it("stavy programu", () => {
    expect(phaseKey("Finished")).toBe("done");
    expect(phaseKey("rinsing")).toBe("rinsing");
    expect(phaseKey("ready")).toBe("ready");
    expect(phaseKey("BSH.Common.EnumType.OperationState.Run")).toBe("running");
  });
  it("ukáže stav, zbývá, štítky a nikdy nevyhodí výjimku", async () => {
    const w = await mount({ entity: "sensor.w_operation_state", kind: "washer" });
    const t = w.shadowRoot?.textContent ?? "";
    expect(t).toContain("Pere");
    expect(t).toContain("Bavlna 40");
    expect(t).toMatch(/4[12] min/);
    expect(t).toContain("Pauza");
    const d = await mount({ entity: "sensor.d_state" });
    expect(d.shadowRoot?.textContent).toContain("Dveře otevřené");
    expect(d.running()).toBe(false);
    const p = await mount({ entity: "switch.plug" });
    expect(p.running()).toBe(false);
    for (const cfg of [{}, { entity: "sensor.neexistuje" }, { entity: "sensor.w_operation_state", layout: "compact" }, { entity: "sensor.w_operation_state", layout: "minimal" }, { entity: "sensor.w_operation_state", auto_find: false }]) await mount(cfg);
  });
});
it("Home Connect Inactive = připraveno", async () => { const { phaseKey } = await import("../src/cards/vi-appliance-card"); expect(phaseKey("BSH.Common.EnumType.OperationState.Inactive")).toBe("ready"); expect(phaseKey("not_running")).toBe("ready"); expect(phaseKey("BSH.Common.EnumType.OperationState.Run")).toBe("running"); });
