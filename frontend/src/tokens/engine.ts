// Motor tokenů (sdílený díl).
//
// Tokeny se zapisují do vlastního prvku <style id="vi-tokens"> v <head>, ne do atributu
// style na <html>. HA při změně motivu přepisuje právě style na <html>, takže se tokeny
// Vi s motivem nepřou. Pravidlo má !important, aby vyhrálo i nad motivem, který by
// náhodou definoval stejnou proměnnou --vi-*.
//
// Hodnoty se ukládají do localStorage a při načtení balíčku se použijí hned,
// aby při startu neblikal vestavěný vzhled.
import { cssVar, isTokenName, type TokenName, type TokenValues } from "./tokens";
import { LOW_MODE_CSS } from "./low-mode";
import { pageBackgroundCss } from "./page-bg";
import { clampToken } from "./limits";
import { readableTokens } from "./readable";
import { HA_THEME_ID, haPageColor, haThemeCss, haThemeOn } from "./ha-theme";

export const STYLE_ID = "vi-tokens";
export const CACHE_KEY = "vi-tokens-v1";
/** Událost na window po každé změně tokenů. */
export const TOKENS_EVENT = "vi-tokens-changed";
/** Událost na window, když se zjistí barva obrázku pozadí (pro hustotu skla Auto v editoru). */
export const BACKGROUND_EVENT = "vi-background-changed";

let current: TokenValues = {};
let observer: MutationObserver | undefined;
let restoreCount = 0;

/**
 * Ověří tokeny: jen známé názvy, bez znaků, které by ukončily CSS pravidlo, a v povoleném
 * rozsahu (tokens/limits.ts). Hodnota mimo rozsah se posune na mez a vypíše se varování.
 * Číslo bez jednotky (z YAML) se bere jako px nebo bezrozměrné číslo podle tokenu.
 */
export function sanitize(values: Record<string, unknown>): TokenValues {
  const out: TokenValues = {};
  for (const [name, value] of Object.entries(values)) {
    if (!isTokenName(name)) continue;
    const raw = typeof value === "number" && isFinite(value) ? String(value) : value;
    if (typeof raw !== "string" || /[;{}<>]/.test(raw)) continue;
    const r = clampToken(name, raw);
    if (!r) continue;
    if (r.adjusted) {
      console.warn(`Vi: ${name}: ${r.adjusted.from} je mimo rozsah ${r.adjusted.min}–${r.adjusted.max}, použito ${r.value}.`);
    }
    out[name] = r.value;
  }
  return out;
}

export function tokensToCss(values: TokenValues): string {
  const lines = Object.entries(values).map(([name, value]) => `  ${cssVar(name as TokenName)}: ${value} !important;`);
  return `html:root {\n${lines.join("\n")}\n}`;
}

function ensureStyle(id = STYLE_ID): HTMLStyleElement {
  let el = document.getElementById(id) as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement("style");
    el.id = id;
    document.head.appendChild(el);
  }
  return el;
}

let lastBg: string | undefined;
let themeObserver: MutationObserver | undefined;

/**
 * Pozadí, na kterém karty leží (pro hustotu skla Auto): barva z pozadí Nastavení Vi, jinak pozadí
 * motivu HA (--primary-background-color). Obrázek bez barvy → pozadí motivu.
 */
export function currentBackground(): string | undefined {
  return backgroundOf(current);
}

/** Naposledy zjištěné pozadí stránky: pro vykreslování karet (currentBackground pokaždé přepočítá styly). */
export function knownBackground(): string | undefined {
  return lastBg;
}

/** Pozadí pod kartami pro dané tokeny (náhled v Nastavení Vi počítá s rozpracovaným návrhem). */
export function backgroundOf(values: TokenValues): string | undefined {
  const pb = values["page-bg"] as string | undefined;
  const dim = Math.max(0, Math.min(0.8, parseFloat(String(values["page-bg-dim"] ?? "0")) || 0));
  if (pb && pb !== "none") {
    const url = /url\(\s*['"]?([^'")]+)/i.exec(pb)?.[1];
    // Obrázek: průměrná barva (načte se jednou, pak se tokeny přepočítají).
    const avg = url ? imageColor(url) : /#[0-9a-f]{3,8}(?![0-9a-f])|rgba?\([^)]*\)/i.exec(pb)?.[0];
    if (avg) return dimmed(avg, dim);
  }
  if (haThemeOn(values)) return haPageColor(values);
  // Skutečné pozadí HA: vlastní přebarvení se na chvíli vypne, jinak by Vi četlo svou barvu.
  const own = document.getElementById(HA_THEME_ID) as HTMLStyleElement | null;
  try {
    if (own) own.disabled = true;
    const v = getComputedStyle(document.documentElement).getPropertyValue("--primary-background-color").trim();
    return v || undefined;
  } catch {
    return undefined;
  } finally {
    if (own) own.disabled = false;
  }
}

/** Ztmavení pozadí (page-bg-dim) – černá vrstva přes obrázek. */
function dimmed(color: string, dim: number): string {
  if (!dim) return color;
  const m = /^#([0-9a-f]{6})$/i.exec(color.trim());
  const rgb = m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  if (rgb.length < 3) return color;
  return `rgb(${rgb.map((v) => Math.round(v * (1 - dim))).join(", ")})`;
}

const imageColors = new Map<string, string | null>();
/** Průměrná barva obrázku pozadí (jen z HA, /local…); do načtení undefined. */
function imageColor(url: string): string | undefined {
  const hit = imageColors.get(url);
  if (hit !== undefined) return hit ?? undefined;
  imageColors.set(url, null);
  try {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 24;
        c.height = 24;
        const g = c.getContext("2d");
        if (!g) return;
        g.drawImage(img, 0, 0, 24, 24);
        const d = g.getImageData(0, 0, 24, 24).data;
        let r = 0;
        let gg = 0;
        let b = 0;
        for (let i = 0; i < d.length; i += 4) {
          r += d[i];
          gg += d[i + 1];
          b += d[i + 2];
        }
        const n = d.length / 4;
        imageColors.set(url, `rgb(${Math.round(r / n)}, ${Math.round(gg / n)}, ${Math.round(b / n)})`);
        render();
        window.dispatchEvent(new Event(BACKGROUND_EVENT));
      } catch {
        // Obrázek z jiného webu: barvu nejde přečíst, platí pozadí motivu HA.
      }
    };
    img.src = url;
  } catch {
    // mimo prohlížeč
  }
  return undefined;
}

function render(): void {
  lastBg = currentBackground();
  // Čitelnost: k tokenům se přidají úpravy kontrastu (tokens/readable.ts).
  const readable = { ...current, ...readableTokens(current, lastBg) };
  if (haThemeOn(current)) ensureStyle(HA_THEME_ID).textContent = haThemeCss(readable, lastBg);
  else document.getElementById(HA_THEME_ID)?.remove();
  ensureStyle().textContent = `${tokensToCss(readable)}
${LOW_MODE_CSS}
${pageBackgroundCss(current)}`;
  // Karty, které čtou volby z tokenů (styl ikon, probarvení), se překreslí.
  window.dispatchEvent(new Event(TOKENS_EVENT));
}

/** Hlídá, aby prvek s tokeny nezmizel (např. při výměně obsahu <head>). */
function watch(): void {
  if (observer) return;
  observer = new MutationObserver(() => {
    if (!document.getElementById(STYLE_ID) || (haThemeOn(current) && !document.getElementById(HA_THEME_ID))) {
      restoreCount++;
      render();
    }
  });
  observer.observe(document.head, { childList: true });
  // Přepnutí motivu HA (tmavý / světlý) mění pozadí pod skly: přepočítat hustotu skla Auto.
  themeObserver = new MutationObserver(() => {
    if (currentBackground() !== lastBg) render();
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "class"] });
}

/** Nastaví tokeny (nahradí předchozí), uloží je do cache a použije. */
export function applyTokens(values: Record<string, unknown>): void {
  current = sanitize(values);
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(current));
  } catch {
    // Soukromé okno nebo zakázané úložiště: tokeny platí jen do zavření stránky.
  }
  render();
  watch();
}

/** Načte tokeny z cache (volá se hned při načtení balíčku). */
export function applyCachedTokens(): void {
  let cached: Record<string, unknown> = {};
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) cached = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    cached = {};
  }
  current = sanitize(cached);
  render();
  watch();
}

export function getTokens(): TokenValues {
  return { ...current };
}

/** Zastaví hlídání a odstraní tokeny ze stránky (testy, odebrání integrace). */
export function stopTokenEngine(): void {
  observer?.disconnect();
  observer = undefined;
  themeObserver?.disconnect();
  themeObserver = undefined;
  document.getElementById(STYLE_ID)?.remove();
  document.getElementById(HA_THEME_ID)?.remove();
}

/** Kolikrát musel motor obnovit smazaný prvek s tokeny (pro sondu). */
export function getRestoreCount(): number {
  return restoreCount;
}
