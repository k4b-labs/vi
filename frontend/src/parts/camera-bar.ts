// Sdílený díl (nový, koment O98): lišta tlačítek přes obraz kamery, která se ukáže po najetí myší
// (Záznamy, Snímek, Celá obrazovka). Zvuk zůstává tlačítkem pohledu kamery (`vi-camera-view` .snd)
// a ukáže se spolu s lištou. Na dotykovém displeji je lišta jen v okně s živým obrazem
// (ťuknutí na kartu okno otevře). Žádný existující díl nevyhovoval: `.ovb` je jen styl tlačítka.
import { css, html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { snapshotUrl } from "./camera-view";
import { tv } from "../tokens/tokens";

export interface CameraBarButton {
  /** Cesta SVG ikony (24 × 24, tah). */
  path: string;
  label: string;
  run: () => void;
}

const stop = (e: Event) => e.stopPropagation();

/** Lišta tlačítek; bez tlačítek nic. */
export function renderCameraBar(buttons: CameraBarButton[]): TemplateResult | typeof nothing {
  if (!buttons.length) return nothing;
  return html`<div class="cbar" part="camera-bar" role="toolbar" @click=${stop} @pointerdown=${stop} @pointerup=${stop} @keydown=${stop}>
    ${buttons.map(
      (b) => html`<button type="button" class="ovb" aria-label=${b.label} title=${b.label} @click=${(e: Event) => (e.stopPropagation(), b.run())}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d=${b.path}></path></svg>
      </button>`,
    )}
  </div>`;
}

export const CAMERA_BAR_PATHS = {
  recordings: "M4 6h11v12H4zM15 10l5-3v10l-5-3",
  snapshot: "M4 8h3l2-2.5h6L17 8h3v11H4zM12 16.5a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4z",
  fullscreen: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
};

/** Uloží aktuální snímek kamery jako soubor JPG (přes camera_proxy HA, nic mimo HA). */
export async function downloadSnapshot(hass: HomeAssistant | undefined, entity: string, name: string): Promise<void> {
  const url = snapshotUrl(hass?.states?.[entity], Date.now());
  if (!url) return;
  try {
    const r = await fetch(url);
    if (!r.ok) return;
    const blob = await r.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    const safe = name.replace(/[\\/:*?"<>|]+/g, "").trim() || entity.replace(/^camera\./, "");
    a.download = `${safe} ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch {
    // Snímek se nepodařilo stáhnout (kamera nedostupná).
  }
}

/** Celá obrazovka prvku (podruhé ji ukončí); bez podpory nic. */
export function toggleFullscreen(el: Element | null | undefined): void {
  try {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void (el as HTMLElement | null)?.requestFullscreen?.();
  } catch {
    // Prohlížeč celou obrazovku nedovolí.
  }
}

/**
 * Styly: lišta vpravo dole přes obraz. `host` = selektor obalu obrazu (musí mít position: relative).
 * Po najetí myší nebo při fokusu se lišta (a zvuk pohledu kamery) ukáže; `.pinned` = vidět stále (okno na dotyku).
 */
export const cameraBarStyles = css`
  .cbar {
    position: absolute;
    right: ${tv("space-gap-small")};
    bottom: ${tv("space-gap-small")};
    z-index: 2;
    display: flex;
    gap: ${tv("space-gap-small")};
    opacity: 0;
    pointer-events: none;
    transition: opacity ${tv("motion-fast")} ${tv("motion-ease")};
  }
  .cbar .ovb svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .cbar .ovb:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  .cbar-host vi-camera-view::part(camera-sound) {
    opacity: 0;
    pointer-events: none;
    transition: opacity ${tv("motion-fast")} ${tv("motion-ease")};
  }
  @media (hover: hover) {
    .cbar-host:hover .cbar,
    .cbar-host:hover vi-camera-view::part(camera-sound) {
      opacity: 1;
      pointer-events: auto;
    }
  }
  .cbar-host:focus-within .cbar,
  .cbar-host:focus-within vi-camera-view::part(camera-sound),
  .cbar-host.pinned .cbar,
  .cbar-host.pinned vi-camera-view::part(camera-sound),
  .cbar-host.popup vi-camera-view::part(camera-sound) {
    opacity: 1;
    pointer-events: auto;
  }
  /* Buňka mřížky: lišta nahoře vpravo (dole je název); v úzké buňce a v malých náhledech (Zabezpečení)
     by tlačítka zakryla obraz, lišta se nekreslí – má ji zvětšená kamera. */
  .ccell.cbar-host {
    container-type: inline-size;
  }
  .ccell .cbar {
    top: ${tv("space-gap-small")};
    bottom: auto;
  }
  /* Živý obraz se zvukem: tlačítko zvuku je vpravo nahoře, lišta vedle něj. */
  .ccell.snd .cbar {
    right: calc(2 * ${tv("space-gap-small")} + ${tv("size-touch")});
  }
  /* Zvětšená kamera z mřížky: vpravo nahoře je ✕ (a zvuk vedle něj). */
  .ccell.zoom .cbar {
    right: calc(2 * ${tv("space-gap-small")} + ${tv("size-touch")});
  }
  .ccell.zoom.snd .cbar {
    right: calc(3 * ${tv("space-gap-small")} + 2 * ${tv("size-touch")});
  }
  /* Lišta po najetí sahá v buňce až ke štítku Živě: ten po tu dobu zmizí (koment O116). */
  .ccell.cbar-host vi-camera-view::part(camera-badge) {
    transition: opacity ${tv("motion-fast")} ${tv("motion-ease")};
  }
  .ccell.cbar-host:focus-within vi-camera-view::part(camera-badge) {
    opacity: 0;
  }
  @media (hover: hover) {
    .ccell.cbar-host:hover vi-camera-view::part(camera-badge) {
      opacity: 0;
    }
  }
  .cgrid.small .cbar {
    display: none;
  }
  @container (max-width: 199px) {
    .ccell .cbar {
      display: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .cbar,
    .ccell.cbar-host vi-camera-view::part(camera-badge),
    .cbar-host vi-camera-view::part(camera-sound) {
      transition: none;
    }
  }
`;
