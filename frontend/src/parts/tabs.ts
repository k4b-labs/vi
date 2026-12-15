// Záložky na kartě (z karty Auto; návrh 45 bod 5: Robot). Přepínač je sdílený segment (parts/modes.ts).
import { nothing } from "lit";
import { renderModes } from "./modes";

export function renderTabs(o: { tabs: string[]; active?: string; name: (id: string) => string; label: string; lang?: string; onSelect: (id: string) => void }): unknown {
  if (!o.tabs.length) return nothing;
  return renderModes({
    items: o.tabs.map((id) => ({ id, label: o.name(id), show: "text" as const })),
    active: o.active,
    label: o.label,
    lang: o.lang,
    onSelect: o.onSelect,
  });
}
