import { describe, expect, it } from "vitest";
import { dragVertex } from "../src/parts/heat-schema";
import { usesTecomat } from "../src/parts/step-entity";

describe("Spojovací bod: tažení vrcholu", () => {
  it("sousední body se posunou s ním, úseky zůstanou rovné (větev se nevrací)", () => {
    // uzel, nátrubek, 2 vnitřní body, nátrubek, uzel
    const arr: [number, number][] = [[0, 0], [10, 0], [50, 0], [50, 50], [100, 50], [110, 50]];
    const a = dragVertex(arr, 3, [70, 60]);
    expect(a[3]).toEqual([70, 60]);
    expect(a[2]).toEqual([70, 0]); // svislý úsek 2–3 se posune do strany
    expect(a[4]).toEqual([100, 50]); // nátrubek zůstane
    expect(arr[3]).toEqual([50, 50]); // původní pole beze změny
  });
});

describe("#290: volba Tecomat jen s entitami tc_", () => {
  it("pozná entitu tc_ v konfiguraci", () => {
    expect(usesTecomat({ parts: [{ entity: "number.tc_ekv_korekce" }] })).toBe(true);
    expect(usesTecomat({ parts: [{ entity: "number.teplota" }] })).toBe(false);
    expect(usesTecomat(undefined)).toBe(false);
  });
});
