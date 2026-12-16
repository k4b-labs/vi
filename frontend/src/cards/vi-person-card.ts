// Karta Osoba (vi-person-card, „Vi final“ fáze 2.8, průzkum docs/vyzkum/osoba-mistnost.md): kde jsou lidé.
// Dlaždice osob s fotkou (entity_picture, jinak iniciály), stav (Doma, Pryč, název zóny), od kdy, baterie telefonu
// (zařízení zdroje polohy, sdílený díl deviceBattery z Robota a Auta), nabíjí se. Záhlaví „2 z 3 doma“. Klepnutí na
// osobu = podrobnosti (mapa a historie v HA). Kostra ViModeCard jako Upozornění; dlaždice jsou nový díl karty (.pp-*):
// žádný hotový díl neukazuje fotku s odznakem zóny. Zjednodušená: jen fotky v řadě; minimalistická: počet doma.
import { css, html, nothing, type TemplateResult } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, withWidth, type EntityStatus } from "../core/card-base";
import { relTime } from "../core/value-items";
import { deviceBattery } from "../parts/device-info";
import { press } from "../parts/press";
import { tv } from "../tokens/tokens";

export const PERSON_CARD_TYPE = "vi-person-card";
export const PERSON_CARD_EDITOR = "vi-person-card-editor";

export interface PersonRef {
  entity: string;
  name?: string;
  /** Čidlo baterie telefonu (jinak se najde u zdroje polohy). */
  battery_entity?: string;
}

export interface PersonCardConfig extends ModeCardConfig {
  entities?: (string | PersonRef)[];
  /** Baterie telefonu (výchozí ano), od kdy (výchozí ano). */
  show_battery?: boolean;
  show_since?: boolean;
  /** Slabá baterie pod % (výchozí 20). */
  low?: number;
}

export interface PersonView {
  entity: string;
  name: string;
  state: string;
  home: boolean;
  picture?: string;
  since?: string;
  battery?: number;
  charging?: boolean;
  batteryEntity?: string;
}

/** Iniciály ze jména („Jana Nová“ → „JN“). */
export function initials(name: string): string {
  const w = name.trim().split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] ?? "") + (w.length > 1 ? (w[w.length - 1][0] ?? "") : "")).toUpperCase() || "?";
}

export class ViPersonCard extends ViModeCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(PERSON_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    return { entities: Object.keys(hass?.states ?? {}).filter((id) => id.startsWith("person.")).slice(0, 4) };
  }

  private get pc(): PersonCardConfig {
    return (this.config ?? {}) as PersonCardConfig;
  }

  protected validateConfig(): string {
    return "";
  }

  refs(): PersonRef[] {
    const raw = Array.isArray(this.pc.entities) ? this.pc.entities : this.pc.entity ? [this.pc.entity] : [];
    return raw
      .map((x) => (typeof x === "string" ? { entity: x } : x && typeof x === "object" && typeof x.entity === "string" ? x : undefined))
      .filter((x): x is PersonRef => !!x && !!x.entity);
  }

  /** Stav osoby: Doma, Pryč, název zóny, Neznámé. */
  stateLabel(state: string | undefined): string {
    if (state === "home") return this.t("person.home");
    if (state === "not_home") return this.t("person.away");
    if (!state || state === "unknown" || state === "unavailable") return this.t("person.unknown");
    const zone = Object.values(this.hass?.states ?? {}).find((s) => s?.entity_id?.startsWith("zone.") && String(s.attributes?.friendly_name ?? "").toLowerCase() === state.toLowerCase());
    return String(zone?.attributes?.friendly_name ?? state);
  }

  people(): PersonView[] {
    return this.refs().map((r) => {
      const st = this.stateOf(r.entity);
      const src = typeof st?.attributes?.source === "string" ? st.attributes.source : undefined;
      const bat = this.pc.show_battery === false ? {} : deviceBattery(this.hass, src ?? r.entity, r.battery_entity);
      const pic = st?.attributes?.entity_picture;
      return {
        entity: r.entity,
        name: r.name || String(st?.attributes?.friendly_name ?? r.entity.split(".")[1] ?? r.entity),
        state: st?.state ?? "unavailable",
        home: st?.state === "home",
        picture: typeof pic === "string" && pic ? pic : undefined,
        since: st?.last_changed,
        battery: (bat as { value?: number }).value,
        charging: (bat as { charging?: boolean }).charging,
        batteryEntity: (bat as { entity?: string }).entity,
      };
    });
  }

  protected cardTitle(): string {
    const list = this.refs();
    if (this.pc.name) return this.pc.name;
    if (list.length === 1) return this.people()[0]?.name ?? this.t("person.title");
    return this.t("person.title");
  }

  protected headerIcon(icon: string): string {
    if (this.pc.icon) return icon;
    return this.people().some((p) => p.home) ? "mdi:home-account" : "mdi:account-group";
  }

  protected mainStatus(): EntityStatus {
    const list = this.people();
    if (!list.length) return "none";
    if (list.every((p) => !this.hass?.states?.[p.entity])) return "missing";
    return list.some((p) => p.home) ? "on" : "off";
  }

  /** „2 z 3 doma“, u jedné osoby její stav a od kdy. */
  protected stateText(s: EntityStatus): string {
    const list = this.people();
    if (s === "missing" || (list.length && list.every((p) => !this.hass?.states?.[p.entity]))) return this.t("card.unavailable");
    let text: string;
    if (list.length === 1) {
      const p = list[0];
      text = [this.stateLabel(p.state), p.since && this.pc.show_since !== false ? relTime(p.since, this.hass) : ""].filter(Boolean).join(" · ");
    } else {
      const n = list.filter((p) => p.home).length;
      text = n === list.length ? this.t("person.all_home") : n === 0 ? this.t("person.nobody_home") : this.t("person.n_home", { n: String(n), m: String(list.length) });
    }
    const own = this.pc.state_text;
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  protected minimalValue(): string | undefined {
    const list = this.people();
    return list.length ? `${list.filter((p) => p.home).length}/${list.length}` : undefined;
  }

  protected minimalOffText(): string {
    return this.minimalValue() ?? "–";
  }

  protected watchedEntities() {
    const ids: (string | undefined)[] = [];
    for (const p of this.people()) ids.push(p.entity, p.batteryEntity, typeof this.stateOf(p.entity)?.attributes?.source === "string" ? String(this.stateOf(p.entity)?.attributes?.source) : undefined);
    return [...super.watchedEntities(), ...ids];
  }

  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    return key === "power_button" ? false : super.shown(key);
  }

  getCardSize(): number {
    return this.pc.layout === "compact" || this.pc.layout === "minimal" ? 1 : 2;
  }

  getGridOptions() {
    const n = Math.max(1, this.refs().length);
    return withWidth(this.pc.width, { columns: autoColumns(this.pc.layout === "minimal" ? 160 : n > 2 ? 320 : 240, n > 2 ? "half" : "third"), min_columns: 4, rows: "auto" }, n > 2 ? "half" : "third");
  }

  protected sectionDefaults(): CardSection[] {
    return ["members", "values"];
  }

  private avatar(p: PersonView): TemplateResult {
    return html`<span class="pp-av ${p.home ? "home" : ""}">
      ${p.picture ? html`<img src=${p.picture} alt="" loading="lazy" />` : html`<span class="pp-ini" aria-hidden="true">${initials(p.name)}</span>`}
      <span class="pp-badge" aria-hidden="true"><vi-icon .icon=${p.home ? "mdi:home" : p.state === "not_home" ? "mdi:map-marker-outline" : "mdi:map-marker"} still></vi-icon></span>
    </span>`;
  }

  private tile(p: PersonView): TemplateResult {
    const compact = this.pc.layout === "compact";
    const low = Number.isFinite(this.pc.low) ? Number(this.pc.low) : 20;
    const missing = !this.hass?.states?.[p.entity];
    const label = `${p.name}: ${missing ? this.t("card.unavailable") : this.stateLabel(p.state)}`;
    const pr = press(() => this.moreInfoOf(p.entity));
    return html`<div class="pp ${compact ? "mini" : ""} ${missing ? "gone" : ""}" role="listitem" tabindex="0" aria-label=${label} title=${compact ? label : nothing} @pointerdown=${pr.down} @pointermove=${pr.move} @pointerup=${pr.up} @pointercancel=${pr.up} @click=${pr.click} @contextmenu=${pr.contextmenu} @keydown=${pr.keydown}>
      ${this.avatar(p)}
      ${compact
        ? nothing
        : html`<span class="pp-txt">
            <span class="pp-name">${p.name}</span>
            <span class="pp-state">${missing ? this.t("card.unavailable") : this.stateLabel(p.state)}${p.since && this.pc.show_since !== false && !missing ? ` · ${relTime(p.since, this.hass)}` : ""}</span>
            ${p.battery !== undefined
              ? html`<span class="pp-bat ${p.battery <= low ? "low" : ""}" title=${this.t("person.phone_battery")}
                  ><vi-icon .icon=${p.charging ? "mdi:battery-charging" : p.battery <= low ? "mdi:battery-low" : p.battery >= 60 ? "mdi:battery-high" : "mdi:battery-medium"} still></vi-icon>${p.battery} %</span
                >`
              : nothing}
          </span>`}
    </div>`;
  }

  protected extraPart(p: CardSection): unknown {
    if (p !== "members") return super.extraPart(p);
    if (this.pc.layout === "minimal") return nothing;
    const list = this.people();
    if (!list.length) return nothing;
    return html`<div class="pps ${this.pc.layout === "compact" ? "row" : ""}" role="list" aria-label=${this.cardTitle()}>${list.map((x) => this.tile(x))}</div>`;
  }

  static styles = [
    ...ViModeCard.styles,
    css`
      :host {
        display: block;
      }
      .pps {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
        gap: ${tv("space-gap-small")};
        margin-top: ${tv("space-section")};
      }
      .pps.row {
        display: flex;
        flex-wrap: wrap;
        gap: ${tv("space-gap-small")};
      }
      .pp {
        min-width: 0;
        min-height: 56px;
        display: flex;
        align-items: center;
        gap: ${tv("space-gap")};
        padding: 8px 10px;
        border-radius: ${tv("radius-tile")};
        background: ${tv("color-panel")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        cursor: pointer;
      }
      .pp.mini {
        min-height: 44px;
        padding: 4px;
        background: none;
        border: 0;
      }
      .pp.gone {
        opacity: 0.55;
      }
      .pp:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: calc(-1 * ${tv("focus-width")});
      }
      .pp-av {
        position: relative;
        flex: 0 0 auto;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background: ${tv("color-surface-2")};
        display: grid;
        place-items: center;
        filter: grayscale(0.7);
        opacity: 0.8;
      }
      .pp-av.home {
        filter: none;
        opacity: 1;
        box-shadow: 0 0 0 2px ${tv("color-accent-1")};
      }
      .pp-av img {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
      }
      .pp-ini {
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
        color: ${tv("color-text")};
      }
      .pp-badge {
        position: absolute;
        right: -3px;
        bottom: -3px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: ${tv("color-surface-3")};
        color: ${tv("color-text")};
        --mdc-icon-size: 12px;
      }
      .pp-av.home .pp-badge {
        background: ${tv("color-accent-1")};
        color: ${tv("color-on-light")};
      }
      .pp-txt {
        flex: 1;
        min-width: 0;
        display: grid;
      }
      .pp-name {
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
        color: ${tv("color-text")};
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pp-state,
      .pp-sub {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pp-bat {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        --mdc-icon-size: 14px;
        font-variant-numeric: tabular-nums;
      }
      .pp-bat.low {
        color: ${tv("status-warn")};
      }
    `,
  ];
}
