// Philips Hue podle katalogu z webu (docs/vyzkum/hue-katalog.md), krok 6: ovladače a moduly
// (Smart button, Tap Switch Mini, moduly do zdi a pro běžná světla) a zabezpečení Hue Secure
// (kamery, dveřní senzor, zvonek s kamerou, gong). Kresleno podle fotek výrobků.
// Zapnuto: tlačítka a moduly = kontrolka, kamery = nahrávají (kontrolka a záběr),
// senzor = otevřeno, zvonek a gong = zvoní. Přechody m, s, g, k, b jsou v catalog.ts.
import { nothing, svg, type SVGTemplateResult } from "lit";
import type { IconDef } from "./catalog";

const HUE = "Philips Hue";

const led = (cx: number, cy: number, r = 0.9) => svg`
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_metal-dark)" />
  <circle class="bulb" cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_on)" />`;

/** Drážka mezi tlačítky (tmavá a světlá linka). */
const groove = (d: string) => svg`
  <path d="${d}" fill="none" style="stroke: var(--_ink)" stroke-width="0.8" opacity="0.5" />
  <path d="${d}" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="0.5" opacity="0.8" transform="translate(0.5 0.5)" />`;

/** Stín pod předmětem (posunutá kopie tvaru). */
const shadow = (shape: SVGTemplateResult) => svg`<g transform="translate(0.7 0.9)" opacity="0.5" style="fill: var(--_metal-dark)">${shape}</g>`;

const label = (x: number, y: number, size: number, text: string) =>
  svg`<text x="${x}" y="${y}" text-anchor="middle" opacity="0.5" style="fill: var(--_ink); font: 400 ${size}px var(--vi-font-body, sans-serif)">${text}</text>`;

/** Vlny zvuku po stranách (zvonek, gong). */
const ring = (cx: number, cy: number, inner: number) => svg`
  <path class="pulse" d="M${cx - inner} ${cy - 5} Q${cx - inner - 3} ${cy} ${cx - inner} ${cy + 5} M${cx + inner} ${cy - 5} Q${cx + inner + 3} ${cy} ${cx + inner} ${cy + 5}" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
  <path class="pulse d2" d="M${cx - inner - 4} ${cy - 8} Q${cx - inner - 8} ${cy} ${cx - inner - 4} ${cy + 8} M${cx + inner + 4} ${cy - 8} Q${cx + inner + 8} ${cy} ${cx + inner + 4} ${cy + 8}" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />`;

/** Tap Switch Mini: kulatý ovladač se čtyřmi tlačítky odděleným křížem, tečky 1–4. */
function tapMini(dark: boolean): SVGTemplateResult {
  const fill = dark ? "fill: var(--_dark)" : "fill: url(#s)";
  const dots: [number, number, number[][]][] = [
    [18.5, 18.5, [[0, 0]]],
    [29.5, 18.5, [[-0.8, 0.8], [0.8, -0.8]]],
    [18.5, 29.5, [[-0.9, 0.8], [0.9, 0.8], [0, -0.8]]],
    [29.5, 29.5, [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]],
  ];
  return svg`
    ${shadow(svg`<circle cx="24" cy="24" r="18" />`)}
    <circle cx="24" cy="24" r="18" style="${fill}" />
    <circle cx="24" cy="24" r="15.5" fill="url(#g)" opacity="${dark ? 0.15 : 1}" />
    ${groove("M24 9 V39 M9 24 H39")}
    <g opacity="${dark ? 0.9 : 0.55}">
      ${dots.map(([x, y, ds]) => ds.map(([dx, dy]) => svg`<circle cx="${x + dx}" cy="${y + dy}" r="0.6" style="fill: ${dark ? "var(--_metal-light)" : "var(--_ink)"}" />`))}
    </g>
    ${led(24, 41.2, 0.7)}`;
}

/** Bílý modul pro běžná světla (Wired dimmer / on/off): zaoblený spodek, nápis hue, kontrolky. */
function wiredModule(leds: number, sun: boolean): SVGTemplateResult {
  const body = "M9 8 H39 V26 Q39 40 24 41 Q9 40 9 26 Z";
  return svg`
    ${shadow(svg`<path d="${body}" />`)}
    <path d="${body}" fill="url(#s)" />
    <rect x="9" y="8" width="30" height="5" style="fill: var(--_metal-dark)" opacity="0.35" />
    ${label(24, 27, 6.5, "hue")}
    ${sun ? svg`<g opacity="0.5"><circle cx="24" cy="34" r="1.2" fill="none" style="stroke: var(--_ink)" stroke-width="0.5" />
      ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => svg`<path d="M24 31.9 V31" style="stroke: var(--_ink)" stroke-width="0.45" stroke-linecap="round" transform="rotate(${a} 24 34)" />`)}</g>` : nothing}
    ${leds === 1 ? led(24, 17) : leds === 2 ? svg`${led(20.5, 17)}${led(27.5, 17)}` : led(24, 17)}`;
}

/** Kamera Secure na zdi (zboku): držák vpravo, válcové tělo, tmavé čelo s objektivem vlevo. */
function wallCamera(dark: boolean, big: boolean): SVGTemplateResult {
  const fill = dark ? "fill: var(--_dark)" : "fill: url(#s)";
  const h = big ? 15 : 12;
  const y = 16 - h / 2;
  return svg`
    <g opacity="0.3"><path class="beam" d="M8 26 L0 46 H26 Z" fill="url(#b)" /></g>
    <rect x="40" y="8" width="6" height="16" rx="2" style="${fill}" />
    <path d="M40 17 Q36 17 34 19" fill="none" style="stroke: ${dark ? "var(--_dark)" : "var(--_metal-light)"}" stroke-width="2.8" stroke-linecap="round" />
    <path d="M44 24 Q44 36 36 44" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.9" />
    <g transform="rotate(-18 34 19)">
      <rect x="8" y="${y}" width="${big ? 28 : 26}" height="${h}" rx="${h / 2}" style="${fill}" />
      ${dark ? svg`<rect x="12" y="${y + 1.2}" width="18" height="1.6" rx="0.8" style="fill: var(--_metal-dark)" opacity="0.7" />` : nothing}
      <ellipse cx="10.5" cy="16" rx="3" ry="${h / 2 - 0.6}" style="fill: var(--_dark)" />
      <circle cx="10.5" cy="16" r="2.4" style="fill: var(--_metal-dark)" />
      <circle cx="10.5" cy="16" r="0.9" style="fill: var(--_metal-light)" />
      <circle class="pulse" cx="${big ? 15 : 14.5}" cy="${y + 2.4}" r="0.9" style="fill: var(--_on)" />
    </g>`;
}

const def = (id: string, model: string, mdi: string, aliases: string[], draw: () => SVGTemplateResult): IconDef => ({
  id,
  group: "hue",
  brand: HUE,
  model,
  mdi,
  aliases: [...aliases, `phu:${id}`],
  draw,
});

export const HUE_CONTROLS: IconDef[] = [
  // ---------- ovladače ----------
  // Smart button: kulaté bílé tlačítko na čtvercové destičce.
  def("hue-smart-button", "Smart button", "mdi:gesture-tap-button", ["hue:smart-button", "hue:button"], () => svg`
    ${shadow(svg`<rect x="8" y="8" width="32" height="32" rx="5" />`)}
    <rect x="8" y="8" width="32" height="32" rx="5" fill="url(#s)" />
    ${shadow(svg`<circle cx="24" cy="24" r="12" />`)}
    <circle cx="24" cy="24" r="12" fill="url(#s)" />
    <circle cx="24" cy="24" r="9.5" fill="url(#g)" />
    <circle class="shade-lit" cx="24" cy="24" r="12" fill="none" style="stroke: var(--_on)" stroke-width="0.9" />`),
  def("hue-tap-switch-mini", "Tap Switch Mini (white)", "mdi:remote", ["hue:tap-switch-mini"], () => tapMini(false)),
  def("hue-tap-switch-mini-black", "Tap Switch Mini (black)", "mdi:remote", ["hue:tap-switch-mini-black"], () => tapMini(true)),
  // Wall switch module: malý bílý modul za vypínač, rovný vršek a zaoblený spodek.
  def("hue-wall-switch-module", "Wall switch module", "mdi:light-switch", ["hue:wall-switch-module"], () => {
    const body = "M12 11 H36 V24 C36 34 31 39 24 39 C17 39 12 34 12 24 Z";
    return svg`
      ${shadow(svg`<path d="${body}" />`)}
      <path d="${body}" fill="url(#s)" />
      ${label(24, 22, 2.6, "PHILIPS")}
      ${label(24, 27, 4.2, "hue")}
      ${led(24, 15)}`;
  }),
  def("hue-wired-dimmer", "Wired dimmer switch", "mdi:light-switch", ["hue:wired-dimmer-switch"], () => wiredModule(1, true)),
  def("hue-wired-switch", "Wired on/off switch (1-channel)", "mdi:light-switch", ["hue:wired-on-off-switch", "hue:wired-switch-1"], () => wiredModule(1, false)),
  def("hue-wired-switch-2", "Wired on/off switch (2-channel)", "mdi:light-switch", ["hue:wired-switch-2"], () => wiredModule(2, false)),
  // Wall light module: plochý bílý obdélník (napájí světelné panely).
  def("hue-wall-light-module", "Wall light module", "mdi:power-plug", ["hue:wall-light-module"], () => svg`
    <polygon points="8,20 13,15 42,15 37,20" style="fill: url(#g)" />
    <rect x="8" y="20" width="29" height="11" rx="1.5" fill="url(#s)" />
    <polygon points="37,20 42,15 42,26 37,31" style="fill: var(--_metal-dark)" opacity="0.7" />
    ${label(22.5, 27.4, 3.6, "hue")}
    ${led(33.5, 25.5, 0.7)}`),

  // ---------- Hue Secure ----------
  def("hue-secure-camera", "Secure wired camera (white)", "mdi:cctv", ["hue:secure-camera", "hue:secure-wired-camera"], () => wallCamera(false, false)),
  def("hue-secure-camera-2k", "Secure 2K wired camera (black)", "mdi:cctv", ["hue:secure-camera-2k"], () => wallCamera(true, false)),
  def("hue-secure-battery-camera", "Secure battery camera", "mdi:cctv", ["hue:secure-battery-camera"], () => wallCamera(true, true)),
  // Flood Light Camera: černý plochý reflektor na zdi a pod ním malá kamera.
  def("hue-secure-floodlight-camera", "Secure flood light camera", "mdi:cctv", ["hue:secure-floodlight-camera"], () => svg`
    <path class="beam" d="M10 26 H38 L46 48 H2 Z" fill="url(#b)" />
    <rect x="9" y="5" width="30" height="21" rx="2" style="fill: var(--_dark)" />
    <rect x="11" y="7" width="26" height="17" rx="1" fill="url(#g)" />
    <rect class="shade-lit" x="11" y="7" width="26" height="17" rx="1" fill="url(#k)" />
    <rect x="21.5" y="26" width="5" height="5" style="fill: var(--_dark)" />
    <rect x="17" y="30" width="14" height="8" rx="4" style="fill: var(--_dark)" />
    <circle cx="20" cy="34" r="2.2" style="fill: var(--_metal-dark)" />
    <circle cx="20" cy="34" r="0.8" style="fill: var(--_metal-light)" />
    <circle class="pulse" cx="27" cy="32.4" r="0.8" style="fill: var(--_on)" />`),
  // 2K Desktop camera (i wired camera se stolním stojanem): černá hlava na kulatém stojanu.
  def("hue-secure-desktop-camera", "Secure 2K desktop camera", "mdi:webcam", ["hue:secure-desktop-camera", "hue:secure-camera-desktop-stand"], () => svg`
    <ellipse cx="24" cy="43" rx="10" ry="2.6" style="fill: var(--_dark)" />
    <path d="M21 42 Q22 34 22 29 H26 Q26 34 27 42 Z" style="fill: var(--_dark)" />
    <rect x="11" y="7" width="26" height="24" rx="11" style="fill: var(--_dark)" />
    <rect x="13" y="9" width="2" height="18" rx="1" style="fill: var(--_metal-dark)" opacity="0.6" />
    <circle cx="24" cy="18" r="6.6" style="fill: var(--_metal-dark)" />
    <circle cx="24" cy="18" r="3.6" style="fill: var(--_dark)" />
    <circle cx="24" cy="18" r="1.4" style="fill: var(--_metal-light)" />
    <circle class="pulse" cx="31" cy="12" r="1" style="fill: var(--_on)" />`),
  // Contact sensor: bílé čidlo a menší magnet; otevřeno = magnet odjede.
  def("hue-secure-contact", "Secure contact sensor", "mdi:door-sensor", ["hue:secure-contact-sensor", "hue:contact-sensor"], () => svg`
    <rect x="4" y="4" width="3" height="40" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${shadow(svg`<rect x="10" y="5" width="12" height="38" rx="2" />`)}
    <rect x="10" y="5" width="12" height="38" rx="2" fill="url(#s)" />
    ${led(16, 10)}
    <g class="slide" style="--d: 9px">
      <rect x="24" y="30" width="8" height="12" rx="1.5" fill="url(#s)" />
      <rect x="34" y="4" width="10" height="40" style="fill: var(--_metal-dark)" opacity="0.35" />
    </g>`),
  // Wired video doorbell: černý protáhlý zvonek, objektiv nahoře, kulaté tlačítko s kroužkem dole.
  def("hue-secure-doorbell", "Wired video doorbell", "mdi:doorbell-video", ["hue:secure-doorbell", "hue:video-doorbell"], () => svg`
    ${ring(24, 34, 10)}
    <rect x="16" y="3" width="16" height="42" rx="4" style="fill: var(--_dark)" />
    <rect x="17.4" y="5" width="1.8" height="38" rx="0.9" style="fill: var(--_metal-dark)" opacity="0.6" />
    <circle cx="24" cy="11" r="3.6" style="fill: var(--_metal-dark)" />
    <circle cx="24" cy="11" r="1.4" style="fill: var(--_metal-light)" />
    <circle cx="24" cy="34" r="5" style="fill: var(--_metal-dark)" />
    <circle cx="24" cy="34" r="4.3" fill="none" style="stroke: var(--_metal-light)" stroke-width="1" opacity="0.8" />
    <circle class="shade-lit" cx="24" cy="34" r="4.3" fill="none" style="stroke: var(--_on)" stroke-width="1.2" />`),
  // Smart chime: bílý gong do zásuvky s kulatým tlačítkem.
  def("hue-secure-chime", "Secure smart chime", "mdi:bell-ring", ["hue:secure-chime", "hue:smart-chime"], () => svg`
    ${ring(24, 24, 13)}
    ${shadow(svg`<rect x="13" y="7" width="22" height="34" rx="4" />`)}
    <rect x="13" y="7" width="22" height="34" rx="4" fill="url(#s)" />
    <circle cx="24" cy="24" r="7.5" fill="url(#g)" />
    <circle cx="24" cy="24" r="7.5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.6" />
    ${led(24, 36, 0.8)}`),
];
