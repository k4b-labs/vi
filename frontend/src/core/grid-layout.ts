// Vlastní rozmístění buněk v mřížce (koment O137): čistý výpočet pro kartu Kamera i kreslení v editoru.
// 12 sloupců; řádek je tak vysoký, že buňka se stejným počtem sloupců a řádků má poměr stran obrazu (16 : 9).
// Buňky se nikdy nepřekrývají a posouvají se nahoru, takže mezi nimi nevznikne prázdný řádek.

export interface GridBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const GRID_COLS = 12;
/** Nejmenší buňka = šestina šířky. */
export const GRID_MIN = 2;
const MAX_H = 24;
const MAX_Y = 400;

const hit = (a: GridBox, b: GridBox) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const has = (b: GridBox, x: number, y: number) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const byPos = (a: GridBox, b: GridBox) => a.y - b.y || a.x - b.x;

export const gridRows = (boxes: GridBox[]): number => boxes.reduce((m, b) => Math.max(m, b.y + b.h), 0);

/** Pořadí čtení (shora, zleva) jako indexy. */
export const gridOrder = (boxes: GridBox[]): number[] => boxes.map((_, i) => i).sort((a, b) => byPos(boxes[a], boxes[b]) || a - b);

/** Buňka z YAML; nesmysl = undefined (najde si místo sama). */
export function gridBox(raw: unknown): GridBox | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const [x, y, w, h] = ["x", "y", "w", "h"].map((k) => (r[k] === undefined || r[k] === null ? NaN : Math.round(Number(r[k]))));
  if (![x, y, w, h].every(Number.isFinite)) return undefined;
  const cw = clamp(w, GRID_MIN, GRID_COLS);
  return { x: clamp(x, 0, GRID_COLS - cw), y: clamp(y, 0, MAX_Y), w: cw, h: clamp(h, GRID_MIN, MAX_H) };
}

/** Odstraní překryvy (buňka `pin` zůstane, ostatní uhnou dolů) a posune všechny nahoru. */
export function gridSettle(boxes: GridBox[], pin = -1): GridBox[] {
  const out = boxes.map((b) => ({ ...b }));
  const order = gridOrder(out).sort((a, b) => Number(b === pin) - Number(a === pin));
  const placed: GridBox[] = [];
  for (const i of order) {
    const b = out[i];
    for (let c = placed.find((p) => hit(p, b)); c; c = placed.find((p) => hit(p, b))) b.y = c.y + c.h;
    placed.push(b);
  }
  const done: GridBox[] = [];
  for (const i of gridOrder(out)) {
    const b = out[i];
    while (b.y > 0 && !done.some((p) => hit(p, { ...b, y: b.y - 1 }))) b.y--;
    done.push(b);
  }
  return out;
}

/** Řady stejně velkých buněk pod sebou od řádku `y`. */
function rows(counts: number[], y = 0): GridBox[] {
  const out: GridBox[] = [];
  for (const n of counts) {
    const w = GRID_COLS / n;
    for (let i = 0; i < n; i++) out.push({ x: i * w, y, w, h: w });
    y += w;
  }
  return out;
}

/** Rozdělí n buněk do řad po nejvýš `max` (5 → 3 + 2). */
function split(n: number, max: number): number[] {
  const out: number[] = [];
  for (let r = Math.ceil(n / max), left = n; r > 0; r--) {
    const k = Math.ceil(left / r);
    out.push(k);
    left -= k;
  }
  return out;
}

/** Hotová rozmístění pro počet kamer (první = výchozí). */
export function gridTemplates(n: number): GridBox[][] {
  if (n <= 0) return [];
  const all: GridBox[][] = [];
  if (n === 3) all.push(rows([2, 1]), rows([1, 2]));
  all.push(rows(split(n, n <= 4 ? 2 : 3)));
  if (n >= 2) all.push(rows(split(n, 4)), rows(split(n, 1)));
  if (n > 3) all.push(rows([...split(n - 1, 4), 1]), rows([1, ...split(n - 1, 4)]));
  if (n >= 3) {
    // Velká a vedle ní sloupec malých (2: ⅔ + ⅓, 3: ¾ + ¼, 4: ½ + 2 × 2); zbytek v řadách pod nimi.
    const side = n - 1 <= 4 ? n - 1 : 2;
    const big = side === 2 ? 8 : side === 3 ? 9 : 6;
    const s = side === 2 ? 4 : 3;
    const strip = (x: number) => Array.from({ length: side }, (_, i) => (side === 4 ? { x: x + (i % 2) * s, y: (i >> 1) * s, w: s, h: s } : { x, y: i * s, w: s, h: s }));
    const rest = n - 1 - side ? rows(split(n - 1 - side, 4), big) : [];
    all.push([{ x: 0, y: 0, w: big, h: big }, ...strip(big), ...rest]);
    all.push([...strip(0), { x: GRID_COLS - big, y: 0, w: big, h: big }, ...rest]);
  }
  if (n > 4) all.push(rows([2, ...split(n - 2, 4)]));
  const seen = new Set<string>();
  return all
    .map((b) => b.sort(byPos))
    .filter((b) => {
      const k = JSON.stringify(b);
      return !seen.has(k) && !!seen.add(k);
    });
}

/** Rozmístění pro kartu i editor: uložené buňky, nová kamera na první volné místo; nic uloženého = hotové rozmístění. */
export function gridBoxes(raw: unknown[]): GridBox[] {
  const own = raw.map(gridBox);
  if (!own.some(Boolean)) return gridTemplates(raw.length)[0] ?? [];
  const known = gridSettle(own.filter((b): b is GridBox => !!b));
  let k = 0;
  const out = own.map((b) => (b ? known[k++] : undefined));
  const size = Math.min(...known.map((b) => b.w));
  const taken = [...known];
  return out.map((b) => {
    if (b) return b;
    for (let y = 0; ; y++)
      for (let x = 0; x <= GRID_COLS - size; x++) {
        const n = { x, y, w: size, h: size };
        if (taken.some((p) => hit(p, n))) continue;
        taken.push(n);
        return n;
      }
  });
}

/**
 * Přesun buňky `i` na `x`, `y`; `px`, `py` je políčko pod prstem. Na jiné buňce = vymění si místo i velikost,
 * na volném místě se přisune k sousedům, a když se nevejde, zmenší se. Bez místa undefined.
 */
export function gridMove(boxes: GridBox[], i: number, x: number, y: number, px: number, py: number): { box: GridBox; swap: number } | undefined {
  const b = boxes[i];
  const others = boxes.filter((_, j) => j !== i);
  px = clamp(px, 0, GRID_COLS - 1);
  py = clamp(py, 0, gridRows(others));
  const swap = boxes.findIndex((o, j) => j !== i && has(o, px, py));
  if (swap >= 0) return { box: boxes[swap], swap };
  let best: GridBox | undefined;
  let cost = Infinity;
  for (let nx = Math.max(0, px - b.w + 1); nx <= Math.min(px, GRID_COLS - b.w); nx++)
    for (let ny = Math.max(0, py - b.h + 1); ny <= py; ny++) {
      const n = { ...b, x: nx, y: ny };
      const d = Math.abs(nx - x) + Math.abs(ny - y);
      if (d < cost && !others.some((o) => hit(o, n))) [best, cost] = [n, d];
    }
  if (best) return { box: best, swap: -1 };
  // Nevejde se: největší volný obdélník kolem prstu, nejvýš v původní velikosti a poměru stran.
  let area = 0;
  for (let w = b.w; w >= GRID_MIN; w--) {
    const h = clamp(Math.round((w * b.h) / b.w), GRID_MIN, b.h);
    if (w * h <= area) continue;
    for (let nx = Math.max(0, px - w + 1); nx <= Math.min(px, GRID_COLS - w); nx++)
      for (let ny = Math.max(0, py - h + 1); ny <= py; ny++) {
        const n = { x: nx, y: ny, w, h };
        if (w * h > area && !others.some((o) => hit(o, n))) [best, area] = [n, w * h];
      }
  }
  return best ? { box: best, swap: -1 } : undefined;
}

/** Rozmístění po puštění (výsledek `gridMove`). */
export function gridDrop(boxes: GridBox[], i: number, to: { box: GridBox; swap: number }): GridBox[] {
  return gridSettle(boxes.map((b, j) => (j === i ? { ...to.box } : j === to.swap ? { ...boxes[i] } : b)));
}

/**
 * Změna velikosti tažením okraje nebo rohu (`edge` = n, s, e, w a jejich dvojice) na čáru `x`, `y`.
 * Soused vedle se zúží (když zbude aspoň nejmenší šířka), jinak uhne dolů; buňky pod ní uhnou dolů.
 */
export function gridResize(boxes: GridBox[], i: number, edge: string, x: number, y: number): GridBox[] {
  const b = boxes[i];
  const right = b.x + b.w;
  const bottom = b.y + b.h;
  const n = { ...b };
  if (edge.includes("e")) n.w = clamp(Math.round(x) - b.x, GRID_MIN, GRID_COLS - b.x);
  if (edge.includes("w")) n.w = clamp(right - Math.round(x), GRID_MIN, right);
  if (edge.includes("s")) n.h = clamp(Math.round(y) - b.y, GRID_MIN, MAX_H);
  if (edge.includes("n")) n.h = clamp(bottom - Math.round(y), GRID_MIN, Math.min(bottom, MAX_H));
  const corner = edge.length === 2;
  // Roh se přichytí na poměr stran obrazu.
  if (corner && Math.abs(n.w - n.h) <= 1 && (!edge.includes("n") || n.w <= bottom)) n.h = n.w;
  if (edge.includes("w")) n.x = right - n.w;
  if (edge.includes("n")) n.y = bottom - n.h;
  const next = boxes.map((o, j) => {
    if (j === i) return n;
    if (!hit(o, n)) return o;
    if (o.x >= right || o.x + o.w <= b.x) {
      const w = o.x >= right ? o.x + o.w - (n.x + n.w) : n.x - o.x;
      if (w < GRID_MIN) return o;
      return { x: o.x >= right ? n.x + n.w : o.x, y: o.y, w, h: corner && o.w === o.h ? w : o.h };
    }
    // Buňka nad: ubere se jí výška.
    if (o.y + o.h <= b.y) return { ...o, h: Math.max(0, n.y - o.y) };
    return o;
  });
  if (next.some((o) => o.h < GRID_MIN)) return boxes;
  return gridSettle(next, i);
}

/** Šířka jako zlomek karty: 6 → 1/2, 12 → 1. */
export function gridFraction(w: number): string {
  const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
  const d = g(w, GRID_COLS);
  return w >= GRID_COLS ? "1" : `${w / d}/${GRID_COLS / d}`;
}
