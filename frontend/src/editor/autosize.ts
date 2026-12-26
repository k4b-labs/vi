// Sdílený díl editoru: víceřádkové pole roste podle textu (koment O309) až do nejvyšší výšky, pak se text posouvá
// kolečkem nebo prstem. CSS field-sizing umí až Chrome 123, proto výška v JS. V zavřené sekci nemá pole rozměry,
// změří se, jakmile je vidět (ResizeObserver, změna šířky).
export const TEXTAREA_MAX = 260;

const seen = new WeakMap<HTMLTextAreaElement, string>();

/** Výška pole podle výšky textu; null = pole není vidět, výška se nemění. */
export function areaHeight(scroll: number, border: number, max = TEXTAREA_MAX): { height: number; scroll: boolean } | null {
  if (!(scroll > 0)) return null;
  const h = Math.ceil(scroll + border);
  return { height: Math.min(max, h), scroll: h > max };
}

function fit(el: HTMLTextAreaElement): void {
  const key = `${el.clientWidth}|${el.value || el.placeholder}`;
  if (!el.clientWidth || seen.get(el) === key) return;
  seen.set(el, key);
  el.style.height = "auto";
  const r = areaHeight(el.scrollHeight, el.offsetHeight - el.clientHeight);
  if (!r) return;
  el.style.height = `${r.height}px`;
  el.style.overflowY = r.scroll ? "auto" : "hidden";
}

const watched = new WeakSet<HTMLTextAreaElement>();
const ro = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver((list) => list.forEach((e) => fit(e.target as HTMLTextAreaElement)));

/** Volá editor po každém vykreslení; měří se jen po změně textu nebo šířky. */
export function autosizeAreas(root: ParentNode | null | undefined): void {
  for (const el of root?.querySelectorAll?.("textarea") ?? []) {
    if (!watched.has(el)) {
      watched.add(el);
      ro?.observe(el);
    }
    fit(el);
  }
}
