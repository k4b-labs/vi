// Karta Topologie Zigbee (vi-zigbee-card, průzkum docs/vyzkum/topologie-zigbee.md): koordinátor, routery a koncová zařízení,
// kdo je připojený přes koho, síla spojů, baterie a co je nedostupné. Strom, vějíř, hledání, okno podrobností, přiblížení
// a celou obrazovku dědí z Mapy sítě; data čte core/zigbee-map.ts z integrace Vi (Zigbee2MQTT).
// Mapu sestavuje Zigbee2MQTT několik minut a síť přitom zatěžuje: jen tlačítkem správce, nebo v čase nastaveném v editoru (hlídá integrace Vi).
// Části pro vlastní CSS: filters, stage, node, details, foot.
import { css, html, nothing, svg, type PropertyValues, type TemplateResult } from "lit";
import { NET_LINE, ViNetworkCard, type NetworkCardConfig } from "./vi-network-card";
import type { EntityStatus } from "../core/card-base";
import { recall } from "../core/last-data";
import { netNames } from "../core/net-names";
import { below, type NetNode, type NetOutage, type NetRate, type NetTree } from "../core/net-map";
import { relTime } from "../core/value-items";
import { WEAK_LQI, ZIGBEE, lqiQuality, parseZigbee, scanZigbee, zigbeeBattery, zigbeeOffline, zigbeeTree, type ZigbeeMap, type ZigbeeNode } from "../core/zigbee-map";
import { zigbeeIcon } from "../core/zigbee-kind";
import type { NetLabel } from "../core/net-map";
import type { NetLayout } from "../parts/net-layout";
import { press } from "../parts/press";
import type { StatusChip } from "../parts/status-chips";
import { tv } from "../tokens/tokens";

export const ZIGBEE_CARD_TYPE = "vi-zigbee-card";
export const ZIGBEE_CARD_EDITOR = "vi-zigbee-card-editor";

export const ZIGBEE_FILTERS = ["routers", "ends", "weak", "battery", "off"] as const;
export type ZigbeeFilter = (typeof ZIGBEE_FILTERS)[number];
export const BATTERY_LOW = 20;

export interface ZigbeeCardConfig extends NetworkCardConfig {
  /** Ostatní spoje mřížky: u vybraného zařízení (výchozí), všechny, nebo žádné. */
  mesh?: "selected" | "all" | "none";
  /** LQI, pod kterým je spoj slabý (výchozí 50). */
  weak_lqi?: number;
  /** Baterie v %, od které je slabá (výchozí 20). */
  battery_low?: number;
  /** Tlačítko pro načtení mapy (výchozí ano, vidí ho jen správce). */
  scan_button?: boolean;
  /** Opis automatického načítání pro editor (Uložit v okně HA); platí nastavení v integraci. */
  auto_load?: false | { day: number; time: string };
}

const z = (n: NetNode) => n as ZigbeeNode;

export class ViZigbeeCard extends ViNetworkCard {
  private own?: { from: unknown; c: ZigbeeCardConfig };
  private treeOf?: { deps: unknown[]; tree: NetTree };
  private parsedWith?: { map: unknown; devices: unknown; entities: unknown };
  private ask?: "ask" | "busy" | "error";

  static getConfigElement(): HTMLElement {
    return document.createElement(ZIGBEE_CARD_EDITOR);
  }

  /** Co Mapa sítě umí navíc a v Zigbee nedává smysl, je pevně vypnuté. */
  protected get nc(): ZigbeeCardConfig {
    if (this.own?.from !== this.config || !this.own) {
      const c = (this.config ?? {}) as ZigbeeCardConfig;
      this.own = { from: this.config, c: { ...c, traffic: false, labels_button: false, replay: { show: false }, wrap: c.wrap !== false, controls: undefined, top: undefined, internet: undefined, vlans: undefined, ssids: undefined } };
    }
    return this.own.c;
  }

  protected memKey(): string {
    return "vi-zigbee";
  }

  private zm(): ZigbeeMap | undefined {
    return this.map as ZigbeeMap | undefined;
  }

  private weak(): number {
    const v = Number(this.nc.weak_lqi);
    return v > 0 && v <= 255 ? v : WEAK_LQI;
  }

  private lowLimit(): number {
    const v = Number(this.nc.battery_low);
    return v > 0 && v <= 100 ? v : BATTERY_LOW;
  }

  private quality(lqi: number | undefined) {
    return lqiQuality(lqi, this.weak());
  }

  // ---------- data ----------

  protected source() {
    const all = ZIGBEE.entities(this.hass);
    const entity = this.nc.entity ? all.find((x) => x === this.nc.entity) : all[0];
    return entity ? { source: ZIGBEE, entity } : undefined;
  }

  protected willUpdate(changed: PropertyValues): void {
    // Názvy a entity zařízení se v HA mohly změnit (nebo načíst) až po datech ze Zigbee2MQTT.
    const w = this.parsedWith;
    if (this.map && this.feed && w && w.map === this.map && (w.devices !== this.hass?.devices || w.entities !== this.hass?.entities)) this.map = parseZigbee(recall(`network|${this.feed.key}`), this.hass) ?? this.map;
    super.willUpdate(changed);
    this.parsedWith = { map: this.map, devices: this.hass?.devices, entities: this.hass?.entities };
    // Sběr začal nebo skončil jinde: dotaz už neplatí.
    if (this.ask === "busy" && this.zm()?.scanning) this.ask = undefined;
  }

  protected tree(): NetTree | undefined {
    const m = this.zm();
    if (!m) return undefined;
    const names = netNames(this.hass);
    const deps = [m, this.config, names, this.hass?.language];
    if (!this.treeOf || !deps.every((d, i) => d === this.treeOf!.deps[i])) this.treeOf = { deps, tree: zigbeeTree(m, this.devices(), names, this.t("zig.coordinator")) };
    return this.treeOf.tree;
  }

  protected liveIds(): string[] {
    const t = this.tree();
    return t ? [...new Set([...t.byId.values()].flatMap((n) => n.related ?? []))] : [];
  }

  /** Zigbee2MQTT neběží: jeho zařízení jsou nedostupná všechna, hlásí se to jednou. */
  private stopped(): boolean {
    const s = this.feed ? this.hass?.states?.[this.feed.key]?.state : undefined;
    return this.zm()?.stopped === true || s === "off" || s === "unavailable";
  }

  private offline(n: NetNode): boolean {
    return z(n).zt !== "coordinator" && !this.stopped() && zigbeeOffline(this.hass, n) === true;
  }

  /** Mřížka se umí přesměrovat, proto zařízení za nedostupným routerem nejsou „bez spojení“. */
  protected outagesOf(t: NetTree): NetOutage {
    const mute = new Set(this.devices().filter((d) => d.mute).map((d) => d.id));
    return { down: [...t.byId.values()].filter((n) => !mute.has(n.id) && this.offline(n)).sort((a, b) => a.name.localeCompare(b.name)), cut: new Set() };
  }

  protected isOff(n: NetNode): "outage" | "cut" | "off" | undefined {
    if (this.out.down.some((x) => x.id === n.id)) return "outage";
    return this.offline(n) || this.stopped() ? "off" : undefined;
  }

  private list(t: NetTree): ZigbeeNode[] {
    return [...t.byId.values()].filter((n) => z(n).zt !== "coordinator").map(z);
  }

  private battery(n: NetNode) {
    return zigbeeBattery(this.hass, z(n), this.lowLimit());
  }

  private isWeak(n: ZigbeeNode): boolean {
    return this.quality(n.lqi) === "poor";
  }

  // ---------- záhlaví ----------

  protected cardTitle(): string {
    return this.nc.name || this.t("zig.title");
  }

  protected headerIcon(icon: string): string {
    return this.nc.icon ? icon : zigbeeIcon("coordinator");
  }

  protected mainStatus(): EntityStatus {
    return this.map && !this.stopped() ? "on" : "off";
  }

  protected summary(): string {
    const t = this.tree();
    if (!t) return this.t(!this.feed ? "zig.none_short" : this.failed ? "zig.failed_short" : "zig.loading");
    if (this.stopped()) return this.t("zig.stopped");
    const down = this.out.down;
    const more = down.length - 2;
    if (down.length) return `${this.t("zig.off", { name: down.slice(0, 2).map((n) => n.name).join(", ") })}${more > 0 ? ` +${more}` : ""}`;
    return this.t("zig.ok", { n: String(this.list(t).length) });
  }

  protected minimalValue(): string | undefined {
    const t = this.tree();
    if (!t || this.stopped()) return "–";
    return this.out.down.length ? this.t("zig.off_n", { n: String(this.out.down.length) }) : String(this.list(t).length);
  }

  protected extraChips(): StatusChip[] {
    const key = this.feed?.key ?? "";
    const crit = "var(--vi-status-crit, #ff6b6b)";
    if (this.stopped() && this.map) return [{ kind: "custom", entity: key, state: "off", name: this.t("zig.stopped"), icon: "mdi:zigbee", color: crit, show: "always" }, ...super.extraChips()];
    // Zjednodušená podoba nedostupná zařízení rovnou vypisuje.
    if (this.nc.layout === "compact") return super.extraChips().filter((c) => c.icon !== "mdi:lan-disconnect");
    return super.extraChips().map((c) => (c.icon === "mdi:lan-disconnect" ? { ...c, name: this.t("zig.off", { name: this.out.down.find((n) => (n.entity ?? key) === c.entity)?.name ?? "" }) } : c));
  }

  // ---------- filtry ----------

  private hit(n: ZigbeeNode, f: ZigbeeFilter): boolean {
    if (f === "routers") return n.zt === "router";
    if (f === "ends") return n.zt === "end";
    if (f === "weak") return this.isWeak(n);
    if (f === "battery") return this.battery(n)?.low === true;
    return this.offline(n);
  }

  private picked(t: NetTree): ZigbeeFilter | undefined {
    if (this.nc.filters === false) return undefined;
    const f = ZIGBEE_FILTERS.find((x) => x === this.memory().extra?.f);
    return f && this.list(t).some((n) => this.hit(n, f)) ? f : undefined;
  }

  protected litOf(t: NetTree): Set<string> | undefined {
    const f = this.picked(t);
    if (!f) return undefined;
    const out = new Set([t.root]);
    for (const n of this.list(t)) if (this.hit(n, f)) for (let p: string | undefined = n.id; p && !out.has(p); p = t.byId.get(p)?.parent) out.add(p);
    return out;
  }

  protected noFilter() {
    return { extra: { ...this.memory().extra, f: undefined } };
  }

  protected renderFilters(t: NetTree): TemplateResult | typeof nothing {
    const l = this.list(t);
    if (this.nc.filters === false || !l.length) return nothing;
    const on = this.picked(t);
    const icon: Partial<Record<ZigbeeFilter, string>> = { weak: "mdi:signal-cellular-1", battery: "mdi:battery-alert-variant-outline", off: "mdi:lan-disconnect" };
    return html`<div class="nm-filters" role="group" aria-label=${this.t("zig.filters")}>
      ${this.filterChip(this.t("net.all"), l.length, !on, () => this.keep(this.noFilter()))}
      ${ZIGBEE_FILTERS.map((f) => {
        const n = l.filter((x) => this.hit(x, f)).length;
        return n ? this.filterChip(this.t(`zig.f_${f}`), n, on === f, () => this.keep({ extra: { ...this.memory().extra, f: on === f ? undefined : f } }), icon[f] ? html`<vi-icon .icon=${icon[f]} still></vi-icon>` : nothing) : nothing;
      })}
    </div>`;
  }

  // ---------- mapa ----------

  protected labels(): NetLabel[] {
    return [];
  }

  protected labelsWithData(): NetLabel[] {
    return [];
  }

  protected sublines(): boolean {
    return true;
  }

  protected evenFan(): boolean {
    return true;
  }

  protected searchHint(): string {
    return this.t("zig.search_hint");
  }

  protected emptyText(key: string): string {
    return this.t(key === "net.none" ? "zig.none" : key === "net.failed" ? "zig.failed" : "zig.loading");
  }

  private lqiColor(lqi: number | undefined): string {
    const q = this.quality(lqi);
    return q === "good" ? String(tv("status-ok")) : q === "fair" ? String(tv("status-warn")) : q === "poor" ? String(tv("status-crit")) : NET_LINE;
  }

  protected wireLook(n: NetNode): { color: string; dash: boolean } {
    return { color: this.lqiColor(z(n).lqi), dash: z(n).loose === true };
  }

  protected ringColor(n: NetNode): string {
    return z(n).zt === "coordinator" ? NET_LINE : this.lqiColor(z(n).lqi);
  }

  /** Spoje mřížky mimo hlavní cestu, rovné čáry pod zařízeními. */
  protected renderMesh(l: NetLayout, tree: NetTree, lit: Set<string> | undefined): TemplateResult | typeof nothing {
    const mode = this.nc.mesh ?? "selected";
    const m = this.zm();
    if (!m || mode === "none" || (mode !== "all" && !this.sel)) return nothing;
    const at = new Map(l.nodes.map((p) => [p.id, p]));
    const seen = new Set<string>();
    const paths: { d: string; color: string; mine: boolean }[] = [];
    for (const [a, near] of m.near)
      for (const { id: b, lqi } of near) {
        const mine = a === this.sel || b === this.sel;
        const key = a < b ? `${a}|${b}` : `${b}|${a}`;
        const [p, q] = [at.get(a), at.get(b)];
        if (seen.has(key) || !p || !q || (mode !== "all" && !mine)) continue;
        seen.add(key);
        if (tree.byId.get(a)?.parent === b || tree.byId.get(b)?.parent === a || (lit && !mine && !(lit.has(a) && lit.has(b)))) continue;
        paths.push({ d: `M${p.x} ${p.y}L${q.x} ${q.y}`, color: this.lqiColor(lqi), mine });
      }
    if (!paths.length) return nothing;
    return html`<svg class="nm-wires zb-mesh ${this.sel ? "one" : ""}" viewBox="0 0 ${l.w} ${l.h}" width=${l.w} height=${l.h} aria-hidden="true">
      ${paths.map((p) => svg`<path d=${p.d} class=${p.mine ? "mine" : ""} style="--_wc:${p.color}"></path>`)}
    </svg>`;
  }

  private batteryText(n: NetNode): TemplateResult | typeof nothing {
    const b = this.battery(n);
    if (!b) return nothing;
    const text = b.pct === undefined ? this.t("zig.battery_low") : `${Math.round(b.pct)} %`;
    return html`<span class="zb-bat"><vi-icon icon=${b.low ? "mdi:battery-alert-variant-outline" : "mdi:battery"} still></vi-icon><span class="sig ${b.low ? "poor" : ""}">${text}</span></span>`;
  }

  private lqiText(lqi: number | undefined): TemplateResult {
    return html`<span class="sig ${this.quality(lqi) ?? ""}">LQI ${lqi}</span>`;
  }

  protected subline(n: NetNode): unknown {
    const d = z(n);
    if (d.zt === "coordinator") return nothing;
    const off = this.isOff(n);
    if (off) return html`<span class=${off === "outage" ? "bad" : ""}>${this.t("net.down")}</span>`;
    const link = d.loose ? this.t("zig.loose") : d.lqi === undefined ? nothing : this.lqiText(d.lqi);
    const bat = this.battery(n)?.low ? this.batteryText(n) : nothing;
    return html`${link}${bat === nothing ? nothing : html` ${bat}`}`;
  }

  protected face(n: NetNode): TemplateResult {
    const d = this.devices().find((x) => x.id === n.id);
    if (d?.image && this.nc.pictures !== false) return html`<img src=${d.image} alt="" loading="lazy" draggable="false" />`;
    return html`<vi-icon .icon=${d?.icon || zigbeeIcon(n.kind)} ?on=${!this.isOff(n)} still></vi-icon>`;
  }

  // ---------- načtení mapy ----------

  private canScan(): boolean {
    return this.hass?.user?.is_admin === true && this.nc.scan_button !== false && !this.stopped();
  }

  private async scan(): Promise<void> {
    if (!this.hass?.callWS || !this.feed || this.ask === "busy") return;
    this.change(() => (this.ask = "busy"));
    let next: "error" | undefined;
    try {
      await scanZigbee(this.hass, this.feed.key);
    } catch (err) {
      console.error("Vi:", err);
      next = "error";
    }
    this.change(() => (this.ask = next));
  }

  protected renderMap(): TemplateResult | typeof nothing {
    // Bez mapy by strom tvrdil, že jsou všechna zařízení přímo u koordinátoru.
    const tree = this.nc.layout === "minimal" || this.nc.layout === "compact" ? undefined : this.tree();
    if (tree && !this.zm()?.time) return html`<div class="nm-empty">${this.t(this.canScan() ? "zig.first" : "zig.first_user")}</div>${this.renderFoot()}`;
    return super.renderMap();
  }

  protected renderFoot(): TemplateResult | typeof nothing {
    const m = this.zm();
    if (!m) return nothing;
    const lang = this.hass?.language;
    const old = m.time ? new Date(m.time) : undefined;
    const from = old ? this.t("zig.from", { t: old.toLocaleString(lang, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) }) : "";
    // Po nepovedeném načtení platí dál stará mapa, její stáří zůstane vidět.
    const text = m.scanning
      ? this.t("zig.scanning")
      : this.ask === "ask"
        ? this.t("zig.ask")
        : this.ask === "error" || m.scanError
          ? [this.t("zig.scan_failed"), from].filter(Boolean).join(" ")
          : [from, m.auto?.next ? this.t("zig.auto_next", { t: new Date(m.auto.next).toLocaleString(lang, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) }) : ""].filter(Boolean).join(" · ");
    const chip = (label: string, tap: () => void, cls = "", icon = "") => html`<button type="button" class="nm-chip ${cls}" ?disabled=${this.ask === "busy"} @click=${tap}>${icon ? html`<vi-icon .icon=${icon} still></vi-icon>` : nothing}<span>${label}</span></button>`;
    const buttons = m.scanning || !this.canScan()
      ? nothing
      : this.ask === "ask"
        ? html`${chip(this.t("confirm.cancel"), () => this.change(() => (this.ask = undefined)))}${chip(this.t("zig.scan_ok"), () => void this.scan(), "sel")}`
        : chip(this.t(old ? "zig.rescan" : "zig.scan"), () => this.change(() => (this.ask = "ask")), old ? "" : "sel", "mdi:refresh");
    if (!text && buttons === nothing) return nothing;
    return html`<div class="zb-foot" part="foot"><span class=${this.ask === "error" || (m.scanError && !this.ask && !m.scanning) ? "bad" : ""} role="status">${m.scanning ? html`<i class="zb-run"></i>` : nothing}${text}</span>${buttons === nothing ? nothing : html`<div class="nm-acts">${buttons}</div>`}</div>`;
  }

  // ---------- podrobnosti ----------

  protected rows(n: NetNode, tree: NetTree): [string, unknown][] {
    const d = z(n);
    const parent = n.parent ? tree.byId.get(n.parent) : undefined;
    const seen = d.seen ? this.hass?.states?.[d.seen]?.state : undefined;
    const st = this.stopped() ? "zig.stopped" : this.offline(n) ? "net.down" : d.zt === "coordinator" || zigbeeOffline(this.hass, n) === false ? "zig.available" : "net.unknown";
    const kids = below(tree, n.id).length;
    const rows: [string, unknown][] = [
      ["net.d_state", this.t(st)],
      ["zig.d_type", this.t(`zig.t_${d.zt}`)],
      ["zig.d_via", d.zt === "coordinator" ? undefined : d.loose ? this.t("zig.loose") : parent?.name],
      ["zig.d_lqi", d.lqi === undefined ? undefined : this.lqiText(d.lqi)],
      ["zig.d_battery", this.battery(n) ? this.batteryText(n) : undefined],
      ["zig.d_seen", relTime(seen, this.hass, Date.now(), "long")],
      ["net.d_model", [d.vendor, d.model].filter(Boolean).join(" ")],
      ["zig.d_code", d.code],
      ["zig.d_address", n.id],
      ["net.d_below", kids || undefined],
    ];
    return rows.filter(([, v]) => v !== undefined && v !== "");
  }

  protected detailsOf(id: string, tree: NetTree): { label: string; body: TemplateResult } | undefined {
    const n = tree.byId.get(id);
    if (!n) return undefined;
    const near = (this.zm()?.near.get(id) ?? []).filter((l) => tree.byId.has(l.id));
    return {
      label: n.name,
      body: html`<div class="nm-det wide" part="details">
        ${this.renderName(n)}
        <dl>${this.rows(n, tree).map(([k, v]) => html`<div><dt>${this.t(k)}</dt><dd>${v}</dd></div>`)}</dl>
        ${z(n).silent ? html`<p class="nm-note">${this.t("zig.silent")}</p>` : nothing}
        ${near.length
          ? this.renderFold("links", "mdi:hub-outline", this.t("zig.near"), String(near.length), () => html`<dl class="nm-cl">${near.map((l) => html`<div><dt>${tree.byId.get(l.id)!.name}</dt><dd>${l.lqi === undefined ? "–" : this.lqiText(l.lqi)}</dd></div>`)}</dl>`)
          : nothing}
        ${this.moreButton(n)}
      </div>`,
    };
  }

  // ---------- zjednodušená podoba ----------

  /** Jen to, co potřebuje pozornost: nedostupná zařízení, slabé baterie a slabé spoje. */
  protected renderCompact(tree: NetTree, rates: Map<string, NetRate>): TemplateResult {
    const all = this.stopped() ? [] : this.list(tree);
    const rank = (n: ZigbeeNode) => (this.isOff(n) === "outage" ? 0 : this.battery(n)?.low ? 1 : this.isWeak(n) && !this.offline(n) ? 2 : 9);
    const bad = all.map((n) => ({ n, r: rank(n) })).filter((x) => x.r < 9).sort((a, b) => a.r - b.r || a.n.name.localeCompare(b.n.name));
    const max = 6;
    return html`${bad.length
        ? html`<div class="nm-infra">${bad.slice(0, max).map(({ n }) => {
            const h = press(() => this.select(n.id), n.entity ? () => this.moreInfoOf(n.entity) : undefined);
            return html`<button type="button" class="nm-node nm-tile ${this.isOff(n) ?? ""}" part="node" data-id=${n.id} style="--_s:34px" @pointerdown=${h.down} @pointermove=${h.move} @pointerup=${h.up} @pointercancel=${h.up} @click=${h.click} @contextmenu=${h.contextmenu} @keydown=${h.keydown}>
              <span class="nm-ic">${this.face(n)}</span><span class="nm-tx"><span class="nm-name">${n.name}</span><span class="nm-sub">${this.subline(n)}</span></span>
            </button>`;
          })}</div>${bad.length > max ? html`<p class="nm-note zb-rest">${this.t("zig.rest", { n: String(bad.length - max) })}</p>` : nothing}`
        : nothing}
      ${this.renderDetails(tree, rates)}`;
  }

  static styles = [
    ...ViNetworkCard.styles,
    css`
      .zb-mesh path {
        stroke-width: 1;
        opacity: 0.3;
      }
      .zb-mesh.one path {
        opacity: 0.12;
      }
      .zb-mesh.one path.mine {
        stroke-width: 1.8;
        stroke-dasharray: 3 4;
        opacity: 0.9;
      }
      /* Dobrý spoj ukazuje barva čáry; číslo zůstane čitelné i na světlých motivech. */
      .nm-sub .sig.good {
        color: ${tv("color-text")};
      }
      .zb-bat {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        vertical-align: bottom;
        --vi-icon-size: 14px;
      }
      .zb-foot {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: ${tv("space-gap-small")};
        margin-top: ${tv("space-gap")};
        font-size: ${tv("font-size-small")};
        line-height: 1.4;
        color: ${tv("color-text-muted")};
      }
      .zb-foot > span {
        flex: 1 1 200px;
        min-width: 0;
      }
      .zb-foot .bad {
        color: ${tv("color-text")};
      }
      .zb-run {
        display: inline-block;
        width: 8px;
        height: 8px;
        margin-right: 8px;
        border-radius: 50%;
        background: ${tv("status-ok")};
        animation: zb-run 1.2s ease-in-out infinite alternate;
        animation-play-state: var(--vi-anim-play, running);
      }
      @keyframes zb-run {
        to {
          opacity: 0.2;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .zb-run {
          animation: none;
        }
      }
      .zb-rest {
        margin-top: ${tv("space-gap-small")};
      }
    `,
  ];
}
