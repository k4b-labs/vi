// Pravidla vzhledu Vi (1. 12. 2026, docs/STANDARD-KARTY.md kap. 3a): stavy položek se nekreslí
// barevným okrajem ani barevným pozadím podle stavu a vybraná položka používá pozadí vybrané položky
// (--vi-color-selected), ne pevně color-light. Test čte CSS karet a dílů; známé starší odchylky jsou
// vyjmenované (čekají na rozhodnutí), nové se nesmí přidat.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIRS = ["src/cards", "src/parts"];
const files = DIRS.flatMap((d) => readdirSync(d).filter((f) => f.endsWith(".ts") && !f.includes("-editor")).map((f) => join(d, f)));

/** Pravidla CSS v souboru: [soubor, selektor, tělo]. */
function rules(file: string): [string, string, string][] {
  // ${tv("x")} → TV_x, ostatní ${…} pryč, ať složené závorky nematou čtení pravidel.
  const src = readFileSync(file, "utf8")
    .replace(/\$\{tv\("([^"]+)"\)\}/g, "TV_$1")
    .replace(/\$\{[^{}]*\}/g, "X");
  const out: [string, string, string][] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) out.push([file.replace(/\\/g, "/"), m[1].trim().split("\n").pop()!.trim(), m[2]]);
  return out;
}
const all = files.flatMap(rules);

// Povolené výjimky. Odchylky Entity / Audio / Světlo opravené návrhem 24 (1. 12. 2026).
const KNOWN = new Set([
]);

describe("Pravidla vzhledu Vi", () => {
  it("žádný barevný okraj ani pozadí položky podle stavu", () => {
    const bad = all
      .filter(([, sel, body]) => /border(-color)?:[^;]*var\(--_state\)/.test(body) || (/background:\s*color-mix\(in srgb, var\(--_state\)/.test(body) && /\.(on|active|sel|selected)\b/.test(sel)))
      .map(([f, sel]) => `${f} ${sel}`)
      .filter((k) => !KNOWN.has(k));
    expect(bad).toEqual([]);
  });

  it("vybraná / zapnutá položka s bílým pozadím používá pozadí vybrané položky", () => {
    const bad = all
      // Vypínač ⏻ je podle Vizuální DNA bílý (zapnutý), to je v pořádku.
      .filter(([, sel, body]) => /\.(on|active|sel|selected)\b/.test(sel) && !/\.(power|vsw)\b/.test(sel) && /background:\s*TV_color-light;/.test(body))
      .map(([f, sel]) => `${f} ${sel}`)
      .filter((k) => !KNOWN.has(k));
    expect(bad).toEqual([]);
  });
});
