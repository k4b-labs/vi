// Názvy karet Vi v seznamu window.customCards jen po dobu otevřeného editoru (22. 11. 2026).
// Ve výběru karet HA má být jediná položka „Vi“ (cards/vi-chooser-card.ts), ale nadpis editoru
// („Nastavení karty Vi – Světlo“) HA bere ze stejného seznamu. Editor Vi proto při otevření přidá
// položky všech karet Vi a po zavření je zase odebere.
import { localize } from "./localize";
import { VI_CARDS } from "../cards/vi-chooser-card";

type Entry = { type: string; name: string; description?: string; viEditing?: boolean };
let open = 0;

const list = (): Entry[] => {
  const w = window as unknown as { customCards?: Entry[] };
  w.customCards = w.customCards ?? [];
  return w.customCards;
};

/** Editor karty Vi se otevřel: názvy karet do seznamu (pro nadpis dialogu HA). */
export function viEditorOpened(editor?: Element): void {
  open++;
  // Dialog HA si nadpis spočítal dřív, než editor existoval: po přidání názvů ho požádat o překreslení.
  if (editor) window.setTimeout(() => redrawDialog(editor), 0);
  const cards = list();
  for (const c of VI_CARDS) {
    if (cards.some((e) => e.type === c.type)) continue;
    cards.push({ type: c.type, name: localize(undefined, `${c.key}.name`), description: localize(undefined, `${c.key}.description`), viEditing: true });
  }
}

/** Editor se zavřel: po zavření posledního se položky odeberou (ve výběru zůstane jen „Vi“). */
export function viEditorClosed(): void {
  open = Math.max(0, open - 1);
  window.setTimeout(() => {
    if (open > 0) return;
    const cards = list();
    for (let i = cards.length - 1; i >= 0; i--) if (cards[i].viEditing) cards.splice(i, 1);
  }, 0);
}

/** Najde nad editorem dialog úprav karty HA a překreslí ho (nadpis s názvem karty). */
function redrawDialog(editor: Element): void {
  let node: Node | null = editor;
  for (let i = 0; node && i < 30; i++) {
    if ((node as Element).tagName === "HUI-DIALOG-EDIT-CARD") {
      (node as Element & { requestUpdate?: () => void }).requestUpdate?.();
      return;
    }
    node = (node as Element).parentElement ?? ((node.getRootNode() as ShadowRoot).host || null);
  }
}
