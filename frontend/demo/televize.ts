// Ukázka a snímky karty Televize (?w=280|380|640, ?editor=1): Kodi, YouTube, aplikace, HDMI, zámek, podoby, vypnuto.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };
const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const en = q.get("lang") === "en";
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const entities: Record<string, unknown> = {};
const devices: Record<string, unknown> = {};
const TVF = 8 | 16 | 32 | 128 | 256 | 1024 | 16384 | 1;
const now = new Date().toISOString();
const pic = "/demo/foto/Zahrada/2026-05-02 jaro.jpg";
const add = (id: string, platform: string, room: string, state: string, attributes: Record<string, unknown> = {}, device = `${room}_${platform}`) => {
  states[id] = { entity_id: id, state, attributes };
  entities[id] = { entity_id: id, platform, device_id: device };
  devices[device] = { id: device, area_id: room };
};
/** Televize s ovladačem, Kodi a YouTube v jedné místnosti. */
const room = (r: string, name: string, tv: string, app: string, kodi: [string, object?] = ["off"], yt: [string, object?] = ["off"], extra: object = {}) => {
  add(`media_player.tv_${r}`, "androidtv_remote", r, tv, { friendly_name: name, device_class: "tv", supported_features: TVF, app_id: app, app_name: app, volume_level: 0.2, ...extra });
  add(`remote.tv_${r}`, "androidtv_remote", r, tv, { friendly_name: name, current_activity: app });
  add(`media_player.kodi_${r}`, "kodi", r, kodi[0], { friendly_name: `Kodi ${name}`, supported_features: TVF | 2 | 4, volume_level: 1, ...kodi[1] });
  add(`media_player.yt_${r}`, "youtube_on_tv", r, yt[0], { friendly_name: `YouTube ${name}`, device_class: "tv", supported_features: TVF | 2, ...yt[1] });
};
const film = { media_title: en ? "Mountain stories" : "Příběhy z hor", media_artist: en ? "Nature HD" : "Příroda HD", media_duration: 5400, media_position: 1980, media_position_updated_at: now, entity_picture: pic };
room("obyvak", en ? "Living room TV" : "TV Obývací pokoj", "on", "org.xbmc.kodi", ["playing", film]);
room("loznice", en ? "Bedroom TV" : "TV Ložnice", "on", "com.google.android.youtube.tv", ["paused", film], ["playing", { media_title: en ? "Planting an apple tree" : "Jak zasadit jabloň", media_artist: en ? "Garden" : "Zahrada", media_duration: 760, media_position: 300, media_position_updated_at: now, entity_picture: pic }]);
room("deti", en ? "Kids' TV" : "TV Děti", "on", "com.netflix.ninja");
room("hra", en ? "Playroom TV" : "TV Herna", "on", "org.droidtv.playtv");
room("vyp", en ? "Guest TV" : "TV Pokoj pro hosty", "off", "");
add("media_player.lg", "webostv", "lg", "on", { friendly_name: "LG TV", device_class: "tv", supported_features: TVF | 4 | 2048, volume_level: 0.3, source: "HDMI 1", source_list: ["HDMI 1", "HDMI 2", "Netflix"] });

const guide = {
  available: true, kodi: true,
  groups: [],
  channels: [],
};
const hass = {
  language: q.get("lang") ?? "cs",
  states, entities, devices,
  areas: Object.fromEntries([["obyvak", en ? "Living room" : "Obývací pokoj"], ["loznice", en ? "Bedroom" : "Ložnice"], ["deti", en ? "Kids' room" : "Dětský pokoj"], ["hra", en ? "Playroom" : "Herna"], ["vyp", en ? "Guest room" : "Pokoj pro hosty"], ["lg", en ? "Kitchen" : "Kuchyň"]].map(([area_id, name]) => [area_id, { area_id, name }])),
  themes: { darkMode: true },
  user: { is_admin: true },
  callService: async () => undefined,
  callWS: async (m: { type: string }) => (m.type === "vi/kodi/channels" ? guide : {}),
  connection: {
    subscribeMessage: async (cb: (m: Record<string, unknown>) => void, m: { type: string }) => {
      if (m.type === "vi/tv/subscribe") cb({ locked: false, end: Date.now() + 25 * 60000, minutes: 30, can_edit: true, can_timer: true, protected: true, now: Date.now() });
      return async () => undefined;
    },
  },
};
const cases: [string, Record<string, unknown>][] = [
  ["Kodi: pořad, touchpad a kanály", { entity: "media_player.tv_obyvak", tv: { control: "pad", buttons: ["back", "home", "info", "ch_down", "ch_up"] }, channels: { show: true } }],
  ["YouTube (Kodi pozastavené na pozadí)", { entity: "media_player.tv_loznice" }],
  ["Aplikace, zámek a časovač", { entity: "media_player.tv_deti", tv: { control: "pad", guard: { lock: true, timer: true }, apps: [{ name: "Kodi", activity: "org.xbmc.kodi" }, { name: "YouTube", activity: "com.google.android.youtube.tv" }, { name: "Stremio", activity: "com.stremio.one" }, { name: "Netflix", activity: "com.netflix.ninja" }, { name: "Disney+", activity: "com.disney.disneyplus" }] } }],
  ["Aplikace s názvem", { entity: "media_player.tv_deti", tv: { apps_view: "names", apps: [{ name: "Kodi", activity: "org.xbmc.kodi" }, { name: "YouTube", activity: "com.google.android.youtube.tv" }, { name: "Stremio", activity: "com.stremio.one" }, { name: "Netflix", activity: "com.netflix.ninja" }, { name: "Disney+", activity: "com.disney.disneyplus" }] } }],
  ["HDMI (herní konzole), obrazovka první", { entity: "media_player.tv_hra", order: ["playback", "volume", "tv"] }],
  ["LG bez entity ovladače: zdroje a HDMI", { entity: "media_player.lg" }],
  ["Obal nahoře, bez ovladače", { entity: "media_player.tv_obyvak", player: { cover: "top" }, elements: { tv: false } }],
  ["Vypnutá", { entity: "media_player.tv_vyp" }],
  ["Kruhový ovladač hlasitosti", { entity: "media_player.lg", elements: { dial: true, tv: false }, sources: { show: false } }],
  ["Zjednodušená", { entity: "media_player.tv_obyvak", layout: "compact" }],
  ["Minimalistická", { entity: "media_player.tv_loznice", layout: "minimal" }],
];
const grid = document.getElementById("grid")!;
for (const [name, cfg] of cases) {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${cfg.layout === "minimal" ? Number(q.get("minw") ?? Math.min(w, 180)) : w}px`;
  box.textContent = name;
  const c = document.createElement("vi-tv-card") as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-tv-card", ...cfg });
  box.appendChild(c);
  grid.appendChild(box);
}
if (q.get("editor") === "1") {
  const ed = document.createElement("vi-tv-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-tv-card", ...cases[0][1] });
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  box.appendChild(ed);
  grid.prepend(box);
}
