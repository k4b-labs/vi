// Sdílený díl: ovladač televize (karta Média). Šipky s OK, nebo dotyková plocha (touchpad), řada tlačítek
// a aplikace. 14. 12. 2026: touchpad z universal-remote-card posílá příkazy, i když se jen roluje stránkou.
// Proto má plocha dva stavy: zamčená (stránka se přes ni roluje, nic se neposílá, ťuknutí ji odemkne)
// a odemčená (tahy posílají šipky, ťuknutí OK; po chvíli bez dotyku se zase zamkne). Dotyk, který začne
// během rolování stránky, se nepočítá (stejné hlídání jako u posuvníků, parts/slider.ts).
// Části pro vlastní CSS: tv-remote, tv-pad, tv-buttons, tv-apps.
import { css, html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { pageScrolledWithin, SCROLL_QUIET_MS, TOUCH_SLOP } from "./slider";
import { tv } from "../tokens/tokens";

export type TvKey =
  | "up" | "down" | "left" | "right" | "select" | "back" | "home" | "menu" | "info"
  | "play_pause" | "play" | "pause" | "rewind" | "fast_forward" | "prev" | "next"
  | "vol_up" | "vol_down" | "mute" | "ch_up" | "ch_down" | "power";

export const TV_KEYS: TvKey[] = ["back", "home", "menu", "info", "play_pause", "play", "pause", "rewind", "fast_forward", "prev", "next", "vol_down", "mute", "vol_up", "ch_up", "ch_down", "power", "up", "down", "left", "right", "select"];

export const TV_KEY_ICONS: Record<TvKey, string> = {
  up: "mdi:chevron-up",
  down: "mdi:chevron-down",
  left: "mdi:chevron-left",
  right: "mdi:chevron-right",
  select: "mdi:circle-small",
  back: "mdi:arrow-u-left-top",
  home: "mdi:home-outline",
  menu: "mdi:menu",
  info: "mdi:information-outline",
  play_pause: "mdi:play-pause",
  play: "mdi:play",
  pause: "mdi:pause",
  rewind: "mdi:rewind",
  fast_forward: "mdi:fast-forward",
  prev: "mdi:skip-previous",
  next: "mdi:skip-next",
  vol_up: "mdi:volume-plus",
  vol_down: "mdi:volume-minus",
  mute: "mdi:volume-off",
  ch_up: "mdi:chevron-double-up",
  ch_down: "mdi:chevron-double-down",
  power: "mdi:power",
};

export type TvPlatform = "generic" | "androidtv_remote" | "androidtv" | "samsungtv" | "webostv" | "apple_tv" | "roku" | "philips_js";
export const TV_PLATFORMS: TvPlatform[] = ["generic", "androidtv_remote", "androidtv", "samsungtv", "webostv", "apple_tv", "roku", "philips_js"];

/**
 * Názvy příkazů podle integrace (dokumentace HA, průzkum docs/vyzkum/prehravac.md). Chybějící klíč =
 * klíč pošle karta pod vlastním názvem; hlasitost a ztlumení jdou přes media_player, když je přehrávač zadaný.
 * Philips a Roku nejsou v dokumentaci HA vypsané celé (ověřit na skutečné TV), přepsat jde vždy přes tv.commands.
 */
const COMMANDS: Record<Exclude<TvPlatform, "generic">, Partial<Record<TvKey, string>>> = {
  androidtv_remote: {
    up: "DPAD_UP", down: "DPAD_DOWN", left: "DPAD_LEFT", right: "DPAD_RIGHT", select: "DPAD_CENTER", back: "BACK", home: "HOME", menu: "MENU", info: "INFO",
    play_pause: "MEDIA_PLAY_PAUSE", play: "MEDIA_PLAY", pause: "MEDIA_PAUSE", rewind: "MEDIA_REWIND", fast_forward: "MEDIA_FAST_FORWARD", prev: "MEDIA_PREVIOUS", next: "MEDIA_NEXT",
    vol_up: "VOLUME_UP", vol_down: "VOLUME_DOWN", mute: "VOLUME_MUTE", ch_up: "CHANNEL_UP", ch_down: "CHANNEL_DOWN", power: "POWER",
  },
  androidtv: { up: "UP", down: "DOWN", left: "LEFT", right: "RIGHT", select: "CENTER", back: "BACK", home: "HOME", menu: "MENU", power: "POWER" },
  samsungtv: {
    up: "KEY_UP", down: "KEY_DOWN", left: "KEY_LEFT", right: "KEY_RIGHT", select: "KEY_ENTER", back: "KEY_RETURN", home: "KEY_HOME", menu: "KEY_MENU", info: "KEY_INFO",
    play_pause: "KEY_PLAY", play: "KEY_PLAY", pause: "KEY_PAUSE", rewind: "KEY_REWIND", fast_forward: "KEY_FF", vol_up: "KEY_VOLUP", vol_down: "KEY_VOLDOWN", mute: "KEY_MUTE", ch_up: "KEY_CHUP", ch_down: "KEY_CHDOWN", power: "KEY_POWER",
  },
  webostv: {
    up: "UP", down: "DOWN", left: "LEFT", right: "RIGHT", select: "ENTER", back: "BACK", home: "HOME", menu: "MENU", info: "INFO",
    play_pause: "PLAY", play: "PLAY", pause: "PAUSE", rewind: "REWIND", fast_forward: "FASTFORWARD", vol_up: "VOLUMEUP", vol_down: "VOLUMEDOWN", mute: "MUTE", ch_up: "CHANNELUP", ch_down: "CHANNELDOWN", power: "POWER",
  },
  apple_tv: {
    up: "up", down: "down", left: "left", right: "right", select: "select", back: "menu", home: "home", menu: "top_menu",
    play_pause: "play_pause", play: "play", pause: "pause", rewind: "skip_backward", fast_forward: "skip_forward", prev: "previous", next: "next", vol_up: "volume_up", vol_down: "volume_down",
  },
  roku: {
    up: "up", down: "down", left: "left", right: "right", select: "select", back: "back", home: "home", info: "info",
    play_pause: "play", rewind: "reverse", fast_forward: "forward", vol_up: "volume_up", vol_down: "volume_down", mute: "volume_mute", ch_up: "channel_up", ch_down: "channel_down", power: "power",
  },
  philips_js: {
    up: "CursorUp", down: "CursorDown", left: "CursorLeft", right: "CursorRight", select: "Confirm", back: "Back", home: "Home", menu: "Options", info: "Info",
    play_pause: "PlayPause", play: "Play", pause: "Pause", rewind: "Rewind", fast_forward: "FastForward", vol_up: "VolumeUp", vol_down: "VolumeDown", mute: "Mute", ch_up: "ChannelStepUp", ch_down: "ChannelStepDown", power: "Standby",
  },
};

/** Integrace ovladače nebo přehrávače (registr entit HA); neznámá = obecné názvy (up, select…). */
export function tvPlatform(hass: HomeAssistant | undefined, remote?: string, media?: string, forced?: TvPlatform | "auto"): TvPlatform {
  if (forced && forced !== "auto") return forced;
  for (const id of [remote, media]) {
    const p = id ? (hass?.entities?.[id] as { platform?: string } | undefined)?.platform : undefined;
    if (p && (TV_PLATFORMS as string[]).includes(p)) return p as TvPlatform;
  }
  return "generic";
}

export interface TvCall {
  domain: string;
  service: string;
  data: Record<string, unknown>;
}

/** Jak poslat klávesu: přepis z YAML (tv.commands) > hlasitost přes přehrávač > příkaz podle integrace. */
export function tvKeyCall(key: TvKey, o: { platform: TvPlatform; remote?: string; media?: string; commands?: Record<string, string>; muted?: boolean }): TvCall | undefined {
  const own = o.commands?.[key];
  if (own && o.remote) return { domain: "remote", service: "send_command", data: { entity_id: o.remote, command: own } };
  if (o.media && !own) {
    if (key === "vol_up" || key === "vol_down") return { domain: "media_player", service: key === "vol_up" ? "volume_up" : "volume_down", data: { entity_id: o.media } };
    // Samostatné Přehrát a Pauza: přes přehrávač spolehlivě u každé integrace.
    if (key === "play" || key === "pause") return { domain: "media_player", service: key === "play" ? "media_play" : "media_pause", data: { entity_id: o.media } };
    if (key === "mute") return { domain: "media_player", service: "volume_mute", data: { entity_id: o.media, is_volume_muted: !o.muted } };
  }
  const name = own ?? (o.platform === "generic" ? key : COMMANDS[o.platform][key] ?? key);
  if (o.platform === "webostv" && o.media) return { domain: "webostv", service: "button", data: { entity_id: o.media, button: name } };
  if (o.platform === "androidtv" && o.media) return { domain: "androidtv", service: "adb_command", data: { entity_id: o.media, command: name } };
  if (!o.remote) return undefined;
  return { domain: "remote", service: "send_command", data: { entity_id: o.remote, command: name } };
}

/** Kodi na obrazovce: klávesa přímo do Kodi (JSON-RPC přes službu kodi.call_method). */
const KODI_KEYS: Partial<Record<TvKey, [method: string, action?: string]>> = {
  up: ["Input.Up"], down: ["Input.Down"], left: ["Input.Left"], right: ["Input.Right"], select: ["Input.Select"], back: ["Input.Back"], menu: ["Input.ContextMenu"],
  play_pause: ["Input.ExecuteAction", "playpause"], play: ["Input.ExecuteAction", "play"], pause: ["Input.ExecuteAction", "pause"],
  rewind: ["Input.ExecuteAction", "rewind"], fast_forward: ["Input.ExecuteAction", "fastforward"], prev: ["Input.ExecuteAction", "skipprevious"], next: ["Input.ExecuteAction", "skipnext"],
  ch_up: ["Input.ExecuteAction", "channelup"], ch_down: ["Input.ExecuteAction", "channeldown"],
};

/**
 * Televize s Android TV předá Kodi jen některé klávesy: Zpět OSD menu otevře, ale už nezavře, a Informace nedělá nic
 * (koment O334). Domů, hlasitost a vypínač dál patří televizi (undefined). Informace při přehrávání otevře a dalším
 * stiskem zavře OSD menu; v nabídkách Kodi ukáže informace o vybrané položce.
 */
export function kodiKeyCall(key: TvKey, kodi: string, playing: boolean): TvCall | undefined {
  const k = key === "info" ? ([playing ? "Input.ShowOSD" : "Input.Info"] as [string, string?]) : KODI_KEYS[key];
  return k && { domain: "kodi", service: "call_method", data: { entity_id: kodi, method: k[0], ...(k[1] ? { action: k[1] } : {}) } };
}

/** Tah po ploše: směr, když prst ujel aspoň `step` px převážně jedním směrem (jinak nic). */
export function padStep(dx: number, dy: number, step: number): "up" | "down" | "left" | "right" | undefined {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (Math.max(ax, ay) < step) return undefined;
  if (ax >= ay * 1.2) return dx > 0 ? "right" : "left";
  if (ay >= ax * 1.2) return dy > 0 ? "down" : "up";
  return undefined;
}

/** Délka tahu na jeden krok (px) a podržení = Zpět (ms); po kolika ms bez dotyku se plocha zamkne. */
export const PAD_STEP_PX = 36;
export const PAD_HOLD_MS = 600;
export const PAD_IDLE_MS = 10000;

interface PadGesture {
  id: number;
  x: number;
  y: number;
  x0: number;
  y0: number;
  t: number;
  moved: boolean;
}

/**
 * Stav a obsluha dotykové plochy jedné karty. `lock`: "tap" = zamčená, ťuknutí odemkne (výchozí);
 * "always" = vždy odemčená (jako universal-remote-card; rolovat se pak přes plochu nedá).
 */
export class TvPad {
  active = false;
  private g?: PadGesture;
  private timer?: ReturnType<typeof setTimeout>;
  constructor(
    private readonly update: () => void,
    private readonly send: (k: TvKey) => void,
  ) {}

  isOn(lock: "tap" | "always"): boolean {
    return lock === "always" || this.active;
  }

  private wake(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.active = false;
      this.update();
    }, PAD_IDLE_MS);
  }

  lock(): void {
    if (this.timer) clearTimeout(this.timer);
    this.active = false;
  }

  handlers(lock: "tap" | "always") {
    const on = (e: PointerEvent) => e.pointerType === "mouse" || this.isOn(lock);
    return {
      down: (e: PointerEvent) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        // Stránka se ještě roluje: tento dotyk ji jen zastavuje.
        if (e.pointerType !== "mouse" && pageScrolledWithin(SCROLL_QUIET_MS)) return;
        this.g = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: Date.now(), moved: false };
        if (on(e)) {
          try {
            (e.currentTarget as Element).setPointerCapture(e.pointerId);
          } catch {
            /* bez zachycení to jde také */
          }
        }
      },
      move: (e: PointerEvent) => {
        const g = this.g;
        if (!g || g.id !== e.pointerId) return;
        if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) >= TOUCH_SLOP) g.moved = true;
        if (!on(e)) {
          // Zamčená plocha: tah je rolování stránky, nic se neposílá.
          if (g.moved) this.g = undefined;
          return;
        }
        const dir = padStep(e.clientX - g.x, e.clientY - g.y, PAD_STEP_PX);
        if (!dir) return;
        g.x = e.clientX;
        g.y = e.clientY;
        this.send(dir);
        if (lock === "tap") this.wake();
      },
      up: (e: PointerEvent) => {
        const g = this.g;
        if (!g || g.id !== e.pointerId) return;
        this.g = undefined;
        if (g.moved) return;
        if (!on(e)) {
          // Ťuknutí na zamčenou plochu ji jen odemkne.
          this.active = true;
          this.wake();
          this.update();
          return;
        }
        this.send(Date.now() - g.t >= PAD_HOLD_MS ? "back" : "select");
        if (lock === "tap") this.wake();
      },
      cancel: (e: PointerEvent) => {
        if (this.g?.id === e.pointerId) this.g = undefined;
      },
      key: (e: KeyboardEvent) => {
        const k = ({ ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "select", " ": "select", Backspace: "back", Escape: "back" } as Record<string, TvKey>)[e.key];
        if (!k) return;
        e.preventDefault();
        this.send(k);
      },
    };
  }
}

export interface TvButton {
  key?: TvKey;
  icon?: string;
  name?: string;
  /** Vlastní příkaz pro ovladač (remote.send_command). */
  command?: string;
}

const APP_NAMES: Record<string, string> = {
  "com.google.android.youtube.tv": "YouTube",
  "com.google.android.youtube.tvmusic": "YouTube Music",
  "com.netflix.ninja": "Netflix",
  "com.disney.disneyplus": "Disney+",
  "com.amazon.amazonvideo.livingroom": "Prime Video",
  "com.spotify.tv.android": "Spotify",
  "com.plexapp.android": "Plex",
  "org.jellyfin.androidtv": "Jellyfin",
  "org.xbmc.kodi": "Kodi",
  "org.videolan.vlc": "VLC",
  "com.stremio.one": "Stremio",
  "com.wbd.stream": "HBO Max",
};

/** Vestavěné části televize: klíč překladu (živé vysílání z antény, domovská obrazovka). */
const TV_SCREENS: Record<string, string> = {
  "org.droidtv.playtv": "audio.app_tv",
  "org.droidtv.nettvtv": "audio.app_tv",
  "com.google.android.tv": "audio.app_tv",
  "com.android.tv": "audio.app_tv",
  "com.google.android.apps.tv.launcherx": "audio.app_home",
  "com.google.android.tvlauncher": "audio.app_home",
};

/** Co je na obrazovce: vestavěná část TV přeloženě, známá aplikace jménem, jiná aspoň jako „Aplikace“. */
export function screenLabel(ids: unknown[], t: (k: string) => string): string | undefined {
  const list = ids.filter((x): x is string => typeof x === "string" && !!x);
  const own = list.find((x) => TV_SCREENS[x]);
  if (own) return t(TV_SCREENS[own]);
  return list.map(appLabel).find(Boolean) ?? (list.length ? t("audio.app_other") : undefined);
}

/** Televize má na obrazovce aplikaci nebo vysílání (ne domovskou obrazovku; Kodi má vlastní přehrávač). */
export function tvAppOn(st: { state: string; attributes?: Record<string, unknown> } | undefined): boolean {
  const app = st?.attributes?.app_id;
  if (!st || st.attributes?.device_class !== "tv" || typeof app !== "string" || !app) return false;
  if (["off", "standby", "unavailable", "unknown"].includes(st.state)) return false;
  return TV_SCREENS[app] !== "audio.app_home" && app !== "org.xbmc.kodi";
}

export const isWatchTv = (source: unknown): boolean => typeof source === "string" && /^watch tv$/i.test(source.trim());

/** Název vstupu: „Watch TV“ přeloženě, HDMI 1… beze změny. */
export function inputLabel(source: string, t: (k: string) => string): string {
  return isWatchTv(source) ? t("tv.watch") : source;
}

/** Na obrazovce je domovská obrazovka, vysílání nebo HDMI: tlačítka přehrávání tam nic neovládají. */
export function screenPassive(ids: unknown[]): boolean {
  return ids.some((x) => typeof x === "string" && (!!TV_SCREENS[x] || /hdmi|^(watch )?tv$/i.test(x)));
}

const SCREEN_ICONS: [RegExp, string][] = [
  [/hdmi/i, "mdi:video-input-hdmi"],
  [/youtube/i, "mdi:youtube"],
  [/netflix/i, "mdi:netflix"],
  [/spotify/i, "mdi:spotify"],
  [/plex/i, "mdi:plex"],
  [/kodi|xbmc/i, "mdi:kodi"],
  [/^vlc$|videolan/i, "mdi:vlc"],
];

/** Ikona k obrazovce TV, když není obrázek pořadu. */
export function screenIcon(ids: unknown[]): string {
  const list = ids.filter((x): x is string => typeof x === "string" && !!x);
  const key = list.map((x) => TV_SCREENS[x]).find(Boolean);
  if (key) return key === "audio.app_home" ? "mdi:home-outline" : "mdi:television-classic";
  return SCREEN_ICONS.find(([re]) => list.some((x) => re.test(x)))?.[1] ?? "mdi:application-outline";
}

/** Čitelný název aplikace; neznámé technické jméno balíčku (com.neco.tv) se neukazuje. */
export function appLabel(app: unknown): string | undefined {
  if (typeof app !== "string" || !app) return undefined;
  return APP_NAMES[app] ?? (/^[a-z][\w]*(\.[\w]+)+$/i.test(app) ? undefined : app);
}

export interface TvApp {
  name: string;
  icon?: string;
  /** Android TV / Google TV: aplikace nebo adresa (remote.turn_on activity). */
  activity?: string;
  /** Zdroj přehrávače (media_player.select_source). */
  source?: string;
}

/** Výchozí tlačítka pod touchpadem (u šipek zůstává dřívější podoba: Zpět a Domů v mřížce). */
export const TV_PAD_BUTTONS: TvKey[] = ["back", "home", "play_pause"];

export interface TvRemoteOptions {
  control: "arrows" | "pad";
  lock: "tap" | "always";
  pad?: TvPad;
  buttons?: (TvKey | TvButton)[];
  label: (k: string) => string;
  send: (k: TvKey) => void;
  sendCommand: (cmd: string) => void;
  muted?: boolean;
  /** Jen ovládací plocha, nebo jen řada tlačítek (karta Televize je umí dát zvlášť, O345). */
  only?: "control" | "buttons";
}

/** Tlačítka jsou jen výchozí Zpět a Domů (u šipek patří do rohů mřížky). */
export function isCornerDefault(list: (TvKey | TvButton)[]): boolean {
  const k = list.map((x) => (typeof x === "string" ? x : x.key && !x.icon && !x.name && !x.command ? x.key : "?"));
  return k.length === 2 && k[0] === "back" && k[1] === "home";
}

/** Řada tlačítek pod ovladačem; u šipek jsou Zpět a Domů v rozích mřížky. */
export function remoteButtons(o: { control: "arrows" | "pad"; buttons?: (TvKey | TvButton)[] }): (TvKey | TvButton)[] {
  if (o.control === "pad") return o.buttons ?? TV_PAD_BUTTONS;
  return o.buttons && !isCornerDefault(o.buttons) ? o.buttons : [];
}

const asButton = (b: TvKey | TvButton): TvButton => (typeof b === "string" ? { key: b } : b);

function button(b: TvButton, o: TvRemoteOptions): TemplateResult {
  const icon = b.icon ?? (b.key ? TV_KEY_ICONS[b.key] : "mdi:remote");
  const name = b.name ?? (b.key ? o.label(`audio.tv_${b.key}`) : (b.command ?? ""));
  const click = () => (b.command ? o.sendCommand(b.command) : b.key ? o.send(b.key) : undefined);
  return html`<button type="button" class="tb ${b.key === "mute" && o.muted ? "on" : ""}" aria-label=${name} title=${name} @click=${click}><vi-icon .icon=${icon} still></vi-icon></button>`;
}

export function renderTvRemote(o: TvRemoteOptions): TemplateResult {
  const b = (k: TvKey, cls = "") => html`<button type="button" class="tb ${cls}" aria-label=${o.label(`audio.tv_${k}`)} @click=${() => o.send(k)}><vi-icon .icon=${TV_KEY_ICONS[k]} still></vi-icon></button>`;
  const row = (list: (TvKey | TvButton)[]) => (list.length && o.only !== "control" ? html`<div class="tvbtns" part="tv-buttons">${list.map((x) => button(asButton(x), o))}</div>` : nothing);
  if (o.only === "buttons") return html`${row(remoteButtons(o))}`;
  if (o.control === "pad" && o.pad) {
    const pad = o.pad;
    const h = pad.handlers(o.lock);
    const on = pad.isOn(o.lock);
    return html`<div
        class="tvpad ${on ? "on" : ""}"
        part="tv-pad"
        role="application"
        tabindex="0"
        aria-label=${o.label("audio.tv_pad")}
        @pointerdown=${h.down}
        @pointermove=${h.move}
        @pointerup=${h.up}
        @pointercancel=${h.cancel}
        @keydown=${h.key}
      >
        <vi-icon .icon=${on ? "mdi:gesture-swipe" : "mdi:lock-outline"} still></vi-icon>
        <span>${o.label(on ? "audio.tv_pad_on" : "audio.tv_pad_off")}</span>
      </div>
      ${row(remoteButtons(o))}`;
  }
  // Šipky: výchozí tlačítka Zpět a Domů zůstávají v rozích mřížky (dřívější podoba), jinak řada pod šipkami.
  const own = remoteButtons(o).length || (o.buttons && !isCornerDefault(o.buttons));
  return html`<div class="dpad" part="tv-remote">
      <span></span>${b("up")}<span></span>
      ${b("left")}${b("select", "main")}${b("right")}
      ${own ? html`<span></span>` : b("back")}${b("down")}${own ? html`<span></span>` : b("home")}
    </div>
    ${row(remoteButtons(o))}`;
}

export const tvRemoteStyles = css`
  .dpad {
    margin-top: ${tv("space-section")};
    display: grid;
    grid-template-columns: repeat(3, ${tv("size-touch")});
    gap: calc(${tv("space-row")} / 2);
    justify-content: center;
  }
  .dpad .tb {
    border-radius: ${tv("radius-preset")};
  }
  .dpad .tb.main {
    border-radius: 50%;
  }
  .tvbtns {
    margin-top: ${tv("space-row")};
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: calc(${tv("space-row")} / 2);
  }
  .tvbtns .tb {
    border-radius: ${tv("radius-preset")};
  }
  /* Zamčená plocha nechá stránku rolovat (pan-y); odemčená bere všechny tahy. */
  .tvpad {
    margin-top: ${tv("space-section")};
    height: calc(${tv("size-touch")} * 3.6);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: ${tv("space-gap-small")};
    border-radius: ${tv("radius-panel")};
    background: ${tv("color-panel")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
    color: ${tv("color-text-muted")};
    font-size: ${tv("font-size-small")};
    text-align: center;
    padding: ${tv("space-panel")};
    box-sizing: border-box;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
    cursor: pointer;
    transition: border-color 0.2s, box-shadow 0.2s;
  }
  .tvpad.on {
    touch-action: none;
    color: ${tv("color-text")};
    border-color: ${tv("color-light")};
    box-shadow: 0 0 ${tv("size-dot-glow")} var(--_state, transparent);
  }
  .tvpad:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  @media (prefers-reduced-motion: reduce) {
    .tvpad {
      transition: none;
    }
  }
`;
