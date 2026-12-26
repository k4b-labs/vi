import { rowLayout } from "../src/parts/presets";
import { render, type TemplateResult } from "lit";
import { renderActionItemEditor } from "../src/editor/action-item-editor";
// @vitest-environment happy-dom
// Karta Domácí baterie: čidla zařízení, směr a odhad času, režimy jako předvolby, články, nikdy výjimka.
import { resolveItem } from "../src/core/entity-actions";
import { describe, expect, it } from "vitest";
import { ViStorageCard, modeKey, storageFind, storageMinutes, storagePhase } from "../src/cards/vi-storage-card";
import { ViStorageCardEditor } from "../src/cards/vi-storage-card-editor";
import { guessCharge } from "../src/parts/manual-charge";
import type { ActionItem } from "../src/core/entity-actions";
import { attributeOptions } from "../src/editor/attributes";
import { renderValueItemEditor } from "../src/editor/value-item-editor";
import { fitValue } from "../src/parts/values-center";
import { renderValues } from "../src/parts/values";
import type { ValueItem } from "../src/core/value-items";
import { findLastFull } from "../src/core/last-full";
import { cellStats } from "../src/parts/cells";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-storage-card")) customElements.define("vi-storage-card", ViStorageCard);
if (!customElements.get("vi-storage-card-editor")) customElements.define("vi-storage-card-editor", ViStorageCardEditor);

const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const entities: Record<string, { device_id: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => {
  states[id] = { entity_id: id, state, attributes };
  entities[id] = { device_id: "b" };
};
add("sensor.inv_battery_soc", "60", { device_class: "battery", unit_of_measurement: "%" });
add("sensor.inv_pv_power", "3000", { device_class: "power", unit_of_measurement: "W" });
add("sensor.inv_battery_power", "-2000", { device_class: "power", unit_of_measurement: "W" });
add("sensor.inv_battery_charge_today", "5", { device_class: "energy", unit_of_measurement: "kWh" });
add("sensor.inv_battery_discharge_today", "2", { device_class: "energy", unit_of_measurement: "kWh" });
add("select.inv_work_mode", "self_use", { options: ["Self Use Mode", "Force Charge", "backup"] });
add("number.inv_charge_target_soc", "90", { unit_of_measurement: "%", min: 10, max: 100, step: 5 });
add("number.inv_reserve_soc", "20", { unit_of_measurement: "%", min: 0, max: 80, step: 5 });
add("binary_sensor.inv_balancing", "on");
add("sensor.inv_cell_voltage_2", "3.300", { device_class: "voltage", unit_of_measurement: "V" });
add("sensor.inv_cell_voltage_1", "3.280", { device_class: "voltage", unit_of_measurement: "V" });
add("sensor.inv_cell_voltage_delta", "0.020", { device_class: "voltage", unit_of_measurement: "V" });
const calls: unknown[][] = [];
const hass = { language: "cs", states, entities, devices: {}, callService: async (...a: unknown[]) => void calls.push(a), callWS: async () => ({}) } as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>) {
  const card = document.createElement("vi-storage-card") as ViStorageCard;
  card.setConfig({ type: "custom:vi-storage-card", ...config } as never);
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

describe("Domácí baterie", () => {
  it("najde čidla zařízení (výkon baterie, ne FV; články seřazené, bez delta)", () => {
    const f = storageFind(hass, "sensor.inv_battery_soc");
    expect(f).toMatchObject({ power: "sensor.inv_battery_power", charge_today: "sensor.inv_battery_charge_today", discharge_today: "sensor.inv_battery_discharge_today", mode: "select.inv_work_mode", target: "number.inv_charge_target_soc", reserve: "number.inv_reserve_soc", balancing: "binary_sensor.inv_balancing" });
    expect(f.cells).toEqual(["sensor.inv_cell_voltage_1", "sensor.inv_cell_voltage_2"]);
  });
  it("směr, otočení znaménka, odhad času a články", () => {
    expect(storagePhase(2000)).toBe("charging");
    expect(storagePhase(2000, true)).toBe("discharging");
    expect(storagePhase(5)).toBe("idle");
    expect(storageMinutes({ soc: 60, watts: -2000, capacityKwh: 10, reserve: 20, phase: "discharging" })).toBe(120);
    expect(storageMinutes({ soc: 60, watts: 2000, capacityKwh: 10, target: 90, phase: "charging" })).toBe(90);
    expect(modeKey("Self Use Mode")).toBe("self_use");
    expect(cellStats([{ entity: "a", v: 3.28 }, { entity: "b", v: 3.3 }])).toMatchObject({ delta: 20, minI: 0, maxI: 1 });
  });
  it("ukáže stav, režimy a články; předvolba přepne režim; nikdy nevyhodí výjimku", async () => {
    const card = await mount({ entity: "sensor.inv_battery_soc", capacity: 10 });
    const t = card.shadowRoot?.textContent ?? "";
    expect(t).toContain("Vybíjí");
    expect(t).toContain("Vlastní spotřeba");
    expect(t).toContain("Nabít ze sítě");
    expect(t).toContain("Δ 20 mV");
    expect(t).toContain("Vybito za 2 h");
    for (const cfg of [{}, { entity: "sensor.neexistuje" }, { entity: "sensor.inv_battery_soc", layout: "compact" }, { entity: "sensor.inv_battery_soc", layout: "minimal" }, { entity: "sensor.inv_battery_soc", auto_find: false }, { entity: "sensor.inv_battery_soc", cells: ["sensor.chybi"], capacity: "sensor.chybi", graph_source: "power" }]) await mount(cfg);
  });
});

describe("Domácí baterie – komenty O202–O210", () => {
  const solax: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
  const reg: Record<string, { device_id: string }> = {};
  const put = (id: string, state: string, attributes: Record<string, unknown> = {}) => {
    solax[id] = { entity_id: id, state, attributes };
    reg[id] = { device_id: "s" };
  };
  put("sensor.solax_battery_capacity", "70", { device_class: "battery", unit_of_measurement: "%" });
  put("sensor.solax_battery_power", "500", { device_class: "power", unit_of_measurement: "W" });
  put("switch.garaz_solax_inverter_phase_power_balance_x3", "on");
  put("number.solax_backup_nightcharge_upper_soc", "50", { unit_of_measurement: "%" });
  put("number.solax_battery_charge_upper_soc", "100", { unit_of_measurement: "%" });
  put("select.solax_charger_use_mode", "Self Use Mode", { options: ["Self Use Mode", "Feedin Priority", "Back Up Mode", "Manual Mode"] });
  put("select.solax_manual_mode_select", "Stop Charge and Discharge", { options: ["Stop Charge and Discharge", "Force Charge", "Force Discharge"] });
  const ws: Record<string, unknown>[] = [];
  const service: unknown[][] = [];
  let push: ((m: unknown) => void) | undefined;
  const h = {
    language: "cs",
    states: solax,
    entities: reg,
    devices: {},
    callService: async (...a: unknown[]) => void service.push(a),
    callWS: async (m: Record<string, unknown>) => (ws.push(m), {}),
    connection: { subscribeMessage: async (cb: (m: unknown) => void) => ((push = cb), async () => undefined) },
  } as unknown as HomeAssistant;
  const base = { entity: "sensor.solax_battery_capacity", mode_entity: "select.solax_charger_use_mode" };
  const manual = guessCharge(h, "select.solax_charger_use_mode", Object.keys(solax));
  const make = async (config: Record<string, unknown>) => {
    const card = document.createElement("vi-storage-card") as ViStorageCard;
    card.setConfig({ type: "custom:vi-storage-card", ...base, ...config } as never);
    card.hass = h;
    document.body.appendChild(card);
    await card.updateComplete;
    return card;
  };
  const edit = async (config: Record<string, unknown>) => {
    const ed = document.createElement("vi-storage-card-editor") as ViStorageCardEditor;
    ed.setConfig({ type: "custom:vi-storage-card", ...base, ...config } as never);
    ed.hass = h;
    return ed as unknown as { presetItems(): ActionItem[]; valueItems(): ValueItem[]; setValues(l: ValueItem[]): void; config: Record<string, unknown> };
  };

  it("vyrovnání fází není vyvažování článků; noční limit není „nabít do“", () => {
    const f = storageFind(h, base.entity);
    expect(f.balancing).toBeUndefined();
    expect(f.target).toBe("number.solax_battery_charge_upper_soc");
  });
  it("návrh kroků podle střídače", () => {
    expect(manual).toEqual({
      start: [{ entity: "select.solax_charger_use_mode", value: "Manual Mode" }, { entity: "select.solax_manual_mode_select", value: "Force Charge" }],
      stop: [{ entity: "select.solax_manual_mode_select", value: "Stop Charge and Discharge" }, { entity: "select.solax_charger_use_mode", value: "Self Use Mode" }],
    });
  });
  it("tlačítko spustí hlídané nabíjení, posuvník se ukáže až potom a mění jen cíl ve Vi", async () => {
    const card = await make({ manual_charge: { ...manual, target: 60 } });
    const text = () => card.shadowRoot?.textContent ?? "";
    const buttons = [...card.shadowRoot!.querySelectorAll<HTMLButtonElement>(".preset")];
    const b = buttons.find((x) => x.textContent?.includes("Ruční nabíjení"))!;
    expect(buttons.filter((x) => x.textContent?.includes("Ruční"))).toHaveLength(1);
    b.click();
    await new Promise((r) => setTimeout(r));
    // Cíl 60 % je pod současnými 70 %: nabíjí do plna.
    expect(ws.at(-1)).toMatchObject({ type: "vi/charge/start", entity: base.entity, target: 100, delay: 5, ...manual });
    expect(service).toEqual([]);
    // Limit střídače nalezený automaticky se vedle ručního nabíjení neukáže.
    expect(card.shadowRoot!.querySelectorAll(".slider")).toHaveLength(0);
    push?.({ active: true, phase: "running", target: 85 });
    await card.updateComplete;
    expect(card.shadowRoot!.querySelectorAll(".slider")).toHaveLength(1);
    expect(text()).toContain("cíl 85 %");
    [...card.shadowRoot!.querySelectorAll<HTMLButtonElement>(".preset")].find((x) => x.textContent?.includes("Ruční nabíjení"))!.click();
    await new Promise((r) => setTimeout(r));
    expect(ws.at(-1)).toMatchObject({ type: "vi/charge/stop" });
    expect(service).toEqual([]);
  });
  it("bez nastavení ručního nabíjení přepne režim jako dosud; v editoru nabíjení nespustí", async () => {
    const card = await make({});
    [...card.shadowRoot!.querySelectorAll<HTMLButtonElement>(".preset")].find((x) => x.textContent?.includes("Ručně"))!.click();
    await new Promise((r) => setTimeout(r));
    expect(service.at(-1)?.[1]).toBe("select_option");
    const n = ws.length;
    const ed = await make({ manual_charge: manual });
    ed.setAttribute("data-in-editor", "");
    [...ed.shadowRoot!.querySelectorAll<HTMLButtonElement>(".preset")].find((x) => x.textContent?.includes("Ruční nabíjení"))!.click();
    await new Promise((r) => setTimeout(r));
    expect(ws.length).toBe(n);
  });
  it("bloky: vlastní panely, pořadí a písma se nepletou s hlavním seznamem", async () => {
    const card = await make({
      blocks: [
        { id: "b1", kind: "values", items: [{ entity: "sensor.solax_battery_power", name: "Výkon 2", fonts: { name: { size: 20 } } }] },
        { id: "b2", kind: "presets", items: [{ entity: "switch.garaz_solax_inverter_phase_power_balance_x3", action: "toggle", name: "Fáze" }] },
      ],
      order: ["block:b2", "charge", "block:b1"],
    });
    const r = card.shadowRoot!;
    expect(r.querySelectorAll('.vals .val[data-v="b1-0"]')).toHaveLength(1);
    expect(r.querySelectorAll('.presets .preset[data-i="b2-0"]')).toHaveLength(1);
    expect(r.querySelectorAll('.presets .preset[data-i="0"]')).toHaveLength(1);
    const t = r.textContent ?? "";
    expect(t.indexOf("Fáze")).toBeLessThan(t.indexOf("Výkon 2"));
    for (const blocks of [null, "x", [null, {}, { id: "a", kind: "presets" }, { id: "b", kind: "values", items: [null, {}] }]]) await make({ blocks });
  });
  it("editor ukazuje skutečné předvolby a hodnoty karty; první úprava zapíše celý seznam", async () => {
    const ed = await edit({});
    expect(ed.presetItems().map((x) => x.option)).toEqual(["Self Use Mode", "Feedin Priority", "Back Up Mode", "Manual Mode"]);
    const v = ed.valueItems();
    expect(v.map((x) => x.entity)).toEqual(["sensor.solax_battery_power"]);
    ed.setValues([]);
    expect(ed.config.values_auto).toBe(false);
    expect(ed.valueItems()).toEqual([]);
    expect((await make({ values_auto: false })).shadowRoot!.querySelector(".vals")).toBeNull();
  });
  it("editor: sekce Předvolby a Hodnoty z bloků, celý blok jde vypnout (O217–O220)", async () => {
    const ed = await edit({ blocks: [{ id: "b1", kind: "values", items: [{ entity: "sensor.solax_battery_power" }] }, { id: "b2", kind: "presets", items: [{ entity: "switch.x" }] }] });
    const box = document.createElement("div");
    render((ed as unknown as { blocksBlock(): TemplateResult }).blocksBlock(), box);
    expect([...box.querySelectorAll(".group-title")].map((x) => x.textContent)).toEqual(["Předvolby", "Hodnoty"]);
    expect([...box.querySelectorAll("details.subsec > summary > span")].map((x) => x.textContent).filter((x) => /\d$/.test(x ?? ""))).toEqual(["Předvolby 1", "Předvolby 2", "Hodnoty 1", "Hodnoty 2"]);
    const card = await make({ blocks: [{ id: "b1", kind: "values", show: false, items: [{ entity: "sensor.solax_battery_power" }] }] });
    expect(card.shadowRoot!.querySelector('[data-v^="b1-"]')).toBeNull();
    const wide = await make({ values_width: "fixed" });
    expect(wide.shadowRoot!.querySelector(".vals.w-fixed")).not.toBeNull();
  });
  it("Ovládat entitu → Zobrazit stav → Ovládat entitu: entita i akce zůstanou (O216)", () => {
    let item: ActionItem = { entity: "input_boolean.zima", action: "turn_on", name: "Zima" };
    const click = (label: string) => {
      const box = document.createElement("div");
      render(renderActionItemEditor({ t: (k: string) => k, item, onChange: (x: ActionItem) => (item = x), onBack: () => undefined } as never), box);
      [...box.querySelectorAll("button")].find((b) => b.textContent?.trim() === label)!.click();
    };
    click("editor.item_kind_state");
    expect(item).toMatchObject({ type: "state", entity: "input_boolean.zima" });
    click("editor.item_kind_entity");
    expect(item).toMatchObject({ type: "entity", entity: "input_boolean.zima", action: "turn_on", name: "Zima" });
    expect(item.display).toBeUndefined();
  });
  it("editor: vypnutí předvoleb nechá jejich seznam, přetažení do jiného bloku (O225, O226)", async () => {
    const a = { entity: "switch.a", name: "A" };
    const b = { entity: "switch.b", name: "B" };
    const c = { entity: "switch.c", name: "C" };
    const ed = (await edit({ presets: [a, b], blocks: [{ id: "b1", kind: "presets", items: [c] }, { id: "b2", kind: "values", items: [] }] })) as unknown as {
      config: { presets?: unknown; elements?: Record<string, unknown>; blocks: { items: unknown[] }[] };
      showPresets(on: boolean): void;
      transfer(e: unknown): void;
    };
    ed.showPresets(false);
    expect(ed.config.presets).toEqual([a, b]);
    expect(ed.config.elements?.presets).toBe(false);
    ed.showPresets(true);
    expect(ed.config.presets).toEqual([a, b]);
    expect(ed.config.elements?.presets).toBeUndefined();
    ed.transfer({ detail: { from: 0, to: 1, source: "presets:", target: "presets:b1" } });
    expect(ed.config.presets).toEqual([b]);
    expect(ed.config.blocks[0].items).toEqual([c, a]);
    ed.transfer({ detail: { from: 0, to: 0, source: "presets:b1", target: "presets:" } });
    expect(ed.config.presets).toEqual([c, b]);
    ed.transfer({ detail: { from: 0, to: 0, source: "presets:", target: "values:b2" } });
    expect(ed.config.blocks[1].items).toEqual([]);
  });
  it("vlastní rozložení řad, graf s osami a ikona podle nabití (O229–O231)", async () => {
    const n = (rows: string | number[], count: number) => rowLayout(rows, count).map((x) => x.n);
    expect(n("1, 3, 2", 6)).toEqual([1, 3, 3, 3, 2, 2]);
    expect(n("1,2,1", 6)).toEqual([1, 2, 2, 1, 1, 1]);
    expect(n([1, 3], 6)).toEqual([1, 3, 3, 3, 2, 2]);
    expect(n("", 2)).toEqual([1, 1]);
    expect(n("0, x, 99", 3)).toEqual([3, 3, 3]);
    const card = await make({ presets_width: "custom", presets_layout: "inline", presets_rows: "1, 3", values_width: "custom", mini_graph: { y_axis: "grid", x_axis: "time", color: "#ff0000" } });
    const r = card.shadowRoot!;
    expect(r.querySelector(".presets.w-custom")).not.toBeNull();
    expect(r.querySelector(".vals.w-custom")).not.toBeNull();
    expect(r.querySelector(".mgraph.own.has-x .xaxis")).not.toBeNull();
    expect(card.style.getPropertyValue("--_soc")).not.toBe("");
    const plain = await make({});
    expect(plain.shadowRoot!.querySelector(".mgraph.own")).toBeNull();
    const only = await make({ mini_graph: { hours: 6 } });
    expect(only.shadowRoot!.querySelector(".mgraph.own")).toBeNull();
  });
  it("předvolba má jiný název a ikonu při vypnutí (O232)", async () => {
    const it0: ActionItem = { entity: "input_boolean.zima", action: "toggle", name: "Zimní režim", name_off: "Letní režim", icon: "mdi:snowflake", icon_off: "mdi:weather-sunny" };
    const hass = (state: string) => ({ states: { "input_boolean.zima": { entity_id: "input_boolean.zima", state, attributes: {} } } }) as never;
    expect(resolveItem(it0, hass("on"))).toMatchObject({ name: "Zimní režim", icon: "mdi:snowflake" });
    expect(resolveItem(it0, hass("off"))).toMatchObject({ name: "Letní režim", icon: "mdi:weather-sunny", action: "toggle" });
    expect(resolveItem({ ...it0, name_off: undefined }, hass("off")).name).toBe("Zimní režim");
    expect(resolveItem(it0, undefined).name).toBe("Zimní režim");
  });
  it("ikona při nabíjení zůstane kreslená, i když ji má i předvolba (O234)", async () => {
    const card = await mount({ entity: "sensor.inv_battery_soc", power_entity: "sensor.inv_pv_power", presets: [{ entity: "select.inv_work_mode", action: "select_option", option: "backup", icon: "mdi:battery-charging" }] });
    expect((card.shadowRoot!.querySelector(".tile-icon") as unknown as { icon: string }).icon).toBe("vi:battery");
    card.remove();
  });
  it("naposledy plná ze statistik a přepínače v prvním bloku (O237–O240)", async () => {
    const H = 3600_000;
    const now = Date.parse("2026-12-24T14:20:00Z");
    const day = Date.parse("2026-11-30T00:00:00Z");
    const asked: string[] = [];
    const h = { ...(hass as object), callWS: async (m: { period: string; statistic_ids: string[] }) => {
      asked.push(m.period);
      return { [m.statistic_ids[0]]: m.period === "day" ? [{ start: day, max: 100 }, { start: day + 14 * 24 * H, max: 33 }] : [{ start: day + 18 * H, max: 100 }, { start: day + 19 * H, max: 97 }] };
    } } as never;
    expect(await findLastFull(h, "sensor.full_a", now)).toBe(day + 19 * H);
    expect(asked).toEqual(["day", "hour"]);
    expect(await findLastFull({ callWS: async () => ({}) } as never, "sensor.full_b", now)).toBeUndefined();
    const card = await mount({ entity: "sensor.inv_battery_soc", presets: [{ entity: "binary_sensor.inv_balancing", action: "toggle", name: "Zima", icon: "mdi:snowflake" }] });
    const p = card.shadowRoot!.querySelector(".presets")!;
    expect(p.classList.contains("onbg")).toBe(true);
    expect(p.querySelector(".preset")!.className).toMatch(/on\s+plain/);
    card.remove();
  });
  it("hodnota v editoru: ikona přímo u položky a jen čitelné atributy (O241, O242)", async () => {
    const h = { language: "cs", states: { "sensor.b": { entity_id: "sensor.b", state: "13", attributes: { friendly_name: "B", device_class: "battery", ed_mapping_present: false, options: ["a"], cycles: 12 } } }, formatEntityAttributeName: (_: unknown, a: string) => a.toUpperCase() } as never;
    expect(attributeOptions(h, "sensor.b")).toEqual([{ value: "cycles", label: "CYCLES" }]);
    expect(attributeOptions(h, "sensor.b", "ed_mapping_present").map((x) => x.value)).toEqual(["ed_mapping_present", "cycles"]);
    expect(attributeOptions(undefined, "sensor.b")).toEqual([]);
    const got: ValueItem[] = [];
    const draw = (item: ValueItem) => {
      const box = document.createElement("div");
      render(renderValueItemEditor({ hass: h, t: (k) => k, item, cardEntity: "sensor.b", full: true, block: true, onChange: (v) => got.push(v), onBack: () => undefined }), box);
      return box.innerHTML;
    };
    const html = draw({ attribute: "last_full" });
    expect([html.includes("<vi-icon-picker"), html.includes("editor.icon_none"), html.includes("editor.value_where"), html.includes("ed_mapping")]).toEqual([true, true, false, false]);
    expect(draw({ attribute: "last_full", hide_icon: true })).not.toContain("<vi-icon-picker");
  });
  it("vlastní řady na úzké kartě: nejdřív menší okraj, pak menší číslo; bez ikon text na střed (O244)", () => {
    expect(fitValue(100, 0, 50, 12)).toEqual({ pad: 12, font: 1 });
    expect(fitValue(60, 0, 50, 12)).toEqual({ pad: 5, font: 1 });
    expect(fitValue(46, 0, 55, 12)).toEqual({ pad: 1, font: 0.8 });
    expect(fitValue(20, 0, 55, 12)).toEqual({ pad: 1, font: 0.72 });
    const cls = (icon: string | undefined, rows?: string) => {
      const box = document.createElement("div");
      render(renderValues([1, 2, 3].map((n) => ({ name: `n${n}`, text: "1", icon })), "x", false, false, false, "", rows), box);
      const v = box.querySelector<HTMLElement>(".vals")!;
      return [v.classList.contains("mid"), v.dataset.rows];
    };
    expect([cls(undefined, "2, 1"), cls("mdi:flash", "2, 1"), cls(undefined, "1"), cls(undefined)]).toEqual([[true, "2,2,1"], [false, "2,2,1"], [false, "1,1,1"], [false, undefined]]);
  });
});
