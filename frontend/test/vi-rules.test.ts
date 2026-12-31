// Vyřešené věci, které musí platit u všech karet (docs/RESENI.md, oddíl „Řešení platí všude“). Každé pravidlo má jeden
// sdílený díl; test najde místo, kde si ho karta dělá sama. Výjimku sem nepřidávat, použít sdílený díl.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const files = (readdirSync("src", { recursive: true }) as string[])
  .map((f) => `src/${f.replace(/\\/g, "/")}`)
  .filter((f) => f.endsWith(".ts") && !f.startsWith("src/dev/"));
const src = new Map(files.map((f) => [f, readFileSync(f, "utf8").replace(/\r\n/g, "\n")]));
/** Soubory s výrazem mimo povolené místo: „soubor:řádek“. */
const found = (re: RegExp, allowed: string[] = []) =>
  [...src].filter(([f]) => !allowed.includes(f)).flatMap(([f, t]) => t.split("\n").flatMap((l, i) => (!/^\s*(\/\/|\*|\/\*)/.test(l) && re.test(l) ? [`${f}:${i + 1}`] : [])));

describe("vyřešené věci platí u všech karet", () => {
  it("posuvník jen sdílený (sliderGuard), ať se nepohne při rolování", () => {
    expect(found(/type="range"(?!\])/, ["src/parts/slider.ts"])).toEqual([]);
  });

  it("vzhled zapnutého tlačítka se nezapíná po kartách (O266)", () => {
    expect(found(/presetsOnBg|presetsPlain|onBg\b/)).toEqual([]);
  });

  it("zapnuté tlačítko je bílé, ne v barvě palety nebo stavu", () => {
    const bad: string[] = [];
    for (const [f, t] of src) {
      if (!/^src\/(cards|parts)\//.test(f) || f.includes("-editor")) continue;
      const css = t.replace(/\$\{(?:tv|stateText)\("([^"]+)"\)\}/g, "TV_$1").replace(/\$\{[^{}]*\}/g, "X");
      for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const sel = m[1].trim().split("\n").pop()!.trim();
        // .itools = lišta kreslení v editoru schématu, není na kartě.
        if (/\.(on|active)$/.test(sel) && !sel.includes(".itools") && /background:[^;]*TV_color-(accent|heat|cool)/.test(m[2])) bad.push(`${f} ${sel}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("číslo přes sdílený zápis (žádné -0, desetinná čárka podle jazyka)", () => {
    expect(found(/toFixed\([^)]*\)\.replace\("\.", ","\)/)).toEqual([]);
  });

  it("velikost ikony jen přes --vi-icon-size (--mdc-icon-size vi-icon přepíše, ikona pak není na středu; O301)", () => {
    expect(found(/--mdc-icon-size/, ["src/core/vi-icon.ts"])).toEqual([]);
  });

  it("„před 5 min“ počítá od skutečné změny, ne od návratu z nedostupnosti (changedAt, O349)", () => {
    expect(found(/relTime\([^,]*last_changed/)).toEqual([]);
  });

  it("název se nepřevádí na malá písmena", () => {
    expect(found(/\$\{[^}]*\bname\.toLowerCase\(\)\}/)).toEqual([]);
  });

  it("odběr z integrace vi/ jen přes keepSubscribed (restart HA)", () => {
    const bad = [...src].filter(([f, t]) => f !== "src/core/keep-subscribed.ts" && /subscribeMessage\s*(?:<[^(]*>)?\([\s\S]{0,400}?type: "vi\//.test(t)).map(([f]) => f);
    expect(bad).toEqual([]);
  });

  it("vypínač nesmaže nastavení pod sebou, schová ho (keepSwitch, O272)", () => {
    // Zapnutí vytvoří hodnotu jinou než true / "text" a vypnutí ji smaže = nastavení by se ztratilo.
    const re = /switch(?:Field|Block)\(\{(?:(?!Field\(|Block\()[\s\S]){0,400}?onChange: \((\w+)\) => (?:\{\s*)?this\.set\("[^"]+", \1 \? (?!undefined|true\b|false\b|")(?:(?!onChange|\n\n)[\s\S]){1,200}? : undefined\)/g;
    expect([...src].flatMap(([f, x]) => [...x.matchAll(re)].map((m) => `${f}: ${m[0].slice(-90)}`))).toEqual([]);
  });

  it("hodnota u pravého okraje má text vpravo jen ze sdíleného dílu (O269)", () => {
    expect(found(/\.val:last-child[^{]*\{/)).toEqual([]);
    expect(src.get("src/parts/parts-styles.ts")).toContain(".val[data-end]");
  });

  it("ikona hodnoty je v řádku s číslem, jen ve sdíleném dílu (O292)", () => {
    expect([...src].filter(([, t]) => /class="vicon"/.test(t)).map(([f]) => f)).toEqual(["src/parts/values.ts"]);
  });

  it("zámek má tlačítka v pořadí Odemknout, Zamknout ze sdíleného LOCK_BUTTONS (O322)", () => {
    expect(found(/\["lock", "unlock"[,\]]/, ["src/core/entity-actions.ts"])).toEqual([]);
  });

  it("lišty telefonu jen přes core/safe-area.ts, samotné env() v aplikaci HA nestačí (O366)", () => {
    expect(found(/env\(safe-area/, ["src/core/safe-area.ts"])).toEqual([]);
  });

  it("pořadí se mění úchytem ⠿, ne tažením prohlížeče", () => {
    expect(found(/draggable="true"|dragstart/)).toEqual([]);
  });

  it("styly mají všechny závorky (utržená závorka tiše zruší vzhled karty)", () => {
    const bad: string[] = [];
    for (const [f, t] of src)
      for (const m of t.matchAll(/\bcss`((?:\$\{[^{}]*\}|[^`])*)`/g)) {
        const body = m[1].replace(/\$\{[^{}]*\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
        if (body.split("{").length !== body.split("}").length) bad.push(f);
      }
    expect(bad).toEqual([]);
  });
});
