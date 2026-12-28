// Vypnout za: řádek s odpočtem a plovoucím seznamem délek i s vlastní délkou (27. 12. 2026).
// Vyčleněno z parts/tv-guard.ts, aby stejné okno měla Televize i Univerzální karta (volba off_timer).
// Díl jen kreslí a hlásí zvolenou délku; kdo drží konec a kdo vypíná, řeší karta (TV integrace Vi, jinde automatizace v HA).
import { html, nothing, type TemplateResult } from "lit";
import { closeFloat, floatSupported, renderFloat, toggleFloat } from "./floating";
import { renderPresets } from "./presets";
import { timerText } from "../cards/vi-entities-card";

type T = (k: string, v?: Record<string, string>) => string;

/** Nejdelší délka v minutách. */
export const OFF_TIMER_MAX = 720;
/**
 * Zrušený odpočet v pomocníku Datum a čas: konec daleko v budoucnu (31. 12. 2099). Pomocník nejde vyprázdnit
 * a konec v minulosti by automatizace „teď ≥ konec“ hned vypnula; takhle entita zůstane zapnutá (28. 12. 2026).
 */
export const OFF_TIMER_NEVER = Date.UTC(2099, 11, 31, 12) / 1000;
/** Konec (v sekundách), který znamená „bez odpočtu“. */
export const offTimerNever = (end: number): boolean => end >= OFF_TIMER_NEVER - 366 * 86400;
export const OFF_TIMER_TIMES = [30, 60, 90, 120];

/** Délky v nabídce: jen platné, nejvýš 8; prázdné = výchozí. */
export function offTimes(times: unknown, max = OFF_TIMER_MAX): number[] {
  const t = Array.isArray(times) ? times.map(Number).filter((x) => Number.isFinite(x) && x > 0 && x <= max) : [];
  return t.length ? t.slice(0, 8) : OFF_TIMER_TIMES.filter((x) => x <= max);
}

/** Délky z textového pole editoru „30, 60, 90“. */
export function parseTimes(v: string | undefined): number[] | undefined {
  const list = String(v ?? "").split(/[,;\s]+/).map(Number).filter((x) => Number.isFinite(x) && x > 0);
  return list.length ? offTimes(list) : undefined;
}

/** Délka „1 h 30 min“ / „45 min“. */
export function minutesText(m: number, t: T): string {
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h && r) return t("audio.guard_hm", { h: String(h), m: String(r) });
  if (h) return t("audio.guard_h", { h: String(h) });
  return t("audio.guard_m", { m: String(r) });
}

export interface OffTimerOptions {
  host: HTMLElement;
  /** Id plovoucí vrstvy (jedinečné v kartě). */
  id: string;
  t: T;
  label: string;
  /** Zbývající sekundy, 0 = neběží. */
  left: number;
  /** Zvolená délka v minutách (zvýrazněná položka, celý proužek). */
  minutes: number;
  times: number[];
  max?: number;
  /** Text položky Zrušit odpočet (výchozí audio.guard_cancel). */
  cancelLabel?: string;
  /** Smí měnit; jinak je řádek jen ke čtení. */
  canEdit: boolean;
  /** Zvolená délka v minutách, 0 = zrušit odpočet. */
  onPick: (minutes: number) => void;
}

/** Řádek Vypnout za a proužek zbývajícího času. */
export function renderOffTimer(o: OffTimerOptions): { row: TemplateResult; bar: TemplateResult | typeof nothing } {
  const { t, left } = o;
  const running = left > 0;
  const max = o.max ?? OFF_TIMER_MAX;
  const text = running ? timerText(left) : t("audio.guard_idle");
  const total = Math.max(left, (o.minutes || 0) * 60);
  const pick = (m: number) => {
    if (floatSupported) closeFloat(o.host, o.id);
    o.onPick(m);
  };
  const bar = running
    ? html`<div class="tvg-bar" role="progressbar" aria-label=${t("audio.guard_left", { time: text })} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round((left / total) * 100)}>
        <i style=${`width:${Math.min(100, (left / total) * 100).toFixed(1)}%`}></i>
      </div>`
    : nothing;
  const row =
    o.canEdit && floatSupported
      ? html`<button type="button" class="lt-menu tvg-row tvg-timer ${running ? "run" : ""}" aria-haspopup="dialog" @click=${(e: Event) => toggleFloat(e.currentTarget as HTMLElement, o.id)}>
            <vi-icon .icon=${"mdi:timer-sand"} still></vi-icon><span>${o.label}</span><b>${text}</b><span class="lt-chev" aria-hidden="true">›</span>
          </button>
          ${renderFloat({
            id: o.id,
            label: o.label,
            content: html`${renderPresets({
                items: [
                  ...o.times.map((m) => ({ name: minutesText(m, t), value: m, valueText: "" })),
                  ...(running ? [{ name: o.cancelLabel ?? t("audio.guard_cancel"), value: 0, valueText: "" }] : []),
                ],
                activeIndex: running ? o.times.indexOf(o.minutes) : -1,
                label: o.label,
                onSelect: (it) => pick(Number(it.value)),
              })}
              <form class="tvg-own" @submit=${(e: Event) => {
                e.preventDefault();
                const v = Number(((e.currentTarget as HTMLFormElement).elements.namedItem("m") as HTMLInputElement).value);
                if (Number.isFinite(v) && v > 0) pick(Math.min(max, v));
              }}>
                <input name="m" type="number" inputmode="numeric" min="1" max=${max} placeholder=${t("audio.guard_own")} aria-label=${t("audio.guard_own")} />
                <button type="submit" class="eqc on">${t("audio.guard_start")}</button>
              </form>`,
          })}`
      : html`<div class="lt-menu tvg-row tvg-timer ro ${running ? "run" : ""}">
          <vi-icon .icon=${"mdi:timer-sand"} still></vi-icon><span>${o.label}</span><b>${text}</b>
        </div>`;
  return { row, bar };
}
