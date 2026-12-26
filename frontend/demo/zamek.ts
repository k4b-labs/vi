// Ukázka a snímky karty Zámek, brána a garáž (?w=280|380|640, ?editor=1 editor): zámek se západkou, bez západky,
// zamyká se, zaseknuto, čidlo dveří, kód, seznam zámků, garáž a brána, zjednodušená a minimalistická podoba,
// nedostupná, dlouhý název.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
add("lock.vchod", "locked", { friendly_name: "Vchodové dveře", supported_features: 1 });
add("lock.zadni", "unlocked", { friendly_name: "Zadní dveře", supported_features: 0 });
add("lock.terasa", "locking", { friendly_name: "Terasa", supported_features: 0 });
add("lock.sklep", "jammed", { friendly_name: "Sklep", supported_features: 0 });
add("lock.branka", "locked", { friendly_name: "Branka", code_format: "^\d{4}$", supported_features: 1 });
add("lock.pryc", "unavailable", { friendly_name: "Garážové dveře" });
add("lock.dlouhy", "unlocked", { friendly_name: "Vstupní dveře do technické místnosti v suterénu", supported_features: 1 });
add("binary_sensor.vchod_dvere", "on", { friendly_name: "Vchod – dveře", device_class: "door" });
add("sensor.vchod_baterie", "18", { friendly_name: "Baterie zámku", unit_of_measurement: "%", device_class: "battery" });
add("cover.garaz", "closed", { friendly_name: "Garážová vrata", device_class: "garage", supported_features: 11 });
add("input_select.vrata_closed", "closed");
add("input_select.vrata_open", "open");
add("input_select.vrata_opening", "opening");
add("input_select.vrata_closing", "closing");
add("input_select.vrata_offline", "offline");
add("cover.brana", "open", { friendly_name: "Brána", device_class: "gate", current_position: 20, supported_features: 15 });
add("cover.vrata2", "opening", { friendly_name: "Vrata dvůr", device_class: "garage", supported_features: 11 });

const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };

const cases: [string, Record<string, unknown>][] = [
  ["Zamčeno, se západkou (Otevřít)", { entity: "lock.vchod" }],
  ["Odemčeno, bez západky", { entity: "lock.zadni" }],
  ["Zamyká se", { entity: "lock.terasa" }],
  ["Zaseknuto", { entity: "lock.sklep" }],
  ["Čidlo dveří, baterie v Dalších hodnotách", { entity: "lock.vchod", door_entity: "binary_sensor.vchod_dvere", values: [{ entity: "sensor.vchod_baterie" }] }],
  ["Kód (code_format)", { entity: "lock.branka" }],
  ["Seznam zámků, Zamknout / Odemknout vše", { entity: "lock.vchod", locks: ["lock.zadni", "lock.sklep", "lock.branka"], lock_rules: { lock: [{ value: "jammed", animation: "double", color: "var(--vi-status-crit, #ff6b6b)" }] } }],
  ["Jen seznam (Zámky)", { locks: ["lock.vchod", "lock.zadni", "lock.terasa"] }],
  ["Garážová vrata", { entity: "cover.garaz" }],
  ["Jedno relé: closed", { entity: "cover.garaz", state_entity: "input_select.vrata_closed", single_button: true }],
  ["Jedno relé: open", { entity: "cover.garaz", state_entity: "input_select.vrata_open", single_button: true }],
  ["Jedno relé: opening", { entity: "cover.garaz", state_entity: "input_select.vrata_opening", single_button: true }],
  ["Jedno relé: closing", { entity: "cover.garaz", state_entity: "input_select.vrata_closing", single_button: true }],
  ["Jedno relé: offline", { entity: "cover.garaz", state_entity: "input_select.vrata_offline", single_button: true }],
  ["Brána s polohou (Pro pěší)", { entity: "cover.brana" }],
  ["Vrata otevírají se", { entity: "cover.vrata2" }],
  ["Jen ikony", { entity: "lock.vchod", buttons_show: "icon" }],
  ["Zjednodušená", { entity: "lock.vchod", layout: "compact" }],
  ["Zjednodušená – dlouhý název", { entity: "lock.dlouhy", layout: "compact" }],
  ["Minimalistická", { entity: "lock.vchod", layout: "minimal" }],
  ["Minimalistická – garáž", { entity: "cover.garaz", layout: "minimal" }],
  ["Min. 86 px", { entity: "lock.vchod", layout: "minimal", _w: 86 }],
  ["Min. 86 px – garáž", { entity: "cover.garaz", layout: "minimal", _w: 86 }],
  ["Min. 86 px – vrata jedou", { entity: "cover.vrata2", layout: "minimal", _w: 86 }],
  ["N48 · brána nízká s posuvníkem", { entity: "cover.brana", layout: "minimal", minimal: { control: "slider", height: "low" } }],
  ["Nedostupná", { entity: "lock.pryc" }],
  ["Dlouhý název", { entity: "lock.dlouhy" }],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-lock-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-lock-card", entity: "lock.vchod", door_entity: "binary_sensor.vchod_dvere", locks: ["lock.zadni"], values: [{ entity: "sensor.vchod_baterie" }] });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    const { _w, ...conf } = cfg as Record<string, unknown> & { _w?: number };
    box.style.width = `${_w ?? (cfg.layout === "minimal" ? Number(q.get("minw") ?? Math.min(w, 180)) : w)}px`;
    box.textContent = name;
    const c = document.createElement("vi-lock-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-lock-card", ...conf });
    box.appendChild(c);
    grid.appendChild(box);
  }
