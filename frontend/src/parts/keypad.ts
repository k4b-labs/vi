// Sdílený díl: velká číselná klávesnice (karta Zabezpečení, 7. 12. 2026; průzkum docs/vyzkum/zabezpeceni.md:
// vestavěná klávesnice HA má malá tlačítka a nejdou zvětšit). Nový díl, protože žádný stávající neumí zadání
// číslic tlačítky. Pole nahoře ukazuje tečky; číslice jdou psát i z klávesnice počítače (inputmode none = na
// telefonu se neotevře systémová klávesnice). Tlačítka mají nejméně 56 px (velikost dotykové plochy × 1,25).
// Hodí se do okna s poli (parts/fields-dialog.ts) i přímo na kartu.
import { css, html, type TemplateResult } from "lit";
import { live } from "lit/directives/live.js";
import { tv } from "../tokens/tokens";

export interface KeypadOptions {
  value: string;
  /** Popis pole (čtečka). */
  label: string;
  labels: { clear: string; back: string };
  /** Kód s písmeny: místo tlačítek pole pro heslo. */
  text?: boolean;
  onChange: (v: string) => void;
  /** Enter v poli. */
  onEnter?: () => void;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"] as const;

export function renderKeypad(o: KeypadOptions): TemplateResult {
  const input = html`<input
    class="kp-code"
    part="keypad-code"
    type="password"
    autocomplete="off"
    inputmode=${o.text ? "text" : "none"}
    aria-label=${o.label}
    .value=${live(o.value)}
    @input=${(e: Event) => {
      const v = (e.target as HTMLInputElement).value;
      o.onChange(o.text ? v : v.replace(/\D/g, ""));
    }}
    @keydown=${(e: KeyboardEvent) => {
      if (e.key === "Enter") o.onEnter?.();
    }}
  />`;
  if (o.text) return html`<div class="kp text" part="keypad">${input}</div>`;
  // Hodnota se čte z pole, ne z o.value: rychlé dotyky přijdou dřív, než karta stihne překreslit.
  let field: HTMLInputElement | null = null;
  const cur = (e?: Event) => {
    field ??= (e?.currentTarget as HTMLElement | null)?.closest(".kp")?.querySelector<HTMLInputElement>(".kp-code") ?? null;
    return field ? field.value : o.value;
  };
  const press = (k: (typeof KEYS)[number], e?: Event) => {
    const v = cur(e);
    const next = k === "clear" ? "" : k === "back" ? v.slice(0, -1) : v + k;
    if (field) field.value = next;
    o.onChange(next);
  };
  return html`<div class="kp" part="keypad">
    ${input}
    <div class="kp-grid" role="group" aria-label=${o.label}>
      ${KEYS.map(
        (k) => html`<button
          type="button"
          class="kp-key ${k.length > 1 ? "fn" : ""}"
          part="keypad-key"
          aria-label=${k === "clear" ? o.labels.clear : k === "back" ? o.labels.back : k}
          @pointerdown=${(e: PointerEvent) => {
            // Číslice už při dotyku (koment 566): při rychlém psaní dvěma prsty prohlížeč klepnutí (click)
            // druhého prstu zahodí. Myš jen levým tlačítkem.
            if (e.pointerType === "mouse" && e.button !== 0) return;
            e.preventDefault();
            press(k, e);
          }}
          @click=${(e: MouseEvent) => {
            // Klávesnice počítače (Enter / mezerník na tlačítku) vyvolá click bez dotyku (detail 0).
            if (e.detail === 0) press(k, e);
          }}
        >
          ${k === "clear" ? "C" : k === "back" ? "⌫" : k}
        </button>`,
      )}
    </div>
  </div>`;
}

export const keypadStyles = css`
  .fctl:has(.kp) {
    flex: 1 1 100%;
    justify-content: center;
    margin-left: 0;
  }
  .kp {
    display: grid;
    gap: ${tv("space-gap")};
    width: 100%;
  }
  .kp .kp-code {
    width: 100%;
    min-height: ${tv("size-touch")};
    box-sizing: border-box;
    padding: 0 ${tv("space-preset-x")};
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid ${tv("color-border")};
    background: ${tv("color-control")};
    color: ${tv("color-text")};
    font: inherit;
    font-size: ${tv("font-size-title")};
    letter-spacing: 0.4em;
    text-align: center;
  }
  .kp .kp-code:focus-visible,
  .kp-key:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  .kp-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: ${tv("space-gap")};
  }
  .kp-key {
    min-height: calc(${tv("size-touch")} * 1.25);
    border: ${tv("border-width")} solid ${tv("color-border")};
    border-radius: ${tv("radius-button")};
    background: ${tv("color-control")};
    color: ${tv("color-text")};
    font: inherit;
    font-size: ${tv("font-size-title")};
    font-weight: ${tv("font-weight-number")};
    cursor: pointer;
    touch-action: manipulation;
    transition: background ${tv("motion-fast")} ${tv("motion-ease")};
  }
  .kp-key.fn {
    color: ${tv("color-text-muted")};
  }
  .kp-key:active {
    background: ${tv("color-light")};
    color: ${tv("color-on-light")};
  }
  @media (prefers-reduced-motion: reduce) {
    .kp-key {
      transition: none;
    }
  }
`;
