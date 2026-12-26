// Plátno kolem fotky ve schématu Obrázek (koment O265): hodnota nebo cesta přetažená za okraj fotky plátno zvětší,
// fotka v něm zůstane celá na svém místě (image_area = kde fotka na plátně leží, v %). Vrácením prvků se plátno zmenší.
export type PhotoArea = [number, number, number, number];

/** Prvek na plátně v %: střed a poloviční rozměr. fixed = velikost drží k plátnu (prvek Obrázek), jinak v px (pilulka). */
export interface CanvasItem {
  x: number;
  y: number;
  hw?: number;
  hh?: number;
  fixed?: boolean;
}

export interface CanvasBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const FULL: PhotoArea = [0, 0, 100, 100];
/** Volné místo za krajním prvkem v % nového plátna. */
const PAD = 2;

/** Platná poloha fotky na plátně, jinak undefined (fotka přes celé plátno). */
export function photoArea(v: unknown): PhotoArea | undefined {
  if (!Array.isArray(v) || v.length !== 4) return undefined;
  const a = v.map(Number) as PhotoArea;
  return a.every(Number.isFinite) && a[2] >= 10 && a[3] >= 10 ? a : undefined;
}

/** Poměr výšky a šířky plátna podle poměru fotky a její polohy. */
export function canvasRatio(photo: number, area?: PhotoArea): number {
  return area ? (photo * area[2]) / area[3] : photo;
}

/** Plátno, do kterého se vejde celá fotka i všechny prvky; undefined = beze změny. */
export function fitPhoto(area: PhotoArea | undefined, items: CanvasItem[]): CanvasBox | undefined {
  const [px, py, pw, ph] = area ?? FULL;
  const photo: CanvasBox = { x0: px, y0: py, x1: px + pw, y1: py + ph };
  let b = photo;
  // Pilulky mají stálou velikost na obrazovce, k většímu plátnu proto zaberou víc: rozměr se dopočítá postupně.
  for (let i = 0; i < 40; i++) {
    const k = (b.x1 - b.x0) / 100;
    const n = { ...photo };
    for (const it of items) {
      const s = it.fixed ? 1 : k;
      const hw = (it.hw ?? 0) * s;
      const hh = (it.hh ?? 0) * s;
      const pad = PAD * k;
      if (it.x - hw < photo.x0) n.x0 = Math.min(n.x0, it.x - hw - pad);
      if (it.x + hw > photo.x1) n.x1 = Math.max(n.x1, it.x + hw + pad);
      if (it.y - hh < photo.y0) n.y0 = Math.min(n.y0, it.y - hh - pad);
      if (it.y + hh > photo.y1) n.y1 = Math.max(n.y1, it.y + hh + pad);
    }
    n.x0 = Math.max(-100, n.x0);
    n.y0 = Math.max(-100, n.y0);
    n.x1 = Math.min(200, n.x1);
    n.y1 = Math.min(200, n.y1);
    b = n;
  }
  return [b.x0, b.y0, b.x1 - 100, b.y1 - 100].every((d) => Math.abs(d) < 0.3) ? undefined : b;
}

/** Poloha fotky po změně plátna; undefined = fotka zase přes celé plátno. */
export function moveArea(area: PhotoArea | undefined, b: CanvasBox): PhotoArea | undefined {
  const [px, py, pw, ph] = area ?? FULL;
  const c = (v: number) => Math.round(v * 100) / 100;
  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  const a: PhotoArea = [c(((px - b.x0) / w) * 100), c(((py - b.y0) / h) * 100), c((pw / w) * 100), c((ph / h) * 100)];
  return Math.abs(a[0]) < 0.3 && Math.abs(a[1]) < 0.3 && Math.abs(a[2] - 100) < 0.3 && Math.abs(a[3] - 100) < 0.3 ? undefined : a;
}
