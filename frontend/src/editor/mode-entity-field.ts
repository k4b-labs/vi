// Sdílené pole editoru (Bazén → návrh 37 Přepínač a Entity): druhá entita stavu (Ruční / Automatika) a její texty.
import { html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import type { ModeEntityOptions } from "../parts/mode-entity";
import { entityField, textField } from "./fields";

export function modeEntityField(o: {
  hass?: HomeAssistant;
  t: (key: string, vars?: Record<string, string>) => string;
  /** Hodnota druhé entity (u Bazénu i dřívější `manual`). */
  entity: string | undefined;
  value: ModeEntityOptions;
  onChange: (patch: ModeEntityOptions) => void;
}): TemplateResult {
  const { t } = o;
  return html`${entityField({ hass: o.hass, label: t("mode_entity.ed_entity"), value: o.entity, domains: ["input_boolean", "switch"], onChange: (v) => o.onChange({ mode_entity: v || undefined }) })}
    <span class="hint">${t("mode_entity.ed_entity_hint")}</span>
    ${o.entity
      ? html`<div class="pair">
          ${textField({ label: t("mode_entity.ed_on_text"), value: o.value.mode_on_text, placeholder: t("mode_entity.manual"), onChange: (v) => o.onChange({ mode_on_text: v || undefined }) })}
          ${textField({ label: t("mode_entity.ed_off_text"), value: o.value.mode_off_text, placeholder: t("mode_entity.auto"), onChange: (v) => o.onChange({ mode_off_text: v || undefined }) })}
        </div>`
      : nothing}`;
}
