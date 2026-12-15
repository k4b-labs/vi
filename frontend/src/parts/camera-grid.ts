// Sdílený díl (návrh 39, body 1 a 10): mřížka kamer – snímky (vi-camera-view) s názvem dole a obrysem při
// pohybu. Kamera (cameras:) i Zabezpečení (cameras:) ho používají stejně. Rozložení: auto (podle počtu
// a šířky karty: 2 vedle sebe, 2×2, 3×2, 3×3; na úzké kartě méně sloupců), row (vedle sebe), column
// (pod sebou), nebo pevný počet sloupců 2–4. Ťuknutí / podržení řeší karta (onTap, onHold).
import { css, html, type TemplateResult } from "lit";
import type { HassEntity, HomeAssistant } from "../core/types";
import { press } from "./press";
import { tv } from "../tokens/tokens";

export interface CameraItem {
  entity: string;
  name?: string;
  /** Čidlo pohybu této kamery (obrys v barvě upozornění). */
  motion_entity?: string;
  /** Zabezpečení: čidlo, u kterého kamera je (při poplachu z něj má kamera v okně přednost). */
  sensor?: string;
  /** PTZ této kamery (stejné klíče jako `ptz` karty: up, down, left, right, home, zoom_in, zoom_out → akce HA). */
  ptz?: Record<string, unknown>;
  /** Přepínače této kamery (jako `presets` karty) – v okně s živým obrazem a na zvětšené kameře. */
  presets?: unknown[];
}

export type CameraGridLayout = "auto" | "row" | "column" | 2 | 3 | 4;

/** Seznam kamer z konfigurace (řetězec = entita); bez entity se vynechá. */
export function cameraItems(raw: unknown): CameraItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => (typeof x === "string" ? { entity: x } : x && typeof x === "object" ? ({ ...(x as object) } as CameraItem) : undefined))
    .filter((x): x is CameraItem => !!x && typeof x.entity === "string" && x.entity.startsWith("camera."));
}

/** Počet sloupců: auto 1 → 1, 2 → 2, 3–4 → 2, 5–6 → 3, víc → 3 (úzká karta přes container query). */
export function gridColumns(layout: CameraGridLayout | undefined, count: number): number {
  if (layout === "row") return Math.max(1, count);
  if (layout === "column") return 1;
  if (layout === 2 || layout === 3 || layout === 4) return layout;
  return count <= 1 ? 1 : count <= 4 ? 2 : 3;
}

const isOn = (st?: HassEntity) => ["on", "detected"].includes(String(st?.state));

export function renderCameraGrid(o: {
  hass?: HomeAssistant;
  items: CameraItem[];
  layout?: CameraGridLayout;
  ratio?: string;
  fit?: "cover" | "contain";
  refresh?: number;
  label: string;
  texts: { live: string; off: string; failed: string; at: (time: string) => string };
  name: (item: CameraItem) => string;
  onTap?: (item: CameraItem, index: number) => void;
  onHold?: (item: CameraItem, index: number) => void;
  /** Malé náhledy (Zabezpečení): menší název. */
  small?: boolean;
}): TemplateResult {
  const cols = gridColumns(o.layout, o.items.length);
  return html`<div class="cgrid ${o.small ? "small" : ""} ${o.layout === "row" ? "row" : ""} ${cols > 2 ? "many" : ""}" part="camera-grid" role="list" aria-label=${o.label} style="--_cols:${cols}">
    ${o.items.map((it, i) => {
      const p = press(o.onTap ? () => o.onTap!(it, i) : undefined, o.onHold ? () => o.onHold!(it, i) : undefined);
      const motion = it.motion_entity ? isOn(o.hass?.states?.[it.motion_entity]) : false;
      return html`<div
        class="ccell ${motion ? "motion" : ""}"
        role="listitem button"
        tabindex="0"
        aria-label=${o.name(it)}
        @pointerdown=${p.down}
        @pointermove=${p.move}
        @pointerup=${p.up}
        @pointercancel=${p.up}
        @click=${p.click}
        @contextmenu=${p.contextmenu}
        @keydown=${p.keydown}
      >
        <vi-camera-view .hass=${o.hass} .entity=${it.entity} .refresh=${o.refresh ?? 10} .fit=${o.fit ?? "cover"} .ratio=${o.ratio ?? "16:9"} .badge=${false} .texts=${{ ...o.texts, off: "", failed: "" }}></vi-camera-view>
        <span class="cname" part="camera-name">${o.name(it)}</span>
      </div>`;
    })}
  </div>`;
}

export const cameraGridStyles = css`
  .cgrid {
    display: grid;
    grid-template-columns: repeat(var(--_cols, 2), minmax(0, 1fr));
    gap: ${tv("space-gap-small")};
    margin-top: ${tv("space-gap-small")};
  }
  .ccell {
    position: relative;
    min-width: 0;
    border-radius: ${tv("radius-panel")};
    cursor: pointer;
    outline: none;
    -webkit-tap-highlight-color: transparent;
  }
  .ccell:focus-visible {
    box-shadow: 0 0 0 2px ${tv("color-highlight")};
  }
  .ccell.motion {
    box-shadow: 0 0 0 2px ${tv("status-warn")};
  }
  /* Název dole přes obraz: nevýrazné sklo jako štítek obrazu. */
  .cname {
    position: absolute;
    left: ${tv("space-gap-small")};
    bottom: ${tv("space-gap-small")};
    max-width: calc(100% - 2 * ${tv("space-gap-small")});
    padding: 2px ${tv("space-gap-small")};
    border-radius: ${tv("radius-tile-small")};
    background: color-mix(in srgb, ${tv("color-surface-base")} 70%, transparent);
    color: ${tv("color-text")};
    font-size: ${tv("font-size-small")};
    font-weight: ${tv("font-weight-label")};
    line-height: 1.4;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    pointer-events: none;
  }
  .cgrid.small .cname {
    left: 4px;
    bottom: 4px;
    padding: 0 4px;
  }
  /* Úzká karta: nejvýš 2 sloupce, pod 220 px jeden (vedle sebe = vodorovné posouvání). */
  @container (max-width: 340px) {
    .cgrid.many:not(.row) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @container (max-width: 220px) {
    .cgrid:not(.row) {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .cgrid.row {
    grid-template-columns: none;
    grid-auto-flow: column;
    grid-auto-columns: minmax(140px, 1fr);
    overflow-x: auto;
    /* Posuvný řádek: u okrajů prolnutí (jako čipy v Entitách), ať uříznutá kamera nevypadá jako chyba. */
    -webkit-mask-image: linear-gradient(90deg, transparent, #000 ${tv("space-panel")}, #000 calc(100% - ${tv("space-panel")}), transparent);
    mask-image: linear-gradient(90deg, transparent, #000 ${tv("space-panel")}, #000 calc(100% - ${tv("space-panel")}), transparent);
  }
`;
