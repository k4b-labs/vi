import { describe, expect, it } from "vitest";
import { checkCss, checkJs, checkSource } from "../scripts/check-features.mjs";

describe("kontrola Chrome 119: CSS", () => {
  it("povolí vnoření s &", () => {
    expect(checkCss(`.card { color: red; & .title { color: blue; } &:hover { opacity: .5; } }`)).toEqual([]);
  });

  it("nahlásí vnoření bez &", () => {
    const p = checkCss(`.card {\n  color: red;\n  .title { color: blue; }\n  span { color: green; }\n}`);
    expect(p.map((x) => x.line)).toEqual([3, 4]);
    expect(p[0].message).toContain("bez &");
  });

  it("nevadí @media a @container uvnitř pravidla ani obsah @keyframes", () => {
    expect(
      checkCss(`.a { @media (min-width: 300px) { & .b { gap: 1px; } } }
        @container card (min-width: 560px) { .x { gap: 2px; } }
        @keyframes hue { from { filter: none; } 50% { opacity: 1; } to { filter: none; } }`),
    ).toEqual([]);
  });

  it("nahlásí light-dark(), anchor positioning a relativní barvy", () => {
    const msgs = checkCss(`.a { color: light-dark(#000, #fff); anchor-name: --x; background: rgb(from red r g b / .5); }`).map(
      (x) => x.message,
    );
    expect(msgs.join(" | ")).toMatch(/light-dark/);
    expect(msgs.join(" | ")).toMatch(/anchor/);
    expect(msgs.join(" | ")).toMatch(/relativní/);
  });

  it("povolí novou funkci uvnitř @supports (záložní řešení)", () => {
    expect(checkCss(`.a { color: #fff; }\n@supports (color: light-dark(#000, #fff)) {\n  .a { color: light-dark(#000, #fff); }\n}`)).toEqual([]);
  });

  it("povolí funkce do Chrome 119", () => {
    expect(
      checkCss(`.a { container-type: inline-size; backdrop-filter: blur(22px) saturate(140%);
        background: color-mix(in srgb, var(--vi-color-accent-1, #35c6ff) 40%, transparent); }
        .a:has(.b) { gap: 4px; }`),
    ).toEqual([]);
  });
});

describe("kontrola Chrome 119: JS", () => {
  it("nahlásí metody Set, Array.fromAsync a Promise.try", () => {
    const p = checkJs(`const a = s.union(t);\nconst b = await Array.fromAsync(x);\nPromise.try(f);`);
    expect(p.map((x) => x.line)).toEqual([1, 2, 3]);
  });

  it("respektuje výjimku vi-allow-feature", () => {
    expect(checkJs(`if ("union" in Set.prototype) a.union(b); // vi-allow-feature: hlídáno podmínkou`)).toEqual([]);
  });

  it("povolí běžný kód", () => {
    expect(checkJs(`const x = arr.toSorted(); const g = Object.groupBy(arr, f); const { promise } = Promise.withResolvers();`)).toEqual([]);
  });
});

describe("kontrola Chrome 119: šablony Lit", () => {
  it("najde CSS v css`` a vrátí správný řádek souboru", () => {
    const src = `import { css } from "lit";\nexport const s = css\`\n  .card {\n    .title { color: \${x}; }\n  }\n\`;`;
    expect(checkSource(src, "card.ts")).toEqual([{ line: 4, message: expect.stringContaining("bez &") }]);
  });
});
