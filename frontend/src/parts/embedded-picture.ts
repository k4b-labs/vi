// Vložená Obrázková karta (z karty Auto; návrh 45 bod 6: půdorys u Robota). Karta se založí znovu jen
// při změně nastavení, jinak jen dostává stavy.
import { createCard } from "../core/create-card";
import type { HomeAssistant } from "../core/types";

export class EmbeddedPicture {
  private el?: HTMLElement & { hass?: unknown };
  private key = "";

  /** type: vložená karta (výchozí Obrázková; Rekuperace vkládá i kartu Graf, návrh 46 bod 3). */
  constructor(private readonly update: () => void, private readonly type = "custom:vi-picture-card") {}

  get(config: Record<string, unknown>, hass: HomeAssistant | undefined): HTMLElement | undefined {
    const cfg = { ...config, type: this.type, texts: { name: false, subtitle: false, state: false, ...((config.texts as object | undefined) ?? {}) } };
    const key = JSON.stringify(cfg);
    if (key !== this.key) {
      this.key = key;
      void createCard(cfg)
        .then((el) => {
          if (this.key !== key) return;
          this.el = el;
          this.update();
        })
        .catch(() => undefined);
    }
    if (this.el) this.el.hass = hass;
    return this.el;
  }
}
