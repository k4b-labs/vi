// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { cleanConfig, filterEntities, normalize } from "../src/core/entity-filter";
import { ViProbeCardEditor } from "../src/cards/vi-probe-card-editor";
import type { HomeAssistant } from "../src/core/types";

const hass = {
  states: {
    "light.ceiling_lights": { entity_id: "light.ceiling_lights", state: "on", attributes: { friendly_name: "Světla na stropě" } },
    "light.kitchen": { entity_id: "light.kitchen", state: "off", attributes: { friendly_name: "Kuchyň" } },
    "switch.decorative_lights": { entity_id: "switch.decorative_lights", state: "on", attributes: {} },
  },
  entities: {
    "light.kitchen": { area_id: null, device_id: "dev1" },
    "switch.decorative_lights": { area_id: "obyvak" },
  },
  devices: { dev1: { area_id: "kuchyn" } },
  areas: { kuchyn: { name: "Kuchyně" }, obyvak: { name: "Obývák" } },
} as unknown as HomeAssistant;

describe("hledání entit", () => {
  it("najde podle názvu bez diakritiky", () => {
    expect(filterEntities(hass, "svetla").map((o) => o.entityId)).toEqual(["light.ceiling_lights"]);
    expect(normalize("Kuchyň")).toBe("kuchyn");
  });

  it("najde podle ID a víc slov", () => {
    expect(filterEntities(hass, "decorative lights").map((o) => o.entityId)).toEqual(["switch.decorative_lights"]);
  });

  it("najde podle místnosti entity i jejího zařízení", () => {
    expect(filterEntities(hass, "kuch").map((o) => o.entityId)).toEqual(["light.kitchen"]);
    expect(filterEntities(hass, "obyvak").map((o) => [o.entityId, o.area])).toEqual([
      ["switch.decorative_lights", "Obývák"],
    ]);
  });

  it("filtruje domény a řadí podle názvu", () => {
    expect(filterEntities(hass, "", ["light"]).map((o) => o.name)).toEqual(["Kuchyň", "Světla na stropě"]);
  });

  it("bez hass vrátí prázdný seznam", () => {
    expect(filterEntities(undefined, "x")).toEqual([]);
  });
});

describe("čistý YAML", () => {
  it("vynechá prázdné hodnoty", () => {
    expect(cleanConfig({ type: "custom:vi-probe-card", entity: "light.kitchen", name: "", icon: undefined })).toEqual({
      type: "custom:vi-probe-card",
      entity: "light.kitchen",
    });
  });
});

describe("editor zkušební karty", () => {
  it("při změně ikony pošle config-changed s čistou konfigurací", async () => {
    customElements.get("vi-probe-card-editor") ?? customElements.define("vi-probe-card-editor", ViProbeCardEditor);
    const editor = document.createElement("vi-probe-card-editor") as ViProbeCardEditor;
    editor.hass = hass;
    editor.setConfig({ type: "custom:vi-probe-card", entity: "light.kitchen", name: "" });
    document.body.appendChild(editor);
    await editor.updateComplete;

    const events: unknown[] = [];
    editor.addEventListener("config-changed", (e) => events.push((e as CustomEvent).detail.config));
    const picker = editor.shadowRoot?.querySelector("vi-icon-picker");
    picker?.dispatchEvent(new CustomEvent("value-changed", { detail: { value: "mdi:lamp" } }));

    expect(events).toEqual([{ type: "custom:vi-probe-card", entity: "light.kitchen", icon: "mdi:lamp" }]);
  });
});
