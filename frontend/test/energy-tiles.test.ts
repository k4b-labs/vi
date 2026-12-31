// @vitest-environment happy-dom
import { beforeAll, describe, expect, it } from "vitest";
import { ViEnergyCard } from "../src/cards/vi-energy-card";

/** Komenty O368 a O369: výkon dlaždici neroztáhne, nabití baterie nezávisí na hlavním řádku. */
type Card = HTMLElement & { hass: unknown; setConfig(c: unknown): void; partWidth(p: unknown, fit?: boolean): number; socField(p: unknown): { entity?: string } | undefined; running(p: unknown): boolean; valueGap(p: unknown): number; parts(): { id: string }[] };
const ent = (state: string, unit?: string) => ({ state, attributes: { unit_of_measurement: unit } });
let card: Card;
const states = (w: string) => ({ language: "cs", states: { "sensor.w": ent(w, "W"), "sensor.soc": ent("76", "%"), "sensor.kwh": ent("0", "kWh"), "input_number.plain": ent("40") } });
beforeAll(() => {
  if (!customElements.get("vi-energy-card")) customElements.define("vi-energy-card", ViEnergyCard);
  card = document.createElement("vi-energy-card") as Card;
  card.hass = states("32");
  card.setConfig({ type: "custom:vi-energy-card", parts: [{ id: "bat", type: "battery", value: { entity: "sensor.w", decimals: 2 }, lines: [{ entity: "sensor.soc" }] }, { id: "home", type: "home", value: { entity: "sensor.w", decimals: 2, size: 30 }, lines: [{ entity: "sensor.w", size: 26 }] }] });
});
const of = (id: string) => card.parts().find((p) => p.id === id);

describe("dlaždice Energie", () => {
  it("šířka je stejná pro jednotky wattů i desítky kilowattů", () => {
    const widths = ["0", "32", "999", "1200", "12400", "unavailable"].map((w) => {
      card.hass = states(w);
      return [card.partWidth(of("home")), card.partWidth(of("home"), true)].join();
    });
    expect(new Set(widths).size).toBe(1);
  });
  it("záporný výkon baterie šířku nemění", () => {
    const widths = ["2400", "-2400"].map((w) => {
      card.hass = states(w);
      return card.partWidth(of("bat"), true);
    });
    expect(widths[0]).toBe(widths[1]);
  });
  it("nabití se najde v řádku v procentech, vlastní entita má přednost, watty nabití nejsou", () => {
    expect(card.socField(of("bat"))?.entity).toBe("sensor.soc");
    expect(card.socField({ value: { entity: "sensor.w" }, soc: "sensor.x" })?.entity).toBe("sensor.x");
    expect(card.socField({ value: { entity: "sensor.w" } })).toBeUndefined();
    expect(card.socField({ value: { entity: "input_number.plain" } })?.entity).toBe("input_number.plain");
  });
  it("entita v % v „Běží, když“ určí dílky, neznamená nabíjení (O375)", () => {
    const p = { type: "battery", value: { entity: "sensor.w" }, power: { entity: "sensor.w" }, run: { entity: "sensor.soc" } };
    expect(card.socField(p)?.entity).toBe("sensor.soc");
    card.hass = states("0");
    expect(card.running(p)).toBe(false);
    card.hass = states("900");
    expect(card.running(p)).toBe(true);
  });
  it("vlastní podmínka „Běží, když“ rozhoduje sama (O372)", () => {
    const p = { type: "battery", value: { entity: "sensor.w" }, power: { entity: "sensor.w" }, run: { entity: "input_number.plain" } };
    card.hass = states("0");
    expect(card.running(p)).toBe(true);
  });
  it("bez hlavní hodnoty platí odstup od ikony pro první řádek (O376)", () => {
    const p = { id: "g", type: "grid", value: { entity: "sensor.w", size: 20 }, tile: { value_gap: 8, value: false }, lines: [{ entity: "sensor.kwh", size: 20 }] };
    expect(card.valueGap({ ...p, tile: { value_gap: 8 } })).toBe(8);
    expect(card.valueGap(p)).toBe(5);
    expect(card.valueGap({ ...p, lines: [] })).toBe(0);
    expect(card.valueGap({ ...p, tile: { value: false } })).toBe(0);
  });
});
