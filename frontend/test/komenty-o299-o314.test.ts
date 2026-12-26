// @vitest-environment happy-dom
// Komenty O299–O314 (25. 12. 2026): vrata na jedno relé, štítek < 20, adresa osoby, výška pole, šablona v názvu.
import { describe, expect, it, vi } from "vitest";
import "../src/index";
import { chipActive, chipCond, chipCondText } from "../src/parts/status-chips";
import { gateState } from "../src/cards/vi-lock-card";
import { placeText } from "../src/cards/vi-person-card";
import { areaHeight } from "../src/editor/autosize";

const S = (states: Record<string, unknown>) => ({ language: "cs", states: Object.fromEntries(Object.entries(states).map(([id, x]) => [id, { entity_id: id, attributes: {}, ...(typeof x === "string" ? { state: x } : (x as object)) }])) }) as never;

describe("štítek podle čísla (O305)", () => {
  const on = (state: string, v: string) => chipActive(S({ "sensor.b": v }), { kind: "custom", entity: "sensor.b", state });
  it("< 20 svítí jen pod 20", () => {
    expect([on("< 20", "19"), on("< 20", "20"), on("< 20", "100"), on("<20 %", "5"), on("< 20,5", "20.2")]).toEqual([true, false, false, true, true]);
    expect([on(">= 5", "5"), on("!= ok", "chyba"), on("!= ok", "ok")]).toEqual([true, true, false]);
  });
  it("nedostupný senzor a nevyplněná hodnota nesvítí", () => {
    expect([on("< 20", "unavailable"), on("!= ok", "unknown"), on("<", "1")]).toEqual([false, false, false]);
  });
  it("dosavadní stavy beze změny", () => {
    expect([on("on", "on"), on("on", "off"), chipActive(S({ "sensor.b": "3" }), { kind: "custom", entity: "sensor.b" })]).toEqual([true, false, true]);
    expect(chipCond("on")).toBeUndefined();
    expect(chipCond(chipCondText("lt", "20"))).toEqual({ op: "lt", value: "20" });
  });
});

describe("vrata na jedno relé (O306)", () => {
  const card = async (logic: string, confirm = true) => {
    const el = document.createElement("vi-lock-card") as HTMLElement & { hass: unknown; setConfig(c: unknown): void; updateComplete: Promise<unknown>; press(c: string): Promise<void>; togglePower(): Promise<void>; confirmMove: unknown };
    const callService = vi.fn(async () => undefined);
    const hass = (l: string) => ({ ...(S({ "cover.g": { state: "closed", attributes: { device_class: "garage", supported_features: 3 } }, "input_select.l": l }) as object), callService });
    el.setConfig({ type: "custom:vi-lock-card", entity: "cover.g", state_entity: "input_select.l", single_button: true });
    el.hass = hass(logic);
    el.confirmMove = async () => confirm;
    document.body.append(el);
    await el.updateComplete;
    return { el, callService, hass };
  };
  it("stav z jiné entity", () => {
    expect(["open", "on", "closed", "off", "opening", "closing", "unavailable", "", undefined].map(gateState)).toEqual(["open", "open", "closed", "closed", "opening", "closing", "unavailable", "unavailable", "unavailable"]);
  });
  it("projde jen smysluplný směr", async () => {
    for (const [s, ok] of [["closed", "open"], ["open", "close"], ["opening", ""], ["closing", ""], ["unavailable", ""]] as const)
      for (const cmd of ["open", "close", "stop"]) {
        const { el, callService } = await card(s);
        await el.press(cmd);
        expect([s, cmd, callService.mock.calls.length]).toEqual([s, cmd, cmd === ok ? 1 : 0]);
        el.remove();
      }
  });
  it("změna stavu během dotazu příkaz zruší", async () => {
    const { el, callService, hass } = await card("closed");
    el.confirmMove = async () => ((el.hass = hass("opening")), true);
    await el.press("open");
    expect(callService).not.toHaveBeenCalled();
  });
  it("nepovolené tlačítko nejde stisknout, současný stav je zvýrazněný", async () => {
    const { el } = await card("closed");
    const b = [...el.shadowRoot!.querySelectorAll<HTMLButtonElement>(".mode")].map((x) => [x.dataset.mode, x.disabled, x.classList.contains("active")]);
    expect(b).toEqual([["open", false, false], ["close", true, true]]);
  });
});

it("adresa osoby bez PSČ a země (O300)", () => {
  expect(placeText("Dlouhá 12\n110 00 Praha\nČesko")).toBe("Dlouhá 12, Praha");
  expect([placeText("unknown"), placeText(undefined), placeText("")]).toEqual([undefined, undefined, undefined]);
});

it("výška víceřádkového pole (O309)", () => {
  expect([areaHeight(0, 2), areaHeight(80, 2), areaHeight(900, 2)]).toEqual([null, { height: 82, scroll: false }, { height: 260, scroll: true }]);
});

describe("O303: nový náhled začne posledními daty", () => {
  it("předpověď druhého prvku je hned po prvním dotazu", async () => {
    const { WeatherLoader } = await import("../src/core/weather");
    const msg = { forecast: [{ datetime: "2026-12-25T12:00:00Z", temperature: 5, condition: "sunny" }] };
    const hass = {
      states: { "weather.o303": { state: "sunny", attributes: {}, last_updated: "1" } },
      connection: { subscribeMessage: async (cb: (m: unknown) => void) => (cb(msg), async () => undefined) },
    } as never;
    const first = new WeatherLoader(() => undefined);
    first.update(hass, "weather.o303");
    expect(first.daily).toHaveLength(0);
    await new Promise((r) => setTimeout(r, 20));
    expect(first.daily).toHaveLength(1);
    const second = new WeatherLoader(() => undefined);
    second.update(hass, "weather.o303");
    expect(second.ready).toBe(true);
    expect(second.daily).toHaveLength(1);
  });
});
