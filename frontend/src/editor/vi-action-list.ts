// Sdílený díl editoru: seznam položek (předvoleb) s přetahováním (21. 11. 2026).
// Řádek: úchyt ⠿ (táhnout prstem nebo myší, nebo šipkami ↑ ↓ z klávesnice), ikona nebo hodnota,
// název (klepnutí otevře podmenu) a odebrání ×. Přetahování přes pointer události, takže funguje
// i na dotykovém Androidu s Chrome 119 (HTML5 drag & drop tam nefunguje).
// Události: "item-move" { from, to }, "item-open" { index }, "item-remove" { index }.
// Seznam uvnitř prvku s `data-zone="druh:id"` jde přetáhnout i do jiné zóny stejného druhu (koment O226):
// událost "item-transfer" { from, to, source, target }. Sbalená nebo prázdná zóna = na konec.
// Blok 3 (návrh 23): otevřená položka (`open`) se rozbalí pod řádkem – nastavení pošle editor jako
// potomka se slot="open" (zůstává ve stínovém kořeni editoru, takže má jeho styly). Řádek i
// nastavení obepne rámeček s pruhem vlevo jako Blok 2.
import { LitElement, css, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { tv } from "../tokens/tokens";

export interface ActionListItem {
  /** Jen přesun, bez úpravy a odebrání (jinak podle seznamu). */
  fixed?: boolean;
  name: string;
  /** Ikona (mdi:…, vi:…) nebo text (hodnota, stav). */
  icon?: string;
  text?: string;
  /** Popis pod názvem (např. entita). */
  sub?: string;
  /** Se seznamem `toggles`: zobrazené (true) / skryté (false). */
  on?: boolean;
}

/** Přepínač ve vlastním rámečku vpravo od řádku (tady a v `switchBlock`, koment O133). */
export const togStyles = css`
  .tog {
    display: inline-flex;
    align-items: center;
    padding: 0 ${tv("space-panel")};
  }
  .tog .knob {
    width: 100%;
    height: 60%;
    border-radius: ${tv("radius-slider")};
    background: var(--_line);
    position: relative;
    transition: background ${tv("motion-fast")} ${tv("motion-ease")};
  }
  .tog .knob::after {
    content: "";
    position: absolute;
    top: 15%;
    left: 8%;
    width: 40%;
    height: 70%;
    border-radius: 50%;
    background: ${tv("color-text")};
    transition: left ${tv("motion-fast")} ${tv("motion-ease")};
  }
  .tog.on .knob {
    background: var(--_accent);
  }
  .tog.on .knob::after {
    left: 52%;
  }
`;

export class ViActionList extends LitElement {
  @property({ attribute: false }) items: ActionListItem[] = [];
  /** Popisky pro čtečky: přesunout, odebrat, otevřít. */
  @property({ attribute: false }) labels = { move: "Move", remove: "Remove", open: "Edit" };
  /** Jen pořadí: bez odebrání a otevření (např. části karty). */
  @property({ type: Boolean }) fixed = false;
  /** Místo odebrání přepínač zobrazit / skrýt (tlačítka režimů); událost "item-toggle" { index }. */
  @property({ type: Boolean }) toggles = false;
  /** Rozbalená položka (index), -1 = žádná. */
  @property({ type: Number }) open = -1;
  /** Při tažení je rozbalené nastavení schované (řádky se měří bez něj). */
  @state() private folded = false;
  @state() private drag?: { index: number; dy: number; target: number };
  /** Po puštění: řádky se přeskládají bez animace (jinak by poskočily). */
  @state() private settle = false;
  /** Místo, kam se sem pustí položka z jiného seznamu (index), -1 = nic. */
  @property({ type: Number }) dropAt = -1;
  private zone?: { el: HTMLElement; list?: ViActionList; to: number };
  private start = 0;
  private rects: DOMRect[] = [];
  private focusAfter?: number;

  private emit(type: string, detail: Record<string, number | string>): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  private rows(): HTMLElement[] {
    return [...(this.renderRoot as ShadowRoot).querySelectorAll<HTMLElement>(".row")];
  }

  /** Zóny stejného druhu včetně vlastní, v pořadí na stránce. */
  private zones(): { own?: HTMLElement; all: HTMLElement[] } {
    const own = this.closest<HTMLElement>("[data-zone]") ?? undefined;
    const kind = own?.dataset.zone?.split(":")[0];
    const all = own ? [...(this.getRootNode() as ParentNode).querySelectorAll<HTMLElement>("[data-zone]")].filter((z) => z.dataset.zone?.split(":")[0] === kind) : [];
    return { own, all };
  }

  /** Vypnutý blok (bez seznamu, ale rozbalený) položku nepřijme. */
  private static listIn(z: HTMLElement): ViActionList | undefined {
    return z.querySelector<ViActionList>("vi-action-list") ?? undefined;
  }

  private setZone(next?: { el: HTMLElement; list?: ViActionList; to: number }): void {
    if (this.zone && this.zone.el !== next?.el) {
      this.zone.el.classList.remove("drop-zone");
      if (this.zone.list) this.zone.list.dropAt = -1;
    }
    this.zone = next;
    if (!next) return;
    next.el.classList.add("drop-zone");
    if (next.list) next.list.dropAt = next.to;
  }

  private findZone(y: number): void {
    const { own, all } = this.zones();
    const el = all.find((z) => {
      const r = z.getBoundingClientRect();
      return y >= r.top && y <= r.bottom;
    });
    const list = el && el !== own ? ViActionList.listIn(el) : undefined;
    if (!el || !list) return this.setZone();
    const open = !(el instanceof HTMLDetailsElement) || el.open;
    const mids = open ? list.rows().map((r) => r.getBoundingClientRect()) : [];
    const at = mids.findIndex((r) => y < r.top + r.height / 2);
    this.setZone({ el, list, to: at < 0 ? list.items.length : at });
  }

  private down(e: PointerEvent, index: number): void {
    if (e.button !== 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.start = e.clientY;
    this.drag = { index, dy: 0, target: index };
    if (this.open >= 0 && !this.folded) {
      this.folded = true;
      this.rects = [];
      void this.updateComplete.then(() => (this.rects = this.rows().map((r) => r.getBoundingClientRect())));
    } else this.rects = this.rows().map((r) => r.getBoundingClientRect());
  }

  private move(e: PointerEvent): void {
    if (!this.drag || !this.rects.length) return;
    const dy = e.clientY - this.start;
    const r = this.rects[this.drag.index];
    const center = r.top + r.height / 2 + dy;
    let target = this.drag.index;
    this.rects.forEach((q, i) => {
      if (i < this.drag!.index && center < q.top + q.height / 2) target = Math.min(target, i);
      if (i > this.drag!.index && center > q.top + q.height / 2) target = Math.max(target, i);
    });
    this.findZone(e.clientY);
    if (this.zone) target = this.drag.index;
    // Tažený řádek je nad ostatními bloky, ne pod nimi.
    this.closest<HTMLElement>("[data-zone]")?.classList.add("drag-from");
    this.drag = { ...this.drag, dy, target };
  }

  private up(drop = true): void {
    if (!this.drag) return;
    const { index, target } = this.drag;
    const zone = this.zone;
    this.setZone();
    const own = this.closest<HTMLElement>("[data-zone]");
    own?.classList.remove("drag-from");
    this.settle = true;
    this.drag = undefined;
    this.folded = false;
    requestAnimationFrame(() => requestAnimationFrame(() => (this.settle = false)));
    if (!drop) return;
    if (zone && own) this.emit("item-transfer", { from: index, to: zone.to, source: own.dataset.zone!, target: zone.el.dataset.zone! });
    else if (target !== index) this.emit("item-move", { from: index, to: target });
  }

  private key(e: KeyboardEvent, index: number): void {
    const to = e.key === "ArrowUp" ? index - 1 : e.key === "ArrowDown" ? index + 1 : -1;
    if (to < 0 || to >= this.items.length) {
      // Šipkou přes okraj seznamu do sousedního bloku.
      const { own, all } = this.zones();
      const step = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
      const near = step && own ? all[all.indexOf(own) + step] : undefined;
      const list = near && ViActionList.listIn(near);
      if (!own || !near || !list) return;
      e.preventDefault();
      const at = step < 0 ? list.items.length : 0;
      if (near instanceof HTMLDetailsElement) near.open = true;
      list.focusAfter = at;
      this.emit("item-transfer", { from: index, to: at, source: own.dataset.zone!, target: near.dataset.zone! });
      return;
    }
    e.preventDefault();
    this.focusAfter = to;
    this.emit("item-move", { from: index, to });
  }

  protected updated(): void {
    if (this.focusAfter === undefined) return;
    this.rows()[this.focusAfter]?.querySelector<HTMLElement>(".handle")?.focus();
    this.focusAfter = undefined;
  }

  /** Posun řádku při přetahování: tažený jde s prstem, ostatní uhýbají. */
  private shift(i: number): string {
    const d = this.drag;
    if (!d) return "";
    if (i === d.index) return `transform: translateY(${d.dy}px)`;
    const gap = parseFloat(getComputedStyle((this.renderRoot as ShadowRoot).querySelector(".list") ?? this).rowGap) || 0;
    const h = (this.rects[d.index]?.height ?? 0) + gap;
    if (d.target > d.index && i > d.index && i <= d.target) return `transform: translateY(${-h}px)`;
    if (d.target < d.index && i < d.index && i >= d.target) return `transform: translateY(${h}px)`;
    return "";
  }

  render() {
    // Pevný seznam smí mít jednotlivé položky k úpravě (popisky v pořadí částí karty).
    const fx = (it: ActionListItem) => it.fixed ?? this.fixed;
    return html`<div class="list ${this.settle ? "settle" : ""}" role="list">
      ${this.items.map(
        (it, i) => html`<div class="item ${i === this.dropAt ? "drop-before" : this.dropAt >= this.items.length && i === this.items.length - 1 ? "drop-after" : ""} ${i === this.open && !this.folded ? "is-open" : ""}" role="listitem"><div class="row ${this.drag?.index === i ? "dragging" : ""} ${this.toggles && !it.on ? "hidden" : ""}" style=${this.shift(i)}>
          <button
            type="button"
            class="handle"
            aria-label="${this.labels.move}: ${it.name}"
            @pointerdown=${(e: PointerEvent) => this.down(e, i)}
            @pointermove=${(e: PointerEvent) => this.move(e)}
            @pointerup=${() => this.up()}
            @pointercancel=${() => this.up(false)}
            @keydown=${(e: KeyboardEvent) => this.key(e, i)}
          >
            ⠿
          </button>
          <button type="button" class="open" aria-expanded=${fx(it) ? nothing : i === this.open ? "true" : "false"} aria-label="${this.labels.open}: ${it.name}" @click=${() => this.emit("item-open", { index: i })}>
            <span class="badge">${it.icon ? html`<vi-icon .icon=${it.icon} still></vi-icon>` : it.text ?? ""}</span>
            <span class="txt"><span class="name">${it.name}</span>${it.sub ? html`<span class="sub">${it.sub}</span>` : nothing}</span>
            ${fx(it) ? nothing : html`<span class="chev" aria-hidden="true">›</span>`}
          </button>
          ${this.toggles
            ? html`<button
                type="button"
                class="tog ${it.on ? "on" : ""}"
                role="switch"
                aria-checked=${it.on ? "true" : "false"}
                aria-label=${it.name}
                @click=${() => this.emit("item-toggle", { index: i })}
              >
                <span class="knob"></span>
              </button>`
            : fx(it)
            ? nothing
            : html`<button type="button" class="remove" aria-label="${this.labels.remove}: ${it.name}" @click=${() => this.emit("item-remove", { index: i })}>×</button>`}
        </div>${i === this.open && !this.folded ? html`<div class="obody"><slot name="open"></slot></div>` : nothing}</div>`,
      )}
    </div>`;
  }

  static styles = [css`
    :host {
      display: block;
      min-width: 0;
      container-type: inline-size;
    }
    .list {
      display: grid;
      gap: ${tv("space-panel")};
    }
    .row {
      display: grid;
      /* minmax(0, …): dlouhý název se zkrátí, řádek nikdy nepřeteče z bloku (komentáře 325, 327). */
      grid-template-columns: ${tv("size-touch")} minmax(0, 1fr) ${tv("size-touch")};
      gap: ${tv("space-panel")};
      align-items: stretch;
      transition: transform ${tv("motion-fast")} ${tv("motion-ease")};
    }
    .settle .row {
      transition: none;
    }
    /* Rozbalená položka (Blok 3 = Blok 2): rámeček s pruhem vlevo kolem řádku i nastavení. */
    .item.is-open {
      padding: ${tv("space-gap-small")} ${tv("space-row")} ${tv("space-section")};
      border: ${tv("border-width")} solid color-mix(in srgb, var(--_text, currentColor) 24%, transparent);
      border-left: 4px solid var(--_accent);
      border-radius: ${tv("radius-row")};
      background: color-mix(in srgb, var(--_text, currentColor) 4%, var(--_field, transparent));
    }
    .item.is-open .open {
      border-color: var(--_accent);
    }
    .item.is-open .chev {
      transform: rotate(90deg);
    }
    .item {
      min-width: 0;
      position: relative;
    }
    /* Místo pro položku tažené z jiného bloku. */
    .drop-before::before,
    .drop-after::after {
      content: "";
      position: absolute;
      inset-inline: 0;
      height: 3px;
      border-radius: ${tv("radius-slider")};
      background: var(--_accent);
    }
    .drop-before::before {
      top: calc(${tv("space-panel")} / -2 - 1.5px);
    }
    .drop-after::after {
      bottom: calc(${tv("space-panel")} / -2 - 1.5px);
    }
    /* Úzký seznam (vnořený blok na telefonu, komentář 328): menší odsazení rozbalené položky a mezery. */
    @container (max-width: 340px) {
      .row {
        gap: ${tv("space-gap-small")};
      }
      .item.is-open {
        padding: ${tv("space-gap-small")} ${tv("space-gap-small")} ${tv("space-panel")};
        border-left-width: 3px;
      }
      .open {
        padding: 0 ${tv("space-gap-small")};
        gap: ${tv("space-gap-small")};
      }
    }
    .obody {
      display: grid;
      gap: ${tv("space-section")};
      margin-top: ${tv("space-section")};
      min-width: 0;
    }
    .row.dragging {
      transition: none;
      position: relative;
      z-index: 2;
      box-shadow: ${tv("shadow-control")};
      border-radius: ${tv("radius-row")};
    }
    button {
      min-height: ${tv("size-touch")};
      border-radius: ${tv("radius-row")};
      border: ${tv("border-width")} solid var(--_line);
      background: var(--_field);
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .handle {
      cursor: grab;
      touch-action: none;
      font-size: 1.1em;
      opacity: 0.7;
    }
    .row.dragging .handle {
      cursor: grabbing;
    }
    .open {
      display: flex;
      align-items: center;
      gap: ${tv("space-row")};
      padding: 0 ${tv("space-row")};
      text-align: start;
      min-width: 0;
    }
    .badge {
      flex: none;
      min-width: ${tv("size-icon")};
      display: inline-flex;
      justify-content: center;
      font-variant-numeric: tabular-nums;
      opacity: 0.85;
      --vi-icon-size: ${tv("size-icon")};
    }
    .txt {
      display: grid;
      min-width: 0;
      flex: 1;
    }
    .name,
    .sub {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .sub {
      font-size: ${tv("font-size-small")};
      opacity: 0.65;
    }
    .row.hidden .open {
      opacity: 0.5;
    }
    .chev {
      opacity: 0.6;
      font-size: 1.3em;
      transition: transform ${tv("motion-fast")} ${tv("motion-ease")};
    }
    /* Popisky jako ostatní bloky (návrh 23): název tučně, doplněk šedě. */
    .name {
      font-weight: ${tv("font-weight-title")};
    }
    @media (prefers-reduced-motion: reduce) {
      .row,
      .chev {
        transition: none;
      }
    }
  `, togStyles];
}
