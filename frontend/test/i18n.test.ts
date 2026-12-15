import { describe, expect, it } from "vitest";
import en from "../src/i18n/en.json";
import cs from "../src/i18n/cs.json";
import de from "../src/i18n/de.json";
import fr from "../src/i18n/fr.json";
import es from "../src/i18n/es.json";
import it_ from "../src/i18n/it.json";
import pl from "../src/i18n/pl.json";
import nl from "../src/i18n/nl.json";
import pt from "../src/i18n/pt.json";
import uk from "../src/i18n/uk.json";
import sk from "../src/i18n/sk.json";
import ja from "../src/i18n/ja.json";

type Dict = Record<string, Record<string, string>>;
// Vývojové nástroje (Připomínky, Návrhy) nejsou ve vydání, v dalších jazycích zůstávají anglicky.
const SKIP = new Set(["notes", "navrhy"]);
const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

describe("překlady", () => {
  it("žádný klíč není ve skupině dvakrát (druhý by přepsal první)", async () => {
    const { readFileSync, readdirSync } = await import("node:fs");
    const dir = new URL("../src/i18n/", import.meta.url);
    for (const f of readdirSync(dir).filter((x: string) => x.endsWith(".json"))) {
      const text = readFileSync(new URL(f, dir), "utf8");
      // Každá skupina: klíče na řádcích „    "klíč": …“ mezi „  "skupina": {“ a „  },“.
      for (const m of text.matchAll(/^ {2}"(\w+)": \{([\s\S]*?)^ {2}\}/gm)) {
        const keys = [...m[2].matchAll(/^ {4}"([^"]+)":/gm)].map((k) => k[1]);
        const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
        expect(dup, `${f} ${m[1]}`).toEqual([]);
      }
    }
  });

  it("čeština má všechny texty jako angličtina", () => {
    for (const [g, kv] of Object.entries(en as Dict)) for (const k of Object.keys(kv)) expect((cs as Dict)[g]?.[k], `${g}.${k}`).toBeTypeOf("string");
  });

  it.each(Object.entries({ de, fr, es, it: it_, pl, nl, pt, uk, sk, ja }))("%s: všechny texty, žádný prázdný, proměnné zachované", (_l, d) => {
    for (const [g, kv] of Object.entries(en as Dict)) {
      if (SKIP.has(g)) continue;
      for (const [k, v] of Object.entries(kv)) {
        const t = (d as Dict)[g]?.[k];
        expect(t, `${g}.${k}`).toBeTypeOf("string");
        expect(t!.trim(), `${g}.${k}`).not.toBe("");
        if (k !== "data_hint") expect(vars(t!), `${g}.${k}`).toBe(vars(v));
      }
    }
    for (const [g, kv] of Object.entries(d as Dict))
      for (const k of Object.keys(kv)) expect((en as Dict)[g]?.[k], `navíc ${g}.${k}`).toBeTypeOf("string");
  });
});
