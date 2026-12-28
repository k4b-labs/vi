// Seznam tokenů Vi a jejich vestavěné hodnoty (z referenční karty a reference 2).
// Název tokenu v CSS: --vi-<klíč>, např. --vi-color-accent-1.
// Karty čtou tokeny přes tv("klíč") → var(--vi-klíč, vestavěná hodnota), takže vestavěná
// hodnota je na jediném místě (docs/DESIGN.md, kapitoly „Základní princip“ a „Vizuální DNA“).
import { unsafeCSS, type CSSResult } from "lit";

export const TOKEN_DEFAULTS = {
  // Barvy: akcentový přechod, text, povrch skla, okraje, panely
  "color-accent-1": "#35c6ff",
  "color-accent-2": "#ff4fa3",
  "color-accent-3": "#ffb43a",
  "color-text": "#f4f5f8",
  "color-text-muted": "rgba(244, 245, 248, 0.62)",
  "color-on-light": "#14161c",
  "color-on-light-muted": "#6b7080",
  "color-light": "#ffffff",
  /** Vybraná položka (předvolba, Bílá / Barva): pozadí a text; prázdné = jako color-light / color-on-light. */
  "color-selected": "#ffffff",
  "color-on-selected": "#14161c",
  "color-border": "rgba(255, 255, 255, 0.22)",
  "color-highlight": "rgba(255, 255, 255, 0.14)",
  "color-surface-1": "rgba(255, 255, 255, 0.22)",
  "color-surface-2": "rgba(255, 255, 255, 0.08)",
  "color-surface-3": "rgba(255, 255, 255, 0.05)",
  "color-panel": "rgba(10, 12, 20, 0.38)",
  "color-panel-border": "rgba(255, 255, 255, 0.05)",
  "color-disabled": "rgba(10, 12, 20, 0.45)",
  "color-control": "rgba(255, 255, 255, 0.12)",
  "color-tile": "rgba(255, 255, 255, 0.1)",
  "color-track": "rgba(255, 255, 255, 0.13)",
  "color-tick": "rgba(255, 255, 255, 0.75)",
  /** Světlo z kreslených ikon (lampa, žárovka): výchozí teplá bílá. */
  "color-lamp": "#ffd9a6",
  /** Do čeho se míchá kov a stínidlo kreslených ikon: průhledně (tmavé styly), na světlých tmavá. */
  "icon-metal-back": "var(--vi-color-surface-base, #16181e)",
  "icon-line": "var(--_shade, #dcdde0)",
  // Studená bílá pro „Barva světla z ikon“ (23. 11. 2026).
  "color-lamp-cool": "#dcecff",
  "color-low-base": "rgba(22, 25, 36, 0.9)",
  /** Neprůhledný podklad karty v plném povrchu (glass-mode: solid), podle palety. */
  "color-surface-base": "#16181e",

  // Stavy
  "status-on": "#ff4fa3",
  /** V pořádku / úspora / běží (dřív jen záloha ve var()). */
  "status-ok": "#3fcf7a",
  /** Text v barvě stavu (Zapnuto, hodnota): podíl barvy stavu, zbytek je barva textu. Dopočítá
   *  tokens/readable.ts, aby byl čitelný; 100 % = čistá barva stavu. */
  "state-text-mix": "100%",
  /** Krytí doplňkové hodnoty (číslo u předvolby). Dopočítá tokens/readable.ts, na tmavém stylu 0.55. */
  "text-dim": "0.55",
  "status-off": "rgba(255, 255, 255, 0.4)",
  "status-warn": "#ffb43a",
  "status-crit": "#ff6b6b",
  "status-unavail": "rgba(255, 255, 255, 0.3)",
  "status-error-bg": "rgba(255, 80, 80, 0.2)",
  "status-error-text": "#ffd1d1",
  "opacity-unavail": "0.55",

  // Pozadí dashboardu (Nastavení Vi → Vzhled → Pozadí): CSS pozadí (barva, přechod nebo
  // url("/local/…")) a ztmavení 0–0.8. "none" = pozadí z motivu HA.
  "page-bg": "none",
  "page-bg-dim": "0",

  // Přebarvení celého HA podle Vi (tokens/ha-theme.ts): off = HA beze změny, on = menu, horní lišta,
  // dialogy a vestavěné karty v barvách zvolené palety.
  "ha-theme": "off",

  // Sklo. Povrch karty: solid (plný, vypadá stejně na každém pozadí) nebo glass (sklo, prosvítá
  // pozadí dashboardu). Výchozí plný (22. 11. 2026).
  "glass-mode": "solid",
  /** Krytí skla (0–100 %, „auto“): průhlednost = 100 % − krytí. 0 % = jen rozostření, 50 % = povrch
   *  palety, 100 % = jako plný povrch. Auto dopočítá tokens/readable.ts podle pozadí (aspoň 50 %). */
  "glass-floor": "auto",
  /** Dopočítané (tokens/readable.ts): nejmenší čitelné krytí, krytí Auto a podíly vrstev skla. */
  "glass-floor-safe": "70%",
  "glass-floor-auto": "70%",
  "glass-surface-k": "100%",
  "glass-under-k": "40%",
  "glass-blur": "22px",
  "glass-saturate": "140%",

  // Tvar
  "radius-card": "28px",
  "radius-tile": "18px",
  "radius-panel": "18px",
  "radius-slider": "16px",
  "radius-row": "12px",
  // Zaoblení řádků předvoleb včetně zvýraznění, stínů a animací (23. 11. 2026).
  "radius-preset": "12px",
  // Karta Tlačítko: obrys karty podle dlaždice ikony (icon), podle zaoblení karty (card), nebo vlastní
  // zaoblení (custom); odstup obrysu od ikony (24. 11. 2026).
  "radius-button-from": "icon",
  "radius-button": "28px",
  "space-button-gap": "8px",
  "radius-thumb": "8px",
  "border-width": "1px",

  // Stín a záře
  "shadow-card": "0 12px 32px rgba(0, 0, 0, 0.35)",
  "shadow-control": "0 4px 14px rgba(0, 0, 0, 0.25)",
  "shadow-thumb": "0 2px 8px rgba(0, 0, 0, 0.45)",
  "shadow-disc": "0 4px 10px rgba(0, 0, 0, 0.35)",
  "glow-opacity": "0",
  // Záře kolem karty (DESIGN.md, Nastavení Vi bod 14). Barva ve výchozím stavu = barva stavu karty.
  "glow-aura-color": "#ff4fa3",
  "glow-aura-size": "16px",
  "glow-aura-opacity": "0",
  "glow-aura-animation": "none",
  "glow-aura-speed": "3s",
  "glow-corner-opacity": "0.3",

  // Písmo
  "font-body": "inherit",
  "font-mono": "Consolas, 'Courier New', monospace",
  "font-size-title": "22px",
  "font-size-title-small": "19px",
  "font-size-title-large": "24px",
  "font-size-status": "14px",
  "font-size-body": "15px",
  /** Text v potvrzovacím okně (nezávisle na textu karty). */
  "font-size-dialog": "15px",
  "font-size-small": "13px",
  "font-size-caption": "11px",
  "font-size-value": "34px",
  "font-size-unit": "16px",
  "font-size-value-off": "24px",
  "font-weight-title": "650",
  "font-weight-label": "600",
  "font-weight-number": "700",

  // Rozložení a velikosti
  "space-card": "18px",
  "space-card-small": "14px",
  "space-card-large": "22px",
  "space-gap": "14px",
  "space-gap-small": "7px",
  "size-tile": "56px",
  "size-tile-small": "48px",
  /** Velikost dlaždice ikony ve zjednodušené a minimalistické podobě (bez volby jako normální). */
  "size-tile-compact": "56px",
  "size-tile-minimal": "56px",
  "size-icon": "28px",
  "size-button": "40px",
  "size-touch": "44px",
  "size-slider": "46px",
  "size-thumb": "16px",
  "size-dot": "8px",
  "size-dial-max": "250px",
  // Tloušťka oblouku kruhového ovladače v jednotkách jeho kresby (šířka 200).
  "size-dial-stroke": "30",
  "size-dialog-max": "380px",
  // Plovoucí seznam (parts/floating.ts): nejmenší šířka, mezera od tlačítka a od kraje okna,
  // šířka okna, pod kterou se dlouhý seznam vysune zespodu, a nejvyšší výška vysunutého seznamu.
  "size-float-min": "120px",
  "space-float-gap": "6px",
  "space-float-edge": "8px",
  "size-float-sheet-below": "600px",
  "size-float-sheet-max": "70vh",
  // Výběr barvy v editoru (editor/color-picker.ts): šířka plochy barev a výška pruhů odstínu a průhlednosti.
  "size-color-area": "248px",
  "size-color-bar": "18px",
  // Okno popupu (parts/popup.ts): šířka uprostřed, nejvyšší výška spodního listu, úchyt nahoře.
  "size-popup-width": "420px",
  "size-popup-sheet-max": "85vh",
  "size-popup-grip": "36px",
  "size-switch": "32px",
  "size-editor-number": "96px",
  "size-button-icon": "20px",
  "size-end-icon": "15px",
  "size-preset-row": "36px",
  // Tloušťka posuvníku světla v minimalistické podobě v seznamu světel (karta Světlo).
  "size-member-slider": "28px",
  /** Náhled LED pásku (parts/strip.ts): výška pásku a mezery mezi jednotlivými LED. */
  "size-strip": "22px",
  "color-strip-gap": "rgba(10, 12, 18, 0.72)",
  "size-tick": "5px",
  "size-dot-glow": "9px",
  "radius-tile-small": "15px",
  "space-card-extra": "2px",
  "space-status-top": "4px",
  "space-buttons": "10px",
  "space-panel": "6px",
  "space-panel-gap": "2px",
  "space-preset-y": "8px",
  "space-preset-x": "12px",
  "space-section": "16px",
  "space-row": "12px",
  "space-label": "10px",
  "space-gap-large": "22px",
  "focus-width": "2px",
  "focus-offset": "2px",
  "font-weight-caption": "500",

  // Ikony (DESIGN.md, Nastavení Vi: Ikony). Tvar dlaždice je jen volba v editoru, která nastaví
  // radius-tile, color-tile a icon-tile-border; styl, probarvení a animace čte karta (enum).
  "icon-tile-border": "1px",
  /** Velikost kreslené ikony v dlaždici (podíl z velikosti dlaždice). */
  "icon-scale": "0.78",
  /** Síla světla z ikony (kužel, prosvícené stínidlo); 1 = výchozí. */
  "icon-light-strength": "1",
  /** Styl ikon: vi = kreslené, classic = klasické ikony HA. */
  "icon-style": "vi",
  /** Probarvit světlo ikon skutečnou barvou žárovky: on / off. */
  "icon-tint": "off",
  // Hlavní ikona karty: on = zobrazit, off = bez ikony (Tvar dlaždice → Žádná).
  "icon-visible": "on",
  /** Tečka před textem stavu (hodnota je přímo CSS display): block / none. */
  "dot-visible": "block",
  /** Animace ikon (otáčení, pulzování): running / paused. */
  "icon-animation": "paused",
  /** Hmatová odezva posuvníků a kruhových ovladačů (vibrace při změně hodnoty): on / off. */
  "motion-haptic": "off",
  /** Potvrzení citlivých akcí (odemknout, otevřít bránu a garáž) u karet bez vlastního nastavení: card / always. */
  "confirm-sensitive": "card",

  // Posuvníky a kruhový ovladač (DESIGN.md, Nastavení Vi: Posuvníky). Volby (enum) čte karta
  // a přidá podle nich třídy; ostatní jsou běžné hodnoty CSS. Vzhledy jsou v tokens/control-looks.ts.
  /** Barva palce posuvníku. */
  "color-thumb": "#ffffff",
  /** Styl posuvníku: vi, ruler (pravítko), radio, gauge (ručičkový měřák), segments (LED), dots. */
  "slider-style": "vi",
  /** Délka svislého posuvníku. */
  "slider-length": "130px",
  /** Styl kruhového ovladače (stejné styly jako posuvník). */
  "dial-style": "vi",
  /** Délka oblouku kruhového ovladače: 200 (dnešní) nebo 270 stupňů. */
  "dial-arc": "200",
  /** Knoflík ve středu ovladače: white, radio (vroubkovaný), metal, flat, lens, display. */
  "disc-style": "white",
  /** Přepínač zapnutí: vi, raised (vystouplý), sunken (zapuštěný), ring-sunken (zapuštěný prstenec). */
  "switch-style": "vi",
  /** Druh přepínače: button (tlačítko), slide (posuvný, palec jezdí). Tvar: circle, rounded, square, pill. */
  "switch-kind": "button",
  "switch-shape": "circle",
  /** Světlo v drážce zapuštěného prstence: off, when-on (svítí, když je zapnuto), always. */
  "switch-glow": "off",
  /** Barva světla (currentColor = barva stavu), animace (static, pulse, breathe, blink) a její délka. */
  "switch-glow-color": "currentColor",
  "switch-animation": "static",
  "switch-speed": "2s",
  // Velikost přepínače zapnutí (násobek size-button): malý 0,8, střední 1, velký 1,35, obří 1,7.
  "switch-scale": "1",
  // Vzhled grafů (karta Senzor, Vzhled → Graf): tloušťka čáry, průhlednost plochy, barva čáry
  // (auto = přechod akcentů nebo barvy podle hodnoty) a výška grafu.
  "graph-line-width": "2.5",
  "graph-fill-opacity": "0.45",
  "graph-color": "auto",
  "graph-height": "84px",
  // Písmo grafů (6. 12. 2026): čísla a popisky os, statistiky a legenda.
  "graph-axis-size": "9px",
  "graph-stats-size": "11px",
  /** Čísla stupnice (Rádio, Čísla) a hodnota posuvníku: show, hide. */
  "slider-numbers": "show",
  "slider-value": "show",
  "dial-numbers": "show",
  /** Výplň posuvníku: solid (barva stavu), gradient (akcenty), rainbow (duha), thermo (studená → teplá). */
  "slider-fill": "solid",
  /** Palec: bar (svislá čárka), circle, pill, ring, none. */
  "slider-thumb": "bar",
  /** Tečky předvoleb: dot, line, none. */
  "slider-ticks": "dot",
  /** Popisek a hodnota: above (nad posuvníkem), inside (v dráze), hidden. */
  "slider-label": "above",
  /** Počet dílků dráhy (0 = plynulá). */
  "slider-segments": "0",
  /** Záře pod výplní (0–1). */
  "slider-glow": "0",
  /** Skleněná dráha: on / off. */
  "slider-glass": "off",
  /** Výplň oblouku: gradient, solid, rainbow, thermo. */
  "dial-fill": "gradient",
  // Vlastní barva výplně oblouku (dial-fill: custom).
  "dial-fill-color": "#35c6ff",
  // Značka druhé hodnoty na oblouku (aktuální teplota).
  "dial-marker-color": "#35c6ff",
  // Barva stavu termostatu podle činnosti: topí, chladí.
  "color-heat": "#ff8a3a",
  "color-cool": "#35c6ff",
  /** Konce oblouku: round / butt. */
  "dial-cap": "round",
  /** Jezdec: circle, ring, dot, none. */
  "dial-knob": "circle",
  /** Stupnice uvnitř oblouku: none / ticks. */
  "dial-scale": "none",
  /** Barevná pásma stupnice a oblouku: „do %:barva“ oddělené čárkou (výplň Pásma barev). */
  "dial-bands": "50:#3fcf7a,70:#ffd23a,100:#ff4f4f",
  /** Počet dílků oblouku (0 = plynulý). */
  "dial-segments": "0",
  /** Záře oblouku (0–1). */
  "dial-glow": "0",
  /** Ikony a popisky min / max pod obloukem: show / hide. */
  "dial-ends": "show",
  /** Výplň středu: light, glass, dark, accent, value (barva podle hodnoty), none. */
  "disc-fill": "light",
  /** Kroužek kolem středu v barvě stavu (šířka). */
  "disc-ring": "0px",
  /** Velikost středu (podíl, 0,6–1,1). */
  "disc-scale": "1",
  /** Ukazatel: triangle, dot, line, outer, none. */
  "disc-pointer": "auto",
  /** Písmo čísla: normal / mono (digitální). */
  "disc-font": "normal",
  /** Jednotka u čísla: show / hide. */
  "disc-unit": "show",
  /** Popisek pod číslem: show / hide. */
  "disc-caption": "show",
  /** Reliéf středu: off / on. */
  "disc-relief": "off",

  // Pohyb
  "motion-fast": "120ms",
  "motion-base": "250ms",
  "motion-slow": "500ms",
  "motion-ease": "cubic-bezier(0.2, 0.8, 0.2, 1)",
  "motion-glow-duration": "14s",
} as const;

export type TokenName = keyof typeof TOKEN_DEFAULTS;
export type TokenValues = Partial<Record<TokenName, string>>;

export const cssVar = (name: TokenName): string => `--vi-${name}`;

export function isTokenName(name: string): name is TokenName {
  return Object.prototype.hasOwnProperty.call(TOKEN_DEFAULTS, name);
}

/** Token pro styly Lit: var(--vi-<name>, <vestavěná hodnota>). */
export function tv(name: TokenName): CSSResult {
  return unsafeCSS(`var(${cssVar(name)}, ${TOKEN_DEFAULTS[name]})`);
}

/** Tokeny skupiny Ikony mimo předponu icon- (dlaždice, záře za ikonou, světlo z ikony). */
export const ICON_TOKENS: readonly TokenName[] = [
  "radius-tile",
  "radius-tile-small",
  "size-tile",
  "size-tile-small",
  "size-tile-compact",
  "size-tile-minimal",
  "size-icon",
  "color-tile",
  "color-lamp",
  "color-lamp-cool",
  "glow-opacity",
];
const isIcon = (n: TokenName) => n.startsWith("icon-") || ICON_TOKENS.includes(n);

/** Tokeny skupiny Posuvníky mimo předpony slider-, dial-, disc- (dráha, palec, tečky, střed). */
export const CONTROL_TOKENS: readonly TokenName[] = [
  "color-thumb",
  "color-track",
  "color-tick",
  "size-slider",
  "size-thumb",
  "size-tick",
  "size-dial-stroke",
  "radius-slider",
  "radius-thumb",
  "shadow-thumb",
  "shadow-disc",
];
export const isControl = (n: TokenName): boolean =>
  n.startsWith("slider-") || n.startsWith("dial-") || n.startsWith("disc-") || CONTROL_TOKENS.includes(n);

/** Skupiny tokenů podle přepínače „Převzít výchozí vzhled“ v editoru karty. */
export const TOKEN_GROUPS = {
  colors: (n: TokenName) => !isIcon(n) && !isControl(n) && (n.startsWith("color-") || n.startsWith("status-")),
  // Tvar zahrnuje zaoblení, okraje, velikosti prvků a mezery.
  shape: (n: TokenName) =>
    !isIcon(n) &&
    !isControl(n) &&
    (n.startsWith("radius-") || n.startsWith("size-") || n.startsWith("space-") || n === "border-width" || n.startsWith("focus-")),
  font: (n: TokenName) => n.startsWith("font-"),
  // Záře kolem karty (glow-aura-*) má vlastní volbu „Podle výchozího / Zapnuto / Vypnuto“,
  // proto do Efektů nepatří (přepínač Efektů by ji jinak smazal).
  effects: (n: TokenName) =>
    !isIcon(n) &&
    !isControl(n) &&
    (n.startsWith("glass-") ||
      n.startsWith("shadow-") ||
      (n.startsWith("glow-") && !n.startsWith("glow-aura-")) ||
      n.startsWith("motion-")),
  icons: isIcon,
  controls: isControl,
  // Přepínač zapnutí má vlastní skupinu Vzhled → Přepínače (22. 11. 2026).
  switches: (n: TokenName) => n.startsWith("switch-"),
  // Grafy (karta Senzor, 24. 11. 2026).
  graph: (n: TokenName) => n.startsWith("graph-"),
} as const;

export type TokenGroup = keyof typeof TOKEN_GROUPS;

export function tokenGroup(name: TokenName): TokenGroup | undefined {
  return (Object.keys(TOKEN_GROUPS) as TokenGroup[]).find((g) => TOKEN_GROUPS[g](name));
}

/**
 * Barva stavu / akcentu použitá jako TEXT: smíchá se s barvou textu v poměru state-text-mix,
 * který dopočítá tokens/readable.ts (na tmavém stylu obvykle 100 % = čistá barva). Výplně dál
 * používají tv(). Platí pro každou novou kartu: barevný text vždy přes stateText().
 */
export function stateText(name: TokenName | string, fallback?: string): CSSResult {
  const inner = name.startsWith("var(") ? name : `var(--vi-${name}, ${fallback ?? (TOKEN_DEFAULTS as Record<string, string>)[name] ?? "currentColor"})`;
  return unsafeCSS(`color-mix(in srgb, ${inner} var(--vi-state-text-mix, 100%), var(--vi-color-text, ${TOKEN_DEFAULTS["color-text"]}))`);
}

/** stateText() pro vložený styl (style="color:…"): libovolná barva nebo var(). */
export const stateTextStr = (color: string): string =>
  `color-mix(in srgb, ${color} var(--vi-state-text-mix, 100%), var(--vi-color-text, ${TOKEN_DEFAULTS["color-text"]}))`;
