// Přehled stylů: každá karta Režim s jedním stylem nebo knoflíkem (snímek pro uživatele bez hledání v editoru).
import "../src/index";
import { LOOKS } from "../src/tokens/control-looks";
import cs from "../src/i18n/cs.json";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const states = {
  "input_boolean.party": { entity_id: "input_boolean.party", state: "on", attributes: { friendly_name: "Párty mód", icon: "mdi:party-popper" } },
  "input_boolean.party_off": { entity_id: "input_boolean.party_off", state: "off", attributes: { friendly_name: "Párty mód", icon: "mdi:party-popper" } },
  "input_number.jas": { entity_id: "input_number.jas", state: "70", attributes: { min: 0, max: 100, step: 1, unit_of_measurement: "%", friendly_name: "Max. jas" } },
  "input_number.rychlost": { entity_id: "input_number.rychlost", state: "50", attributes: { min: 0, max: 100, step: 1, friendly_name: "Rychlost" } },
};
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };
const looks = cs.looks as Record<string, string>;

function card(title: string, style: Record<string, string>, entity = "input_boolean.party", extra: Record<string, unknown> = {}): HTMLElement {
  const box = document.createElement("div");
  box.className = "item";
  box.innerHTML = `<b>${title}</b>`;
  const c = document.createElement("vi-mode-card") as Card;
  c.setConfig({ type: "custom:vi-mode-card", entity, dial_entity: "input_number.jas", slider_entity: "input_number.rychlost", style, ...extra });
  c.hass = hass;
  box.appendChild(c);
  return box;
}

const styles = document.getElementById("styles")!;
for (const l of LOOKS.slider) styles.appendChild(card(looks[`slider_${l.id}`] ?? l.id, { "slider-style": l.id, "dial-style": l.id }));
const vertical = document.getElementById("vertical")!;
for (const l of LOOKS.slider)
  vertical.appendChild(card(looks[`slider_${l.id}`] ?? l.id, { "slider-style": l.id }, "input_boolean.party", { layout: "compact", vertical: { slider: true, dial_slider: true } }));
const knobs = document.getElementById("knobs")!;
for (const l of LOOKS.disc) knobs.appendChild(card(looks[`disc_${l.id}`] ?? l.id, { "disc-style": l.id }));
// Přepínače: každý styl jako tlačítko (kulaté, zaoblené, hranaté, pilulka) a posuvný
// (pilulka, zaoblený, hranatý); v každém náhledu vlevo vypnuto, vpravo zapnuto.
const switches = document.getElementById("switches")!;
const variants: [string, string, string][] = [
  ["button", "circle", "Tlačítko kulaté"],
  ["button", "rounded", "Tlačítko zaoblené"],
  ["button", "square", "Tlačítko hranaté"],
  ["button", "pill", "Tlačítko pilulka"],
  ["slide", "pill", "Posuvný pilulka"],
  ["slide", "rounded", "Posuvný zaoblený"],
  ["slide", "square", "Posuvný hranatý"],
];
for (const l of LOOKS.switch) {
  const box = document.createElement("div");
  box.className = "swbox";
  box.innerHTML = `<b>${looks[`switch_${l.id}`] ?? l.id}</b>`;
  for (const [kind, shape, name] of variants) {
    const row = document.createElement("div");
    row.className = "swv";
    const p = document.createElement("vi-control-preview") as HTMLElement & { kind: string; tokens: Record<string, string> };
    p.kind = "switch";
    p.tokens = { "switch-style": l.id, "switch-kind": kind, "switch-shape": shape };
    row.innerHTML = `<span>${name}</span>`;
    row.appendChild(p);
    box.appendChild(row);
  }
  switches.appendChild(box);
}

// Ukazatele: každý knoflík s každým ukazatelem (ukazatel musí jet po ploše nebo drážce knoflíku).
type Preview = HTMLElement & { kind: string; tokens: Record<string, string> };
const pointers = ["auto", "triangle", "dot", "line", "dimple", "led", "redline", "outer"];
const ptable = document.getElementById("pointers")!;
const head = document.createElement("div");
head.className = "prow";
head.innerHTML = `<span></span>${pointers.map((p) => `<b>${looks[`opt_${p}`] ?? p}</b>`).join("")}`;
ptable.appendChild(head);
for (const l of LOOKS.disc) {
  const row = document.createElement("div");
  row.className = "prow";
  row.innerHTML = `<span>${looks[`disc_${l.id}`] ?? l.id}</span>`;
  for (const p of pointers) {
    const pv = document.createElement("vi-control-preview") as Preview;
    pv.kind = "dial";
    pv.tokens = { "disc-style": l.id, "disc-pointer": p };
    row.appendChild(pv);
  }
  ptable.appendChild(row);
}

// Světlo v drážce zapuštěného prstence: zapnutí, animace.
const glow = document.createElement("div");
glow.className = "swbox";
glow.innerHTML = "<b>Zapuštěný prstenec – světlo v drážce</b>";
for (const [g, a, name] of [
  ["always", "static", "Vždy, statické"],
  ["always", "pulse", "Vždy, pulzování"],
  ["always", "breathe", "Vždy, dýchání"],
  ["when-on", "blink", "Když je zapnuto, blikání"],
]) {
  for (const kind of ["button", "slide"]) {
    const row = document.createElement("div");
    row.className = "swv";
    row.innerHTML = `<span>${name} (${kind === "button" ? "tlačítko" : "posuvný"})</span>`;
    const pv = document.createElement("vi-control-preview") as Preview;
    pv.kind = "switch";
    pv.tokens = { "switch-style": "ring-sunken", "switch-kind": kind, "switch-shape": "circle", "switch-glow": g, "switch-animation": a };
    row.appendChild(pv);
    glow.appendChild(row);
  }
}
switches.appendChild(glow);
