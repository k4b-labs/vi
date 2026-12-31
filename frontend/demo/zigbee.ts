// Ukázka a snímky karty Topologie Zigbee (?w=280|380|640|1300, ?only=N, ?editor=1): vymyšlená síť ze zigbee-data.ts.
import "./../src/index";
import { demoZigbee } from "./zigbee-data";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const make = (o: Parameters<typeof demoZigbee>[0] = {}, admin = true) => {
  const d = demoZigbee(o);
  const connection = { subscribeMessage: async (cb: (m: unknown) => void) => (cb({ payload: d.payload }), async () => undefined) };
  return { language: q.get("lang") ?? "cs", states: d.states, entities: d.entities, devices: d.devices, themes: { darkMode: true }, user: { is_admin: admin, id: "u" }, connection, callService: async () => undefined, callWS: async () => ({}) };
};
const plain = make();
const off = ["Terasa nástěnné 1", "Obývák teploměr"];
const cases: [string, Record<string, unknown>, unknown][] = [
  ["Strom", {}, plain],
  ["Vějíř", { view: "fan" }, plain],
  ["Všechny spoje", { mesh: "all" }, plain],
  ["Nedostupná zařízení", {}, make({ off })],
  ["Zigbee2MQTT neběží", {}, make({ bridge: false })],
  ["Mapa ještě není", {}, make({ map: false })],
  ["Načítá se", {}, make({ scanning: true })],
  ["Načtení se nepovedlo", { search: false }, make({ error: true })],
  ["Bez mapy, není správce", {}, make({ map: false }, false)],
  ["Zjednodušená", { layout: "compact" }, make({ off })],
  ["Zjednodušená, vše v pořádku", { layout: "compact", weak_lqi: 1, battery_low: 1 }, plain],
  ["Minimalistická", { layout: "minimal" }, plain],
  ["Bez Zigbee2MQTT", {}, make({ empty: true })],
];
const grid = document.getElementById("grid")!;
const box = (name: string, width: number, tag: string, cfg: Record<string, unknown>, hass: unknown) => {
  const el = document.createElement("div");
  el.className = "item";
  el.style.width = `${width}px`;
  el.textContent = name;
  const c = document.createElement(tag) as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-zigbee-card", ...cfg });
  el.appendChild(c);
  grid.appendChild(el);
};
if (q.get("editor") === "1") box("", Number(q.get("ew") ?? 460), "vi-zigbee-card-editor", {}, plain);
else cases.forEach(([name, cfg, hass], i) => (q.has("only") && Number(q.get("only")) !== i ? undefined : box(name, cfg.layout === "minimal" ? Math.min(w, 180) : w, "vi-zigbee-card", cfg, hass)));
