// @vitest-environment happy-dom
// Komenty z ostrého HA (20. 12. 2026): minimalistické Světlo a jeho editor, potrubí a přichytávání ve schématu.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViLightCard, lightControlConfig } from "../src/cards/vi-light-card";
import { ViLightCardEditor } from "../src/cards/vi-light-card-editor";
import { alignBox, alignNode, editPoints, joinEnd, linkWhen, nodePoint, type PartGeometry, type PartType } from "../src/parts/heat-schema";
import { gradientAt } from "../src/parts/graph";
import { faultRule, moveFaultRule } from "../src/parts/status-chips";
import { tcOf, WATER_GRADIENT, waterGradient, waterTarget } from "../src/cards/vi-heating-card";
import { viIconFor } from "../src/icons/catalog";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-light-card") ?? customElements.define("vi-light-card", ViLightCard);
customElements.get("vi-light-card-editor") ?? customElements.define("vi-light-card-editor", ViLightCardEditor);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});

const light = (id: string, state: string, brightness = 128, icon = "hue:ensis") => ({
  entity_id: id,
  state,
  attributes: { friendly_name: id, icon, supported_color_modes: ["color_temp", "hs"], color_mode: "color_temp", brightness: state === "on" ? brightness : undefined, color_temp_kelvin: 3000, min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500 },
});
const mkHass = (list: ReturnType<typeof light>[], call = vi.fn(async () => undefined)) => ({ language: "cs", states: Object.fromEntries(list.map((s) => [s.entity_id, s])), callService: call }) as unknown as HomeAssistant;
async function mount(config: Record<string, unknown>, h: HomeAssistant) {
  const el = document.createElement("vi-light-card") as ViLightCard;
  el.hass = h;
  el.setConfig({ type: "custom:vi-light-card", layout: "minimal", ...config } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  await el.updateComplete;
  return el.shadowRoot!;
}
afterEach(() => (document.body.innerHTML = ""));

describe("minimalistické Světlo", () => {
  it("má přepínač (jde vypnout) a přepne světlo", async () => {
    const call = vi.fn(async () => undefined);
    const r = await mount({ entity: "light.a" }, mkHass([light("light.a", "on")], call));
    (r.querySelector(".card.min .power") as HTMLButtonElement).click();
    await new Promise((x) => setTimeout(x, 0));
    expect(call).toHaveBeenCalledWith("light", "turn_off", { entity_id: "light.a" });
    const off = await mount({ entity: "light.a", elements: { power_button: false } }, mkHass([light("light.a", "on")]));
    expect(off.querySelector(".power")).toBeNull();
  });
  it("dvě části mají dva posuvníky a ikona ukáže, která svítí", async () => {
    const r = await mount({ entity: "light.a", entity_2: "light.b" }, mkHass([light("light.a", "on"), light("light.b", "off")]));
    expect(r.querySelectorAll(".mpart .slider")).toHaveLength(2);
    expect((r.querySelector(".tile vi-icon") as unknown as { icon: string }).icon).toMatch(/-up$/);
    const low = await mount({ entity: "light.a", entity_2: "light.b" }, mkHass([light("light.a", "off"), light("light.b", "on")]));
    expect((low.querySelector(".tile vi-icon") as unknown as { icon: string }).icon).toMatch(/-down$/);
  });
  it("okno po ťuknutí dostane normální podobu se stejným světlem", () => {
    const c = lightControlConfig({ type: "custom:vi-light-card", entity: "light.a", layout: "minimal", minimal_size: "s", minimal: { value: false }, elements: { power_button: false, dial: true } } as never, true) as unknown as Record<string, unknown>;
    expect(c.entity).toBe("light.a");
    expect(c.layout).toBeUndefined();
    expect(c.elements).toEqual({ dial: true, members: true });
  });
});

describe("editor minimalistického Světla nabízí jen to, co se uplatní", () => {
  const open = async (config: Record<string, unknown>) => {
    const ed = document.createElement("vi-light-card-editor") as ViLightCardEditor & { level: string };
    ed.hass = mkHass([light("light.a", "on")]);
    ed.setConfig({ type: "custom:vi-light-card", entity: "light.a", ...config } as never);
    ed.level = "advanced";
    document.body.appendChild(ed);
    await ed.updateComplete;
    const r = ed.shadowRoot!;
    return { ids: [...r.querySelectorAll(".sec-body")].map((x) => x.id.slice(4)), text: r.textContent!.replace(/\s+/g, " ") };
  };
  it("bez sekcí Ovladač, Předvolby a Seznam světel a bez mrtvých polí", async () => {
    const { ids, text } = await open({ layout: "minimal" });
    expect(ids).toEqual(["entity", "content", "behavior", "appearance", "layout", "advanced"]);
    for (const dead of ["Na celou šířku", "Kruhový posuvník", "Pořadí částí karty", "Hodnota nad posuvníkem", "Název předvolby nad posuvníkem", "Vrátit předchozí nastavení"]) expect(text).not.toContain(dead);
    expect(text).toContain("Teplota barvy");
    expect(text).toContain("Plocha karty");
  });
  it("posuvník na teplotě bílé: předvolby zůstanou (jsou to značky na dráze), bez Dalších hodnot", async () => {
    const { ids, text } = await open({ layout: "minimal", minimal: { control: "slider" } });
    expect(ids).toContain("values");
    expect(text).not.toContain("Další hodnoty");
  });
  it("normální podoba beze změny", async () => {
    const { ids, text } = await open({});
    expect(ids).toEqual(expect.arrayContaining(["values", "members", "dial"]));
    expect(text).toContain("Pořadí částí karty");
    expect(text).not.toContain("Plocha karty");
  });
});

describe("schéma: potrubí a přichytávání", () => {
  const types: Record<string, PartType> = { hp: "source", ek: "booster", v: "valve", tuv: "dhw", an: "buffer", dum: "house" };
  const when = (a: string, b: string) => linkWhen(a, b, (id) => types[id]);
  it("ruční potrubí teče podle toho, komu veze teplo", () => {
    expect(when("tuv", "hp")).toEqual({ type: "part", part: "tuv" });
    expect(when("hp", "dum")).toEqual({ type: "part", part: "dum" });
    expect(when("an", "dum")).toEqual({ type: "part", part: "dum" });
    expect(when("v", "an")).toEqual({ type: "part", part: "an" });
    expect(when("hp", "v")).toEqual({ type: "source", source: "hp" });
    expect(when("ek", "v")).toEqual({ type: "source", source: "ek" });
    expect(when("hp", "ek")).toEqual({ type: "source", source: "ek" });
  });
  it("dlaždice se přichytí horní i dolní hranou, jinak platí mřížka", () => {
    const o = [{ x: 20, y: 140, w: 180, h: 220 }];
    expect(alignBox({ x: 220, y: 146, w: 100, h: 150 }, o, 8)).toMatchObject({ y: 140, h: 140 });
    expect(alignBox({ x: 220, y: 205, w: 100, h: 150 }, o, 8)).toMatchObject({ y: 210, h: 360 });
    expect(alignBox({ x: 223, y: 172, w: 100, h: 100 }, o, 8)).toEqual({ x: 220, y: 170 });
  });
  it("uzel se srovná s uzlem vedlejší dlaždice přesně", () => {
    const g: PartGeometry = { id: "ek", type: "booster", x: 220, y: 137, w: 110, h: 150, nodes: [] };
    const at = alignNode(g, { side: "l", pos: 0.55, x: 220, y: 219 }, { x: 222, y: 215 }, [{ x: 200, y: 220 }], 8);
    expect(at.h).toBe(220);
    expect(nodePoint({ ...g, nodes: [{ id: "in", side: "l", pos: at.pos }] }, "in")).toMatchObject({ x: 220, y: 220 });
  });
  it("uzly po 5 % zůstávají na mřížce", () => {
    expect(nodePoint({ id: "ek", type: "booster", x: 220, y: 137, w: 110, h: 150, nodes: [{ id: "in", side: "l", pos: 0.55 }] }, "in")).toMatchObject({ y: 217 });
  });
});

it("skupina bodovek má ikonu i pod názvem hue:", () => {
  expect(viIconFor("hue:bulb-group-spot-hung")?.id).toBe("hue-bulb-gu10-group");
});

describe("druhá dávka komentů z ostrého HA", () => {
  const onLine = (p: [number, number], P: [number, number][]) =>
    P.slice(1).some((b, i) => {
      const a = P[i];
      return (a[0] === b[0] && p[0] === a[0] && p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1])) || (a[1] === b[1] && p[1] === a[1] && p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]));
    });
  it("O28: úchyty leží vždy na nakreslené čáře a je jich dost na úpravy", () => {
    const lines: [number, number][][] = [
      [[0, 0], [100, 0]],
      [[0, 0], [9, 0]],
      [[0, 0], [8, 0], [8, 50], [60, 50]],
      [[0, 0], [40, 0], [40, 30]],
      [[0, 0], [5, 0], [5, 6]],
    ];
    for (const P of lines) {
      const arr = editPoints(P);
      expect(arr.length).toBeGreaterThanOrEqual(4);
      expect(arr[0]).toEqual(P[0]);
      expect(arr[arr.length - 1]).toEqual(P[P.length - 1]);
      for (const q of arr) expect(onLine(q, P), JSON.stringify([P, arr])).toBe(true);
    }
  });
  it("O28: rozdělený úsek (dvojitý bod) zůstane a uložený bod mimo čáru se neukáže", () => {
    const P: [number, number][] = [[0, 0], [100, 0]];
    expect(editPoints(P, [[50, 0], [50, 0]]).filter((q) => q[0] === 50)).toHaveLength(2);
    expect(editPoints(P, [[50, 20], [50, 20]]).every((q) => q[1] === 0)).toBe(true);
  });
  it("O35: napojení na potrubí pokračuje jen po toku", () => {
    // TUV se napojí na zpátečku dům → čerpadlo: nová čára jde k čerpadlu, ne k domu.
    const type = (id: string) => ({ hp: "source", house: "house", tuv: "dhw" })[id] as PartType | undefined;
    const l = { a: ["hp", "ret"] as [string, string], b: ["house", "out"] as [string, string] };
    expect(joinEnd("tuv", l, false, type)).toBe("a");
    expect(joinEnd("house", l, false, type)).toBe("a");
    expect(joinEnd("tuv", { a: l.b, b: l.a }, false, type)).toBe("b");
  });
  it("O40: plynulý přechod barvy drží krajní barvy", () => {
    expect(gradientAt(WATER_GRADIENT, 10)).toContain(WATER_GRADIENT.cold);
    expect(gradientAt(WATER_GRADIENT, 80)).toContain(WATER_GRADIENT.hot);
    expect(tcOf({ type: "dhw", temp_color: { on: true, smooth: true } }).gradient).toBeTruthy();
    expect(tcOf({ type: "dhw", temp_color: { on: true } }).gradient).toBeUndefined();
  });
  it("O51: barva podle požadované teploty, vlastní horní mez má přednost", () => {
    const hass = { states: { "number.cil": { state: "48" }, "number.utlum": { state: "40" }, "binary_sensor.k": { state: "off" } } } as never;
    const step = { entity: "number.cil" };
    expect(waterTarget(hass, { step })).toBe(48);
    expect(waterTarget(hass, { step: { ...step, when: { entity: "binary_sensor.k" }, else: { entity: "number.utlum" } } })).toBe(40);
    expect(waterTarget(hass, { step, temp_color: { target: "number.utlum" } })).toBe(40);
    expect(waterTarget(hass, {})).toBeUndefined();
    const g = waterGradient(undefined, 48);
    expect(g).toMatchObject({ from: 25, to: 51, at: 48 });
    expect(gradientAt(g, 48)).toContain(`${g.at_color} 100%`);
    expect(gradientAt(g, 51)).toContain(`${g.hot} 100%`);
    expect(gradientAt(g, 60)).toContain(`${g.hot} 100%`);
    expect(gradientAt(g, 20)).toContain(`0%, ${g.cold}`);
    expect(waterGradient({ to: 70 }, 48)).toMatchObject({ to: 70, hot: WATER_GRADIENT.hot });
    expect(waterGradient({ to: 70 }, 48).at).toBeUndefined();
    expect(waterGradient(undefined, undefined)).toEqual(WATER_GRADIENT);
  });
  it("O54: plamen v kruhu nahradí i mdi:fire-circle", () => {
    expect(viIconFor("mdi:fire-circle")?.id).toBe("fire-circle");
  });
  it("O39: automatické pravidlo poruchy jde za štítkem, vlastní pravidlo zůstane", () => {
    const auto = faultRule(undefined, "sensor.susicka");
    expect(moveFaultRule(undefined, [auto], "sensor.susicka", "binary_sensor.tc_porucha")[0].entity).toBe("binary_sensor.tc_porucha");
    expect(moveFaultRule(undefined, [auto], "sensor.susicka", undefined)).toEqual([]);
    const own = [{ ...auto, color: "#00ff00" }];
    expect(moveFaultRule(undefined, own, "sensor.susicka", undefined)).toBe(own);
  });
});
