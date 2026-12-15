// Ukázka a snímky karty Zabezpečení (?w=280|380|640, ?editor=1 editor): nezajištěno, zajištěno, zajišťuje se,
// poplach, otevřená čidla, všechny režimy, jen ikony, zjednodušená a minimalistická podoba, nedostupná,
// dlouhý název, ?kod=1 otevřená klávesnice; návrh 38: kdy a kdo naposledy, klávesnice na kartě.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void; shadowRoot: ShadowRoot | null; updateComplete?: Promise<unknown> };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
const ago = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
add("alarm_control_panel.dum", "disarmed", { friendly_name: "Dům", supported_features: 7, code_format: "number", code_arm_required: false });
add("alarm_control_panel.pryc", "armed_away", { friendly_name: "Dům", supported_features: 7, code_format: "number", changed_by: "Eva" }).last_changed = ago;
add("alarm_control_panel.noc", "arming", { friendly_name: "Dům", supported_features: 7, next_state: "armed_night" });
add("alarm_control_panel.poplach", "triggered", { friendly_name: "Dům", supported_features: 7 });
add("alarm_control_panel.vse", "armed_vacation", { friendly_name: "Chalupa", supported_features: 63 });
add("alarm_control_panel.text", "armed_home", { friendly_name: "Garáž", supported_features: 3, code_format: "text" });
add("alarm_control_panel.dlouhy", "armed_home", { friendly_name: "Zabezpečení technické místnosti v suterénu", supported_features: 7 });
add("alarm_control_panel.nedostupny", "unavailable", { friendly_name: "Sklep" });
add("binary_sensor.kuchyn", "on", { friendly_name: "Okno kuchyň", device_class: "window" });
add("binary_sensor.terasa", "on", { friendly_name: "Dveře na terasu", device_class: "door" });
add("binary_sensor.vchod", "off", { friendly_name: "Vchodové dveře", device_class: "door" });
add("binary_sensor.chodba", "off", { friendly_name: "Pohyb chodba", device_class: "motion" });
add("sensor.baterie", "64", { friendly_name: "Baterie ústředny", unit_of_measurement: "%", device_class: "battery" });

const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };
const sensors = ["binary_sensor.kuchyn", "binary_sensor.terasa", "binary_sensor.vchod", "binary_sensor.chodba"];

const cases: [string, Record<string, unknown>][] = [
  ["Nezajištěno", { entity: "alarm_control_panel.dum" }],
  ["Zajištěno – pryč", { entity: "alarm_control_panel.pryc" }],
  ["Zajišťuje se (noc)", { entity: "alarm_control_panel.noc" }],
  ["Poplach", { entity: "alarm_control_panel.poplach", alarm_rules: { disarm: [{ value: "triggered", animation: "double", color: "var(--vi-status-crit, #ff6b6b)" }] } }],
  ["Otevřená okna a dveře", { entity: "alarm_control_panel.dum", sensors }],
  ["Všechna čidla, baterie", { entity: "alarm_control_panel.pryc", sensors: ["binary_sensor.vchod", "binary_sensor.chodba"], sensors_show: "all", values: [{ entity: "sensor.baterie" }] }],
  ["Klávesnice na kartě", { entity: "alarm_control_panel.pryc", keypad: "card" }],
  ["Všechny režimy", { entity: "alarm_control_panel.vse", modes: ["disarm", "home", "away", "night", "vacation", "custom"] }],
  ["Jen ikony", { entity: "alarm_control_panel.dum", buttons_show: "icon" }],
  ["Zjednodušená", { entity: "alarm_control_panel.pryc", layout: "compact" }],
  ["Zjednodušená – dlouhý název", { entity: "alarm_control_panel.dlouhy", layout: "compact" }],
  ["Minimalistická", { entity: "alarm_control_panel.dum", layout: "minimal" }],
  ["Minimalistická – zajištěno", { entity: "alarm_control_panel.pryc", layout: "minimal" }],
  ["Min. 86 px", { entity: "alarm_control_panel.dum", layout: "minimal", _w: 86 }],
  ["Nedostupná", { entity: "alarm_control_panel.nedostupny" }],
  ["Dlouhý název", { entity: "alarm_control_panel.dlouhy" }],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-alarm-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-alarm-card", entity: "alarm_control_panel.dum", sensors: ["binary_sensor.kuchyn", "binary_sensor.vchod"], values: [{ entity: "sensor.baterie" }] });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    const { _w, ...conf } = cfg as Record<string, unknown> & { _w?: number };
    box.style.width = `${_w ?? (cfg.layout === "minimal" ? Number(q.get("minw") ?? Math.min(w, 180)) : w)}px`;
    box.textContent = name;
    const c = document.createElement("vi-alarm-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-alarm-card", ...conf });
    box.appendChild(c);
    grid.appendChild(box);
  }

// ?kod=1: první karta se zajištěným stavem otevře klávesnici (snímek klávesnice).
if (q.get("kod") === "1") {
  const c = grid.querySelectorAll<Card>("vi-alarm-card")[1];
  void c?.updateComplete?.then(() => c.shadowRoot?.querySelector<HTMLButtonElement>('.mode[data-mode="disarm"]')?.click());
}
