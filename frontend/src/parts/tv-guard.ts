// Zámek TV a časovač vypnutí (karta Média, 14. 12. 2026).
// Nový sdílený díl: žádný dosavadní neumí zámek hlídaný integrací. Stav drží integrace Vi
// (custom_components/vi/tvguard.py), karta ho odebírá (vi/tv/subscribe) a jen ukazuje a mění.
// Vzhled z hotových dílů: řádek .lt-menu (Další… / efekty Světla), přepínač renderPowerSwitch,
// řádek Vypnout za s plovoucím seznamem délek a odpočtem je sdílený díl parts/off-timer.ts.
import { keepSubscribed } from "../core/keep-subscribed";
import { css, html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { recall, remember } from "../core/last-data";
import { OFF_TIMER_TIMES, minutesText, offTimes, renderOffTimer } from "./off-timer";
import { renderPowerSwitch, type PowerSwitchOptions } from "./switch";
import { stateText, tv } from "../tokens/tokens";

export interface TvGuardConfig {
  /** Řádek Zámek TV (zamčená TV se hned vypne). */
  lock?: boolean;
  /** Časovač vypnutí s odpočtem. */
  timer?: boolean;
  /** Po doběhnutí časovače TV zamknout (výchozí ano, když je zapnutý zámek). */
  lock_after?: boolean;
  /** Délky v minutách v nabídce (výchozí 30, 60, 90, 120). */
  times?: number[];
  /** Ptát se před zamknutím, odemknutím a zrušením odpočtu (výchozí ano). */
  confirm?: boolean;
}

export interface TvGuardState {
  locked: boolean;
  /** Konec časovače v ms (hodiny tohoto zařízení), 0 = neběží. */
  end: number;
  minutes: number;
  lock_after: boolean;
  protected: boolean;
  can_edit: boolean;
  can_timer: boolean;
}

export { minutesText };
export const TV_GUARD_TIMES = OFF_TIMER_TIMES;

export function guardTimes(c: TvGuardConfig | undefined): number[] {
  return offTimes(c?.times);
}

/** Odběr stavu z integrace pro jeden přehrávač; při změně zavolá onChange. */
export class TvGuardLink {
  state?: TvGuardState;
  failed = false;
  private entity = "";
  private unsub?: () => void;

  constructor(private onChange: () => void) {}

  sync(hass: HomeAssistant | undefined, entity: string | undefined, on: boolean): void {
    const key = on && entity ? entity : "";
    if (key === this.entity || (key && !hass?.connection)) return;
    this.stop();
    this.entity = key;
    if (!key || !hass?.connection) return;
    this.state = recall<TvGuardState>(`tvguard|${key}`);
    this.unsub = keepSubscribed<Record<string, unknown>>(hass.connection, (m) => this.apply(m), { type: "vi/tv/subscribe", entity_id: key }, () => {
      this.failed = true;
      this.onChange();
    });
  }

  stop(): void {
    this.unsub?.();
    this.unsub = undefined;
    this.entity = "";
    this.state = undefined;
  }

  apply(m: Record<string, unknown> | undefined): void {
    if (!m) return;
    const skew = Number(m.now) ? Date.now() - Number(m.now) : 0;
    const end = Number(m.end) || 0;
    this.state = {
      locked: m.locked === true,
      end: end ? end + skew : 0,
      minutes: Number(m.minutes) || 0,
      lock_after: m.lock_after === true,
      protected: m.protected === true,
      can_edit: m.can_edit === true,
      can_timer: m.can_timer === true,
    };
    if (this.entity) remember(`tvguard|${this.entity}`, this.state);
    this.failed = false;
    this.onChange();
  }

  /** Zbývající sekundy, 0 = neběží. */
  left(now = Date.now()): number {
    const e = this.state?.end ?? 0;
    return e > now ? Math.ceil((e - now) / 1000) : 0;
  }

  async set(hass: HomeAssistant | undefined, data: Record<string, unknown>): Promise<void> {
    if (!hass?.callWS || !this.entity) return;
    try {
      this.apply(await hass.callWS<Record<string, unknown>>({ type: "vi/tv/set", entity_id: this.entity, ...data }));
    } catch {
      /* bez oprávnění nebo starší integrace: stav zůstane, jak ho hlásí integrace */
    }
  }
}

export interface TvGuardOptions {
  cfg: TvGuardConfig;
  link: TvGuardLink;
  hass: HomeAssistant | undefined;
  remote?: string;
  /** Id plovoucí vrstvy (jedinečné v kartě). */
  id: string;
  t: (k: string, v?: Record<string, string>) => string;
  ask: (text: string) => Promise<boolean>;
  switchLook: PowerSwitchOptions["look"];
  host: HTMLElement;
}

/** Řádky Zámek TV a Vypnout za (s plovoucím seznamem délek a odpočtem). */
export function renderTvGuard(o: TvGuardOptions): TemplateResult | typeof nothing {
  const { cfg, link, t } = o;
  const s = link.state;
  if ((!cfg.lock && !cfg.timer) || !s) return nothing;
  const confirm = cfg.confirm !== false;
  const lockAfter = cfg.lock_after ?? !!cfg.lock;
  const base = o.remote ? { remote: o.remote } : {};

  const toggleLock = async () => {
    const next = !s.locked;
    if (confirm && !(await o.ask(t(next ? "audio.guard_lock_ask" : "audio.guard_unlock_ask")))) return;
    await link.set(o.hass, { ...base, locked: next });
  };
  const start = async (m: number) => {
    if (!m || m <= 0) {
      if (confirm && !(await o.ask(t("audio.guard_cancel_ask")))) return;
      await link.set(o.hass, { ...base, minutes: 0 });
      return;
    }
    await link.set(o.hass, { ...base, minutes: Math.round(m), lock_after: lockAfter });
  };

  const lockRow = cfg.lock
    ? html`<div class="lt-menu tvg-row tvg-lock ${s.locked ? "locked" : ""}">
        <vi-icon .icon=${s.locked ? "mdi:lock" : "mdi:lock-open-variant-outline"} still></vi-icon>
        <span>${t("audio.guard_lock")}</span>
        <b>${t(s.locked ? "audio.guard_locked" : "audio.guard_unlocked")}</b>
        ${s.can_edit
          ? renderPowerSwitch({ look: o.switchLook, on: s.locked, label: t("audio.guard_lock"), texts: { on: t("looks.sw_on"), off: t("looks.sw_off") }, onTap: () => void toggleLock() })
          : nothing}
      </div>`
    : nothing;

  const timer = cfg.timer
    ? renderOffTimer({
        host: o.host,
        id: o.id,
        t,
        label: t("audio.guard_timer"),
        left: link.left(),
        minutes: s.minutes,
        times: guardTimes(cfg),
        canEdit: s.can_timer && (!cfg.lock || s.can_edit),
        onPick: (m) => void start(m),
      })
    : undefined;

  return html`<div class="tvguard" part="tv-guard">${lockRow}${timer?.row ?? nothing}${timer?.bar ?? nothing}</div>`;
}

/** Styly dílu (karta je přidá ke svým). */
export const tvGuardStyles = css`
  .tvguard {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: ${tv("space-gap-small")};
    margin-top: ${tv("space-section")};
  }
  /* Zámek a časovač patří integraci, ne televizi: jdou ovládat a číst i u nedostupné (odpojené) TV. */
  .card.unavailable .tvguard {
    pointer-events: auto;
  }
  .card.unavailable:has(.tvguard) {
    opacity: 1;
  }
  .card.unavailable:has(.tvguard) > :not(.controls, dialog),
  .card.unavailable .controls:has(> .tvguard) > :not(.tvguard, dialog) {
    opacity: ${tv("opacity-unavail")};
  }
  .tvguard .lt-menu {
    margin-top: 0;
  }
  .tvg-row {
    min-height: ${tv("size-touch")};
  }
  .tvg-row > span:not(.lt-chev) {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tvg-row > b {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Úzká karta: u zámku stačí ikona zámku a stav (Zapnutí zakázáno / Odemčeno). */
  @container (max-width: 300px) {
    .tvg-lock > span {
      display: none;
    }
    .tvg-lock > b {
      flex: 1;
      margin-left: 0;
    }
  }
  div.tvg-row {
    cursor: default;
  }
  .tvg-row > vi-icon {
    flex: none;
    color: ${tv("color-text-muted")};
  }
  .tvg-lock.locked > vi-icon,
  .tvg-lock.locked b {
    color: ${stateText("status-crit")};
  }
  .tvg-timer.run > vi-icon,
  .tvg-timer.run b {
    color: ${stateText("status-warn")};
    font-variant-numeric: tabular-nums;
  }
  .tvg-lock .rbtn {
    flex: none;
  }
  .tvg-bar {
    height: 3px;
    border-radius: 2px;
    background: color-mix(in srgb, ${tv("color-text")} 12%, transparent);
    overflow: hidden;
  }
  .tvg-bar i {
    display: block;
    height: 100%;
    background: ${tv("status-warn")};
    transition: width 1s linear;
  }
  @media (prefers-reduced-motion: reduce) {
    .tvg-bar i {
      transition: none;
    }
  }
  .tvg-own {
    display: flex;
    gap: ${tv("space-gap-small")};
    margin-top: ${tv("space-gap-small")};
  }
  .tvg-own input {
    flex: 1;
    /* Text „Vlastní (min)“ se vejde celý (plovoucí vrstva se rozšíří). */
    min-width: 8.5em;
    min-height: ${tv("size-touch")};
    padding: 0 ${tv("space-preset-x")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
    border-radius: ${tv("radius-panel")};
    background: ${tv("color-panel")};
    color: ${tv("color-text")};
    font: inherit;
  }
  /* Spustit: stejné ve všech kartách (styl .eqc má jen Média). */
  .tvg-own button.eqc.on {
    min-height: ${tv("size-touch")};
    padding: 0 ${tv("space-row")};
    border: ${tv("border-width")} solid transparent;
    border-radius: ${tv("radius-preset")};
    background: var(--vi-color-selected, ${tv("color-light")});
    color: var(--vi-color-on-selected, ${tv("color-on-light")});
    font: inherit;
    font-size: ${tv("font-size-small")};
    font-weight: ${tv("font-weight-label")};
    cursor: pointer;
  }
`;
