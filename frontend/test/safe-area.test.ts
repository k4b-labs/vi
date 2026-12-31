// @vitest-environment happy-dom
// Koment O366: celá obrazovka nesmí pod stavovou lištu telefonu.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { safeArea, safeInsets } from "../src/core/safe-area";

const root = document.documentElement;
afterEach(() => root.removeAttribute("style"));

describe("okraje telefonu", () => {
  it("bez lišt nula, jinak hodnota z HA", () => {
    expect(safeInsets()).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    root.style.setProperty("--safe-area-inset-top", "32px");
    expect(safeInsets().top).toBe(32);
  });
  it("v CSS má přednost proměnná HA před env()", () => {
    expect(String(safeArea("top"))).toBe("var(--safe-area-inset-top, env(safe-area-inset-top, 0px))");
  });
  it("karta i historie po stranách začínají až pod lištou", () => {
    const src = readFileSync("src/cards/vi-heating-card.ts", "utf8");
    expect(src.match(/(?:inset|padding): calc\(8px \+ \$\{safeArea\("top"\)\}\)/g)).toHaveLength(2);
  });
});
