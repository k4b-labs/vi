import { describe, expect, it } from "vitest";
import { ACTION_DOMAINS, actionsFor, confirmKey, confirmKeysFor, defaultsFor, isItemActive, resolveItem, serviceFor, stateText } from "../src/core/entity-actions";
import { confirmText } from "../src/parts/confirm";
import { itemKind } from "../src/editor/action-item-editor";
import type { HassEntity, HomeAssistant } from "../src/core/types";

const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): HassEntity => ({ entity_id, state, attributes });
const hass = {
  states: {
    "light.lampa": st("light.lampa", "on", { friendly_name: "Lampa", brightness: 178 }),
    "scene.vecer": st("scene.vecer", "2026-11-21T20:00:00", { friendly_name: "Večer" }),
    "switch.zasuvka": st("switch.zasuvka", "off", { friendly_name: "Zásuvka", icon: "mdi:power-socket-eu" }),
    "input_number.rychlost": st("input_number.rychlost", "50"),
  },
} as unknown as HomeAssistant;

describe("akce podle typu entity", () => {
  it("výchozí nastavení: světlo zapnout/vypnout s ikonou a animací světla, scéna spustit, číslo hodnota", () => {
    expect(defaultsFor("light.x")).toMatchObject({ action: "toggle", display: "icon", animation: "light" });
    expect(defaultsFor("fan.x")).toMatchObject({ animation: "spin" });
    expect(defaultsFor("scene.x").action).toBe("activate");
    expect(defaultsFor("input_number.x")).toMatchObject({ action: "set_value", display: "value" });
    expect(defaultsFor("neznamy.x").action).toBe("toggle");
  });

  it("stará předvolba (název + hodnota) patří posuvníku", () => {
    const r = resolveItem({ name: "Středně", value: 50 }, hass, "input_number.rychlost");
    expect(r).toMatchObject({ entity: "input_number.rychlost", action: "set_value", display: "value", value: 50 });
    expect(serviceFor(r)).toEqual(["input_number", "set_value", { entity_id: "input_number.rychlost", value: 50 }]);
  });

  it("libovolná entita: název a ikona z entity, uživatel je může přepsat", () => {
    const sw = resolveItem({ entity: "switch.zasuvka" }, hass);
    expect(sw).toMatchObject({ name: "Zásuvka", icon: "mdi:power-socket-eu", action: "toggle", display: "icon" });
    expect(resolveItem({ entity: "switch.zasuvka", icon: "mdi:toggle-switch", name: "Vlastní" }, hass)).toMatchObject({ name: "Vlastní", icon: "mdi:toggle-switch" });
    expect(serviceFor(sw)).toEqual(["switch", "toggle", { entity_id: "switch.zasuvka" }]);
  });

  it("scéna se spustí, skript se pustí, světlo na jas", () => {
    expect(serviceFor(resolveItem({ entity: "scene.vecer" }, hass))).toEqual(["scene", "turn_on", { entity_id: "scene.vecer" }]);
    expect(serviceFor(resolveItem({ entity: "script.x" }, hass))).toEqual(["script", "turn_on", { entity_id: "script.x" }]);
    expect(serviceFor(resolveItem({ entity: "light.lampa", value: 70 }, hass))).toEqual(["light", "turn_on", { entity_id: "light.lampa", brightness_pct: 70 }]);
  });

  it("aktivní: zapnutá entita, hodnota shodná se stavem, scéna nikdy", () => {
    expect(isItemActive(resolveItem({ entity: "light.lampa" }, hass), hass.states["light.lampa"])).toBe(true);
    expect(isItemActive(resolveItem({ entity: "switch.zasuvka" }, hass), hass.states["switch.zasuvka"])).toBe(false);
    expect(isItemActive(resolveItem({ entity: "light.lampa", value: 70 }, hass), hass.states["light.lampa"])).toBe(true);
    expect(isItemActive(resolveItem({ entity: "scene.vecer" }, hass), hass.states["scene.vecer"])).toBe(false);
  });

  it("animace jde vypnout, hlavní ikona se zapíná volbou", () => {
    expect(resolveItem({ entity: "light.lampa", animation: false, main_icon: true }, hass)).toMatchObject({ animation: "none", mainIcon: true });
  });
});

describe("nové typy entit a zobrazení stavu", () => {
  const h = {
    states: {
      "input_select.rezim": st("input_select.rezim", "Klid", { options: ["Klid", "Párty"] }),
      "lock.dvere": st("lock.dvere", "locked"),
      "vacuum.robot": st("vacuum.robot", "docked"),
      "sensor.venku": st("sensor.venku", "21.456", { unit_of_measurement: "°C", friendly_name: "Venku" }),
      "valve.voda": st("valve.voda", "closed"),
    },
  } as unknown as HomeAssistant;

  it("seznam: zvolit možnost, aktivní je vybraná možnost", () => {
    const r = resolveItem({ entity: "input_select.rezim", option: "Párty" }, h);
    expect(r.action).toBe("select_option");
    expect(serviceFor(r)).toEqual(["input_select", "select_option", { entity_id: "input_select.rezim", option: "Párty" }]);
    expect(isItemActive(r, h.states["input_select.rezim"])).toBe(false);
    expect(isItemActive({ ...r, option: "Klid" }, h.states["input_select.rezim"])).toBe(true);
  });

  it("zámek, vysavač, ventil, časovač a počítadlo volají správné služby", () => {
    expect(serviceFor(resolveItem({ entity: "lock.dvere", action: "unlock" }, h))).toEqual(["lock", "unlock", { entity_id: "lock.dvere" }]);
    expect(isItemActive(resolveItem({ entity: "lock.dvere" }, h), h.states["lock.dvere"])).toBe(true);
    expect(serviceFor(resolveItem({ entity: "vacuum.robot", action: "return_home" }, h))).toEqual(["vacuum", "return_to_base", { entity_id: "vacuum.robot" }]);
    expect(serviceFor(resolveItem({ entity: "lawn_mower.x", action: "start" }, h))?.[1]).toBe("start_mowing");
    expect(serviceFor(resolveItem({ entity: "valve.voda", action: "turn_on" }, h))).toEqual(["valve", "open_valve", { entity_id: "valve.voda" }]);
    expect(serviceFor(resolveItem({ entity: "valve.voda", value: 40 }, h))).toEqual(["valve", "set_valve_position", { entity_id: "valve.voda", position: 40 }]);
    expect(serviceFor(resolveItem({ entity: "timer.t", action: "reset" }, h))?.slice(0, 2)).toEqual(["timer", "cancel"]);
    expect(serviceFor(resolveItem({ entity: "counter.c" }, h))?.slice(0, 2)).toEqual(["counter", "increment"]);
  });

  it("senzor: zobrazí stav s jednotkou, klepnutí otevře podrobnosti (bez služby)", () => {
    const r = resolveItem({ entity: "sensor.venku" }, h);
    expect(r).toMatchObject({ display: "state", action: "more_info", name: "Venku" });
    expect(serviceFor(r)).toBeUndefined();
    expect(stateText(h.states["sensor.venku"], h, 1)).toMatch(/^21[.,]5 °C$/);
    expect(actionsFor("light.x")).toContain("more_info");
    expect(ACTION_DOMAINS).not.toContain("sensor");
  });

  it("předvolba se stavem jde i u ovládací entity", () => {
    const r = resolveItem({ entity: "lock.dvere", display: "state" }, h);
    expect(r.action).toBe("more_info");
  });
});

describe("typ předvolby v editoru", () => {
  it("posuvník, entita, nebo stav", () => {
    expect(itemKind({ name: "A", value: 10 }, "input_number.x")).toBe("slider");
    expect(itemKind({ entity: "input_number.x", value: 10 }, "input_number.x")).toBe("slider");
    expect(itemKind({ entity: "light.l" }, "input_number.x")).toBe("entity");
    expect(itemKind({ name: "A" })).toBe("entity");
    expect(itemKind({ entity: "sensor.t", display: "state" }, "input_number.x")).toBe("state");
  });
});

describe("typ předvolby zapsaný editorem", () => {
  it("Ovládat entitu zůstane vybraný i bez entity", () => {
    expect(itemKind({ type: "entity", name: "A" }, "input_number.x")).toBe("entity");
    expect(itemKind({ type: "dial", value: 30 }, "input_number.s", "input_number.d")).toBe("dial");
    expect(itemKind({ entity: "input_number.d", value: 30 }, "input_number.s", "input_number.d")).toBe("dial");
  });

  it("stav s ikonou: ikona před názvem, název jen když je vyplněný", () => {
    const h = { states: { "sensor.t": st("sensor.t", "5", { friendly_name: "Venku", unit_of_measurement: "°C" }) } } as unknown as HomeAssistant;
    expect(resolveItem({ type: "state", entity: "sensor.t", icon: "mdi:thermometer" }, h)).toMatchObject({ leadIcon: "mdi:thermometer", name: "", display: "state" });
    expect(resolveItem({ type: "state", entity: "sensor.t", icon: "mdi:thermometer", name: "Venku" }, h).name).toBe("Venku");
    expect(resolveItem({ type: "state", entity: "sensor.t" }, h)).toMatchObject({ leadIcon: undefined, name: "Venku" });
  });
});

describe("potvrzení u předvoleb", () => {
  it("přepnutí potvrzuje podle stavu, jiné akce jako změnu", () => {
    expect(confirmKey("toggle", st("switch.a", "on"))).toBe("turn_off");
    expect(confirmKey("toggle", st("switch.a", "off"))).toBe("turn_on");
    expect(confirmKey("activate", undefined)).toBe("change");
    expect(confirmKey("more_info", undefined)).toBeUndefined();
    expect(confirmKeysFor("toggle")).toEqual(["turn_on", "turn_off"]);
    expect(confirmKeysFor("turn_off")).toEqual(["turn_off"]);
    expect(confirmKeysFor("set_value")).toEqual(["change"]);
  });

  it("text potvrzení změny s proměnnými", () => {
    const d = { turn_on: "Zapnout {name}?", turn_off: "Vypnout {name}?", change: "Opravdu {action}: {name}?" };
    expect(confirmText({ change: true }, "change", d, { name: "Večer", action: "spustit" })).toBe("Opravdu spustit: Večer?");
    expect(confirmText({ change: "Pustit {name}?" }, "change", d, { name: "Večer", action: "x" })).toBe("Pustit Večer?");
    expect(confirmText({ turn_on: true }, "turn_off", d, { name: "A" })).toBeUndefined();
  });
});

describe("předvolba hodnoty posuvníku a ovladače (22. 11. 2026)", () => {
  const hass = {
    states: {
      "light.lampa": { entity_id: "light.lampa", state: "on", attributes: {} },
      "media_player.tv": { entity_id: "media_player.tv", state: "on", attributes: {} },
    },
  } as never;
  it("u světla i přehrávače nastaví hodnotu (ne přepnutí) a ukáže číslo", () => {
    const d = resolveItem({ type: "dial", entity: "input_number.stara", value: 40 }, hass, "light.lampa");
    expect(d).toMatchObject({ action: "set_value", entity: "light.lampa", value: 40, display: "value" });
    const s = resolveItem({ type: "slider", value: 30 }, hass, "media_player.tv");
    expect(s).toMatchObject({ action: "set_value", entity: "media_player.tv", display: "value" });
  });
});
