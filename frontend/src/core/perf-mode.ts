// Sdílený díl: volba výkonu pro toto zařízení (Auto / Plný režim / Úsporný režim).
// Ukládá se v prohlížeči, protože výkon je vlastnost zařízení, ne uživatele.
// Výsledek se projeví atributem data-vi-perf na <html> (viz tokens/low-mode.ts).

export type PerfChoice = "auto" | "full" | "low";
export type PerfMode = "full" | "low";

export const CHOICE_KEY = "vi-perf-choice-v1";
/** Výsledek automatického měření pro toto zařízení (core/perf-auto.ts). */
export const AUTO_KEY = "vi-perf-auto-v1";

type Listener = (mode: PerfMode, choice: PerfChoice) => void;
const listeners = new Set<Listener>();

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Úložiště nedostupné: volba platí jen do zavření stránky.
  }
}

export function getPerfChoice(): PerfChoice {
  const v = read(CHOICE_KEY);
  return v === "full" || v === "low" ? v : "auto";
}

/** Výsledek automatického měření tohoto zařízení. */
export interface AutoResult {
  mode: PerfMode;
  /** Naměřené snímky za sekundu v plném režimu. */
  fps: number;
  /** Verze Vi, ve které se měřilo; po nové verzi se měří znovu. */
  version: string;
}

export function getAutoResult(): AutoResult | undefined {
  try {
    const v = JSON.parse(read(AUTO_KEY) ?? "null") as AutoResult | null;
    return v && (v.mode === "low" || v.mode === "full") && typeof v.fps === "number" ? v : undefined;
  } catch {
    return undefined;
  }
}

export function setAutoResult(result: AutoResult | undefined): void {
  if (result) write(AUTO_KEY, JSON.stringify(result));
  else {
    try {
      localStorage.removeItem(AUTO_KEY);
    } catch {
      // nic
    }
  }
  applyPerfMode();
}

/** Skutečný režim: ruční volba, nebo výsledek automatiky (dokud není, plný režim). */
export function getPerfMode(): PerfMode {
  const choice = getPerfChoice();
  if (choice !== "auto") return choice;
  return getAutoResult()?.mode ?? "full";
}

export function applyPerfMode(): PerfMode {
  const mode = getPerfMode();
  document.documentElement.setAttribute("data-vi-perf", mode);
  listeners.forEach((l) => l(mode, getPerfChoice()));
  return mode;
}

export function setPerfChoice(choice: PerfChoice): PerfMode {
  write(CHOICE_KEY, choice);
  return applyPerfMode();
}

export function onPerfModeChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
