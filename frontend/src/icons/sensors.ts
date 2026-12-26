// Senzory, energie a technika (dávka 7) a příslušenství Philips Hue. Zapnuto u senzorů =
// detekováno (pohyb, otevřeno, kouř, voda), u energie = vyrábí / nabíjí / běží.
// Přechody m, s, g, k, b, h jsou v catalog.ts (DEFS); animace v vi-icon.
import { svg } from "lit";
import type { IconDef } from "./catalog";

const led = (cx: number, cy: number, r = 1.1) => svg`
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_metal-dark)" />
  <circle class="bulb" cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_on)" />`;

/** Vlny detekce po stranách (pohyb, přítomnost, tlačítko). */
const sideWaves = (cx: number, cy: number, inner: number, outer: number, h: number) => svg`
  <path class="pulse" d="M${cx - inner} ${cy - h} Q${cx - inner - 3} ${cy} ${cx - inner} ${cy + h} M${cx + inner} ${cy - h} Q${cx + inner + 3} ${cy} ${cx + inner} ${cy + h}" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
  <path class="pulse d2" d="M${cx - outer} ${cy - h * 1.5} Q${cx - outer - 4} ${cy} ${cx - outer} ${cy + h * 1.5} M${cx + outer} ${cy - h * 1.5} Q${cx + outer + 4} ${cy} ${cx + outer} ${cy + h * 1.5}" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />`;

/** Vlny Wi-Fi nad bodem. */
const wifi = (x: number, y: number) => svg`
  <path class="pulse" d="M${x - 4} ${y - 1} Q${x} ${y - 5} ${x + 4} ${y - 1}" fill="none" style="stroke: var(--_on)" stroke-width="1.6" stroke-linecap="round" />
  <path class="pulse d2" d="M${x - 8} ${y - 3} Q${x} ${y - 11} ${x + 8} ${y - 3}" fill="none" style="stroke: var(--_on)" stroke-width="1.6" stroke-linecap="round" />
  <circle cx="${x}" cy="${y + 1}" r="1.2" style="fill: var(--_on)" class="bulb" />`;

/** Sklo moderního panelu FVE: černé monokrystalické články s jemným modrým nádechem (koment O259). */
const PV_DEFS = svg`<defs>
  <linearGradient id="pv" x1="0" y1="0" x2="0.9" y2="1">
    <stop offset="0" style="stop-color: color-mix(in srgb, var(--_cold) 30%, var(--vi-color-on-light, #14161c))" />
    <stop offset="0.55" style="stop-color: color-mix(in srgb, var(--_cold) 6%, var(--vi-color-on-light, #14161c))" />
    <stop offset="1" style="stop-color: color-mix(in srgb, var(--_cold) 16%, var(--vi-color-on-light, #14161c))" />
  </linearGradient>
  <linearGradient id="pvs" x1="0" y1="0" x2="0.7" y2="1">
    <stop offset="0" style="stop-color: var(--vi-color-light, #fff)" stop-opacity="0.3" />
    <stop offset="1" style="stop-color: var(--vi-color-light, #fff)" stop-opacity="0.04" />
  </linearGradient>
</defs>`;

/** Slunce s paprsky (paprsky pulzují, když ikona svítí). */
const sunRays = (cx: number, cy: number, r: number) => svg`
  ${[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => svg`<rect class="pulse ${i % 2 ? "d2" : ""}" x="${cx - 0.7}" y="${cy - r - 3.6}" width="1.4" height="2.6" rx="0.7" style="fill: var(--_heat)" transform="rotate(${a} ${cx} ${cy})" />`)}
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_heat)" />
  <circle cx="${cx - r * 0.3}" cy="${cy - r * 0.3}" r="${r * 0.45}" style="fill: var(--vi-color-light, #fff)" opacity="0.35" />`;

/**
 * Moderní panel FVE v perspektivě (koment O259): rohy (vlevo nahoře, vpravo nahoře, vpravo dole, vlevo dole),
 * celočerné sklo bez viditelné mřížky, tenký světlý rám, spára mezi polovinami, jemné linky článků
 * (rows = počet linek) a šikmý odlesk. Zapnutý panel se rozsvítí (shade-lit).
 */
const pvPanel = (tl: [number, number], tr: [number, number], br: [number, number], bl: [number, number], rows: number, frame = 1.1, split = true) => {
  const at = (u: number, v: number): [number, number] => {
    const top: [number, number] = [tl[0] + (tr[0] - tl[0]) * u, tl[1] + (tr[1] - tl[1]) * u];
    const bot: [number, number] = [bl[0] + (br[0] - bl[0]) * u, bl[1] + (br[1] - bl[1]) * u];
    return [top[0] + (bot[0] - top[0]) * v, top[1] + (bot[1] - top[1]) * v];
  };
  const pt = (q: [number, number]) => `${q[0].toFixed(2)},${q[1].toFixed(2)}`;
  const poly = (pts: [number, number][]) => pts.map(pt).join(" ");
  const outline = poly([tl, tr, br, bl]);
  const lines = Array.from({ length: rows - 1 }, (_, i) => `M${pt(at(0.04, (i + 1) / rows))} L${pt(at(0.96, (i + 1) / rows))}`).join(" ");
  return svg`
    <polygon points="${outline}" style="fill: var(--_metal-light); stroke: var(--_metal-light)" stroke-linejoin="round" stroke-width="${frame * 2}" />
    <polygon points="${outline}" fill="url(#pv)" stroke="url(#pv)" stroke-linejoin="round" stroke-width="0.4" />
    <path d="${lines}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.35" opacity="0.28" />
    ${split ? svg`<path d="M${pt(at(0.5, 0.02))} L${pt(at(0.5, 0.98))}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.6" opacity="0.42" />` : ""}
    <g opacity="0.16"><polygon class="shade-lit" points="${outline}" style="fill: var(--_cold)" /></g>
    <polygon points="${poly([at(0, 0), at(0.62, 0), at(0.3, 1), at(0, 1)])}" fill="url(#pvs)" />`;
};

const HUE = "Philips Hue";
const UBNT = "Ubiquiti";
/**
 * Drážka mezi tlačítky ovladačů (stejná u Dimmer switch i Tap dial): tmavá linka a pod ní
 * světlý odlesk, jako spára na skutečném výrobku; bez tvrdých obrysů (styl ostatních ikon).
 */
const groove = (d: string) => svg`
  <path d="${d}" fill="none" style="stroke: var(--_ink)" stroke-width="0.8" opacity="0.5" />
  <path d="${d}" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="0.5" opacity="0.8" transform="translate(0.5 0.5)" />`;

export const SENSORS: IconDef[] = [
  // ---------- senzory ----------
  {
    id: "thermometer",
    group: "sensors",
    mdi: "mdi:thermometer",
    aliases: ["mdi:thermometer", "mdi:thermometer-lines", "mdi:temperature-celsius", "mdi:thermometer-high", "mdi:thermometer-low"],
    draw: () => svg`
      <rect x="19.5" y="3" width="9" height="32" rx="4.5" fill="url(#g)" />
      <circle cx="24" cy="37.5" r="7.5" fill="url(#g)" />
      <rect x="22" y="13" width="4" height="24" rx="2" style="fill: var(--_heat)" />
      <circle cx="24" cy="37.5" r="5.2" style="fill: var(--_heat)" />
      ${[8, 13, 18, 23, 28].map((y) => svg`<rect x="30.5" y="${y}" width="${y % 10 === 8 ? 5 : 3.5}" height="1" rx="0.5" style="fill: var(--_metal-light)" opacity="0.8" />`)}
    `,
  },
  {
    id: "humidity",
    group: "sensors",
    mdi: "mdi:water-percent",
    aliases: ["mdi:water-percent", "mdi:water-percent-alert", "mdi:cloud-percent"],
    draw: () => svg`
      <path d="M24 3 C31 13 38 20 38 29 A14 14 0 0 1 10 29 C10 20 17 13 24 3 Z" fill="url(#g)" />
      <path d="M10.6 31 A14 14 0 0 0 37.4 31 Q31 27 24 31 Q17 35 10.6 31 Z" style="fill: var(--_cold)" opacity="0.7" />
      <text x="24" y="33" text-anchor="middle" style="fill: var(--vi-color-light, #fff); font: 700 11px var(--vi-font-body, sans-serif)">%</text>
    `,
  },
  {
    // Nástěnné hodiny: kovový rámeček, skleněný ciferník s rysky, ručičky na 10:10 a střed (karta Hodiny).
    id: "clock",
    group: "sensors",
    mdi: "mdi:clock-outline",
    aliases: ["mdi:clock", "mdi:clock-outline", "mdi:clock-time-four", "mdi:clock-time-four-outline", "mdi:clock-digital", "mdi:wall-clock"],
    draw: () => svg`
      <circle cx="24" cy="24" r="21" fill="url(#m)" />
      <circle cx="24" cy="24" r="18" fill="url(#g)" />
      ${Array.from({ length: 12 }, (_, i) => svg`<rect x="23.4" y="7.5" width="1.2" height="${i % 3 === 0 ? 4 : 2.4}" rx="0.6" style="fill: var(--_ink)" transform="rotate(${i * 30} 24 24)" />`)}
      <rect x="22.9" y="12.5" width="2.2" height="13" rx="1.1" style="fill: var(--_ink)" transform="rotate(-60 24 24)" />
      <rect x="23.2" y="9.5" width="1.6" height="16" rx="0.8" style="fill: var(--_ink)" transform="rotate(60 24 24)" />
      <circle cx="24" cy="24" r="2.4" fill="url(#m)" />
    `,
  },
  {
    // Pohybový senzor (PIR): zaoblené tělo s kopulí čočky; zapnutý = detekován pohyb (vlny).
    id: "motion-sensor",
    group: "sensors",
    mdi: "mdi:motion-sensor",
    aliases: ["mdi:motion-sensor", "mdi:motion-sensor-off", "mdi:run", "mdi:walk", "mdi:motion"],
    draw: () => svg`
      ${sideWaves(24, 24, 15, 20, 5)}
      <rect x="12" y="10" width="24" height="28" rx="7" fill="url(#s)" />
      <circle cx="24" cy="23" r="7.5" fill="url(#g)" />
      <path d="M17.5 23 H30.5 M24 16.5 V29.5 M19 18 L29 28 M29 18 L19 28" style="stroke: var(--_metal-dark)" stroke-width="0.4" opacity="0.5" />
      ${led(24, 34)}
    `,
  },
  {
    // Senzor přítomnosti (mmWave): plochý senzor na stropě, radarové vlny dolů.
    id: "presence-sensor",
    group: "sensors",
    mdi: "mdi:account-search",
    aliases: ["mdi:account-search", "mdi:home-account", "mdi:account-check", "mdi:radar"],
    draw: () => svg`
      <rect x="2" y="5" width="44" height="1.4" style="fill: var(--_metal-dark)" opacity="0.5" />
      <path d="M12 6.4 H36 V10 Q36 14 31 14 H17 Q12 14 12 10 Z" fill="url(#s)" />
      ${led(24, 10.5)}
      <path class="pulse" d="M17 19 Q24 23 31 19" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <path class="pulse d2" d="M12 24 Q24 31 36 24" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <path class="pulse" d="M7 30 Q24 40 41 30" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <circle cx="24" cy="38" r="2.6" style="fill: var(--_metal-light)" opacity="0.8" />
      <path d="M19.5 46 Q19.5 41 24 41 Q28.5 41 28.5 46" style="fill: var(--_metal-light)" opacity="0.8" />
    `,
  },
  {
    // Dveřní/okenní senzor: čidlo na rámu a magnet na křídle; otevřeno = magnet odjede.
    id: "contact-sensor",
    group: "sensors",
    mdi: "mdi:door-sensor",
    aliases: ["mdi:door-sensor", "mdi:magnet", "mdi:magnet-on"],
    draw: () => svg`
      <rect x="4" y="4" width="3" height="40" style="fill: var(--_metal-dark)" opacity="0.6" />
      <rect x="9" y="9" width="11" height="30" rx="3" fill="url(#s)" />
      ${led(14.5, 13.5)}
      <g class="slide" style="--d: 10px">
        <rect x="22" y="14" width="7" height="20" rx="2.5" fill="url(#s)" />
        <rect x="29" y="4" width="15" height="40" style="fill: var(--_metal-dark)" opacity="0.35" />
      </g>
    `,
  },
  {
    // Detektor kouře na stropě; zapnutý = kouř (stoupá k němu) a houká.
    id: "smoke-detector",
    group: "sensors",
    mdi: "mdi:smoke-detector",
    aliases: ["mdi:smoke-detector", "mdi:smoke-detector-variant", "mdi:smoke-detector-alert", "mdi:fire-alert", "mdi:smoke"],
    draw: () => svg`
      <rect x="2" y="5" width="44" height="1.4" style="fill: var(--_metal-dark)" opacity="0.5" />
      <path d="M7 6.4 H41 V11 Q41 20 24 20 Q7 20 7 11 Z" fill="url(#s)" />
      ${[11, 14].map((y) => svg`<path d="M12 ${y} H36" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.5" />`)}
      ${led(24, 17)}
      <path class="pulse" d="M7 24 Q4 20 7 16 M41 24 Q44 20 41 16" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      ${[18, 24, 30].map(
        (x, i) => svg`<path class="steam" d="M${x} 42 q-2.5 -3 0 -6 q2.5 -3 0 -6 q-2.5 -3 0 -6" fill="none" style="stroke: var(--_metal-light); animation-delay: ${i * 0.6}s" stroke-width="1.6" stroke-linecap="round" />`,
      )}
    `,
  },
  {
    // Senzor úniku vody: kulatý senzor na podlaze; zapnutý = voda (kapky a louže).
    id: "leak-sensor",
    group: "sensors",
    mdi: "mdi:water-alert",
    aliases: ["mdi:water-alert", "mdi:pipe-leak", "mdi:leak", "mdi:water-alert-outline"],
    draw: () => svg`
      <g opacity="0.6"><ellipse class="shade-lit" cx="24" cy="40" rx="20" ry="4" style="fill: var(--_cold)" /></g>
      <path d="M11 33 Q11 26 24 26 Q37 26 37 33 V35 Q37 39 24 39 Q11 39 11 35 Z" fill="url(#s)" />
      <ellipse cx="24" cy="31" rx="12" ry="3.4" style="fill: var(--_metal-light)" opacity="0.5" />
      ${led(24, 31)}
      ${[
        [17, 10],
        [26, 6],
        [32, 13],
      ].map(
        ([x, y], i) => svg`<path class="drip" d="M${x} ${y - 3.5} C${x + 2.2} ${y - 0.8} ${x + 3} ${y + 0.8} ${x + 3} ${y + 2} A3 3 0 0 1 ${x - 3} ${y + 2} C${x - 3} ${y + 0.8} ${x - 2.2} ${y - 0.8} ${x} ${y - 3.5} Z" style="fill: var(--_cold); animation-delay: ${i * 0.5}s" />`,
      )}
    `,
  },
  {
    // Měřič kvality vzduchu (CO₂): displej se sloupci; zapnutý = zhoršený vzduch (sloupce svítí).
    id: "air-quality",
    group: "sensors",
    mdi: "mdi:molecule-co2",
    aliases: ["mdi:molecule-co2", "mdi:weather-hazy", "mdi:blur", "mdi:chemical-weapon"],
    draw: () => svg`
      <rect x="9" y="6" width="30" height="36" rx="6" fill="url(#s)" />
      <rect x="13" y="10" width="22" height="20" rx="2" style="fill: var(--_dark)" />
      ${[
        [17, 8],
        [22, 12],
        [27, 16],
      ].map(
        ([x, h]) => svg`<rect x="${x}" y="${27 - h}" width="3.4" height="${h}" rx="1" style="fill: var(--_metal-dark)" />
          <rect class="bulb" x="${x}" y="${27 - h}" width="3.4" height="${h}" rx="1" style="fill: var(--_on)" />`,
      )}
      <text x="24" y="38.5" text-anchor="middle" style="fill: var(--_metal-dark); font: 700 6px var(--vi-font-body, sans-serif)">CO₂</text>
    `,
  },
  {
    // Senzor osvětlení: slunce s paprsky; zapnuté (světlo) paprsky září.
    id: "light-sensor",
    group: "sensors",
    mdi: "mdi:brightness-5",
    aliases: ["mdi:brightness-5", "mdi:brightness-6", "mdi:brightness-7", "mdi:white-balance-sunny", "mdi:sun-wireless", "mdi:theme-light-dark"],
    draw: () => svg`
      ${[0, 45, 90, 135, 180, 225, 270, 315].map(
        (a, i) => svg`<rect class="pulse ${i % 2 ? "d2" : ""}" x="23" y="3" width="2" height="7" rx="1" style="fill: var(--_heat)" transform="rotate(${a} 24 24)" />`,
      )}
      <circle cx="24" cy="24" r="10" fill="url(#g)" />
      <circle class="shade-lit" cx="24" cy="24" r="10" style="fill: var(--_heat)" />
    `,
  },
  {
    // Bezdrátové tlačítko: kulaté tlačítko se světelným kroužkem; zapnuté = stisknuto.
    id: "wireless-button",
    group: "sensors",
    mdi: "mdi:gesture-tap-button",
    aliases: ["mdi:gesture-tap-button", "mdi:gesture-tap", "mdi:radiobox-marked", "mdi:button-pointer", "mdi:remote"],
    draw: () => svg`
      ${sideWaves(24, 24, 16, 21, 4)}
      <circle cx="24" cy="24" r="13" fill="url(#s)" />
      <circle cx="24" cy="24" r="13" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.8" opacity="0.6" />
      <circle cx="24" cy="24" r="8.5" fill="url(#g)" />
      <circle class="shade-lit" cx="24" cy="24" r="10.5" fill="none" style="stroke: var(--_on)" stroke-width="1.4" />
    `,
  },

  // ---------- energie a technika ----------
  {
    id: "battery",
    group: "energy",
    mdi: "mdi:battery",
    aliases: ["mdi:battery", "mdi:battery-charging", "mdi:battery-high", "mdi:battery-medium", "mdi:battery-low", "mdi:home-battery", "mdi:home-battery-outline"],
    draw: () => svg`
      <rect x="6" y="13" width="33" height="22" rx="4" fill="none" style="stroke: var(--_metal-light)" stroke-width="2.2" />
      <rect x="39.5" y="19.5" width="4" height="9" rx="1.5" fill="url(#m)" />
      <rect class="bfill" x="9.5" y="16.5" width="20" height="15" rx="2" style="fill: var(--vi-icon-fill-color, var(--_power)); opacity: var(--vi-icon-fill-opacity, 1)" />
      <path class="pulse" d="M24 15 L17 25 H23 L21 33 L29 22 H23 Z" style="fill: var(--vi-icon-bolt-color, var(--_dark))" />
    `,
  },
  {
    // Solární panel na kloubovém stojánku se sluncem (komenty 209, 210, O259): celočerné sklo, tenký světlý
    // rám; zapnutý = vyrábí (slunce září, sklo se rozsvítí).
    id: "solar-panel",
    group: "energy",
    mdi: "mdi:solar-panel",
    aliases: ["mdi:solar-panel", "mdi:solar-power"],
    draw: () => svg`
      ${PV_DEFS}
      ${sunRays(8.5, 8.5, 3.2)}
      <path d="M25.6 28 H32.8 V36 Q33 39 36 41 H23 Q25.8 39 25.6 36 Z" fill="url(#m)" />
      <path d="M20.5 43.6 Q20.5 39.6 25 39.6 H35 Q39.5 39.6 39.5 43.6 Q39.5 45 38 45 H22 Q20.5 45 20.5 43.6 Z" fill="url(#m)" />
      ${pvPanel([19.5, 9.5], [45.5, 5.5], [32, 34], [4, 28.5], 6)}
    `,
  },
  {
    // Střešní fotovoltaika: dům a na střeše dvě řady panelů; zapnutá = vyrábí.
    id: "solar-panel-large",
    group: "energy",
    mdi: "mdi:solar-panel-large",
    aliases: ["mdi:solar-panel-large", "mdi:home-lightning-bolt", "mdi:home-lightning-bolt-outline"],
    draw: () => svg`
      ${PV_DEFS}
      ${sunRays(41, 6.5, 3)}
      <rect x="7" y="29" width="30" height="15" rx="1.5" fill="url(#s)" />
      <rect x="11" y="33" width="7" height="6" rx="1" style="fill: var(--_dark)" />
      <rect class="shade-lit" x="11" y="33" width="7" height="6" rx="1" style="fill: var(--_heat)" opacity="0.55" />
      <rect x="24" y="33" width="7" height="11" rx="1" style="fill: var(--_metal-dark)" />
      <path d="M12 12 H44 L39.5 30 H3 Z" style="fill: var(--_metal-dark)" />
      <path d="M3 30 H39.5" style="stroke: var(--_metal-light)" stroke-width="1.2" stroke-linecap="round" />
      ${[0, 1, 2].flatMap((c) => [0, 1].map((r) => {
        const q = (u: number, v: number): [number, number] => [13 + 30 * u - 9 * v, 13.5 + 15 * v];
        const u0 = c / 3 + 0.012, u1 = (c + 1) / 3 - 0.012, v0 = r / 2 + 0.03, v1 = (r + 1) / 2 - 0.03;
        return pvPanel(q(u0, v0), q(u1, v0), q(u1, v1), q(u0, v1), 3, 0.45, false);
      }))}
    `,
  },
  {
    // Stožár vysokého napětí (síť v kartě Energie, komentář 280): příhradová konstrukce se dvěma rameny
    // a izolátory. Kov podle tokenů ikon – čitelný na tmavém i světlém stylu; zapnutý = odběr/dodávka
    // ze sítě (izolátory svítí v barvě stavu, blesk bliká).
    id: "power-pylon",
    group: "energy",
    mdi: "mdi:transmission-tower",
    aliases: ["mdi:transmission-tower", "mdi:transmission-tower-export", "mdi:transmission-tower-import", "mdi:transmission-tower-off"],
    draw: () => svg`
      <path d="M3 17 Q14 20 9 16 M45 17 Q34 20 39 16 M5 26 Q16 29 12 25 M43 26 Q32 29 36 25" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.9" opacity="0.7" />
      <path d="M18.9 12 H29.1 M17.3 21 H30.7 M15.7 30 H32.3 M14.3 38 H33.7 M18.9 12 L30.7 21 M29.1 12 L17.3 21 M17.3 21 L32.3 30 M30.7 21 L15.7 30 M15.7 30 L33.7 38 M32.3 30 L14.3 38 M14.3 38 L35.0 45 M33.7 38 L13.0 45" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.3" stroke-linecap="round" />
      <path d="M13 45 L20 6 L24 2 L28 6 L35 45 M20 6 H28 M6 12 H42 M6 12 L18.9 8.5 M42 12 L29.1 8.5 M9.5 21 H38.5 M9.5 21 L17.3 17.5 M38.5 21 L30.7 17.5" fill="none" style="stroke: var(--_dark)" stroke-width="3.8" stroke-linejoin="round" stroke-linecap="round" opacity="0.55" />
      <path d="M13 45 L20 6 L24 2 L28 6 L35 45 M20 6 H28" fill="none" style="stroke: var(--_metal-light)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" />
      <path d="M6 12 H42 M6 12 L18.9 8.5 M42 12 L29.1 8.5 M9.5 21 H38.5 M9.5 21 L17.3 17.5 M38.5 21 L30.7 17.5" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" />
      <path d="M8 12 V16 M40 12 V16 M11.5 21 V25 M36.5 21 V25" style="stroke: var(--_metal-light)" stroke-width="1.2" />
      ${[[8, 16], [40, 16], [11.5, 25], [36.5, 25]].map(([x, y]) => svg`<circle class="shade-lit" cx="${x}" cy="${y}" r="1.7" style="fill: var(--_power)" />`)}
      <path class="pulse" d="M25.5 27 L22.5 33 H25 L23.5 38.5 L28 31.5 H25.5 L27 27 Z" style="fill: var(--_power)" />
    `,
  },
  {
    // Elektroměr: skříňka s displejem kWh; zapnutý = spotřeba (kontrolka bliká).
    id: "energy-meter",
    group: "energy",
    mdi: "mdi:meter-electric",
    aliases: ["mdi:meter-electric", "mdi:meter-electric-outline", "mdi:flash", "mdi:lightning-bolt", "mdi:power-plug-battery"],
    draw: () => svg`
      <rect x="10" y="4" width="28" height="40" rx="4" fill="url(#s)" />
      <rect x="14" y="9" width="20" height="10" rx="1.5" style="fill: var(--_dark)" />
      <text x="24" y="16.6" text-anchor="middle" style="fill: var(--_cold); font: 700 6.5px var(--vi-font-mono, monospace)">0428</text>
      <text x="24" y="26" text-anchor="middle" style="fill: var(--_metal-dark); font: 700 5px var(--vi-font-body, sans-serif)">kWh</text>
      <circle class="pulse" cx="18" cy="33" r="1.6" style="fill: var(--_power)" />
      <path d="M27 30 L24.5 34.5 H27 L25.5 38 L30 32.5 H27.5 Z" style="fill: var(--_power)" />
    `,
  },
  {
    // Střídač FVE (hybridní): plochá skříň na zdi s displejem, kontrolkou a chladičem; zapnutý = přeměňuje
    // (kontrolka a vlna AC na displeji svítí v barvě stavu). Karta Energie, 27. 11. 2026.
    id: "inverter",
    group: "energy",
    mdi: "mdi:solar-power-variant",
    aliases: ["mdi:solar-power-variant", "mdi:solar-power-variant-outline", "mdi:current-ac", "mdi:sine-wave", "mdi:power-plug-battery-outline"],
    draw: () => svg`
      <rect x="7" y="5" width="34" height="38" rx="4" fill="url(#s)" />
      <rect x="7" y="37" width="34" height="6" rx="2" style="fill: var(--_metal-dark)" opacity="0.55" />
      ${[11, 15, 19, 23, 27, 31, 35].map((x) => svg`<rect x="${x}" y="38.5" width="2" height="3" rx="0.8" style="fill: var(--_dark)" opacity="0.5" />`)}
      <rect x="12" y="10" width="24" height="13" rx="2" style="fill: var(--_dark)" />
      <path d="M14.5 16.5 Q17.5 12 20.5 16.5 T26.5 16.5 T32.5 16.5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.4" stroke-linecap="round" />
      <path class="shade-lit" d="M14.5 16.5 Q17.5 12 20.5 16.5 T26.5 16.5 T32.5 16.5" fill="none" style="stroke: var(--_power)" stroke-width="1.6" stroke-linecap="round" />
      <path d="M13 30 H19 M16 27 V33" style="stroke: var(--_ink)" stroke-width="1.3" stroke-linecap="round" />
      <path d="M28 30 H34" style="stroke: var(--_ink)" stroke-width="1.3" stroke-linecap="round" />
      <circle cx="24" cy="30" r="1.4" style="fill: var(--_metal-dark)" />
      <circle class="pulse" cx="24" cy="30" r="1.4" style="fill: var(--_power)" />
    `,
  },
  {
    // Auto zepředu (karta Auto, 8. 12. 2026): zapnuté (nabíjí, klimatizace) svítí světla. Kola sahají pod karoserii.
    id: "car",
    group: "other",
    mdi: "mdi:car",
    aliases: ["mdi:car", "mdi:car-outline", "mdi:car-side", "mdi:car-hatchback", "mdi:car-estate", "mdi:car-sports"],
    draw: () => svg`
      <rect x="9" y="31" width="8" height="10" rx="2.5" style="fill: var(--_dark)" />
      <rect x="31" y="31" width="8" height="10" rx="2.5" style="fill: var(--_dark)" />
      <rect x="3" y="18" width="12" height="7" rx="2.5" fill="url(#m)" />
      <rect x="33" y="18" width="12" height="7" rx="2.5" fill="url(#m)" />
      <path d="M10 22 L14 10.5 Q15 8 18 8 H30 Q33 8 34 10.5 L38 22 Z" fill="url(#s)" />
      <path d="M13.5 20 L16.5 12 Q17 11 18.5 11 H29.5 Q31 11 31.5 12 L34.5 20 Z" style="fill: var(--_dark)" />
      <rect x="6" y="19" width="36" height="17" rx="6" fill="url(#s)" />
      <rect x="9" y="24" width="8" height="4.5" rx="2.2" style="fill: var(--_metal-dark)" />
      <rect x="31" y="24" width="8" height="4.5" rx="2.2" style="fill: var(--_metal-dark)" />
      <rect class="shade-lit" x="9" y="24" width="8" height="4.5" rx="2.2" style="fill: var(--_on)" />
      <rect class="shade-lit" x="31" y="24" width="8" height="4.5" rx="2.2" style="fill: var(--_on)" />
      <rect x="19" y="29" width="10" height="3.5" rx="1.5" style="fill: var(--_dark)" />
    `,
  },
  {
    // Nabíječka elektroauta (wallbox) s kabelem a koncovkou; zapnutá nabíjí.
    id: "ev-charger",
    group: "energy",
    mdi: "mdi:ev-station",
    aliases: ["mdi:ev-station", "mdi:ev-plug-type2", "mdi:car-electric", "mdi:car-electric-outline", "mdi:battery-charging-wireless"],
    draw: () => svg`
      <rect x="8" y="4" width="22" height="30" rx="6" fill="url(#s)" />
      <circle cx="19" cy="15" r="5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.4" />
      <circle class="shade-lit" cx="19" cy="15" r="5" fill="none" style="stroke: var(--_on)" stroke-width="1.8" />
      <path class="pulse" d="M20 11.5 L17 16 H19.5 L18 19 L21.5 14.5 H19 Z" style="fill: var(--_on)" />
      <path d="M19 34 V39 Q19 44 26 44 H34 Q40 44 40 38 V32" fill="none" style="stroke: var(--_dark)" stroke-width="2.4" stroke-linecap="round" />
      <rect x="35.5" y="22" width="9" height="11" rx="3" fill="url(#s)" />
      <rect x="37" y="19" width="6" height="4" rx="1.5" fill="url(#m)" />
    `,
  },
  {
    id: "router",
    group: "energy",
    mdi: "mdi:router-wireless",
    aliases: ["mdi:router-wireless", "mdi:router", "mdi:access-point", "mdi:access-point-network"],
    draw: () => svg`
      ${wifi(24, 14)}
      <rect x="9" y="17" width="2" height="12" rx="1" fill="url(#m)" />
      <rect x="37" y="17" width="2" height="12" rx="1" fill="url(#m)" />
      <rect x="5" y="27" width="38" height="11" rx="3.5" fill="url(#s)" />
      ${[12, 16, 20, 24].map((x, i) => svg`<circle class="${i % 2 ? "pulse d2" : "pulse"}" cx="${x}" cy="32.5" r="0.9" style="fill: var(--_on)" />`)}
      <rect x="9" y="38" width="5" height="2" rx="1" style="fill: var(--_dark)" />
      <rect x="34" y="38" width="5" height="2" rx="1" style="fill: var(--_dark)" />
    `,
  },
  {
    // Počítač: monitor a skříň; zapnutý svítí obrazovka a kontrolka.
    id: "computer",
    group: "energy",
    mdi: "mdi:desktop-tower-monitor",
    aliases: ["mdi:desktop-tower-monitor", "mdi:desktop-classic", "mdi:monitor", "mdi:desktop-tower", "mdi:laptop", "mdi:microsoft-windows", "mdi:apple"],
    draw: () => svg`
      <defs>
        <linearGradient id="pc" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style="stop-color: var(--vi-color-accent-1, #35c6ff)" />
          <stop offset="1" style="stop-color: var(--_on)" />
        </linearGradient>
      </defs>
      <path d="M14 36 L16 31 V28 H19 V31 L21 36 Z" fill="url(#m)" />
      <rect x="2" y="8" width="31" height="21" rx="2" style="fill: var(--_dark)" />
      <rect x="4" y="10" width="27" height="17" rx="1" style="fill: var(--_metal-dark)" opacity="0.5" />
      <rect class="shade-lit" x="4" y="10" width="27" height="17" rx="1" fill="url(#pc)" />
      <rect x="11" y="35.5" width="13" height="2" rx="1" fill="url(#m)" />
      <rect x="36" y="10" width="10" height="28" rx="2" fill="url(#s)" />
      <rect x="38" y="14" width="6" height="1.2" rx="0.6" style="fill: var(--_metal-dark)" opacity="0.6" />
      ${led(41, 33)}
    `,
  },
  {
    id: "printer",
    group: "energy",
    mdi: "mdi:printer",
    aliases: ["mdi:printer", "mdi:printer-outline", "mdi:printer-wireless", "mdi:printer-alert"],
    draw: () => svg`
      <rect x="14" y="5" width="20" height="13" rx="1" fill="url(#g)" />
      <rect x="6" y="16" width="36" height="17" rx="4" fill="url(#s)" />
      <rect x="11" y="27" width="26" height="2.4" rx="1.2" style="fill: var(--_dark)" />
      <g class="pulse"><rect x="14" y="30" width="20" height="12" rx="1" fill="url(#g)" /></g>
      ${led(36, 21)}
    `,
  },
  {
    // 3D tiskárna: rám, tisková hlava se pohybuje, na podložce výtisk, nahoře cívka.
    id: "printer-3d",
    group: "energy",
    mdi: "mdi:printer-3d",
    aliases: ["mdi:printer-3d", "mdi:printer-3d-nozzle", "mdi:printer-3d-nozzle-outline"],
    draw: () => svg`
      <rect x="7" y="9" width="34" height="35" rx="2" fill="none" style="stroke: var(--_metal-light)" stroke-width="2" />
      <rect x="9" y="18" width="30" height="1.6" rx="0.8" fill="url(#m)" />
      <g class="move"><rect x="18" y="16" width="7" height="6" rx="1.2" style="fill: var(--_dark)" />
        <path d="M20.5 22 H22.5 L21.5 24 Z" style="fill: var(--_heat)" /></g>
      <path d="M17 34 H31 L29 28 H19 Z" style="fill: var(--_on)" opacity="0.75" />
      <rect x="11" y="34" width="26" height="2" rx="1" fill="url(#m)" />
    `,
  },
  {
    id: "nas",
    group: "energy",
    mdi: "mdi:nas",
    aliases: ["mdi:nas", "mdi:server", "mdi:server-network", "mdi:harddisk", "mdi:database"],
    draw: () => svg`
      <rect x="11" y="5" width="26" height="38" rx="3" style="fill: var(--_dark)" />
      ${[9, 17, 25, 33].map(
        (y, i) => svg`<rect x="14" y="${y}" width="20" height="6" rx="1" style="fill: var(--_metal-dark)" />
          <circle class="pulse ${i % 2 ? "d2" : ""}" cx="30.5" cy="${y + 3}" r="0.9" style="fill: var(--_on)" />`,
      )}
    `,
  },

  // ---------- síť UniFi (Ubiquiti), podle tvarů výrobků ----------
  {
    // UniFi U7 Pro: plochý bílý disk na stropě s logem a světelným kroužkem; vysílá Wi-Fi.
    id: "unifi-ap",
    group: "energy",
    brand: UBNT,
    model: "UniFi U7 Pro",
    mdi: "mdi:access-point",
    draw: () => svg`
      <rect x="2" y="9" width="44" height="1.4" style="fill: var(--_metal-dark)" opacity="0.5" />
      <path d="M6 10.4 H42 V14 Q42 19 24 19 Q6 19 6 14 Z" style="fill: var(--_metal-dark)" opacity="0.55" />
      <ellipse cx="24" cy="14" rx="18" ry="5.2" fill="url(#s)" />
      <ellipse cx="24" cy="14" rx="4.2" ry="1.4" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.8" />
      <ellipse class="shade-lit" cx="24" cy="14" rx="4.2" ry="1.4" fill="none" style="stroke: var(--_cold)" stroke-width="1" />
      <path class="pulse" d="M17 26 Q24 30 31 26" fill="none" style="stroke: var(--_cold)" stroke-width="1.6" stroke-linecap="round" />
      <path class="pulse d2" d="M11 31 Q24 38 37 31" fill="none" style="stroke: var(--_cold)" stroke-width="1.6" stroke-linecap="round" />
      <path class="pulse" d="M6 36 Q24 46 42 36" fill="none" style="stroke: var(--_cold)" stroke-width="1.6" stroke-linecap="round" />
    `,
  },
  {
    // UniFi U7 Pro zespodu (podle fotky uživatele): velký bílý kruh, uprostřed menší kruh s logem U
    // a modrým světelným kroužkem, který zapnutý září.
    id: "unifi-ap-round",
    group: "energy",
    brand: UBNT,
    mdi: "mdi:access-point",
    draw: () => svg`
      <circle cx="24" cy="24" r="21" fill="url(#s)" />
      <circle cx="24" cy="24" r="21" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.5" />
      <g opacity="0.55"><circle class="halo" cx="24" cy="24" r="10.5" style="fill: var(--_cold)" /></g>
      <circle cx="24" cy="24" r="8" fill="url(#g)" />
      <circle cx="24" cy="24" r="8" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1" opacity="0.6" />
      <circle class="shade-lit" cx="24" cy="24" r="8.4" fill="none" style="stroke: var(--_cold)" stroke-width="1.5" />
      <path d="M22 21.8 V24.6 Q22 26.4 23.8 26.4 Q25.6 26.4 25.6 24.6 V21.8" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.9" stroke-linecap="round" />
      <circle cx="26.6" cy="21.4" r="0.4" style="fill: var(--_metal-dark)" />
    `,
  },
  {
    // UniFi U6 Mesh: vysoké bílé „tablet“ tělo na stojánku, nahoře kontrolka; vysílá Wi-Fi.
    id: "unifi-ap-mesh",
    group: "energy",
    brand: UBNT,
    model: "UniFi U6 Mesh",
    mdi: "mdi:access-point",
    draw: () => svg`
      ${wifi(24, 12)}
      <ellipse cx="24" cy="44" rx="7" ry="1.8" fill="url(#m)" />
      <rect x="18.5" y="14" width="11" height="29" rx="5.5" fill="url(#s)" />
      <rect x="18.5" y="14" width="11" height="29" rx="5.5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.6" />
      <circle cx="24" cy="18.5" r="1" style="fill: var(--_metal-dark)" />
      <circle class="bulb" cx="24" cy="18.5" r="1" style="fill: var(--_cold)" />
    `,
  },
  {
    // UniFi Switch Pro 24: rackový přepínač (1U) s 24 porty ve dvou řadách a kontrolkami.
    id: "unifi-switch",
    group: "energy",
    brand: UBNT,
    model: "UniFi Switch Pro 24",
    mdi: "mdi:switch",
    aliases: ["mdi:switch"],
    draw: () => svg`
      <rect x="1" y="16" width="3" height="16" rx="0.8" fill="url(#m)" />
      <rect x="44" y="16" width="3" height="16" rx="0.8" fill="url(#m)" />
      <rect x="3" y="15" width="42" height="18" rx="1.5" fill="url(#s)" />
      <circle cx="7.5" cy="24" r="1.2" style="fill: var(--_metal-dark)" />
      <circle class="bulb" cx="7.5" cy="24" r="1.2" style="fill: var(--_cold)" />
      ${[0, 1].map((r) =>
        Array.from({ length: 12 }, (_, c) => c).map(
          (c) => svg`<rect x="${11 + c * 2.8 + Math.floor(c / 6) * 1}" y="${18 + r * 7}" width="2.3" height="4.4" rx="0.4" style="fill: var(--_dark)" />
            <rect class="pulse ${(c + r) % 3 ? "d2" : ""}" x="${11.6 + c * 2.8 + Math.floor(c / 6) * 1}" y="${r ? 29.6 : 16.6}" width="1.1" height="0.8" style="fill: var(--_cold)" />`,
        ),
      )}
    `,
  },
  {
    // UniFi Switch Lite 8 PoE: malý stolní přepínač s osmi porty.
    id: "unifi-switch-lite",
    group: "energy",
    brand: UBNT,
    model: "UniFi Switch Lite 8 PoE",
    mdi: "mdi:switch",
    draw: () => svg`
      <rect x="6" y="17" width="36" height="14" rx="3" fill="url(#s)" />
      <rect x="6" y="17" width="36" height="14" rx="3" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.6" />
      ${Array.from({ length: 8 }, (_, c) => c).map(
        (c) => svg`<rect x="${14 + c * 3.4}" y="21.5" width="2.8" height="5" rx="0.5" style="fill: var(--_dark)" />
          <rect class="pulse ${c % 2 ? "d2" : ""}" x="${14.6 + c * 3.4}" y="19.6" width="1.6" height="0.9" style="fill: var(--_cold)" />`,
      )}
      ${led(10, 24)}
      <rect x="9" y="31" width="5" height="1.6" rx="0.8" style="fill: var(--_dark)" />
      <rect x="34" y="31" width="5" height="1.6" rx="0.8" style="fill: var(--_dark)" />
    `,
  },
  {
    // UniFi Dream Machine Pro Max: rackový 1U router s dotykovým displejem vlevo, porty a SFP+.
    id: "unifi-udm-pro-max",
    group: "energy",
    brand: UBNT,
    model: "UniFi Dream Machine Pro Max",
    mdi: "mdi:router-network",
    aliases: ["mdi:router-network"],
    // Podle fotky uživatele: tenká 1U skříň, vlevo malý displej, dvě šachty na disky, 8 portů ve
    // dvou řadách, jeden port a dva SFP+ vpravo; zapnutý svítí displej a blikají porty.
    draw: () => svg`
      <rect x="1.5" y="18" width="45" height="12" rx="1" fill="url(#s)" />
      <rect x="1.5" y="18" width="45" height="12" rx="1" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.5" opacity="0.7" />
      <rect x="3.5" y="20" width="5" height="5" rx="0.6" style="fill: var(--_dark)" />
      <rect class="shade-lit" x="4.1" y="20.6" width="3.8" height="3.8" rx="0.4" style="fill: var(--_cold)" opacity="0.9" />
      <rect x="3.5" y="26.5" width="5" height="0.8" rx="0.4" style="fill: var(--_metal-dark)" opacity="0.6" />
      ${[10.5, 21].map(
        (x) => svg`<rect x="${x}" y="20" width="10" height="8" rx="0.6" fill="url(#g)" />
          <rect x="${x}" y="20" width="10" height="8" rx="0.6" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.5" />
          <rect x="${x + 0.8}" y="20.8" width="0.8" height="0.8" style="fill: var(--_metal-dark)" />`,
      )}
      ${[0, 1].map((r) =>
        Array.from({ length: 4 }, (_, c) => c).map(
          (c) => svg`<rect x="${32.5 + c * 2.1}" y="${20.2 + r * 4}" width="1.8" height="3.2" rx="0.3" style="fill: var(--_dark)" />
            <rect class="pulse ${(c + r) % 2 ? "d2" : ""}" x="${32.8 + c * 2.1}" y="${20.4 + r * 4}" width="0.5" height="0.5" style="fill: var(--_cold)" />`,
        ),
      )}
      <rect x="41.6" y="24.2" width="1.8" height="3.2" rx="0.3" style="fill: var(--_dark)" />
      <rect x="44" y="20.2" width="1.9" height="1.7" rx="0.3" style="fill: var(--_metal-dark)" />
      <rect x="44" y="22.5" width="1.9" height="1.7" rx="0.3" style="fill: var(--_metal-dark)" />
    `,
  },
  {
    // UniFi Cloud Gateway Ultra: malá bílá krabička s displejem na čele.
    id: "unifi-ucg-ultra",
    group: "energy",
    brand: UBNT,
    model: "UniFi Cloud Gateway Ultra",
    mdi: "mdi:router-network",
    draw: () => svg`
      <rect x="9" y="13" width="30" height="22" rx="4" fill="url(#s)" />
      <rect x="9" y="13" width="30" height="22" rx="4" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.6" />
      <rect x="13" y="17" width="12" height="7" rx="1" style="fill: var(--_dark)" />
      <rect class="shade-lit" x="14" y="18" width="10" height="5" rx="0.6" style="fill: var(--_cold)" opacity="0.85" />
      <path d="M28 21 H35 M28 24 H33" style="stroke: var(--_metal-dark)" stroke-width="0.8" stroke-linecap="round" opacity="0.6" />
      <rect x="12" y="35" width="5" height="1.6" rx="0.8" style="fill: var(--_dark)" />
      <rect x="31" y="35" width="5" height="1.6" rx="0.8" style="fill: var(--_dark)" />
    `,
  },
  {
    // UniFi Dream Router: bílá zaoblená věž s displejem nahoře; vysílá Wi-Fi.
    id: "unifi-udr",
    group: "energy",
    brand: UBNT,
    model: "UniFi Dream Router",
    mdi: "mdi:router-wireless",
    draw: () => svg`
      <path class="pulse" d="M8 14 Q5 22 8 30 M40 14 Q43 22 40 30" fill="none" style="stroke: var(--_cold)" stroke-width="1.5" stroke-linecap="round" />
      <rect x="13" y="5" width="22" height="38" rx="9" fill="url(#s)" />
      <rect x="13" y="5" width="22" height="38" rx="9" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.6" />
      <rect x="17" y="12" width="14" height="9" rx="1.5" style="fill: var(--_dark)" />
      <rect class="shade-lit" x="18" y="13" width="12" height="7" rx="1" style="fill: var(--_cold)" opacity="0.85" />
      <rect x="18" y="41" width="12" height="2" rx="1" style="fill: var(--_metal-dark)" opacity="0.6" />
    `,
  },

  // ---------- příslušenství Philips Hue (tvary výrobků) ----------
  {
    // Hue Dimmer switch v2 (podle fotky uživatele): bílá destička, na ní ovladač se třemi tlačítky
    // oddělenými linkami: vypínač, jas (dvě sluníčka) a tlačítko „hue“; dole nápis PHILIPS.
    id: "hue-dimmer",
    group: "hue",
    brand: HUE,
    model: "Dimmer switch",
    mdi: "mdi:remote",
    aliases: ["hue:dimmer-switch", "hue:dimmer-switch-v2", "phu:hue-dimmer-switch"],
    // Styl jako ostatní ikony: bez tmavých obrysů, tvar dělá stín a přechod; tlačítka oddělují
    // jemné drážky (tmavá a světlá linka), symboly jsou tlumené.
    draw: () => svg`
      <rect x="11.6" y="2.8" width="26" height="44" rx="3" style="fill: var(--_metal-dark)" opacity="0.5" />
      <rect x="11" y="2" width="26" height="44" rx="3" fill="url(#s)" />
      <rect x="16.6" y="7.8" width="16" height="32" rx="4.5" style="fill: var(--_metal-dark)" opacity="0.7" />
      <rect x="16" y="7" width="16" height="32" rx="4.5" fill="url(#g)" />
      ${groove("M16.4 17.5 H31.6 M16.4 30 H31.6")}
      <g opacity="0.55">
        <path d="M22.2 10.8 A2.7 2.7 0 1 0 25.8 10.8 M24 9.4 V12.4" fill="none" style="stroke: var(--_ink)" stroke-width="0.7" stroke-linecap="round" />
        ${[
          [24, 21.5, 1.1, 2.2],
          [24, 26.3, 0.7, 1.5],
        ].map(
          ([x, y, r, ray]) => svg`<circle cx="${x}" cy="${y}" r="${r}" fill="none" style="stroke: var(--_ink)" stroke-width="0.5" />
            ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => svg`<path d="M${x} ${y - r - 0.4} V${y - ray}" style="stroke: var(--_ink)" stroke-width="0.45" stroke-linecap="round" transform="rotate(${a} ${x} ${y})" />`)}`,
        )}
        <text x="24" y="36.4" text-anchor="middle" style="fill: var(--_ink); font: 400 4.6px var(--vi-font-body, sans-serif)">hue</text>
        <text x="24" y="43.6" text-anchor="middle" style="fill: var(--_ink); font: 700 2.2px var(--vi-font-body, sans-serif); letter-spacing: 0.2px">PHILIPS</text>
      </g>
      <rect class="bulb" x="22.5" y="15.4" width="3" height="0.7" rx="0.35" style="fill: var(--_on)" />
    `,
  },
  {
    // Hue Tap dial switch (podle fotky uživatele): čtvercová destička, otočný kruh se silným okrajem
    // a čtyři tlačítka oddělená křížem (stejné linky jako u Dimmer switch), tečky 1–4.
    id: "hue-tap-dial",
    group: "hue",
    brand: HUE,
    model: "Tap dial switch",
    mdi: "mdi:remote",
    aliases: ["hue:tap-dial", "hue:tap-dial-switch", "phu:hue-tap-dial"],
    draw: () => svg`
      <rect x="3.6" y="3.8" width="42" height="42" rx="3" style="fill: var(--_metal-dark)" opacity="0.5" />
      <rect x="3" y="3" width="42" height="42" rx="3" fill="url(#s)" />
      <circle cx="24.6" cy="24.8" r="17" style="fill: var(--_metal-dark)" opacity="0.6" />
      <circle cx="24" cy="24" r="17" fill="url(#m)" />
      <circle class="shade-lit" cx="24" cy="24" r="16" fill="none" style="stroke: var(--_on)" stroke-width="1" />
      <circle cx="24" cy="24" r="14" fill="url(#g)" />
      ${groove("M24 10.4 V37.6 M10.4 24 H37.6")}
      <g opacity="0.55">
        ${[
          [18.5, 18.5, [[0, 0]]],
          [29.5, 18.5, [[-0.8, 0.8], [0.8, -0.8]]],
          [18.5, 29.5, [[-0.9, 0.8], [0.9, 0.8], [0, -0.8]]],
          [29.5, 29.5, [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]],
        ].map(([x, y, dots]) => (dots as number[][]).map(([dx, dy]) => svg`<circle cx="${(x as number) + dx}" cy="${(y as number) + dy}" r="0.55" style="fill: var(--_ink)" />`))}
      </g>
    `,
  },
  {
    // Hue Motion sensor (vnitřní): malý zaoblený čtverec s kopulí čidla a čidlem světla.
    id: "hue-motion",
    group: "hue",
    brand: HUE,
    model: "Motion sensor",
    mdi: "mdi:motion-sensor",
    aliases: ["hue:motion-sensor", "phu:hue-motion-sensor"],
    draw: () => svg`
      ${sideWaves(24, 24, 15, 20, 5)}
      <rect x="11" y="11" width="26" height="26" rx="8" fill="url(#s)" />
      <circle cx="24" cy="22" r="6.5" fill="url(#g)" />
      <circle cx="24" cy="22" r="6.5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.5" opacity="0.6" />
      <circle cx="31" cy="32" r="1.2" style="fill: var(--_metal-dark)" opacity="0.6" />
      ${led(24, 32, 0.9)}
    `,
  },
  {
    // Hue Outdoor motion sensor: hranatý senzor s kopulí na kloubovém držáku.
    id: "hue-motion-outdoor",
    group: "hue",
    brand: HUE,
    model: "Outdoor motion sensor",
    mdi: "mdi:motion-sensor",
    aliases: ["hue:outdoor-motion-sensor", "phu:hue-outdoor-motion"],
    draw: () => svg`
      ${sideWaves(24, 19, 14, 19, 5)}
      <rect x="19" y="40" width="10" height="5" rx="1.5" fill="url(#m)" />
      <rect x="22.8" y="32" width="2.4" height="9" fill="url(#m)" />
      <circle cx="24" cy="32" r="2.2" fill="url(#m)" />
      <rect x="13" y="6" width="22" height="25" rx="4" fill="url(#s)" />
      <circle cx="24" cy="21" r="6" fill="url(#g)" />
      <path d="M18 21 H30" style="stroke: var(--_metal-dark)" stroke-width="0.4" opacity="0.5" />
      ${led(24, 10, 0.9)}
    `,
  },
  {
    // Hue Bridge (v2): zaoblený čtverec s kulatým tlačítkem uprostřed a třemi kontrolkami.
    id: "hue-bridge",
    group: "hue",
    brand: HUE,
    model: "Bridge",
    mdi: "mdi:router-wireless",
    aliases: ["hue:bridge", "hue:bridge-v1", "hue:bridge-v2", "phu:hue-bridge"],
    draw: () => svg`
      <rect x="7" y="7" width="34" height="34" rx="9" fill="url(#s)" />
      <rect x="7" y="7" width="34" height="34" rx="9" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.6" />
      <circle cx="24" cy="26" r="7" fill="url(#g)" />
      <circle cx="24" cy="26" r="7" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.6" />
      ${[18, 24, 30].map((x) => led(x, 14, 0.9))}
    `,
  },
];
