// Návrh 24 „Jak vypadá Vi“ (1. 12. 2026): hotové karty se stavy položek; ?po=1 vloží do karet opravu
// odchylek od Vizuální DNA (jen v ukázce), snímky dělá scripts/navrh-vzhled.mjs.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const po = q.get("po") === "1";
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes, last_changed: new Date().toISOString() });
add("input_boolean.party", "on", { friendly_name: "Párty mód", icon: "mdi:party-popper" });
add("input_number.jas", "70", { min: 0, max: 100, step: 1, unit_of_measurement: "%", friendly_name: "Max. jas" });
add("input_number.rychlost", "50", { min: 0, max: 100, step: 1, friendly_name: "Rychlost přechodu" });
add("light.pasek", "on", { friendly_name: "LED pásek", supported_color_modes: ["color_temp", "hs"], color_mode: "hs", brightness: 220, hs_color: [190, 90], rgb_color: [20, 200, 255], min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500, effect_list: ["Duha", "Svíčka", "Disko"], effect: "Svíčka" });
add("light.strop", "on", { friendly_name: "Stropní", icon: "mdi:ceiling-light", supported_color_modes: ["brightness"], color_mode: "brightness", brightness: 204 });
add("switch.tv", "on", { friendly_name: "Televize", icon: "mdi:television" });
add("lock.vchod", "locked", { friendly_name: "Vchod", icon: "mdi:lock" });
add("sensor.teplota", "22.4", { friendly_name: "Teplota", unit_of_measurement: "°C", icon: "mdi:thermometer" });
add("switch.zavlaha", "off", { friendly_name: "Zavlažování", icon: "mdi:sprinkler" });
const ALL = 1 | 2 | 4 | 8 | 16 | 32 | 128 | 256 | 1024 | 2048 | 16384 | 32768 | 65536 | 262144;
add("media_player.receiver", "playing", { friendly_name: "Receiver Obývák", supported_features: ALL, volume_level: 0.48, is_volume_muted: true, source: "TV", source_list: ["TV", "Spotify", "Rádio"], sound_mode: "MOVIE", sound_mode_list: ["Stereo", "MOVIE", "MUSIC"] });
add("input_boolean.party_off", "off", { friendly_name: "Párty mód", icon: "mdi:party-popper" });
add("light.obyvak", "on", { friendly_name: "Stojací lampa", icon: "vi:lamp-floor", supported_color_modes: ["color_temp"], color_mode: "color_temp", brightness: 102, color_temp_kelvin: 3000, min_color_temp_kelvin: 2200, max_color_temp_kelvin: 6500 });
add("climate.obyvak", "heat", { min_temp: 7, max_temp: 30, target_temp_step: 0.5, hvac_modes: ["heat", "auto", "off"], preset_modes: ["home", "eco", "away", "sleep"], friendly_name: "Obývák", temperature: 22.5, current_temperature: 21.4, hvac_action: "heating", preset_mode: "home" });
add("scene.kino", new Date(Date.now() - 240_000).toISOString(), { friendly_name: "Kino", icon: "mdi:movie-open" });
add("scene.vecer", new Date(Date.now() - 5_400_000).toISOString(), { friendly_name: "Večer", icon: "mdi:weather-night" });
add("scene.cteni", "unknown", { friendly_name: "Čtení", icon: "mdi:book-open-variant" });
add("script.odjezd", "on", { friendly_name: "Odjezd", icon: "mdi:home-export-outline" });
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };

// Vlastní barva vybrané položky (Vzhled → Barvy → Vybraná položka – pozadí / text): modrá.
const BLUE = { "--vi-color-selected": "#35c6ff", "--vi-color-on-selected": "#05222e" };
const mode = { type: "custom:vi-mode-card", entity: "input_boolean.party", dial_entity: "input_number.jas", slider_entity: "input_number.rychlost", subtitle: "Zahrada" };

// Oprava odchylek (kap. 3a, komentáře k návrhu 24): výchozí je všude bílé pozadí vybrané položky,
// jde změnit (Vzhled → Barvy → Vybraná položka) a vypnout (Pozadí vybrané položky) u všech položek –
// efekty Světla, Ztlumit a Časovač v Audiu, tlačítka režimů (Movie, Topí…).
const SEL = "var(--vi-color-selected, #fff)";
const ON_SEL = "var(--vi-color-on-selected, #14161c)";
const STATE_TXT = "color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8))";
const FIX = `
  .stp.mute.on, .stp.sleepb.on, .lt-effects button.on, .mode.active { background: ${SEL}; color: ${ON_SEL}; }
  .modes:not(.lt-seg) .mode-ind { background: ${SEL}; }
  .card.nohl .stp.mute.on, .card.nohl .stp.sleepb.on, .card.nohl .lt-effects button.on, .card.nohl .mode.active { background: transparent; color: ${STATE_TXT}; font-weight: 700; }
  .card.nohl .modes .mode-ind { display: none; }
`;

// Řady snímků: výchozí vzhled, vlastní barva (příklad nastavení uživatele), pozadí vybrané položky vypnuté.
const OFF = { buttons: { highlight: false } };
const light = { entity: "light.pasek", elements: { effects: true }, effect_style: "buttons" };
const audio = { entity: "media_player.receiver" };
const thermo = { entity: "climate.obyvak" };
const chips = { layout: "chips", rows: ["light.strop", "switch.tv", "lock.vchod", "sensor.teplota", "switch.zavlaha"] };
// Čipy Entity (komentář v1 „jak je to teď, ale v bílé“): A = rámeček a text bílé, ikona v barvě stavu;
// B = zapnutý čip s bílým pozadím (jako vybraná položka), ikona ztmavená barva stavu.
const CHIP_A = `.echip.on { border-color: var(--vi-color-selected, #fff); color: var(--vi-color-text, #f4f5f8); }
  .echip.on .eicon { color: ${STATE_TXT}; }`;
const CHIP_B = `.echip.on { background: ${SEL}; border-color: ${SEL}; color: ${ON_SEL}; }
  .echip.on .eicon { color: color-mix(in srgb, var(--_state) 42%, ${ON_SEL}); }`;
const cases: { id: string; label: string; type: string; cfg: Record<string, unknown>; vars?: Record<string, string>; w?: number; css?: string }[] = [
  // Návrh 25: rozdíly proti referenčním obrázkům (ted = dnes, po = úprava vložená jen v ukázce).
  { id: "n25-zare-ted", label: "Záře – teď", type: "vi-mode-card", cfg: mode },
  { id: "n25-zare-po", label: "Záře – po", type: "vi-mode-card", cfg: mode, css: ".card::before { background: radial-gradient(160% 115% at 0% 0%, color-mix(in srgb, var(--_state) 55%, transparent), transparent 68%); }" },
  { id: "n25-vyp-ted", label: "Vypnuto – teď", type: "vi-mode-card", cfg: { ...mode, entity: "input_boolean.party_off" } },
  { id: "n25-vyp-po", label: "Vypnuto – po", type: "vi-mode-card", cfg: { ...mode, entity: "input_boolean.party_off" }, css: ".card:not(.on) .preset.active .v { color: color-mix(in srgb, var(--vi-color-accent-2, #ff4fa3) 80%, var(--vi-color-on-selected, #14161c)); opacity: 1; }" },
  { id: "n25-pos-ted", label: "Posuvník – teď", type: "vi-mode-card", cfg: mode },
  { id: "n25-pos-po", label: "Posuvník – po", type: "vi-mode-card", cfg: mode, vars: { "--vi-slider-gradient": "linear-gradient(90deg, var(--vi-color-accent-1, #35c6ff), var(--vi-color-accent-2, #ff4fa3) 60%, var(--vi-color-accent-3, #ffb43a))" } },
  { id: "n25-radky-ted", label: "Řádky předvoleb Světla – teď", type: "vi-light-card", cfg: { entity: "light.obyvak" } },
  { id: "n25-radky-po", label: "Řádky předvoleb Světla – po", type: "vi-light-card", cfg: { entity: "light.obyvak" }, css: ".preset { min-height: 34px; padding-top: 4px; padding-bottom: 4px; font-size: 15px; }" },
  { id: "c-a", label: "Čipy – varianta A", type: "vi-entities-card", cfg: chips, css: CHIP_A },
  { id: "c-b", label: "Čipy – varianta B", type: "vi-entities-card", cfg: chips, css: CHIP_B },
  { id: "c-b-own", label: "Čipy – varianta B, vlastní barva (příklad)", type: "vi-entities-card", cfg: chips, css: CHIP_B, vars: BLUE },
  { id: "dna-rezim", label: "Režim – vzor Vi", type: "vi-mode-card", cfg: mode },
  { id: "dna-sceny", label: "Scény – po opravě (komenty 323, 324)", type: "vi-scenes-card", cfg: { name: "Obývák", scenes: ["scene.kino", "scene.vecer", "scene.cteni", "script.odjezd"] } },
  { id: "o1-entity", label: "Entity – čipy", type: "vi-entities-card", cfg: { layout: "chips", rows: ["light.strop", "switch.tv", "lock.vchod", "sensor.teplota", "switch.zavlaha"] } },
  { id: "s-def", label: "Světlo – výchozí", type: "vi-light-card", cfg: light },
  { id: "s-own", label: "Světlo – vlastní barva (příklad)", type: "vi-light-card", cfg: light, vars: BLUE },
  { id: "s-off", label: "Světlo – pozadí vypnuté", type: "vi-light-card", cfg: { ...light, ...OFF } },
  { id: "a-def", label: "Audio – výchozí", type: "vi-media-card", cfg: audio },
  { id: "a-own", label: "Audio – vlastní barva (příklad)", type: "vi-media-card", cfg: audio, vars: BLUE },
  { id: "a-off", label: "Audio – pozadí vypnuté", type: "vi-media-card", cfg: { ...audio, ...OFF } },
  { id: "t-def", label: "Termostat – výchozí", type: "vi-thermostat-card", cfg: thermo },
  { id: "t-own", label: "Termostat – vlastní barva (příklad)", type: "vi-thermostat-card", cfg: thermo, vars: BLUE },
  { id: "t-off", label: "Termostat – pozadí vypnuté", type: "vi-thermostat-card", cfg: { ...thermo, ...OFF } },
  { id: "r-off", label: "Režim – pozadí vypnuté", type: "vi-mode-card", cfg: { ...mode, ...OFF } },
];

const grid = document.getElementById("grid")!;
const sheet = new CSSStyleSheet();
sheet.replaceSync(FIX);
for (const k of cases) {
  const box = document.createElement("div");
  box.className = "item";
  box.id = k.id;
  box.style.width = `${k.w ?? 380}px`;
  box.textContent = k.label;
  const c = document.createElement(k.type) as Card;
  c.hass = hass;
  c.setConfig(k.cfg.type ? k.cfg : { type: `custom:${k.type}`, ...k.cfg });
  for (const [n, v] of Object.entries(k.vars ?? {})) c.style.setProperty(n, v);
  box.appendChild(c);
  grid.appendChild(box);
  if (k.css)
    void (async () => {
      await (c as unknown as { updateComplete?: Promise<unknown> }).updateComplete;
      const own = new CSSStyleSheet();
      own.replaceSync(k.css!);
      if (c.shadowRoot) c.shadowRoot.adoptedStyleSheets = [...c.shadowRoot.adoptedStyleSheets, own];
    })();
  else if (po && !k.id.startsWith("dna"))
    void (async () => {
      await (c as unknown as { updateComplete?: Promise<unknown> }).updateComplete;
      if (c.shadowRoot) c.shadowRoot.adoptedStyleSheets = [...c.shadowRoot.adoptedStyleSheets, sheet];
    })();
}
(window as unknown as { __ready: boolean }).__ready = true;
