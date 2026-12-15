// Ukázka a snímky karty Upozornění (?w=280|380|640, ?editor=1 editor): oznámení (odběr napodobený), oprava,
// aktualizace, vlastní upozornění, podoby, nic nového, bez správce.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString();
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {
  "update.vi": { entity_id: "update.vi", state: "on", attributes: { friendly_name: "Vi", title: "Vi", installed_version: "0.9.0", latest_version: "1.0.0" }, last_changed: ago(300) },
  "update.zigbee": { entity_id: "update.zigbee", state: "off", attributes: { friendly_name: "Zigbee2MQTT" } },
  "binary_sensor.okno": { entity_id: "binary_sensor.okno", state: "on", attributes: { friendly_name: "Okno ložnice" }, last_changed: ago(12) },
  "sensor.co2": { entity_id: "sensor.co2", state: "1450", attributes: { friendly_name: "CO₂ pracovna", unit_of_measurement: "ppm" }, last_changed: ago(40) },
};
const notes = {
  a: { notification_id: "a", title: "Nové zařízení nalezeno", message: "Bylo nalezeno nové zařízení Philips Hue. Přidáš ho v Nastavení → Zařízení a služby.", created_at: ago(3) },
  b: { notification_id: "b", title: "Přihlášení selhalo", message: "Neúspěšné přihlášení z adresy 192.0.2.50.", created_at: ago(90) },
};
const issues = [{ domain: "homeassistant_alerts", issue_id: "orjson", severity: "warning", translation_key: "alert", translation_placeholders: { title: "Aktualizuj Home Assistant kvůli bezpečnosti" }, created: ago(60 * 26) }];
const conn = { subscribeMessage: async (cb: (m: unknown) => void) => (cb({ type: "current", notifications: notes }), async () => undefined) };
const hass = { language: q.get("lang") ?? "cs", states, entities: {}, devices: {}, user: { is_admin: true }, connection: conn, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({ issues }) };
const empty = { ...hass, states: {}, connection: { subscribeMessage: async (cb: (m: unknown) => void) => (cb({ type: "current", notifications: {} }), async () => undefined) }, callWS: async () => ({ issues: [] }) };
const user = { ...hass, user: { is_admin: false } };
const alerts = [{ entity: "binary_sensor.okno", message: "Okno je otevřené" }, { entity: "sensor.co2", above: 1200, name: "Vyvětrat pracovnu", icon: "mdi:molecule-co2" }];

const cases: [string, Record<string, unknown>, unknown?][] = [
  ["Vše (správce)", { alerts }],
  ["Uživatel (bez oprav a aktualizací)", { alerts }, user],
  ["Nejvýš 2 řádky", { alerts, max_rows: 2 }],
  ["Zjednodušená", { alerts, layout: "compact" }],
  ["Minimalistická", { layout: "minimal" }],
  ["Nic nového", {}, empty],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-notify-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-notify-card", alerts });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg, h] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-notify-card") as Card;
    c.hass = h ?? hass;
    c.setConfig({ type: "custom:vi-notify-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
