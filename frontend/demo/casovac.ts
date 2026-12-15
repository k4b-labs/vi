// Ukázka a snímky karty Časovač (?w=280|380|640, ?editor=1 editor): běží, pozastavený, nečinný, dlouhý, podoby,
// nedostupný a chybějící.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => {
  states[id] = { entity_id: id, state, attributes, last_changed: new Date().toISOString() };
};
const at = (sec: number) => new Date(Date.now() + sec * 1000).toISOString();

add("timer.kuchyn", "active", { friendly_name: "Minutka kuchyň", duration: "0:10:00", remaining: "0:10:00", finishes_at: at(272) });
add("timer.vajicka", "paused", { friendly_name: "Vajíčka", duration: "0:08:00", remaining: "0:03:15" });
add("timer.trouba", "idle", { friendly_name: "Trouba", duration: "0:45:00" });
add("timer.dlouhy", "active", { friendly_name: "Časovač zalévání skleníku za garáží", duration: "1:30:00", remaining: "1:30:00", finishes_at: at(4100) });
add("timer.nedostupny", "unavailable", { friendly_name: "Sauna" });

const hass = { language: q.get("lang") ?? "cs", states, entities: {}, devices: {}, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}) };

const cases: [string, Record<string, unknown>][] = [
  ["Běží", { entity: "timer.kuchyn" }],
  ["Pozastavený", { entity: "timer.vajicka" }],
  ["Nečinný, předvolby délek", { entity: "timer.trouba" }],
  ["Vlastní délky", { entity: "timer.trouba", durations: [1, 3, 5, 10, 20, 45] }],
  ["Dlouhý název", { entity: "timer.dlouhy" }],
  ["Zjednodušená", { entity: "timer.kuchyn", layout: "compact" }],
  ["Minimalistická", { entity: "timer.kuchyn", layout: "minimal" }],
  ["Minimalistická nečinná", { entity: "timer.trouba", layout: "minimal" }],
  ["Nedostupný", { entity: "timer.nedostupny" }],
  ["Chybějící entita", { entity: "timer.neexistuje" }],
  ["Bez entity", {}],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-timer-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-timer-card", entity: "timer.kuchyn" });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-timer-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-timer-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
