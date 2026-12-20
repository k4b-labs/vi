// Klima a voda (dávka 5): topení, chlazení, vzduch, ohřev vody, krb, bazén, čerpadla, zavlažování.
// Teplo = --_heat, chlad a voda = --_cold, kontrolky = --_on. Animace: steam (teplo stoupá),
// pulse (proudění vzduchu a vody), spin (ventilátor, oběžné kolo), flicker (plamen).
import { svg } from "lit";
import type { IconDef } from "./catalog";

const led = (cx: number, cy: number, r = 1.1) => svg`
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_metal-dark)" />
  <circle class="bulb" cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_on)" />`;

/** Vlnky tepla nebo páry stoupající z bodu (barva podle stylu). */
const rising = (xs: number[], y: number, color: string) => svg`
  ${xs.map(
    (x, i) => svg`<path class="steam" d="M${x} ${y} q-1.6 -2.5 0 -5 q1.6 -2.5 0 -5" fill="none" style="stroke: ${color}; animation-delay: ${i * 0.5}s" stroke-width="1.3" stroke-linecap="round" />`,
  )}`;

/** Plamen (vnější a vnitřní jazyk). */
const flame = (x: number, y: number, s: number) => svg`
  <g class="flicker">
    <path d="M${x} ${y - 10 * s} C${x + 5 * s} ${y - 5 * s} ${x + 5 * s} ${y} ${x} ${y} C${x - 5 * s} ${y} ${x - 5 * s} ${y - 5 * s} ${x} ${y - 10 * s} Z" style="fill: var(--_heat)" />
    <path d="M${x} ${y - 5.5 * s} C${x + 2.6 * s} ${y - 3 * s} ${x + 2.6 * s} ${y} ${x} ${y} C${x - 2.6 * s} ${y} ${x - 2.6 * s} ${y - 3 * s} ${x} ${y - 5.5 * s} Z" style="fill: var(--vi-color-light, #fff)" opacity="0.8" />
  </g>`;

/** Lopatky ventilátoru kolem středu (pohled zepředu nebo zespodu, točí se ve své rovině). */
const blades = (cx: number, cy: number, r: number, n: number, dark = false) => svg`
  <g class="spin" style="transform-box: view-box; transform-origin: ${cx}px ${cy}px">
    ${Array.from({ length: n }, (_, i) => (360 / n) * i).map(
      (a) => svg`<path d="M${cx} ${cy} C${cx - r * 0.35} ${cy - r * 0.45} ${cx - r * 0.2} ${cy - r} ${cx + r * 0.15} ${cy - r} C${cx + r * 0.4} ${cy - r * 0.9} ${cx + r * 0.3} ${cy - r * 0.4} ${cx} ${cy} Z" style="fill: ${dark ? "color-mix(in srgb, var(--vi-color-light, #fff) 42%, var(--_dark))" : "url(#s)"}" transform="rotate(${a} ${cx} ${cy})" />`,
    )}
  </g>`;

/** Střed vrtule: kov je poloprůhledný, proto pod ním plná barva, ať lopatky neprosvítají. */
const hub = (cx: number, cy: number, r: number) => svg`
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_dark)" />
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#m)" />`;

/** Kapka (voda): hrot nahoře, kulatá dole; s = měřítko (1 ≈ 9 jednotek vysoká). */
function drop(x: number, y: number, s: number): string {
  return `M${x} ${y - 4.5 * s} C${x + 3 * s} ${y - 1 * s} ${x + 4 * s} ${y + 1 * s} ${x + 4 * s} ${y + 2.5 * s} A${4 * s} ${4 * s} 0 0 1 ${x - 4 * s} ${y + 2.5 * s} C${x - 4 * s} ${y + 1 * s} ${x - 3 * s} ${y - 1 * s} ${x} ${y - 4.5 * s} Z`;
}


/**
 * Venkovní jednotka s ventilátory nahoře, pohled zešikma: přední stěna, boční stěna s mřížkou
 * a horní plocha s ventilátory (elipsy; při zapnutí obíhá značka = vodorovné otáčení).
 * fans = [cx, cy, rx, ry].
 */
function topFanUnit(fans: [number, number, number, number][]) {
  return svg`
    <path d="M3 22 L15 13 H45 L33 22 Z" fill="url(#g)" />
    <path d="M33 22 L45 13 V34 L33 43 Z" fill="url(#s)" />
    <path d="M33 22 L45 13 V34 L33 43 Z" style="fill: var(--_metal-dark)" opacity="0.45" />
    ${[0, 1, 2, 3, 4, 5].map((i) => svg`<path d="M35 ${24.5 + i * 3} L43 ${18.5 + i * 3}" style="stroke: var(--_dark)" stroke-width="0.8" opacity="0.7" />`)}
    <rect x="3" y="22" width="30" height="21" fill="url(#s)" />
    <path d="M3 32.5 H33 M18 22 V43" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.6" />
    <rect x="22" y="25" width="7" height="5" rx="0.8" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${led(7, 26)}
    <rect x="5" y="43" width="5" height="2.5" fill="url(#m)" />
    <rect x="27" y="43" width="5" height="2.5" fill="url(#m)" />
    ${fans.map(
      ([cx, cy, rx, ry]) => svg`
        <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" style="fill: var(--_dark)" />
        <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.6" opacity="0.8" />
        <ellipse cx="${cx}" cy="${cy}" rx="${rx * 0.25}" ry="${ry * 0.25}" fill="url(#m)" />
        <ellipse class="orbit" cx="${cx}" cy="${cy}" rx="${rx * 0.7}" ry="${ry * 0.7}" pathLength="50" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="0.9" stroke-linecap="round" />`,
    )}
  `;
}

export const CLIMATE: IconDef[] = [
  // ---------- topení a chlazení ----------
  {
    // Kulatý termostat: kovový prstenec, tmavý displej s teplotou, oblouk topení.
    id: "thermostat",
    group: "climate",
    mdi: "mdi:thermostat",
    aliases: ["mdi:thermostat", "mdi:thermostat-box", "mdi:thermostat-auto", "mdi:home-thermometer", "mdi:home-thermometer-outline"],
    draw: () => svg`
      <g opacity="0.22"><circle class="halo" cx="24" cy="24" r="23" style="fill: var(--_heat)" /></g>
      <circle cx="24" cy="24" r="18" fill="url(#m)" />
      <circle cx="24" cy="24" r="15" style="fill: var(--_dark)" />
      <circle cx="24" cy="24" r="12.5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="2.2" pathLength="100" stroke-dasharray="75 100" stroke-linecap="round" transform="rotate(135 24 24)" />
      <circle class="shade-lit" cx="24" cy="24" r="12.5" fill="none" style="stroke: var(--_heat)" stroke-width="2.2" pathLength="100" stroke-dasharray="48 100" stroke-linecap="round" transform="rotate(135 24 24)" />
      <text x="24" y="27.5" text-anchor="middle" style="fill: var(--vi-color-light, #fff); font: 700 10px var(--vi-font-body, sans-serif)">21°</text>
    `,
  },
  {
    // Radiátor: žebra, trubky nahoře a dole, ventil; zapnutý se prohřeje a stoupá teplo.
    id: "radiator",
    group: "climate",
    mdi: "mdi:radiator",
    aliases: ["mdi:radiator", "mdi:radiator-disabled", "mdi:radiator-off", "mdi:heating-coil"],
    draw: () => svg`
      ${rising([14, 24, 34], 13, "var(--_heat)")}
      <rect x="4" y="17" width="40" height="2" rx="1" fill="url(#m)" />
      <rect x="4" y="38" width="40" height="2" rx="1" fill="url(#m)" />
      ${[7, 13, 19, 25, 31, 37].map(
        (x) => svg`<rect x="${x}" y="15" width="5" height="27" rx="2.5" fill="url(#s)" />
          <g opacity="0.45"><rect class="shade-lit" x="${x}" y="15" width="5" height="27" rx="2.5" style="fill: var(--_heat)" /></g>`,
      )}
      <rect x="43" y="36" width="3" height="5" rx="1" fill="url(#m)" />
    `,
  },
  {
    // Podlahové topení: podlaha a pod ní hadovitá trubka; zapnuté se trubka rozpálí a stoupá teplo.
    id: "floor-heating",
    group: "climate",
    mdi: "mdi:heating-coil",
    draw: () => {
      // Hadovitá trubka: tři řady pod podlahou, začíná vlevo nahoře a končí vpravo dole.
      const pipe = "M4 34.5 H41 Q44 34.5 44 37 Q44 39.5 41 39.5 H7 Q4 39.5 4 42 Q4 44.5 7 44.5 H45";
      return svg`
        ${rising([12, 24, 36], 23, "var(--_heat)")}
        <rect x="3" y="25" width="42" height="6" rx="1.5" fill="url(#s)" />
        ${[10, 18, 26, 34, 42].map((x) => svg`<rect x="${x}" y="25" width="0.6" height="6" style="fill: var(--_metal-dark)" opacity="0.5" />`)}
        <path d="${pipe}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="2.2" stroke-linecap="round" />
        <path class="shade-lit" d="${pipe}" fill="none" style="stroke: var(--_heat)" stroke-width="2.2" stroke-linecap="round" />
      `;
    },
  },
  {
    // Nástěnná klimatizace (split): jednotka, lamela, kontrolka; zapnutá fouká chladný vzduch dolů.
    id: "air-conditioner",
    group: "climate",
    mdi: "mdi:air-conditioner",
    aliases: ["mdi:air-conditioner", "mdi:hvac", "mdi:hvac-off", "mdi:snowflake"],
    draw: () => svg`
      <rect x="3" y="8" width="42" height="17" rx="5" fill="url(#s)" />
      <rect x="7" y="21" width="34" height="1.6" rx="0.8" style="fill: var(--_metal-dark)" />
      ${led(39, 13)}
      ${[12, 20, 28, 36].map(
        (x, i) => svg`<path class="pulse ${i % 2 ? "d2" : ""}" d="M${x} 28 q2.5 3 0 6 q-2.5 3 0 6" fill="none" style="stroke: var(--_cold)" stroke-width="1.5" stroke-linecap="round" />`,
      )}
    `,
  },
  {
    // Tepelné čerpadlo (venkovní jednotka): skříň s ventilátorem, který se točí.
    id: "heat-pump",
    group: "climate",
    mdi: "mdi:heat-pump",
    aliases: ["mdi:heat-pump", "mdi:heat-pump-outline"],
    draw: () => svg`
      <rect x="4" y="7" width="40" height="32" rx="3" fill="url(#s)" />
      <circle cx="18" cy="23" r="12" style="fill: var(--_dark)" />
      ${blades(18, 23, 10, 3, true)}
      <circle cx="18" cy="23" r="12" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.8" opacity="0.7" />
      ${hub(18, 23, 2.2)}
      ${[13, 17, 21, 25, 29, 33].map((y) => svg`<rect x="33" y="${y}" width="8" height="1.2" rx="0.6" style="fill: var(--_metal-dark)" opacity="0.6" />`)}
      ${led(37, 10)}
      <rect x="8" y="39" width="6" height="4" fill="url(#m)" />
      <rect x="34" y="39" width="6" height="4" fill="url(#m)" />
    `,
  },
  {
    // Tepelné čerpadlo se dvěma ventilátory nad sebou (vyšší venkovní jednotka).
    id: "heat-pump-2",
    group: "climate",
    mdi: "mdi:heat-pump",
    draw: () => svg`
      <rect x="6" y="2" width="36" height="41" rx="3" fill="url(#s)" />
      ${[12.5, 31.5].map(
        (cy) => svg`
          <circle cx="19" cy="${cy}" r="8.6" style="fill: var(--_dark)" />
          ${blades(19, cy, 7.2, 3, true)}
          <circle cx="19" cy="${cy}" r="8.6" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.8" opacity="0.7" />
          ${hub(19, cy, 1.6)}`,
      )}
      ${[8, 12, 16, 20, 24, 28, 32, 36].map((y) => svg`<rect x="31" y="${y}" width="8" height="1.2" rx="0.6" style="fill: var(--_metal-dark)" opacity="0.6" />`)}
      ${led(35, 5)}
      <rect x="9" y="43" width="6" height="3" fill="url(#m)" />
      <rect x="33" y="43" width="6" height="3" fill="url(#m)" />
    `,
  },
  {
    // Tepelné čerpadlo s ventilátory nahoře (pohled zešikma, jako velké venkovní jednotky):
    // dva ventilátory. Ventilátory se otáčejí vodorovně (značka obíhá po kruhu).
    id: "heat-pump-top-2",
    group: "climate",
    mdi: "mdi:heat-pump",
    draw: () =>
      topFanUnit([
        [17, 17.5, 6, 2.4],
        [31, 17.5, 6, 2.4],
      ]),
  },
  {
    // Totéž se čtyřmi ventilátory nahoře (dvě řady).
    id: "heat-pump-top-4",
    group: "climate",
    mdi: "mdi:heat-pump",
    draw: () =>
      topFanUnit([
        [19.1, 15.5, 4.2, 1.7],
        [33.1, 15.5, 4.2, 1.7],
        [13.9, 19.5, 4.2, 1.7],
        [27.9, 19.5, 4.2, 1.7],
      ]),
  },
  {
    // Stropní ventilátor zespodu: čtyři lopatky a světlo uprostřed.
    id: "ceiling-fan",
    group: "climate",
    mdi: "mdi:ceiling-fan",
    aliases: ["mdi:ceiling-fan", "mdi:ceiling-fan-light"],
    // Zavěšený ze stropu, z boku, bez světla: tyč, motor a čtyři široké lopatky v rovině.
    // Zapnutý: lopatky pomalu obíhají po elipse (vodorovné otáčení).
    draw: () => svg`
      <rect x="17" y="6" width="14" height="2.6" rx="1.3" fill="url(#m)" />
      <rect x="23.2" y="8.5" width="1.6" height="10" fill="url(#m)" />
      <ellipse cx="24" cy="25" rx="22" ry="4.2" style="fill: var(--_metal-dark)" opacity="0.2" />
      <ellipse class="rotor" cx="24" cy="25" rx="22" ry="4.2" pathLength="50" fill="none" style="stroke: var(--_shade); animation-duration: 2.6s" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="9 3.5" />
      <path d="M16.5 18.5 H31.5 Q33.5 25 28.5 27.5 H19.5 Q14.5 25 16.5 18.5 Z" fill="url(#s)" />
      <ellipse cx="24" cy="27.6" rx="4.5" ry="1.4" fill="url(#m)" />
    `,
  },

  // ---------- vzduch ----------
  {
    // Čistička vzduchu: věž s perforovaným tělem, nahoře výdech s mřížkou a kruhový ukazatel
    // kvality vzduchu; zapnutá nasává vzduch po stranách a čistý vyfukuje nahoru.
    id: "air-purifier",
    group: "climate",
    mdi: "mdi:air-purifier",
    aliases: ["mdi:air-purifier", "mdi:air-purifier-off", "mdi:air-filter"],
    draw: () => svg`
      <path class="pulse" d="M17 6.5 Q24 3 31 6.5" fill="none" style="stroke: var(--_cold)" stroke-width="1.5" stroke-linecap="round" />
      <path class="pulse d2" d="M14 3 Q24 -1.5 34 3" fill="none" style="stroke: var(--_cold)" stroke-width="1.5" stroke-linecap="round" />
      <path class="pulse d2" d="M5 28 q3 1.5 6 0 M5 34 q3 1.5 6 0 M37 28 q3 1.5 6 0 M37 34 q3 1.5 6 0" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.1" stroke-linecap="round" />
      <rect x="13" y="8.5" width="22" height="37" rx="5" fill="url(#s)" />
      <rect x="13" y="8.5" width="22" height="6.5" rx="5" style="fill: var(--_dark)" />
      <ellipse cx="24" cy="11.5" rx="7.5" ry="1.3" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.6" stroke-dasharray="0.6 0.8" />
      <circle cx="24" cy="20.5" r="3" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.2" />
      <circle class="shade-lit" cx="24" cy="20.5" r="3" fill="none" style="stroke: var(--_on)" stroke-width="1.4" />
      ${[27, 30, 33, 36, 39, 42].map((y, r) =>
        [0, 1, 2, 3, 4, 5].map((c) => svg`<circle cx="${16.6 + c * 3 + (r % 2) * 1.5}" cy="${y}" r="0.65" style="fill: var(--_metal-dark)" opacity="0.7" />`),
      )}
    `,
  },
  {
    // Moderní aroma zvlhčovač (podle fotky uživatele): kulaté tělo ze dřeva zúžené do bílé hubice,
    // světlý proužek, tlačítka a nožičky; zapnutý vypouští mlhu a svítí podsvícení pod ním.
    id: "humidifier",
    group: "climate",
    mdi: "mdi:air-humidifier",
    aliases: ["mdi:air-humidifier", "mdi:air-humidifier-off"],
    draw: () => svg`
      ${rising([21.5, 24, 26.5], 12.5, "var(--_cold)")}
      <g opacity="0.55"><ellipse class="halo" cx="24" cy="45" rx="17" ry="2.2" style="fill: var(--_on)" /></g>
      <rect x="12" y="41.5" width="3.5" height="2.6" rx="1" style="fill: var(--_metal-light)" />
      <rect x="32.5" y="41.5" width="3.5" height="2.6" rx="1" style="fill: var(--_metal-light)" />
      <path d="M24 14 Q27.5 14 29 19.5 Q44 22 44 33 Q44 41.5 34 42.5 H14 Q4 41.5 4 33 Q4 22 19 19.5 Q20.5 14 24 14 Z" style="fill: color-mix(in srgb, var(--_wood) 55%, var(--_dark))" />
      <path d="M24 14 Q27.5 14 29 19.5 Q24 21.2 19 19.5 Q20.5 14 24 14 Z" fill="url(#s)" />
      <path d="M4.6 34 Q24 37 43.4 34" fill="none" style="stroke: var(--_metal-light)" stroke-width="1" />
      <rect x="17" y="37.2" width="6.2" height="2.4" rx="1.2" style="fill: var(--_dark)" />
      <rect x="24.8" y="37.2" width="6.2" height="2.4" rx="1.2" style="fill: var(--_dark)" />
      <rect class="bulb" x="26" y="37.9" width="3.8" height="1" rx="0.5" style="fill: var(--_on)" />
    `,
  },
  {
    // Odvlhčovač: skříň s úchytem a displejem, výdech s lamelami, dole nádržka s průhledným
    // okénkem; zapnutý vyfukuje vzduch nahoru a do nádržky kape voda.
    id: "dehumidifier",
    group: "climate",
    mdi: "mdi:water-off",
    aliases: ["mdi:air-humidifier-off"],
    draw: () => svg`
      <path class="pulse" d="M17 4.5 Q24 1 31 4.5" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.4" stroke-linecap="round" />
      <rect x="10" y="6" width="28" height="37" rx="6" fill="url(#s)" />
      <rect x="18" y="7.5" width="12" height="2.4" rx="1.2" style="fill: var(--_dark)" />
      <rect x="14" y="12" width="20" height="4" rx="2" style="fill: var(--_dark)" />
      <rect class="bulb" x="16" y="13.3" width="7" height="1.4" rx="0.7" style="fill: var(--_on)" />
      ${[19, 21.5, 24, 26.5].map((y) => svg`<rect x="13.5" y="${y}" width="21" height="1.2" rx="0.6" style="fill: var(--_metal-dark)" opacity="0.65" />`)}
      <rect x="13" y="29.5" width="22" height="11.5" rx="2.5" style="fill: var(--_metal-dark)" opacity="0.45" />
      <g opacity="0.6"><rect class="shade-lit" x="13.6" y="35.5" width="20.8" height="5" rx="2" style="fill: var(--_cold)" /></g>
      <path class="drip" d="${drop(24, 32.5, 0.45)}" style="fill: var(--_cold)" />
      <circle cx="16.5" cy="43.6" r="1.6" style="fill: var(--_dark)" />
      <circle cx="31.5" cy="43.6" r="1.6" style="fill: var(--_dark)" />
    `,
  },

  // ---------- teplá voda a oheň ----------
  {
    // Bojler: válcová nádrž s kapkou (voda) a okénkem s topnou spirálou, která se rozžhaví.
    id: "water-heater",
    group: "climate",
    mdi: "mdi:water-boiler",
    aliases: ["mdi:water-boiler", "mdi:water-boiler-alert", "mdi:water-boiler-off", "mdi:water-thermometer"],
    draw: () => {
      // Stejná spirála jako akumulační nádrž (koment O50); kapka má barvu podle teploty (--_drop), i když se neohřívá.
      const coil = "M17 26.3 H30.5 Q32.5 28.2 30.5 30.1 H17.5 Q15.5 32 17.5 33.9 H31";
      return svg`
        <rect x="14" y="35" width="2.8" height="11" fill="url(#m)" />
        <rect x="31.2" y="35" width="2.8" height="11" fill="url(#m)" />
        <rect x="9" y="3" width="30" height="39" rx="11" fill="url(#s)" />
        <path d="${drop(24, 13.5, 1.1)}" style="fill: var(--_drop, var(--_metal-light))" />
        <path class="shade-lit" d="${drop(24, 13.5, 1.1)}" style="fill: var(--_drop, var(--_cold))" />
        <rect x="14" y="23.5" width="20" height="13" rx="2" style="fill: var(--_dark)" />
        <g opacity="0.35"><rect class="halo" x="14" y="23.5" width="20" height="13" rx="2" style="fill: var(--_heat)" /></g>
        <path d="${coil}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.6" stroke-linecap="round" />
        <path class="shade-lit heatwave" d="${coil}" fill="none" style="stroke: var(--_heat)" stroke-width="1.7" stroke-linecap="round" />
      `;
    },
  },
  {
    // Krb: rám, otvor s polény a plameny; zapnutý hřeje a září.
    id: "fireplace",
    group: "climate",
    mdi: "mdi:fireplace",
    aliases: ["mdi:fireplace", "mdi:fireplace-off", "mdi:fire", "mdi:campfire"],
    draw: () => svg`
      <rect x="3" y="8" width="42" height="4" rx="1" fill="url(#m)" />
      <rect x="5" y="12" width="38" height="32" rx="1.5" fill="url(#s)" />
      <path d="M11 44 V24 Q11 18 17 18 H31 Q37 18 37 24 V44 Z" style="fill: var(--_dark)" />
      <g opacity="0.3"><circle class="halo" cx="24" cy="34" r="12" style="fill: var(--_heat)" /></g>
      ${flame(19.5, 39, 1)} ${flame(28.5, 39, 0.85)} ${flame(24, 39, 1.25)}
      <rect x="14" y="39" width="20" height="3" rx="1.5" style="fill: var(--_wood)" transform="rotate(-6 24 40.5)" />
      <rect x="14" y="39" width="20" height="3" rx="1.5" style="fill: var(--_wood)" transform="rotate(6 24 40.5)" opacity="0.85" />
    `,
  },
  {
    // Krbová kamna na dřevo (podle fotky uživatele): kouřovod nahoře, tmavé tělo s dvířky a okénkem,
    // boční obklad s větráním, dole přihrádka s polény.
    id: "wood-stove",
    group: "climate",
    mdi: "mdi:fireplace",
    draw: () => svg`
      <rect x="20.5" y="0" width="7" height="11" style="fill: var(--_dark)" />
      <rect x="9" y="10.5" width="30" height="2.6" rx="0.8" style="fill: var(--_dark)" />
      <rect x="10.5" y="13" width="20.5" height="31" style="fill: var(--_dark)" />
      <rect x="31" y="13" width="7.5" height="31" style="fill: color-mix(in srgb, var(--_wood) 60%, var(--vi-color-light, #fff))" />
      <path d="M31 23 H38.5 M31 33 H38.5" style="stroke: var(--_dark)" stroke-width="0.6" />
      ${[16, 18, 20].map((y) => svg`<rect x="32.5" y="${y}" width="4.5" height="0.9" style="fill: var(--_dark)" />`)}
      <rect x="12.5" y="15.5" width="16.5" height="15" rx="1" style="fill: var(--_metal-dark)" />
      <rect x="14.5" y="17.5" width="12.5" height="8" rx="1" style="fill: var(--_dark)" />
      <g opacity="0.35"><rect class="halo" x="14.5" y="17.5" width="12.5" height="8" rx="1" style="fill: var(--_heat)" /></g>
      ${flame(18.5, 25.3, 0.55)} ${flame(23, 25.3, 0.5)} ${flame(20.8, 25.3, 0.7)}
      <circle cx="20.8" cy="28.3" r="1" fill="url(#m)" />
      <rect x="12.5" y="32" width="16.5" height="10.5" style="fill: var(--vi-color-on-light, #14161c)" />
      ${[
        [15.5, 40.5],
        [19, 40.5],
        [22.5, 40.5],
        [26, 40.5],
        [17.2, 37.3],
        [20.7, 37.3],
        [24.2, 37.3],
        [19, 34.3],
        [22.5, 34.3],
      ].map(([x, y]) => svg`<circle cx="${x}" cy="${y}" r="1.7" style="fill: var(--_wood)" /><circle cx="${x}" cy="${y}" r="0.7" fill="none" style="stroke: var(--_dark)" stroke-width="0.4" opacity="0.6" />`)}
      <rect x="7" y="44" width="34" height="2" rx="1" fill="url(#m)" />
    `,
  },
  {
    // Moderní krbová kamna (podle fotky uživatele): zaoblené světlé tělo, kouřovod, velké okno s ohněm.
    id: "stove-modern",
    group: "climate",
    mdi: "mdi:fireplace",
    draw: () => svg`
      <rect x="21" y="0" width="6" height="9" style="fill: var(--_dark)" />
      <rect x="13" y="42" width="22" height="4.6" rx="0.8" style="fill: var(--_dark)" />
      <rect x="12" y="8" width="24" height="37" rx="4" fill="url(#s)" />
      <rect x="11.5" y="8" width="25" height="3.2" rx="1.6" style="fill: var(--_dark)" />
      <rect x="15" y="11.2" width="18" height="19.5" rx="2" style="fill: var(--_dark)" />
      <rect x="17" y="13.2" width="14" height="15.5" rx="2" style="fill: var(--_metal-dark)" />
      <g opacity="0.4"><rect class="halo" x="17" y="13.2" width="14" height="15.5" rx="2" style="fill: var(--_heat)" /></g>
      ${flame(22, 28, 0.85)} ${flame(26, 28, 0.65)} ${flame(24, 28, 1.05)}
      <path d="M15 33 H33" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.7" />
    `,
  },
  {
    // Závěsný krb (podle fotky uživatele): kouřovod ze stropu, kupole s vodorovným otvorem pro oheň,
    // pod ním deska na podlaze; za ním kamenná stěna, aby vynikl.
    id: "fireplace-hanging",
    group: "climate",
    mdi: "mdi:fireplace",
    draw: () => svg`
      <ellipse cx="24" cy="44" rx="13" ry="2" style="fill: var(--_metal-dark)" />
      <rect x="22" y="0" width="4" height="17.5" style="fill: var(--_dark)" />
      <path d="M8.5 30 Q8.5 18 24 16.5 Q39.5 18 39.5 30 Q39.5 35.2 24 35.8 Q8.5 35.2 8.5 30 Z" style="fill: var(--_dark)" />
      <path d="M13.5 28.5 Q13.5 23.5 24 23.5 Q34.5 23.5 34.5 28.5 V30.2 Q24 32.2 13.5 30.2 Z" style="fill: var(--vi-color-on-light, #14161c)" />
      <g opacity="0.4"><ellipse class="halo" cx="24" cy="28" rx="10" ry="4" style="fill: var(--_heat)" /></g>
      ${flame(20, 31, 0.6)} ${flame(28, 31, 0.55)} ${flame(24, 31, 0.75)}
    `,
  },
  {
    // Nástěnný krb ve tvaru kapky (podle fotky uživatele): kouřovod, kapkovité tělo s kulatým oknem;
    // za ním kamenná stěna.
    id: "fireplace-teardrop",
    group: "climate",
    mdi: "mdi:fireplace",
    draw: () => svg`
      <rect x="21.5" y="0" width="5" height="12" style="fill: var(--_dark)" />
      <path d="M21.5 10 H26.5 C26.5 20 35 24 35 34 A11 11 0 1 1 13 34 C13 24 21.5 20 21.5 10 Z" style="fill: var(--_dark)" />
      <circle cx="24" cy="35" r="7.6" style="fill: var(--vi-color-on-light, #14161c)" />
      <circle cx="24" cy="35" r="7.6" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.8" />
      <g opacity="0.4"><circle class="halo" cx="24" cy="36" r="6" style="fill: var(--_heat)" /></g>
      ${flame(22, 40.5, 0.7)} ${flame(26.3, 40.5, 0.55)} ${flame(24, 40.5, 0.85)}
      <rect x="31.2" y="33.5" width="1.2" height="3.5" rx="0.6" fill="url(#m)" />
    `,
  },


  // ---------- bazén a voda ----------
  {
    // Bazén: okraj, voda s vlnkami a žebřík; zapnutý (filtrace, ohřev) má pohyblivé vlny.
    id: "pool",
    group: "climate",
    mdi: "mdi:pool",
    aliases: ["mdi:pool", "mdi:pool-thermometer"],
    draw: () => svg`
      <rect x="3" y="24" width="42" height="19" rx="3" style="fill: var(--_metal-dark)" opacity="0.5" />
      <rect x="5" y="27" width="38" height="14" rx="2" style="fill: var(--_cold)" opacity="0.45" />
      ${[31, 36].map(
        (y, i) => svg`<path class="pulse ${i ? "d2" : ""}" d="M8 ${y} q2.5 -2 5 0 t5 0 t5 0 t5 0 t5 0 t5 0" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="1.2" stroke-linecap="round" />`,
      )}
      <path d="M31 30 V12 Q31 8 35 8 Q39 8 39 12 M37 30 V14 Q37 10 41 10 Q45 10 45 14" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.6" stroke-linecap="round" />
      <path d="M31 18 H37 M31 24 H37" style="stroke: var(--_metal-light)" stroke-width="1.4" />
    `,
  },
  {
    // Čerpadlo (bazén, studna): motor s žebry a skříň s oběžným kolem, které se točí.
    id: "pump",
    group: "climate",
    mdi: "mdi:pump",
    aliases: ["mdi:pump", "mdi:pump-off", "mdi:water-pump", "mdi:water-pump-off"],
    draw: () => svg`
      <rect x="32" y="4" width="5" height="12" fill="url(#m)" />
      <rect x="4" y="18" width="28" height="17" rx="4" fill="url(#s)" />
      ${[8, 12, 16, 20].map((x) => svg`<rect x="${x}" y="18" width="1.2" height="16" style="fill: var(--_metal-dark)" opacity="0.45" />`)}
      <circle cx="34.5" cy="26" r="10" fill="url(#m)" />
      <circle cx="34.5" cy="26" r="7" style="fill: var(--_dark)" />
      <g class="spin">
        ${[0, 60, 120, 180, 240, 300].map((a) => svg`<path d="M34.5 26 Q36.5 23 34.5 19.5" fill="none" style="stroke: var(--_cold)" stroke-width="1.4" stroke-linecap="round" transform="rotate(${a} 34.5 26)" />`)}
      </g>
      <rect x="6" y="34" width="34" height="3" rx="1.5" fill="url(#m)" />
      ${led(9, 22)}
    `,
  },
  {
    // Zavlažování: postřikovač v trávníku, zapnutý stříká oblouky vody.
    id: "sprinkler",
    group: "climate",
    mdi: "mdi:sprinkler",
    aliases: ["mdi:sprinkler", "mdi:sprinkler-variant", "mdi:sprinkler-fire", "mdi:watering-can", "mdi:watering-can-outline"],
    draw: () => svg`
      <path class="pulse" d="M24 32 Q15 10 5 26 M24 32 Q33 10 43 26" fill="none" style="stroke: var(--_cold)" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2.4 2" />
      <path class="pulse d2" d="M24 32 Q19 16 12 30 M24 32 Q29 16 36 30" fill="none" style="stroke: var(--_cold)" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="2 2" />
      <rect x="21" y="32" width="6" height="9" rx="1.5" fill="url(#m)" />
      <rect x="22.5" y="29.5" width="3" height="3" rx="1" style="fill: var(--_dark)" />
      ${[1, 6, 11, 16, 28, 33, 38, 43].map(
        (x, i) => svg`<path d="M${x} 45 l0.8 -${3.5 + (i % 3)} l0.8 ${3.5 + (i % 3)} l0.9 -${2.8 + (i % 2)} l0.8 ${2.8 + (i % 2)} l0.8 -${3.2 + (i % 3) * 0.5} l0.8 ${3.2 + (i % 3) * 0.5}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.9" stroke-linejoin="round" opacity="0.8" />`,
      )}
      <path d="M2 45 H46" style="stroke: var(--_metal-light)" stroke-width="0.8" opacity="0.6" />
    `,
  },
  {
    // Ventil na trubce: otevřený pouští vodu (kapky proudí trubkou).
    id: "water-valve",
    group: "climate",
    mdi: "mdi:valve",
    aliases: ["mdi:valve", "mdi:valve-open", "mdi:valve-closed", "mdi:pipe-valve", "mdi:water"],
    draw: () => svg`
      <rect x="2" y="24" width="44" height="9" rx="2" fill="url(#m)" />
      <rect x="17" y="21" width="14" height="15" rx="3" fill="url(#s)" />
      <rect x="23" y="12" width="2" height="9" fill="url(#m)" />
      <rect x="14" y="9.5" width="20" height="3.5" rx="1.75" style="fill: var(--_on)" opacity="0.85" />
      ${[6, 11, 36, 41].map(
        (x, i) => svg`<circle class="pulse ${i % 2 ? "d2" : ""}" cx="${x}" cy="28.5" r="1.5" style="fill: var(--_cold)" />`,
      )}
    `,
  },
  {
    // Rekuperační jednotka (9. 12. 2026): skříň s křížovým výměníkem uprostřed, dole dva ventilátory
    // (přívod a odtah), které se točí, když jednotka větrá; nahoře čtyři hrdla vzduchovodů.
    id: "hrv",
    group: "climate",
    mdi: "mdi:hvac",
    aliases: ["mdi:hvac", "mdi:air-filter"],
    draw: () => svg`
      ${[9, 17, 31, 39].map((x) => svg`<rect x="${x - 2.6}" y="3" width="5.2" height="5" rx="1" fill="url(#m)" />`)}
      <rect x="4" y="7" width="40" height="36" rx="3.5" fill="url(#s)" />
      <path d="M24 10.5 L34 20.5 L24 30.5 L14 20.5 Z" style="fill: var(--_metal-dark)" />
      <path d="M24 10.5 L34 20.5 L24 30.5 L14 20.5 Z M17 17.5 L27 27.5 M20 14.5 L30 24.5 M17 23.5 L27 13.5 M20 26.5 L30 16.5" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.8" opacity="0.8" />
      <circle cx="12.5" cy="36" r="4.6" style="fill: var(--_metal-dark)" />
      <circle cx="35.5" cy="36" r="4.6" style="fill: var(--_metal-dark)" />
      ${blades(12.5, 36, 4, 3)}
      ${blades(35.5, 36, 4, 3)}
      ${hub(12.5, 36, 1.2)}
      ${hub(35.5, 36, 1.2)}
      ${led(24, 38)}
    `,
  },
  {
    // Vzduchové vyústění (talířový ventil): kruhová mřížka se středovým talířem; zapnuté = proudí vzduch.
    id: "air-vent",
    group: "climate",
    mdi: "mdi:air-filter",
    aliases: ["mdi:hvac-off"],
    draw: () => svg`
      <circle cx="24" cy="24" r="19" fill="url(#s)" />
      <circle cx="24" cy="24" r="19" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.2" opacity="0.8" />
      <circle cx="24" cy="24" r="14" style="fill: var(--_metal-dark)" />
      ${[0, 45, 90, 135].map((a) => svg`<path d="M24 10 V38" style="stroke: var(--_metal-light)" stroke-width="0.8" opacity="0.5" transform="rotate(${a} 24 24)" />`)}
      <circle cx="24" cy="24" r="8.5" fill="url(#m)" />
      <circle class="bulb" cx="24" cy="24" r="3" style="fill: var(--_on)" />
      ${[0, 1, 2].map((i) => svg`<path class="pulse ${i % 2 ? "d2" : ""}" d="M${16 + i * 8} 46 q2 -2 0 -4" fill="none" style="stroke: var(--_cold)" stroke-width="1.3" stroke-linecap="round" />`)}
    `,
  },
  {
    // Talířový ventil z boku (9. 12. 2026, koment 645 a obrázek): hrdlo z potrubí, široký kovový
    // límec, pod ním na krátkém dříku talíř; zapnutý = pod talířem proudí vzduch (šipky).
    id: "air-valve",
    group: "climate",
    mdi: "mdi:air-filter",
    aliases: [],
    draw: () => svg`
      <rect x="19" y="3" width="10" height="9" rx="1.5" fill="url(#m)" />
      <path d="M12 12 H36 Q38.5 12 38.5 14.5 L40 18 Q40.5 20 38 20 H10 Q7.5 20 8 18 L9.5 14.5 Q9.5 12 12 12 Z" fill="url(#s)" />
      <path d="M12 12.6 H36" style="stroke: var(--_metal-light)" stroke-width="0.9" opacity="0.7" />
      <rect x="22.6" y="20" width="2.8" height="4" fill="url(#m)" />
      <path d="M8.5 24.5 Q24 22.6 39.5 24.5 Q40.5 27.2 38 27.6 Q24 28.8 10 27.6 Q7.5 27.2 8.5 24.5 Z" fill="url(#m)" />
      <path d="M11 25 Q24 23.6 37 25" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.8" opacity="0.8" />
      <g class="varrows">${[0, 1, 2].map((i) => svg`<path class="pulse ${i % 2 ? "d2" : ""}" d="M${12 + i * 12} 33 v9 m-2.6 -2.8 l2.6 2.8 l2.6 -2.8" fill="none" style="stroke: var(--vi-icon-arrow-color, var(--_cold))" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />`)}</g>
    `,
  },
  {
    // Ventilátor ve vzduchovodu (koment 648): kruhová skříň s lopatkami, točí se, když běží (rychlost podle výkonu).
    id: "duct-fan",
    group: "climate",
    mdi: "mdi:fan",
    aliases: [],
    draw: () => svg`
      <circle cx="24" cy="24" r="20" fill="url(#s)" />
      <circle cx="24" cy="24" r="16" style="fill: var(--_metal-dark)" />
      ${blades(24, 24, 14, 5)}
      <circle cx="24" cy="24" r="16" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.9" opacity="0.8" />
      ${hub(24, 24, 3.4)}
      <circle class="bulb" cx="24" cy="24" r="1.5" style="fill: var(--_on)" />
    `,
  },
  {
    // Klapka (bypass, koment 648): kruhový rám a list klapky; zapnuto = otevřeno, list se plynule otočí.
    id: "damper",
    group: "climate",
    mdi: "mdi:valve",
    aliases: [],
    draw: () => svg`
      <circle cx="24" cy="24" r="20" fill="url(#s)" />
      <circle cx="24" cy="24" r="16" style="fill: var(--_metal-dark)" />
      <g class="flap">
        <rect x="9" y="22" width="30" height="4" rx="2" fill="url(#m)" />
      </g>
      <circle cx="24" cy="24" r="16" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.9" opacity="0.8" />
      <circle cx="24" cy="24" r="3" fill="url(#m)" />
      <circle class="bulb" cx="24" cy="24" r="1.3" style="fill: var(--_on)" />
    `,
  },
  {
    // Filtr ve vzduchovodu: rámeček se šikmou výplní.
    id: "duct-filter",
    group: "climate",
    mdi: "mdi:air-filter",
    aliases: [],
    draw: () => svg`
      <rect x="13" y="4" width="22" height="40" rx="3" fill="url(#s)" />
      <rect x="16" y="7" width="16" height="34" rx="1.5" style="fill: var(--_metal-dark)" />
      ${[0, 1, 2, 3, 4, 5].map((i) => svg`<path d="M16 ${12 + i * 6} L32 ${6 + i * 6}" style="stroke: var(--_metal-light)" stroke-width="1.2" opacity="0.7" />`)}
    `,
  },
  {
    // Talířový ventil shora (koment 664: do půdorysu): kruhový talíř se středem, šipky dokola – ven (fouká)
    // nebo dovnitř (odsává, --vi-icon-arrows: -1).
    id: "air-valve-top",
    group: "climate",
    mdi: "mdi:air-filter",
    aliases: [],
    draw: () => svg`
      <circle cx="24" cy="24" r="12" fill="url(#s)" />
      <circle cx="24" cy="24" r="12" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.9" opacity="0.8" />
      <circle cx="24" cy="24" r="7.5" fill="url(#m)" />
      <circle cx="24" cy="24" r="2.4" style="fill: var(--_metal-dark)" />
      <g class="vout">${[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => svg`<path class="pulse ${i % 2 ? "d2" : ""}" d="M24 9.5 V3.5 m-2.4 2.6 l2.4 -2.6 l2.4 2.6" fill="none" style="stroke: var(--vi-icon-arrow-color, var(--_cold))" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" transform="rotate(${a} 24 24)" />`)}</g>
      <g class="vin">${[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => svg`<path class="pulse ${i % 2 ? "d2" : ""}" d="M24 3.5 V9.5 m-2.4 -2.6 l2.4 2.6 l2.4 -2.6" fill="none" style="stroke: var(--vi-icon-arrow-color, var(--_cold))" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" transform="rotate(${a} 24 24)" />`)}</g>
    `,
  },
];
