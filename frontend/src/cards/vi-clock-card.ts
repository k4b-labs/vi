// Karta Hodiny a hlavička (vi-clock-card, „Vi final“ fáze 10, průzkum docs/vyzkum/hodiny.md): velký čas, datum,
// pozdrav podle denní doby se jménem uživatele a teplota z entity počasí – hlavička nástěnného tabletu.
// Celá ze sdílené kostry ViModeCard (záhlaví, štítky, Další hodnoty, předvolby, ťuknutí, podoby); čas, datum,
// 12/24 h a překreslení na začátku minuty ze sdíleného dílu core/clock.ts (i Počasí – hodiny v záhlaví),
// ikona a stav počasí z core/weather.ts. Entita není povinná.
import { css, html, nothing } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, withWidth, type EntityStatus } from "../core/card-base";
import type { ActionItem } from "../core/entity-actions";
import { ClockTicker, clockDate, clockHour, clockLang, clockParts, greetingKey, hour12, type DateStyle, type HourFormat } from "../core/clock";
import { isCondition, weatherIcon } from "../core/weather";
import { tv } from "../tokens/tokens";

export const CLOCK_CARD_TYPE = "vi-clock-card";
export const CLOCK_CARD_EDITOR = "vi-clock-card-editor";

export interface ClockCardConfig extends ModeCardConfig {
  /** Entita počasí: ikona v záhlaví, teplota a stav vedle času. */
  weather_entity?: string;
  /** Pozdrav podle denní doby jako název (výchozí ano; vlastní název má přednost). */
  greeting?: boolean;
  /** Jméno v pozdravu (výchozí ano). */
  greeting_name?: boolean;
  /** Sekundy (výchozí ne). */
  seconds?: boolean;
  /** 12 / 24 h; auto = profil uživatele HA, jinak jazyk. */
  hour_format?: HourFormat;
  /** Datum: dlouhé, krátké, žádné. */
  date?: DateStyle;
  /** Časové pásmo IANA (např. Europe/London); prázdné = čas zařízení. */
  time_zone?: string;
}

export class ViClockCard extends ViModeCard {
  private ticker = new ClockTicker(() => this.requestUpdate());

  static getConfigElement(): HTMLElement {
    return document.createElement(CLOCK_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const wx = Object.keys(hass?.states ?? {}).find((id) => id.startsWith("weather."));
    return wx ? { weather_entity: wx } : {};
  }

  private get cc(): ClockCardConfig {
    return (this.config ?? {}) as ClockCardConfig;
  }

  protected validateConfig(): string {
    return "";
  }

  private now(): Date {
    return new Date();
  }

  private lng(): string {
    return clockLang(this.hass);
  }

  private wx() {
    const id = this.cc.weather_entity;
    const st = id ? this.hass?.states?.[id] : undefined;
    return st && st.state !== "unavailable" && st.state !== "unknown" ? st : undefined;
  }

  private temp(): string | undefined {
    const st = this.wx();
    const t = Number(st?.attributes?.temperature);
    if (!st || !Number.isFinite(t)) return undefined;
    return `${Math.round(t).toLocaleString(this.lng())}${String(st.attributes?.temperature_unit ?? "°").replace(/^°.*$/, "°")}`;
  }

  private condition(): string {
    const st = this.wx();
    if (!st) return "";
    return isCondition(st.state) ? this.t(`weather.c_${st.state}`) : st.state;
  }

  private greeting(): string {
    const key = greetingKey(clockHour(this.now(), this.cc.time_zone));
    const name = this.cc.greeting_name === false ? "" : String(this.hass?.user?.name ?? "").trim().split(/\s+/)[0];
    return name ? this.t(`clock.hi_${key}_name`, { name }) : this.t(`clock.hi_${key}`);
  }

  private timeParts() {
    const c = this.cc;
    return clockParts(this.now(), this.lng(), { seconds: this.secondsShown(), timeZone: c.time_zone, h12: hour12(this.hass, c.hour_format) });
  }

  private timeText(): string {
    const p = this.timeParts();
    return p.suffix ? `${p.main} ${p.suffix}` : p.main;
  }

  private dateText(style?: DateStyle): string {
    return clockDate(this.now(), this.lng(), style ?? this.cc.date ?? "long", this.cc.time_zone);
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.ticker.start(this.secondsShown());
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.ticker.stop();
  }

  /** Sekundy jen ve velkém čase (zjednodušená a minimalistická podoba je nemají). */
  private secondsShown(): boolean {
    return this.cc.seconds === true && this.cc.layout !== "compact" && this.cc.layout !== "minimal";
  }

  setConfig(config: ClockCardConfig): void {
    super.setConfig(config);
    if (this.isConnected) this.ticker.start(this.secondsShown());
  }

  /** Karta „svítí“ vždy (žádný vypínač); bez entity počasí není co hlásit jako nedostupné. */
  protected mainStatus(): EntityStatus {
    return "on";
  }

  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    if (key === "power_button") return false;
    return super.shown(key);
  }

  protected headerIcon(icon: string): string {
    if (this.cc.icon) return icon;
    const st = this.wx();
    return st ? weatherIcon(st.state) : "vi:clock";
  }

  /** Normální podoba: pozdrav (nebo název) a pod ním datum; zjednodušená a minimalistická: čas v názvu. */
  protected cardTitle(): string {
    const c = this.cc;
    if (c.layout === "compact" || c.layout === "minimal") return this.timeText();
    if (c.name) return c.name;
    return c.greeting === false ? this.dateText() : this.greeting();
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected stateText(_s: EntityStatus): string {
    const c = this.cc;
    const compact = c.layout === "compact" || c.layout === "minimal";
    // Bez pozdravu je datum v názvu; pod ním pak stav počasí.
    const date = compact ? this.dateText() : c.greeting === false && !c.name ? this.condition() : this.dateText();
    const wx = compact && this.temp() ? `${this.temp()} ${this.condition()}`.trim() : "";
    const text = [date, wx].filter(Boolean).join(" · ");
    const own = c.state_text;
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  protected sectionDefaults(): CardSection[] {
    return ["clock", "values", "presets"];
  }

  protected defaultPresets(): ActionItem[] {
    return [];
  }

  protected extraPart(p: CardSection): unknown {
    if (p !== "clock") return super.extraPart(p);
    const c = this.cc;
    if ((c.elements as Record<string, boolean> | undefined)?.clock === false || c.layout === "compact" || c.layout === "minimal") return nothing;
    const t = this.timeParts();
    const temp = this.temp();
    const sec = this.secondsShown() ? /^(.*\d)([:.]\d{2})$/.exec(t.main) : null;
    return html`<div class="ck" part="clock">
      <time class="ck-time" aria-live="off">${sec ? html`${sec[1]}<span class="ck-sec">${sec[2]}</span>` : t.main}${t.suffix ? html`<span class="ck-ampm">${t.suffix}</span>` : nothing}</time>
      ${temp && (c.elements as Record<string, boolean> | undefined)?.weather !== false
        ? html`<div class="ck-wx"><span class="ck-temp">${temp}</span><span class="ck-cond">${this.condition()}</span></div>`
        : nothing}
    </div>`;
  }

  /** Minimalistická podoba: čas jako název a teplota jako hodnota. */
  protected minimalValue(): string | undefined {
    return this.temp();
  }

  protected minimalOffText(): string {
    return this.temp() ?? "";
  }

  getCardSize(): number {
    return this.cc.layout === "compact" || this.cc.layout === "minimal" ? 1 : 3;
  }

  getGridOptions() {
    const c = this.cc;
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(180, "third"), min_columns: 4, rows: "auto" }, "third");
    return withWidth(c.width, { columns: 12, min_columns: 6, rows: "auto" }, "half");
  }

  static styles = [
    ...ViModeCard.styles,
    css`
      :host {
        display: block;
      }
      .ck {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: ${tv("space-gap")};
        flex-wrap: wrap;
        min-width: 0;
      }
      .ck-time {
        font-size: calc(${tv("font-size-value")} * 2.6);
        font-weight: ${tv("font-weight-number")};
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.02em;
        line-height: 1;
        color: ${tv("color-text")};
        white-space: nowrap;
      }
      .ck-sec,
      .ck-ampm {
        font-size: 0.42em;
        color: ${tv("color-text-muted")};
        margin-inline-start: 0.12em;
        letter-spacing: 0;
      }
      .ck-wx {
        display: grid;
        justify-items: end;
        min-width: 0;
        text-align: end;
      }
      .ck-temp {
        font-size: calc(${tv("font-size-value")} * 1.3);
        font-weight: ${tv("font-weight-number")};
        line-height: 1.1;
        color: ${tv("color-text")};
      }
      .ck-cond {
        font-size: ${tv("font-size-status")};
        color: ${tv("color-text-muted")};
        overflow-wrap: anywhere;
      }
      @container (min-width: 560px) {
        .ck-time {
          font-size: calc(${tv("font-size-value")} * 3.4);
        }
      }
      @container (max-width: 300px) {
        .ck-time {
          font-size: calc(${tv("font-size-value")} * 2);
        }
      }
    `,
  ];
}
