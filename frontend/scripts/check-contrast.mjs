// Kontrola kontrastu (27. 11. 2026: „vyberu styl z Vi a musí být použitelný vždy“).
// Projde ukázky karet v zástupcích všech skupin palet, na tmavém i světlém pozadí HA a s povrchem
// Plný i Sklo, a změří kontrast každého viditelného textu proti tomu, co je skutečně pod ním.
// Spuštění: v jednom okně `npm run demo`, ve druhém `node scripts/check-contrast.mjs [stránky…]`.
// Volby: --shots=<složka> uloží snímky karet (náhled pro uživatele), --palettes=a,b jen vybrané palety.
// Mez: běžný text 4,5 : 1, velký (od 18 px, nebo tučný od 14 px) 3 : 1 (WCAG AA).
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const PAGES = ["snimky", "svetlo", "tlacitko", "prepinac", "senzor", "entity", "termostat", "audio", "televize", "topeni", "topeni-podoby", "energie", "pocasi", "led-pasek", "mapa-site", "porty", "zigbee"];
const args = process.argv.slice(2);
const opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
const only = args.filter((a) => !a.startsWith("--"));
const pages = only.length ? PAGES.filter((p) => only.includes(p)) : PAGES;
// Zástupce každé skupiny palet (tmavé, vesmírné, espresso, mléčné, zemité, pastelové, světlé, světlé barevné).
const PALS = (opt("palettes") ?? "night,nebula,espresso,milk,milk-ocean,cream,mint,paper,glacier,paper-sunset").split(",");
const BGS = { tmave: "#111318", svetle: "#f3f4f6" };
const SURFACES = ["solid", "glass"];
const shots = opt("shots");
if (shots) mkdirSync(shots, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
let fails = 0;
const summary = [];
try {
  for (const name of pages) {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
    await page.goto(`http://localhost:5173/demo/${name}.html?w=380`);
    await page.waitForTimeout(1200);
    for (const pal of PALS)
      for (const [bgName, bg] of Object.entries(BGS))
        for (const surface of SURFACES) {
          const prep = await page.evaluate(
            async ({ pal, bg, surface }) => {
              const { PALETTES } = await import("/src/tokens/palettes.ts");
              const { applyTokens } = await import("/src/tokens/engine.ts");
              const p = PALETTES.find((x) => x.id === pal);
              if (!p) return { missing: true };
              // Bez přechodů a animací: jinak se barva textu přečte uprostřed přechodu z minulé palety (28. 12. 2026).
              const still = (root) => {
                const to = root instanceof ShadowRoot ? root : document.head;
                if (!to.querySelector("style.vi-still")) {
                  const st = document.createElement("style");
                  st.className = "vi-still";
                  st.textContent = "*,*::before,*::after{transition:none!important;animation:none!important}";
                  to.appendChild(st);
                }
                for (const el of root.querySelectorAll("*")) if (el.shadowRoot) still(el.shadowRoot);
              };
              still(document);
              // Nejdřív pozadí HA, pak paleta: hustota skla se počítá podle pozadí.
              document.documentElement.style.background = bg;
              document.documentElement.style.setProperty("--primary-background-color", bg);
              document.body.style.background = bg;
              applyTokens({ ...p.tokens, "glass-mode": surface });
              const cards = [...document.querySelectorAll("*")].filter((e) => e.tagName.startsWith("VI-") && e.tagName.endsWith("-CARD") && e.shadowRoot);
              for (const c of cards) {
                c.toggleAttribute("data-glass", surface === "glass");
                c.requestUpdate?.();
              }
              await new Promise((r) => setTimeout(r, 450));
              still(document);
              await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
              const up = (el) => el.parentElement ?? (el.getRootNode() instanceof ShadowRoot ? el.getRootNode().host : null);
              const texts = [];
              const roots = new Set();
              for (const card of cards) {
                const label = (card.closest(".item")?.firstChild?.textContent ?? card.tagName).trim().slice(0, 40);
                // Nedostupná entita, karta bez oprávnění a vypnuté zařízení jsou záměrně tlumené (neaktivní prvek, WCAG výjimka).
                if (/nedostupn|chybějící|bez oprávnění|vypnut/i.test(label)) continue;
                // Ekvalizér (layout: eq) nemá vlastní pozadí, otevírá se v okně: dostane povrch okna. Ostatní karty bez pozadí
                // leží opravdu na stránce HA a měří se tak.
                const face = card.shadowRoot.querySelector(".card");
                if (face && (card.config?.layout ?? card._config?.layout) === "eq") {
                  const other = cards.map((c) => c.shadowRoot.querySelector(".card")).find((f) => f && f !== face && getComputedStyle(f).backgroundImage !== "none");
                  // Okno má vždy neprůhledný podklad palety, i když jsou karty ze skla (parts/popup.ts).
                  if (other) face.style.background = "linear-gradient(160deg, var(--vi-color-surface-1, rgba(255, 255, 255, 0.12)), var(--vi-color-surface-3, rgba(255, 255, 255, 0.03))), var(--vi-color-surface-base, #101219)";
                }
                const walk = (root) => {
                  if (root instanceof ShadowRoot && root.host.tagName === "VI-ICON") return;
                  roots.add(root);
                  for (const el of root.querySelectorAll("*")) {
                    if (el.shadowRoot) walk(el.shadowRoot);
                    const own = [...el.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim()).map((c) => c.textContent.trim()).join(" ");
                    if (!own || el.classList?.contains("fallback") || el.tagName === "STYLE") continue;
                    // Vypnuté tlačítko (WCAG výjimka) a kreslicí lišta editoru, která na stránce ukázek neleží na kartě.
                    if (el.closest(":disabled, .stools")) continue;
                    // Zkratka aplikace v barvách značky (logo) není text Vi.
                    if (el.classList?.contains("appabc")) continue;
                    const cs = getComputedStyle(el);
                    if (cs.visibility === "hidden" || cs.display === "none") continue;
                    // Jen plocha samotného textu, ne ikona vedle něj ve stejném prvku (28. 12. 2026).
                    const node = [...el.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim()).sort((a, b) => b.textContent.trim().length - a.textContent.trim().length)[0];
                    const range = document.createRange();
                    range.selectNodeContents(node);
                    const rr = range.getBoundingClientRect();
                    const r = rr.width ? rr : el.getBoundingClientRect();
                    if (r.width < 2 || r.height < 4) continue;
                    // Text oříznutý posuvným pásem nebo skrytý za okrajem karty není vidět: neměří se.
                    let clipped = false;
                    for (let q = up(el); q && q !== card.parentElement && !clipped; q = up(q)) {
                      const o = getComputedStyle(q);
                      if (!/hidden|auto|scroll|clip/.test(`${o.overflowX} ${o.overflowY}`)) continue;
                      const b = q.getBoundingClientRect();
                      clipped = r.right > b.right + 1 || r.left < b.left - 1 || r.bottom > b.bottom + 1 || r.top < b.top - 1;
                    }
                    if (clipped) continue;
                    let op = 1;
                    for (let q = el; q && q !== card; q = up(q)) op *= +getComputedStyle(q).opacity;
                    if (op < 0.05) continue;
                    const size = parseFloat(cs.fontSize);
                    const big = size >= 18 || (size >= 14 && +cs.fontWeight >= 600);
                    el.setAttribute("data-vi-ct", String(texts.length));
                    texts.push({ label, part: `${el.parentElement?.getAttribute("class")?.split(" ")[0] ?? ""}>${el.getAttribute("class")?.split(" ").slice(0, 2).join(".") || el.tagName.toLowerCase()}`, text: own.slice(0, 24), color: el instanceof SVGElement ? cs.fill : cs.color, op, need: big ? 3 : 4.5, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height });
                  }
                };
                walk(card.shadowRoot);
              }
              const css = "*{transition:none!important;text-shadow:none!important}[data-vi-ct]{color:transparent!important;-webkit-text-fill-color:transparent!important}text[data-vi-ct],tspan[data-vi-ct]{fill:transparent!important;stroke:none!important}";
              for (const r of roots) {
                const st = document.createElement("style");
                st.className = "vi-ct";
                st.textContent = css;
                (r instanceof ShadowRoot ? r : document.head).appendChild(st);
              }
              window.__viTexts = texts;
              window.__viRoots = [...roots];
              await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
              return { n: texts.length, H: Math.ceil(document.documentElement.scrollHeight) };
            },
            { pal, bg, surface },
          );
          if (prep.missing) {
            console.log(`! paleta ${pal} neexistuje`);
            continue;
          }
          const shot = await page.screenshot({ fullPage: true, type: "png", animations: "disabled" });
          const res = await page.evaluate(async (b64) => {
            const img = new Image();
            img.src = `data:image/png;base64,${b64}`;
            await img.decode();
            const cv = document.createElement("canvas");
            cv.width = img.width;
            cv.height = img.height;
            const g = cv.getContext("2d", { willReadFrequently: true });
            g.drawImage(img, 0, 0);
            const parse = (s) => {
              s = String(s);
              const v = (s.match(/[\d.]+/g) || []).map(Number);
              if (v.length < 3) return null;
              if (s.startsWith("color(")) return [v[0] * 255, v[1] * 255, v[2] * 255, v[3] ?? 1];
              return [v[0], v[1], v[2], v[3] ?? 1];
            };
            const lum = ([r, g2, b]) => {
              const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
              return 0.2126 * f(r) + 0.7152 * f(g2) + 0.0722 * f(b);
            };
            const cr = (a, b) => {
              const [x, y] = [lum(a), lum(b)];
              return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
            };
            const bad = [];
            let worst = 99;
            for (const t of window.__viTexts) {
              const fg = parse(t.color);
              if (!fg) continue;
              const a = fg[3] * t.op;
              // Pozadí: 9 bodů v ploše textu, bere se ten nejhorší pro kontrast.
              // Třetí nejhorší z 9 bodů: jednotlivý bod může padnout na cizí grafiku (tečka, okraj).
              const all = [];
              for (const fx of [0.15, 0.5, 0.85])
                for (const fy of [0.3, 0.5, 0.7]) {
                  const d = g.getImageData(Math.round(t.x + t.w * fx), Math.round(t.y + t.h * fy), 1, 1).data;
                  const b = [d[0], d[1], d[2]];
                  const f = [0, 1, 2].map((i) => fg[i] * a + b[i] * (1 - a));
                  all.push(cr(f, b));
                }
              const ratio = all.sort((x, y) => x - y)[2];
              worst = Math.min(worst, ratio);
              if (ratio < t.need) bad.push(`${t.label}: „${t.text}“ ${ratio.toFixed(1)} [${t.part}] (barva ${t.color})`);
            }
            for (const r of window.__viRoots) r.querySelectorAll?.("style.vi-ct").forEach((s) => s.remove());
            document.head.querySelectorAll("style.vi-ct").forEach((s) => s.remove());
            document.querySelectorAll("*").forEach(() => {});
            const strip = (root) => root.querySelectorAll("[data-vi-ct]").forEach((e) => e.removeAttribute("data-vi-ct"));
            for (const r of window.__viRoots) strip(r);
            return { bad, worst, n: window.__viTexts.length };
          }, shot.toString("base64"));
          const key = `${name} · ${pal} · HA ${bgName} · ${surface === "solid" ? "Plný" : "Sklo"}`;
          summary.push(`${key}: ${res.bad.length}/${res.n} nečitelných, nejhorší ${res.worst.toFixed(1)}`);
          fails += res.bad.length;
          if (res.bad.length) console.log(`✗ ${key}\n  ${[...new Set(res.bad)].slice(0, process.argv.includes("--all") ? 999 : 12).join("\n  ")}`);
          if (shots) await page.screenshot({ path: `${shots}/${name}-${pal}-${bgName}-${surface}.jpg`, type: "jpeg", quality: 70, fullPage: true });
        }
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(`\n${summary.join("\n")}`);
console.log(fails ? `\nNečitelných textů celkem: ${fails}` : "\nKontrast v pořádku.");
process.exitCode = fails ? 1 : 0;
