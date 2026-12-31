// Editor karty Mapa sítě: sdílené bloky editoru; v Entitě zdroj dat a jen pro které sítě karta je; v Obsahu název, internet
// a zařízení (název, druh, ikona, obrázek, připojeno k, hlídat výpadek, entity); v Prvcích provoz, filtry, historie;
// v Rozložení podoba mapy a karty, zalomení do řad a výška.
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { TRAFFIC_ANIMS, netLabels, trafficAnim, type NetworkCardConfig } from "./vi-network-card";
import type { CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import { recall } from "../core/last-data";
import { NET_KINDS, kindIcon } from "../core/net-kind";
import { INTERNET, NET_LABELS, netRates, netTree, type NetDeviceConfig, type NetMap, type NetNode } from "../core/net-map";
import { SOURCES, VI_NETWORK, findSource } from "../core/net-source";
import { latencyOf } from "../core/net-control";
import { VI_PAGE } from "../editor/login-notice";
import type { SectionId } from "../editor/editor-base";
import { entityField, iconField, numberField, segmentedField, selectField, switchField, textField } from "../editor/fields";
import { listRow, switchBlock } from "../editor/row-drag";
import { viIconFor } from "../icons/catalog";
import type { StatusKind } from "../parts/status-chips";
import type { TokenGroup } from "../tokens/tokens";

/** Druhy s vlastním názvem v překladech; ostatní se jmenují jako jejich ikona. */
const NAMED = new Set(["router", "switch", "ap", "laptop", "computer", "server", "camera", "camera_bullet"]);

export class ViNetworkCardEditor extends ViModeCardEditor {
  @state() private openDev = "";
  private parsed?: { raw: unknown; map?: NetMap };

  protected get nc(): NetworkCardConfig {
    return (this.config ?? {}) as NetworkCardConfig;
  }

  protected source(): ReturnType<typeof findSource> {
    return findSource(this.hass, this.nc.entity || undefined);
  }

  /** Druhy zařízení a jejich ikony; karta Topologie Zigbee má vlastní. */
  protected kinds(): Record<string, string> {
    return NET_KINDS;
  }

  protected iconOf(kind: string | undefined, model?: string): string {
    return kindIcon(kind, model);
  }

  protected groups(nodes: NetNode[]): [string, NetNode[]][] {
    return [
      ["net.ed_g_infra", nodes.filter((n) => n.role !== "client")],
      ["net.ed_g_wired", nodes.filter((n) => n.role === "client" && !n.wireless)],
      ["net.ed_g_wifi", nodes.filter((n) => n.role === "client" && n.wireless)],
    ];
  }

  protected watchField(n: NetNode, d: NetDeviceConfig | undefined, put: (p: Partial<NetDeviceConfig>) => void): TemplateResult | typeof nothing {
    return n.role === "client" ? switchField({ label: this.t("net.ed_watch"), checked: d?.watch === true, hint: this.t("net.ed_watch_hint"), onChange: (v) => put({ watch: v || undefined }) }) : nothing;
  }

  /** Síť, kterou si načetla karta v náhledu. */
  protected get map(): NetMap | undefined {
    const s = this.source();
    const raw = s && recall(`network|${s.entity}`);
    if (!this.parsed || this.parsed.raw !== raw) this.parsed = { raw, map: raw ? s!.source.parse(raw, this.hass) : undefined };
    return this.parsed.map;
  }

  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["custom"];
  }

  protected minWidth(): CardWidth {
    return this.nc.layout === "minimal" ? "third" : "half";
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls"];
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "appearance", "layout", "advanced"];
  }

  protected extraParts(): CardSection[] {
    return ["map", ...(this.nc.replay?.show !== false ? (["more"] as CardSection[]) : [])];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "map" ? this.t("net.title") : p === "more" ? this.t("heat.replay_hist") : undefined;
  }

  private setDev(id: string, patch: Partial<NetDeviceConfig>): void {
    const list = Array.isArray(this.nc.devices) ? this.nc.devices : [];
    const next: Record<string, unknown> = { ...(list.find((d) => d?.id === id) ?? { id }), ...patch };
    for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === "" || next[k] === false) delete next[k];
    const rest = list.filter((d) => d?.id !== id);
    const out = Object.keys(next).length > 1 ? [...rest, next] : rest;
    this.set("devices", out.length ? out : undefined);
  }

  protected kindName(k: string): string {
    const def = viIconFor(this.kinds()[k]);
    if (NAMED.has(k) || !def) return this.t(`net.k_${k}`);
    return def.model ? [def.brand, def.model].filter(Boolean).join(" ") : this.t(`icon.${def.id}`);
  }

  private deviceBody(n: NetNode, d: NetDeviceConfig | undefined, others: NetNode[]): TemplateResult {
    const t = (k: string) => this.t(k);
    const put = (p: Partial<NetDeviceConfig>) => this.setDev(n.id, p);
    const kind = n.kind ?? "unknown";
    return html`
      ${textField({ label: t("net.ed_name"), value: d?.name, placeholder: n.name, onChange: (v) => put({ name: v }) })}
      ${selectField({ label: t("net.ed_kind"), value: d?.kind ?? kind, options: Object.keys(this.kinds()).filter((k) => k !== "internet").map((k) => ({ value: k, label: this.kindName(k) })), onChange: (v) => put({ kind: v && v !== kind ? v : undefined }) })}
      ${iconField({ hass: this.hass, label: t("net.ed_icon"), value: d?.icon, placeholder: this.iconOf(d?.kind ?? kind, n.model), onChange: (v) => put({ icon: v }) })}
      ${textField({ label: t("net.ed_image"), value: d?.image, example: "/local/router.png", hint: t("net.ed_image_hint"), onChange: (v) => put({ image: v.trim() }) })}
      ${n.role === "gateway"
        ? nothing
        : selectField({
            label: t("net.d_via"),
            value: d?.parent ?? n.parent,
            options: others.filter((x) => x.id !== n.id && x.role !== "client").map((x) => ({ value: x.id, label: x.name })),
            onChange: (v) => put({ parent: v && v !== n.parent ? v : undefined }),
          })}
      ${this.watchField(n, d, put)}
      ${this.canHide(n) ? switchField({ label: t("net.ed_hidden"), checked: d?.hidden === true, onChange: (v) => put({ hidden: v || undefined }) }) : nothing}
      ${entityField({ hass: this.hass, label: t("net.ed_entity"), value: d?.entity ?? n.entity, onChange: (v) => put({ entity: v && v !== n.entity ? v : undefined }) })}
      ${this.nc.traffic === false
        ? nothing
        : html`${entityField({ hass: this.hass, label: t("net.ed_down"), value: d?.down_entity ?? n.down, domains: ["sensor"], onChange: (v) => put({ down_entity: v && v !== n.down ? v : undefined }) })}
            ${entityField({ hass: this.hass, label: t("net.ed_up"), value: d?.up_entity ?? n.up, domains: ["sensor"], onChange: (v) => put({ up_entity: v && v !== n.up ? v : undefined }) })}`}
    `;
  }

  protected renderDevices(): TemplateResult {
    const nodes = this.map?.nodes ?? [];
    const own = new Map((Array.isArray(this.nc.devices) ? this.nc.devices : []).filter((d) => d?.id).map((d) => [d.id, d]));
    const name = (n: NetNode) => own.get(n.id)?.name || n.name;
    const row = (n: NetNode, gone = false) => {
      const d = own.get(n.id);
      const open = this.openDev === n.id;
      return listRow({
        name: name(n),
        sub: [d?.hidden ? this.t("net.ed_is_hidden") : "", gone ? this.t("net.ed_gone") : "", d?.watch ? this.t("net.ed_is_watched") : "", d?.mute ? this.t("zig.ed_is_muted") : ""].filter(Boolean).join(" · "),
        icon: d?.icon || this.iconOf(d?.kind ?? n.kind, n.model),
        open,
        onToggle: (o) => {
          if (o) this.openDev = n.id;
          else if (this.openDev === n.id) this.openDev = "";
        },
        remove: d ? { label: this.t("net.ed_reset"), onRemove: () => this.set("devices", this.nc.devices!.filter((x) => x?.id !== n.id).length ? this.nc.devices!.filter((x) => x?.id !== n.id) : undefined) } : undefined,
        body: open ? this.deviceBody(n, d, nodes) : nothing,
      });
    };
    const gone = [...own.values()].filter((d) => d.id !== INTERNET && !nodes.some((n) => n.id === d.id)).map((d): NetNode => ({ id: d.id, name: d.name || d.id, role: "client", kind: d.kind }));
    return html`<details class="subsec"><summary><span>${this.t("net.ed_devices")}</span></summary>
      <span class="hint">${this.t(nodes.length ? "net.ed_devices_hint" : "net.ed_devices_none")}</span>
      ${this.groups(nodes).map(([k, l]) => (l.length ? html`<p class="group-title">${this.t(k)}</p>${l.sort((a, b) => name(a).localeCompare(name(b))).map((n) => row(n))}` : nothing))}
      ${nodes.length ? gone.map((n) => row(n, true)) : nothing}
    </details>`;
  }

  /** Jen pro které sítě a Wi-Fi karta je. */
  private renderOnly(): TemplateResult | typeof nothing {
    const m = this.map;
    if (!m || m.vlans.length + m.ssids.length < 2) return nothing;
    const c = this.nc;
    const list = <T,>(key: "vlans" | "ssids", v: T) => {
      const cur = (Array.isArray(c[key]) ? c[key] : []) as unknown as T[];
      return switchFieldValue(cur.includes(v), (on) => {
        const next = on ? [...cur, v] : cur.filter((x) => x !== v);
        this.set(key, next.length ? next : undefined);
      });
    };
    const switchFieldValue = (checked: boolean, onChange: (v: boolean) => void) => ({ checked, onChange });
    return html`<details class="subsec"><summary><span>${this.t("net.ed_only")}</span></summary>
      <span class="hint">${this.t("net.ed_only_hint")}</span>
      ${m.vlans.map((v) => switchField({ label: v.name, ...list("vlans", v.id) }))}
      ${m.ssids.map((s) => switchField({ label: `Wi-Fi ${s}`, ...list("ssids", s) }))}
    </details>`;
  }

  /** „Ovládat smí jen vybraní“ patří k ovládání v podrobnostech, bez něj není co omezovat. */
  protected allowedField(): TemplateResult | typeof nothing {
    return nothing;
  }

  /** Co jde v podrobnostech ovládat: volba, popisek a vysvětlení. */
  protected controlParts(): ["restart" | "reconnect" | "wifi" | "block" | "poe" | "port", string, string?][] {
    return [["restart", "ports.ed_c_restart"], ["reconnect", "net.act_reconnect", "net.ed_c_reconnect_hint"], ["poe", "ports.ed_c_poe", "ports.ed_c_poe_hint"], ["port", "ports.ed_c_port", "ports.ed_c_port_hint"], ["wifi", "net.ed_c_wifi", "net.ed_c_wifi_hint"], ["block", "net.ed_c_block", "net.ed_c_block_hint"]];
  }

  protected renderControls(): TemplateResult {
    const c = this.nc.controls;
    const t = (k: string) => this.t(k);
    const part = ([k, label, hint]: ReturnType<ViNetworkCardEditor["controlParts"]>[number]) => switchField({ label: t(label), checked: c?.[k] !== false, hint: hint && t(hint), onChange: (v) => this.set(`controls.${k}`, v ? undefined : false) });
    return html`${switchBlock({
        label: t("net.ed_controls"),
        checked: c?.show === true,
        onChange: (v) => this.keepSwitch("controls", v, () => ({ show: true })),
        body: () => html`${this.controlParts().map(part)}${super.allowedField()}`,
      })}
      <span class="hint">${t("net.ed_controls_hint")}</span>`;
  }

  /** Internet: senzory odezvy a provozu portu do internetu. */
  private renderWan(): TemplateResult {
    const net = this.nc.internet ?? {};
    const m = this.map;
    const auto = m ? latencyOf(this.hass, netTree(m, this.nc.devices ?? []))?.entity : undefined;
    const field = (key: "latency_entity" | "down_entity" | "up_entity", label: string, def?: string) => entityField({ hass: this.hass, label: this.t(label), value: net[key] ?? def, domains: ["sensor"], onChange: (v) => this.set(`internet.${key}`, v && v !== def ? v : undefined) });
    return html`${field("latency_entity", "net.ed_latency", auto)}
      ${this.nc.traffic === false ? nothing : html`${field("down_entity", "net.ed_wan_down")}${field("up_entity", "net.ed_wan_up")}`}
      <span class="hint">${this.t("net.ed_wan_hint")}</span>`;
  }

  /** Zařízení jde skrýt z mapy; v portech switche by zůstal jen port beze jména. */
  protected canHide(n?: NetNode): boolean {
    void n;
    return true;
  }

  /** Zdroj dat; bez vlastního připojení Vi nabídka přihlášení (jen správci). */
  protected renderSource(): TemplateResult {
    const c = this.nc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const ids = SOURCES.flatMap((s) => s.entities(this.hass));
    const src = findSource(this.hass, c.entity || undefined);
    const found = src?.entity;
    const mine = src?.source === VI_NETWORK;
    return html`
      ${ids.length > 1 || (c.entity && !ids.includes(c.entity))
        ? selectField({ label: t("net.ed_source"), value: c.entity || found, options: ids.map((x) => ({ value: x, label: VI_NETWORK.entities(this.hass).includes(x) ? t("net.ed_own", { name: String(this.hass?.states?.[x]?.attributes?.friendly_name ?? x) }) : String(this.hass?.states?.[x]?.attributes?.friendly_name ?? x) })), onChange: (v) => this.set("entity", v && v !== ids[0] ? v : undefined) })
        : nothing}
      <span class="hint">${t(found ? (mine ? "net.ed_own_ok" : "net.ed_source_ok") : "net.none")}</span>
      ${VI_NETWORK.entities(this.hass).length || this.hass?.user?.is_admin !== true ? nothing : html`<span class="hint">${t("net.ed_own_offer")} <a href=${VI_PAGE} target="_blank" rel="noopener">${t("editor.login_go")}</a></span>`}`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.nc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const mapView = c.layout !== "compact" && c.layout !== "minimal";
    switch (id) {
      case "entity": {
        return html`
          ${this.renderSource()}
          ${this.renderOnly()}
          ${this.renderDevices()}
        `;
      }
      case "content": {
        const shown = (k: "name" | "state") => c.texts?.[k] !== false;
        const net = c.internet ?? {};
        return html`
          <div class="text-item">
            ${switchField({ label: t("editor.text_name"), checked: shown("name"), onChange: (v) => this.set("texts.name", v ? undefined : false) })}
            ${shown("name") ? textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: t("net.title"), onChange: (v) => this.set("name", v) }) : nothing}
          </div>
          <div class="text-item">
            ${switchField({ label: t("editor.text_state"), checked: shown("state"), onChange: (v) => this.set("texts.state", v ? undefined : false) })}
            ${shown("state") ? textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) }) : nothing}
          </div>
          ${mapView
            ? html`<details class="subsec"><summary><span>${t("net.ed_internet")}</span></summary>
                ${textField({ label: t("net.ed_provider"), value: net.name, placeholder: t("net.internet"), onChange: (v) => this.set("internet.name", v || undefined) })}
                ${iconField({ hass: this.hass, label: t("net.ed_icon"), value: net.icon, placeholder: kindIcon("internet"), onChange: (v) => this.set("internet.icon", v || undefined) })}
                ${textField({ label: t("net.ed_logo"), value: net.image, example: "/local/logo.png", hint: t("net.ed_image_hint"), onChange: (v) => this.set("internet.image", v.trim() || undefined) })}
                ${this.renderWan()}
              </details>
              <details class="subsec"><summary><span>${t("net.labels")}</span></summary>
                <span class="hint">${t("net.ed_labels_hint")}</span>
                ${NET_LABELS.filter((l) => l !== "stp" || netLabels(c.labels).includes(l) || this.map?.nodes.some((n) => n.stp !== undefined)).map((l) => {
                  const on = netLabels(c.labels);
                  return switchField({
                    label: l === "ssid" || l === "stp" ? t(`net.lab_${l}`) : t(l === "signal" ? "net.d_signal" : l === "channel" ? "net.d_channel" : l === "wifi" ? "net.lab_wifi" : "net.lab_wired"),
                    checked: on.includes(l),
                    onChange: (v) => {
                      const next = NET_LABELS.filter((x) => (x === l ? v : on.includes(x)));
                      this.set("labels", next.length ? next : undefined);
                    },
                  });
                })}
                ${switchField({ label: t("net.ed_labels_btn"), checked: c.labels_button !== false, hint: t("net.ed_labels_btn_hint"), onChange: (v) => this.set("labels_button", v ? undefined : false) })}
              </details>`
            : nothing}
          ${c.layout === "minimal" ? nothing : this.renderTraffic(mapView)}
          ${mapView ? this.renderReplay() : nothing}
        `;
      }
      case "parts":
        return html`
          ${switchField({ label: t("net.ed_pictures"), checked: c.pictures !== false, hint: t("net.ed_pictures_hint"), onChange: (v) => this.set("pictures", v ? undefined : false) })}
          ${mapView
            ? html`${switchField({ label: t("net.ed_filters"), checked: c.filters !== false, hint: t("net.ed_filters_hint"), onChange: (v) => this.set("filters", v ? undefined : false) })}
                ${c.filters !== false
                  ? segmentedField<"dim" | "hide">({ label: t("net.ed_filter_mode"), value: c.filter_mode === "hide" ? "hide" : "dim", options: [{ value: "dim", label: t("net.ed_dim") }, { value: "hide", label: t("net.ed_hide") }], onChange: (v) => this.set("filter_mode", v === "hide" ? v : undefined) })
                  : nothing}
                ${switchField({ label: t("net.ed_search"), checked: c.search !== false, onChange: (v) => this.set("search", v ? undefined : false) })}
                ${c.traffic !== false
                  ? selectField({ label: t("net.ed_top"), value: String(Number(c.top) || 0), options: [0, 3, 5, 10].map((n) => ({ value: String(n), label: n ? String(n) : t("net.ed_top_none") })), onChange: (v) => this.set("top", Number(v) || undefined) })
                  : nothing}
                ${c.traffic !== false ? html`<span class="hint">${t("net.ed_top_hint")}</span>` : nothing}`
            : nothing}
          ${this.renderOrder()}
        `;
      case "behavior":
        // Minimalistická podoba podrobnosti nemá, není tam co ovládat.
        return html`${c.layout === "minimal" ? nothing : this.renderControls()}${super.renderSection(id)}`;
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
          ${mapView
            ? html`${segmentedField<"tree" | "fan">({ ess: true, label: t("net.ed_view"), value: c.view === "fan" ? "fan" : "tree", options: [{ value: "tree", label: t("net.ed_tree") }, { value: "fan", label: t("net.ed_fan") }], onChange: (v) => this.set("view", v === "fan" ? v : undefined) })}
                <span class="hint">${t("net.ed_view_hint")}</span>
                ${c.view === "fan" ? nothing : switchField({ label: t("net.ed_wrap"), checked: c.wrap === true, hint: t("net.ed_wrap_hint"), onChange: (v) => this.set("wrap", v || undefined) })}
                ${numberField({ label: t("net.ed_height"), value: c.map_height, min: 150, max: 2000, step: 10, placeholder: "Auto", hint: t("net.ed_height_hint"), onChange: (v) => this.set("map_height", v) })}
                ${this.renderFull()}`
            : nothing}
          <button type="button" class="secondary" @click=${() => ["layout", "order", "width", "view", "wrap", "map_height", "auto_fullscreen", "elements.fullscreen"].forEach((k) => this.set(k, undefined))}>${t("editor.layout_reset")}</button>
        `;
      case "advanced":
        return this.renderAdvanced(["entity", "devices", "internet", "vlans", "ssids", "device"]);
      default:
        return super.renderSection(id);
    }
  }

  /** Provoz: rychlost, směr a animace na čarách (jako Potrubí u schématu Topení). */
  protected renderTraffic(anim: boolean, hint = this.trafficHint()): TemplateResult {
    const c = this.nc;
    const t = (k: string) => this.t(k);
    return html`<details class="subsec"><summary><span>${t("net.d_traffic")}</span></summary>
      ${switchField({ label: t("net.ed_traffic"), checked: c.traffic !== false, hint, onChange: (v) => this.set("traffic", v ? undefined : false) })}
      ${c.traffic !== false && anim
        ? html`${selectField({ label: t("net.ed_traffic_anim"), value: trafficAnim(c), options: TRAFFIC_ANIMS.map((a) => ({ value: a, label: t(/^(dots|glide)/.test(a) ? `net.anim_${a}` : `heat.panim_${a}`) })), onChange: (v) => this.set("traffic_anim", v === trafficAnim({ view: c.view }) ? undefined : v) })}
            <span class="hint">${t("net.ed_traffic_anim_hint")}</span>`
        : nothing}
      ${c.traffic !== false ? switchField({ label: t("net.ed_swap"), checked: c.swap_traffic === true, hint: t("net.ed_swap_hint"), onChange: (v) => this.set("swap_traffic", v || undefined) }) : nothing}
    </details>`;
  }

  /** Přehrát den: vlastní blok v Obsahu jako u Topení, Energie a Bazénu (koment O386). */
  protected renderReplay(): TemplateResult {
    const c = this.nc;
    const t = (k: string) => this.t(k);
    return html`<details class="subsec"><summary><span>${t("heat.ed_replay")}</span></summary>
      ${switchField({ label: t("heat.ed_replay"), checked: c.replay?.show !== false, hint: t("net.ed_replay_hint"), onChange: (v) => this.set("replay.show", v ? undefined : false) })}
      ${c.replay?.show !== false
        ? segmentedField<"collapse" | "dim">({ label: t("heat.ed_replay_style"), value: c.replay?.style ?? "collapse", options: [{ value: "collapse", label: t("heat.replay_collapse") }, { value: "dim", label: t("heat.replay_dim") }], onChange: (v) => this.set("replay.style", v === "dim" ? v : undefined) })
        : nothing}
    </details>`;
  }

  /** Celá obrazovka v Rozložení a se stejnými názvy jako u Topení a Obrázkové karty (komenty O385, T707). */
  protected renderFull(): TemplateResult {
    const c = this.nc;
    return html`${switchField({ label: this.t("picture.ed_fullscreen"), checked: c.elements?.fullscreen !== false, onChange: (v) => this.set("elements.fullscreen", v ? undefined : false) })}
      ${switchField({ label: this.t("heat.ed_auto_fullscreen"), checked: c.auto_fullscreen === true, hint: this.t("net.ed_auto_full_hint"), onChange: (v) => this.set("auto_fullscreen", v || undefined) })}`;
  }

  /** Bez senzorů rychlosti řekne, kde se v HA zapínají. */
  protected trafficHint(): string {
    const m = this.map;
    const some = !m || netRates(this.hass, netTree(m, this.nc.devices ?? [])).size > 0;
    return this.t(some ? "net.ed_traffic_hint" : "net.ed_traffic_none");
  }
}
