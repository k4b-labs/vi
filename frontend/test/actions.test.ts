// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { changesState, runHaAction, type ActionContext } from "../src/core/actions";
import { press } from "../src/parts/press";
import type { HomeAssistant } from "../src/core/types";

const ctx = (over: Partial<ActionContext> = {}): ActionContext & { calls: unknown[][]; events: string[] } => {
  const calls: unknown[][] = [];
  const events: string[] = [];
  const el = document.createElement("div");
  el.addEventListener("hass-more-info", (e) => events.push(`more:${(e as CustomEvent).detail.entityId}`));
  return {
    el,
    hass: { states: {} } as unknown as HomeAssistant,
    entity: "switch.a",
    name: "Zásuvka",
    confirmText: "Opravdu {action}: {name}?",
    actionLabel: (t) => ({ toggle: "Přepnout", "perform-action": "Provést akci HA" })[t as string] ?? t,
    ask: async () => true,
    call: async (...a) => void calls.push(a),
    calls,
    events,
    ...over,
  };
};

describe("akce ťuknutí a podržení (zápis jako v HA)", () => {
  it("žádná akce nic neudělá, přepnout volá službu entity", async () => {
    const c = ctx();
    expect(await runHaAction({ action: "none" }, c)).toBe(false);
    expect(await runHaAction({ action: "toggle" }, c)).toBe(true);
    expect(c.calls[0]).toEqual(["switch", "toggle", { entity_id: "switch.a" }]);
  });

  it("podrobnosti pošlou hass-more-info, jiná entita se dá zvolit", async () => {
    const c = ctx();
    await runHaAction({ action: "more-info", entity: "sensor.t" }, c);
    expect(c.events).toEqual(["more:sensor.t"]);
  });

  it("provést akci HA: služba, cíl a data; starší call-service také", async () => {
    const c = ctx();
    await runHaAction({ action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.l" }, data: { brightness_pct: 50 } }, c);
    await runHaAction({ action: "call-service", service: "script.turn_on", data: { entity_id: "script.x" } }, c);
    expect(c.calls).toEqual([
      ["light", "turn_on", { entity_id: "light.l", brightness_pct: 50 }],
      ["script", "turn_on", { entity_id: "script.x" }],
    ]);
  });

  it("potvrzení: text s proměnnými, zrušení akci neprovede", async () => {
    const asked: string[] = [];
    const c = ctx({ ask: async (t) => (asked.push(t), false) });
    expect(await runHaAction({ action: "toggle", confirmation: true }, c)).toBe(false);
    expect(asked[0]).toBe("Opravdu přepnout: Zásuvka?");
    expect(c.calls).toEqual([]);
    expect(changesState({ action: "navigate" })).toBe(false);
    expect(changesState({ action: "perform-action" })).toBe(true);
  });
});

describe("rozpoznání ťuknutí a podržení", () => {
  it("krátké klepnutí = ťuknutí, podržení půl sekundy = podržení a klepnutí po něm se nepočítá", () => {
    vi.useFakeTimers();
    const tap = vi.fn();
    const hold = vi.fn();
    const h = press(tap, hold);
    const el = document.createElement("button");
    // Jednoduché „události“: stačí tlačítko, poloha a prvek.
    const ev = { button: 0, clientX: 0, clientY: 0, currentTarget: el, preventDefault() {}, stopPropagation() {} };
    const fire = (fn: (e: never) => void, _type: string) => fn(ev as never);
    fire(h.down, "pointerdown");
    fire(h.up, "pointerup");
    fire(h.click, "click");
    expect(tap).toHaveBeenCalledTimes(1);
    fire(h.down, "pointerdown");
    vi.advanceTimersByTime(600);
    expect(hold).toHaveBeenCalledTimes(1);
    fire(h.up, "pointerup");
    fire(h.click, "click");
    expect(tap).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});

describe("ťuknutí na předvolbu", () => {
  it("bez tap_action se provede akce předvolby, s ním vlastní akce", async () => {
    const { resolveItem } = await import("../src/core/entity-actions");
    expect(resolveItem({ name: "A", value: 20 }, undefined, "input_number.x").tap).toBeUndefined();
    expect(resolveItem({ name: "A", value: 20, tap_action: { action: "none" } }, undefined, "input_number.x").tap).toEqual({ action: "none" });
  });
});
