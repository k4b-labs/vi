// Měsíc na kartě Kalendář (layout: month): mřížka týdnů s událostmi, jméno a svátek u data, čísla týdnů a přepínání
// měsíců. Na úzké kartě tečky místo názvů. Data a výběr dne drží karta, tady je jen výpočet a vykreslení.
import { css, html, nothing, type TemplateResult } from "lit";
import { stateText, tv } from "../tokens/tokens";
import { swipePages } from "./hscroll";

export interface MonthEvent {
  title: string;
  color: string;
  /** Text před názvem (čas), prázdný u celodenních. */
  time?: string;
}

export interface MonthDay {
  events: MonthEvent[];
  /** Jména dne (kalendář jmen) a svátky. */
  names: string[];
  holidays: { title: string; color: string }[];
}

/** Den posunutý o n dní (přes změnu času bezpečně). */
export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** První den týdne (0 = neděle) podle nastavení uživatele v HA, jinak podle jazyka. */
export function firstWeekday(lang: string | undefined, pref?: string): number {
  const i = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].indexOf(String(pref));
  if (i >= 0) return i;
  try {
    const l = new Intl.Locale(lang || "en") as Intl.Locale & { weekInfo?: { firstDay: number }; getWeekInfo?: () => { firstDay: number } };
    const f = (l.getWeekInfo?.() ?? l.weekInfo)?.firstDay;
    return f ? f % 7 : 1;
  } catch {
    return 1;
  }
}

/** Dny mřížky měsíce: celé týdny od začátku týdne, ve kterém je 1., po týden s posledním dnem. */
export function monthGrid(month: Date, first = 1): Date[] {
  const one = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = (one.getDay() - first + 7) % 7;
  const len = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return Array.from({ length: Math.ceil((lead + len) / 7) * 7 }, (_, i) => addDays(one, i - lead));
}

/** Číslo týdne podle ISO 8601 (týden, ve kterém je čtvrtek). */
export function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
}

const same = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export function renderMonth(o: {
  month: Date;
  first: number;
  selected: Date;
  lang?: string;
  weeks: boolean;
  /** Nejvýš názvů v políčku, zbytek „+N“. */
  max?: number;
  day: (d: Date) => MonthDay;
  t: (k: string, v?: Record<string, string>) => string;
  onMonth: (m: Date) => void;
  onDay: (d: Date) => void;
  onToday: () => void;
}): TemplateResult {
  const days = monthGrid(o.month, o.first);
  const now = new Date();
  const max = o.max ?? 3;
  const step = (n: number) => () => o.onMonth(new Date(o.month.getFullYear(), o.month.getMonth() + n, 1));
  const sw = swipePages((n) => step(n)());
  const title = o.month.toLocaleDateString(o.lang, { month: "long", year: "numeric" });
  // Týden začíná pondělím: číslo podle čtvrtka v řádku, ať platí i při začátku nedělí.
  const week = (i: number) => isoWeek(days.slice(i, i + 7).find((d) => d.getDay() === 4)!);
  return html`<div class="mo" part="month">
    <div class="mo-nav">
      <button type="button" class="mo-b" aria-label=${o.t("calendar.prev_month")} @click=${step(-1)}><vi-icon icon="mdi:chevron-left" still></vi-icon></button>
      <span class="mo-title" aria-live="polite">${title}</span>
      <button type="button" class="mo-b" aria-label=${o.t("calendar.next_month")} @click=${step(1)}><vi-icon icon="mdi:chevron-right" still></vi-icon></button>
      <button type="button" class="mo-today" @click=${o.onToday}>${o.t("calendar.today")}</button>
    </div>
    <div class="mo-clip"><div class="mo-grid ${o.weeks ? "wn" : ""}" @pointerdown=${sw.down} @pointermove=${sw.move} @pointerup=${sw.up} @pointercancel=${sw.cancel} @click=${sw.click}>
      ${o.weeks ? html`<span class="mo-wn" aria-hidden="true"></span>` : nothing}
      ${days.slice(0, 7).map((d) => html`<span class="mo-wd" aria-hidden="true">${d.toLocaleDateString(o.lang, { weekday: "short" })}</span>`)}
      ${days.map((d, i) => {
        const x = o.day(d);
        const hol = x.holidays[0];
        const full = d.toLocaleDateString(o.lang, { weekday: "long", day: "numeric", month: "long" });
        const label = [full, ...x.names, ...x.holidays.map((h) => h.title), ...x.events.map((e) => e.title)].join(", ");
        const shown = x.events.length > max ? x.events.slice(0, max - 1) : x.events;
        return html`${o.weeks && i % 7 === 0 ? html`<span class="mo-wn" title=${o.t("calendar.week_no", { n: String(week(i)) })}>${week(i)}</span>` : nothing}
          <button
            type="button"
            class="mo-d ${d.getMonth() === o.month.getMonth() ? "" : "out"} ${same(d, now) ? "today" : ""} ${same(d, o.selected) ? "sel" : ""} ${hol ? "hol" : ""} ${[0, 6].includes(d.getDay()) ? "we" : ""}"
            aria-pressed=${same(d, o.selected) ? "true" : "false"}
            aria-label=${label}
            style=${hol ? `--_hc:${hol.color}` : ""}
            @click=${() => o.onDay(d)}
          >
            <span class="mo-top"><b>${d.getDate()}</b><span class="mo-name">${hol ? hol.title : x.names.join(", ")}</span></span>
            <span class="mo-evs">${shown.map((e) => html`<span class="mo-ev" style="--_cc:${e.color}">${e.time ? html`<i>${e.time}</i> ` : nothing}${e.title}</span>`)}
              ${x.events.length > shown.length ? html`<span class="mo-more">+${x.events.length - shown.length}</span>` : nothing}</span>
            <span class="mo-dots">${[...new Set(x.events.map((e) => e.color))].slice(0, 4).map((c) => html`<i style="background:${c}"></i>`)}</span>
          </button>`;
      })}
    </div></div>
  </div>`;
}

export const calendarMonthStyles = css`
  .mo-wrap {
    display: grid;
    gap: ${tv("space-section")};
    margin-top: ${tv("space-section")};
    align-items: start;
  }
  .mo-wrap .ag,
  .mo-wrap .nt-empty {
    margin-top: 0;
  }
  .mo {
    min-width: 0;
  }
  .mo-nav {
    display: flex;
    /* Na úzké kartě jde dlouhé „Dnes“ (Aujourd’hui) na další řádek. */
    flex-wrap: wrap;
    align-items: center;
    gap: ${tv("space-gap-small")};
    margin-bottom: ${tv("space-gap-small")};
  }
  .mo-title {
    font-size: ${tv("font-size-body")};
    font-weight: ${tv("font-weight-label")};
    color: ${tv("color-text")};
    min-width: 0;
    text-align: center;
  }
  .mo-title::first-letter {
    text-transform: uppercase;
  }
  .mo-b,
  .mo-today {
    all: unset;
    box-sizing: border-box;
    min-width: ${tv("size-touch")};
    height: ${tv("size-touch")};
    display: inline-grid;
    place-items: center;
    cursor: pointer;
    border-radius: ${tv("radius-preset")};
    background: ${tv("color-panel")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
    color: ${tv("color-text")};
    font-size: ${tv("font-size-small")};
    --vi-icon-size: calc(${tv("size-touch")} * 0.5);
  }
  .mo-today {
    flex: none;
    margin-left: auto;
    padding: 0 ${tv("space-row")};
  }
  .mo-b:focus-visible,
  .mo-today:focus-visible,
  .mo-d:focus-visible,
  .mo-cal:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: calc(-1 * ${tv("focus-width")});
  }
  /* Při přetažení měsíce prstem (O354) mřížka nevyjede z karty; svisle dál roluje stránka. */
  .mo-clip {
    overflow: hidden;
    overflow: clip;
  }
  .mo-grid {
    touch-action: pan-y pinch-zoom;
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 3px;
  }
  .mo-grid.wn {
    grid-template-columns: 1.6em repeat(7, minmax(0, 1fr));
  }
  .mo-wd,
  .mo-wn {
    font-size: ${tv("font-size-small")};
    color: ${tv("color-text-muted")};
    text-align: center;
  }
  .mo-wn {
    align-self: center;
    font-variant-numeric: tabular-nums;
  }
  .mo-d {
    all: unset;
    box-sizing: border-box;
    min-width: 0;
    min-height: ${tv("size-touch")};
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 4px 0;
    cursor: pointer;
    border-radius: ${tv("radius-preset")};
    background: ${tv("color-panel")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
  }
  .mo-d.out {
    background: none;
    border-color: transparent;
  }
  .mo-d.out > * {
    opacity: 0.55;
  }
  .mo-top {
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
    max-width: 100%;
  }
  .mo-d b {
    flex: 0 0 auto;
    box-sizing: border-box;
    min-width: 1.9em;
    height: 1.9em;
    display: grid;
    place-items: center;
    border-radius: 999px;
    font-size: ${tv("font-size-small")};
    font-weight: ${tv("font-weight-label")};
    color: ${tv("color-text")};
  }
  .mo-d.we b {
    color: ${tv("color-text-muted")};
  }
  .mo-d.hol b {
    box-shadow: inset 0 -2px 0 var(--_hc);
    border-radius: 4px;
  }
  .mo-d.today b {
    border-radius: 999px;
    color: ${stateText("color-accent-1")};
    box-shadow: inset 0 0 0 2px ${tv("color-accent-1")};
  }
  .mo-d.sel b {
    border-radius: 999px;
    background: ${tv("color-selected")};
    color: ${tv("color-on-selected")};
  }
  .mo-d.sel {
    border-color: ${tv("color-selected")};
  }
  .mo-name,
  .mo-evs {
    display: none;
  }
  .mo-name,
  .mo-ev {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .mo-name,
  .mo-more {
    font-size: calc(${tv("font-size-small")} * 0.92);
    color: ${tv("color-text-muted")};
  }
  .mo-d.hol .mo-name {
    color: ${tv("color-text")};
  }
  .mo-ev {
    display: block;
    padding: 1px 5px;
    border-radius: 4px;
    border-left: 3px solid var(--_cc);
    background: color-mix(in srgb, var(--_cc) 45%, transparent);
    color: ${tv("color-text")};
    font-size: calc(${tv("font-size-small")} * 0.92);
    line-height: 1.45;
  }
  .mo-ev i {
    font-style: normal;
    font-variant-numeric: tabular-nums;
  }
  .mo-dots {
    display: flex;
    gap: 2px;
    height: 5px;
  }
  .mo-dots i {
    width: 5px;
    height: 5px;
    border-radius: 50%;
  }
  .mo-side {
    min-width: 0;
  }
  .mo-cals {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    grid-column: 1 / -1;
  }
  .mo-cal {
    all: unset;
    box-sizing: border-box;
    min-height: 36px;
    max-width: 100%;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0 12px;
    cursor: pointer;
    border-radius: 999px;
    background: ${tv("color-panel")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
    color: ${tv("color-text")};
    font-size: ${tv("font-size-small")};
  }
  .mo-cal i {
    flex: 0 0 auto;
    box-sizing: border-box;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 2px solid var(--_cc);
    background: var(--_cc);
  }
  .mo-cal span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .mo-cal.off {
    color: ${tv("color-text-muted")};
    background: none;
  }
  .mo-cal.off i {
    background: none;
  }
  .ag-day em {
    font-style: normal;
    text-transform: none;
    color: ${tv("color-text")};
  }
  /* Široká karta: názvy událostí a jména v políčku. */
  @container (min-width: 560px) {
    .mo-d {
      padding: 4px;
      align-items: stretch;
      min-height: 84px;
    }
    .mo-name {
      display: block;
    }
    .mo-evs {
      display: grid;
      gap: 2px;
      min-width: 0;
    }
    .mo-dots {
      display: none;
    }
    .mo-title {
      min-width: 9em;
      font-size: ${tv("font-size-title")};
    }
  }
  /* Hodně široká karta: vybraný den vedle mřížky. */
  @container (min-width: 960px) {
    .mo-wrap {
      grid-template-columns: minmax(0, 1fr) minmax(260px, 24%);
    }
    .mo-d {
      min-height: 100px;
    }
  }
`;
