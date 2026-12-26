// Která ikona je právě na kartě (koment O192): dlaždice (parts/header.ts, renderTile) ji ohlásí při
// vykreslení, karta si ji zapamatuje a editor ji ukáže v poli Ikona, i když je pole prázdné.
import type { LovelaceCardConfig } from "./types";

export const SHOWN_ICON_EVENT = "vi-shown-icon";

interface IconCard {
  shownIcon?: string;
  shownIconConfig(): LovelaceCardConfig | undefined;
}

const cards = new Set<IconCard>();
let first: string | undefined;

/** Dlaždice ohlásí svou ikonu; platí první dlaždice karty (záhlaví). */
export function noteTileIcon(icon: string | undefined): void {
  if (first === undefined && icon) first = icon;
}

/** Vykreslí kartu a vrátí ikonu její první dlaždice. */
export function withTileIcon<T>(card: IconCard, render: () => T): T {
  const outer = first;
  first = undefined;
  try {
    return render();
  } finally {
    if (first !== card.shownIcon) {
      card.shownIcon = first;
      if (cards.has(card)) queueMicrotask(() => window.dispatchEvent(new CustomEvent(SHOWN_ICON_EVENT)));
    }
    first = outer;
  }
}

export const addIconCard = (c: IconCard): void => void cards.add(c);
export const removeIconCard = (c: IconCard): void => void cards.delete(c);

let probe: { type: string; el: IconCard & { setConfig(c: unknown): void } } | undefined;

/** Konfigurace tak, jak si ji karta upraví v setConfig (výchozí prvky, první entita…). */
function cardConfig(config: LovelaceCardConfig): LovelaceCardConfig | undefined {
  const type = String(config.type ?? "").replace("custom:", "");
  if (probe?.type !== type) probe = customElements.get(type) ? { type, el: document.createElement(type) as never } : undefined;
  probe?.el.setConfig(config);
  return probe?.el.shownIconConfig?.();
}

/** Ikona, kterou ukazuje karta (náhled) s touto konfigurací. */
export function shownIconOf(config: LovelaceCardConfig | undefined): string | undefined {
  if (!config || !cards.size) return undefined;
  try {
    const key = JSON.stringify(cardConfig(config));
    for (const c of cards) {
      const own = c.shownIconConfig();
      if (c.shownIcon && own?.type === config.type && JSON.stringify(own) === key) return c.shownIcon;
    }
  } catch {
    // Neznámá nebo chybná konfigurace: editor ukáže obvyklou ikonu.
  }
  return undefined;
}
