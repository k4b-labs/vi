import { describe, expect, it } from "vitest";
import { CARD_WIDTHS, WIDTH_COLUMNS, widthsFrom, withWidth } from "../src/core/card-base";
import { minCardWidth } from "../src/cards/vi-mode-card";

describe("šířka karty", () => {
  it("pět možností odpovídá sloupcům mřížky HA", () => {
    expect(CARD_WIDTHS.map((w) => WIDTH_COLUMNS[w])).toEqual([3, 4, 6, 8, 12]);
  });
  it("bez volby platí výchozí šířka karty, s volbou sloupce a menší minimum", () => {
    const base = { columns: 12, min_columns: 6, rows: "auto" };
    expect(withWidth(undefined, base)).toEqual(base);
    expect(withWidth("nesmysl", base)).toEqual(base);
    expect(withWidth("quarter", base)).toEqual({ columns: 3, min_columns: 3, rows: "auto" });
    expect(withWidth("two_thirds", { columns: 3, min_columns: 2 })).toEqual({ columns: 8, min_columns: 2 });
  });
  it("karta nedostane menší šířku, než unese (Režim v normální podobě od poloviny)", () => {
    expect(minCardWidth({})).toBe("half");
    expect(minCardWidth({ layout: "compact" })).toBe("half");
    expect(minCardWidth({ layout: "minimal" })).toBe("third");
    expect(widthsFrom("half")).toEqual(["half", "two_thirds", "full"]);
    expect(withWidth("quarter", { columns: 12, min_columns: 6 }, "half").columns).toBe(6);
  });
});
