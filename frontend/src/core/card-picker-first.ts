// Karta Vi první ve výběru karet HA (27. 11. 2026).
// HA řadí výsledky hledání pevně (vestavěné, energie, vlastní karty až na konci), bez ohledu na shodu:
// po „Vi“ byla Vi úplně dole. Po načtení seznamu karet se položka Vi přesune na začátek; skupiny bez
// hledání (Oblíbené, Vestavěné, Vlastní) se tím nemění, protože se filtrují podle druhu.
// Když HA výběr změní (jiné názvy), úprava tiše nic nedělá.
type Picker = { _cards?: { card?: { type?: string } }[] };

export function viFirstInCardPicker(type: string): void {
  if (typeof customElements === "undefined") return;
  void customElements.whenDefined("hui-card-picker").then(() => {
    try {
      const proto = customElements.get("hui-card-picker")?.prototype as (Picker & { _loadCards?: () => void; __viFirst?: boolean }) | undefined;
      const orig = proto?._loadCards;
      if (!proto || typeof orig !== "function" || proto.__viFirst) return;
      proto.__viFirst = true;
      proto._loadCards = function (this: Picker) {
        orig.call(this);
        try {
          const list = this._cards;
          if (!Array.isArray(list)) return;
          const i = list.findIndex((c) => c?.card?.type === type || c?.card?.type === `custom:${type}`);
          if (i > 0) list.unshift(...list.splice(i, 1));
        } catch {
          /* výběr karet HA má jinou podobu: nechat jak je */
        }
      };
    } catch {
      /* bez úpravy */
    }
  });
}
