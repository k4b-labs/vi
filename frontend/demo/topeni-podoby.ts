// Návrhy podob karty Topení (připomínka 106): Schéma a Seznam jako skutečná karta se skutečnou soustavou
// z ukázky topeni.ts (ta se vykreslí do skrytého #grid, odtud se převezme stav a konfigurace).
import "./topeni";

type Card = HTMLElement & { hass?: unknown; config?: Record<string, unknown>; setConfig(c: Record<string, unknown>): void };

const src = document.querySelector("#grid vi-heating-card") as Card;
const base = { ...(src.config ?? {}) };
const put = (host: string, tag: string, label: string, why: string, ed: string, cfg: Record<string, unknown>) => {
  const item = document.createElement("div");
  item.className = "item";
  item.innerHTML = `<div class="tag"><b>${tag}</b>${label}</div>`;
  const card = document.createElement("vi-heating-card") as Card;
  card.setConfig({ ...base, ...cfg });
  card.hass = src.hass;
  item.append(card);
  item.insertAdjacentHTML("beforeend", `<div class="why">${why}</div><div class="ed">${ed}</div>`);
  document.getElementById(host)!.append(item);
};

put("schema", "S1", "Sklo (dnes)", "Dlaždice ze skla, potrubí mezi nimi. Výchozí.", "Editor: vše jako dnes – položky schématu, potrubí, uzly, tlačítka, štítky, záhlaví.", {});
put("schema", "S2", "Svítí podle stavu", "Dlaždice, do které se topí, se rozsvítí barvou stavu – na první pohled je vidět, co běží.", "Editor: stejné jako S1 (je to jen volba Pozadí dlaždic).", { part_background: "state" });
put("schema", "S3", "Bez pozadí dlaždic", "Dlaždice jen s tenkým obrysem, obrázky vyniknou. Vzdušnější, pro velký tablet na zdi.", "Editor: stejné jako S1.", { part_background: "none" });
put("list", "L1", "Seznam", "Všechny části pod sebou, nic se nezmenšuje. Dobré na telefon.", "Editor: Záhlaví · Části (název, ikona, hodnota, řádek, − / +, přepínač) · Tlačítka · <s>potrubí, uzly, poloha X / Y, animace potrubí</s>", { view: "list" });

// Zjednodušená a Minimalistická podoba – skutečná karta (26. 11. 2026).
put("compact", "Z1", "Souhrn a štítky", "Souhrn, štítky částí s hodnotou (oranžově, kam se topí), tlačítka.", "", { view: "compact", tags: true });
put("compact", "Z2", "Dlaždice", "Dlaždice bez potrubí v jedné řadě; výběr a pořadí v editoru.", "", { view: "compact", compact_style: "tiles" });
put("compact", "Z3", "Tok tepla", "Jen zařízení, která právě běží, v nastaveném pořadí; mezi nimi potrubí.", "", {
  view: "compact",
  compact_style: "flow",
  flow: [
    { part: "hp", rows: [{ entity: "sensor.tc_vykon", icon: "mdi:flash", show: "icon_value" }] },
    { part: "tuv" },
    { part: "an" },
    { part: "house", rows: [{ entity: "sensor.tc_dum_teplota" }, { text: "komfort", icon: "mdi:sofa", show: "icon_value" }] },
  ],
});
put("minimal", "M1", "Stavová pilulka", "Co topí a kam; klepnutí otevře celé schéma v okně.", "", { view: "minimal" });
put("minimal", "M1", "Pilulka – vlastní entita, velká", "Jakákoli entita (tady vypínač s potvrzením), velikost L.", "", { view: "minimal", minimal_size: "l", mini: { entity: "switch.tc_nocni_rezim", name: "Noční režim", icon: "mdi:weather-night", text_on: "Zapnuto", text_off: "Vypnuto" } });
put("minimal", "M2", "Kruh výkonu", "Kruh = výkon, ikony dole svítí, kam se topí.", "", { view: "minimal", minimal_style: "ring" });
put("minimal", "M2", "Kruh – malý", "Velikost S.", "", { view: "minimal", minimal_style: "ring", minimal_size: "s" });
put("minimal", "M3", "Řada hodnot", "Venku, TUV a dům; tečka = topí se tam.", "", { view: "minimal", minimal_style: "temps", values_dividers: true });
