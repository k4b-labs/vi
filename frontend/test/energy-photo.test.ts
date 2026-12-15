import { describe, expect, it } from "vitest";
import { energyPhotoConfig } from "../src/cards/vi-energy-photo";

const parts = [
  { id: "pv", type: "pv" },
  { id: "grid", type: "grid" },
  { id: "bat", type: "battery" },
  { id: "home", type: "home" },
  { id: "wb", type: "load" },
];

describe("vestavěná fotka Energie", () => {
  it("schéma Obrázek bez fotky dostane fotku domu a toky podle druhu částí", () => {
    const c = energyPhotoConfig({ schema: "image", parts }) as { image: string; flows: { part: string }[]; marks: { part: string }[] };
    expect(c.image).toMatch(/fve\/dum-fve\.jpg$/);
    expect(c.flows.map((f) => f.part)).toEqual(["pv", "grid", "bat", "wb", "home"]);
    expect(c.marks.map((m) => m.part)).toContain("type:pv");
    expect(c.marks.every((m) => m.part)).toBe(true);
  });
  it("vlastní fotka, vlastní toky a jiné schéma zůstanou beze změny", () => {
    const own = { schema: "image", image: "/local/dum.jpg", parts };
    expect(energyPhotoConfig(own)).toBe(own);
    const auto = { schema: "auto", parts };
    expect(energyPhotoConfig(auto)).toBe(auto);
    const flows = [{ id: "x", part: "pv", points: [] }];
    expect((energyPhotoConfig({ schema: "image", parts, flows }) as { flows: unknown }).flows).toBe(flows);
  });
  it("nic nevyhodí ani bez částí", () => {
    expect(() => energyPhotoConfig({ schema: "image" })).not.toThrow();
  });
});
