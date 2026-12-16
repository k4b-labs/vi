// @vitest-environment happy-dom
// Posuvník člena rolety: potvrzení a směrový zámek (kolo review).
import { afterEach, describe, expect, it, vi } from "vitest";
const captured: { onCommit?: (v: number) => Promise<void> }[] = [];
vi.mock("../src/parts/slider", async (orig) => {
  const m: any = await orig();
  return { ...m, renderSlider: (o: any) => (captured.push(o), m.renderSlider(o)) };
});
import { ViCoverCard } from "../src/cards/vi-cover-card";

if (!customElements.get("vi-cover-card")) customElements.define("vi-cover-card", ViCoverCard);
if (!customElements.get("vi-icon")) customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => { document.body.innerHTML = ""; captured.length = 0; vi.restoreAllMocks(); });
const st = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes });
const mkHass = (list: ReturnType<typeof st>[]) => ({ language: "en", states: Object.fromEntries(list.map((s) => [s.entity_id, s])), entities: {}, devices: {}, callService: vi.fn(async () => undefined) }) as any;

async function setup(cfg: Record<string, unknown>, states: ReturnType<typeof st>[]) {
  const hass = mkHass(states);
  const el = document.createElement("vi-cover-card") as any;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-cover-card", entity: "cover.b", covers: [{ entity: "cover.a", controls: "slider" }], ...cfg });
  document.body.appendChild(el);
  await el.updateComplete;
  captured.length = 0;
  el.memberSlider({ entity: "cover.a" }, "A", "pos", false);
  const commit = captured.at(-1)!.onCommit!;
  return { el, hass, commit };
}
const covers = (posA?: number) => [st("cover.b", "open", { supported_features: 15, current_position: 100 }), st("cover.a", "closed", { supported_features: 15, device_class: "garage", ...(posA === undefined ? {} : { current_position: posA }) })];

describe("member slider", () => {
  it("asks for confirmation like the arrows", async () => {
    const { el, hass, commit } = await setup({}, covers(0));
    el.tokenValue = (k: string) => (k === "confirm-sensitive" ? "always" : "");
    const ask = vi.spyOn(el.confirm, "ask").mockResolvedValue(false);
    await commit(100);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
  });
  it("sends nothing in a locked direction when the position is unknown", async () => {
    const { hass, commit } = await setup({ lock: [{ entity: "binary_sensor.x", state: "on", block: "open" }] }, [...covers(), st("binary_sensor.x", "on")]);
    await commit(100);
    expect(hass.callService).not.toHaveBeenCalled();
  });
  it("does not send when the cover moved during the confirmation and the direction changed", async () => {
    const lock = [{ entity: "binary_sensor.x", state: "on", block: "close" }];
    const { el, hass, commit } = await setup({ lock }, [...covers(20), st("binary_sensor.x", "on")]);
    // zamčené je zavírání; z 20 na 50 je otevírání → potvrdit lze
    vi.spyOn(el.confirm, "ask").mockImplementation(async () => {
      // za čekání roleta vyjela nad cíl: 50 už znamená zavírání (zamčené)
      hass.states["cover.a"] = st("cover.a", "closing", { supported_features: 15, device_class: "garage", current_position: 80 });
      return true;
    });
    el.tokenValue = (k: string) => (k === "confirm-sensitive" ? "always" : "");
    await commit(50);
    expect(hass.callService).not.toHaveBeenCalled();
  });
});
