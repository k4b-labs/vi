// @vitest-environment happy-dom
// Vlastnosti, které HA zapisuje do každé karty (25. 11. 2026: karta Topení se v zobrazení
// „sekce“ nevykreslila, protože HA přepsal její funkci layout() textem „grid“).
// Žádná karta nesmí mít funkci se stejným názvem jako vlastnost, kterou HA nastavuje.
import { describe, expect, it } from "vitest";
import { ViModeCard } from "../src/cards/vi-mode-card";
import { ViLightCard } from "../src/cards/vi-light-card";
import { ViSwitchCard } from "../src/cards/vi-switch-card";
import { ViSensorCard } from "../src/cards/vi-sensor-card";
import { ViEntitiesCard } from "../src/cards/vi-entities-card";
import { ViThermostatCard } from "../src/cards/vi-thermostat-card";
import { ViHeatingCard } from "../src/cards/vi-heating-card";
import { ViHeatingCurveCard } from "../src/cards/vi-heating-curve-card";
import { ViSettingsCard } from "../src/cards/vi-settings-card";
import { ViMediaCard } from "../src/cards/vi-media-card";
import { ViButtonCard } from "../src/cards/vi-button-card";
import { ViChooserCard } from "../src/cards/vi-chooser-card";
import { ViPopupCard } from "../src/cards/vi-popup-card";

/** Vlastnosti, které HA (hui-card, sekce, panel, editor) karty nastavuje zvenku. */
const HA_PROPS = ["layout", "preview", "editMode", "isPanel", "hass"];

const CARDS = {
  ViModeCard, ViLightCard, ViSwitchCard, ViSensorCard, ViEntitiesCard, ViThermostatCard,
  ViHeatingCard, ViHeatingCurveCard, ViSettingsCard, ViMediaCard, ViButtonCard, ViChooserCard, ViPopupCard,
};

describe("vlastnosti nastavované z HA", () => {
  for (const [name, cls] of Object.entries(CARDS)) {
    it(`${name}: žádná funkce se nejmenuje jako vlastnost z HA`, () => {
      const clash: string[] = [];
      for (let p = cls.prototype; p && p !== HTMLElement.prototype; p = Object.getPrototypeOf(p)) {
        for (const k of HA_PROPS) {
          const d = Object.getOwnPropertyDescriptor(p, k);
          if (d && typeof d.value === "function") clash.push(k);
        }
      }
      expect(clash).toEqual([]);
    });
  }
});
