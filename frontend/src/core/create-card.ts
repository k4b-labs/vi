// Sdílený díl: prvek karty z konfigurace. V HA přes loadCardHelpers (umí karty HA, Vi i cizí),
// jinak (ukázka bez HA) vlastní prvek custom:… přímo.
import type { HomeAssistant } from "./types";

export type CardEl = HTMLElement & { hass?: HomeAssistant; setConfig?: (c: unknown) => void };
export type CardHelpers = { createCardElement: (c: unknown) => CardEl };

export async function createCard(config: Record<string, unknown>): Promise<CardEl> {
  const load = (window as unknown as { loadCardHelpers?: () => Promise<CardHelpers> }).loadCardHelpers;
  if (load) return (await load()).createCardElement(config);
  const tag = String(config.type ?? "").replace(/^custom:/, "");
  const el = document.createElement(tag) as CardEl;
  el.setConfig?.(config);
  return el;
}

/** Karty z konfigurací; karta, která se nepovede, je prázdný prvek (nic nespadne). */
export function createCards(list: Record<string, unknown>[]): Promise<CardEl[]> {
  return Promise.all(list.map((c) => createCard(c).catch(() => document.createElement("div") as CardEl)));
}
