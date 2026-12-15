// Přizpůsobení jedné karty z YAML (DESIGN.md, kapitola „Přizpůsobení karet“):
//   style: tokeny jen pro tuto kartu (vlastní vzhled; platí při vypnutém Převzít výchozí vzhled)
//   css:   vlastní CSS proti stálým názvům částí karty
import { cssVar, type TokenName } from "../tokens/tokens";
import { sanitize } from "../tokens/engine";

/** Ověří tokeny karty: jen známé názvy a bezpečné hodnoty. */
export function cardTokens(style: unknown): Partial<Record<TokenName, string>> {
  return style && typeof style === "object" ? sanitize(style as Record<string, unknown>) : {};
}

/** Nastaví tokeny karty na hostitelský prvek (přebijí zděděné hodnoty z Nastavení Vi). */
export function applyCardTokens(host: HTMLElement, tokens: Partial<Record<TokenName, string>>, previous: string[]): string[] {
  for (const name of previous) host.style.removeProperty(name);
  const set: string[] = [];
  for (const [name, value] of Object.entries(tokens)) {
    const prop = cssVar(name as TokenName);
    host.style.setProperty(prop, value as string);
    set.push(prop);
  }
  return set;
}

/**
 * Vyčistí vlastní CSS: zahodí @import a adresy mimo HA (žádné požadavky na internet)
 * a znaky, které by ukončily styl. CSS se vkládá přes CSSStyleSheet, ne jako HTML.
 */
export function sanitizeCss(css: unknown): string {
  if (typeof css !== "string") return "";
  return css
    .slice(0, 20000)
    .replace(/@import[^;]*;?/gi, "")
    .replace(/url\(\s*(['"]?)\s*(https?:|\/\/|data:text|javascript:)[^)]*\)/gi, "none")
    .replace(/<\/?style/gi, "");
}

const sheets = new WeakMap<ShadowRoot, { base: CSSStyleSheet[]; custom?: CSSStyleSheet }>();

/** Vloží vlastní CSS do Shadow DOM karty za styly karty (vlastní CSS vyhrává). */
export function applyCustomCss(root: ShadowRoot | HTMLElement | null, css: string): void {
  if (!root || !(root instanceof ShadowRoot) || !("adoptedStyleSheets" in root)) return;
  let entry = sheets.get(root);
  if (!entry) {
    entry = { base: [...root.adoptedStyleSheets] };
    sheets.set(root, entry);
  }
  if (!css) {
    if (entry.custom) root.adoptedStyleSheets = entry.base;
    entry.custom = undefined;
    return;
  }
  try {
    const sheet = entry.custom ?? new CSSStyleSheet();
    sheet.replaceSync(css);
    entry.custom = sheet;
    root.adoptedStyleSheets = [...entry.base, sheet];
  } catch (err) {
    console.warn("Vi: vlastní CSS karty se nepodařilo použít.", err);
  }
}
