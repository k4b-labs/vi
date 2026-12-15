// Zkušební karta pro sondy 1, 2 a 4. Není to hotová karta. Po sondách se odstraní.
import { LitElement, css, html } from "lit";
import { property, state } from "lit/decorators.js";
import { localize } from "../core/localize";
import { readToken } from "../core/diagnostics";
import { entityName } from "../core/entity-filter";
import { onSettingsChange } from "../core/settings-sync";
import type { HomeAssistant, LovelaceCardConfig } from "../core/types";
import type { ProbeCardConfig } from "./vi-probe-card-editor";

export const PROBE_CARD_TYPE = "vi-probe-card";
export const PROBE_CARD_EDITOR = "vi-probe-card-editor";

export class ViProbeCard extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @state() private config?: ProbeCardConfig;

  /** Sonda 4: editor otevřený tužkou. */
  static getConfigElement(): HTMLElement {
    return document.createElement(PROBE_CARD_EDITOR);
  }

  @state() private tick = 0;
  private unsubscribe?: () => void;

  connectedCallback(): void {
    super.connectedCallback();
    // Překreslit text s hodnotou tokenu, když se Nastavení Vi změní.
    this.unsubscribe = onSettingsChange(() => this.tick++);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unsubscribe?.();
  }

  setConfig(config: LovelaceCardConfig): void {
    this.config = { ...(config as ProbeCardConfig) };
  }

  getCardSize(): number {
    return 2;
  }

  static getStubConfig(): Record<string, unknown> {
    return { entity: "light.ceiling_lights" };
  }

  render() {
    const entityId = typeof this.config?.entity === "string" ? this.config.entity : undefined;
    const entity = entityId ? this.hass?.states[entityId] : undefined;
    let detail: string;
    if (!entityId) detail = localize(this.hass, "probe_card.no_entity");
    else if (!entity) detail = localize(this.hass, "probe_card.missing_entity", { entity: entityId });
    else detail = `${entityId}: ${entity.state}`;
    const name = this.config?.name || (entityId ? entityName(entity, entityId) : localize(this.hass, "probe_card.loaded"));
    const entityIcon = typeof entity?.attributes?.icon === "string" ? (entity.attributes.icon as string) : "";
    const icon = this.config?.icon || entityIcon || "mdi:help-circle-outline";
    // Sonda 1: hodnota tokenu tak, jak ji vidí karta uvnitř dashboardu.
    // Přepočítá se při každé aktualizaci hass (i při změně motivu).
    return html`
      <div class="card" data-tick=${this.tick}>
        <span class="row"><vi-icon .icon=${icon}></vi-icon><strong>${name}</strong></span>
        <span>${detail}</span>
        <span class="row">
          <span class="swatch"></span>${localize(this.hass, "probe1.accent_now")}: ${readToken(this, "color-accent-1")}
        </span>
      </div>
    `;
  }

  static styles = css`
    :host {
      display: block;
    }
    .card {
      display: grid;
      gap: var(--vi-space-gap-small, 6px);
      padding: var(--vi-space-card, 20px);
      border-radius: var(--vi-radius-card, 28px);
      border: var(--vi-border-width, 1px) solid var(--vi-color-border, rgba(255, 255, 255, 0.22));
      background: linear-gradient(
        160deg,
        var(--vi-color-surface-1, rgba(255, 255, 255, 0.22)),
        var(--vi-color-surface-2, rgba(255, 255, 255, 0.08)) 50%,
        var(--vi-color-surface-3, rgba(255, 255, 255, 0.05))
      ),
      var(--vi-glass-underlay, transparent);
      backdrop-filter: var(--vi-glass-backdrop, blur(var(--vi-glass-blur, 22px)) saturate(var(--vi-glass-saturate, 140%)));
      /* Tmavé sklo má vlastní barvu textu; text z motivu HA by ve světlém motivu byl černý. */
      color: var(--vi-color-text, #fff);
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--vi-space-gap-small, 6px);
    }
    .swatch {
      width: var(--vi-size-swatch, 16px);
      height: var(--vi-size-swatch, 16px);
      border-radius: 50%;
      background: var(--vi-color-accent-1, #35c6ff);
      flex: none;
    }
  `;
}
