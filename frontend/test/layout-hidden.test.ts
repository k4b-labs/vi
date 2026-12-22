// Editor podle podoby (layout-hidden): tabulka odkazuje jen na existující popisky a skrývá jen v dané podobě.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { LAYOUT_HIDDEN } from "../src/editor/layout-hidden-table";
import { hiddenSections, layoutHidden } from "../src/editor/layout-hidden";

const LANGS = ["cs", "en", "de", "es", "fr", "it", "ja", "nl", "pl", "pt", "sk", "uk"];
const get = (o: unknown, key: string) => key.split(".").reduce<unknown>((a, k) => (a as Record<string, unknown> | undefined)?.[k], o);

describe("layout-hidden", () => {
  it("každý klíč je přeložený ve všech jazycích", () => {
    const keys = new Set<string>();
    for (const lays of Object.values(LAYOUT_HIDDEN))
      for (const secs of Object.values(lays)) for (const list of Object.values(secs)) for (const k of list ?? []) if (k !== "*") keys.add(k.replace(/^!/, ""));
    for (const lang of LANGS) {
      const tr = JSON.parse(readFileSync(new URL(`../src/i18n/${lang}.json`, import.meta.url), "utf-8"));
      const missing = [...keys].filter((k) => typeof get(tr, k) !== "string");
      expect(missing, lang).toEqual([]);
    }
  });

  it("platí jen pro zvolenou podobu", () => {
    expect(layoutHidden({ type: "custom:vi-clock-card" })).toBeUndefined();
    expect(layoutHidden({ type: "custom:vi-clock-card", layout: "compact" })?.content).toContain("clock.ed_seconds");
    expect(hiddenSections(layoutHidden({ type: "custom:vi-thermostat-card", layout: "compact" }))).toContain("modes");
    expect(hiddenSections(layoutHidden({ type: "custom:vi-clock-card", layout: "compact" }))).toEqual([]);
  });
});
