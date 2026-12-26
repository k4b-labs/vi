// @vitest-environment happy-dom
// Komenty O316–O324 (25. 12. 2026): hodnoty pod pruhem grafu, tlačítko podle stavu, osoby v řadách, stav na tlačítkách.
import { describe, expect, it, vi } from "vitest";
import "../src/index";
import { resolveItem } from "../src/core/entity-actions";

type El = HTMLElement & { hass: unknown; setConfig(c: unknown): void; updateComplete: Promise<unknown> };
const S = (states: Record<string, unknown>, callService = vi.fn(async () => undefined)) =>
  ({ language: "cs", callService, states: Object.fromEntries(Object.entries(states).map(([id, x]) => [id, { entity_id: id, attributes: {}, ...(typeof x === "string" ? { state: x } : (x as object)) }])) }) as never;
const mount = async (config: Record<string, unknown>, hass: unknown) => {
  const el = document.createElement(String(config.type).replace("custom:", "")) as El;
  el.setConfig(config);
  el.hass = hass;
  document.body.append(el);
  await el.updateComplete;
  return el;
};

describe("tlačítko podle stavu jiné entity (O317)", () => {
  const item = { name: "Vypnout", name_off: "Zapnout", entity: "script.vypnout", action: "run" as const, state_entity: "binary_sensor.server", confirm: { change: "Vypnout?" } };
  const states = (s: string) => ({ "binary_sensor.server": s, "script.vypnout": "off", "script.zapnout": "off", "switch.zasuvka": "on" });
  it("zapnuto: svítí a spouští vypnutí", () => {
    expect(resolveItem(item, S(states("on")))).toMatchObject({ name: "Vypnout", entity: "script.vypnout", lit: true });
  });
  it("vypnuto bez entity_off: nesvítí a nikdy nespustí vypnutí", async () => {
    expect(resolveItem(item, S(states("off")))).toMatchObject({ name: "Zapnout", lit: false, blocked: true });
    const call = vi.fn(async () => undefined);
    const el = await mount({ type: "custom:vi-mode-card", entity: "binary_sensor.server", presets_layout: "inline", presets: [{ ...item, confirm: undefined }] }, S(states("off"), call));
    const b = el.shadowRoot!.querySelector<HTMLButtonElement>(".preset")!;
    expect([b.textContent!.trim(), b.disabled, b.classList.contains("on")]).toEqual(["Zapnout", true, false]);
    b.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).not.toHaveBeenCalled();
  });
  it("vypnuto s entity_off: jiná akce i potvrzení; vypínač se vždy zapne, nepřepne", () => {
    expect(resolveItem({ ...item, entity_off: "script.zapnout", confirm_off: { change: "Zapnout?" } }, S(states("off")))).toMatchObject({ entity: "script.zapnout", action: "run", confirm: { change: "Zapnout?" }, lit: false });
    expect(resolveItem({ ...item, tap_action: { action: "none" }, entity_off: "switch.zasuvka" }, S(states("off")))).toMatchObject({ action: "turn_on", confirm: undefined, tap: undefined });
  });
  it("neznámý stav nic nespustí", () => {
    for (const s of ["unknown", "unavailable"]) expect(resolveItem({ ...item, entity_off: "script.zapnout" }, S(states(s)))).toMatchObject({ lit: false, blocked: true });
  });
  it("zapnuté tlačítko má bílé pozadí (třída on)", async () => {
    const el = await mount({ type: "custom:vi-mode-card", entity: "binary_sensor.server", presets_layout: "inline", presets: [item] }, S(states("on")));
    const b = el.shadowRoot!.querySelector<HTMLButtonElement>(".preset")!;
    expect([b.textContent!.trim(), b.classList.contains("on"), b.disabled]).toEqual(["Vypnout", true, false]);
  });
});

describe("hodnoty pod pruhem (O316)", () => {
  it("jsou hned za svým pruhem, ne uvnitř jeho tlačítka", async () => {
    const el = await mount(
      { type: "custom:vi-graph-card", chart: "progress", values_width: "custom", values_rows: "2", entities: [{ entity: "sensor.a", values: [{ entity: "sensor.x", name: "Velikost" }, { entity: "sensor.y" }] }, { entity: "sensor.b" }] },
      S({ "sensor.a": "20", "sensor.b": "40", "sensor.x": "100", "sensor.y": "30" }),
    );
    const kids = [...el.shadowRoot!.querySelector(".prows")!.children].map((x) => x.className.trim().split(" ")[0]);
    expect(kids).toEqual(["prow", "prvals", "prow"]);
    expect(el.shadowRoot!.querySelectorAll(".prvals .val").length).toBe(2);
    expect(el.shadowRoot!.querySelector(".prow .val")).toBeNull();
  });
});

describe("osoby v řadách (O318)", () => {
  it("2, 3 = dvě a pod nimi tři; bez volby beze změny", async () => {
    const people = ["a", "b", "c", "d", "e"].map((x) => `person.${x}`);
    const hass = S(Object.fromEntries(people.map((p) => [p, "home"])));
    const el = await mount({ type: "custom:vi-person-card", entities: people, people_rows: "2, 3" }, hass);
    expect([...el.shadowRoot!.querySelectorAll<HTMLElement>(".pp")].map((x) => x.style.getPropertyValue("--_n"))).toEqual(["2", "2", "3", "3", "3"]);
    const old = await mount({ type: "custom:vi-person-card", entities: people }, hass);
    expect(old.shadowRoot!.querySelector(".pps.own")).toBeNull();
  });
});

describe("stav na tlačítkách rolet a vrat (O321)", () => {
  const labels = async (state: string, pos?: number) => {
    const el = await mount({ type: "custom:vi-cover-card", entity: "cover.g", buttons: { show: "both" } }, S({ "cover.g": { state, attributes: { supported_features: 15, ...(pos === undefined ? {} : { current_position: pos }) } } }));
    return [...el.shadowRoot!.querySelectorAll(".cbar .mode")].map((m) => m.textContent!.trim());
  };
  it("zavřeno, otevřeno, napůl", async () => {
    expect(await labels("closed", 0)).toEqual(["Otevřít", "Stop", "Zavřeno"]);
    expect(await labels("open", 100)).toEqual(["Otevřeno", "Stop", "Zavřít"]);
    expect(await labels("open", 40)).toEqual(["Otevřít", "Stop", "Zavřít"]);
    expect(await labels("open")).toEqual(["Otevřeno", "Stop", "Zavřít"]);
  });
});
