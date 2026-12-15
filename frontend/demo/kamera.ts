// Ukázka a snímky karty Kamera (?w=280|380|640, ?editor=1 editor): snímek, pohyb, přepínače pod obrazem, PTZ na
// kartě, celý obraz 4 : 3, zjednodušená a minimalistická podoba, nedostupná, chybějící entita, dlouhý název.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
const pic = "/demo/kamera/vchod.svg";
add("camera.vchod", "idle", { friendly_name: "Vjezd", entity_picture: `${pic}?token=a`, access_token: "a", supported_features: 2 });
add("camera.zahrada", "recording", { friendly_name: "Zahrada", entity_picture: "/demo/bazen/bazen.jpg?token=b", access_token: "b", supported_features: 2 });
add("camera.dlouha", "streaming", { friendly_name: "Kamera u zadní branky do zahrady za garáží", entity_picture: `${pic}?token=c`, access_token: "c" });
add("camera.nedostupna", "unavailable", { friendly_name: "Sklep" });
add("binary_sensor.pohyb_vjezd", "on", { friendly_name: "Pohyb vjezd", device_class: "motion" });
add("light.brana", "on", { friendly_name: "Světlo u brány" });
add("cover.brana", "closed", { friendly_name: "Brána", device_class: "gate" });
add("binary_sensor.vjezd_osoba", "on", { friendly_name: "Vjezd osoba", device_class: "occupancy" });
add("binary_sensor.vjezd_auto", "off", { friendly_name: "Vjezd auto", device_class: "motion" });
(states["binary_sensor.vjezd_osoba"] as { last_changed?: string }).last_changed = new Date(Date.now() - 180_000).toISOString();
add("sensor.venku", "4.5", { friendly_name: "Venku", unit_of_measurement: "°C", device_class: "temperature" });

const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };
const ptz = { up: { action: "perform-action", perform_action: "script.ptz_up" }, down: { action: "perform-action", perform_action: "script.ptz_down" }, left: { action: "perform-action", perform_action: "script.ptz_left" }, right: { action: "perform-action", perform_action: "script.ptz_right" }, zoom_in: { action: "perform-action", perform_action: "script.zoom_in" }, zoom_out: { action: "perform-action", perform_action: "script.zoom_out" } };
const presets = [{ entity: "light.brana", name: "Světlo" }, { entity: "cover.brana", name: "Brána" }];

const cases: [string, Record<string, unknown>][] = [
  ["Snímek", { entity: "camera.vchod" }],
  ["Pohyb, přepínače, teplota", { entity: "camera.vchod", motion_entity: "binary_sensor.pohyb_vjezd", presets, values: [{ entity: "sensor.venku" }] }],
  ["PTZ na kartě", { entity: "camera.zahrada", ptz, ptz_show: "card" }],
  ["Celý obraz 4 : 3", { entity: "camera.zahrada", aspect_ratio: "4:3", fit: "contain" }],
  ["Zjednodušená", { entity: "camera.vchod", layout: "compact", motion_entity: "binary_sensor.pohyb_vjezd" }],
  ["Zjednodušená – dlouhý název", { entity: "camera.dlouha", layout: "compact" }],
  ["Minimalistická", { entity: "camera.vchod", layout: "minimal" }],
  ["Nedostupná", { entity: "camera.nedostupna" }],
  ["Chybí entita", { entity: "camera.neni" }],
  ["Dlouhý název", { entity: "camera.dlouha" }],
  // Návrh 39
  ["Mřížka kamer", { cameras: [{ entity: "camera.vchod", motion_entity: "binary_sensor.pohyb_vjezd" }, "camera.zahrada", "camera.dlouha", "camera.nedostupna"] }],
  ["Mřížka – PTZ u kamery", { cameras: ["camera.vchod", { entity: "camera.zahrada", ptz: { left: { action: "none" }, right: { action: "none" }, home: { action: "none" } } }] }],
  ["Mřížka vedle sebe", { cameras: ["camera.vchod", "camera.zahrada", "camera.dlouha"], grid: "row" }],
  ["Detekce", { entity: "camera.vchod", detections: ["binary_sensor.vjezd_osoba", "binary_sensor.vjezd_auto"] }],
  ["Přepínače a záhlaví na obraze", { entity: "camera.zahrada", header_place: "overlay", presets_place: "overlay", presets }],
  ["Minimalistická – široký náhled", { entity: "camera.vchod", layout: "minimal", thumb: "wide" }],
  ["Vypínač kamery", { entity: "camera.vchod", layout: "compact", elements: { camera_power: true } }],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-camera-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-camera-card", entity: "camera.vchod", motion_entity: "binary_sensor.pohyb_vjezd", presets, ptz, values: [{ entity: "sensor.venku" }] });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-camera-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-camera-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
