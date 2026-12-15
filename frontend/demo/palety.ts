// Všechny palety na kartě Světlo (jednoduchá podoba), po skupinách – kontrola, že se palety
// jedné skupiny od sebe liší (22. 11. 2026). ?group=milky omezí na jednu skupinu.
import "../src/index";
import { PALETTES, PALETTE_GROUPS } from "../src/tokens/palettes";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
states["light.obyvak"] = {
  entity_id: "light.obyvak",
  state: "on",
  attributes: { friendly_name: "Obývák", icon: "vi:lamp-table", supported_color_modes: ["color_temp", "hs"], color_mode: "color_temp", brightness: 180, color_temp_kelvin: 3000, min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500 },
};
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };
const only = new URLSearchParams(location.search).get("group");
const grid = document.getElementById("grid")!;
grid.style.gridTemplateColumns = "repeat(5, 300px)";
grid.style.gap = "14px";
for (const g of PALETTE_GROUPS) {
  if (only && g !== only) continue;
  const h = document.createElement("div");
  h.className = "head";
  h.style.gridColumn = "1 / -1";
  h.textContent = g;
  grid.appendChild(h);
  for (const p of PALETTES.filter((x) => x.group === g)) {
    const box = document.createElement("div");
    box.style.fontSize = "12px";
    box.textContent = p.id;
    const c = document.createElement("vi-light-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-light-card", entity: "light.obyvak", layout: "compact", style: p.tokens });
    box.appendChild(c);
    grid.appendChild(box);
  }
}
