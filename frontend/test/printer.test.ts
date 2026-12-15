// @vitest-environment happy-dom
// Karta 3D tiskárna: čidla podle názvů Bambu Lab / OctoPrint / Moonraker, stavy, tlačítka s potvrzením, chyby.
import { describe, expect, it } from "vitest";
import { ViPrinterCard, printerFind, printerPhase } from "../src/cards/vi-printer-card";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-printer-card")) customElements.define("vi-printer-card", ViPrinterCard);

const states: Record<string, unknown> = {};
const entities: Record<string, { device_id: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, dev = "b") => {
  states[id] = { entity_id: id, state, attributes };
  entities[id] = { device_id: dev };
};
const C = { unit_of_measurement: "°C", device_class: "temperature" };
add("sensor.b_print_status", "running");
add("sensor.b_print_progress", "64", { unit_of_measurement: "%" });
add("sensor.b_remaining_time", "102", { unit_of_measurement: "min" });
add("sensor.b_task_name", "vaza.gcode.3mf");
add("sensor.b_nozzle_target_temperature", "220", C);
add("sensor.b_nozzle_temperature", "150", C);
add("sensor.b_bed_temperature", "60", C);
add("sensor.b_total_layer_count", "240");
add("sensor.b_current_layer", "154");
add("image.b_cover_image", "x", { entity_picture: "/m.png" });
for (const b of ["pause", "resume", "stop"]) add(`button.b_${b}`, "unknown");
add("sensor.v_current_print_state", "standby", {}, "v");
add("button.v_emergency_stop", "unknown", {}, "v");
add("button.v_cancel_print", "unknown", {}, "v");
const hass = { language: "cs", states, entities, devices: {}, callService: async () => undefined } as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>) {
  const card = document.createElement("vi-printer-card") as ViPrinterCard;
  card.setConfig({ type: "custom:vi-printer-card", ...config } as never);
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  const text = (card.shadowRoot?.textContent ?? "").replace(/\s+/g, " ");
  return { card, text };
}

describe("3D tiskárna", () => {
  it("najde čidla, cíl odděleně, nouzové zastavení vynechá", () => {
    expect(printerFind(hass, "sensor.b_print_status")).toMatchObject({
      status: "sensor.b_print_status", progress: "sensor.b_print_progress", remaining: "sensor.b_remaining_time", program: "sensor.b_task_name",
      nozzle: "sensor.b_nozzle_temperature", nozzleTarget: "sensor.b_nozzle_target_temperature", bed: "sensor.b_bed_temperature",
      layer: "sensor.b_current_layer", layers: "sensor.b_total_layer_count", image: "image.b_cover_image",
    });
    expect(printerFind(hass, "sensor.v_current_print_state").buttons).toEqual(["button.v_cancel_print"]);
  });
  it("stavy integrací", () => {
    const m = { running: "printing", Printing: "printing", prepare: "preparing", pause: "paused", finish: "done", complete: "done", failed: "error", Operational: "ready", standby: "ready", cancelled: "ready", Offline: "off" };
    for (const [k, v] of Object.entries(m)) expect(printerPhase(k), k).toBe(v);
    expect(printerPhase("unknown")).toBeUndefined();
  });
  it("tisk: název bez přípony, zbývá, teploty s cílem, vrstva, obrázek, Pauza a Stop", async () => {
    const { card, text } = await mount({ entity: "sensor.b_print_status" });
    for (const x of ["Tiskne", "vaza", "1 h 42 min", "150 / 220 °C", "Vrstva z 240", "Pauza", "Stop"]) expect(text).toContain(x);
    expect(text).not.toContain("gcode");
    expect(text).not.toContain("Pokračovat");
    expect(card.shadowRoot?.querySelector(".pr-img img")?.getAttribute("src")).toBe("/m.png");
    card.remove();
  });
  it("zastavení chce potvrzení", () => {
    const c = document.createElement("vi-printer-card") as ViPrinterCard & { defaultPresets(): { entity?: string; confirm?: { change?: string } }[] };
    c.setConfig({ type: "custom:vi-printer-card", entity: "sensor.b_print_status" } as never);
    c.hass = hass;
    expect(c.defaultPresets().find((p) => p.entity === "button.b_stop")?.confirm?.change).toBeTruthy();
  });
  it("klid, chybějící a žádná entita bez výjimky", async () => {
    for (const cfg of [{ entity: "sensor.v_current_print_state" }, { entity: "sensor.nic" }, {}, { entity: "sensor.b_print_status", layout: "minimal" }, { entity: "sensor.b_print_status", auto_find: false }]) {
      const { card, text } = await mount(cfg);
      expect(text.trim()).not.toBe("");
      card.remove();
    }
  });
});
