// Sdílený díl: úchyt ⠿ pro přesun rozbalovacích řádků v editoru (komentář 227).
// Chová se stejně jako vi-action-list: samostatné tlačítko 44 px vlevo, řádky se při tažení
// živě posouvají, šipky ↑ ↓ na klávesnici. Na rozdíl od vi-action-list se řádek rozbaluje
// přímo v editoru (details), proto vlastní díl. Řádek = prvek s třídou "drow", jeho přímí
// sourozenci s "drow" tvoří seznam. Pointer události, takže funguje i na Chrome 119 dotykem.
import { html, nothing, type TemplateResult } from "lit";

type Move = (from: number, to: number) => void;

function rowsOf(handle: HTMLElement): { row: HTMLElement; rows: HTMLElement[] } | undefined {
  const row = handle.closest<HTMLElement>(".drow");
  const list = row?.parentElement;
  if (!row || !list) return undefined;
  return { row, rows: [...list.children].filter((el) => el.classList.contains("drow")) as HTMLElement[] };
}

function focusHandle(handle: HTMLElement, to: number): void {
  const list = handle.closest<HTMLElement>(".drow")?.parentElement;
  window.setTimeout(() => {
    const rows = list ? ([...list.children].filter((el) => el.classList.contains("drow")) as HTMLElement[]) : [];
    rows[to]?.querySelector<HTMLElement>(":scope > .drag-handle, :scope > details > summary > .drag-handle")?.focus();
  }, 50);
}

function startDrag(e: PointerEvent, index: number, move: Move): void {
  if (e.button > 0) return;
  const handle = e.currentTarget as HTMLElement;
  const found = rowsOf(handle);
  if (!found) return;
  e.preventDefault();
  e.stopPropagation();
  const { row, rows } = found;
  try {
    handle.setPointerCapture(e.pointerId);
  } catch {
    /* ukazatel už není */
  }
  const rects = rows.map((el) => el.getBoundingClientRect());
  const gap = rects.length > 1 ? Math.max(0, rects[1].top - rects[0].bottom) : 0;
  const y0 = e.clientY;
  let target = index;
  row.classList.add("dragging");
  const onMove = (ev: PointerEvent): void => {
    const dy = ev.clientY - y0;
    const r = rects[index];
    const center = r.top + r.height / 2 + dy;
    target = index;
    rects.forEach((q, i) => {
      if (i < index && center < q.top + q.height / 2) target = Math.min(target, i);
      if (i > index && center > q.top + q.height / 2) target = Math.max(target, i);
    });
    const h = r.height + gap;
    rows.forEach((el, i) => {
      if (i === index) el.style.transform = `translateY(${dy}px)`;
      else if (target > index && i > index && i <= target) el.style.transform = `translateY(${-h}px)`;
      else if (target < index && i < index && i >= target) el.style.transform = `translateY(${h}px)`;
      else el.style.transform = "";
    });
  };
  const onUp = (commit: boolean): void => {
    handle.removeEventListener("pointermove", onMove);
    handle.removeEventListener("pointerup", up);
    handle.removeEventListener("pointercancel", cancel);
    // Po puštění bez animace zpět: řádky se hned překreslí v novém pořadí.
    rows.forEach((el) => {
      el.style.transition = "none";
      el.style.transform = "";
      el.classList.remove("dragging");
    });
    window.requestAnimationFrame(() => rows.forEach((el) => (el.style.transition = "")));
    if (commit && target !== index) move(index, target);
  };
  const up = (): void => onUp(true);
  const cancel = (): void => onUp(false);
  handle.addEventListener("pointermove", onMove);
  handle.addEventListener("pointerup", up);
  handle.addEventListener("pointercancel", cancel);
}

function keyMove(e: KeyboardEvent, index: number, count: number, move: Move): void {
  const to = e.key === "ArrowUp" ? index - 1 : e.key === "ArrowDown" ? index + 1 : -1;
  if (to < 0 || to >= count) return;
  e.preventDefault();
  move(index, to);
  focusHandle(e.currentTarget as HTMLElement, to);
}

/** Úchyt ⠿ na začátek řádku `.drow`. `label` je text pro čtečku („Přesunout: název“). */
export function dragHandle(label: string, index: number, count: number, move: Move): TemplateResult {
  return html`<button
    type="button"
    class="drag-handle"
    aria-label=${label}
    title=${label}
    @click=${(e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    }}
    @pointerdown=${(e: PointerEvent) => startDrag(e, index, move)}
    @keydown=${(e: KeyboardEvent) => keyMove(e, index, count, move)}
  >
    ⠿
  </button>`;
}

/**
 * Blok 2 – Položka seznamu (návrh 23, vzor editor Grafu): úchyt ⠿, tlačítko s názvem, šedým doplňkem
 * a ›, další tlačítka (např. oko) a × jako samostatné prvky. Po rozbalení je nastavení pod řádkem
 * v rámečku s pruhem vlevo. Styly v editor/editor-styles.ts (.drow.gi).
 */
export function listRow(o: {
  drag?: { label: string; index: number; count: number; move: Move };
  name: unknown;
  sub?: unknown;
  icon?: string;
  open?: boolean;
  onToggle?: (open: boolean) => void;
  /** Tlačítka mezi názvem a křížkem. */
  extra?: unknown;
  remove?: { label: string; onRemove: () => void };
  /** Další třídy řádku. */
  cls?: string;
  body: unknown;
}): TemplateResult {
  return html`<div class="drow gi ${o.cls ?? ""}">
    <details
      class="part-item"
      ?open=${o.open}
      @toggle=${(e: Event) => {
        if (e.target === e.currentTarget) o.onToggle?.((e.target as HTMLDetailsElement).open);
      }}
    >
      <summary
        >${o.drag ? dragHandle(o.drag.label, o.drag.index, o.drag.count, o.drag.move) : nothing}<span class="sbtn"
          >${o.icon ? html`<vi-icon .icon=${o.icon} still></vi-icon>` : nothing}<span class="nm">${o.name}</span>${o.sub ? html`<small>${o.sub}</small>` : nothing}</span
        >${o.extra ?? nothing}${o.remove
          ? html`<button
              type="button"
              class="icon-btn part-del"
              aria-label=${o.remove.label}
              title=${o.remove.label}
              @click=${(e: Event) => {
                e.preventDefault();
                e.stopPropagation();
                o.remove!.onRemove();
              }}
            >
              ×
            </button>`
          : nothing}</summary
      >
      <div class="part-body">${o.body}</div>
    </details>
  </div>`;
}

/**
 * Blok 2 s přepínačem (komenty O130, O133): vlevo tlačítko s názvem a ›, vpravo přepínač ve vlastním rámečku
 * jako u vi-action-list. Zapnutí blok rozbalí, vypnutí sbalí; vypnutý se nerozbaluje, klepnutí na název ho zapne.
 */
export function switchBlock(o: { label: string; checked: boolean; onChange: (v: boolean) => void; body: () => unknown }): TemplateResult {
  const set = (e: Event, v: boolean) => {
    e.preventDefault();
    e.stopPropagation();
    const d = (e.currentTarget as HTMLElement).closest("details");
    if (d) d.open = v;
    o.onChange(v);
  };
  return html`<div class="drow gi swb ${o.checked ? "" : "off"}">
    <details class="part-item">
      <summary @click=${(e: Event) => !o.checked && set(e, true)}><span class="sbtn"><span class="nm">${o.label}</span></span><button
          type="button"
          role="switch"
          class="tog ${o.checked ? "on" : ""}"
          aria-label=${o.label}
          aria-checked=${o.checked ? "true" : "false"}
          @click=${(e: Event) => set(e, !o.checked)}
        ><span class="knob"></span></button></summary>
      <div class="part-body">${o.checked ? o.body() : nothing}</div>
    </details>
  </div>`;
}

/** Přesun položky v poli. */
export function moveItem<T>(arr: readonly T[], from: number, to: number): T[] {
  const next = [...arr];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}
