// @vitest-environment happy-dom
// Koment O162: mezera mezi ikonou a hodnotou dlaždice ve schématu.
import { afterEach, describe, expect, it } from "vitest";
import { projectNode, ViHeatingCard } from "../src/cards/vi-heating-card";
import { nodePoint } from "../src/parts/heat-schema";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-heating-card") ?? customElements.define("vi-heating-card", ViHeatingCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => document.body.replaceChildren());

const parts = [
  { id: "hp", type: "source", value: { entity: "sensor.a" }, x: 20, y: 40 },
  { id: "house", type: "house", value: { entity: "sensor.a" }, x: 400, y: 40 },
];
async function tiles(config: Record<string, unknown>) {
  const el = document.createElement("vi-heating-card") as ViHeatingCard;
  el.hass = { language: "cs", states: { "sensor.a": { entity_id: "sensor.a", state: "868", attributes: {} } } } as unknown as HomeAssistant;
  el.setConfig({ type: "custom:vi-heating-card", parts, ...config } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  await el.updateComplete;
  return [...el.shadowRoot!.querySelectorAll<HTMLElement>(".part")].map((p) => {
    const s = p.getAttribute("style")!;
    const n = (k: string) => Number(new RegExp(`(?:^|;)${k}:([\\d.-]+)px`).exec(s)![1]);
    return { top: n("top"), h: n("height"), gap: p.querySelector(".pval")!.getAttribute("style") ?? "" };
  });
}

describe("O162", () => {
  it("bez volby beze změny; s mezerou dlaždice roste jen dolů, uzly na bocích zůstanou", async () => {
    const a = await tiles({});
    expect(a.every((x) => !x.gap.includes("margin"))).toBe(true);
    const b = await tiles({ value_gap: 14 });
    b.forEach((x, i) => {
      expect(x.gap).toContain("margin-top:14px");
      expect(x.h - a[i].h).toBeGreaterThanOrEqual(14 - 9);
      expect(x.top).toBe(a[i].top);
    });
    const nodes = [{ id: "n", side: "r" as const, pos: 0.5882, kind: "s" as const }];
    const g = { id: "a", type: "house" as const, x: 0, y: 100, w: 100, h: 170, nodes };
    expect(nodePoint({ ...g, h: 190, grow: 20 }, "n")).toEqual(nodePoint(g, "n"));
    expect(projectNode({ ...g, h: 190, grow: 20 }, { x: 100, y: 185 })).toEqual(projectNode(g, { x: 100, y: 185 }));
  });
  it("jedna dlaždice má vlastní mezeru; meze a neplatná hodnota", async () => {
    const [x, y] = await tiles({ value_gap: 10, parts: [{ ...parts[0], tile: { value_gap: 0 } }, { ...parts[1], tile: { value_gap: 99 } }] });
    expect(x.gap).not.toContain("margin");
    expect(y.gap).toContain("margin-top:40px");
    expect((await tiles({ value_gap: "x" }))[0].gap).not.toContain("margin");
  });
});
