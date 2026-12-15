// Sdílený díl: řádek Další hodnoty (core/value-items.ts). Každá hodnota je tlačítko (ťuknutí a
// podržení), s ikonou, názvem a hodnotou; řádek se zalamuje podle šířky karty.
// Části pro vlastní CSS: values, value.
import { html, nothing, type TemplateResult } from "lit";
import { press } from "./press";

export interface ValueView {
  name: string;
  text: string;
  icon?: string;
  hideName?: boolean;
  ranim?: { cls: string; style: string };
  onTap?: () => void;
  onHold?: () => void;
}

/** inline = hodnoty jen tak široké jako obsah, panel podle obsahu (koment 394); jinak na celou šířku. */
export function renderValues(items: ValueView[], label: string, dividers = false, inline = false): TemplateResult {
  return html`<div class="vals ${dividers ? "divs" : ""} ${inline ? "inline" : ""}" part="values" role="list" aria-label=${label}>
    ${items.map((v, i) => {
      const p = press(v.onTap, v.onHold);
      return html`<button
        type="button"
        role="listitem"
        class="val ${v.ranim?.cls ?? ""}"
        part="value"
        data-v=${i}
        style=${v.ranim?.style ?? ""}
        aria-label=${`${v.name}: ${v.text}`}
        @pointerdown=${p.down}
        @pointermove=${p.move}
        @pointerup=${p.up}
        @pointercancel=${p.up}
        @click=${p.click}
        @contextmenu=${p.contextmenu}
        @keydown=${p.keydown}
      >
        ${v.icon ? html`<vi-icon class="vicon" .icon=${v.icon} still></vi-icon>` : nothing}
        <span class="vt">
          ${v.hideName ? nothing : html`<span class="vn">${v.name}</span>`}
          <b class="vv">${v.text}</b>
        </span>
      </button>`;
    })}
  </div>`;
}
