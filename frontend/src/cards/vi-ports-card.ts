// Karta Port Manager (vi-ports-card, zadání a průzkum docs/vyzkum/port-manager.md): schéma portů switche se zařízeními,
// filtry a tabulka portů. Zdroj dat, názvy, okno podrobností, ovládání, graf, historii a celou obrazovku dědí z Mapy sítě;
// schéma kreslí sdílený díl parts/net-ports.ts, výpočty core/net-ports.ts.
// Části pro vlastní CSS: filters, ports, port, table, details, replay.
import { css, html, nothing, type TemplateResult } from "lit";
import { NET_LINE, ViNetworkCard, type NetworkCardConfig } from "./vi-network-card";
import { autoColumns, withWidth } from "../core/card-base";
import { bitsOf, netRates, type NetNode, type NetRate, type NetTree } from "../core/net-map";
import { kindIcon } from "../core/net-kind";
import { actionsOf, feedActionsOf, portActionsOf } from "../core/net-control";
import { bytesText, onPort, portDevices, portEntities, portKey, portMatches, portsOf, portWarn, type PortFilter, type PortKey, type PortSort, type PortView } from "../core/net-ports";
import { renderPorts } from "../parts/net-ports";
import { press } from "../parts/press";
import type { StatusChip } from "../parts/status-chips";
import { stateText, tv } from "../tokens/tokens";

export const PORTS_CARD_TYPE = "vi-ports-card";
export const PORTS_CARD_EDITOR = "vi-ports-card-editor";

/** Sloupce tabulky ve výchozím pořadí; port a zařízení jsou vždy. */
export const PORT_COLUMNS = ["speed", "poe", "vlan", "ip", "mac", "traffic", "total", "stp", "label"] as const;
export type PortColumn = (typeof PORT_COLUMNS)[number];
export const DEFAULT_COLUMNS: PortColumn[] = ["speed", "poe", "vlan", "ip", "mac", "traffic", "total"];
export const portColumns = (v: unknown): PortColumn[] => (Array.isArray(v) ? PORT_COLUMNS.filter((c) => v.includes(c)) : DEFAULT_COLUMNS);

export interface PortsCardConfig extends NetworkCardConfig {
  /** Adresa MAC switche nebo routeru (výchozí ten s nejvíc obsazenými porty). */
  device?: string;
  /** Tlačítka k přepnutí na jiný switch (výchozí ano, když jich je víc). */
  device_buttons?: boolean;
  /** Obrázky a názvy zařízení u portů (výchozí ano, jen na širší kartě). */
  port_devices?: boolean;
  /** Barva portu podle rychlosti (výchozí), nebo podle sítě; tlačítko na kartě ji mění jen v tomto prohlížeči. */
  port_colors?: "speed" | "vlan";
  /** Varování u pomalé linky vysílače, switche a internetu (výchozí ano). */
  warnings?: boolean;
  table?: { show?: boolean; ports?: "used" | "all"; columns?: PortColumn[] };
}

interface Row {
  p: PortView;
  r?: NetRate;
  w?: number;
  vlan?: number;
}

/** Sloupec: nejmenší šířka, podíl volného místa a v jakém pořadí na užší kartě mizí. */
const COL: Record<PortColumn, { min: number; fr: number; drop: number }> = {
  speed: { min: 76, fr: 1, drop: 8 }, poe: { min: 64, fr: 0.8, drop: 7 }, vlan: { min: 84, fr: 1, drop: 6 }, ip: { min: 112, fr: 1.2, drop: 4 }, mac: { min: 138, fr: 1.4, drop: 0 },
  traffic: { min: 168, fr: 1.6, drop: 9 }, total: { min: 150, fr: 1.5, drop: 3 }, stp: { min: 90, fr: 1, drop: 1 }, label: { min: 90, fr: 1, drop: 2 },
};
const BASE_W = 58 + 170;
/** Šířka obsahu, od které jsou zařízení u portů a tabulka se sloupci; všech 48 portů ve dvou řadách. */
const RICH = 560;
const ONE_LINE = 1240;
/** Od této šířky se vedle 48 portů vejdou i SFP. */
const SFP_ASIDE = 1500;

export class ViPortsCard extends ViNetworkCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(PORTS_CARD_EDITOR);
  }

  private get pc(): PortsCardConfig {
    return (this.config ?? {}) as PortsCardConfig;
  }

  protected memKey(): string {
    return `vi-ports|${this.pc.device ?? ""}`;
  }

  protected fullScrolls(): boolean {
    return true;
  }

  private mem<T>(k: string, ok: (v: unknown) => v is T): T | undefined {
    const v = this.memory().extra?.[k];
    return ok(v) ? v : undefined;
  }

  private store(patch: Record<string, unknown>): void {
    this.keep({ extra: { ...this.memory().extra, ...patch } });
  }

  // ---------- který switch a jeho porty ----------

  private device(t: NetTree): NetNode | undefined {
    const l = portDevices(t);
    const own = String(this.pc.device ?? "").toLowerCase();
    const id = (this.pc.device_buttons === false ? undefined : this.mem("dev", (v): v is string => typeof v === "string")) || own;
    return l.find((n) => n.id === id) ?? l.find((n) => n.id === own) ?? (own ? undefined : l[0]);
  }

  private ents(sw: NetNode, port: number): Partial<Record<PortKey, string>> | undefined {
    return portEntities(this.hass, sw, () => this.requestUpdate()).get(portKey(sw.id, port));
  }

  private rateOf(sw: NetNode, p: PortView, rates: Map<string, NetRate>): NetRate | undefined {
    if (this.pc.traffic === false) return undefined;
    const e = this.ents(sw, p.port);
    // Port vysílá (TX) směrem k zařízení, to je jeho stahování; u portu k internetu je to obráceně.
    const flip = p.uplink !== (this.pc.swap_traffic === true);
    const tx = bitsOf(this.hass, e?.tx) ?? (this.replay.at === undefined ? p.downBits : undefined);
    const rx = bitsOf(this.hass, e?.rx) ?? (this.replay.at === undefined ? p.upBits : undefined);
    if (tx !== undefined || rx !== undefined) return flip ? { down: rx, up: tx } : { down: tx, up: rx };
    return rates.get(p.uplink ? sw.id : (p.node?.id ?? ""));
  }

  private watts(sw: NetNode, p: PortView): number | undefined {
    const id = this.ents(sw, p.port)?.watts;
    const s = id ? this.hass?.states?.[id]?.state : undefined;
    const v = s === undefined || s === "" ? NaN : Number(s);
    return (Number.isFinite(v) ? v : p.poe) || undefined;
  }

  private vlanOf(p: PortView): number | undefined {
    return p.vlan ?? (p.uplink ? undefined : p.node?.vlan);
  }

  private vlanName(id: number | undefined): string | undefined {
    return id === undefined ? undefined : (this.map?.vlans.find((v) => v.id === id)?.name ?? `VLAN ${id}`);
  }

  private warnOf(p: PortView) {
    return this.pc.warnings === false ? undefined : portWarn(p);
  }

  private rowsOf(sw: NetNode, ports: PortView[], rates: Map<string, NetRate>): Row[] {
    return ports.map((p) => ({ p, r: this.rateOf(sw, p, rates), w: this.watts(sw, p), vlan: this.vlanOf(p) }));
  }

  protected liveIds(): string[] {
    const t = this.tree();
    const sw = t && this.device(t);
    if (!t || !sw) return [];
    const nodes = [sw, ...(t.kids.get(sw.id) ?? []).filter((n) => !n.wireless)];
    const traffic = this.pc.traffic !== false;
    const ents = [...portEntities(this.hass, sw, () => this.requestUpdate()).values()].flatMap((e) => [e.watts, ...(traffic ? [e.rx, e.tx] : [])]);
    return [...new Set([...nodes.flatMap((n) => [n.statusEntity, ...(traffic ? [n.down, n.up] : [])]), ...ents].filter((x): x is string => !!x))];
  }

  protected watchedEntities() {
    const t = this.sel ? this.tree() : undefined;
    const sw = t && this.device(t);
    const m = /^port:(\d+)$/.exec(this.sel ?? "");
    if (!t || !sw || !m) return super.watchedEntities();
    return [...super.watchedEntities(), ...Object.values(this.ents(sw, Number(m[1])) ?? {}), ...onPort(t, sw, Number(m[1])).flatMap((n) => n.related ?? [])];
  }

  // ---------- záhlaví ----------

  protected cardTitle(): string {
    const t = this.tree();
    return this.pc.name || (t && this.device(t)?.name) || this.t("ports.title");
  }

  protected headerIcon(icon: string): string {
    const t = this.tree();
    return this.pc.icon ? icon : kindIcon((t && this.device(t)?.kind) || "switch");
  }

  private watt(v: number): string {
    return `${v.toLocaleString(this.hass?.language, { maximumFractionDigits: 1 })} W`;
  }

  protected summary(): string {
    const t = this.tree();
    if (!t) return super.summary();
    const sw = this.device(t);
    if (!sw) return this.t("ports.none_short");
    if (this.isOff(sw)) return this.t("net.outage", { name: sw.name });
    const ports = portsOf(t, sw);
    const w = ports.reduce((a, p) => a + (this.watts(sw, p) ?? 0), 0);
    const used = this.t("net.ports_used", { n: String(ports.filter((p) => p.link !== "off").length), all: String(ports.length) });
    return [used, w ? `PoE ${sw.poeMax ? this.t("ports.of", { n: this.watt(w), all: this.watt(sw.poeMax) }) : this.watt(w)}` : ""].filter(Boolean).join(" · ");
  }

  protected minimalValue(): string | undefined {
    const t = this.tree();
    const sw = t && this.device(t);
    if (!t || !sw) return "–";
    const ports = portsOf(t, sw);
    return `${ports.filter((p) => p.link !== "off").length}/${ports.length}`;
  }

  protected extraChips(): StatusChip[] {
    const t = this.tree();
    const sw = t && this.device(t);
    const id = this.feed?.key;
    const own = super.extraChips();
    if (!t || !sw || !id) return own;
    const bad = portsOf(t, sw).filter((p) => this.warnOf(p));
    return [...bad.slice(0, 3).map((p): StatusChip => ({ kind: "custom", entity: id, state: String(this.hass?.states?.[id]?.state ?? ""), name: `${this.t("net.d_port")} ${p.port}: ${this.t(`ports.warn_${this.warnOf(p)}`)}`, icon: "mdi:alert-outline", color: "var(--vi-status-warn, #ffb84d)", show: "always" })), ...own];
  }

  getCardSize(): number {
    return this.isMap() ? 10 : this.pc.layout === "compact" ? 4 : 1;
  }

  getGridOptions() {
    if (this.pc.layout !== "compact") return super.getGridOptions();
    return withWidth(this.pc.width, { columns: autoColumns(420, "full"), min_columns: 6, rows: "auto" }, "full");
  }

  // ---------- obsah ----------

  protected renderMap(): TemplateResult | typeof nothing {
    if (this.pc.layout === "minimal") return nothing;
    const t = this.tree();
    const say = (k: string) => html`<div class="nm-empty" role="status">${this.t(k)}</div>`;
    if (!t) return say(!this.feed ? "net.none" : this.failed ? "net.failed" : "net.loading");
    const sw = this.device(t);
    if (!sw) return say("ports.none");
    if (!this.w) return html`<div class="pm-stage"></div>`;
    const small = this.pc.layout === "compact";
    const rates = this.pc.traffic === false ? new Map<string, NetRate>() : netRates(this.hass, t, this.pc.swap_traffic === true, this.replay.at === undefined);
    const ports = portsOf(t, sw);
    const rows = this.rowsOf(sw, ports, rates);
    const f = this.pick(rows);
    const rich = !small && this.pc.port_devices !== false && this.w >= RICH;
    const main = ports.filter((p) => !p.sfp).length;
    const wide = this.w >= ONE_LINE && main > 24;
    const byVlan = this.byVlan(rows);
    const vlans = byVlan ? [...new Set(rows.filter((x) => x.p.link !== "off").map((x) => x.vlan))].sort((a, b) => (a ?? Infinity) - (b ?? Infinity)) : [];
    return html`${small ? nothing : this.renderPortBar(t, sw, rows, f)}
      <div class="pm-stage" part="stage">
        ${renderPorts({
          ports,
          selected: Number(/^port:(\d+)$/.exec(this.sel ?? "")?.[1]) || undefined,
          t: (k, v) => this.t(k, v),
          onSelect: (port) => this.openPort(port),
          cols: wide ? 24 : this.w >= 330 ? 12 : 8,
          aside: rich && ((wide && this.w >= SFP_ASIDE) || (main > 0 && main <= 10)),
          face: rich ? (p) => this.faceOf(sw, p) : undefined,
          color: byVlan ? (p) => this.colorOf(this.vlanOf(p)) : undefined,
          keys: byVlan ? vlans.map((v) => ({ color: this.colorOf(v), label: this.vlanName(v) ?? this.t("ports.no_vlan") })) : undefined,
          dim: (p) => (f.on && !f.ok.has(p.port)) || (this.replay.at !== undefined && !!p.node && !!this.isOff(p.node)),
          warn: this.pc.warnings !== false,
        })}
      </div>
      ${small || this.pc.table?.show === false ? nothing : this.renderTable(rows.filter((x) => f.table.has(x.p.port)))}
      ${this.renderDetails(t, rates)}`;
  }

  private faceOf(sw: NetNode, p: PortView): { icon: TemplateResult; name: string; sub?: string } | undefined {
    if (!p.node || p.link === "off") return undefined;
    const w = this.watts(sw, p);
    return { icon: this.face(p.node), name: p.more ? `${p.node.name} +${p.more}` : p.node.name, sub: w ? this.watt(w) : undefined };
  }

  private colorOf(vlan: number | undefined): string {
    return vlan === undefined ? NET_LINE : this.vlanColor(vlan);
  }

  private byVlan(rows: Row[]): boolean {
    const v = this.mem("colors", (x): x is string => x === "vlan" || x === "speed") ?? this.pc.port_colors;
    return v === "vlan" && rows.some((r) => r.vlan !== undefined);
  }

  private openPort(port: number, row = false): void {
    const root = this.shadowRoot;
    this.select(`port:${port}`, root?.querySelector<HTMLElement>(row ? `.pm-row[data-port="${port}"]` : `[part="port"][data-port="${port}"]`));
  }

  // ---------- filtry ----------

  private status(): PortFilter {
    if (this.pc.filters === false) return this.pc.table?.ports === "all" ? "all" : "used";
    return this.mem("status", (v): v is PortFilter => ["used", "all", "free", "warn"].includes(v as string)) ?? (this.pc.table?.ports === "all" ? "all" : "used");
  }

  /** Které porty svítí ve schématu a které jsou v tabulce. */
  private pick(rows: Row[]): { on: boolean; ok: Set<number>; table: Set<number>; status: PortFilter; vlans: number[] } {
    let status = this.status();
    if (status === "warn" && !rows.some((x) => this.warnOf(x.p))) status = "used";
    const vlans = this.pc.filters === false ? [] : (this.memory().vlans ?? []).filter((v) => rows.some((x) => x.vlan === v && x.p.link !== "off"));
    const l = rows.filter((x) => portMatches(x.p, status) && (!vlans.length || (x.vlan !== undefined && vlans.includes(x.vlan)))).map((x) => x.p.port);
    const set = new Set(l);
    return { on: status === "free" || status === "warn" || vlans.length > 0, ok: set, table: set, status, vlans };
  }

  private renderPortBar(t: NetTree, sw: NetNode, rows: Row[], f: ReturnType<ViPortsCard["pick"]>): TemplateResult {
    const chip = (label: string, n: number | undefined, on: boolean, tap: () => void, color?: string) =>
      html`<button type="button" class="nm-chip ${on ? "sel" : ""}" aria-pressed=${on ? "true" : "false"} style=${color ? `--_vc:${color}` : ""} @click=${tap}>${color ? html`<i></i>` : nothing}<span>${label}</span>${n === undefined ? nothing : html`<b>${n}</b>`}</button>`;
    const devs = this.pc.device_buttons === false ? [] : portDevices(t);
    const status: [PortFilter, string][] = [["used", "ports.f_used"], ["free", "ports.f_free"], ["warn", "ports.f_warn"], ["all", "net.all"]];
    const used = rows.filter((x) => x.p.link !== "off");
    const vl = (this.map?.vlans ?? []).map((v) => ({ ...v, n: used.filter((x) => x.vlan === v.id).length })).filter((v) => v.n);
    const byVlan = this.byVlan(rows);
    const tool = (icon: string, key: string, tap: () => void, on?: boolean) =>
      html`<button type="button" class="nm-tool ${on ? "sel" : ""}" aria-pressed=${on === undefined ? nothing : on ? "true" : "false"} aria-label=${this.t(key)} title=${this.t(key)} data-id=${key} @click=${tap}><vi-icon .icon=${icon} still></vi-icon></button>`;
    return html`${devs.length > 1
        ? html`<div class="nm-filters pm-devs" role="group" aria-label=${this.t("ports.device")}>${devs.map((n) => chip(n.name, undefined, n.id === sw.id, () => this.store({ dev: n.id })))}</div>`
        : nothing}
      <div class="nm-bar" part="filters">
        ${this.pc.filters === false
          ? nothing
          : html`<div class="nm-filters" role="group" aria-label=${this.t("ports.filters")}>
              ${status.map(([k, label]) => {
                const n = rows.filter((x) => (k === "warn" ? !!this.warnOf(x.p) : portMatches(x.p, k))).length;
                return k === "warn" && !n ? nothing : chip(this.t(label), n, f.status === k, () => this.store({ status: k }));
              })}
              ${vl.length > 1 ? vl.map((v) => chip(v.name, v.n, f.vlans.includes(v.id), () => this.keep({ vlans: f.vlans.includes(v.id) ? f.vlans.filter((x) => x !== v.id) : [...f.vlans, v.id] }), this.vlanColor(v.id))) : nothing}
            </div>`}
        <div class="nm-tools">
          ${vl.length > 1 ? tool("mdi:palette-outline", "ports.by_vlan", () => this.store({ colors: byVlan ? "speed" : "vlan" }), byVlan) : nothing}
          ${tool("mdi:information-outline", "ports.about", () => this.select(sw.id, this.shadowRoot?.querySelector<HTMLElement>('[data-id="ports.about"]')))}
          ${this.pc.full_view || this.pc.elements?.fullscreen === false ? nothing : tool("mdi:fullscreen", "net.full", () => this.openFull())}
        </div>
      </div>`;
  }

  // ---------- tabulka ----------

  private cell(c: PortColumn, x: Row): unknown {
    const { p, r, w } = x;
    const lang = this.hass?.language;
    switch (c) {
      case "speed":
        return p.link === "off" ? "" : p.speed ? this.linkSpeed(p.speed) : "";
      case "poe":
        return w ? this.watt(w) : "";
      case "vlan":
        return x.vlan === undefined ? "" : html`<i class="pm-dot" style="--_vc:${this.vlanColor(x.vlan)}"></i>${this.vlanName(x.vlan)}`;
      case "ip":
        return p.node?.ip ?? "";
      case "mac":
        return p.node?.id.includes(":") ? p.node.id : "";
      case "traffic":
        return r ? this.rateLine(r) : "";
      case "total":
        return this.total(p, lang) ?? "";
      case "stp":
        return p.stp ? this.stp(p.stp) : "";
      case "label":
        return p.name ?? "";
    }
  }

  private total(p: PortView, lang?: string): TemplateResult | undefined {
    if (p.downTotal === undefined && p.upTotal === undefined) return undefined;
    const [d, u] = p.uplink !== (this.pc.swap_traffic === true) ? [p.upTotal, p.downTotal] : [p.downTotal, p.upTotal];
    return html`${d === undefined ? nothing : html`<span class="dn">↓ ${bytesText(d, lang)}</span>`} ${u === undefined ? nothing : html`<span class="up">↑ ${bytesText(u, lang)}</span>`}`;
  }

  /** Stav STP slovy; neznámý jak ho poslal switch. */
  private stp(v: string): string {
    return ["forwarding", "blocking", "discarding", "learning", "listening", "disabled"].includes(v) ? this.t(`ports.stp_${v === "discarding" ? "blocking" : v === "listening" ? "learning" : v}`) : v;
  }

  private sorted(l: Row[], s: { by: PortSort; desc: boolean }): Row[] {
    const val = (x: Row): string | number | undefined => {
      switch (s.by) {
        case "device": return x.p.node?.name;
        case "speed": return x.p.link === "off" ? undefined : x.p.speed;
        case "poe": return x.w;
        case "vlan": return this.vlanName(x.vlan);
        case "ip": return x.p.node?.ip;
        case "mac": return x.p.node?.id;
        case "traffic": return x.r ? (x.r.down ?? 0) + (x.r.up ?? 0) : undefined;
        case "total": return x.p.downTotal === undefined && x.p.upTotal === undefined ? undefined : (x.p.downTotal ?? 0) + (x.p.upTotal ?? 0);
        default: return x.p.port;
      }
    };
    const dir = s.desc ? -1 : 1;
    return [...l].sort((a, b) => {
      const [x, y] = [val(a), val(b)];
      // Prázdné hodnoty vždy dole.
      if (x === undefined || y === undefined) return x === y ? a.p.port - b.p.port : x === undefined ? 1 : -1;
      const d = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), this.hass?.language, { numeric: true });
      return d * dir || a.p.port - b.p.port;
    });
  }

  private renderTable(rows: Row[]): TemplateResult {
    const saved = this.mem("sort", (v): v is string => typeof v === "string") ?? "port";
    const sort = { by: saved.replace(/^-/, "") as PortSort, desc: saved.startsWith("-") };
    const l = this.sorted(rows, sort);
    if (!l.length) return html`<p class="nm-note pm-none" role="status">${this.t("ports.empty")}</p>`;
    const list = this.w < RICH;
    // Prázdné sloupce se neukazují; na užší kartě mizí nejdřív ty nejméně důležité.
    let cols = portColumns(this.pc.table?.columns).filter((c) => (c !== "traffic" || this.pc.traffic !== false) && l.some((x) => this.cell(c, x) !== ""));
    while (!list && cols.length && BASE_W + cols.reduce((a, c) => a + COL[c].min + 12, 0) > this.w) {
      const out = cols.reduce((a, c) => (COL[c].drop < COL[a].drop ? c : a));
      cols = cols.filter((c) => c !== out);
    }
    const grid = `grid-template-columns:58px minmax(150px,2fr) ${cols.map((c) => `minmax(${COL[c].min}px,${COL[c].fr}fr)`).join(" ")}`;
    const head = (by: PortSort | undefined, label: string) => {
      if (!by) return html`<span>${label}</span>`;
      const on = sort.by === by;
      return html`<button type="button" class=${on ? "on" : ""} aria-label=${this.t("ports.sort", { name: label })} @click=${() => this.store({ sort: on && !sort.desc ? `-${by}` : by })}>${label}${on ? html`<span aria-hidden="true">${sort.desc ? "↓" : "↑"}</span>` : nothing}</button>`;
    };
    return html`<div class="pm-table ${list ? "list" : ""}" part="table" role="group" aria-label=${this.t("net.ports")}>
      ${list ? nothing : html`<div class="pm-head" style=${grid}>${head("port", this.t("net.d_port"))}${head("device", this.t("ports.c_device"))}${cols.map((c) => head(c === "stp" || c === "label" ? undefined : c, this.t(`ports.c_${c}`)))}</div>`}
      ${l.map((x) => {
        const { p } = x;
        const name = this.portName(p);
        const h = press(() => this.openPort(p.port, true), p.node?.entity ? () => this.moreInfoOf(p.node!.entity) : undefined);
        const bad = this.warnOf(p);
        const no = html`<span class="pm-no"><i class="np ${p.link} ${p.disabled ? "disabled" : ""}">${p.port}</i></span>`;
        const dev = html`<span class="pm-dev">${p.node && p.link !== "off" ? html`<span class="nm-ic">${this.face(p.node)}</span>` : nothing}<span class="nm-rt"><b class=${p.link === "off" ? "free" : ""}>${name}</b>${bad ? html`<small class="pm-bad">${this.t(`ports.warn_${bad}`)}</small>` : list ? html`<small>${[cols.includes("speed") && this.cell("speed", x), cols.includes("poe") && x.w && this.watt(x.w), cols.includes("vlan") && this.vlanName(x.vlan)].filter(Boolean).join(" · ")}</small>` : nothing}</span></span>`;
        return html`<button type="button" class="pm-row" data-port=${p.port} style=${list ? "" : grid} @pointerdown=${h.down} @pointermove=${h.move} @pointerup=${h.up} @pointercancel=${h.up} @click=${h.click} @contextmenu=${h.contextmenu} @keydown=${h.keydown}>
          ${no}${dev}${list ? (cols.includes("traffic") && x.r ? html`<span class="pm-rate">${this.rateLine(x.r)}</span>` : nothing) : cols.map((c) => html`<span class="pm-c">${this.cell(c, x) || "–"}</span>`)}
        </button>`;
      })}
    </div>`;
  }

  private portName(p: PortView): string {
    if (p.link === "off") return this.t(p.disabled ? "ports.disabled" : "net.port_free");
    if (p.uplink && !p.node) return this.t("net.internet");
    return p.node ? `${p.node.name}${p.more ? ` +${p.more}` : ""}` : this.t("net.port_used");
  }

  // ---------- podrobnosti portu ----------

  /** Schéma je přímo na kartě, v podrobnostech switche by bylo podruhé. */
  protected renderPortMap(): typeof nothing {
    return nothing;
  }

  protected detailsOf(id: string, t: NetTree, rates: Map<string, NetRate>): { label: string; body: TemplateResult } | undefined {
    const m = /^port:(\d+)$/.exec(id);
    if (!m) return super.detailsOf(id, t, rates);
    const sw = this.device(t);
    const p = sw && portsOf(t, sw).find((x) => x.port === Number(m[1]));
    if (!sw || !p) return undefined;
    const [x] = this.rowsOf(sw, [p], rates);
    const e = this.ents(sw, p.port);
    const n = p.uplink || p.link === "off" ? undefined : p.node;
    const title = `${this.t("net.d_port")} ${p.port}`;
    const poeOn = e?.poe ? this.hass?.states?.[e.poe]?.state === "on" : p.poeOn;
    const bad = this.warnOf(p);
    const others = onPort(t, sw, p.port).slice(1);
    const own = p.name && !/^port \d+$/i.test(p.name) ? p.name : undefined;
    const rows: [string, unknown][] = [
      ["net.d_port", n ? html`${p.port}${own ? ` · ${own}` : ""}` : own],
      ["net.d_state", bad ? html`<span class="pm-bad">${this.t(`ports.warn_${bad}`)}</span>` : n ? this.t(this.isOff(n) ? "net.offline" : "net.online") : p.uplink ? this.t(p.node && this.isOff(p.node) ? "net.offline" : "net.online") : this.portName(p)],
      ["ports.d_to", p.uplink ? `${p.node?.name ?? this.t("net.internet")} (${this.t("net.port_uplink")})` : undefined],
      ["ports.d_more", others.length ? others.map((k) => k.name).join(", ") : undefined],
      ["net.d_traffic", x.r && p.link !== "off" ? this.rateLine(x.r) : undefined],
      ["ports.c_total", this.total(p, this.hass?.language)],
      ["net.d_speed", this.cell("speed", x)],
      ["net.d_poe", x.w ? this.watt(x.w) : p.uplink || (!e?.poe && !p.poeCap) ? undefined : this.t(poeOn ? "ports.poe_on" : "ports.poe_off")],
      ["net.d_vlan", this.vlanName(x.vlan)],
      ["net.d_ip", n?.ip],
      ["net.d_mac", n?.id.includes(":") ? n.id : undefined],
      ["net.d_model", n?.model],
      ["ports.c_stp", p.stp ? this.stp(p.stp) : undefined],
    ];
    // Port vysílače se ovládá na switchi, ze kterého je napájený.
    const feed = p.uplink && sw.role === "ap" ? t.byId.get(sw.parent ?? "") : undefined;
    const acts = this.canControl() ? [...(feed ? feedActionsOf(this.hass, t, sw, portEntities(this.hass, feed, () => this.requestUpdate()), this.pc.controls) : portActionsOf(this.hass, p, e, this.pc.controls, sw.role === "gateway")), ...(n ? actionsOf(this.hass, t, n, { ...this.pc.controls, wifi: false }) : [])] : [];
    return {
      label: n ? n.name : title,
      body: html`<div class="nm-det" part="details">
        ${n ? this.renderName(n) : html`<div class="nm-dh"><span class="nm-ic"><vi-icon icon="mdi:ethernet" still></vi-icon></span><b>${title}</b></div>`}
        <dl>${rows.filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => html`<div><dt>${this.t(k)}</dt><dd>${v}</dd></div>`)}</dl>
        ${n ? this.renderGraph({ ...n, down: e?.tx ?? n.down, up: e?.rx ?? n.up }) : nothing}
        ${this.canControl() ? this.renderActionList(acts, "port") : nothing}
        ${this.moreButton(n)}
      </div>`,
    };
  }

  static styles = [
    ...ViNetworkCard.styles,
    css`
      .pm-stage {
        margin-top: ${tv("space-section")};
        min-width: 0;
      }
      .pm-devs {
        margin-top: ${tv("space-section")};
      }
      .pm-devs + .nm-bar {
        margin-top: ${tv("space-gap-small")};
      }
      .nm-tool.sel {
        background: ${tv("color-selected")};
        color: ${tv("color-on-selected")};
      }
      .pm-none {
        margin-top: ${tv("space-section")};
      }
      .pm-table {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        margin-top: ${tv("space-section")};
        padding: 4px 0;
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
        font-size: ${tv("font-size-small")};
        overflow: hidden;
      }
      .pm-head,
      .pm-row {
        box-sizing: border-box;
        display: grid;
        align-items: center;
        gap: 0 12px;
        width: 100%;
        padding: 0 ${tv("space-panel")};
      }
      .pm-head {
        color: ${tv("color-text-muted")};
      }
      .pm-head button {
        all: unset;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: 4px;
        min-height: ${tv("size-touch")};
        cursor: pointer;
      }
      .pm-head .on {
        color: ${tv("color-text")};
        font-weight: ${tv("font-weight-label")};
      }
      .pm-row {
        min-height: ${tv("size-touch")};
        border: 0;
        border-top: ${tv("border-width")} solid ${tv("color-panel-border")};
        background: none;
        color: ${tv("color-text")};
        font: inherit;
        text-align: left;
        cursor: pointer;
        --_s: 28px;
        --vi-icon-size: 26px;
      }
      .pm-table.list .pm-row {
        grid-template-columns: auto minmax(0, 1fr) auto;
        min-height: 52px;
      }
      .pm-table.list .pm-row:first-child {
        border-top: 0;
      }
      .pm-head button:focus-visible,
      .pm-row:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: -2px;
        border-radius: ${tv("radius-preset")};
      }
      .pm-no .np {
        display: inline-grid;
        place-items: center;
        min-height: 26px;
        width: 32px;
        padding: 0;
        font-style: normal;
        font-size: 12px;
        cursor: inherit;
      }
      .pm-dev {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }
      .pm-c {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pm-dot {
        display: inline-block;
        width: 9px;
        height: 9px;
        margin-right: 6px;
        border-radius: 50%;
        background: var(--_vc);
      }
      .pm-bad {
        color: ${stateText("status-warn")};
      }
      .nm-rt .free {
        font-weight: ${tv("font-weight-caption")};
        color: ${tv("color-text-muted")};
      }
      .pm-rate {
        display: grid;
        justify-items: end;
        gap: 2px;
      }
      @media (hover: hover) {
        .pm-row:hover {
          background: ${tv("color-control")};
        }
      }
    `,
  ];
}
