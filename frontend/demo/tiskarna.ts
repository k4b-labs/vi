// Ukázka a snímky karty 3D tiskárna (?w=280|380|640, ?editor=1 editor): entity pojmenované jako Bambu Lab, OctoPrint
// a Moonraker, stavy (tiskne, připravuje, pauza, hotovo, chyba, klid), kamera, podoby a chyby.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const entities: Record<string, { device_id?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, device?: string) => {
  states[id] = { entity_id: id, state, attributes, last_changed: new Date().toISOString() };
  if (device) entities[id] = { device_id: device };
};
const C = { unit_of_measurement: "°C", device_class: "temperature" };
// Kreslený náhled výtisku (váza) a „kamera“.
const svg = (s: string) => `data:image/svg+xml,${encodeURIComponent(s)}`;
const model = svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="a"><stop stop-color="#1b9aaa"/><stop offset=".45" stop-color="#7ff0e4"/><stop offset="1" stop-color="#14707c"/></linearGradient></defs><ellipse cx="50" cy="86" rx="30" ry="5" fill="#000" opacity=".35"/><path d="M36 14H64C60 30 78 42 74 62C72 76 64 84 50 84S28 76 26 62C22 42 40 30 36 14Z" fill="url(#a)"/><ellipse cx="50" cy="14" rx="14" ry="3.5" fill="#0d4d56"/></svg>`);
const cam = "/demo/tiskarna-kamera.svg";
const bambu = (d: string, state: string, pct: number, min: number, nozzle: number, bed: number, layer: number) => {
  add(`sensor.${d}_print_status`, state, { friendly_name: "Bambu X1C", device_class: "enum" }, d);
  add(`sensor.${d}_print_progress`, String(pct), { unit_of_measurement: "%" }, d);
  add(`sensor.${d}_remaining_time`, String(min), { unit_of_measurement: "min", device_class: "duration" }, d);
  add(`sensor.${d}_task_name`, "Váza spirála.gcode.3mf", {}, d);
  add(`sensor.${d}_nozzle_temperature`, String(nozzle), C, d);
  add(`sensor.${d}_nozzle_target_temperature`, "220", C, d);
  add(`sensor.${d}_bed_temperature`, String(bed), C, d);
  add(`sensor.${d}_bed_target_temperature`, "60", C, d);
  add(`sensor.${d}_current_layer`, String(layer), {}, d);
  add(`sensor.${d}_total_layer_count`, "240", {}, d);
  add(`image.${d}_cover_image`, "2026-12-15T07:00:00", { entity_picture: model }, d);
  add(`camera.${d}_camera`, "idle", { entity_picture: cam }, d);
  for (const b of ["pause_printing", "resume_printing", "stop_printing"]) add(`button.${d}_${b}`, "unknown", {}, d);
};
bambu("x1c", "running", 64, 102, 219.6, 60, 154);
bambu("x1c_priprava", "prepare", 0, 310, 148, 41, 0);
bambu("x1c_pauza", "pause", 64, 102, 220, 60, 154);
bambu("x1c_hotovo", "finish", 100, 0, 46, 33, 240);
bambu("x1c_chyba", "failed", 31, 0, 90, 40, 70);
add("sensor.octoprint_current_state", "Operational", { friendly_name: "Ender 3" }, "octo");
add("sensor.octoprint_job_percentage", "0", { unit_of_measurement: "%" }, "octo");
add("sensor.octoprint_actual_tool0_temp", "23", C, "octo");
add("sensor.octoprint_target_tool0_temp", "0", C, "octo");
add("sensor.octoprint_actual_bed_temp", "22", C, "octo");
add("sensor.voron_current_print_state", "printing", { friendly_name: "Voron 2.4 v dílně u zadního okna" }, "voron");
add("sensor.voron_progress", "12", { unit_of_measurement: "%" }, "voron");
add("sensor.voron_print_eta", new Date(Date.now() + 26 * 3600000).toISOString(), { device_class: "timestamp" }, "voron");
add("sensor.voron_filename", "dily/drzak_senzoru_pod_stul.gcode", {}, "voron");
add("sensor.voron_extruder_temperature", "245", C, "voron");
add("sensor.voron_bed_temperature", "105", C, "voron");
add("sensor.voron_chamber_temperature", "48", C, "voron");
add("button.voron_emergency_stop", "unknown", {}, "voron");
add("button.voron_pause_print", "unknown", {}, "voron");
add("button.voron_cancel_print", "unknown", {}, "voron");
add("sensor.nedostupna_print_status", "unavailable", { friendly_name: "Prusa MK4" });

const hass = { language: q.get("lang") ?? "cs", states, entities, devices: {}, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}) };
const main = "sensor.x1c_print_status";
const cases: [string, Record<string, unknown>][] = [
  ["Bambu Lab: tiskne", { entity: main }],
  ["Kamera místo modelu", { entity: main, view: "camera" }],
  ["Připravuje se (nahřívá)", { entity: "sensor.x1c_priprava_print_status" }],
  ["Pozastaveno", { entity: "sensor.x1c_pauza_print_status" }],
  ["Hotovo", { entity: "sensor.x1c_hotovo_print_status" }],
  ["Chyba", { entity: "sensor.x1c_chyba_print_status" }],
  ["OctoPrint: připravená", { entity: "sensor.octoprint_current_state" }],
  ["Moonraker: dlouhé názvy, konec zítra", { entity: "sensor.voron_current_print_state" }],
  ["Zjednodušená", { entity: main, layout: "compact" }],
  ["Minimalistická", { entity: main, layout: "minimal" }],
  ["Nedostupná", { entity: "sensor.nedostupna_print_status" }],
  ["Chybějící entita", { entity: "sensor.neexistuje" }],
  ["Bez entity", {}],
];
const grid = document.getElementById("grid")!;
const make = (tag: string, cfg: Record<string, unknown>) => {
  const c = document.createElement(tag) as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-printer-card", ...cfg });
  return c;
};
const list: [string, Record<string, unknown>][] = q.get("editor") === "1" ? [["Editor", { entity: main }]] : cases;
for (const [name, cfg] of list) {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("editor") === "1" ? 460 : cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
  box.textContent = name;
  box.appendChild(make(q.get("editor") === "1" ? "vi-printer-card-editor" : "vi-printer-card", cfg));
  grid.appendChild(box);
}
