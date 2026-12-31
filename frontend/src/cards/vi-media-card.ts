// Karta Audio (vi-media-card, 24. 11. 2026, průzkum docs/vyzkum/audio.md, návrh
// docs/navrhy/audio-navrh.html): media_player – receivery, reproduktory, soundbary, televize.
// Kruhový ovladač karty Režim (všechny styly) nastavuje hlasitost; pod ním − / ztlumení / +. Zdroje jsou
// předvolby (při mnoha zdrojích „Další…“ v plovoucím seznamu), zvukové režimy řada tlačítek, zóny přepínač
// Hlavní | Zóna 2 | Obě, přehrávání (obal, název, ⏮ ⏯ ⏭, průběh) se ukáže, když něco hraje.
// Podoby: normální, zjednodušená (posuvník), minimalistická (dlaždice s hlasitostí a − / +) a Přehrávač
// (obal vlevo / vpravo / nahoře / dole, ovládání, tenký posuvník skladby, hlasitost a ztlumení).
import { plainRange } from "../parts/slider";
import { Throttle } from "../parts/live";
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant, HassEntity } from "../core/types";
import { autoColumns, textPx, withWidth, type EntityStatus } from "../core/card-base";
import type { ActionItem } from "../core/entity-actions";
import type { DialOptions } from "../parts/dial";
import { renderModes } from "../parts/modes";
import { renderHeader, renderTile } from "../parts/header";
import { switchLook } from "../tokens/control-looks";
import { renderPowerSwitch } from "../parts/switch";
import { press } from "../parts/press";
import { renderConfirm } from "../parts/confirm";
import { closeFloat, floatSupported, renderFloat, toggleFloat } from "../parts/floating";
import { renderPresets } from "../parts/presets";
import { renderDial } from "../parts/dial";
import type { AnimRule } from "../core/anim-rules";
import { openPopup } from "../parts/popup";
import { loadPresets, savePresets, type SavedPreset } from "../core/presets-store";
import { tv } from "../tokens/tokens";
import { remoteButtons, renderTvRemote, screenIcon, tvAppOn, screenLabel, kodiKeyCall, tvKeyCall, tvPlatform, tvRemoteStyles, TvPad, type TvApp, type TvButton, type TvKey, type TvPlatform } from "../parts/tv-remote";
import { humanMode, pickOrder } from "./vi-thermostat-card";
import { haptic } from "../core/haptic";
import { canBrowse, canSearch, fmtTime, mediaPosition, MediaBrowser, playbackStyles, playMedia, renderFavorites, safeImage, type MediaFavorite } from "../parts/playback";
import { tileStyles } from "../parts/tiles";
import { isKodi, KodiLink, kodiPosition, kodiSub, type KodiNow } from "../parts/kodi";
import { ChannelList, channelStyles, type ChannelsConfig } from "../parts/channels";
import { progressStyles } from "../parts/chart";
import { renderTvGuard, TvGuardLink, tvGuardStyles, type TvGuardConfig } from "../parts/tv-guard";

export const MEDIA_CARD_TYPE = "vi-media-card";
export const MEDIA_CARD_EDITOR = "vi-media-card-editor";
export const AUDIO_DOMAINS = ["media_player"];

/** Funkce přehrávače (MediaPlayerEntityFeature v HA). */
export const MP = {
  PAUSE: 1,
  SEEK: 2,
  VOLUME_SET: 4,
  VOLUME_MUTE: 8,
  PREVIOUS: 16,
  NEXT: 32,
  TURN_ON: 128,
  TURN_OFF: 256,
  VOLUME_STEP: 1024,
  SELECT_SOURCE: 2048,
  STOP: 4096,
  PLAY: 16384,
  SHUFFLE: 32768,
  SOUND_MODE: 65536,
  REPEAT: 262144,
  GROUPING: 524288,
} as const;

export type CoverPlace = "left" | "right" | "top" | "bottom";

/** Další přehrávač karty (players:): TV + Kodi + konzole v jedné kartě. */
export interface MediaPlayerItem {
  entity: string;
  name?: string;
  icon?: string;
}

export interface MediaCardConfig extends ModeCardConfig {
  /**
   * Další přehrávače v jedné kartě (hlavní je entity): karta ukáže ten, který právě začal hrát (auto,
   * výchozí zapnuto), jinak hlavní; nahoře přepínač. Ovladač TV, zámek, časovač, zóny a EQ patří hlavnímu.
   */
  players?: MediaPlayerItem[];
  players_auto?: boolean;
  /** Návrh 39, bod 12: ve zjednodušené a minimalistické podobě obal alba místo ikony (výchozí ne). */
  compact_cover?: boolean;
  /** Hlasitost: nejvyšší a nejnižší (%), krok − / + (%), předvolby hlasitosti („Noc 20 %“). */
  volume?: { max?: number; min?: number; step?: number; presets?: { name: string; value: number }[] };
  /** Ekvalizér: pásma (entity čísel), předvolby zvuku (výběr), loudness, způsob zobrazení. */
  eq?: {
    bands?: { entity: string; name?: string }[];
    preset_entity?: string;
    loudness_entity?: string;
    presets?: boolean;
    display?: "card" | "expand" | "popup" | "list";
    hold?: "popup" | "list" | "none";
  };
  /** Vizualizace hudby: podoba, volitelně entita z mikrofonu (úroveň) nebo se spektrem (atribut seznamu). */
  viz?: { kind?: "none" | "bars" | "wave" | "ring" | "bg"; entity?: string; attribute?: string };
  /** Obrázek zařízení místo kruhového ovladače (vlastní PNG / SVG, např. /local/receiver.png). */
  device_image?: string;
  /**
   * Televize: obraz (kamera nebo entita obrázku) a ovladač (remote). Ovládání šipkami nebo dotykovou plochou
   * (control: pad, lock: tap = ťuknutím odemknout / always), integrace podle ovladače (platform), řada tlačítek
   * (buttons), aplikace (apps: activity pro Android TV nebo zdroj), vlastní názvy příkazů (commands).
   */
  tv?: {
    image_entity?: string;
    remote?: string;
    commands?: Record<string, string>;
    control?: "none" | "arrows" | "pad";
    lock?: "tap" | "always";
    /** Hmatová odezva při ovládání šipkami a touchpadem (krok, OK, Zpět); výchozí vypnutá. */
    haptic?: boolean;
    platform?: TvPlatform | "auto";
    buttons?: (TvKey | TvButton)[];
    apps?: TvApp[];
    /** Karta Televize: jen ikony (výchozí), nebo ikony s názvem. */
    apps_view?: "icons" | "names";
    /** Zámek TV a časovač vypnutí hlídané integrací Vi (parts/tv-guard.ts, custom_components/vi/tvguard.py). */
    guard?: TvGuardConfig;
  };
  /** Skupiny reproduktorů (Sonos, HEOS…): ukázat a kandidáti. */
  group?: { show?: boolean; candidates?: string[]; volumes?: boolean };
  /** Časovač vypnutí (tlačítko u hlasitosti). */
  sleep?: boolean;
  /** Zdroje jako předvolby: zobrazit, pořadí a skrytí (list), přejmenování (names), kolik ukázat před „Další…“. */
  sources?: {
    /** Jen karta Televize: jiná entita téže televize, která umí vstupy. */
    entity?: string;
    show?: boolean;
    list?: string[];
    names?: Record<string, string>;
    max?: number;
    icons?: Record<string, string>;
    /** Animace podle stavu u zdroje (návrh 33, bod 2). */
    rules?: Record<string, AnimRule[]>;
  };
  /** Zvukové režimy: zobrazit, pořadí a skrytí, přejmenování. */
  sound_modes?: { show?: boolean; list?: string[]; names?: Record<string, string> };
  /** Další zóny (Zóna 2, Zóna 3): media_player a název. */
  zones?: { entity: string; name?: string }[];
  /** Přehrávání: kdy ukázat, průběh skladby, obal. */
  playback?: { /** Karta Televize: hlasitost u tlačítek přehrávání. */ volume?: boolean; /** Karta Televize: tlačítko Zastavit. */ stop?: boolean; /** Karta Televize: kde ukázat logo aplikace, ze které se hraje. */ logo?: "both" | "state" | "background" | "none"; show?: "playing" | "always" | "never"; progress?: boolean; cover?: boolean; shuffle?: boolean; queue?: boolean; move?: boolean; fallback?: string; /** Jen Kodi: další pořad, popis, doplněk nebo zdroj (O325). */ next?: boolean; plot?: boolean; source?: boolean };
  /** Oblíbené jako dlaždice (ťuknutí přehraje na zobrazeném přehrávači, podržení nabídne jiný). */
  favorites?: MediaFavorite[];
  /** Procházet a Hledat v okně: zobrazit dlaždici, hledání, výchozí složka. */
  browse?: { show?: boolean; search?: boolean; root?: { media_content_id: string; media_content_type?: string } };
  /** Seznam kanálů televize z Kodi a co na nich běží (parts/channels.ts). */
  channels?: ChannelsConfig;
  /** Podoba Přehrávač: kde je obal. */
  player?: { cover?: CoverPlace; /** Šířka obrázku v % šířky karty (nahoře a dole 15–100, vedle textu 15–60). */ cover_size?: number; volume?: "slider" | "dial" };
  /** Druhý oblouk: nic, průběh skladby, hlasitost Zóny 2, nebo jiná entita (basy…). */
  second?: "none" | "progress" | "zone" | "entity";
  texts?: ModeCardConfig["texts"] & { source?: boolean; sound_mode?: boolean };
}

const features = (st: HassEntity | undefined): number => Number(st?.attributes?.supported_features ?? 0);
export const hasFeature = (st: HassEntity | undefined, f: number): boolean => (features(st) & f) === f;
const NAV_KEYS = new Set<TvKey>(["up", "down", "left", "right", "select", "back"]);
const PLAYING = new Set(["playing", "paused", "buffering"]);

export { fmtTime, mediaPosition };

export class ViMediaCard extends ViModeCard {
  /** Vybraná zóna: index v seznamu (0 = hlavní), nebo „all“ = všechny. */
  private zone: number | "all" = 0;
  // Název vlastnosti, aby překreslení po odemčení nespolkla současně přišlá změna hass (shouldUpdate v card-base).
  private tvPad = new TvPad(
    () => this.requestUpdate("tvPad"),
    (k) => this.tvSend(k),
  );
  private tick?: number;
  /** Zámek TV a časovač z integrace Vi (odběr vi/tv/subscribe). */
  private tvGuard = new TvGuardLink(() => this.requestUpdate("tvGuard"));
  /** Co hraje Kodi: obrázek, pořad, kanál, délka živého vysílání (odběr vi/kodi/subscribe). */
  protected kodi = new KodiLink(() => this.requestUpdate("kodi"));
  /** Seznam kanálů z Kodi a jestli je rozbalený na kartě. */
  private chList = new ChannelList(() => this.requestUpdate("chList"));
  private chOpen = false;
  /** Ekvalizér rozbalený pod kartou, vlastní předvolby, pojmenování nové předvolby. */
  private eqOpen = false;
  private eqCustom: SavedPreset[] = [];
  private eqLoaded = "";
  private eqNaming = false;
  /** Časovač vypnutí: kdy se přehrávač vypne (ms). */
  private sleepEnd = 0;

  static getConfigElement(): HTMLElement {
    return document.createElement(MEDIA_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    return { entity: ids.find((id) => id.startsWith("media_player.")) ?? "" };
  }

  /** Nastavení, jak ho zapsal uživatel; karta pracuje s verzí pro vybraný přehrávač (players:). */
  protected raw: MediaCardConfig = {} as MediaCardConfig;
  /** Vybraný přehrávač: index v playerList() (0 = hlavní). */
  private pIdx = 0;
  /** Které přehrávače naposledy hrály (automatické přepnutí na ten, který právě začal hrát). */
  private pPlaying = new Set<string>();
  private pSeen = false;
  /** Na přehrávač se karta přepnula sama; až dohraje, vrátí se na hlavní. */
  private pAuto = false;
  /** Přehrávač vybral člověk: karta se sama nepřepne, dokud něco nezačne hrát. */
  private pManual = false;

  setConfig(config: MediaCardConfig): void {
    this.raw = (config && typeof config === "object" ? config : {}) as MediaCardConfig;
    this.pSeen = false;
    this.pPlaying.clear();
    this.applyPlayer(0);
  }

  /** Hlavní přehrávač a další z players: (jen platné položky). */
  playerList(): MediaPlayerItem[] {
    const c = this.raw;
    const more = (Array.isArray(c.players) ? c.players : []).filter((p) => p && typeof p.entity === "string" && p.entity && p.entity !== c.entity);
    return [{ entity: c.entity ?? "", name: c.name, icon: c.icon }, ...more];
  }

  /** Název přehrávače v přepínači: zadaný, jinak název entity. */
  private playerName(p: MediaPlayerItem): string {
    const fn = this.hass?.states?.[p.entity]?.attributes?.friendly_name;
    return p.name || (typeof fn === "string" && fn) || p.entity;
  }

  /** Karta přepne na přehrávač i (vlastnosti hlavního – TV, zóny, EQ, zdroje – zůstávají jen u hlavního). */
  private applyPlayer(i: number): void {
    const list = this.playerList();
    this.pIdx = i > 0 && i < list.length ? i : 0;
    const c = this.raw;
    if (!this.pIdx) return this.setOwnConfig(c);
    const p = list[this.pIdx];
    this.setOwnConfig({
      ...c,
      tv: undefined,
      zones: undefined,
      eq: undefined,
      device_image: undefined,
      presets: undefined,
      entity: p.entity,
      name: p.name,
      icon: p.icon,
      sources: c.sources ? { show: c.sources.show, max: c.sources.max } : undefined,
      sound_modes: c.sound_modes ? { show: c.sound_modes.show } : undefined,
    } as MediaCardConfig);
  }

  /** Ručně vybraný přehrávač (přepínač nahoře). */
  private pickPlayer(i: number): void {
    this.pAuto = false;
    this.pManual = true;
    if (i === this.pIdx) return;
    this.applyPlayer(i);
    this.requestUpdate();
  }

  /** Automaticky: přehrávač, který právě začal hrát; při prvním načtení ten, který hraje, jinak hlavní. */
  protected autoPlayer(): void {
    const list = this.playerList();
    if (list.length < 2 || !this.hass) return;
    const now = new Set(list.map((p) => p.entity).filter((id) => this.hass!.states?.[id]?.state === "playing"));
    if (this.raw.players_auto !== false) {
      const started = list.findIndex((p) => now.has(p.entity) && (!this.pSeen || !this.pPlaying.has(p.entity)));
      const curPlays = now.has(list[this.pIdx]?.entity ?? "");
      if (started >= 0 && started !== this.pIdx && (this.pSeen || !curPlays)) {
        this.applyPlayer(started);
        this.pAuto = this.pIdx > 0;
        this.pManual = false;
      } else if (this.pAuto && this.pIdx && !this.isPlaying(this.hass.states?.[list[this.pIdx].entity]) && !tvAppOn(this.hass.states?.[list[this.pIdx].entity])) {
        // Kodi skončilo a TV běží dál (YouTube…): karta se vrátí na hlavní přehrávač.
        this.applyPlayer(0);
        this.pAuto = false;
      }
      // Nic nehraje, ale televize mezi přehrávači má spuštěnou aplikaci (Stremio, vysílání…): ukázat ji (O327).
      if (!this.pManual && !this.isPlaying(this.hass.states?.[list[this.pIdx]?.entity ?? ""])) {
        const i = list.findIndex((p) => tvAppOn(this.hass!.states?.[p.entity]));
        if (i > 0 && i !== this.pIdx && !tvAppOn(this.hass.states?.[list[this.pIdx]?.entity ?? ""])) {
          this.applyPlayer(i);
          this.pAuto = true;
        }
      }
    }
    this.pPlaying = now;
    this.pSeen = true;
  }

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has("hass")) this.autoPlayer();
    super.willUpdate(changed);
    // Před vykreslením: nový náhled v editoru začne posledním stavem zámku (koment O303).
    const g = this.ac.tv?.guard;
    this.syncKodi();
    this.chList.sync(this.hass, this.channelsVisible() ? this.channelsEntity() : undefined);
    this.tvGuard.sync(this.hass, this.ac.entity, !!(g?.lock || g?.timer) && this.ac.layout !== "compact");
  }

  /** Kterého Kodi se ptát, co hraje. */
  protected syncKodi(): void {
    this.kodi.sync(this.hass, this.playId());
  }

  /** Přepínač přehrávačů (sdílený segment), jen když je jich víc. */
  protected playerSwitch(): unknown {
    const list = this.playerList();
    if (list.length < 2 || this.raw.elements?.players === false) return nothing;
    return html`<div class="players" part="players">${this.segment(
      list.map((p, i) => ({ label: this.playerName(p), active: i === this.pIdx, pick: () => this.pickPlayer(i) })),
      this.t("audio.players"),
    )}</div>`;
  }

  private setOwnConfig(config: MediaCardConfig): void {
    // Přepínač přehrávačů vždy nahoře, i když uložené pořadí částí vzniklo před ním.
    const c = Array.isArray(config.order) && !config.order.includes("players") ? { ...config, order: ["players", ...config.order] } : config;
    // Ovladač nastavuje hlasitost přehrávače; posuvník karty slouží jen zjednodušené podobě (hlasitost).
    const elements = c.device_image ? { ...(c.elements ?? {}), dial: false } : c.elements;
    super.setConfig({ ...c, elements, dial_entity: c.entity, dial_attribute: "volume", slider_entity: undefined } as MediaCardConfig);
    this.zone = 0;
  }

  protected get ac(): MediaCardConfig {
    return (this.config ?? {}) as MediaCardConfig;
  }

  private tOr(key: string, fallback: string): string {
    const v = this.t(key);
    return v === key ? fallback : v;
  }

  /** Všechny zóny: hlavní přehrávač a další (Zóna 2…). */
  private zoneList(): { entity: string; name: string }[] {
    const c = this.ac;
    const main = { entity: c.entity ?? "", name: this.t("audio.zone_main") };
    const more = (Array.isArray(c.zones) ? c.zones : []).filter((z) => z && typeof z.entity === "string" && z.entity).map((z, i) => ({ entity: z.entity, name: z.name || this.t("audio.zone_n", { n: String(i + 2) }) }));
    return [main, ...more];
  }

  /** Přehrávač, který právě ovládá kruh (vybraná zóna; „Obě“ = hlavní). */
  private activeEntity(): string | undefined {
    const z = this.zoneList();
    return typeof this.zone === "number" ? (z[this.zone]?.entity ?? this.ac.entity) : this.ac.entity;
  }

  getCardSize(): number {
    const l = this.ac.layout;
    return l === "compact" || l === "minimal" ? 1 : l === "player" ? 3 : 6;
  }

  getGridOptions() {
    const c = this.ac;
    const name = this.cardTitle();
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(200, textPx(name, 15) + 40), "third"), min_columns: 4, rows: "auto" }, "third");
    if (c.layout === "compact") return withWidth(c.width, { columns: autoColumns(52 + textPx(name, 18) + 200, "third"), min_columns: 4, rows: "auto" }, "third");
    // Přehrávač jde roztáhnout i do výšky (sekce HA): výchozí podle obsahu (pevné 2 řádky přetekly pod další kartu), nejméně 1.
    if (c.layout === "player") {
      const tall = c.player?.cover === "top" || c.player?.cover === "bottom";
      return withWidth(c.width, { columns: autoColumns(tall ? 260 : 340, "half"), min_columns: 6, rows: "auto", min_rows: 1 } as { columns: number; min_columns: number; rows: string }, "half");
    }
    const wide = (Array.isArray(c.zones) && c.zones.length > 0) || c.playback?.show === "always";
    return withWidth(c.width, { columns: wide ? 12 : autoColumns(380, "half"), min_columns: 6, rows: "auto" }, "half");
  }

  protected watchedEntities() {
    return [...super.watchedEntities(), ...(this.ac.zones ?? []).map((z) => z?.entity), ...this.playerList().map((p) => p.entity), ...this.eqBands().map((b) => b.entity), this.ac.eq?.preset_entity, this.ac.eq?.loudness_entity];
  }

  /** Hlasitost s nejvyšší a nejnižší hodnotou z Chování; bez nastavení hlasitosti žádný kruh. */
  protected num(id: string | undefined, key: string) {
    if (key === "dial") id = this.activeEntity();
    const n = super.num(id, key);
    if (!n || key !== "dial") return n;
    if (!hasFeature(this.stateOf(id), MP.VOLUME_SET)) return undefined;
    const v = this.ac.volume ?? {};
    const max = Math.min(100, Math.max(1, Number(v.max) || 100));
    const min = Math.min(max - 1, Math.max(0, Number(v.min) || 0));
    return { ...n, min, max, value: Math.min(max, Math.max(min, n.value)) };
  }

  /** „Obě“ zóny: hlasitost se nastaví všem. */
  protected async setNumber(id: string | undefined, key: string, value: number): Promise<void> {
    if (key !== "dial") return super.setNumber(id, key, value);
    if (this.zone === "all") {
      for (const z of this.zoneList()) await super.setNumber(z.entity, key, value);
      return;
    }
    return super.setNumber(this.activeEntity(), key, value);
  }

  /** Přehrávač, jehož pořad karta ukazuje a ovládá. Karta Televize sem dá Kodi nebo YouTube, záhlaví a ovladač patří TV. */
  protected playId(): string | undefined {
    return this.ac.entity;
  }

  /** Přehrávače, mezi kterými se hledá Kodi se seznamem kanálů. */
  protected channelIds(): (string | undefined)[] {
    return [this.ac.entity, this.raw.entity, ...(Array.isArray(this.raw.players) ? this.raw.players : []).map((p) => p?.entity)];
  }

  protected isPlaying(st = this.stateOf(this.playId())): boolean {
    return !!st && PLAYING.has(st.state);
  }

  protected sourceName(s: string): string {
    return this.ac.sources?.names?.[s] || s;
  }

  private modeName(m: string): string {
    return this.ac.sound_modes?.names?.[m] || humanMode(m, (k, f) => this.tOr(k, f));
  }

  /** Stav: hraje / pauza / nečinný / vypnuto, zdroj a zvukový režim. */
  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const c = this.ac;
    const st = this.stateOf(c.entity);
    const state = st?.state ?? "";
    const what = this.hass?.localize?.(`component.media_player.entity_component._.state.${state}`) || this.tOr(`audio.state_${state}`, humanMode(state, (k, f) => this.tOr(k, f)));
    const parts = [what];
    if (state !== "off" && state !== "standby") {
      const src = st?.attributes?.source;
      if (c.texts?.source !== false && typeof src === "string" && src) parts.push(this.sourceName(src));
      const sm = st?.attributes?.sound_mode;
      if (c.texts?.sound_mode !== false && typeof sm === "string" && sm) parts.push(this.modeName(sm));
    }
    const text = parts.filter(Boolean).join(" · ");
    return c.state_text ? c.state_text.replace(/\{state\}/g, text) : text;
  }

  /** Přehrávač, který přepíná zdroje; karta Televize sem dá jinou entitu téže televize (O340). */
  protected sourceEntity(): string | undefined {
    return this.activeEntity();
  }

  /** Zdroje jako předvolby (pořadí, skrytí, přejmenování); při mnoha zdrojích prvních několik a „Další…“. */
  private sources(): string[] {
    const st = this.stateOf(this.sourceEntity());
    const all = Array.isArray(st?.attributes?.source_list) ? (st!.attributes.source_list as string[]) : [];
    return this.ac.sources?.show === false || !hasFeature(st, MP.SELECT_SOURCE) ? [] : pickOrder(all, this.ac.sources?.list);
  }

  private sourceMax(): number {
    return Math.min(20, Math.max(2, Number(this.ac.sources?.max) || 6));
  }

  /** Všechny zobrazené zdroje v pořadí, s názvy a ikonami; kolik se ukáže, hlídá limitPresets. */
  protected defaultPresets(): ActionItem[] {
    const icons = this.ac.sources?.icons ?? {};
    const rules = this.ac.sources?.rules ?? {};
    return this.sources().map(
      (s) =>
        ({
          ...(icons[s] ? { entity: this.sourceEntity(), action: "select_option", option: s, name: this.sourceName(s), icon: icons[s], show_icon: true } : { entity: this.sourceEntity(), action: "select_option", option: s, name: this.sourceName(s), hide_icon: true }),
          ...(Array.isArray(rules[s]) && rules[s].length ? { animation_rules: rules[s] } : {}),
        }) as ActionItem,
    );
  }

  /** Nejvýš „Kolik zdrojů ukázat“ (28. 11.: 3 = tři zdroje, „Další zdroje“ navíc); vybraný zdroj je vždy vidět. */
  protected limitPresets(items: ActionItem[]): ActionItem[] {
    // Kolotoč (návrh 33, bod 1) ukáže všechny zdroje, „Další zdroje“ není potřeba.
    if (this.ac.presets_layout === "wheel") return items;
    const max = this.sourceMax();
    const isSrc = (p: ActionItem) => (p as { action?: string }).action === "select_option" && !!(p as { option?: string }).option;
    const src = items.filter(isSrc);
    if (src.length <= max) return items;
    const keep = new Set(src.slice(0, max));
    const cur = this.stateOf(this.sourceEntity())?.attributes?.source;
    const curItem = src.find((p) => (p as { option?: string }).option === cur);
    if (curItem && !keep.has(curItem)) {
      keep.delete(src[max - 1]);
      keep.add(curItem);
    }
    return items.filter((p) => !isSrc(p) || keep.has(p));
  }

  protected sectionDefaults(): CardSection[] {
    return ["players", "zones", "device", "dial", "volume", "volpresets", "presets", "more", "modes", "eq", "group", "tv", "playback", "channels", "favorites", "viz", "values"];
  }

  protected dialNameDefault(): string {
    return this.t("audio.volume");
  }

  /** Ovladač: popisek „max 70 %“ a konce s ikonami hlasitosti. */
  protected dialExtra(): Partial<DialOptions> {
    const c = this.ac;
    const out: Partial<DialOptions> = { minIcon: "mdi:volume-low", maxIcon: "mdi:volume-high" };
    const st = this.stateOf(this.activeEntity());
    if (st?.attributes?.is_volume_muted === true) out.caption = this.t("audio.muted");
    else if (c.volume?.max && c.volume.max < 100) out.caption = this.t("audio.max", { value: String(c.volume.max) });
    out.minLabel = c.dial_min_label ?? `${this.num(this.activeEntity(), "dial")?.min ?? 0} %`;
    out.maxLabel = c.dial_max_label ?? `${this.num(this.activeEntity(), "dial")?.max ?? 100} %`;
    // Druhý oblouk: průběh skladby, hlasitost Zóny 2, nebo entita (společný základ).
    if (c.second === "entity") Object.assign(out, super.dialExtra());
    else if (c.second === "progress") {
      const p = this.position();
      if (p) out.second = { value: p.pos, min: 0, max: p.dur, step: 1, look: this.innerLook(), scale: 1, stroke: this.innerStroke(), label: `${fmtTime(p.pos)} / ${fmtTime(p.dur)}` };
    } else if (c.second === "zone") {
      const z = this.zoneList()[1];
      const v = z ? Number(this.stateOf(z.entity)?.attributes?.volume_level) : NaN;
      if (z && Number.isFinite(v)) out.second = { value: Math.round(v * 100), min: 0, max: 100, step: 1, look: this.innerLook(), scale: 1, stroke: this.innerStroke(), label: `${z.name} ${Math.round(v * 100)} %` };
    }
    return out;
  }

  private step(): number {
    return Math.min(20, Math.max(1, Number(this.ac.volume?.step) || 2));
  }

  /** − / + o krok (nebo o krok zařízení, když neumí nastavit hlasitost přímo). */
  private nudge(dir: 1 | -1): void {
    const id = this.activeEntity();
    const st = this.stateOf(id);
    const n = this.num(id, "dial");
    const ids = this.zone === "all" ? this.zoneList().map((z) => z.entity) : [id];
    if (!n) {
      for (const e of ids) void this.callService("media_player", dir > 0 ? "volume_up" : "volume_down", { entity_id: e });
      return;
    }
    if (!hasFeature(st, MP.VOLUME_SET)) return;
    const now = this.dialPreviewValue() ?? n.value;
    const v = Math.min(n.max, Math.max(n.min, Math.round((now + dir * this.step()) / this.step()) * this.step()));
    void this.setNumber(id, "dial", v);
  }

  private toggleMute(): void {
    const st = this.stateOf(this.activeEntity());
    const muted = st?.attributes?.is_volume_muted === true;
    const ids = this.zone === "all" ? this.zoneList().map((z) => z.entity) : [this.activeEntity()];
    for (const e of ids) void this.callService("media_player", "volume_mute", { entity_id: e, is_volume_muted: !muted });
  }

  /** − / ztlumení / + pod ovladačem. */
  protected volumeButtons(withValue = false): TemplateResult {
    const st = this.stateOf(this.activeEntity());
    const off = !st || st.state === "off" || st.state === "unavailable" || st.state === "standby";
    const canStep = hasFeature(st, MP.VOLUME_SET) || hasFeature(st, MP.VOLUME_STEP);
    const muted = st?.attributes?.is_volume_muted === true;
    const mute = this.ac.elements?.mute !== false && hasFeature(st, MP.VOLUME_MUTE);
    const n = this.num(this.activeEntity(), "dial");
    const val = this.dialPreviewValue() ?? n?.value;
    return html`<div class="stepper" part="stepper">
      ${canStep ? html`<button type="button" class="stp" aria-label=${this.t("audio.vol_down")} ?disabled=${off} @click=${() => this.nudge(-1)}>−</button>` : nothing}
      ${withValue && val !== undefined ? html`<span class="stv" part="stepper-value">${off ? this.t("card.off_short") : `${val} %`}</span>` : nothing}
      ${mute && !withValue
        ? html`<button type="button" class="stp mute ${muted ? "on" : ""}" aria-pressed=${muted ? "true" : "false"} aria-label=${this.t("audio.mute")} ?disabled=${off} @click=${() => this.toggleMute()}>
            <vi-icon .icon=${muted ? "mdi:volume-off" : "mdi:volume-high"} still></vi-icon>
          </button>`
        : nothing}
      ${canStep ? html`<button type="button" class="stp" aria-label=${this.t("audio.vol_up")} ?disabled=${off} @click=${() => this.nudge(1)}>+</button>` : nothing}
      ${withValue ? nothing : this.eqButton()}${withValue ? nothing : this.sleepButton()}
    </div>`;
  }

  // ---------- ekvalizér ----------

  private eqBands(): { entity: string; name: string }[] {
    return (Array.isArray(this.ac.eq?.bands) ? this.ac.eq!.bands : [])
      .filter((b) => b && typeof b.entity === "string" && b.entity)
      .map((b) => ({ entity: b.entity, name: b.name || (this.stateOf(b.entity)?.attributes?.friendly_name as string | undefined) || b.entity }));
  }

  private hasEq(): boolean {
    const e = this.ac.eq;
    return !!e && (this.eqBands().length > 0 || !!e.preset_entity || !!e.loudness_entity);
  }

  private eqKey(): string {
    return `eq:${this.ac.entity ?? ""}`;
  }

  /** Vlastní předvolby ekvalizéru z úložiště Vi (společné pro všechny). */
  private loadEq(): void {
    if (!this.hasEq() || this.eqLoaded === this.eqKey()) return;
    this.eqLoaded = this.eqKey();
    void loadPresets(this.hass, this.eqKey()).then((p) => {
      this.eqCustom = p;
      this.requestUpdate();
    });
  }

  private setBand(entity: string, value: number): void {
    const domain = entity.split(".")[0];
    void this.callService(domain === "input_number" ? "input_number" : "number", "set_value", { entity_id: entity, value });
  }

  private openEq(how: "popup" | "list" | "expand" | "none", anchor?: HTMLElement): void {
    if (how === "expand") {
      this.eqOpen = !this.eqOpen;
      this.requestUpdate();
    } else if (how === "list") {
      if (floatSupported && anchor) toggleFloat(anchor, "au-eq");
    } else if (how === "popup") {
      openPopup({
        id: `vi-eq-${this.ac.entity}`,
        title: this.t("audio.eq_title", { name: this.cardTitle() }),
        hass: this.hass,
        cards: [{ ...this.ac, type: `custom:${MEDIA_CARD_TYPE}`, layout: "eq" }],
      });
    }
  }

  private eqButton(): TemplateResult | typeof nothing {
    const e = this.ac.eq;
    if (!this.hasEq() || (e?.display ?? "popup") === "card" || this.ac.layout === "eq") return nothing;
    const tap = (e?.display ?? "popup") as "expand" | "popup" | "list";
    const hold = e?.hold ?? "none";
    let anchor: HTMLElement | undefined;
    const pp = press(() => this.openEq(tap, anchor), hold === "none" ? undefined : () => this.openEq(hold, anchor));
    const cur = this.eqPresetName();
    return html`<button type="button" class="stp eqb ${this.eqOpen ? "on" : ""}" aria-label=${this.t("audio.eq")} aria-expanded=${tap === "expand" ? (this.eqOpen ? "true" : "false") : nothing}
      @pointerdown=${(ev: PointerEvent) => ((anchor = ev.currentTarget as HTMLElement), pp.down(ev))} @pointermove=${pp.move} @pointerup=${pp.up} @pointercancel=${pp.up}
      @click=${(ev: MouseEvent) => ((anchor = ev.currentTarget as HTMLElement), pp.click(ev))} @contextmenu=${pp.contextmenu}>
      EQ${tap === "list" && cur ? html`<small> · ${cur}</small>` : nothing}
    </button>`;
  }

  /** Předvolby: z entity výběru (select / input_select) a vlastní uložené. */
  private eqPresetList(): { name: string; active: boolean; pick: () => void; custom?: number }[] {
    const e = this.ac.eq;
    const out: { name: string; active: boolean; pick: () => void; custom?: number }[] = [];
    if (e?.presets === false) return out;
    const ps = e?.preset_entity ? this.stateOf(e.preset_entity) : undefined;
    const opts = Array.isArray(ps?.attributes?.options) ? (ps!.attributes.options as string[]) : [];
    const domain = e?.preset_entity?.split(".")[0] ?? "select";
    for (const o of opts)
      out.push({ name: humanMode(o, (k, f) => this.tOr(k, f)), active: ps?.state === o, pick: () => void this.callService(domain, "select_option", { entity_id: e!.preset_entity, option: o }) });
    this.eqCustom.forEach((p, i) => {
      const active = Object.entries(p.values).every(([id, v]) => Math.abs(Number(this.stateOf(id)?.state) - v) < 1e-6);
      out.push({ name: p.name, active, custom: i, pick: () => Object.entries(p.values).forEach(([id, v]) => this.setBand(id, v)) });
    });
    return out;
  }

  private eqPresetName(): string {
    return this.eqPresetList().find((p) => p.active)?.name ?? "";
  }

  private async saveEq(name: string): Promise<void> {
    const values: Record<string, number> = {};
    for (const b of this.eqBands()) {
      const v = Number(this.stateOf(b.entity)?.state);
      if (Number.isFinite(v)) values[b.entity] = v;
    }
    if (!name.trim() || !Object.keys(values).length) return;
    this.eqCustom = await savePresets(this.hass, this.eqKey(), [...this.eqCustom.filter((p) => p.name !== name.trim()), { name: name.trim(), values }]);
    this.eqNaming = false;
    this.requestUpdate();
  }

  /** Smazání vlastní předvolby ekvalizéru po podržení (s potvrzením). */
  private async askRemoveEq(name: string, i: number): Promise<void> {
    if (await this.confirm.ask(this.t("audio.eq_remove_ask", { name }))) await this.removeEq(i);
  }

  private async removeEq(i: number): Promise<void> {
    this.eqCustom = await savePresets(this.hass, this.eqKey(), this.eqCustom.filter((_, j) => j !== i));
    this.requestUpdate();
  }

  /** Svislý posuvník pásma (tažením nahoru / dolů, šipkami; Chrome 119 nemá svislý range). */
  private band(b: { entity: string; name: string }): TemplateResult {
    const st = this.stateOf(b.entity);
    const a = st?.attributes ?? {};
    const min = Number(a.min ?? -10);
    const max = Number(a.max ?? 10);
    const step = Number(a.step ?? 1) || 1;
    const v = Number(st?.state);
    const val = Number.isFinite(v) ? v : 0;
    const pct = ((val - min) / (max - min || 1)) * 100;
    const snap = (x: number) => Math.min(max, Math.max(min, Math.round(x / step) * step));
    const fromY = (el: HTMLElement, y: number) => {
      const r = el.getBoundingClientRect();
      return snap(min + (1 - (y - r.top) / r.height) * (max - min));
    };
    let last = val;
    const down = (ev: PointerEvent) => {
      const el = ev.currentTarget as HTMLElement;
      el.setPointerCapture(ev.pointerId);
      ev.preventDefault();
      const show = (x: number) => {
        last = x;
        el.style.setProperty("--_p", `${(((x - min) / (max - min || 1)) * 100).toFixed(1)}%`);
        const lab = el.parentElement?.querySelector("b");
        if (lab) lab.textContent = `${x > 0 ? "+" : ""}${+x.toFixed(2)}`;
      };
      show(fromY(el, ev.clientY));
      const sent = new Throttle();
      const move = (e2: PointerEvent) => {
        show(fromY(el, e2.clientY));
        sent.run(() => this.setBand(b.entity, last));
      };
      const end = () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", cancel);
        sent.stop();
      };
      const up = () => {
        end();
        this.setBand(b.entity, last);
      };
      // Tažení přerušil telefon: vrátit hodnotu před tažením, jako posuvník a kruhový ovladač.
      const cancel = () => {
        end();
        show(val);
        if (sent.used) this.setBand(b.entity, val);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", cancel);
    };
    return html`<div class="eqband">
      <b .textContent=${`${val > 0 ? "+" : ""}${+val.toFixed(2)}`}></b>
      <div class="vt" role="slider" tabindex="0" aria-label=${b.name} aria-valuemin=${min} aria-valuemax=${max} aria-valuenow=${val} style="--_p: ${pct.toFixed(1)}%"
        @pointerdown=${down}
        @keydown=${(e2: KeyboardEvent) => {
          const d = e2.key === "ArrowUp" || e2.key === "ArrowRight" ? step : e2.key === "ArrowDown" || e2.key === "ArrowLeft" ? -step : 0;
          if (!d) return;
          e2.preventDefault();
          this.setBand(b.entity, snap(val + d));
        }}><i></i></div>
      <span>${b.name}</span>
    </div>`;
  }

  /** Panel ekvalizéru: předvolby (i vlastní, „+ Uložit“), pásma, loudness. */
  private eqPanel(): TemplateResult {
    const e = this.ac.eq ?? {};
    const presets = this.eqPresetList();
    const bands = this.eqBands();
    const loud = e.loudness_entity ? this.stateOf(e.loudness_entity) : undefined;
    return html`<div class="eqp" part="eq">
      ${e.presets !== false && (presets.length || bands.length)
        ? html`<div class="eqpre">
            ${/* Sdílené předvolby Za sebou (návrh 20, s5); vlastní předvolbu smaže podržení s potvrzením. */ ""}
            ${renderPresets({
              inline: true,
              label: this.t("audio.eq_presets"),
              items: presets.map((p) => ({ name: p.name, valueText: "", value: 0, lead: p.custom !== undefined ? "mdi:account-music" : undefined, onHold: p.custom !== undefined ? () => void this.askRemoveEq(p.name, p.custom!) : undefined })),
              activeIndex: presets.findIndex((p) => p.active),
              onSelect: (_it, k) => presets[k]?.pick(),
            })}
            ${bands.length && !this.eqNaming ? html`<button type="button" class="eqc add" @click=${() => ((this.eqNaming = true), this.requestUpdate())}>+ ${this.t("audio.eq_save")}</button>` : nothing}
          </div>
          ${this.eqNaming
            ? html`<form class="eqname" @submit=${(ev: Event) => {
                ev.preventDefault();
                void this.saveEq(((ev.currentTarget as HTMLFormElement).elements.namedItem("n") as HTMLInputElement).value);
              }}>
                <input name="n" maxlength="40" placeholder=${this.t("audio.eq_name")} aria-label=${this.t("audio.eq_name")} />
                <button type="submit" class="eqc on">${this.t("audio.eq_save")}</button>
                <button type="button" class="eqc" @click=${() => ((this.eqNaming = false), this.requestUpdate())}>${this.t("confirm.cancel")}</button>
              </form>`
            : nothing}`
        : nothing}
      ${bands.length ? html`<div class="eqbands ${bands.length > 6 ? "many" : ""}">${bands.map((b) => this.band(b))}</div>` : nothing}
      ${loud
        ? html`<div class="eqloud"><span>${this.t("audio.loudness")}</span>
            ${renderPowerSwitch({ look: switchLook((n) => this.tokenValue(n)), on: loud.state === "on", label: this.t("audio.loudness"), texts: { on: this.t("looks.sw_on"), off: this.t("looks.sw_off") }, disabled: loud.state === "unavailable",
              onTap: () => void this.callService(e.loudness_entity!.split(".")[0] === "input_boolean" ? "input_boolean" : "switch", "toggle", { entity_id: e.loudness_entity }) })}</div>`
        : nothing}
    </div>`;
  }

  // ---------- časovač vypnutí ----------

  private sleepButton(): TemplateResult | typeof nothing {
    // Časovač u zámku TV (tv.guard.timer) nahrazuje malé tlačítko (stejný časovač v integraci).
    if (this.ac.sleep !== true || this.ac.tv?.guard?.timer) return nothing;
    const left = this.sleepEnd > Date.now() ? Math.ceil((this.sleepEnd - Date.now()) / 60000) : 0;
    const set = async (minutes: number) => {
      if (floatSupported) closeFloat(this, "au-sleep");
      try {
        const r = await this.hass?.callWS?.<{ end: number }>({ type: "vi/sleep/set", entity_id: this.ac.entity, minutes });
        this.sleepEnd = minutes ? (r?.end ?? Date.now() + minutes * 60000) : 0;
      } catch {
        // Bez oprávnění (chráněná TV) nebo bez integrace: nic neběží, odpočet neukazovat.
      }
      this.requestUpdate();
    };
    const opts = [15, 30, 60, 90];
    return html`<button type="button" class="stp sleepb ${left ? "on" : ""}" aria-label=${this.t("audio.sleep")} aria-haspopup="dialog"
        @click=${(ev: Event) => floatSupported && toggleFloat(ev.currentTarget as HTMLElement, "au-sleep")}>
        <vi-icon .icon=${"mdi:power-sleep"} still></vi-icon>${left ? html`<small>${left}′</small>` : nothing}
      </button>
      ${floatSupported
        ? renderFloat({
            id: "au-sleep",
            label: this.t("audio.sleep"),
            content: renderPresets({
              items: [...opts.map((m) => ({ name: this.t("audio.sleep_min", { n: String(m) }), value: m, valueText: "" })), { name: this.t("audio.sleep_off"), value: 0, valueText: "" }],
              activeIndex: -1,
              label: this.t("audio.sleep"),
              onSelect: (it) => void set(Number(it.value)),
            }),
          })
        : nothing}`;
  }

  protected dialBelow(): unknown {
    return this.ac.elements?.stepper === false ? nothing : this.volumeButtons();
  }

  /** Ovládání přehrávání: ⏮ ⏯ ⏭ (a náhodně / opakovat). */
  /** Zámek, ovladač, tlačítka a aplikace TV jako samostatné části (karta Televize). */
  protected tvSplit(): boolean {
    return false;
  }

  /** Tlačítko Zastavit mezi ⏯ a ⏭ (karta Televize, O343). */
  protected stopShown(): boolean {
    return false;
  }

  protected transport(big = false): TemplateResult {
    const c = this.ac;
    const id = this.playId();
    const st = this.stateOf(id);
    const playing = st?.state === "playing";
    const call = (s: string, data: Record<string, unknown> = {}) => void this.callService("media_player", s, { entity_id: id, ...data });
    const btn = (icon: string, label: string, run: () => void, cls = "") => html`<button type="button" class="tb ${cls}" aria-label=${label} @click=${run}><vi-icon .icon=${icon} still></vi-icon></button>`;
    return html`<div class="transport ${big ? "big" : ""}" part="transport">
      ${big && c.playback?.shuffle !== false && hasFeature(st, MP.SHUFFLE) ? btn("mdi:shuffle-variant", this.t("audio.shuffle"), () => call("shuffle_set", { shuffle: st?.attributes?.shuffle !== true }), st?.attributes?.shuffle === true ? "x on" : "x") : nothing}
      ${hasFeature(st, MP.PREVIOUS) ? btn("mdi:skip-previous", this.t("audio.prev"), () => call("media_previous_track")) : nothing}
      ${hasFeature(st, MP.PAUSE) || hasFeature(st, MP.PLAY) ? btn(playing ? "mdi:pause" : "mdi:play", this.t(playing ? "audio.pause" : "audio.play"), () => call("media_play_pause"), "main") : nothing}
      ${this.stopShown() && hasFeature(st, MP.STOP) ? btn("mdi:stop", this.t("tv.stop"), () => call("media_stop")) : nothing}
      ${hasFeature(st, MP.NEXT) ? btn("mdi:skip-next", this.t("audio.next"), () => call("media_next_track")) : nothing}
      ${big && c.playback?.shuffle !== false && hasFeature(st, MP.REPEAT) ? btn(st?.attributes?.repeat === "one" ? "mdi:repeat-once" : "mdi:repeat", this.t("audio.repeat"), () => call("repeat_set", { repeat: st?.attributes?.repeat === "off" ? "all" : st?.attributes?.repeat === "all" ? "one" : "off" }), st?.attributes?.repeat && st.attributes.repeat !== "off" ? "x on" : "x") : nothing}
    </div>`;
  }

  /** Tenký posuvník skladby: ukazuje polohu, posunutím se přeskočí (když to přehrávač umí). */
  protected seekBar(times = true): TemplateResult | typeof nothing {
    const st = this.stateOf(this.playId());
    const p = this.position();
    if (!p || this.ac.playback?.progress === false) return nothing;
    const can = hasFeature(st, MP.SEEK) && this.kodiNow()?.can_seek !== false;
    return html`<div class="seek" part="seek">
      ${plainRange({
        cls: "thin",
        min: 0,
        max: Math.round(p.dur),
        step: 1,
        value: Math.round(p.pos),
        disabled: !can,
        label: this.t("audio.position"),
        style: `--_p: ${((p.pos / p.dur) * 100).toFixed(1)}%`,
        onInput: (v, el) => el.style.setProperty("--_p", `${((v / p.dur) * 100).toFixed(1)}%`),
        onCommit: (v) => {
          this.kodi.seek(v);
          void this.callService("media_player", "media_seek", { entity_id: this.playId(), seek_position: v });
        },
      })}
      ${times ? html`<div class="tm"><span>${fmtTime(p.pos)}</span><span>${fmtTime(p.dur)}</span></div>` : nothing}
    </div>`;
  }

  /** Hlasitost každého reproduktoru ve skupině (návrh 34, bod 6): stejný tenký posuvník jako hlavní řádek. */
  private memberVolumes(members: string[]): TemplateResult | typeof nothing {
    const ids = members.filter((id) => id !== this.ac.entity && hasFeature(this.stateOf(id), MP.VOLUME_SET));
    if (!ids.length) return nothing;
    return html`<div class="gvols" part="group-volumes">${ids.map((id) => {
      const st = this.stateOf(id);
      const name = (st?.attributes?.friendly_name as string | undefined) ?? id;
      const v = Math.round(Number(st?.attributes?.volume_level ?? 0) * 100);
      return html`<div class="gvol"><span class="gvn">${name}</span><div class="vrow">${this.thinVolume({ min: 0, max: 100, value: v }, `${this.t("audio.volume")} ${name}`, (x) => void this.callService("media_player", "volume_set", { entity_id: id, volume_level: x / 100 }), st?.state === "unavailable")}</div></div>`;
    })}</div>`;
  }

  /** Tenký posuvník hlasitosti s hodnotou (sdílený: hlavní řádek i členové skupiny). */
  private thinVolume(n: { min: number; max: number; value: number }, label: string, onCommit: (v: number) => void, disabled = false): TemplateResult {
    const pct = (v: number) => `${(((v - n.min) / (n.max - n.min || 1)) * 100).toFixed(1)}%`;
    return html`${plainRange({ cls: "thin", min: n.min, max: n.max, step: 1, value: n.value, label, disabled, style: `--_p: ${pct(n.value)}`, onInput: (v, el) => el.style.setProperty("--_p", pct(v)), onCommit })}
      <b class="vv">${n.value} %</b>`;
  }

  /** Tenký posuvník hlasitosti se ztlumením (podoba Přehrávač). */
  private volumeRow(): TemplateResult | typeof nothing {
    const st = this.stateOf(this.ac.entity);
    if (!hasFeature(st, MP.VOLUME_SET) && !hasFeature(st, MP.VOLUME_MUTE)) return nothing;
    const muted = st?.attributes?.is_volume_muted === true;
    const n = this.num(this.ac.entity, "dial");
    return html`<div class="vrow" part="volume">
      ${hasFeature(st, MP.VOLUME_MUTE)
        ? html`<button type="button" class="tb mi ${muted ? "on" : ""}" aria-pressed=${muted ? "true" : "false"} aria-label=${this.t("audio.mute")} @click=${() => this.toggleMute()}><vi-icon .icon=${muted ? "mdi:volume-off" : "mdi:volume-high"} still></vi-icon></button>`
        : nothing}
      ${n ? this.thinVolume(n, this.t("audio.volume"), (v) => void this.setNumber(this.ac.entity, "dial", v)) : nothing}
    </div>`;
  }

  /** Bod 12: obal právě hraného alba místo ikony ve zjednodušené a minimalistické podobě. */
  protected headerImage(): string | undefined {
    const c = this.ac;
    if (!c.image && c.compact_cover === true && (c.layout === "compact" || c.layout === "minimal")) return this.cover() ?? super.headerImage();
    return super.headerImage();
  }

  /** Procházení a hledání v okně (layout: browse). */
  private browser = new MediaBrowser(() => this.requestUpdate("browser"));
  /** Oblíbená položka, pro kterou je otevřený seznam „Kde hrát“. */
  private favPick?: MediaFavorite;

  private favList(): MediaFavorite[] {
    return (Array.isArray(this.ac.favorites) ? this.ac.favorites : []).filter((f) => f && (f.media_content_id || f.script));
  }

  private openBrowser(): void {
    const c = this.ac;
    openPopup({
      id: `vi-browse-${c.entity}`,
      title: this.t("audio.browse_title", { name: this.cardTitle() }),
      hass: this.hass,
      cards: [{ ...this.raw, entity: c.entity, players: undefined, type: `custom:${MEDIA_CARD_TYPE}`, layout: "browse" }],
    });
  }

  /** Oblíbené jako dlaždice a dlaždice Procházet; podržení oblíbené = vybrat přehrávač (players:). */
  private favoritesPart(): unknown {
    const c = this.ac;
    if (c.elements?.favorites === false) return nothing;
    const favs = this.favList();
    const st = this.stateOf(c.entity);
    const browse = c.browse?.show === true && canBrowse(st);
    if (!favs.length && !browse) return nothing;
    const players = this.playerList();
    const where = players.length > 1 && floatSupported;
    return html`${renderFavorites({
      items: favs,
      label: this.t("audio.favorites"),
      onPlay: (f) => void playMedia(this.hass, c.entity ?? "", f),
      onHold: where
        ? (f, i) => {
            this.favPick = f;
            this.requestUpdate();
            const el = this.renderRoot.querySelectorAll<HTMLElement>(".mfav .mtile")[i];
            if (el) toggleFloat(el, "au-where");
          }
        : undefined,
      extra: browse
        ? html`<button type="button" class="stile mtile" role="listitem" @click=${() => this.openBrowser()}>
            <span class="mimg" aria-hidden="true"><vi-icon class="sic" .icon=${canSearch(st) && c.browse?.search !== false ? "mdi:magnify" : "mdi:folder-music"} still></vi-icon></span>
            <span class="sn">${this.t(canSearch(st) && c.browse?.search !== false ? "audio.browse_search" : "audio.browse")}</span>
          </button>`
        : undefined,
    })}
    ${where
      ? renderFloat({
          id: "au-where",
          label: this.t("audio.play_on"),
          content: renderPresets({
            items: players.map((p) => ({ name: this.playerName(p), value: 0, valueText: "" })),
            activeIndex: -1,
            label: this.t("audio.play_on"),
            onSelect: (_it, i) => {
              closeFloat(this, "au-where");
              if (this.favPick) void playMedia(this.hass, players[i].entity, this.favPick);
              if (i !== this.pIdx) this.pickPlayer(i);
            },
          }),
        })
      : nothing}`;
  }

  /** Co hraje Kodi (jen u přehrávače z integrace Kodi, když hraje). */
  protected kodiNow(): KodiNow | undefined {
    return this.isPlaying() ? this.kodi.now() : undefined;
  }

  /** Poloha a délka: z HA, u Kodi z Kodi (HA délku živého vysílání nezná). */
  private position(): { pos: number; dur: number } | undefined {
    const st = this.stateOf(this.playId());
    return kodiPosition(this.kodiNow(), st?.state === "playing") ?? mediaPosition(st);
  }

  protected cover(): string | undefined {
    const kodi = this.kodiNow()?.image;
    if (kodi) return kodi;
    const p = this.stateOf(this.playId())?.attributes?.entity_picture;
    // Záložní obrázek (playback.fallback), když přehrávač obal nemá: karta nemění výšku ani vzhled.
    return typeof p === "string" && p ? p : safeImage(this.ac.playback?.fallback);
  }

  protected playbackShown(): boolean {
    const c = this.ac;
    const show = c.playback?.show ?? "playing";
    if (show === "never" || c.elements?.playback === false) return false;
    if (show === "always") return true;
    const st = this.stateOf(this.playId());
    return (this.isPlaying(st) && (typeof st?.attributes?.media_title === "string" || !!this.kodiNow())) || this.tvScreen();
  }

  /** Co je na obrazovce podle integrace: název aplikace a její technické jméno. */
  protected screenIds(): unknown[] {
    const st = this.stateOf(this.playId());
    return [st?.attributes?.app_name, st?.attributes?.app_id || this.stateOf(this.ac.tv?.remote)?.attributes?.current_activity];
  }

  /** Zapnutá televize, která hlásí jen spuštěnou aplikaci nebo vysílání (Android TV): ukázat aspoň to (25. 12. 2026). */
  protected tvScreen(): boolean {
    const st = this.stateOf(this.playId());
    return (!!this.ac.tv || st?.attributes?.device_class === "tv") && !!this.appName();
  }

  // ---------- kanály z Kodi ----------

  /** Kodi z karty: hlavní přehrávač, nebo některý z dalších (i když právě neběží). */
  private channelsEntity(): string | undefined {
    if (this.ac.channels?.show !== true && this.ac.layout !== "channels") return undefined;
    return this.channelIds().find((id) => isKodi(this.hass, id));
  }

  private channelsVisible(): boolean {
    const c = this.ac;
    if (c.layout === "channels") return true;
    if (c.layout === "compact" || c.layout === "minimal") return false;
    const d = c.channels?.display ?? "popup";
    return d === "card" || (d === "expand" && this.chOpen);
  }

  private channelsView(full = false): TemplateResult {
    const id = this.channelsEntity();
    const st = this.stateOf(id);
    const now = this.playId() === id ? this.kodiNow() : undefined;
    const remote = this.ac.channels?.remote ?? this.ac.tv?.remote;
    return this.chList.render({
      cfg: { ...this.ac.channels, remote: remote && tvPlatform(this.hass, remote) === "androidtv_remote" ? remote : undefined },
      hass: this.hass,
      host: this,
      t: (k, v) => this.t(k, v),
      playing: now?.live ? (now.channel ?? undefined) : undefined,
      running: !!st && !["off", "unavailable", "unknown"].includes(st.state),
      ask: (text) => this.confirm.ask(text),
      full,
    });
  }

  /** Tlačítko Kanály (okno nebo rozbalení), nebo seznam přímo na kartě. */
  private channelsPart(): unknown {
    const c = this.ac;
    const id = this.channelsEntity();
    if (!id || c.elements?.channels === false || c.layout === "compact" || c.layout === "minimal") return nothing;
    const display = c.channels?.display ?? "popup";
    if (display === "card") return this.channelsView();
    const now = this.playId() === id ? this.kodiNow() : undefined;
    const tap = () => {
      if (display === "expand") {
        this.chOpen = !this.chOpen;
        this.requestUpdate();
        return;
      }
      openPopup({
        id: `vi-channels-${id}`,
        title: this.t("audio.ch_title", { name: this.cardTitle() }),
        hass: this.hass,
        cards: [{ ...this.raw, entity: id, players: undefined, tv: undefined, type: `custom:${MEDIA_CARD_TYPE}`, layout: "channels", channels: { ...c.channels, remote: c.channels?.remote ?? c.tv?.remote } }],
      });
    };
    return html`<button type="button" class="lt-menu ${this.chOpen ? "open" : ""}" part="channels-button" aria-haspopup=${display === "popup" ? "dialog" : nothing} aria-expanded=${display === "expand" ? (this.chOpen ? "true" : "false") : nothing} @click=${tap}>
        <vi-icon .icon=${"mdi:television-guide"} still></vi-icon><span>${this.t("audio.channels")}</span><b>${now?.live ? (now.channel ?? "") : ""}</b><span class="lt-chev" aria-hidden="true">›</span>
      </button>
      ${display === "expand" && this.chOpen ? this.channelsView() : nothing}`;
  }

  /** Název spuštěné aplikace, když přehrávač název pořadu nehlásí (Android TV hlásí jen aplikaci). */
  protected appName(): string | undefined {
    const st = this.stateOf(this.playId());
    if (!st || ["off", "standby", "unavailable", "unknown"].includes(st.state)) return undefined;
    const id = this.screenIds()[1];
    const own = this.ac.tv?.apps?.find((a) => a?.name && ((a.activity && a.activity === id) || (a.source && a.source === st.attributes?.source)));
    return own?.name ?? screenLabel(this.screenIds(), (k) => this.t(k));
  }

  /** Název toho, co hraje: pořad z Kodi, z HA, jinak spuštěná aplikace. */
  protected playTitle(): string | undefined {
    const title = this.stateOf(this.playId())?.attributes?.media_title;
    return this.kodiNow()?.title || (typeof title === "string" && title ? title : this.appName());
  }

  /** Logo a název stanice nad názvem pořadu, popis až po ťuknutí (karta Televize). */
  protected stationFirst(): boolean {
    return false;
  }

  /** Pořad, u kterého je rozbalený popis; jiný pořad ho zase sbalí. */
  private plotOf?: string;

  /** Stanice, pod ní pořad a následující; popis každého z nich ukáže ťuknutí na jeho název (O335–O342). */
  private stationMeta(k: KodiNow, title: string, sub: string, next: string): TemplateResult {
    const row = (text: string, part: string, about: string | null | undefined) => {
      const open = !!about && this.plotOf === `${part}|${text}`;
      const big = part === "media-title";
      if (!about) return big ? html`<b part=${part}>${text}</b>` : html`<span part=${part}>${text}</span>`;
      return html`<button type="button" class="mplot ${big ? "big" : ""}" part=${part} aria-expanded=${open ? "true" : "false"} title=${this.t("audio.pb_kodi_plot")} @click=${() => ((this.plotOf = open ? undefined : `${part}|${text}`), this.requestUpdate())}><span>${text}</span><vi-icon icon=${open ? "mdi:chevron-up" : "mdi:chevron-down"} still></vi-icon></button>
        ${open ? html`<p class="full" part=${big ? "media-plot" : "media-next-plot"}>${about}</p>` : nothing}`;
    };
    const plots = this.ac.playback?.plot === true;
    return html`<div class="meta">
      ${k.live && k.channel
        ? html`<div class="station" part="station">${k.logo ? html`<img part="station-logo" src=${k.logo} alt="" @load=${(e: Event) => ((e.target as HTMLElement).hidden = false)} @error=${(e: Event) => ((e.target as HTMLElement).hidden = true)} />` : nothing}<span part="media-artist">${k.channel}</span></div>`
        : nothing}
      ${row(title, "media-title", plots ? k.plot : undefined)}
      ${sub ? html`<span part="media-artist">${sub}</span>` : nothing}
      ${next ? row(`${this.t("tv.next")}: ${next}`, "media-next", plots ? k.next?.plot : undefined) : nothing}
    </div>`;
  }

  protected meta(): TemplateResult {
    const a = this.stateOf(this.playId())?.attributes ?? {};
    const k = this.kodiNow();
    const pb = this.ac.playback;
    const title = this.playTitle() ?? this.t("audio.nothing");
    const sub = k ? [kodiSub(k), pb?.source ? k.source : undefined].filter(Boolean).join(" · ") : [a.media_artist, a.media_album_name].filter((x) => typeof x === "string" && x).join(" · ");
    const at = k?.next?.start ? new Date(k.next.start) : undefined;
    const time = at && Number.isFinite(at.getTime()) ? at.toLocaleTimeString(this.hass?.locale?.language ?? this.hass?.language, { hour: "numeric", minute: "2-digit" }) : "";
    const next = pb?.next && k?.next ? [time, k.next.title].filter(Boolean).join(" ") : "";
    if (this.stationFirst() && k) return this.stationMeta(k, title, [kodiSub({ ...k, channel: k.live ? null : k.channel }), pb?.source ? k.source : undefined].filter(Boolean).join(" · "), next);
    return html`<div class="meta"><b part="media-title">${title}</b>${sub ? html`<span part="media-artist">${sub}</span>` : nothing}${next ? html`<span part="media-next">${next}</span>` : nothing}${pb?.plot && k?.plot ? html`<p part="media-plot">${k.plot}</p>` : nothing}</div>`;
  }

  protected extraPart(p: CardSection): unknown {
    const c = this.ac;
    const st = this.stateOf(this.activeEntity());
    const off = !st || st.state === "unavailable";
    if (p === "device") {
      if (!c.device_image || c.layout === "compact") return nothing;
      const n = this.num(this.activeEntity(), "dial");
      const offNow = !st || st.state === "off" || st.state === "standby";
      const v = this.dialPreviewValue() ?? n?.value;
      return html`<div class="dev" part="device">
        <img class="devimg" src=${c.device_image} alt="" />
        <div class="big" part="value">${offNow ? this.t("card.off_short") : v !== undefined ? html`${v}<small>%</small>` : "—"}</div>
        <div class="lbl">${this.t("audio.volume")}</div>
        ${n ? html`<div class="glow"><i style="width: ${(((v ?? 0) - n.min) / (n.max - n.min || 1)) * 100}%"></i></div>` : nothing}
        ${this.volumeButtons()}
      </div>`;
    }
    if (p === "volpresets") {
      const list = Array.isArray(c.volume?.presets) ? c.volume!.presets.filter((x) => x && Number.isFinite(Number(x.value))) : [];
      const n = this.num(this.activeEntity(), "dial");
      if (!list.length || !n || c.layout === "compact") return nothing;
      return renderModes({
        items: list.map((x, i) => ({ id: String(i), label: `${x.name} ${x.value} %` })),
        active: String(list.findIndex((x) => Math.abs(Number(x.value) - n.value) < 1)),
        label: this.t("audio.vol_presets"),
        width: c.buttons?.width,
        animate: c.buttons?.animate,
        disabled: off,
        onSelect: (id) => void this.setNumber(this.activeEntity(), "dial", Number(list[Number(id)].value)),
      });
    }
    if (p === "eq") {
      if (!this.hasEq() || c.layout === "compact") return nothing;
      this.loadEq();
      const display = c.eq?.display ?? "popup";
      const listFloat = display === "list" || c.eq?.hold === "list"
        ? floatSupported
          ? renderFloat({
              id: "au-eq",
              label: this.t("audio.eq_presets"),
              content: renderPresets({
                items: this.eqPresetList().map((x) => ({ name: x.name, value: 0, valueText: "" })),
                activeIndex: this.eqPresetList().findIndex((x) => x.active),
                label: this.t("audio.eq_presets"),
                onSelect: (_i, i) => {
                  closeFloat(this, "au-eq");
                  this.eqPresetList()[i].pick();
                },
              }),
            })
          : nothing
        : nothing;
      return html`${display === "card" || (display === "expand" && this.eqOpen) ? this.eqPanel() : nothing}${listFloat}`;
    }
    if (p === "group") {
      const me = this.stateOf(c.entity);
      if (c.group?.show !== true || !hasFeature(me, MP.GROUPING) || c.layout === "compact") return nothing;
      const members = Array.isArray(me?.attributes?.group_members) ? (me!.attributes.group_members as string[]) : [];
      const all = Object.keys(this.hass?.states ?? {}).filter((id) => id.startsWith("media_player.") && id !== c.entity && hasFeature(this.stateOf(id), MP.GROUPING));
      const cands = Array.isArray(c.group?.candidates) && c.group!.candidates.length ? c.group!.candidates.filter((id) => all.includes(id)) : all;
      if (!cands.length) return nothing;
      return html`<div class="grp" part="group"><span class="flabel">${this.t("audio.group")}</span>
        <div class="eqpre">${cands.map((id) => {
          const on = members.includes(id);
          const name = (this.stateOf(id)?.attributes?.friendly_name as string | undefined) ?? id;
          return html`<span class="eqc ${on ? "on" : ""}"><button type="button" aria-pressed=${on ? "true" : "false"} @click=${() =>
            void (on ? this.callService("media_player", "unjoin", { entity_id: id }) : this.callService("media_player", "join", { entity_id: c.entity, group_members: [id] }))}>${name}</button></span>`;
        })}</div>${c.group?.volumes === true ? this.memberVolumes(members) : nothing}</div>`;
    }
    if (p === "tv" || ((p === "tvguard" || p === "tvbuttons" || p === "tvapps") && this.tvSplit())) {
      // Karta Televize dává zámek, ovladač, tlačítka a aplikace jako samostatné části (O345).
      const has = (x: CardSection) => !this.tvSplit() || p === x;
      const tvc = c.tv;
      const g = tvc?.guard;
      if (!tvc || (!tvc.image_entity && !this.tvRemoteOn() && !tvc.apps?.length && !g?.lock && !g?.timer) || c.layout === "compact") return nothing;
      const pic = tvc.image_entity ? this.stateOf(tvc.image_entity)?.attributes?.entity_picture : undefined;
      const st = this.stateOf(c.entity);
      const apps = tvc.apps ?? [];
      if (p === "tvguard" && !g?.lock && !g?.timer) return nothing;
      if (p === "tvapps" && !apps.length) return nothing;
      if (p === "tvbuttons" && (!this.tvRemoteOn() || !remoteButtons({ control: tvc.control === "pad" ? "pad" : "arrows", buttons: tvc.buttons }).length)) return nothing;
      if (p === "tv" && this.tvSplit() && !this.tvRemoteOn() && !tvc.image_entity) return nothing;
      const guard = g && has("tvguard")
        ? renderTvGuard({
            cfg: g,
            link: this.tvGuard,
            hass: this.hass,
            remote: tvc.remote,
            id: "au-tvg",
            t: (k, v) => this.t(k, v),
            ask: (text) => this.confirm.ask(text),
            switchLook: switchLook((n) => this.tokenValue(n)),
            host: this,
          })
        : nothing;
      return html`${guard}${typeof pic === "string" && pic && has("tv") ? html`<img class="tvimg" part="tv-image" src=${pic} alt="" />` : nothing}
        ${this.tvRemoteOn() && (has("tv") || has("tvbuttons"))
          ? renderTvRemote({
              only: this.tvSplit() ? (p === "tv" ? "control" : "buttons") : undefined,
              control: tvc.control === "pad" ? "pad" : "arrows",
              lock: tvc.lock ?? "tap",
              pad: this.tvPad,
              buttons: tvc.buttons,
              label: (k) => this.t(k),
              send: (k) => this.tvSend(k),
              sendCommand: (cmd) => void this.callService("remote", "send_command", { entity_id: tvc.remote, command: cmd }),
              muted: st?.attributes?.is_volume_muted === true,
            })
          : nothing}
        ${apps.length && has("tvapps")
          ? html`<div class="tvapps" part="tv-apps">${this.appsRow(apps, apps.findIndex((a) => !!a.source && a.source === st?.attributes?.source))}</div>`
          : nothing}`;
    }
    if (p === "viz") return c.viz?.kind && c.viz.kind !== "none" && c.layout !== "compact" ? this.viz(c.viz.kind) : nothing;
    if (p === "players") return c.layout === "compact" ? nothing : this.playerSwitch();
    if (p === "zones") {
      const z = this.zoneList();
      if (z.length < 2 || c.elements?.zones === false || c.layout === "compact") return nothing;
      return html`<div class="zones">${this.segment(
        [
          ...z.map((x, i) => ({ label: x.name, active: this.zone === i, pick: () => ((this.zone = i), this.requestUpdate()) })),
          { label: this.t("audio.zone_all"), active: this.zone === "all", pick: () => ((this.zone = "all"), this.requestUpdate()) },
        ],
        this.t("audio.zones"),
      )}</div>`;
    }
    if (p === "volume") {
      // Bez kruhu (přehrávač umí jen krok hlasitosti): − / ztlumení / + samostatně.
      if (this.num(this.activeEntity(), "dial") || c.layout === "compact" || c.elements?.stepper === false) return nothing;
      if (!hasFeature(st, MP.VOLUME_STEP) && !hasFeature(st, MP.VOLUME_MUTE)) return nothing;
      return html`<div class="vsteps">${this.volumeButtons()}</div>`;
    }
    if (p === "more") {
      const list = this.sources();
      if (list.length <= this.sourceMax() || c.presets === false || c.layout === "compact" || c.presets_layout === "wheel") return nothing;
      const cur = this.stateOf(this.sourceEntity())?.attributes?.source;
      const pick = (s: string) => {
        if (floatSupported) closeFloat(this, "au-src");
        void this.callService("media_player", "select_source", { entity_id: this.sourceEntity(), source: s });
      };
      return html`<button type="button" class="lt-menu" aria-haspopup="dialog" @click=${(e: Event) => floatSupported && toggleFloat(e.currentTarget as HTMLElement, "au-src")}>
          <span>${this.t("audio.sources_more")}</span><b>${typeof cur === "string" ? this.sourceName(cur) : ""}</b><span class="lt-chev" aria-hidden="true">›</span>
        </button>
        ${floatSupported
          ? renderFloat({
              id: "au-src",
              label: this.t("audio.sources"),
              content: renderPresets({ items: list.map((s) => ({ name: this.sourceName(s), value: 0, valueText: "" })), activeIndex: list.indexOf(String(cur)), label: this.t("audio.sources"), onSelect: (_i, i) => pick(list[i]) }),
            })
          : nothing}`;
    }
    if (p === "modes") {
      const all = Array.isArray(st?.attributes?.sound_mode_list) ? (st!.attributes.sound_mode_list as string[]) : [];
      const list = pickOrder(all, c.sound_modes?.list);
      if (c.sound_modes?.show === false || c.elements?.modes === false || c.layout === "compact" || list.length < 2 || !hasFeature(st, MP.SOUND_MODE)) return nothing;
      return renderModes({
        items: list.map((m) => ({ id: m, label: this.modeName(m) })),
        active: typeof st?.attributes?.sound_mode === "string" ? (st.attributes.sound_mode as string) : undefined,
        label: this.t("audio.sound_modes"),
        width: c.buttons?.width,
        animate: c.buttons?.animate,
        lang: this.hass?.locale?.language ?? this.hass?.language,
        disabled: off || st?.state === "off",
        onSelect: (m) => void this.callService("media_player", "select_sound_mode", { entity_id: this.activeEntity(), sound_mode: m }),
      });
    }
    if (p === "channels") return this.channelsPart();
    if (p === "favorites") return c.layout === "compact" ? nothing : this.favoritesPart();
    if (p === "playback") {
      if (!this.playbackShown() || c.layout === "compact") return nothing;
      const img = c.playback?.cover !== false ? this.cover() : undefined;
      return html`<div class="now" part="playback">
        ${img ? html`<img class="art" part="cover" src=${img} alt="" />` : this.tvScreen() ? html`<span class="art scr" part="cover" aria-hidden="true"><vi-icon .icon=${screenIcon(this.screenIds())} .on=${true} still></vi-icon></span>` : nothing}
        <div class="side">${this.meta()}${this.transport()}</div>
        ${this.seekBar()}
        ${this.queueRow()}
      </div>`;
    }
    return super.extraPart(p);
  }

  /** Úroveň zvuku 0–1 pro vizualizaci: z entity mikrofonu (dB nebo %), jinak z hlasitosti. */
  private level(): number {
    const v = this.ac.viz;
    if (v?.entity) {
      const st = this.stateOf(v.entity);
      const n = Number(st?.state);
      if (Number.isFinite(n)) {
        const unit = String(st?.attributes?.unit_of_measurement ?? "");
        return Math.min(1, Math.max(0, unit.includes("dB") ? (n + 60) / 60 : unit === "%" ? n / 100 : n > 1 ? n / 100 : n));
      }
    }
    const vol = Number(this.stateOf(this.ac.entity)?.attributes?.volume_level);
    return Number.isFinite(vol) ? 0.35 + vol * 0.65 : 0.6;
  }

  /** Spektrum z entity (atribut se seznamem čísel), jinak nic (pohyb je ozdobný). */
  private spectrum(): number[] | undefined {
    const v = this.ac.viz;
    if (!v?.entity) return undefined;
    const a = this.stateOf(v.entity)?.attributes ?? {};
    const raw = a[v.attribute ?? ""] ?? a.spectrum ?? a.bands ?? a.levels;
    if (!Array.isArray(raw) || !raw.length) return undefined;
    const nums = raw.map(Number).filter(Number.isFinite);
    const max = Math.max(...nums, 1);
    return nums.map((x) => Math.max(0, x) / max);
  }

  /** Vizualizace: sloupce, vlna, kruh nebo jemně v pozadí; hýbe se jen při hraní (a ne při omezeném pohybu). */
  private viz(kind: string): TemplateResult {
    const playing = this.stateOf(this.ac.entity)?.state === "playing";
    const spec = this.spectrum();
    const amp = this.level();
    const n = kind === "ring" ? 36 : kind === "bg" ? 32 : 24;
    const bars = Array.from({ length: n }, (_, i) => {
      const h = spec ? spec[Math.floor((i / n) * spec.length)] ?? 0 : undefined;
      // Pevné „náhodné“ zpoždění a rychlost (stejné při každém vykreslení).
      const d = ((i * 37) % 23) / 23;
      const bar = html`<i style="--_h: ${h !== undefined ? h.toFixed(2) : ""}; animation-delay: -${(d * 1.2).toFixed(2)}s; animation-duration: ${(0.6 + ((i * 53) % 17) / 24).toFixed(2)}s"></i>`;
      // Kruh: každý paprsek ve vlastním natočeném rámečku, sloupec roste od středu ven.
      return kind === "ring" ? html`<span style="rotate: ${((i * 360) / n).toFixed(1)}deg">${bar}</span>` : bar;
    });
    const cls = `viz ${kind} ${playing ? "play" : ""} ${spec ? "spec" : ""}`;
    if (kind === "wave")
      return html`<svg class=${cls} part="viz" viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden="true" style="--_amp: ${amp.toFixed(2)}">
        <path class="w1" d="M0 35 C25 5 50 65 75 35 S125 5 150 35 S200 65 225 35 S275 5 300 35"></path>
        <path class="w2" d="M0 35 C25 55 50 15 75 35 S125 55 150 35 S200 15 225 35 S275 55 300 35"></path>
      </svg>`;
    // Kruh: paprsky kolem obalu (nebo ikony přehrávače).
    const img = kind === "ring" ? this.cover() : undefined;
    const center = kind === "ring" ? html`<span class="ctr">${img ? html`<img src=${img} alt="" />` : html`<vi-icon .icon=${this.ac.icon || "mdi:music"} still></vi-icon>`}</span>` : nothing;
    return html`<div class=${cls} part="viz" aria-hidden="true" style="--_amp: ${amp.toFixed(2)}">${bars}${center}</div>`;
  }

  connectedCallback(): void {
    super.connectedCallback();
    // Průběh skladby se při hraní posouvá každou sekundu.
    this.tick = window.setInterval(() => {
      if (this.isPlaying() && this.stateOf(this.playId())?.state === "playing" && this.position()) this.requestUpdate();
      else if (this.tvGuard.left()) this.requestUpdate("tvGuard");
    }, 1000);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.tick) window.clearInterval(this.tick);
    this.tvGuard.stop();
    this.kodi.stop();
    this.chList.stop();
  }

  private sleepChecked = "";
  /** Další skladba z fronty Music Assistant (návrh 34, bod 4): klíč = přehrávač|skladba. */
  private nextKey = "";
  private nextItem?: string;

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    // Časovač vypnutí nastavený jinde (jiné zařízení): zjistit konec jednou za přehrávač.
    const id = this.ac.entity ?? "";
    if (this.ac.sleep === true && this.hass?.callWS && this.sleepChecked !== id) {
      this.sleepChecked = id;
      void this.hass
        .callWS<{ end: number }>({ type: "vi/sleep/get", entity_id: id })
        .then((r) => {
          this.sleepEnd = Number(r?.end) || 0;
          this.requestUpdate();
        })
        .catch(() => undefined);
    }
    this.loadNext();
  }

  // ---------- Music Assistant: fronta a přehrát jinde (návrh 34, body 4 a 5) ----------

  /** Má Music Assistant danou službu (fronta / přesun)? */
  /**
   * Ukázat ovladač TV: je zadaný remote, nebo LG webOS / Android TV přes ADB (ovládají se přes přehrávač)
   * a uživatel si ovládání zapnul (tv.control), aby stávající karty LG nedostaly šipky samy.
   */
  private tvRemoteOn(): boolean {
    const c = this.ac;
    const tvc = c.tv;
    if (!tvc) return false;
    if (tvc.remote) return true;
    const p = tvPlatform(this.hass, undefined, c.entity, tvc.platform);
    return (p === "webostv" || p === "androidtv") && !!tvc.control && tvc.control !== "none";
  }

  /** Kodi, které je právě na obrazovce televize; klávesy pak jdou přímo do něj. */
  private kodiOnScreen(): string | undefined {
    const c = this.ac;
    const app = this.stateOf(c.entity)?.attributes?.app_id || (c.tv?.remote ? this.stateOf(c.tv.remote)?.attributes?.current_activity : undefined);
    if (app !== "org.xbmc.kodi" || !this.hass?.services?.kodi?.call_method) return undefined;
    return this.channelIds().find((id) => isKodi(this.hass, id) && !["off", "unavailable", "unknown"].includes(this.hass?.states?.[id!]?.state ?? "off"));
  }

  /** Klávesa ovladače TV podle integrace (parts/tv-remote.ts). */
  private tvSend(k: TvKey): void {
    const c = this.ac;
    const tvc = c.tv ?? {};
    // Hmatová odezva jen u pohybu (šipky, touchpad): krok jemně, OK a Zpět výrazněji.
    if (tvc.haptic === true && NAV_KEYS.has(k)) haptic(k === "select" ? "medium" : k === "back" ? "heavy" : "light");
    const kodi = tvc.commands?.[k] ? undefined : this.kodiOnScreen();
    const call = (kodi && kodiKeyCall(k, kodi, ["playing", "paused", "buffering"].includes(this.stateOf(kodi)?.state ?? ""))) || tvKeyCall(k, {
      platform: tvPlatform(this.hass, tvc.remote, c.entity, tvc.platform),
      remote: tvc.remote,
      media: c.entity,
      commands: tvc.commands,
      muted: this.stateOf(c.entity)?.attributes?.is_volume_muted === true,
    });
    if (call) void this.callService(call.domain, call.service, call.data);
  }

  /** Řada aplikací; karta Televize ji kreslí jako ikony. */
  protected appsRow(apps: TvApp[], active: number): TemplateResult {
    return renderPresets({
      items: apps.map((a, i) => ({ name: a.name, valueText: "", value: i, icon: a.icon ?? "mdi:application-outline", still: true, plain: true })),
      activeIndex: active,
      label: this.t("audio.tv_apps"),
      inline: true,
      onSelect: (_p, i) => this.tvApp(apps[i]),
    });
  }

  /** Aplikace TV: Android TV spustí activity přes ovladač, jinak výběr zdroje přehrávače. */
  protected tvApp(a: TvApp | undefined): void {
    const c = this.ac;
    if (!a) return;
    if (a.activity && c.tv?.remote) void this.callService("remote", "turn_on", { entity_id: c.tv.remote, activity: a.activity });
    else if (a.source && c.entity) void this.callService("media_player", "select_source", { entity_id: c.entity, source: a.source });
  }

  private hasMa(service: string): boolean {
    return !!this.hass?.services?.music_assistant?.[service];
  }

  /** Další skladba z fronty: zjistí se při změně skladby (služba get_queue s odpovědí). */
  private loadNext(): void {
    const c = this.ac;
    const st = this.stateOf(c.entity);
    if (c.playback?.queue !== true || !this.hasMa("get_queue") || !this.hass?.callWS || !st) return;
    const key = `${c.entity}|${String(st.attributes?.media_title ?? "")}|${String(st.attributes?.media_content_id ?? "")}`;
    if (key === this.nextKey) return;
    this.nextKey = key;
    type Item = { name?: string; media_item?: { name?: string; artists?: { name?: string }[] } } | null;
    void this.hass
      .callWS<{ response?: Record<string, { next_item?: Item }> }>({
        type: "call_service",
        domain: "music_assistant",
        service: "get_queue",
        target: { entity_id: c.entity },
        return_response: true,
      })
      .then((r) => {
        const n = r?.response?.[c.entity ?? ""]?.next_item;
        const artist = n?.media_item?.artists?.[0]?.name;
        const name = n?.media_item?.name ?? n?.name;
        this.nextItem = name ? (artist && name !== n?.name ? `${name} · ${artist}` : name) : undefined;
        this.requestUpdate();
      })
      .catch(() => {
        this.nextItem = undefined;
      });
  }

  /** Řádek pod přehráváním: Další skladba (klepnutím přeskočit) a Přehrát jinde. */
  private queueRow(): TemplateResult | typeof nothing {
    const c = this.ac;
    const next = c.playback?.queue === true && this.nextItem ? this.nextItem : undefined;
    const others =
      c.playback?.move === true && this.hasMa("transfer_queue")
        ? Object.keys(this.hass?.states ?? {}).filter(
            (id) => id.startsWith("media_player.") && id !== c.entity && this.stateOf(id)?.state !== "unavailable" && (this.hass?.entities?.[id] as { platform?: string } | undefined)?.platform === "music_assistant",
          )
        : [];
    if (!next && !others.length) return nothing;
    const nameOf = (id: string) => (this.stateOf(id)?.attributes?.friendly_name as string | undefined) ?? id;
    return html`<div class="qrow" part="queue">
      ${next
        ? html`<button type="button" class="qnext" aria-label=${`${this.t("audio.queue_next")}: ${next}`} @click=${() => void this.callService("media_player", "media_next_track", { entity_id: c.entity })}>
            <vi-icon .icon=${"mdi:playlist-music"} still></vi-icon><small>${this.t("audio.queue_next")}</small><span>${next}</span>
          </button>`
        : html`<span></span>`}
      ${others.length
        ? html`<button type="button" class="stp" aria-label=${this.t("audio.move")} aria-haspopup="dialog" @click=${(ev: Event) => floatSupported && toggleFloat(ev.currentTarget as HTMLElement, "au-move")}>
              <vi-icon .icon=${"mdi:cast-audio-variant"} still></vi-icon>
            </button>
            ${floatSupported
              ? renderFloat({
                  id: "au-move",
                  label: this.t("audio.move"),
                  content: renderPresets({
                    items: others.map((id, i) => ({ name: nameOf(id), value: i, valueText: "" })),
                    activeIndex: -1,
                    label: this.t("audio.move"),
                    onSelect: (it) => {
                      closeFloat(this, "au-move");
                      void this.callService("music_assistant", "transfer_queue", { entity_id: others[Number(it.value)], source_player: c.entity });
                    },
                  }),
                })
              : nothing}`
        : nothing}
    </div>`;
  }

  /** Přehrávač s kruhovým ovladačem (varianta): ovladač vedle obalu, pod ním ⏮ ⏯ ⏭, dole průběh. */
  private playerDial(): TemplateResult {
    const c = this.ac;
    const n = this.num(this.activeEntity(), "dial");
    const on = this.mainStatus() === "on";
    return html`<div class="pdial">
      ${n
        ? renderDial(
            {
              ...n,
              active: on,
              offText: this.t("card.off_short"),
              caption: this.textShown("dial_name") ? (c.dial_name ?? this.dialNameDefault()) : "",
              label: c.dial_name ?? this.dialNameDefault(),
              minLabel: "",
              maxLabel: "",
              minIcon: "mdi:volume-low",
              maxIcon: "mdi:volume-high",
              disabled: this.mainStatus() === "unavailable",
              pending: this.isHolding("dial"),
              stroke: this.sizeOf(c.sizes?.dial, "size-dial-stroke"),
              look: this.dialLookFor("volume"),
              ...this.dialExtra(),
            },
            this.dial,
          )
        : nothing}
      ${this.transport(true)}
    </div>`;
  }

  /** Tlačítko EQ (a časovač) v Přehrávači. */
  private eqButtonRow(): TemplateResult | typeof nothing {
    const eq = this.eqButton();
    const sl = this.sleepButton();
    if (eq === nothing && sl === nothing) return nothing;
    return html`<div class="prow">${sl}${eq}</div>${this.extraPart("eq")}`;
  }

  /** Poměr stran obrázku pro kartu Televize: rámeček se mu přizpůsobí, nic se neořízne (O339). */
  private fitArt = (e: Event): void => {
    const i = e.target as HTMLImageElement;
    if (i.naturalWidth && i.naturalHeight) i.parentElement?.style.setProperty("--_ar", String(i.naturalWidth / i.naturalHeight));
  };

  /** Velký přehrávač: obal, vedle něj název, ⏮ ⏯ ⏭, průběh a hlasitost (podoba Přehrávač a karta Televize). */
  protected bigPlayer(o: { title: string; icon: string; on: boolean; art: ReturnType<typeof press>; img?: string; meta: boolean; controls: boolean; volume: boolean; steps?: TemplateResult }): TemplateResult {
    const ip = o.art;
    const pl = this.ac.player;
    const size = Number(pl?.cover_size);
    const wide = pl?.cover === "top" || pl?.cover === "bottom";
    const cover = size > 0 ? `--_cover:${Math.min(wide ? 100 : 60, Math.max(15, size))}%` : "";
    return html`<div class="pl" style=${cover}>
        <div class="art" part="cover" role="button" tabindex="0" aria-label=${o.title} @pointerdown=${ip.down} @pointermove=${ip.move} @pointerup=${ip.up} @pointercancel=${ip.up} @click=${ip.click} @contextmenu=${ip.contextmenu} @keydown=${ip.keydown}>
          ${o.img ? html`<img src=${o.img} alt="" @load=${this.fitArt} />` : html`<vi-icon .icon=${this.tvScreen() ? screenIcon(this.screenIds()) : o.icon} ?on=${o.on}></vi-icon>`}
        </div>
        <div class="side">
          ${o.meta ? this.meta() : nothing}
          ${o.steps ? html`<div class="tctl">${o.controls ? this.transport(true) : nothing}${o.steps}</div>` : o.controls ? this.transport(true) : nothing}
          ${this.seekBar()}
          ${o.volume ? this.volumeRow() : nothing}
        </div>
      </div>`;
  }

  /** Text velké hodnoty v minimalistické podobě: hlasitost, nebo pomlčka, když ji přehrávač nehlásí. */
  protected minimalText(volume?: string): string {
    return volume ?? "—";
  }

  /** Minimalistická (dlaždice s hlasitostí a − / +) a Přehrávač; ostatní podoby ze základu. */
  protected renderCard(): TemplateResult {
    const c = this.ac;
    if (c.layout === "eq") {
      // Okno ekvalizéru (popup): jen panel ekvalizéru.
      this.loadEq();
      return html`<div class="card audio eqonly" part="card" style=${this.cardStyle() + this.selBgStyle()}>${this.eqPanel()}</div>`;
    }
    if (c.layout === "browse") {
      // Okno Procházet a Hledat (popup): přehraje na přehrávači karty.
      const id = c.entity ?? "";
      if (!this.browser.forEntity(id) && this.hass) void this.browser.open(this.hass, id, c.browse?.root);
      return html`<div class="card audio browseonly" part="card" style=${this.cardStyle() + this.selBgStyle()}>
        ${this.browser.render({ hass: this.hass, search: c.browse?.search !== false && canSearch(this.stateOf(id)), t: (k) => this.t(k), onPick: (it) => void playMedia(this.hass, id, it) })}
      </div>`;
    }
    if (c.layout === "channels") {
      // Okno Kanály (popup).
      return html`<div class="card audio channelsonly" part="card" style=${this.cardStyle() + this.selBgStyle()}>
        ${this.channelsView(true)}
        ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
      </div>`;
    }
    if (c.layout !== "minimal" && c.layout !== "player") return super.renderCard();
    const status = this.mainStatus();
    if (status === "none") return this.renderMessage(this.t("card.no_entity"));
    const unavailable = status === "unavailable" || status === "missing";
    const on = status === "on";
    const st = this.stateOf(c.entity);
    const title = this.cardTitle();
    const icon = (status === "off" && c.icon_off) || c.icon || (typeof st?.attributes?.icon === "string" ? st.attributes.icon : "") || "mdi:speaker";
    const info = () => this.openMoreInfo();
    const iconG = this.gestures("icon", c.entity, title, info);
    const nameG = this.gestures("name", c.entity, title, info);
    const tp = press(nameG.tap, nameG.hold);
    const ip = press(iconG.tap, iconG.hold);
    const titles = (state: boolean) => html`<div class="titles" role="button" tabindex="0" @pointerdown=${tp.down} @pointermove=${tp.move} @pointerup=${tp.up} @pointercancel=${tp.up} @click=${tp.click} @contextmenu=${tp.contextmenu} @keydown=${tp.keydown}>
      ${this.textShown("name") ? html`<div class="title" part="title">${title}</div>` : nothing}
      ${state && this.textShown("state") ? html`<div class="status" part="status"><span class="stg"><span class="dot" part="dot"></span><span class="state" part="state">${this.stateText(status)}</span></span></div>` : nothing}
    </div>`;
    if (c.layout === "minimal") {
      const tile = this.tokenValue("icon-visible") === "off" ? nothing : renderTile({ icon, tileOn: on, iconOn: on, tileRanim: this.iconRanim(), classicIcons: this.tokenValue("icon-style") === "classic", image: c.image, title, stateText: "", buttons: [], infoLabel: this.t("card.more") }, iconG.tap, iconG.hold);
      const n = this.num(this.activeEntity(), "dial");
      const off = !st || st.state === "off" || st.state === "standby";
      return html`<div class="card audio ${this.hlClass()} min amin ${on ? "on" : "off"} ${unavailable ? "unavailable" : ""}" part="card" style=${this.cardStyle() + this.selBgStyle()}>
        ${this.statusAt("top", true)}
        <div class="acol">
          <div class="info">${tile}${titles(false)}</div>
          <div class="mv" part="value">${off ? this.t("card.off_short") : this.minimalText(n ? `${this.dialPreviewValue() ?? n.value} %` : undefined)}</div>
          ${this.volumeButtons(false)}
        </div>
        ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
      </div>`;
    }
    if (c.player?.volume === "dial") {
      // varianta (24. 11. 2026): záhlaví, vlevo knoflík se stupnicí a pod ním ⏮ ⏯ ⏭, vpravo obal,
      // dole posuvník skladby a EQ (obal může být i vlevo).
      const powerG = this.gestures("power", c.entity, title, () => void this.togglePower());
      const img = this.cover();
      return html`<div class="card audio ${this.hlClass()} pdcard ${on ? "on" : "off"} ${unavailable ? "unavailable" : ""}" part="card" style=${this.cardStyle() + this.selBgStyle()}>
        ${renderHeader({
          icon,
          tileOn: on,
          iconOn: on,
          tileRanim: this.iconRanim(),
          classicIcons: this.tokenValue("icon-style") === "classic",
          hideIcon: this.tokenValue("icon-visible") === "off",
          image: c.image,
          title,
          hideTitle: !this.textShown("name"),
          stateText: this.stateText(status === "missing" ? "unavailable" : status),
          hideState: !this.textShown("state") && (status === "on" || status === "off"),
          onIconTap: iconG.tap,
          onIconHold: iconG.hold,
          onTitleTap: nameG.tap,
          onTitleHold: nameG.hold,
          infoLabel: this.t("card.more"),
          buttons: [
            {
              id: "power",
              icon: "mdi:power",
              label: on ? this.t("card.turn_off") : this.t("card.turn_on"),
              pressed: on,
              look: switchLook((n) => this.tokenValue(n)),
              texts: { on: this.t("looks.sw_on"), off: this.t("looks.sw_off") },
              hidden: !this.shown("power_button"),
              disabled: unavailable,
              onClick: () => powerG.tap?.(),
              onHold: powerG.hold,
            },
          ],
        })}
        <div class="pdgrid ${c.player?.cover === "left" ? "cleft" : ""}">
          <div class="pdleft">${this.playerDial()}</div>
          <div class="art" part="cover" role="button" tabindex="0" aria-label=${title} @pointerdown=${ip.down} @pointermove=${ip.move} @pointerup=${ip.up} @pointercancel=${ip.up} @click=${ip.click} @contextmenu=${ip.contextmenu} @keydown=${ip.keydown}>
            ${img ? html`<img src=${img} alt="" />` : html`<vi-icon .icon=${icon} ?on=${on}></vi-icon>`}
          </div>
        </div>
        <div class="pdbottom">${this.seekBar()}${this.eqButton()}${this.sleepButton()}</div>
        ${this.extraPart("eq")}
        ${this.channelsPart()}
        ${c.viz?.kind && c.viz.kind !== "none" ? this.viz(c.viz.kind) : nothing}
        ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
      </div>`;
    }
    // Přehrávač: obal vlevo / vpravo / nahoře / dole, vedle něj název, ⏮ ⏯ ⏭, průběh, hlasitost.
    const place: CoverPlace = c.player?.cover ?? "left";
    const img = this.cover();
    return html`<div class="card audio ${this.hlClass()} player cover-${place} ${this.channelsEntity() ? "wch" : ""} ${on ? "on" : "off"} ${unavailable ? "unavailable" : ""}" part="card" style=${this.cardStyle() + this.selBgStyle()}>
      ${this.statusAt("top")}
      ${this.playerSwitch()}
      ${this.bigPlayer({ title, icon, on, art: ip, img, meta: this.playbackShown() || c.playback?.show !== "never", controls: true, volume: true })}
      ${c.viz?.kind && c.viz.kind !== "none" ? this.viz(c.viz.kind) : nothing}
      ${this.eqButtonRow()}
      ${this.channelsPart()}
      ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
    </div>`;
  }

  static styles = [
    ...ViModeCard.styles,
    tvRemoteStyles,
    tvGuardStyles,
    tileStyles,
    playbackStyles,
    progressStyles,
    channelStyles,
    css`
      .zones {
        margin-top: ${tv("space-gap")};
      }
      .players {
        margin-bottom: ${tv("space-gap")};
      }
      .players .lt-seg {
        margin-top: 0;
      }
      .vsteps {
        margin-top: ${tv("space-section")};
      }
      .zones .lt-seg {
        margin-top: 0;
      }
      .stp.mute.on {
        background: var(--vi-color-selected, ${tv("color-light")});
        color: var(--vi-color-on-selected, ${tv("color-on-light")});
      }
      .stp vi-icon,
      .tb vi-icon {
        --vi-icon-size: calc(${tv("size-touch")} * 0.5);
      }
      /* Přehrávání (normální podoba): obal, název, ⏮ ⏯ ⏭ a tenký průběh. */
      .now {
        margin-top: ${tv("space-section")};
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: ${tv("space-gap-small")} ${tv("space-row")};
        align-items: center;
        padding: ${tv("space-panel")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
      }
      /* Obal větší (komentář 465), menší mezera mezi tlačítky a posuvníkem. */
      .now .art {
        width: calc(${tv("size-touch")} * 1.9);
        height: calc(${tv("size-touch")} * 1.9);
        border-radius: ${tv("radius-preset")};
        object-fit: cover;
      }
      .now .art.scr {
        display: grid;
        place-items: center;
        background: ${tv("color-tile")};
        --vi-icon-size: calc(${tv("size-touch")} * 0.9);
      }
      .now .seek {
        grid-column: 1 / -1;
      }
      .side {
        display: grid;
        gap: ${tv("space-row")};
        min-width: 0;
      }
      .meta {
        display: grid;
        min-width: 0;
      }
      .meta p {
        margin: 4px 0 0;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 3;
        overflow: hidden;
      }
      .meta p.full {
        display: block;
        margin: 0;
      }
      .station {
        display: flex;
        align-items: center;
        gap: ${tv("space-row")};
        min-width: 0;
        margin-bottom: 4px;
      }
      .station img {
        flex: none;
        height: 32px;
        max-width: 72px;
        object-fit: contain;
      }
      .station img[hidden] {
        display: none;
      }
      .meta .station span {
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
      }
      .mplot {
        all: unset;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: 4px;
        min-width: 0;
        min-height: 28px;
        cursor: pointer;
        color: ${tv("color-text-muted")};
        --vi-icon-size: 18px;
      }
      .mplot vi-icon {
        flex: none;
      }
      .meta .mplot.big span {
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
        color: ${tv("color-text")};
      }
      .mplot:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        border-radius: ${tv("radius-row")};
      }
      .meta b,
      .meta span {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .meta b {
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
      }
      .meta span {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .transport {
        min-width: 0;
        flex-wrap: wrap;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: ${tv("space-row")};
      }
      .tb {
        width: ${tv("size-touch")};
        height: ${tv("size-touch")};
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 50%;
        border: ${tv("border-width")} solid ${tv("color-border")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        cursor: pointer;
        padding: 0;
      }
      .tb.main {
        background: ${tv("color-light")};
        color: ${tv("color-on-light")};
        border-color: transparent;
      }
      /* Zapnuté (náhodně, opakovat, ztlumeno) bíle jako každé zapnuté tlačítko (O266). */
      .tb.on {
        background: var(--vi-color-selected, ${tv("color-light")});
        color: var(--vi-color-on-selected, ${tv("color-on-light")});
        border-color: transparent;
      }
      .tb:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: ${tv("focus-offset")};
      }
      /* Tenké posuvníky (skladba, hlasitost): dotyková plocha 44 px, viditelná dráha tenká. */
      .seek {
        display: grid;
        gap: 2px;
        min-width: 0;
      }
      .thin {
        -webkit-appearance: none;
        appearance: none;
        width: 100%;
        min-width: 0;
        height: ${tv("size-touch")};
        margin: 0;
        background: transparent;
        cursor: pointer;
      }
      .thin::-webkit-slider-runnable-track {
        height: 6px;
        border-radius: 3px;
        background: linear-gradient(90deg, var(--_state) 0 var(--_p, 0%), ${tv("color-track")} var(--_p, 0%));
      }
      .thin::-webkit-slider-thumb {
        -webkit-appearance: none;
        width: 16px;
        height: 16px;
        margin-top: -5px;
        border-radius: 50%;
        background: ${tv("color-light")};
        box-shadow: ${tv("shadow-control")};
      }
      .thin:disabled {
        cursor: default;
        opacity: 0.6;
      }
      .tm {
        display: flex;
        justify-content: space-between;
        margin-top: -10px;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        font-variant-numeric: tabular-nums;
      }
      .vrow {
        display: flex;
        align-items: center;
        gap: ${tv("space-row")};
      }
      .vrow .thin {
        flex: 1;
        min-width: 0;
      }
      .vrow .thin::-webkit-slider-runnable-track {
        height: 4px;
      }
      .vrow .thin::-webkit-slider-thumb {
        margin-top: -6px;
      }
      .vv {
        min-width: 3.2em;
        text-align: right;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        font-variant-numeric: tabular-nums;
      }
      /* Podoba Přehrávač: obal roste s výškou karty, obsah se přizpůsobí šířce. */
      .card.player {
        height: 100%;
        box-sizing: border-box;
      }
      .pl {
        display: grid;
        grid-template-columns: minmax(0, var(--_cover, 38%)) minmax(0, 1fr);
        gap: ${tv("space-gap")};
        align-items: center;
        height: 100%;
      }
      /* Pod přehrávačem je ještě seznam kanálů: přehrávač si vezme jen zbytek výšky. */
      .card.player.wch {
        display: flex;
        flex-direction: column;
      }
      .wch .pl {
        flex: 1 0 auto;
        height: auto;
      }
      .cover-right .pl {
        grid-template-columns: minmax(0, 1fr) minmax(0, var(--_cover, 38%));
      }
      .cover-right .art {
        order: 2;
      }
      .cover-top .pl,
      .cover-bottom .pl {
        grid-template-columns: minmax(0, 1fr);
      }
      .cover-bottom .art {
        order: 2;
      }
      .pl .art {
        width: 100%;
        aspect-ratio: 1;
        max-height: 100%;
        justify-self: center;
        border-radius: ${tv("radius-panel")};
        overflow: hidden;
        background: ${tv("color-tile")};
        display: grid;
        place-items: center;
        cursor: pointer;
        --vi-icon-size: 40%;
      }
      .cover-top .pl .art,
      .cover-bottom .pl .art {
        max-width: var(--_cover, 70%);
      }
      .pl .art img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      /* Náhodně a opakovat jen na širší kartě (jinak by se tlačítka zalamovala). */
      @container (max-width: 459px) {
        .transport .tb.x {
          display: none;
        }
      }
      .cover-top .transport .tb.x,
      .cover-bottom .transport .tb.x {
        display: grid;
      }
      @container (max-width: 300px) {
        .cover-top .transport .tb.x,
        .cover-bottom .transport .tb.x {
          display: none;
        }
        .pl {
          grid-template-columns: minmax(0, var(--_cover, 30%)) minmax(0, 1fr);
        }
        .transport .tb:not(.main) {
          width: calc(${tv("size-touch")} * 0.85);
          height: calc(${tv("size-touch")} * 0.85);
        }
      }
      /* Minimalistická: hodnota na vlastním řádku, tlačítka pod ní (vše uvnitř dlaždice). */
      .acol {
        display: grid;
        justify-items: center;
        gap: ${tv("space-gap-small")};
        text-align: center;
      }
      .acol .info {
        flex-direction: column;
        align-items: center;
      }
      .mv {
        font-size: ${tv("font-size-title")};
        font-weight: ${tv("font-weight-number")};
        font-variant-numeric: tabular-nums;
      }
      .amin .stepper {
        gap: ${tv("space-panel")};
      }
      /* Tlačítko EQ a časovač vedle − / +. */
      .stp.eqb {
        width: auto;
        min-width: ${tv("size-touch")};
        padding: 0 calc(${tv("space-row")} * 0.8);
        border-radius: calc(${tv("size-touch")} / 2);
        font-size: ${tv("font-size-small")};
        font-weight: ${tv("font-weight-label")};
      }
      .stp.eqb small,
      .stp.sleepb small {
        font-size: 0.8em;
        font-weight: 400;
      }
      .stp.eqb.on,
      .stp.sleepb.on {
        background: var(--vi-color-selected, ${tv("color-light")});
        color: var(--vi-color-on-selected, ${tv("color-on-light")});
      }
      .stp.sleepb {
        width: auto;
        min-width: ${tv("size-touch")};
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 2px;
      }
      .prow {
        display: flex;
        justify-content: flex-end;
        gap: ${tv("space-row")};
        margin-top: ${tv("space-row")};
      }
      /* Panel ekvalizéru: předvolby, svislá pásma, loudness. */
      .eqp {
        margin-top: ${tv("space-section")};
        display: grid;
        gap: ${tv("space-row")};
        padding: ${tv("space-panel")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
      }
      .eqonly {
        padding: 0;
        background: none;
        border: 0;
        box-shadow: none;
      }
      .eqonly .eqp {
        margin-top: 0;
      }
      .eqpre {
        display: flex;
        flex-wrap: wrap;
        gap: calc(${tv("space-row")} / 2);
      }
      .eqc {
        display: inline-flex;
        align-items: center;
        border-radius: ${tv("radius-preset")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
        background: none;
        min-height: ${tv("size-touch")};
        padding: 0;
      }
      button.eqc {
        padding: 0 ${tv("space-row")};
        cursor: pointer;
        font: inherit;
        font-size: ${tv("font-size-small")};
      }
      .eqc button {
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-row")};
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        cursor: pointer;
      }
      .eqc.on {
        background: var(--vi-color-selected, ${tv("color-light")});
        color: var(--vi-color-on-selected, ${tv("color-on-light")});
        border-color: transparent;
        font-weight: ${tv("font-weight-label")};
      }
      .eqc.add {
        border-style: dashed;
      }
      .eqc .x {
        padding: 0 calc(${tv("space-row")} / 2) 0 0;
        opacity: 0.7;
      }
      .eqname {
        display: flex;
        gap: calc(${tv("space-row")} / 2);
        flex-wrap: wrap;
      }
      .eqname input {
        flex: 1 1 8em;
        min-width: 0;
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-row")};
        border-radius: ${tv("radius-preset")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
      }
      .eqbands {
        display: flex;
        justify-content: space-around;
        gap: calc(${tv("space-row")} / 2);
      }
      .eqband {
        flex: 1 1 0;
        min-width: 0;
        display: grid;
        justify-items: center;
        gap: 4px;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .eqband b {
        color: ${tv("color-text")};
        font-variant-numeric: tabular-nums;
      }
      .eqband span {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .eqband .vt {
        position: relative;
        width: ${tv("size-touch")};
        height: calc(${tv("size-touch")} * 2.6);
        cursor: ns-resize;
        touch-action: none;
      }
      .eqband .vt::before {
        content: "";
        position: absolute;
        left: 50%;
        top: 0;
        bottom: 0;
        width: 8px;
        margin-left: -4px;
        border-radius: 4px;
        background: linear-gradient(0deg, var(--_state) 0 var(--_p, 50%), ${tv("color-track")} var(--_p, 50%));
      }
      .eqband .vt i {
        position: absolute;
        left: 50%;
        bottom: var(--_p, 50%);
        width: 18px;
        height: 18px;
        margin: 0 0 -9px -9px;
        border-radius: 50%;
        background: ${tv("color-light")};
        box-shadow: ${tv("shadow-control")};
      }
      .eqband .vt:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
      }
      .eqbands.many .vt {
        width: 100%;
        max-width: calc(${tv("size-touch")} * 0.7);
      }
      .eqbands.many {
        gap: 2px;
      }
      .eqbands.many .eqband {
        font-size: 0.7em;
      }
      .eqloud {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      /* Další skladba a Přehrát jinde (návrh 34, body 4 a 5). */
      .qrow {
        grid-column: 1 / -1;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: ${tv("space-row")};
        min-width: 0;
      }
      .qnext {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border: none;
        border-radius: ${tv("radius-row")};
        background: transparent;
        color: ${tv("color-text")};
        font: inherit;
        cursor: pointer;
      }
      .qnext small {
        color: ${tv("color-text-muted")};
        flex: none;
      }
      .qnext span {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .qnext:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: ${tv("focus-offset")};
      }
      /* Hlasitost členů skupiny (návrh 34, bod 6). */
      .gvols {
        display: grid;
        gap: 2px;
      }
      .gvol {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
        align-items: center;
        gap: ${tv("space-row")};
      }
      .gvn {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .grp {
        margin-top: ${tv("space-section")};
        display: grid;
        gap: calc(${tv("space-row")} / 2);
      }
      /* Obrázek zařízení místo ovladače: velká tenká hodnota, popisek, svítící proužek. */
      .dev {
        margin-top: ${tv("space-gap")};
        display: grid;
        justify-items: center;
        gap: 4px;
        text-align: center;
      }
      .devimg {
        width: 100%;
        max-height: calc(${tv("size-touch")} * 4);
        object-fit: contain;
        filter: drop-shadow(${tv("shadow-disc")});
      }
      .dev .big {
        font-size: calc(${tv("font-size-value")} * 1.4);
        font-weight: 200;
        line-height: 1;
        font-variant-numeric: tabular-nums;
      }
      .dev .big small {
        font-size: 0.35em;
        margin-left: 4px;
        color: ${tv("color-text-muted")};
      }
      .dev .lbl {
        font-size: ${tv("font-size-small")};
        letter-spacing: 0.18em;
        text-transform: uppercase;
        color: ${tv("color-text-muted")};
        font-weight: ${tv("font-weight-label")};
      }
      .dev .glow {
        justify-self: stretch;
        width: auto;
        height: 6px;
        border-radius: 3px;
        background: ${tv("color-track")};
        position: relative;
        margin: ${tv("space-row")} 0;
      }
      .dev .glow i {
        position: absolute;
        inset: 0 auto 0 0;
        border-radius: 3px;
        background: var(--_state);
        box-shadow: 0 0 calc(${tv("size-dot-glow")} * 1.5) var(--_state);
      }
      /* Televize: obraz a šipky. */
      .tvimg {
        display: block;
        width: 100%;
        aspect-ratio: 16 / 9;
        object-fit: cover;
        margin-top: ${tv("space-section")};
        border-radius: ${tv("radius-panel")};
      }
      .tvapps {
        margin-top: ${tv("space-row")};
      }
      /* Vizualizace hudby: sloupce, vlna, kruh, pozadí. Hýbe se jen při hraní a bez omezeného pohybu. */
      .viz {
        display: flex;
        align-items: flex-end;
        gap: 3px;
        height: calc(${tv("size-touch")} * 1.1);
        margin-top: ${tv("space-row")};
        --_amp: 0.7;
      }
      .viz i {
        flex: 1;
        height: 100%;
        border-radius: 2px;
        background: linear-gradient(0deg, ${tv("color-accent-1")}, ${tv("color-accent-2")} 70%, ${tv("color-accent-3")});
        transform-origin: bottom;
        transform: scaleY(0.08);
        transition: transform ${tv("motion-fast")} linear;
      }
      .viz.play i {
        animation: vi-viz 0.9s ease-in-out infinite alternate;
        animation-play-state: var(--vi-anim-play, running);
      }
      .viz.spec i {
        animation: none;
        transform: scaleY(max(0.04, var(--_h, 0.1)));
      }
      @keyframes vi-viz {
        0% {
          transform: scaleY(calc(0.1 * var(--_amp)));
        }
        50% {
          transform: scaleY(calc(0.75 * var(--_amp)));
        }
        100% {
          transform: scaleY(calc(0.35 * var(--_amp)));
        }
      }
      .viz.bg {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 60%;
        margin: 0;
        gap: 4px;
        opacity: 0.16;
        pointer-events: none;
      }
      .viz.ring {
        position: relative;
        height: calc(${tv("size-touch")} * 3.6);
        margin: ${tv("space-row")} auto 0;
        width: calc(${tv("size-touch")} * 3.6);
        display: block;
      }
      .viz.ring span {
        position: absolute;
        inset: 0;
      }
      .viz.ring span i {
        position: absolute;
        left: calc(50% - 2px);
        top: 2%;
        width: 4px;
        height: 18%;
        flex: none;
      }
      .viz.ring .ctr {
        position: absolute;
        inset: 22%;
        border-radius: 50%;
        overflow: hidden;
        background: ${tv("color-tile")};
        display: grid;
        place-items: center;
        --vi-icon-size: 40%;
      }
      .viz.ring .ctr img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      svg.viz.wave {
        display: block;
        width: 100%;
        height: calc(${tv("size-touch")} * 1.4);
      }
      .wave path {
        fill: none;
        stroke-width: 2.5;
        stroke-linecap: round;
        transform-origin: 50% 50%;
        transform-box: fill-box;
        transform: scaleY(0.08);
      }
      .wave .w1 {
        stroke: ${tv("color-accent-1")};
      }
      .wave .w2 {
        stroke: ${tv("color-accent-2")};
        opacity: 0.7;
      }
      .wave.play path {
        animation: vi-wave 1.4s ease-in-out infinite alternate;
        animation-play-state: var(--vi-anim-play, running);
      }
      .wave.play .w2 {
        animation-duration: 1s;
        animation-direction: alternate-reverse;
      }
      @keyframes vi-wave {
        from {
          transform: scaleY(calc(0.3 * var(--_amp)));
        }
        to {
          transform: scaleY(var(--_amp));
        }
      }
      /* Přehrávač s kruhovým ovladačem (varianta). */
      .pdgrid {
        margin-top: ${tv("space-gap")};
        display: grid;
        grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
        gap: ${tv("space-gap")};
        align-items: center;
      }
      .pdgrid.cleft .art {
        order: -1;
      }
      .pdgrid .art {
        width: 100%;
        aspect-ratio: 1;
        border-radius: ${tv("radius-panel")};
        overflow: hidden;
        background: ${tv("color-tile")};
        display: grid;
        place-items: center;
        cursor: pointer;
        --vi-icon-size: 40%;
      }
      .pdgrid .art img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .pdbottom {
        display: flex;
        align-items: center;
        gap: ${tv("space-row")};
        margin-top: ${tv("space-row")};
      }
      .pdbottom .seek {
        flex: 1;
      }
      .pdial .transport {
        gap: calc(${tv("space-row")} / 2);
        flex-wrap: nowrap;
      }
      .pdial {
        display: grid;
        gap: ${tv("space-row")};
        margin-top: ${tv("space-row")};
      }
      @media (prefers-reduced-motion: reduce) {
        .viz.play i,
        .wave.play path {
          animation: none;
          transform: scaleY(calc(0.4 * var(--_amp)));
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .tb {
          transition: none;
        }
      }
    `,
  ];
}
