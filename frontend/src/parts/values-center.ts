// Hodnoty ve sloupcích (šířka Pevná a Vlastní): obsah sloupce je uprostřed jeho šířky, ať nezůstane prázdné místo
// jen vpravo (koment O236). Ikony a texty v jednom sloupci zůstanou pod sebou, posune se celý sloupec.
// Vlastní řady na úzké kartě: když se hodnoty nevejdou vedle sebe, zmenší se okraje a pak i číslo (koment O244).
const seen = new WeakMap<HTMLElement, string>();
const ro = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver((list) => list.forEach((e) => place(e.target as HTMLElement)));

/** Nejmenší okraj hodnoty (px) a nejmenší zmenšení čísla, pak se text zkrátí třemi tečkami. */
const MIN_PAD = 1;
const MIN_FONT = 0.72;
/** Pod tímto zmenšením čísla se ikony hodnot skryjí. */
const ICON_FONT = 0.9;

/** Okraj a zmenšení čísla, aby se obsah vešel: `room` šířka hodnoty, `icon` ikona s mezerou, `text` číslo, `pad` běžný okraj. */
export function fitValue(room: number, icon: number, text: number, pad: number): { pad: number; font: number } {
  const free = room - icon - text;
  if (free >= 2 * pad) return { pad, font: 1 };
  if (free >= 2 * MIN_PAD) return { pad: Math.floor(free / 2), font: 1 };
  return { pad: MIN_PAD, font: text > 0 ? Math.min(1, Math.max(MIN_FONT, Math.floor(((room - icon - 2 * MIN_PAD) / text) * 100) / 100)) : 1 };
}

function fit(box: HTMLElement, items: HTMLElement[]): void {
  box.style.removeProperty("--_vp");
  box.style.removeProperty("--_vf");
  box.removeAttribute("data-tight");
  if (!box.classList.contains("w-custom")) return;
  const base = items[0] ? parseFloat(getComputedStyle(items[0]).paddingRight) || 0 : 0;
  const sizes = items.flatMap((el) => {
    const vt = el.querySelector<HTMLElement>(".vt");
    const num = el.querySelector<HTMLElement>(".vv");
    if (!vt || !num) return [];
    const ic = el.querySelector<HTMLElement>(".vicon");
    const icon = ic ? num.offsetLeft - ic.offsetLeft : 0;
    // Rozměry jsou zaokrouhlené: pixel rezervy z obou stran, jinak se text zkrátí kvůli půl pixelu.
    return [{ room: el.clientWidth - 1, icon, text: num.scrollWidth + 1 }];
  });
  const all = (icons: boolean) =>
    sizes.map((x) => fitValue(x.room, icons ? x.icon : 0, x.text, base)).reduce((m, r) => ({ pad: Math.min(m.pad, r.pad), font: Math.min(m.font, r.font) }), { pad: base, font: 1 });
  let r = all(true);
  // Hodnota je důležitější než ikona: když by se číslo kvůli ikonám krátilo, ikony se skryjí.
  if (r.font < ICON_FONT && sizes.some((x) => x.icon > 0)) {
    box.setAttribute("data-tight", "");
    r = all(false);
  }
  if (r.pad < base) box.style.setProperty("--_vp", `${r.pad}px`);
  if (r.font < 1) box.style.setProperty("--_vf", String(r.font));
}

function place(box: HTMLElement): void {
  const items = [...box.querySelectorAll<HTMLElement>(":scope > .val")];
  const inner = box.clientWidth;
  if (!inner) return;
  for (const el of items) el.style.removeProperty("--_cx");
  fit(box, items);
  if (box.classList.contains("edges")) return;
  const cols = new Map<string, { free: number; items: HTMLElement[] }>();
  for (const el of items) {
    const first = el.firstElementChild;
    const last = el.lastElementChild;
    if (!first || !last) continue;
    const cs = getComputedStyle(el);
    // Už vystředěné (hodnoty bez ikon, vlastní CSS): neposouvat podruhé.
    if (cs.justifyContent === "center") continue;
    // Rozměry bez přiblížení a animací stránky: poměr skutečné a rozvržené šířky.
    const zoom = el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1;
    const used = (last.getBoundingClientRect().right - first.getBoundingClientRect().left) / zoom;
    // Jediná hodnota přes celou řadu zůstane vlevo.
    const free = el.offsetWidth > inner * 0.75 ? 0 : el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - used;
    const key = `${el.offsetLeft}|${el.offsetWidth}`;
    const col = cols.get(key) ?? { free: Infinity, items: [] };
    col.free = Math.min(col.free, free);
    col.items.push(el);
    cols.set(key, col);
  }
  for (const c of cols.values()) if (c.free > 1) for (const el of c.items) el.style.setProperty("--_cx", `${Math.floor(c.free / 2)}px`);
}

/** Poslední hodnota v každé řadě (šířka Auto) má text zarovnaný vpravo, i když se řady zalomí (komenty O197, O269). */
export function rowEnds(tops: number[]): boolean[] {
  return tops.map((y, i) => i > 0 && tops[i - 1] === y && tops[i + 1] !== y);
}

function markEnds(box: HTMLElement): void {
  const items = [...box.querySelectorAll<HTMLElement>(":scope > .val")];
  const ends = box.matches(".inline, .w-rows, .w-fixed, .w-custom:not(.edges)") ? items.map(() => false) : rowEnds(items.map((el) => el.offsetTop));
  items.forEach((el, i) => el.toggleAttribute("data-end", ends[i]));
}

const endSeen = new WeakSet<HTMLElement>();
const endRo = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver((list) => list.forEach((e) => markEnds(e.target as HTMLElement)));

/** Volá karta po každém vykreslení; měří se jen po změně textu, rozložení nebo šířky. */
export function centerValues(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>(".vals")) {
    if (!endSeen.has(box)) {
      endSeen.add(box);
      endRo?.observe(box);
    }
    markEnds(box);
  }
  for (const box of root.querySelectorAll<HTMLElement>(".vals.w-fixed, .vals.w-custom")) {
    const key = `${box.className}|${box.dataset.rows ?? ""}|${box.textContent}`;
    if (!seen.has(box)) ro?.observe(box);
    else if (seen.get(box) === key) continue;
    seen.set(box, key);
    place(box);
  }
  for (const box of root.querySelectorAll<HTMLElement>(".vals:not(.w-fixed, .w-custom)")) {
    if (!seen.has(box)) continue;
    seen.delete(box);
    ro?.unobserve(box);
    box.removeAttribute("data-tight");
    for (const p of ["--_vp", "--_vf"]) box.style.removeProperty(p);
    for (const el of box.querySelectorAll<HTMLElement>(":scope > .val")) el.style.removeProperty("--_cx");
  }
}
