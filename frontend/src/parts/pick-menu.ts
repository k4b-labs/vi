// Sdílený díl: řádek s vybranou hodnotou, který rozbalí plovoucí seznam (efekt Světla, efekt, paleta, předvolba
// a playlist LED pásku). Vznikl z karty Světlo. Seznam plove u šipky (parts/floating.ts); starší prohlížeč ho ukáže
// postaru v kartě. Dlouhé seznamy (search): pole hledání a položky se kreslí až po otevření, ať kartu nezpomalují.
import { html, nothing, type LitElement, type TemplateResult } from "lit";
import { closeFloat, floatSupported, renderFloat, toggleFloat } from "./floating";
import { renderPresets } from "./presets";

export interface PickMenuOptions {
  /** Karta, která řádek kreslí (hledá se v ní plovoucí seznam). */
  host: LitElement;
  id: string;
  label: string;
  /** Vybraná položka; prázdná = `emptyText`. */
  current: string;
  emptyText: string;
  options: string[];
  open: boolean;
  onOpen: (open: boolean) => void;
  onPick: (value: string, index: number) => void;
  /** Hledání: text pole a co je v něm napsané. */
  search?: { label: string; none: string; value: string; onInput: (v: string) => void };
  disabled?: boolean;
}

/** Položky podle hledaného textu (bez ohledu na velikost písmen a háčky). */
export function searchOptions(options: string[], query: string): string[] {
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const words = norm(query).split(/\s+/).filter(Boolean);
  return words.length ? options.filter((o) => words.every((w) => norm(o).includes(w))) : options;
}

export function renderPickMenu(o: PickMenuOptions): TemplateResult {
  const shown = o.search ? searchOptions(o.options, o.search.value) : o.options;
  // Vi styl: seznam vypadá jako předvolby (bílý zvýrazněný řádek).
  const list = () =>
    renderPresets({
      items: shown.map((x) => ({ name: x, value: 0, valueText: "" })),
      activeIndex: shown.indexOf(o.current),
      label: o.label,
      onSelect: (_it, i) => {
        if (floatSupported) closeFloat(o.host, o.id);
        else o.onOpen(false);
        o.onPick(shown[i], o.options.indexOf(shown[i]));
      },
    });
  const s = o.search;
  const content = () =>
    !s
      ? list()
      : !o.open
        ? html``
        : html`<input
              type="search"
              class="pm-search"
              part="search"
              aria-label=${s.label}
              placeholder=${s.label}
              .value=${s.value}
              @input=${(e: Event) => s.onInput((e.target as HTMLInputElement).value)}
              @keydown=${(e: KeyboardEvent) => e.key !== "Escape" && e.stopPropagation()}
            />${shown.length ? list() : html`<p class="pm-none" role="status">${s.none}</p>`}`;
  return html`<button
      type="button"
      class="lt-menu ${o.open ? "open" : ""}"
      data-menu=${s ? o.id : nothing}
      ?disabled=${o.disabled}
      aria-expanded=${o.open ? "true" : "false"}
      aria-haspopup=${floatSupported ? "dialog" : nothing}
      @click=${async (e: Event) => {
        const btn = e.currentTarget as HTMLElement;
        if (!floatSupported) return o.onOpen(!o.open);
        // Hledaný seznam se musí nejdřív vykreslit, jinak by se poloha počítala z prázdného okna.
        if (s && !o.open) {
          o.onOpen(true);
          await o.host.updateComplete;
        }
        toggleFloat(btn, o.id);
      }}
    >
      <span>${o.label}</span>
      <b>${o.current || o.emptyText}</b>
      <span class="lt-chev" aria-hidden="true">›</span>
    </button>
    ${floatSupported ? renderFloat({ id: o.id, label: o.label, content: content(), onToggle: o.onOpen }) : o.open ? html`<div class="lt-menu-list">${content()}</div>` : nothing}`;
}
