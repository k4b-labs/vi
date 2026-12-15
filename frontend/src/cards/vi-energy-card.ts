// Karta Energie (27. 11. 2026; návrh docs/navrhy/energie-navrh.html): fotovoltaika, střídač,
// síť, baterie, dům a spotřebiče. Stojí na kartě Topení (stejné dlaždice, podoby, štítky, tlačítka,
// editor); energetické části jsou ve sdíleném schématu (parts/heat-schema.ts, druhy pv … load).
import { ENERGY_TEXT_SPECS, guessEntity, ViHeatingCard, type FlowDevice, type HeatPartConfig, ICON_CHOICES_ENERGY } from "./vi-heating-card";
import type { TextSpec } from "../core/text-styles";
import type { HomeAssistant } from "../core/types";
import type { PartType } from "../parts/heat-schema";
import { energyPhotoConfig } from "./vi-energy-photo";

export const ENERGY_CARD_TYPE = "vi-energy-card";
export const ENERGY_CARD_EDITOR = "vi-energy-card-editor";

/** Výchozí části a jak k nim najít entitu (kW / W). */
const STUB: { id: string; type: PartType; find: RegExp[]; invert?: boolean }[] = [
  { id: "pv", type: "pv", find: [/pv.?power|solar.?power|fve.*vykon|pv_power|vyroba|production/i, /pv|solar|fve/i] },
  { id: "grid", type: "grid", find: [/grid.?power|measured.?power|sit.*vykon|meter.?power/i, /grid|sit/i] },
  { id: "inv", type: "inverter", find: [/inverter.?temp|stridac.*tepl/i] },
  { id: "bat", type: "battery", find: [/battery.?(capacity|soc|level)|baterie.*(soc|stav)/i] },
  { id: "home", type: "home", find: [/house.?load|home.?power|load.?power|spotreba|consumption/i] },
];

export class ViEnergyCard extends ViHeatingCard {
  /** Energie teče, nic se nepotrubí: texty o potrubí mají u Energie vlastní znění (komentář 204). */
  protected t(key: string, vars?: Record<string, string>): string {
    const e = `${key}_energy`;
    const v = super.t(e, vars);
    return v && v !== e ? v : super.t(key, vars);
  }

  protected textSpecs(): TextSpec[] {
    return ENERGY_TEXT_SPECS;
  }

  protected defaultIconChoices(): string[] {
    return ICON_CHOICES_ENERGY;
  }

  protected imageAllowed(): boolean {
    return true;
  }

  /** Schéma Obrázek bez vlastní fotky = vestavěná fotka domu s rozmístěnými toky (vi-energy-photo.ts). */
  setConfig(config: Parameters<ViHeatingCard["setConfig"]>[0]): void {
    super.setConfig(energyPhotoConfig(config as Record<string, unknown>) as typeof config);
  }

  /** Tok energie (Zjednodušená podoba, návrh 14 bod 6): FVE → baterie → střídač → dům → spotřebiče → síť; ukážou se ty, které právě mají výkon. */
  flowDevices(): FlowDevice[] {
    const own = super.flowDevices();
    if (own.length) return own;
    const parts = ((this.config as { parts?: HeatPartConfig[] } | undefined)?.parts ?? []).filter((p) => p && typeof p === "object");
    const rank = (t: string) => ["pv", "battery", "inverter", "home", "load", "grid"].indexOf(t);
    return parts.filter((p) => rank(p.type) >= 0).sort((a, b) => rank(a.type) - rank(b.type)).map((p) => ({ part: p.id }));
  }

  static getConfigElement(): HTMLElement {
    return document.createElement(ENERGY_CARD_EDITOR);
  }

  /** Výchozí karta: FVE, síť, střídač, baterie a dům s entitami, které se podaří najít. */
  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const parts = STUB.map((p) => {
      const value = guessEntity(hass, p.find, ["sensor"]);
      const base: HeatPartConfig = { id: p.id, type: p.type };
      if (value) base.value = { entity: value };
      if (p.type === "battery") {
        const power = guessEntity(hass, [/battery.?power|baterie.*vykon/i], ["sensor"]);
        if (power) base.power = { entity: power };
      }
      return base;
    });
    return { parts };
  }
}
