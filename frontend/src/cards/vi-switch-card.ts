// Karta Přepínač (vi-switch-card, 24. 11. 2026, průzkum docs/vyzkum/prepinac.md): entity, které
// jdou jen zapnout a vypnout (switch, input_boolean, automatizace, ventilátor bez rychlostí, siréna,
// zvlhčovač, skript). Na kartě je ikona, název, stav (nebo příkon) a přepínač ze sdíleného záhlaví
// se styly z galerie Přepínačů; volitelně řádek Další hodnoty (core/value-items.ts) a předvolby.
// Podoby: normální, zjednodušená (jeden řádek) a minimalistická (malá dlaždice s přepínačem).
// Vychází z karty Režim (stejné bloky: texty, potvrzení, ťuknutí a podržení, animace podle stavu…).
import { changedAt } from "../core/last-change";
import { css, nothing, type TemplateResult } from "lit";
import { modeEntityStyles, modeIsOn, modeServiceDomain, modeWord, renderModePill, type ModeEntityOptions } from "../parts/mode-entity";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { relTime } from "../core/value-items";
import { stateText as entityStateText } from "../core/entity-actions";
import { autoColumns, textPx, withWidth, type CardWidth, type EntityStatus } from "../core/card-base";
import { tv } from "../tokens/tokens";

export const SWITCH_CARD_TYPE = "vi-switch-card";
export const SWITCH_CARD_EDITOR = "vi-switch-card-editor";
export const SWITCH_DOMAINS = ["switch", "input_boolean", "automation", "fan", "siren", "humidifier", "script"];

export interface SwitchCardConfig extends ModeCardConfig, ModeEntityOptions {
  /** Příkon (W) – ukáže se místo stavu (state_show). */
  power_entity?: string;
  /** Co ukázat ve stavu, je-li zadaný příkon: power (výchozí), state, both. */
  state_show?: "power" | "state" | "both";
  texts?: ModeCardConfig["texts"] & { changed?: boolean };
}

/** Stav s příkonem podle volby Co ukázat ve stavu (Přepínač; Světlo – návrh 30, bod 2). */
export function withPower(base: string, c: Pick<SwitchCardConfig, "power_entity" | "state_show">, hass: HomeAssistant | undefined, dflt: "power" | "state" | "both" = "power"): string {
  const power = c.power_entity ? entityStateText(hass?.states?.[c.power_entity], hass) : "";
  const show = c.state_show ?? dflt;
  return power && show === "power" ? power : power && show === "both" ? `${base} · ${power}` : base;
}

/** Nejmenší šířka: minimalistická dlaždice čtvrtinu, jinak třetinu. */
export function switchMinWidth(c: Pick<ModeCardConfig, "layout"> | undefined): CardWidth {
  return c?.layout === "minimal" ? "quarter" : "third";
}

export class ViSwitchCard extends ViModeCard {
  /** Minimalistická podoba: vykreslí se jako zjednodušená, záhlaví pod sebou (CSS :host([data-minimal])). */
  private minimalLook = false;

  static getConfigElement(): HTMLElement {
    return document.createElement(SWITCH_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    return { entity: ids.find((id) => /^(switch|input_boolean)\./.test(id)) ?? ids.find((id) => SWITCH_DOMAINS.includes(id.split(".")[0])) ?? "" };
  }

  setConfig(config: SwitchCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as SwitchCardConfig;
    this.minimalLook = c.layout === "minimal";
    this.toggleAttribute("data-minimal", this.minimalLook);
    // Přepínač nemá kruhový ovladač ani posuvník.
    super.setConfig({ ...c, dial_entity: undefined, slider_entity: undefined, layout: this.minimalLook ? "compact" : c.layout } as SwitchCardConfig);
  }

  private get sc(): SwitchCardConfig | undefined {
    return this.config as SwitchCardConfig | undefined;
  }

  /** Podoba Velký obrázek (návrh 40, bod 11). */
  protected pictureOn(): boolean {
    return true;
  }

  getCardSize(): number {
    return this.config?.layout === "compact" ? 1 : 2;
  }

  getGridOptions() {
    // Auto podle čitelnosti: název, stav a přepínač; řádek dalších hodnot podle jejich počtu.
    const w = this.sc?.width;
    if (this.minimalLook) return withWidth(w, { columns: autoColumns(Math.max(120, textPx(this.cardTitle(), 15) + 40), "quarter"), min_columns: 3, rows: "auto" }, "quarter");
    const head = 52 + 24 + Math.max(textPx(this.cardTitle(), 20), textPx(this.stateText(this.mainStatus()), 14)) + 90 * Number(this.tokenValue("switch-scale") || 1) + 36;
    const vals = this.config?.layout === "compact" ? 0 : (Array.isArray(this.sc?.values) ? this.sc!.values.length : 0) * 110 + 48;
    return withWidth(w, { columns: autoColumns(Math.max(240, head, vals), "third"), min_columns: 4, rows: "auto" }, "third");
  }

  protected watchedEntities() {
    return [...super.watchedEntities(), this.sc?.power_entity, this.sc?.mode_entity];
  }

  /** Druhá entita Ruční / Automatika (návrh 37, z Bazénu): pilulka před přepínačem, ťuknutí přepne režim. */
  protected headerExtra(): TemplateResult | typeof nothing {
    const c = this.sc;
    const id = c?.mode_entity;
    if (!id || this.minimalLook) return nothing;
    const manual = modeIsOn(this.hass, id);
    const text = modeWord(c, manual, (k) => this.t(k));
    const st = this.stateOf(id);
    return renderModePill({
      text,
      devOn: this.mainStatus() === "on",
      manual,
      label: `${this.t("mode_entity.label")}: ${text}`,
      disabled: !st || st.state === "unavailable",
      onTap: () => void this.toggleMode(),
    });
  }

  private async toggleMode(): Promise<void> {
    const c = this.sc;
    const id = c?.mode_entity;
    if (!id) return;
    const manual = modeIsOn(this.hass, id);
    const next = modeWord(c, !manual, (k) => this.t(k));
    // Potvrzení podle nastavení karty (zapnutí = ruční režim), text „Přepnout … na …?“.
    const want = !!c.confirm?.[manual ? "turn_off" : "turn_on"];
    const text = want ? this.t("mode_entity.confirm", { name: this.cardTitle(), state: next }) : undefined;
    if ((text || this.inConfirmHours(!manual)) && !(await this.confirmGate(text, !manual, { name: this.cardTitle() }))) return;
    await this.callService(modeServiceDomain(id), manual ? "turn_off" : "turn_on", { entity_id: id });
  }

  /** Stav: zapnuto / vypnuto, příkon nebo obojí, volitelně kdy se změnil („před 2 h“). */
  protected stateText(s: EntityStatus): string {
    const base = super.stateText(s);
    const c = this.sc;
    if (!c || (s !== "on" && s !== "off")) return base;
    let text = withPower(base, c, this.hass);
    if (c.texts?.changed) {
      const ago = relTime(changedAt(this.stateOf(c.entity), this.hass), this.hass);
      if (ago) text = `${text} · ${ago}`;
    }
    return text;
  }

  /** Mini graf příkonu (návrh 30, bod 6). */
  protected miniGraphSource(): string | undefined {
    return this.sc?.power_entity;
  }

  /** Další hodnoty jen v normální podobě (zjednodušená a minimalistická mají jeden řádek). */
  protected extraPart(p: CardSection): unknown {
    if (this.config?.layout === "compact") return nothing;
    return super.extraPart(p);
  }

  static styles = [
    ...ViModeCard.styles,
    modeEntityStyles,
    css`
      /* Minimalistická podoba: ikona, název a přepínač pod sebou, uprostřed. */
      :host([data-minimal]) .head {
        flex-direction: column;
        align-items: stretch;
        gap: ${tv("space-gap-small")};
      }
      :host([data-minimal]) .info {
        flex-direction: column;
        align-items: center;
        text-align: center;
      }
      :host([data-minimal]) .status {
        justify-content: center;
      }
      :host([data-minimal]) .btns {
        justify-content: center;
      }
    `,
  ];
}
