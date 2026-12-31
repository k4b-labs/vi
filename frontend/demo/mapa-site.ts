// Ukázka a snímky karty Mapa sítě (?w=280|380|640|1300, ?only=N, ?editor=1): vymyšlená síť z net-data.ts.
import "./../src/index";
import { demoNet } from "./net-data";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const make = (o: Parameters<typeof demoNet>[0], found = true) => {
  const d = demoNet(o);
  const states = found ? d.states : {};
  const connection = { subscribeMessage: async (cb: (m: unknown) => void) => (cb({ payload: d.payload }), async () => undefined) };
  // Historie: vysílač v garáži měl před šesti hodinami výpadek.
  const callWS = async (m: { type?: string; entity_ids?: string[] }) => {
    if (m.type?.startsWith("vi/names/")) return {};
    const id = m.entity_ids?.[0] ?? "";
    if (m.type !== "history/history_during_period" || !states[id]) return {};
    const at = (h: number) => Date.now() / 1000 - h * 3600;
    return { [id]: id.includes("ap_garaz") ? [{ s: "home", lu: at(24) }, { s: "not_home", lu: at(7) }, { s: "home", lu: at(5) }] : [{ s: states[id].state, lu: at(24) }] };
  };
  return { language: q.get("lang") ?? "cs", states, entities: d.entities, devices: {}, themes: { darkMode: true }, user: { is_admin: true, id: "u" }, connection, callService: async () => undefined, callWS };
};
const plain = make({});
const flow = make({ traffic: true });
const cases: [string, Record<string, unknown>, unknown][] = [
  ["Strom", { traffic: false, replay: { show: false } }, plain],
  ["Strom, provoz", {}, flow],
  ["Strom do řad", { wrap: true, traffic: false }, plain],
  ["Vějíř", { view: "fan", traffic: false }, plain],
  ["Vějíř, provoz", { view: "fan" }, flow],
  ["Výpadek vysílače", { traffic: false }, make({ off: ["AP garáž", "TV pokoj"] })],
  ["Jen jedna síť", { vlans: [4], traffic: false, name: "Děti" }, plain],
  ["Zjednodušená", { layout: "compact" }, flow],
  ["Zjednodušená, výpadek", { layout: "compact" }, make({ off: ["AP garáž"] })],
  ["Minimalistická", { layout: "minimal" }, plain],
  ["Bez integrace", {}, make({}, false)],
  ["Čárky", { traffic_anim: "dash" }, flow],
  ["Pulz", { view: "fan", traffic_anim: "pulse" }, flow],
  ["Bez animace", { traffic_anim: "none" }, flow],
  ["Světlo po čáře", { view: "fan", traffic_anim: "glide" }, flow],
  ["Strom, štítky", { labels: ["ssid", "signal", "channel", "wifi", "wired"] }, flow],
  ["Vějíř, štítky", { view: "fan", labels: ["ssid", "signal", "channel", "wifi", "wired"] }, flow],
  ["Vějíř bez senzorů", { view: "fan" }, plain],
];
const grid = document.getElementById("grid")!;
const box = (name: string, width: number, tag: string, cfg: Record<string, unknown>, hass: unknown) => {
  const el = document.createElement("div");
  el.className = "item";
  el.style.width = `${width}px`;
  el.textContent = name;
  const c = document.createElement(tag) as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-network-card", ...cfg });
  el.appendChild(c);
  grid.appendChild(el);
};
if (q.get("editor") === "1") box("", Number(q.get("ew") ?? 460), "vi-network-card-editor", {}, flow);
else cases.forEach(([name, cfg, hass], i) => (q.has("only") && Number(q.get("only")) !== i ? undefined : box(name, cfg.layout === "minimal" ? Math.min(w, 180) : w, "vi-network-card", cfg, hass)));
