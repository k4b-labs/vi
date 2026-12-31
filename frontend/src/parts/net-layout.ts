// Mapa sítě: rozložení bez kreslení (čistá geometrie). Strom shora dolů podle UniFi, na úzké kartě svislý strom
// s odsazením; Vějíř s Wi-Fi vlevo a kabelem vpravo, na úzké kartě sloupec. Rozměry v bodech plochy, karta ji zvětší
// nebo zmenší. Nový díl: schéma Topení (heat-schema.ts) rozmisťuje ručně tažené dlaždice do mřížky, ne strom.
import type { NetNode, NetTree } from "../core/net-map";

export type LabelSide = "below" | "left" | "right";

export interface NetPlace {
  id: string;
  /** Střed ikony. */
  x: number;
  y: number;
  size: number;
  label: LabelSide;
  /** Šířka popisku. */
  lw: number;
  /** Kolečko −/+ pod prvkem, který má něco pod sebou. */
  toggle?: { x: number; y: number };
  /** Výška zařízení s názvem vedle ikony (výchozí 46). */
  h?: number;
}

export interface NetWire {
  /** Uzel, ke kterému spoj vede (od jeho rodiče). */
  id: string;
  d: string;
}

export interface NetLayout {
  w: number;
  h: number;
  /** Vodorovný střed, který má být na začátku vidět (kmen stromu). */
  focus: number;
  nodes: NetPlace[];
  wires: NetWire[];
  /** Úseky pro animaci provozu. */
  flows: NetFlow[];
}

export type NetCollapsed = ReadonlySet<string>;

type Pt = [number, number];
const n1 = (v: number) => Math.round(v * 10) / 10;

/** Lomená čára se zaoblenými rohy. */
export function roundPath(pts: Pt[], r = 8): string {
  const p = pts.filter((q, i) => !i || Math.abs(q[0] - pts[i - 1][0]) + Math.abs(q[1] - pts[i - 1][1]) > 0.5);
  if (p.length < 2) return "";
  let d = `M${n1(p[0][0])} ${n1(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
    const la = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const k = Math.min(r, la / 2, lc / 2);
    d += `L${n1(b[0] - ((b[0] - a[0]) / la) * k)} ${n1(b[1] - ((b[1] - a[1]) / la) * k)}Q${n1(b[0])} ${n1(b[1])} ${n1(b[0] + ((c[0] - b[0]) / lc) * k)} ${n1(b[1] + ((c[1] - b[1]) / lc) * k)}`;
  }
  const e = p[p.length - 1];
  return `${d}L${n1(e[0])} ${n1(e[1])}`;
}

const infra = (n: NetNode) => n.role !== "client";
const byNet = (a: NetNode, b: NetNode) => (a.vlan ?? 1e9) - (b.vlan ?? 1e9) || a.name.localeCompare(b.name);

/** Pořadí vedle sebe: zařízení, mezi nimi uprostřed vysílače a switche s tím, co je pod nimi. */
function sideBySide(tree: NetTree, id: string, wrap: boolean): NetNode[] {
  const all = tree.kids.get(id) ?? [];
  const mid = all.filter(infra).sort((a, b) => a.name.localeCompare(b.name));
  const rest = all.filter((n) => !infra(n)).sort(byNet);
  if (wrap) return [...rest, ...mid];
  const half = Math.ceil(rest.length / 2);
  return mid.length ? [...rest.slice(0, half), ...mid, ...rest.slice(half)] : rest;
}

/** Úsek společné čáry: teče po něm součet zařízení `ids`, proto má vlastní rychlost animace. */
export interface NetFlow {
  d: string;
  ids: string[];
}

/** Místo navíc pro štítky (řádky) a druhý řádek signálu. */
export interface NetExtra {
  tags: number;
  signal: boolean;
  /** Kolik bodů navíc potřebuje text jednoho zařízení (vedle ikony, na úzké kartě a ve Vějíři). */
  px(id: string): number;
  /** Mřížka Zigbee: hluboký strom na úzké kartě; ve Vějíři je skupina = celá větev od koordinátoru, rozdělené rovnoměrně na obě strany. */
  even?: boolean;
}
const NONE: NetExtra = { tags: 0, signal: false, px: () => 0 };
export const TAG_ROW = 22;
const most = (x: NetExtra, ids: string[]) => Math.max(0, ...ids.map((id) => x.px(id)));

/** Vodorovná sběrnice z bodu `o`: každý úsek nese jen zařízení, která jsou za ním. `end` = konec odbočky dolů. */
function busFlows(o: Pt, taps: { x: number; ids: string[]; end: number }[], out: NetFlow[]): void {
  for (const t of taps) if (Math.abs(t.x - o[0]) < 0.5) out.push({ d: roundPath([o, [t.x, t.end]]), ids: t.ids });
  for (const s of [-1, 1]) {
    const l = taps.filter((t) => (t.x - o[0]) * s >= 0.5).sort((a, b) => (a.x - b.x) * s);
    l.forEach((t, i) => {
      const from: Pt = i ? [l[i - 1].x, o[1]] : o;
      const last = i === l.length - 1;
      out.push({ d: roundPath(last ? [from, [t.x, o[1]], [t.x, t.end]] : [from, [t.x, o[1]]]), ids: l.slice(i).flatMap((x) => x.ids) });
      if (!last) out.push({ d: roundPath([[t.x, o[1]], [t.x, t.end]]), ids: t.ids });
    });
  }
}

// ---------- Strom ----------

export const TREE = { col: 150, icon: 44, node: 84, toggle: 104, bus: 128, level: 164, rowGap: 36, gutter: 28, pad: 16 } as const;

interface Block {
  w: number;
  h: number;
  cx: number;
  put(x: number, y: number): void;
}

/** Strom shora dolů; `cols` = nejvíc zařízení vedle sebe (Infinity = jedna řada jako v UniFi), `sub` = prvky sítě mají druhý řádek. */
export function treeLayout(tree: NetTree, collapsed: NetCollapsed, cols = Infinity, sub = true, extra = NONE): NetLayout {
  const nodes: NetPlace[] = [];
  const wires: NetWire[] = [];
  const flows: NetFlow[] = [];
  const level = TREE.level + (extra.tags ? extra.tags * TAG_ROW + 8 : 0);
  const max = cols * TREE.col;
  const block = (id: string): Block => {
    const kids = collapsed.has(id) ? [] : sideBySide(tree, id, cols !== Infinity);
    const blocks = kids.map((k) => ({ id: k.id, b: block(k.id) }));
    const rows: (typeof blocks)[] = [];
    let used = 0;
    for (const x of blocks) {
      if (!rows.length || used + x.b.w > max) {
        rows.push([]);
        used = 0;
      }
      rows[rows.length - 1].push(x);
      used += x.b.w;
    }
    const many = rows.length > 1;
    const left = many ? TREE.gutter : 0;
    const widths = rows.map((r) => r.reduce((s, x) => s + x.b.w, 0));
    const heights = rows.map((r) => Math.max(...r.map((x) => x.b.h)));
    const inner = Math.max(0, ...widths);
    const w = Math.max(TREE.col, left + inner);
    const shift = (w - left - inner) / 2;
    // Kmen nad středem první řady (mezi krajními zařízeními), u jediného zařízení přímo nad ním.
    let cx = w / 2;
    if (rows.length) {
      const r = rows[0];
      const last = r[r.length - 1].b;
      const from = left + shift + r[0].b.cx;
      const to = left + shift + widths[0] - last.w + last.cx;
      cx = Math.min(w - TREE.col / 2, Math.max(TREE.col / 2, (from + to) / 2));
    }
    const bodyH = heights.reduce((s, h) => s + h, 0) + Math.max(0, rows.length - 1) * (TREE.rowGap + level - TREE.bus);
    return {
      w,
      h: rows.length ? level + bodyH : TREE.node + (extra.signal ? 18 : 0),
      cx,
      put(x, y) {
        const px = x + cx;
        const has = (tree.kids.get(id)?.length ?? 0) > 0;
        nodes.push({ id, x: px, y: y + TREE.icon / 2, size: TREE.icon, label: "below", lw: TREE.col - 2, toggle: has && id !== tree.root ? { x: px, y: y + TREE.toggle } : undefined });
        let top = y + level;
        const start: Pt = [px, y + (sub && id !== tree.root ? TREE.node + 2 : TREE.node - 16)];
        const idsFrom = (i: number) => rows.slice(i).flatMap((r) => r.map((k) => k.id));
        const g = x + 8;
        if (rows.length) flows.push({ d: roundPath([start, [px, y + TREE.bus]]), ids: idsFrom(0) });
        rows.forEach((r, i) => {
          const bus = top - (level - TREE.bus);
          const taps: { x: number; ids: string[]; end: number }[] = [];
          let bx = x + left + shift;
          for (const k of r) {
            k.b.put(bx, top);
            const kx = bx + k.b.cx;
            // Další řady: ze sběrnice první řady dolů po levém okraji.
            const via: Pt[] = i ? [[px, y + TREE.bus], [g, y + TREE.bus], [g, bus]] : [[px, bus]];
            wires.push({ id: k.id, d: roundPath([start, ...via, [kx, bus], [kx, top - 2]]) });
            taps.push({ x: kx, ids: [k.id], end: top - 2 });
            bx += k.b.w;
          }
          const next = top + heights[i] + TREE.rowGap;
          if (i < rows.length - 1 && !i) taps.push({ x: g, ids: idsFrom(1), end: next });
          else if (i < rows.length - 1) flows.push({ d: roundPath([[g, bus], [g, next]]), ids: idsFrom(i + 1) });
          busFlows([i ? g : px, bus], taps, flows);
          top += heights[i] + TREE.rowGap + level - TREE.bus;
        });
      },
    };
  };
  const b = block(tree.root);
  b.put(TREE.pad, TREE.pad);
  return { w: b.w + 2 * TREE.pad, h: b.h + 2 * TREE.pad, focus: TREE.pad + b.cx, nodes, wires, flows };
}

export const LIST = { row: 56, icon: 34, indent: 28, pad: 8 } as const;

/** Úzká karta: stejný strom svisle s odsazením, název vedle ikony, kolečko −/+ vpravo. */
export function listLayout(tree: NetTree, collapsed: NetCollapsed, width: number, extra = NONE): NetLayout {
  const nodes: NetPlace[] = [];
  const wires: NetWire[] = [];
  const flows: NetFlow[] = [];
  let low = LIST.pad;
  // Širší odsazení = zařízení dál od svislé čáry; na telefonu méně, ať zbude místo na názvy.
  let indent = width < 300 ? 22 : Math.min(48, 30 + (width - 300) / 10);
  if (extra.even) {
    // Zigbee mívá i devět skoků za sebou: odsazení se zmenší, ať i nejhlubší zařízení má místo na název a kolečko.
    const deep = (id: string): number => (collapsed.has(id) ? 0 : Math.max(0, ...(tree.kids.get(id) ?? []).map((n) => 1 + deep(n.id))));
    indent = Math.min(indent, Math.max(6, (width - LIST.pad - LIST.icon - 156) / Math.max(1, deep(tree.root))));
  }
  const walk = (id: string, depth: number): Pt => {
    const x = LIST.pad + LIST.icon / 2 + depth * indent;
    const rh = LIST.row + extra.px(id);
    const y = low + rh / 2;
    low += rh;
    const has = (tree.kids.get(id)?.length ?? 0) > 0 && id !== tree.root;
    const lx = x + LIST.icon / 2 + 10;
    nodes.push({ id, x, y, h: rh - 10, size: LIST.icon, label: "right", lw: Math.max(60, width - lx - (has ? 46 : 4)), toggle: has ? { x: width - 24, y } : undefined });
    if (collapsed.has(id)) return [x, y];
    const kids = sideBySide(tree, id, true).map((k) => ({ id: k.id, at: walk(k.id, depth + 1) }));
    let from: Pt = [x, y + LIST.icon / 2 + 3];
    kids.forEach((k, i) => {
      const end: Pt = [k.at[0] - LIST.icon / 2 - 3, k.at[1]];
      wires.push({ id: k.id, d: roundPath([[x, y + LIST.icon / 2 + 3], [x, k.at[1]], end]) });
      const last = i === kids.length - 1;
      flows.push({ d: roundPath(last ? [from, [x, k.at[1]], end] : [from, [x, k.at[1]]]), ids: kids.slice(i).map((q) => q.id) });
      if (!last) flows.push({ d: roundPath([[x, k.at[1]], end]), ids: [k.id] });
      from = [x, k.at[1]];
    });
    return [x, y];
  };
  walk(tree.root, 0);
  return { w: width, h: low + LIST.pad, focus: 0, nodes, wires, flows };
}

// ---------- Vějíř ----------

/** Kmen: od internetu k prvku, na kterém visí nejvíc dalších (obvykle hlavní switch). */
export function trunkOf(tree: NetTree): string[] {
  let hub = tree.root;
  for (const [id, l] of tree.kids) if (tree.byId.get(id)?.role !== "ap" && l.length > (tree.kids.get(hub)?.length ?? 0)) hub = id;
  const out: string[] = [];
  for (let p: string | undefined = hub; p; p = p === tree.root ? undefined : tree.byId.get(p)?.parent) out.unshift(p);
  return out;
}

interface FanGroup {
  /** Prvek mezi kmenem a zařízeními (vysílač, další switch); undefined = zařízení přímo na kmeni. */
  via?: string;
  leaves: NetNode[];
}

function fanGroups(tree: NetTree, collapsed: NetCollapsed, trunk: string[]): { wifi: FanGroup[]; wired: FanGroup[] } {
  const wifi: FanGroup[] = [];
  const wired: FanGroup[] = [];
  const on = new Set(trunk);
  const direct: NetNode[] = [];
  const visit = (id: string) => {
    if (collapsed.has(id)) return;
    for (const n of tree.kids.get(id) ?? []) {
      if (on.has(n.id)) continue;
      const kids = tree.kids.get(n.id) ?? [];
      const leaves = collapsed.has(n.id) ? [] : kids.filter((k) => !(tree.kids.get(k.id)?.length ?? 0));
      if (kids.length) (n.role === "ap" ? wifi : wired).push({ via: n.id, leaves: leaves.sort(byNet) });
      else if (on.has(id)) (n.role === "ap" ? wifi : { push: (g: FanGroup) => direct.push(...g.leaves) }).push({ leaves: [n] });
      visit(n.id);
    }
  };
  for (const id of trunk) visit(id);
  if (direct.length) wired.unshift({ leaves: direct.sort(byNet) });
  return { wifi, wired };
}

/** Mřížka: každá větev od koordinátoru je jedna skupina a zařízení v ní jdou za sebou, jak na sobě visí. */
function branchGroups(tree: NetTree, collapsed: NetCollapsed): FanGroup[] {
  const direct: NetNode[] = [];
  const out: FanGroup[] = [];
  const under = (id: string): NetNode[] => [...(tree.kids.get(id) ?? [])].sort((a, b) => a.name.localeCompare(b.name)).flatMap((n) => [n, ...under(n.id)]);
  for (const n of [...(tree.kids.get(tree.root) ?? [])].sort((a, b) => a.name.localeCompare(b.name))) {
    if (tree.kids.get(n.id)?.length) out.push({ via: n.id, leaves: collapsed.has(n.id) ? [] : under(n.id) });
    else direct.push(n);
  }
  return direct.length ? [{ leaves: direct }, ...out] : out;
}

/** Oblouček mezi zařízeními pod sebou na straně `s`, vyklenutý ke středu, ať nejde přes názvy. Zařízení z vnějšího sloupce
 *  jdou nejdřív rovně k vnitřnímu (`ga`, `gb`); dvě sousední ve vnějším mají oblouček u sebe. */
function hop(id: string, a: Pt, b: Pt, s: 1 | -1, size: number, wires: NetWire[], flows: NetFlow[], ga?: number, gb?: number): void {
  const beside = ga !== undefined && gb !== undefined && Math.abs(b[1] - a[1]) < 50;
  const [xa, xb] = beside ? [a[0], b[0]] : [ga ?? a[0], gb ?? b[0]];
  const out = s * (size / 2 + 6 + Math.min(40, Math.abs(b[1] - a[1]) / 7));
  const to = (x: number, p: Pt) => (x === p[0] ? "" : `L${n1(x)} ${n1(p[1])}`);
  const d = `M${n1(a[0])} ${n1(a[1])}${to(xa, a)}C${n1(xa - out)} ${n1(a[1])} ${n1(xb - out)} ${n1(b[1])} ${n1(xb)} ${n1(b[1])}${xb === b[0] ? "" : `L${n1(b[0])} ${n1(b[1])}`}`;
  wires.push({ id, d });
  flows.push({ d, ids: [id] });
}

/** Stejně zařízení vlevo i vpravo; zařízení přímo na kmeni se smí rozdělit, větve zůstanou celé. */
function evenSides(all: FanGroup[]): { wifi: FanGroup[]; wired: FanGroup[] } {
  const direct = all.filter((g) => !g.via).flatMap((g) => g.leaves);
  const sides: [FanGroup[], FanGroup[]] = [[], []];
  const size = [0, 0];
  for (const g of all.filter((x) => x.via).sort((a, b) => b.leaves.length - a.leaves.length)) {
    const i = size[0] <= size[1] ? 0 : 1;
    sides[i].push(g);
    // Větev bez zařízení zabere na výšku dvě místa (vysílač s názvem).
    size[i] += Math.max(2, g.leaves.length);
  }
  const left = Math.min(direct.length, Math.max(0, Math.round((direct.length + size[1] - size[0]) / 2)));
  const put = (i: 0 | 1, l: NetNode[]) => l.length && sides[i].unshift({ leaves: l });
  put(0, direct.slice(0, left));
  put(1, direct.slice(left));
  return { wifi: sides[0], wired: sides[1] };
}

/** `far`, `half`: druhý sloupec zařízení a výška řádku, když jsou sloupce dva. */
const FAN = { w: 1220, step: 48, leaf: 38, via: 56, trunk: 68, near: 402, mid: 200, far: 250, half: 23 } as const;
/** Dva sloupce: vše dál od středu, ať čáry k zařízením bez uzlu nejdou přes názvy uzlů. */
const FAN2 = { near: 500, mid: 270, via: 100, clear: 80 } as const;

/** Velká síť na široké kartě má na každé straně dva sloupce, pokud tím bude mapa větší nebo se vejde celá (koment O402). */
export function fanLayoutFor(tree: NetTree, collapsed: NetCollapsed, extra: NetExtra, W: number, H = 0): NetLayout {
  const one = fanLayout(tree, collapsed, extra);
  if (!extra.even || one.h <= 760) return one;
  const two = fanLayout(tree, collapsed, extra, true);
  const fit = (l: NetLayout) => Math.min(W / l.w, H / l.h);
  return (H ? fit(two) > fit(one) : W / two.w >= 0.85) ? two : one;
}

export function fanLayout(tree: NetTree, collapsed: NetCollapsed, extra = NONE, two = false): NetLayout {
  const flows: NetFlow[] = [];
  const trunk = extra.even ? [tree.root] : trunkOf(tree);
  const { wifi, wired } = extra.even ? evenSides(branchGroups(tree, collapsed)) : fanGroups(tree, collapsed, trunk);
  const inner = new Set(trunk);
  const add0 = most(extra, trunk);
  const addVia = most(extra, [...wifi, ...wired].flatMap((g) => g.via ?? []));
  const stepOf = (l: FanGroup[]) => (two ? FAN.half : FAN.step) + most(extra, l.flatMap((g) => g.leaves.map((n) => n.id))) / (two ? 2 : 1);
  const count = (l: FanGroup[]) => l.reduce((s, g) => s + Math.max(1, g.leaves.length), 0);
  /** Přímá zařízení nahoře a pod nimi uzly pod sebou. */
  const room = (l: FanGroup[]) => (l[0] && !l[0].via ? l[0].leaves.length * stepOf(l) + FAN2.clear : 0) + (l.filter((g) => g.via).length - 1) * (FAN2.via + addVia);
  const h = Math.max(560, (150 + add0) * trunk.length, Math.max(count(wifi) * stepOf(wifi), count(wired) * stepOf(wired), wifi.length * (104 + addVia)) + 80, ...(two ? [wifi, wired].map((l) => room(l) + 110) : []));
  const { near, mid } = two ? FAN2 : FAN;
  const width = FAN.w + (two ? 2 * (FAN.far + near - FAN.near) : 0);
  const cx = width / 2;
  const cy = h / 2;
  const nodes: NetPlace[] = [];
  const pos = new Map<string, Pt>();
  /** Zařízení ve vnějším sloupci: kde jeho čára projde vnitřním sloupcem (mezerou mezi názvy). */
  const gate = new Map<string, number>();
  const add = (id: string, x: number, y: number, size: number, label: LabelSide, lw: number, toggle?: Pt) => {
    pos.set(id, [x, y]);
    nodes.push({ id, x, y, h: 46 + extra.px(id), size, label, lw, toggle: toggle && { x: toggle[0], y: toggle[1] } });
  };
  const gap = trunk.length > 1 ? Math.min(168 + add0, (cy - 60) / (trunk.length - 1)) : 0;
  trunk.forEach((id, i) => {
    const y = cy - (trunk.length - 1 - i) * gap;
    const hub = i === trunk.length - 1;
    add(id, cx, y, FAN.trunk, hub ? "below" : "left", hub ? 150 : 88);
  });
  const side = (groups: FanGroup[], s: 1 | -1) => {
    for (const g of groups) if (g.via) inner.add(g.via);
    const n = count(groups);
    const step = stepOf(groups);
    if (!n) return;
    const span = Math.max(1, n - 1) * step;
    const bow = Math.max(span / 2, 200) * 1.47;
    const mids: { id: string; y: number }[] = [];
    let i = 0;
    for (const g of groups) {
      const from = i;
      for (const leaf of g.leaves) {
        const dy = n > 1 ? (i / (n - 1) - 0.5) * span : 0;
        const x = cx + s * near * Math.sqrt(Math.max(0, 1 - (dy / bow) ** 2));
        const far = two && i % 2 === 1;
        if (far) gate.set(leaf.id, x);
        add(leaf.id, far ? x + s * FAN.far : x, cy + dy, FAN.leaf, s < 0 ? "left" : "right", 170);
        i++;
      }
      if (!g.leaves.length) i++;
      const m = (from + i - 1) / 2;
      if (g.via) mids.push({ id: g.via, y: cy + (n > 1 ? (m / (n - 1) - 0.5) * span : 0) * 0.86 });
    }
    // Vysílače a další switche pod sebou aspoň 104 bodů od sebe, celek zůstane uprostřed.
    const apart = (two ? FAN2.via : 104) + addVia;
    const low = h - 70 - addVia;
    if (two && mids.length && !groups[0].via) mids[0].y = Math.max(mids[0].y, cy + ((groups[0].leaves.length - 1) / Math.max(1, n - 1) - 0.5) * span + FAN2.clear);
    for (let k = 1; k < mids.length; k++) mids[k].y = Math.max(mids[k].y, mids[k - 1].y + apart);
    const over = mids.length && !two ? Math.max(0, mids[mids.length - 1].y - low) : 0;
    if (two) for (let k = mids.length - 1; k >= 0; k--) mids[k].y = Math.min(mids[k].y, low - (mids.length - 1 - k) * apart);
    for (const m of mids) add(m.id, cx + s * mid, m.y - over, FAN.via, "below", 140, [cx + s * (mid + FAN.via / 2 + 4), m.y - over]);
  };
  side(wifi, -1);
  side(wired, 1);
  const wires: NetWire[] = [];
  const stubs = new Map<string, { d: string; ids: string[] }>();
  for (const [id, b] of pos) {
    const p = tree.byId.get(id)?.parent;
    const a = id === tree.root || !p ? undefined : pos.get(p);
    if (!a || !p) continue;
    if (!inner.has(p)) {
      hop(id, a, b, b[0] < cx ? -1 : 1, FAN.leaf, wires, flows, gate.get(p), gate.get(id));
      continue;
    }
    // Od vysílače nejdřív rovně, ať čáry nejdou přes jeho název.
    const stub = p !== tree.root && !trunk.includes(p) ? Math.sign(b[0] - a[0]) * Math.min(58, Math.abs(b[0] - a[0]) * 0.5) : 0;
    spread(id, p, a, b, stub, wires, flows, stubs, two && p === tree.root && !inner.has(id) ? "early" : undefined, gate.get(id));
  }
  flows.push(...stubs.values());
  return { w: width, h, focus: cx, nodes, wires, flows };
}

/** Oblouk od prvku k zařízení; společný rovný začátek (`stub`) nese všechna jeho zařízení. */
function spread(id: string, parent: string, a: Pt, b: Pt, stub: number, wires: NetWire[], flows: NetFlow[], stubs: Map<string, NetFlow>, shape?: "rays" | "early", gate = b[0]): void {
  const s = a[0] + stub;
  const m = (s + gate) / 2;
  const [m1, m2] = shape === "early" ? [s + (gate - s) * 0.04, s + (gate - s) * 0.08] : [m, m];
  const dx = b[0] - s;
  const dy = b[1] - a[1];
  // Na úzké kartě paprsky: oblouk by v malé šířce splynul do jedné svislé čáry.
  const curve = shape === "rays"
    ? `C${n1(s + dx * 0.3)} ${n1(a[1] + dy * 0.12)} ${n1(s + dx * 0.55)} ${n1(b[1] - dy * 0.3)} ${n1(b[0])} ${n1(b[1])}`
    : Math.abs(a[0] - b[0]) < 1 ? `L${n1(b[0])} ${n1(b[1])}` : `C${n1(m1)} ${n1(a[1])} ${n1(m2)} ${n1(b[1])} ${n1(gate)} ${n1(b[1])}${gate === b[0] ? "" : `L${n1(b[0])} ${n1(b[1])}`}`;
  wires.push({ id, d: `M${n1(a[0])} ${n1(a[1])}${stub ? `L${n1(s)} ${n1(a[1])}` : ""}${curve}` });
  flows.push({ d: `M${n1(s)} ${n1(a[1])}${curve}`, ids: [id] });
  if (!stub) return;
  const key = `${parent}|${Math.sign(stub)}`;
  const st = stubs.get(key) ?? { d: `M${n1(a[0])} ${n1(a[1])}L${n1(s)} ${n1(a[1])}`, ids: [] };
  st.ids.push(id);
  stubs.set(key, st);
}

/**
 * Vějíř na úzké kartě: vlevo kmen až k hlavnímu switchi, z něj vějíř zařízení na kabelu, pod ním vějíř každého
 * vysílače. Názvy jsou vpravo od zařízení, k vysílačům vede čára po levém okraji.
 */
export function fanListLayout(tree: NetTree, collapsed: NetCollapsed, width: number, extra = NONE): NetLayout {
  const trunk = extra.even ? [tree.root] : trunkOf(tree);
  const { wifi, wired } = extra.even ? { wifi: [], wired: branchGroups(tree, collapsed) } : fanGroups(tree, collapsed, trunk);
  const x0 = 44;
  const edge = 2;
  // Kolečko −/+ je celé vedle názvu vysílače, ať si neberou dotyk; paprsky začínají za ním.
  const out = 108;
  const hubOut = 86;
  const far = Math.max(146, Math.min(width - 168, width * 0.5, 260));
  const bulge = Math.min(80, (far - out - 24) / 0.58);
  const nodes: NetPlace[] = [];
  const pos = new Map<string, Pt>();
  const via = (id: string, y: number, toggle: boolean) => {
    pos.set(id, [x0, y]);
    nodes.push({ id, x: x0, y, size: 40, label: "below", lw: trunk.includes(id) ? 80 : 76, toggle: toggle ? { x: x0 + 52, y } : undefined });
  };
  /** Oblouk zařízení kolem výšky `cy`; vrací spodní okraj. */
  const stepOf = (list: NetNode[]) => 46 + most(extra, list.map((n) => n.id));
  const arc = (list: NetNode[], cy: number): number => {
    const step = stepOf(list);
    const half = ((list.length - 1) / 2) * step;
    const bow = Math.max(half * 1.1, 150);
    list.forEach((n, i) => {
      const dy = i * step - half;
      const x = far - bulge * (1 - Math.sqrt(1 - (dy / bow) ** 2));
      pos.set(n.id, [x, cy + dy]);
      nodes.push({ id: n.id, x, y: cy + dy, h: step, size: 32, label: "right", lw: Math.max(60, width - x - 30) });
    });
    return cy + half + step / 2;
  };
  const rank = (n: NetNode) => trunk.indexOf(n.parent ?? "");
  const direct = [...wired, ...wifi].filter((g) => !g.via).flatMap((g) => g.leaves).sort((a, b) => rank(a) - rank(b));
  const hubY = Math.max(28 + (trunk.length - 1) * (114 + most(extra, trunk)), (direct.length / 2) * stepOf(direct) + 4);
  trunk.forEach((id, i) => via(id, trunk.length > 1 ? 28 + (i * (hubY - 28)) / (trunk.length - 1) : hubY, false));
  let y = Math.max(hubY + 84 + extra.px(trunk[trunk.length - 1]), direct.length ? arc(direct, hubY) : 0) + 14;
  for (const g of [...wired, ...wifi]) {
    if (!g.via) continue;
    const cy = y + Math.max(26, (g.leaves.length * stepOf(g.leaves)) / 2);
    via(g.via, cy, g.leaves.length > 0 || collapsed.has(g.via));
    y = Math.max(cy + 84 + extra.px(g.via), g.leaves.length ? arc(g.leaves, cy) : 0) + 14;
  }
  const wires: NetWire[] = [];
  const flows: NetFlow[] = [];
  const stubs = new Map<string, NetFlow>();
  const spine = new Map<string, { id: string; y: number }[]>();
  for (const [id, b] of pos) {
    const p = tree.byId.get(id)?.parent;
    const a = id === tree.root || !p ? undefined : pos.get(p);
    if (!a || !p) continue;
    const t = trunk.indexOf(id);
    if (t > 0) {
      // Kmen začíná až pod názvem.
      const d = roundPath([[x0, a[1] + (p === tree.root ? 46 : 82 + extra.px(p))], b]);
      wires.push({ id, d });
      flows.push({ d, ids: [id] });
    } else if (a[0] !== x0) hop(id, a, b, 1, 32, wires, flows);
    else if (b[0] !== x0) spread(id, p, a, b, (trunk.includes(p) ? hubOut : out) - a[0], wires, flows, stubs, "rays");
    else {
      wires.push({ id, d: roundPath([a, [edge, a[1]], [edge, b[1]], b]) });
      spine.set(p, [...(spine.get(p) ?? []), { id, y: b[1] }]);
    }
  }
  for (const [p, l] of spine) {
    const a = pos.get(p)!;
    flows.push({ d: roundPath([a, [edge, a[1]]]), ids: l.map((x) => x.id) });
    for (const s of [-1, 1]) {
      const side = l.filter((x) => (x.y - a[1]) * s > 0).sort((q, w) => (q.y - w.y) * s);
      side.forEach((k, i) => {
        const from: Pt = [edge, i ? side[i - 1].y : a[1]];
        const last = i === side.length - 1;
        flows.push({ d: roundPath(last ? [from, [edge, k.y], [x0, k.y]] : [from, [edge, k.y]]), ids: side.slice(i).map((x) => x.id) });
        if (!last) flows.push({ d: roundPath([[edge, k.y], [x0, k.y]]), ids: [k.id] });
      });
    }
  }
  flows.push(...stubs.values());
  return { w: width, h: y - 6, focus: 0, nodes, wires, flows };
}
