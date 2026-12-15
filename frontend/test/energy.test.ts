import { describe, expect, it } from "vitest";
import { autoLinks, defaultNodes } from "../src/parts/heat-schema";

describe("schéma energie", () => {
  const parts = [
    { id: "s1", type: "pv" as const },
    { id: "s2", type: "pv" as const },
    { id: "grid", type: "grid" as const },
    { id: "inv", type: "inverter" as const },
    { id: "bat", type: "battery" as const },
    { id: "home", type: "home" as const },
    { id: "ev", type: "load" as const },
  ];
  it("hvězda ze střídače, jedna čára, tok podle výkonu části", () => {
    const L = autoLinks(parts);
    expect(L).toHaveLength(6);
    expect(L.every((l) => l.kind === "e" && l.when.type === "power")).toBe(true);
    expect(L.find((l) => l.a[0] === "s2")?.b).toEqual(["inv", "in"]);
    expect(L.find((l) => l.a[0] === "grid")?.b).toEqual(["inv", "grid"]);
    expect(L.find((l) => l.b[0] === "bat")?.a).toEqual(["inv", "bat"]);
    expect(L.find((l) => l.b[0] === "ev")?.a).toEqual(["inv", "load"]);
  });
  it("bez střídače vede vše do domu", () => {
    const L = autoLinks([{ id: "pv", type: "pv" }, { id: "grid", type: "grid" }, { id: "home", type: "home" }]);
    expect(L.map((l) => l.b[0])).toEqual(["home", "home"]);
  });
  it("každý druh má uzly", () => {
    for (const t of ["pv", "inverter", "grid", "battery", "home", "load"] as const) expect(defaultNodes(t).length).toBeGreaterThan(0);
  });
});
