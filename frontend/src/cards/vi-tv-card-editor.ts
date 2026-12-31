// Editor karty Televize (26. 12. 2026): krátké sekce Televize, Na obrazovce, Ovladač, Kanály, Zámek a časovač
// a společné sekce. Pole jsou stejné díly jako v editoru Média; co se televize netýká (zóny, ekvalizér, druhý
// oblouk, vizualizace…), tu není.
import { css, html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViMediaCardEditor } from "./vi-media-card-editor";
import { AUDIO_DOMAINS, type CoverPlace, type MediaCardConfig } from "./vi-media-card";
import { tvOrder, tvParts, volumeAtScreen } from "./vi-tv-card";
import type { CardSection, ModeCardConfig } from "./vi-mode-card";
import type { SectionId } from "../editor/editor-base";
import { entityField, numberField, segmentedField, selectField, switchField, textField } from "../editor/fields";
import { entityArea, entityName } from "../core/entity-filter";
import { findSources, findTvParts, inputEntities, platformOf } from "../parts/tv-screen";
import { tv } from "../tokens/tokens";
import { inputLabel, remoteButtons } from "../parts/tv-remote";
import { isKodi } from "../parts/kodi";
import { INTEGRATION_NAMES, tvLinks, type TvLink } from "../parts/tv-links";
import { COMMON_APPS, installedApps, isKnownApp, type TvAppChoice } from "../parts/tv-apps";

export class ViTvCardEditor extends ViMediaCardEditor {
  /** Kruhový ovladač hlasitosti jen když si ho uživatel zapnul (elements.dial). */
  protected get cfg(): ModeCardConfig {
    const c = this.ac;
    return { ...c, order: tvOrder(c.order), dial_entity: c.elements?.dial === true ? c.entity : undefined, dial_attribute: "volume", slider_entity: undefined } as ModeCardConfig;
  }

  protected tvCfg(): NonNullable<MediaCardConfig["tv"]> {
    return { ...this.ac.tv, remote: tvParts(this.hass, this.ac).remote };
  }

  protected appsHint(): string {
    return this.t("tv.apps_hint");
  }

  protected appsInRemote(): boolean {
    return false;
  }

  /** Aplikace nainstalované v televizi; dokud je nehlásí, nabídnou se běžné. */
  @state() private appList: TvAppChoice[] = [];
  private appsFrom?: string;

  private loadApps(): void {
    const from = this.sourceEntity();
    const key = `${from}|${this.hass?.states?.[from ?? ""]?.state}`;
    if (!from || key === this.appsFrom) return;
    this.appsFrom = key;
    void installedApps(this.hass, from).then((l) => key === this.appsFrom && (this.appList = l));
  }

  private appFields(): TemplateResult {
    const t = (k: string) => this.t(k);
    this.loadApps();
    const apps = this.ac.tv?.apps ?? [];
    const free = (this.appList.length ? this.appList : COMMON_APPS).filter((a) => !apps.some((x) => x?.activity === a.activity)).sort((a, b) => Number(isKnownApp(b.activity)) - Number(isKnownApp(a.activity)) || a.name.localeCompare(b.name));
    return html`${this.appsField(true)}
      ${selectField({
        label: t("tv.apps_pick"),
        value: "",
        options: [{ value: "", label: "–" }, ...free.map((a) => ({ value: a.activity, label: a.name }))],
        onChange: (v) => {
          const a = free.find((x) => x.activity === v);
          if (a) this.set("tv.apps", [...apps, { name: a.name, activity: a.activity }]);
        },
      })}
      ${apps.length
        ? segmentedField<"icons" | "names">({
            label: t("tv.apps_view"),
            value: this.ac.tv?.apps_view ?? "icons",
            options: [
              { value: "icons", label: t("tv.apps_icons") },
              { value: "names", label: t("tv.apps_names") },
            ],
            onChange: (v) => this.set("tv.apps_view", v === "icons" ? undefined : v),
          })
        : nothing}`;
  }

  protected sourceEntity(): string | undefined {
    return findSources(this.hass, this.ac.entity, this.ac.sources?.entity);
  }

  protected sourcesLayout(): "rows" | "inline" {
    return "inline";
  }

  protected sourceLabel(s: string): string {
    return inputLabel(s, (k) => this.t(k));
  }

  protected tvControlOff(): boolean {
    return false;
  }

  protected channelIds(): (string | undefined)[] {
    return tvParts(this.hass, this.ac).players;
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "screen", "remote", "channels", "guard", "behavior", "values", "appearance", "layout", "advanced"];
  }

  protected extraParts(): CardSection[] {
    const c = this.ac;
    return ["volume", "tvguard", "tv", "tvbuttons", "tvapps", "playback", ...(c.channels?.show ? ["channels"] : []), "more", ...this.baseParts()] as CardSection[];
  }

  protected orderName(p: CardSection): string | undefined {
    if (p === "volume") return this.t("audio.volume");
    if (p === "tv") return this.t(this.ac.tv?.control === "pad" ? "tv.part_pad" : "editor.section_remote");
    if (p === "tvguard") return this.t("tv.part_guard");
    if (p === "tvbuttons") return this.t("tv.part_buttons");
    if (p === "tvapps") return this.t("tv.part_apps");
    if (p === "presets") return this.t("audio.sources");
    if (p === "playback") return this.t("editor.section_screen");
    return super.orderName(p);
  }

  /** Jen části, které karta s tímto nastavením opravdu ukáže. */
  protected orderHidden(p: CardSection): boolean {
    const c = this.ac;
    const el = (c.elements ?? {}) as Record<string, boolean | undefined>;
    const remote = el.tv !== false && !!this.tvCfg().remote;
    const list = this.hass?.states?.[this.sourceEntity() ?? ""]?.attributes?.source_list;
    const inputs = c.sources?.show !== false && Array.isArray(list) ? list.length : 0;
    if (p === "volume") return el.stepper === false && el.dial !== true;
    if (p === "tv") return el.tv === false;
    if (p === "tvguard") return !c.tv?.guard?.lock && !c.tv?.guard?.timer;
    if (p === "tvbuttons") return !remote || !remoteButtons({ control: c.tv?.control === "pad" ? "pad" : "arrows", buttons: c.tv?.buttons }).length;
    if (p === "tvapps") return !c.tv?.apps?.length;
    if (p === "playback") return c.playback?.show === "never" || el.playback === false;
    if (p === "presets") return !Array.isArray(c.presets) && !inputs;
    if (p === "more") return inputs <= (Number(c.sources?.max) || 6);
    return false;
  }

  private nameOf(id: string): string {
    return entityName(this.hass?.states?.[id], id);
  }

  /** YouTube on TV není součást HA: bez instalace by „Přidat“ skončilo chybou. */
  @state() private youtubeReady?: boolean;
  private youtubeAsked = false;

  private askYoutube(): void {
    if (this.youtubeAsked || !this.hass?.callWS) return;
    this.youtubeAsked = true;
    this.hass.callWS({ type: "manifest/get", integration: "youtube_on_tv" }).then(
      (m) => (this.youtubeReady = (m as { domain?: string } | undefined)?.domain === "youtube_on_tv"),
      () => (this.youtubeReady = false),
    );
  }

  /** Přehled: přes co karta funguje, která integrace chybí a k čemu je. */
  private linksBlock(): TemplateResult | typeof nothing {
    const c = this.ac;
    const id = c.entity;
    if (!id || !this.hass?.states?.[id]) return nothing;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    this.loadApps();
    const { remote, players } = tvParts(this.hass, c);
    const others = players.filter((p) => !["kodi", "youtube_on_tv"].includes(platformOf(this.hass, p) ?? ""));
    const a = this.hass.states[id].attributes;
    const links = tvLinks(this.hass, {
      tv: id,
      remote: remote && this.hass.states[remote] ? remote : undefined,
      players,
      sources: this.sourceEntity(),
      apps: [...this.appList.map((x) => x.activity), ...(c.tv?.apps ?? []).map((x) => x?.activity), typeof a?.app_id === "string" ? a.app_id : undefined],
    });
    if (links.some((l) => l.domain === "youtube_on_tv")) this.askYoutube();
    const missing = links.filter((l) => l.state === "warn").length;
    const admin = this.hass.user?.is_admin === true;
    const canAdd = (l: TvLink) => !!l.domain && (l.domain !== "youtube_on_tv" || this.youtubeReady === true);
    const row = (l: TvLink) => html`<div class="tvlink ${l.state}">
      <vi-icon .icon=${l.state === "ok" ? "mdi:check-circle" : l.state === "warn" ? "mdi:alert" : "mdi:information-outline"} still></vi-icon>
      <div>
        <b>${t(`tv.link_${l.id}`)}</b>
        <span class="hint">${l.via ? l.via.map((id) => this.nameOf(id)).join(", ") : l.use?.length ? t("tv.link_elsewhere") : t(`tv.${l.need}`, { name: INTEGRATION_NAMES[l.domain ?? ""] ?? "" })}</span>
        ${l.domain === "youtube_on_tv" && this.youtubeReady === false ? html`<span class="hint">${t("tv.need_market")}</span>` : nothing}
        ${this.linkPicker(l)}
        <div class="tvlink-act">
          ${admin && canAdd(l) ? html`<a class="secondary" href="/config/integrations/dashboard/add?domain=${l.domain!}" target="_blank" rel="noopener">${t("tv.link_add")}</a>` : nothing}
        </div>
      </div>
    </div>`;
    return html`<details class="subsec" ?open=${missing > 0}>
      <summary><span>${t("tv.links")}</span><small>${missing ? t("tv.links_missing", { n: String(missing) }) : t("tv.links_ok")}</small></summary>
      ${links.map(row)}
      ${others.map((id) => entityField({ hass: this.hass, label: t("tv.link_other"), value: id, domains: AUDIO_DOMAINS, onChange: (v) => this.savePlayers((c.players ?? []).flatMap((p) => (p?.entity !== id ? [p] : v ? [{ ...p, entity: v }] : []))) }))}
      ${links.some((l) => l.state !== "ok" && canAdd(l)) ? html`<span class="hint">${admin ? t("tv.links_hint") : t("tv.links_admin")}</span>` : nothing}
    </details>`;
  }

  /** Přehrávače na kartě po změně výběru; stejné jako nalezené = zase hledat samo. */
  private savePlayers(list: { entity: string; name?: string }[]): void {
    const found = findTvParts(this.hass, this.ac.entity).players;
    const same = list.length === found.length && list.every((p) => found.includes(p.entity) && !p.name);
    this.set("players", same ? undefined : list);
  }

  /** Řádek pro výběr: jen u toho, co Vi nenašlo, nebo co uživatel vybral jinak (O353). */
  private linkPicker(l: TvLink): TemplateResult | typeof nothing {
    const c = this.ac;
    const tv = c.entity;
    const found = findTvParts(this.hass, tv);
    const own = Array.isArray(c.players) ? c.players.filter((p) => !!p?.entity) : undefined;
    const states = Object.keys(this.hass?.states ?? {});
    let value: string | undefined;
    let options: string[];
    let save: (v: string | undefined) => void;
    if (l.id === "control") {
      value = c.tv?.remote !== found.remote ? c.tv?.remote : undefined;
      options = states.filter((id) => id.startsWith("remote."));
      save = (v) => this.set("tv.remote", v);
    } else if (l.id === "inputs") {
      value = c.sources?.entity !== findSources(this.hass, tv) ? c.sources?.entity : undefined;
      options = inputEntities(this.hass).filter((id) => id !== tv);
      save = (v) => this.set("sources.entity", v);
    } else if (l.id === "kodi" || l.id === "youtube") {
      const domain = l.id === "kodi" ? "kodi" : "youtube_on_tv";
      const of = (id: string) => platformOf(this.hass, id) === domain;
      value = own?.find((p) => of(p.entity) && !found.players.includes(p.entity))?.entity;
      options = states.filter(of);
      save = (v) => {
        const rest = (own ?? found.players.map((entity): { entity: string; name?: string } => ({ entity }))).filter((p) => !of(p.entity));
        this.savePlayers([...rest, ...(v ? [v] : found.players.filter(of)).map((entity) => ({ entity }))]);
      };
    } else return nothing;
    if (!value && (l.state === "ok" || l.need === "inputs_on")) return nothing;
    if (value && !options.includes(value)) options.push(value);
    if (!options.length) return nothing;
    const label = (id: string) => [this.nameOf(id), entityArea(this.hass, id)].filter(Boolean).join(" · ");
    return selectField({
      label: this.t("tv.link_pick"),
      value: value ?? "",
      options: [{ value: "", label: "–" }, ...options.map((id) => ({ value: id, label: label(id) })).sort((a, b) => a.label.localeCompare(b.label))],
      onChange: (v) => save(v || undefined),
    });
  }

  static styles = [
    ...ViMediaCardEditor.styles,
    css`
      .tvlink {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: 10px;
        align-items: start;
        --vi-icon-size: 22px;
      }
      .tvlink .hint {
        display: block;
      }
      .tvlink .field {
        margin-top: 8px;
      }
      .tvlink.ok > vi-icon {
        color: var(--vi-color-field-ok, var(--success-color, #43a047));
      }
      .tvlink.warn > vi-icon {
        color: var(--vi-color-field-warn, var(--warning-color, #ffa600));
      }
      .tvlink.info > vi-icon {
        color: var(--_muted);
      }
      .tvlink + .hint {
        display: block;
      }
      .tvlink-act {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .tvlink-act > * {
        margin-top: 8px;
        box-sizing: border-box;
      }
      .tvlink-act > a {
        display: inline-flex;
        align-items: center;
        min-height: 44px;
        padding: 0 12px;
        border: ${tv("border-width")} solid var(--_line);
        border-radius: ${tv("radius-row")};
        color: var(--_text);
        text-decoration: none;
      }
    `,
  ];

  /** Jen televize; ostatní Vi najde samo (přehled a ruční výběr v linksBlock). */
  private entityFields(): TemplateResult {
    const c = this.ac;
    const t = (k: string) => this.t(k);
    return html`
      ${entityField({ hass: this.hass, label: t("tv.ed_entity"), value: c.entity, domains: AUDIO_DOMAINS, onChange: (v) => this.set("entity", v) })}
      ${this.linksBlock()}
    `;
  }

  private screenFields(): TemplateResult {
    const c = this.ac;
    const t = (k: string) => this.t(k);
    return html`
      <span class="hint">${t("tv.screen_hint")}</span>
      ${segmentedField<"both" | "state" | "background" | "none">({
        label: t("tv.logo"),
        value: c.playback?.logo ?? "both",
        options: (["both", "state", "background", "none"] as const).map((v) => ({ value: v, label: t(`tv.logo_${v}`) })),
        onChange: (v) => this.set("playback.logo", v === "both" ? undefined : v),
      })}
      ${segmentedField<"playing" | "always" | "never">({
        label: t("audio.pb_show"),
        value: c.playback?.show ?? "playing",
        options: [
          { value: "playing", label: t("audio.pb_playing") },
          { value: "always", label: t("audio.pb_always") },
          { value: "never", label: t("audio.pb_never") },
        ],
        onChange: (v) => this.set("playback.show", v === "playing" ? undefined : v),
      })}
      ${c.playback?.show === "never"
        ? nothing
        : html`${switchField({ label: t("tv.picture"), checked: c.playback?.cover !== false, onChange: (v) => this.set("playback.cover", v ? undefined : false) })}
            ${segmentedField<CoverPlace>({
              label: t("tv.picture_place"),
              value: c.player?.cover ?? "left",
              options: (["left", "right", "top", "bottom"] as const).map((v) => ({ value: v, label: t(`audio.cover_${v}`) })),
              onChange: (v) => this.set("player.cover", v === "left" ? undefined : v),
            })}
            ${this.coverSizeField()}
            ${switchField({ label: t("tv.progress"), checked: c.playback?.progress !== false, onChange: (v) => this.set("playback.progress", v ? undefined : false) })}
            ${switchField({ label: t("tv.stop_button"), checked: c.playback?.stop !== false, onChange: (v) => this.set("playback.stop", v ? undefined : false) })}
            ${switchField({ label: t("tv.screen_volume"), checked: volumeAtScreen(c), hint: t("tv.screen_volume_hint"), onChange: (v) => this.set("playback.volume", v) })}
            ${this.channelIds().some((id) => isKodi(this.hass, id))
              ? (["next", "plot", "source"] as const).map((k) =>
                  switchField({ label: t(`audio.pb_kodi_${k}`), checked: c.playback?.[k] === true, hint: k === "source" ? t("audio.pb_kodi_hint") : undefined, onChange: (v) => this.set(`playback.${k}`, v || undefined) }),
                )
              : nothing}`}
    `;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.ac;
    const t = (k: string) => this.t(k);
    switch (id) {
      case "entity":
        return this.entityFields();
      case "screen":
        return this.screenFields();
      case "remote":
        return this.tvFields();
      case "channels": {
        const block = this.channelsBlock(false);
        return block === nothing ? html`<span class="hint">${t("tv.no_channels")}</span>` : (block as TemplateResult);
      }
      case "values": {
        return html`${this.appFields()}
          ${super.renderSection(id)}`;
      }
      case "guard":
        return this.guardBody();
      case "content": {
        type K = "name" | "state" | "source" | "subtitle";
        const on = (k: K) => (c.texts as Record<string, boolean> | undefined)?.[k] !== false;
        const toggle = (k: K, label: string, field?: TemplateResult) => html`<div class="text-item">
          ${switchField({ label, checked: on(k), onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) })}
          ${on(k) && field ? field : nothing}
        </div>`;
        return html`
          ${toggle("name", t("editor.text_name"), textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: entityName(this.hass?.states?.[c.entity ?? ""], c.entity ?? ""), onChange: (v) => this.set("name", v) }))}
          ${toggle("state", t("editor.text_state"), textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) }))}
          ${toggle("source", t("audio.text_source"))}
          ${toggle("subtitle", t("editor.text_subtitle"), textField({ label: t("editor.text_custom"), value: c.subtitle, placeholder: entityArea(this.hass, c.entity ?? ""), onChange: (v) => this.set("subtitle", v) }))}
        `;
      }
      case "behavior":
        return html`${numberField({ label: t("audio.vol_step"), value: c.volume?.step, min: 1, max: 20, step: 1, hint: t("audio.vol_step_hint"), placeholder: 2, onChange: (v) => this.set("volume.step", v) })}
          ${this.baseSection(id)}`;
      case "parts": {
        const row = (k: string, label: string, def = true) => {
          const v = (c.elements as Record<string, boolean> | undefined)?.[k] ?? def;
          return switchField({ label, checked: v, onChange: (x) => this.set(`elements.${k}`, x === def ? undefined : x) });
        };
        return html`
          ${row("power_button", t("editor.el_power"))}
          ${row("more_button", t("editor.el_more"), false)}
          ${row("stepper", t("audio.el_buttons"))}
          ${row("mute", t("audio.mute"))}
          ${row("dial", t("editor.el_dial"), false)}
          ${row("tv", t("editor.section_remote"))}
          ${row("playback", t("editor.section_screen"))}
          ${c.channels?.show ? row("channels", t("audio.channels")) : nothing}
          ${row("presets", t("audio.sources"))}
          ${this.valueItems().length ? row("values", t("editor.values_title")) : nothing}
          ${c.layout === "compact" || c.layout === "minimal" ? nothing : this.renderOrder()}
        `;
      }
      case "layout":
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "compact" | "minimal">({
            ess: true,
            label: t("editor.layout"),
            value: c.layout === "compact" || c.layout === "minimal" ? c.layout : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          ${c.elements?.dial === true && !c.layout ? this.dialTypeField() : nothing}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      default:
        return super.renderSection(id);
    }
  }
}
