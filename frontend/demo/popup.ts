// Ukázka karty Popup (krok B1): skrytá karta #kuchyn s kartami uvnitř, tlačítko, které ji otevře
// (akce „Přejít na“ #kuchyn), štítek v režimu úprav a seznam světel s podržením „Karta světla v popupu“.
// ?open=1 otevře popup hned (snímky).
import "../src/index";

type Card = HTMLElement & { hass?: unknown; preview?: boolean; setConfig(c: Record<string, unknown>): void };
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
const ct = (k: number, b: number) => ({ supported_color_modes: ["color_temp"], color_mode: "color_temp", brightness: b, color_temp_kelvin: k, min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500 });
add("light.kuchyn", "on", { friendly_name: "Kuchyň", ...ct(3000, 200) });
add("light.linka", "on", { friendly_name: "Linka", ...ct(4000, 120) });
add("light.stul", "off", { friendly_name: "Stůl", ...ct(2700, 0) });
add("switch.digestor", "off", { friendly_name: "Digestoř", icon: "mdi:fan" });
const calls: unknown[] = [];
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async (d: string, s: string, data: unknown) => void calls.push([d, s, data]) };
(window as unknown as { calls: unknown[] }).calls = calls;

const cases: [string, string, Record<string, unknown>, boolean?][] = [
  ["Tlačítko otevře #kuchyn", "vi-button-card", { entity: "light.kuchyn", show_name: true, actions: { icon: { tap_action: { action: "popup", popup: "#kuchyn" } } } }],
  ["Popup v režimu úprav (náhled)", "vi-popup-card", { hash: "#kuchyn", name: "Kuchyň", icon: "mdi:silverware-fork-knife", cards: [{ type: "custom:vi-light-card", entity: "light.linka", layout: "minimal" }, { type: "custom:vi-button-card", entity: "switch.digestor", show_name: true }] }, true],
  [
    "Seznam světel: podržení = karta v popupu",
    "vi-light-card",
    { entity: "light.kuchyn", lights: ["light.linka", "light.stul"], member_hold_action: { action: "vi-popup" }, member_actions: { "light.stul": { tap_action: { action: "popup", popup: "#kuchyn" } } } },
  ],
];
const grid = document.getElementById("grid")!;
for (const [name, tag, cfg, preview] of cases) {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = tag === "vi-button-card" ? "130px" : "380px";
  box.textContent = name;
  const c = document.createElement(tag) as Card;
  c.hass = hass;
  if (preview) c.preview = true;
  c.setConfig({ type: `custom:${tag}`, ...cfg });
  box.appendChild(c);
  grid.appendChild(box);
}

// Skrytý popup na „dashboardu“.
const pop = document.createElement("vi-popup-card") as Card;
pop.hass = hass;
pop.setConfig({
  type: "custom:vi-popup-card",
  hash: "#kuchyn",
  name: "Kuchyň",
  icon: "mdi:silverware-fork-knife",
  cards: [
    { type: "custom:vi-light-card", entity: "light.kuchyn", layout: "compact" },
    { type: "custom:vi-light-card", entity: "light.linka", layout: "minimal" },
    { type: "custom:vi-button-card", entity: "switch.digestor", show_name: true },
  ],
});
document.body.appendChild(pop);
if (new URLSearchParams(location.search).has("open")) {
  history.replaceState(null, "", `${location.pathname}${location.search}#kuchyn`);
  window.dispatchEvent(new CustomEvent("location-changed"));
}
