// Univerzální karta (vi-template-card, „Vi final“ fáze 2.10, průzkum docs/vyzkum/univerzalni.md): texty, ikona a barva
// ze šablon HA (jako Mushroom template), „aktivní“ podle šablony, k tomu vše ze sdílené kostry ViModeCard (hodnoty,
// předvolby, posuvník, štítky, ťuknutí a podržení, podoby). Šablony vykresluje server (sdílený díl core/templates.ts).
// Proměnné šablon: entity (entita karty), user (jméno uživatele), config.
import { css, html, nothing } from "lit";
import { ViModeCard, blockItems, cardBlocks, type CardBlock, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, withWidth, type EntityStatus } from "../core/card-base";
import type { ActionItem, ResolvedItem } from "../core/entity-actions";
import { TemplateWatch, isTemplate, truthy } from "../core/templates";
import { OFF_TIMER_MAX, OFF_TIMER_NEVER, offTimerNever, offTimes, renderOffTimer } from "../parts/off-timer";
import { tvGuardStyles } from "../parts/tv-guard";

export const TEMPLATE_CARD_TYPE = "vi-template-card";
export const TEMPLATE_CARD_EDITOR = "vi-template-card-editor";

/** Vypnout za (parts/off-timer.ts): karta zapíše délku a konec do pomocníků a zapne entitu, vypnutí dělá automatizace v HA. */
export interface OffTimerConfig {
  /** Pomocník Datum a čas s koncem odpočtu (input_datetime s datem i časem). */
  end?: string;
  /** Pomocník Číslo s délkou v minutách (nepovinný). */
  minutes?: string;
  /** Délky v nabídce v minutách (výchozí 30, 60, 90, 120). */
  times?: number[];
  /** Název řádku (výchozí Vypnout za). */
  name?: string;
  /** Ptát se před zrušením odpočtu (výchozí ano). */
  confirm?: boolean;
  /** Co udělá zrušení odpočtu: `off` entitu vypne (výchozí), `keep` ji nechá zapnutou bez odpočtu. */
  cancel?: "off" | "keep";
}

export interface TemplateCardConfig extends ModeCardConfig {
  /** Hlavní text (název). */
  primary?: string;
  /** Vedlejší text (stav). */
  secondary?: string;
  /** Ikona (text nebo šablona, např. mdi:door-open). */
  icon?: string;
  /** Barva ikony (#hex, rgb(), název barvy nebo šablona). */
  icon_color?: string;
  /** Karta „svítí“ (šablona: true / on / 1); bez ní podle stavu entity. */
  active?: string;
  /** Řádek Vypnout za s výběrem délky a odpočtem (jen s entitou, která jde zapnout). */
  off_timer?: OffTimerConfig;
}

/** Barva z výsledku šablony: #hex, rgb()/hsl(), var(), název CSS barvy; jinak nic. */
export function safeColor(v: string): string | undefined {
  const s = v.trim();
  if (/^#[0-9a-f]{3,8}$/i.test(s) || /^(rgb|rgba|hsl|hsla)\([\d\s.,%/-]+\)$/i.test(s) || /^var\(--[a-z0-9-]+(,[^;{}]*)?\)$/i.test(s) || /^[a-z]{3,20}$/i.test(s)) return s;
  return undefined;
}

export class ViTemplateCard extends ViModeCard {
  private tpl = new TemplateWatch(() => this.requestUpdate());

  static getConfigElement(): HTMLElement {
    return document.createElement(TEMPLATE_CARD_EDITOR);
  }

  static getStubConfig(): Record<string, unknown> {
    return { primary: "{{ user }}", secondary: "{{ now().strftime('%H:%M') }}", icon: "mdi:home" };
  }

  private get tc(): TemplateCardConfig {
    return (this.config ?? {}) as TemplateCardConfig;
  }

  protected validateConfig(): string {
    return "";
  }

  connectedCallback(): void {
    super.connectedCallback();
    // Odpočet Vypnout za běží po sekundách; jindy se karta zbytečně nepřekresluje.
    this.tick = window.setInterval(() => {
      if (!this.offLeft() && !this.offRan) return;
      this.offRan = this.offLeft() > 0;
      this.requestUpdate();
    }, 1000);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearInterval(this.tick);
    this.tpl.clear();
  }

  private tick?: number;
  private offRan = false;

  /** Zbývající sekundy odpočtu; 0 = neběží (vypnutá entita nebo konec v minulosti). */
  private offLeft(now = Date.now()): number {
    const { entity, off_timer: o } = this.tc;
    if (!entity || !o?.end || this.hass?.states?.[entity]?.state !== "on") return 0;
    const end = Number(this.hass?.states?.[o.end]?.attributes?.timestamp) * 1000;
    if (offTimerNever(end / 1000)) return 0;
    return end > now ? Math.ceil((end - now) / 1000) : 0;
  }

  private async pickOff(m: number): Promise<void> {
    const { entity, off_timer: o } = this.tc;
    if (!entity || !o?.end) return;
    const domain = entity.split(".")[0];
    if (m <= 0) {
      const keep = o.cancel === "keep";
      if (o.confirm !== false && !(await this.confirm.ask(this.t(keep ? "audio.guard_cancel_ask" : "audio.guard_cancel_off_ask")))) return;
      if (!keep) {
        await this.callService(domain, "turn_off", { entity_id: entity });
        return;
      }
      // Jen zrušit odpočet, entita zůstane zapnutá (stejně jako u Televize).
      await this.callService("input_datetime", "set_datetime", { entity_id: o.end, timestamp: OFF_TIMER_NEVER });
      return;
    }
    // Odpočet entitu zapne: platí i potvrzení zapnutí u karty (koment O362).
    if (this.hass?.states?.[entity]?.state !== "on" && !(await this.confirmPower("turn_on"))) return;
    const min = Math.max(1, Math.round(m));
    // Nejdřív délka a konec, pak zapnout: automatizace v HA už najde správné hodnoty.
    if (o.minutes && !(await this.callService("input_number", "set_value", { entity_id: o.minutes, value: min }))) return;
    if (!(await this.callService("input_datetime", "set_datetime", { entity_id: o.end, timestamp: Math.floor(Date.now() / 1000) + min * 60 }))) return;
    if (this.hass?.states?.[entity]?.state !== "on") await this.callService(domain, "turn_on", { entity_id: entity });
  }

  protected extraPart(p: CardSection): unknown {
    if (p !== "offtimer") return super.extraPart(p);
    const { entity, off_timer: o, layout } = this.tc;
    const st = entity ? this.hass?.states?.[entity] : undefined;
    // Pomocník jen s časem (bez data) nejde použít: konec by neplatil jednou, ale každý den.
    if (!st || !o?.end || !this.hass?.states?.[o.end] || this.hass.states[o.end].attributes?.has_date === false || layout === "compact") return nothing;
    const num = o.minutes ? this.hass.states[o.minutes] : undefined;
    const max = Math.min(OFF_TIMER_MAX, Number(num?.attributes?.max) || OFF_TIMER_MAX);
    const { row, bar } = renderOffTimer({
      host: this,
      id: "tp-off",
      t: (k, v) => this.t(k, v),
      label: o.name || this.t("audio.guard_timer"),
      left: this.offLeft(),
      cancelLabel: o.cancel === "keep" ? undefined : this.t("audio.guard_cancel_off"),
      minutes: Number(num?.state) || 0,
      times: offTimes(o.times, max),
      max,
      canEdit: st.state !== "unavailable" && !this.controlDenied(),
      onPick: (m) => void this.pickOff(m),
    });
    return html`<div class="tvguard" part="off-timer">${row}${bar}</div>`;
  }

  protected sectionDefaults(classicDial: boolean, verticalDial: boolean): CardSection[] {
    return ["offtimer", ...super.sectionDefaults(classicDial, verticalDial)];
  }

  private vars(): Record<string, unknown> {
    return { entity: this.tc.entity ?? "", user: this.hass?.user?.name ?? "" };
  }

  private val(s: string | undefined): string {
    return this.tpl.value(this.hass, s, this.vars());
  }

  /** Šablony karty se změnou nastavení: odběry nepoužívaných šablon se zruší. */
  setConfig(config: TemplateCardConfig): void {
    super.setConfig(config);
    const c = (config ?? {}) as TemplateCardConfig;
    const names = [...(Array.isArray(c.presets) ? c.presets : []), ...cardBlocks(c.blocks).flatMap((b) => blockItems<ActionItem>(b))].map((p) => (p as ActionItem | undefined)?.name);
    this.tpl.keep(new Set([c.primary, c.secondary, c.icon, c.icon_color, c.active, ...names].filter(isTemplate)), this.vars());
  }

  /** Název tlačítka ze šablony, např. „Svítí {{ … }}“ (koment O310). */
  private named(items: ActionItem[]): ActionItem[] {
    return items.map((p) => (isTemplate(p?.name) ? { ...p, name: this.val(p.name) || "…" } : p));
  }

  protected limitPresets(items: ActionItem[]): ActionItem[] {
    return this.named(super.limitPresets(items));
  }

  protected renderBlock(b: CardBlock): unknown {
    return super.renderBlock(b.kind === "presets" ? { ...b, items: this.named(blockItems<ActionItem>(b)) } : b);
  }

  protected cardTitle(): string {
    const c = this.tc;
    if (c.primary !== undefined && c.primary !== "") return this.val(c.primary);
    return c.name || (c.entity ? super.cardTitle() : "");
  }

  protected stateText(s: EntityStatus): string {
    const c = this.tc;
    if (c.secondary !== undefined && c.secondary !== "") return this.val(c.secondary);
    return c.entity ? super.stateText(s) : "";
  }

  protected headerIcon(icon: string): string {
    const c = this.tc;
    if (isTemplate(c.icon)) return this.val(c.icon) || "mdi:help-circle-outline";
    return icon;
  }

  protected mainStatus(): EntityStatus {
    const c = this.tc;
    if (c.active !== undefined && c.active !== "") return truthy(this.val(c.active)) ? "on" : "off";
    if (!c.entity) return c.primary || c.secondary ? "off" : "none";
    return super.mainStatus();
  }

  /** Barva ikony záhlaví ze šablony (jinak barva světla jako všude). */
  protected look(r: Pick<ResolvedItem, "entity" | "tint">): { light?: string; level: number } {
    const base = super.look(r);
    const c = this.tc;
    if (!c.icon_color || r.entity !== c.entity) return base;
    const col = safeColor(this.val(c.icon_color));
    return col ? { light: col, level: 1 } : base;
  }

  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    if (key === "power_button" && (!this.tc.entity || this.tc.elements?.power_button !== true)) return false;
    return super.shown(key);
  }

  /** Předvolby jen ty, které uživatel zadá (žádné výchozí Pomalu / Středně / Rychle). */
  protected defaultPresets(): ActionItem[] {
    return [];
  }

  getCardSize(): number {
    return this.tc.layout === "compact" || this.tc.layout === "minimal" ? 1 : 2;
  }

  getGridOptions() {
    // Text šablony dorazí až po vykreslení, šířka se proto neodvozuje z textu: celá šířka sekce, minimalistická třetina.
    const c = this.tc;
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(180, "third"), min_columns: 4, rows: "auto" }, "third");
    return withWidth(c.width, { columns: 12, min_columns: 6, rows: "auto" }, "half");
  }

  /** Minimalistická podoba: krátký vedlejší text (hodnota) vedle názvu; delší by název vytlačil, pak jen název. */
  protected minimalValue(): string | undefined {
    const s = this.stateText(this.mainStatus());
    return s && s.length <= 10 ? s : undefined;
  }

  protected minimalOffText(): string {
    return this.minimalValue() ?? "";
  }

  static styles = [
    ...ViModeCard.styles,
    tvGuardStyles,
    css`
      :host {
        display: block;
      }
    `,
  ];
}

export type { HomeAssistant };
