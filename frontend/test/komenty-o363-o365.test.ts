// Komenty O363 a O365: celá obrazovka karty ve skupině a rozmístění schématu nezávislé na tom, co ikona ukazuje.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { autoPath, nodePoint, sideLen } from "../src/parts/heat-schema";

const src = readFileSync("src/cards/vi-heating-card.ts", "utf8").replace(/\r\n/g, "\n");

describe("O363: karta ve skupině na celé obrazovce", () => {
  it("má vlastní neprůhledné pozadí i na povrchu Sklo", () => {
    const at = src.indexOf(":host([data-in-stack][data-glass]) .card.heat.land {");
    expect(at).toBeGreaterThan(0);
    expect(src.slice(at, src.indexOf("}\n", at))).toContain('background: ${tv("color-surface-base")}');
  });
});

describe("O365: okraje ikony", () => {
  const fn = src.slice(src.indexOf("async function measureTrim"), src.indexOf("/** Texty karty pro Vzhled"));
  it("se měří na skryté kopii bez animace, ne na ikoně podle stavu", () => {
    expect(fn).toContain('document.createElement("vi-icon")');
    expect(fn).toContain("probe.still = true");
    expect(fn).not.toMatch(/probe\.on\b/);
    expect(fn).not.toMatch(/cs\.opacity/);
  });
  it("jiná výška boku by uzel posunula (proto musí být stálá)", () => {
    const g = { id: "pv2", type: "pv" as const, x: 340, y: 20, w: 140, nodes: [{ id: "out", side: "l" as const, pos: 0.5263, kind: "e" as const }] };
    const y = (h: number) => nodePoint({ ...g, h, grow: 10 }, "out")!.y;
    expect(sideLen({ h: 200, grow: 10 })).toBe(190);
    expect(y(200)).toBe(120);
    expect(y(190)).toBe(115);
  });
});

describe("zub u dlaždice (Střídač → Dům)", () => {
  const mid: [number, number][] = [[350, 370], [400, 370], [450, 370]];
  it("dva uzly v jedné rovině spojí rovná čára", () => {
    expect(autoPath([[332, 366]], mid, [[460, 366]], "h", { straight: true, snap: true })).toEqual([[332, 366], [460, 366]]);
  });
  it("uzel sdílený s jinou trasou: bez zubu, v rovině mřížky", () => {
    expect(autoPath([[332, 366]], mid, [[460, 366]], "h", { straight: false, snap: true })).toEqual([[332, 370], [460, 370]]);
  });
  it("svislý konec a obcházení dlaždice", () => {
    expect(autoPath([[100, 50]], [[100, 60], [100, 100], [200, 100], [200, 140]], [[204, 150]], "v", { straight: true, snap: true })).toEqual([[100, 50], [100, 100], [200, 100], [200, 150]]);
  });
  it("s ručně upravenou trasou do stejného uzlu končí přesně v uzlu", () => {
    expect(autoPath([[332, 366]], mid, [[460, 366]], "h", { straight: false, snap: false }).at(-1)).toEqual([460, 366]);
  });
});
