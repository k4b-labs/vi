// @vitest-environment happy-dom
// Koment O349: čas změny se počítá mezi skutečnými stavy, nedostupnost ho nevynuluje.
import { describe, expect, it, vi } from "vitest";
import { ViSwitchCard } from "../src/cards/vi-switch-card";
import { CHANGED_AT_EVENT, changedAt, realChange } from "../src/core/last-change";

const iso = (min: number) => new Date(Date.UTC(2026, 11, 26, 12, min)).toISOString();
const sec = (min: number) => Date.parse(iso(min)) / 1000;
const st = (id: string, state: string, min: number) => ({ entity_id: id, state, attributes: {}, last_changed: iso(min) }) as never;
const wait = () => new Promise((r) => setTimeout(r));

if (!customElements.get("vi-switch-card")) customElements.define("vi-switch-card", ViSwitchCard);

describe("text „před 5 min“ se sám obnovuje", () => {
  it("po minutě ukáže novější čas i bez změny entity; odpojená karta už ne", async () => {
    vi.useFakeTimers({ now: Date.parse(iso(10)) });
    const el = document.createElement("vi-switch-card") as HTMLElement & { hass: unknown; setConfig(c: object): void; updateComplete: Promise<unknown>; shadowRoot: ShadowRoot };
    el.hass = { language: "cs", states: { "switch.z": { ...(st("switch.z", "on", 8) as object) } }, entities: {}, devices: {}, areas: {} };
    el.setConfig({ type: "custom:vi-switch-card", entity: "switch.z", texts: { changed: true } });
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot.textContent).toContain("před 2 min");
    await vi.advanceTimersByTimeAsync(61_000);
    await el.updateComplete;
    expect(el.shadowRoot.textContent).toContain("před 3 min");
    el.remove();
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });
});

describe("poslední skutečná změna stavu", () => {
  it("přeskočí nedostupnost a stejný stav kolem ní", () => {
    const p = (s: string, t: number) => ({ s, t });
    expect(realChange([p("on", 1), p("off", 2), p("unavailable", 3), p("off", 4), p("unknown", 5), p("off", 6)])).toEqual({ state: "off", t: 2 });
    expect(realChange([p("on", 1), p("unavailable", 3), p("off", 4)])).toEqual({ state: "off", t: 4 });
    expect(realChange([p("on", 1), p("unavailable", 3)])).toEqual({ state: "on", t: 1 });
    expect(realChange([p("unavailable", 3)])).toBeUndefined();
  });

  it("nejdřív last_changed, po načtení historie skutečný čas; ptá se jednou", async () => {
    const callWS = vi.fn(async () => ({ "switch.a": [{ s: "on", lu: sec(0) }, { s: "off", lu: sec(5) }, { s: "unavailable", lu: sec(20) }, { s: "off", lu: sec(21) }] }));
    const hass = { callWS } as never;
    const got: unknown[] = [];
    window.addEventListener(CHANGED_AT_EVENT, (e) => got.push((e as CustomEvent).detail));
    expect(changedAt(st("switch.a", "off", 21), hass)).toBe(iso(21));
    await wait();
    expect(got).toEqual(["switch.a"]);
    expect(changedAt(st("switch.a", "off", 21), hass)).toBe(iso(5));
    expect(callWS).toHaveBeenCalledTimes(1);
    // Výpadek čas nezmění, skutečné zapnutí ano.
    expect(changedAt(st("switch.a", "unavailable", 30), hass)).toBe(iso(5));
    expect(changedAt(st("switch.a", "on", 31), hass)).toBe(iso(31));
  });

  it("číselné čidlo a chyba historie: platí last_changed", async () => {
    const callWS = vi.fn(async () => Promise.reject(new Error("x")));
    expect(changedAt(st("sensor.t", "21.5", 3), { callWS } as never)).toBe(iso(3));
    expect(callWS).not.toHaveBeenCalled();
    changedAt(st("switch.b", "on", 4), { callWS } as never);
    await wait();
    expect(changedAt(st("switch.b", "on", 4), { callWS } as never)).toBe(iso(4));
  });
});
