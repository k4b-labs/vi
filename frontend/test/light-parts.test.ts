// Části svítidla (koment O73): libovolný počet světel, starší zápis entity_2 beze změny.
import { describe, expect, it } from "vitest";
import { lightParts } from "../src/cards/vi-light-card";

describe("lightParts", () => {
  it("převede starší zápis entity + entity_2 s názvy", () => {
    expect(lightParts({ type: "x", entity: "light.a", entity_2: "light.b", entity_names: ["Horní", undefined] })).toEqual([
      { entity: "light.a", name: "Horní" },
      { entity: "light.b", name: undefined },
    ]);
  });
  it("seznam parts: řetězce i objekty, bez prázdných", () => {
    expect(lightParts({ type: "x", parts: ["light.a", { entity: "light.b", icon: "mdi:x" }, { entity: "" } as never, "light.c"] })).toEqual([
      { entity: "light.a" },
      { entity: "light.b", icon: "mdi:x" },
      { entity: "light.c" },
    ]);
  });
  it("jedno světlo nemá části", () => {
    expect(lightParts({ type: "x", entity: "light.a" })).toEqual([]);
  });
});
