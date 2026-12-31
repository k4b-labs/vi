// Jedna položka „Vi“ ve výběru karet HA (22. 11. 2026): místo velkých náhledů všech karet
// je v nabídce jen „Vi“; po jejím výběru editor ukáže seznam karet Vi a klepnutím se karta
// změní na vybranou (HA pak otevře její vlastní editor).
import { LitElement, css, html, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import type { HomeAssistant } from "../core/types";
import { localize } from "../core/localize";
import { tv } from "../tokens/tokens";
import { viMark } from "../core/logo";

export const CHOOSER_CARD_TYPE = "vi-card";
export const CHOOSER_CARD_EDITOR = "vi-card-editor";

/** Karty Vi nabízené ve výběru (typ, klíč textů, ikona). */
export const VI_CARDS: { type: string; key: string; icon: string }[] = [
  { type: "vi-light-card", key: "light", icon: "mdi:lightbulb-on-outline" },
  { type: "vi-strip-card", key: "strip", icon: "mdi:led-strip-variant" },
  { type: "vi-mode-card", key: "mode", icon: "mdi:tune-variant" },
  { type: "vi-switch-card", key: "switch", icon: "mdi:toggle-switch-outline" },
  { type: "vi-sensor-card", key: "sensor", icon: "mdi:chart-areaspline" },
  { type: "vi-graph-card", key: "graph", icon: "mdi:chart-line" },
  { type: "vi-entities-card", key: "entities", icon: "mdi:format-list-bulleted" },
  { type: "vi-scenes-card", key: "scenes", icon: "mdi:palette-outline" },
  { type: "vi-thermostat-card", key: "thermo", icon: "mdi:thermostat" },
  { type: "vi-ventilation-card", key: "vent", icon: "mdi:hvac" },
  { type: "vi-fan-card", key: "fan", icon: "mdi:fan" },
  { type: "vi-timer-card", key: "timer", icon: "mdi:timer-outline" },
  { type: "vi-appliance-card", key: "appliance", icon: "mdi:washing-machine" },
  { type: "vi-battery-card", key: "battery", icon: "mdi:battery-high" },
  { type: "vi-notify-card", key: "notify", icon: "mdi:bell-outline" },
  { type: "vi-charger-card", key: "charger", icon: "mdi:ev-station" },
  { type: "vi-storage-card", key: "storage", icon: "mdi:home-battery" },
  { type: "vi-calendar-card", key: "calendar", icon: "mdi:calendar" },
  { type: "vi-network-card", key: "net", icon: "mdi:lan" },
  { type: "vi-ports-card", key: "ports", icon: "mdi:ethernet" },
  { type: "vi-zigbee-card", key: "zig", icon: "mdi:zigbee" },
  { type: "vi-room-card", key: "room", icon: "mdi:sofa-outline" },
  { type: "vi-person-card", key: "person", icon: "mdi:account-group" },
  { type: "vi-irrigation-card", key: "irrigation", icon: "mdi:sprinkler-variant" },
  { type: "vi-template-card", key: "template", icon: "mdi:code-braces" },
  { type: "vi-clock-card", key: "clock", icon: "mdi:clock-outline" },
  { type: "vi-printer-card", key: "printer", icon: "mdi:printer-3d" },
  { type: "vi-cover-card", key: "cover", icon: "mdi:window-shutter" },
  { type: "vi-lock-card", key: "lock", icon: "mdi:lock" },
  { type: "vi-alarm-card", key: "alarm", icon: "mdi:shield-home" },
  { type: "vi-camera-card", key: "camera", icon: "mdi:cctv" },
  { type: "vi-photo-card", key: "photo", icon: "mdi:image-multiple" },
  { type: "vi-weather-card", key: "weather", icon: "mdi:weather-partly-cloudy" },
  { type: "vi-picture-card", key: "picture", icon: "mdi:image-marker" },
  { type: "vi-robot-card", key: "robot", icon: "mdi:robot-vacuum" },
  { type: "vi-car-card", key: "car", icon: "mdi:car" },
  { type: "vi-pool-card", key: "pool", icon: "mdi:pool" },
  { type: "vi-heating-card", key: "heat", icon: "mdi:heating-coil" },
  { type: "vi-heating-curve-card", key: "curve", icon: "mdi:chart-bell-curve-cumulative" },
  { type: "vi-energy-card", key: "energy", icon: "mdi:solar-power-variant" },
  { type: "vi-settings-card", key: "settings", icon: "mdi:tune-vertical-variant" },
  { type: "vi-media-card", key: "audio", icon: "mdi:speaker" },
  { type: "vi-tv-card", key: "tv", icon: "mdi:television" },
  { type: "vi-button-card", key: "button", icon: "mdi:gesture-tap-button" },
  { type: "vi-vertical-stack-card", key: "vstack", icon: "mdi:view-agenda-outline" },
  { type: "vi-horizontal-stack-card", key: "hstack", icon: "mdi:view-column-outline" },
  { type: "vi-popup-card", key: "popup", icon: "mdi:dock-window" },
];

/** Karta „Vi“ bez vybraného typu: jen výzva, ať se typ vybere v editoru. */
export class ViChooserCard extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;

  static getConfigElement(): HTMLElement {
    return document.createElement(CHOOSER_CARD_EDITOR);
  }

  static getStubConfig(): Record<string, unknown> {
    return {};
  }

  setConfig(): void {}

  getCardSize(): number {
    return 1;
  }

  render(): TemplateResult {
    // Malý náhled s logem (výběr karet v HA) a zároveň výzva, ať se karta vybere v editoru.
    return html`<div class="card">
      ${viMark(52)}
      <span class="txt"><b>Vi</b><span>${localize(this.hass, "chooser.pick")}</span></span>
    </div>`;
  }

  static styles = css`
    .card {
      display: flex;
      align-items: center;
      gap: ${tv("space-row")};
      padding: ${tv("space-row")} ${tv("space-card")};
      border-radius: ${tv("radius-card")};
      border: ${tv("border-width")} solid ${tv("color-border")};
      background: linear-gradient(160deg, ${tv("color-surface-1")}, ${tv("color-surface-3")});
      color: ${tv("color-text")};
      font-family: ${tv("font-body")};
    }
    .card svg {
      flex: none;
    }
    .txt {
      display: grid;
      gap: 2px;
    }
    .txt b {
      font-size: ${tv("font-size-title")};
      font-weight: ${tv("font-weight-title")};
    }
    .txt span {
      font-size: ${tv("font-size-small")};
      color: ${tv("color-text-muted")};
    }
  `;
}

/** Editor karty „Vi“: seznam karet Vi; výběr změní typ karty a doplní výchozí nastavení. */
export class ViChooserEditor extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  /** Editor nemá co nastavovat; HA ho jen potřebuje mít. */
  setConfig(): void {}

  @state() private query = "";

  /** Hledání bez diakritiky v názvu, popisu a typu karty (koment O43). */
  private shown(): typeof VI_CARDS {
    const fold = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const words = fold(this.query).split(/\s+/).filter(Boolean);
    const t = (k: string) => localize(this.hass, k);
    return VI_CARDS.filter((c) => {
      if (!customElements.get(c.type)) return false;
      const text = fold(`${t(`${c.key}.name`)} ${t(`${c.key}.description`)} ${c.type}`);
      return words.every((w) => text.includes(w));
    });
  }

  private pick(type: string): void {
    const Card = customElements.get(type) as (CustomElementConstructor & { getStubConfig?: (h?: HomeAssistant) => Record<string, unknown> }) | undefined;
    const stub = Card?.getStubConfig?.(this.hass) ?? {};
    const config = { ...stub, type: `custom:${type}` };
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }

  render(): TemplateResult {
    const t = (k: string) => localize(this.hass, k);
    const cards = this.shown();
    return html`
      <p class="hint">${t("chooser.hint")}</p>
      <input
        type="search"
        class="search"
        aria-label=${t("chooser.search")}
        placeholder=${t("chooser.search")}
        .value=${this.query}
        @input=${(e: Event) => (this.query = (e.target as HTMLInputElement).value)}
        @keydown=${(e: KeyboardEvent) => e.key === "Enter" && cards.length === 1 && this.pick(cards[0].type)}
      />
      ${cards.length ? "" : html`<p class="hint" role="status">${t("chooser.none")}</p>`}
      <div class="list" role="list">
        ${cards.map(
          (c) => html`<button type="button" role="listitem" class="row" @click=${() => this.pick(c.type)}>
            <vi-icon .icon=${c.icon} still></vi-icon>
            <span class="txt"><b>${t(`${c.key}.name`)}</b><span>${t(`${c.key}.description`)}</span></span>
            <span class="chev" aria-hidden="true">›</span>
          </button>`,
        )}
      </div>
    `;
  }

  static styles = css`
    :host {
      display: block;
    }
    .hint {
      margin: 0 0 12px;
      color: var(--secondary-text-color);
    }
    .search {
      box-sizing: border-box;
      width: 100%;
      min-height: 44px;
      margin: 0 0 12px;
      padding: 0 12px;
      border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.3));
      border-radius: 12px;
      background: transparent;
      color: var(--primary-text-color);
      font: inherit;
    }
    .list {
      display: grid;
      gap: 8px;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 56px;
      padding: 8px 12px;
      border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.3));
      border-radius: 12px;
      background: transparent;
      color: var(--primary-text-color);
      font: inherit;
      text-align: left;
      cursor: pointer;
      --vi-icon-size: 28px;
    }
    .row:hover {
      background: rgba(127, 127, 127, 0.08);
    }
    .txt {
      flex: 1;
      display: grid;
      gap: 2px;
    }
    .txt span {
      font-size: 0.9em;
      color: var(--secondary-text-color);
    }
    .chev {
      color: var(--secondary-text-color);
      font-size: 1.4em;
    }
  `;
}
