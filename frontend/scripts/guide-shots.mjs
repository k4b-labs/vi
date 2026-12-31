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
  ["strip", "led-pasek", 0, 380],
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
  // Energie: fotka domu s nakreslenými toky z panelu ZK → FVE obr v testovacím HA (21. 12. 2026).
  ["energy", "energie", 11, 720],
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
  ["tv", "televize", 0, 380],
  ["photo", "foto", 0, 380],
  ["picture", "obrazek", 1, 380],
  ["weather", "pocasi", 0, 380],
  ["sensor", "senzor", 0, 380],
  ["graph", "graf", 1, 380],
  ["entities", "entity", 0, 380],
  ["calendar", "kalendar", 0, 380],
  ["network", "mapa-site", 1, 1000],
  ["ports", "porty", 1, 1000],
  ["zigbee", "zigbee", 1, 1000],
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

// Galerie v návodu (21. 12. 2026: 3–5 fotek u každé karty): další záběry za hlavním snímkem,
// soubory navod-<karta>-<n>-<jazyk>.jpg (n od 2). [stránka ukázky, pořadí karty, šířka (výchozí 380)].
const GALLERY = {
  light: [["svetlo", 6], ["svetlo", 12], ["svetlo", 8], ["svetlo", 19]],
  strip: [["led-pasek", 1], ["led-pasek", 2], ["led-pasek", 4]],
  mode: [["snimky", 4], ["snimky", 5], ["snimky", 7]],
  switch: [["prepinac", 0], ["prepinac", 3], ["prepinac", 6]],
  scenes: [["sceny", 7], ["sceny", 6], ["sceny", 3]],
  cover: [["rolety", 12], ["rolety", 14], ["rolety", 7]],
  fan: [["ventilator", 0], ["ventilator", 2], ["ventilator", 7]],
  timer: [["casovac", 3], ["casovac", 5], ["casovac", 6]],
  thermostat: [["termostat", 7], ["termostat", 4], ["termostat", 5]],
  heating: [["topeni", 24], ["topeni", 6], ["topeni", 20], ["topeni", 21]],
  "heating-curve": [["topeni", 11], ["topeni", 25], ["topeni", 12]],
  ventilation: [["rekuperace", 9], ["rekuperace", 1], ["rekuperace", 10]],
  pool: [["bazen", 8], ["bazen", 5], ["bazen", 0]],
  irrigation: [["zavlazovani", 1], ["zavlazovani", 3], ["zavlazovani", 4]],
  energy: [["energie", 0, 720], ["energie", 9, 720], ["energie", 3], ["energie", 5]],
  storage: [["domaci-baterie", 1], ["domaci-baterie", 3], ["domaci-baterie", 4]],
  charger: [["nabijecka", 1], ["nabijecka", 4], ["nabijecka", 5]],
  car: [["auto", 2], ["auto", 18], ["auto", 17], ["auto", 22]],
  battery: [["baterie", 0], ["baterie", 4], ["baterie", 5]],
  appliance: [["spotrebic", 1], ["spotrebic", 2], ["spotrebic", 5]],
  robot: [["robot", 3], ["robot", 8], ["robot", 18]],
  printer: [["tiskarna", 0], ["tiskarna", 7], ["tiskarna", 8]],
  lock: [["zamek", 6], ["zamek", 14], ["zamek", 19]],
  alarm: [["zabezpeceni", 3], ["zabezpeceni", 6], ["zabezpeceni", 4]],
  camera: [["kamera", 1], ["kamera", 10], ["kamera", 14]],
  media: [["audio", 16], ["audio", 13], ["audio", 17], ["audio", 0]],
  tv: [["televize", 1], ["televize", 2], ["televize", 4]],
  photo: [["foto", 7], ["foto", 3], ["foto", 1]],
  picture: [["obrazek", 0], ["obrazek", 2], ["obrazek", 3]],
  weather: [["pocasi", 1], ["pocasi", 10], ["pocasi", 9]],
  sensor: [["senzor", 2], ["senzor", 4], ["senzor", 12]],
  graph: [["graf", 15], ["graf", 22], ["graf", 16], ["graf", 32]],
  entities: [["entity", 1], ["entity", 3], ["entity", 5]],
  ports: [["porty", 2, 1000], ["porty", 0], ["porty", 6]],
  network: [["mapa-site", 3, 1000], ["mapa-site", 5], ["mapa-site", 7]],
  zigbee: [["zigbee", 9], ["zigbee", 11]],
  calendar: [["kalendar", 6], ["kalendar", 1], ["kalendar", 2]],
  notify: [["upozorneni", 0], ["upozorneni", 3], ["upozorneni", 4]],
  person: [["osoba", 1], ["osoba", 3], ["osoba", 4]],
  room: [["mistnost", 1], ["mistnost", 2], ["mistnost", 3]],
  settings: [["topeni", 17], ["topeni", 18], ["topeni", 19]],
  template: [["univerzalni", 1], ["univerzalni", 2], ["univerzalni", 4]],
  clock: [["hodiny", 1], ["hodiny", 2], ["hodiny", 5]],
  stacks: [["skupiny", 4], ["skupiny", 8]],
  popup: [["popup", 2], ["popup", 0]],
  button: [["tlacitko", 4], ["popup", 0]],
};

// Ukázky mají české názvy zařízení; na anglickém snímku se přeloží.
const EN = {
  "Hlavní switch": "Main switch",
  "AP obývák": "AP living room",
  "AP patro": "AP upstairs",
  "AP garáž": "AP garage",
  "Výpadek: AP garáž": "Outage: AP garage",
  "Správa": "Management",
  "Domácí": "Home",
  "Děti": "Kids",
  "Kamery": "Cameras",
  "Doma IoT": "Home IoT",
  "Doma Děti": "Home Kids",
  "Kamera ulice": "Street camera",
  "Kamera vjezd Bullet": "Driveway Bullet",
  "Kamera zahrada": "Garden camera",
  "Kamera terasa": "Terrace camera",
  "TV ložnice": "Bedroom TV",
  "TV pokoj": "Kids room TV",
  "TV obývák": "Living room TV",
  "Hue Bridge dole": "Hue Bridge downstairs",
  "Hue Bridge nahoře": "Hue Bridge upstairs",
  "Zigbee brána": "Zigbee gateway",
  "Telefon Jana": "Jana's phone",
  "Telefon Petr": "Petr's phone",
  "Notebook práce": "Work laptop",
  "Raspberry záloha": "Raspberry backup",
  "Žaluzie Somfy": "Somfy blinds",
  "Cirkulace vody": "Water circulation",
  "Zásuvka stromek": "Tree plug",
  "Telefon Ela": "Ela's phone",
  "Tablet kuchyň": "Kitchen tablet",
  "Notebook škola": "School laptop",
  "Solární střídač": "Solar inverter",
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
  "Garážová vrata": "Garage door",
  "Trénink": "Training",
  "Rodina": "Family",
  "Práce": "Work",
  "Jména": "Name days",
  "Státní svátky": "Holidays",
  "Sportovní hala": "Sports hall",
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
  // Galerie návodů (21. 12. 2026)
  "Vchod": "Entrance",
  "Chodba": "Hallway",
  "Dnes": "Today",
  "Napětí": "Voltage",
  "Zapnuto": "On",
  "Úklid": "Cleaning",
  "Dobrou noc": "Good night",
  "Roleta obývák": "Living room blind",
  "Roleta kuchyně": "Kitchen blind",
  "Roleta ložnice": "Bedroom blind",
  "Stropní ventilátor": "Ceiling fan",
  "Zvlhčovač ložnice": "Bedroom humidifier",
  "Trouba": "Oven",
  "Klimatizace": "Air conditioner",
  "Koupelna": "Bathroom",
  "Čerpadlo": "Pump",
  "Topení": "Heating",
  "Elektrokotel": "Electric boiler",
  "TUV": "Hot water",
  "ohřívá": "heating",
  "Akumulace": "Buffer tank",
  "ekviterma": "curve",
  "Dům": "House",
  "úspora": "eco",
  "Cirkulace": "Circulation",
  "Provozní čas": "Running time",
  "Noční režim": "Night mode",
  "Nouzový provoz": "Emergency mode",
  "Chlazení": "Cooling",
  "Vypnuto": "Off",
  "Komfort": "Comfort",
  "Úspora": "Eco",
  "Rekuperace": "Ventilation",
  "Filtrace": "Filtration",
  "Vzduch": "Air",
  "Přítok": "Inflow",
  "2. vyhřívání": "2nd heater",
  "Pouze filtrace": "Filtration only",
  "Ohřev": "Heating",
  "přetok": "export",
  "nabíjí": "charging",
  "Telefon": "Phone",
  "Hlavice obývák": "Living room TRV",
  "Ovladač světel": "Light remote",
  "Dveře garáž": "Garage door",
  "Hlásič kouře v podkrovní pracovně nad garáží": "Smoke detector in the attic office above the garage",
  "Chata čidlo": "Cabin sensor",
  "Sušička": "Dryer",
  "Myčka": "Dishwasher",
  "Kuchyň": "Kitchen",
  "Vysavač": "Vacuum",
  "Váza spirála": "Spiral vase",
  "drzak senzoru pod stul": "sensor holder under desk",
  "Voron 2.4 v dílně u zadního okna": "Voron 2.4 in the workshop by the back window",
  "Zadní dveře": "Back door",
  "Sklep": "Cellar",
  "Branka": "Gate",
  "Brána": "Gate",
  "Okno kuchyň": "Kitchen window",
  "Dveře na terasu": "Terrace door",
  "Světlo": "Light",
  "Kamera u zadní branky do zahrady za garáží": "Camera at the back garden gate behind the garage",
  "Zahrada": "Garden",
  "Filmy": "Movies",
  "Sonos Obývák": "Sonos Living room",
  "Receiver Obývák": "Living room receiver",
  "Rádio": "Radio",
  "Hudba": "Music",
  "Dovolená u moře": "Holiday by the sea",
  "Tlak": "Pressure",
  "Uvnitř a venku": "Inside and outside",
  "Průměr": "Average",
  "Tepelné čerpadlo": "Heat pump",
  "Výkon": "Power",
  "Teploty": "Temperatures",
  "Výkon TČ": "Heat pump power",
  "TUV teplota": "Hot water temperature",
  "AN teplota": "Tank temperature",
  "Zdroje za 7 dní": "Sources over 7 days",
  "Z panelů": "From panels",
  "Z baterie": "From battery",
  "Ze sítě": "From grid",
  "Do sítě": "To grid",
  "Denní spotřeba": "Daily consumption",
  "Venku a FVE": "Outside and solar",
  "Výroba FVE": "Solar production",
  "Zahrada a bazén": "Garden and pool",
  "Zavlažování": "Irrigation",
  "Požadovaná teplota": "Target temperature",
  "Okno kuchyně": "Kitchen window",
  "Markýza": "Awning",
  "Plast": "Plastic",
  "Bioodpad": "Bio waste",
  "Sklo": "Glass",
  "Aktualizuj Home Assistant kvůli bezpečnosti": "Update Home Assistant for security",
  "Okno ložnice": "Bedroom window",
  "Cirkulace TUV": "Hot water circulation",
  "Hlavní vypínač": "Main switch",
  "Aktivní režim": "Active mode",
  "Manuální režim": "Manual mode",
  "Režim topení / chlazení": "Heating / cooling mode",
  "Vrata otevřená": "Gate open",
  "Otevřeno 12 minut": "Open for 12 minutes",
  "Hotovo za 42 min": "Done in 42 min",
  "Pračka zbývá": "Washer left",
  "Zabezpečení": "Security",
  "Ráno": "Morning",
  "Odchod": "Leaving",
  "Noc": "Night",
  "Stůl": "Table",
  "Jídelní stůl": "Dining table",
  "Kuchyň (skupina)": "Kitchen (group)",
  "Síť": "Grid",
  "Střídač": "Inverter",
  "Baterie": "Battery",
  "Bazén": "Pool",
  "TČ": "Heat pump",
  "Auto z přebytků": "Car from surplus",
  "Nabíjet ze sítě": "Charge from grid",
};

// Ukázka Topologie Zigbee: místnost + zařízení.
const ZIG_ROOMS = { "Obývák": "Living room", "Kuchyně": "Kitchen", "Chodba": "Hallway", "Koupelna": "Bathroom", "Pracovna": "Office", "Ložnice": "Bedroom", "Dětský pokoj": "Kids room", "Pokoj pro hosty": "Guest room", "Schodiště": "Stairs", "Koupelna nahoře": "Upper bath", "Terasa": "Terrace", "Zahrada": "Garden", "Garáž": "Garage", "Dílna": "Workshop" };
const ZIG_KINDS = { "lampa": "lamp", "bodovka": "spot", "strop": "ceiling", "lustr": "pendant", "nástěnné": "wall light", "LED pásek": "LED strip", "zásuvka": "plug", "vrata": "gate", "pohyb": "motion", "pohyb venku": "motion", "teploměr": "temperature", "dveře": "door", "voda": "leak", "ovladač": "remote", "hlavice": "TRV" };
for (const [r, r2] of Object.entries(ZIG_ROOMS)) for (const [k, k2] of Object.entries(ZIG_KINDS)) for (const n of ["", ...Array.from({ length: 8 }, (_, i) => ` ${i + 1}`)]) EN[`${r} ${k}${n}`] = `${r2} ${k2}${n}`;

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
  // GALLERY=only: jen galerie; HERO=only: jen hlavní snímky; výchozí obojí. Topení: hlavní snímek je z karty uživatele (NO_HERO).
  const mode = process.env.GALLERY === "only" ? "gallery" : process.env.HERO === "only" ? "hero" : "both";
  const jobs = [];
  for (const [name, demo, index, w] of SHOTS.filter((s) => !only || only.includes(s[0]))) {
    if (mode !== "gallery" && name !== "heating") jobs.push([name, demo, index, w, `navod-${name}`, "png", name === "button"]);
    if (mode !== "hero") (GALLERY[name] ?? []).forEach(([d, i, gw], k) => jobs.push([name, d, i, gw ?? 380, `navod-${name}-${k + 2}`, "jpeg", false]));
  }
  for (const lang of langs)
    for (const [name, demo, index, w, file, type, rowMode] of jobs) {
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
      }, [index, rowMode]);
      if (!mark) {
        console.log(`${name}: karta ${index} na stránce ${demo} není`);
        await page.close();
        continue;
      }
      const left = await page.evaluate(([EN, lang]) => {
        const rest = [];
        // Název uvnitř delšího textu („Uklízí · Kuchyň · 12 m²“): jen celá slova z EN, delší dřív.
        const esc = (k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const keys = Object.keys(EN).filter((k) => k.length >= 4 && k !== "Auto").sort((a, b) => b.length - a.length);
        const PART = new RegExp(`(?<!\\p{L})(${keys.map(esc).join("|")})(?!\\p{L})`, "gu");
        const card = document.querySelector("[data-shot]");
        const walk = (r) => {
          const it = document.createTreeWalker(r, NodeFilter.SHOW_TEXT, (n) => (n.parentElement?.closest("style,script") ? 2 : 1));
          for (let n = it.nextNode(); n; n = it.nextNode()) {
            const t = n.data.trim();
            if (lang === "en" && EN[t] && !(t === "Auto" && card.localName !== "vi-energy-card")) n.data = n.data.replace(t, EN[t]);
            else if (lang === "en" && PART.test(t)) n.data = n.data.replace(PART, (w) => EN[w]);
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
      const ext = type === "png" ? "png" : "jpg";
      await page.screenshot({ path: join(out, `${file}-${lang}.${ext}`), type, ...(type === "jpeg" ? { quality: 86 } : {}), fullPage: true, clip: { x, y, width: box.width + box.x - x + pad, height: box.height + box.y - y + pad } });
      console.log("Uloženo:", `${file}-${lang}.${ext}`, `${Math.round(box.width)} × ${Math.round(box.height)}`);
      await page.close();
    }
} finally {
  await browser.close();
}
