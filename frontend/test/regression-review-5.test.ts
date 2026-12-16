// @vitest-environment happy-dom
// Regression tests for the bugs found in the 1.1.0 code review, part 5 (cover, car, charger, clock).
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViCarCard } from "../src/cards/vi-car-card";
import { ViChargerCard, chargerPhase } from "../src/cards/vi-charger-card";
import { ViClockCard } from "../src/cards/vi-clock-card";
import { ViCoverCard } from "../src/cards/vi-cover-card";

const defs: Record<string, CustomElementConstructor> = { "vi-car-card": ViCarCard, "vi-charger-card": ViChargerCard, "vi-clock-card": ViClockCard, "vi-cover-card": ViCoverCard, "vi-icon": class extends HTMLElement {} };
for (const [n, c] of Object.entries(defs)) customElements.get(n) ?? customElements.define(n, c);
afterEach(() => { document.body.innerHTML = ""; vi.restoreAllMocks(); vi.useRealTimers(); });
const st = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes });
const mkHass = (list: ReturnType<typeof st>[]) => ({ language: "en", states: Object.fromEntries(list.map((s) => [s.entity_id, s])), entities: {}, devices: {}, callService: vi.fn(async () => undefined), callWS: vi.fn(async () => ({})) }) as any;
const make = async (tag: string, cfg: Record<string, unknown>, hass: any) => {
  const el = document.createElement(tag) as any;
  el.setConfig({ type: `custom:${tag}`, ...cfg });
  el.hass = hass;
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
};
const tick = async (el: any) => { for (let i = 0; i < 5; i++) await Promise.resolve(); await el.updateComplete; };

describe("cover", () => {
  const two = () => mkHass([st("cover.a", "open", { supported_features: 255, current_position: 50, current_tilt_position: 10 }), st("cover.b", "open", { supported_features: 255, current_position: 50, current_tilt_position: 10 })]);
  it("asks before moving one cover from the list", async () => {
    const hass = two();
    const el = await make("vi-cover-card", { entity: "cover.a", covers: [{ entity: "cover.a" }, { entity: "cover.b" }], covers_layout: "arrows", confirm: { turn_on: true, turn_off: true } }, hass);
    const btn = [...el.shadowRoot.querySelectorAll(".cv-member button")] as HTMLElement[];
    expect(btn.length).toBeGreaterThan(0);
    btn[0].click();
    await tick(el);
    expect(hass.callService).not.toHaveBeenCalled();
    expect(el.confirm.text ?? el.shadowRoot.querySelector("dialog")).toBeTruthy();
  });
  it("undo restores the tilt of every cover", async () => {
    const hass = two();
    const el = await make("vi-cover-card", { entity: "cover.a" }, hass);
    await el.applyCoverUndo({ "cover.a": { current_position: 80, current_tilt_position: 30 }, "cover.b": { current_position: 80, current_tilt_position: 70 } });
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + 5000);
    el.requestUpdate();
    await tick(el);
    const tilts = hass.callService.mock.calls.filter((c: any[]) => c[1] === "set_cover_tilt_position").map((c: any[]) => [c[2].entity_id, c[2].tilt_position]);
    expect(tilts).toEqual(expect.arrayContaining([["cover.a", 30], ["cover.b", 70]]));
  });
});

it("a car lock tile asks for confirmation like the main lock", async () => {
  const hass = mkHass([st("lock.t", "locked")]);
  const el = await make("vi-car-card", { entity: "lock.t", confirm: { turn_on: true } }, hass);
  void el.runEntity("lock.t", "Trunk");
  await tick(el);
  expect(hass.callService).not.toHaveBeenCalled();
});

describe("charger", () => {
  it("unavailable is not a pulled cable", () => {
    expect(chargerPhase("unavailable", 7000)).toBe("charging");
    expect(chargerPhase("unavailable")).toBeUndefined();
    expect(chargerPhase("available")).toBe("disconnected");
    expect(chargerPhase("ready")).toBe("connected");
  });
  it("an only-off confirmation does not ask when turning on", async () => {
    const hass = mkHass([st("switch.c", "off")]);
    const el = await make("vi-charger-card", { entity: "switch.c", switch_entity: "switch.c", confirm: { turn_off: true } }, hass);
    void el.togglePower();
    await tick(el);
    expect(hass.callService).toHaveBeenCalledWith("switch", "turn_on", { entity_id: "switch.c" });
  });
});

it("the compact clock does not show frozen seconds", async () => {
  const el = await make("vi-clock-card", { layout: "compact", seconds: true }, mkHass([]));
  expect(el.timeText().match(/:/g)?.length).toBe(1);
});
