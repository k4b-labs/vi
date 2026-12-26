// Sdílený díl editoru: adresa popupu (#nazev) s nabídkou všech karet Vi – Popup na dashboardu
// (23. 11. 2026). Klepnutí do pole otevře seznam; adresu jde napsat i ručně.
// Vzhled a ovládání jako výběr entity. Vyvolá "value-changed" s { value: "#nazev" | "" }.
import { LitElement, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { normalizeHash } from "../core/actions";
import { localize } from "../core/localize";
import type { HomeAssistant } from "../core/types";
import { listAllPopups, type PopupDef } from "../parts/popup-router";
import { ViEntityPicker } from "./vi-entity-picker";

let uid = 0;

export class ViPopupPicker extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property() value = "";
  @property() label = "";
  @property() hint = "";
  @state() private query = "";
  @state() private open = false;
  @state() private active = 0;
  @state() private keep = false;
  private fresh = false;
  @state() private popups: PopupDef[] = [];
  @state() private loaded = false;
  private readonly listId = `vi-popup-list-${++uid}`;

  private get options(): PopupDef[] {
    const q = this.query.trim().toLowerCase().replace(/^#/, "");
    if (!q) return this.popups;
    return this.popups.filter((p) => `${p.hash} ${p.name ?? ""} ${p.board ?? ""}`.toLowerCase().includes(q));
  }

  private async load(): Promise<void> {
    try {
      this.popups = await listAllPopups(this.hass);
    } catch {
      this.popups = [];
    }
    this.loaded = true;
  }

  private choose(v: string): void {
    this.open = false;
    this.keep = false;
    this.query = "";
    const next = v.trim() ? normalizeHash(v) : "";
    if (next === this.value) return;
    this.value = next;
    this.dispatchEvent(new CustomEvent("value-changed", { detail: { value: next }, bubbles: true, composed: true }));
  }

  private onFocus(e: Event): void {
    this.open = true;
    // Adresa zůstane označená ke zkopírování (koment O36, stejně jako u entity).
    this.keep = !!this.value && !this.query;
    this.fresh = this.keep;
    const input = e.target as HTMLInputElement;
    if (this.keep) void this.updateComplete.then(() => input.select());
    this.active = 0;
    void this.load();
  }

  private onClick(e: Event): void {
    const input = e.target as HTMLInputElement;
    if (this.fresh && this.keep && input.selectionStart === input.selectionEnd) input.select();
    this.fresh = false;
  }

  /** Ruční zápis: po opuštění pole se napsaná adresa uloží. */
  private onBlur(): void {
    this.keep = false;
    if (this.query.trim()) this.choose(this.query);
    this.open = false;
  }

  private onKeyDown(e: KeyboardEvent): void {
    const list = this.options;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      this.open = true;
      this.active = list.length ? (this.active + 1) % list.length : 0;
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      this.active = list.length ? (this.active - 1 + list.length) % list.length : 0;
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (this.open && list.length) this.choose(String(list[this.active].hash));
      else if (this.query.trim()) this.choose(this.query);
    } else if (e.key === "Escape") {
      this.open = false;
      this.keep = false;
      this.query = "";
    }
  }

  render() {
    const t = (k: string) => localize(this.hass, k);
    const options = this.open ? this.options : [];
    const display = this.keep ? this.value : this.open || this.query ? this.query : this.value;
    const name = this.popups.find((p) => p.hash === this.value)?.name;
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
          placeholder=${this.value || "#kuchyn"}
          .value=${display}
          @focus=${this.onFocus}
          @click=${this.onClick}
          @blur=${this.onBlur}
          @input=${(e: Event) => ((this.keep = false), (this.query = (e.target as HTMLInputElement).value), (this.open = true), (this.active = 0))}
          @keydown=${this.onKeyDown}
        />
        <button type="button" class="clear" aria-label=${t("editor.clear")} ?disabled=${!this.value} @click=${() => this.choose("")}>×</button>
      </div>
      <div class="meta">${name ? name : this.hint || nothing}</div>
      <ul id=${this.listId} role="listbox" ?hidden=${!this.open || (!this.loaded && !options.length)}>
        ${options.length
          ? options.map(
              (p, i) => html`
                <li
                  id=${`${this.listId}-${i}`}
                  role="option"
                  aria-selected=${i === this.active ? "true" : "false"}
                  @pointerdown=${(e: Event) => e.preventDefault()}
                  @click=${() => this.choose(String(p.hash))}
                >
                  <span class="name">${p.name || p.hash}</span><span class="id">${p.hash} · ${t("popup.cards_short")}: ${p.cards?.length ?? 0}${p.board ? ` · ${p.board}` : ""}</span>
                </li>
              `,
            )
          : html`<li class="empty" aria-disabled="true">${t("popup.none_found")}</li>`}
      </ul>
    `;
  }

  static styles = ViEntityPicker.styles;
}
