import { describe, expect, it } from "vitest";
import { pickAttrs, undoAll, undoTargets, UNDO_COLOR_ATTRS } from "../src/parts/undo";

const before = { "light.a": { state: "on", brightness: 50, color_mode: "hs", hs_color: [30, 80] } };

describe("sdílený díl ↶ Vrátit (komenty 408, 411)", () => {
  const jas = { t: 1, states: pickAttrs(before, ["brightness"]), attrs: ["brightness"] };
  const barva = { t: 2, states: pickAttrs({ "light.a": { ...before["light.a"], brightness: 120 } }, UNDO_COLOR_ATTRS), attrs: UNDO_COLOR_ATTRS };
  const list = [jas, barva];

  it("jas a barva jdou vrátit zvlášť", () => {
    expect(undoTargets(list, jas)).toEqual({ "light.a": { state: "on", brightness: 50 } });
    expect(undoTargets(list, barva)).toEqual({ "light.a": { state: "on", color_mode: "hs", hs_color: [30, 80] } });
  });

  it("Obojí vrátí stav před první změnou", () => {
    expect(undoAll(list)).toEqual({ "light.a": { state: "on", brightness: 50, color_mode: "hs", hs_color: [30, 80] } });
  });

  it("celý snímek novější změny (předvolba) starší změnu přepíše", () => {
    const preset = { t: 3, states: before };
    expect(undoTargets([...list, preset], jas)).toEqual({});
  });
});
