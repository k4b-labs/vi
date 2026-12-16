// @vitest-environment happy-dom
// Karta Robot (7. 12. 2026): tlačítka podle supported_features, vybrané podle stavu, služby vysavače a sekačky,
// místnosti (výběr a úklid segmentů, vlastní služba), baterie a díly nalezené u zařízení, chyba, podoby,
// nedostupná a chybějící entita.
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ViRobotCard,
  consumableKey,
  consumableLeft,
  robotActive,
  robotBattery,
  robotCommands,
  robotConsumables,
  robotError,
  robotService,
  robotSupports,
  roomsCall,
  roomsPlan,
  loadRobotRooms,
  robotInfo,
  robotSelects,
  robotStation,
  robotMap,
  robotMapShow,
  robotDuration,
  programRooms,
  selectKind,
  stationKind,
} from "../src/cards/vi-robot-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-robot-card") ?? customElements.define("vi-robot-card", ViRobotCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const ALL = 4 | 8 | 16 | 32 | 512 | 1024 | 8192;
const mk = (call = vi.fn(async () => undefined), over: Record<string, { state: string; attributes?: Record<string, unknown> }> = {}) => {
  const states: Record<string, unknown> = {
    "vacuum.r": { entity_id: "vacuum.r", state: "docked", attributes: { friendly_name: "Robík", supported_features: ALL, fan_speed: "balanced", fan_speed_list: ["quiet", "balanced", "turbo"] } },
    "vacuum.uklizi": { entity_id: "vacuum.uklizi", state: "cleaning", attributes: { friendly_name: "Vysavač", supported_features: 4 | 16 | 8192, battery_level: 64 } },
    "vacuum.chyba": { entity_id: "vacuum.chyba", state: "error", attributes: { friendly_name: "Vysavač", supported_features: ALL, error: "main_brush_jammed" } },
    "vacuum.pryc": { entity_id: "vacuum.pryc", state: "unavailable", attributes: {} },
    "lawn_mower.s": { entity_id: "lawn_mower.s", state: "mowing", attributes: { friendly_name: "Sekačka", supported_features: 7 } },
    "sensor.r_bat": { entity_id: "sensor.r_bat", state: "15", attributes: { device_class: "battery", unit_of_measurement: "%" } },
    "sensor.r_main_brush_time_left": { entity_id: "sensor.r_main_brush_time_left", state: "150", attributes: { unit_of_measurement: "h" } },
    "sensor.r_filter_time_left": { entity_id: "sensor.r_filter_time_left", state: "36000", attributes: { unit_of_measurement: "s" } },
    "sensor.r_cleaning_area": { entity_id: "sensor.r_cleaning_area", state: "40", attributes: { unit_of_measurement: "m²" } },
    "button.r_reset_filter": { entity_id: "button.r_reset_filter", state: "unknown", attributes: {} },
    "sensor.r_error": { entity_id: "sensor.r_error", state: "none", attributes: {} },
  };
  for (const [id, v] of Object.entries(over)) states[id] = { entity_id: id, attributes: {}, ...v };
  const entities: Record<string, unknown> = {};
  for (const id of ["vacuum.r", "sensor.r_bat", "sensor.r_main_brush_time_left", "sensor.r_filter_time_left", "sensor.r_cleaning_area", "button.r_reset_filter", "sensor.r_error"])
    entities[id] = { device_id: "d1", translation_key: id === "sensor.r_error" ? "vacuum_error" : undefined };
  return { language: "cs", states, entities, callService: call } as unknown as HomeAssistant;
};

async function mount(cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement("vi-robot-card") as ViRobotCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-robot-card", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

const btns = (el: ViRobotCard) => [...el.shadowRoot!.querySelectorAll(".mode")].map((m) => m.getAttribute("data-mode"));
const text = (el: ViRobotCard) => el.shadowRoot!.textContent ?? "";

describe("Karta Robot", () => {
  it("pomocné funkce", () => {
    expect(robotSupports("vacuum.x", { supported_features: 16 }, "dock")).toBe(true);
    expect(robotSupports("vacuum.x", { supported_features: 16 }, "locate")).toBe(false);
    expect(robotSupports("vacuum.x", { supported_features: 1 }, "start")).toBe(true);
    expect(robotSupports("lawn_mower.x", { supported_features: 5 }, "pause")).toBe(false);
    expect(robotSupports("lawn_mower.x", {}, "stop")).toBe(false);
    expect(robotCommands({ entity: "vacuum.x" }, { supported_features: 8192 | 16 })).toEqual(["start", "dock"]);
    expect(robotCommands({ entity: "vacuum.x", commands: ["dock", "dock", "locate"] }, { supported_features: ALL })).toEqual(["dock", "locate"]);
    expect(robotService("vacuum.x", "dock")).toEqual(["vacuum", "return_to_base"]);
    expect(robotService("lawn_mower.x", "start")).toEqual(["lawn_mower", "start_mowing"]);
    expect(robotActive("returning")).toBe("dock");
    expect(robotActive("idle")).toBeUndefined();
    expect(consumableKey("sensor.s8_side_brush_time_left")).toBe("side_brush");
    expect(consumableLeft({ entity_id: "x", state: "50", attributes: { unit_of_measurement: "%" } } as never)).toBe(0.5);
    expect(consumableLeft({ entity_id: "x", state: "540000", attributes: { unit_of_measurement: "s" } } as never, undefined, "filter")).toBe(1);
  });

  it("místnosti: výchozí app_segment_clean, vlastní služba se zástupci", () => {
    expect(roomsCall("vacuum.r", [16, 17], 1)).toEqual({ domain: "vacuum", service: "send_command", data: { entity_id: "vacuum.r", command: "app_segment_clean", params: [{ segments: [16, 17], repeat: 1 }] } });
    expect(roomsCall("vacuum.r", [3], 2, { action: "dreame_vacuum.vacuum_clean_segment", data: { segments: "{segments}", repeats: "{repeat}" } })).toEqual({
      domain: "dreame_vacuum",
      service: "vacuum_clean_segment",
      data: { entity_id: "vacuum.r", segments: [3], repeats: 2 },
    });
  });

  it("místnosti podle oblastí HA (vacuum.clean_area), jinak segmenty", () => {
    const area = { supported_features: 16384 | 8192 };
    expect(roomsPlan("vacuum.r", [{ area: "obyvak" }, { area: "kuchyne", segment: 3 }], area, 1)).toEqual({ domain: "vacuum", service: "clean_area", data: { entity_id: "vacuum.r", cleaning_area_id: ["obyvak", "kuchyne"] } });
    expect(roomsPlan("vacuum.r", [{ area: "obyvak", segment: 2 }, { segment: 3 }], area, 1)?.service).toBe("send_command");
    expect(roomsPlan("vacuum.r", [{ area: "obyvak" }], { supported_features: 8192 }, 1)).toBeUndefined();
    expect(roomsPlan("vacuum.r", [], area, 1)).toBeUndefined();
  });

  it("baterie, díly a chyba z téhož zařízení", () => {
    const h = mk();
    expect(robotBattery(h, { entity: "vacuum.r" }).value).toBe(15);
    expect(robotBattery(h, { entity: "vacuum.uklizi" }).value).toBe(64);
    const parts = robotConsumables(h, { entity: "vacuum.r" });
    expect(parts.map((p) => p.entity)).toEqual(["sensor.r_main_brush_time_left", "sensor.r_filter_time_left"]);
    expect(parts[1].reset).toBe("button.r_reset_filter");
    expect(robotConsumables(h, { entity: "vacuum.r", consumables: [] })).toEqual([]);
    expect(robotError(h, { entity: "vacuum.r" })).toBe("");
    expect(robotError(h, { entity: "vacuum.chyba" })).toBe("main brush jammed");
  });

  it("tlačítka a stav", async () => {
    const el = await mount({ entity: "vacuum.uklizi" }, mk());
    expect(btns(el)).toEqual(["start", "pause", "dock"]);
    expect(el.shadowRoot!.querySelector('.mode[aria-checked="true"]')?.getAttribute("data-mode")).toBe("start");
    expect(text(el)).toContain("Uklízí · 64 %");
  });

  it("Domů a sekačka volají správnou službu", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "vacuum.r" }, mk(call));
    el.shadowRoot!.querySelector<HTMLButtonElement>('.mode[data-mode="dock"]')!.click();
    await el.updateComplete;
    expect(call).toHaveBeenCalledWith("vacuum", "return_to_base", { entity_id: "vacuum.r" });
    const m = await mount({ entity: "lawn_mower.s" }, mk(call));
    m.shadowRoot!.querySelector<HTMLButtonElement>('.mode[data-mode="pause"]')!.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("lawn_mower", "pause", { entity_id: "lawn_mower.s" });
    expect(text(m)).toContain("Seká");
  });

  it("výběr místností a úklid jen jich", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "vacuum.r", rooms: [{ name: "Obývák", segment: 16 }, { name: "Kuchyň", segment: 17 }] }, mk(call));
    const rooms = el.shadowRoot!.querySelectorAll<HTMLButtonElement>(".rb-rooms .preset");
    expect(rooms.length).toBe(2);
    rooms[1].click();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector('.mode[data-mode="start"]')?.textContent).toContain("(1)");
    el.shadowRoot!.querySelector<HTMLButtonElement>('.mode[data-mode="start"]')!.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("vacuum", "send_command", { entity_id: "vacuum.r", command: "app_segment_clean", params: [{ segments: [17], repeat: 1 }] });
  });

  it("štítky: slabá baterie, opotřebený díl, chyba; díly jen opotřebené", async () => {
    const el = await mount({ entity: "vacuum.r" }, mk());
    expect(text(el)).toContain("Vyměnit: Filtr");
    expect(el.shadowRoot!.querySelectorAll(".cv-member").length).toBe(1);
    expect(el.shadowRoot!.querySelector(".rb-reset")).not.toBeNull();
    const e = await mount({ entity: "vacuum.chyba" }, mk());
    expect(text(e)).toContain("Chyba: Main brush jammed");
    const all = await mount({ entity: "vacuum.r", consumables_show: "all" }, mk());
    expect(all.shadowRoot!.querySelectorAll(".cv-member").length).toBe(2);
  });

  it("místnost s vlastní akcí jde vybrat a spustí ji Uklidit (koment 576)", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "vacuum.r", rooms: [{ name: "Obývák", segment: 16 }, { name: "Ložnice", tap_action: { action: "perform-action", perform_action: "script.loznice" } }] }, mk(call));
    const rooms = el.shadowRoot!.querySelectorAll<HTMLButtonElement>(".rb-rooms .preset");
    rooms[1].click();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelectorAll(".rb-rooms .preset.on").length).toBe(1);
    expect(call).not.toHaveBeenCalled();
    el.shadowRoot!.querySelector<HTMLButtonElement>('.mode[data-mode="start"]')!.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("script", "loznice", expect.anything());
    expect(call).not.toHaveBeenCalledWith("vacuum", "send_command", expect.anything());
  });

  it("místnosti z robota: oblasti z přiřazení, jinak segmenty", async () => {
    const ws = (mapping?: Record<string, string[]>) =>
      vi.fn(async (m: { type: string }) =>
        m.type === "vacuum/get_segments" ? { segments: [{ id: "16", name: "Obývák" }, { id: "kitchen", name: "Kuchyň" }] } : { options: mapping ? { vacuum: { area_mapping: mapping } } : {} },
      );
    const h = mk();
    (h.states["vacuum.r"].attributes as Record<string, unknown>).supported_features = ALL | 16384;
    expect(await loadRobotRooms({ ...h, callWS: ws() } as never, "vacuum.r")).toEqual([{ name: "Obývák", segment: 16 }, { name: "Kuchyň", segment: "kitchen" }]);
    expect(await loadRobotRooms({ ...h, callWS: ws({ obyvak: ["16"], kuchyne: ["kitchen"] }) } as never, "vacuum.r")).toEqual([{ area: "obyvak" }, { area: "kuchyne" }]);
    expect(await loadRobotRooms(h, "lawn_mower.s")).toEqual([]);
  });

  it("velký obrázek místo záhlaví (koment 582)", async () => {
    const el = await mount({ entity: "vacuum.uklizi", layout: "picture" }, mk());
    expect(el.shadowRoot!.querySelector(".rb-pic vi-icon")).not.toBeNull();
    expect(el.shadowRoot!.querySelector(".rb-ptitle")).toBeNull();
    expect(el.shadowRoot!.querySelector(".rb-pstate")?.textContent).toContain("Uklízí");
    expect(btns(el)).toEqual(["start", "pause", "dock"]);
    const named = await mount({ entity: "vacuum.uklizi", layout: "picture", texts: { name: true }, image: "/local/robot.jpg" }, mk());
    expect(named.shadowRoot!.querySelector(".rb-ptitle")?.textContent).toBe("Vysavač");
    expect(named.shadowRoot!.querySelector(".rb-img img")).not.toBeNull();
  });

  it("problém ze zařízení jako štítek", async () => {
    const h = mk(undefined, { "binary_sensor.r_voda": { state: "on", attributes: { device_class: "problem", friendly_name: "Málo vody" } } });
    (h.entities as Record<string, unknown>)["binary_sensor.r_voda"] = { device_id: "d1" };
    const el = await mount({ entity: "vacuum.r" }, h);
    expect(text(el)).toContain("Málo vody");
  });

  it("sací výkon jen na přání", async () => {
    const call = vi.fn(async () => undefined);
    const off = await mount({ entity: "vacuum.r" }, mk(call));
    expect(off.shadowRoot!.querySelector(".rb-fan")).toBeNull();
    const el = await mount({ entity: "vacuum.r", elements: { fan_speed: true } }, mk(call));
    const p = el.shadowRoot!.querySelectorAll<HTMLButtonElement>(".rb-fan .preset");
    expect(p.length).toBe(3);
    p[2].click();
    expect(call).toHaveBeenCalledWith("vacuum", "set_fan_speed", { entity_id: "vacuum.r", fan_speed: "turbo" });
  });

  it("podoby, nedostupná a chybějící entita bez výjimky", async () => {
    const min = await mount({ entity: "vacuum.uklizi", layout: "minimal" }, mk());
    expect(btns(min)).toEqual(["pause"]);
    const cmp = await mount({ entity: "vacuum.r", layout: "compact", rooms: [{ name: "A", segment: 1 }] }, mk());
    expect(cmp.shadowRoot!.querySelector(".rb-rooms")).toBeNull();
    const un = await mount({ entity: "vacuum.pryc" }, mk());
    expect(text(un)).toContain("Nedostupné");
    await mount({ entity: "vacuum.neni" }, mk());
    await mount({}, mk());
  });
  it("návrh 40: entity zařízení (co dělá, výběry, stanice, mapa)", () => {
    const h = mk(undefined, {
      "sensor.r_current_room": { state: "Kuchyň" },
      "sensor.r_cleaning_progress": { state: "40", attributes: { unit_of_measurement: "%" } },
      "select.r_water_volume": { state: "low", attributes: { options: ["low", "high"] } },
      "select.r_cleaning_mode": { state: "sweeping", attributes: { options: ["sweeping", "mopping"] } },
      "button.r_empty_dustbin": { state: "unknown" },
      "button.r_reset_filter2": { state: "unknown" },
      "image.r_map": { state: "x", attributes: { entity_picture: "/m.png" } },
    });
    for (const id of ["sensor.r_current_room", "sensor.r_cleaning_progress", "select.r_water_volume", "select.r_cleaning_mode", "button.r_empty_dustbin", "button.r_reset_filter2", "image.r_map"])
      (h.entities as Record<string, unknown>)[id] = { device_id: "d1" };
    expect(robotInfo(h, { entity: "vacuum.r" })).toEqual({ room: "sensor.r_current_room", area: "sensor.r_cleaning_area", progress: "sensor.r_cleaning_progress" });
    expect(robotInfo(h, { entity: "vacuum.r", info: { room: "sensor.x" } }).room).toBe("sensor.x");
    expect(robotSelects(h, { entity: "vacuum.r" })).toEqual(["select.r_cleaning_mode", "select.r_water_volume"]);
    expect(robotSelects(h, { entity: "vacuum.r", selects: [{ entity: "input_select.a", name: "A" }, "select.b"] })).toEqual(["input_select.a", "select.b"]);
    expect(robotStation(h, { entity: "vacuum.r" })).toEqual(["button.r_empty_dustbin"]);
    expect(selectKind(h, "select.x_mop_mode")).toBe("mop");
    expect(stationKind(h, "button.x_dry_mop")).toBe("dry");
    expect(robotMap(h, { entity: "vacuum.r" })).toBe("image.r_map");
    expect(robotMapShow({})).toBe("chip");
    expect(robotMapShow({ map_entity: "camera.m" })).toBe("card");
    expect(robotMapShow({ map_entity: "camera.m", elements: { map: false } })).toBe("hidden");
    expect(robotDuration({ entity_id: "s", state: "65", attributes: { unit_of_measurement: "min" } } as never)).toBe("1 h 5 min");
    expect(robotDuration({ entity_id: "s", state: "1080", attributes: { unit_of_measurement: "s" } } as never)).toBe("18 min");
    const rooms = [{ name: "Obývák", segment: 16 }, { area: "kuchyne" }, { segment: 18 }];
    expect(programRooms({ rooms: ["obývák", "kuchyne", 18] }, rooms, (r, i) => r.name ?? `M${i}`)).toEqual([0, 1, 2]);
  });

  it("návrh 40: při úklidu místnost, plocha, průběh; v doku stanice", async () => {
    const call = vi.fn(async () => undefined);
    const h = mk(call, {
      "vacuum.r": { state: "cleaning", attributes: { friendly_name: "Robík", supported_features: ALL } },
      "sensor.r_current_room": { state: "Kuchyň" },
      "sensor.r_cleaning_progress": { state: "40", attributes: { unit_of_measurement: "%" } },
      "button.r_empty_dustbin": { state: "unknown", attributes: { friendly_name: "x" } },
    });
    for (const id of ["sensor.r_current_room", "sensor.r_cleaning_progress", "button.r_empty_dustbin"]) (h.entities as Record<string, unknown>)[id] = { device_id: "d1" };
    const el = await mount({ entity: "vacuum.r" }, h);
    expect(text(el)).toContain("Kuchyň");
    expect(text(el)).toContain("40 m²");
    expect(el.shadowRoot!.querySelector(".rb-prog")?.getAttribute("aria-valuenow")).toBe("40");
    expect(el.shadowRoot!.querySelector(".rb-station")).toBeNull();
    const st = h.states as Record<string, { state: string }>;
    el.hass = { ...h, states: { ...st, "vacuum.r": { ...st["vacuum.r"], state: "docked" } } } as HomeAssistant;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".rb-prog")).toBeNull();
    el.shadowRoot!.querySelector<HTMLButtonElement>(".rb-station .preset")!.click();
    expect(call).toHaveBeenCalledWith("button", "press", { entity_id: "button.r_empty_dustbin" });
  });

  it("návrh 40: výběr na kartě a uložený úklid", async () => {
    const call = vi.fn(async () => undefined);
    const h = mk(call, { "input_select.voda": { state: "low", attributes: { options: ["low", "high"], friendly_name: "Voda" } } });
    const el = await mount(
      { entity: "vacuum.r", selects: ["input_select.voda"], rooms: [{ name: "Kuchyň", segment: 17 }], programs: [{ name: "Po obědě", rooms: ["Kuchyň"], fan_speed: "turbo", options: { "input_select.voda": "high" } }] },
      h,
    );
    const sel = el.shadowRoot!.querySelectorAll<HTMLButtonElement>(".rb-fan .preset");
    sel[1].click();
    expect(call).toHaveBeenCalledWith("input_select", "select_option", { entity_id: "input_select.voda", option: "high" });
    call.mockClear();
    el.shadowRoot!.querySelector<HTMLButtonElement>(".rb-progs .preset")!.click();
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("vacuum", "set_fan_speed", { entity_id: "vacuum.r", fan_speed: "turbo" });
    expect(call).toHaveBeenCalledWith("input_select", "select_option", { entity_id: "input_select.voda", option: "high" });
    expect(call).toHaveBeenCalledWith("vacuum", "send_command", { entity_id: "vacuum.r", command: "app_segment_clean", params: [{ segments: [17], repeat: 1 }] });
  });

  it("program s nenalezenou místností nezmění výkon ani volby", async () => {
    const call = vi.fn(async () => undefined);
    const h = mk(call, { "input_select.voda": { state: "low", attributes: { options: ["low", "high"], friendly_name: "Voda" } } });
    const el = await mount(
      { entity: "vacuum.r", selects: ["input_select.voda"], rooms: [{ name: "Kuchyň", segment: 17 }], programs: [{ name: "Stará", rooms: ["Přejmenovaná"], fan_speed: "turbo", options: { "input_select.voda": "high" } }] },
      h,
    );
    el.shadowRoot!.querySelector<HTMLButtonElement>(".rb-progs .preset")!.click();
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    expect(call).not.toHaveBeenCalled();
  });

  it("program s místností bez segmentu nezmění výkon ani volby", async () => {
    const call = vi.fn(async () => undefined);
    const h = mk(call);
    const el = await mount({ entity: "vacuum.r", rooms: [{ name: "Chodba" }], programs: [{ name: "P", rooms: ["Chodba"], fan_speed: "turbo" }] }, h);
    el.shadowRoot!.querySelector<HTMLButtonElement>(".rb-progs .preset")!.click();
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    expect(call).not.toHaveBeenCalled();
  });

  it("návrh 40: místnosti samy z robota", async () => {
    const h = mk();
    (h as unknown as { callWS: unknown }).callWS = async (m: { type: string }) => (m.type === "vacuum/get_segments" ? { segments: [{ id: "16", name: "Obývák" }] } : {});
    const el = await mount({ entity: "vacuum.r" }, h);
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".rb-rooms:not(.rb-station)")?.textContent).toContain("Obývák");
    const none = await mount({ entity: "vacuum.r", rooms: [] }, h);
    await new Promise((r) => setTimeout(r, 0));
    expect(none.shadowRoot!.textContent).not.toContain("Obývák");
  });
});
