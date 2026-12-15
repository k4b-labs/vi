/// <reference types="vite/client" />
// Sdílený díl: překlady. Jazyk se bere z HA, záloha je angličtina.
// Jazyky: cs, en (úplné), de, fr, es, it, pl, nl, pt, uk, sk, ja.
// V balíčku je jen angličtina; ostatní jazyky jsou samostatné části (i18n/*.js vedle vi.js),
// které se načtou až podle jazyka uživatele. Vstupní soubor načte jazyk předem (preloadLanguage),
// a kdyby se jazyk změnil až za běhu, po načtení se všechny prvky Vi překreslí.
import en from "../i18n/en.json";
import type { HomeAssistant } from "./types";

type Dict = { [key: string]: string | Dict };

const LOADERS = import.meta.glob<{ default: Dict }>(["../i18n/*.json", "!../i18n/en.json"]);
const LOADER_OF: Record<string, () => Promise<{ default: Dict }>> = Object.fromEntries(
  Object.entries(LOADERS).map(([path, load]) => [path.replace(/^.*\/(\w+)\.json$/, "$1"), load]),
);
/** Kódy všech jazyků, které Vi umí. */
export const LANGUAGES: readonly string[] = ["en", ...Object.keys(LOADER_OF)];
// Čeština a angličtina jsou úplné; co v jiném jazyce chybí, ukáže se anglicky.
const LANGS: Record<string, Dict> = { en };
const pending = new Map<string, Promise<void>>();

function lookup(dict: Dict | undefined, key: string): string | undefined {
  let node: string | Dict | undefined = dict;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = node[part];
  }
  return typeof node === "string" ? node : undefined;
}

const supported = (lang: string): string => (LANGUAGES.includes(lang) ? lang : "en");

export function languageOf(hass?: HomeAssistant): string {
  return supported((hass?.locale?.language ?? hass?.language ?? navigator.language ?? "en").split("-")[0]);
}

/** Překreslí všechny prvky Vi na stránce (i ve Shadow DOM) – po načtení jazyka za běhu. */
function refreshAll(root: Document | ShadowRoot = document): void {
  for (const el of root.querySelectorAll("*")) {
    if (el.tagName.startsWith("VI-")) (el as Element & { requestUpdate?: () => void }).requestUpdate?.();
    if (el.shadowRoot) refreshAll(el.shadowRoot);
  }
}

/** Načte jazyk (jednou). Chyba načtení nevadí: texty zůstanou anglicky. */
export function loadLanguage(lang: string, refresh = true): Promise<void> {
  const code = supported(lang);
  if (LANGS[code]) return Promise.resolve();
  let p = pending.get(code);
  if (!p) {
    p = LOADER_OF[code]()
      .then((m) => {
        LANGS[code] = m.default;
        if (refresh && typeof document !== "undefined") refreshAll();
      })
      .catch(() => undefined);
    pending.set(code, p);
  }
  return p;
}

/** Jazyk uživatele ještě před tím, než HA předá objekt hass (volba jazyka HA v prohlížeči). */
export function guessLanguage(): string {
  try {
    const stored = JSON.parse(localStorage.getItem("selectedLanguage") ?? "null") as string | null;
    if (stored) return supported(stored.split("-")[0]);
  } catch {
    /* nic */
  }
  return supported((document.documentElement.lang || navigator.language || "en").split("-")[0]);
}

/** Načte předem pravděpodobný jazyk uživatele (vstupní soubor balíčku, nejvýše 3 s). */
export function preloadLanguage(): Promise<void> {
  return Promise.race([loadLanguage(guessLanguage(), false), new Promise<void>((r) => setTimeout(r, 3000))]);
}

/** Všechny jazyky najednou (testy, ukázky, kontrola překladů). */
export function loadAllLanguages(): Promise<void> {
  return Promise.all(LANGUAGES.map((l) => loadLanguage(l, false))).then(() => undefined);
}

/** Vrátí text pod klíčem, např. localize(hass, "panel.title"), s náhradou {proměnných}. */
export function localize(hass: HomeAssistant | undefined, key: string, vars: Record<string, string> = {}): string {
  const lang = languageOf(hass);
  if (!LANGS[lang]) void loadLanguage(lang);
  const text = lookup(LANGS[lang], key) ?? lookup(LANGS.en, key) ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name: string) => vars[name] ?? `{${name}}`);
}
