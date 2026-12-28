// Karta Časovač (vi-timer-card, „Vi final“ fáze 2.2, průzkum docs/vyzkum/casovac.md): pomocník timer.
// Velký odpočet s proužkem (proužek z Robota a Boostu Rekuperace, odpočet z karty Entity), vypínač = spustit / pozastavit,
// předvolby délek u nečinného časovače, u běžícího Pozastavit / Pokračovat, +1 min a Zrušit (sdílené předvolby).
// Po doběhnutí štítek Hotovo. Zjednodušená podoba: záhlaví a proužek; minimalistická: název a odpočet.
import { css, html, nothing, type PropertyValues } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import { timerLeft, timerText } from "./vi-entities-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, textPx, withWidth, type EntityStatus } from "../core/card-base";
import type { ActionItem, ResolvedItem } from "../core/entity-actions";
import { renderProgressBar } from "../parts/device-info";
import { minutesText } from "../parts/tv-guard";
import type { StatusChip } from "../parts/status-chips";
import { tv } from "../tokens/tokens";

export const TIMER_CARD_TYPE = "vi-timer-card";
export const TIMER_CARD_EDITOR = "vi-timer-card-editor";
export const TIMER_DURATIONS = [5, 10, 15, 30];

export interface TimerCardConfig extends ModeCardConfig {
  /** Předvolby délek v minutách (výchozí 5, 10, 15, 30). */
  durations?: number[];
  /** Kolik minut přidá tlačítko +; 0 = bez tlačítka (výchozí 1). */
  add_minutes?: number;
  /** Tlačítko Zrušit u běžícího časovače (výchozí ano). */
  cancel?: boolean;
  /** Jak dlouho po doběhnutí svítí štítek Hotovo, v sekundách (výchozí 120, 0 = vůbec). */
  done_seconds?: number;
}

/** Délky předvoleb z konfigurace (kladné, nejvýš 24 h, nejvýš 8). */
export function timerDurations(c: Pick<TimerCardConfig, "durations"> | undefined): number[] {
  const own = Array.isArray(c?.durations) ? c!.durations.map(Number).filter((x) => Number.isFinite(x) && x > 0 && x <= 1440) : [];
  return own.length ? own.slice(0, 8) : TIMER_DURATIONS;
}

/** Celková délka časovače v sekundách (atribut duration „H:MM:SS“). */
export function timerTotal(st: { attributes?: Record<string, unknown> } | undefined): number | undefined {
  const m = /^(-?\d+):(\d{2}):(\d{2})/.exec(String(st?.attributes?.duration ?? ""));
  if (!m) return undefined;
  const s = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  return s > 0 ? s : undefined;
}

export class ViTimerCard extends ViModeCard {
  private tick?: number;
  private doneAt?: number;
  private prevState?: string;

  static getConfigElement(): HTMLElement {
    return document.createElement(TIMER_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    return { entity: Object.keys(hass?.states ?? {}).find((id) => id.startsWith("timer.")) ?? "" };
  }

  /** Délky a tlačítka jsou krátká: ve výchozím stavu za sebou (Za sebou), ne pod sebou. */
  setConfig(config: TimerCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as TimerCardConfig;
    super.setConfig({ ...c, presets_layout: c.presets_layout ?? "inline" } as TimerCardConfig);
  }

  private get tc(): TimerCardConfig {
    return (this.config ?? {}) as TimerCardConfig;
  }

  private st() {
    return this.stateOf(this.tc.entity);
  }

  private left(): number | undefined {
    return timerLeft(this.st());
  }

  /** Doběhl před chvílí? HA hlásí last_transition „finished“ (novější HA); jinak karta viděla doběhnutí sama. */
  private done(): boolean {
    const keep = (this.tc.done_seconds ?? 120) * 1000;
    const st = this.st();
    if (keep <= 0 || st?.state !== "idle") return false;
    const lt = st.attributes?.last_transition;
    const at = lt === "finished" ? Date.parse(String(st.last_changed ?? "")) : lt ? NaN : this.doneAt;
    return !!at && Number.isFinite(at) && Date.now() - at < keep;
  }

  getCardSize(): number {
    return this.tc.layout === "compact" || this.tc.layout === "minimal" ? 1 : 3;
  }

  getGridOptions() {
    const c = this.tc;
    const name = this.cardTitle();
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(160, textPx(name, 15) + 40), "third"), min_columns: 4, rows: "auto" }, "third");
    return withWidth(c.width, { columns: autoColumns(52 + textPx(name, 18) + 160, "half"), min_columns: 6, rows: "auto" }, "half");
  }

  connectedCallback(): void {
    super.connectedCallback();
    // Po návratu na stránku znovu rozběhnout odpočet.
    if (this.hasUpdated) this.requestUpdate();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.stopTick();
  }

  private stopTick(): void {
    if (this.tick) clearInterval(this.tick);
    this.tick = undefined;
  }

  protected updated(ch: PropertyValues): void {
    super.updated(ch);
    const st = this.st();
    // Doběhnutí: z běhu do nečinnosti se zbývajícím časem ~0 (zrušení uprostřed se za Hotovo nepočítá).
    if (st && this.prevState === "active" && st.state === "idle" && (this.lastLeft ?? 99) <= 3) this.doneAt = Date.now();
    if (st?.state === "active") this.doneAt = undefined;
    this.prevState = st?.state;
    this.lastLeft = st?.state === "active" ? this.left() : undefined;
    const run = st?.state === "active" || this.done();
    if (run && !this.tick && this.isConnected) this.tick = window.setInterval(() => this.requestUpdate(), 1000);
    if (!run) this.stopTick();
  }

  private lastLeft?: number;

  protected headerIcon(icon: string): string {
    const c = this.tc;
    if (c.icon || typeof this.st()?.attributes?.icon === "string") return icon;
    return this.done() ? "mdi:timer-check-outline" : this.st()?.state === "active" ? "mdi:timer-sand" : "mdi:timer-outline";
  }

  protected tileAnim(main: ResolvedItem | undefined): ResolvedItem["animation"] | undefined {
    return main ? main.animation : "pulse";
  }

  protected sectionDefaults(): CardSection[] {
    return ["progress", "presets", "values"];
  }

  /** Vypínač: spustit (i pokračovat po pauze) / pozastavit. */
  protected async togglePower(): Promise<void> {
    const id = this.tc.entity;
    if (!id || !(await this.confirmPower(this.st()?.state === "active" ? "turn_off" : "turn_on"))) return;
    await this.callService("timer", this.st()?.state === "active" ? "pause" : "start", { entity_id: id });
  }

  /** Nečinný: délky; běží nebo stojí: Pozastavit / Pokračovat, +N min, Zrušit. */
  protected defaultPresets(): ActionItem[] {
    const c = this.tc;
    const s = this.st()?.state;
    if (!c.entity || !s || s === "unavailable" || s === "unknown") return [];
    if (s !== "active" && s !== "paused")
      return timerDurations(c).map((m) => ({ entity: c.entity, action: "start", value: m, name: minutesText(m, (k, v) => this.t(k, v)), hide_icon: true }) as ActionItem);
    const items: ActionItem[] = [
      s === "active"
        ? { entity: c.entity, action: "pause", name: this.t("timer.pause"), icon: "mdi:pause" }
        : { entity: c.entity, action: "start", name: this.t("timer.resume"), icon: "mdi:play" },
    ] as ActionItem[];
    const add = c.add_minutes ?? 1;
    // +N min: HA nedovolí timer.change nad původní délku, proto znovu spustit se zbývajícím časem + N.
    const left = this.left();
    if (add > 0 && s === "active" && left !== undefined) items.push({ entity: c.entity, action: "start", value: left / 60 + add, name: this.t("timer.add", { n: String(add) }), icon: "mdi:plus" } as ActionItem);
    if (c.cancel !== false) items.push({ entity: c.entity, action: "reset", name: this.t("timer.cancel"), icon: "mdi:close" } as ActionItem);
    return items;
  }

  /** Předvolby délek nesvítí jako vybrané (nejsou to režimy). */
  protected presetText(r: ResolvedItem): string | undefined {
    return r.action === "start" || r.action === "pause" || r.action === "reset" ? "" : super.presetText(r);
  }

  protected extraPart(p: CardSection): unknown {
    if (p !== "progress") return super.extraPart(p);
    const c = this.tc;
    if ((c.elements as Record<string, boolean> | undefined)?.progress === false || c.layout === "minimal") return nothing;
    const st = this.st();
    if (!st || st.state === "unavailable" || st.state === "unknown") return nothing;
    const left = this.left();
    const total = timerTotal(st);
    const s = st.state;
    const pct = s === "idle" ? (this.done() ? 0 : 100) : total && left !== undefined ? (left / total) * 100 : 0;
    const big = this.done() ? this.t("timer.done") : timerText(left);
    const of = total && s !== "idle" ? this.t("timer.of", { t: timerText(total) }) : s === "idle" && !this.done() ? this.t("timer.ready") : "";
    return html`<div class="tm ${s}" part="countdown">
      ${c.layout === "compact" ? nothing : html`<div class="tm-row"><span class="tm-left" role="timer" aria-live="off">${big}</span>${of ? html`<span class="tm-of">${of}</span>` : nothing}</div>`}
      ${renderProgressBar({ label: this.t("timer.left"), text: big, pct, bare: true })}
    </div>`;
  }

  protected minimalValue(): string | undefined {
    const s = this.st()?.state;
    return this.done() ? this.t("timer.done") : s === "active" || s === "paused" ? timerText(this.left()) : undefined;
  }

  protected minimalOffText(): string {
    return timerText(this.left());
  }

  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const st = this.st();
    const left = this.left();
    let text: string;
    if (this.done()) text = this.t("timer.done");
    else if (st?.state === "active") text = this.t("timer.running", { t: timerText(left) });
    else if (st?.state === "paused") text = this.t("timer.paused", { t: timerText(left) });
    else text = this.t("timer.idle");
    const own = this.tc.state_text;
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  protected extraChips(): StatusChip[] {
    const out = [...super.extraChips()];
    if (this.done() && this.tc.entity) out.push({ kind: "custom", entity: this.tc.entity, name: this.t("timer.done"), icon: "mdi:bell-ring", color: "var(--vi-status-warn, #ffb43a)", show: "always" });
    return out;
  }

  static styles = [
    ...ViModeCard.styles,
    css`
      :host {
        display: block;
      }
      .tm {
        display: grid;
        gap: ${tv("space-gap")};
      }
      .tm-row {
        display: flex;
        align-items: baseline;
        gap: ${tv("space-gap")};
        flex-wrap: wrap;
      }
      .tm-left {
        font-size: calc(${tv("font-size-value")} * 1.6);
        font-weight: ${tv("font-weight-number")};
        font-variant-numeric: tabular-nums;
        line-height: 1.1;
        color: ${tv("color-text")};
      }
      .tm.idle .tm-left {
        color: ${tv("color-text-muted")};
      }
      .tm-of {
        font-size: ${tv("font-size-status")};
        color: ${tv("color-text-muted")};
      }
      @media (prefers-reduced-motion: reduce) {
        .tm .rb-bar span {
          transition: none;
        }
      }
    `,
  ];
}
