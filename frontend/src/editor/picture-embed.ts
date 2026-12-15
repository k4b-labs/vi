// Vložený editor Obrázkové karty (karty Auto a Robot): jen okno celé obrazovky s přidáváním a kreslením.
// Musí být mimo sekce a rozbalovací bloky (ve skrytém bloku by se okno neukázalo, komenty 627–630).
import { imgOpenFs } from "../cards/vi-heating-card";
import type { HomeAssistant } from "../core/types";

/** Co dodává hostitelská karta a do jejího nastavení se neukládá. */
export interface PictureHost {
  image?: string;
  flows?: boolean;
  flowEntity?: string;
  /** Obrázek jde v celé obrazovce vybrat i s cestami (Rekuperace) a hotové obrázky k výběru. */
  imageOwn?: boolean;
  imagePresets?: { name: string; image: string }[];
  /** Bez ploch místností v nabídce ＋ Přidat (Rekuperace, koment 650). */
  noAreas?: boolean;
  /** Ikony Vi bez rámečku v nabídce ＋ Přidat (Rekuperace). */
  icons?: boolean;
  /** Další volby vložené karty, které se neukládají (Rekuperace: vzhled nové cesty, bez šipek posunu). */
  extra?: Record<string, unknown>;
}

export class EmbeddedPictureEditor {
  private el?: HTMLElement & { hass?: unknown; setConfig(c: unknown): void };
  private host: PictureHost = {};

  constructor(private readonly save: (config: Record<string, unknown> | undefined) => void) {}

  get(config: Record<string, unknown> | undefined, hass: HomeAssistant | undefined, host: PictureHost = {}): HTMLElement {
    this.host = host;
    if (!this.el) {
      const el = document.createElement("vi-picture-card-editor") as NonNullable<EmbeddedPictureEditor["el"]>;
      el.addEventListener("config-changed", (ev) => {
        ev.stopPropagation();
        const next = { ...((ev as CustomEvent).detail?.config ?? {}) } as Record<string, unknown>;
        for (const k of ["type", "embedded", "allow_flows", "flow_entity", "image_own", "image_presets", "areas", "icons", ...Object.keys(this.host.extra ?? {})]) delete next[k];
        if (this.host.image && next.image === this.host.image) delete next.image;
        this.save(Object.keys(next).length ? next : undefined);
      });
      this.el = el;
    }
    this.el.hass = hass;
    this.el.setConfig({
      ...config,
      type: "custom:vi-picture-card",
      embedded: true,
      ...(host.image ? { image: host.image } : {}),
      ...(host.flows ? { allow_flows: true } : {}),
      ...(host.flowEntity ? { flow_entity: host.flowEntity } : {}),
      ...(host.imageOwn ? { image_own: true } : {}),
      ...(host.imagePresets ? { image_presets: host.imagePresets } : {}),
      ...(host.noAreas ? { areas: false } : {}),
      ...(host.icons ? { icons: true } : {}),
      ...(host.extra ?? {}),
    });
    return this.el;
  }

  /** Otevře kreslení přes celou obrazovku. */
  open(): void {
    imgOpenFs();
  }
}
