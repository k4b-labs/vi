// Karta Počasí (vi-weather-card, 8. 12. 2026, průzkum docs/vyzkum/pocasi.md). Postavená na kartě Režim
// (dědí, nic se nekopíruje): záhlaví se stavem, štítky (déšť, výstrahy), Další hodnoty, přepínače,
// ťuknutí a podržení, podoby. Nové: velká teplota v záhlaví, pás hodin se srážkami, dny s pruhem
// teplot (ťuknutí na den ukáže jeho hodiny) a radar z entity camera / image.
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViModeCard, modeTextSpecs, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import type { ActionItem } from "../core/entity-actions";
import type { StatusChip } from "../parts/status-chips";
import { rainSoon } from "../parts/rain-chip";
import { chartRange, chartStyles, renderChart, type ChartSeries } from "../parts/chart";
import { graphYPercent } from "../parts/graph";
import type { TextSpec } from "../core/text-styles";
import type { ValueItem } from "../core/value-items";
import { autoColumns, textPx, withWidth, type CardWidth, type EntityStatus } from "../core/card-base";
import { press } from "../parts/press";
import { snapshotUrl } from "../parts/camera-view";
import { MinuteLoader, WeatherLoader, WEATHER_VALUES, customIcon, dayKey, defaultWeatherValues, iconFolder, isCondition, nextHourRain, sampleHours, weatherDays, weatherIcon, windFrom, type WeatherDay, type WeatherPoint } from "../core/weather";
import { stateText as colorText, tv } from "../tokens/tokens";
import { clockDate, clockTime, hour12 } from "../core/clock";

export const WEATHER_CARD_TYPE = "vi-weather-card";
export const WEATHER_CARD_EDITOR = "vi-weather-card-editor";
export const DEFAULT_HOURS = 12;
export const DEFAULT_DAYS = 5;

export interface WeatherCardConfig extends ModeCardConfig {
  /** Vlastní venkovní čidlo místo teploty z předpovědi. */
  temperature_entity?: string;
  /** Radar nebo mapa srážek (camera / image). */
  radar_entity?: string;
  /** Počet hodin v pásu (výchozí 12). */
  hours?: number;
  /** Počet dní (výchozí 5). */
  days?: number;
  /** Hodiny i dny pod sebou (výchozí), nebo přepínač Hodiny | Dny. */
  forecast_view?: "both" | "switch";
  /** Co je v přepínači vlevo a ukáže se první (výchozí hodiny). */
  forecast_first?: "hourly" | "daily";
  /** Přepínač Hodiny / Dny: samo střídat po N sekundách (nástěnný tablet); ťuknutí odpočet obnoví. */
  forecast_cycle?: number;
  /** Dny po řádcích (výchozí), po sloupcích jako hodiny (koment 607), nebo graf (návrh 43). */
  days_style?: "rows" | "columns" | "graph";
  /** Hodiny po sloupcích (výchozí), po řádcích (koment 611), nebo graf (návrh 43). */
  hours_style?: "rows" | "columns" | "graph";
  /** Dny až od zítřka (návrh 43). */
  skip_today?: boolean;
  /** Zdroj deště po minutách: počasí OpenWeatherMap, nebo senzor se seznamem v atributu (návrh 43). */
  minutes_entity?: string;
  /** Ikona v záhlaví se hýbe, i když jsou animace ikon vypnuté (návrh 43). */
  animated_icon?: boolean;
  /** Vlastní sada ikon: složka v www se soubory podle stavu (návrh 43). */
  icon_folder?: string;
  /** Místo názvu hodiny a místo podtitulu datum (návrh 43). */
  header_clock?: boolean;
  /** Sloupce, které se nevejdou: kolotoč (výchozí), false = zalomit do dalších řádků (koment 614). */
  hours_carousel?: boolean;
  days_carousel?: boolean;
  /** Desetinná místa teploty (výchozí 0). */
  decimals?: number;
  /** Srážky v předpovědi: milimetry, jinak procenta (výchozí), jen jedno z nich. */
  rain_value?: "auto" | "amount" | "chance";
  /** Pod hodinami srážky (výchozí), nebo vítr. */
  hour_detail?: "rain" | "wind";
  elements?: ModeCardConfig["elements"] & { temp?: boolean; hourly?: boolean; daily?: boolean; rain?: boolean; rain_note?: boolean; map?: boolean; sun?: boolean; hour_tap?: boolean };
}

/** Nejmenší šířka: minimalistická čtvrtina, zjednodušená třetina, jinak polovina. */
export function weatherMinWidth(c: Pick<WeatherCardConfig, "layout"> | undefined): CardWidth {
  return c?.layout === "minimal" ? "quarter" : c?.layout === "compact" ? "third" : "half";
}

/** Údaj počasí s českým názvem, jednotkou a ikonou (karta i editor). */
export function weatherValue(v: ValueItem, attrs: Record<string, unknown> | undefined, t: (k: string) => string, lang: string): ValueItem {
  const def = !v.entity && v.attribute ? WEATHER_VALUES[v.attribute] : undefined;
  if (!def) return v;
  const unit = def.unitAttr ? String(attrs?.[def.unitAttr] ?? "") : (def.unit ?? "");
  const from = v.attribute === "wind_speed" ? windFrom(attrs?.wind_bearing, lang) : "";
  return {
    ...v,
    name: v.name || [t(`weather.v_${v.attribute}`), from].filter(Boolean).join(" "),
    unit: v.unit ?? (unit || undefined),
    icon: v.icon || def.icon,
  };
}

/** Texty karty pro Vzhled → Písmo. */
export function weatherTextSpecs(c: WeatherCardConfig): TextSpec[] {
  const base = modeTextSpecs({ ...c, dial_entity: undefined, slider_entity: undefined });
  const normal = c.layout !== "compact" && c.layout !== "minimal";
  return [
    ...base,
    ...(c.layout === "minimal" ? [] : [{ id: "temp", label: "weather.text_temp", selector: ".wx-temp", sizeToken: "font-size-value", weightToken: "font-weight-number" } as TextSpec]),
    ...(normal
      ? ([
          { id: "hour", label: "weather.text_hour", selector: ".wx-hour b, .wx-htemp", sizeToken: "font-size-body", weightToken: "font-weight-number" },
          { id: "day", label: "weather.text_day", selector: ".wx-dname, .wx-hi", sizeToken: "font-size-body", weightToken: "font-weight-label" },
        ] as TextSpec[])
      : []),
  ];
}

export class ViWeatherCard extends ViModeCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(WEATHER_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    return { entity: Object.keys(hass?.states ?? {}).find((id) => id.startsWith("weather.")) ?? "" };
  }

  private loader = new WeatherLoader(() => this.requestUpdate());
  private minutes = new MinuteLoader(() => this.requestUpdate());
  private timer?: number;
  /** Den vybraný ťuknutím: pás hodin ukazuje jeho hodiny. */
  private day?: string;
  /** Hodina vybraná ťuknutím: pod ní se ukážou její podrobnosti (koment 617). */
  private hour?: number;
  /** Přepínač Hodiny | Dny. */
  private tab: "hourly" | "daily" = "hourly";
  private cycleTimer?: number;
  private cycleEvery = 0;
  /** Pásy sloupců se přepočítají i při změně šířky karty. */
  private resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => this.fitStrips());

  setConfig(config: WeatherCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as WeatherCardConfig;
    // Počasí nemá kruhový ovladač, posuvník ani vypínač.
    super.setConfig({
      ...c,
      dial_entity: undefined,
      slider_entity: undefined,
      presets_layout: c.presets_layout ?? "inline",
      elements: { ...(c.elements ?? {}), power_button: false },
    } as WeatherCardConfig);
    this.day = undefined;
    this.hour = undefined;
    // Jen při změně volby, ať jiná úprava v editoru záložku nepřepne.
    if (this.tabs()[0] !== this.first) this.tab = this.first = this.tabs()[0];
  }

  private first: "hourly" | "daily" = "hourly";

  private tabs(): ("hourly" | "daily")[] {
    return this.wc.forecast_first === "daily" ? ["daily", "hourly"] : ["hourly", "daily"];
  }

  private get wc(): WeatherCardConfig {
    return (this.config ?? {}) as WeatherCardConfig;
  }

  private small(): boolean {
    return this.wc.layout === "compact" || this.wc.layout === "minimal";
  }

  getCardSize(): number {
    const c = this.wc;
    return c.layout === "minimal" ? 1 : c.layout === "compact" ? 2 : 6;
  }

  getGridOptions() {
    const c = this.wc;
    const min = weatherMinWidth(c);
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(120, textPx(this.cardTitle(), 15) + 40), "quarter"), min_columns: 3, rows: "auto" }, min);
    const need = c.layout === "compact" ? Math.max(260, 52 + 120 + textPx(this.cardTitle(), 20)) : 360;
    return withWidth(c.width, { columns: autoColumns(need, min), min_columns: c.layout === "compact" ? 4 : 6, rows: "auto" }, min);
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.tick();
    if (this.hasUpdated) this.requestUpdate();
    this.resize?.observe(this);
  }

  /** Překreslení na začátku každé minuty: předpověď, radar i hodiny v záhlaví. */
  private tick(): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.requestUpdate();
      this.tick();
    }, 60_050 - (Date.now() % 60_000));
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearTimeout(this.timer);
    this.timer = undefined;
    this.resize?.disconnect();
    this.stopCycle();
  }

  /** Samo střídat Hodiny a Dny (`forecast_cycle`, jen u přepínače); vybraný den nebo hodina střídání pozdrží. */
  private syncCycle(): void {
    const c = this.wc;
    const sec = c.forecast_view === "switch" && c.elements?.hourly !== false && c.elements?.daily !== false ? Math.round(Number(c.forecast_cycle) || 0) : 0;
    const every = sec >= 5 ? Math.min(3600, sec) * 1000 : 0;
    if (every === this.cycleEvery && (this.cycleTimer !== undefined || !every)) return;
    this.stopCycle();
    this.cycleEvery = every;
    if (every) this.restartCycle();
  }

  private restartCycle(): void {
    window.clearInterval(this.cycleTimer);
    if (!this.cycleEvery || !this.isConnected) return;
    this.cycleTimer = window.setInterval(() => {
      if (this.day !== undefined || this.hour !== undefined || this.small() || this.hasAttribute("data-in-editor")) return;
      this.tab = this.tab === "hourly" ? "daily" : "hourly";
      this.requestUpdate();
    }, this.cycleEvery);
  }

  private stopCycle(): void {
    window.clearInterval(this.cycleTimer);
    this.cycleTimer = undefined;
    this.cycleEvery = 0;
  }

  /** Předpověď před vykreslením: nový náhled v editoru začne posledními daty a neproblikne (koment O303). */
  protected willUpdate(changed: PropertyValues): void {
    super.willUpdate?.(changed);
    this.loader.update(this.hass, this.wc.entity);
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    this.syncCycle();
    this.toggleAttribute("anim-icon", this.wc.animated_icon === true);
    this.fitStrips();
  }

  /** Na šířku karty se vejde jen celý počet sloupců (koment 605); zbytek je kolotoč. */
  private fitStrips(): void {
    for (const track of this.shadowRoot?.querySelectorAll<HTMLElement>(".wx-track") ?? []) {
      // Graf: stejně jako pásy jen celé sloupce na šířku (koment 605).
      if (track.classList.contains("wx-gtrack")) {
        const body = track.firstElementChild as HTMLElement | null;
        const width = track.clientWidth;
        if (body && width) {
          const total = Number(body.style.getPropertyValue("--_n")) || 1;
          const need = parseFloat(body.style.getPropertyValue("--_col")) || 44;
          const shown = Math.max(1, Math.min(total, Math.floor(width / need)));
          // V procentech: clientWidth je zaokrouhlený a graf by na telefonu o zlomek pixelu přetekl.
          body.style.width = `${(100 * total) / shown}%`;
        }
        if (track.dataset.shown !== track.dataset.key) {
          track.dataset.shown = track.dataset.key;
          track.scrollLeft = 0;
        }
        this.markStrip(track);
        continue;
      }
      const width = track.clientWidth;
      const items = [...track.children] as HTMLElement[];
      if (!width || !items.length) continue;
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const wrap = !!track.parentElement?.classList.contains("wrap");
      // Nejužší sloupec podle nejširšího textu v pásu (u dne obsah tlačítka), nejméně dotyková plocha.
      const need = Math.max(parseFloat(getComputedStyle(items[0]).minWidth) || 44, ...items.flatMap((i) => [...(i.querySelector(".wx-dcol") ?? i).children].map((c) => (c as HTMLElement).offsetWidth)));
      const n = Math.max(1, Math.min(items.length, Math.floor((width + gap) / (need + gap))));
      // Bez kolotoče: řádky s co nejvyrovnanějším počtem sloupců.
      if (wrap) track.style.setProperty("--_wxn", String(Math.ceil(items.length / Math.ceil(items.length / n))));
      else track.style.setProperty("--_wxc", `${(width - (n - 1) * gap) / n}px`);
      // Jiný den nebo přepnutí Hodiny | Dny: zase od začátku.
      if (track.dataset.shown !== track.dataset.key) {
        track.dataset.shown = track.dataset.key;
        track.scrollLeft = 0;
      }
      this.markStrip(track);
    }
  }

  /** Šipky a ukazatel polohy kolotoče. */
  private markStrip(track: HTMLElement): void {
    const box = track.parentElement;
    if (!box) return;
    const { scrollLeft, scrollWidth, clientWidth } = track;
    box.classList.toggle("more", scrollWidth - clientWidth > 1);
    box.classList.toggle("at-start", scrollLeft <= 1);
    box.classList.toggle("at-end", scrollLeft + clientWidth >= scrollWidth - 1);
    const bar = box.querySelector<HTMLElement>(".wx-pos i");
    if (bar && scrollWidth) {
      bar.style.width = `${(100 * clientWidth) / scrollWidth}%`;
      bar.style.left = `${(100 * scrollLeft) / scrollWidth}%`;
    }
  }

  /** Posun o celou šířku pásu (šipky pro myš; prstem se táhne). */
  private page(e: Event, dir: 1 | -1): void {
    e.stopPropagation();
    const track = (e.currentTarget as HTMLElement).parentElement?.querySelector<HTMLElement>(".wx-track");
    if (!track) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({ left: dir * (track.clientWidth + (parseFloat(getComputedStyle(track).columnGap) || 0)), behavior: still ? "auto" : "smooth" });
  }

  /** Pás celých sloupců: hodiny, nebo dny. */
  private strip(kind: "hours" | "days", key: string, label: string, items: unknown): TemplateResult {
    const wrap = (kind === "hours" ? this.wc.hours_carousel : this.wc.days_carousel) === false;
    return html`<div class="wx-panel wx-${kind} wx-scroll ${wrap ? "wrap" : ""}" part=${kind}>
      <div class="wx-track" role="list" tabindex="0" aria-label=${label} data-key=${key} @scroll=${(e: Event) => this.markStrip(e.currentTarget as HTMLElement)}>${items}</div>
      <button type="button" class="wx-nav prev" aria-label=${this.t("weather.prev")} @click=${(e: Event) => this.page(e, -1)}>‹</button>
      <button type="button" class="wx-nav next" aria-label=${this.t("weather.next")} @click=${(e: Event) => this.page(e, 1)}>›</button>
      <span class="wx-pos" aria-hidden="true"><i></i></span>
    </div>`;
  }

  protected watchedEntities() {
    const c = this.wc;
    return [...super.watchedEntities(), c.temperature_entity, c.radar_entity, c.minutes_entity, c.elements?.sun ? "sun.sun" : undefined];
  }

  private attrs(): Record<string, unknown> | undefined {
    return this.stateOf(this.wc.entity)?.attributes as Record<string, unknown> | undefined;
  }

  private locale(): string {
    return this.hass?.locale?.language ?? this.hass?.language ?? "en";
  }

  private fmt(n: number, digits = 0): string {
    return n.toLocaleString(this.locale(), { maximumFractionDigits: digits });
  }

  /** Teplota se stupněm („8°“); bez hodnoty pomlčka. */
  private deg(n: number | undefined): string {
    if (n === undefined) return "—";
    const d = Math.max(0, Math.min(2, Number(this.wc.decimals) || 0));
    const f = 10 ** d;
    return `${(Math.round(n * f) / f || 0).toLocaleString(this.locale(), { minimumFractionDigits: d, maximumFractionDigits: d })}°`;
  }

  private rainUnit(): string {
    return String(this.attrs()?.precipitation_unit ?? "mm");
  }

  /** Aktuální teplota: vlastní čidlo má přednost před počasím. */
  private temperature(): number | undefined {
    const own = this.wc.temperature_entity;
    const raw = own ? this.stateOf(own)?.state : this.attrs()?.temperature;
    const n = raw === undefined || raw === null || raw === "" ? NaN : Number(raw);
    return Number.isFinite(n) ? n : undefined;
  }

  private condition(c: unknown): string {
    return isCondition(c) ? this.t(`weather.c_${c}`) : String(c ?? "");
  }

  /** Karta počasí je pořád „zapnutá“: záře a tečka patří k aktuálnímu počasí. */
  protected mainStatus(): EntityStatus {
    const s = super.mainStatus();
    return s === "off" ? "on" : s;
  }

  protected minimalValue(): string | undefined {
    const t = this.temperature();
    return this.wc.elements?.temp === false || t === undefined || this.mainStatus() !== "on" ? undefined : this.deg(t);
  }

  protected cardTitle(): string {
    if (this.wc.header_clock) return clockTime(new Date(), this.locale(), { h12: hour12(this.hass, "auto") });
    return this.wc.name || (this.wc.entity ? super.cardTitle() : this.t("weather.title"));
  }

  protected headerSubtitle(text: string): string {
    return this.wc.header_clock ? clockDate(new Date(), this.locale()) : text;
  }

  /** Vlastní obrázek stavu v dlaždici záhlaví. */
  protected headerImage(): string | undefined {
    return this.wc.icon ? super.headerImage() : (this.own(String(this.stateOf(this.wc.entity)?.state)) ?? super.headerImage());
  }

  private own(condition: string): string | undefined {
    return customIcon(iconFolder(this.wc.icon_folder), condition, () => this.requestUpdate());
  }

  protected stateText(s: EntityStatus): string {
    if (s !== "on" && s !== "off") return super.stateText(s);
    const word = this.condition(this.stateOf(this.wc.entity)?.state);
    return this.wc.state_text ? this.wc.state_text.replace(/\{state\}/g, word) : word;
  }

  protected headerIcon(icon: string): string {
    return this.wc.icon || (this.wc.entity ? weatherIcon(this.stateOf(this.wc.entity)?.state) : icon);
  }

  /** Velká teplota vpravo v záhlaví. */
  protected headerExtra(): TemplateResult | typeof nothing {
    const c = this.wc;
    if (c.elements?.temp === false) return nothing;
    const t = this.temperature();
    if (t === undefined) return nothing;
    const id = c.temperature_entity || c.entity;
    const g = this.gestures("value", id, this.cardTitle(), () => this.moreInfoOf(id));
    const p = press(g.tap, g.hold);
    return html`<button type="button" class="wx-temp" part="temperature" aria-label=${`${this.t("weather.text_temp")}: ${this.deg(t)}`} @pointerdown=${p.down} @pointermove=${p.move} @pointerup=${p.up} @pointercancel=${p.up} @click=${p.click} @contextmenu=${p.contextmenu} @keydown=${p.keydown}>
      ${this.deg(t)}
    </button>`;
  }

  protected rowValues(): ValueItem[] {
    const c = this.wc;
    const own = Array.isArray(c.values);
    if (!own && this.small()) return [];
    const list = own ? super.rowValues() : defaultWeatherValues(this.attrs());
    return list.map((v) => weatherValue(v, this.attrs(), (k) => this.t(k), this.locale()));
  }

  /** Štítek „Déšť od 17:00“ (nebo „do 17:00“), když hodinová předpověď čeká srážky. */
  protected extraChips(): StatusChip[] {
    const out = [...super.extraChips()];
    const c = this.wc;
    if (c.elements?.rain_note === false || !c.entity || this.mainStatus() !== "on") return out;
    const r = rainSoon({ hours: this.loader.hours, locale: this.locale(), t: (k, v) => this.t(k, v) });
    if (!r) return out;
    out.push({
      kind: "custom",
      entity: c.entity,
      // Aktivní (barevný) štítek: platí pro právě trvající stav počasí.
      state: String(this.stateOf(c.entity)?.state),
      name: r.total >= 0.1 ? `${r.text} · ${this.fmt(r.total, 1)} ${this.rainUnit()}` : r.text,
      icon: r.snow ? "vi:weather-snowy" : "vi:weather-rainy",
      color: "var(--vi-color-accent-1, #35c6ff)",
      show: "always",
      text_attr: "-",
    });
    return out;
  }

  protected defaultPresets(): ActionItem[] {
    return [];
  }

  protected sectionDefaults(): CardSection[] {
    return ["values", "minutes", "hourly", "daily", "map", "presets"];
  }

  protected textSpecs(): TextSpec[] {
    return this.config ? weatherTextSpecs(this.wc) : [];
  }

  private days(): WeatherDay[] {
    const today = dayKey(Date.now());
    return weatherDays(this.loader.daily).filter((d) => !this.wc.skip_today || d.key !== today).slice(0, Math.max(1, Number(this.wc.days) || DEFAULT_DAYS));
  }

  private hourList(): WeatherPoint[] {
    const now = Date.now();
    const ahead = this.loader.hours.filter((p) => p.t > now - 3_600_000);
    const count = Math.max(1, Number(this.wc.hours) || DEFAULT_HOURS);
    // Vybraný den: stejný počet hodin rozložený přes den (koment 613); bez hodin se ukáže souhrn (koment 609).
    if (this.day) return sampleHours(ahead.filter((p) => dayKey(p.t) === this.day), count);
    return ahead.slice(0, count);
  }

  private dayName(d: WeatherDay, long = false): string {
    if (d.key === dayKey(Date.now())) return this.t("weather.today");
    return new Date(d.t).toLocaleDateString(this.locale(), { weekday: long ? "long" : "short" });
  }

  private icon(condition: string | undefined, label = true): TemplateResult {
    const url = this.own(String(condition));
    if (url) return html`<img class="wx-icon" src=${url} alt=${label ? this.condition(condition) : ""} />`;
    return html`<vi-icon class="wx-icon" .icon=${weatherIcon(condition)} ?classic=${this.tokenValue("icon-style") === "classic"} on still role=${label ? "img" : nothing} aria-label=${label ? this.condition(condition) : nothing}></vi-icon>`;
  }

  private rainText(p: WeatherPoint): string {
    const mode = this.wc.rain_value ?? "auto";
    if (mode !== "chance" && (p.rain ?? 0) >= 0.1) return `${this.fmt(p.rain!, 1)} ${this.rainUnit()}`;
    return mode !== "amount" && (p.chance ?? 0) >= 20 ? `${this.fmt(p.chance!)} %` : "";
  }

  /** Východ a západ slunce, které spadnou do pásu hodin (sun.sun). */
  private sunMarks(list: WeatherPoint[]): { t: number; rise: boolean }[] {
    if (!this.wc.elements?.sun || !list.length) return [];
    const a = this.stateOf("sun.sun")?.attributes;
    const first = list[0].t;
    const last = list[list.length - 1].t + 3_600_000;
    const out: { t: number; rise: boolean }[] = [];
    for (const [key, rise] of [["next_rising", true], ["next_setting", false]] as const) {
      const at = Date.parse(String(a?.[key] ?? ""));
      if (!Number.isFinite(at)) continue;
      // I další den: stejný čas o 24 h později (stačí na pár minut přesně).
      for (const t of [at, at + 86_400_000]) if (t >= first && t < last) out.push({ t, rise });
    }
    return out.sort((x, y) => x.t - y.t);
  }

  private renderHours(): TemplateResult | typeof nothing {
    const c = this.wc;
    const list = this.hourList();
    if (!list.length) return this.day ? this.renderDayDetail() : nothing;
    const wind = c.hour_detail === "wind" && list.some((p) => p.wind !== undefined);
    const showRain = !wind && c.elements?.rain !== false && list.some((p) => this.rainText(p));
    const max = Math.max(2, ...list.map((p) => p.rain ?? 0));
    const unit = String(this.attrs()?.wind_speed_unit ?? "");
    const now = Date.now();
    const marks = this.sunMarks(list);
    const clock = (t: number) => new Date(t).toLocaleTimeString(this.locale(), { hour: "numeric", minute: "2-digit" });
    if (c.hours_style === "rows") return this.renderHourRows(list, wind, showRain, marks);
    if (c.hours_style === "graph") return html`${this.renderHourGraph(list, wind, showRain)}${this.renderHourDetail(list)}`;
    return html`${this.strip(
      "hours",
      `h${this.day ?? ""}`,
      this.t("weather.hourly"),
      list.map((p) => {
        const time = p.t <= now ? this.t("weather.now") : new Date(p.t).toLocaleTimeString(this.locale(), { hour: "numeric" });
        const sun = marks.filter((m) => m.t >= p.t && m.t < p.t + 3_600_000);
        return html`${this.hourCell(
            p,
            html`<span class="wx-time">${time}</span>
              ${this.icon(p.condition)}
              <b>${this.deg(p.temp)}</b>
              ${showRain
                ? html`<span class="wx-col" aria-hidden="true"><i style="height:${Math.round((100 * (p.rain ?? 0)) / max)}%"></i></span>
                    <span class="wx-rain">${this.rainText(p) || " "}</span>`
                : nothing}
              ${wind ? html`<span class="wx-wind">${p.wind === undefined ? "—" : this.fmt(p.wind)}</span><span class="wx-unit">${unit}</span>` : nothing}`,
          )}
          ${sun.map(
            (m) => html`<div class="wx-hour wx-sun" role="listitem">
              <span class="wx-time">${clock(m.t)}</span>
              ${this.icon(m.rise ? "sunny" : "clear-night", false)}
              <span class="wx-time">${this.t(m.rise ? "weather.sunrise" : "weather.sunset")}</span>
            </div>`,
          )}`;
      }),
    )}${this.renderHourDetail(list)}`;
  }

  private tapHours(): boolean {
    return this.wc.elements?.hour_tap !== false;
  }

  private pickHour(p: WeatherPoint): void {
    this.hour = this.hour === p.t ? undefined : p.t;
    this.requestUpdate();
  }

  private hourLabel(p: WeatherPoint): string {
    const time = new Date(p.t).toLocaleTimeString(this.locale(), { hour: "numeric", minute: "2-digit" });
    return [time, this.condition(p.condition), this.deg(p.temp), this.rainText(p)].filter(Boolean).join(", ");
  }

  /** Hodina v pásu nebo pod grafem: tlačítko, vybrané bíle jako den (koment 617). */
  private hourCell(p: WeatherPoint, body: TemplateResult): TemplateResult {
    if (!this.tapHours()) return html`<div class="wx-hour" part="hour" role="listitem">${body}</div>`;
    const on = this.hour === p.t;
    return html`<div class="wx-dcell" role="listitem">
      <button type="button" class="wx-dcol wx-hour ${on ? "active sel" : ""}" part="hour" aria-pressed=${on} aria-label=${this.hourLabel(p)} @click=${() => this.pickHour(p)}>${body}</button>
    </div>`;
  }

  /** Podrobnosti vybrané hodiny; kde má zdroj déšť po minutách, i jeho sloupky (koment 618). */
  private renderHourDetail(list: WeatherPoint[]): TemplateResult | typeof nothing {
    const i = list.findIndex((p) => p.t === this.hour);
    if (i < 0 || !this.tapHours()) return nothing;
    const p = list[i];
    // U vzdálenějšího dne sloupec zastupuje víc hodin (rozložení přes den).
    const end = this.day && list[i + 1] ? list[i + 1].t : p.t + 3_600_000;
    const clock = (t: number) => new Date(t).toLocaleTimeString(this.locale(), { hour: "numeric", minute: "2-digit" });
    const span = end - p.t > 3_600_000 ? `${clock(p.t)}–${clock(end)}` : clock(p.t);
    const a = this.attrs();
    const unit = (k: string) => String(a?.[k] ?? "");
    const named = (key: string, value: string) => `${this.t(`weather.${key}`)} ${value}`;
    const rain = [(p.rain ?? 0) > 0 ? `${this.fmt(p.rain!, 1)} ${this.rainUnit()}` : "", p.chance === undefined ? "" : `${this.fmt(p.chance)} %`].filter(Boolean).join(" · ");
    const facts = [
      named("text_temp", this.deg(p.temp)),
      p.feels === undefined ? "" : named("v_apparent_temperature", this.deg(p.feels)),
      rain ? named("detail_rain", rain) : "",
      p.wind === undefined ? "" : named("v_wind_speed", [this.fmt(p.wind), unit("wind_speed_unit"), windFrom(p.bearing, this.locale())].filter(Boolean).join(" ")),
      p.gust === undefined ? "" : named("v_wind_gust_speed", `${this.fmt(p.gust)} ${unit("wind_speed_unit")}`),
      p.humidity === undefined ? "" : named("v_humidity", `${this.fmt(p.humidity)} %`),
      p.clouds === undefined ? "" : named("v_cloud_coverage", `${this.fmt(p.clouds)} %`),
      p.uv === undefined ? "" : named("v_uv_index", this.fmt(p.uv, 1)),
    ].filter(Boolean);
    const minutes = this.minutes.get(this.hass, this.wc.minutes_entity).filter((m) => m.t >= p.t && m.t < end);
    const date = dayKey(p.t) === dayKey(Date.now()) ? this.t("weather.today") : new Date(p.t).toLocaleDateString(this.locale(), { weekday: "long" });
    return html`<div class="wx-panel wx-hdetail" part="hour-detail">
      <div class="wx-detail">
        ${this.icon(p.condition, false)}
        <div><b class="wx-dname">${date} ${span}</b> · ${this.condition(p.condition)}</div>
      </div>
      <div class="wx-facts">${facts.map((f) => html`<span>${f}</span>`)}</div>
      ${minutes.length > 1 && minutes.some((m) => m.mm > 0) ? this.rainBars(minutes, [minutes[0].t, minutes[Math.floor(minutes.length / 2)].t, minutes[minutes.length - 1].t].map(clock)) : nothing}
    </div>`;
  }

  /** Sloupky deště po minutách s popisky začátku, středu a konce. */
  private rainBars(list: { mm: number }[], axis: string[]): TemplateResult {
    const max = Math.max(1, ...list.map((p) => p.mm));
    return html`<span class="wx-bars">${list.map((p) => html`<i style="height:${p.mm > 0 ? Math.max(8, Math.round((100 * p.mm) / max)) : 3}%"></i>`)}</span>
      <span class="wx-axis wx-time">${axis.map((a) => html`<span>${a}</span>`)}</span>`;
  }

  /**
   * Graf (návrh 43): teplota jako čára (u dnů nejvyšší a nejnižší), srážky jako sloupce. Pod grafem má
   * každá hodina nebo den svůj sloupec nejméně 44 px; co se nevejde, táhne se do stran.
   */
  private graph(o: {
    kind: "hours" | "days";
    key: string;
    label: string;
    cols: { t: number; temp?: number; low?: number; rain?: number; body: unknown }[];
    rain: boolean;
  }): TemplateResult {
    const n = o.cols.length;
    const pick = (f: (c: (typeof o.cols)[number]) => number | undefined) => o.cols.flatMap((c, i) => {
      const v = f(c);
      return v === undefined ? [] : [{ t: i + 0.5, v, s: String(v) }];
    });
    const lines: ChartSeries[] = [{ points: pick((c) => c.temp), kind: "line" }, ...(o.kind === "days" ? [{ points: pick((c) => c.low), kind: "line", color: `var(--vi-color-accent-1, #35c6ff)` } as ChartSeries] : [])];
    const [lo, hi] = chartRange(lines, {});
    const span = hi - lo || 1;
    // Místo na popisky nad nejvyšší čárou, u dnů i pod nejnižší.
    const temps: [number, number] = [lo - span * (o.kind === "days" ? 0.4 : 0.1), hi + span * 0.4];
    const rainMax = Math.max(2, ...o.cols.map((c) => c.rain ?? 0));
    // Sloupec nejméně dotyková plocha, s desetinami širší, ať se teploty nepřekrývají.
    const col = Math.max(44, 8 * Math.max(...o.cols.flatMap((c) => [this.deg(c.temp).length, this.deg(c.low).length])) + 8);
    const mark = (v: number, i: number, cls: string, below: boolean) =>
      html`<b class="wx-mark ${cls} ${below ? "below" : ""}" style="left:${(100 * (i + 0.5)) / n}%;top:${graphYPercent(v, temps[0], temps[1])}%">${this.deg(v)}</b>`;
    return html`<div class="wx-panel wx-${o.kind} wx-graph wx-scroll" part=${o.kind}>
      <div class="wx-track wx-gtrack" tabindex="0" aria-label=${o.label} data-key=${o.key} @scroll=${(e: Event) => this.markStrip(e.currentTarget as HTMLElement)}>
        <div class="wx-gbody ${o.kind}" style="--_n:${n};--_col:${col}px">
          <div class="wx-plot">
            ${renderChart({ id: `wx-${o.kind}`, series: lines, from: 0, to: n, ranges: [temps], label: o.label })}
            ${o.cols.map((c, i) => (c.temp === undefined ? nothing : mark(c.temp, i, o.kind === "days" ? "wx-hi" : "wx-htemp", false)))}
            ${o.kind === "days" ? o.cols.map((c, i) => (c.low === undefined ? nothing : mark(c.low, i, "wx-lo", true))) : nothing}
          </div>
          ${o.rain ? html`<div class="wx-cols wx-gbars" aria-hidden="true">${o.cols.map((c) => html`<span><i style="height:${c.rain ? Math.max(8, Math.round((100 * c.rain) / rainMax)) : 0}%"></i></span>`)}</div>` : nothing}
          <div class="wx-cols" role="list">${o.cols.map((c) => c.body)}</div>
        </div>
      </div>
      <button type="button" class="wx-nav prev" aria-label=${this.t("weather.prev")} @click=${(e: Event) => this.page(e, -1)}>‹</button>
      <button type="button" class="wx-nav next" aria-label=${this.t("weather.next")} @click=${(e: Event) => this.page(e, 1)}>›</button>
      <span class="wx-pos" aria-hidden="true"><i></i></span>
    </div>`;
  }

  private renderHourGraph(list: WeatherPoint[], wind: boolean, showRain: boolean): TemplateResult {
    const now = Date.now();
    return this.graph({
      kind: "hours",
      key: `g${this.day ?? ""}`,
      label: this.t("weather.hourly"),
      rain: showRain,
      cols: list.map((p) => ({
        t: p.t,
        temp: p.temp,
        rain: p.rain,
        body: this.hourCell(
          p,
          html`<span class="wx-time">${p.t <= now ? this.t("weather.now") : new Date(p.t).toLocaleTimeString(this.locale(), { hour: "numeric" })}</span>
            ${this.icon(p.condition)}
            ${showRain ? html`<span class="wx-rain">${this.rainText(p) || " "}</span>` : nothing}
            ${wind ? html`<span class="wx-wind">${p.wind === undefined ? "—" : this.fmt(p.wind)}</span><span class="wx-unit">${String(this.attrs()?.wind_speed_unit ?? "")}</span>` : nothing}`,
        ),
      })),
    });
  }

  private renderDayGraph(list: WeatherDay[], showRain: boolean): TemplateResult {
    return this.graph({
      kind: "days",
      key: "g",
      label: this.t("weather.daily"),
      rain: showRain,
      cols: list.map((d) => ({
        t: d.t,
        temp: d.temp,
        low: d.low,
        rain: d.rain,
        body: html`<div class="wx-dcell" role="listitem">
          <button type="button" class="wx-dcol ${this.day === d.key ? "active sel" : ""}" part="day" aria-pressed=${this.day === d.key} aria-label=${this.dayLabel(d)} @click=${() => this.pickDay(d)}>
            <span class="wx-dname">${this.dayName(d)}</span>
            ${this.icon(d.condition, false)}
            ${showRain ? html`<span class="wx-rain">${this.rainText(d) || " "}</span>` : nothing}
          </button>
        </div>`,
      })),
    });
  }

  /** Déšť po minutách v příští hodině (návrh 43); beze srážek se nic neukáže. */
  private renderMinutes(): TemplateResult | typeof nothing {
    const c = this.wc;
    const list = nextHourRain(this.minutes.get(this.hass, c.minutes_entity));
    if (!list) return nothing;
    const label = this.t("weather.minutes");
    return html`<div class="wx-panel wx-minutes" part="minutes" role="img" aria-label=${`${label}: ${this.fmt(Math.max(...list.map((p) => p.mm)), 1)} ${this.rainUnit()}/h`}>
      <span class="wx-time">${label}</span>
      ${this.rainBars(list, [this.t("weather.now"), "+30 min", "+60 min"])}
    </div>`;
  }

  /** Hodiny po řádcích (koment 611): čas, ikona, srážky nebo vítr, poloha teploty, teplota. */
  private renderHourRows(list: WeatherPoint[], wind: boolean, showRain: boolean, marks: { t: number; rise: boolean }[]): TemplateResult {
    const temps = list.map((p) => p.temp).filter((v): v is number => v !== undefined);
    const lo = Math.min(...temps);
    const span = Math.max(1, Math.max(...temps) - lo);
    const chars = Math.max(3, ...temps.map((t) => this.deg(t).length));
    const unit = String(this.attrs()?.wind_speed_unit ?? "");
    const now = Date.now();
    const clock = (t: number) => new Date(t).toLocaleTimeString(this.locale(), { hour: "numeric", minute: "2-digit" });
    // Šířka sloupce času pro všechny řádky stejná (12hodinový čas „10:00 AM“ je delší).
    const hch = Math.max(...list.map((p) => (p.t <= now ? this.t("weather.now") : clock(p.t)).length)) + 1;
    return html`<div class="wx-panel wx-days wx-hrows ${showRain || wind ? "" : "norain"}" style="--_wxt:${chars}ch;--_wxh:${hch}ch" part="hours" role="list" aria-label=${this.t("weather.hourly")}>
      ${list.map(
        (p) => {
          const body = html`<span class="wx-dname">${p.t <= now ? this.t("weather.now") : clock(p.t)}</span>
            ${this.icon(p.condition)}
            ${showRain ? html`<span class="wx-rain">${this.rainText(p)}</span>` : nothing}
            ${wind ? html`<span class="wx-wind">${p.wind === undefined ? "—" : `${this.fmt(p.wind)} ${unit}`}</span>` : nothing}
            <span class="wx-range" aria-hidden="true">${p.temp === undefined ? nothing : html`<i style="left:0;width:${Math.max(6, (100 * (p.temp - lo)) / span)}%"></i>`}</span>
            <b class="wx-htemp">${this.deg(p.temp)}</b>`;
          const on = this.hour === p.t;
          return html`${this.tapHours()
              ? html`<div role="listitem"><button type="button" class="wx-day wx-hrow tap ${on ? "active sel" : ""}" part="hour" aria-pressed=${on} aria-label=${this.hourLabel(p)} @click=${() => this.pickHour(p)}>${body}</button></div>`
              : html`<div class="wx-day wx-hrow" part="hour" role="listitem">${body}</div>`}
          ${on ? html`<div role="listitem" style="display:contents">${this.renderHourDetail(list)}</div>` : nothing}
          ${marks
            .filter((m) => m.t >= p.t && m.t < p.t + 3_600_000)
            .map(
              (m) => html`<div class="wx-day wx-hrow wx-sun" role="listitem">
                <span class="wx-dname">${clock(m.t)}</span>
                ${this.icon(m.rise ? "sunny" : "clear-night", false)}
                <span class="wx-time">${this.t(m.rise ? "weather.sunrise" : "weather.sunset")}</span>
              </div>`,
            )}`;
        },
      )}
    </div>`;
  }

  /** Souhrn vybraného dne, pro který zdroj počasí nemá hodiny (koment 609). */
  private renderDayDetail(): TemplateResult | typeof nothing {
    const d = this.days().find((x) => x.key === this.day);
    if (!d) return nothing;
    const unit = String(this.attrs()?.wind_speed_unit ?? "");
    const facts = [
      [this.deg(d.temp), d.low === undefined ? "" : this.deg(d.low)].filter(Boolean).join(" / "),
      this.rainText(d),
      d.wind === undefined ? "" : `${this.t("weather.v_wind_speed")} ${this.fmt(d.wind)} ${unit}`,
    ].filter(Boolean);
    return html`<div class="wx-panel wx-detail" part="hours">
      ${this.icon(d.condition, false)}
      <div>
        <b class="wx-dname">${this.dayName(d, true)}</b> · ${this.condition(d.condition)}
        <div>${facts.join(" · ")}</div>
        <div class="wx-time">${this.t("weather.no_hours")}</div>
      </div>
    </div>`;
  }

  private pickDay(d: WeatherDay): void {
    const c = this.wc;
    if (c.elements?.hourly === false) return this.moreInfoOf(c.entity);
    const switching = c.forecast_view === "switch";
    this.day = this.day === d.key && !switching ? undefined : d.key;
    this.hour = undefined;
    if (switching) this.tab = "hourly";
    this.requestUpdate();
  }

  private renderDays(): TemplateResult | typeof nothing {
    const list = this.days();
    if (!list.length) return nothing;
    const temps = list.flatMap((d) => [d.low, d.temp]).filter((v): v is number => v !== undefined);
    const lo = Math.min(...temps);
    const span = Math.max(1, Math.max(...temps) - lo);
    const showRain = this.wc.elements?.rain !== false && list.some((d) => this.rainText(d));
    if (this.wc.days_style === "columns") return this.renderDayColumns(list, lo, span, showRain);
    if (this.wc.days_style === "graph") return this.renderDayGraph(list, showRain);
    // Šířka sloupců teplot podle nejdelšího textu (mráz s desetinami), aby nezasáhly do pruhu.
    const chars = Math.max(3, ...temps.map((t) => this.deg(t).length));
    return html`<div class="wx-panel wx-days ${showRain ? "" : "norain"}" style="--_wxt:${chars}ch" part="days" role="list" aria-label=${this.t("weather.daily")}>
      ${list.map((d) => {
        const low = d.low ?? d.temp ?? lo;
        const high = d.temp ?? low;
        const left = (100 * (low - lo)) / span;
        const width = Math.max(6, (100 * (high - low)) / span);
        return html`<div role="listitem">
          <button type="button" class="wx-day ${this.day === d.key ? "active sel" : ""}" part="day" aria-pressed=${this.day === d.key} aria-label=${this.dayLabel(d)} @click=${() => this.pickDay(d)}>
            <span class="wx-dname">${this.dayName(d)}</span>
            ${this.icon(d.condition, false)}
            ${showRain ? html`<span class="wx-rain">${this.rainText(d)}</span>` : nothing}
            <span class="wx-lo">${d.low === undefined ? "" : this.deg(d.low)}</span>
            <span class="wx-range" aria-hidden="true"><i style="left:${Math.min(left, 100 - width)}%;width:${width}%"></i></span>
            <b class="wx-hi">${this.deg(d.temp)}</b>
          </button>
        </div>`;
      })}
    </div>`;
  }

  private dayLabel(d: WeatherDay): string {
    return [this.dayName(d, true), this.condition(d.condition), this.deg(d.temp), d.low === undefined ? "" : this.deg(d.low), this.rainText(d)].filter(Boolean).join(", ");
  }

  /** Dny po sloupcích (koment 607): stejný pás jako hodiny, pruh teplot svisle. */
  private renderDayColumns(list: WeatherDay[], lo: number, span: number, showRain: boolean): TemplateResult {
    return this.strip(
      "days",
      "d",
      this.t("weather.daily"),
      list.map((d) => {
        const low = d.low ?? d.temp ?? lo;
        const high = d.temp ?? low;
        const height = Math.max(12, (100 * (high - low)) / span);
        const bottom = Math.min((100 * (low - lo)) / span, 100 - height);
        return html`<div class="wx-dcell" role="listitem">
          <button type="button" class="wx-dcol ${this.day === d.key ? "active sel" : ""}" part="day" aria-pressed=${this.day === d.key} aria-label=${this.dayLabel(d)} @click=${() => this.pickDay(d)}>
            <span class="wx-dname">${this.dayName(d)}</span>
            ${this.icon(d.condition, false)}
            <b class="wx-hi">${this.deg(d.temp)}</b>
            <span class="wx-vrange" aria-hidden="true"><i style="bottom:${bottom}%;height:${height}%"></i></span>
            <span class="wx-lo">${d.low === undefined ? "—" : this.deg(d.low)}</span>
            ${showRain ? html`<span class="wx-rain">${this.rainText(d) || " "}</span>` : nothing}
          </button>
        </div>`;
      }),
    );
  }

  /** Zjednodušená podoba: čtyři dny vedle sebe. */
  private renderStrip(): TemplateResult | typeof nothing {
    const list = this.days().slice(0, 4);
    if (!list.length) return nothing;
    return html`<div class="wx-panel wx-strip" part="days" role="list" aria-label=${this.t("weather.daily")}>
      ${list.map(
        (d) => html`<div class="wx-cell" role="listitem">
          <span class="wx-time">${this.dayName(d)}</span>
          ${this.icon(d.condition)}
          <span><b class="wx-hi">${this.deg(d.temp)}</b> <span class="wx-lo">${d.low === undefined ? "" : this.deg(d.low)}</span></span>
        </div>`,
      )}
    </div>`;
  }

  private loadingNote(): TemplateResult | typeof nothing {
    if (this.mainStatus() !== "on") return nothing;
    if (!this.loader.ready) return html`<div class="wx-note">${this.t("weather.loading")}</div>`;
    return this.loader.daily.length ? nothing : html`<div class="wx-note">${this.t("weather.no_forecast")}</div>`;
  }

  private renderRadar(): TemplateResult | typeof nothing {
    const c = this.wc;
    if (!c.radar_entity || c.elements?.map === false) return nothing;
    const st = this.stateOf(c.radar_entity);
    if (!st) return html`<div class="err" part="error" role="alert">${this.t("card.missing", { entity: c.radar_entity })}</div>`;
    const url = snapshotUrl(st, c.radar_entity.startsWith("camera.") ? Math.floor(Date.now() / 300_000) : 0);
    if (!url || st.state === "unavailable") return html`<div class="wx-note">${this.t("weather.radar_off")}</div>`;
    const g = this.gestures("image", c.radar_entity, this.t("weather.radar"), () => this.moreInfoOf(c.radar_entity));
    const p = press(g.tap, g.hold);
    return html`<button type="button" class="wx-radar" part="radar" aria-label=${this.t("weather.radar")} @pointerdown=${p.down} @pointermove=${p.move} @pointerup=${p.up} @pointercancel=${p.up} @click=${p.click} @contextmenu=${p.contextmenu} @keydown=${p.keydown}>
      <img src=${url} alt="" loading="lazy" />
    </button>`;
  }

  protected extraPart(p: CardSection): unknown {
    const c = this.wc;
    const off = this.mainStatus() !== "on";
    if (p === "map") return this.small() ? nothing : this.renderRadar();
    if (p === "minutes") return c.layout === "minimal" || off ? nothing : this.renderMinutes();
    if (p === "hourly") {
      if (this.small() || off) return nothing;
      if (c.forecast_view !== "switch") return c.elements?.hourly === false ? nothing : html`${this.renderHours()}${this.loadingNote()}`;
      if (c.elements?.hourly === false || c.elements?.daily === false) return nothing;
      const pick = (tab: "hourly" | "daily") => {
        this.tab = tab;
        this.day = undefined;
        this.hour = undefined;
        this.restartCycle();
        this.requestUpdate();
      };
      return html`${this.segment(
        this.tabs().map((k) => ({ label: this.t(`weather.tab_${k}`), active: this.tab === k, pick: () => pick(k) })),
        this.t("weather.forecast"),
      )}
      ${this.tab === "hourly" ? this.renderHours() : this.renderDays()}${this.loadingNote()}`;
    }
    if (p === "daily") {
      if (off || c.layout === "minimal") return nothing;
      const both = c.elements?.hourly !== false && c.elements?.daily !== false;
      if (c.elements?.daily === false) return nothing;
      if (c.layout === "compact") return this.renderStrip();
      if (c.forecast_view === "switch" && both) return nothing;
      return html`${this.renderDays()}${c.elements?.hourly === false ? this.loadingNote() : nothing}`;
    }
    return super.extraPart(p);
  }

  static styles = [
    ...ViModeCard.styles,
    chartStyles,
    css`
      /* Pohyblivá ikona v záhlaví (návrh 43); úsporný režim a omezený pohyb ji dál zastaví. */
      :host([anim-icon]) .tile vi-icon {
        --vi-icon-animation: running;
      }
      img.wx-icon {
        width: 30px;
        height: 30px;
        object-fit: contain;
      }
      .wx-detail img.wx-icon {
        width: 44px;
        height: 44px;
      }
      .wx-graph .wx-track {
        display: block;
      }
      /* Sloupce drží krok s čárou grafu, dotyková plocha je celý sloupec. */
      .wx-graph .wx-dcol {
        min-width: 0;
      }
      .wx-graph .wx-cols > * {
        scroll-snap-align: start;
      }
      .wx-gbody {
        position: relative;
      }
      .wx-plot {
        position: relative;
        height: 96px;
        margin-bottom: ${tv("space-gap-small")};
      }
      .wx-mark {
        position: absolute;
        transform: translate(-50%, calc(-100% - 3px));
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-number")};
        line-height: 1;
        white-space: nowrap;
      }
      .wx-mark.below {
        transform: translate(-50%, 5px);
        font-weight: ${tv("font-weight-label")};
      }
      .wx-gbody.days .wx-plot {
        height: 116px;
      }
      .wx-gbars {
        height: 22px;
        margin-bottom: ${tv("space-gap-small")};
      }
      .wx-gbars span {
        display: flex;
        align-items: flex-end;
        justify-content: center;
      }
      .wx-gbars i {
        width: 60%;
        max-width: 24px;
        border-radius: 3px;
        background: ${tv("color-accent-1")};
      }
      .wx-cols {
        display: grid;
        grid-template-columns: repeat(var(--_n), minmax(0, 1fr));
      }
      .wx-bars {
        display: flex;
        align-items: flex-end;
        gap: 1px;
        height: 36px;
        margin-top: 4px;
      }
      .wx-bars i {
        flex: 1;
        border-radius: 2px;
        background: ${tv("color-accent-1")};
      }
      .wx-minutes > .wx-time {
        display: block;
      }
      /* Vybraná hodina: popisky v bílém tlačítku mají jeho barvu. */
      .card:not(.nohl) .wx-dcol.active .wx-time,
      .card:not(.nohl) .wx-dcol.active .wx-unit,
      .card:not(.nohl) .wx-day.active .wx-wind {
        color: inherit;
      }
      .wx-day.wx-hrow.tap {
        min-height: 40px;
        cursor: pointer;
      }
      .wx-facts {
        display: flex;
        flex-wrap: wrap;
        gap: 2px ${tv("space-gap")};
        margin-top: ${tv("space-gap-small")};
        font-size: ${tv("font-size-body")};
      }
      .wx-facts span {
        white-space: nowrap;
      }
      .wx-hdetail > .wx-axis,
      .wx-minutes > .wx-axis {
        display: flex;
        justify-content: space-between;
        margin-top: 2px;
      }
      .wx-temp {
        flex: none;
        align-self: center;
        min-width: ${tv("size-touch")};
        min-height: ${tv("size-touch")};
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        font-size: ${tv("font-size-value")};
        font-weight: ${tv("font-weight-number")};
        line-height: 1;
        cursor: pointer;
      }
      .wx-panel {
        margin-top: ${tv("space-gap")};
        padding: ${tv("space-panel")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
      }
      .wx-icon {
        flex: none;
        --vi-icon-size: 30px;
      }
      /* Pás sloupců (hodiny, dny): celé sloupce na šířku, zbytek kolotoč. */
      .wx-scroll {
        position: relative;
      }
      .wx-track {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: var(--_wxc, minmax(${tv("size-touch")}, 1fr));
        column-gap: ${tv("space-gap-small")};
        overflow-x: auto;
        overscroll-behavior-x: contain;
        scroll-snap-type: x mandatory;
        scrollbar-width: none;
      }
      .wx-track::-webkit-scrollbar {
        display: none;
      }
      .wx-track > * {
        scroll-snap-align: start;
      }
      /* Co se vejde celé, není posuvný pás: Chrome na telefonu by ho dal do vlastní vrstvy a občas ji vykreslil
         jen zčásti (prázdná předpověď po dnech, 26. 12. 2026). */
      .wx-scroll:not(.more) .wx-track {
        overflow: hidden;
      }
      .wx-scroll.wrap .wx-track {
        grid-auto-flow: row;
        grid-template-columns: repeat(var(--_wxn, 4), minmax(0, 1fr));
        row-gap: ${tv("space-gap")};
        overflow: hidden;
        scroll-snap-type: none;
      }
      .wx-pos {
        display: none;
        position: relative;
        width: 56px;
        height: 3px;
        margin: ${tv("space-gap-small")} auto 0;
        border-radius: 2px;
        background: ${tv("color-control")};
      }
      .wx-pos i {
        position: absolute;
        top: 0;
        bottom: 0;
        border-radius: 2px;
        background: ${tv("color-text-muted")};
      }
      .wx-scroll.more .wx-pos {
        display: block;
      }
      /* Šipky jen pro myš a jen při najetí na pás. */
      .wx-nav {
        display: none;
        position: absolute;
        top: calc(50% - ${tv("size-touch")} / 2);
        width: 28px;
        height: ${tv("size-touch")};
        padding: 0;
        border: 0;
        border-radius: ${tv("radius-preset")};
        background: var(--vi-color-selected, ${tv("color-light")});
        color: var(--vi-color-on-selected, ${tv("color-on-light")});
        font: inherit;
        font-size: ${tv("font-size-title")};
        cursor: pointer;
      }
      .wx-nav.prev {
        left: 2px;
      }
      .wx-nav.next {
        right: 2px;
      }
      @media (hover: hover) and (pointer: fine) {
        .wx-scroll.more:hover .wx-nav,
        .wx-scroll.more:focus-within .wx-nav {
          display: block;
        }
        .wx-scroll.more.at-start .wx-nav.prev,
        .wx-scroll.more.at-end .wx-nav.next {
          display: none;
        }
      }
      .wx-dcell {
        display: flex;
      }
      .wx-dcol {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        min-width: ${tv("size-touch")};
        padding: ${tv("space-gap-small")} 0;
        border: 0;
        border-radius: ${tv("radius-row")};
        background: none;
        color: inherit;
        font: inherit;
        white-space: nowrap;
        cursor: pointer;
      }
      .wx-vrange {
        position: relative;
        width: 6px;
        height: 44px;
        border-radius: 3px;
        background: ${tv("color-control")};
      }
      .wx-vrange i {
        position: absolute;
        left: 0;
        right: 0;
        border-radius: 3px;
        background: linear-gradient(0deg, ${tv("color-accent-1")}, ${tv("status-warn")});
      }
      .wx-hour,
      .wx-cell {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        white-space: nowrap;
      }
      .wx-hour {
        min-width: ${tv("size-touch")};
      }
      .wx-time,
      .wx-unit,
      .wx-lo {
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-caption")};
      }
      .wx-col {
        display: flex;
        align-items: flex-end;
        width: 10px;
        height: 22px;
        border-radius: 3px;
        background: ${tv("color-control")};
        overflow: hidden;
      }
      .wx-col i {
        width: 100%;
        background: ${tv("color-accent-1")};
      }
      .wx-wind {
        font-size: ${tv("font-size-body")};
      }
      .wx-rain {
        color: ${colorText("color-accent-1")};
        font-size: ${tv("font-size-caption")};
        white-space: nowrap;
      }
      .wx-days {
        display: flex;
        flex-direction: column;
      }
      .wx-day {
        display: grid;
        grid-template-columns: minmax(2.8em, auto) 30px 3.6em var(--_wxt, 3ch) minmax(32px, 1fr) var(--_wxt, 3ch);
        align-items: center;
        gap: ${tv("space-gap-small")};
        width: 100%;
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-panel")};
        border: 0;
        border-radius: ${tv("radius-row")};
        background: none;
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      .wx-days.norain .wx-day {
        grid-template-columns: minmax(2.8em, auto) 30px var(--_wxt, 3ch) minmax(32px, 1fr) var(--_wxt, 3ch);
      }
      .wx-day.wx-hrow {
        grid-template-columns: max(3.4em, var(--_wxh, 0ch)) 30px 3.6em minmax(32px, 1fr) var(--_wxt, 3ch);
        min-height: 34px;
        cursor: default;
      }
      .wx-hrows.norain .wx-day.wx-hrow {
        grid-template-columns: max(3.4em, var(--_wxh, 0ch)) 30px minmax(32px, 1fr) var(--_wxt, 3ch);
      }
      .wx-hrow .wx-wind {
        font-size: ${tv("font-size-caption")};
        white-space: nowrap;
      }
      .wx-htemp {
        text-align: right;
      }
      .wx-day.wx-sun .wx-time {
        grid-column: 3 / -1;
      }
      .wx-detail {
        display: flex;
        align-items: center;
        gap: ${tv("space-gap")};
      }
      .wx-detail .wx-icon {
        --vi-icon-size: 44px;
      }
      .wx-detail .wx-dname {
        display: inline-block;
      }
      .wx-dname {
        white-space: nowrap;
      }
      .wx-dname::first-letter,
      .wx-time::first-letter {
        text-transform: uppercase;
      }
      .wx-lo {
        text-align: right;
        font-size: ${tv("font-size-body")};
      }
      .wx-hi {
        text-align: right;
      }
      .wx-range {
        position: relative;
        height: 6px;
        border-radius: 3px;
        background: ${tv("color-control")};
      }
      .wx-range i {
        position: absolute;
        top: 0;
        bottom: 0;
        border-radius: 3px;
        background: linear-gradient(90deg, ${tv("color-accent-1")}, ${tv("status-warn")});
      }
      /* Vybraný den: bílý řádek jako u předvoleb. */
      .card:not(.nohl) .wx-day.active,
      .card:not(.nohl) .wx-dcol.active {
        background: var(--vi-color-selected, ${tv("color-light")});
        color: var(--vi-color-on-selected, ${tv("color-on-light")});
      }
      .card:not(.nohl) .wx-day.active .wx-lo,
      .card:not(.nohl) .wx-day.active .wx-rain,
      .card:not(.nohl) .wx-dcol.active .wx-lo,
      .card:not(.nohl) .wx-dcol.active .wx-rain {
        color: inherit;
      }
      .wx-day.active .wx-dname,
      .wx-dcol.active .wx-dname {
        font-weight: ${tv("font-weight-number")};
      }
      .wx-strip {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
      .wx-strip .wx-lo {
        font-size: ${tv("font-size-caption")};
      }
      .wx-note {
        margin-top: ${tv("space-gap-small")};
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-caption")};
      }
      .wx-radar {
        display: block;
        width: 100%;
        margin-top: ${tv("space-gap")};
        padding: 0;
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
        overflow: hidden;
        cursor: pointer;
      }
      .wx-radar img {
        display: block;
        width: 100%;
        height: auto;
      }
      /* Úzká karta: dny bez pruhu teplot. */
      @container (max-width: 300px) {
        .wx-day,
        .wx-days.norain .wx-day {
          grid-template-columns: minmax(2.8em, 1fr) 30px 3.6em var(--_wxt, 3ch) var(--_wxt, 3ch);
        }
        .wx-days.norain .wx-day {
          grid-template-columns: minmax(2.8em, 1fr) 30px var(--_wxt, 3ch) var(--_wxt, 3ch);
        }
        .wx-day.wx-hrow {
          grid-template-columns: minmax(3.4em, 1fr) 30px 3.6em var(--_wxt, 3ch);
        }
        .wx-hrows.norain .wx-day.wx-hrow {
          grid-template-columns: minmax(3.4em, 1fr) 30px var(--_wxt, 3ch);
        }
        .wx-range {
          display: none;
        }
        /* Menší teplota, ať se vejde název. */
        .wx-temp {
          min-width: 0;
          font-size: ${tv("font-size-title")};
        }
      }
    `,
  ];
}
