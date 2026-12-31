// Sdílený díl editoru: výběr ikony (text mdi:… s nabídkou a náhledem, bez ha-icon-picker).
// Vyvolá "value-changed" s { value: "mdi:…" | "" }.
import { LitElement, css, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { ownValue, prefill, prefillBlur, prefillStyles, prefillTyped } from "./prefill";
import { localize } from "../core/localize";
import { ICON_GROUPS, iconDefs, viIconFor, type IconDef } from "../icons/catalog";
import type { HomeAssistant } from "../core/types";

// Nabídka častých ikon; napsat jde jakoukoli ikonu mdi:…
const SUGGESTED = [
  "mdi:lightbulb",
  "mdi:ceiling-light",
  "mdi:floor-lamp",
  "mdi:lamp",
  "mdi:led-strip-variant",
  "mdi:party-popper",
  "mdi:power",
  "mdi:power-socket-eu",
  "mdi:fan",
  "mdi:thermometer",
  "mdi:radiator",
  "mdi:air-conditioner",
  "mdi:water-pump",
  "mdi:pool",
  "mdi:garage",
  "mdi:gate",
  "mdi:lock",
  "mdi:door",
  "mdi:window-shutter",
  "mdi:television",
  "mdi:speaker",
  "mdi:home",
  "mdi:sofa",
  "mdi:bed",
  "mdi:silverware-fork-knife",
];

/**
 * Ikony Home Assistantu (MDI) pro hledání (připomínky 82, 83): seznam názvů a klíčových slov,
 * který HA sám nabízí na /static/mdi/iconList.json (vlastní server, žádný internet). Načte se jednou
 * při prvním hledání; když není k dispozici, hledá se jen v ikonách Vi.
 */
interface MdiEntry {
  name: string;
  keywords?: string[];
}
let mdiList: MdiEntry[] | undefined;
let mdiLoading: Promise<void> | undefined;
function loadMdi(done: () => void): void {
  if (mdiList) return;
  mdiLoading ??= fetch("/static/mdi/iconList.json")
    .then((r) => (r.ok ? r.json() : []))
    .then((l: unknown) => {
      mdiList = Array.isArray(l) ? (l as MdiEntry[]).filter((x) => x && typeof x.name === "string") : [];
    })
    .catch(() => {
      mdiList = [];
    });
  void mdiLoading.then(done);
}
/** Ikony HA odpovídající hledání: nejdřív shoda v názvu, pak v klíčových slovech. */
export function mdiMatches(list: MdiEntry[], q: string, max = 60): string[] {
  const s = q.trim().toLowerCase().replace(/^mdi:/, "");
  if (s.length < 2) return [];
  const byName = list.filter((x) => x.name.includes(s));
  const byKey = list.filter((x) => !x.name.includes(s) && x.keywords?.some((k) => k.toLowerCase().includes(s)));
  return [...byName, ...byKey].slice(0, max).map((x) => `mdi:${x.name}`);
}

export class ViIconPicker extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property() value = "";
  @property() label = "";
  @property() placeholder = "";
  @state() private open = false;
  @state() private query = "";
  /** Co je napsané v poli (nabídka ikon HA a Vi při psaní). */
  @state() private typed = "";
  @state() private mdiReady = 0;
  /** Nabídka při psaní s náhledy ikon (koment 512: místo prostého seznamu názvů). */
  @state() private suggOpen = false;

  private needMdi(): void {
    loadMdi(() => this.mdiReady++);
  }

  private onChange(e: Event): void {
    this.emit(ownValue((e.target as HTMLInputElement).value.trim(), this.placeholder));
  }

  private emit(value: string): void {
    if (value === this.value) return;
    this.value = value;
    this.dispatchEvent(new CustomEvent("value-changed", { detail: { value }, bubbles: true, composed: true }));
  }

  private t(key: string): string {
    return localize(this.hass, key);
  }

  /** Název ikony: model výrobku (Hue Go…), jinak překlad obecné ikony. */
  private nameOf(d: IconDef): string {
    return d.model ? `${d.brand ? `${d.brand} ` : ""}${d.model}` : this.t(`icon.${d.id}`);
  }

  /** Mřížka kreslených ikon Vi po skupinách, s hledáním podle názvu, modelu i původní ikony. */
  private renderGallery() {
    const q = this.query.trim().toLowerCase();
    const match = (d: IconDef) =>
      !q || [this.nameOf(d), d.id, ...(d.aliases ?? [])].some((s) => s.toLowerCase().includes(q));
    const current = viIconFor(this.value || this.placeholder)?.id;
    return html`
      <div class="gallery" role="group" aria-label=${this.t("editor.icon_vi")}>
        <input
          class="search"
          type="search"
          aria-label=${this.t("editor.icon_search")}
          placeholder=${this.t("editor.icon_search")}
          .value=${this.query}
          @input=${(e: Event) => (this.query = (e.target as HTMLInputElement).value)}
        />
        ${(() => {
          if (q.length < 2) return nothing;
          this.needMdi();
          const ha = mdiMatches(mdiList ?? [], q);
          if (!ha.length) return nothing;
          return html`<p class="gtitle">${this.t("editor.icon_group_ha")}</p>
            <div class="grid">
              ${ha.map(
                (i) => html`<button type="button" class="pick" title=${i} aria-label=${i} aria-pressed=${this.value === i ? "true" : "false"}
                  @click=${() => {
                    this.emit(i);
                    this.open = false;
                  }}>
                  <vi-icon .icon=${i} .exact=${i.startsWith("mdi:")} .on=${true} still></vi-icon>
                  <span>${i.slice(4)}</span>
                </button>`,
              )}
            </div>`;
        })()}
        ${ICON_GROUPS.map((g) => {
          const list = iconDefs().filter((d) => d.group === g && match(d));
          if (!list.length) return nothing;
          return html`
            <p class="gtitle">${this.t(`icon_group.${g}`)}</p>
            <div class="grid">
              ${list.map(
                (d) => html`<button
                  type="button"
                  class="pick"
                  title=${this.nameOf(d)}
                  aria-label=${this.nameOf(d)}
                  aria-pressed=${current === d.id ? "true" : "false"}
                  @click=${() => {
                    this.emit(`vi:${d.id}`);
                    this.open = false;
                  }}
                >
                  <vi-icon .icon=${`vi:${d.id}`} .on=${true} still></vi-icon>
                  <span>${this.nameOf(d)}</span>
                </button>`,
              )}
            </div>
          `;
        })}
      </div>
    `;
  }

  /** Nabídka pod polem: při psaní ikony Vi i HA podle hledaného slova, jinak časté ikony. */
  private suggestions(): string[] {
    const q = this.typed.toLowerCase();
    if (q.length < 2 || /^[a-z][\w-]*:[\w-]+$/.test(q) && SUGGESTED.includes(q)) return SUGGESTED;
    this.needMdi();
    const w = q.replace(/^(mdi|vi):/, "");
    const vi = iconDefs()
      .filter((d) => [this.nameOf(d), d.id, ...(d.aliases ?? [])].some((x) => x.toLowerCase().includes(w)))
      .slice(0, 20)
      .map((d) => `vi:${d.id}`);
    return [...vi, ...mdiMatches(mdiList ?? [], w, 40)];
  }

  /** Ikony odpovídající psaní: náhled a název, klepnutím se vybere. */
  private renderSugg() {
    const list = this.suggestions().filter((i) => i !== this.typed);
    if (!list.length) return nothing;
    return html`<div class="sugg grid" role="listbox" aria-label=${this.t("editor.icon_search")} @mousedown=${(e: Event) => e.preventDefault()}>
      ${list.map(
        (i) => html`<button type="button" class="pick" role="option" title=${i} aria-label=${i} aria-selected=${this.value === i ? "true" : "false"}
          @click=${() => {
            this.emit(i);
            this.typed = "";
            this.suggOpen = false;
          }}>
          <vi-icon .icon=${i} .exact=${i.startsWith("mdi:")} .on=${true} still></vi-icon>
          <span>${i.replace(/^(mdi|vi):/, "")}</span>
        </button>`,
      )}
    </div>`;
  }

  render() {
    const preview = this.value || this.placeholder;
    return html`
      <label for="input">${this.label}</label>
      <div class="field">
        <button
          type="button"
          class="preview"
          aria-expanded=${this.open ? "true" : "false"}
          aria-label=${this.t("editor.icon_vi")}
          title=${this.t("editor.icon_vi")}
          @click=${() => (this.open = !this.open)}
        >
          <vi-icon .icon=${preview} .exact=${preview.startsWith("mdi:") && !!this.value} .on=${true} still></vi-icon>
        </button>
        <input
          id="input"
          type="text"
          autocomplete="off"
          spellcheck="false"
          placeholder=${`${localize(this.hass, "editor.example")} ${localize(this.hass, "editor.icon_placeholder")}`}
          .value=${prefill(this.value, this.placeholder)}
          @input=${(e: Event) => {
            prefillTyped(e, this.placeholder);
            // Náhled hned při psaní, jakmile je zápis úplný (předpona:název).
            const v = ownValue((e.target as HTMLInputElement).value.trim(), this.placeholder);
            this.typed = v;
            this.suggOpen = true;
            if (/^[a-z][\w-]*:[\w-]+$/i.test(v) || v === "") this.emit(v);
          }}
          @change=${this.onChange}
          @focus=${() => (this.suggOpen = true)}
          @blur=${(e: Event) => ((this.suggOpen = false), prefillBlur(e, this.placeholder))}
          @keydown=${(e: KeyboardEvent) => e.key === "Escape" && (this.suggOpen = false)}
        />
        <button type="button" class="clear" aria-label=${this.t("editor.clear")} ?disabled=${!this.value} @click=${() => this.emit("")}>×</button>
      </div>
      ${this.suggOpen && this.typed.length >= 2 ? this.renderSugg() : nothing}
      ${this.open ? this.renderGallery() : nothing}
    `;
  }

  static styles = [prefillStyles, css`
    :host {
      display: block;
      /* V úzkém řádku seznamu (Blok 2) se pole smí zúžit, jinak by roztáhlo řádek přes okraj (Bazén, 3. 12.). */
      min-width: 0;
    }
    label {
      display: block;
      margin-bottom: var(--vi-space-gap-small, 6px);
      font-weight: var(--vi-font-weight-label, 600);
    }
    .field {
      display: flex;
      gap: var(--vi-space-gap-small, 6px);
      align-items: center;
    }
    .preview {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--vi-size-touch, 44px);
      height: var(--vi-size-touch, 44px);
      border-radius: var(--vi-radius-control, 12px);
      border: var(--vi-border-width, 1px) solid var(--vi-color-field-border, var(--divider-color, rgba(127, 127, 127, 0.4)));
      flex: none;
      padding: 0;
      background: transparent;
      color: inherit;
      cursor: pointer;
      --vi-icon-size: 32px;
    }
    .clear {
      min-width: var(--vi-size-touch, 44px);
      min-height: var(--vi-size-touch, 44px);
      flex: none;
      border-radius: var(--vi-radius-control, 12px);
      border: var(--vi-border-width, 1px) solid var(--vi-color-field-border, var(--divider-color, rgba(127, 127, 127, 0.4)));
      background: var(--vi-color-field, var(--card-background-color, transparent));
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .clear:disabled {
      opacity: 0.35;
      cursor: default;
    }
    .preview[aria-expanded="true"] {
      border-color: var(--vi-color-accent-1, #35c6ff);
    }
    .gallery {
      margin-top: var(--vi-space-gap-small, 6px);
      padding: var(--vi-space-gap-small, 6px);
      border-radius: var(--vi-radius-control, 12px);
      border: var(--vi-border-width, 1px) solid var(--vi-color-field-border, var(--divider-color, rgba(127, 127, 127, 0.4)));
      max-height: 360px;
      overflow-y: auto;
    }
    .sugg {
      margin-top: var(--vi-space-gap-small, 6px);
      padding: var(--vi-space-gap-small, 6px);
      border-radius: var(--vi-radius-control, 12px);
      border: var(--vi-border-width, 1px) solid var(--vi-color-field-border, var(--divider-color, rgba(127, 127, 127, 0.4)));
      max-height: 260px;
      overflow-y: auto;
    }
    .pick[aria-selected="true"] {
      border-color: var(--vi-color-accent-1, #35c6ff);
    }
    .gallery .search {
      width: 100%;
    }
    .gtitle {
      margin: var(--vi-space-gap, 12px) 0 var(--vi-space-gap-small, 6px);
      font-weight: var(--vi-font-weight-label, 600);
      opacity: 0.75;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
      gap: var(--vi-space-gap-small, 6px);
    }
    .pick {
      display: grid;
      justify-items: center;
      gap: 2px;
      min-height: 76px;
      padding: 6px 2px;
      border-radius: var(--vi-radius-control, 12px);
      border: var(--vi-border-width, 1px) solid transparent;
      background: var(--vi-color-field, var(--card-background-color, transparent));
      color: inherit;
      font: inherit;
      font-size: 0.75em;
      line-height: 1.2;
      text-align: center;
      cursor: pointer;
      --vi-icon-size: 40px;
    }
    .pick[aria-pressed="true"] {
      border-color: var(--vi-color-accent-1, #35c6ff);
    }
    .pick:focus-visible,
    .preview:focus-visible {
      outline: var(--vi-focus-width, 2px) solid var(--vi-color-accent-1, #35c6ff);
      outline-offset: var(--vi-focus-offset, 2px);
    }
    input {
      flex: 1;
      min-width: 0;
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
  `];
}
