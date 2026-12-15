// Seznam položek s úchytem ⠿, odebráním a přidáním z nabídky (z editoru karty Auto; i záložky Robota).
import { html, nothing, type TemplateResult } from "lit";
import { listRow, moveItem } from "./row-drag";

export interface ItemListOptions<T> {
  id: string;
  title: string;
  hint?: string;
  items: T[];
  name: (x: T, i: number) => string;
  sub?: (x: T) => string;
  body: (x: T, put: (v: T) => void) => unknown;
  save: (list: T[]) => void;
  add: { label: string; make: () => T }[];
}

export function itemList<T>(
  o: ItemListOptions<T>,
  ui: { moveLabel: string; removeLabel: string; openIdx: Record<string, number>; update: () => void },
): TemplateResult {
  return html`${o.title ? html`<p class="group-title">${o.title}</p>` : nothing}${o.hint ? html`<span class="hint">${o.hint}</span>` : nothing}
    ${o.items.map((x, i) =>
      listRow({
        drag: { label: ui.moveLabel, index: i, count: o.items.length, move: (from, to) => o.save(moveItem(o.items, from, to)) },
        name: o.name(x, i),
        sub: o.sub?.(x) ?? "",
        open: ui.openIdx[o.id] === i,
        onToggle: (op) => {
          ui.openIdx[o.id] = op ? i : ui.openIdx[o.id] === i ? -1 : ui.openIdx[o.id];
          ui.update();
        },
        remove: { label: ui.removeLabel, onRemove: () => o.save(o.items.filter((_, j) => j !== i)) },
        body: html`${o.body(x, (v) => o.save(o.items.map((y, j) => (j === i ? v : y))))}`,
      }),
    )}
    ${o.add.map(
      (a) => html`<button type="button" class="add" @click=${() => {
        ui.openIdx[o.id] = o.items.length;
        o.save([...o.items, a.make()]);
      }}>+ ${a.label}</button>`,
    )}`;
}
