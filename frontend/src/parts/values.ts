// Sdílený díl: řádek Další hodnoty (core/value-items.ts). Každá hodnota je tlačítko (ťuknutí a
// podržení), s ikonou, názvem a hodnotou; řádek se zalamuje podle šířky karty.
// Části pro vlastní CSS: values, value.
import { html, nothing, type TemplateResult } from "lit";
import { press } from "./press";
import { rowLayout } from "./presets";

export interface ValueView {
  name: string;
  text: string;
  icon?: string;
  hideName?: boolean;
  ranim?: { cls: string; style: string };
  onTap?: () => void;
  onHold?: () => void;
}

/** spread = první vlevo, poslední vpravo, prostřední na střed karty (koment O197, karta Graf). */
/** edges = vlastní řady od kraje ke kraji karty: první vlevo, poslední vpravo, prostřední na střed (koment O302). */
/** inline = hodnoty jen tak široké jako obsah, panel podle obsahu (koment 394); jinak na celou šířku. */
export function renderValues(items: ValueView[], label: string, dividers = false, inline: boolean | "rows" | "fixed" = false, spread = false, key = "", rows?: string | number[], edges = false): TemplateResult {
  const own = rows !== undefined ? rowLayout(rows, items.length) : undefined;
  // Hodnoty bez ikon ve více sloupcích mají text na střed sloupce (koment O244).
  const mid = !(own && edges) && (own ? own.some((x) => x.n > 1) : inline === "fixed") && items.every((v) => !v.icon);
  return html`<div data-rows=${own ? own.map((x) => x.n).join() : nothing} class="vals ${mid ? "mid" : ""} ${dividers ? "divs" : ""} ${own ? `w-custom ${edges ? "edges" : ""}` : typeof inline === "string" ? `w-${inline}` : inline ? "inline" : spread ? `spread n${Math.min(5, items.length)}` : ""}" part="values" role="list" aria-label=${label}>
    ${items.map((v, i) => {
      const p = press(v.onTap, v.onHold);
      return html`<button
        type="button"
        role="listitem"
        class="val ${own?.[i].first ? "rf" : ""} ${v.ranim?.cls ?? ""}"
        part="value"
        data-v=${`${key}${i}`}
        style=${`${own ? `--_n: ${own[i].n}; ` : ""}${v.ranim?.style ?? ""}`}
        aria-label=${`${v.name}: ${v.text}`}
        @pointerdown=${p.down}
        @pointermove=${p.move}
        @pointerup=${p.up}
        @pointercancel=${p.up}
        @click=${p.click}
        @contextmenu=${p.contextmenu}
        @keydown=${p.keydown}
      >
        <span class="vt">
          ${v.hideName ? nothing : html`<span class="vn">${v.name}</span>`}
          <!-- Ikona patří k hodnotě: stojí s ní v řádku, název je nad ikonou (komenty O292–O294). -->
          <span class="vr">${v.icon ? html`<vi-icon class="vicon" .icon=${v.icon} still></vi-icon>` : nothing}<b class="vv">${v.text}</b></span>
        </span>
      </button>`;
    })}
  </div>`;
}
