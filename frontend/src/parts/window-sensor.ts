// Sdílený díl: čidlo okna (návrh 35, body 1 a 2; ze Zámku: čidlo dveří). Jedno nebo víc čidel
// (binary_sensor, zapnuto = otevřeno). Když je některé okno otevřené, karta ukáže oranžový štítek
// „Okno otevřené“ (u víc oken „Otevřená okna: 2“) a stav doplní „· okno otevřené“. Karta nic sama
// nevypíná, to patří do automatizace. Používají ho Termostat, Topení a Rolety.
import type { HomeAssistant } from "../core/types";
import type { StatusChip } from "./status-chips";

export interface WindowConfig {
  /** Čidla oken (binary_sensor, zapnuto = otevřeno); jedno smí být i text. */
  window_entities?: string[] | string;
}

/** Čidla oken z konfigurace (bez prázdných a bez opakování). */
export function windowIds(c: WindowConfig | undefined): string[] {
  const raw = c?.window_entities;
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : [];
  return [...new Set(list.filter((x): x is string => typeof x === "string" && x.length > 0))];
}

/** Otevřená okna (stav on / open). */
export function openWindows(hass: HomeAssistant | undefined, c: WindowConfig | undefined): string[] {
  return windowIds(c).filter((id) => ["on", "open"].includes(String(hass?.states?.[id]?.state)));
}

/** Štítek „Okno otevřené“ (nebo „Otevřená okna: N“); bez otevřeného okna nic. */
export function windowChip(t: (key: string, vars?: Record<string, string>) => string, hass: HomeAssistant | undefined, c: WindowConfig | undefined): StatusChip[] {
  const open = openWindows(hass, c);
  if (!open.length) return [];
  return [
    {
      kind: "custom",
      entity: open[0],
      name: open.length > 1 ? t("window.open_n", { n: String(open.length) }) : t("window.open"),
      icon: "mdi:window-open-variant",
      color: "var(--vi-status-warn, #ffb43a)",
      show: "always",
    },
  ];
}
