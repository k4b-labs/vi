// Univerzální karta (vi-template-card, „Vi final“ fáze 2.10, průzkum docs/vyzkum/univerzalni.md): texty, ikona a barva
// ze šablon HA (jako Mushroom template), „aktivní“ podle šablony, k tomu vše ze sdílené kostry ViModeCard (hodnoty,
// předvolby, posuvník, štítky, ťuknutí a podržení, podoby). Šablony vykresluje server (sdílený díl core/templates.ts).
// Proměnné šablon: entity (entita karty), user (jméno uživatele), config.
import { css } from "lit";
import { ViModeCard, blockItems, cardBlocks, type CardBlock, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, withWidth, type EntityStatus } from "../core/card-base";
import type { ActionItem, ResolvedItem } from "../core/entity-actions";
import { TemplateWatch, isTemplate, truthy } from "../core/templates";

export const TEMPLATE_CARD_TYPE = "vi-template-card";
export const TEMPLATE_CARD_EDITOR = "vi-template-card-editor";

export interface TemplateCardConfig extends ModeCardConfig {
  /** Hlavní text (název). */
  primary?: string;
  /** Vedlejší text (stav). */
  secondary?: string;
  /** Ikona (text nebo šablona, např. mdi:door-open). */
  icon?: string;
  /** Barva ikony (#hex, rgb(), název barvy nebo šablona). */
  icon_color?: string;
  /** Karta „svítí“ (šablona: true / on / 1); bez ní podle stavu entity. */
  active?: string;
}

/** Barva z výsledku šablony: #hex, rgb()/hsl(), var(), název CSS barvy; jinak nic. */
export function safeColor(v: string): string | undefined {
  const s = v.trim();
  if (/^#[0-9a-f]{3,8}$/i.test(s) || /^(rgb|rgba|hsl|hsla)\([\d\s.,%/-]+\)$/i.test(s) || /^var\(--[a-z0-9-]+(,[^;{}]*)?\)$/i.test(s) || /^[a-z]{3,20}$/i.test(s)) return s;
  return undefined;
}

export class ViTemplateCard extends ViModeCard {
  private tpl = new TemplateWatch(() => this.requestUpdate());

  static getConfigElement(): HTMLElement {
    return document.createElement(TEMPLATE_CARD_EDITOR);
  }

  static getStubConfig(): Record<string, unknown> {
    return { primary: "{{ user }}", secondary: "{{ now().strftime('%H:%M') }}", icon: "mdi:home" };
  }

  private get tc(): TemplateCardConfig {
    return (this.config ?? {}) as TemplateCardConfig;
  }

  protected validateConfig(): string {
    return "";
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.tpl.clear();
  }

  private vars(): Record<string, unknown> {
    return { entity: this.tc.entity ?? "", user: this.hass?.user?.name ?? "" };
  }

  private val(s: string | undefined): string {
    return this.tpl.value(this.hass, s, this.vars());
  }

  /** Šablony karty se změnou nastavení: odběry nepoužívaných šablon se zruší. */
  setConfig(config: TemplateCardConfig): void {
    super.setConfig(config);
    const c = (config ?? {}) as TemplateCardConfig;
    const names = [...(Array.isArray(c.presets) ? c.presets : []), ...cardBlocks(c.blocks).flatMap((b) => blockItems<ActionItem>(b))].map((p) => (p as ActionItem | undefined)?.name);
    this.tpl.keep(new Set([c.primary, c.secondary, c.icon, c.icon_color, c.active, ...names].filter(isTemplate)), this.vars());
  }

  /** Název tlačítka ze šablony, např. „Svítí {{ … }}“ (koment O310). */
  private named(items: ActionItem[]): ActionItem[] {
    return items.map((p) => (isTemplate(p?.name) ? { ...p, name: this.val(p.name) || "…" } : p));
  }

  protected limitPresets(items: ActionItem[]): ActionItem[] {
    return this.named(super.limitPresets(items));
  }

  protected renderBlock(b: CardBlock): unknown {
    return super.renderBlock(b.kind === "presets" ? { ...b, items: this.named(blockItems<ActionItem>(b)) } : b);
  }

  protected cardTitle(): string {
    const c = this.tc;
    if (c.primary !== undefined && c.primary !== "") return this.val(c.primary);
    return c.name || (c.entity ? super.cardTitle() : "");
  }

  protected stateText(s: EntityStatus): string {
    const c = this.tc;
    if (c.secondary !== undefined && c.secondary !== "") return this.val(c.secondary);
    return c.entity ? super.stateText(s) : "";
  }

  protected headerIcon(icon: string): string {
    const c = this.tc;
    if (isTemplate(c.icon)) return this.val(c.icon) || "mdi:help-circle-outline";
    return icon;
  }

  protected mainStatus(): EntityStatus {
    const c = this.tc;
    if (c.active !== undefined && c.active !== "") return truthy(this.val(c.active)) ? "on" : "off";
    if (!c.entity) return c.primary || c.secondary ? "off" : "none";
    return super.mainStatus();
  }

  /** Barva ikony záhlaví ze šablony (jinak barva světla jako všude). */
  protected look(r: Pick<ResolvedItem, "entity" | "tint">): { light?: string; level: number } {
    const base = super.look(r);
    const c = this.tc;
    if (!c.icon_color || r.entity !== c.entity) return base;
    const col = safeColor(this.val(c.icon_color));
    return col ? { light: col, level: 1 } : base;
  }

  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    if (key === "power_button" && (!this.tc.entity || this.tc.elements?.power_button !== true)) return false;
    return super.shown(key);
  }

  /** Předvolby jen ty, které uživatel zadá (žádné výchozí Pomalu / Středně / Rychle). */
  protected defaultPresets(): ActionItem[] {
    return [];
  }

  getCardSize(): number {
    return this.tc.layout === "compact" || this.tc.layout === "minimal" ? 1 : 2;
  }

  getGridOptions() {
    // Text šablony dorazí až po vykreslení, šířka se proto neodvozuje z textu: celá šířka sekce, minimalistická třetina.
    const c = this.tc;
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(180, "third"), min_columns: 4, rows: "auto" }, "third");
    return withWidth(c.width, { columns: 12, min_columns: 6, rows: "auto" }, "half");
  }

  /** Minimalistická podoba: krátký vedlejší text (hodnota) vedle názvu; delší by název vytlačil, pak jen název. */
  protected minimalValue(): string | undefined {
    const s = this.stateText(this.mainStatus());
    return s && s.length <= 10 ? s : undefined;
  }

  protected minimalOffText(): string {
    return this.minimalValue() ?? "";
  }

  static styles = [
    ...ViModeCard.styles,
    css`
      :host {
        display: block;
      }
    `,
  ];
}

export type { HomeAssistant };
