// Editor zkušební karty pro sondu 4: vlastní výběr entity a ikony, živý náhled přes config-changed.
// Hotové karty budou mít sdílený editor se sedmi sekcemi; tady se ověřuje jen mechanismus.
import { LitElement, css, html } from "lit";
import { property, state } from "lit/decorators.js";
import { cleanConfig } from "../core/entity-filter";
import { localize } from "../core/localize";
import type { HomeAssistant, LovelaceCardConfig } from "../core/types";

export interface ProbeCardConfig extends LovelaceCardConfig {
  entity?: string;
  name?: string;
  icon?: string;
}

export class ViProbeCardEditor extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @state() private config?: ProbeCardConfig;

  setConfig(config: ProbeCardConfig): void {
    this.config = { ...config };
  }

  private setValue(key: keyof ProbeCardConfig, value: string): void {
    if (!this.config) return;
    const next = cleanConfig({ ...this.config, [key]: value });
    this.config = next;
    // HA podle této události uloží konfiguraci a překreslí náhled karty.
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: next }, bubbles: true, composed: true }));
  }

  render() {
    if (!this.config) return html``;
    const t = (k: string) => localize(this.hass, k);
    const entity = this.config.entity ? this.hass?.states[this.config.entity] : undefined;
    const entityIcon = typeof entity?.attributes?.icon === "string" ? (entity.attributes.icon as string) : "";
    return html`
      <section>
        <h3>${t("editor.section_entity")}</h3>
        <vi-entity-picker
          .hass=${this.hass}
          .value=${this.config.entity ?? ""}
          .label=${t("editor.entity")}
          @value-changed=${(e: CustomEvent<{ value: string }>) => this.setValue("entity", e.detail.value)}
        ></vi-entity-picker>
      </section>
      <section>
        <h3>${t("editor.section_content")}</h3>
        <label for="name">${t("editor.name")}</label>
        <input
          id="name"
          type="text"
          .value=${this.config.name ?? ""}
          placeholder=${t("editor.name_placeholder")}
          @change=${(e: Event) => this.setValue("name", (e.target as HTMLInputElement).value.trim())}
        />
        <vi-icon-picker
          .hass=${this.hass}
          .value=${this.config.icon ?? ""}
          .placeholder=${entityIcon}
          .label=${t("editor.icon")}
          @value-changed=${(e: CustomEvent<{ value: string }>) => this.setValue("icon", e.detail.value)}
        ></vi-icon-picker>
      </section>
    `;
  }

  static styles = css`
    :host {
      display: grid;
      gap: var(--vi-space-section, 20px);
    }
    section {
      display: grid;
      gap: var(--vi-space-gap, 12px);
    }
    h3 {
      margin: 0;
      font-size: var(--vi-font-size-subtitle, 16px);
      font-weight: var(--vi-font-weight-title, 650);
    }
    label {
      font-weight: var(--vi-font-weight-label, 600);
      margin-bottom: calc(var(--vi-space-gap, 12px) * -0.5);
    }
    input {
      min-height: var(--vi-size-touch, 44px);
      box-sizing: border-box;
      padding: 0 var(--vi-space-gap, 12px);
      border-radius: var(--vi-radius-control, 12px);
      border: var(--vi-border-width, 1px) solid var(--vi-color-field-border, var(--divider-color, rgba(127, 127, 127, 0.4)));
      background: var(--vi-color-field, var(--card-background-color, transparent));
      color: var(--vi-color-field-text, var(--primary-text-color, inherit));
      font: inherit;
    }
    input:focus-visible {
      outline: var(--vi-focus-width, 2px) solid var(--vi-color-accent-1, #35c6ff);
      outline-offset: var(--vi-focus-offset, 2px);
    }
  `;
}
