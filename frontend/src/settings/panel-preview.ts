// Živý náhled v Nastavení Vi (DESIGN.md, „Nastavení Vi“): ukázkové karty Vi s neuloženými
// změnami, na zvoleném pozadí dashboardu a v šířce telefonu, tabletu nebo PC.
// Tokeny návrhu se nastaví jako proměnné na prvek náhledu, takže platí jen pro karty v něm.
import { LitElement, css, html, type PropertyValues, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import { cssVar, TOKEN_DEFAULTS, type TokenName, type TokenValues } from "../tokens/tokens";
import { pageBackground } from "../tokens/page-bg";
import { TOKENS_EVENT, backgroundOf } from "../tokens/engine";
import type { HomeAssistant } from "../core/types";
import { localize } from "../core/localize";
import { readableTokens } from "../tokens/readable";

export const PANEL_PREVIEW = "vi-panel-preview";
type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };
type Width = "phone" | "tablet" | "pc";
const WIDTHS: Record<Width, string> = { phone: "360px", tablet: "560px", pc: "100%" };

/** Ukázkové entity: náhled vypadá stejně v každém HA (i bez světel). */
function previewHass(hass: HomeAssistant | undefined): HomeAssistant {
  const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
  const add = (id: string, st: string, attributes: Record<string, unknown>) => (states[id] = { entity_id: id, state: st, attributes });
  const name = (k: string) => localize(hass, `preview.${k}`);
  add("light.vi_preview", "on", {
    friendly_name: name("light"),
    icon: "vi:lamp-table",
    supported_color_modes: ["color_temp", "hs"],
    color_mode: "color_temp",
    brightness: 180,
    color_temp_kelvin: 3000,
    min_color_temp_kelvin: 2000,
    max_color_temp_kelvin: 6500,
  });
  add("input_boolean.vi_preview", "on", { friendly_name: name("mode"), icon: "mdi:party-popper" });
  add("input_number.vi_preview_level", "70", { min: 0, max: 100, step: 1, unit_of_measurement: "%", friendly_name: name("level") });
  add("input_number.vi_preview_speed", "40", { min: 0, max: 100, step: 1, friendly_name: name("speed") });
  add("switch.vi_preview", "off", { friendly_name: name("socket"), icon: "mdi:power-socket-eu" });
  add("sensor.vi_preview", "21.5", { friendly_name: name("temp"), unit_of_measurement: "°C", icon: "mdi:thermometer" });
  return {
    ...(hass ?? {}),
    language: hass?.language ?? "cs",
    states,
    callService: async () => undefined,
  } as unknown as HomeAssistant;
}

export class ViPanelPreview extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  /** Výsledné tokeny náhledu (vestavěné + uložené vrstvy + neuložené změny). */
  @property({ attribute: false }) tokens: TokenValues = {};
  @state() private width: Width = "pc";
  private cards: Card[] = [];
  private set = new Set<string>();

  private makeCards(): void {
    const h = previewHass(this.hass);
    const mk = (tag: string, config: Record<string, unknown>) => {
      const el = document.createElement(tag) as Card;
      el.setConfig({ type: `custom:${tag}`, ...config });
      el.hass = h;
      return el;
    };
    this.cards = [
      mk("vi-light-card", { entity: "light.vi_preview" }),
      mk("vi-mode-card", {
        entity: "input_boolean.vi_preview",
        dial_entity: "input_number.vi_preview_level",
        slider_entity: "input_number.vi_preview_speed",
        layout: "compact",
      }),
      mk("vi-button-card", { entity: "switch.vi_preview", show_name: true }),
      mk("vi-button-card", { entity: "sensor.vi_preview", show: "both", show_name: true }),
    ];
  }

  protected willUpdate(changed: PropertyValues): void {
    if (!this.cards.length || (changed.has("hass") && changed.get("hass") === undefined)) this.makeCards();
  }

  protected updated(changed: PropertyValues): void {
    if (!changed.has("tokens")) return;
    // Proměnné návrhu na prvek náhledu; co v návrhu není, se vrátí k vestavěné hodnotě.
    const next = new Set<string>();
    // Jako na dashboardu: k návrhu dopočet čitelnosti a skla (krytí podle pozadí návrhu).
    const fixed = { ...this.tokens, ...readableTokens(this.tokens, backgroundOf(this.tokens)) } as Record<string, string | undefined>;
    for (const name of Object.keys(TOKEN_DEFAULTS) as TokenName[]) {
      const prop = cssVar(name);
      this.style.setProperty(prop, fixed[name] ?? TOKEN_DEFAULTS[name]);
      next.add(prop);
    }
    for (const prop of this.set) if (!next.has(prop)) this.style.removeProperty(prop);
    this.set = next;
    // Karty si přečtou volby z tokenů (povrch, styl ikon…) znovu.
    window.dispatchEvent(new Event(TOKENS_EVENT));
  }

  render(): TemplateResult {
    const t = (k: string) => localize(this.hass, k);
    const bg = pageBackground(this.tokens) ?? "var(--lovelace-background, var(--primary-background-color, #111))";
    return html`
      <div class="bar" role="radiogroup" aria-label=${t("panel2.preview_width")}>
        ${(Object.keys(WIDTHS) as Width[]).map(
          (w) => html`<button type="button" role="radio" aria-checked=${this.width === w ? "true" : "false"} @click=${() => (this.width = w)}>
            ${t(`panel2.width_${w}`)}
          </button>`,
        )}
      </div>
      <div class="stage" style="background:${bg}">
        <div class="cards" style="max-width:${WIDTHS[this.width]}">
          <div class="full">${this.cards[0]}</div>
          <div class="full">${this.cards[1]}</div>
          <div class="pair">${this.cards[2]}${this.cards[3]}</div>
        </div>
      </div>
    `;
  }

  static styles = css`
    :host {
      display: grid;
      gap: var(--vi-space-gap-small, 7px);
    }
    .bar {
      display: flex;
      gap: 4px;
      justify-content: center;
    }
    .bar button {
      min-height: 36px;
      padding: 0 12px;
      border-radius: 999px;
      border: 1px solid var(--vi-panel-line, rgba(127, 127, 127, 0.3));
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    .bar button[aria-checked="true"] {
      background: var(--vi-panel-on, #fff);
      color: var(--vi-panel-on-text, #111);
    }
    .stage {
      padding: 20px 14px;
      border-radius: 20px;
      overflow: hidden;
      background-size: cover;
      background-attachment: scroll !important;
    }
    .cards {
      display: grid;
      gap: 12px;
      margin-inline: auto;
      transition: max-width 250ms ease;
    }
    .pair {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(110px, 140px));
      gap: 12px;
    }
  `;
}
