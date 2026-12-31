// Editor karty Audio: bloky z editoru karty Režim (24. 11. 2026, návrh docs/navrhy/audio-navrh.html).
// Entity: přehrávač a zóny. Obsah: název, stav (hraje · zdroj · režim), podtitul. Chování: nejvyšší /
// nejnižší hlasitost a krok − / +. Předvolby a hodnoty: zdroje (pořadí, skrytí, přejmenování, kolik před
// „Další…“). Ovladač: druhý oblouk. Režimy: zvukové režimy. Přehrávání. Vzhled, Rozložení (i Přehrávač).
import { sideTapField } from "../editor/side-tap-field";
import type { StatusKind } from "../parts/status-chips";
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { AUDIO_DOMAINS, type MediaCardConfig, type CoverPlace } from "./vi-media-card";
import { humanMode, pickOrder } from "./vi-thermostat-card";
import type { CardSection, ModeCardConfig } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, iconField, numberField, segmentedField, selectField, switchField, textField } from "../editor/fields";
import { switchBlock } from "../editor/row-drag";
import { loadUsers } from "../editor/users-field";
import { orderList } from "../editor/order-list";
import { itemList } from "../editor/item-list";
import { isKodi } from "../parts/kodi";
import { CHANNEL_ROWS, type Guide } from "../parts/channels";
import { recall } from "../core/last-data";
import { TV_KEYS, TV_PLATFORMS, TV_PAD_BUTTONS, tvPlatform, type TvApp, type TvButton, type TvKey } from "../parts/tv-remote";
import { entityArea, entityName } from "../core/entity-filter";
import type { ActionItem } from "../core/entity-actions";
import { renderAnimRules } from "../editor/anim-rules-editor";
import { TV_GUARD_TIMES, guardTimes } from "../parts/tv-guard";
import { MediaBrowser, canBrowse, canSearch, playbackStyles, safeImage, type MediaFavorite } from "../parts/playback";
import { tileStyles } from "../parts/tiles";

export class ViMediaCardEditor extends ViModeCardEditor {
  /** Zdroje jsou vlastní seznam karty; Předvolby 1 jen u starší konfigurace s presets. */
  protected ownPresetsBlock(): boolean {
    return Array.isArray(this.cfg.presets);
  }

  private openIdx: Record<string, number> = {};

  /** Televize: přehrávač s device_class tv, rozpoznaná integrace TV nebo už nastavené tv: (u reproduktorů se blok nezobrazí). */
  private isTv(): boolean {
    const c = this.ac;
    const st = this.hass?.states[c.entity ?? ""];
    return !!c.tv || st?.attributes?.device_class === "tv" || tvPlatform(this.hass, undefined, c.entity) !== "generic";
  }

  /** Kdo smí měnit zámek a časovač TV: uloženo v integraci (vi/tv/users/*), jen správce. */
  @state() private guardUsers?: { entity: string; all: { id: string; name: string }[]; sel: string[]; failed?: boolean };

  private loadGuardUsers(entity: string): void {
    if (!this.hass?.callWS || this.guardUsers?.entity === entity) return;
    this.guardUsers = { entity, all: [], sel: [] };
    void Promise.all([loadUsers(this.hass), this.hass.callWS<{ users: string[] }>({ type: "vi/tv/users/get", entity_id: entity })])
      .then(([all, mine]) => {
        const users = all.filter((u) => !u.admin);
        this.guardUsers = { entity, all: users.map((u) => ({ id: u.id, name: u.name })), sel: mine?.users ?? [] };
      })
      .catch(() => (this.guardUsers = { entity, all: [], sel: [], failed: true }));
  }

  private saveGuardUsers(sel: string[]): void {
    const g = this.guardUsers;
    if (!g || !this.hass?.callWS) return;
    this.guardUsers = { ...g, sel };
    void this.hass.callWS<{ users: string[] }>({ type: "vi/tv/users/set", entity_id: g.entity, users: sel }).then(
      (r) => (this.guardUsers = { ...g, sel: r?.users ?? sel }),
      () => (this.guardUsers = { ...g, failed: true }),
    );
  }

  /** Zámek TV a časovač vypnutí (parts/tv-guard.ts): rozbalovací blok v Televizi. */
  private guardFields(): TemplateResult {
    const g = this.ac.tv?.guard;
    return html`<details class="subsec" ?open=${!!(g?.lock || g?.timer)}>
      <summary><span>${this.t("audio.guard_title")}</span></summary>
      ${this.guardBody()}
    </details>`;
  }

  protected guardBody(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const c = this.ac;
    const g = c.tv?.guard ?? {};
    const on = !!(g.lock || g.timer);
    const admin = this.hass?.user?.is_admin === true;
    if (on && admin && c.entity) this.loadGuardUsers(c.entity);
    const u = this.guardUsers;
    return html`
      ${switchBlock({ label: t("audio.guard_lock"), checked: g.lock === true, onChange: (v) => this.set("tv.guard.lock", v || undefined), body: () => html`<span class="hint">${t("audio.guard_lock_hint")}</span>` })}
      ${switchBlock({
        label: t("audio.guard_timer"),
        checked: g.timer === true,
        onChange: (v) => this.set("tv.guard.timer", v || undefined),
        body: () => html`<span class="hint">${t("audio.guard_timer_hint")}</span>
          ${textField({
            label: t("audio.guard_times"),
            value: Array.isArray(g.times) ? g.times.join(", ") : undefined,
            placeholder: TV_GUARD_TIMES.join(", "),
            hint: t("audio.guard_times_hint"),
            onChange: (v) => {
              const list = String(v ?? "").split(/[,;\s]+/).map(Number).filter((x) => Number.isFinite(x) && x > 0);
              this.set("tv.guard.times", list.length ? guardTimes({ times: list }) : undefined);
            },
          })}
          ${g.lock ? switchField({ label: t("audio.guard_lock_after"), checked: g.lock_after !== false, hint: t("audio.guard_lock_after_hint"), onChange: (v) => this.set("tv.guard.lock_after", v ? undefined : false) }) : nothing}`,
      })}
      ${on ? switchField({ label: t("audio.guard_confirm"), checked: g.confirm !== false, onChange: (v) => this.set("tv.guard.confirm", v ? undefined : false) }) : nothing}
      ${on
        ? html`<p class="group-title">${t("audio.guard_users")}</p>
            ${!admin
              ? html`<span class="hint">${t("audio.guard_users_admin")}</span>`
              : u?.failed
                ? html`<span class="hint">${t("audio.guard_users_failed")}</span>`
                : html`${(u?.all ?? []).map((x) =>
                    switchField({ label: x.name, checked: !!u?.sel.includes(x.id), onChange: (v) => this.saveGuardUsers(v ? [...(u?.sel ?? []), x.id] : (u?.sel ?? []).filter((id) => id !== x.id)) }),
                  )}`}
            <span class="hint">${t("audio.guard_users_hint")}</span>`
        : nothing}
    `;
  }

  /** Velikost obrázku v % šířky karty (prázdné = výchozí). */
  protected coverSizeField(): TemplateResult {
    const p = this.ac.player;
    const wide = p?.cover === "top" || p?.cover === "bottom";
    return numberField({ label: this.t("audio.cover_size"), value: p?.cover_size, min: 15, max: wide ? 100 : 60, step: 5, placeholder: wide ? 70 : 38, onChange: (v) => this.set("player.cover_size", v) });
  }

  /** Nastavení televize pro pole ovladače; karta Televize doplní nalezený ovladač. */
  protected tvCfg(): NonNullable<MediaCardConfig["tv"]> {
    return this.ac.tv ?? {};
  }

  /** Jde ovládání u TV bez entity ovladače vypnout? (Karta Televize ho má vždy, skrývá se v Prvcích karty.) */
  protected tvControlOff(): boolean {
    return true;
  }

  /** Aplikace v sekci Ovladač; karta Televize je má v Předvolbách. */
  protected appsInRemote(): boolean {
    return true;
  }

  protected appsHint(): string {
    return this.t("audio.tv_apps_hint");
  }

  /** Aplikace TV: seznam s pořadím, názvem a ikonou. */
  protected appsField(remoteSet: boolean): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const c = this.ac;
    const tvc = this.tvCfg();
    const ui = { moveLabel: t("editor.item_move"), removeLabel: t("audio.tv_remove"), openIdx: this.openIdx, update: () => this.requestUpdate() };
    return itemList<TvApp>(
        {
          id: "tvapp",
          title: t("audio.tv_apps"),
          hint: this.appsHint(),
          items: tvc.apps ?? [],
          name: (a) => a.name || t("audio.tv_app"),
          sub: (a) => a.activity ?? a.source ?? "",
          body: (a, put) => html`
            ${textField({ label: t("editor.text_name"), value: a.name, onChange: (v) => put({ ...a, name: v }) })}
            ${iconField({ hass: this.hass, label: t("editor.icon"), value: a.icon, onChange: (v) => put({ ...a, icon: v || undefined }) })}
            ${selectField({
              label: t("audio.tv_app_source"),
              value: a.source ?? "",
              options: [{ value: "", label: "–" }, ...((this.hass?.states[this.sourceEntity() ?? c.entity ?? ""]?.attributes?.source_list as string[] | undefined) ?? []).map((x) => ({ value: x, label: x }))],
              onChange: (v) => put({ ...a, source: v || undefined }),
            })}
            ${remoteSet ? textField({ label: t("audio.tv_app_activity"), value: a.activity, example: "com.netflix.ninja", onChange: (v) => put({ ...a, activity: v || undefined }) }) : nothing}
          `,
          save: (list) => this.set("tv.apps", list.length ? list : undefined),
          add: [{ label: t("audio.tv_app_add"), make: () => ({ name: "" }) }],
        },
        ui,
      );
  }

  /** Ovladač TV: šipky / touchpad, zámek plochy, integrace, tlačítka a aplikace (parts/tv-remote.ts). */
  protected tvFields(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const c = this.ac;
    const tvc = this.tvCfg();
    const ui = { moveLabel: t("editor.item_move"), removeLabel: t("audio.tv_remove"), openIdx: this.openIdx, update: () => this.requestUpdate() };
    const keyName = (k: TvKey) => t(`audio.tv_${k}`);
    const found = tvPlatform(this.hass, tvc.remote, c.entity);
    // LG webOS a Android TV přes ADB nemají entitu remote: ovladač jde přes přehrávač, ale jen když si ho uživatel zapne.
    const viaPlayer = !tvc.remote && ["webostv", "androidtv"].includes(tvc.platform && tvc.platform !== "auto" ? tvc.platform : found);
    const remoteSet = !!tvc.remote || (viaPlayer && (!!tvc.control || !this.tvControlOff()));
    const control = tvc.control ?? (viaPlayer && this.tvControlOff() ? "none" : "arrows");
    const buttons = (tvc.buttons ?? (control === "pad" ? TV_PAD_BUTTONS : ["back", "home"])).map((b) => (typeof b === "string" ? { key: b } : b) as TvButton);
    const saveButtons = (list: TvButton[]) => this.set("tv.buttons", list.map((b) => (b.key && !b.icon && !b.name && !b.command ? b.key : b)));
    return html`
      ${remoteSet || viaPlayer
        ? html`${segmentedField<"none" | "arrows" | "pad">({
            label: t("audio.tv_control"),
            value: control,
            options: [
              ...(viaPlayer && this.tvControlOff() ? [{ value: "none" as const, label: t("audio.tv_control_none") }] : []),
              { value: "arrows", label: t("audio.tv_control_arrows") },
              { value: "pad", label: t("audio.tv_control_pad") },
            ],
            onChange: (v) => this.set("tv.control", v === "none" || (v === "arrows" && (!viaPlayer || !this.tvControlOff())) ? undefined : v),
          })}
          ${control === "pad"
            ? html`${segmentedField<"tap" | "always">({
                  label: t("audio.tv_lock"),
                  value: tvc.lock ?? "tap",
                  options: [
                    { value: "tap", label: t("audio.tv_lock_tap") },
                    { value: "always", label: t("audio.tv_lock_always") },
                  ],
                  onChange: (v) => this.set("tv.lock", v === "tap" ? undefined : v),
                })}
                <span class="hint">${t(tvc.lock === "always" ? "audio.tv_lock_always_hint" : "audio.tv_lock_tap_hint")}</span>`
            : nothing}
          ${control !== "none" ? switchField({ label: t("audio.tv_haptic"), checked: tvc.haptic === true, hint: t("audio.tv_haptic_hint"), onChange: (v) => this.set("tv.haptic", v || undefined) }) : nothing}
          ${remoteSet ? selectField({
            label: t("audio.tv_platform"),
            value: tvc.platform ?? "auto",
            options: [{ value: "auto", label: t("audio.tv_platform_auto", { name: t(`audio.tvp_${found}`) }) }, ...TV_PLATFORMS.map((p) => ({ value: p, label: t(`audio.tvp_${p}`) }))],
            onChange: (v) => this.set("tv.platform", v === "auto" ? undefined : v),
          }) : nothing}`
        : nothing}
      ${remoteSet
        ? itemList<TvButton>(
            {
              id: "tvbtn",
              title: t("audio.tv_buttons"),
              hint: t("audio.tv_buttons_hint"),
              items: buttons,
              name: (b) => b.name || (b.key ? keyName(b.key) : b.command || t("audio.tv_custom")),
              sub: (b) => (b.command ? b.command : ""),
              body: (b, put) => html`
                ${selectField({
                  label: t("audio.tv_key"),
                  value: b.key ?? "",
                  options: [{ value: "", label: t("audio.tv_custom") }, ...TV_KEYS.map((k) => ({ value: k, label: keyName(k) }))],
                  onChange: (v) => put({ ...b, key: (v || undefined) as TvKey | undefined }),
                })}
                ${b.key ? nothing : textField({ label: t("audio.tv_command"), value: b.command, example: "KEY_SOURCE", onChange: (v) => put({ ...b, command: v || undefined }) })}
                ${textField({ label: t("editor.text_name"), value: b.name, placeholder: b.key ? keyName(b.key) : "", onChange: (v) => put({ ...b, name: v || undefined }) })}
                ${iconField({ hass: this.hass, label: t("editor.icon"), value: b.icon, onChange: (v) => put({ ...b, icon: v || undefined }) })}
              `,
              save: saveButtons,
              add: [{ label: t("audio.tv_button_add"), make: () => ({ key: "menu" }) }],
            },
            ui,
          )
        : nothing}
      ${this.appsInRemote() ? this.appsField(remoteSet) : nothing}
    `;
  }

  @state() private openSource?: string;

  /** Audio: porucha a vlastní (koment 388). */
  protected statusKinds(): StatusKind[] {
    return ["fault", "custom"];
  }

  protected hasStatusChips(): boolean {
    return true;
  }

  private tOr(key: string, fallback: string): string {
    const v = this.t(key);
    return v === key ? fallback : v;
  }

  protected get ac(): MediaCardConfig {
    return (this.config ?? {}) as MediaCardConfig;
  }

  /** Bloky vzoru vidí Audio jako kruhový ovladač hlasitosti. */
  protected get cfg(): ModeCardConfig {
    const c = this.ac;
    return { ...c, dial_entity: c.entity, dial_attribute: "volume", slider_entity: undefined } as ModeCardConfig;
  }

  protected hasButtonRows(): boolean {
    return true;
  }

  protected minWidth(): CardWidth {
    return this.ac.layout === "minimal" || this.ac.layout === "compact" ? "third" : "half";
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "dial", "modes", "eq", "playback", "appearance", "layout", "advanced"];
  }

  /** Společné části a sekce ze základu, bez voleb Média (pro kartu Televize). */
  protected baseParts(): CardSection[] {
    return super.extraParts();
  }

  protected baseSection(id: SectionId): TemplateResult | undefined {
    return super.renderSection(id);
  }

  protected extraParts(): CardSection[] {
    const c = this.ac;
    return [
      ...super.extraParts(),
      ...(Array.isArray(c.players) && c.players.length ? (["players"] as CardSection[]) : []),
      ...(Array.isArray(c.zones) && c.zones.length ? (["zones"] as CardSection[]) : []),
      ...(c.device_image ? (["device"] as CardSection[]) : []),
      ...(Array.isArray(c.volume?.presets) && c.volume!.presets.length ? (["volpresets"] as CardSection[]) : []),
      "more",
      "modes",
      ...(c.eq ? (["eq"] as CardSection[]) : []),
      ...(c.group?.show ? (["group"] as CardSection[]) : []),
      ...(c.tv ? (["tv"] as CardSection[]) : []),
      "playback",
      ...(c.channels?.show ? (["channels"] as CardSection[]) : []),
      ...(c.viz?.kind && c.viz.kind !== "none" ? (["viz"] as CardSection[]) : []),
    ];
  }

  /** Entita, jejíž zdroje editor nabízí (karta Televize ji najde i mezi ostatními). */
  protected sourceEntity(): string | undefined {
    return this.ac.entity;
  }

  private sourceSt() {
    return this.hass?.states?.[this.sourceEntity() ?? ""];
  }

  /** Výchozí uspořádání zdrojů. */
  protected sourcesLayout(): "rows" | "inline" {
    return "rows";
  }

  protected sourceLabel(s: string): string {
    return s;
  }

  private st() {
    return this.ac.entity ? this.hass?.states?.[this.ac.entity] : undefined;
  }

  /** Zdroje mají vlastní pravidla (sources.rules), ne seznam předvoleb (návrh 33, bod 2). */
  protected hasPresetAnimBlock(): boolean {
    return Array.isArray(this.ac.presets);
  }

  /** Animace podle stavu zdroje (návrh 33, bod 2) – v rozbaleném řádku zdroje (komenty 453–458: nastavení u položky). */
  private sourceRules(m: string): TemplateResult {
    const c = this.ac;
    return html`<p class="group-title">${this.t("looks.rules_title")}</p>
      ${renderAnimRules({
        hass: this.hass,
        t: (key, v) => this.t(key, v),
        rules: c.sources?.rules?.[m],
        key: `ausrc-${m}`,
        entityHint: this.t("looks.rules_item_entity"),
        fallbackEntity: this.sourceEntity(),
        onChange: (r) => {
          const next = { ...(c.sources?.rules ?? {}) };
          if (r && r.length) next[m] = r;
          else delete next[m];
          this.set("sources.rules", Object.keys(next).length ? next : undefined);
        },
      })}`;
  }

  @state() private openMode?: string;

  protected defaultPresetItems(): ActionItem[] {
    const list = this.sourceSt()?.attributes?.source_list;
    if (!Array.isArray(list)) return [];
    // Stejně jako karta: pořadí a skrytí ze Zdrojů, názvy a ikony (28. 11.: po úpravě se neztratí).
    const icons = this.ac.sources?.icons ?? {};
    return pickOrder(list as string[], this.ac.sources?.list).map((s) => ({ entity: this.sourceEntity(), action: "select_option", option: s, name: this.ac.sources?.names?.[s] || this.sourceLabel(s), ...(icons[s] ? { icon: icons[s], show_icon: true } : { hide_icon: true }) }) as ActionItem);
  }

  protected hasSecondArc(): boolean {
    return !!this.ac.second && this.ac.second !== "none";
  }

  /** Chování → Předvolby hlasitosti („Noc 20 %“): název a hodnota, přidat a odebrat. */
  private volumePresets(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const list = Array.isArray(this.ac.volume?.presets) ? this.ac.volume!.presets : [];
    const save = (l: { name: string; value: number }[]) => this.set("volume.presets", l.length ? l : undefined);
    return html`<p class="group-title">${t("audio.vol_presets")}</p>
      ${list.map(
        (p, i) => html`<div class="group">
          ${textField({ label: t("audio.vol_preset_name"), value: p.name, onChange: (v) => save(list.map((x, j) => (j === i ? { ...x, name: v ?? "" } : x))) })}
          ${numberField({ label: t("audio.vol_preset_value"), value: p.value, min: 0, max: 100, step: 1, placeholder: null, onChange: (v) => save(list.map((x, j) => (j === i ? { ...x, value: Number(v) || 0 } : x))) })}
          <button type="button" class="secondary" @click=${() => save(list.filter((_, j) => j !== i))}>${t("audio.remove")}</button>
        </div>`,
      )}
      <button type="button" class="secondary" @click=${() => save([...list, { name: t("audio.vol_preset_new"), value: 20 }])}>${t("audio.vol_preset_add")}</button>`;
  }

  /** Výběr oblíbené procházením přehrávače (stejný díl jako okno Procházet na kartě). */
  private favBrowser = new MediaBrowser(() => this.requestUpdate());
  @state() private favBrowsing = false;

  /** Přehrávání → Oblíbené (dlaždice na kartě), výběr procházením, Procházet a Hledat. */
  /** Seznam kanálů z Kodi: kde se ukáže, podoba, skupina, ovladač TV (parts/channels.ts). */
  protected channelIds(): (string | undefined)[] {
    return [this.ac.entity, ...(this.ac.players ?? []).map((p) => p?.entity)];
  }

  protected loginEntities(): (string | undefined)[] {
    return this.channelIds();
  }

  protected channelsBlock(ownRemote = true): TemplateResult | typeof nothing {
    const c = this.ac;
    const t = (k: string) => this.t(k);
    const ids = this.channelIds();
    if (!ids.some((id) => isKodi(this.hass, id)) || c.layout === "compact" || c.layout === "minimal") return nothing;
    const ch = c.channels ?? {};
    const display = ch.display ?? "popup";
    // Skupiny zná editor, jakmile se seznam v prohlížeči jednou načetl; jinak se název napíše.
    const groups = recall<Guide>(`channels|${ids.find((id) => isKodi(this.hass, id))}`)?.groups ?? [];
    return switchBlock({
      label: t("audio.ch_show"),
      checked: ch.show === true,
      onChange: (v) => this.set("channels.show", v || undefined),
      body: () => html`
        ${segmentedField<"popup" | "expand" | "card">({
          label: t("audio.ch_display"),
          value: display,
          options: [
            { value: "popup", label: t("audio.ch_popup") },
            { value: "expand", label: t("audio.ch_expand") },
            { value: "card", label: t("audio.ch_card") },
          ],
          onChange: (v) => this.set("channels.display", v === "popup" ? undefined : v),
        })}
        ${segmentedField<"list" | "compact" | "tiles">({
          label: t("audio.ch_view"),
          value: ch.view ?? "list",
          options: [
            { value: "list", label: t("audio.ch_list") },
            { value: "compact", label: t("audio.ch_compact") },
            { value: "tiles", label: t("audio.ch_tiles") },
          ],
          onChange: (v) => this.set("channels.view", v === "list" ? undefined : v),
        })}
        ${display === "popup" ? nothing : numberField({ label: t("audio.ch_rows"), value: ch.rows, placeholder: String(CHANNEL_ROWS), min: 1, max: 20, step: 1, onChange: (v) => this.set("channels.rows", v) })}
        ${switchField({ label: t("audio.ch_next_show"), checked: ch.next === true, onChange: (v) => this.set("channels.next", v || undefined) })}
        ${groups.length
          ? selectField({ label: t("audio.ch_first"), value: ch.group ?? "", options: [{ value: "", label: t("audio.ch_all") }, ...groups.map((g) => ({ value: g.name, label: g.name }))], onChange: (v) => this.set("channels.group", v || undefined) })
          : textField({ label: t("audio.ch_first"), value: ch.group, placeholder: t("audio.ch_all"), hint: t("audio.ch_first_hint"), onChange: (v) => this.set("channels.group", v.trim() || undefined) })}
        ${ownRemote
          ? html`${entityField({ hass: this.hass, label: t("audio.ch_remote"), value: ch.remote, domains: ["remote"], onChange: (v) => this.set("channels.remote", v || undefined) })}
              <span class="hint">${t("audio.ch_remote_hint")}</span>`
          : nothing}
        <span class="hint">${t("audio.ch_hint")}</span>`,
    });
  }

  private favoritesBlock(): TemplateResult {
    const c = this.ac;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = this.st();
    const list = Array.isArray(c.favorites) ? c.favorites : [];
    const save = (l: MediaFavorite[]) => this.set("favorites", l.length ? l : undefined);
    const browse = canBrowse(st);
    return html`${itemList<MediaFavorite>(
        {
          id: "fav",
          title: t("audio.favorites"),
          hint: t("audio.favorites_hint"),
          items: list,
          name: (f) => f.name || f.media_content_id || f.script || "—",
          sub: (f) => f.script ?? f.media_content_type ?? "",
          body: (f, put) => html`
            ${textField({ label: t("audio.fav_name"), value: f.name, onChange: (v) => put({ ...f, name: v || undefined }) })}
            ${textField({ label: t("audio.fav_image"), value: f.image, placeholder: "/local/", onChange: (v) => put({ ...f, image: v.trim() || undefined }) })}
            ${iconField({ hass: this.hass, label: t("audio.fav_icon"), value: f.icon, onChange: (v) => put({ ...f, icon: v || undefined }) })}
            ${f.script || (!f.media_content_id && !f.media_content_type)
              ? entityField({ hass: this.hass, label: t("audio.fav_script"), value: f.script, domains: ["script", "scene"], onChange: (v) => put({ ...f, script: v || undefined }) })
              : nothing}
            ${f.script
              ? nothing
              : html`${textField({ label: t("audio.fav_id"), value: f.media_content_id, onChange: (v) => put({ ...f, media_content_id: v.trim() || undefined }) })}
                  ${textField({ label: t("audio.fav_type"), value: f.media_content_type, example: "music", onChange: (v) => put({ ...f, media_content_type: v.trim() || undefined }) })}`}
          `,
          save,
          add: [
            { label: t("audio.fav_add_media"), make: () => ({ name: t("audio.fav_new"), media_content_type: "music" }) },
            { label: t("audio.fav_add_script"), make: () => ({ name: t("audio.fav_new"), script: "" }) },
          ],
        },
        { moveLabel: t("editor.item_move"), removeLabel: t("audio.remove"), openIdx: this.openIdx, update: () => this.requestUpdate() },
      )}
      ${browse
        ? html`<button type="button" class="secondary" @click=${() => {
              this.favBrowsing = !this.favBrowsing;
              if (this.favBrowsing) void this.favBrowser.open(this.hass, c.entity ?? "", c.browse?.root);
            }}>${t(this.favBrowsing ? "audio.fav_browse_close" : "audio.fav_browse")}</button>
            ${this.favBrowsing
              ? html`<div class="favbrowse">${this.favBrowser.render({
                  hass: this.hass,
                  search: canSearch(st),
                  t: (k) => t(k),
                  pickLabel: t("audio.fav_add"),
                  onPick: (it) => save([...list, { name: it.title, media_content_id: it.media_content_id, media_content_type: it.media_content_type, image: safeImage(it.thumbnail) }]),
                })}<span class="hint">${t("audio.fav_browse_hint")}</span></div>`
              : nothing}
            ${switchField({ label: t("audio.browse_show"), checked: c.browse?.show === true, hint: t("audio.browse_show_hint"), onChange: (v) => this.set("browse.show", v || undefined) })}
            ${c.browse?.show && canSearch(st) ? switchField({ label: t("audio.search"), checked: c.browse?.search !== false, onChange: (v) => this.set("browse.search", v ? undefined : false) }) : nothing}`
        : html`<span class="hint">${t("audio.browse_none")}</span>`}`;
  }

  static styles = [...ViModeCardEditor.styles, tileStyles, playbackStyles];

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.ac;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = this.st();
    switch (id) {
      case "entity": {
        const zones = Array.isArray(c.zones) ? c.zones : [];
        const setZones = (z: { entity: string; name?: string }[]) => this.set("zones", z.length ? z : undefined);
        const players = Array.isArray(c.players) ? c.players : [];
        const setPlayers = (l: { entity: string; name?: string }[]) => this.set("players", l.length ? l : undefined);
        return html`
          ${entityField({ hass: this.hass, label: t("audio.ed_entity"), value: c.entity, domains: AUDIO_DOMAINS, onChange: (v) => this.set("entity", v) })}
          <p class="group-title">${t("audio.players")}</p>
          ${players.map(
            (p, i) => html`<div class="group">
              ${entityField({ hass: this.hass, label: t("audio.player_n", { n: String(i + 2) }), value: p.entity, domains: AUDIO_DOMAINS, onChange: (v) => setPlayers(v ? players.map((x, j) => (j === i ? { ...x, entity: v } : x)) : players.filter((_, j) => j !== i)) })}
              ${textField({ label: t("audio.player_name"), value: p.name, onChange: (v) => setPlayers(players.map((x, j) => (j === i ? { ...x, name: v || undefined } : x))) })}
            </div>`,
          )}
          ${entityField({ hass: this.hass, label: t("audio.player_add"), value: "", domains: AUDIO_DOMAINS, onChange: (v) => v && setPlayers([...players, { entity: v }]) })}
          ${players.length ? switchField({ label: t("audio.players_auto"), checked: c.players_auto !== false, hint: t("audio.players_auto_hint"), onChange: (v) => this.set("players_auto", v ? undefined : false) }) : nothing}
          <span class="hint">${t("audio.players_hint")}</span>
          <p class="group-title">${t("audio.zones")}</p>
          ${zones.map(
            (z, i) => html`<div class="group">
              ${entityField({ hass: this.hass, label: t("audio.zone_n", { n: String(i + 2) }), value: z.entity, domains: AUDIO_DOMAINS, onChange: (v) => setZones(v ? zones.map((x, j) => (j === i ? { ...x, entity: v } : x)) : zones.filter((_, j) => j !== i)) })}
              ${textField({ label: t("audio.zone_name"), value: z.name, placeholder: t("audio.zone_n", { n: String(i + 2) }), onChange: (v) => setZones(zones.map((x, j) => (j === i ? { ...x, name: v || undefined } : x))) })}
            </div>`,
          )}
          ${entityField({ hass: this.hass, label: t("audio.zone_add"), value: "", domains: AUDIO_DOMAINS, onChange: (v) => v && setZones([...zones, { entity: v }]) })}
          <span class="hint">${t("audio.zones_hint")}</span>
        `;
      }
      case "content": {
        type K = "name" | "state" | "source" | "sound_mode" | "subtitle";
        const on = (k: K) => (c.texts as Record<string, boolean> | undefined)?.[k] !== false;
        const toggle = (k: K, label: string, field?: TemplateResult) => html`<div class="text-item">
          ${switchField({ label, checked: on(k), onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) })}
          ${on(k) && field ? field : nothing}
        </div>`;
        return html`
          ${toggle("name", t("editor.text_name"), textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: entityName(st, c.entity ?? ""), onChange: (v) => this.set("name", v) }))}
          ${toggle("state", t("audio.text_state"), textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) }))}
          ${toggle("source", t("audio.text_source"))}
          ${toggle("sound_mode", t("audio.text_sound_mode"))}
          ${toggle("subtitle", t("editor.text_subtitle"), textField({ label: t("editor.text_custom"), value: c.subtitle, placeholder: entityArea(this.hass, c.entity ?? ""), onChange: (v) => this.set("subtitle", v) }))}
        `;
      }
      case "behavior":
        return html`
          ${numberField({ label: t("audio.vol_max"), value: c.volume?.max, min: 1, max: 100, step: 1, hint: t("audio.vol_max_hint"), placeholder: 100, onChange: (v) => this.set("volume.max", v) })}
          ${numberField({ label: t("audio.vol_min"), value: c.volume?.min, min: 0, max: 99, step: 1, placeholder: 0, onChange: (v) => this.set("volume.min", v) })}
          ${numberField({ label: t("audio.vol_step"), value: c.volume?.step, min: 1, max: 20, step: 1, hint: t("audio.vol_step_hint"), placeholder: 2, onChange: (v) => this.set("volume.step", v) })}
          ${this.volumePresets()}
          ${switchField({ label: t("audio.sleep"), checked: c.sleep === true, hint: t("audio.sleep_hint"), onChange: (v) => this.set("sleep", v || undefined) })}
          ${super.renderSection(id)}
        `;
      case "values": {
        // Jeden seznam Zdroje (návrh 13, bod 12): pořadí ⠿, zobrazit / skrýt a po klepnutí název a ikona.
        const src = this.sourceSt();
        const all = Array.isArray(src?.attributes?.source_list) ? (src!.attributes.source_list as string[]) : [];
        const names = c.sources?.names ?? {};
        const icons = c.sources?.icons ?? {};
        const legacy = Array.isArray(c.presets);
        const m = this.openSource;
        // Blok 3 (návrh 23): nastavení zdroje se rozbalí pod řádkem seznamu.
        const sourceBody =
          m !== undefined && all.includes(m) && !legacy
            ? html`${textField({ label: t("editor.text_name"), value: names[m], placeholder: this.sourceLabel(m), onChange: (v) => { const next = { ...names }; if (v) next[m] = v; else delete next[m]; this.set("sources.names", Object.keys(next).length ? next : undefined); } })}
            ${iconField({ hass: this.hass, label: t("editor.icon"), value: icons[m], onChange: (v) => { const next = { ...icons }; if (v) next[m] = v; else delete next[m]; this.set("sources.icons", Object.keys(next).length ? next : undefined); } })}
            <span class="hint">${t("audio.source_item_hint")}</span>
            ${this.sourceRules(m)}`
            : undefined;
        return html`
          ${switchField({ label: t("audio.sources_show"), checked: c.sources?.show !== false, onChange: (v) => this.set("sources.show", v ? undefined : false) })}
          ${c.sources?.show === false
            ? nothing
            : !all.length
              ? html`<span class="hint">${t("audio.sources_none")}</span>`
              : legacy
                ? html`<span class="hint">${t("audio.sources_legacy")}</span>
                    <button type="button" class="secondary" @click=${() => this.set("presets", undefined)}>${t("audio.sources_legacy_reset")}</button>`
                : html`<p class="group-title">${t("audio.sources")}</p>
                    ${orderList({ all, list: c.sources?.list, name: (x) => names[x] || this.sourceLabel(x), icon: (x) => icons[x], onSave: (v) => this.set("sources.list", v), onOpen: (x) => (this.openSource = this.openSource === x ? undefined : x), open: m, body: sourceBody, t: (k) => this.t(k) })}
                    ${segmentedField<"rows" | "inline" | "wheel">({
                      label: t("audio.sources_arrange"),
                      value: c.presets_layout === "inline" || c.presets_layout === "wheel" || c.presets_layout === "rows" ? c.presets_layout : this.sourcesLayout(),
                      options: [
                        { value: "rows", label: t("editor.presets_layout_rows") },
                        { value: "inline", label: t("editor.buttons_width_inline") },
                        { value: "wheel", label: t("audio.sources_wheel") },
                      ],
                      onChange: (v) => this.set("presets_layout", v === this.sourcesLayout() ? undefined : v),
                    })}
                    ${c.presets_layout === "wheel" ? html`<span class="hint">${t("audio.sources_wheel_hint")}</span>${sideTapField({ t, value: c.side_tap, onChange: (v) => this.set("side_tap", v) })}` : numberField({ label: t("audio.sources_max"), value: c.sources?.max, min: 2, max: 20, step: 1, hint: t("audio.sources_max_hint"), placeholder: 6, onChange: (v) => this.set("sources.max", v) })}`}
          ${legacy ? super.renderSection(id) : this.blocksBlock()}
        `;
      }
      case "dial":
        return html`
          ${segmentedField<"dial" | "image">({
            label: t("audio.control"),
            value: c.device_image !== undefined ? "image" : "dial",
            options: [
              { value: "dial", label: t("audio.control_dial") },
              { value: "image", label: t("audio.control_image") },
            ],
            onChange: (v) => this.set("device_image", v === "image" ? (c.device_image ?? "") : undefined),
          })}
          ${c.device_image !== undefined
            ? html`${textField({ label: t("audio.device_image"), value: c.device_image, placeholder: "/local/", hint: t("audio.device_image_hint"), onChange: (v) => this.set("device_image", v ?? "") })}`
            : nothing}
          ${segmentedField<"none" | "progress" | "zone" | "entity">({
            label: t("thermo.second"),
            value: c.second ?? "none",
            options: [
              { value: "none", label: t("thermo.second_none") },
              { value: "progress", label: t("audio.second_progress") },
              { value: "zone", label: t("audio.second_zone") },
              { value: "entity", label: t("thermo.second_entity") },
            ],
            onChange: (v) => this.set("second", v === "none" ? undefined : v),
          })}
          ${c.second === "entity"
            ? html`${entityField({ hass: this.hass, label: t("thermo.second_entity"), value: c.second_entity, onChange: (v) => this.set("second_entity", v || undefined) })}
                ${numberField({ label: t("thermo.second_min"), value: c.second_min, placeholder: t("graph.auto"), onChange: (v) => this.set("second_min", v) })}
                ${numberField({ label: t("thermo.second_max"), value: c.second_max, placeholder: t("graph.auto"), onChange: (v) => this.set("second_max", v) })}`
            : nothing}
          <span class="hint">${t("audio.second_hint")}</span>
        `;
      case "modes": {
        const all = Array.isArray(st?.attributes?.sound_mode_list) ? (st!.attributes.sound_mode_list as string[]) : [];
        const nm = (m: string) => humanMode(m, (k, f) => this.tOr(k, f));
        return html`
          ${switchField({ label: t("audio.modes_show"), checked: c.sound_modes?.show !== false, onChange: (v) => this.set("sound_modes.show", v ? undefined : false) })}
          ${c.sound_modes?.show === false
            ? nothing
            : all.length
              ? orderList({ all, list: c.sound_modes?.list, name: (m) => c.sound_modes?.names?.[m] || nm(m), original: nm, names: c.sound_modes?.names, onRename: (v) => this.set("sound_modes.names", v), onSave: (v) => this.set("sound_modes.list", v), item: { open: this.openMode, setOpen: (x) => (this.openMode = x) }, t: (k) => this.t(k) })
              : html`<span class="hint">${t("audio.modes_none")}</span>`}
          ${this.buttonsWidthField()}
        `;
      }
      case "eq": {
        const e = c.eq ?? {};
        const bands = Array.isArray(e.bands) ? e.bands : [];
        const setBands = (b: { entity: string; name?: string }[]) => this.set("eq.bands", b.length ? b : undefined);
        return html`
          ${entityField({ hass: this.hass, label: t("audio.eq_preset_entity"), value: e.preset_entity, domains: ["select", "input_select"], onChange: (v) => this.set("eq.preset_entity", v || undefined) })}
          <p class="group-title">${t("audio.eq_bands")}</p>
          ${bands.map(
            (b, i) => html`<div class="group">
              ${entityField({ hass: this.hass, label: t("audio.eq_band_n", { n: String(i + 1) }), value: b.entity, domains: ["number", "input_number"], onChange: (v) => setBands(v ? bands.map((x, j) => (j === i ? { ...x, entity: v } : x)) : bands.filter((_, j) => j !== i)) })}
              ${textField({ label: t("audio.eq_band_name"), value: b.name, example: "Basy / 125 Hz", onChange: (v) => setBands(bands.map((x, j) => (j === i ? { ...x, name: v || undefined } : x))) })}
            </div>`,
          )}
          ${entityField({ hass: this.hass, label: t("audio.eq_band_add"), value: "", domains: ["number", "input_number"], onChange: (v) => v && setBands([...bands, { entity: v }]) })}
          ${entityField({ hass: this.hass, label: t("audio.loudness"), value: e.loudness_entity, domains: ["switch", "input_boolean"], onChange: (v) => this.set("eq.loudness_entity", v || undefined) })}
          ${switchField({ label: t("audio.eq_presets"), checked: e.presets !== false, hint: t("audio.eq_presets_hint"), onChange: (v) => this.set("eq.presets", v ? undefined : false) })}
          ${segmentedField<"card" | "expand" | "popup" | "list">({
            label: t("audio.eq_display"),
            value: e.display ?? "popup",
            options: [
              { value: "card", label: t("audio.eq_card") },
              { value: "expand", label: t("audio.eq_expand") },
              { value: "popup", label: t("audio.eq_popup") },
              { value: "list", label: t("audio.eq_list") },
            ],
            onChange: (v) => this.set("eq.display", v === "popup" ? undefined : v),
          })}
          ${segmentedField<"none" | "popup" | "list">({
            label: t("audio.eq_hold"),
            value: e.hold ?? "none",
            options: [
              { value: "none", label: t("audio.eq_none") },
              { value: "popup", label: t("audio.eq_popup") },
              { value: "list", label: t("audio.eq_list") },
            ],
            onChange: (v) => this.set("eq.hold", v === "none" ? undefined : v),
          })}
          <span class="hint">${t("audio.eq_hint")}</span>
        `;
      }
      case "playback":
        return html`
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
          ${switchField({ label: t("audio.pb_cover"), checked: c.playback?.cover !== false, onChange: (v) => this.set("playback.cover", v ? undefined : false) })}
          ${switchField({ label: t("audio.pb_progress"), checked: c.playback?.progress !== false, hint: t("audio.pb_progress_hint"), onChange: (v) => this.set("playback.progress", v ? undefined : false) })}
          ${switchField({ label: t("audio.pb_shuffle"), checked: c.playback?.shuffle !== false, onChange: (v) => this.set("playback.shuffle", v ? undefined : false) })}
          ${switchField({ label: t("audio.pb_queue"), checked: c.playback?.queue === true, hint: t("audio.pb_queue_hint"), onChange: (v) => this.set("playback.queue", v || undefined) })}
          ${switchField({ label: t("audio.pb_move"), checked: c.playback?.move === true, hint: t("audio.pb_move_hint"), onChange: (v) => this.set("playback.move", v || undefined) })}
          ${[c.entity, ...(c.players ?? []).map((p) => p?.entity)].some((id) => isKodi(this.hass, id))
            ? (["next", "plot", "source"] as const).map((k) =>
                switchField({ label: t(`audio.pb_kodi_${k}`), checked: c.playback?.[k] === true, hint: k === "source" ? t("audio.pb_kodi_hint") : undefined, onChange: (v) => this.set(`playback.${k}`, v || undefined) }),
              )
            : nothing}
          ${textField({ label: t("audio.pb_fallback"), value: c.playback?.fallback, placeholder: "/local/", hint: t("audio.pb_fallback_hint"), onChange: (v) => this.set("playback.fallback", v.trim() || undefined) })}
          ${this.channelsBlock()}
          ${this.favoritesBlock()}
          <p class="group-title">${t("audio.viz")}</p>
          ${segmentedField<"none" | "bars" | "wave" | "ring" | "bg">({
            label: t("audio.viz_kind"),
            value: c.viz?.kind ?? "none",
            options: [
              { value: "none", label: t("audio.eq_none") },
              { value: "bars", label: t("audio.viz_bars") },
              { value: "wave", label: t("audio.viz_wave") },
              { value: "ring", label: t("audio.viz_ring") },
              { value: "bg", label: t("audio.viz_bg") },
            ],
            onChange: (v) => this.set("viz.kind", v === "none" ? undefined : v),
          })}
          ${c.viz?.kind && c.viz.kind !== "none"
            ? html`${entityField({ hass: this.hass, label: t("audio.viz_entity"), value: c.viz.entity, domains: ["sensor", "number", "input_number"], onChange: (v) => this.set("viz.entity", v || undefined) })}
                ${c.viz.entity ? textField({ label: t("audio.viz_attribute"), value: c.viz.attribute, example: "spectrum", onChange: (v) => this.set("viz.attribute", v || undefined) }) : nothing}`
            : nothing}
          <span class="hint">${t("audio.viz_hint")}</span>
          ${this.isTv()
            ? html`<details class="subsec" ?open=${!!c.tv}>
                <summary><span>${t("audio.tv")}</span></summary>
                ${entityField({ hass: this.hass, label: t("audio.tv_image"), value: c.tv?.image_entity, domains: ["camera", "image"], onChange: (v) => this.set("tv.image_entity", v || undefined) })}
                ${entityField({ hass: this.hass, label: t("audio.tv_remote"), value: c.tv?.remote, domains: ["remote"], onChange: (v) => this.set("tv.remote", v || undefined) })}
                <span class="hint">${t("audio.tv_hint")}</span>
                ${this.tvFields()}
                ${this.guardFields()}
              </details>`
            : nothing}
          <p class="group-title">${t("audio.group")}</p>
          ${switchField({ label: t("audio.group_show"), checked: c.group?.show === true, hint: t("audio.group_hint"), onChange: (v) => this.set("group.show", v || undefined) })}
          ${c.group?.show === true ? switchField({ label: t("audio.group_volumes"), checked: c.group?.volumes === true, hint: t("audio.group_volumes_hint"), onChange: (v) => this.set("group.volumes", v || undefined) }) : nothing}
        `;
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${switchField({ label: t("editor.el_power"), checked: el("power_button") !== false, onChange: (v) => this.set("elements.power_button", v ? undefined : false) })}
          ${switchField({ label: t("editor.el_more"), checked: el("more_button") === true, hint: t("editor.el_more_hint"), onChange: (v) => this.set("elements.more_button", v ? true : undefined) })}
          ${switchField({ label: t("editor.el_dial"), checked: el("dial") !== false, onChange: (v) => this.set("elements.dial", v ? undefined : false) })}
          ${switchField({ label: t("audio.el_buttons"), checked: el("stepper") !== false, onChange: (v) => this.set("elements.stepper", v ? undefined : false) })}
          ${switchField({ label: t("audio.mute"), checked: el("mute") !== false, onChange: (v) => this.set("elements.mute", v ? undefined : false) })}
          ${switchField({ label: t("audio.sources"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => this.set("elements.presets", v ? undefined : false) })}
          ${switchField({ label: t("audio.sound_modes"), checked: el("modes") !== false, onChange: (v) => this.set("elements.modes", v ? undefined : false) })}
          ${switchField({ label: t("editor.section_playback"), checked: el("playback") !== false, onChange: (v) => this.set("elements.playback", v ? undefined : false) })}
          ${c.channels?.show ? switchField({ label: t("audio.channels"), checked: el("channels") !== false, onChange: (v) => this.set("elements.channels", v ? undefined : false) }) : nothing}
          ${Array.isArray(c.players) && c.players.length ? switchField({ label: t("audio.players"), checked: el("players") !== false, onChange: (v) => this.set("elements.players", v ? undefined : false) }) : nothing}
          ${Array.isArray(c.zones) && c.zones.length ? switchField({ label: t("audio.zones"), checked: el("zones") !== false, onChange: (v) => this.set("elements.zones", v ? undefined : false) }) : nothing}
          ${this.valueItems().length ? switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
          ${c.layout === "compact" || c.layout === "minimal" || c.layout === "player" ? nothing : this.renderOrder()}
        `;
      }
      case "layout": {
        type L = "normal" | "compact" | "minimal" | "player";
        return html`
          ${this.widthField()}
          ${segmentedField<L>({
            ess: true, label: t("editor.layout"),
            value: c.layout === "compact" || c.layout === "minimal" || c.layout === "player" ? c.layout : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
              { value: "player", label: t("audio.layout_player") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          ${c.layout === "compact" || c.layout === "minimal" ? switchField({ label: t("audio.ed_compact_cover"), checked: c.compact_cover === true, hint: t("audio.ed_compact_cover_hint"), onChange: (v) => this.set("compact_cover", v ? true : undefined) }) : nothing}
          ${c.layout === "player"
            ? html`${segmentedField<CoverPlace>({
                  label: t("audio.cover_place"),
                  value: c.player?.cover ?? "left",
                  options: [
                    { value: "left", label: t("audio.cover_left") },
                    { value: "right", label: t("audio.cover_right") },
                    { value: "top", label: t("audio.cover_top") },
                    { value: "bottom", label: t("audio.cover_bottom") },
                  ],
                  onChange: (v) => this.set("player.cover", v === "left" ? undefined : v),
                })}
                ${c.player?.volume === "dial" ? nothing : this.coverSizeField()}
                ${segmentedField<"slider" | "dial">({
                  label: t("audio.player_volume"),
                  value: c.player?.volume ?? "slider",
                  options: [
                    { value: "slider", label: t("audio.player_slider") },
                    { value: "dial", label: t("audio.control_dial") },
                  ],
                  onChange: (v) => this.set("player.volume", v === "slider" ? undefined : v),
                })}
                <span class="hint">${t("audio.player_hint")}</span>`
            : nothing}
          ${c.layout === "compact" || c.layout === "minimal" || c.layout === "player" ? nothing : this.dialTypeField()}
          ${c.layout === "minimal" || c.layout === "player"
            ? nothing
            : switchField({
                label: t("audio.vslider"),
                checked: (c.layout === "compact" || c.dial_type === "slider") && c.vertical?.dial_slider === true,
                hint: t("audio.vslider_hint"),
                onChange: (v) => {
                  if (v && c.layout !== "compact") this.set("dial_type", "slider");
                  this.set("vertical.dial_slider", v ? true : undefined);
                },
              })}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["entity"]);
      default:
        return super.renderSection(id);
    }
  }
}
