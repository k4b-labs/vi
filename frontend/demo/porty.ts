// Ukázka a snímky karty Port Manager (?w=280|380|640|1000|1400, ?only=N, ?editor=1): vymyšlená síť z net-data.ts
// a stejná síť z vlastního připojení Vi (test/vi-network.json).
import "./../src/index";
import own from "../test/vi-network.json";
import { demoNet } from "./net-data";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const make = (o: Parameters<typeof demoNet>[0], from: "map" | "own" | "none" = "map") => {
  const d = demoNet(o);
  const states = from === "map" ? d.states : from === "own" ? { "sensor.vi_sit": { entity_id: "sensor.vi_sit", state: "28", attributes: { vi_network: "demo", friendly_name: "Síť" }, last_changed: new Date().toISOString() } } : {};
  const connection = { subscribeMessage: async (cb: (m: unknown) => void) => (cb({ payload: from === "own" ? own : d.payload }), async () => undefined) };
  return { language: q.get("lang") ?? "cs", states, entities: from === "map" ? d.entities : {}, devices: {}, themes: { darkMode: true }, user: { is_admin: true, id: "u" }, connection, callService: async () => undefined, callWS: async () => ({}) };
};
const map = make({ traffic: true, slow: "AP garáž" });
const vi = make({}, "own");
const cases: [string, Record<string, unknown>, unknown][] = [
  ["Výchozí", {}, map],
  ["Vlastní připojení", { replay: { show: false } }, vi],
  ["Barvy podle sítě", { port_colors: "vlan", replay: { show: false } }, vi],
  ["Bez zařízení u portů", { port_devices: false, traffic: false }, map],
  ["Jen schéma", { table: { show: false }, filters: false, replay: { show: false } }, map],
  ["Router", { device: "02:00:00:00:00:01", table: { ports: "all" } }, vi],
  ["Zjednodušená", { layout: "compact" }, map],
  ["Minimalistická", { layout: "minimal" }, map],
  ["Bez integrace", {}, make({}, "none")],
];
const grid = document.getElementById("grid")!;
const box = (name: string, width: number, tag: string, cfg: Record<string, unknown>, hass: unknown) => {
  const el = document.createElement("div");
  el.className = "item";
  el.style.width = `${width}px`;
  el.textContent = name;
  const c = document.createElement(tag) as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-ports-card", ...cfg });
  el.appendChild(c);
  grid.appendChild(el);
};
if (q.get("editor") === "1") box("", Number(q.get("ew") ?? 460), "vi-ports-card-editor", {}, vi);
else cases.forEach(([name, cfg, hass], i) => (q.has("only") && Number(q.get("only")) !== i ? undefined : box(name, cfg.layout === "minimal" ? Math.min(w, 180) : w, "vi-ports-card", cfg, hass)));
