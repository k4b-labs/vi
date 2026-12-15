// Náhled pro uživatele (22. 11. 2026): sklo vs. plný povrch na pěti pozadích (černé a bílé jako HA,
// večerní fotka, barevná tapeta, denní fotka). Povrch se volí tokenem glass-mode (Nastavení Vi → Povrch karet).
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
states["light.obyvak"] = {
  entity_id: "light.obyvak",
  state: "on",
  attributes: { friendly_name: "Obývák", icon: "vi:lamp-table", supported_color_modes: ["color_temp", "hs"], color_mode: "color_temp", brightness: 180, color_temp_kelvin: 3000, min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500 },
};
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };

const bgs: [string, string][] = [
  ["black", "Černé (HA tmavé)"],
  ["white", "Bílé (HA světlé)"],
  ["evening", "Večerní fotka"],
  ["aurora", "Barevná tapeta"],
  ["day", "Denní fotka"],
];
const grid = document.getElementById("grid")!;
const div = (cls: string, text = "") => {
  const d = document.createElement("div");
  d.className = cls;
  d.textContent = text;
  grid.appendChild(d);
  return d;
};
div("head");
for (const [, name] of bgs) div("head", name);
for (const [label, mode] of [["Sklo", "glass"], ["Plný", "solid"]] as [string, string][]) {
  div("row", label);
  for (const [cls] of bgs) {
    const cell = div(`cell ${cls}`);
    const c = document.createElement("vi-light-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-light-card", entity: "light.obyvak", layout: "compact", style: { "glass-mode": mode } });
    cell.appendChild(c);
  }
}
