// Kontrola spojů kreslených ikon (7. 12. 2026): kde na sebe navazují dva díly (trubka a tělo,
// nožka a nádrž, motor a spirála), nesmí mezi nimi prosvítat pozadí. Navazující díl má sahat pod sousední.
// Hledá úzké kousky pozadí uzavřené kresbou (morfologické uzavření masky). Běží v prohlížeči na ukázce
// demo/index.html; používá ho scripts/check-icon-joints.mjs a ruční prohlížení (window.viJoints.show).
const PROPS = ["fill", "stroke", "opacity", "fill-opacity", "stroke-opacity", "stroke-width", "display", "visibility", "stop-color", "stop-opacity", "stroke-linecap", "stroke-linejoin", "transform", "fill-rule"];
const S = 288; // 6× zvětšeno
// Poloměr uzavření 1 jednotka ikony: najde úzké klínky u spojů (širší prohlubně jsou tvar, ne chyba).
let R = 6;
let MIN = 15; // nejmenší hlášený kousek (px při 6×)
const MAX = 600; // větší mezery jsou záměrné (mezi žebry, lopatkami…)

async function raster(svgEl, size) {
  const c = svgEl.cloneNode(true);
  const o = [svgEl, ...svgEl.querySelectorAll("*")];
  const n = [c, ...c.querySelectorAll("*")];
  o.forEach((e, i) => {
    const cs = getComputedStyle(e);
    let st = "";
    for (const p of PROPS) {
      const v = cs.getPropertyValue(p);
      if (p === "transform" && v === "none") continue;
      st += `${p}:${v};`;
    }
    n[i].setAttribute("style", st);
    n[i].removeAttribute("class");
  });
  c.style.opacity = "1";
  // Texty (číslice, nápisy značky) nejsou díly: v obrázku bez písma ikony by hlásily nesmysly.
  for (const t of c.querySelectorAll("text")) t.remove();
  c.setAttribute("width", size);
  c.setAttribute("height", size);
  c.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(c));
  await img.decode();
  return img;
}

function gaps(a) {
  const m = new Uint8Array(S * S);
  for (let i = 0; i < S * S; i++) m[i] = a[i * 4 + 3] > 20 ? 1 : 0;
  const pass = (src, v, horiz) => {
    const out = new Uint8Array(S * S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        let r = !v;
        for (let d = -R; d <= R; d++) {
          const X = horiz ? x + d : x;
          const Y = horiz ? y : y + d;
          const s = X < 0 || Y < 0 || X >= S || Y >= S ? 0 : src[Y * S + X];
          if (!!s === v) {
            r = v;
            break;
          }
        }
        out[y * S + x] = r ? 1 : 0;
      }
    return out;
  };
  const closed = pass(pass(pass(pass(m, true, true), true, false), false, true), false, false);
  const gp = new Uint8Array(S * S);
  for (let i = 0; i < S * S; i++) gp[i] = closed[i] && !m[i] ? 1 : 0;
  const seen = new Uint8Array(S * S);
  const out = [];
  for (let i = 0; i < S * S; i++) {
    if (!gp[i] || seen[i]) continue;
    const q = [i];
    let k = 0;
    let sx = 0;
    let sy = 0;
    seen[i] = 1;
    while (k < q.length) {
      const j = q[k++];
      sx += j % S;
      sy += (j / S) | 0;
      for (const nb of [j - 1, j + 1, j - S, j + S])
        if (nb >= 0 && nb < S * S && gp[nb] && !seen[nb]) {
          seen[nb] = 1;
          q.push(nb);
        }
    }
    const cnt = q.length;
    if (cnt >= MIN && cnt <= MAX) out.push([Math.round((sx / cnt) * 48 / S), Math.round((sy / cnt) * 48 / S), cnt]);
  }
  return out;
}

function boxes() {
  return new Map([...document.querySelectorAll("#icons .iconbox")].filter((_, i) => i % 2 === 0).map((b) => [b.title, b]));
}

async function scan(ids, opt = {}) {
  R = opt.r ?? 6;
  MIN = opt.min ?? 15;
  const by = boxes();
  // Kov ikon je jinak poloprůhledný (prosvítá podklad dlaždice): pro kontrolu neprůhledný.
  document.getElementById("icons").style.setProperty("--vi-icon-metal-back", "#3a3a40");
  await new Promise((r) => setTimeout(r, 300));
  const res = {};
  for (const id of ids ?? [...by.keys()]) {
    const b = by.get(id);
    const svg = b?.querySelector("vi-icon")?.shadowRoot?.querySelector("svg");
    if (!svg) continue;
    const img = await raster(svg, S);
    const cv = new OffscreenCanvas(S, S);
    const g = cv.getContext("2d");
    g.drawImage(img, 0, 0);
    const r = gaps(g.getImageData(0, 0, S, S).data);
    if (r.length) res[id] = r;
  }
  return res;
}

/** Ruční prohlížení: ikony na purpurovém podkladu, nalezená místa zeleně. */
async function show(map, size = 150) {
  let sh = document.getElementById("joints-sheet");
  if (!sh) {
    sh = document.createElement("div");
    sh.id = "joints-sheet";
    sh.style.cssText = "position:fixed;inset:0;z-index:99999;background:#222;overflow:auto;display:flex;flex-wrap:wrap;gap:4px;padding:4px;align-content:flex-start";
    document.body.append(sh);
  }
  sh.innerHTML = "";
  const by = boxes();
  for (const [id, comps] of Object.entries(map)) {
    const svg = by.get(id)?.querySelector("vi-icon")?.shadowRoot?.querySelector("svg");
    if (!svg) continue;
    const img = await raster(svg, size);
    const cv = document.createElement("canvas");
    cv.width = size;
    cv.height = size + 14;
    const x = cv.getContext("2d");
    x.fillStyle = "#ff00d4";
    x.fillRect(0, 0, size, size);
    x.drawImage(img, 0, 0);
    x.strokeStyle = "#00e040";
    x.lineWidth = 2;
    for (const c of comps) {
      x.beginPath();
      x.arc((c[0] * size) / 48, (c[1] * size) / 48, size / 22, 0, 7);
      x.stroke();
    }
    x.fillStyle = "#fff";
    x.font = "11px sans-serif";
    x.fillText(id, 2, size + 11);
    sh.append(cv);
  }
}

/** Ruční prohlížení po stránkách (30 ikon): nejdřív scan, pak page(0), page(1)… */
let last = {};
async function page(n, per = 30, size = 140) {
  if (!Object.keys(last).length) last = await scan();
  const keys = Object.keys(last).slice(n * per, n * per + per);
  await show(Object.fromEntries(keys.map((k) => [k, last[k]])), size);
  return `${Object.keys(last).length} | ${keys.join(" ")}`;
}

window.viJoints = { scan, show, page, rescan: async () => (last = await scan()) };
