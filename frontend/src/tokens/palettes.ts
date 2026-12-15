// Palety Vi (DESIGN.md, Nastavení Vi, „1. Barevné sady“).
// Paleta = sada barevných tokenů, které k sobě ladí: akcenty, panel, záře kolem karty a stín.
// Stejné palety jsou v editoru každé karty (Vzhled) i v Nastavení Vi. Po výběru jde každou
// barvu dál upravit; paleta je jen rychlý start.
import type { TokenName, TokenValues } from "./tokens";

/** Skupiny v nabídce, v tomto pořadí. */
/** Skupiny v nabídce: od tmavých ke světlým (rozhodnutí uživatele o řazení, 21. 11. 2026). */
export const PALETTE_GROUPS = ["dark", "space", "espresso", "milky", "earth", "pastel", "light", "bright"] as const;
export type PaletteGroup = (typeof PALETTE_GROUPS)[number];

export interface Palette {
  id: string;
  /** Skupina v nabídce. */
  group: PaletteGroup;
  /** Odvozená paleta: základ (mléčné sklo / espresso) a paleta, ze které má barvy. */
  base?: "milk" | "espresso" | "paper";
  from?: string;
  tokens: TokenValues;
}

/** Neprůhledný podklad plného povrchu: tmavý základ #16181e tónovaný barvou (rgb) v poměru t. */
const solidBase = (rgb: number[], t: number): string =>
  `#${[22, 24, 30].map((v, i) => Math.round(v + (rgb[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
const rgbaOf = (c: string): number[] => (c.match(/[\d.]+/g) ?? ["22", "24", "30"]).slice(0, 3).map(Number);

const dark = (
  id: string,
  a1: string,
  a2: string,
  a3: string,
  panel: string,
  shadow: string,
  extra: TokenValues = {},
): Palette => ({
  id,
  group: "dark",
  tokens: {
    "color-accent-1": a1,
    "color-accent-2": a2,
    "color-accent-3": a3,
    "color-panel": panel,
    "color-surface-base": solidBase(rgbaOf(panel), 0.5),
    "glow-aura-color": a2,
    "shadow-card": `0 12px 32px ${shadow}`,
    ...extra,
  },
});

/** Světlá paleta: povrch je tónované světlé sklo (rgb), text tmavý; ovládací plochy tmavé průsvitné. */
const light = (
  id: string,
  surface: [number, number, number],
  text: string,
  a1: string,
  a2: string,
  a3: string,
  shadow: [number, number, number],
  group: PaletteGroup = "light",
): Palette => {
  const [r, g, b] = surface;
  const [sr, sg, sb] = shadow;
  const tr = parseInt(text.slice(1, 3), 16);
  const tg = parseInt(text.slice(3, 5), 16);
  const tb = parseInt(text.slice(5, 7), 16);
  return {
    id,
    group,
    tokens: {
      "color-accent-1": a1,
      "color-accent-2": a2,
      "color-accent-3": a3,
      "color-text": text,
      "color-text-muted": `rgba(${tr}, ${tg}, ${tb}, 0.62)`,
      "color-border": "rgba(0, 0, 0, 0.10)",
      "color-highlight": "rgba(255, 255, 255, 0.60)",
      "color-surface-1": `rgba(${r}, ${g}, ${b}, 0.86)`,
      "color-surface-2": `rgba(${r}, ${g}, ${b}, 0.78)`,
      "color-surface-3": `rgba(${r}, ${g}, ${b}, 0.72)`,
      "color-surface-base": `rgb(${r}, ${g}, ${b})`,
      "color-panel": `rgba(${tr}, ${tg}, ${tb}, 0.07)`,
      "color-panel-border": "rgba(0, 0, 0, 0.05)",
      "color-control": "rgba(0, 0, 0, 0.06)",
      "color-tile": "rgba(0, 0, 0, 0.05)",
      "color-track": "rgba(0, 0, 0, 0.10)",
      "color-tick": "rgba(0, 0, 0, 0.35)",
      "color-disabled": "rgba(255, 255, 255, 0.50)",
      "status-off": "rgba(0, 0, 0, 0.30)",
      "glow-aura-color": a2,
      "shadow-card": `0 12px 32px rgba(${sr}, ${sg}, ${sb}, 0.18)`,
    },
  };
};

/** Vesmírná paleta: tmavé sklo tónované do barvy (rgb) s výraznými akcenty a září. */
const space = (id: string, a1: string, a2: string, a3: string, panel: string, tint: [number, number, number]): Palette => {
  const [r, g, b] = tint;
  return {
    ...dark(id, a1, a2, a3, panel, `rgba(${Math.round(r / 4)}, ${Math.round(g / 4)}, ${Math.round(b / 4)}, 0.55)`, {
      "color-surface-1": `rgba(${r}, ${g}, ${b}, 0.22)`,
      "color-surface-2": `rgba(${r}, ${g}, ${b}, 0.10)`,
      "color-surface-3": `rgba(${r}, ${g}, ${b}, 0.05)`,
      "color-border": `rgba(${r}, ${g}, ${b}, 0.35)`,
      "color-surface-base": solidBase([r, g, b], 0.1),
    }),
    group: "space",
  };
};

const BASE: Palette[] = [
  // Reference: azurová → růžová → jantarová
  dark("night", "#35c6ff", "#ff4fa3", "#ffb43a", "rgba(10, 12, 20, 0.38)", "rgba(0, 0, 0, 0.35)"),
  dark("dawn", "#ff9a8b", "#ff6a88", "#ffd36e", "rgba(30, 12, 20, 0.40)", "rgba(60, 10, 30, 0.40)"),
  dark("sunset", "#ff7a59", "#ff3d71", "#ffc15e", "rgba(28, 10, 16, 0.42)", "rgba(40, 5, 15, 0.40)"),
  dark("forest", "#7ed957", "#2fbf71", "#e6c35c", "rgba(8, 20, 12, 0.42)", "rgba(0, 20, 8, 0.40)"),
  dark("ocean", "#4dd0e1", "#1e88e5", "#80deea", "rgba(6, 16, 28, 0.42)", "rgba(0, 10, 30, 0.40)"),
  dark("pastel", "#a5d8ff", "#ffc9de", "#ffe8a3", "rgba(20, 20, 30, 0.34)", "rgba(0, 0, 0, 0.30)"),
  dark("neon", "#00f0ff", "#ff00e5", "#b2ff00", "rgba(6, 0, 16, 0.50)", "rgba(40, 0, 60, 0.50)"),
  dark("graphite", "#cfd8dc", "#b0bec5", "#90a4ae", "rgba(16, 18, 22, 0.50)", "rgba(0, 0, 0, 0.45)"),
  dark("contrast", "#00e5ff", "#ffea00", "#ff9100", "rgba(0, 0, 0, 0.70)", "rgba(0, 0, 0, 0.60)", {
    "color-text": "#ffffff",
    "color-text-muted": "rgba(255, 255, 255, 0.85)",
    "color-border": "rgba(255, 255, 255, 0.55)",
  }),
  // Mléčné sklo: světlé průsvitné sklo s bílým textem (základ skupiny Mléčné).
  { ...dark("milk", "#9fd3ff", "#f5a3d0", "#ffd59e", "rgba(255, 255, 255, 0.12)", "rgba(0, 0, 0, 0.25)", {
    "color-surface-1": "rgba(255, 255, 255, 0.34)",
    "color-surface-2": "rgba(255, 255, 255, 0.20)",
    "color-surface-3": "rgba(255, 255, 255, 0.14)",
    "color-surface-base": "#3c3f47",
  }), group: "milky" },
  // Světlé palety: světlé sklo tónované do barvy palety a tmavý text (základ nemusí být tmavý).
  light("paper", [255, 255, 255], "#1d2230", "#2f80ed", "#e2477b", "#f2994a", [20, 30, 60]),
  light("latte", [250, 243, 235], "#3b2f26", "#d9a066", "#b5652e", "#e8c39e", [60, 35, 15]),
  light("apricot", [255, 243, 236], "#3d2418", "#ffab91", "#e0603a", "#ffd180", [70, 30, 15]),
  light("meadow", [240, 248, 238], "#20321f", "#8bc34a", "#3f8f4a", "#d4e157", [20, 50, 20]),
  light("glacier", [238, 246, 252], "#16324a", "#4fc3f7", "#1f6fb2", "#b3e5fc", [15, 40, 70]),
  light("lavender", [245, 240, 252], "#2e2440", "#b39ddb", "#7e57c2", "#f8bbd0", [40, 20, 70]),
  light("porcelain", [246, 247, 249], "#22262e", "#90a4ae", "#455a64", "#cfd8dc", [30, 35, 45]),

  // Zemité: teplé krémové a hnědé tóny (inspirace klidnými přírodními barvami, vlastní barvy a názvy)
  light("cream", [255, 253, 248], "#2b2118", "#c8a27a", "#8a6435", "#e6cfa8", [70, 50, 25], "earth"),
  light("caramel", [250, 240, 226], "#3a2614", "#e0a96d", "#a8612a", "#f3d29b", [70, 40, 15], "earth"),
  light("olive", [244, 245, 234], "#2a2e1c", "#b5b77a", "#6b7a3a", "#d9c98c", [40, 45, 20], "earth"),
  light("terracotta", [251, 238, 232], "#3a1f17", "#e8a38c", "#b4523a", "#f0c9a0", [70, 30, 20], "earth"),
  {
    ...dark("espresso", "#d8c3a5", "#c98a7a", "#a89f80", "rgba(20, 14, 10, 0.50)", "rgba(0, 0, 0, 0.45)", {
      "color-text": "#f3e9dc",
      "color-text-muted": "rgba(243, 233, 220, 0.62)",
      "color-surface-1": "rgba(216, 195, 165, 0.16)",
      "color-surface-2": "rgba(216, 195, 165, 0.08)",
      "color-surface-3": "rgba(216, 195, 165, 0.05)",
      "color-border": "rgba(216, 195, 165, 0.22)",
      "color-surface-base": "#201913",
    }),
    group: "espresso",
  },

  // Pastelové: světlé jemné barvy
  light("mint", [238, 250, 245], "#1f3a33", "#a8e6cf", "#3fa58a", "#ffd3b6", [20, 60, 50], "pastel"),
  light("candy", [253, 240, 246], "#3d2233", "#ffc8dd", "#d45f97", "#bde0fe", [70, 30, 50], "pastel"),
  light("vanilla", [255, 250, 235], "#3b3220", "#ffe5a8", "#c99a2e", "#ffcfd2", [70, 55, 20], "pastel"),
  light("lilac", [246, 242, 253], "#2f2645", "#cdb4db", "#8b6bbd", "#a2d2ff", [45, 30, 70], "pastel"),
  light("sky", [240, 247, 255], "#1c2f45", "#a2d2ff", "#3a86c8", "#caffbf", [20, 40, 70], "pastel"),

  // Vesmírné: hluboké tmavé sklo tónované do barvy, výrazné akcenty a záře
  space("nebula", "#7b2ff7", "#f107a3", "#ff8fab", "rgba(12, 4, 24, 0.55)", [123, 47, 247]),
  space("galaxy", "#4361ee", "#b5179e", "#4cc9f0", "rgba(5, 8, 30, 0.55)", [67, 97, 238]),
  space("aurora", "#00f5d4", "#9b5de5", "#00bbf9", "rgba(2, 16, 22, 0.55)", [0, 200, 180]),
  space("mars", "#ff7b54", "#d7263d", "#ffb26b", "rgba(24, 6, 4, 0.55)", [215, 38, 61]),
  space("stardust", "#f9d77e", "#e8b04a", "#c0c0ff", "rgba(6, 8, 24, 0.60)", [90, 100, 200]),
];

// ---------- odvozené palety: stejný základ, barvy z jiné palety (21. 11. 2026) ----------

const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
/** Relativní jas barvy (WCAG). */
function luminance(hex: string): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexRgb(hex);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const mixWhite = (hex: string, amount: number) => toHex(hexRgb(hex).map((v) => v + (255 - v) * amount));
/** Na světlém základu musí být barva stavu čitelná: příliš světlou ztmaví. */
const mixBlack = (hex: string, amount: number) => toHex(hexRgb(hex).map((v) => v * (1 - amount)));
const readableOnLight = (hex: string) => (luminance(hex) > 0.3 ? mixBlack(hex, 0.45) : hex);
/** Na tmavém základu musí být barva čitelná: příliš tmavou zesvětlí. */
const readableOnDark = (hex: string) => (luminance(hex) < 0.22 ? mixWhite(hex, 0.45) : hex);

const byId = (id: string) => BASE.find((p) => p.id === id)!;
const accents = (p: Palette): [string, string, string] => [
  p.tokens["color-accent-1"]!,
  p.tokens["color-accent-2"]!,
  p.tokens["color-accent-3"]!,
];
const ACCENT_KEYS = ["color-accent-1", "color-accent-2", "color-accent-3", "glow-aura-color"];
/** Tokeny základu bez akcentů a záře (ty dodá zdrojová paleta). */
const baseOf = (id: string): TokenValues =>
  Object.fromEntries(Object.entries(byId(id).tokens).filter(([k]) => !ACCENT_KEYS.includes(k))) as TokenValues;

/** Barva (#hex, rgb(), rgba()) posunutá k odstínu hex v poměru t; průhlednost zůstane. */
function tint(color: string, hex: string, t: number): string {
  const [r, g, b, a] = color.startsWith("#") ? [...hexRgb(color), 1] : (color.match(/[\d.]+/g) ?? []).map(Number);
  const [tr, tg, tb] = hexRgb(hex);
  const m = (v: number, w: number) => Math.round(v + (w - v) * t);
  const rgb = `${m(r, tr)}, ${m(g, tg)}, ${m(b, tb)}`;
  return a === undefined || a === 1 ? `rgb(${rgb})` : `rgba(${rgb}, ${a})`;
}

/**
 * Odvozené palety jedné skupiny (Mléčné, Espresso, Světlé barevné) mají stejný základ. Aby se od sebe
 * lišily i na kartách, které akcenty skoro neukazují (Světlo má barvu žárovky), je povrch, podklad
 * a okraj jemně tónovaný do barvy palety (22. 11. 2026: „některé palety nereagují“).
 */
const TINT: Record<"milk" | "espresso" | "paper", { surface: number; base: number; border: number; panel: number; accent: 0 | 1 }> = {
  // 22. 11. 2026: tónování o trochu výraznější, ale pořád jemné i sytější palety.
  milk: { surface: 0.45, base: 0.3, border: 0.55, panel: 0.35, accent: 1 },
  espresso: { surface: 0.55, base: 0.24, border: 0.55, panel: 0.22, accent: 1 },
  paper: { surface: 0.15, base: 0.15, border: 0.45, panel: 0.3, accent: 0 },
};
function tinted(base: "milk" | "espresso" | "paper", a: [string, string, string]): TokenValues {
  const b = baseOf(base) as Record<string, string>;
  const k = TINT[base];
  const hex = a[k.accent];
  const out: Record<string, string> = {};
  for (const n of ["color-surface-1", "color-surface-2", "color-surface-3"]) if (b[n]) out[n] = tint(b[n], hex, k.surface);
  if (b["color-surface-base"]) out["color-surface-base"] = tint(b["color-surface-base"], hex, k.base);
  out["color-border"] = tint(b["color-border"] ?? "rgba(255, 255, 255, 0.22)", hex, k.border);
  if (b["color-panel"]) out["color-panel"] = tint(b["color-panel"], hex, k.panel);
  return out as TokenValues;
}

function variant(base: "milk" | "espresso" | "paper", src: Palette | { id: string }, a: [string, string, string]): Palette {
  return {
    id: `${base}-${src.id}`,
    group: base === "milk" ? "milky" : base === "espresso" ? "espresso" : "bright",
    base,
    from: src.id,
    tokens: {
      ...baseOf(base),
      ...tinted(base, a),
      "color-accent-1": a[0],
      "color-accent-2": a[1],
      "color-accent-3": a[2],
      "glow-aura-color": a[1],
    },
  };
}

// Mléčné sklo se zemitými, světlými a pastelovými barvami. Na mléčném skle s bílým textem se jako barva stavu bere
// světlejší akcent zdroje (tmavě hnědá by nebyla čitelná).
// Sytější mléčné palety z výrazných barev (ocean, sunset, forest, nebula) – 22. 11. 2026.
const MILK_FROM = ["cream", "caramel", "olive", "terracotta", "apricot", "meadow", "sky", "lilac", "candy", "ocean", "sunset", "forest", "nebula"];
const MILK_VARIANTS = MILK_FROM.map((id) => {
  const [a1, , a3] = accents(byId(id));
  return variant("milk", byId(id), [a3, a1, mixWhite(a1, 0.3)]);
});

// Espresso s barvami zemitých, světlých i tmavých palet; tmavé barvy se zesvětlí.
const ESPRESSO_FROM = [
  "cream", "caramel", "olive", "terracotta",
  "paper", "latte", "apricot", "meadow", "glacier", "lavender", "porcelain",
  "night", "dawn", "sunset", "forest", "ocean", "pastel", "neon", "graphite", "vanilla",
];
const ESPRESSO_VARIANTS = ESPRESSO_FROM.map((id) => {
  const [a1, a2, a3] = accents(byId(id)).map(readableOnDark) as [string, string, string];
  return variant("espresso", byId(id), [a1, a2, a3]);
});

// Další zemité a kávové tóny jen pro Espresso (zemité barvy se mu líbí).
const ESPRESSO_EARTH: [string, [string, string, string]][] = [
  ["mocha", ["#d7b49e", "#b07d62", "#e6ccb2"]],
  ["cocoa", ["#c9a27e", "#9c6644", "#ddb892"]],
  ["tobacco", ["#b08968", "#7f5539", "#ddb892"]],
  ["saffron", ["#f4c95d", "#d99a2b", "#f7dfa3"]],
  ["mustard", ["#d4b84a", "#b8962e", "#e8d48b"]],
  ["rosemary", ["#a3b18a", "#7d8f69", "#ccd5ae"]],
  ["paprika", ["#e07a5f", "#c0492b", "#f2b880"]],
];
const ESPRESSO_EARTH_VARIANTS = ESPRESSO_EARTH.map(([id, a]) =>
  variant("espresso", { id }, a.map(readableOnDark) as [string, string, string]),
);
// Stejné zemité tóny i ve světlé podobě (skupina Zemité): sklo tónované do světlého tónu,
// tmavý text odvozený z barvy stavu, barva stavu ztmavená pro čitelnost (21. 11. 2026).
const EARTH_LIGHT_IDS: Record<string, string> = {
  mocha: "white-mocha",
  cocoa: "hot-chocolate",
  tobacco: "leather",
  saffron: "turmeric",
  mustard: "sunflower",
  rosemary: "thyme",
  paprika: "brick",
};
const EARTH_LIGHT_VARIANTS = ESPRESSO_EARTH.map(([id, [a1, a2, a3]]) => {
  const surface = hexRgb(mixWhite(a3, 0.72)) as [number, number, number];
  const text = mixBlack(a2, 0.7);
  const shadow = hexRgb(mixBlack(a2, 0.5)) as [number, number, number];
  return light(EARTH_LIGHT_IDS[id], surface, text, a1, readableOnLight(a2), a3, shadow, "earth");
});

// Světlé barevné: podklad Papíru s barvami tmavých a vesmírných palet (obrácené Espresso),
// aby byl poměr světlých a tmavých palet vyrovnaný (21. 11. 2026). Barva stavu se ztmaví.
const BRIGHT_FROM = ["night", "dawn", "sunset", "forest", "ocean", "neon", "graphite", "contrast", "nebula", "galaxy", "aurora", "mars", "stardust"];
const BRIGHT_VARIANTS = BRIGHT_FROM.map((id) => {
  const [a1, a2, a3] = accents(byId(id));
  return variant("paper", byId(id), [a1, readableOnLight(a2), a3]);
});

// ---------- řazení: skupiny od tmavých ke světlým, uvnitř skupiny podle barevného kruhu ----------

/** Základní paleta skupiny jde první (reference, Espresso, Mléčné sklo, Papír). */
const GROUP_LEADERS = ["night", "espresso", "milk", "paper"];

/** Odstín barvy stavu na barevném kruhu (0–360, od červené); neutrální (šedé) barvy dostanou 999. */
export function paletteHue(p: Palette): number {
  const [r, g, b] = hexRgb(p.tokens["color-accent-2"] ?? "#808080").map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (s < 0.18) return 999;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  // Červené od 340° (Západ, Chilli, Korál, Malina) patří na začátek kruhu k ostatním červeným;
  // růžové (pod 340°) zůstanou na konci.
  return h >= 340 ? h - 360 : h;
}

function sortPalettes(list: Palette[]): Palette[] {
  return PALETTE_GROUPS.flatMap((g) =>
    list
      .filter((p) => p.group === g)
      .sort((a, b) => {
        const la = GROUP_LEADERS.includes(a.id) ? 0 : 1;
        const lb = GROUP_LEADERS.includes(b.id) ? 0 : 1;
        return la - lb || paletteHue(a) - paletteHue(b);
      }),
  );
}

export const PALETTES: Palette[] = sortPalettes([...BASE, ...MILK_VARIANTS, ...ESPRESSO_VARIANTS, ...ESPRESSO_EARTH_VARIANTS, ...EARTH_LIGHT_VARIANTS, ...BRIGHT_VARIANTS]);
/** Všechny tokeny, které nějaká paleta nastavuje (při změně palety se nahradí všechny). */
export const PALETTE_KEYS: TokenName[] = [...new Set(PALETTES.flatMap((p) => Object.keys(p.tokens) as TokenName[]))];

/** Použije paletu: smaže tokeny předchozí palety a vloží nové. Ostatní vlastní hodnoty zůstanou. */
export function applyPalette(style: Record<string, string> | undefined, palette: Palette | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(style ?? {})) if (!PALETTE_KEYS.includes(k as TokenName)) out[k] = v;
  if (palette) Object.assign(out, palette.tokens);
  return out;
}

/** Paleta, kterou vlastní vzhled přesně odpovídá (pro zvýraznění dlaždice), nebo undefined. */
export function activePalette(style: Record<string, string> | undefined): Palette | undefined {
  if (!style) return undefined;
  return PALETTES.find((p) => Object.entries(p.tokens).every(([k, v]) => style[k] === v));
}
