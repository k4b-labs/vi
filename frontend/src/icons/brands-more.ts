// Další značky (podle uživatele: od každé něco, ne celé katalogy): světla LIFX, Govee, Yeelight,
// Xiaomi; spotřebiče Roborock, Xiaomi, Dyson; média Sonos, Google, Amazon, Apple; klima tado°,
// Netatmo, Google Nest; senzory a energie Xiaomi, Shelly, Sonoff, Eve; zabezpečení Ring, Nuki;
// nabíječka Wallbox. Vlastní kresby podle typického tvaru výrobku, žádné cizí kresby ani loga.
// Přechody m, s, g, k, b, h jsou v catalog.ts.
import { svg, type SVGTemplateResult } from "lit";
import type { IconDef } from "./catalog";
import { airUp, gradient, led, shadow, text, waves } from "./brand-helpers";

/** Segmentovaná svítící lišta (přechod v souřadnicích ikony, aby fungoval i na rovné lince) po dráze bodů (LIFX Beam, Govee Glide): spojky tmavé, lišty svítí. */
function bars(pts: [number, number][], id: string): SVGTemplateResult {
  const segs = pts.slice(1).map((p, i) => [pts[i], p] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
  return svg`
    <defs>
      <linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="48" y2="48">
        <stop offset="0" style="stop-color: var(--vi-color-accent-1, #35c6ff)" />
        <stop offset="0.5" style="stop-color: var(--_on)" />
        <stop offset="1" style="stop-color: var(--vi-color-accent-3, #ffb43a)" />
      </linearGradient>
    </defs>
    <path class="halo" d="${d}" fill="none" style="stroke: url(#${id})" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.22" />
    ${segs.map(([a, b]) => {
      const sd = `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`;
      return svg`<path d="${sd}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="3" stroke-linecap="round" />
        <path class="shade-lit" d="${sd}" fill="none" style="stroke: url(#${id})" stroke-width="3" stroke-linecap="round" />`;
    })}
    ${pts.map(([x, y]) => svg`<circle cx="${x}" cy="${y}" r="2" style="fill: var(--_dark)" />`)}`;
}

const def = (id: string, brand: string, model: string, mdi: string, draw: () => SVGTemplateResult): IconDef => ({
  id,
  group: "brands",
  brand,
  model,
  mdi,
  draw,
});

export const BRANDS_MORE: IconDef[] = [
  // ---------- světla ----------
  // LIFX Beam: rovné svítící lišty spojené rohovým dílem do tvaru L.
  def("lifx-beam", "LIFX", "Beam", "mdi:led-strip", () => bars([[4, 12], [16, 12], [28, 12], [40, 12], [40, 26], [40, 40]], "lb")),
  // LIFX Ceiling: kulaté stropní světlo, střed svítí dolů a vnější prstenec zvlášť barevně.
  def("lifx-ceiling", "LIFX", "Ceiling", "mdi:ceiling-light", () => svg`
    <path class="beam" d="M10 18 H38 L46 47 H2 Z" fill="url(#b)" />
    <path d="M5 13 A19 6.5 0 0 1 43 13 V16 A19 6.5 0 0 1 5 16 Z" fill="url(#s)" />
    <ellipse cx="24" cy="16" rx="19" ry="6.5" fill="url(#g)" />
    <ellipse class="shade-lit" cx="24" cy="16" rx="18.5" ry="6.2" fill="none" style="stroke: var(--vi-color-accent-1, #35c6ff)" stroke-width="2.2" />
    <ellipse cx="24" cy="16" rx="14" ry="4.6" fill="url(#g)" />
    <ellipse class="shade-lit" cx="24" cy="16" rx="14" ry="4.6" fill="url(#k)" />`),
  // Govee Glide: lišty na zdi spojené do klikatého tvaru.
  def("govee-glide", "Govee", "Glide wall light", "mdi:led-strip", () => bars([[4, 36], [14, 18], [24, 36], [34, 18], [44, 36]], "gg")),
  // Govee Floor Lamp: tenká svítící tyč v rohu na kulaté podstavě, přechod barev.
  def("govee-floor-lamp", "Govee", "Floor lamp", "mdi:floor-lamp", () => svg`
    ${gradient("gf", true)}
    <ellipse class="halo" cx="24" cy="22" rx="14" ry="24" fill="url(#h)" />
    <ellipse cx="24" cy="43" rx="8" ry="2.2" style="fill: var(--_dark)" />
    <rect x="22" y="3" width="4" height="40" rx="2" style="fill: var(--_dark)" />
    <rect class="shade-lit" x="22.5" y="4" width="3" height="36" rx="1.5" fill="url(#gf)" />`),
  // Yeelight monitor light bar (zboku): lišta na horní hraně monitoru svítí dolů na stůl.
  def("yeelight-screen-bar", "Yeelight", "Monitor light bar", "mdi:monitor", () => svg`
    <path class="beam" d="M14 9 H30 L36 44 H2 Z" fill="url(#b)" />
    <rect x="0" y="44" width="48" height="1.6" rx="0.8" style="fill: var(--_metal-dark)" opacity="0.6" />
    <rect x="31" y="8" width="4" height="26" rx="1" style="fill: var(--_dark)" />
    <path d="M33 34 L36 44 H40 L37 34 Z" fill="url(#m)" />
    <rect x="12" y="5" width="25" height="4" rx="2" style="fill: var(--_dark)" />
    <rect class="bulb" x="14" y="8.6" width="16" height="0.9" rx="0.45" style="fill: var(--vi-color-light, #fff)" />`),
  // Xiaomi Mi Desk Lamp: kulatá podstava, svislá tyč a vodorovná plochá hlava svítící dolů.
  def("xiaomi-desk-lamp", "Xiaomi", "Mi LED Desk Lamp", "mdi:desk-lamp", () => svg`
    <path class="beam" d="M8 9 H30 L36 44 H2 Z" fill="url(#b)" />
    <ellipse cx="33" cy="43" rx="8" ry="2" fill="url(#s)" />
    <rect x="32" y="7" width="2.2" height="36" fill="url(#m)" />
    <rect x="6" y="5" width="30" height="4" rx="2" fill="url(#s)" />
    <rect class="bulb" x="8" y="8.6" width="22" height="0.9" rx="0.45" style="fill: var(--vi-color-light, #fff)" />`),

  // ---------- spotřebiče ----------
  // Roborock (S8): kulatý robot s věžičkou lidaru a vysoká bílá stanice.
  def("roborock-vacuum", "Roborock", "Robot vacuum with dock", "mdi:robot-vacuum", () => svg`
    ${shadow(svg`<rect x="29" y="6" width="15" height="37" rx="4" />`)}
    <rect x="29" y="6" width="15" height="37" rx="4" fill="url(#s)" />
    <rect x="31.5" y="10" width="10" height="12" rx="2" style="fill: var(--_metal-dark)" opacity="0.5" />
    ${led(36.5, 26)}
    <ellipse cx="17" cy="40" rx="15" ry="4.5" style="fill: var(--_metal-dark)" />
    <ellipse cx="17" cy="37" rx="15" ry="4.5" fill="url(#s)" />
    <rect x="2" y="37" width="30" height="3" fill="url(#s)" />
    <ellipse cx="17" cy="34.2" rx="4" ry="1.4" style="fill: var(--_metal-dark)" />
    <rect x="13" y="32" width="8" height="2.2" style="fill: var(--_metal-dark)" />
    <ellipse cx="17" cy="32" rx="4" ry="1.4" fill="url(#m)" />
    <circle class="pulse" cx="9" cy="37" r="0.8" style="fill: var(--_on)" />`),
  // Xiaomi Smart Air Purifier 4: bílý hranol se zaoblenými rohy, mřížka nahoře, kruhový displej.
  def("xiaomi-air-purifier", "Xiaomi", "Smart Air Purifier 4", "mdi:air-purifier", () => svg`
    ${airUp([18, 24, 30], 8)}
    ${shadow(svg`<rect x="14" y="10" width="20" height="34" rx="5" />`)}
    <rect x="14" y="10" width="20" height="34" rx="5" fill="url(#s)" />
    <ellipse cx="24" cy="12" rx="8" ry="1.4" style="fill: var(--_metal-dark)" opacity="0.6" />
    <circle cx="24" cy="21" r="4" style="fill: var(--_dark)" opacity="0.85" />
    <circle class="shade-lit" cx="24" cy="21" r="3" fill="none" style="stroke: var(--_on)" stroke-width="0.9" />
    <path d="M17 30 H31 M17 33 H31 M17 36 H31 M17 39 H31" style="stroke: var(--_metal-dark)" stroke-width="0.6" stroke-dasharray="0.5 0.9" opacity="0.7" />`),
  // Dyson Pure Cool (věž): oválná smyčka bez lopatek na válcové podstavě s mřížkou.
  def("dyson-pure-cool", "Dyson", "Pure Cool tower", "mdi:fan", () => svg`
    ${waves(24, 15, 12, 4)}
    <rect x="15.5" y="3" width="17" height="25" rx="8.5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="4.4" />
    <rect x="15.5" y="3" width="17" height="25" rx="8.5" fill="none" style="stroke: url(#m)" stroke-width="3.4" />
    <rect x="18" y="27" width="12" height="18" rx="2" fill="url(#m)" />
    <path d="M19.5 31 H28.5 M19.5 34 H28.5 M19.5 37 H28.5 M19.5 40 H28.5" style="stroke: var(--_metal-dark)" stroke-width="0.7" stroke-dasharray="0.6 0.8" />
    ${led(24, 43.3, 0.6)}`),

  // ---------- média ----------
  // Sonos Era 100: černý zaoblený reproduktor s mřížkou a dotykovou plochou nahoře.
  def("sonos-era-100", "Sonos", "Era 100", "mdi:speaker", () => svg`
    ${waves(24, 26, 14)}
    <rect x="15" y="7" width="18" height="37" rx="7" style="fill: var(--_dark)" />
    <rect x="16.5" y="9" width="2" height="33" rx="1" style="fill: var(--_metal-dark)" opacity="0.6" />
    <path d="M20 9.5 H28" style="stroke: var(--_metal-light)" stroke-width="0.8" stroke-linecap="round" opacity="0.7" />
    ${[16, 20, 24, 28, 32, 36, 40].map((y) => svg`<path d="M19 ${y} H29" style="stroke: var(--_metal-dark)" stroke-width="0.8" stroke-dasharray="0.6 1" />`)}
    ${led(24, 12.5, 0.6)}`),
  // Sonos Beam: nízký černý soundbar s mřížkou.
  def("sonos-beam", "Sonos", "Beam", "mdi:soundbar", () => svg`
    ${waves(24, 26, 21, 4)}
    <rect x="4" y="20" width="40" height="11" rx="5.5" style="fill: var(--_dark)" />
    <path d="M9 23.5 H39 M9 26.5 H39" style="stroke: var(--_metal-dark)" stroke-width="0.8" stroke-dasharray="0.6 1" />
    <rect x="6" y="21" width="36" height="1.2" rx="0.6" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${led(24, 29, 0.6)}`),
  // Google Nest Mini: látkový disk, čtyři kontrolky svítí při poslechu.
  def("google-nest-mini", "Google", "Nest Mini", "mdi:google-home", () => svg`
    <ellipse cx="24" cy="30" rx="17" ry="7" style="fill: var(--_metal-dark)" />
    <rect x="7" y="24" width="34" height="6" fill="url(#s)" />
    <ellipse cx="24" cy="30" rx="17" ry="7" style="fill: var(--_metal-dark)" opacity="0.4" />
    <ellipse cx="24" cy="24" rx="17" ry="7" fill="url(#s)" />
    <ellipse cx="24" cy="24" rx="15" ry="6" fill="url(#g)" opacity="0.6" />
    ${[17, 21.7, 26.3, 31].map((x, i) => svg`<circle class="bulb" cx="${x}" cy="24" r="1.1" style="fill: ${["var(--vi-color-accent-1, #35c6ff)", "var(--_on)", "var(--vi-color-accent-3, #ffb43a)", "var(--vi-color-accent-2, #ff4fa3)"][i]}" />`)}`),
  // Google Nest Hub: displej „vznášející se“ nad látkovou podstavou.
  def("google-nest-hub", "Google", "Nest Hub", "mdi:tablet", () => svg`
    <rect x="11" y="25" width="26" height="18" rx="5" fill="url(#s)" />
    <rect x="7" y="7" width="34" height="25" rx="3" style="fill: var(--_dark)" />
    <rect x="9" y="9" width="30" height="21" rx="1.6" style="fill: var(--vi-color-on-light, #14161c)" opacity="0.7" />
    <g class="shade-lit"><rect x="9" y="9" width="30" height="21" rx="1.6" fill="url(#k)" opacity="0.7" />
      ${text(24, 22, 7, "12:30", 600, "var(--vi-color-on-light, #14161c)")}</g>`),
  // Amazon Echo Dot (5. gen.): látková koule, světelný prstenec dole.
  def("amazon-echo-dot", "Amazon", "Echo Dot", "mdi:speaker", () => svg`
    <ellipse class="halo" cx="24" cy="39" rx="18" ry="6" fill="url(#h)" />
    <circle cx="24" cy="24" r="16" fill="url(#s)" />
    <circle cx="24" cy="24" r="16" fill="url(#g)" opacity="0.35" />
    <path d="M10 33 A16 16 0 0 0 38 33" fill="none" style="stroke: var(--_metal-dark)" stroke-width="2" />
    <path class="shade-lit" d="M10 33 A16 16 0 0 0 38 33" fill="none" style="stroke: var(--vi-color-accent-1, #35c6ff)" stroke-width="2" />
    ${[[20, 17], [24, 15.5], [28, 17]].map(([x, y]) => svg`<circle cx="${x}" cy="${y}" r="0.9" style="fill: var(--_metal-dark)" opacity="0.6" />`)}`),
  // Apple HomePod mini: koule s plochou dotykovou plochou nahoře, ta při přehrávání svítí.
  def("apple-homepod-mini", "Apple", "HomePod mini", "mdi:speaker", () => svg`
    ${gradient("hp")}
    <circle cx="24" cy="27" r="16" fill="url(#s)" />
    <circle cx="24" cy="27" r="16" fill="url(#g)" opacity="0.3" />
    <ellipse cx="24" cy="14" rx="10" ry="3.4" style="fill: var(--_metal-dark)" />
    <ellipse class="shade-lit" cx="24" cy="14" rx="7" ry="2.2" fill="url(#hp)" />
    <path d="M21.5 14 H22.5 M23.5 14 H24.5 M25.5 14 H26.5" style="stroke: var(--_metal-light)" stroke-width="0.4" opacity="0.6" />`),

  // ---------- klima ----------
  // tado° Smart Radiator Thermostat X: bílý válec na ventilu s tečkovým displejem.
  def("tado-radiator-thermostat", "tado°", "Smart Radiator Thermostat X", "mdi:thermostat", () => svg`
    ${waves(24, 22, 12)}
    <rect x="20" y="40" width="8" height="5" fill="url(#m)" />
    ${shadow(svg`<rect x="15" y="6" width="18" height="35" rx="9" />`)}
    <rect x="15" y="6" width="18" height="35" rx="9" fill="url(#s)" />
    ${text(24, 24, 7, "21", 700, "var(--_ink)")}
    <circle class="bulb" cx="24" cy="30" r="0.9" style="fill: var(--_on)" />`),
  // Netatmo meteostanice: vysoký vnitřní a nízký venkovní hliníkový válec.
  def("netatmo-weather", "Netatmo", "Weather Station", "mdi:weather-partly-cloudy", () => svg`
    <rect x="9" y="6" width="12" height="38" rx="2" fill="url(#m)" />
    <ellipse cx="15" cy="6.5" rx="6" ry="1.4" style="fill: var(--_metal-light)" />
    <rect x="27" y="20" width="10" height="24" rx="2" fill="url(#m)" />
    <ellipse cx="32" cy="20.5" rx="5" ry="1.2" style="fill: var(--_metal-light)" />
    <path d="M28 26 H36 M28 29 H36 M28 32 H36" style="stroke: var(--_metal-dark)" stroke-width="0.5" opacity="0.6" />
    ${led(15, 10)}`),
  // Google Nest Thermostat: kulatý se zrcadlovým čelem, teplota a oblouk vytápění.
  def("google-nest-thermostat", "Google", "Nest Thermostat", "mdi:thermostat", () => svg`
    ${shadow(svg`<circle cx="24" cy="24" r="18" />`)}
    <circle cx="24" cy="24" r="18" fill="url(#m)" />
    <circle cx="24" cy="24" r="15.5" style="fill: var(--_dark)" />
    <path d="M13.5 31 A12 12 0 1 1 34.5 31" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.6" stroke-linecap="round" />
    <path class="shade-lit" d="M13.5 31 A12 12 0 0 1 19 13.5" fill="none" style="stroke: var(--vi-color-accent-3, #ffb43a)" stroke-width="1.6" stroke-linecap="round" />
    ${text(24, 28, 10, "21", 300, "var(--vi-color-light, #fff)")}`),

  // ---------- senzory a energie ----------
  // Xiaomi Temperature and Humidity Monitor 2: bílý čtvereček s LCD displejem.
  def("xiaomi-temp-monitor", "Xiaomi", "Temperature and Humidity Monitor 2", "mdi:thermometer", () => svg`
    ${shadow(svg`<rect x="8" y="8" width="32" height="32" rx="5" />`)}
    <rect x="8" y="8" width="32" height="32" rx="5" fill="url(#s)" />
    <rect x="12" y="12" width="24" height="24" rx="2" style="fill: var(--_metal-light)" opacity="0.8" />
    ${text(24, 24, 9, "22.5", 600, "var(--vi-color-on-light, #14161c)")}
    ${text(24, 33, 5.5, "45%", 500, "var(--vi-color-on-light, #14161c)")}`),
  // Shelly Plus 1: malé relé do krabičky za vypínač, šroubové svorky dole.
  def("shelly-plus-1", "Shelly", "Plus 1 relay", "mdi:electric-switch", () => svg`
    ${shadow(svg`<rect x="12" y="8" width="24" height="30" rx="3" />`)}
    <rect x="12" y="8" width="24" height="30" rx="3" style="fill: var(--_dark)" />
    ${text(24, 20, 4.4, "Shelly", 600, "var(--_metal-light)")}
    ${[15.5, 20.5, 25.5, 30.5].map((x) => svg`<rect x="${x - 1.8}" y="38" width="3.6" height="5" rx="0.6" fill="url(#m)" /><circle cx="${x}" cy="34" r="1.2" style="fill: var(--_metal-dark)" />`)}
    ${led(24, 26)}`),
  // Shelly Plug S: zásuvkový adaptér s kroužkem kontrolky kolem zásuvky.
  def("shelly-plug-s", "Shelly", "Plug S", "mdi:power-socket-eu", () => svg`
    ${shadow(svg`<rect x="9" y="9" width="30" height="30" rx="8" />`)}
    <rect x="9" y="9" width="30" height="30" rx="8" fill="url(#s)" />
    <circle cx="24" cy="24" r="10" style="fill: var(--_metal-dark)" opacity="0.4" />
    <circle class="shade-lit" cx="24" cy="24" r="10.6" fill="none" style="stroke: var(--_on)" stroke-width="1.2" />
    <circle cx="20" cy="24" r="1.4" style="fill: var(--_dark)" />
    <circle cx="28" cy="24" r="1.4" style="fill: var(--_dark)" />`),
  // Shelly Pro 3EM: elektroměr na DIN lištu.
  def("shelly-pro-3em", "Shelly", "Pro 3EM", "mdi:meter-electric", () => svg`
    <rect x="2" y="21" width="44" height="6" style="fill: var(--_metal-dark)" opacity="0.5" />
    <path d="M13 8 H35 V14 H38 V40 H10 V14 H13 Z" style="fill: var(--_dark)" />
    <rect x="15" y="17" width="18" height="7" rx="1" style="fill: var(--_metal-dark)" />
    ${text(24, 22.6, 4.4, "3EM", 600, "var(--_metal-light)")}
    ${[14, 19, 24, 29, 34].map((x) => svg`<circle cx="${x}" cy="11" r="1" style="fill: var(--_metal-dark)" /><circle cx="${x}" cy="37" r="1" style="fill: var(--_metal-dark)" />`)}
    ${led(24, 30)}`),
  // Sonoff NSPanel Pro: nástěnný panel s dotykovým displejem.
  def("sonoff-nspanel", "Sonoff", "NSPanel Pro", "mdi:tablet-dashboard", () => svg`
    ${shadow(svg`<rect x="6" y="6" width="36" height="36" rx="4" />`)}
    <rect x="6" y="6" width="36" height="36" rx="4" fill="url(#s)" />
    <rect x="10" y="10" width="28" height="28" rx="2" style="fill: var(--_dark)" />
    ${[[12, 12], [25, 12], [12, 25], [25, 25]].map(([x, y], i) => svg`<rect x="${x}" y="${y}" width="11" height="11" rx="1.6" style="fill: var(--_metal-dark)" />
      <rect class="${i % 2 ? "shade-lit" : "bulb"}" x="${x}" y="${y}" width="11" height="11" rx="1.6" style="fill: var(--_on)" opacity="0.8" />`)}`),
  // Eve Energy: bílá hranatá zásuvka s kontrolkou.
  def("eve-energy", "Eve", "Energy", "mdi:power-socket-eu", () => svg`
    ${shadow(svg`<rect x="10" y="8" width="28" height="32" rx="4" />`)}
    <rect x="10" y="8" width="28" height="32" rx="4" fill="url(#s)" />
    <circle cx="24" cy="25" r="9" style="fill: var(--_metal-dark)" opacity="0.4" />
    <circle cx="20.5" cy="25" r="1.3" style="fill: var(--_dark)" />
    <circle cx="27.5" cy="25" r="1.3" style="fill: var(--_dark)" />
    ${led(24, 12)}`),

  // ---------- zabezpečení a nabíjení ----------
  // Ring Video Doorbell: obdélníkový zvonek, kamera nahoře, velké tlačítko se svítícím kroužkem.
  def("ring-doorbell", "Ring", "Video Doorbell", "mdi:doorbell-video", () => svg`
    ${waves(24, 31, 12)}
    <rect x="14" y="3" width="20" height="42" rx="4" fill="url(#m)" />
    <rect x="15.5" y="4.5" width="17" height="15" rx="2.5" style="fill: var(--_dark)" />
    <circle cx="24" cy="12" r="3.4" style="fill: var(--_metal-dark)" />
    <circle cx="24" cy="12" r="1.3" style="fill: var(--_metal-light)" />
    <circle cx="24" cy="31" r="6.5" style="fill: var(--_dark)" />
    <circle cx="24" cy="31" r="5.2" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.4" />
    <circle class="shade-lit" cx="24" cy="31" r="5.2" fill="none" style="stroke: var(--vi-color-accent-1, #35c6ff)" stroke-width="1.4" />`),
  // Nuki Smart Lock: bílá zaoblená krabička na dveřích, tlačítko se svítícím kroužkem.
  def("nuki-smart-lock", "Nuki", "Smart Lock", "mdi:lock-smart", () => svg`
    <rect x="4" y="2" width="40" height="44" rx="1" style="fill: var(--_metal-dark)" opacity="0.25" />
    ${shadow(svg`<rect x="11" y="7" width="26" height="34" rx="7" />`)}
    <rect x="11" y="7" width="26" height="34" rx="7" fill="url(#s)" />
    <circle cx="24" cy="21" r="7" fill="url(#g)" />
    <circle cx="24" cy="21" r="7.6" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.8" />
    <circle class="shade-lit" cx="24" cy="21" r="7.6" fill="none" style="stroke: var(--_on)" stroke-width="1.2" />
    <rect x="22.8" y="32" width="2.4" height="5" rx="1.2" style="fill: var(--_metal-dark)" opacity="0.6" />`),
  // Wallbox Pulsar Plus: malá černá nabíječka se svítícím prstencem a kabelem.
  def("wallbox-pulsar", "Wallbox", "Pulsar Plus", "mdi:ev-station", () => svg`
    <path d="M24 37 Q24 46 34 46 H44" fill="none" style="stroke: var(--_dark)" stroke-width="2.4" stroke-linecap="round" />
    ${shadow(svg`<rect x="9" y="5" width="30" height="32" rx="5" />`)}
    <rect x="9" y="5" width="30" height="32" rx="5" style="fill: var(--_dark)" />
    <rect x="11" y="7" width="26" height="2" rx="1" style="fill: var(--_metal-dark)" opacity="0.6" />
    <circle cx="24" cy="21" r="8" style="fill: var(--_metal-dark)" opacity="0.5" />
    <circle class="shade-lit" cx="24" cy="21" r="8" fill="none" style="stroke: var(--_on)" stroke-width="1.6" />`),
];
