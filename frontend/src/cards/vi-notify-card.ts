// Karta Upozornění (vi-notify-card, „Vi final“ fáze 2.5, průzkum docs/vyzkum/upozorneni.md): trvalá oznámení HA
// (odběr persistent_notification/subscribe, zavření ×), opravy (repairs/list_issues, jen správce), dostupné aktualizace
// (update.* zapnuté) a vlastní upozornění z entit (alerts:, jako stavové štítky). Řádky jako karta Entity, odběr jako
// zámek TV (Média). Vše v try/catch: bez odběru nebo bez oprávnění je část tiše prázdná.
// Nový díl: seznam upozornění (.nt-*) – žádná hotová karta seznam ne-entit se zavřením nemá.
import { recall, remember } from "../core/last-data";
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, inEditorPreview, withWidth, type EntityStatus } from "../core/card-base";
import { relTime } from "../core/value-items";
import { runHaAction } from "../core/actions";
import { press } from "../parts/press";
import { stateText, tv } from "../tokens/tokens";

export const NOTIFY_CARD_TYPE = "vi-notify-card";
export const NOTIFY_CARD_EDITOR = "vi-notify-card-editor";

export interface NotifyAlert {
  entity: string;
  /** Aktivní ve stavu (výchozí „on“), nad nebo pod hodnotou. */
  state?: string;
  above?: number;
  below?: number;
  name?: string;
  message?: string;
  icon?: string;
}

export interface NotifyCardConfig extends ModeCardConfig {
  /** Zdroje (výchozí všechny; opravy a aktualizace jen pro správce). */
  show?: Partial<Record<"notifications" | "repairs" | "updates" | "alerts", boolean>>;
  alerts?: NotifyAlert[];
  /** Nejvýš řádků, zbytek „+N dalších“ (výchozí 6). */
  max_rows?: number;
  /** Skrýt kartu, když nic není (výchozí ne – ukáže „Nic nového“; v editoru vždy vidět). */
  hide_empty?: boolean;
  /** Tlačítko Zavřít vše u dvou a víc oznámení (výchozí ano). */
  dismiss_all?: boolean;
}

export type NotifyKind = "notification" | "repair" | "update" | "alert";

export interface NotifyItem {
  kind: NotifyKind;
  id: string;
  title: string;
  message?: string;
  time?: string;
  icon: string;
  entity?: string;
  severity?: "error" | "warning";
}

interface PN {
  notification_id: string;
  title?: string;
  message?: string;
  created_at?: string;
}

/** Je vlastní upozornění aktivní? */
export function alertActive(hass: HomeAssistant | undefined, a: NotifyAlert): boolean {
  const st = hass?.states?.[a.entity];
  if (!st || ["unknown", "unavailable"].includes(st.state)) return false;
  const n = Number(st.state);
  if (a.above !== undefined || a.below !== undefined) return Number.isFinite(n) && (a.above === undefined || n > a.above) && (a.below === undefined || n < a.below);
  return st.state === (a.state ?? "on");
}

/** Dostupné aktualizace (update.* zapnuté, ne přeskočené). */
export function updateItems(hass: HomeAssistant | undefined, t: (k: string, v?: Record<string, string>) => string): NotifyItem[] {
  const out: NotifyItem[] = [];
  for (const [id, st] of Object.entries(hass?.states ?? {})) {
    if (!id.startsWith("update.") || st?.state !== "on") continue;
    const a = st.attributes ?? {};
    const title = String(a.title || a.friendly_name || id);
    const v = a.latest_version ? t("notify.update_to", { v: String(a.latest_version) }) : "";
    out.push({ kind: "update", id, title, message: [a.installed_version ? String(a.installed_version) : "", v].filter(Boolean).join(" → "), icon: "mdi:package-up", entity: id, time: st.last_changed });
  }
  return out;
}

/** Název opravy: titulek z HA (zástupné texty), jinak doména a id. */
export function repairTitle(hass: HomeAssistant | undefined, i: Record<string, unknown>): string {
  const ph = (i.translation_placeholders ?? {}) as Record<string, string>;
  const dom = String(i.issue_domain || i.domain || "");
  const loc = (hass as unknown as { localize?: (k: string, v?: Record<string, string>) => string } | undefined)?.localize;
  try {
    const s = loc?.(`component.${String(i.domain)}.issues.${String(i.translation_key)}.title`, ph);
    if (s) return s;
  } catch {
    /* překlad není načtený */
  }
  if (ph.title) return ph.title;
  return `${dom}: ${String(i.issue_id ?? "").replace(/[._]/g, " ")}`;
}

export class ViNotifyCard extends ViModeCard {
  private notes = new Map<string, PN>();
  private dismissSeq = new Map<string, number>();
  /** Počet událostí HA pro oznámení a celých výpisů: neúspěšné zavření nesmí vrátit, co HA mezitím změnilo. */
  private evSeq = new Map<string, number>();
  private snapRev = 0;
  private repairs: Record<string, unknown>[] = [];
  private unsub?: Promise<(() => Promise<void>) | undefined>;
  private subFor?: unknown;
  private repairsAt = 0;
  private openId?: string;
  private all = false;

  static getConfigElement(): HTMLElement {
    return document.createElement(NOTIFY_CARD_EDITOR);
  }

  static getStubConfig(): Record<string, unknown> {
    return {};
  }

  private get nc(): NotifyCardConfig {
    return (this.config ?? {}) as NotifyCardConfig;
  }

  private on(k: "notifications" | "repairs" | "updates" | "alerts"): boolean {
    if (this.nc.show?.[k] === false) return false;
    return k === "repairs" || k === "updates" ? this.hass?.user?.is_admin !== false : true;
  }

  /** Karta bez entity je vždy platná. */
  protected validateConfig(): string {
    return "";
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.stopSub();
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.subFor = undefined;
    this.requestUpdate();
  }

  private subGen = 0;
  private repairSeq = 0;

  private stopSub(): void {
    this.subGen++;   // zpožděné zprávy odhlášeného odběru už nic nepřepíšou
    const u = this.unsub;
    this.unsub = undefined;
    this.subFor = undefined;
    void u?.then((f) => f?.()).catch(() => undefined);
  }

  /** Odběr oznámení (jednou na spojení) a opravy (nejvýš jednou za minutu). */
  protected willUpdate(ch: PropertyValues): void {
    super.willUpdate?.(ch);
    const conn = this.hass?.connection;
    if (!this.on("notifications") && this.unsub) this.stopSub();
    if (this.isConnected && this.on("notifications") && conn && this.subFor !== conn) {
      this.stopSub();
      this.subFor = conn;
      if (!this.notes.size) this.notes = new Map(recall<[string, PN][]>("notify") ?? []);
      const gen = this.subGen;
      try {
        this.unsub = conn
          .subscribeMessage<{ type?: string; notifications?: Record<string, PN> }>((m) => (gen === this.subGen ? this.applyNotes(m) : undefined), { type: "persistent_notification/subscribe" })
          .catch(() => undefined);
      } catch {
        this.unsub = undefined;
      }
    }
    if (this.on("repairs") && this.hass?.callWS && Date.now() - this.repairsAt > 60000) {
      this.repairsAt = Date.now();
      if (!this.repairs.length) this.repairs = recall<typeof this.repairs>("repairs") ?? [];
      void this.loadRepairs();
    }
  }

  private applyNotes(m: { type?: string; notifications?: Record<string, PN> } | undefined): void {
    if (!m || typeof m !== "object") return;
    const list = Object.values(m.notifications ?? {}).filter((x) => x && typeof x === "object" && x.notification_id);
    if (m.type === "current") this.snapRev++;
    for (const x of list) this.evSeq.set(x.notification_id, (this.evSeq.get(x.notification_id) ?? 0) + 1);
    if (m.type === "current") this.notes = new Map(list.map((x) => [x.notification_id, x]));
    else if (m.type === "removed") list.forEach((x) => this.notes.delete(x.notification_id));
    else list.forEach((x) => this.notes.set(x.notification_id, x));
    remember("notify", [...this.notes]);
    // Evidence nesmí růst donekonečna: po aktualizaci notes zůstanou jen čítače ID, která na kartě ještě jsou.
    if (this.evSeq.size > 300) for (const k of [...this.evSeq.keys()]) if (!this.notes.has(k)) this.evSeq.delete(k);
    this.ver++;
    this.requestUpdate();
  }

  private async loadRepairs(): Promise<void> {
    const seq0 = this.repairSeq + 1;
    try {
      const h = this.hass;
      if (!h?.callWS) return;
      const seq = ++this.repairSeq;
      const r = await h.callWS<{ issues?: Record<string, unknown>[] }>({ type: "repairs/list_issues" });
      if (seq !== this.repairSeq) return;   // novější dotaz už běží
      this.repairs = Array.isArray(r?.issues) ? r.issues.filter((i) => i && !i.ignored && !i.dismissed_version) : [];
      remember("repairs", this.repairs);
    } catch {
      // Chyba starého dotazu nesmí smazat novější výsledek.
      if (seq0 === this.repairSeq) this.repairs = [];
    }
    this.ver++;
    this.requestUpdate();
  }

  /** Alerty a aktualizace se mění jen přes hass: karta je musí sledovat, jinak by se nepřekreslila. */
  protected watchedEntities() {
    const alerts = this.on("alerts") && Array.isArray(this.nc.alerts) ? this.nc.alerts.map((a) => a?.entity) : [];
    const ups = this.on("updates") ? Object.keys(this.hass?.states ?? {}).filter((id) => id.startsWith("update.")) : [];
    return [...super.watchedEntities(), ...alerts, ...ups];
  }

  private memo?: { states: unknown; ver: number; cfg: unknown; lang: unknown; list: NotifyItem[] };
  private ver = 0;

  /** Všechny položky, nejnovější nahoře (opravy s chybou úplně nahoře); počítá se jednou na změnu stavů. */
  items(): NotifyItem[] {
    const m = this.memo;
    if (m && m.states === this.hass?.states && m.ver === this.ver && m.cfg === this.config && m.lang === this.hass?.language) return m.list;
    const list = this.buildItems();
    this.memo = { states: this.hass?.states, ver: this.ver, cfg: this.config, lang: this.hass?.language, list };
    return list;
  }

  private buildItems(): NotifyItem[] {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const out: NotifyItem[] = [];
    if (this.on("alerts"))
      for (const a of Array.isArray(this.nc.alerts) ? this.nc.alerts : [])
        if (a?.entity && alertActive(this.hass, a)) {
          const st = this.hass?.states?.[a.entity];
          out.push({ kind: "alert", id: `alert:${a.entity}`, title: a.name || String(st?.attributes?.friendly_name ?? a.entity), message: a.message, icon: a.icon || "mdi:alert-circle-outline", entity: a.entity, time: st?.last_changed, severity: "warning" });
        }
    if (this.on("repairs"))
      for (const i of this.repairs)
        out.push({ kind: "repair", id: `repair:${String(i.domain)}:${String(i.issue_id)}`, title: repairTitle(this.hass, i), message: t("notify.repair_hint"), icon: "mdi:tools", time: String(i.created ?? ""), severity: i.severity === "error" || i.severity === "critical" ? "error" : "warning" });
    if (this.on("notifications"))
      for (const n of this.notes.values()) out.push({ kind: "notification", id: n.notification_id, title: n.title || t("notify.notification"), message: n.message, icon: "mdi:bell-outline", time: n.created_at });
    if (this.on("updates")) out.push(...updateItems(this.hass, t));
    const rank = (x: NotifyItem) => (x.severity === "error" ? 0 : x.kind === "alert" ? 1 : 2);
    return out.sort((a, b) => rank(a) - rank(b) || String(b.time ?? "").localeCompare(String(a.time ?? "")));
  }

  protected mainStatus(): EntityStatus {
    return this.items().length ? "on" : "off";
  }

  protected cardTitle(): string {
    return this.nc.name || this.t("notify.title");
  }

  protected headerIcon(icon: string): string {
    if (this.nc.icon) return icon;
    return this.items().length ? "mdi:bell-badge" : "mdi:bell-outline";
  }

  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    return key === "power_button" ? false : super.shown(key);
  }

  getCardSize(): number {
    return this.nc.layout === "compact" || this.nc.layout === "minimal" ? 1 : 3;
  }

  getGridOptions() {
    return withWidth(this.nc.width, { columns: autoColumns(320, "half"), min_columns: 4, rows: "auto" }, "half");
  }

  protected sectionDefaults(): CardSection[] {
    return ["more", "values"];
  }

  /** „3 nové“ / „Nic nového“; ve zjednodušené podobě nejnovější název. */
  protected stateText(): string {
    const list = this.items();
    const text = !list.length ? this.t("notify.nothing") : this.nc.layout === "compact" ? `${list.length} · ${list[0].title}` : this.t("notify.count", { n: String(list.length) });
    const own = this.nc.state_text;
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  protected minimalValue(): string | undefined {
    const n = this.items().length;
    return n ? String(n) : undefined;
  }

  protected minimalOffText(): string {
    return "0";
  }

  private async dismiss(x: NotifyItem): Promise<void> {
    if (x.kind !== "notification") return;
    const note = this.notes.get(x.id);
    const ev = this.evSeq.get(x.id) ?? 0;
    const snap = this.snapRev;
    const seq = (this.dismissSeq.get(x.id) ?? 0) + 1;
    this.dismissSeq.set(x.id, seq);
    this.notes.delete(x.id);
    this.ver++;
    this.requestUpdate();
    const ok = await this.callService("persistent_notification", "dismiss", { notification_id: x.id });
    // Mezitím přišla novější verze oznámení: vrácení staré kopie by ji přepsalo.
    // Novější pokus o zavření téhož oznámení rozhoduje o jeho osudu.
    if (ok || !note || this.notes.has(x.id) || this.dismissSeq.get(x.id) !== seq || (this.evSeq.get(x.id) ?? 0) !== ev || this.snapRev !== snap) return;
    this.notes.set(x.id, note);
    this.ver++;
    this.requestUpdate();
  }

  private async dismissAll(): Promise<void> {
    if (!(await this.confirmGate(this.t("notify.confirm_all"), false, { name: this.cardTitle() }))) return;
    const before = [...this.notes];
    const evs = new Map(this.evSeq);
    const snap = this.snapRev;
    this.notes.clear();
    this.ver++;
    this.requestUpdate();
    if (await this.callService("persistent_notification", "dismiss_all", {})) return;
    // Vrátí se jen oznámení, o kterých HA mezitím nic nehlásil (a výpis se nezměnil).
    const keep = this.snapRev === snap ? before.filter(([id]) => (this.evSeq.get(id) ?? 0) === (evs.get(id) ?? 0)) : [];
    this.notes = new Map([...keep, ...this.notes]);
    this.ver++;
    this.requestUpdate();
  }

  private open(x: NotifyItem): void {
    if (x.kind === "repair") void runHaAction({ action: "navigate", navigation_path: "/config/repairs" }, { el: this, hass: this.hass, name: x.title, confirmText: "" } as never);
    else if (x.entity) this.moreInfoOf(x.entity);
    else this.openId = this.openId === x.id ? undefined : x.id;
    this.ver++;
    this.requestUpdate();
  }

  private row(x: NotifyItem): TemplateResult {
    const open = this.openId === x.id;
    const when = x.time ? relTime(x.time, this.hass) : "";
    const p = press(() => this.open(x));
    return html`<div class="nt-row ${x.severity ?? ""} ${open ? "open" : ""}" role="listitem">
      <div class="nt-main" role="button" tabindex="0" aria-expanded=${x.kind === "notification" ? String(open) : nothing} @pointerdown=${p.down} @pointermove=${p.move} @pointerup=${p.up} @pointercancel=${p.up} @click=${p.click} @contextmenu=${p.contextmenu} @keydown=${p.keydown}>
        <span class="nt-ic"><vi-icon .icon=${x.icon} still></vi-icon></span>
        <span class="nt-txt">
          <span class="nt-title">${x.title}</span>
          ${x.message ? html`<span class="nt-msg">${x.message}</span>` : nothing}
          ${when ? html`<span class="nt-when">${when}</span>` : nothing}
        </span>
      </div>
      ${x.kind === "notification"
        ? html`<button type="button" class="nt-x" aria-label=${this.t("notify.dismiss")} title=${this.t("notify.dismiss")} @click=${() => void this.dismiss(x)}><vi-icon icon="mdi:close" still></vi-icon></button>`
        : nothing}
    </div>`;
  }

  protected extraPart(p: CardSection): unknown {
    if (p !== "more") return super.extraPart(p);
    const c = this.nc;
    if (c.layout === "compact" || c.layout === "minimal") return nothing;
    const list = this.items();
    if (!list.length) return html`<div class="nt-empty" role="status">${this.t("notify.nothing_long")}</div>`;
    const max = Number.isFinite(c.max_rows) && Number(c.max_rows) > 0 ? Number(c.max_rows) : 6;
    const shown = this.all ? list : list.slice(0, max);
    const rest = list.length - shown.length;
    const notes = list.filter((x) => x.kind === "notification").length;
    return html`<div class="nt" role="list" aria-label=${this.cardTitle()}>${shown.map((x) => this.row(x))}</div>
      ${rest > 0 || (this.all && list.length > max) || (notes >= 2 && c.dismiss_all !== false)
        ? html`<div class="nt-foot">
            ${rest > 0 ? html`<button type="button" class="nt-link" @click=${() => ((this.all = true), this.requestUpdate())}>${this.t("notify.more", { n: String(rest) })}</button>` : this.all && list.length > max ? html`<button type="button" class="nt-link" @click=${() => ((this.all = false), this.requestUpdate())}>${this.t("notify.less")}</button>` : html`<span></span>`}
            ${notes >= 2 && c.dismiss_all !== false ? html`<button type="button" class="nt-link" @click=${() => void this.dismissAll()}>${this.t("notify.dismiss_all")}</button>` : nothing}
          </div>`
        : nothing}`;
  }

  /** Skrytá prázdná karta (mimo editor). */
  protected renderCard(): TemplateResult {
    if (this.nc.hide_empty && !this.items().length && !inEditorPreview(this)) {
      this.style.display = "none";
      return html``;
    }
    this.style.removeProperty("display");
    return super.renderCard();
  }

  static styles = [
    ...ViModeCard.styles,
    css`
      :host {
        display: block;
      }
      .nt {
        display: grid;
        gap: 2px;
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
        overflow: hidden;
      }
      .nt-row {
        display: flex;
        align-items: stretch;
        min-height: 44px;
      }
      .nt-main {
        flex: 1;
        min-width: 0;
        display: flex;
        gap: ${tv("space-gap")};
        align-items: flex-start;
        padding: 8px 10px;
        cursor: pointer;
        border-radius: ${tv("radius-panel")};
      }
      .nt-main:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: calc(-1 * ${tv("focus-width")});
      }
      .nt-ic {
        flex: 0 0 auto;
        display: grid;
        place-items: center;
        width: 28px;
        height: 28px;
        color: ${tv("color-text-muted")};
        --vi-icon-size: 20px;
      }
      .nt-row.warning .nt-ic {
        color: ${stateText("status-warn")};
      }
      .nt-row.error .nt-ic {
        color: ${stateText("status-crit")};
      }
      .nt-txt {
        min-width: 0;
        display: grid;
        gap: 2px;
      }
      .nt-title {
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
        color: ${tv("color-text")};
        overflow-wrap: anywhere;
      }
      .nt-msg {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        overflow-wrap: anywhere;
        white-space: pre-line;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .nt-row.open .nt-msg {
        -webkit-line-clamp: unset;
        display: block;
      }
      .nt-when {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        opacity: 0.8;
      }
      .nt-x,
      .nt-link {
        font: inherit;
        color: ${tv("color-text-muted")};
        background: none;
        border: 0;
        cursor: pointer;
        border-radius: ${tv("radius-panel")};
      }
      .nt-x {
        flex: 0 0 44px;
        min-height: 44px;
        display: grid;
        place-items: center;
        --vi-icon-size: 18px;
      }
      .nt-x:hover,
      .nt-link:hover {
        color: ${tv("color-text")};
      }
      .nt-foot {
        display: flex;
        justify-content: space-between;
        gap: ${tv("space-gap")};
        margin-top: 4px;
      }
      .nt-link {
        min-height: 44px;
        padding: 0 8px;
        font-size: ${tv("font-size-small")};
      }
      .nt-empty {
        font-size: ${tv("font-size-status")};
        color: ${tv("color-text-muted")};
        padding: 4px 2px;
      }
    `,
  ];
}
