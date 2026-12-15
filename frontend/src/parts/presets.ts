// Sdílený díl: seznam předvoleb v tmavém panelu. Aktivní řádek je bílý; zvýraznění na nový
// řádek přejede (animace transform), neskáče.
// Části pro vlastní CSS: presets, preset, preset-name, preset-value, preset-highlight.
import { html, type TemplateResult } from "lit";
import { press } from "./press";

export interface PresetItem {
  name: string;
  valueText: string;
  value: number;
  /** Místo hodnoty ikona (vypínač, scéna, světlo…). */
  icon?: string;
  /** Ikona před názvem (předvolba se stavem, např. teploměr). */
  lead?: string;
  /** Podržení předvolby (hold_action). */
  onHold?: () => void;
  /** Entita položky je zapnutá (ikona svítí barvou stavu). */
  on?: boolean;
  /** Bez animace ikony. */
  still?: boolean;
  /** Klasická ikona místo ikony Vi. */
  classic?: boolean;
  /** Barva světla ikony (probarvení) a intenzita 0–1 podle jasu. */
  light?: string;
  level?: number;
  /** Animace podle stavu (core/anim-rules.ts ruleStyle). */
  ranim?: { cls: string; style: string };
  /** Ikona bez barvy stavu (vybraná položka bez entity, např. místnost u Robota; koment 581). */
  plain?: boolean;
  /** Velikost ikony položky (už ověřená, např. „24px“). */
  iconSize?: string;
}

export interface PresetsOptions {
  items: PresetItem[];
  /** Index aktivní předvolby, -1 = žádná. */
  activeIndex: number;
  label: string;
  disabled?: boolean;
  onSelect: (item: PresetItem, index: number) => void;
  /** Za sebou (návrh 13, bod 9): tlačítka široká jako text, zalamují se; vybrané má vlastní pozadí. */
  inline?: boolean;
  /** Šířka tlačítek Za sebou (koment 575): fill = řada rozdělená rovným dílem, fixed = stejné sloupce. */
  width?: "fill" | "fixed";
  /** Přepínače (koment 574): bílé pozadí jen u zapnutého tlačítka, ikona čitelná na světlém. */
  onBg?: boolean;
}

export function renderPresets(o: PresetsOptions): TemplateResult {
  return html`
    <div
      class="presets ${o.inline ? "inline" : ""} ${o.inline && o.width ? `w-${o.width}` : ""} ${o.onBg ? "onbg" : ""}"
      part="presets"
      role="radiogroup"
      aria-label=${o.label}
      style="--count: ${o.items.length}; --active: ${Math.max(o.activeIndex, 0)}"
    >
      <span class="phl ${o.activeIndex < 0 ? "none" : ""}" part="preset-highlight" aria-hidden="true"></span>
      ${o.items.map((p, i) => {
        const pp = press(() => o.onSelect(p, i), p.onHold);
        return html`
          <button
            type="button"
            data-i=${i}
            class="preset ${i === o.activeIndex ? "active" : ""} ${p.on ? "on" : ""} ${p.plain ? "plain" : ""} ${p.ranim?.cls ?? ""}"
            style=${`${p.ranim?.style ?? ""}${p.iconSize ? ` --_pi-size: ${p.iconSize};` : ""}`}
            part="preset"
            role="radio"
            aria-checked=${i === o.activeIndex || p.on ? "true" : "false"}
            ?disabled=${o.disabled}
            @pointerdown=${pp.down}
            @pointermove=${pp.move}
            @pointerup=${pp.up}
            @pointercancel=${pp.up}
            @click=${pp.click}
            @contextmenu=${pp.contextmenu}
          >
            <span class="pn" part="preset-name"
              >${p.lead ? html`<vi-icon class="pl" part="preset-lead" .icon=${p.lead} .classic=${p.classic ?? false} still></vi-icon>` : ""}${p.name}</span
            >${p.icon
              ? html`<vi-icon
                  class="pi"
                  part="preset-icon"
                  .icon=${p.icon}
                  .on=${p.on ?? false}
                  .still=${p.still ?? false}
                  .classic=${p.classic ?? false}
                  .light=${p.light ?? ""}
                  .level=${p.level ?? 1}
                ></vi-icon>`
              : html`<span class="v" part="preset-value">${p.valueText}</span>`}
          </button>
        `;
      })}
    </div>
  `;
}
