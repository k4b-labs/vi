// Sdílený díl: Přehrát den (návrh 34 bod 14, z Topení a Energie; převzala Mapa sítě). Posuvník času pod kartou,
// karta kreslí stejným kódem, jen se stavy entit z vybrané chvíle posledních 24 h (historie HA).
// Karta: `this.hass = replay.sync(this.hass, changed.has("hass"))` ve willUpdate, `replay.render()` do šablony,
// `replay.stop()` při odpojení a replayStyles do stylů. Části pro vlastní CSS: replay.
import { css, html, nothing, type LitElement, type TemplateResult } from "lit";
import { HistoryLoader, type Point } from "../core/history";
import type { HassEntity, HomeAssistant } from "../core/types";
import { cssVar, stateText, TOKEN_DEFAULTS, tv } from "../tokens/tokens";
import { closeFloat, floatSupported, renderFloat, toggleFloat } from "./floating";
import { renderPresets } from "./presets";
import { press } from "./press";
import { renderSlider, type SliderOptions } from "./slider";

export const REPLAY_H = 24;
const SPEEDS = [1, 2, 3, 5, 10];

export interface ReplayOptions {
  /** Má karta historii zapnutou (a v podobě, která ji ukazuje)? */
  on(): boolean;
  /** Entity, jejichž stavy se přehrávají. */
  ids(hass: HomeAssistant): string[];
  t(key: string): string;
  lang(): string | undefined;
  /** Po stisku Teď lištu sbalit na tlačítko, nebo jen ztlumit. */
  style(): "collapse" | "dim";
  sliderLook(): SliderOptions["look"];
  /** Lišta po stranách (celá obrazovka na šířku): délka svislé osy a třída navíc. */
  side?(): { len: number; cls: string } | undefined;
  /** Historii načíst až po otevření lišty (Mapa sítě: desítky entit). */
  lazy?: boolean;
}

export class ReplayController {
  /** Chvíle, kterou karta ukazuje (ms); undefined = živě. */
  at?: number;
  playing = false;
  /** Rychlost přehrávání (koment O53): 1× = den za 48 s. */
  speed = 1;
  private timer?: number;
  /** Tlačítko rychlosti je právě držené (nabídka se otevře až po puštění). */
  private held = false;
  /** Lišta otevřená i živě (podoba „collapse“ po ťuknutí na Historie dne). */
  private open = false;
  private live?: HomeAssistant;
  private past?: HomeAssistant;
  private readonly history: HistoryLoader;

  constructor(
    private readonly host: LitElement,
    private readonly o: ReplayOptions,
  ) {
    this.history = new HistoryLoader(() => host.requestUpdate());
  }

  /** hass, se kterým má karta kreslit: živý, nebo se stavy z vybrané chvíle. */
  sync(hass: HomeAssistant | undefined, changed: boolean): HomeAssistant | undefined {
    if (changed && hass !== this.past) this.live = hass;
    // Přehrávání vypnuté nebo jiná podoba karty: lišta zmizí, proto zpět na živé stavy.
    if (this.at !== undefined && !this.o.on()) {
      this.stop();
      this.at = undefined;
    }
    if (this.at !== undefined && this.live) return (this.past = this.build(this.live, this.at));
    this.past = undefined;
    return this.live ?? hass;
  }

  private load(): void {
    if (this.live && this.o.on()) this.history.update(this.live, this.o.ids(this.live).map((id) => ({ id })), REPLAY_H);
  }

  /** Kopie hass se stavy entit platnými v čase t (poslední záznam před ním; bez záznamu stav beze změny). */
  private build(live: HomeAssistant, t: number): HomeAssistant {
    const states = { ...(live.states ?? {}) };
    for (const id of this.o.ids(live)) {
      const pts = this.history.points(live, id, REPLAY_H);
      let p: Point | undefined;
      for (const q of pts) {
        if (q.t <= t) p = q;
        else break;
      }
      if (p && states[id]) states[id] = { ...states[id], state: p.s, last_changed: new Date(p.t).toISOString() } as HassEntity;
    }
    return { ...live, states };
  }

  private set(t: number | undefined): void {
    this.at = t;
    if (t === undefined) this.stop();
    this.host.requestUpdate();
  }

  stop(): void {
    this.playing = false;
    if (this.timer) window.clearInterval(this.timer);
    this.timer = undefined;
  }

  /** ▶: 24 h zhruba za 48 s krát rychlost (6 min po 200 ms); na konci se zastaví (zůstane v historii). */
  private toggle(): void {
    if (this.playing) {
      this.stop();
      this.host.requestUpdate();
      return;
    }
    const now = Date.now();
    const from = now - REPLAY_H * 3.6e6;
    if (this.at === undefined || this.at >= now - 60_000) this.at = from;
    this.playing = true;
    this.timer = window.setInterval(() => {
      const next = (this.at ?? from) + 6 * 60_000 * this.speed;
      if (next >= Date.now()) {
        this.at = Date.now();
        this.stop();
      } else this.at = next;
      this.host.requestUpdate();
    }, 200);
    this.host.requestUpdate();
  }

  /** Rychlost: ťuknutí další rychlost, podržení nabídka rychlostí (koment O80). */
  private renderSpeed(): TemplateResult {
    const all = SPEEDS;
    const set = (v: number): void => {
      this.speed = v;
      this.host.requestUpdate();
    };
    const pr = press(
      () => set(all[(all.indexOf(this.speed) + 1) % all.length]),
      () => {
        const b = this.host.shadowRoot?.querySelector<HTMLElement>(".rpspeed");
        if (!b || !floatSupported) return;
        // Koment O96: nabídku otevřít až po puštění – puštění mimo nabídku ji jinak hned zavřelo („klepnutí mimo“).
        const open = () => window.setTimeout(() => toggleFloat(b, "rp-speed"), 0);
        if (!this.held) return open();
        const up = () => {
          window.removeEventListener("pointerup", up, true);
          window.removeEventListener("pointercancel", up, true);
          this.held = false;
          open();
        };
        window.addEventListener("pointerup", up, true);
        window.addEventListener("pointercancel", up, true);
      },
    );
    const down = (e: PointerEvent) => {
      this.held = true;
      pr.down(e);
    };
    const release = (e: PointerEvent) => {
      // Zachytávání na window (výše) si puštění převezme samo; tady jen konec běžného ťuknutí.
      window.setTimeout(() => (this.held = false), 0);
      pr.up(e);
    };
    return html`<button type="button" class="rpbtn rpspeed" aria-label=${`${this.o.t("heat.replay_speed")}: ${this.speed}×`}
        @pointerdown=${down} @pointermove=${pr.move} @pointerup=${release} @pointercancel=${release} @click=${pr.click} @contextmenu=${pr.contextmenu} @keydown=${pr.keydown}>${this.speed}×</button>
      ${floatSupported
        ? renderFloat({
            id: "rp-speed",
            label: this.o.t("heat.replay_speed"),
            content: renderPresets({
              items: all.map((v) => ({ name: `${v}×`, value: v, valueText: "" })),
              activeIndex: all.indexOf(this.speed),
              label: this.o.t("heat.replay_speed"),
              onSelect: (_it, i) => {
                closeFloat(this.host, "rp-speed");
                set(all[i]);
              },
            }),
          })
        : nothing}`;
  }

  /** Lišta: ▶ / ❚❚, posuvník času, čas, Teď; štítek Historie / Živě. Na celé obrazovce stejná lišta pod schématem. */
  render(): TemplateResult | typeof nothing {
    if (!this.o.on()) return nothing;
    const live = this.at === undefined;
    if (!this.o.lazy || !live) this.load();
    const style = this.o.style();
    const lang = this.o.lang();
    const now = Date.now();
    const from = now - REPLAY_H * 3.6e6;
    const t = this.at ?? now;
    const clock = (x: number) => {
      try {
        return new Date(x).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
      } catch {
        return new Date(x).toTimeString().slice(0, 5);
      }
    };
    // Štítek Živě / Historie: obě podoby v jedné buňce, šířka podle delší, stojí vždy vpravo (#429, #435).
    const side = this.o.side?.();
    const chips = html`<span class="rpchips" role="status">
      <span class="rpchip now ${live ? "" : "off"}">${side ? nothing : "● "}${this.o.t("heat.replay_live")}</span>
      <span class="rpchip hist ${live ? "off" : ""}" aria-label=${`${this.o.t("heat.replay_hist")} ${clock(t)}`}>${side ? nothing : `${this.o.t("heat.replay_hist")} `}${clock(t)}</span>
    </span>`;
    const openBar = () => {
      this.open = true;
      this.set(now);
    };
    if (live && style === "collapse" && !this.open) {
      if (side)
        return html`<div class="rplay side ${side.cls}" part="replay">
          <div class="rpcol">${chips}<button type="button" class="rpbtn" aria-label=${this.o.t("heat.replay_open")} @click=${openBar}><vi-icon .icon=${"mdi:history"} still></vi-icon></button></div>
        </div>`;
      return html`<div class="rplay" part="replay">
        <div class="rpbar">
          <button type="button" class="rpopen" @click=${openBar}><vi-icon .icon=${"mdi:history"} still></vi-icon>${this.o.t("heat.replay_open")}</button>
          <span class="rpgap"></span>
          ${chips}
        </div>
      </div>`;
    }
    const pct = ((t - from) / (now - from)) * 100;
    const controls = html`<button type="button" class="rpnow" ?disabled=${live} @click=${() => {
          this.open = false;
          this.set(undefined);
        }}>${this.o.t("heat.replay_now")}</button>
        <button type="button" class="rpbtn" aria-label=${this.o.t(this.playing ? "heat.replay_pause" : "heat.replay_play")} @click=${() => this.toggle()}>
          <vi-icon .icon=${this.playing ? "mdi:pause" : "mdi:play"} still></vi-icon>
        </button>
        ${this.renderSpeed()}`;
    const range = html`<div class="rprng">${renderSlider({
          min: 0,
          max: 1000,
          step: 1,
          value: Math.round(pct * 10),
          label: this.o.t("heat.replay_time"),
          hideLabel: true,
          hideValue: true,
          hideValueName: true,
          valueText: clock(t),
          ticks: [],
          active: !live,
          look: this.o.sliderLook(),
          size: `var(${cssVar("size-member-slider")}, ${TOKEN_DEFAULTS["size-member-slider"]})`,
          ...(side ? { vertical: true, vars: { "slider-length": `${side.len}px` } } : {}),
          onInput: (x) => {
            this.stop();
            this.set(from + (x / 1000) * (Date.now() - from));
          },
          onCommit: (x) => this.set(from + (x / 1000) * (Date.now() - from)),
        })}</div>`;
    const cls = `${live ? "live" : "hist"} ${live && style === "dim" ? "dim" : ""}`;
    if (side)
      return html`<div class="rplay side ${side.cls} ${cls}" part="replay">
        <div class="rpcol">${controls}</div>
        <div class="rpcol">${chips}${range}</div>
      </div>`;
    return html`<div class="rplay ${cls}" part="replay">
      <div class="rpbar">
        ${controls}
        ${range}
        ${chips}
      </div>
    </div>`;
  }
}

export const replayStyles = css`
  .rplay {
    display: grid;
    gap: ${tv("space-gap-small")};
    margin-top: ${tv("space-gap")};
  }
  .rpbar {
    display: flex;
    align-items: center;
    gap: ${tv("space-row")};
    min-width: 0;
  }
  .rplay.dim .rpbar > :not(.rpchips):not(.float) {
    opacity: max(0.7, ${tv("text-dim")});
  }
  .rpbtn,
  .rpnow,
  .rpopen {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: ${tv("size-touch")};
    min-height: ${tv("size-touch")};
    padding: 0 ${tv("space-preset-x")};
    border: ${tv("border-width")} solid ${tv("color-border")};
    border-radius: 999px;
    background: ${tv("color-control")};
    color: ${tv("color-text")};
    font: inherit;
    font-weight: ${tv("font-weight-label")};
    cursor: pointer;
  }
  .rpbtn {
    padding: 0;
  }
  .rpspeed {
    font-variant-numeric: tabular-nums;
  }
  .rpopen {
    justify-self: start;
  }
  .rpbtn:focus-visible,
  .rpnow:focus-visible,
  .rpopen:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  .rprng {
    flex: 1;
    min-width: 0;
  }
  .rpgap {
    flex: 1;
  }
  .rprng .slider {
    margin-top: 0;
  }
  .rpnow:disabled {
    opacity: 0.4;
    cursor: default;
  }
  /* Živě i Historie v jedné buňce: šířka podle delšího, ostatní prvky řady se nemění (#432, #433). */
  .rpchips {
    flex: none;
    display: grid;
    justify-items: end;
  }
  .rpchip {
    grid-area: 1 / 1;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    padding: 2px 10px;
    border-radius: 999px;
    font-size: ${tv("font-size-small")};
    font-weight: ${tv("font-weight-label")};
  }
  .rpchip.off {
    display: inline;
    visibility: hidden;
  }
  .rpchip.hist {
    color: ${stateText("status-warn")};
    background: color-mix(in srgb, ${tv("status-warn")} 18%, transparent);
  }
  .rpchip.now {
    color: ${stateText("status-ok")};
    background: color-mix(in srgb, ${tv("status-ok")} 18%, transparent);
  }
  .rpcol {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: ${tv("space-row")};
    min-width: ${tv("size-touch")};
    pointer-events: auto;
  }
  /* Sbalená lišta má jen pravý sloupec: ikona Historie pod Živě (koment O152). */
  .rpcol:last-child {
    margin-left: auto;
    justify-content: flex-start;
  }
  .rplay.side .rpnow {
    padding: 0 6px;
  }
  .rplay.side .rpchips {
    justify-items: center;
  }
  .rplay.side .rpchip {
    padding: 2px 7px;
  }
  .rplay.side .rprng {
    flex: none;
  }
  .rplay.side .srow {
    display: none;
  }
  .rplay.side.dim .rpcol > :not(.rpchips):not(.float) {
    opacity: 0.45;
  }
  /* Úzká karta: posuvník času na vlastním řádku. */
  @container (max-width: 419px) {
    .rpbar {
      flex-wrap: wrap;
      gap: ${tv("space-gap-small")};
    }
    .rprng {
      order: 1;
      flex-basis: 100%;
    }
    .rprng ~ .rpchips {
      margin-left: auto;
    }
  }
`;
