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
add("camera.frigate", "idle", { friendly_name: "Zadní", client_id: "frigate", camera_name: "zadni" });
add("camera.cidla", "idle", { friendly_name: "Garáž" });
add("sensor.venku", "4.5", { friendly_name: "Venku", unit_of_measurement: "°C", device_class: "temperature" });

// Časová osa (komenty O108–O115): vymyšlená konzole UniFi Protect s událostmi celého dne až do teď.
const NVR = "media-source://unifiprotect/n";
const dir = (id: string, title: string, children?: unknown[]) => ({ media_content_id: id, title, can_expand: true, children });
const callWS = async (m: { type: string; media_content_id?: string; start?: number; end?: number; camera?: string; start_time?: string; entity_ids?: string[]; before?: number; after?: number }): Promise<unknown> => {
  if (m.type === "vi/protect/day") {
    if (q.get("stare") === "1") throw { code: "unknown_command" };
    const kinds: [string, string[]][] = [["smartDetectZone", ["vehicle"]], ["motion", []], ["smartDetectZone", ["person"]], ["smartDetectZone", ["vehicle", "licensePlate"]], ["smartDetectZone", ["animal"]], ["smartAudioDetect", ["alrmBark"]], ["smartDetectZone", ["package"]], ["ring", []]];
    const events = [];
    for (let i = 0, t = m.start!; t < Math.min(m.end!, Date.now() - 60_000); i++, t += 260_000 + ((i * 7919) % 11) * 40_000) events.push({ id: `${m.camera}${i}`, start: t, end: t + 15_000 + (i % 5) * 30_000, type: kinds[(i * 3) % 8][0], smart: kinds[(i * 3) % 8][1], who: (i * 3) % 8 === 2 ? [[], ["Jana"], ["Petr"], ["Alžběta Nováková"], ["Tomáš"], ["Eva"]][i % (q.get("jmena") === "2" ? 3 : 6)] : [] });
    return { events, cut: q.get("mezera") === "1" ? m.start! + 9 * 3_600_000 : null, first: Date.now() - 9 * 86_400_000, can: ["person", "vehicle", "animal", "package", "audio"] };
  }
  if (m.type === "history/history_during_period") {
    const from = Date.parse(String(m.start_time));
    return Object.fromEntries((m.entity_ids ?? []).map((id, k) => [id, Array.from({ length: 40 }, (_, i) => ({ s: i % 2 ? "off" : "on", lu: (from + (i >> 1) * 4_000_000 + k * 900_000 + (i % 2) * 240_000) / 1000 })).filter((x) => x.lu * 1000 < Date.now())]));
  }
  if (m.type === "frigate/events/get") return JSON.stringify(Array.from({ length: 30 }, (_, i) => ({ id: `f${i}`, camera: "zadni", label: ["person", "car", "dog", "bark"][i % 4], sub_label: i % 8 === 0 ? ["Jana", 0.9] : null, start_time: m.before! - 600 - i * 1500, end_time: m.before! - 560 - i * 1500 })).filter((e) => e.start_time >= m.after! && e.start_time < Date.now() / 1000));
  if (m.type === "frigate/recordings/summary") return JSON.stringify([{ day: "2026-12-15" }, { day: "2026-12-21" }]);
  const id = m.media_content_id ?? "";
  if (id === "media-source://") return dir("", "", [dir(NVR, "UniFi Protect")]);
  if (id === NVR) return dir(id, "", [dir(`${NVR}:browse:c1`, "Vjezd"), dir(`${NVR}:browse:c2`, "Zahrada")]);
  if (/:browse:c\d$/.test(id)) return dir(id, "", [dir(`${id}:smart`, ""), dir(`${id}:motion`, "")]);
  return dir(id, "", []);
};

const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined, callWS };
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
  ["Vlastní mřížka – 2 a velká", { cameras: ["camera.vchod", "camera.zahrada", "camera.dlouha"], grid: "custom" }],
  ["Vlastní mřížka – velká a 2 vedle", { grid: "custom", cameras: [{ entity: "camera.vchod", cell: { x: 0, y: 0, w: 8, h: 8 } }, { entity: "camera.zahrada", cell: { x: 8, y: 0, w: 4, h: 4 } }, { entity: "camera.dlouha", cell: { x: 8, y: 4, w: 4, h: 4 } }] }],
  ["Vlastní mřížka – malé po šesti", { grid: "custom", cameras: [{ entity: "camera.vchod", cell: { x: 0, y: 0, w: 12, h: 12 } }, ...["zahrada", "dlouha", "nedostupna", "vchod", "zahrada", "dlouha"].map((n, i) => ({ entity: `camera.${n}`, cell: { x: i * 2, y: 12, w: 2, h: 2 } }))] }],
  ["Mřížka vedle sebe", { cameras: ["camera.vchod", "camera.zahrada", "camera.dlouha"], grid: "row" }],
  ["Detekce", { entity: "camera.vchod", detections: ["binary_sensor.vjezd_osoba", "binary_sensor.vjezd_auto"] }],
  ["Přepínače a záhlaví na obraze", { entity: "camera.zahrada", header_place: "overlay", presets_place: "overlay", presets }],
  ["Minimalistická – široký náhled", { entity: "camera.vchod", layout: "minimal", thumb: "wide" }],
  ["Časová osa – víc kamer", { cameras: ["camera.vchod", "camera.zahrada"], recordings_view: "timeline" }],
  ["Časová osa – jedna kamera", { entity: "camera.vchod", recordings_view: "timeline" }],
  ["Časová osa – Frigate", { entity: "camera.frigate", recordings_view: "timeline" }],
  ["Časová osa – jen čidla", { entity: "camera.cidla", recordings_view: "timeline", detections: ["binary_sensor.vjezd_osoba", "binary_sensor.vjezd_auto"], elements: { detections: false } }],
  ["Časová osa – kolotoč filtru", { entity: "camera.vchod", recordings_view: "timeline", timeline_filter_layout: "wheel" }],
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
