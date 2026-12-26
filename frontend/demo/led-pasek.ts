// Ukázka a snímky karty LED pásek (?w=280|380|640, ?editor=1 editor): WLED se segmenty, jeden pásek, přechod přes tři
// světla, podoby, vypnutý, nedostupný a chybějící. ?live=1 mění stavy podle služeb (zkouška ovládání).
import "./../src/index";
import { wled } from "./wled";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const { states, entities, devices, info } = wled();
const calls: unknown[] = [];
(globalThis as { calls?: unknown[] }).calls = calls;
const hass = {
  language: q.get("lang") ?? "cs",
  states,
  entities,
  devices,
  themes: { darkMode: true },
  user: { id: "u", name: "A", is_admin: true },
  callService: async (...a: unknown[]) => void calls.push(a),
  callWS: async (m: { type: string; entities?: string[] }) => {
    calls.push(m);
    if (m.type === "vi/strip/get") return { segments: Object.fromEntries((m.entities ?? []).filter((e) => info[e]).map((e) => [e, info[e]])) };
    return {};
  },
};
const cases: [string, Record<string, unknown>][] = [
  ["WLED se třemi segmenty", { entity: "light.tv" }],
  ["WLED s jedním segmentem", { entity: "light.police" }],
  ["Přechod přes tři světla", { entity: "light.kuchyn_leva", name: "Kuchyňská linka", segments: ["light.kuchyn_leva", "light.kuchyn_stred", "light.kuchyn_prava"] }],
  ["Souvislý vyšší náhled", { entity: "light.tv", strip_look: "smooth", strip_size: 40, elements: { segs: false, fx: false, colors: false, saved: false, effects: false } }],
  ["Zjednodušená", { entity: "light.tv", layout: "compact" }],
  ["Minimalistická", { entity: "light.tv", layout: "minimal" }],
  ["Vypnutý", { entity: "light.vypnuty" }],
  ["Nedostupný", { entity: "light.nedostupny" }],
  ["Chybějící entita", { entity: "light.neexistuje" }],
  ["Bez entity", {}],
];
const grid = document.getElementById("grid")!;
const make = (tag: string, width: number, cfg: Record<string, unknown>, name = "") => {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${width}px`;
  if (name) box.append(Object.assign(document.createElement("span"), { textContent: name }));
  const el = document.createElement(tag) as Card;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-strip-card", ...cfg });
  box.appendChild(el);
  grid.appendChild(box);
};
if (q.get("editor") === "1") make("vi-strip-card-editor", Number(q.get("ew") ?? 460), { entity: q.get("e") ?? "light.tv" });
else for (const [name, cfg] of cases) make("vi-strip-card", w, cfg, name);
