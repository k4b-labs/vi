// Ukázka a snímky karty Audio (?w=280|380|640): receiver se zdroji a zvukovými režimy, reproduktor
// s přehráváním, zóny, mnoho zdrojů („Další“), zjednodušená, minimalistická, Přehrávač, vypnuto.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
// Funkce: pauza, posun, hlasitost, ztlumení, předchozí, další, zap/vyp, krok hlasitosti, zdroj, přehrát, náhodně, zvukový režim, opakovat.
const ALL = 1 | 2 | 4 | 8 | 16 | 32 | 128 | 256 | 1024 | 2048 | 16384 | 32768 | 65536 | 262144;
const now = new Date().toISOString();
add("media_player.receiver", "playing", { friendly_name: "Receiver Obývák", supported_features: ALL, volume_level: 0.48, is_volume_muted: false, source: "TV", source_list: ["TV", "Spotify", "Rádio", "Blu-ray", "Phono"], sound_mode: "MOVIE", sound_mode_list: ["Stereo", "MOVIE", "MUSIC", "GAME", "Direct"] });
add("media_player.zona2", "playing", { friendly_name: "Zóna 2", supported_features: ALL, volume_level: 0.3, source: "Rádio", source_list: ["TV", "Rádio"] });
add("media_player.sonos", "playing", { friendly_name: "Sonos Kuchyň", supported_features: ALL & ~65536, volume_level: 0.35, source: "Spotify", source_list: ["Spotify", "Rádio Wave", "Playlist Ráno"], media_title: "Midnight City", media_artist: "M83", media_album_name: "Hurry Up, We're Dreaming", media_duration: 243, media_position: 92, media_position_updated_at: now, shuffle: false, repeat: "off" });
add("media_player.mnoho", "on", { friendly_name: "AV receiver", supported_features: ALL, volume_level: 0.62, source: "HDMI 4", source_list: ["TV", "SAT/CBL", "Blu-ray", "GAME", "MEDIA PLAYER", "HDMI 4", "NET RADIO", "Bluetooth", "PHONO", "TUNER"], sound_mode: "STEREO", sound_mode_list: ["STEREO", "DOLBY_SURROUND", "AURO3D", "MULTI_CH_IN", "DIRECT"] });
add("media_player.krok", "on", { friendly_name: "Starý receiver", supported_features: 8 | 1024 | 128 | 256, is_volume_muted: true });
add("media_player.vypnuto", "off", { friendly_name: "Receiver Obývák", supported_features: ALL, volume_level: 0.42, source_list: ["TV", "Spotify"] });

// Ekvalizér: pásma (number), předvolby zvuku (select), loudness; mikrofon; skupina; televize.
for (const [id, v, n] of [["number.basy", 3, "Basy"], ["number.stredy", 0, "Středy"], ["number.vysky", 1, "Výšky"], ["number.sub", -2, "Sub"]] as [string, number, string][])
  add(id, String(v), { friendly_name: n, min: -10, max: 10, step: 1 });
for (const [i, f] of ["31", "63", "125", "250", "500", "1k", "2k", "4k", "8k", "16k"].entries()) add(`number.eq_${f}`, String([4, 3, 2, 0, -1, 0, 1, 2, 1, 0][i]), { friendly_name: f, min: -12, max: 12, step: 1 });
add("select.zvuk", "Film", { options: ["Plochý", "Film", "Hudba", "Hlas", "Noc"], friendly_name: "Předvolba zvuku" });
add("switch.loudness", "off", { friendly_name: "Loudness" });
add("sensor.mikrofon", "-18", { unit_of_measurement: "dB", friendly_name: "Mikrofon" });
add("media_player.sonos_obyvak", "playing", { friendly_name: "Sonos Obývák", supported_features: 524288 | 4, volume_level: 0.35 });
states["media_player.sonos"].attributes.supported_features = (ALL & ~65536) | 524288;
// Procházení a hledání (parts/playback.ts): přehrávač umí browse_media, play_media a search_media.
states["media_player.sonos"].attributes.supported_features = (ALL & ~65536) | 524288 | 512 | 131072 | 4194304;
states["media_player.sonos"].attributes.group_members = ["media_player.sonos", "media_player.sonos_obyvak"];
add("media_player.tv", "on", { friendly_name: "Televize", supported_features: ALL & ~65536, volume_level: 0.22, source: "Filmy", source_list: ["Filmy", "YouTube", "HDMI 1"] });
add("remote.tv", "on", { friendly_name: "Ovladač TV" });
// Zámek TV a časovač (parts/tv-guard.ts): stav posílá integrace Vi; tady vymyšlený pro každou TV.
add("media_player.tv_deti", "off", { friendly_name: "TV Filip", supported_features: ALL & ~65536, device_class: "tv" });
add("media_player.tv_cizi", "off", { friendly_name: "TV Adéla", supported_features: ALL & ~65536, device_class: "tv" });
const guard: Record<string, Record<string, unknown>> = {
  "media_player.tv": { locked: false, end: Date.now() + 83 * 60000 + 17000, minutes: 90, can_edit: true, can_timer: true, protected: true },
  "media_player.tv_deti": { locked: true, end: 0, minutes: 0, can_edit: true, can_timer: true, protected: true },
  "media_player.tv_cizi": { locked: true, end: 0, minutes: 0, can_edit: false, can_timer: false, protected: true },
};

const hass = {
  language: new URLSearchParams(location.search).get("lang") ?? "cs",
  states,
  themes: { darkMode: true },
  callService: async () => undefined,
  connection: {
    subscribeMessage: async (cb: (m: Record<string, unknown>) => void, m: { type: string; entity_id?: string }) => {
      if (m.type === "vi/tv/subscribe") cb({ ...(guard[m.entity_id ?? ""] ?? {}), now: Date.now() });
      return async () => undefined;
    },
  },
  // Music Assistant (návrh 34, body 4 a 5): fronta a přesun přehrávání.
  services: { music_assistant: { get_queue: {}, transfer_queue: {} } },
  entities: { "media_player.sonos": { platform: "music_assistant" }, "media_player.sonos_obyvak": { platform: "music_assistant" } },
  callWS: async (m: { type: string; target?: { entity_id?: string }; media_content_id?: string; service?: string }) =>
    m.type === "media_player/browse_media"
      ? m.media_content_id === "radio"
        ? { title: "Rádia", media_content_id: "radio", media_content_type: "directory", can_expand: true, children: ["Radiožurnál", "Wave", "Jazz", "Vltava", "Rock Rádio"].map((t) => ({ title: t, media_content_id: `radio/${t}`, media_content_type: "music", media_class: "channel", can_play: true })) }
        : { title: "Média", media_content_id: "", media_content_type: "", can_expand: true, children: [
            { title: "Rádia", media_content_id: "radio", media_content_type: "directory", media_class: "directory", can_expand: true },
            { title: "Playlisty", media_content_id: "pl", media_content_type: "directory", media_class: "directory", can_expand: true },
            { title: "Ráno", media_content_id: "pl/rano", media_content_type: "playlist", media_class: "playlist", can_play: true, can_expand: true },
            { title: "Podcasty", media_content_id: "pod", media_content_type: "directory", media_class: "podcast", can_expand: true },
          ] }
      : m.service === "search_media"
        ? { response: { "media_player.sonos": { result: [{ title: "Midnight City", media_content_id: "t1", media_content_type: "music", media_class: "track", can_play: true }] } } }
        : m.type === "call_service" ? { response: { [m.target?.entity_id ?? ""]: { next_item: { name: "Daft Punk - Get Lucky", media_item: { name: "Get Lucky", artists: [{ name: "Daft Punk" }] } } } } } : {},
};

const cases: [string, Record<string, unknown>][] = [
  ["Receiver – zdroje a zvukové režimy, max 70 %", { entity: "media_player.receiver", volume: { max: 70 } }],
  ["Reproduktor – přehrávání a průběh skladby", { entity: "media_player.sonos", second: "progress" }],
  ["Receiver se Zónou 2", { entity: "media_player.receiver", zones: [{ entity: "media_player.zona2" }], presets: false, sound_modes: { show: false } }],
  ["Mnoho zdrojů a technické názvy režimů", { entity: "media_player.mnoho", sources: { names: { "SAT/CBL": "Satelit" } } }],
  ["Návrh 33: zdroje jako kolotoč", { entity: "media_player.mnoho", presets_layout: "wheel", sound_modes: { show: false } }],
  ["Návrh 33: zdroje za sebou, svislý posuvník", { entity: "media_player.receiver", presets_layout: "inline", dial_type: "slider", vertical: { dial_slider: true }, sound_modes: { show: false } }],
  ["Jen hlasitost o krok (bez nastavení hlasitosti)", { entity: "media_player.krok" }],
  ["Knoflík Hliník a stupnice Hi-Fi s čísly, 270°", { entity: "media_player.receiver", presets: false, sound_modes: { show: false }, style: { "disc-style": "alu", "dial-scale": "hifi", "dial-arc": "270" } }],
  ["Stupnice Paprsky v pásmech barev", { entity: "media_player.receiver", presets: false, sound_modes: { show: false }, style: { "disc-style": "alu", "dial-scale": "rays", "dial-fill": "bands" } }],
  ["Oblouk v pásmech barev", { entity: "media_player.receiver", presets: false, sound_modes: { show: false }, style: { "dial-fill": "bands" } }],
  ["Ekvalizér na kartě (předvolby a pásma)", { entity: "media_player.receiver", presets: false, sound_modes: { show: false }, eq: { display: "card", preset_entity: "select.zvuk", bands: [{ entity: "number.basy" }, { entity: "number.stredy" }, { entity: "number.vysky" }, { entity: "number.sub" }], loudness_entity: "switch.loudness" } }],
  ["Ekvalizér 10 pásem (okno: layout eq)", { entity: "media_player.receiver", layout: "eq", eq: { bands: ["31", "63", "125", "250", "500", "1k", "2k", "4k", "8k", "16k"].map((f) => ({ entity: `number.eq_${f}`, name: f })) } }],
  ["Tlačítko EQ a časovač, předvolby hlasitosti", { entity: "media_player.receiver", presets: false, sound_modes: { show: false }, sleep: true, eq: { display: "list", preset_entity: "select.zvuk" }, volume: { presets: [{ name: "Noc", value: 20 }, { name: "Film", value: 48 }] } }],
  ["Vizualizace: sloupce podle mikrofonu, skupina", { entity: "media_player.sonos", viz: { kind: "bars", entity: "sensor.mikrofon" }, group: { show: true, volumes: true }, playback: { queue: true, move: true }, presets: false }],
  ["Vizualizace: vlna a kruh", { entity: "media_player.sonos", viz: { kind: "ring" }, presets: false, playback: { show: "never" } }],
  ["Obrázek zařízení", { entity: "media_player.receiver", device_image: "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 100"><rect x="10" y="20" width="220" height="64" rx="6" fill="#2a2e34"/><rect x="80" y="40" width="70" height="16" rx="3" fill="#0a1f2b"/><circle cx="195" cy="52" r="16" fill="#c9ccd1"/></svg>'), presets: false, sound_modes: { show: false } }],
  ["Televize: obraz a šipky", { entity: "media_player.tv", tv: { remote: "remote.tv" }, presets: false }],
  ["Přehrávač s kruhovým ovladačem (Hliník, Hi-Fi) a EQ", { entity: "media_player.sonos", layout: "player", player: { volume: "dial" }, style: { "disc-style": "alu", "dial-scale": "hifi", "dial-arc": "270" }, eq: { preset_entity: "select.zvuk", bands: [{ entity: "number.basy" }, { entity: "number.vysky" }] } }],
  ["Zjednodušená", { entity: "media_player.receiver", layout: "compact" }],
  ["Minimalistická", { entity: "media_player.receiver", layout: "minimal" }],
  ["Přehrávač, obal vlevo", { entity: "media_player.sonos", layout: "player" }],
  ["Přehrávač, obal nahoře", { entity: "media_player.sonos", layout: "player", player: { cover: "top" } }],
  ["Vypnuto", { entity: "media_player.vypnuto" }],
  ["Televize: touchpad (zamčený), tlačítka a aplikace", { entity: "media_player.tv", tv: { remote: "remote.tv", control: "pad", buttons: ["back", "home", "menu", "vol_down", "mute", "vol_up"], apps: [{ name: "Netflix", icon: "mdi:netflix", activity: "com.netflix.ninja" }, { name: "YouTube", icon: "mdi:youtube", source: "YouTube" }, { name: "Filmy", icon: "mdi:filmstrip", source: "Filmy" }] }, presets: false, elements: { dial: false } }],
  ["Zámek TV a časovač: odemčeno, odpočet běží", { entity: "media_player.tv", tv: { remote: "remote.tv", guard: { lock: true, timer: true } }, presets: false, elements: { dial: false } }],
  ["Zámek TV: zamčeno (smí měnit)", { entity: "media_player.tv_deti", tv: { guard: { lock: true, timer: true } }, presets: false, elements: { dial: false } }],
  ["Zámek TV: zamčeno, jen ke čtení (ostatní uživatelé)", { entity: "media_player.tv_cizi", tv: { guard: { lock: true, timer: true } }, presets: false, elements: { dial: false } }],
  ["Více přehrávačů (TV + Sonos): ukáže ten, který hraje; oblíbené a Procházet", { entity: "media_player.tv", players: [{ entity: "media_player.sonos", name: "Sonos" }, { entity: "media_player.receiver", name: "Receiver" }], tv: { remote: "remote.tv" }, presets: false, favorites: [{ name: "Radiožurnál", icon: "mdi:radio", media_content_id: "radio/Radiožurnál", media_content_type: "music" }, { name: "Ráno", icon: "mdi:playlist-music", media_content_id: "pl/rano", media_content_type: "playlist" }, { name: "Večer", script: "script.vecer" }], browse: { show: true } }],
  ["Okno Procházet a Hledat (layout browse)", { entity: "media_player.sonos", layout: "browse" }],
  ["Přehrávač bez obalu: záložní obrázek", { entity: "media_player.receiver", layout: "player", playback: { show: "always", fallback: "/demo/foto/Zahrada/2026-05-02 jaro.jpg" } }],
  ["Televize: šipky a vlastní tlačítka", { entity: "media_player.tv", tv: { remote: "remote.tv", buttons: ["back", "home", "play_pause", { command: "KEY_SOURCE", name: "Vstup", icon: "mdi:import" }] }, presets: false }],
];
const grid = document.getElementById("grid")!;
for (const [name, cfg] of cases) {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${cfg.layout === "minimal" ? Number(q.get("minw") ?? Math.min(w, 180)) : w}px`;
  box.textContent = name;
  const c = document.createElement("vi-media-card") as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-media-card", ...cfg });
  box.appendChild(c);
  grid.appendChild(box);
}
