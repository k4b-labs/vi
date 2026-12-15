// Kontrola funkcí novějších než Chrome 119 (nejslabší zařízení: Galaxy Tab S2).
// Doplňuje eslint-plugin-compat a stylelint, které některé věci nepoznají
// (hlavně vnořené CSS bez &).
//
// Povolené výjimky:
// - CSS uvnitř bloku @supports (záložní řešení, které na starém zařízení tiše vypadne),
// - řádek s komentářem "vi-allow-feature" (u JS: funkce je hlídaná podmínkou).
//
// Použití: node scripts/check-features.mjs <složka>

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

const ALLOW = "vi-allow-feature";

/** CSS funkce novější než Chrome 119: [regulární výraz, popis] */
export const CSS_RULES = [
  [/\blight-dark\s*\(/, "light-dark() (Chrome 123)"],
  [/\b(anchor-name|position-anchor|position-try[\w-]*|position-area|anchor-scope)\s*:/, "anchor positioning (Chrome 125)"],
  [/\banchor(-size)?\s*\(/, "anchor() (Chrome 125)"],
  [/\b(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\s*\(\s*from\s/, "relativní syntaxe barev (Chrome 122)"],
  [/\bfield-sizing\s*:/, "field-sizing (Chrome 123)"],
  [/\binterpolate-size\s*:|\bcalc-size\s*\(/, "interpolate-size / calc-size() (Chrome 129)"],
  [/@view-transition\b/, "@view-transition (Chrome 126)"],
  [/:state\s*\(/, ":state() (Chrome 125)"],
  [/\bscroll-state\s*\(/, "scroll-state container queries (Chrome 133)"],
  [/\b(sibling-index|sibling-count)\s*\(/, "sibling-index()/sibling-count() (Chrome 138)"],
  [/(^|[\s:,(])if\s*\(\s*(style|media|supports)\s*\(/, "CSS if() (Chrome 137)"],
  [/\btext-box(-trim|-edge)?\s*:/, "text-box (Chrome 133)"],
  [/@function\b/, "@function (Chrome 139)"],
];

/** JS funkce novější než Chrome 119 */
export const JS_RULES = [
  [/\.(union|intersection|difference|symmetricDifference|isSubsetOf|isSupersetOf|isDisjointFrom)\s*\(/, "metody Set (Chrome 122)"],
  [/\bArray\.fromAsync\b/, "Array.fromAsync (Chrome 121)"],
  [/\bIterator\.(from|prototype)\b/, "iterator helpers (Chrome 122)"],
  [/\.values\(\)\s*\.\s*(map|filter|take|drop|flatMap|reduce|toArray|forEach|some|every|find)\s*\(/, "iterator helpers (Chrome 122)"],
  [/\bPromise\.try\b/, "Promise.try (Chrome 128)"],
  [/\bRegExp\.escape\b/, "RegExp.escape (Chrome 136)"],
  [/\bURL\.parse\b/, "URL.parse (Chrome 126)"],
  [/\bIntl\.DurationFormat\b/, "Intl.DurationFormat (Chrome 129)"],
  [/\bUint8Array\.(fromBase64|fromHex)\b|\.toBase64\s*\(|\.toHex\s*\(/, "Uint8Array base64/hex (Chrome 140)"],
  [/\bError\.isError\b/, "Error.isError (Chrome 134)"],
  [/\bMath\.sumPrecise\b/, "Math.sumPrecise"],
  [/\bscheduler\.yield\b/, "scheduler.yield (Chrome 129)"],
];

/** Odstraní komentáře, zachová počet řádků. */
function stripCssComments(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
}

/** Najde obsah šablon css`...` v souboru TS/JS. Vrací [{ text, line }] (line = řádek začátku, od 1). */
export function extractCssTemplates(source) {
  const out = [];
  const re = /\bcss`/g;
  let m;
  while ((m = re.exec(source))) {
    let i = m.index + 4;
    let text = "";
    while (i < source.length && source[i] !== "`") {
      if (source[i] === "\\") {
        text += source[i] + (source[i + 1] ?? "");
        i += 2;
        continue;
      }
      if (source[i] === "$" && source[i + 1] === "{") {
        // ${...} nahradit mezerou, zachovat konce řádků
        text += " ";
        i++; // přeskočit "$", smyčka začne na "{"
        let depth = 0;
        do {
          if (source[i] === "{") depth++;
          else if (source[i] === "}") depth--;
          text += source[i] === "\n" ? "\n" : " ";
          i++;
        } while (i < source.length && depth > 0);
        continue;
      }
      text += source[i];
      i++;
    }
    out.push({ text, line: source.slice(0, m.index).split("\n").length });
  }
  return out;
}

/**
 * Prověří CSS. Vrací [{ line, message }], line je relativní (od 1).
 * Hlídá: vnořené selektory bez & (pravidlo Vi: vnoření jen s &) a CSS_RULES.
 * Uvnitř @supports se nic nehlásí.
 */
export function checkCss(css) {
  const problems = [];
  const text = stripCssComments(css);
  const lines = text.split("\n");

  // 1) Funkce podle regulárních výrazů, kromě bloků @supports a řádků s výjimkou
  const supportsLines = new Set();
  {
    const stack = [];
    let prelude = "";
    let line = 1;
    for (const ch of text) {
      if (ch === "\n") line++;
      if (ch === "{") {
        const p = prelude.trim();
        const inSupports = stack.includes("supports");
        stack.push(/^@supports\b/.test(p) ? "supports" : inSupports ? "in-supports" : "other");
        prelude = "";
      } else if (ch === "}") {
        stack.pop();
        prelude = "";
      } else if (ch === ";") {
        prelude = "";
      } else {
        prelude += ch;
      }
      if (stack.includes("supports")) supportsLines.add(line);
    }
  }
  lines.forEach((l, idx) => {
    const ln = idx + 1;
    if (supportsLines.has(ln) || css.split("\n")[idx]?.includes(ALLOW)) return;
    for (const [re, msg] of CSS_RULES) if (re.test(l)) problems.push({ line: ln, message: msg });
  });

  // 2) Vnořené selektory bez &
  const stack = []; // "rule" | "at" | "keyframes" | "supports"
  let prelude = "";
  let preludeLine = 1;
  let line = 1;
  for (const ch of text) {
    if (ch === "\n") line++;
    if (ch === "{") {
      const p = prelude.trim();
      if (p.startsWith("@")) {
        stack.push(/^@(-webkit-)?keyframes\b/.test(p) ? "keyframes" : /^@supports\b/.test(p) ? "supports" : "at");
      } else {
        const insideRule = stack.includes("rule");
        const insideKeyframes = stack.includes("keyframes");
        if (insideRule && !insideKeyframes && !stack.includes("supports") && p && !p.includes("&")) {
          problems.push({ line: preludeLine, message: `vnořený selektor bez & ("${p}"), Chrome 119 vyžaduje &` });
        }
        stack.push(insideKeyframes ? "keyframe" : "rule");
      }
      prelude = "";
    } else if (ch === "}") {
      stack.pop();
      prelude = "";
    } else if (ch === ";") {
      prelude = "";
    } else {
      if (!prelude.trim() && ch.trim()) preludeLine = line;
      prelude += ch;
    }
  }
  return problems.sort((a, b) => a.line - b.line);
}

/** Prověří JS/TS kód (mimo šablony css). Vrací [{ line, message }]. */
export function checkJs(source) {
  const problems = [];
  source.split("\n").forEach((l, idx) => {
    if (l.includes(ALLOW)) return;
    const code = l.replace(/\/\/.*$/, "");
    for (const [re, msg] of JS_RULES) if (re.test(code)) problems.push({ line: idx + 1, message: msg });
  });
  return problems;
}

/** Prověří jeden soubor podle přípony. */
export function checkSource(source, filename) {
  if (filename.endsWith(".css")) return checkCss(source);
  const problems = checkJs(source);
  for (const { text, line } of extractCssTemplates(source)) {
    for (const p of checkCss(text)) problems.push({ line: line + p.line - 1, message: p.message });
  }
  return problems.sort((a, b) => a.line - b.line);
}

function walk(dir) {
  const files = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files.push(...walk(p));
    else if (/\.(ts|js|mjs|css)$/.test(name) && !name.endsWith(".d.ts")) files.push(p);
  }
  return files;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const root = process.argv[2] ?? "src";
  let count = 0;
  for (const file of walk(root)) {
    for (const p of checkSource(readFileSync(file, "utf8"), file)) {
      console.error(`${relative(process.cwd(), file)}:${p.line}  ${p.message}`);
      count++;
    }
  }
  if (count) {
    console.error(`\n${count} funkcí novějších než Chrome 119. Použij starší zápis, @supports, nebo "${ALLOW}" se zdůvodněním.`);
    process.exit(1);
  }
  console.log("Kontrola Chrome 119: v pořádku.");
}
