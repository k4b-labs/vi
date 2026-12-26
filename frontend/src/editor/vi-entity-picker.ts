// Sdílený díl editoru: výběr entity s hledáním (vlastní combobox, bez ha-entity-picker).
// Vyvolá "value-changed" s { value: entity_id | "" }.
import { LitElement, css, html } from "lit";
import { property, state } from "lit/decorators.js";
import { entityName, filterEntities, type EntityOption } from "../core/entity-filter";
import { localize } from "../core/localize";
import type { HomeAssistant } from "../core/types";

let uid = 0;

export class ViEntityPicker extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property() value = "";
  @property() label = "";
  @property() placeholder = "";
  /** Povolené domény, např. ["light", "switch"]. Prázdné = všechny. */
  @property({ attribute: false }) domains: string[] = [];
  /** Pole bere i číslo (rezerva, kapacita, cena; koment O250): napsané číslo platí hned, jinak se hledá entita. */
  @property({ type: Boolean }) number = false;
  @state() private query = "";
  @state() private open = false;
  @state() private active = 0;
  @state() private keep = false;
  private fresh = false;
  private readonly listId = `vi-entity-list-${++uid}`;

  private get options(): EntityOption[] {
    if (this.numeric(this.query) !== undefined) return [];
    const list = filterEntities(this.hass, this.query, this.domains);
    // Ručně napsaná entita, kterou HA zatím nezná (připomínky 132–138): jde ji použít i tak.
    const q = this.query.trim().toLowerCase();
    if (/^[a-z_]+\.[a-z0-9_]+$/.test(q) && !this.hass?.states?.[q] && !list.some((o) => o.entityId === q))
      return [{ entityId: q, name: localize(this.hass, "editor.entity_use", { entity: q }), domain: q.split(".")[0], area: "" }, ...list];
    return list;
  }

  /** Napsané číslo (i s čárkou) jako text s tečkou. */
  private numeric(q: string): string | undefined {
    const v = q.trim().replace(",", ".");
    return this.number && v !== "" && Number.isFinite(Number(v)) ? String(Number(v)) : undefined;
  }

  private choose(entityId: string): void {
    this.open = false;
    this.keep = false;
    this.query = "";
    if (entityId === this.value) return;
    this.value = entityId;
    this.dispatchEvent(new CustomEvent("value-changed", { detail: { value: entityId }, bubbles: true, composed: true }));
  }

  /** Po kliknutí zůstane v poli ID vybrané entity označené ke zkopírování (koment O36); psaní ho nahradí hledáním. */
  private onFocus = (e: Event): void => {
    this.open = true;
    this.keep = !!this.value && !this.query;
    this.fresh = this.keep;
    const input = e.target as HTMLInputElement;
    if (this.keep) void this.updateComplete.then(() => input.select());
  };

  /** Kliknutí myší by označení zrušilo: první klik po vstupu do pole označí znovu celé ID. */
  private onClick = (e: Event): void => {
    const input = e.target as HTMLInputElement;
    if (this.fresh && this.keep && input.selectionStart === input.selectionEnd) input.select();
    this.fresh = false;
    this.open = true;
  };

  private onInput(e: Event): void {
    this.keep = false;
    this.query = (e.target as HTMLInputElement).value;
    this.open = true;
    this.active = 0;
    const n = this.numeric(this.query);
    if (n !== undefined && n !== this.value) {
      this.value = n;
      this.dispatchEvent(new CustomEvent("value-changed", { detail: { value: n }, bubbles: true, composed: true }));
    }
  }

  private onBlur = (): void => {
    this.open = false;
    this.keep = false;
    if (this.numeric(this.query) !== undefined) this.query = "";
  };

  private onKeyDown(e: KeyboardEvent): void {
    const count = this.options.length;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      this.open = true;
      this.active = count ? (this.active + 1) % count : 0;
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      this.active = count ? (this.active - 1 + count) % count : 0;
    } else if (e.key === "Enter" && this.open && count) {
      e.preventDefault();
      this.choose(this.options[this.active].entityId);
    } else if (e.key === "Escape") {
      this.open = false;
      this.keep = false;
      this.query = "";
    }
  }

  render() {
    const t = (k: string) => localize(this.hass, k);
    const options = this.open ? this.options : [];
    const current = this.value ? this.hass?.states[this.value] : undefined;
    const display = this.keep ? this.value : this.open || this.query ? this.query : this.value ? entityName(current, this.value) : "";
    return html`
      <label for="input">${this.label}</label>
      <div class="field">
        <input
          id="input"
          type="text"
          role="combobox"
          autocomplete="off"
          aria-autocomplete="list"
          aria-expanded=${this.open ? "true" : "false"}
          aria-controls=${this.listId}
          aria-activedescendant=${options.length ? `${this.listId}-${this.active}` : ""}
          placeholder=${this.placeholder || t("editor.entity_search")}
          .value=${display}
          @focus=${this.onFocus}
          @click=${this.onClick}
          @blur=${this.onBlur}
          @input=${this.onInput}
          @keydown=${this.onKeyDown}
        />
        <button type="button" class="clear" aria-label=${t("editor.clear")} ?disabled=${!this.value} @click=${() => this.choose("")}>×</button>
      </div>
      <div class="meta">
        ${this.value && this.numeric(this.value) === undefined
          ? current
            ? this.value
            : html`<span class="warn">${localize(this.hass, "probe_card.missing_entity", { entity: this.value })}</span>`
          : ""}
      </div>
      <ul id=${this.listId} role="listbox" ?hidden=${!options.length}>
        ${options.map(
          (o, i) => html`
            <li
              id=${`${this.listId}-${i}`}
              role="option"
              aria-selected=${i === this.active ? "true" : "false"}
              @pointerdown=${(e: Event) => e.preventDefault()}
              @click=${() => this.choose(o.entityId)}
            >
              <span class="name">${o.name}</span
              ><span class="id">${o.area ? `${o.area} · ` : ""}${o.entityId}</span>
            </li>
          `,
        )}
      </ul>
    `;
  }

  static styles = css`
    :host {
      display: block;
      position: relative;
    }
    label {
      display: block;
      margin-bottom: var(--vi-space-gap-small, 6px);
      font-weight: var(--vi-font-weight-label, 600);
    }
    .field {
      display: flex;
      gap: var(--vi-space-gap-small, 6px);
    }
    input,
    button {
      min-height: var(--vi-size-touch, 44px);
      box-sizing: border-box;
      border-radius: var(--vi-radius-control, 12px);
      border: var(--vi-border-width, 1px) solid var(--vi-color-field-border, var(--divider-color, rgba(127, 127, 127, 0.4)));
      background: var(--vi-color-field, var(--card-background-color, transparent));
      color: var(--vi-color-field-text, var(--primary-text-color, inherit));
      font: inherit;
    }
    input {
      flex: 1;
      min-width: 0;
      padding: 0 var(--vi-space-gap, 12px);
    }
    button {
      min-width: var(--vi-size-touch, 44px);
      cursor: pointer;
    }
    button.clear:disabled {
      opacity: 0.35;
      cursor: default;
    }
    input:focus-visible,
    button:focus-visible {
      outline: var(--vi-focus-width, 2px) solid var(--vi-color-accent-1, #35c6ff);
      outline-offset: var(--vi-focus-offset, 2px);
    }
    .meta {
      min-height: 1.2em;
      margin-top: var(--vi-space-gap-tiny, 4px);
      font-size: var(--vi-font-size-small, 12px);
      color: var(--vi-color-field-muted, var(--secondary-text-color, inherit));
    }
    .warn {
      color: var(--vi-color-status-warn, var(--warning-color, #ffb43a));
    }
    ul {
      position: absolute;
      z-index: 10;
      left: 0;
      right: 0;
      max-height: var(--vi-size-list-max, 280px);
      overflow-y: auto;
      margin: 0;
      padding: var(--vi-space-gap-tiny, 4px);
      list-style: none;
      border-radius: var(--vi-radius-control, 12px);
      border: var(--vi-border-width, 1px) solid var(--vi-color-field-border, var(--divider-color, rgba(127, 127, 127, 0.4)));
      background: var(--vi-color-popup, var(--card-background-color, #1c1f2a));
      box-shadow: var(--vi-shadow-popup, 0 8px 24px rgba(0, 0, 0, 0.35));
    }
    li {
      display: flex;
      flex-direction: column;
      justify-content: center;
      min-height: var(--vi-size-touch, 44px);
      padding: 0 var(--vi-space-gap, 12px);
      border-radius: var(--vi-radius-row, 8px);
      cursor: pointer;
    }
    li[aria-selected="true"] {
      background: var(--vi-color-row-active, rgba(127, 127, 127, 0.2));
    }
    .id {
      font-size: var(--vi-font-size-small, 12px);
      color: var(--vi-color-field-muted, var(--secondary-text-color, inherit));
    }
  `;
}
