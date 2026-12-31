// Karta Mapa sítě (vi-network-card, zadání a průzkum docs/vyzkum/mapa-site.md): router, switche, Wi-Fi vysílače a co je
// k nim připojené. Podoby Strom (jako UniFi) a Vějíř, na úzké kartě totéž svisle. Data z integrace přes
// core/net-source.ts, výpočty core/net-map.ts, rozložení parts/net-layout.ts, historie parts/replay.ts.
// Čáry jsou v SVG, zařízení jsou tlačítka v HTML; posun a přiblížení mění jen transform, karta se při něm nepřekresluje.
// Části pro vlastní CSS: filters, stage, node, details, replay.
import { css, html, nothing, svg, type PropertyValues, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import { autoColumns, inEditorPreview, withWidth, type EntityStatus } from "../core/card-base";
import { LANDSCAPE_PHONE, haEditDialogOpen, isLandscapePhone } from "../core/landscape";
import { recall, remember } from "../core/last-data";
import { safeInsets } from "../core/safe-area";
import { alignFlows, easeStep, holdRates, paceNow } from "../core/flow-pace";
import { below, bandFor, bitUnit, channelsOf, flows, flowsOf, flowSpeed, litNodes, netRates, NET_LABELS, wifiGen, type NetLabel, netTree, outages, pruneTree, rateText, searchNodes, topNodes, wifisOf, signalQuality, stateOfNode, INTERNET, type NetDeviceConfig, type NetFilter, type NetMap, type NetNode, type NetOutage, type NetRate, type NetTree } from "../core/net-map";
import { findSource } from "../core/net-source";
import { kindIcon } from "../core/net-kind";
import { canRename, netNames, onNetNames, renameNet } from "../core/net-names";
import { actionsOf, feedActionsOf, latencyOf, portActionsOf, wlansOf, type NetAction, type NetControls } from "../core/net-control";
import { portEntities, portKey, portsOf } from "../core/net-ports";
import { HistoryLoader } from "../core/history";
import { graphStyles, renderSpark } from "../parts/mini-graph";
import { netPortsStyles, renderPorts } from "../parts/net-ports";
import { closeFloat, fitFloat, floatSupported, justClosed, renderFloat, toggleFloat } from "../parts/floating";
import { openFullStage, type FullStage } from "../parts/full-stage";
import { TAG_ROW, TREE, fanLayoutFor, fanListLayout, listLayout, treeLayout, type NetExtra, type NetLayout, type NetPlace } from "../parts/net-layout";
import { press } from "../parts/press";
import { ReplayController, replayStyles } from "../parts/replay";
import type { StatusChip } from "../parts/status-chips";
import { stateText, tv } from "../tokens/tokens";

export const NETWORK_CARD_TYPE = "vi-network-card";
export const NETWORK_CARD_EDITOR = "vi-network-card-editor";

export const TRAFFIC_ANIMS = ["dots", "glide", "dash", "pulse", "none"] as const;
export type TrafficAnim = (typeof TRAFFIC_ANIMS)[number];
export const trafficAnim = (c: { traffic_anim?: unknown; view?: unknown }): TrafficAnim => TRAFFIC_ANIMS.find((a) => a === c.traffic_anim) ?? (c.view === "fan" ? "glide" : "dots");
/** Zapnuté štítky z nastavení, bez neznámých. */
export const netLabels = (v: unknown): NetLabel[] => (Array.isArray(v) ? NET_LABELS.filter((l) => v.includes(l)) : []);

export interface NetworkCardConfig extends ModeCardConfig {
  view?: "tree" | "fan";
  /** Rychlost provozu: tečky na čárách a ↓ ↑ pod názvem (výchozí ano, když jsou senzory). */
  traffic?: boolean;
  /** Animace provozu na čarách (výchozí Strom tečky, Vějíř světlo po čáře); rychlost je vždy podle provozu. */
  traffic_anim?: TrafficAnim;
  /** Štítky na čarách a u zařízení jako v UniFi (výchozí žádné); tlačítko nad mapou je mění jen v tomto prohlížeči. */
  labels?: NetLabel[];
  labels_button?: boolean;
  /** Prohodit směr stahování a odesílání. */
  swap_traffic?: boolean;
  /** Vlastní obrázky zařízení (výchozí ano); vypnuto = všude ikony Vi. */
  pictures?: boolean;
  /** Strom: kabelová zařízení do více řad podle šířky karty. */
  wrap?: boolean;
  /** Výška mapy v bodech (výchozí podle obsahu). */
  map_height?: number;
  /** Tlačítka sítí a Wi-Fi nad mapou (výchozí ano). */
  filters?: boolean;
  /** Nevybrané ztlumit (výchozí), nebo skrýt. */
  filter_mode?: "dim" | "hide";
  /** Karta jen pro tyto sítě a Wi-Fi. */
  vlans?: number[];
  ssids?: string[];
  internet?: { name?: string; icon?: string; image?: string; latency_entity?: string; down_entity?: string; up_entity?: string };
  /** Tlačítko Hledat nad mapou (výchozí ano). */
  search?: boolean;
  /** Seznam zařízení s největším provozem pod mapou: kolik (výchozí žádný). */
  top?: number;
  /** Ovládání zařízení v podrobnostech (výchozí vypnuté), vždy s potvrzením. */
  controls?: NetControls;
  devices?: NetDeviceConfig[];
  /** Přehrání posledních 24 hodin (výchozí ano, sbalené na tlačítko). */
  replay?: { show?: boolean; style?: "collapse" | "dim" };
  /** Telefon na šířku: karta sama přes celou obrazovku (výchozí ne; stejná volba jako u Topení). */
  auto_fullscreen?: boolean;
  /** Celá obrazovka (nastavuje karta sama). */
  full_view?: boolean;
}

const VLAN_COLORS = ["#9db4d3", "#35c6ff", "#ffb43a", "#ff6fb4", "#a596ff", "#4fd08a", "#ff8a5c", "#e8d44d"].map((c, i) => `var(--vi-net-vlan-${i + 1}, ${c})`);

/** Zařízení a port bez známé sítě. */
export const NET_LINE = "var(--vi-net-line, #c9d2e0)";

export interface Saved {
  vlans?: number[];
  ssids?: string[];
  closed?: string[];
  /** Štítky přepnuté na kartě a nastavení, ze kterého se vyšlo (po jeho změně platí znovu nastavení). */
  labels?: string[];
  labelsOf?: string;
  /** Volby karty Port Manager. */
  extra?: Record<string, unknown>;
}

interface View {
  k: number;
  x: number;
  y: number;
}

/** Šířka karty, od které se kreslí mapa; pod ní svislý strom. */
const WIDE = { tree: 560, fan: 700 } as const;
const MIN_K = { tree: 0.85, fan: 0.72 } as const;
/** Graf provozu v podrobnostech: hodiny. */
const GRAPH_H = 24;
/** Historie: nejvýš tolik entit, ať se HA nezahltí. */
const REPLAY_MAX = 200;

export class ViNetworkCard extends ViModeCard {
  protected map?: NetMap;
  protected failed = false;
  protected feed?: { key: string; conn: unknown; stop: () => void };
  private saved?: { key: string; v: Saved };
  protected sel?: string;
  private edit?: { id: string; error?: boolean; busy?: boolean };
  /** Rozbalená síť vysílače, otevřené porty a vybraný port v podrobnostech. */
  protected more: { links?: boolean; wifis?: boolean; ssid?: string; ports?: boolean; port?: number; controls?: boolean } = {};
  protected act?: { a: NetAction; phase: "ask" | "busy" | "done" | "error"; key?: string };
  private fading?: string;
  private find = "";
  protected netHistory = new HistoryLoader(() => this.requestUpdate());
  private offNames?: () => void;
  protected w = 0;
  private stageRo?: ResizeObserver;
  private stageEl?: HTMLElement;
  protected view?: View;
  private cur?: { l: NetLayout; W: number; H: number; base: View; list: boolean };
  private cache?: { deps: unknown[]; tree: NetTree };
  private lay?: { deps: unknown[]; l: NetLayout };
  protected out: NetOutage = { down: [], cut: new Set() };
  protected full?: FullStage;
  /** Celou obrazovku otevřelo otočení telefonu; zavřená křížkem počká do dalšího otočení. */
  private turned = false;
  private turnOff?: () => void;

  protected replay = new ReplayController(this, {
    on: () => this.nc.replay?.show !== false && this.isMap() && !!this.feed,
    ids: () => this.liveIds().slice(0, REPLAY_MAX),
    t: (k) => this.t(k),
    lang: () => this.hass?.language,
    style: () => this.nc.replay?.style ?? "collapse",
    sliderLook: () => this.sliderLookFor("slider"),
    lazy: true,
  });

  static getConfigElement(): HTMLElement {
    return document.createElement(NETWORK_CARD_EDITOR);
  }

  static getStubConfig(): Record<string, unknown> {
    return {};
  }

  protected get nc(): NetworkCardConfig {
    return (this.config ?? {}) as NetworkCardConfig;
  }

  protected validateConfig(): string {
    return "";
  }

  protected isMap(): boolean {
    return this.nc.layout !== "compact" && this.nc.layout !== "minimal";
  }

  /** Odkud se síť bere; karta Topologie Zigbee má vlastní zdroj. */
  protected source(): ReturnType<typeof findSource> {
    return findSource(this.hass, this.nc.entity || undefined);
  }

  protected kindOfView(): "tree" | "fan" {
    return this.nc.view === "fan" ? "fan" : "tree";
  }

  protected devices(): NetDeviceConfig[] {
    return Array.isArray(this.nc.devices) ? this.nc.devices.filter((d) => d && typeof d === "object" && typeof d.id === "string") : [];
  }

  // ---------- data ----------

  connectedCallback(): void {
    super.connectedCallback();
    this.offNames ??= onNetNames(() => this.requestUpdate());
    window.addEventListener("resize", this.onResize);
    if (!this.turnOff && typeof window.matchMedia === "function") {
      const mq = window.matchMedia(LANDSCAPE_PHONE);
      const on = () => this.syncTurn();
      mq.addEventListener?.("change", on);
      this.turnOff = () => mq.removeEventListener?.("change", on);
    }
    this.requestUpdate();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.offNames?.();
    this.offNames = undefined;
    window.clearTimeout(this.paceTimer);
    window.removeEventListener("resize", this.onResize);
    this.turnOff?.();
    this.turnOff = undefined;
    if (this.turned) this.full?.close();
    this.turned = false;
    this.feed?.stop();
    this.feed = undefined;
    this.replay.stop();
    this.stageRo?.disconnect();
    this.stageEl = undefined;
  }

  private subscribe(): void {
    if (!this.isConnected || !this.hass) return;
    const s = this.source();
    const key = s?.entity ?? "";
    if (this.feed && this.feed.key === key && this.feed.conn === this.hass.connection) return;
    this.feed?.stop();
    this.feed = undefined;
    if (!s) {
      this.map = undefined;
      return;
    }
    const mem = `network|${key}`;
    const take = (raw: unknown) => {
      const map = s.source.parse(raw, this.hass);
      if (!map) return;
      this.map = map;
      this.failed = false;
    };
    this.map = undefined;
    take(recall(mem));
    const stop = s.source.subscribe(
      this.hass,
      s.entity,
      (raw) => {
        take(raw);
        remember(mem, raw);
        this.requestUpdate();
      },
      () => {
        this.failed = true;
        this.requestUpdate();
      },
    );
    this.feed = { key, conn: this.hass.connection, stop: stop ?? (() => undefined) };
  }

  protected willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.subscribe();
    this.hass = this.replay.sync(this.hass, changed.has("hass"));
    if (changed.has("config")) this.view = undefined;
    const t = this.tree();
    this.out = t ? this.outagesOf(t) : { down: [], cut: new Set() };
  }

  protected outagesOf(t: NetTree): NetOutage {
    return outages(this.hass, t, this.devices());
  }

  /** Síť s úpravami z nastavení a jen s vybranými sítěmi karty. */
  protected tree(): NetTree | undefined {
    if (!this.map) return undefined;
    const c = this.nc;
    const names = netNames(this.hass);
    const deps = [this.map, this.config, names];
    if (this.cache && deps.every((d, i) => d === this.cache!.deps[i])) return this.cache.tree;
    const wan = this.map.wan;
    const full = netTree(this.map, this.devices(), { name: this.t("net.internet"), down: c.internet?.down_entity || undefined, up: c.internet?.up_entity || undefined, downBits: wan?.down, upBits: wan?.up }, c.internet?.name ? { ...names, [INTERNET]: c.internet.name } : names);
    const tree = pruneTree(full, litNodes(full, { vlans: Array.isArray(c.vlans) ? c.vlans.map(Number) : [], ssids: Array.isArray(c.ssids) ? c.ssids.map(String) : [] }));
    this.cache = { deps, tree };
    return tree;
  }

  protected liveIds(): string[] {
    const t = this.tree();
    if (!t) return [];
    const l = [...t.byId.values()];
    const rates = this.nc.traffic === false ? [] : l.flatMap((n) => [n.down, n.up]);
    return [...new Set([...l.map((n) => n.statusEntity), ...rates].filter((x): x is string => !!x))];
  }

  protected watchedEntities() {
    const s = this.source();
    const t = this.tree();
    // Podrobnosti ukazují i odezvu, vypínače a senzory vybraného zařízení.
    const sel = this.sel ? t?.byId.get(this.sel) : undefined;
    const ports = this.nc.controls?.show && sel ? [...portEntities(this.hass, sel, () => this.requestUpdate()).values(), ...(sel.port && sel.parent ? [this.feedPorts(sel).get(portKey(sel.parent, sel.port)) ?? {}] : [])].flatMap((e) => [e.cycle, e.poe, e.port]) : [];
    const open = this.sel && t ? [...ports, latencyOf(this.hass, t, this.nc.internet?.latency_entity || undefined)?.entity, ...(t.byId.get(this.sel)?.related ?? []), ...(this.nc.controls?.show ? wlansOf(this.hass).map((w) => w.id) : [])] : [];
    return [...super.watchedEntities(), s?.entity, ...this.liveIds(), ...open];
  }

  /** Entity portů prvku, ke kterému je zařízení připojené. */
  private feedPorts(n: NetNode) {
    return portEntities(this.hass, n.parent ? this.tree()?.byId.get(n.parent) : undefined, () => this.requestUpdate());
  }

  protected memKey(): string {
    return "vi-network";
  }

  /** Ťuknuté sítě a sbalené větve si pamatuje tento prohlížeč. */
  protected memory(): Saved {
    const key = `${this.memKey()}|${JSON.stringify([location.pathname, this.nc.name ?? "", this.feed?.key ?? "", this.nc.vlans ?? "", this.nc.ssids ?? ""])}`;
    if (this.saved?.key !== key) {
      let v: unknown;
      try {
        v = JSON.parse(localStorage.getItem(key) ?? "null");
      } catch {
        v = undefined;
      }
      const o = (v && typeof v === "object" ? v : {}) as Saved;
      const list = <T,>(x: unknown, f: (y: unknown) => T): T[] => (Array.isArray(x) ? x.map(f) : []);
      this.saved = { key, v: { vlans: list(o.vlans, Number), ssids: list(o.ssids, String), closed: list(o.closed, String), labels: Array.isArray(o.labels) ? o.labels.map(String) : undefined, labelsOf: typeof o.labelsOf === "string" ? o.labelsOf : undefined, extra: o.extra && typeof o.extra === "object" ? o.extra : undefined } };
    }
    return this.saved.v;
  }

  protected keep(patch: Saved): void {
    const v = { ...this.memory(), ...patch };
    this.saved!.v = v;
    try {
      localStorage.setItem(this.saved!.key, JSON.stringify(v));
    } catch {
      // Bez úložiště platí výběr do obnovení stránky.
    }
    this.requestUpdate();
  }

  protected labels(): NetLabel[] {
    const m = this.memory();
    const own = netLabels(this.nc.labels);
    return m.labels && m.labelsOf === own.join() && this.nc.labels_button !== false ? netLabels(m.labels) : own;
  }

  /** Štítky, pro které jsou v síti data. */
  protected labelsWithData(t: NetTree): NetLabel[] {
    const l = [...t.byId.values()];
    const has: Record<NetLabel, (n: NetNode) => boolean> = { ssid: (n) => !!n.ssid, signal: (n) => n.signal !== undefined, channel: (n) => (!!n.wireless && !!n.channel) || !!n.wifis?.length, stp: (n) => n.stp !== undefined, wifi: (n) => !!wifiGen(this.hass, n), wired: (n) => !n.wireless && !!(n.port || n.speed) };
    return NET_LABELS.filter((k) => l.some(has[k]));
  }

  private labelName(l: NetLabel): string {
    return l === "ssid" ? "SSID" : l === "stp" ? this.t("net.lab_stp") : this.t(l === "signal" ? "net.d_signal" : l === "channel" ? "net.d_channel" : l === "wifi" ? "net.lab_wifi" : "net.lab_wired");
  }

  /** Řádky štítků zařízení; pod sebou (Strom), nebo úsporně vedle sebe (název vedle ikony). */
  private tagRows(n: NetNode, tree: NetTree, on: NetLabel[], stack: boolean): { icon?: string; text: string }[][] {
    if (n.role === "internet" || !on.length) return [];
    const wired: { icon?: string; text: string }[] = [];
    if (on.includes("wired") && !n.wireless) {
      if (n.port) wired.push({ icon: "mdi:ethernet", text: n.portIn ? `${n.port}→${n.portIn}` : String(n.port) });
      if (n.speed) wired.push({ text: this.linkSpeed(n.speed) });
    }
    const ch = on.includes("channel") ? channelsOf(tree, n) : [];
    const band = ch.length === 1 ? bandFor({ band: n.band, channel: ch[0] }) : undefined;
    const channel = ch.length ? [{ text: `${this.t("net.ch", { n: ch.join(", ") })}${band ? ` · ${band} GHz` : ""}${n.width ? ` · ${n.width} MHz` : ""}` }] : [];
    if (on.includes("stp") && n.stp !== undefined) wired.push({ text: `STP ${n.stp}` });
    const gen = on.includes("wifi") ? wifiGen(this.hass, n) : undefined;
    const wifi = gen ? [{ text: `Wi-Fi ${gen}` }] : [];
    const ssid = on.includes("ssid") && n.ssid ? [{ icon: "mdi:wifi", text: n.ssid }] : [];
    return (stack ? [ssid, channel, wifi, wired] : [ssid, [...channel, ...wifi], wired]).filter((r) => r.length);
  }

  /** Ťuknutý filtr; sítě, které už v datech nejsou, se nepočítají. */
  private filter(t: NetTree): NetFilter {
    if (this.nc.filters === false) return { vlans: [], ssids: [] };
    const m = this.memory();
    const l = [...t.byId.values()];
    return { vlans: (m.vlans ?? []).filter((v) => l.some((n) => n.vlan === v)), ssids: (m.ssids ?? []).filter((s) => l.some((n) => n.ssid === s)) };
  }

  /** Co zůstane rozsvícené podle tlačítek nad mapou; undefined = vše. */
  protected litOf(t: NetTree): Set<string> | undefined {
    return litNodes(t, this.filter(t));
  }

  // ---------- záhlaví ----------

  protected mainStatus(): EntityStatus {
    return this.map ? "on" : "off";
  }

  protected cardTitle(): string {
    return this.nc.name || this.t("net.title");
  }

  protected headerIcon(icon: string): string {
    return this.nc.icon ? icon : kindIcon("ap");
  }

  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    return key === "power_button" ? false : super.shown(key);
  }

  protected clients(t: NetTree): NetNode[] {
    return [...t.byId.values()].filter((n) => n.role === "client");
  }

  protected summary(): string {
    const t = this.tree();
    if (!t) return this.t(!this.feed ? "net.none_short" : this.failed ? "net.failed_short" : "net.loading");
    const { down, cut } = this.out;
    if (down.length) return `${this.t("net.outage", { name: down.map((n) => n.name).join(", ") })}${cut.size ? ` · ${this.t("net.cut_n", { n: String(cut.size) })}` : ""}`;
    return this.t("net.ok", { n: String(this.clients(t).length) });
  }

  protected stateText(s: EntityStatus): string {
    if (s === "missing" || s === "unavailable") return this.t("card.unavailable");
    const own = this.nc.state_text;
    return own ? own.replace(/\{state\}/g, this.summary()) : this.summary();
  }

  protected minimalValue(): string | undefined {
    const t = this.tree();
    if (!t) return "–";
    return this.out.down.length ? this.t("net.outage_n", { n: String(this.out.down.length) }) : String(this.clients(t).length);
  }

  protected minimalOffText(): string {
    return this.minimalValue() ?? "–";
  }

  protected extraChips(): StatusChip[] {
    const chips = this.out.down.slice(0, 3).map((n) => ({ n, id: n.statusEntity ?? n.entity ?? this.feed?.key ?? "" })).map(({ n, id }): StatusChip => ({ kind: "custom", entity: id, state: String(this.hass?.states?.[id]?.state ?? ""), name: this.t("net.outage", { name: n.name }), icon: "mdi:lan-disconnect", color: "var(--vi-status-crit, #ff6b6b)", show: "always" }));
    return [...chips.filter((x) => x.entity), ...super.extraChips()];
  }

  protected sectionDefaults(): CardSection[] {
    return ["map", "more", "values"];
  }

  getCardSize(): number {
    return this.isMap() ? 9 : this.nc.layout === "compact" ? 3 : 1;
  }

  getGridOptions() {
    const c = this.nc;
    if (this.isMap()) return withWidth(c.width, { columns: autoColumns(900, "full"), min_columns: 6, rows: "auto" }, "full");
    const min = c.layout === "minimal";
    return withWidth(c.width, { columns: autoColumns(min ? 200 : 320, min ? "third" : "half"), min_columns: 4, rows: "auto" }, min ? "third" : "half");
  }

  protected extraPart(p: CardSection): unknown {
    if (p === "map") return this.renderMap();
    if (p === "more") return this.replay.render();
    return super.extraPart(p);
  }

  // ---------- filtry ----------

  protected vlanColor(id: number | undefined): string {
    const i = this.map?.vlans.findIndex((v) => v.id === id) ?? -1;
    return i < 0 ? NET_LINE : VLAN_COLORS[i % VLAN_COLORS.length];
  }

  /** Tlačítka sítí a Wi-Fi nad mapou. */
  protected renderFilters(t: NetTree): TemplateResult | typeof nothing {
    const f = this.filter(t);
    const all = this.clients(t);
    const m = this.memory();
    const vl = (this.map?.vlans ?? []).map((v) => ({ ...v, n: all.filter((x) => x.vlan === v.id).length })).filter((v) => v.n);
    const sl = (this.map?.ssids ?? []).map((s) => ({ s, n: all.filter((x) => x.ssid === s).length })).filter((x) => x.n);
    const flip = <T,>(l: T[] | undefined, x: T): T[] => ((l ?? []).includes(x) ? (l ?? []).filter((y) => y !== x) : [...(l ?? []), x]);
    const on = f.vlans.length + f.ssids.length > 0;
    const chip = this.filterChip;
    return this.nc.filters === false || vl.length + sl.length < 2
      ? nothing
      : html`<div class="nm-filters" role="group" aria-label=${this.t("net.filters")}>
            ${chip(this.t("net.all"), all.length, !on, () => this.keep({ vlans: [], ssids: [] }))}
            ${vl.length > 1 ? vl.map((v) => chip(v.name, v.n, f.vlans.includes(v.id), () => this.keep({ vlans: flip(m.vlans, v.id) }), html`<i></i>`, this.vlanColor(v.id))) : nothing}
            ${sl.length > 1 ? sl.map((x) => chip(x.s, x.n, f.ssids.includes(x.s), () => this.keep({ ssids: flip(m.ssids, x.s) }), html`<vi-icon icon="mdi:wifi" on still></vi-icon>`)) : nothing}
          </div>`;
  }

  protected filterChip = (label: string, n: number, active: boolean, tap: () => void, mark: unknown = nothing, color = ""): TemplateResult =>
    html`<button type="button" class="nm-chip ${active ? "sel" : ""}" aria-pressed=${active ? "true" : "false"} style=${color ? `--_vc:${color}` : ""} @click=${tap}>${mark}<span>${label}</span><b>${n}</b></button>`;

  /** Lišta nad mapou: filtry a tlačítka. */
  private renderBar(t: NetTree, list: boolean): TemplateResult {
    const flip = <T,>(l: T[] | undefined, x: T): T[] => ((l ?? []).includes(x) ? (l ?? []).filter((y) => y !== x) : [...(l ?? []), x]);
    const btn = (icon: string, key: string, tap: () => void) => html`<button type="button" class="nm-tool" aria-label=${this.t(key)} title=${this.t(key)} @click=${tap}><vi-icon .icon=${icon} still></vi-icon></button>`;
    const can = this.nc.labels_button === false ? [] : this.labelsWithData(t);
    const lab = this.labels();
    const tools = html`<div class="nm-tools">
      ${can.length && floatSupported
        ? html`<button type="button" class="nm-tool ${lab.length ? "sel" : ""}" aria-haspopup="dialog" aria-label=${this.t("net.labels")} title=${this.t("net.labels")} @click=${(e: Event) => toggleFloat(e.currentTarget as HTMLElement, "nm-labels")}><vi-icon icon="mdi:tag-multiple-outline" still></vi-icon></button>
            ${renderFloat({
              id: "nm-labels",
              label: this.t("net.labels"),
              content: html`<div class="nm-labs">${can.map((k) => html`<button type="button" class="nm-chip ${lab.includes(k) ? "sel" : ""}" aria-pressed=${lab.includes(k) ? "true" : "false"} @click=${() => {
                this.view = undefined;
                this.keep({ labels: flip(lab, k), labelsOf: netLabels(this.nc.labels).join() });
              }}>${this.labelName(k)}</button>`)}</div>`,
            })}`
        : nothing}
      ${this.nc.search === false || !floatSupported ? nothing : this.renderFind(t)}
      ${list && !this.zoomed() ? nothing : html`${btn("mdi:minus", "net.zoom_out", () => this.zoom(1 / 1.3))}${btn("mdi:plus", "net.zoom_in", () => this.zoom(1.3))}${btn("mdi:fit-to-screen-outline", "net.fit", () => this.fit())}`}
      ${this.nc.full_view || this.nc.elements?.fullscreen === false ? nothing : btn("mdi:fullscreen", "net.full", () => this.openFull())}
    </div>`;
    return html`<div class="nm-bar ${list ? "" : "map"}" part="filters">${this.renderFilters(t)}${tools}</div>`;
  }

  // ---------- mapa ----------

  private layoutOf(t: NetTree, closed: Set<string>, list: boolean, sub: boolean, extra: NetExtra): NetLayout {
    const kind = this.kindOfView();
    const W = Math.round(this.w);
    const wrap = this.nc.wrap === true && kind === "tree";
    const cols = wrap ? Math.max(3, Math.floor((W - 2 * TREE.pad - TREE.gutter) / TREE.col)) : Infinity;
    const own = Number(this.nc.map_height);
    const H = this.nc.full_view ? Math.round(this.fullHeight()) : own >= 150 ? own : 0;
    const big = kind === "fan" && extra.even;
    const deps = [t, [...closed].sort().join(), kind, list, list || big ? W : 0, big ? H : 0, cols, sub, extra.tags, extra.signal, [...t.byId.keys()].map((id) => extra.px(id)).join()];
    if (this.lay && deps.every((d, i) => d === this.lay!.deps[i])) return this.lay.l;
    const l = list ? (kind === "fan" && W >= 300 ? fanListLayout(t, closed, W, extra) : listLayout(t, closed, W, extra)) : kind === "fan" ? fanLayoutFor(t, closed, extra, W, H) : treeLayout(t, closed, cols, sub, extra);
    this.lay = { deps, l };
    return l;
  }

  /** Výchozí pohled: čitelně, celá výška a střed na kmeni stromu. */
  private home(l: NetLayout, W: number, list: boolean): { base: View; H: number } {
    if (list) return { base: { k: 1, x: 0, y: 0 }, H: l.h };
    const kind = this.kindOfView();
    const own = Number(this.nc.map_height);
    const full = this.nc.full_view ? this.fullHeight() : own >= 150 ? own : 0;
    let k = Math.min(1, Math.max(W / l.w, MIN_K[kind]));
    // Pevná výška: strom se vejde na výšku (do strany se posouvá), vějíř celý.
    // Telefon na šířku: raději čitelně a posouvat než celá síť s nečitelnými názvy.
    if (full) k = Math.min(this.nc.full_view ? 1.4 : 1, Math.max(this.nc.full_view && isLandscapePhone() ? MIN_K[kind] : 0.5, kind === "fan" ? Math.min(W / l.w, full / l.h) : full / l.h));
    const H = full || Math.ceil(l.h * k);
    const x = l.w * k <= W ? (W - l.w * k) / 2 : Math.min(0, Math.max(W - l.w * k, W / 2 - l.focus * k));
    return { base: { k, x, y: Math.max(0, (H - l.h * k) / 2) }, H };
  }

  protected renderMap(): TemplateResult | typeof nothing {
    const layout = this.nc.layout;
    if (layout === "minimal") return nothing;
    const tree = this.tree();
    if (!tree) {
      const key = !this.feed ? "net.none" : this.failed ? "net.failed" : "net.loading";
      return layout === "compact" ? nothing : html`<div class="nm-empty" role="status">${this.emptyText(key)}</div>`;
    }
    const rates = this.nc.traffic === false ? new Map<string, NetRate>() : netRates(this.hass, tree, this.nc.swap_traffic === true, this.replay.at === undefined);
    if (layout === "compact") return this.renderCompact(tree, rates);
    const lit = this.litOf(tree);
    const shown = this.nc.filter_mode === "hide" ? pruneTree(tree, lit) : tree;
    const closed = new Set(this.memory().closed ?? []);
    const list = !this.nc.full_view && this.w < WIDE[this.kindOfView()];
    if (!this.w) return html`<div class="nm-stage" part="stage"></div>`;
    // Skrytí filtrem dělá nový strom při každém kreslení: rozložení se pak počítá znovu, ostatní z mezipaměti.
    const lab = this.labels();
    const stack = !list && this.kindOfView() === "tree";
    const tags = new Map([...shown.byId.values()].map((n) => [n.id, this.tagRows(n, tree, lab, stack)]));
    const signal = lab.includes("signal");
    const l = this.layoutOf(shown, closed, list, rates.size > 0 || this.sublines(), { tags: Math.max(0, ...[...tags.values()].map((x) => x.length)), signal: signal && [...shown.byId.values()].some((n) => n.signal !== undefined), even: this.evenFan(), px: (id) => (tags.get(id)?.length ?? 0) * TAG_ROW + (signal && shown.byId.get(id)?.signal !== undefined ? 18 : 0) });
    const { base, H } = this.home(l, this.w, list);
    this.cur = { l, W: this.w, H, base, list };
    const v = this.view ?? base;
    const live = this.nc.traffic !== false;
    return html`${this.renderBar(tree, list)}
      <div class="nm-stage ${list ? "list" : ""} ${this.zoomed() ? "zoomed" : ""} ${this.nc.full_view ? "full" : ""} ${this.kindOfView()}" part="stage" role="group" aria-label=${this.cardTitle()} style="height:${H}px"
        @pointerdown=${this.panDown} @pointermove=${this.panMove} @pointerup=${this.panUp} @pointercancel=${this.panUp} @mousedown=${this.noAutoscroll} @wheel=${{ handleEvent: this.onWheel, passive: false }}>
        <div class="nm-world" style="width:${l.w}px;height:${l.h}px;transform:translate(${v.x}px,${v.y}px) scale(${v.k})">
          ${this.renderWires(l, tree, rates, lit, live)}${list ? nothing : this.renderMesh(l, tree, lit)}
          ${l.nodes.map((p) => this.renderNode(p, tree, rates.get(p.id), lit, closed, list, tags.get(p.id) ?? [], signal))}
        </div>
      </div>
      ${this.renderTop(tree, rates)}${this.renderFoot()}
      ${this.renderDetails(tree, rates)}`;
  }

  protected emptyText(key: string): string {
    return this.t(key);
  }

  /** Prvky sítě mají druhý řádek pod názvem i bez provozu (čára začíná až pod ním). */
  protected sublines(): boolean {
    return false;
  }

  protected evenFan(): boolean {
    return false;
  }

  /** Spoje mimo strom; v Mapě sítě žádné nejsou. */
  protected renderMesh(...args: [l: NetLayout, tree: NetTree, lit: Set<string> | undefined]): TemplateResult | typeof nothing {
    void args;
    return nothing;
  }

  /** Řádek pod mapou. */
  protected renderFoot(): TemplateResult | typeof nothing {
    return nothing;
  }

  /** Barva čáry k zařízení ve Stromu a jestli je čárkovaná. */
  protected wireLook(n: NetNode, fan: boolean): { color: string; dash: boolean } {
    const color = fan ? (n.role === "client" ? this.vlanColor(n.vlan) : NET_LINE) : n.wireless ? (n.quality === "fair" || n.quality === "poor" ? "var(--vi-net-weak, #d3d04a)" : tv("status-ok")) : "var(--vi-net-cable, #4f9bff)";
    return { color: String(color), dash: !!n.wireless };
  }

  /** Kroužek kolem zařízení ve Vějíři. */
  protected ringColor(n: NetNode): string {
    return n.role === "client" ? this.vlanColor(n.vlan) : NET_LINE;
  }

  protected searchHint(): string {
    return this.t("net.search_hint");
  }

  // ---------- hledání a nejvytíženější ----------

  private renderFind(t: NetTree): TemplateResult {
    const hits = searchNodes(t, this.find);
    const label = this.t("net.search");
    const open = (e: Event) => {
      toggleFloat(e.currentTarget as HTMLElement, "nm-find");
      this.shadowRoot?.querySelector<HTMLInputElement>("#nm-find input")?.focus({ preventScroll: true });
    };
    return html`<button type="button" class="nm-tool" aria-haspopup="dialog" aria-label=${label} title=${label} @click=${open}><vi-icon icon="mdi:magnify" still></vi-icon></button>
      ${renderFloat({
        id: "nm-find",
        label,
        onToggle: (o) => {
          if (o || !this.find) return;
          this.find = "";
          this.requestUpdate();
        },
        content: html`<form class="nm-find" @submit=${(e: Event) => {
          e.preventDefault();
          if (hits[0]) void this.goTo(hits[0].id);
        }}>
          <input type="search" autocomplete="off" enterkeyhint="search" placeholder=${this.searchHint()} aria-label=${label} .value=${this.find} @input=${(e: Event) => {
            this.find = (e.target as HTMLInputElement).value;
            this.requestUpdate();
          }} />
          ${hits.map((n) => {
            const via = n.parent ? t.byId.get(n.parent)?.name : undefined;
            return html`<button type="button" class="nm-row" @click=${() => void this.goTo(n.id)}><span class="nm-ic">${this.face(n)}</span><span class="nm-rt"><b>${n.name}</b><small>${[n.ip, via].filter(Boolean).join(" · ")}</small></span></button>`;
          })}
          ${this.find.trim() && !hits.length ? html`<p class="nm-note" role="status">${this.t("net.search_none")}</p>` : nothing}
        </form>`,
      })}`;
  }

  protected noFilter(): Saved {
    return { vlans: [], ssids: [] };
  }

  /** Posune mapu na zařízení, rozbalí k němu cestu a otevře jeho podrobnosti. */
  private async goTo(id: string): Promise<void> {
    closeFloat(this, "nm-find");
    const t = this.tree();
    const n = t?.byId.get(id);
    if (!t || !n) return;
    const m = this.memory();
    const closed = new Set(m.closed ?? []);
    for (let p = n.parent; p; p = t.byId.get(p)?.parent) closed.delete(p);
    const lit = this.litOf(t);
    this.keep({ closed: [...closed], ...(lit && !lit.has(id) ? this.noFilter() : {}) });
    await this.updateComplete;
    const c = this.cur;
    const p = c?.l.nodes.find((x) => x.id === id);
    if (!c || !p) return;
    if (c.list) {
      const el = [...(this.shadowRoot?.querySelectorAll<HTMLElement>(".nm-node") ?? [])].find((x) => x.dataset.id === id);
      el?.scrollIntoView?.({ block: "center" });
    } else {
      const k = Math.max(this.viewNow().k, 0.85);
      this.setView({ k, x: c.W / 2 - p.x * k, y: c.H / 2 - p.y * k });
    }
    // Okno podrobností zavírá posun stránky: počkat, až doběhne.
    await new Promise((r) => window.setTimeout(r, 180));
    if (this.isConnected) this.select(id);
  }

  private renderTop(t: NetTree, rates: Map<string, NetRate>): TemplateResult | typeof nothing {
    const max = Math.min(20, Math.round(Number(this.nc.top)));
    if (!(max > 0) || this.nc.traffic === false || !rates.size) return nothing;
    // Nízká celá obrazovka: žebříček by mapu vytlačil mimo displej (koment O396).
    if (this.nc.full_view && window.innerHeight < 420 + max * 60) return nothing;
    const l = topNodes(t, rates, max);
    return html`<div class="nm-top" part="top" role="group" aria-label=${this.t("net.top")}>
      <div class="nm-h">${this.t("net.top")}</div>
      ${l.length
        ? l.map(
            ({ n, bits }) => html`<button type="button" class="nm-row" @click=${() => void this.goTo(n.id)}><span class="nm-ic">${this.face(n)}</span><span class="nm-rt"><span class="nm-rl"><b>${n.name}</b><span class="nm-rate">${this.rateLine(rates.get(n.id)!)}</span></span><span class="nm-meter"><i style="width:${Math.max(2, (100 * bits) / l[0].bits)}%"></i></span></span></button>`,
          )
        : html`<p class="nm-note">${this.t("net.top_none")}</p>`}
    </div>`;
  }

  protected isOff(n: NetNode): "outage" | "cut" | "off" | undefined {
    if (this.out.cut.has(n.id)) return "cut";
    if (this.out.down.some((x) => x.id === n.id)) return "outage";
    return n.role !== "internet" && stateOfNode(this.hass, n) === "offline" ? "off" : undefined;
  }

  /** Rychlost, se kterou právě běží každý úsek (core/flow-pace.ts). */
  private pace = new Map<string, number>();
  private paceTimer?: number;
  /** Kdy zařízení naposledy něco přeneslo (jen pro animaci). */
  private alive = new Map<string, number>();

  /** Čáry: nejdřív ztlumené a rozpojené, živé navrch; pohyb kreslí úseky (`flows`), každý rychlostí svého provozu. */
  private renderWires(l: NetLayout, tree: NetTree, rates: Map<string, NetRate>, lit: Set<string> | undefined, live: boolean): TemplateResult {
    const fan = this.kindOfView() === "fan";
    const now = performance.now();
    const past = this.replay.at !== undefined;
    const step = flowsOf(tree, past ? rates : holdRates(rates, this.alive, now), (n) => !!this.isOff(n) || (!!lit && !lit.has(n.id)));
    const colorOf = (n: NetNode): string => this.wireLook(n, fan).color;
    const anim = trafficAnim({ ...this.nc, view: this.kindOfView() });
    // Tečky a čárky čáru nahradí; světlo a pulz jdou po ztlumené čáře.
    const hide = anim === "dots" || anim === "dash";
    const wires = l.wires
      .map((w) => {
        const n = tree.byId.get(w.id)!;
        const off = this.isOff(n);
        const bad = off === "outage" || off === "cut";
        const dim = !!lit && !lit.has(w.id);
        const run = live && !dim && !off && step([w.id]) !== undefined;
        const idle = off === "off" || (live && !run && !off);
        return { d: w.d, run, z: dim ? 0 : bad ? 1 : idle ? 2 : run ? 4 : 3, color: bad ? String(tv("status-crit")) : colorOf(n), cls: `${this.wireLook(n, fan).dash || bad ? "dash" : ""} ${dim ? "dim" : idle ? "idle" : run && anim !== "none" ? "soft" : ""} ${n.role === "client" ? "" : "trunk"}` };
      })
      .sort((a, b) => a.z - b.z);
    // Úseky se stejnou rychlostí (a barvou) v jedné cestě: méně animací pro slabý tablet.
    const paths = new Map<string, { d: string; v: number; color: string; o: number }>();
    // Délka jednoho opakování vzoru v sekundách; pulz se zrychluje mírněji. Zaokrouhlená, ať společné hodiny sedí i po hodinách.
    const time = (v: number) => Number((anim === "pulse" ? 2.4 / 1.12 ** v : (anim === "glide" ? 63 : 15) / flowSpeed(v)).toFixed(3));
    const cycle = (v: number) => time(v) * (anim === "pulse" ? 2000 : 1000);
    const pace = new Map<string, number>();
    let wait = Infinity;
    if (live && anim !== "none")
      for (const f of l.flows) {
        const want = step(f.ids);
        if (want === undefined) continue;
        // Přehrávání dne mění provoz rychle, tam se nečeká.
        const cur = past ? undefined : this.pace.get(f.d);
        const p = paceNow(cur, easeStep(cur, want), cycle, now);
        const v = p.v;
        pace.set(f.d, v);
        // Po kroku hned naplánovat další, dokud rychlost nesedí.
        wait = Math.min(wait, p.wait ?? (easeStep(v, want) !== v ? 60 : Infinity));
        const ns = f.ids.map((id) => tree.byId.get(id)!).filter((n) => !this.isOff(n) && (!lit || lit.has(n.id)));
        const colors = new Set(ns.map(colorOf));
        const color = anim === "dots" || anim === "glide" ? "" : colors.size === 1 ? [...colors][0] : fan ? NET_LINE : colorOf({ ...ns[0], quality: "good" });
        for (const o of anim === "dots" ? [0, 1, 2] : [0]) {
          const key = `${v}|${color}|${o}`;
          const p = paths.get(key);
          if (p) p.d += f.d;
          else paths.set(key, { d: f.d, v, color, o });
        }
      }
    const box = `0 0 ${l.w} ${l.h}`;
    this.pace = pace;
    window.clearTimeout(this.paceTimer);
    if (wait < Infinity) this.paceTimer = window.setTimeout(() => this.requestUpdate(), wait);
    return html`<svg class="nm-wires" viewBox=${box} width=${l.w} height=${l.h} aria-hidden="true">
        ${wires.filter((w) => !w.run || !hide).map((w) => svg`<path d=${w.d} class=${w.cls} style="--_wc:${w.color}"></path>`)}
      </svg>
      ${paths.size
        ? html`<svg class="nm-flow ${anim}" viewBox=${box} width=${l.w} height=${l.h} aria-hidden="true">
            ${repeat([...paths], ([k]) => k, ([, p]) => svg`<path d=${p.d} class="c${p.o}" style="--_t:${time(p.v)}s;--_o:${-5 * p.o}px${p.color ? `;--_wc:${p.color}` : ""}"></path>`)}
          </svg>`
        : nothing}`;
  }

  protected rateLine(r: NetRate): TemplateResult {
    const lang = this.hass?.language;
    return html`${r.down === undefined ? nothing : html`<span class="dn">↓ ${rateText(r.down, lang)}</span>`} ${r.up === undefined ? nothing : html`<span class="up">↑ ${rateText(r.up, lang)}</span>`}`;
  }

  protected linkSpeed(v: number): string {
    return v >= 1000 ? `${(v / 1000).toLocaleString(this.hass?.language)} Gb/s` : `${v} Mb/s`;
  }

  private signalText(n: NetNode): TemplateResult {
    const band = bandFor(n);
    return html`<span class="sig ${signalQuality(n.signal) ?? ""}">${n.signal} dBm</span>${band ? `, ${band} GHz` : ""}`;
  }

  /** Druhý řádek: výpadek, provoz, signál; ve Vějíři a svislém stromu i port nebo počet zařízení. */
  protected subline(n: NetNode, tree: NetTree, r: NetRate | undefined, list: boolean): unknown {
    const off = this.isOff(n);
    if (off) return html`<span class=${off === "off" ? "" : "bad"}>${this.t(off === "cut" ? "net.cut" : off === "outage" ? "net.down" : "net.offline")}</span>`;
    if (r && (n.role !== "client" || flows(r))) return n.role === "internet" && r.sum ? nothing : this.rateLine(r);
    const fan = this.kindOfView() === "fan";
    if (n.role === "client") {
      if (n.wireless && fan) return this.map?.vlans.find((v) => v.id === n.vlan)?.name ?? nothing;
      if (n.signal !== undefined) return this.signalText(n);
      if ((fan || list) && !n.wireless && !this.labels().includes("wired")) return [n.port ? this.t("net.port_n", { n: String(n.port) }) : "", n.speed ? this.linkSpeed(n.speed) : ""].filter(Boolean).join(" · ");
      return nothing;
    }
    if (!fan && !list) return nothing;
    return n.role === "internet" ? nothing : this.t("net.count", { n: String(below(tree, n.id).filter((x) => x.role === "client").length) });
  }

  protected face(n: NetNode): TemplateResult {
    const d = n.id === INTERNET ? this.nc.internet : this.devices().find((x) => x.id === n.id);
    if (d?.image && this.nc.pictures !== false) return html`<img src=${d.image} alt="" loading="lazy" draggable="false" />`;
    return html`<vi-icon .icon=${d?.icon || kindIcon(n.kind, n.model)} ?on=${!this.isOff(n)} still></vi-icon>`;
  }

  private renderNode(p: NetPlace, tree: NetTree, r: NetRate | undefined, lit: Set<string> | undefined, closed: Set<string>, list: boolean, tags: { icon?: string; text: string }[][], signal: boolean): TemplateResult | typeof nothing {
    const n = tree.byId.get(p.id);
    if (!n) return nothing;
    const off = this.isOff(n);
    const ents = n.entity;
    const h = press(
      () => this.select(n.id),
      ents ? () => this.moreInfoOf(ents) : undefined,
    );
    const h2 = (p.h ?? 46) / 2;
    const pos =
      p.label === "below"
        ? `left:${p.x - p.lw / 2}px;top:${p.y - p.size / 2}px;width:${p.lw}px`
        : p.label === "right"
          ? `left:${p.x - p.size / 2}px;top:${p.y - h2}px;min-height:${h2 * 2}px;width:${p.size + 8 + p.lw}px`
          : `left:${p.x + p.size / 2 - 8 - p.size - p.lw}px;top:${p.y - h2}px;min-height:${h2 * 2}px;width:${p.size + 8 + p.lw}px`;
    const cls = `${p.label} ${n.role} ${off ?? ""} ${lit && !lit.has(n.id) ? "dim" : ""} ${this.sel === n.id ? "sel" : ""}`;
    const isClosed = closed.has(n.id);
    const chips = tags.length ? html`<span class="nm-tags">${tags.map((row) => html`<span>${row.map((x) => html`<i class="nm-tag">${x.icon ? html`<vi-icon .icon=${x.icon} still></vi-icon>` : nothing}<b>${x.text}</b></i>`)}</span>`)}</span>` : nothing;
    const up = !list && this.kindOfView() === "tree";
    // Signál vlastním řádkem jen tam, kde ho neukazuje už druhý řádek.
    const busy = !!r && flows(r);
    const sig = signal && n.signal !== undefined && !off && (busy || (!!n.wireless && this.kindOfView() === "fan"));
    return html`<button type="button" class="nm-node ${cls}" part="node" data-id=${n.id} style="${pos};--_s:${p.size}px;--_vc:${this.ringColor(n)}" @pointerdown=${h.down} @pointermove=${h.move} @pointerup=${h.up} @pointercancel=${h.up} @click=${h.click} @contextmenu=${h.contextmenu} @keydown=${h.keydown}>
        ${up ? chips : nothing}<span class="nm-ic">${this.face(n)}</span>
        <span class="nm-tx"><span class="nm-name">${n.name}</span><span class="nm-sub">${this.subline(n, tree, r, list)}</span>${sig ? html`<span class="nm-sub">${this.signalText(n)}</span>` : nothing}${up ? nothing : chips}</span>
      </button>
      ${p.toggle
        ? html`<button type="button" class="nm-tog" aria-expanded=${isClosed ? "false" : "true"} aria-label=${`${n.name}: ${this.t(isClosed ? "net.expand" : "net.collapse")}`} style="left:${p.toggle.x}px;top:${p.toggle.y}px" @click=${() => {
            const c = new Set(this.memory().closed ?? []);
            if (!c.delete(n.id)) c.add(n.id);
            this.view = undefined;
            this.keep({ closed: [...c] });
          }}><i>${isClosed ? "+" : "−"}</i></button>`
        : nothing}`;
  }

  // ---------- podrobnosti ----------

  protected select(id: string, anchor?: HTMLElement | null): void {
    // Klepnutí vedle otevřených podrobností je jen zavře, i když padne na jiné zařízení nebo port (koment T706).
    if (floatSupported && justClosed(this, "nm-info")) return;
    this.sel = id;
    this.edit = undefined;
    this.act = undefined;
    this.more = {};
    this.requestUpdate();
    if (!floatSupported) return;
    void this.updateComplete.then(() => {
      const b = anchor ?? [...(this.shadowRoot?.querySelectorAll<HTMLElement>(".nm-node") ?? [])].find((x) => x.dataset.id === id);
      if (b) toggleFloat(b, "nm-info");
      this.fitOpen();
    });
  }

  protected rows(n: NetNode, tree: NetTree, r: NetRate | undefined): [string, unknown][] {
    const off = this.isOff(n);
    const st = off ? (off === "cut" ? "net.cut" : off === "outage" ? "net.down" : "net.offline") : stateOfNode(this.hass, n) === "online" ? "net.online" : "net.unknown";
    const parent = n.parent ? tree.byId.get(n.parent) : undefined;
    const count = below(tree, n.id).filter((x) => x.role === "client").length;
    const num = (v: number) => v.toLocaleString(this.hass?.language);
    const rows: [string, unknown][] = [
      ["net.d_state", n.role === "internet" ? undefined : this.t(st)],
      ["net.d_latency", n.role === "internet" ? this.latency(tree) : undefined],
      ["net.d_traffic", r ? html`${this.rateLine(r)}${r.sum && n.role !== "client" ? html`<small>${this.t("net.d_sum")}</small>` : nothing}` : undefined],
      ["net.d_ip", n.ip],
      ["net.d_vlan", n.vlan === undefined ? undefined : (this.map?.vlans.find((v) => v.id === n.vlan)?.name ?? n.vlan)],
      ["net.d_ssid", n.ssid],
      ["net.d_via", parent?.name],
      ["net.d_port", n.port],
      ["net.d_speed", n.speed ? this.linkSpeed(n.speed) : undefined],
      ["net.d_poe", n.poeW ? `${num(n.poeW)} W` : n.poe ? this.t("net.yes") : undefined],
      ["net.d_signal", n.signal === undefined ? undefined : this.signalText(n)],
      ["net.d_channel", n.channel ? `${n.channel}${n.width ? ` · ${n.width} MHz` : ""}` : undefined],
      ["net.d_stp", n.stp],
      ["net.d_model", n.model],
      ["net.d_version", n.version],
      ["net.d_mac", n.id.includes(":") ? n.id : undefined],
      ["net.d_below", count || undefined],
    ];
    return rows.filter(([, v]) => v !== undefined && v !== "");
  }

  /** Název v podrobnostech; správce ho tužkou přepíše pro všechny karty. */
  protected renderName(n: NetNode): TemplateResult {
    const face = html`<span class="nm-ic">${this.face(n)}</span>`;
    const e = this.edit?.id === n.id ? this.edit : undefined;
    // Název z nastavení této karty má přednost, mění se v editoru.
    const fixed = n.id === INTERNET ? this.nc.internet?.name : this.devices().find((d) => d.id === n.id)?.name;
    if (!e)
      return html`<div class="nm-dh">${face}<b>${n.name}</b>${canRename(this.hass) && !fixed
        ? html`<button type="button" class="nm-tool" aria-label=${this.t("net.rename")} title=${this.t("net.rename")} @click=${() => {
            this.edit = { id: n.id };
            this.requestUpdate();
            void this.updateComplete.then(() => this.shadowRoot?.querySelector<HTMLInputElement>(".nm-edit input")?.select());
          }}><vi-icon icon="mdi:pencil-outline" still></vi-icon></button>`
        : nothing}</div>`;
    const old = n.id === INTERNET ? this.t("net.internet") : (this.map?.nodes.find((x) => x.id === n.id)?.name ?? "");
    const save = async (name: string) => {
      if (e.busy) return;
      this.edit = { id: n.id, busy: true };
      this.requestUpdate();
      try {
        await renameNet(this.hass!, n.id, name.trim() === old ? "" : name);
        this.edit = undefined;
      } catch {
        if (this.sel === n.id) this.edit = { id: n.id, error: true };
      }
      this.requestUpdate();
    };
    const value = () => this.shadowRoot?.querySelector<HTMLInputElement>(".nm-edit input")?.value ?? "";
    return html`<form class="nm-edit" @submit=${(ev: Event) => (ev.preventDefault(), void save(value()))}>
      <div class="nm-dh">${face}<input type="text" maxlength="60" autocomplete="off" aria-label=${this.t("net.ed_name")} .value=${n.name} /></div>
      ${e.error ? html`<p class="nm-err" role="alert">${this.t("net.rename_failed")}</p>` : nothing}
      <div class="nm-acts">
        ${n.name !== old && old ? html`<button type="button" class="nm-chip" ?disabled=${e.busy} @click=${() => void save("")}>${this.t("net.rename_back", { name: old })}</button>` : nothing}
        <button type="submit" class="nm-chip sel" ?disabled=${e.busy}>${this.t("net.rename_save")}</button>
      </div>
    </form>`;
  }

  protected renderDetails(tree: NetTree, rates: Map<string, NetRate>): TemplateResult | typeof nothing {
    // Při zavírání obsah zůstane, dokud okno nezmizí; jinak by se na chvíli srazilo do prázdného pruhu.
    const id = this.sel ?? this.fading;
    const d = id ? this.detailsOf(id, tree, rates) : undefined;
    if (!floatSupported) return d?.body ?? nothing;
    return renderFloat({
      id: "nm-info",
      label: d?.label ?? this.t("net.details"),
      content: d?.body ?? html``,
      onToggle: (open) => {
        if (open) return;
        this.fading = this.sel;
        window.setTimeout(() => {
          this.fading = undefined;
          this.requestUpdate();
        }, 300);
        this.sel = undefined;
        this.edit = undefined;
        this.act = undefined;
        this.requestUpdate();
      },
    });
  }

  /** Obsah okna podrobností; karta Port Manager v něm ukazuje i port. */
  protected detailsOf(id: string, tree: NetTree, rates: Map<string, NetRate>): { label: string; body: TemplateResult } | undefined {
    const n = tree.byId.get(id);
    if (!n) return undefined;
    return {
      label: n.name,
      body: html`<div class="nm-det ${n.role === "client" || n.role === "internet" ? "" : "wide"}" part="details">
          ${this.renderName(n)}
          <dl>${this.rows(n, tree, rates.get(n.id)).map(([k, v]) => html`<div><dt>${this.t(k)}</dt><dd>${v}</dd></div>`)}</dl>
          ${this.renderWifis(n, tree)}${this.renderPortMap(n, tree, rates)}${this.renderGraph(n)}${this.renderActions(n, tree)}
          ${this.moreButton(n)}
        </div>`,
    };
  }

  protected moreButton(n: NetNode | undefined): TemplateResult | typeof nothing {
    return n?.entity
      ? html`<button type="button" class="nm-more" @click=${() => {
          closeFloat(this, "nm-info");
          this.moreInfoOf(n.entity);
        }}>${this.t("net.more")}</button>`
      : nothing;
  }

  private latency(t: NetTree): TemplateResult | undefined {
    const l = latencyOf(this.hass, t, this.nc.internet?.latency_entity || undefined);
    if (!l) return undefined;
    return html`<span class="sig ${l.ms < 50 ? "good" : l.ms < 120 ? "fair" : "poor"}">${Math.round(l.ms).toLocaleString(this.hass?.language)} ms</span>`;
  }

  protected change(fn: () => void): void {
    fn();
    this.requestUpdate();
  }

  /** Obsah otevřeného okna mohl narůst (rozbalení, dočtený graf nebo porty): okno se dorovná, aby bylo celé vidět. */
  protected fitOpen(): void {
    if (!floatSupported || !(this.sel || this.find)) return;
    for (const el of this.shadowRoot?.querySelectorAll<HTMLElement>("#nm-info:popover-open, #nm-find:popover-open") ?? []) fitFloat(el);
  }

  /** Vysílač: jeho sítě a kdo je na nich; další Wi-Fi v domě jen vyjmenuje. */
  private renderWifis(n: NetNode, tree: NetTree): TemplateResult | typeof nothing {
    if (n.role !== "ap" && !n.wifis?.length) return nothing;
    const l = wifisOf(tree, n);
    const known = tree.map.wlans ?? wlansOf(this.hass);
    // Zdroj, který zná vysílané sítě, je vypíše všechny; jinak zbytek domu bez tvrzení, že je tento vysílač vysílá.
    const rest = n.wifis?.length ? [] : (known.length ? known.filter((w) => w.on).map((w) => w.name) : tree.map.ssids).filter((s) => !l.some((x) => x.ssid === s));
    if (!l.length && !rest.length) return nothing;
    const open = this.more.ssid;
    const count = l.reduce((s, x) => s + x.clients.length, 0);
    return this.renderFold("wifis", "mdi:wifi", this.t("net.wifis"), count ? String(count) : "", () => html`${l.map((x) => {
        const on = open === x.ssid && x.clients.length > 0;
        const radio = x.wifi.map((w) => [w.band ? `${w.band} GHz` : "", w.channel ? this.t("net.ch", { n: String(w.channel) }) : "", w.width ? `${w.width} MHz` : ""].filter(Boolean).join(" · ")).filter(Boolean);
        return html`<div class="nm-fold ${on ? "open" : ""}"><button type="button" class="nm-net" aria-expanded=${on ? "true" : "false"} ?disabled=${!x.clients.length} @click=${() => this.change(() => (this.more = { ...this.more, ssid: on ? undefined : x.ssid }))}>
            <vi-icon icon="mdi:wifi" still></vi-icon><span class="nm-rt"><b>${x.ssid || this.t("net.wifi_noname")}</b>${radio.map((r) => html`<small>${r}</small>`)}</span><span>${x.clients.length || this.t("net.wifi_empty")}</span>${x.clients.length ? html`<vi-icon class="nm-chev" icon="mdi:chevron-down" still></vi-icon>` : nothing}
          </button>
          ${on ? html`<dl class="nm-cl">${x.clients.map((k) => html`<div><dt>${k.name}</dt><dd>${k.signal === undefined ? nothing : this.signalText(k)}</dd></div>`)}</dl>` : nothing}</div>`;
      })}
      ${rest.length ? html`<p class="nm-note">${this.t("net.wifi_rest", { names: rest.join(", ") })}</p>` : nothing}`);
  }

  /** Rozbalovací část podrobností, výchozí sbalená (komenty O391–O393). */
  protected renderFold(key: "wifis" | "ports" | "controls" | "links", icon: string, label: string, end: string, body: () => TemplateResult): TemplateResult {
    const on = this.more[key] === true;
    return html`<div class="nm-sec" part=${key}><div class="nm-fold ${on ? "open" : ""}">
      <button type="button" class="nm-net" aria-expanded=${on ? "true" : "false"} @click=${() => this.change(() => (this.more = { ...this.more, [key]: !on }))}><vi-icon .icon=${icon} still></vi-icon><b>${label}</b><span class="nm-end">${end}</span><vi-icon class="nm-chev" icon="mdi:chevron-down" still></vi-icon></button>
      ${on ? html`<div class="nm-in">${body()}</div>` : nothing}
    </div></div>`;
  }

  /** Switch a router: tlačítko Porty a pod ním schéma. */
  protected renderPortMap(n: NetNode, tree: NetTree, rates: Map<string, NetRate>): TemplateResult | typeof nothing {
    if (n.role !== "switch" && n.role !== "gateway" && n.role !== "ap") return nothing;
    const ports = portsOf(tree, n);
    if (ports.length < (n.role === "ap" ? 1 : 2)) return nothing;
    const on = this.more.ports === true;
    const p = ports.find((x) => x.port === this.more.port);
    const num = (v: number) => v.toLocaleString(this.hass?.language, { maximumFractionDigits: 1 });
    const r = p?.node && !p.uplink ? rates.get(p.node.id) : undefined;
    const flow = r ?? (p && (p.downBits || p.upBits) ? { down: p.downBits, up: p.upBits } : undefined);
    // Port, kterým je vysílač připojený, se ovládá níž v Ovládání zařízení.
    const acts = !on || !p || !this.canControl() ? [] : portActionsOf(this.hass, p, portEntities(this.hass, n, () => this.requestUpdate()).get(portKey(n.id, p.port)), this.nc.controls, n.role === "gateway");
    return this.renderFold("ports", "mdi:ethernet", this.t("net.ports"), this.t("net.ports_used", { n: String(ports.filter((x) => x.link !== "off").length), all: String(ports.length) }), () => html`${renderPorts({ ports, selected: p?.port, t: (k, v) => this.t(k, v), onSelect: (port) => this.change(() => {
            this.more = { ...this.more, port: port === p?.port ? undefined : port };
            if (this.act?.key === "port") this.act = undefined;
          }) })}
            ${p
              ? html`<div class="nm-port" role="status"><b>${this.t("net.d_port")} ${p.port}: ${p.node ? p.node.name : this.t(p.link === "off" ? "net.port_free" : "net.port_used")}${p.more ? ` +${p.more}` : ""}</b>
                  <span>${[p.uplink ? this.t("net.port_uplink") : "", p.link !== "off" && p.speed ? this.linkSpeed(p.speed) : "", p.poe ? `${num(p.poe)} W` : ""].filter(Boolean).join(" · ")}</span>${flow && this.nc.traffic !== false ? html`<span>${this.rateLine(flow)}</span>` : nothing}</div>${this.renderActionList(acts, "port")}`
              : html`<p class="nm-note">${this.t("net.ports_hint")}</p>`}`);
  }

  /** Stahování zařízení za poslední den; jen se senzorem v HA. */
  protected renderGraph(n: NetNode): TemplateResult | typeof nothing {
    const id = this.nc.traffic === false ? undefined : this.nc.swap_traffic && n.role !== "internet" ? n.up : n.down;
    const unit = bitUnit(this.hass, id);
    this.netHistory.update(this.hass, id && unit ? [{ id }] : [], GRAPH_H);
    if (!id || !unit) return nothing;
    const pts = this.netHistory.points(this.hass, id, GRAPH_H).map((p) => ({ ...p, v: p.v * unit }));
    const max = pts.reduce<{ t: number; v: number } | undefined>((m, p) => (Number.isFinite(p.v) && (!m || p.v > m.v) ? p : m), undefined);
    if (pts.length < 2 || !max || max.v <= 0) return nothing;
    const lang = this.hass?.language;
    const label = this.t("net.graph");
    return html`<div class="nm-sec">
      <div class="nm-h">${label}</div>
      ${renderSpark({ cls: "nm-graph", part: "graph", id: "nmg", points: pts, hours: GRAPH_H, raw: true, color: "var(--vi-net-down, #7fdcff)", label, cursor: { c: this.sparkCursor, fmt: (v) => rateText(v, lang), lang } })}
      <p class="nm-note">${this.t("net.graph_max", { v: rateText(max.v, lang), t: new Date(max.t).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" }) })}</p>
    </div>`;
  }

  // ---------- ovládání ----------

  /** „Ovládat smí jen vybraní“ na této kartě platí pro tlačítka v podrobnostech, prohlížet mapu smí každý. */
  protected controlDenied(): boolean {
    return false;
  }

  /** V historii se neovládá: stavy na kartě nejsou dnešní. */
  protected canControl(): boolean {
    return this.nc.controls?.show === true && this.replay.at === undefined && !super.controlDenied();
  }

  protected renderActions(n: NetNode, tree: NetTree): TemplateResult | typeof nothing {
    if (!this.canControl()) return nothing;
    return this.renderActionList([...actionsOf(this.hass, tree, n, this.nc.controls), ...feedActionsOf(this.hass, tree, n, this.feedPorts(n), this.nc.controls)]);
  }

  /** Tlačítka a pod nimi dotaz nebo výsledek; `key` odliší tlačítka vybraného portu od tlačítek zařízení. */
  protected renderActionList(l: NetAction[], key?: string): TemplateResult | typeof nothing {
    const act = this.act?.key === key ? this.act : undefined;
    if (!l.length && !act) return nothing;
    const run = async (a: NetAction) => {
      this.change(() => (this.act = { a, phase: "busy", key }));
      let phase: "done" | "error" = "done";
      try {
        await this.hass!.callService!(a.call[0], a.call[1], a.call[2]);
      } catch (err) {
        console.error("Vi:", err);
        phase = "error";
      }
      if (this.act?.a === a) this.change(() => (this.act = { a, phase, key }));
    };
    const body = () => html`${act?.phase === "ask"
        ? html`<p class="nm-ask" role="alert">${this.t(`net.${act.a.ask}`, act.a.vars)}</p>
            <div class="nm-acts"><button type="button" class="nm-chip" @click=${() => this.change(() => (this.act = undefined))}>${this.t("confirm.cancel")}</button><button type="button" class="nm-chip sel" @click=${() => void run(act.a)}>${this.t("confirm.ok")}</button></div>`
        : html`<div class="nm-acts start">${l.map((a) => html`<button type="button" class="nm-chip" ?disabled=${act?.phase === "busy"} @click=${() => this.change(() => (this.act = { a, phase: "ask", key }))}><vi-icon .icon=${a.icon} still></vi-icon><span>${this.t(`net.${a.label}`, a.vars)}</span></button>`)}</div>
            ${act ? html`<p class=${act.phase === "error" ? "nm-err" : "nm-note"} role="status">${this.t(act.phase === "busy" ? "net.act_busy" : act.phase === "error" ? "net.act_error" : "net.act_done")}</p>` : nothing}`}`;
    // U vybraného portu jsou tlačítka rovnou vidět: port už je rozbalený.
    return key ? html`<div class="nm-sec" part="controls"><div class="nm-h">${this.t("net.controls")}</div>${body()}</div>` : this.renderFold("controls", "mdi:tune-variant", this.t("net.controls"), "", body);
  }

  // ---------- zjednodušená podoba ----------

  protected renderCompact(tree: NetTree, rates: Map<string, NetRate>): TemplateResult {
    const l = [...tree.byId.values()].filter((n) => n.role !== "client" && n.role !== "internet");
    const order = ["gateway", "switch", "ap"];
    l.sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role) || a.name.localeCompare(b.name));
    return html`<div class="nm-infra">
        ${l.map((n) => {
          const h = press(() => this.select(n.id), n.entity ? () => this.moreInfoOf(n.entity) : undefined);
          const r = rates.get(n.id);
          return html`<button type="button" class="nm-node nm-tile ${this.isOff(n) ?? ""}" part="node" data-id=${n.id} style="--_s:34px" @pointerdown=${h.down} @pointermove=${h.move} @pointerup=${h.up} @pointercancel=${h.up} @click=${h.click} @contextmenu=${h.contextmenu} @keydown=${h.keydown}>
            <span class="nm-ic">${this.face(n)}</span>
            <span class="nm-tx"><span class="nm-name">${n.name}</span><span class="nm-sub">${this.subline(n, tree, r, true)}</span></span>
          </button>`;
        })}
      </div>
      ${this.renderDetails(tree, rates)}`;
  }

  // ---------- posun a přiblížení ----------

  private pts = new Map<number, { x: number; y: number }>();
  private drag?: { x: number; y: number; v: View; d?: number; moved: boolean };

  private viewNow(): View {
    return this.view ?? this.cur?.base ?? { k: 1, x: 0, y: 0 };
  }

  /** Přiblížená mapa: jeden prst ji posouvá všemi směry; jinak svislý tah roluje stránku. */
  private zoomed(): boolean {
    return !!this.view && !!this.cur && this.view.k > this.cur.base.k + 0.01;
  }

  /** Nejmenší přiblížení: celá síť v kartě. */
  private minK(): number {
    const c = this.cur;
    return c ? Math.min(c.base.k, c.W / c.l.w, c.H / c.l.h) : 0.15;
  }

  /** Nový pohled jen přes transform; mapa nejde odtáhnout z karty. */
  private setView(v: View): void {
    const c = this.cur;
    if (!c) return;
    const was = this.zoomed();
    const k = Math.min(3, Math.max(this.minK(), v.k));
    const lim = (p: number, size: number, box: number) => (size <= box ? Math.min(box - size, Math.max(0, p)) : Math.min(40, Math.max(box - size - 40, p)));
    this.view = { k, x: lim(v.x, c.l.w * k, c.W), y: lim(v.y, c.l.h * k, c.H) };
    const el = this.shadowRoot?.querySelector<HTMLElement>(".nm-world");
    if (el) el.style.transform = `translate(${this.view.x}px,${this.view.y}px) scale(${k})`;
    if (was !== this.zoomed()) this.requestUpdate();
  }

  private zoomAt(f: number, px: number, py: number, from = this.viewNow()): void {
    const k = Math.min(3, Math.max(this.minK(), from.k * f));
    this.setView({ k, x: px - ((px - from.x) / from.k) * k, y: py - ((py - from.y) / from.k) * k });
  }

  private zoom(f: number): void {
    if (this.cur) this.zoomAt(f, this.cur.W / 2, this.cur.H / 2);
  }

  /** Celá síť najednou; druhé ťuknutí zpět na čitelnou velikost. */
  private fit(): void {
    const c = this.cur;
    if (!c) return;
    const k = Math.min(c.W / c.l.w, c.H / c.l.h);
    const whole = this.view && Math.abs(this.view.k - k) < 0.01;
    this.view = undefined;
    if (whole || k >= c.base.k - 0.01) this.setView(c.base);
    else this.setView({ k, x: (c.W - c.l.w * k) / 2, y: (c.H - c.l.h * k) / 2 });
  }

  private local(e: { clientX: number; clientY: number }, el: HTMLElement): { x: number; y: number } {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private startDrag(): void {
    const [a, b] = [...this.pts.values()];
    this.drag = a && { x: b ? (a.x + b.x) / 2 : a.x, y: b ? (a.y + b.y) / 2 : a.y, v: this.viewNow(), d: b ? Math.hypot(a.x - b.x, a.y - b.y) : undefined, moved: this.drag?.moved ?? false };
  }

  private panDown = (e: PointerEvent): void => {
    if (!this.cur || e.button > 1) return;
    if (!this.pts.size) this.drag = undefined;
    this.pts.set(e.pointerId, this.local(e, e.currentTarget as HTMLElement));
    this.startDrag();
  };

  private panMove = (e: PointerEvent): void => {
    if (!this.pts.has(e.pointerId) || !this.drag) return;
    const el = e.currentTarget as HTMLElement;
    this.pts.set(e.pointerId, this.local(e, el));
    const [a, b] = [...this.pts.values()];
    const x = b ? (a.x + b.x) / 2 : a.x;
    const y = b ? (a.y + b.y) / 2 : a.y;
    const g = this.drag;
    if (!g.moved) {
      if (!b && (Math.hypot(x - g.x, y - g.y) < 8 || (this.cur?.list && !this.zoomed()))) return;
      g.moved = true;
      el.classList.add("panning");
      for (const id of this.pts.keys())
        try {
          el.setPointerCapture(id);
        } catch {
          /* tažení funguje i bez zachycení */
        }
    }
    if (b && g.d) {
      this.zoomAt(Math.hypot(a.x - b.x, a.y - b.y) / g.d, g.x, g.y, g.v);
      const v = this.viewNow();
      this.setView({ k: v.k, x: v.x + x - g.x, y: v.y + y - g.y });
    } else {
      const top = g.v.y + y - g.y;
      this.setView({ k: g.v.k, x: g.v.x + x - g.x, y: top });
      // Na kraji přiblížené mapy se dál roluje stránka, jinak by z vysoké mapy na telefonu nešlo odejít.
      const rest = top - this.viewNow().y;
      if (e.pointerType === "touch" && this.zoomed() && !this.nc.full_view && Math.abs(rest) >= 1) window.scrollBy(0, -rest);
    }
  };

  private panUp = (e: PointerEvent): void => {
    if (!this.pts.delete(e.pointerId)) return;
    const el = e.currentTarget as HTMLElement;
    if (this.pts.size) return this.startDrag();
    el.classList.remove("panning");
    if (!this.drag?.moved) return;
    // Po posunutí se puštění nesmí počítat jako ťuknutí na zařízení.
    const stop = (x: Event) => (x.stopPropagation(), x.preventDefault());
    el.addEventListener("click", stop, { capture: true, once: true });
    window.setTimeout(() => el.removeEventListener("click", stop, { capture: true }), 60);
  };

  /** Stisk kolečka mapu posouvá, prohlížeč proto nesmí zapnout vlastní posun stránky. */
  private noAutoscroll = (e: MouseEvent): void => {
    if (e.button === 1) e.preventDefault();
  };

  /** Kolečko jen roluje stránku (koment O400); mapu přiblíží s Ctrl (i sevření na touchpadu), do strany ji posune. */
  private onWheel = (e: WheelEvent): void => {
    if (!this.cur) return;
    const side = e.shiftKey ? e.deltaY || e.deltaX : Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0;
    if (e.ctrlKey) {
      e.preventDefault();
      const p = this.local(e, e.currentTarget as HTMLElement);
      this.zoomAt(Math.exp(-e.deltaY * (Math.abs(e.deltaY) < 40 ? 0.01 : 0.0015)), p.x, p.y);
    } else if (side && !this.cur.list) {
      e.preventDefault();
      const v = this.viewNow();
      this.setView({ ...v, x: v.x - side });
    }
  };

  // ---------- celá obrazovka ----------

  /** Celá obrazovka: lišty telefonu mění jen výšku okna, šířka karty zůstane. */
  private onResize = (): void => {
    if (this.nc.full_view) this.requestUpdate();
  };

  /** Výška mapy na celé obrazovce = okno bez ostatních částí karty. */
  private fullHeight(): number {
    const s = safeInsets();
    const stage = this.shadowRoot?.querySelector<HTMLElement>(".nm-stage");
    const rest = stage ? Math.max(0, this.offsetHeight - stage.offsetHeight) : 150;
    return Math.max(120, window.innerHeight - s.top - s.bottom - rest);
  }

  /** Mapa se obrazovce přizpůsobí, tabulka portů se roluje. */
  protected fullScrolls(): boolean {
    return false;
  }

  /** Telefon na šířku: celá obrazovka se otevře a po otočení zpět zavře sama (jen ta, kterou otevřelo otočení). */
  private syncTurn(): void {
    const land = isLandscapePhone();
    if (!land) {
      if (this.turned) this.full?.close();
      this.turned = false;
      return;
    }
    if (this.turned || this.full || this.nc.auto_fullscreen !== true || this.nc.full_view || !this.isMap() || !this.w || !this.tree()) return;
    if (inEditorPreview(this) || haEditDialogOpen() || document.querySelector(".vi-full-stage")) return;
    this.turned = true;
    this.openFull(true);
  }

  protected openFull(auto = false): void {
    if (!this.hass || this.full) return;
    const rest: Record<string, unknown> = { ...this.nc, full_view: true };
    delete rest.width;
    delete rest.map_height;
    const card = document.createElement(this.localName) as ViNetworkCard;
    card.setConfig({ ...rest, type: `custom:${this.localName}` } as unknown as NetworkCardConfig);
    card.hass = this.hass;
    card.toggleAttribute("data-full", true);
    this.full = openFullStage({ card, label: this.t("net.full_close"), ratio: () => 1, fill: true, scroll: this.fullScrolls(), auto, onClosed: () => (this.full = undefined) });
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    alignFlows(this.shadowRoot?.querySelector(".nm-flow"));
    this.fitOpen();
    this.syncTurn();
    if (this.full && changed.has("hass")) (this.full.card as ViNetworkCard).hass = this.hass;
    // Celá obrazovka: výška podle skutečné výšky záhlaví a tlačítek (známá až po vykreslení).
    if (this.nc.full_view && this.cur && Math.abs(this.cur.H - this.fullHeight()) > 1) requestAnimationFrame(() => this.requestUpdate());
    const el = this.shadowRoot?.querySelector<HTMLElement>(".nm-stage, .pm-stage") ?? undefined;
    if (el === this.stageEl) return;
    this.stageRo?.disconnect();
    this.stageEl = el;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (!w || Math.abs(w - this.w) < 1) return;
      this.w = w;
      this.view = undefined;
      this.requestUpdate();
    };
    if (typeof ResizeObserver === "function") {
      this.stageRo = new ResizeObserver(() => requestAnimationFrame(measure));
      this.stageRo.observe(el);
    }
    measure();
  }

  static styles = [
    ...ViModeCard.styles,
    replayStyles,
    graphStyles,
    netPortsStyles,
    css`
      :host {
        display: block;
      }
      /* Celá obrazovka na telefonu na šířku: bez záhlaví, filtry v jednom řádku a mapa přes zbytek výšky. */
      @media (orientation: landscape) and (max-height: 560px) {
        :host([data-full]) .card {
          padding: 8px 12px;
          border-radius: 0;
        }
        :host([data-full]) .card > .head {
          display: none;
        }
        :host([data-full]) .nm-bar,
        :host([data-full]) .pm-devs {
          flex-wrap: nowrap;
          margin-top: 0;
          padding-right: 52px;
        }
        :host([data-full]) .pm-devs + .nm-bar {
          margin-top: 6px;
        }
        :host([data-full]) .nm-bar .nm-filters {
          flex: 1 1 0;
          min-width: 0;
          flex-wrap: nowrap;
          overflow-x: auto;
          scrollbar-width: none;
        }
        :host([data-full]) .nm-chip {
          flex: none;
        }
        :host([data-full]) .nm-stage {
          margin-top: 4px;
        }
        :host([data-full]) .controls:has(> .nm-stage) ~ .controls > .rplay {
          margin-top: 6px;
        }
      }
      .nm-empty {
        margin-top: ${tv("space-section")};
        font-size: ${tv("font-size-status")};
        color: ${tv("color-text-muted")};
        line-height: 1.45;
      }
      .nm-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: ${tv("space-gap-small")};
        margin-top: ${tv("space-section")};
      }
      .nm-filters {
        flex: 1 1 240px;
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .nm-tools {
        display: flex;
        gap: 6px;
        margin-left: auto;
      }
      .nm-chip,
      .nm-tool {
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        min-width: ${tv("size-touch")};
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: 999px;
        background: ${tv("color-panel")};
        color: ${tv("color-text")};
        font: inherit;
        font-size: ${tv("font-size-small")};
        cursor: pointer;
        --vi-icon-size: 18px;
      }
      .nm-tool {
        padding: 0;
        --vi-icon-size: 20px;
      }
      .nm-chip i {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: var(--_vc);
      }
      .nm-chip b {
        font-weight: ${tv("font-weight-label")};
      }
      .nm-chip.sel {
        background: ${tv("color-selected")};
        color: ${tv("color-on-selected")};
      }
      .nm-chip:focus-visible,
      .nm-tool:focus-visible,
      .nm-more:focus-visible,
      .nm-tog:focus-visible i {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: ${tv("focus-offset")};
      }
      .nm-stage {
        position: relative;
        margin-top: ${tv("space-gap")};
        overflow: hidden;
        overflow: clip;
        touch-action: pan-y;
        cursor: grab;
        user-select: none;
        -webkit-user-select: none;
      }
      .nm-stage.list {
        cursor: auto;
      }
      .nm-stage.zoomed {
        cursor: grab;
      }
      .nm-stage.zoomed,
      .nm-stage.full {
        touch-action: none;
      }
      .nm-stage.panning,
      .nm-stage.panning * {
        cursor: grabbing;
      }
      .nm-world {
        position: absolute;
        left: 0;
        top: 0;
        transform-origin: 0 0;
      }
      .nm-wires,
      .nm-flow {
        position: absolute;
        inset: 0;
        pointer-events: none;
        overflow: visible;
      }
      .nm-wires path,
      .nm-flow path {
        fill: none;
        stroke-linejoin: round;
      }
      .nm-wires path {
        stroke: var(--_wc);
        stroke-width: 1.6;
      }
      .nm-wires .dash {
        stroke-dasharray: 6 5;
      }
      .fan .nm-wires path {
        stroke-width: 2.2;
      }
      .fan .nm-wires .trunk {
        stroke-width: 3.4;
      }
      /* Neprůhledná tmavší barva: společné úseky čar by se při průhlednosti sčítaly. */
      .nm-wires .idle {
        stroke: color-mix(in srgb, var(--_wc) 42%, var(--vi-net-idle, ${tv("color-surface-base")}));
      }
      .nm-wires .soft {
        stroke: color-mix(in srgb, var(--_wc) 66%, var(--vi-net-idle, ${tv("color-surface-base")}));
      }
      .nm-wires .dim {
        stroke: color-mix(in srgb, var(--_wc) 16%, var(--vi-net-idle, ${tv("color-surface-base")}));
      }
      /* Provoz: posouvá se jen vzor čáry, rychlost (--_t) je podle toku dat. */
      .nm-flow path {
        stroke: var(--_wc);
        stroke-width: 3.4;
        stroke-linecap: round;
        stroke-dasharray: 0 15;
        animation: nm-flow var(--_t) linear infinite;
        animation-play-state: var(--vi-anim-play, running);
        --_p: 15px;
      }
      .nm-flow.dash path {
        stroke-width: 2.6;
        stroke-linecap: butt;
        stroke-dasharray: 9 6;
      }
      .nm-flow.glide path {
        stroke: var(--vi-net-dot-3, ${tv("color-text")});
        stroke-width: 3;
        stroke-dasharray: 3 60;
        --_p: 63px;
      }
      .nm-flow.pulse path {
        stroke-width: 3;
        stroke-dasharray: none;
        animation: nm-pulse var(--_t) ease-in-out infinite alternate;
      }
      .nm-flow.dots .c0 {
        stroke: var(--vi-net-dot-1, #2f7df6);
      }
      .nm-flow.dots .c1 {
        stroke: var(--vi-net-dot-2, #c08bff);
      }
      .nm-flow.dots .c2 {
        stroke: var(--vi-net-dot-3, ${tv("color-text")});
      }
      /* Úzká karta: sítě v jednom posuvném řádku (parts/hscroll.ts). */
      @container (max-width: 559px) {
        .nm-filters {
          flex: 1 1 0;
          min-width: 0;
          flex-wrap: nowrap;
          overflow-x: auto;
          scrollbar-width: none;
          padding-right: 22px;
          -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 26px), transparent);
          mask-image: linear-gradient(to right, #000 calc(100% - 26px), transparent);
        }
        .nm-filters::-webkit-scrollbar {
          display: none;
        }
        .nm-bar.map .nm-filters {
          flex-basis: 100%;
        }
        .nm-chip {
          flex: none;
        }
      }
      @container (max-width: 319px) {
        .list .nm-sub {
          white-space: normal;
          line-height: 1.15;
        }
      }
      @keyframes nm-flow {
        from {
          stroke-dashoffset: var(--_o);
        }
        to {
          stroke-dashoffset: calc(var(--_o) - var(--_p));
        }
      }
      @keyframes nm-pulse {
        to {
          opacity: 0.1;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .nm-flow path {
          animation: none;
          stroke-dashoffset: var(--_o);
        }
      }
      .nm-node {
        all: unset;
        box-sizing: border-box;
        position: absolute;
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        color: ${tv("color-text")};
      }
      .nm-tool.sel {
        color: ${tv("color-on-selected")};
        background: ${tv("color-selected")};
      }
      .nm-labs {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 8px;
        max-width: 280px;
      }
      /* Štítky jako v UniFi: ve Stromu na čáře nad zařízením, jinak pod názvem. */
      .nm-tags {
        display: grid;
        gap: 4px;
        min-width: 0;
        max-width: 100%;
      }
      .tree:not(.list) .nm-tags {
        position: absolute;
        left: 0;
        right: 0;
        bottom: calc(100% + 8px);
        justify-items: center;
      }
      .nm-tags > span {
        display: flex;
        gap: 4px;
        min-width: 0;
        max-width: 100%;
      }
      .nm-node.left .nm-tags > span {
        justify-content: flex-end;
      }
      .nm-node.below .nm-tags > span {
        justify-content: center;
      }
      .nm-tag {
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        gap: 3px;
        min-width: 0;
        height: 18px;
        padding: 0 5px;
        border-radius: 5px;
        border: 1px solid var(--vi-net-tag, #8ab4ff);
        background: var(--vi-net-disc, #1d222c);
        color: var(--vi-net-tag-text, #cfe0ff);
        font-style: normal;
        font-size: ${tv("font-size-caption")};
        line-height: 1;
        --vi-icon-size: 12px;
      }
      .nm-tag vi-icon {
        flex: none;
      }
      .nm-tag b {
        font-weight: ${tv("font-weight-label")};
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        line-height: 16px;
      }
      .nm-edit {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: ${tv("space-gap-small")};
      }
      .nm-edit input {
        flex: 1;
        width: 0;
        min-width: 0;
        box-sizing: border-box;
        min-height: ${tv("size-touch")};
        padding: 0 10px;
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: ${tv("radius-preset")};
        background: ${tv("color-panel")};
        color: ${tv("color-text")};
        font: inherit;
        font-size: 16px;
      }
      .nm-acts {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 6px;
      }
      .nm-err {
        margin: 0;
        font-size: ${tv("font-size-small")};
        color: ${stateText("status-crit")};
      }
      .nm-dh .nm-tool {
        margin-left: auto;
        flex: none;
      }
      .nm-node.left {
        flex-direction: row-reverse;
        text-align: right;
      }
      .nm-node.below {
        flex-direction: column;
        gap: 6px;
        text-align: center;
      }
      .nm-ic {
        position: relative;
        flex: none;
        display: grid;
        place-items: center;
        width: var(--_s);
        height: var(--_s);
        --vi-icon-size: var(--_s);
      }
      .nm-ic img {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
      }
      .fan .nm-node .nm-ic {
        box-sizing: border-box;
        border-radius: 50%;
        border: 2px solid var(--_vc);
        background: var(--vi-net-disc, #1d222c);
        --vi-icon-size: calc(var(--_s) * 0.62);
      }
      .fan .nm-ic img {
        max-width: 66%;
        max-height: 66%;
      }
      .nm-tx {
        position: relative;
        z-index: 1;
        min-width: 0;
        max-width: 100%;
        display: grid;
      }
      .nm-node.right .nm-tx,
      .nm-node.left .nm-tx {
        flex: 1;
      }
      .nm-name,
      .nm-sub {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        line-height: 1.3;
      }
      .nm-name {
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
      }
      .nm-sub {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        font-variant-numeric: tabular-nums;
      }
      .tree .below .nm-name,
      .fan.list .below .nm-name {
        font-size: ${tv("font-size-small")};
      }
      /* Čára pod názvem prvku ve Vějíři nesmí rušit čtení. */
      .fan .nm-node.below .nm-tx {
        text-shadow: 0 0 3px var(--vi-net-disc, #1d222c), 0 0 6px var(--vi-net-disc, #1d222c);
      }
      .nm-sub:empty {
        display: none;
      }
      .dn,
      .up {
        display: inline-block;
      }
      /* Málo místa vedle ikony: ↓ a ↑ pod sebou místo zkrácení. */
      .fan .nm-node.left:not(.client) .nm-sub,
      .fan.list .nm-node.below .nm-sub,
      .nm-tile .nm-sub {
        white-space: normal;
      }
      .dn {
        color: ${stateText("color-cool")};
      }
      .up {
        color: ${stateText("net-up", "#d9a6ff")};
      }
      .sig.good {
        color: ${stateText("status-ok")};
      }
      .sig.fair {
        color: ${stateText("status-warn")};
      }
      .sig.poor,
      .nm-sub .bad {
        color: ${stateText("status-crit")};
      }
      .nm-node.off .nm-ic {
        opacity: 0.45;
      }
      .nm-node.off .nm-name {
        color: ${tv("color-text-muted")};
      }
      .nm-node.outage .nm-name,
      .nm-node.cut .nm-name {
        color: ${stateText("status-crit")};
      }
      .fan .nm-node.outage .nm-ic,
      .fan .nm-node.cut .nm-ic {
        border-color: ${tv("status-crit")};
      }
      .tree .nm-node.outage .nm-ic::before {
        content: "";
        position: absolute;
        inset: -5px;
        border-radius: 14px;
        border: 2px solid ${tv("status-crit")};
      }
      .nm-node.dim {
        opacity: 0.22;
      }
      @media (hover: hover) {
        .nm-node:hover .nm-name {
          color: ${stateText("color-cool")};
        }
      }
      .nm-node:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: 2px;
        border-radius: ${tv("radius-preset")};
      }
      .nm-node.sel .nm-ic {
        z-index: 0;
      }
      .nm-node.sel .nm-ic::after {
        content: "";
        position: absolute;
        z-index: -1;
        inset: -6px;
        border-radius: 50%;
        background: var(--vi-net-select, #2f74e0);
        box-shadow: 0 0 0 7px color-mix(in srgb, var(--vi-net-select, #2f74e0) 45%, transparent);
      }
      .list .nm-node.sel .nm-ic::after {
        inset: -4px;
        box-shadow: 0 0 0 4px color-mix(in srgb, var(--vi-net-select, #2f74e0) 45%, transparent);
      }
      .nm-tog {
        all: unset;
        position: absolute;
        width: 36px;
        height: 36px;
        margin: -18px 0 0 -18px;
        display: grid;
        place-items: center;
        cursor: pointer;
      }
      .list .nm-tog {
        width: 44px;
        height: 44px;
        margin: -22px 0 0 -22px;
      }
      /* Vedle vysílače je místo jen na užší plochu, ať nebere dotyk jemu ani zařízením. */
      .fan.list .nm-tog {
        width: 26px;
        margin-left: -13px;
      }
      .nm-tog i {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: var(--vi-net-toggle, #7be8ff);
        color: var(--vi-net-on-toggle, #0c2530);
        font-style: normal;
        font-size: 17px;
        font-weight: 700;
        line-height: 1;
      }
      .nm-infra {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
        gap: ${tv("space-gap-small")};
        margin-top: ${tv("space-section")};
      }
      .nm-node.nm-tile {
        position: relative;
        min-width: 0;
        min-height: 52px;
        padding: 6px 10px;
        border-radius: ${tv("radius-tile")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        background: ${tv("color-panel")};
      }
      .nm-node.nm-tile.outage,
      .nm-node.nm-tile.cut {
        border-color: ${tv("status-crit")};
      }
      .nm-det {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: ${tv("space-gap-small")};
        padding: 8px 10px;
        box-sizing: border-box;
        width: 290px;
        max-width: 100%;
        color: ${tv("color-text")};
      }
      /* Šířka, ne nejmenší šířka: s posuvníkem se obsah zúží místo vodorovného posunu. */
      .nm-det.wide {
        width: 340px;
      }
      .sheet .nm-det {
        width: auto;
      }
      /* Dlouhé věty a řada tlačítek okno neroztahují, zalomí se do jeho šířky. */
      .nm-det .nm-note,
      .nm-det .nm-ask,
      .nm-det .nm-err,
      .nm-det .nm-acts {
        width: 0;
        min-width: 100%;
      }
      .nm-dh {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: ${tv("font-size-body")};
        --_s: 36px;
      }
      .nm-det dl {
        margin: 0;
        display: grid;
        font-size: ${tv("font-size-small")};
      }
      .nm-det dl div {
        display: flex;
        justify-content: space-between;
        gap: 18px;
        padding: 6px 0;
        border-top: ${tv("border-width")} solid ${tv("color-panel-border")};
      }
      .nm-det dt {
        color: ${tv("color-text-muted")};
      }
      .nm-det dd {
        margin: 0;
        text-align: right;
        font-weight: ${tv("font-weight-label")};
        overflow-wrap: anywhere;
      }
      .nm-det dd small {
        display: block;
        font-weight: 400;
        color: ${tv("color-text-muted")};
      }
      .nm-sec {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 6px;
        padding-top: ${tv("space-gap-small")};
        border-top: ${tv("border-width")} solid ${tv("color-panel-border")};
      }
      .nm-h {
        font-size: ${tv("font-size-small")};
        font-weight: ${tv("font-weight-label")};
        color: ${tv("color-text-muted")};
      }
      .nm-note,
      .nm-ask {
        margin: 0;
        font-size: ${tv("font-size-small")};
        line-height: 1.4;
      }
      .nm-note {
        color: ${tv("color-text-muted")};
      }
      .nm-net,
      .nm-row {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        min-height: ${tv("size-touch")};
        padding: 5px 10px;
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: ${tv("radius-preset")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
        font-size: ${tv("font-size-small")};
        text-align: left;
        cursor: pointer;
        --vi-icon-size: 18px;
        --_s: 28px;
      }
      /* Rozbalené: řádek a jeho obsah v jednom rámečku, ať je vidět, že patří k sobě (koment O387). */
      .nm-fold {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        min-width: 0;
      }
      .nm-fold.open {
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: ${tv("radius-preset")};
        background: ${tv("color-panel")};
        overflow: hidden;
      }
      .nm-fold.open > .nm-net {
        border-color: transparent;
        border-radius: 0;
      }
      .nm-in {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 8px;
        padding: 10px;
      }
      .nm-net:disabled {
        cursor: default;
      }
      .nm-net:disabled > * {
        opacity: 0.75;
      }
      .nm-net b,
      .nm-row b {
        font-weight: ${tv("font-weight-label")};
      }
      .nm-end {
        margin-left: auto;
      }
      .nm-rt {
        flex: 1;
        min-width: 0;
        display: grid;
        gap: 2px;
      }
      .nm-rt b,
      .nm-rt small {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .nm-rt small {
        color: ${tv("color-text-muted")};
      }
      .nm-chev {
        transition: transform ${tv("motion-fast")} ${tv("motion-ease")};
      }
      [aria-expanded="true"] > .nm-chev {
        transform: rotate(180deg);
      }
      .nm-det .nm-cl {
        padding: 0 10px;
      }
      .nm-det .nm-cl div:first-child {
        border-top: 0;
      }
      .nm-port {
        display: grid;
        gap: 2px;
        font-size: ${tv("font-size-small")};
      }
      .nm-graph {
        height: 48px;
        display: flex;
      }
      .nm-acts.start {
        justify-content: flex-start;
      }
      .nm-find {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 6px;
        width: min(300px, calc(100vw - 48px));
        padding: 6px;
        color: ${tv("color-text")};
      }
      .nm-find input {
        box-sizing: border-box;
        width: 100%;
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: ${tv("radius-preset")};
        background: ${tv("color-panel")};
        color: inherit;
        font: inherit;
        font-size: 16px;
      }
      .nm-top {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 6px;
        margin-top: ${tv("space-section")};
      }
      .nm-rl {
        display: flex;
        justify-content: space-between;
        gap: 10px;
      }
      .nm-rate {
        flex: none;
      }
      .nm-meter {
        height: 4px;
        border-radius: 2px;
        background: ${tv("color-panel-border")};
        overflow: hidden;
      }
      .nm-meter i {
        display: block;
        height: 100%;
        border-radius: inherit;
        background: var(--vi-net-down, #7fdcff);
      }
      .nm-net:focus-visible,
      .nm-row:focus-visible,
      .nm-find input:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: ${tv("focus-offset")};
      }
      .nm-more {
        box-sizing: border-box;
        min-height: ${tv("size-touch")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: ${tv("radius-preset")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
        font-size: ${tv("font-size-small")};
        cursor: pointer;
      }
    `,
  ];
}
