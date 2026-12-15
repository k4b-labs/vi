// Sdílený díl editoru: čidla oken (návrh 35, body 1 a 2). Jedno pole na čidlo, × odebere; pod vybranými
// je vždy jedno prázdné pole pro další okno (prázdné se neukládá). Nový díl: dosud žádný editor neměl seznam čidel bez dalších voleb.
// Používají ho editory Termostatu, Topení a Rolet (u Rolet i přepínač „Nezavírat při otevřeném okně“).
import { html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { windowIds } from "../parts/window-sensor";
import { entityField, switchField } from "./fields";

const WINDOW_DOMAINS = ["binary_sensor", "input_boolean"];

export function windowField(o: {
  t: (key: string, vars?: Record<string, string>) => string;
  hass?: HomeAssistant;
  value: string[] | string | undefined;
  /** Volitelně: přepínač zamknutí zavírání (Rolety), jinak se neukáže. */
  block?: { checked: boolean; onChange: (v: boolean) => void };
  onChange: (v: string[] | undefined) => void;
}): TemplateResult {
  const list = windowIds({ window_entities: o.value });
  // Vždy jedno prázdné pole navíc pro další okno.
  const rows = [...list, ""];
  const put = (next: string[]) => {
    const clean = next.filter((x) => !!x);
    o.onChange(clean.length ? clean : undefined);
  };
  return html`<div class="group">
    <p class="group-head">${o.t("window.ed_title")}</p>
    ${rows.map(
      (id, i) => html`<div class="input-row">
        ${entityField({ hass: o.hass, label: i < list.length || !list.length ? `${o.t("window.ed_entity")}${list.length > 1 ? ` ${i + 1}` : ""}` : o.t("window.ed_add"), value: id, domains: WINDOW_DOMAINS, onChange: (v) => put(rows.map((x, j) => (j === i ? v : x))) })}
        ${id ? html`<button type="button" class="rule-btn" aria-label=${o.t("window.ed_remove")} @click=${() => put(rows.filter((_, j) => j !== i))}>×</button>` : nothing}
      </div>`,
    )}
    <span class="hint">${o.t("window.ed_hint")}</span>
    ${o.block && list.length ? switchField({ label: o.t("window.ed_block"), checked: o.block.checked, hint: o.t("window.ed_block_hint"), onChange: o.block.onChange }) : nothing}
  </div>`;
}
