// Snímky pro README a návody (docs/cards): jedna pěkná karta na návod, česky a anglicky, dvojnásobné rozlišení.
// Spuštění: v jednom okně `npm run demo`, ve druhém `npm run guide-shots`. Výsledek: docs/snimky/navod-<karta>-<jazyk>.png.
// Ikony HA (mdi) se berou z běžícího Home Assistantu: HA_URL=http://adresa:8123. Jen některé karty: ONLY=light,fan.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ha = process.env.HA_URL?.replace(/\/$/, "");
if (!ha) throw new Error("Chybí HA_URL (adresa Home Assistantu, odkud se vezmou ikony mdi).");
const out = process.env.OUT ?? join(dirname(fileURLToPath(import.meta.url)), "..", "..", "docs", "snimky");
mkdirSync(out, { recursive: true });

// Návod, stránka ukázky, pořadí karty na stránce, šířka.
const SHOTS = [
  ["light", "svetlo", 1, 380],
  ["mode", "snimky", 0, 380],
  ["switch", "prepinac", 5, 380],
  ["scenes", "sceny", 0, 380],
  ["cover", "rolety", 1, 380],
  ["fan", "ventilator", 1, 380],
  ["timer", "casovac", 0, 380],
  ["thermostat", "termostat", 1, 380],
  // Topení: obrázky v docs/snimky vznikly z karty uživatele (jeho schéma, vymyšlené hodnoty); tento řádek dá ukázku.
  ["heating", "topeni", 0, 640],
  ["heating-curve", "topeni", 5, 380],
  ["ventilation", "rekuperace", 0, 380],
  ["pool", "bazen", 7, 380],
  ["irrigation", "zavlazovani", 0, 380],
  ["energy", "energie", 7, 640],
  ["storage", "domaci-baterie", 0, 380],
  ["charger", "nabijecka", 0, 380],
  ["car", "auto", 0, 380],
  ["battery", "baterie", 1, 380],
  ["appliance", "spotrebic", 0, 380],
  ["robot", "robot", 0, 380],
  ["printer", "tiskarna", 1, 380],
  ["lock", "zamek", 4, 380],
  ["alarm", "zabezpeceni", 1, 380],
  ["camera", "kamera", 0, 380],
  ["media", "audio", 1, 380],
  ["photo", "foto", 0, 380],
  ["picture", "obrazek", 1, 380],
  ["weather", "pocasi", 0, 380],
  ["sensor", "senzor", 0, 380],
  ["graph", "graf", 1, 380],
  ["entities", "entity", 0, 380],
  ["calendar", "kalendar", 0, 380],
  ["notify", "upozorneni", 1, 380],
  ["person", "osoba", 0, 380],
  ["room", "mistnost", 0, 380],
  ["settings", "topeni", 16, 380],
  ["template", "univerzalni", 3, 380],
  ["clock", "hodiny", 0, 640],
  ["stacks", "skupiny", 0, 380],
  ["popup", "popup", 1, 380],
  ["button", "tlacitko", 0, 380],
];

// Ukázky mají české názvy zařízení; na anglickém snímku se přeloží.
const EN = {
  "Moře": "Sea",
  "Vjezd": "Driveway",
  "#kuchyn": "#kitchen",
  "Linka": "Counter light",
  "Digestoř": "Cooker hood",
  "Po–Pá": "Mon–Fri",
  "So–Ne": "Sat–Sun",
  "Barevná lampa": "Colour lamp",
  "Obývák": "Living room",
  "Párty mód": "Party mode",
  "Zahrada": "Garden",
  "Max. jas": "Max. brightness",
  "Rychlost přechodu": "Transition speed",
  "Vánoční stromek": "Christmas tree",
  "Vánoční stromek is on (00:00–23:59)": "Christmas tree is on (00:00–23:59)",
  "Running: Odjezd z domu": "Running: Leaving home",
  "Kino": "Cinema",
  "Večer": "Evening",
  "Čtení": "Reading",
  "Odjezd z domu": "Leaving home",
  "Zvonek": "Doorbell",
  "Žaluzie pracovna": "Office blinds",
  "Čistička vzduchu": "Air purifier",
  "Minutka kuchyň": "Kitchen timer",
  "Vlhkost": "Humidity",
  "Čerpadlo": "Heat pump",
  "Topení": "Heating",
  "Elektrokotel": "Electric boiler",
  "TUV": "Hot water",
  "ohřívá": "heating up",
  "Akumulace": "Buffer tank",
  "ekviterma 33.0°": "curve 33.0°",
  "Dům": "House",
  "úspora": "eco",
  "Cirkulace": "Circulation",
  "Provozní čas": "Schedule",
  "Noční režim": "Night mode",
  "Nouzový provoz": "Emergency mode",
  "Rekuperace": "Heat recovery",
  "Bazén": "Pool",
  "Filtrace běží 3 h": "Filtration running 3 h",
  "1. vyhřívání": "Heating 1",
  "Bazén pH": "pH",
  "Bazén ORP": "ORP",
  "Bazén chlor": "Chlorine",
  "Trávník running · 8 min left": "Lawn running · 8 min left",
  "Vlhkost půdy": "Soil moisture",
  "Trávník": "Lawn",
  "Záhon": "Flower bed",
  "Kapková": "Drip line",
  "Energie": "Energy",
  "Síť": "Grid",
  "Střídač": "Inverter",
  "Baterie": "Battery",
  "Auto": "Car",
  "Tep. čerpadlo": "Heat pump",
  "Nabíjet ze sítě": "Charge from grid",
  "Auto z přebytků": "Car from surplus",
  "Domácí baterie": "Home battery",
  "Garáž": "Garage",
  "Čidlo vody sklep": "Basement leak sensor",
  "Pohyb kuchyň": "Kitchen motion",
  "Zámek vchod": "Front door lock",
  "Pračka": "Washer",
  "Washing · Bavlna 40 · 42 min left": "Washing · Cotton 40 · 42 min left",
  "Málo vody v nádržce": "Low water in the tank",
  "Kuchyň": "Kitchen",
  "Ložnice": "Bedroom",
  "Printing · Váza spirála": "Printing · Spiral vase",
  "Vchodové dveře": "Front door",
  "Baterie zámku": "Lock battery",
  "Sonos Kuchyň": "Sonos Kitchen",
  "Rádio Wave": "Radio Wave",
  "Playlist Ráno": "Morning playlist",
  "Obývací pokoj": "Living room",
  "Lampa": "Lamp",
  "Televize": "TV",
  "Teplota": "Temperature",
  "Vlhkost vzduchu v obývacím pokoji": "Humidity in the living room",
  "Gauč": "Sofa",
  "Doma": "Home",
  "Uvnitř": "Indoors",
  "Venku": "Outdoors",
  "Světla": "Lights",
  "Stropní": "Ceiling",
  "Lampa u gauče": "Lamp by the sofa",
  "Ostatní": "Others",
  "Now: Porada týmu": "Now: Team meeting",
  "Plast": "Plastic",
  "Směsný odpad": "Mixed waste",
  "Papír": "Paper",
  "Narozeniny babičky": "Grandma's birthday",
  "Porada týmu": "Team meeting",
  "Zasedačka 2": "Meeting room 2",
  "Schůzka s dodavatelem": "Supplier meeting",
  "Zubař": "Dentist",
  "Poliklinika": "Clinic",
  "Prezentace": "Presentation",
  "Chata": "Cottage",
  "Okno ložnice": "Bedroom window",
  "Okno je otevřené": "Window is open",
  "Vyvětrat pracovnu": "Air out the office",
  "Nové zařízení nalezeno": "New device found",
  "Bylo nalezeno nové zařízení Philips Hue. Přidáš ho v Nastavení → Zařízení a služby.": "A new Philips Hue device was found. Add it in Settings → Devices & services.",
  "Přihlášení selhalo": "Login failed",
  "Neúspěšné přihlášení z adresy 192.0.2.50.": "Failed login attempt from 192.0.2.50.",
  "Škola": "School",
  "Zprávy": "News",
  "Strop": "Ceiling",
  "Zásuvka": "Socket",
  "Komfort a úspora": "Comfort and eco",
  "Komfort": "Comfort",
  "Úspora": "Eco",
  "Rozvrh komfortu": "Comfort schedule",
  "Jana Nová": "Jana Nova",
  "Petr Nový": "Petr Novy",
  "Zvonek u dveří": "Doorbell",
};

const meta = await (await fetch(`${ha}/static/mdi/iconMetadata.json`)).json();
const icons = Object.assign({}, ...(await Promise.all(meta.parts.map(async (p) => (await fetch(`${ha}/static/mdi/${p.file}.json`)).json()))));
const haIcon = `(() => { const M = ${JSON.stringify(icons)}; if (customElements.get("ha-icon")) return; customElements.define("ha-icon", class extends HTMLElement {
  set icon(v) { this._i = v; this.r(); } get icon() { return this._i; }
  connectedCallback() { this.r(); }
  r() { const p = M[String(this._i ?? "").replace("vi:lamp-floor", "floor-lamp").replace(/^mdi:/, "")]; if (!p) { console.log("chybí ikona " + this._i); return; } this.style.display = "flex"; this.style.width = this.style.height = "var(--mdc-icon-size, 24px)";
    this.innerHTML = '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="currentColor"><path d="' + p + '"/></svg>'; }
}); })();`;

const only = process.env.ONLY?.split(",");
const langs = (process.env.VI_LANG ?? "en,cs").split(",");
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const lang of langs)
    for (const [name, demo, index, w] of SHOTS.filter((s) => !only || only.includes(s[0]))) {
      const page = await browser.newPage({ viewport: { width: Math.max(900, w * 2 + 64), height: 1200 }, deviceScaleFactor: 2 });
      await page.addInitScript({ content: haIcon });
      page.on("console", (m) => m.text().startsWith("chybí ikona") && console.log(name, m.text()));
      await page.goto(`http://localhost:5173/demo/${demo}.html?w=${w}&lang=${lang}&verejne`);
      await page.waitForTimeout(1800);
      await page.addStyleTag({ content: "html, body { background: #141922 !important; } body * { visibility: hidden; } [data-shot], [data-shot] * { visibility: visible; } [data-row] { display: flex; gap: 12px; align-items: flex-start; width: max-content; margin: 24px; }" });
      const mark = await page.evaluate(([i, row]) => {
        const cards = [...document.querySelectorAll("*")].filter((e) => /^vi-.*-card$/.test(e.localName));
        if (row) {
          // Tlačítko je malé: na snímku jsou všechny jeho ukázky vedle sebe.
          const box = document.createElement("div");
          box.setAttribute("data-row", "");
          for (const c of cards) { c.style.width = "110px"; box.append(c); }
          document.body.append(box);
          box.setAttribute("data-shot", "");
          return "row";
        }
        cards[i]?.setAttribute("data-shot", "");
        return cards[i]?.localName;
      }, [index, name === "button"]);
      if (!mark) {
        console.log(`${name}: karta ${index} na stránce ${demo} není`);
        await page.close();
        continue;
      }
      const left = await page.evaluate(([EN, lang]) => {
        const rest = [];
        const card = document.querySelector("[data-shot]");
        const walk = (r) => {
          const it = document.createTreeWalker(r, NodeFilter.SHOW_TEXT, (n) => (n.parentElement?.closest("style,script") ? 2 : 1));
          for (let n = it.nextNode(); n; n = it.nextNode()) {
            const t = n.data.trim();
            if (lang === "en" && EN[t] && card.localName !== "vi-heating-card" && !(t === "Auto" && card.localName !== "vi-energy-card")) n.data = n.data.replace(t, EN[t]);
            else if (/\p{L}{3}/u.test(t)) rest.push(t);
          }
          for (const e of r.querySelectorAll("*")) if (e.shadowRoot) walk(e.shadowRoot);
        };
        walk(card);
        if (card.shadowRoot) walk(card.shadowRoot);
        return rest;
      }, [EN, lang]);
      if (process.env.TEXTS && lang === "en") console.log(`${name}: ${left.join(" | ")}`);
      // Tmavý okraj: sklo je průhledné, na světlé stránce GitHubu by bylo bledé.
      await page.locator("[data-shot]").scrollIntoViewIfNeeded();
      const box = await page.evaluate(() => { const r = document.querySelector("[data-shot]").getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }; });
      const pad = 16;
      const x = Math.max(0, box.x - pad), y = Math.max(0, box.y - pad);
      await page.screenshot({ path: join(out, `navod-${name}-${lang}.png`), fullPage: true, clip: { x, y, width: box.width + box.x - x + pad, height: box.height + box.y - y + pad } });
      console.log("Uloženo:", name, lang, `${Math.round(box.width)} × ${Math.round(box.height)}`);
      await page.close();
    }
} finally {
  await browser.close();
}
