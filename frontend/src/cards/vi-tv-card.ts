// Karta Televize (vi-tv-card, 26. 12. 2026, průzkum docs/vyzkum/televize.md): jedna karta = jedna televize.
// Záhlaví, vypínač, hlasitost, ovladač, zámek a časovač patří vždy televizi; část Na obrazovce ukáže a ovládá to,
// co na ní běží (Kodi, YouTube, aplikace, HDMI – parts/tv-screen.ts). Vše ostatní sdílí s kartou Média.
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViMediaCard, hasFeature, MP, type MediaCardConfig } from "./vi-media-card";
import type { CardSection } from "./vi-mode-card";
import type { HassEntity, HomeAssistant } from "../core/types";
import type { EntityStatus } from "../core/card-base";
import { autoColumns, textPx, withWidth } from "../core/card-base";
import { press } from "../parts/press";
import { inputLabel, isWatchTv, screenLabel, screenPassive, tvPlatform, type TvApp } from "../parts/tv-remote";
import { findSources, findTvParts, firstTv, pickScreen, platformOf, type TvParts } from "../parts/tv-screen";
import { DIRECT_ACTIONS, directState, lostKodi } from "../parts/kodi";
import { appColor, appLogo, installedApps, isKnownApp } from "../parts/tv-apps";
import { tv } from "../tokens/tokens";

export const TV_CARD_TYPE = "vi-tv-card";
export const TV_CARD_EDITOR = "vi-tv-card-editor";

/** Stejné klíče jako karta Média; players = Kodi, YouTube… na této televizi (bez nich je Vi najde samo, [] = žádné). */
export type TvCardConfig = MediaCardConfig;

/** Co platí na kartě: ovladač a přehrávače z nastavení, jinak nalezené. */
export function tvParts(hass: HomeAssistant | undefined, c: TvCardConfig | undefined): TvParts {
  const found = findTvParts(hass, c?.entity);
  const own = Array.isArray(c?.players) ? c.players.map((p) => p?.entity).filter((id): id is string => typeof id === "string" && !!id && id !== c.entity) : undefined;
  return { remote: c?.tv?.remote || found.remote, players: own ?? found.players };
}

/** Hlasitost u ⏮ ⏯ ⏭: bez volby jen když je samostatný řádek hlasitosti skrytý (jinak by na kartě byla dvakrát). */
export const volumeAtScreen = (c: TvCardConfig): boolean => c.playback?.volume ?? (c.elements?.stepper === false && c.elements?.dial !== true);

/** Části ovladače jde řadit zvlášť; ve starším pořadí jen s „tv“ zůstanou u něj. */
export function tvOrder(order: unknown): CardSection[] | undefined {
  if (!Array.isArray(order)) return undefined;
  const add = (l: CardSection[]) => l.filter((p) => !order.includes(p));
  return order.flatMap((p: CardSection) => (p === "tv" ? [...add(["tvguard"]), p, ...add(["tvbuttons", "tvapps"])] : [p]));
}

export class ViTvCard extends ViMediaCard {
  /** Nastavení, jak ho zapsal uživatel; karta pracuje s doplněným (nalezený ovladač, výchozí volby). */
  private own: TvCardConfig = {} as TvCardConfig;
  private parts: TvParts = { players: [] };
  /** Entita, která přepíná vstupy: vybraná, sama televize, nebo její druhá integrace. */
  private inputs?: string;
  private seen?: { entities: unknown; devices: unknown; own: TvCardConfig };

  static getConfigElement(): HTMLElement {
    return document.createElement(TV_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    return { entity: firstTv(hass) ?? "" };
  }

  setConfig(config: TvCardConfig): void {
    this.own = (config && typeof config === "object" ? config : {}) as TvCardConfig;
    this.seen = undefined;
    this.parts = tvParts(this.hass, this.own);
    this.inputs = this.findInputs();
    super.setConfig(this.derived());
  }

  private findInputs(): string | undefined {
    return findSources(this.hass, this.own.entity, this.own.sources?.entity);
  }

  /** Doplněné nastavení pro sdílené části karty Média. */
  private derived(): MediaCardConfig {
    const c = this.own;
    const remote = this.parts.remote;
    const hidden = c.elements?.tv === false;
    // LG webOS a Android TV přes ADB nemají entitu ovladače, jdou přes přehrávač.
    const viaPlayer = !remote && ["webostv", "androidtv"].includes(tvPlatform(this.hass, undefined, c.entity, c.tv?.platform));
    const known = c.layout === "compact" || c.layout === "minimal" ? c.layout : undefined;
    return {
      ...c,
      layout: known,
      order: tvOrder(c.order),
      // Vstupy vedle sebe, ať nezaberou půl karty.
      presets_layout: c.presets_layout ?? "inline",
      icon: c.icon || "mdi:television",
      players: undefined,
      zones: undefined,
      device_image: undefined,
      elements: { dial: false, ...c.elements },
      texts: { sound_mode: false, ...c.texts },
      sound_modes: { show: false, ...c.sound_modes },
      tv: { ...c.tv, remote: hidden ? undefined : remote, control: hidden ? undefined : (c.tv?.control ?? (viaPlayer ? "arrows" : undefined)), apps: c.tv?.apps },
      channels: c.channels ? { ...c.channels, remote: c.channels.remote ?? remote } : undefined,
    } as MediaCardConfig;
  }

  protected shouldUpdate(changed: PropertyValues): boolean {
    // Registr zařízení může dorazit po entitách a stav sledovaných entit se přitom nezmění.
    const base = super.shouldUpdate(changed);
    return base || this.seen?.entities !== this.hass?.entities || this.seen?.devices !== this.hass?.devices || this.inputs !== this.findInputs();
  }

  protected willUpdate(changed: PropertyValues): void {
    // Registr entit se mění zřídka: hledat jen po jeho změně nebo po změně nastavení.
    const entities = this.hass?.entities;
    const devices = this.hass?.devices;
    if (this.hass && (this.seen?.entities !== entities || this.seen?.devices !== devices || this.seen?.own !== this.own)) {
      this.seen = { entities, devices, own: this.own };
      this.parts = tvParts(this.hass, this.own);
      super.setConfig(this.derived());
    }
    // Vstupy nemusí televize hlásit pořád (vypnutá, bez spojení), hledat je proto při každé změně.
    this.inputs = this.findInputs();
    super.willUpdate(changed);
  }

  protected watchedEntities() {
    return [...super.watchedEntities(), ...this.parts.players, this.parts.remote, this.inputs];
  }

  getCardSize(): number {
    return this.own.layout === "compact" || this.own.layout === "minimal" ? 1 : 8;
  }

  getGridOptions() {
    const c = this.own;
    if (c.layout === "compact" || c.layout === "minimal") return super.getGridOptions();
    return withWidth(c.width, { columns: autoColumns(Math.max(380, textPx(this.cardTitle(), 18) + 160), "half"), min_columns: 6, rows: "auto" }, "half");
  }

  protected sectionDefaults(): CardSection[] {
    return ["volume", "tvguard", "tv", "tvbuttons", "tvapps", "presets", "more", "playback", "channels", "dial", "volpresets", "modes", "favorites", "values"];
  }

  // ---------- na obrazovce ----------

  /** Televize zůstává hlavní entitou; přehrávání se bere z toho, co je na obrazovce. */
  protected playId(): string | undefined {
    return this.kodi.directId() ?? pickScreen(this.hass, this.own.entity, this.parts.players, this.parts.remote) ?? this.own.entity;
  }

  /** Kodi na obrazovce, ke kterému HA nemá spojení: Vi se ho zeptá samo a karta funguje dál (O381). */
  protected syncKodi(): void {
    const st = this.hass?.states?.[this.own.entity ?? ""];
    const app = st?.attributes?.app_id || (this.parts.remote ? this.hass?.states?.[this.parts.remote]?.attributes?.current_activity : undefined);
    const lost = st && !["off", "standby", "unavailable", "unknown"].includes(st.state) ? lostKodi(this.hass, this.parts.players, app) : undefined;
    if (lost) this.kodi.sync(this.hass, lost, true);
    else {
      // Nejdřív konec přímého režimu, playId() se podle něj řídí.
      if (this.kodi.directId()) this.kodi.stop();
      super.syncKodi();
    }
  }

  protected stateOf(entityId: string | undefined): HassEntity | undefined {
    const st = super.stateOf(entityId);
    const now = st && entityId === this.kodi.directId() ? this.kodi.now() : undefined;
    return st && now ? directState(st, now) : st;
  }

  /** Povel přímo do Kodi; stejná práva a hláška při chybě jako u akcí HA. */
  private async kodiControl(action: string, data: Record<string, unknown>): Promise<boolean> {
    if (this.controlDenied()) return false;
    try {
      this.serviceError = "";
      const position = Number(data.seek_position);
      const r = (await this.hass?.callWS?.({ type: "vi/kodi/control", entity_id: data.entity_id, action, ...(action === "media_seek" ? { position } : {}) })) as { ok?: boolean } | undefined;
      if (r?.ok) return true;
    } catch (err) {
      console.error("Vi:", err);
    }
    this.serviceError = this.t("card.error_service");
    this.requestUpdate();
    return false;
  }

  protected sourceEntity(): string | undefined {
    return this.inputs;
  }

  protected sourceName(s: string): string {
    return super.sourceName(s) === s ? inputLabel(s, (k) => this.t(k)) : super.sourceName(s);
  }

  protected tvSplit(): boolean {
    return true;
  }

  protected stopShown(): boolean {
    return this.own.playback?.stop !== false;
  }

  /** Philips povel „Watch TV“ bez známého kanálu neprovede (O344): pustí se rovnou první naladěný kanál. */
  protected async callService(domain: string, service: string, data: Record<string, unknown>, heldKeys: string[] = []): Promise<boolean> {
    if (domain === "media_player" && DIRECT_ACTIONS.has(service) && data.entity_id && data.entity_id === this.kodi.directId()) return this.kodiControl(service, data);
    const id = this.inputs;
    if (id && service === "select_source" && data.entity_id === id && isWatchTv(data.source) && platformOf(this.hass, id) === "philips_js") {
      const channel = await this.firstChannel(id);
      if (channel) return super.callService("media_player", "play_media", { entity_id: id, media_content_type: "channel", media_content_id: channel }, heldKeys);
    }
    return super.callService(domain, service, data, heldKeys);
  }

  // ---------- aplikace ----------

  /** Balíček aplikace, která je na obrazovce (Kodi a YouTube pozná i podle přehrávače, když ji televize nehlásí). */
  private currentApp(): string | undefined {
    const st = this.stateOf(this.own.entity);
    if (!st || ["off", "standby"].includes(st.state)) return undefined;
    const p = platformOf(this.hass, this.playId());
    if (p === "kodi") return "org.xbmc.kodi";
    if (p === "youtube_on_tv") return "com.google.android.youtube.tv";
    const app = st.attributes?.app_id || (this.parts.remote ? this.stateOf(this.parts.remote)?.attributes?.current_activity : undefined) || st.attributes?.app_name || st.attributes?.source;
    return typeof app === "string" && app && st.state !== "unavailable" ? app : undefined;
  }

  /** Aplikace s logem: známá, nebo ta, kterou si uživatel přidal na kartu. */
  private shownApp(): { app: string; name: string; icon?: string } | undefined {
    const app = this.currentApp();
    if (!app) return undefined;
    const own = this.own.tv?.apps?.find((a) => a?.activity === app);
    if (!own && !isKnownApp(app)) return undefined;
    return { app, name: own?.name || screenLabel([app], (k) => this.t(k)) || app, icon: own?.icon };
  }

  protected headerStateLogo(): TemplateResult | undefined {
    const a = this.shownApp();
    if (!a || !["both", "state"].includes(this.own.playback?.logo ?? "both")) return undefined;
    return html`<span class="srcapp" part="app-logo" style="--_app: ${appColor(a.app)}">${appLogo(a.app, a.name, a.icon)}${this.ac.layout ? nothing : html`<span>${a.name}</span>`}</span>`;
  }

  protected cardBackdrop(): TemplateResult | typeof nothing {
    const a = this.shownApp();
    if (!a || this.ac.layout || !["both", "background"].includes(this.own.playback?.logo ?? "both")) return nothing;
    return html`<span class="appback" part="app-background" aria-hidden="true" style="--_app: ${appColor(a.app)}">${appLogo(a.app, a.name, a.icon)}</span>`;
  }

  protected appsRow(apps: TvApp[]): TemplateResult {
    const now = this.currentApp();
    const names = this.own.tv?.apps_view === "names";
    return html`<div class="apps" role="group" aria-label=${this.t("audio.tv_apps")}>${apps.map((a) => {
      const on = !!now && a.activity === now;
      return html`<button type="button" class="tb app ${on ? "cur" : ""} ${names ? "named" : ""}" part="tv-app" title=${a.name} aria-label=${a.name} aria-pressed=${on ? "true" : "false"} style="--_app: ${appColor(a.activity || a.name)}" @click=${() => this.tvApp(a)}>${appLogo(a.activity, a.name, a.icon)}${names ? html`<span>${a.name}</span>` : nothing}</button>`;
    })}</div>`;
  }

  /** Philips spustí aplikaci spolehlivě přes svou entitu, jen přes ovladač Android TV ne vždy. */
  protected tvApp(a: TvApp | undefined): void {
    void this.launch(a);
  }

  private async launch(a: TvApp | undefined): Promise<void> {
    if (!a) return;
    const id = this.inputs;
    if (a.activity && id && platformOf(this.hass, id) === "philips_js") {
      const found = (await installedApps(this.hass, id)).find((x) => x.activity === a.activity);
      if (found?.id) return void (await this.callService("media_player", "play_media", { entity_id: id, media_content_type: "app", media_content_id: found.id }));
    }
    if (a.activity && this.parts.remote) await this.callService("remote", "turn_on", { entity_id: this.parts.remote, activity: a.activity });
    else if (id) {
      // LG, Roku…: aplikace je mezi zdroji televize, stačí stejný název.
      const list = this.stateOf(id)?.attributes?.source_list;
      const source = a.source ?? (Array.isArray(list) ? list.find((s) => typeof s === "string" && s.toLowerCase() === a.name.toLowerCase()) : undefined);
      if (source) await this.callService("media_player", "select_source", { entity_id: id, source });
    }
  }

  private async firstChannel(entity_id: string): Promise<string | undefined> {
    try {
      const got = (await this.hass?.callWS?.({ type: "media_player/browse_media", entity_id, media_content_type: "channels", media_content_id: "channels" })) as { children?: { media_content_id?: string }[] } | undefined;
      return got?.children?.find((x) => x?.media_content_id)?.media_content_id;
    } catch {
      return undefined;
    }
  }

  protected stationFirst(): boolean {
    return true;
  }

  protected channelIds(): (string | undefined)[] {
    return this.parts.players;
  }

  protected screenIds(): unknown[] {
    const st = this.stateOf(this.own.entity);
    const app = st?.attributes?.app_id || (this.parts.remote ? this.stateOf(this.parts.remote)?.attributes?.current_activity : undefined);
    if (this.playId() !== this.own.entity) return super.screenIds().filter(Boolean).length ? super.screenIds() : [app];
    // Televize bez názvu aplikace (Samsung, LG…): aspoň vybraný zdroj, třeba HDMI 1.
    return [st?.attributes?.app_name, app, st?.attributes?.source];
  }

  protected playbackShown(): boolean {
    if (this.own.playback?.show !== "always" && !this.kodi.directId() && pickScreen(this.hass, this.own.entity, this.parts.players, this.parts.remote) === undefined) return false;
    return super.playbackShown();
  }

  private canVolume(): boolean {
    const st = this.stateOf(this.own.entity);
    return [MP.VOLUME_SET, MP.VOLUME_STEP, MP.VOLUME_MUTE].some((f) => hasFeature(st, f));
  }

  private screenPart(): TemplateResult | typeof nothing {
    const c = this.ac;
    if (!this.playbackShown() || c.layout) return nothing;
    const id = this.playId();
    const st = this.stateOf(id);
    const own = id === this.own.entity;
    const info = press(() => this.moreInfoOf(id));
    const icon = (typeof st?.attributes?.icon === "string" && st.attributes.icon) || "mdi:television";
    return html`<div class="tvnow cover-${c.player?.cover ?? "left"} wch" part="playback">
      ${this.bigPlayer({
        title: this.playTitle() ?? this.cardTitle(),
        icon,
        on: this.isPlaying(st) || own,
        art: info,
        img: c.playback?.cover === false ? undefined : this.cover(),
        meta: true,
        controls: !own || !screenPassive(this.screenIds()),
        // Hlasitost je na kartě jen jedna, televize.
        volume: false,
        steps: volumeAtScreen(this.own) && this.canVolume() ? this.volumeButtons() : undefined,
      })}
    </div>`;
  }

  protected extraPart(p: CardSection): unknown {
    const c = this.ac;
    if (p === "playback") return this.screenPart();
    if (p === "volume") {
      const el = c.elements;
      if (el?.dial === true) return super.extraPart(p);
      if (c.layout || el?.stepper === false || !this.canVolume()) return nothing;
      return html`<div class="vsteps">${this.volumeButtons()}</div>`;
    }
    return super.extraPart(p);
  }

  /** Zjednodušená podoba přehrávač nemá: co běží, je ve stavu. */
  protected stateText(s: EntityStatus): string {
    const text = super.stateText(s);
    // Bez spojení s televizí to, co hraje Kodi nebo YouTube (playId je pak přehrávač, ne televize).
    const known = s === "on" || (s === "unavailable" && this.playId() !== this.ac.entity);
    if (this.ac.layout !== "compact" || !known || this.own.state_text) return text;
    return (this.playbackShown() && this.playTitle()) || text;
  }

  protected minimalText(): string {
    return (this.playbackShown() && this.playTitle()) || this.t("card.on");
  }

  static styles = [
    ...ViMediaCard.styles,
    css`
      /* Logo aplikace, ze které se hraje: malé u stavu, velké a slabé v pozadí karty. */
      .srcapp {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        min-width: 0;
        margin-left: 4px;
        color: ${tv("color-text")};
        font-weight: ${tv("font-weight-label")};
        --vi-icon-size: 18px;
      }
      .srcapp > :first-child {
        flex: none;
        color: var(--_app);
      }
      .appsvg {
        width: var(--vi-icon-size, 24px);
        height: var(--vi-icon-size, 24px);
        display: block;
      }
      .appabc {
        font-weight: ${tv("font-weight-title")};
        font-size: calc(var(--vi-icon-size, 24px) * 0.62);
        line-height: 1;
      }
      .card:has(> .appback) {
        isolation: isolate;
      }
      .appback {
        position: absolute;
        z-index: -1;
        top: 0;
        right: 0;
        --vi-icon-size: 260px;
        translate: 22% -4%;
        opacity: var(--vi-opacity-app-logo, 0.16);
        color: var(--_app);
        pointer-events: none;
      }
      .apps {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: calc(${tv("space-row")} / 2);
      }
      .apps .tb {
        border-radius: ${tv("radius-preset")};
        color: var(--_app);
        --vi-icon-size: 26px;
      }
      .apps .tb.named {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        width: auto;
        padding: 0 12px;
      }
      .apps .tb.named > span:last-child {
        color: ${tv("color-text")};
        font: inherit;
        font-size: ${tv("font-size-small")};
      }
      .apps .tb.cur {
        border-color: var(--_app);
        box-shadow: inset 0 0 0 1px var(--_app);
      }
      /* ⏮ ⏯ ⏭ a hlasitost vedle sebe, na úzké kartě pod sebou. */
      .tctl {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: ${tv("space-row")} calc(${tv("space-row")} * 2);
      }
      /* Obrázek celý, bez ořezu: rámeček má jeho poměr stran; na výšku není vyšší než čtverec. */
      .tvnow .pl .art:has(img) {
        aspect-ratio: var(--_ar, 1);
        max-height: none;
        width: calc(100% * min(1, var(--_ar, 1)));
      }
      .tvnow.cover-top .pl .art:has(img),
      .tvnow.cover-bottom .pl .art:has(img) {
        width: calc(var(--_cover, 70%) * min(1, var(--_ar, 1)));
        max-width: none;
      }
      .tvnow .pl .art img {
        object-fit: contain;
      }
      .tvnow {
        display: flex;
        flex-direction: column;
        margin-top: ${tv("space-section")};
      }
      /* Název pořadu v minimalistické podobě: menší než číslo hlasitosti, na jeden řádek. */
      .amin .mv {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: ${tv("font-size-body")};
      }
    `,
  ];
}
