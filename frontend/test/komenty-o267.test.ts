import { describe, expect, it } from "vitest";
import { sinceWithCarry, withCurrent } from "../src/core/history";
import { BIG_TEXT_CONTRAST, fitText } from "../src/tokens/readable";
import type { TokenValues } from "../src/tokens/tokens";

const H = 3600_000;
const pt = (t: number, v: number) => ({ t, v, s: String(v) });

describe("hodnota beze změny je v grafu rovná čára", () => {
  it("poslední stará změna platí od začátku období", () => {
    const from = 100 * H;
    expect(sinceWithCarry([pt(98 * H, 2), pt(97 * H, 1)], from)).toEqual([pt(from, 2)]);
    expect(sinceWithCarry([pt(98 * H, 2), pt(103 * H, 5)], from)).toEqual([pt(from, 2), pt(103 * H, 5)]);
  });
  it("bod do hodiny před začátkem zůstane, jak je; bez starších bodů se nic nepřidá", () => {
    const from = 100 * H;
    expect(sinceWithCarry([pt(99.5 * H, 2)], from)).toEqual([pt(99.5 * H, 2)]);
    expect(sinceWithCarry([pt(103 * H, 5)], from)).toEqual([pt(103 * H, 5)]);
  });
  it("s aktuálním stavem má čára začátek i konec", () => {
    const now = 124 * H;
    expect(withCurrent([pt(90 * H, 2)], "2", 24, now).map((p) => p.t)).toEqual([100 * H, now]);
  });
});

describe("O267: velká hodnota má barvu čáry", () => {
  const dark = { "glass-mode": "glass", "glass-floor": "50%" } as TokenValues;
  it("na tmavém pozadí zůstane oranžová a modrá se skoro nezmění", () => {
    const o = { min: BIG_TEXT_CONTRAST, background: "#111111" };
    expect(fitText("#ffa726", dark, o)).toBe("#ffa726");
    expect(fitText("#42a5f5", dark, o)).toBe("#60b3f6");
  });
  it("malý text a neznámé pozadí drží čitelnost 4,5 : 1", () => {
    expect(fitText("#42a5f5", dark)).not.toBe(fitText("#42a5f5", dark, { min: BIG_TEXT_CONTRAST, background: "#111111" }));
  });
});
