import { describe, expect, it } from "vitest";
import { LANGUAGES, languageOf, localize } from "../src/core/localize";
import type { HomeAssistant } from "../src/core/types";

const hassIn = (language: string) => ({ language, locale: { language } }) as unknown as HomeAssistant;

describe("překlady", () => {
  it("umí 12 jazyků, neznámý jazyk = angličtina", () => {
    expect(LANGUAGES).toHaveLength(12);
    expect(languageOf(hassIn("xx"))).toBe("en");
    expect(languageOf(hassIn("cs-CZ"))).toBe("cs");
  });
  it("chybějící klíč v jazyce spadne na angličtinu, neznámý klíč vrátí klíč", () => {
    expect(localize(hassIn("cs"), "panel2.tab_look")).toBe("Vzhled");
    expect(localize(hassIn("xx"), "panel2.tab_look")).toBe("Appearance");
    expect(localize(hassIn("de"), "notes.title")).toBe(localize(hassIn("en"), "notes.title"));
    expect(localize(hassIn("cs"), "neni.takovy.klic")).toBe("neni.takovy.klic");
  });
});
