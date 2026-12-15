// Zkušební obrázek domu s FVE v izometrické perspektivě (27. 11. 2026) a ukázka konceptu
// karty Energie se schématem „Vlastní“: obrázek domu + nakreslené cesty toku energie.
// Spuštění (z adresáře frontend): node scripts/fve-dum.mjs
// Výstup: docs/navrhy/fve-dum.svg, fve-dum.png (obrázek, jaký si uživatel nahraje),
//         docs/navrhy/fve-vlastni-navrh.html (+ .jpg snímek) – koncept karty.
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const OUT = new URL("../../docs/navrhy/", import.meta.url);
const K = 42; // px na metr
const C = Math.cos(Math.PI / 6);
// Izometrie: osa x doprava dolů, osa y doleva dolů, z nahoru.
const iso = (x, y, z) => [(x - y) * C * K, (x + y) * 0.5 * K - z * K];
const pts = [];
const P = (x, y, z) => {
  const p = iso(x, y, z);
  pts.push(p);
  return p;
};
const f = (n) => Math.round(n * 10) / 10;
const poly = (ps, fill, extra = "") => `<polygon points="${ps.map((p) => `${f(p[0])},${f(p[1])}`).join(" ")}" fill="${fill}" ${extra}/>`;
const out = [];
const add = (s) => out.push(s);

/** Kvádr: viditelné stěny vršek, přední (+y) a boční (+x). */
function box(x0, y0, z0, x1, y1, z1, top, front, side, extra = "") {
  add(poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], top, extra));
  add(poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], front, extra));
  add(poly([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], side, extra));
}
const onY = (y, x0, x1, z0, z1, fill, extra) => add(poly([P(x0, y, z0), P(x1, y, z0), P(x1, y, z1), P(x0, y, z1)], fill, extra));
const onX = (x, y0, y1, z0, z1, fill, extra) => add(poly([P(x, y0, z0), P(x, y1, z0), P(x, y1, z1), P(x, y0, z1)], fill, extra));
/** Okno se světlem a rámem na stěně y nebo x. */
const winY = (y, x0, x1, z0, z1) => {
  onY(y, x0 - 0.08, x1 + 0.08, z0 - 0.08, z1 + 0.08, "#5b4b3d");
  onY(y + 0.01, x0, x1, z0, z1, "url(#lit)");
  onY(y + 0.02, (x0 + x1) / 2 - 0.03, (x0 + x1) / 2 + 0.03, z0, z1, "#5b4b3d");
};
const winX = (x, y0, y1, z0, z1) => {
  onX(x, y0 - 0.08, y1 + 0.08, z0 - 0.08, z1 + 0.08, "#4d4034");
  onX(x + 0.01, y0, y1, z0, z1, "url(#lit2)");
  onX(x + 0.02, y0, y1, (z0 + z1) / 2 - 0.03, (z0 + z1) / 2 + 0.03, "#4d4034");
};
/** Kružnice na rovině y (ventilátor). */
const circleY = (y, cx, cz, r, fill, extra = "") => {
  const ps = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    ps.push(P(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r));
  }
  add(poly(ps, fill, extra));
};
/** Strom: kmen a dvě koule koruny. */
const tree = (x, y, h, r) => {
  box(x - 0.12, y - 0.12, 0, x + 0.12, y + 0.12, h * 0.45, "#6b4f3a", "#5a4130", "#4a3527");
  const [cx, cy] = P(x, y, h * 0.62);
  add(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * K)}" fill="url(#leaf)"/>`);
  add(`<circle cx="${f(cx + r * K * 0.35)}" cy="${f(cy - r * K * 0.55)}" r="${f(r * K * 0.62)}" fill="url(#leaf)" opacity=".9"/>`);
  pts.push([cx - r * K, cy - r * K * 1.3], [cx + r * K, cy + r * K]);
};

// ── Scéna ──────────────────────────────────────────────────────────────
// Pozemek (deska se zeminou)
box(0, 0, -0.6, 16.5, 13, 0, "url(#grass)", "#3b2e25", "#2e241d");
// Příjezdová cesta ke garážovému stání a chodník k domu
add(poly([P(11.6, 0, 0), P(16.5, 0, 0), P(16.5, 7.6, 0), P(11.6, 7.6, 0)], "#7d838b"));
add(poly([P(6.1, 9, 0), P(7.1, 9, 0), P(7.1, 13, 0), P(6.1, 13, 0)], "#9a958c"));
// Sloup sítě vzadu vlevo s vedením na technickou místnost
tree(14.6, 1.4, 4.2, 1.25);
box(0.7, 1.7, 0, 0.95, 1.95, 7, "#7a5a42", "#6b4f3a", "#5a4130");
box(0.2, 1.75, 6.3, 1.45, 1.9, 6.45, "#7a5a42", "#6b4f3a", "#5a4130");
{
  const a = P(0.82, 1.82, 6.45);
  const b = P(0.8, 5.05, 2.75);
  add(`<path d="M${f(a[0])} ${f(a[1])} Q${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2 + 18)} ${f(b[0])} ${f(b[1])}" stroke="#1d2026" stroke-width="2" fill="none"/>`);
}
// Technická místnost (přístavek) se střídačem a baterií na přední stěně
box(0.6, 5, 0, 3, 9, 2.6, "#4f555d", "#ddd6ca", "#c2baad");
box(0.5, 4.9, 2.6, 3, 9.1, 2.72, "#5d646d", "#3b4048", "#33373e");
// Dům: zadní střecha, stěny, štít, přední střecha s panely
const R = { ridge: 5.3, eave: 3, y0: 3, y1: 9, x0: 3, x1: 11, o: 0.4 };
const roofZ = (y) => R.ridge - ((R.ridge - R.eave) * Math.abs(y - 6)) / 3;
add(poly([P(R.x0 - 0.3, 6, R.ridge), P(R.x1 + 0.3, 6, R.ridge), P(R.x1 + 0.3, R.y0 - R.o, roofZ(R.y0 - R.o)), P(R.x0 - 0.3, R.y0 - R.o, roofZ(R.y0 - R.o))], "#2c3037"));
onY(R.y1, R.x0, R.x1, 0, R.eave, "#ebe5db");
add(poly([P(R.x1, R.y0, 0), P(R.x1, R.y1, 0), P(R.x1, R.y1, R.eave), P(R.x1, 6, R.ridge), P(R.x1, R.y0, R.eave)], "#d2cabe"));
// Sokl
onY(R.y1 + 0.01, R.x0, R.x1, 0, 0.35, "#8f877c");
onX(R.x1 + 0.01, R.y0, R.y1, 0, 0.35, "#7c756b");
// Okna a dveře
winY(R.y1 + 0.02, 3.8, 5.4, 1.0, 2.2);
winY(R.y1 + 0.02, 8.3, 9.9, 1.0, 2.2);
onY(R.y1 + 0.02, 6.15, 7.05, 0.35, 2.25, "#6b4a33");
onY(R.y1 + 0.03, 6.85, 6.95, 1.2, 1.35, "#d8c08a");
winX(R.x1 + 0.02, 3.8, 5.2, 1.0, 2.2);
winX(R.x1 + 0.02, 7.2, 8.3, 1.0, 2.2);
winX(R.x1 + 0.02, 5.6, 6.4, 3.35, 4.1);
// Přední střecha + čelo + hrana štítu
const fr = [P(R.x0 - 0.3, 6, R.ridge), P(R.x1 + 0.3, 6, R.ridge), P(R.x1 + 0.3, R.y1 + R.o, roofZ(R.y1 + R.o)), P(R.x0 - 0.3, R.y1 + R.o, roofZ(R.y1 + R.o))];
add(poly(fr, "url(#roof)"));
add(poly([P(R.x0 - 0.3, R.y1 + R.o, roofZ(R.y1 + R.o)), P(R.x1 + 0.3, R.y1 + R.o, roofZ(R.y1 + R.o)), P(R.x1 + 0.3, R.y1 + R.o, roofZ(R.y1 + R.o) - 0.18), P(R.x0 - 0.3, R.y1 + R.o, roofZ(R.y1 + R.o) - 0.18)], "#22262c"));
add(poly([P(R.x1 + 0.3, 6, R.ridge), P(R.x1 + 0.3, R.y1 + R.o, roofZ(R.y1 + R.o)), P(R.x1 + 0.3, R.y1 + R.o, roofZ(R.y1 + R.o) - 0.18), P(R.x1 + 0.3, 6, R.ridge - 0.18)], "#1c1f24"));
add(poly([P(R.x1 + 0.3, 6, R.ridge), P(R.x1 + 0.3, R.y0 - R.o, roofZ(R.y0 - R.o)), P(R.x1 + 0.3, R.y0 - R.o, roofZ(R.y0 - R.o) - 0.18), P(R.x1 + 0.3, 6, R.ridge - 0.18)], "#1c1f24"));
// Fotovoltaické panely: 2 řady × 6, mírně nad střechou
const rp = (x, t) => P(x, 6 + 3.2 * t, roofZ(6 + 3.2 * t) + 0.06);
const PV = { x0: 3.5, x1: 10.7, cols: 6, rows: 2, t0: 0.1, t1: 0.92 };
for (let r = 0; r < PV.rows; r++)
  for (let c = 0; c < PV.cols; c++) {
    const w = (PV.x1 - PV.x0) / PV.cols;
    const h = (PV.t1 - PV.t0) / PV.rows;
    const xa = PV.x0 + c * w + 0.04;
    const xb = PV.x0 + (c + 1) * w - 0.04;
    const ta = PV.t0 + r * h + 0.02;
    const tb = PV.t0 + (r + 1) * h - 0.02;
    add(poly([rp(xa, ta), rp(xb, ta), rp(xb, tb), rp(xa, tb)], "url(#pv)", `stroke="#c9d1dc" stroke-width="1.2"`));
    for (let i = 1; i < 4; i++) {
      const x = xa + ((xb - xa) * i) / 4;
      const [p, q] = [rp(x, ta), rp(x, tb)];
      add(`<line x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(q[0])}" y2="${f(q[1])}" stroke="#6f8fd0" stroke-opacity=".45" stroke-width=".8"/>`);
    }
    for (let i = 1; i < 3; i++) {
      const t = ta + ((tb - ta) * i) / 3;
      const [p, q] = [rp(xa, t), rp(xb, t)];
      add(`<line x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(q[0])}" y2="${f(q[1])}" stroke="#6f8fd0" stroke-opacity=".45" stroke-width=".8"/>`);
    }
  }
// Střídač (bílá skříň s displejem) a baterie (věž s LED) na přístavku
box(1.0, 9, 1.25, 1.8, 9.22, 2.1, "#ffffff", "#eef0f3", "#c3c8cf");
onY(9.23, 1.2, 1.6, 1.75, 1.95, "#1d2a3a");
onY(9.24, 1.25, 1.33, 1.82, 1.88, "#3fcf7a");
box(2.0, 9, 0.25, 2.8, 9.3, 1.55, "#f4f5f7", "#e3e6ea", "#bfc5cc");
for (let i = 0; i < 4; i++) onY(9.31, 2.15, 2.65, 1.25 - i * 0.12, 1.3 - i * 0.12, i < 3 ? "#3fcf7a" : "#4a5058");
// Tepelné čerpadlo před domem
box(8.4, 9.45, 0, 9.8, 9.95, 1.0, "#e9ecef", "#d7dce2", "#b3bac3");
circleY(9.96, 8.85, 0.5, 0.33, "#59606a");
circleY(9.97, 8.85, 0.5, 0.08, "#9aa2ad");
// Wallbox na boční stěně a auto na stání
box(11, 4.3, 0.95, 11.18, 4.85, 1.7, "#f4f5f7", "#e3e6ea", "#c9ced5");
onX(11.19, 4.45, 4.7, 1.45, 1.6, "#35c6ff");
box(12.4, 3.6, 0.28, 14.1, 7.6, 1.0, "#5a8ad0", "#3d6fb6", "#2f5a98");
box(12.65, 4.6, 1.0, 13.85, 6.6, 1.55, "#2a3542", "#23303f", "#1c2632");
box(12.65, 4.6, 1.55, 13.85, 6.6, 1.6, "#5a8ad0", "#3d6fb6", "#2f5a98");
for (const y of [4.2, 7.0]) onX(14.11, y - 0.35, y + 0.35, 0, 0.55, "#14171c");
onY(7.61, 12.6, 13.9, 0.6, 0.8, "#ffe08a");
// Bazén
box(12, 8.4, 0, 15.8, 12.2, 0.15, "#ddd7cb", "#bdb6a9", "#a8a194");
add(poly([P(12.35, 8.75, 0.16), P(15.45, 8.75, 0.16), P(15.45, 11.85, 0.16), P(12.35, 11.85, 0.16)], "url(#water)"));
// Keře vpředu
tree(1.4, 12.0, 2.2, 0.75);
tree(4.0, 12.3, 1.8, 0.6);

// Kotvy (body pro pilulky s hodnotami a cesty toku) ve 3D
const A = {
  pv: [7.1, 7.9, 4.5],
  inv: [1.4, 9.22, 1.68],
  bat: [2.4, 9.3, 0.9],
  grid: [0.82, 1.82, 6.6],
  house: [8.6, 9, 2.75],
  car: [13.2, 5.6, 1.6],
  pool: [13.9, 10.3, 0.2],
  hp: [9.1, 9.95, 1.05],
};
// Cesty toku po osách (jako s přichycením k izometrické mřížce)
const FLOWS = [
  { id: "pv", color: "#ffb43a", w: 4, pts: [[3.6, 9.02, 3.0], [3.05, 9.12, 3.0], [3.05, 9.12, 2.45], [1.4, 9.12, 2.45], [1.4, 9.12, 2.1]] },
  { id: "bat", color: "#3fcf7a", w: 4, pts: [[1.8, 9.2, 1.45], [2.4, 9.2, 1.45], [2.4, 9.2, 1.55]] },
  { id: "grid", color: "#9b8cff", w: 4, rev: true, pts: [[0.82, 1.82, 6.4], [0.8, 5.05, 2.75], [0.8, 9.12, 2.75], [0.8, 9.12, 1.68], [1.0, 9.12, 1.68]] },
  { id: "house", color: "#ff4fa3", w: 4, pts: [[1.4, 9.15, 1.25], [1.4, 9.15, 0.12], [3.2, 9.15, 0.12], [3.2, 9.15, 0.6], [5.0, 9.05, 0.6]] },
  { id: "car", color: "#35c6ff", w: 3, pts: [[3.2, 9.15, 0.12], [11.12, 9.15, 0.12], [11.12, 4.6, 0.12], [11.12, 4.6, 0.95]] },
  { id: "hp", color: "#ff8a3a", w: 3, pts: [[8.6, 9.15, 0.12], [8.6, 9.45, 0.12]] },
  { id: "pool", color: "#4fd6e6", w: 3, pts: [[11.12, 9.15, 0.12], [12.2, 9.15, 0.12], [12.2, 8.55, 0.12]] },
];

const xs = pts.map((p) => p[0]);
const ys = pts.map((p) => p[1]);
const pad = 14;
const vb = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) - Math.min(...xs) + pad * 2, Math.max(...ys) - Math.min(...ys) + pad * 2].map(f);
const defs = `<defs>
  <linearGradient id="grass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5c7a4c"/><stop offset="1" stop-color="#46623b"/></linearGradient>
  <linearGradient id="roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#444a53"/><stop offset="1" stop-color="#363b43"/></linearGradient>
  <linearGradient id="pv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a4a8c"/><stop offset=".55" stop-color="#18306a"/><stop offset="1" stop-color="#22407e"/></linearGradient>
  <linearGradient id="lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3a0"/><stop offset="1" stop-color="#f5b85a"/></linearGradient>
  <linearGradient id="lit2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6cf86"/><stop offset="1" stop-color="#d99a45"/></linearGradient>
  <linearGradient id="water" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6fd3f0"/><stop offset="1" stop-color="#1f86c6"/></linearGradient>
  <radialGradient id="leaf" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#7aa35c"/><stop offset="1" stop-color="#3f6233"/></radialGradient>
</defs>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(" ")}" width="${Math.round(vb[2] * 2)}" height="${Math.round(vb[3] * 2)}">${defs}${out.join("")}</svg>`;
writeFileSync(new URL("fve-dum.svg", OUT), svg);

// ── Ukázka konceptu karty ───────────────────────────────────────────────
const pct = (p) => [((p[0] - vb[0]) / vb[2]) * 100, ((p[1] - vb[1]) / vb[3]) * 100];
const flowSvg = (edit) =>
  FLOWS.map((fl) => {
    const d = "M" + fl.pts.map((q) => iso(...q).map(f).join(" ")).join(" L");
    const handles = edit && fl.id === "car" ? fl.pts.map((q) => iso(...q)).map((p) => `<circle class="h" cx="${f(p[0])}" cy="${f(p[1])}" r="6"/>`).join("") : "";
    return `<g class="fl ${edit && fl.id === "car" ? "sel" : ""}" style="--c:${fl.color}"><path class="base" d="${d}" stroke-width="${fl.w}"/><path class="dots ${fl.rev ? "rev" : ""}" d="${d}" stroke-width="${fl.w + 2}"/>${handles}</g>`;
  }).join("");
const isoGrid = () => {
  const ls = [];
  for (let i = -2; i <= 18; i++) {
    const a = iso(i, -1, 0), b = iso(i, 14, 0), c = iso(-1, i, 0), d = iso(18, i, 0);
    ls.push(`<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}"/>`, `<line x1="${f(c[0])}" y1="${f(c[1])}" x2="${f(d[0])}" y2="${f(d[1])}"/>`);
  }
  return `<g class="grid">${ls.join("")}</g>`;
};
const PILLS = [
  ["pv", "mdi-solar", "5,4 kW", "FVE"],
  ["grid", "mdi-grid", "1,2 kW", "Přetok"],
  ["inv", "", "41 °C", "Střídač"],
  ["bat", "", "78 %", "+2,3 kW"],
  ["house", "", "1,3 kW", "Dům"],
  ["car", "", "1,1 kW", "Auto"],
  ["pool", "", "0,6 kW", "Bazén"],
  ["hp", "", "0,4 kW", "TČ"],
];
const pillOff = { pv: [3, -7], grid: [9, 7], inv: [-9, 6], bat: [5, 6], house: [0, 0], car: [4, -9], pool: [6, 5], hp: [3, 7] };
const pills = PILLS.map(([k, , v, l]) => {
  const [x, y] = pct(iso(...A[k]));
  const [dx, dy] = pillOff[k];
  const col = { pv: "#ffb43a", grid: "#9b8cff", inv: "#c9d1dc", bat: "#3fcf7a", house: "#ff4fa3", car: "#35c6ff", pool: "#4fd6e6", hp: "#ff8a3a" }[k];
  return `<div class="pill" style="left:${f(x + dx)}%;top:${f(y + dy)}%;--c:${col}"><b>${v}</b><span>${l}</span></div>`;
}).join("");
const scene = (edit) => `<div class="scene ${edit ? "edit" : ""}"><svg viewBox="${vb.join(" ")}">${edit ? isoGrid() : ""}<image href="fve-dum.svg" x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}"/>${flowSvg(edit)}</svg>${edit ? "" : pills}</div>`;

const html = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Vi – Energie: schéma Vlastní (koncept)</title><style>
:root{--a1:#35c6ff;--a2:#ff4fa3;--a3:#ffb43a;--t:#eef1f6;--m:rgba(238,241,246,.62)}
body{margin:0;padding:28px;background:radial-gradient(1200px 700px at 20% 0%,#2a2340,#12141c 60%);font-family:system-ui,Segoe UI,Roboto,sans-serif;color:var(--t)}
h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;color:var(--m);font-weight:500;margin:22px 0 8px}
.row{display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start}
.card{position:relative;width:640px;border-radius:22px;padding:16px;background:rgba(10,12,20,.42);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.12);box-shadow:0 12px 32px rgba(0,0,0,.35);box-sizing:border-box}
.card::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:linear-gradient(135deg,var(--a1),var(--a2),var(--a3));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;opacity:.55;pointer-events:none}
.hd{display:flex;align-items:center;gap:10px;margin-bottom:10px}.hd .ttl{font-size:18px;font-weight:700;flex:1}
.chip{font-size:12px;font-weight:600;padding:5px 10px;border-radius:999px;background:color-mix(in srgb,var(--c) 16%,transparent);color:var(--c);border:1px solid color-mix(in srgb,var(--c) 40%,transparent)}
.seg{display:flex;background:rgba(255,255,255,.07);border-radius:999px;padding:3px}.seg span{font-size:12px;padding:4px 10px;border-radius:999px;color:var(--m)}.seg .on{background:#fff;color:#111;font-weight:600}
.scene{position:relative;border-radius:16px;overflow:hidden;background:rgba(255,255,255,.04)}
.scene svg{display:block;width:100%;height:auto}
.fl .base{fill:none;stroke:var(--c);stroke-opacity:.35;stroke-linecap:round;stroke-linejoin:round}
.fl .dots{fill:none;stroke:var(--c);stroke-linecap:round;stroke-dasharray:.1 16;animation:run 1.1s linear infinite;filter:drop-shadow(0 0 4px var(--c))}
.fl .dots.rev{animation-direction:reverse}
@keyframes run{to{stroke-dashoffset:-16.1}}
.pill{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;padding:4px 9px;border-radius:12px;background:rgba(12,14,22,.62);backdrop-filter:blur(8px);border:1px solid color-mix(in srgb,var(--c) 55%,transparent);box-shadow:0 0 12px color-mix(in srgb,var(--c) 30%,transparent);line-height:1.15}
.pill b{font-size:13px}.pill span{font-size:10px;color:var(--m)}
.tags{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px}.tags div{background:rgba(255,255,255,.06);border-radius:12px;padding:7px 10px;font-size:11px;color:var(--m)}.tags b{display:block;color:var(--t);font-size:14px}
.scene.edit{background-image:none}.grid line{stroke:rgba(255,255,255,.10);stroke-width:1}
.edit .fl{opacity:.45}.edit .fl.sel{opacity:1}.edit .fl.sel .base{stroke-opacity:.9;stroke-dasharray:6 4}
.h{fill:#fff;stroke:var(--a1);stroke-width:3}
.ed{width:360px;border-radius:18px;background:#1c1e24;border:1px solid rgba(255,255,255,.1);padding:14px;box-sizing:border-box;font-size:13px}
.ed h3{margin:0 0 8px;font-size:14px}.f{margin:8px 0}.f label{display:block;font-size:11px;color:var(--m);margin-bottom:4px}
.in{background:rgba(255,255,255,.06);border-radius:10px;padding:8px 10px}.sg{display:flex;gap:4px}.sg span{flex:1;text-align:center;padding:7px 4px;border-radius:10px;background:rgba(255,255,255,.06);font-size:12px}.sg .on{background:var(--a1);color:#06121a;font-weight:600}
.sw{display:inline-block;width:18px;height:18px;border-radius:6px;vertical-align:middle;margin-right:6px}
.tool{display:flex;gap:6px;margin-bottom:8px}.tool span{font-size:12px;padding:6px 10px;border-radius:10px;background:rgba(255,255,255,.07)}.tool .on{background:var(--a1);color:#06121a;font-weight:600}
ul{max-width:1040px;line-height:1.55;font-size:14px}
</style></head><body>
<h1>Karta Energie – schéma „Vlastní“ (koncept)</h1>
<div style="color:var(--m);font-size:13px">Obrázek domu je zkušební (izometrická perspektiva, fve-dum.png). Cesty toku a hodnoty kreslí karta nad obrázek.</div>
<h2>Na kartě: poledne – FVE nabíjí baterii, kryje dům, auto, bazén a přetéká do sítě</h2>
<div class="row"><div class="card"><div class="hd"><div class="ttl">Energie</div><span class="chip" style="--c:#3fcf7a">Soběstačnost 100 %</span><div class="seg"><span class="on">Teď</span><span>Dnes</span></div></div>
${scene(false)}
<div class="tags"><div>Vyrobeno<b>31,4 kWh</b></div><div>Spotřeba<b>22,7 kWh</b></div><div>Odběr<b>4,1 kWh</b></div><div>Dodávka<b>9,8 kWh</b></div></div></div></div>
<h2>V editoru: Schéma → Vlastní → kreslení cesty (vybraná cesta Auto, body jdou přetáhnout, čáry se přichytí k os domu)</h2>
<div class="row"><div class="card"><div class="tool"><span class="on">✎ Kreslit cestu</span><span>⊹ Přidat hodnotu</span><span class="on">◇ Mřížka v perspektivě</span><span>↶ Zpět</span></div>${scene(true)}</div>
<div class="ed"><h3>Cesta: Auto</h3>
<div class="f"><label>Entita výkonu</label><div class="in">sensor.wallbox_power</div></div>
<div class="f"><label>Znaménko</label><div class="sg"><span class="on">+ = nabíjí</span><span>− = nabíjí</span></div></div>
<div class="f"><label>Směr toku</label><div class="sg"><span class="on">Podle znaménka</span><span>Tam</span><span>Zpět</span></div></div>
<div class="f"><label>Barva</label><div class="in"><span class="sw" style="background:#35c6ff"></span>Podle typu (Auto)</div></div>
<div class="f"><label>Animace</label><div class="sg"><span class="on">Tečky</span><span>Pomlčky</span><span>Šipky</span><span>Záře</span></div></div>
<div class="f"><label>Rychlost podle výkonu · stojí pod</label><div class="in">20 W</div></div>
<div class="f"><label>Animace podle stavu</label><div class="in">+ Přidat pravidlo</div></div>
</div></div>
</body></html>`;
writeFileSync(new URL("fve-vlastni-navrh.html", OUT), html);

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: Math.round(vb[2] * 2), height: Math.round(vb[3] * 2) } });
  await page.setContent(`<style>body{margin:0;background:transparent}</style>${svg.replace(/width="\d+" height="\d+"/, 'width="100%"')}`);
  await page.screenshot({ path: new URL("fve-dum.png", OUT).pathname.slice(1), omitBackground: true, fullPage: true });
  const p2 = await browser.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1.5 });
  await p2.goto(new URL("fve-vlastni-navrh.html", OUT).href);
  await p2.waitForTimeout(600);
  await p2.screenshot({ path: new URL("fve-vlastni-navrh.jpg", OUT).pathname.slice(1), fullPage: true, quality: 82, type: "jpeg" });
} finally {
  await browser.close();
}
console.log("hotovo", vb.join(" "));
