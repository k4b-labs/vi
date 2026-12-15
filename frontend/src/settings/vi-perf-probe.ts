// Sonda 5: výkon skla. Stránka s N skleněnými kartami a měření plynulosti
// v plném a úsporném režimu, při pohyblivém pozadí (nejhorší případ)
// a při posouvání se statickým pozadím (běžný dashboard).
// Otevře se tlačítkem v panelu Vi nebo adresou /vi?perf=1.
import { LitElement, css, html, type PropertyValues } from "lit";
import { property, state } from "lit/decorators.js";
import { deviceInfo, measureFrames, type FrameStats } from "../core/frame-meter";
import { localize } from "../core/localize";
import type { PerfMode } from "../core/perf-mode";
import { LOW_MODE_HOST_CSS } from "../tokens/low-mode";
import type { HomeAssistant } from "../core/types";

interface Result {
  label: string;
  count: number;
  stats: FrameStats;
}

type Scenario = { mode: PerfMode; scroll: boolean };

const COUNTS = [6, 12, 24] as const;
const MEASURE_MS = 6000;
const SETTLE_MS = 1000;
const SCROLL_PX_PER_S = 800;
const SCENARIOS: Scenario[] = [
  { mode: "full", scroll: false },
  { mode: "low", scroll: false },
  { mode: "full", scroll: true },
  { mode: "low", scroll: true },
];

export class ViPerfProbe extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @state() private count = 12;
  /** Režim jen pro tuto stránku (porovnání); volbu zařízení nemění. */
  @state() private mode: PerfMode = "full";
  @state() private bgMotion = true;
  @state() private running = false;
  @state() private liveFps = 0;
  @state() private results: Result[] = [];
  private liveStop = false;
  private scrolling = false;

  protected updated(changed: PropertyValues): void {
    if (changed.has("mode")) this.setAttribute("data-vi-perf", this.mode);
  }

  /** Plynule posouvá stránku dolů a nahoru, dokud scrolling = true. */
  private autoScroll(): void {
    let last = performance.now();
    let dir = 1;
    const step = (t: number) => {
      if (!this.scrolling) return;
      const max = this.scrollHeight - this.clientHeight;
      this.scrollTop += dir * ((t - last) / 1000) * SCROLL_PX_PER_S;
      last = t;
      if (this.scrollTop >= max - 1) dir = -1;
      else if (this.scrollTop <= 0) dir = 1;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  private label(s: Scenario): string {
    return `${this.t(s.scroll ? "perf.scroll" : "perf.moving")} · ${this.t(s.mode === "low" ? "perf.low" : "perf.full")}`;
  }

  private t(key: string): string {
    return localize(this.hass, key);
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.liveStop = false;
    void this.liveLoop();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.liveStop = true;
  }

  private async liveLoop(): Promise<void> {
    while (!this.liveStop) {
      const s = await measureFrames(1000);
      this.liveFps = s.fps;
    }
  }

  private async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    const startMode = this.mode;
    for (const s of SCENARIOS) {
      this.mode = s.mode;
      // Pohyb: pozadí se hýbe, stránka stojí. Posouvání: pozadí stojí, stránka se posouvá.
      this.bgMotion = !s.scroll;
      this.scrollTop = 0;
      await new Promise((r) => setTimeout(r, SETTLE_MS));
      if (s.scroll) {
        this.scrolling = true;
        this.autoScroll();
      }
      const stats = await measureFrames(MEASURE_MS);
      this.scrolling = false;
      this.results = [...this.results, { label: this.label(s), count: this.count, stats }];
    }
    this.scrollTop = 0;
    this.mode = startMode;
    this.bgMotion = true;
    this.running = false;
  }

  private get report(): string {
    const lines = this.results.map(
      (r) =>
        `${r.label} ×${r.count}: ${r.stats.fps} FPS, p95 ${r.stats.p95Ms} ms, max ${r.stats.worstMs} ms, ${this.t("perf.jank")} ${r.stats.jankPct} %`,
    );
    return [deviceInfo(this.t("perf.cores")), ...lines].join("\n");
  }

  private renderCard(i: number) {
    return html`
      <div class="card">
        <div class="head">
          <span class="tile"><span class="glow"></span></span>
          <span class="text">
            <span class="title">${this.t("perf.card")} ${i + 1}</span>
            <span class="status"><span class="dot"></span>${this.t("perf.on")}</span>
          </span>
        </div>
        <div class="slider"><span class="thumb"></span></div>
      </div>
    `;
  }

  render() {
    return html`
      <div class="bg ${this.bgMotion ? "anim" : ""}" aria-hidden="true">
        <span class="blob b1"></span><span class="blob b2"></span><span class="blob b3"></span>
      </div>
      <div class="controls">
        <div class="row">
          <button type="button" @click=${() => this.dispatchEvent(new CustomEvent("close"))}>← ${this.t("perf.back")}</button>
          <strong class="fps" aria-live="off">${this.liveFps} FPS</strong>
        </div>
        <p class="info">${deviceInfo(this.t("perf.cores"))}</p>
        <p class="motion-note">${this.t("perf.reduced_motion")}</p>
        <div class="row" role="group" aria-label=${this.t("perf.count")}>
          <span>${this.t("perf.count")}:</span>
          ${COUNTS.map(
            (c) => html`<button
              type="button"
              ?disabled=${this.running}
              aria-pressed=${this.count === c ? "true" : "false"}
              @click=${() => (this.count = c)}
            >
              ${c}
            </button>`,
          )}
        </div>
        <div class="row" role="group" aria-label=${this.t("perf.mode")}>
          <span>${this.t("perf.mode")}:</span>
          ${(["full", "low"] as const).map(
            (m) => html`<button
              type="button"
              ?disabled=${this.running}
              aria-pressed=${this.mode === m ? "true" : "false"}
              @click=${() => (this.mode = m)}
            >
              ${this.t(m === "full" ? "perf.full" : "perf.low")}
            </button>`,
          )}
        </div>
        <div class="row">
          <button
            type="button"
            ?disabled=${this.running}
            aria-pressed=${this.bgMotion ? "true" : "false"}
            @click=${() => (this.bgMotion = !this.bgMotion)}
          >
            ${this.t("perf.bg_motion")}
          </button>
          <button type="button" class="primary" ?disabled=${this.running} @click=${() => void this.run()}>
            ${this.running ? this.t("perf.running") : this.t("perf.run")}
          </button>
        </div>
        ${this.results.length ? html`<pre class="report">${this.report}</pre>` : ""}
      </div>
      <div class="grid">
        ${Array.from({ length: this.count }, (_, i) => this.renderCard(i))}
      </div>
    `;
  }

  static styles = [LOW_MODE_HOST_CSS, css`
    :host {
      position: relative;
      display: block;
      height: 100vh;
      overflow-x: hidden;
      overflow-y: auto;
      color: var(--vi-color-text, #fff);
      background: var(--vi-color-page, #10131c);
    }
    /* Pozadí stojí na místě a karty se posouvají nad ním (jako dashboard s obrázkem pozadí). */
    .bg {
      position: sticky;
      top: 0;
      height: 100vh;
      margin-bottom: -100vh;
      overflow: hidden;
    }
    .blob {
      position: absolute;
      width: 55vmax;
      height: 55vmax;
      border-radius: 50%;
      opacity: 0.55;
      filter: blur(var(--vi-perf-blob-blur, 40px));
    }
    .b1 {
      background: var(--vi-color-accent-1, #35c6ff);
      left: -15vmax;
      top: -10vmax;
    }
    .b2 {
      background: var(--vi-color-accent-2, #ff4fa3);
      right: -20vmax;
      top: 20vh;
    }
    .b3 {
      background: var(--vi-color-accent-3, #ffb43a);
      left: 20vw;
      bottom: -25vmax;
    }
    .bg.anim .b1 {
      animation: drift 9s ease-in-out infinite alternate;
    }
    .bg.anim .b2 {
      animation: drift 11s ease-in-out infinite alternate-reverse;
    }
    .bg.anim .b3 {
      animation: drift 13s ease-in-out infinite alternate;
    }
    @keyframes drift {
      from {
        transform: translate(0, 0);
      }
      to {
        transform: translate(12vw, 10vh);
      }
    }
    .controls,
    .grid {
      position: relative;
    }
    .controls {
      display: grid;
      gap: var(--vi-space-gap-small, 6px);
      padding: var(--vi-space-page, 16px);
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--vi-space-gap-small, 6px);
    }
    .fps {
      margin-left: auto;
      font-size: var(--vi-font-size-value, 22px);
      font-weight: var(--vi-font-weight-number, 700);
    }
    .info,
    .motion-note {
      margin: 0;
      color: var(--vi-color-text-muted, rgba(255, 255, 255, 0.7));
      font-size: var(--vi-font-size-small, 13px);
    }
    .motion-note {
      display: none;
    }
    button {
      min-height: var(--vi-size-touch, 44px);
      min-width: var(--vi-size-touch, 44px);
      padding: 0 var(--vi-space-gap, 12px);
      border-radius: var(--vi-radius-control, 18px);
      border: var(--vi-border-width, 1px) solid var(--vi-color-border, rgba(255, 255, 255, 0.22));
      background: var(--vi-color-panel, rgba(10, 12, 20, 0.38));
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    button[aria-pressed="true"],
    button.primary {
      background: var(--vi-color-text, #fff);
      color: var(--vi-color-on-light, #10131c);
    }
    button:disabled {
      opacity: var(--vi-opacity-disabled, 0.55);
    }
    button:focus-visible {
      outline: var(--vi-focus-width, 2px) solid var(--vi-color-accent-1, #35c6ff);
      outline-offset: var(--vi-focus-offset, 2px);
    }
    .report {
      margin: 0;
      padding: var(--vi-space-gap, 12px);
      border-radius: var(--vi-radius-control, 12px);
      background: var(--vi-color-panel, rgba(10, 12, 20, 0.6));
      white-space: pre-wrap;
      user-select: all;
      font-size: var(--vi-font-size-small, 13px);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(var(--vi-perf-card-min, 260px), 1fr));
      gap: var(--vi-space-gap, 12px);
      padding: 0 var(--vi-space-page, 16px) var(--vi-space-page, 16px);
    }
    .card {
      display: grid;
      gap: var(--vi-space-gap, 12px);
      padding: var(--vi-space-card, 18px);
      border-radius: var(--vi-radius-card, 28px);
      border: var(--vi-border-width, 1px) solid var(--vi-color-border, rgba(255, 255, 255, 0.22));
      box-shadow: var(--vi-shadow-card, 0 12px 32px rgba(0, 0, 0, 0.35)), inset 0 1px 0 var(--vi-color-highlight, rgba(255, 255, 255, 0.14));
    }
    .card {
      background: linear-gradient(
        160deg,
        var(--vi-color-surface-1, rgba(255, 255, 255, 0.22)),
        var(--vi-color-surface-2, rgba(255, 255, 255, 0.08)) 50%,
        var(--vi-color-surface-3, rgba(255, 255, 255, 0.05))
      ),
      var(--vi-glass-underlay, transparent);
      backdrop-filter: var(--vi-glass-backdrop, blur(var(--vi-glass-blur, 22px)) saturate(var(--vi-glass-saturate, 140%)));
    }
    .head {
      display: flex;
      align-items: center;
      gap: var(--vi-space-gap, 12px);
    }
    .tile {
      position: relative;
      width: var(--vi-size-tile, 56px);
      height: var(--vi-size-tile, 56px);
      border-radius: var(--vi-radius-tile, 18px);
      background: var(--vi-color-panel, rgba(10, 12, 20, 0.38));
      overflow: hidden;
      flex: none;
    }
    .glow {
      position: absolute;
      /* Úsporný režim záři roztáhne na celou dlaždici, měkký okraj pak nahradí rozmazání. */
      inset: var(--vi-glow-spread, var(--vi-space-glow-inset, 8px));
      border-radius: 50%;
      /* Úsporný režim nahradí rozmazanou točící se záři stojícím měkkým přechodem (tokens/low-mode.ts). */
      background: var(
        --vi-glow-image,
        linear-gradient(
          135deg,
          var(--vi-color-accent-1, #35c6ff),
          var(--vi-color-accent-2, #ff4fa3),
          var(--vi-color-accent-3, #ffb43a)
        )
      );
      filter: var(--vi-glow-filter, blur(var(--vi-glow-blur, 8px)));
      animation: var(--vi-glow-animation, hue var(--vi-motion-glow-duration, 14s) linear infinite);
    }
    @keyframes hue {
      to {
        filter: blur(var(--vi-glow-blur, 8px)) hue-rotate(360deg);
      }
    }
    .text {
      display: grid;
    }
    .title {
      font-size: var(--vi-font-size-title, 22px);
      font-weight: var(--vi-font-weight-title, 650);
    }
    .status {
      display: flex;
      align-items: center;
      gap: var(--vi-space-gap-small, 6px);
      font-size: var(--vi-font-size-status, 14px);
      color: var(--vi-color-text-muted, rgba(255, 255, 255, 0.7));
    }
    .dot {
      width: var(--vi-size-dot, 8px);
      height: var(--vi-size-dot, 8px);
      border-radius: 50%;
      background: var(--vi-color-status-on, #35c6ff);
    }
    .slider {
      position: relative;
      height: var(--vi-size-slider, 46px);
      border-radius: var(--vi-radius-slider, 16px);
      background: linear-gradient(
        90deg,
        var(--vi-color-accent-1, #35c6ff),
        var(--vi-color-accent-2, #ff4fa3),
        var(--vi-color-accent-3, #ffb43a)
      );
    }
    .thumb {
      position: absolute;
      top: 0;
      left: 60%;
      width: var(--vi-size-thumb, 16px);
      height: 100%;
      border-radius: var(--vi-radius-thumb, 8px);
      background: var(--vi-color-text, #fff);
    }
    @media (prefers-reduced-motion: reduce) {
      .bg.anim .blob,
      .glow {
        animation: none;
      }
      .motion-note {
        display: block;
      }
    }
  `];
}
