// Obecné kreslené ikony (bez značky). Přechody m, b, s, l, g jsou v catalog.ts (DEFS).
import { svg } from "lit";
import type { IconDef } from "./catalog";

export const GENERIC: IconDef[] = [
  {
    // Stolní lampa: stínidlo nahoře, tenká noha, kulatá podstava. Zapnutá: stínidlo prosvítí
    // a pod ním se rozlije kužel světla.
    id: "lamp-table",
    group: "lights",
    mdi: "mdi:lamp",
    aliases: ["hue:table-shade", "mdi:lamp", "mdi:lamp-outline", "mdi:table-lamp"],
    draw: () => svg`
      <path class="beam" d="M10 23 H38 L46 47 H2 Z" fill="url(#b)" />
      <rect x="22.9" y="22" width="2.2" height="17" rx="1.1" fill="url(#m)" />
      <ellipse cx="24" cy="40.5" rx="9" ry="2.6" fill="url(#m)" />
      <ellipse cx="24" cy="39.6" rx="7.4" ry="1.4" style="fill: var(--_metal-light)" opacity="0.6" />
      <path d="M16 7.5 Q24 6 32 7.5 L38.5 22 Q24 25 9.5 22 Z" fill="url(#s)" />
      <path class="shade-lit" d="M16 7.5 Q24 6 32 7.5 L38.5 22 Q24 25 9.5 22 Z" fill="url(#l)" />
      <ellipse class="bulb" cx="24" cy="22.6" rx="13.5" ry="1.9" style="fill: var(--vi-color-light, #fff)" />
    `,
  },
  {
    // Stropní světlo: úchyt u stropu, šňůra, kopule; zapnuté svítí spodní difuzor a kužel dolů.
    id: "ceiling-light",
    group: "lights",
    mdi: "mdi:ceiling-light",
    aliases: ["hue:ceiling-round", "mdi:ceiling-light", "mdi:ceiling-light-outline", "mdi:ceiling-light-multiple", "mdi:pendant-light"],
    draw: () => svg`
      <path class="beam" d="M10 24 H38 L47 47 H1 Z" fill="url(#b)" />
      <rect x="19" y="2.5" width="10" height="2.6" rx="1.3" fill="url(#m)" />
      <rect x="23.4" y="5" width="1.2" height="8" style="fill: var(--_metal-dark)" />
      <rect x="21.5" y="12" width="5" height="3" rx="1" fill="url(#m)" />
      <path d="M9.5 24 Q9.5 14.5 24 14.5 Q38.5 14.5 38.5 24 Z" fill="url(#s)" />
      <path class="shade-lit" d="M9.5 24 Q9.5 14.5 24 14.5 Q38.5 14.5 38.5 24 Z" fill="url(#l)" />
      <ellipse class="bulb" cx="24" cy="24.2" rx="14.5" ry="2.2" style="fill: var(--vi-color-light, #fff)" />
    `,
  },
  {
    // Stolní ventilátor: ochranný kruh, tři lopatky kolem středu, noha a podstava.
    // Zapnutý: lopatky se točí a střed svítí.
    id: "fan",
    group: "climate",
    mdi: "mdi:fan",
    aliases: ["mdi:fan", "mdi:fan-outline", "mdi:fan-speed-1", "mdi:fan-speed-2", "mdi:fan-speed-3"],
    draw: () => svg`
      <rect x="22.8" y="30" width="2.4" height="10" rx="1.2" fill="url(#m)" />
      <ellipse cx="24" cy="41" rx="9.5" ry="2.6" fill="url(#m)" />
      <circle cx="24" cy="19" r="16" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.6" opacity="0.9" />
      <circle cx="24" cy="19" r="10.5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.7" opacity="0.7" />
      <g class="blades">
        <path d="M24 19 C21 12 22 5.5 26.5 5.2 C30.5 5 29 12.5 24 19 Z" fill="url(#s)" />
        <path d="M24 19 C21 12 22 5.5 26.5 5.2 C30.5 5 29 12.5 24 19 Z" fill="url(#s)" transform="rotate(120 24 19)" />
        <path d="M24 19 C21 12 22 5.5 26.5 5.2 C30.5 5 29 12.5 24 19 Z" fill="url(#s)" transform="rotate(240 24 19)" />
      </g>
      <circle class="hub-glow" cx="24" cy="19" r="6" style="fill: var(--_light)" />
      <circle cx="24" cy="19" r="3.2" fill="url(#m)" />
    `,
  },
];
