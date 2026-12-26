// Sdílený díl (návrh 39, body 1 a 10): mřížka kamer – snímky (vi-camera-view) s názvem dole a obrysem při
// pohybu. Kamera (cameras:) i Zabezpečení (cameras:) ho používají stejně. Rozložení: auto (podle počtu
// a šířky karty: 2 vedle sebe, 2×2, 3×2, 3×3; na úzké kartě méně sloupců), row (vedle sebe), column
// (pod sebou), nebo pevný počet sloupců 2–4. Ťuknutí / podržení řeší karta (onTap, onHold).
import { css, html, nothing, unsafeCSS, type TemplateResult } from "lit";
import type { HassEntity, HomeAssistant } from "../core/types";
import { press } from "./press";
import type { CameraStream } from "./camera-view";
import { cameraRatio } from "./camera-view";
import { GRID_COLS, gridBoxes, gridOrder, gridRows, type GridBox } from "../core/grid-layout";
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
  /** Vlastní rozmístění (`grid: custom`): sloupec, řádek, šířka a výška v mřížce 12 sloupců. */
  cell?: GridBox;
}

export type CameraGridLayout = "auto" | "row" | "column" | "custom" | 2 | 3 | 4;

/** Poměr stran políčka vlastního rozmístění jako číslo (`auto` = 16 : 9). */
export function cellRatio(ratio: string | undefined): number {
  const [w, h] = cameraRatio(ratio).split("/").map(Number);
  return w / h;
}

/** Vlastní rozmístění: kamery v pořadí shora a zleva i s buňkami (jen pro `grid: custom`). */
export function placedCameras(items: CameraItem[], layout: CameraGridLayout | undefined): CameraItem[] {
  if (layout !== "custom") return items;
  const boxes = gridBoxes(items.map((x) => x.cell));
  return gridOrder(boxes).map((i) => ({ ...items[i], cell: boxes[i] }));
}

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
  /** Živé náhledy (koment O82: Živý obraz platí i v mřížce). */
  live?: boolean;
  /** Štítek obrazu vlevo nahoře (Živě / čas snímku, koment O116). */
  badge?: boolean;
  stream?: CameraStream;
  label: string;
  texts: { live: string; off: string; failed: string; at: (time: string) => string };
  name: (item: CameraItem) => string;
  onTap?: (item: CameraItem, index: number) => void;
  onHold?: (item: CameraItem, index: number) => void;
  /** Malé náhledy (Zabezpečení): menší název. */
  small?: boolean;
  /** Vlastní rozmístění přesně podle nákresu i na úzké kartě (náhled v editoru). */
  exact?: boolean;
  /** Lišta tlačítek po najetí myší (sdílený díl camera-bar, koment O98) a zvuk živého obrazu. */
  bar?: (item: CameraItem, index: number) => TemplateResult | typeof nothing;
  sound?: { on: string; off: string };
  /**
   * Zvětšená kamera (koment O181): táž buňka přes celou mřížku, ostatní zůstanou skryté pod ní a běží dál –
   * obraz se při zvětšení ani návratu znovu nenačítá.
   */
  zoom?: { index: number; label: string; sound?: { on: string; off: string }; extra: (item: CameraItem) => TemplateResult | typeof nothing };
}): TemplateResult {
  const cols = gridColumns(o.layout, o.items.length);
  // Vlastní rozmístění: `items` přišly z placedCameras (každá má buňku).
  const boxes = o.layout === "custom" && o.items.every((x) => x.cell) ? o.items.map((x) => x.cell!) : undefined;
  const ratio = cellRatio(o.ratio);
  const free = boxes ? `free m${Math.min(4, ...boxes.map((b) => b.w))} ${o.exact ? "exact" : ""}` : "";
  const freeStyle = boxes ? `--_rows:${gridRows(boxes)};--_ar:${(GRID_COLS * ratio) / Math.max(1, gridRows(boxes))}` : "";
  const z = o.zoom;
  return html`<div class="cgrid ${z ? "zoomed" : ""} ${o.small ? "small" : ""} ${o.layout === "row" ? "row" : ""} ${!boxes && cols > 2 ? "many" : ""} ${free}" part="camera-grid" role="group" aria-label=${o.label} style="--_cols:${cols};${freeStyle}">
    ${o.items.map((it, i) => {
      const p = press(o.onTap ? () => o.onTap!(it, i) : undefined, o.onHold ? () => o.onHold!(it, i) : undefined);
      const motion = it.motion_entity ? isOn(o.hass?.states?.[it.motion_entity]) : false;
      const big = z?.index === i;
      const sound = big ? z!.sound : o.sound;
      return html`<div
        style=${`${boxes ? `${cellStyle(boxes[i], ratio)};` : ""}--_zr:${ratio}`}
        class="ccell ${big ? "zoom" : ""} ${motion ? "motion" : ""} ${o.bar ? "cbar-host" : ""} ${sound ? "snd" : ""}"
        role="button"
        tabindex="0"
        aria-label=${big ? z!.label : o.name(it)}
        @pointerdown=${p.down}
        @pointermove=${p.move}
        @pointerup=${p.up}
        @pointercancel=${p.up}
        @click=${p.click}
        @contextmenu=${p.contextmenu}
        @keydown=${p.keydown}
      >
        <vi-camera-view .hass=${o.hass} .entity=${it.entity} .refresh=${o.refresh ?? 10} .live=${!!o.live || big} .stream=${o.stream ?? "auto"} .fill=${!!boxes} .fit=${o.fit ?? "cover"} .ratio=${o.ratio ?? "16:9"} .badge=${!!o.badge} .texts=${big ? o.texts : { ...o.texts, off: "", failed: "" }} .sound=${!!sound} .soundTexts=${sound ?? { on: "", off: "" }}></vi-camera-view>${big ? z!.extra(it) : nothing}
        <span class="cname" part="camera-name">${o.name(it)}</span>${o.bar ? o.bar(it, i) : nothing}
      </div>`;
    })}
  </div>`;
}

/** Úzká karta: nejmenší buňky by nebyly čitelné, proto 2 sloupce – buňky přes půl karty zůstanou přes celou šířku. */
const narrow = (px: number, cls: string) => css`
  @container (max-width: ${unsafeCSS(px)}px) {
    .cgrid.free.${unsafeCSS(cls)}:not(.exact) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      grid-template-rows: none;
      aspect-ratio: auto;
    }
    .free.${unsafeCSS(cls)}:not(.exact) > .ccell {
      grid-column: span var(--_s);
      grid-row: auto;
      aspect-ratio: var(--_car);
    }
  }
`;

const cellStyle = (b: GridBox, ratio: number) => `--_c:${b.x + 1} / span ${b.w};--_r:${b.y + 1} / span ${b.h};--_s:${b.w > GRID_COLS / 2 ? 2 : 1};--_car:${(b.w * ratio) / b.h}`;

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
    .cgrid:not(.row):not(.free) {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  /* Vlastní rozmístění (koment O137): 12 sloupců, buňky podle nákresu z editoru. */
  .cgrid.free {
    grid-template-columns: repeat(12, minmax(0, 1fr));
    grid-template-rows: repeat(var(--_rows), minmax(0, 1fr));
    aspect-ratio: var(--_ar);
  }
  .free > .ccell {
    grid-column: var(--_c);
    grid-row: var(--_r);
    min-height: 0;
  }
  ${narrow(440, "m2")}
  ${narrow(300, "m3")}
  ${narrow(220, "m4")}
  /* Zvětšená kamera (koment O181): přes celou mřížku, ostatní pod ní neviditelné, ale vykreslené (obraz běží dál). */
  .cgrid.zoomed.zoomed.zoomed.zoomed {
    display: block;
    position: relative;
    aspect-ratio: auto;
    overflow: visible;
    -webkit-mask-image: none;
    mask-image: none;
  }
  .cgrid.zoomed.zoomed.zoomed.zoomed > .ccell {
    aspect-ratio: auto;
  }
  .cgrid.zoomed > .ccell:not(.zoom) {
    position: absolute;
    inset: 0;
    overflow: hidden;
    visibility: hidden;
    pointer-events: none;
  }
  .ccell.zoom vi-camera-view[fill] {
    height: auto;
    aspect-ratio: var(--_zr);
  }
  /* Vpravo nahoře je ✕; zvuk a lišta vedle něj. */
  .ccell.zoom vi-camera-view::part(camera-sound) {
    right: calc(2 * ${tv("space-gap-small")} + ${tv("size-touch")});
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
