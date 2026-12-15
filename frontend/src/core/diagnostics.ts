// Diagnostika pro sondy: čte skutečné hodnoty z prohlížeče, ne ze snímků obrazovky.
import { cssVar, type TokenName } from "../tokens/tokens";

/** Hodnota tokenu tak, jak ji vidí daný prvek (včetně dědění do Shadow DOM). */
export function readToken(el: Element, name: TokenName): string {
  return getComputedStyle(el).getPropertyValue(cssVar(name)).trim() || "–";
}

/** Barva pozadí stránky HA (proměnná motivu) a skutečná barva <body>. */
export function readPageColors(): { themeBackground: string; bodyBackground: string } {
  const root = getComputedStyle(document.documentElement);
  return {
    themeBackground: root.getPropertyValue("--primary-background-color").trim() || "–",
    bodyBackground: getComputedStyle(document.body).backgroundColor || "–",
  };
}
