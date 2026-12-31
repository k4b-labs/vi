// Editor karty Upozornění: v Entitě zdroje (oznámení, opravy, aktualizace, vlastní) a vlastní upozornění jako
// sdílený seznam entit (Blok 2, jako Kamery) s podmínkou a textem; v Rozložení podoba, počet řádků, skrýt prázdnou.
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import type { NotifyCardConfig } from "./vi-notify-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { iconField, numberField, segmentedField, switchField, textField } from "../editor/fields";
import { entityListBlock } from "../editor/entity-list";
import type { TokenGroup } from "../tokens/tokens";

export class ViNotifyCardEditor extends ViModeCardEditor {
  @state() private openAlert = -1;

  private get nc(): NotifyCardConfig {
    return (this.config ?? {}) as NotifyCardConfig;
  }

  protected minWidth(): CardWidth {
    return "third";
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons"];
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "appearance", "layout", "advanced"];
  }

  protected resetLayout(): void {
    for (const k of ["layout", "width", "max_rows", "hide_empty", "dismiss_all"]) this.set(k, undefined);
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.nc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const src = (k: "notifications" | "repairs" | "updates" | "alerts", hint?: string) =>
      switchField({ label: t(`notify.src_${k}`), checked: c.show?.[k] !== false, hint, onChange: (v) => this.set(`show.${k}`, v ? undefined : false) });
    switch (id) {
      case "entity":
        return html`
          <p class="group-title">${t("notify.ed_sources")}</p>
          ${src("notifications")} ${src("repairs", t("notify.ed_admin_hint"))} ${src("updates", t("notify.ed_admin_hint"))} ${src("alerts")}
          ${c.show?.alerts === false
            ? nothing
            : entityListBlock({
                t,
                hass: this.hass,
                title: t("notify.ed_alerts"),
                hint: t("notify.ed_alerts_hint"),
                value: c.alerts,
                domains: [],
                itemLabel: t("notify.ed_alert_entity"),
                addLabel: t("notify.ed_alert_add"),
                removeLabel: t("notify.ed_alert_remove"),
                open: this.openAlert,
                onOpen: (i) => (this.openAlert = i),
                extra: (x, put) => html`
                  ${textField({ label: t("notify.ed_alert_state"), value: x.state as string | undefined, example: "on", hint: t("notify.ed_alert_state_hint"), onChange: (v) => put({ state: v || undefined }) })}
                  ${numberField({ label: t("notify.ed_alert_above"), value: x.above as number | undefined, placeholder: null, onChange: (v) => put({ above: v }) })}
                  ${numberField({ label: t("notify.ed_alert_below"), value: x.below as number | undefined, placeholder: null, onChange: (v) => put({ below: v }) })}
                  ${textField({ label: t("notify.ed_alert_message"), value: x.message as string | undefined, onChange: (v) => put({ message: v || undefined }) })}
                  ${iconField({ hass: this.hass, label: t("editor.icon"), value: x.icon as string | undefined, placeholder: "mdi:alert-circle-outline", onChange: (v) => put({ icon: v || undefined }) })}
                `,
                onChange: (v) => this.set("alerts", v),
              })}
        `;
      case "content":
        return html`${textField({ ess: true, label: t("editor.text_name"), value: c.name, placeholder: t("notify.title"), onChange: (v) => this.set("name", v) })}
          ${textField({ label: t("editor.text_state"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) })}`;
      case "parts":
        return undefined;
      case "layout":
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "compact" | "minimal">({
            ess: true, label: t("editor.layout"),
            value: c.layout === "compact" || c.layout === "minimal" ? c.layout : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          <span class="hint">${t("notify.ed_layout_hint")}</span>
          ${numberField({ label: t("notify.ed_max"), value: c.max_rows, min: 1, max: 50, step: 1, placeholder: 6, onChange: (v) => this.set("max_rows", v) })}
          ${switchField({ label: t("notify.ed_hide_empty"), checked: c.hide_empty === true, hint: t("notify.ed_hide_empty_hint"), onChange: (v) => this.set("hide_empty", v || undefined) })}
          ${switchField({ label: t("notify.dismiss_all"), checked: c.dismiss_all !== false, onChange: (v) => this.set("dismiss_all", v ? undefined : false) })}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      case "advanced":
        return this.renderAdvanced(["alerts"]);
      default:
        return super.renderSection(id);
    }
  }
}
