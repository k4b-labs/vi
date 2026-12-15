// Sdílený díl editoru: seznam tlačítek s pořadím, skrytím a přejmenováním (24. 11. 2026).
// Přetažením ⠿ pořadí, přepínačem zobrazit / skrýt, pod seznamem rozbalovací „Přejmenovat“ s polem pro
// každou položku (prázdné = název ze zařízení). Uloží se jen zobrazené položky v pořadí; všechny v pořadí
// zařízení = nic (výchozí). Používá Termostat (režimy, ventilátor, výkyv) a Audio (zdroje, zvukové režimy).
import { html, nothing, type TemplateResult } from "lit";
import { pickOrder } from "../cards/vi-thermostat-card";
import { textField } from "./fields";

export interface OrderListOptions {
  all: string[];
  list: string[] | undefined;
  /** Zobrazený název (už s přejmenováním). */
  name: (m: string) => string;
  /** Název ze zařízení (nápověda v poli přejmenování). */
  original?: (m: string) => string;
  icon?: (m: string) => string | undefined;
  /** Přejmenování: aktuální vlastní názvy a uložení (bez funkce = bez přejmenování). */
  names?: Record<string, string>;
  onRename?: (names: Record<string, string> | undefined) => void;
  onSave: (list: string[] | undefined) => void;
  /** Klepnutí na řádek otevře nastavení položky (Audio: název a ikona zdroje, návrh 13 bod 12). */
  onOpen?: (m: string) => void;
  /** Rozbalená položka a její nastavení pod řádkem (Blok 3, návrh 23). */
  open?: string;
  body?: unknown;
  /**
   * Nastavení u každé položky (komenty 453–458, CLAUDE.md bod 11): klepnutí na řádek ji rozbalí, uvnitř
   * název (přejmenování) a další nastavení položky (třeba animace podle stavu). Bez = dřívější „Přejmenovat“ pod seznamem.
   */
  item?: { open: string | undefined; setOpen: (m: string | undefined) => void; body?: (m: string) => unknown };
  t: (key: string) => string;
}

export function orderList(o: OrderListOptions): TemplateResult {
  const shown = pickOrder(o.all, o.list);
  const items = [...shown, ...o.all.filter((m) => !shown.includes(m))];
  const on = new Set(shown);
  const save = (order: string[], set: Set<string>) => {
    const next = order.filter((m) => set.has(m));
    const same = next.length === o.all.length && next.every((m, i) => m === o.all[i]);
    o.onSave(same ? undefined : next);
  };
  const names = o.names ?? {};
  const rename = (m: string) =>
    textField({
      label: o.t("editor.text_name"),
      value: names[m],
      placeholder: o.original?.(m) ?? m,
      onChange: (v) => {
        const next = { ...names };
        if (v) next[m] = v;
        else delete next[m];
        o.onRename!(Object.keys(next).length ? next : undefined);
      },
    });
  if (o.item) {
    const it = o.item;
    o = { ...o, onOpen: (m) => it.setOpen(it.open === m ? undefined : m), open: it.open, body: it.open !== undefined ? html`${o.onRename ? rename(it.open) : nothing}${it.body?.(it.open) ?? nothing}` : undefined };
  }
  return html`<vi-action-list
      ?fixed=${!o.onOpen}
      toggles
      .items=${items.map((m) => ({ name: o.name(m), icon: o.icon?.(m), on: on.has(m) }))}
      .open=${o.open !== undefined && o.body ? items.indexOf(o.open) : -1}
      .labels=${{ move: o.t("editor.item_move"), remove: "", open: o.onOpen ? o.t("editor.item_open") : "" }}
      @item-open=${(e: CustomEvent<{ index: number }>) => o.onOpen?.(items[e.detail.index])}
      @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
        const next = [...items];
        const [x] = next.splice(e.detail.from, 1);
        next.splice(e.detail.to, 0, x);
        save(next, on);
      }}
      @item-toggle=${(e: CustomEvent<{ index: number }>) => {
        const m = items[e.detail.index];
        const nx = new Set(on);
        if (nx.has(m)) nx.delete(m);
        else nx.add(m);
        if (nx.size) save(items, nx);
      }}
      >${o.open !== undefined && o.body ? html`<div slot="open">${o.body}</div>` : nothing}</vi-action-list
    >
    <span class="hint">${o.t("editor.buttons_order_hint")}</span>
    ${o.onRename && !o.item
      ? html`<details class="subsec">
          <summary><span>${o.t("editor.rename_items")}</span></summary>
          ${items.map((m) =>
            textField({
              label: o.original?.(m) ?? m,
              value: names[m],
              placeholder: o.original?.(m) ?? m,
              onChange: (v) => {
                const next = { ...names };
                if (v) next[m] = v;
                else delete next[m];
                o.onRename!(Object.keys(next).length ? next : undefined);
              },
            }),
          )}
          <span class="hint">${o.t("editor.rename_items_hint")}</span>
        </details>`
      : nothing}`;
}
