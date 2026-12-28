// Čitelnost stylu (27. 11. 2026: „vyberu styl z Vi a musí být použitelný vždy, na tmavém
// i světlém HA“). Ze sady tokenů dopočítá úpravy, aby text, tlumený text a barvy stavů měly
// kontrast aspoň 4,5 : 1 (WCAG AA) proti povrchu karty, panelům a dlaždicím:
//  - plný povrch: podklad (color-surface-base) se posune od barvy textu,
//  - sklo: spodní vrstva v barvě podkladu (glass-floor) tak hustá, aby text šel číst na černém
//    i bílém pozadí HA; na pozadí podobném podkladu není skoro vidět,
//  - tlumený text a barvy stavů se ztmaví / zesvětlí jen tolik, kolik je potřeba (odstín zůstane).
// Volá se v motoru tokenů (výchozí, můj vzhled, profil) i u vlastního vzhledu karty, takže platí
// pro každou kartu a každou paletu, i pro nové. Nic nepřidá, když je vše čitelné.
import { TOKEN_DEFAULTS, type TokenName, type TokenValues } from "./tokens";

export type RGBA = [number, number, number, number];

/** Barva z #rgb, #rrggbb, #rrggbbaa, rgb() a rgba(); jiné zápisy (přechody, var()) vrátí undefined. */
export function parseColor(s: string | undefined): RGBA | undefined {
  if (!s) return undefined;
  const t = s.trim().toLowerCase();
  if (t === "transparent") return [0, 0, 0, 0];
  const hex = /^#([0-9a-f]{3,8})$/.exec(t);
  if (hex) {
    let h = hex[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
    if (h.length !== 6 && h.length !== 8) return undefined;
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
  }
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(t);
  if (!m) return undefined;
  const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return [+m[1], +m[2], +m[3], Math.max(0, Math.min(1, a))];
}

export const over = (t: RGBA, b: RGBA): RGBA => [t[0] * t[3] + b[0] * (1 - t[3]), t[1] * t[3] + b[1] * (1 - t[3]), t[2] * t[3] + b[2] * (1 - t[3]), 1];
const lum = (c: RGBA) => {
  const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
export const contrast = (a: RGBA, b: RGBA): number => {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
export const mix = (c: RGBA, to: RGBA, t: number): RGBA => [c[0] + (to[0] - c[0]) * t, c[1] + (to[1] - c[1]) * t, c[2] + (to[2] - c[2]) * t, c[3]];
export const css = (c: RGBA): string => {
  const [r, g, b] = c.map((v) => Math.round(v));
  return c[3] >= 1 ? `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}` : `rgba(${r}, ${g}, ${b}, ${Math.round(c[3] * 100) / 100})`;
};

const BLACK: RGBA = [0, 0, 0, 1];
const WHITE: RGBA = [255, 255, 255, 1];
export const MIN_CONTRAST = 4.5;
/** Velký text (WCAG AA: tučně od 19 px): stačí kontrast 3 : 1, barva zůstane sytější. */
export const BIG_TEXT_CONTRAST = 3;
/** Sklo Auto u světlých palet: hlavní text aspoň tak čitelný, aby stačily i tlumené a barevné texty. */
const LIGHT_GLASS_CONTRAST = 9;
/** Podbarvení štítku barvou jeho textu (.vchip v parts-styles.ts). */
const CHIP_TINT = 0.13;
/** Barvy stavů a médií, které karty používají i jako text (stav, popisek, hodnota). */
const STATE_TOKENS: TokenName[] = ["status-on", "status-ok", "status-warn", "status-crit", "color-heat", "color-cool", "color-accent-1", "color-accent-2", "color-accent-3"];

/** Teplé bílé světlo: nejsvětlejší běžná barva záře (karta Světlo svítí barvou žárovky). */
const BULB: RGBA = [255, 196, 138, 1];
/** Kolik ze síly záře v rohu zbude tam, kde leží název, stav a první řádky (záře od rohu slábne). */
const GLOW_AT_TEXT = 0.62;
/** Podíl záře pod textem pro sílu záře v rohu (stejný výpočet jako .card::before: síla × 180 %). */
const glowAlpha = (strength: number): number => Math.min(1, Math.max(0, strength) * 1.8) * GLOW_AT_TEXT;

const cache = new Map<string, TokenValues>();

/** Auto krytí skla nejméně (sklo tak, jak ho paleta navrhuje: povrch celý, bez podkladu). */
export const GLASS_AUTO_MIN = 0.5;
/** Krytí K (0–1) → podíl povrchu palety a podkladu: 0 = nic (jen rozostření), 0,5 = povrch, 1 = plný. */
export function glassLayers(k: number): { surface: number; under: number } {
  return { surface: Math.min(1, k * 2), under: Math.max(0, k * 2 - 1) };
}

/** Úpravy tokenů pro čitelnost (jen ty, které se mění). */
export function readableTokens(values: TokenValues, background?: string): TokenValues {
  const key = JSON.stringify(values) + (background ?? "");
  const hit = cache.get(key);
  if (hit) return hit;
  const res = compute(values, background);
  if (cache.size > 200) cache.clear();
  cache.set(key, res);
  return res;
}

/**
 * Pozadí, na kterém karty leží (pro Sklo): barva z pozadí Nastavení Vi, jinak pozadí motivu HA.
 * undefined = neznámé (obrázek bez barvy) → počítá se s černým i bílým.
 */
function compute(values: TokenValues, background?: string): TokenValues {
  const get = (k: TokenName) => (values[k] as string | undefined) ?? (TOKEN_DEFAULTS as Record<string, string>)[k];
  const base0 = parseColor(get("color-surface-base"));
  const text = parseColor(get("color-text"));
  if (!base0 || !text || base0[3] < 1) return {};
  const clear: RGBA = [0, 0, 0, 0];
  const layer = (k: TokenName) => parseColor(get(k)) ?? clear;
  const [s1, s3, panel, tile] = [layer("color-surface-1"), layer("color-surface-3"), layer("color-panel"), layer("color-tile")];
  const lightText = lum(text) > 0.4;
  const kb = parseColor(background);
  const known = kb && kb[3] >= 1 ? kb : undefined;
  const away = lightText ? BLACK : WHITE;

  /** Všechny plochy, na kterých může ležet text: povrch (oba konce přechodu), panel, dlaždice. */
  const glowColors = [...STATE_TOKENS.map((k) => parseColor(get(k))).filter((c): c is RGBA => !!c && c[3] >= 1), BULB];
  // glow = podíl barevné záře zapnuté karty pod textem (28. 12. 2026: bez ní byl text na záři nečitelný).
  const surfaces = (base: RGBA, floor?: number, glow = 0): RGBA[] => {
    const behind = known ? [known] : [WHITE, BLACK];
    const k = floor === undefined ? undefined : glassLayers(floor);
    const bottoms = k === undefined ? [base] : behind.map((bg) => over([base[0], base[1], base[2], k.under], bg));
    const out: RGBA[] = [];
    for (const b of bottoms)
      for (const s0 of [s1, s3]) {
        const s: RGBA = k === undefined ? s0 : [s0[0], s0[1], s0[2], s0[3] * k.surface];
        const plain = over(s, b);
        for (const c of glow > 0 ? [plain, ...glowColors.map((g) => over([g[0], g[1], g[2], glow], plain))] : [plain]) {
          const p = over(panel, c);
          out.push(c, p, over(tile, c), over(tile, p));
        }
      }
    return out;
  };
  const worst = (fg: RGBA, list: RGBA[]) => Math.min(...list.map((b) => contrast(over(fg, b), b)));
  const out: Record<string, string> = {};

  // 1. Plný povrch: podklad od textu, dokud text není čitelný.
  let base = base0;
  for (let i = 0; i < 20 && worst(text, surfaces(base)) < MIN_CONTRAST; i++) base = mix(base, away, 0.12);
  if (base !== base0) out["color-surface-base"] = css(base);

  // 2. Sklo: krytí K (glass-floor, 0–100 %; průhlednost = 100 % − K). K ovládá obě vrstvy skla
  //    (glassLayers): do 50 % jen povrch palety, nad 50 % přibývá podklad. Auto = nejmenší čitelné
  //    krytí na známém pozadí, ale aspoň 50 % (sklo jak je navržené). Vlastní hodnota platí přesně.
  let safe = 1;
  for (let f = 0; f <= 1.001; f += 0.01)
    if (worst(text, surfaces(base, f)) >= MIN_CONTRAST) {
      safe = Math.round(f * 100) / 100;
      break;
    }
  // Světlá paleta na tmavém HA: přes sklo prosvítá šedá, na které jsou tlumené a barevné texty slabé.
  // Auto je proto hustší (hlavní text aspoň 9 : 1), ať zbude rezerva i pro ně.
  let autoK = Math.max(safe, GLASS_AUTO_MIN);
  if (!lightText) while (autoK < 1 && worst(text, surfaces(base, autoK)) < LIGHT_GLASS_CONTRAST) autoK = Math.min(1, Math.round(autoK * 100 + 1) / 100);
  const ownRaw = get("glass-floor");
  const own = parseFloat(ownRaw ?? "");
  const floor = ownRaw && ownRaw !== "auto" && isFinite(own) ? Math.max(0, Math.min(1, own / 100)) : autoK;
  const floorCss = `${Math.round(floor * 100)}%`;
  if (floorCss !== ownRaw) out["glass-floor"] = floorCss;
  out["glass-floor-safe"] = `${Math.round(safe * 100)}%`;
  out["glass-floor-auto"] = `${Math.round(autoK * 100)}%`;
  const layers = glassLayers(floor);
  out["glass-surface-k"] = `${Math.round(layers.surface * 100)}%`;
  out["glass-under-k"] = `${Math.round(layers.under * 100)}%`;
  // Plochy pro barvy textu: jen ty, které platí (sklo jen při povrchu Sklo), ať se barvy zbytečně neblední.
  const glass = get("glass-mode") === "glass";
  // Záře zapnuté karty: když na ní nejde přečíst ani hlavní text, zeslábne (jen výchozí síla, vlastní platí přesně).
  const onGlow = (strength: number) => surfaces(base, glass ? floor : undefined, glowAlpha(strength));
  // Tmavé palety: na záři stačí 3 : 1 (záře patří k jejich vzhledu, text je světlý); světlé palety plný požadavek.
  const glowMin = lightText ? BIG_TEXT_CONTRAST : MIN_CONTRAST;
  const glowSet = parseFloat((values["glow-corner-opacity"] as string | undefined) ?? "");
  let glow = isFinite(glowSet) ? glowSet : parseFloat(TOKEN_DEFAULTS["glow-corner-opacity"]);
  if (!isFinite(glowSet)) {
    const full = glow;
    while (glow > 0.1 && worst(text, onGlow(glow)) < glowMin) glow -= 0.02;
    if (glow < full) out["glow-corner-opacity"] = glow.toFixed(2);
  }
  const plain = glass ? surfaces(base, floor) : surfaces(base);
  const lit = onGlow(glow);
  /** Čitelné na čisté ploše, u světlých palet i na záři (u tmavých stačí zeslabená záře výše, vzhled se nemění). */
  const readable = (fg: RGBA) => worst(fg, plain) >= MIN_CONTRAST && (lightText || worst(fg, lit) >= MIN_CONTRAST);

  // 3. Tlumený text a vypnutý stav: hustší, případně blíž barvě textu.
  for (const k of ["color-text-muted", "status-off"] as TokenName[]) {
    const c0 = parseColor(get(k));
    if (!c0 || readable(c0)) continue;
    let c = c0;
    for (let i = 0; i < 12 && c[3] < 0.96 && !readable(c); i++) c = [c[0], c[1], c[2], Math.min(0.96, c[3] + 0.04)];
    for (let i = 0; i < 12 && !readable(c); i++) c = mix(c, text, 0.15);
    out[k] = css(c);
  }

  // 4. Text v barvě stavu nebo akcentu. Samotné barvy se nemění (slouží i jako výplně tlačítek s tmavým
  //    textem); text je v CSS color-mix(barva stavu state-text-mix, barva textu) – viz stateText() v tokens.ts.
  //    Tady se najde nejvyšší podíl barvy, se kterým jsou čitelné všechny barvy stavů a akcenty.
  let m = 1;
  for (const k of STATE_TOKENS) {
    const c = parseColor(get(k));
    if (!c || c[3] < 1) continue;
    // Štítek má pod textem podklad ve stejné barvě: u světlých palet se počítá i s ním.
    const chip = lightText ? [] : [...plain, ...lit].map((b) => over([c[0], c[1], c[2], CHIP_TINT], b));
    const ok = (fg: RGBA) => readable(fg) && (!chip.length || worst(fg, chip) >= MIN_CONTRAST);
    while (m > 0.2 && !ok(mix(c, text, 1 - m))) m -= 0.05;
  }
  if (m < 0.999) out["state-text-mix"] = `${Math.round(m * 100)}%`;

  // 4b. Doplňková hodnota (číslo u předvolby): hustší, dokud není čitelná (i světlý text, třeba mléčné palety).
  // U tmavých palet se číslo předvolby měří proti panelu, na kterém leží (dlaždice v panelu by ho zbytečně zesvětlila).
  const panels = (glass ? [known ? [known] : [WHITE, BLACK]].flat().map((bg) => over([base[0], base[1], base[2], layers.under], bg)) : [base]).flatMap((b) =>
    [s1, s3].map((x) => over(panel, over(glass ? [x[0], x[1], x[2], x[3] * layers.surface] : x, b))),
  );
  const dimOk = (fg: RGBA) => (lightText ? worst(fg, panels) >= MIN_CONTRAST : readable(fg));
  const dim0 = parseFloat(get("text-dim") ?? "0.55");
  let dim = dim0;
  while (dim < 0.95 && !dimOk([text[0], text[1], text[2], text[3] * dim])) dim += 0.05;
  if (dim !== dim0) out["text-dim"] = dim.toFixed(2);

  // 4c. Kreslené ikony: na světlém povrchu kov a stínidlo do tmavé (jinak bílá splyne s dlaždicí).
  if (!lightText) {
    out["icon-metal-back"] = css(mix(text, WHITE, 0.25));
    // Ikona jen z tenkých čar (vítr): světlý kov by na světlém skle zmizel.
    out["icon-line"] = css(mix(text, WHITE, 0.45));
  }

  // 5. Text na světlých prvcích (knoflík, vybraná předvolba).
  const light = parseColor(get("color-light"));
  if (light && light[3] >= 1)
    for (const k of ["color-on-light", "color-on-light-muted"] as TokenName[]) {
      let c = parseColor(get(k));
      if (!c || contrast(over(c, light), light) >= 7) continue;
      const dir = lum(light) > 0.4 ? BLACK : WHITE;
      for (let i = 0; i < 18 && contrast(over(c, light), light) < 7; i++) c = mix(c, dir, 0.08);
      out[k] = css(c);
    }
  return out as TokenValues;
}

const SURFACE_KEYS: TokenName[] = ["color-surface-base", "color-surface-1", "color-surface-3", "color-panel", "color-tile", "color-text", "glass-floor", "glass-mode", "glow-corner-opacity"];
const fitCache = new Map<string, string>();

/** min = nejmenší kontrast (velké číslo stačí 3 : 1), background = známé pozadí stránky (jinak černé i bílé). */
export interface FitOptions {
  min?: number;
  background?: string;
}

/**
 * Barva z YAML / editoru použitá jako text (barva řádku, štítku): když by na povrchu karty nebyla
 * čitelná, posune se ke světlé / tmavé, odstín zůstane. var() a neznámé zápisy vrátí beze změny.
 */
export function fitText(color: string, values: TokenValues, o: FitOptions = {}): string {
  const c0 = parseColor(color);
  if (!c0 || c0[3] < 1) return color;
  const key = `${color}|${o.min ?? ""}|${o.background ?? ""}|${SURFACE_KEYS.map((k) => values[k] ?? "").join("|")}`;
  const hit = fitCache.get(key);
  if (hit) return hit;
  const res = fitAgainst(c0, values, o) ?? color;
  if (fitCache.size > 500) fitCache.clear();
  fitCache.set(key, res);
  return res;
}

/** fitText podle tokenů, které platí na prvku (vlastní vzhled karty, Nastavení Vi). */
export function fitTextOn(color: string | undefined, host: Element, o: FitOptions = {}): string | undefined {
  if (!color || !parseColor(color)) return color;
  let cs: CSSStyleDeclaration;
  try {
    cs = getComputedStyle(host);
  } catch {
    return color;
  }
  const v: Record<string, string> = {};
  for (const k of SURFACE_KEYS) {
    const x = cs.getPropertyValue(`--vi-${k}`).trim();
    if (x) v[k] = x;
  }
  return fitText(color, v as TokenValues, o);
}

/** Posune barvu k barvě textu, dokud není čitelná na plochách karty (undefined = není co měnit). */
function fitAgainst(c0: RGBA, values: TokenValues, { min = MIN_CONTRAST, background }: FitOptions = {}): string | undefined {
  const fixed = { ...values, ...compute(values, background) } as TokenValues;
  const get = (k: TokenName) => (fixed[k] as string | undefined) ?? (TOKEN_DEFAULTS as Record<string, string>)[k];
  const base = parseColor(get("color-surface-base"));
  const text = parseColor(get("color-text"));
  if (!base || !text) return undefined;
  const clear: RGBA = [0, 0, 0, 0];
  const layer = (k: TokenName) => parseColor(get(k)) ?? clear;
  const floor = parseFloat(get("glass-floor") ?? "70") / 100;
  const list: RGBA[] = [];
  const glow = glowAlpha(parseFloat(get("glow-corner-opacity") ?? "0.3"));
  const gl = glassLayers(floor);
  const isGlass = get("glass-mode") === "glass";
  const kb = parseColor(background);
  const behind = kb && kb[3] >= 1 ? [kb] : [WHITE, BLACK];
  const bottoms = isGlass ? behind.map((bg) => over([base[0], base[1], base[2], gl.under], bg)) : [base];
  for (const b of bottoms)
    for (const sk of ["color-surface-1", "color-surface-3"] as TokenName[]) {
      const l = layer(sk);
      const c = over(isGlass ? [l[0], l[1], l[2], l[3] * gl.surface] : l, b);
      const p = over(layer("color-panel"), c);
      list.push(c, p, over(layer("color-tile"), c));
      // Světlé palety: řádek může ležet i na dlaždici v panelu a na barevné záři zapnuté karty.
      if (lum(text) <= 0.4) {
        list.push(over(layer("color-tile"), p));
        for (const g of [...STATE_TOKENS.map((k) => parseColor(get(k))), BULB]) if (g && g[3] >= 1) list.push(over([g[0], g[1], g[2], glow], c));
      }
    }
  const worst = (fg: RGBA) => Math.min(...list.map((b) => contrast(over(fg, b), b)));
  if (worst(c0) >= min) return undefined;
  let c = c0;
  for (let i = 0; i < 16 && worst(c) < min; i++) c = mix(c, text, 0.06);
  return css(c);
}

/** Pro editor: nejmenší čitelné krytí skla a krytí Auto (0–1) pro tyto tokeny na tomto pozadí. */
export function glassInfo(values: TokenValues, background?: string): { safe: number; auto: number } {
  const v = { ...values } as Record<string, unknown>;
  delete v["glass-floor"];
  const r = readableTokens(v as TokenValues, background);
  const pct = (x: unknown, d: number) => {
    const n = parseFloat(String(x ?? ""));
    return isFinite(n) ? n / 100 : d;
  };
  return { safe: pct(r["glass-floor-safe"], 0.7), auto: pct(r["glass-floor-auto"], 0.7) };
}
