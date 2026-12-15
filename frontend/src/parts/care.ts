// Spotřeba a cena za období a Servisní kniha (návrh 45 body 2 a 3: Bazén a Topení). Obojí kreslí stejný
// prvek jako statistiky karty Auto (parts/car-stats-view.ts); kniha se otevírá v okně.
import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { localize } from "../core/localize";
import { tv } from "../tokens/tokens";
import type { CarPeriod } from "./car-stats";
import type { CarStatsConfig } from "./car-stats-view";

export interface CareConfig {
  /** Počítadlo spotřeby (kWh). */
  use_entity?: string;
  /** Cena za kWh: číslo nebo entita. */
  use_price?: number | string;
  use_period?: CarPeriod;
  currency?: string;
  service_book?: boolean;
  /** Nabízené úkony v knize. */
  service_tasks?: string[];
  /** Klíč knihy; bez něj podle hlavní entity karty. */
  service_key?: string;
}

export const careOn = (c: CareConfig | undefined): boolean => !!c?.use_entity || c?.service_book === true;

export class ViCare extends LitElement {
  static properties = { hass: { attribute: false }, config: { attribute: false }, owner: { attribute: false }, open: { state: true } };

  declare hass?: HomeAssistant;
  declare config?: CareConfig;
  /** Čím se liší knihy jednotlivých karet (hlavní entita nebo název). */
  declare owner?: string;
  declare open: boolean;

  private useCfg?: CarStatsConfig;
  private bookCfg?: CarStatsConfig;

  /** Stejný objekt, dokud se nic nezměnilo (statistiky se nenačítají znovu při každé změně stavu). */
  private keep(old: CarStatsConfig | undefined, next: CarStatsConfig): CarStatsConfig {
    return JSON.stringify(old) === JSON.stringify(next) ? old! : next;
  }

  protected updated(): void {
    const d = this.shadowRoot?.querySelector("dialog");
    if (d && this.open && !d.open) d.showModal?.();
  }

  render(): unknown {
    const c = this.config;
    if (!c) return nothing;
    const base = { battery: [], currency: c.currency, logKey: c.service_key || `service.${this.owner || "card"}` };
    if (c.use_entity) this.useCfg = this.keep(this.useCfg, { ...base, stats: ["use"], ent: { energy: c.use_entity }, priceKwh: c.use_price, period: c.use_period });
    if (c.service_book) this.bookCfg = this.keep(this.bookCfg, { ...base, stats: ["service_log"], ent: {}, tasks: c.service_tasks });
    const title = localize(this.hass, "car.stat_service_log");
    return html`${c.use_entity ? html`<vi-car-stats part="use" .hass=${this.hass} .config=${this.useCfg}></vi-car-stats>` : nothing}
      ${c.service_book ? html`<button type="button" class="act" part="service-book" @click=${() => (this.open = true)}>${title}</button>` : nothing}
      ${c.service_book && this.open ? this.dialog() : nothing}`;
  }

  private dialog(): TemplateResult {
    return html`<dialog @close=${() => (this.open = false)} @click=${(e: Event) => e.target === e.currentTarget && (this.open = false)}>
      <div class="in">
        <vi-car-stats .hass=${this.hass} .config=${this.bookCfg}></vi-car-stats>
        <button type="button" class="act" @click=${() => (this.open = false)}>${localize(this.hass, "car.log_close")}</button>
      </div>
    </dialog>`;
  }

  static styles = css`
    :host {
      display: block;
      margin-top: ${tv("space-section")};
    }
    .act {
      width: 100%;
      min-height: ${tv("size-touch")};
      margin-top: ${tv("space-section")};
      border: 0;
      border-radius: ${tv("radius-button")};
      background: ${tv("color-control")};
      color: ${tv("color-text")};
      font: inherit;
      cursor: pointer;
    }
    dialog {
      width: min(420px, calc(100vw - 32px));
      max-height: min(80vh, 640px);
      padding: 0;
      border: ${tv("border-width")} solid ${tv("color-panel-border")};
      border-radius: ${tv("radius-card")};
      background: ${tv("color-surface-base")};
      color: ${tv("color-text")};
    }
    .in {
      padding: ${tv("space-card")};
    }
  `;
}
