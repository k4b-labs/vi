// Sdílený díl: tlačítka − / + (24. 11. 2026, Termostat; hodí se i Režimu a Světlu).
// Kulatá tlačítka 44 px; uprostřed volitelně hodnota (zjednodušená podoba termostatu: − 23 °C +).
// Části pro vlastní CSS: stepper, stepper-minus, stepper-plus, stepper-value.
import { html, nothing, type TemplateResult } from "lit";

export function renderStepper(o: {
  onMinus: () => void;
  onPlus: () => void;
  disabled?: boolean;
  minusLabel: string;
  plusLabel: string;
  /** Hodnota mezi tlačítky (jinak jen tlačítka). */
  value?: string;
  /** Styl hodnoty (např. barva podle režimu). */
  valueStyle?: string;
  /**
   * Menší tlačítka (¾ dotykové velikosti) do dlaždic a řádků, kde je pod nimi další ovládání
   * (návrh 20, velká plocha nesmí brát dotyk sousedům). Plocha nepřesahuje tlačítko.
   */
  small?: boolean;
  /** Vlastní znaky tlačítek (např. ◀ ▶ v Okně nastavení), výchozí − a +. */
  minusText?: string;
  plusText?: string;
  /** Další třída hodnoty (písmo nastavitelné kartou, např. „sval“). */
  valueClass?: string;
}): TemplateResult {
  return html`<div class="stepper ${o.small ? "small" : ""}" part="stepper">
    <button type="button" class="stp" part="stepper-minus" aria-label=${o.minusLabel} ?disabled=${o.disabled} @click=${o.onMinus}>${o.minusText ?? "−"}</button>
    ${o.value !== undefined ? html`<b class="stv ${o.valueClass ?? ""}" part="stepper-value" aria-live="polite" style=${o.valueStyle ?? ""}>${o.value}</b>` : nothing}
    <button type="button" class="stp" part="stepper-plus" aria-label=${o.plusLabel} ?disabled=${o.disabled} @click=${o.onPlus}>${o.plusText ?? "+"}</button>
  </div>`;
}
