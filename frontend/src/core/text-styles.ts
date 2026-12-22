// Sdílený díl: písmo jednotlivých textů karty (23. 11. 2026, Vzhled → Písmo).
// U každého textu: font, velikost, tloušťka, barva a posun X / Y. Zápis v YAML:
//   fonts:
//     name: { size: 26px, weight: 700, color: "#ffcf6b", x: 4, y: -2 }
// Karta z toho sestaví styl pro své prvky (selektor podle id textu). Hodnoty se ověří, nic
// neplatného se do stylu nedostane; prázdné pole = výchozí vzhled (tokeny Vi).
import type { TokenName } from "../tokens/tokens";

export interface TextStyle {
  family?: string;
  size?: string | number;
  weight?: string | number;
  color?: string;
  x?: number;
  y?: number;
}

/** Text karty: id, popisek v editoru, selektor ve Shadow DOM a token výchozích hodnot. */
export interface TextSpec {
  id: string;
  label: string;
  selector: string;
  /** Token velikosti a tloušťky, ze kterého se bere výchozí hodnota (jen pro zobrazení v editoru). */
  sizeToken?: TokenName;
  weightToken?: TokenName;
  /** Rozsah velikosti v px místo rozsahu tokenu (popisky os grafu 3–25). */
  sizeRange?: [number, number];
  /** Text je v SVG (barva přes fill). */
  svg?: boolean;
}

const SIZE = /^\d+(\.\d+)?(px|em|rem|%)?$/;
const COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|[a-z]+)$/i;
const FAMILY = /^[\w\s,'"-]{1,80}$/;
const WEIGHT = /^([1-9]00|normal|bold)$/;

const num = (v: unknown): number | undefined => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.max(-200, Math.min(200, n)) : undefined;
};

/** Deklarace CSS pro jeden text (prázdný řetězec, když nic není nastavené). */
export function textDeclarations(s: TextStyle | undefined, svg = false): string {
  if (!s || typeof s !== "object") return "";
  const out: string[] = [];
  const size = s.size === undefined ? "" : String(s.size).trim();
  if (size && SIZE.test(size)) out.push(`font-size: ${/\d$/.test(size) ? `${size}px` : size}`);
  const weight = s.weight === undefined ? "" : String(s.weight).trim();
  if (weight && WEIGHT.test(weight)) out.push(`font-weight: ${weight}`);
  const family = (s.family ?? "").trim();
  if (family && FAMILY.test(family)) out.push(`font-family: ${family}`);
  const color = (s.color ?? "").trim();
  if (color && COLOR.test(color)) out.push(svg ? `fill: ${color}` : `color: ${color}`);
  const x = num(s.x);
  const y = num(s.y);
  if (x || y) out.push(`display: inline-block`, `transform: translate(${x ?? 0}px, ${y ?? 0}px)`);
  return out.join("; ");
}

/** Styl pro texty karty z konfigurace `fonts` (a dalších zdrojů, např. předvoleb). */
export function textStylesCss(entries: { selector: string; style: TextStyle | undefined; svg?: boolean }[]): string {
  return entries
    .map((e) => {
      const d = textDeclarations(e.style, e.svg);
      // Vlastní písmo vždy vyhraje nad výchozími styly karty (koment O64: `.card.min.tight .mname` ho
      // přebíjelo). `:is(.card, #vi-text)` má přednost jako id, přitom vybírá jen `.card` (Chrome 88+).
      // `display` (kvůli posunu) zůstává na původní přednosti, ať nepřebije skrytí prvku kartou.
      const list = e.selector.split(",").map((x) => x.trim());
      const sel = list.map((x) => `:host .card:is(.card, #vi-text) ${x}`).join(", ");
      const decl = d.split("; ").filter((x) => x && !x.startsWith("display:"));
      const disp = d.includes("display: inline-block") ? `\n${list.map((x) => `:host .card ${x}`).join(", ")} { display: inline-block }` : "";
      return d ? `${sel} { ${decl.join("; ")} }${disp}` : "";
    })
    .filter(Boolean)
    .join("\n");
}

/** Má nějaký text vlastní písmo? */
export function hasTextStyles(fonts: unknown): boolean {
  if (!fonts || typeof fonts !== "object") return false;
  return Object.values(fonts as Record<string, unknown>).some((s) => s && typeof s === "object" && Object.keys(s as object).length > 0);
}
