// Sdílený díl: seznam televizních kanálů z Kodi (25. 12. 2026, průzkum docs/vyzkum/kodi.md). Co na kterém kanálu právě
// běží a jak daleko pořad je; ťuknutí přepne. Program čte integrace (custom_components/vi/kodi.py), poloha pořadu se
// počítá zde podle začátku a konce, takže se HA neptá pořád dokola.
// Části pro vlastní CSS: channels, channel, channel-logo, channel-title, channel-time, bar.
import { css, html, nothing, type TemplateResult } from "lit";
import { recall, remember } from "../core/last-data";
import type { HomeAssistant } from "../core/types";
import { tv } from "../tokens/tokens";
import { renderProgress } from "./chart";
import { closeFloat, floatSupported, renderFloat, toggleFloat } from "./floating";
import { press } from "./press";
import { renderPresets } from "./presets";

export interface Programme {
  title: string;
  start?: number | null;
  end?: number | null;
  plot?: string | null;
  genre?: string | null;
  pic?: string | null;
}

export interface Channel {
  id: number;
  number?: number | null;
  name: string;
  logo?: string | null;
  last?: string | null;
  groups?: number[];
  now?: Programme | null;
  next?: Programme | null;
}

export interface Guide {
  from?: string | null;
  groups: { id: number; name: string }[];
  channels: Channel[];
}

/** Nastavení seznamu na kartě (channels:). */
export interface ChannelsConfig {
  show?: boolean;
  /** Kde: okno po ťuknutí na tlačítko (výchozí), rozbalit na kartě, stále na kartě. */
  display?: "popup" | "expand" | "card";
  view?: "list" | "compact" | "tiles";
  /** Kolik řádků je vidět na kartě (zbytek se roluje). */
  rows?: number;
  next?: boolean;
  /** Skupina kanálů otevřená jako první (název skupiny z Kodi). */
  group?: string;
  /** Ovladač TV (Android TV), který Kodi spustí, když na TV neběží. */
  remote?: string;
}

export const CHANNEL_ROWS = 5;
const RECENT = "recent";

/** Jak daleko pořad je (0–1); bez časů nic. */
export function programmeShare(p: Programme | null | undefined, now: number): number | undefined {
  if (p?.start == null || p.end == null || p.end <= p.start) return undefined;
  return Math.min(1, Math.max(0, (now - p.start) / (p.end - p.start)));
}

/** Pořad, který běží teď: po konci prvního platí další, než přijde nový seznam. */
export function current(c: Channel, now: number): { now?: Programme; next?: Programme } {
  if (c.now?.end && now >= c.now.end) return c.next && (!c.next.start || now >= c.next.start) && (!c.next.end || now < c.next.end) ? { now: c.next } : { next: c.next?.start && now < c.next.start ? c.next : undefined };
  return { now: c.now ?? undefined, next: c.next ?? undefined };
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Hledání v názvu, čísle kanálu i v pořadu, bez ohledu na diakritiku. */
export function filterChannels(list: Channel[], o: { group?: number | "recent"; query?: string; now: number }): Channel[] {
  let out = list;
  if (o.group === RECENT) out = list.filter((c) => c.last && !c.last.startsWith("1970")).sort((a, b) => String(b.last).localeCompare(String(a.last)));
  else if (o.group !== undefined) out = list.filter((c) => c.groups?.includes(o.group as number));
  const q = plain((o.query ?? "").trim());
  if (!q) return out;
  return out.filter((c) => {
    const p = current(c, o.now);
    return String(c.number ?? "") === q || [c.name, p.now?.title, p.next?.title].some((x) => x && plain(x).includes(q));
  });
}

export interface ChannelsRender {
  cfg: ChannelsConfig;
  hass?: HomeAssistant;
  host: HTMLElement;
  t: (k: string, v?: Record<string, string>) => string;
  /** Kanál, který Kodi právě hraje. */
  playing?: string;
  /** Kodi běží (jinak se před přepnutím zeptá a spustí ho). */
  running: boolean;
  ask: (text: string) => Promise<boolean>;
  /** V okně bez omezení počtu řádků. */
  full?: boolean;
}

/** Načítání, hledání a přepínání pro jednu kartu. */
export class ChannelList {
  private guide?: Guide;
  private entity = "";
  private hass?: HomeAssistant;
  private offset = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private tick?: ReturnType<typeof setInterval>;
  private fail?: "restart" | "error" | "login";
  private loaded = false;
  private state = "";
  private seq = 0;
  private query = "";
  private group?: number | "recent" | "all";
  private busy?: string;
  private note?: string;
  private tuned?: { name: string; until: number };
  private open?: number;

  constructor(private readonly update: () => void) {}

  /** Volat při každém překreslení: načítá, jen dokud je seznam vidět (entity zadaná). */
  sync(hass: HomeAssistant | undefined, entity: string | undefined): void {
    this.hass = hass;
    if (!entity || !hass?.callWS) {
      if (this.entity) this.stop();
      return;
    }
    const st = hass.states?.[entity]?.state ?? "";
    const up = ["", "off", "unavailable", "unknown"].includes(st) ? "off" : "on";
    if (entity !== this.entity) {
      this.stop();
      this.entity = entity;
      this.state = up;
      this.guide = recall<Guide>(`channels|${entity}`);
      this.tick = setInterval(() => !document.hidden && this.update(), 30000);
      void this.load();
    } else if (up !== this.state) {
      this.state = up;
      void this.load();
    }
  }

  stop(): void {
    this.seq++;
    clearTimeout(this.timer);
    clearInterval(this.tick);
    this.entity = "";
    this.loaded = false;
    this.fail = this.busy = this.note = undefined;
  }

  private async load(): Promise<void> {
    clearTimeout(this.timer);
    const seq = ++this.seq;
    const entity = this.entity;
    let wait = 60000;
    try {
      const r = await this.hass!.callWS!<Guide & { now?: number; login?: boolean }>({ type: "vi/kodi/channels", entity_id: entity });
      if (seq !== this.seq) return;
      this.offset = r?.now ? r.now - Date.now() : 0;
      this.guide = { from: r?.from, groups: Array.isArray(r?.groups) ? r.groups : [], channels: Array.isArray(r?.channels) ? r.channels : [] };
      this.fail = r?.login === false ? "login" : undefined;
      if (this.guide.channels.length) {
        remember(`channels|${entity}`, this.guide);
        // Znovu, až skončí první pořad; nejdřív za půl minuty, nejpozději za tři.
        const ends = this.guide.channels.map((c) => c.now?.end ?? 0).filter((e) => e > this.now());
        wait = Math.min(180000, Math.max(30000, (ends.length ? Math.min(...ends) : 0) - this.now() + 2000));
      }
    } catch (e) {
      if (seq !== this.seq) return;
      this.fail = (e as { code?: string } | undefined)?.code === "unknown_command" ? "restart" : "error";
    }
    this.loaded = true;
    this.timer = setTimeout(() => (document.hidden ? this.later() : void this.load()), wait);
    this.update();
  }

  /** Skrytá stránka se neptá; načte se, až bude zase vidět. */
  private later(): void {
    const seq = this.seq;
    const back = () => {
      if (document.hidden && seq === this.seq) return;
      document.removeEventListener("visibilitychange", back);
      if (seq === this.seq) void this.load();
    };
    document.addEventListener("visibilitychange", back);
  }

  private now(): number {
    return Date.now() + this.offset;
  }

  private async pick(c: Channel, o: ChannelsRender): Promise<void> {
    if (this.busy !== undefined) return;
    if (!o.running) {
      if (!o.cfg.remote) {
        this.note = o.t("audio.ch_off");
        return this.update();
      }
      if (!(await o.ask(o.t("audio.ch_start", { name: c.name })))) return;
    }
    this.busy = c.name;
    this.note = undefined;
    this.update();
    try {
      const r = await o.hass!.callWS!<{ ok?: boolean }>({ type: "vi/kodi/play", entity_id: this.entity, channel: c.name, ...(o.cfg.remote ? { remote: o.cfg.remote } : {}) });
      if (r?.ok) this.tuned = { name: c.name, until: Date.now() + 40000 };
      else this.note = o.t("audio.ch_failed", { name: c.name });
    } catch (e) {
      const code = (e as { code?: string } | undefined)?.code;
      this.note = o.t(code === "locked" ? "audio.ch_locked" : code === "not_found" ? "audio.ch_login" : "audio.ch_failed", { name: c.name });
    }
    this.busy = undefined;
    this.update();
  }

  /** Co je na kanálu, který Kodi hraje (popisek tlačítka). */
  playing(name: string | undefined): string | undefined {
    if (this.tuned && (this.tuned.name === name || Date.now() > this.tuned.until)) this.tuned = undefined;
    return this.tuned?.name ?? name;
  }

  render(o: ChannelsRender): TemplateResult {
    const all = this.guide?.channels ?? [];
    if (!all.length) {
      const text = this.fail === "restart" ? "audio.ch_restart" : this.fail === "login" ? "audio.ch_login" : this.fail ? "audio.ch_error" : this.loaded ? "audio.ch_none" : "audio.loading";
      return html`<div class="chs" part="channels"><p class="chnote">${o.t(text)}</p></div>`;
    }
    const groups = this.guide!.groups;
    const first = o.cfg.group ? groups.find((g) => plain(g.name) === plain(o.cfg.group!))?.id : undefined;
    const group = this.group === "all" ? undefined : (this.group ?? first);
    const now = this.now();
    const list = filterChannels(all, { group, query: this.query, now });
    const cur = this.playing(o.playing);
    const view = o.cfg.view ?? "list";
    const recent = all.some((c) => c.last && !c.last.startsWith("1970"));
    const options = [{ id: "all" as const, name: o.t("audio.ch_all") }, ...(recent ? [{ id: RECENT as "recent", name: o.t("audio.ch_recent") }] : []), ...groups];
    const at = Math.max(0, options.findIndex((x) => x.id === (group ?? "all")));
    const rows = Math.max(1, Math.min(20, Number(o.cfg.rows) || CHANNEL_ROWS));
    return html`<div class="chs v-${view} ${o.full ? "full" : ""} ${o.cfg.next ? "wnext" : ""}" part="channels" style="--_rows: ${rows}">
      <div class="chtop">
        <input type="search" .value=${this.query} placeholder=${o.t("audio.ch_search")} aria-label=${o.t("audio.ch_search")} @input=${(e: Event) => ((this.query = (e.target as HTMLInputElement).value), this.update())} />
        ${options.length > 1 && floatSupported
          ? html`<button type="button" class="lt-menu chgrp" aria-haspopup="dialog" aria-label=${o.t("audio.ch_group")} @click=${(e: Event) => toggleFloat(e.currentTarget as HTMLElement, "au-chg")}>
                <span>${options[at].name}</span><span class="lt-chev" aria-hidden="true">›</span>
              </button>
              ${renderFloat({
                id: "au-chg",
                label: o.t("audio.ch_group"),
                content: renderPresets({
                  items: options.map((x) => ({ name: x.name, value: 0, valueText: "" })),
                  activeIndex: at,
                  label: o.t("audio.ch_group"),
                  onSelect: (_x, i) => {
                    closeFloat(o.host, "au-chg");
                    this.group = options[i].id;
                    this.update();
                  },
                }),
              })}`
          : nothing}
      </div>
      ${this.note ? html`<p class="chnote warn" role="alert">${this.note}</p>` : !o.running ? html`<p class="chnote">${o.t(o.cfg.remote ? "audio.ch_idle" : "audio.ch_off")}</p>` : nothing}
      ${list.length ? html`<div class="chl" role="list" aria-label=${o.t("audio.channels")}>${list.map((c) => this.row(c, o, view, cur, now))}</div>` : html`<p class="chnote">${o.t("audio.browse_empty")}</p>`}
    </div>`;
  }

  private row(c: Channel, o: ChannelsRender, view: string, cur: string | undefined, now: number): TemplateResult {
    const p = current(c, now);
    const share = programmeShare(p.now, now);
    const lang = o.hass?.locale?.language ?? o.hass?.language;
    const hm = (ms: number) => new Date(ms).toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" });
    const time = p.now?.start && p.now.end ? `${hm(p.now.start)} – ${hm(p.now.end)}` : "";
    const on = c.name === cur;
    const busy = this.busy === c.name;
    const open = this.open === c.id;
    const pp = press(
      () => void this.pick(c, o),
      () => ((this.open = open ? undefined : c.id), this.update()),
    );
    const pic = view === "tiles" ? (p.now === c.now ? p.now?.pic : undefined) : undefined;
    const img = pic ?? c.logo;
    // Hledání našlo až další pořad: ukázat ho, ať je vidět, proč tu kanál je.
    const q = plain(this.query.trim());
    const found = !!q && !!p.next && plain(p.next.title).includes(q) && !plain(`${c.name} ${p.now?.title ?? ""}`).includes(q);
    const next = p.next && (o.cfg.next === true || open || found) ? `${p.next.start ? `${hm(p.next.start)} ` : ""}${p.next.title}` : "";
    return html`<div role="listitem" class="chi">
      <button type="button" part="channel" class="ch ${on ? "on" : ""} ${busy ? "busy" : ""}" aria-current=${on ? "true" : nothing} aria-label=${[o.t("audio.ch_play", { name: c.name }), p.now?.title].filter(Boolean).join(": ")}
        @pointerdown=${pp.down} @pointermove=${pp.move} @pointerup=${pp.up} @pointercancel=${pp.up} @click=${pp.click} @contextmenu=${pp.contextmenu}>
        <span class="chlogo ${pic ? "pic" : ""}" part="channel-logo" aria-hidden="true">
          <vi-icon .icon=${"mdi:television-classic"} still></vi-icon>
          ${img ? html`<img src=${img} alt="" loading="lazy" decoding="async" @error=${(e: Event) => ((e.target as HTMLElement).hidden = true)} @load=${(e: Event) => ((e.target as HTMLElement).hidden = false)} />` : nothing}
        </span>
        <span class="chtx">
          <span class="chname"><span>${c.number ? `${c.number} · ` : ""}${c.name}</span>${time && !busy ? html`<span class="chtime" part="channel-time">${time}</span>` : nothing}</span>
          <b part="channel-title">${busy ? o.t("audio.ch_switching") : (p.now?.title ?? o.t("audio.ch_noinfo"))}</b>
          ${share !== undefined ? renderProgress({ share, label: p.now!.title }) : nothing}
          ${next ? html`<small>${o.t("audio.ch_next")}: ${next}</small>` : nothing}
          ${open && p.now?.plot ? html`<small class="chplot">${p.now.plot}</small>` : nothing}
        </span>
      </button>
    </div>`;
  }
}

export const channelStyles = css`
  .chs {
    display: grid;
    gap: ${tv("space-gap-small")};
    margin-top: ${tv("space-section")};
    min-width: 0;
  }
  .chs.full {
    margin-top: 0;
  }
  .chtop {
    display: flex;
    flex-wrap: wrap;
    gap: ${tv("space-panel-gap")};
  }
  .chtop input {
    flex: 1 1 10em;
    min-width: 0;
    min-height: ${tv("size-touch")};
    box-sizing: border-box;
    padding: 0 ${tv("space-preset-x")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
    border-radius: ${tv("radius-preset")};
    background: ${tv("color-panel")};
    color: ${tv("color-text")};
    font: inherit;
  }
  .chtop .chgrp {
    flex: 1 1 8em;
    width: auto;
    min-width: 0;
    min-height: ${tv("size-touch")};
    margin-top: 0;
    border-radius: ${tv("radius-preset")};
  }
  .chgrp span:first-child {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .chgrp .lt-chev {
    margin-left: auto;
  }
  .chnote {
    margin: 0;
    color: ${tv("color-text-muted")};
    font-size: ${tv("font-size-small")};
  }
  .chnote.warn {
    color: ${tv("color-text")};
  }
  .chl {
    --_rh: calc(${tv("size-touch")} * 1.55);
    display: grid;
    gap: ${tv("space-panel-gap")};
    max-height: calc((var(--_rh) + ${tv("space-panel-gap")}) * var(--_rows));
    overflow-y: auto;
    scrollbar-width: thin;
  }
  .wnext .chl {
    --_rh: calc(${tv("size-touch")} * 2.25);
  }
  .chs.full .chl {
    max-height: 60vh;
  }
  .chi {
    min-width: 0;
    content-visibility: auto;
    contain-intrinsic-size: auto 68px;
  }
  .ch {
    display: flex;
    align-items: center;
    gap: ${tv("space-row")};
    width: 100%;
    min-height: var(--_rh);
    box-sizing: border-box;
    padding: ${tv("space-gap-small")} ${tv("space-panel")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
    border-radius: ${tv("radius-preset")};
    background: ${tv("color-panel")};
    color: ${tv("color-text")};
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .ch.on {
    background: var(--vi-color-selected, ${tv("color-light")});
    color: var(--vi-color-on-selected, ${tv("color-on-light")});
    border-color: transparent;
  }
  .ch.on .chname,
  .ch.on small {
    color: inherit;
  }
  .ch.on .pbar {
    background: color-mix(in srgb, currentColor 22%, transparent);
  }
  .ch.busy {
    opacity: 0.7;
  }
  .ch:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: calc(${tv("focus-offset")} * -1);
  }
  .chlogo {
    position: relative;
    flex: none;
    display: grid;
    place-items: center;
    width: calc(${tv("size-touch")} * 1.1);
    height: calc(${tv("size-touch")} * 0.9);
    border-radius: ${tv("radius-preset")};
    --vi-icon-size: calc(${tv("size-touch")} * 0.5);
  }
  .chlogo img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .chlogo:has(img:not([hidden])) vi-icon {
    visibility: hidden;
  }
  .chtx {
    flex: 1;
    display: grid;
    gap: 3px;
    min-width: 0;
  }
  .chname {
    display: flex;
    justify-content: space-between;
    gap: ${tv("space-gap-small")};
    color: ${tv("color-text-muted")};
    font-size: ${tv("font-size-small")};
  }
  .chname span:first-child,
  .chtx b,
  .chtx small:not(.chplot) {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .chtime {
    flex: none;
    font-variant-numeric: tabular-nums;
  }
  .chtx b {
    font-size: ${tv("font-size-body")};
    font-weight: ${tv("font-weight-label")};
  }
  .chtx small {
    color: ${tv("color-text-muted")};
    font-size: ${tv("font-size-small")};
  }
  /* Úzké řádky: kanál a pořad na jednom řádku, pod nimi pruh. */
  .v-compact .chl {
    --_rh: ${tv("size-touch")};
  }
  .v-compact.wnext .chl {
    --_rh: calc(${tv("size-touch")} * 1.4);
  }
  .v-compact .chi {
    contain-intrinsic-size: auto 44px;
  }
  .v-compact .ch {
    padding-block: 4px;
  }
  .v-compact .chlogo {
    width: calc(${tv("size-touch")} * 0.7);
    height: calc(${tv("size-touch")} * 0.6);
  }
  .v-compact .chtx {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    column-gap: ${tv("space-gap-small")};
    align-items: center;
  }
  .v-compact .chtime {
    display: none;
  }
  .v-compact .chtx .pbar,
  .v-compact .chtx small {
    grid-column: 1 / -1;
  }
  /* Dlaždice: obrázek pořadu nahoře. */
  .v-tiles .chl {
    --_rh: calc(${tv("size-touch")} * 4.15);
    grid-template-columns: repeat(auto-fill, minmax(calc(${tv("size-touch")} * 3), 1fr));
  }
  .v-tiles .chi {
    contain-intrinsic-size: auto 160px;
  }
  .v-tiles .ch {
    flex-direction: column;
    align-items: stretch;
    height: 100%;
  }
  .v-tiles .chlogo {
    width: 100%;
    height: calc(${tv("size-touch")} * 1.7);
    overflow: hidden;
  }
  .v-tiles .chlogo.pic img {
    object-fit: cover;
  }
  .v-tiles .chname {
    flex-direction: column;
    gap: 0;
  }
`;
