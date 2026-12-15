// @vitest-environment happy-dom
// Karta Termostat (24. 11. 2026): cíl na ovladači, aktuální teplota, druhý oblouk, − / +,
// předvolby termostatu, režimy a barva podle činnosti.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViThermostatCard, humanMode, pickOrder } from "../src/cards/vi-thermostat-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-thermostat-card") ?? customElements.define("vi-thermostat-card", ViThermostatCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const mk = (call = vi.fn(async () => undefined)) =>
  ({
    language: "cs",
    states: {
      "climate.o": { entity_id: "climate.o", state: "heat", attributes: { friendly_name: "Obývák", min_temp: 7, max_temp: 30, target_temp_step: 0.5, temperature: 22.5, current_temperature: 21.4, hvac_action: "heating", hvac_modes: ["heat", "auto", "off"], preset_modes: ["home", "eco"], preset_mode: "home" } },
      "sensor.v": { entity_id: "sensor.v", state: "64", attributes: {} },
    },
    callService: call,
  }) as unknown as HomeAssistant;

async function mount(cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement("vi-thermostat-card") as ViThermostatCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-thermostat-card", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("Karta Termostat", () => {
  it("cíl, nyní, značka, předvolby termostatu, režimy a barva topení", async () => {
    const el = await mount({ entity: "climate.o" }, mk());
    const r = el.shadowRoot!;
    expect(r.querySelector("[part=state]")!.textContent).toContain("Topí");
    expect(r.querySelector(".dial .cap")!.textContent).toContain("nyní");
    expect(r.querySelector(".dmark")).not.toBeNull();
    expect(r.querySelectorAll(".preset").length).toBe(2);
    expect(r.querySelectorAll(".mode").length).toBe(3);
    expect(r.querySelector(".mode.active")!.getAttribute("data-mode")).toBe("heat");
    expect(r.querySelector(".card")!.getAttribute("style")).toContain("color-heat");
  });

  it("− / + posune cíl o krok, režim a předvolba volají služby", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "climate.o" }, mk(call));
    const r = el.shadowRoot!;
    (r.querySelector(".stp[part=stepper-plus]") as HTMLButtonElement).click();
    expect(call).toHaveBeenCalledWith("climate", "set_temperature", { entity_id: "climate.o", temperature: 23 });
    (r.querySelector('.mode[data-mode="off"]') as HTMLButtonElement).click();
    expect(call).toHaveBeenCalledWith("climate", "set_hvac_mode", { entity_id: "climate.o", hvac_mode: "off" });
  });

  it("druhý oblouk a zjednodušená podoba", async () => {
    let el = await mount({ entity: "climate.o", second: "entity", second_entity: "sensor.v", second_min: 0, second_max: 100 }, mk());
    expect(el.shadowRoot!.querySelector("svg.arc2 .val")).not.toBeNull();
    document.body.innerHTML = "";
    el = await mount({ entity: "climate.o", layout: "compact" }, mk());
    expect(el.shadowRoot!.querySelector(".stv")!.textContent).toContain("22,5");
    expect(el.shadowRoot!.querySelector(".dial")).toBeNull();
  });

  it("rozsah od–do: dva jezdce a text od–do; ventilátor a výkyv", async () => {
    const call = vi.fn(async () => undefined);
    const h = {
      language: "cs",
      states: {
        "climate.k": { entity_id: "climate.k", state: "heat_cool", attributes: { min_temp: 16, max_temp: 30, target_temp_step: 0.5, hvac_modes: ["heat_cool", "off"], fan_modes: ["auto", "low"], fan_mode: "auto", swing_modes: ["off", "both"], swing_mode: "off", target_temp_low: 20, target_temp_high: 24, current_temperature: 22 } },
      },
      callService: call,
    } as unknown as HomeAssistant;
    const el = await mount({ entity: "climate.k" }, h);
    const r = el.shadowRoot!;
    expect(r.querySelectorAll(".dial .knob").length).toBe(2);
    expect(r.querySelector(".dial .num .n")!.textContent).toBe("20–24");
    expect(r.querySelector(".stepper")).toBeNull();
    const fans = r.querySelectorAll(".fanrow .mode");
    expect(fans.length).toBe(4);
    (fans[1] as HTMLButtonElement).click();
    expect(call).toHaveBeenCalledWith("climate", "set_fan_mode", { entity_id: "climate.k", fan_mode: "low" });
  });
});

describe("Tlačítka režimů: pořadí a názvy (24. 11. 2026)", () => {
  it("pořadí podle uživatele, skryté vynechá, neznámé ignoruje; prázdné = vše v pořadí zařízení", () => {
    const all = ["off", "heat", "cool", "auto"];
    expect(pickOrder(all, ["cool", "off", "xxx"])).toEqual(["cool", "off"]);
    expect(pickOrder(all, undefined)).toEqual(all);
    expect(pickOrder(all, [])).toEqual(all);
  });
  it("syrový název bez podtržítek", () => {
    expect(humanMode("auto_low", (_k, f) => f)).toBe("Auto low");
  });
});

describe("Termostat: bloky z porovnání karet (27. 11. 2026)", () => {
  it("stavové štítky s polohou, porucha rozsvítí kartu, tlačítka Za sebou, režimy ze skupin", async () => {
    const call = vi.fn(async () => undefined);
    const h = mk(call) as HomeAssistant & { states: Record<string, unknown> };
    Object.assign(h.states, {
      "binary_sensor.okno": { entity_id: "binary_sensor.okno", state: "on", attributes: {} },
      "sensor.porucha": { entity_id: "sensor.porucha", state: "E3", attributes: {} },
      "input_boolean.dov": { entity_id: "input_boolean.dov", state: "off", attributes: {} },
    });
    const status = [{ kind: "custom", entity: "binary_sensor.okno", name: "Okno" }, { kind: "fault", entity: "sensor.porucha" }];
    const top = await mount({ entity: "climate.o", status }, h);
    const chips = [...top.shadowRoot!.querySelectorAll(".vstat .vchip")].map((x) => x.textContent!.trim());
    expect(chips[0]).toContain("E3");
    expect(chips).toContain("Okno");
    const left = await mount({ entity: "climate.o", status, status_pos: "left" }, h);
    expect(left.shadowRoot!.querySelector(".vstat-row.left .vstat.side")).not.toBeNull();
    const bottom = await mount({ entity: "climate.o", status, status_pos: "bottom" }, h);
    expect(bottom.shadowRoot!.querySelector(".vstat.p-bottom")).not.toBeNull();
    const inline = await mount({ entity: "climate.o", buttons: { width: "inline" } }, h);
    expect(inline.shadowRoot!.querySelector(".modes.inline")).not.toBeNull();
    const mg = await mount({ entity: "climate.o", mode_groups: [{ items: [{ name: "Dovolená", entity: "input_boolean.dov", state: "on" }, { name: "Doma", entity: "input_boolean.dov", state: "off" }] }] }, h);
    expect(mg.shadowRoot!.querySelector(".vmg .mode.active")!.textContent).toContain("Doma");
    (mg.shadowRoot!.querySelectorAll(".vmg .mode")[0] as HTMLElement).click();
    await Promise.resolve();
    expect(call).toHaveBeenCalledWith("homeassistant", "turn_on", { entity_id: "input_boolean.dov" });
    const small = await mount({ entity: "climate.o", layout: "minimal", minimal_size: "s" }, h);
    expect(small.getAttribute("data-msize")).toBe("s");
  });
});
