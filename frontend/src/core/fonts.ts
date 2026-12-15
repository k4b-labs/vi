// Písma na výběr v celé Vi (24. 11. 2026): hodnoty a popisky. Soubory jsou v integraci
// (custom_components/vi/frontend/fonts, licence SIL OFL 1.1, staženo z Google Fonts), načítají se z HA vedle
// vi.js – žádný požadavek na internet. Jen latinka a latinka rozšířená (čeština). @font-face se vloží do
// dokumentu jednou; prohlížeč stáhne soubor až ve chvíli, kdy písmo něco opravdu použije.

/** Volby písma: název pro uživatele a hodnota font-family (vlastní názvy „Vi …“, nepletou se se systémem). */
export const FONT_CHOICES: { id: string; label: string; family: string }[] = [
  { id: "inter", label: "Inter (tenké)", family: "'Vi Inter', sans-serif" },
  { id: "manrope", label: "Manrope", family: "'Vi Manrope', sans-serif" },
  { id: "outfit", label: "Outfit", family: "'Vi Outfit', sans-serif" },
  { id: "nunito", label: "Nunito (oblé)", family: "'Vi Nunito', sans-serif" },
  { id: "space", label: "Space Grotesk", family: "'Vi Space Grotesk', sans-serif" },
  { id: "orbitron", label: "Orbitron (displej)", family: "'Vi Orbitron', sans-serif" },
];

const FACES: { family: string; weight: number; file: string; range: string }[] = [
  { family: "Vi Inter", weight: 200, file: "inter-200-latin-ext.woff2", range: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" },
  { family: "Vi Inter", weight: 200, file: "inter-200-latin.woff2", range: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" },
  { family: "Vi Manrope", weight: 200, file: "manrope-200-latin-ext.woff2", range: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" },
  { family: "Vi Manrope", weight: 200, file: "manrope-200-latin.woff2", range: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" },
  { family: "Vi Nunito", weight: 300, file: "nunito-300-latin-ext.woff2", range: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" },
  { family: "Vi Nunito", weight: 300, file: "nunito-300-latin.woff2", range: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" },
  { family: "Vi Orbitron", weight: 400, file: "orbitron-400-latin.woff2", range: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" },
  { family: "Vi Outfit", weight: 200, file: "outfit-200-latin-ext.woff2", range: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" },
  { family: "Vi Outfit", weight: 200, file: "outfit-200-latin.woff2", range: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" },
  { family: "Vi Space Grotesk", weight: 300, file: "space-grotesk-300-latin-ext.woff2", range: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" },
  { family: "Vi Space Grotesk", weight: 300, file: "space-grotesk-300-latin.woff2", range: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" },
];

let done = false;

/** Vloží @font-face všech písem Vi do dokumentu (jednou). Písmo platí i ve stínovém DOM karet. */
export function ensureFonts(): void {
  if (done || typeof document === "undefined") return;
  done = true;
  // Složka vi.js (např. /vi_static/); v ukázce bez integrace se soubory nenajdou a zůstane záložní písmo.
  const base = import.meta.url.replace(/[^/]*$/, "");
  const css = FACES.map(
    (f) => `@font-face{font-family:'${f.family}';font-style:normal;font-weight:100 900;font-display:swap;src:url(${base}fonts/${f.file}) format('woff2');unicode-range:${f.range};}`,
  ).join("");
  const el = document.createElement("style");
  el.id = "vi-fonts";
  el.textContent = css;
  document.head.appendChild(el);
}
