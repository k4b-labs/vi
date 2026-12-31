// Přebarvení celého Home Assistantu podle Vi (Nastavení Vi → Vzhled, token ha-theme: off | on).
//
// Úroveň 2 z DESIGN.md: jen proměnné tématu HA na <html>. Do cizích prvků se nesahá, takže při
// aktualizaci HA se nic nerozbije – nová proměnná jen zůstane v barvě HA. Ověřeno v HA 2026.11.
//  - Barvy jsou vždy neprůhledné (dialogy, nabídky a tabulky by jinak prosvítaly) a nezávislé na
//    tmavém / světlém režimu HA: světlá paleta Vi funguje i v tmavém HA a naopak.
//  - Barvy s významem (stavy, chyby, energie, barvy grafů) zůstávají podle HA.
//  - Téma nastavené na jedné kartě nebo zobrazení má přednost (je blíž než <html>).
import { contrast, css as toCss, mix as lighten, over, parseColor, type RGBA } from "./readable";
import { TOKEN_DEFAULTS, type TokenValues } from "./tokens";

export const HA_THEME_ID = "vi-ha-theme";

export const haThemeOn = (values: TokenValues): boolean => values["ha-theme"] === "on";

const BLACK: RGBA = [0, 0, 0, 1];
const WHITE: RGBA = [255, 255, 255, 1];

/** Barvy zvýraznění kódu (editor YAML): tmavé pozadí má v HA vlastní sadu, světlé náhradní barvy editoru. */
const CODE_DARK: Record<string, string> = {
  keyword: "#c792ea", operator: "#89ddff", variable: "#f07178", "variable-2": "#eeffff", "variable-3": "#decb6b", builtin: "#ffcb6b", atom: "#f78c6c", number: "#ff5370", def: "#82aaff", string: "#c3e88d", "string-2": "#f07178", comment: "#8a8a8a", tag: "#ff5370", meta: "#ffcb6b", attribute: "#c792ea", property: "#c792ea", qualifier: "#decb6b", type: "#decb6b",
};

interface Scheme {
  light: boolean;
  card: RGBA;
  page: RGBA;
  bar: RGBA;
  text: RGBA;
  muted: RGBA;
  accent: RGBA;
  onAccent: RGBA;
}

/** Posune barvu k textu, dokud není čitelná na všech podkladech. */
function readable(color: RGBA, to: RGBA, on: RGBA[], min: number): RGBA {
  for (let k = 0; k < 1; k += 0.02) {
    const c = lighten(color, to, k);
    if (on.every((b) => contrast(c, b) >= min)) return c;
  }
  return to;
}

export function haScheme(values: TokenValues): Scheme {
  const get = (name: keyof typeof TOKEN_DEFAULTS): RGBA => parseColor(values[name]) ?? parseColor(TOKEN_DEFAULTS[name]) ?? WHITE;
  const card = over(get("color-surface-base"), BLACK);
  const text0 = over(get("color-text"), card);
  const light = contrast(card, BLACK) > contrast(card, WHITE);
  // Stránka o kus tmavší než karty, menu a horní lišta mezi nimi.
  const page = lighten(card, BLACK, light ? 0.07 : 0.38);
  const bar = lighten(card, BLACK, light ? 0.03 : 0.2);
  const text = contrast(text0, card) >= 4.5 ? text0 : light ? BLACK : WHITE;
  const muted = readable(over(get("color-text-muted"), card), text, [card, page, bar], 4.5);
  const accent = readable(over(get("color-accent-2"), card), text, [card, page, bar], 4.5);
  const onAccent = contrast(accent, WHITE) >= contrast(accent, BLACK) ? WHITE : BLACK;
  return { light, card, page, bar, text, muted, accent, onAccent };
}

/** Pozadí stránek HA při zapnutém přebarvení (Auto hustota skla počítá s ním, ne se čteným z HA). */
export const haPageColor = (values: TokenValues): string => toCss(haScheme(values).page);

/** Všechny proměnné HA, které se přepíšou. */
export function haThemeVars(values: TokenValues, background?: string): Record<string, string> {
  const s = haScheme(values);
  const { card, page, bar, text, muted, accent, onAccent } = s;
  // Plocha pod textem: u palet se střední světlostí jen tak sytá, aby text zůstal čitelný.
  const under = (to: RGBA, k: number): RGBA => {
    for (; k > 0.01 && contrast(text, lighten(card, to, k)) < 4.5; k -= 0.01);
    return lighten(card, to, k);
  };
  const fill = (k: number) => (k > 0.2 ? lighten(card, text, k) : under(text, k));
  const tint = (k: number) => (k > 0.3 ? lighten(card, accent, k) : under(accent, k));
  const rgb = (c: RGBA) => c.slice(0, 3).map((v) => Math.round(v)).join(", ");
  const get = (name: keyof typeof TOKEN_DEFAULTS) => values[name] ?? TOKEN_DEFAULTS[name];
  const line = fill(s.light ? 0.16 : 0.14);
  const disabled = readable(fill(0.45), text, [card], 3);
  const colors: Record<string, RGBA> = {
    // Plochy
    "primary-background-color": page,
    "secondary-background-color": fill(0.08),
    "clear-background-color": page,
    "card-background-color": card,
    "ha-card-background": card,
    "ha-dialog-surface-background": card,
    "ha-color-surface-default": card,
    "ha-color-surface-low": bar,
    "ha-color-surface-lower": page,
    "ha-color-form-background": fill(0.08),
    "ha-color-form-background-hover": fill(0.13),
    "ha-color-form-background-disabled": fill(0.05),
    // Postranní menu a horní lišta
    "sidebar-background-color": bar,
    "sidebar-text-color": text,
    "sidebar-icon-color": muted,
    "sidebar-selected-text-color": accent,
    "sidebar-selected-icon-color": accent,
    "app-header-background-color": bar,
    "app-header-text-color": text,
    "app-theme-color": bar,
    // Texty
    "primary-text-color": text,
    "secondary-text-color": muted,
    "disabled-text-color": disabled,
    "ha-color-text-primary": text,
    "ha-color-text-secondary": muted,
    "ha-color-text-disabled": disabled,
    "ha-color-text-link": accent,
    "ha-color-on-surface-default": text,
    "ha-color-on-neutral-quiet": muted,
    "ha-color-on-neutral-normal": muted,
    "ha-color-on-neutral-loud": card,
    "ha-color-on-disabled-quiet": disabled,
    "ha-color-on-disabled-normal": disabled,
    "ha-color-on-disabled-loud": disabled,
    // Čáry a neutrální plochy
    "divider-color": line,
    "outline-color": line,
    "outline-hover-color": fill(0.28),
    "ha-color-border-neutral-quiet": fill(0.24),
    "ha-color-border-neutral-normal": fill(0.36),
    "ha-color-border-neutral-loud": fill(0.55),
    "ha-color-fill-neutral-quiet-resting": fill(0.05),
    "ha-color-fill-neutral-quiet-hover": fill(0.1),
    "ha-color-fill-neutral-quiet-active": fill(0.03),
    "ha-color-fill-neutral-normal-resting": fill(0.1),
    "ha-color-fill-neutral-normal-hover": fill(0.17),
    "ha-color-fill-neutral-normal-active": fill(0.1),
    "ha-color-fill-neutral-loud-resting": muted,
    "ha-color-fill-neutral-loud-hover": lighten(muted, text, 0.3),
    "ha-color-fill-neutral-loud-active": muted,
    "ha-color-fill-disabled-quiet-resting": fill(0.06),
    "ha-color-fill-disabled-quiet-hover": fill(0.1),
    "ha-color-fill-disabled-normal-resting": fill(0.1),
    "ha-color-fill-disabled-normal-hover": fill(0.14),
    "ha-color-fill-disabled-loud-resting": fill(0.14),
    "ha-color-fill-disabled-loud-hover": fill(0.18),
    // Oznámení dole (ha-toast): text bere z on-neutral-loud (barva karty), pozadí a druhý řádek přímo
    // ze škály HA, která je pevně tmavá. Jinde je HA přímo nečte (odvozené barvy se přepisují výše).
    "ha-color-neutral-10": muted,
    "ha-color-neutral-70": card,
    "ha-color-focus": muted,
    "scrollbar-thumb-color": fill(0.35),
    // Pole formulářů staršího typu
    "input-idle-line-color": fill(0.4),
    "input-hover-line-color": text,
    "input-disabled-line-color": fill(0.1),
    "input-outlined-idle-border-color": fill(0.36),
    "input-outlined-hover-border-color": text,
    "input-outlined-disabled-border-color": fill(0.1),
    "input-fill-color": fill(0.08),
    "input-disabled-fill-color": fill(0.04),
    "input-ink-color": text,
    "input-label-ink-color": muted,
    "input-disabled-ink-color": disabled,
    "input-dropdown-icon-color": muted,
    // Hlavní barva
    "primary-color": accent,
    "light-primary-color": tint(0.35),
    "dark-primary-color": lighten(accent, BLACK, 0.15),
    "darker-primary-color": lighten(accent, BLACK, 0.3),
    "text-primary-color": onAccent,
    "ha-color-primary-40": accent,
    "ha-color-primary-50": accent,
    "ha-color-primary-60": accent,
    "ha-color-border-primary-quiet": tint(0.35),
    "ha-color-border-primary-normal": tint(0.65),
    "ha-color-border-primary-loud": accent,
    "ha-color-fill-primary-quiet-resting": tint(0.08),
    "ha-color-fill-primary-quiet-hover": tint(0.14),
    "ha-color-fill-primary-quiet-active": tint(0.08),
    "ha-color-fill-primary-normal-resting": tint(0.16),
    "ha-color-fill-primary-normal-hover": tint(0.24),
    "ha-color-fill-primary-normal-active": tint(0.16),
    "ha-color-fill-primary-loud-resting": accent,
    "ha-color-fill-primary-loud-hover": lighten(accent, onAccent, 0.12),
    "ha-color-fill-primary-loud-active": accent,
    "ha-color-on-primary-quiet": readable(accent, text, [tint(0.14)], 4.5),
    "ha-color-on-primary-normal": readable(accent, text, [tint(0.24)], 4.5),
    "ha-color-on-primary-loud": onAccent,
  };
  const out: Record<string, string> = {};
  for (const [k, c] of Object.entries(colors)) out[k] = toCss(c);
  // HA k některým barvám čte i trojici čísel.
  const triplets = ["primary-color", "primary-text-color", "secondary-text-color", "disabled-text-color", "text-primary-color", "card-background-color", "primary-background-color", "secondary-background-color", "divider-color"];
  for (const k of triplets) out[`rgb-${k}`] = rgb(colors[k]);
  for (const [k, v] of Object.entries(CODE_DARK)) out[`codemirror-${k}`] = s.light ? "initial" : v;
  // Nadpisy leží přímo na pozadí dashboardu: když je vybrané v Nastavení Vi, řídí se jeho barvou.
  const under0 = get("page-bg") !== "none" ? parseColor(background) : undefined;
  if (under0) {
    const best = contrast(BLACK, under0) >= contrast(WHITE, under0) ? BLACK : WHITE;
    out["ha-heading-card-title-color"] = toCss(readable(text, best, [under0], 4.5));
    out["ha-heading-card-subtitle-color"] = toCss(readable(muted, best, [under0], 4.5));
  }
  // Tvar karet a oken
  const border = parseColor(get("color-border"));
  out["ha-card-border-color"] = toCss(border ? over(border, card) : line);
  out["ha-card-border-width"] = get("border-width");
  out["ha-card-border-radius"] = get("radius-card");
  out["ha-card-box-shadow"] = get("shadow-card");
  out["ha-dialog-border-radius"] = get("radius-card");
  if (get("font-body") !== "inherit") out["ha-font-family-body"] = get("font-body");
  return out;
}

export function haThemeCss(values: TokenValues, background?: string): string {
  if (!haThemeOn(values)) return "";
  return `html:root {\n${Object.entries(haThemeVars(values, background)).map(([k, v]) => `  --${k}: ${v} !important;`).join("\n")}\n}`;
}
