// @vitest-environment happy-dom
// Návrh 36 (6. 12. 2026): Bazén se schématem (Potrubí jako Topení, Obrázek jako Energie), vestavěná fotka
// s hotovým rozmístěním, prolnutí fotky podle světla.
import { describe, expect, it } from "vitest";
import { autoLinks, nearestOrthoSeg, POOL_PARTS, pushApart } from "../src/parts/heat-schema";
import { poolFromSchema, poolSchema, poolSchemaConfig, poolSchemaParts, POOL_PHOTO } from "../src/cards/vi-pool-schema";
import { viAsset } from "../src/core/assets";
import type { HomeAssistant } from "../src/core/types";

const pool = {
  water_entity: "sensor.voda",
  heat_power_entity: "sensor.vykon",
  sensors: ["sensor.ph"],
  devices: [
    { entity: "switch.filtrace", kind: "pump" as const },
    { entity: "switch.ohrev", kind: "heater" as const },
    { entity: "light.bazen", kind: "light" as const },
  ],
};

describe("Bazén se schématem", () => {
  it("výchozí je karta Bazén, schéma jen při pipes / image", () => {
    expect(poolSchema({})).toBe("none");
    expect(poolSchema({ schema: "pipes" })).toBe("pipes");
    expect(poolSchema({ schema: "x" })).toBe("none");
  });

  it("části z nastavení karty: bazén s vodou, čerpadlo, filtr, ohřev", () => {
    const parts = poolSchemaParts(pool);
    expect(parts.map((p) => p.type)).toEqual(["pump", "filter", "source", "pool"]);
    expect(parts.find((p) => p.type === "pool")?.value?.entity).toBe("sensor.voda");
    expect(parts.find((p) => p.type === "pump")?.run?.entity).toBe("switch.filtrace");
    expect(parts.find((p) => p.type === "source")?.run?.entity).toBe("switch.ohrev");
  });

  it("okruh se propojí sám: bazén → čerpadlo → filtr → ohřev → bazén", () => {
    const links = autoLinks(poolSchemaParts(pool).map((p) => ({ id: p.id, type: p.type })));
    expect(links.map((l) => `${l.a.join(".")}>${l.b.join(".")}`)).toEqual(["pool.out>pump.in", "pump.out>filter.in", "filter.out>heat.ret", "heat.out>pool.in"]);
    expect(POOL_PARTS).toContain("pool");
  });

  it("Potrubí = schéma Topení auto, Obrázek = vestavěná fotka, rozmístění; plochy odpadly (koment 546)", () => {
    expect(poolSchemaConfig({ ...pool, schema: "pipes" }).schema).toBe("auto");
    const img = poolSchemaConfig({ ...pool, schema: "image" });
    expect(img.schema).toBe("image");
    expect(img.image).toBe(viAsset(POOL_PHOTO));
    expect(img.image_on_entity).toBe("light.bazen");
    expect((img.marks as { id: string }[]).map((m) => m.id)).toEqual(["m-water", "m-heat", "m-s1"]);
    expect(img.areas).toBeUndefined();
  });

  it("vestavěná cesta se zpět neukládá, vlastní cesta přepne na vlastní fotku", () => {
    const back = poolFromSchema({ ...poolSchemaConfig({ ...pool, schema: "image" }) }, "custom:vi-pool-card");
    expect(back.type).toBe("custom:vi-pool-card");
    expect(back.schema).toBe("image");
    expect(back.image).toBeUndefined();
    expect(poolFromSchema({ schema: "image", image: "/local/dum.jpg" }, "t").photo).toBe("own");
    expect(poolFromSchema({ schema: "auto" }, "t").schema).toBe("pipes");
  });
});

describe("komenty 483–495", () => {
  it("tažená dlaždice zůstane, sousedé uhnou doprava řetězově", () => {
    const b = [
      { x: 20, y: 160, w: 160, h: 120 },
      { x: 185, y: 160, w: 110, h: 130 },
      { x: 305, y: 140, w: 160, h: 200 },
    ];
    // Koment 542: odstup 10 px.
    const moved = pushApart(b, b[0]);
    expect(b[0].x).toBe(20);
    expect(b[1].x).toBe(190);
    expect(b[2].x).toBe(310);
    expect(moved).toHaveLength(2);
  });

});

describe("komenty 503–509", () => {
  it("napojení kresleného potrubí: nejbližší úsek a bod na něm", () => {
    const arr: [number, number][] = [[0, 0], [100, 0], [100, 80], [200, 80]];
    expect(nearestOrthoSeg(arr, [50, 12])).toEqual({ seg: 0, q: [50, 0] });
    expect(nearestOrthoSeg(arr, [108, 40])).toEqual({ seg: 1, q: [100, 40] });
    expect(nearestOrthoSeg(arr, [150, 95])).toEqual({ seg: 2, q: [150, 80] });
    expect(nearestOrthoSeg([[1, 1]], [5, 5])).toBeUndefined();
  });
});
