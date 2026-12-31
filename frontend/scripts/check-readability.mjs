// Kontrola čitelnosti karet (24. 11. 2026: „tohle máš hlídat hned“). Projde ukázky všech karet
// v šířkách 280, 380 a 640 px a hledá: texty přes sebe, text, který přetéká z karty nebo ze svého
// prvku bez tří teček, a technické názvy s podtržítkem (např. „auto_low“).
// Spuštění: v jednom okně `npm run demo`, ve druhém `node scripts/check-readability.mjs`.
// Volitelně jen některé stránky: node scripts/check-readability.mjs termostat senzor
import { chromium } from "playwright-core";

const PAGES = ["snimky", "svetlo", "tlacitko", "prepinac", "senzor", "graf", "entity", "sceny", "rolety", "zamek", "zabezpeceni", "robot", "auto", "rekuperace", "ventilator", "casovac", "spotrebic", "baterie", "upozorneni", "nabijecka", "domaci-baterie", "led-pasek", "kalendar", "mapa-site", "porty", "zigbee", "mistnost", "osoba", "zavlazovani", "univerzalni", "hodiny", "tiskarna", "kamera", "foto", "obrazek", "pocasi", "bazen", "termostat", "audio", "televize", "topeni", "topeni-podoby", "porovnani", "energie"];
const only = process.argv.slice(2);
const pages = only.length ? PAGES.filter((p) => only.includes(p)) : PAGES;
const browser = await chromium.launch({ channel: "chrome" });
let total = 0;
try {
  for (const name of pages)
    // 86: minimalistické dlaždice v nejmenší šířce (3 sloupce na telefonu, komenty 426 a 427: text přes okraj).
    for (const w of [280, 380, 640, 86]) {
      const page = await browser.newPage({ viewport: { width: Math.max(w, 280) * 2 + 64, height: 1000 } });
      await page.goto(`http://localhost:5173/demo/${name}.html?${w === 86 ? "w=280&minw=86" : `w=${w}`}${process.env.VI_LANG ? `&lang=${process.env.VI_LANG}` : ""}`);
      // TOKENS="size-touch=56px,…": kontrola i s jinými výchozími hodnotami (Nastavení Vi → Chování).
      if (process.env.TOKENS)
        await page.evaluate((list) => {
          for (const kv of list.split(/,(?![^(]*\))/)) {
            const [k, v] = kv.split("=");
            if (k && v) document.documentElement.style.setProperty(`--vi-${k.trim()}`, v.trim());
          }
          for (const el of document.querySelectorAll("*")) if (el.tagName.startsWith("VI-") && el.requestUpdate) el.requestUpdate();
        }, process.env.TOKENS);
      await page.waitForTimeout(1500);
      const issues = await page.evaluate(() => {
        const out = [];
        const cards = [...document.querySelectorAll("*")]
          .filter((e) => e.tagName.startsWith("VI-") && e.tagName.endsWith("-CARD") && e.shadowRoot)
          // Průchod 86 px: jen úzké dlaždice (ostatní karty prošly ve 280 px).
          .filter((e) => !location.search.includes("minw") || e.getBoundingClientRect().width < 130);
        for (const card of cards) {
          const label = card.parentElement?.firstChild?.textContent?.trim() ?? card.tagName;
          const root = card.shadowRoot;
          const cardEl = root.querySelector(".card") ?? card;
          const cr = cardEl.getBoundingClientRect();
          // Texty: prvky s vlastním textem (ne jen v potomcích), viditelné.
          const texts = [];
          const walk = (n) => {
            // Texty uvnitř kreslené ikony (číslice elektroměru) jsou grafika, ne text karty.
            if (n instanceof ShadowRoot && n.host.tagName === "VI-ICON") return;
            for (const el of n.querySelectorAll("*")) {
              if (el.shadowRoot) walk(el.shadowRoot);
              const own = [...el.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim()).map((c) => c.textContent.trim()).join(" ");
              if (!own) continue;
              // Záložní písmeno ikony (jen v ukázce bez HA, kde chybí ha-icon) se nepočítá.
              if (el.classList?.contains("fallback")) continue;
              const cs = getComputedStyle(el);
              if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) continue;
              // Jen obsah bez odsazení: odsazení pro záři tečky (#476) není text.
              const b0 = el.getBoundingClientRect();
              const [pl, pr, pt, pb] = [cs.paddingLeft, cs.paddingRight, cs.paddingTop, cs.paddingBottom].map((v) => parseFloat(v) || 0);
              const r = { left: b0.left + pl, right: b0.right - pr, top: b0.top + pt, bottom: b0.bottom - pb };
              r.width = r.right - r.left;
              r.height = r.bottom - r.top;
              if (r.width < 1 || r.height < 1) continue;
              texts.push({ el, text: own, r });
              // Přetékání: text širší než prvek bez tří teček a bez ořezu.
              if (el.scrollWidth > el.clientWidth + 2 && cs.textOverflow !== "ellipsis" && cs.overflow === "visible" && el.tagName !== "text" && el.tagName !== "tspan")
                out.push(`${label}: text přetéká „${own.slice(0, 30)}“`);
              // Text širší než jeho tlačítko (vybraný režim: tmavý text mimo bílé tlačítko zmizí; návrh 38, 280 px).
              const btn = el.closest?.("button");
              if (btn && btn !== el) {
                const br = btn.getBoundingClientRect();
                if (b0.left < br.left - 1 || b0.right > br.right + 1) out.push(`${label}: text širší než tlačítko „${own.slice(0, 30)}“`);
              }
              // Mimo kartu. Obsah posuvné oblasti (schéma Topení na telefonu) se posouvá prstem – nepočítá se.
              const scroller = (() => {
                for (let p = el.parentElement ?? el.getRootNode().host; p && p !== card; p = p.parentElement ?? (p.getRootNode() instanceof ShadowRoot ? p.getRootNode().host : null)) {
                  const o = getComputedStyle(p).overflowX;
                  if (o === "auto" || o === "scroll") return p;
                  // Mapa sítě: plocha, která se posouvá prstem jako mapa (okraj výřezu nemá prolnutí).
                  if (p.classList?.contains("nm-stage") && !p.classList.contains("list")) return p;
                }
                return null;
              })();
              const inScroller = !!scroller;
              // Text uříznutý okrajem posuvné oblasti (čipy v řádku) musí mít u okraje prolnutí, jinak vypadá
              // jako chyba (komentář 355: „Vi Čtení se nevejde“).
              if (scroller) {
                const sr = scroller.getBoundingClientRect();
                const cut = r.left < sr.right - 1 && r.right > sr.right + 1;
                const scs = getComputedStyle(scroller);
                const mask = scs.maskImage || scs.webkitMaskImage || "none";
                if (cut && mask === "none" && !scroller.classList.contains("nm-stage")) out.push(`${label}: text uříznutý okrajem posuvného řádku bez prolnutí „${own.slice(0, 30)}“`);
              }
              if (!inScroller && (r.right > cr.right + 1 || r.left < cr.left - 1)) out.push(`${label}: text mimo kartu „${own.slice(0, 30)}“`);
              // Technický název.
              if (/[a-z0-9]_[a-z0-9]/i.test(own.replace(/[a-z_]+\.[a-z0-9_]+/g, ""))) out.push(`${label}: podtržítko v textu „${own.slice(0, 30)}“`);
              // Slovo rozdělené uprostřed bez pravidel dělení („Automatick / y“).
              // U `hyphens: auto` se měří s `manual`: Chromium bez slovníku jazyka (čeština na řadě zařízení) slovo
              // rozdělí bez spojovníku („Odbezpeči | t“). Co se nevejde bez slovníku, je chyba i tam.
              const auto = cs.hyphens === "auto";
              const prevH = el.style.hyphens;
              if (auto) el.style.hyphens = "manual";
              if (!(el instanceof SVGElement))
                for (const tn of [...el.childNodes].filter((c) => c.nodeType === 3)) {
                  const re = /\S+/g;
                  let m;
                  while ((m = re.exec(tn.textContent))) {
                    const rg = document.createRange();
                    rg.setStart(tn, m.index);
                    rg.setEnd(tn, m.index + m[0].length);
                    const lines = new Set([...rg.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top)));
                    if (lines.size > 1) out.push(`${label}: slovo rozdělené uprostřed${auto ? " (bez slovníku dělení)" : ""} „${m[0]}“`);
                  }
                }
              if (auto) el.style.hyphens = prevH;
            }
          };
          walk(root);
          // Ovládací prvky se nesmí dotýkat ani překrývat (− / + a pole režimů, předvolby…), ani stavové štítky
          // a dlaždice ikony karty (27. 11. 2026: štítek se dotýkal ikony). Panely karty (dlaždice, stupnice, kolotoč) také (komenty 439–441).
          const blocks = [];
          const collect = (n) => {
            for (const el of n.querySelectorAll(".stp, .modes, .presets, .vals, .rbtn, .slider, .vchip, .head .tile, .cells, .sgrid, .pl-water, .pl-chem, .pwheel-panel, .lt-menu")) {
              const r = el.getBoundingClientRect();
              if (r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== "hidden") blocks.push({ el, r });
            }
            for (const el of n.querySelectorAll("*")) if (el.shadowRoot) collect(el.shadowRoot);
          };
          collect(root);
          for (let i = 0; i < blocks.length; i++)
            for (let j = i + 1; j < blocks.length; j++) {
              const a = blocks[i];
              const b = blocks[j];
              if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
              const gx = Math.max(a.r.left, b.r.left) - Math.min(a.r.right, b.r.right);
              const gy = Math.max(a.r.top, b.r.top) - Math.min(a.r.bottom, b.r.bottom);
              if (gx < 3 && gy < 3) out.push(`${label}: prvky se dotýkají „${a.el.className}“ × „${b.el.className}“`);
            }
          // Štítky přes obraz (hodiny, počasí, popisek) se nesmí dotýkat tlačítek na obraze (koment 593).
          const deep = (n, sel, found = []) => {
            found.push(...n.querySelectorAll(sel));
            for (const el of n.querySelectorAll("*")) if (el.shadowRoot && el.tagName !== "VI-ICON") deep(el.shadowRoot, sel, found);
            return found;
          };
          for (const a of deep(root, "[part='photo-clock'], [part='photo-info'], [part='photo-caption']"))
            for (const b of deep(root, ".preset, .ovb")) {
              const ar = a.getBoundingClientRect();
              const br = b.getBoundingClientRect();
              if (br.width < 1 || ar.width < 1) continue;
              const gx = Math.max(ar.left, br.left) - Math.min(ar.right, br.right);
              const gy = Math.max(ar.top, br.top) - Math.min(ar.bottom, br.bottom);
              if (gx < 4 && gy < 4) out.push(`${label}: štítek na obraze se dotýká tlačítka „${a.getAttribute("part")}“ × „${String(b.className).slice(0, 30)}“`);
            }
          // Dotykové plochy (30. 11. 2026, návrh 20): plocha ovládacího prvku – i zvětšená přes okraj
          // pseudoprvkem ::before / ::after – nesmí zasahovat do jiného ovládacího prvku, jinak bere dotyk sousedovi.
          const hits = [];
          const grow = (el, r) => {
            let [l, t, rr, b] = [r.left, r.top, r.right, r.bottom];
            for (const ps of ["::before", "::after"]) {
              const cs = getComputedStyle(el, ps);
              if (cs.content === "none" || cs.position !== "absolute" || cs.pointerEvents === "none") continue;
              const px = (v) => (v.endsWith("px") ? parseFloat(v) : 0);
              l = Math.min(l, r.left + px(cs.left));
              t = Math.min(t, r.top + px(cs.top));
              rr = Math.max(rr, r.right - px(cs.right));
              b = Math.max(b, r.bottom - px(cs.bottom));
            }
            return { left: l, top: t, right: rr, bottom: b };
          };
          const tap = (n) => {
            for (const el of n.querySelectorAll("button, input, select, [role='button'], [role='switch'], [role='radio'], [role='slider']")) {
              const cs = getComputedStyle(el);
              // Kruhový ovladač (SVG) má obdélník větší než kreslenou plochu – tlačítka uvnitř kruhu nejsou překryv.
              if (el instanceof SVGElement) continue;
              // Hodnoty a ikony na obrázku schématu: polohu určuje uživatel (jako tlačítka pro klávesnici se hlásí od 1.1.1).
              if (el.classList.contains("imark")) continue;
              if (cs.visibility === "hidden" || cs.display === "none" || cs.pointerEvents === "none" || el.disabled) continue;
              let r = el.getBoundingClientRect();
              // Co je odrolované za okraj posuvného řádku, dotyk nebere.
              const sc = el.closest(".nm-filters, .nm-stage");
              if (sc) {
                const c = sc.getBoundingClientRect();
                r = { left: Math.max(r.left, c.left), right: Math.min(r.right, c.right), top: Math.max(r.top, c.top), bottom: Math.min(r.bottom, c.bottom) };
                r.width = r.right - r.left;
                r.height = r.bottom - r.top;
              }
              if (r.width > 1 && r.height > 1) hits.push({ el, r, g: grow(el, r) });
            }
            for (const el of n.querySelectorAll("*")) if (el.shadowRoot && el.tagName !== "VI-ICON") tap(el.shadowRoot);
          };
          tap(root);
          for (let i = 0; i < hits.length; i++)
            for (let j = 0; j < hits.length; j++) {
              if (i === j) continue;
              const a = hits[i];
              const b = hits[j];
              if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
              const x = Math.min(a.g.right, b.r.right) - Math.max(a.g.left, b.r.left);
              const y = Math.min(a.g.bottom, b.r.bottom) - Math.max(a.g.top, b.r.top);
              if (x > 2 && y > 2) out.push(`${label}: dotyková plocha zasahuje do jiného prvku „${String(a.el.className).slice(0, 30)}“ × „${String(b.el.className).slice(0, 30)}“`);
            }
          // Ikony konců oblouku: těsně pod koncem oblouku (ne přes něj, ne daleko).
          for (const ends of root.querySelectorAll(".ends")) {
            const svgEl = ends.parentElement?.querySelector("svg.dial");
            const track = svgEl?.querySelector(".track");
            const icon = ends.querySelector("vi-icon");
            if (!track || !icon) continue;
            const tr = track.getBoundingClientRect();
            const scale = svgEl.getBoundingClientRect().width / 200;
            const sw = parseFloat(getComputedStyle(track).strokeWidth) * scale;
            const gap = icon.getBoundingClientRect().top - (tr.bottom + sw / 2);
            if (gap < 1) out.push(`${label}: ikona konce se dotýká oblouku (${gap.toFixed(1)} px)`);
            if (gap > 16) out.push(`${label}: ikona konce je daleko od oblouku (${gap.toFixed(1)} px)`);
          }
          // Texty přes sebe (ne vnořené).
          for (let i = 0; i < texts.length; i++)
            for (let j = i + 1; j < texts.length; j++) {
              const a = texts[i];
              const b = texts[j];
              if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
              const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
              const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
              if (x > 2 && y > 2 && x * y > 0.2 * Math.min(a.r.width * a.r.height, b.r.width * b.r.height))
                out.push(`${label}: texty přes sebe „${a.text.slice(0, 20)}“ × „${b.text.slice(0, 20)}“`);
            }
        }
        // Ikona Vi na světlém pozadí vybrané položky (návrh 24, bod 5): světlé části ikony nesmí mít
        // barvu pozadí, jinak ikona zmizí (lampa na bílém tlačítku).
        const lum = (c) => {
          const m = c.match(/[\d.]+/g);
          if (!m || m.length < 3) return 0;
          const [r, g, b] = m.slice(0, 3).map(Number);
          return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        };
        // Bliknutí tlačítka po klepnutí (komenty 391, 397): ikona na bílém pozadí musí být vidět i během něj.
        const flashed = [];
        for (const card of cards)
          for (const m of card.shadowRoot.querySelectorAll(".modes .mode:not(.active)")) {
            if (!m.querySelector("vi-icon")) continue;
            m.setAttribute("data-flash", "");
            m.style.animationPlayState = "paused";
            m.style.animationDelay = "0s";
            flashed.push(m);
          }
        for (const card of cards) {
          const label = card.parentElement?.firstChild?.textContent?.trim() ?? card.tagName;
          for (const ic of card.shadowRoot.querySelectorAll("vi-icon")) {
            let p = ic.parentElement;
            let bg = "";
            while (p && p !== card.shadowRoot.host) {
              const c = getComputedStyle(p).backgroundColor;
              const al = c.match(/rgba?\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
              // Jen krycí pozadí (průhledné sklo a panely se přeskočí, pod nimi je tmavá karta).
              if (c && c !== "transparent" && (!al || Number(al[1]) > 0.6)) {
                bg = c;
                break;
              }
              p = p.parentElement;
            }
            // Vybraný režim / předvolba: bílé pozadí kreslí posuvný ukazatel vedle (.mode-ind, .phl).
            const fl = ic.closest("[data-flash]");
            if (fl) bg = getComputedStyle(fl).backgroundColor;
            const act = ic.closest(".active, .sel");
            const ind = act?.parentElement?.querySelector(":scope > .mode-ind, :scope > .phl");
            if (ind && !ind.classList.contains("none")) {
              const c = getComputedStyle(ind).backgroundColor;
              if (getComputedStyle(ind).display !== "none" && c !== "rgba(0, 0, 0, 0)") bg = c;
            }
            const light = getComputedStyle(ic).getPropertyValue("--vi-color-light").trim();
            const probe = document.createElement("span");
            probe.style.color = light || "#fff";
            document.body.appendChild(probe);
            const lc = getComputedStyle(probe).color;
            probe.remove();
            if (bg && lum(bg) > 0.8 && lum(lc) > 0.8 && ic.shadowRoot?.querySelector("svg"))
              out.push(`${label}: ikona „${ic.icon}“ na světlém pozadí se ztratí (světlé části ikony mají barvu pozadí)`);
            // Koment 690 (ikona v přepínači zámku TV): barva ikony musí mít proti krycímu pozadí kontrast
            // aspoň 2,5 : 1 (bílá na bílé, červená na bílé, tmavá na tmavém tlačítku…).
            // Kreslené ikony Vi (vlastní SVG s vlastními barvami) hlídá kontrola výše; tady jednobarevné (mdi).
            if (bg && !ic.shadowRoot?.querySelector("svg") && getComputedStyle(ic).visibility !== "hidden" && getComputedStyle(ic).display !== "none") {
              const lin = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
              // rgb(a)(0–255) i color(srgb 0–1 / alfa) – Chrome vrací obojí.
              const parse = (c) => {
                const m = (c.match(/[\d.]+/g) ?? []).map(Number);
                if (m.length < 3) return [0, 0, 0, 0];
                const srgb = c.startsWith("color(");
                const a = srgb ? (c.includes("/") ? m[3] : 1) : (m[3] ?? 1);
                return [...m.slice(0, 3).map((x) => (srgb ? x : x / 255)), a];
              };
              const rl = (c) => {
                const [r, g, b] = parse(c).map(lin);
                return 0.2126 * r + 0.7152 * g + 0.0722 * b;
              };
              const fg = getComputedStyle(ic).color;
              const [hi, lo] = [rl(fg), rl(bg)].sort((x, y) => y - x);
              const ratio = (hi + 0.05) / (lo + 0.05);
              if (parse(fg)[3] > 0.5 && parse(bg)[3] > 0.6 && ratio < 2.5)
                out.push(`${label}: ikona „${ic.icon}“ má malý kontrast s pozadím (${ratio.toFixed(1)} : 1, ${fg} na ${bg})`);
            }
          }
        }
        for (const m of flashed) {
          m.removeAttribute("data-flash");
          m.style.animationPlayState = "";
          m.style.animationDelay = "";
        }
        return [...new Set(out)];
      });
      for (const i of issues) console.log(`${name} ${w}px – ${i}`);
      total += issues.length;
      await page.close();
    }
  // Editory na telefonu (1. 12. 2026, komentáře 325–330: „hlídej sám“): editor zúžený na 300 px, všechny
  // sekce, rozbalovací bloky a první položky seznamů (⠿ … ×) otevřené; nic nesmí přesahovat rozbalenou položku
  // ani sekci editoru.
  for (const name of ["sceny", "graf", "rolety", "zamek", "zabezpeceni", "robot", "auto", "rekuperace", "ventilator", "casovac", "spotrebic", "baterie", "upozorneni", "nabijecka", "domaci-baterie", "led-pasek", "kalendar", "mapa-site", "porty", "zigbee", "mistnost", "osoba", "zavlazovani", "univerzalni", "hodiny", "tiskarna", "kamera", "foto", "obrazek", "pocasi", "bazen", "televize"].filter((p) => !only.length || only.includes(p))) {
    const page = await browser.newPage({ viewport: { width: 900, height: 1000 } });
    await page.goto(`http://localhost:5173/demo/${name}.html?editor=1`);
    await page.waitForTimeout(1500);
    const issues = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const all = (root = document, out = []) => {
        for (const el of root.querySelectorAll("*")) {
          out.push(el);
          if (el.shadowRoot) all(el.shadowRoot, out);
        }
        return out;
      };
      const ed = all().find((e) => e.tagName.endsWith("-CARD-EDITOR"));
      if (!ed) return ["editor nenalezen"];
      ed.style.display = "block";
      ed.style.width = "300px";
      const out = [];
      const heads = all(ed.shadowRoot).filter((e) => e.tagName === "BUTTON" && e.classList.contains("sec-head"));
      for (let h = 0; h < heads.length; h++) {
        // Sekce se otevírají po jedné: otevřít, rozbalit seznamy a bloky, zkontrolovat, další.
        const head = all(ed.shadowRoot).filter((e) => e.tagName === "BUTTON" && e.classList.contains("sec-head"))[h];
        if (!head.closest("section")?.classList.contains("open")) head.click();
        await wait(300);
        for (const l of all(ed.shadowRoot).filter((e) => e.tagName === "VI-ACTION-LIST")) {
          const b = l.shadowRoot.querySelector("button.open");
          if (b && !l.shadowRoot.querySelector(".item.is-open")) b.click();
        }
        await wait(300);
        for (let k = 0; k < 3; k++) {
          for (const s of all(ed.shadowRoot).filter((e) => e.tagName === "SUMMARY")) if (!s.parentElement.open && s.getBoundingClientRect().width > 0) s.click();
          await wait(200);
        }
        const title = head.textContent.trim().replace(/\s*›\s*$/, "");
        const frames = [];
        for (const l of all(ed.shadowRoot).filter((e) => e.tagName === "VI-ACTION-LIST")) {
          const it = l.shadowRoot.querySelector(".item.is-open");
          if (it) frames.push([it.getBoundingClientRect(), [...l.children].filter((c) => c.slot === "open")]);
        }
        for (const sec of all(ed.shadowRoot).filter((e) => e.classList?.contains("sec-body"))) frames.push([sec.getBoundingClientRect(), [sec]]);
        for (const [R, roots] of frames)
          for (const r0 of roots)
            for (const e of [r0, ...all(r0)]) {
              const r = e.getBoundingClientRect();
              if (r.width > 0 && r.height > 0 && r.right > R.right + 0.5)
                out.push(`${title}: přesahuje blok o ${Math.round(r.right - R.right)} px: ${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).split(" ")[0]} „${(e.textContent ?? "").trim().slice(0, 24)}“`);
            }
      }
      return [...new Set(out)].slice(0, 12);
    });
    for (const i of issues) console.log(`${name} editor 300px – ${i}`);
    total += issues.length;
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(total ? `Nalezeno ${total} problémů.` : "Čitelnost v pořádku.");
process.exitCode = total ? 1 : 0;
