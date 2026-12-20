// Sonoff, doplnění na 80 ikon (podle uživatele): relé BASIC, MINI, ZBMINI, DUAL, 4CH, POW a TH,
// moduly na DIN lištu (SPM, POW Origin, TH Origin), Elite s displejem, zásuvky, nástěnné
// vypínače T0, T3, TX Ultimate, M5, NSPanel a ovladače, senzory SNZB a RF, huby a dongly,
// žárovky a pásek, kamery, hlavice a ventil. Vlastní kresby podle typického tvaru; podobné
// moduly rozlišuje nápis modelu. Přechody m, s, g, k, b, h jsou v catalog.ts.
import { svg, type SVGTemplateResult } from "lit";
import type { IconDef } from "./catalog";
import { brandDef, dinBox, drips, gradient, led, relayBox, shadow, socketHoles, text, touchPanel, waves } from "./brand-helpers";
import { strip } from "./hue-strips";
import { bulb, filamentBulb, screwBase } from "./lights";

const def = brandDef("Sonoff");
const INK = "var(--vi-color-on-light, #14161c)";

/** BASIC / POW: dlouhá bílá krabička s kabelovými vývodkami na koncích. */
const basic = (label: string) => svg`
  <path d="M2 21 H7 V27 H2 Z M41 21 H46 V27 H41 Z" fill="url(#m)" />
  ${shadow(svg`<rect x="6" y="16" width="36" height="16" rx="3" />`)}
  <rect x="6" y="16" width="36" height="16" rx="3" fill="url(#s)" />
  ${text(22, 26, 4.6, label, 700, INK)}
  <circle cx="36" cy="24" r="2" style="fill: var(--_metal-dark)" opacity="0.5" />
  ${led(36, 24, 0.8)}`;
const mini = (label: string, w = 22) => relayBox("SONOFF", label, { w, h: 24, n: 4, light: true, button: true });
const zb = (label: string) => relayBox("SONOFF", label, { w: 20, h: 20, n: 3, light: true });

/** Elite (POW, TH): bílá krabička s kulatým displejem. */
const elite = (value: string) => svg`
  ${shadow(svg`<rect x="9" y="6" width="30" height="36" rx="4" />`)}
  <rect x="9" y="6" width="30" height="36" rx="4" fill="url(#s)" />
  <circle cx="24" cy="21" r="9.5" style="fill: var(--_dark)" />
  <g class="shade-lit">${text(24, 23.6, 6, value, 700, "var(--_cold)")}</g>
  <rect x="17" y="34" width="14" height="3" rx="1.5" style="fill: var(--_metal-dark)" opacity="0.5" />`;

/** Zástrčková zásuvka: kulatá (round) nebo hranatá. */
const plug = (round: boolean, energy = false) => svg`
  ${shadow(round ? svg`<circle cx="24" cy="24" r="16" />` : svg`<rect x="9" y="9" width="30" height="30" rx="6" />`)}
  ${round ? svg`<circle cx="24" cy="24" r="16" fill="url(#s)" />` : svg`<rect x="9" y="9" width="30" height="30" rx="6" fill="url(#s)" />`}
  <circle cx="24" cy="25" r="9" style="fill: var(--_metal-dark)" opacity="0.35" />
  ${socketHoles(24, 25, 3.6)}
  ${energy ? svg`<circle class="shade-lit" cx="24" cy="25" r="10.5" fill="none" style="stroke: var(--_on)" stroke-width="1" />` : led(24, 12, 0.8)}`;

/** Mechanický vypínač M5: kolébky s kontrolkou. */
const m5 = (gangs: number) => {
  const w = 28 / gangs;
  return svg`
    ${shadow(svg`<rect x="6" y="6" width="36" height="36" rx="3" />`)}
    <rect x="6" y="6" width="36" height="36" rx="3" fill="url(#s)" />
    ${Array.from({ length: gangs }, (_, i) => svg`
      <rect x="${10 + i * w + 0.6}" y="10" width="${w - 1.2}" height="28" rx="1.5" fill="url(#g)" />
      ${led(10 + i * w + w / 2, 34, 0.7)}`)}`;
};

/** Malé senzory Zigbee (SNZB): bílý tvar a symbol. */
const sensor = (shape: SVGTemplateResult, extra: SVGTemplateResult = svg``) => svg`${shape}${extra}`;
const doorPair = (big: number) => svg`
  <rect x="4" y="4" width="3" height="40" style="fill: var(--_metal-dark)" opacity="0.6" />
  ${shadow(svg`<rect x="10" y="${24 - big / 2}" width="11" height="${big}" rx="2.5" />`)}
  <rect x="10" y="${24 - big / 2}" width="11" height="${big}" rx="2.5" fill="url(#s)" />
  ${led(15.5, 24 - big / 2 + 4)}
  <g class="slide" style="--d: 9px">
    <rect x="23" y="17" width="5.5" height="14" rx="1.8" fill="url(#s)" />
    <rect x="31" y="4" width="13" height="40" style="fill: var(--_metal-dark)" opacity="0.35" />
  </g>`;
const motion = (round: boolean) => svg`
  ${waves(24, 22, 14)}
  <rect x="22" y="31" width="4" height="6" fill="url(#m)" />
  ${round ? svg`<circle cx="24" cy="22" r="11" fill="url(#s)" />` : svg`<rect x="13" y="11" width="22" height="22" rx="4" fill="url(#s)" />`}
  <circle cx="24" cy="22" r="6" fill="url(#g)" />
  <rect x="20" y="36" width="8" height="6" rx="1.5" fill="url(#s)" />`;
const tempBox = (lcd: boolean, size = 26) => {
  const x = 24 - size / 2;
  return svg`
    ${shadow(svg`<rect x="${x}" y="${x}" width="${size}" height="${size}" rx="4" />`)}
    <rect x="${x}" y="${x}" width="${size}" height="${size}" rx="4" fill="url(#s)" />
    ${lcd
      ? svg`<rect x="${x + 3}" y="${x + 3}" width="${size - 6}" height="${size - 6}" rx="1.5" style="fill: var(--_metal-light)" opacity="0.85" />
        ${text(24, 24, size * 0.27, "21.3", 700, INK)}${text(24, 24 + size * 0.24, size * 0.18, "48%", 500, INK)}`
      : svg`<path d="M24 ${x + 6} V${x + size - 9}" style="stroke: var(--_heat)" stroke-width="2" stroke-linecap="round" /><circle cx="24" cy="${x + size - 8}" r="2.6" style="fill: var(--_heat)" />`}`;
};
const button = (round: boolean) => svg`
  ${shadow(round ? svg`<circle cx="24" cy="24" r="14" />` : svg`<rect x="10" y="10" width="28" height="28" rx="6" />`)}
  ${round ? svg`<circle cx="24" cy="24" r="14" fill="url(#s)" />` : svg`<rect x="10" y="10" width="28" height="28" rx="6" fill="url(#s)" />`}
  <circle cx="24" cy="24" r="8" fill="url(#g)" />
  <circle class="shade-lit" cx="24" cy="24" r="8" fill="none" style="stroke: var(--_on)" stroke-width="0.9" />`;
/** Sonda na kabelu (teplota, půdní vlhkost). */
const probe = (soil: boolean) => svg`
  <rect x="6" y="6" width="14" height="10" rx="2" fill="url(#s)" />
  <path d="M13 16 Q13 30 26 30 H32" fill="none" style="stroke: var(--_dark)" stroke-width="1.6" />
  ${soil
    ? svg`<rect x="0" y="36" width="48" height="10" style="fill: var(--_metal-dark)" opacity="0.4" /><rect x="31" y="27" width="6" height="16" rx="1" style="fill: var(--_dark)" /><path d="M32.5 34 V44 M35.5 34 V44" style="stroke: url(#m)" stroke-width="1.2" />`
    : svg`<rect x="31" y="28" width="13" height="4" rx="2" fill="url(#m)" />`}`;
/** USB dongle (Zigbee). */
const dongle = (antenna: boolean) => svg`
  ${antenna ? svg`<rect x="22.5" y="2" width="3" height="16" rx="1.5" style="fill: var(--_dark)" />` : svg``}
  ${shadow(svg`<rect x="17" y="16" width="14" height="22" rx="2" />`)}
  <rect x="17" y="16" width="14" height="22" rx="2" fill="url(#s)" />
  <rect x="19" y="38" width="10" height="7" fill="url(#m)" />
  ${led(24, 22)}`;
/** Kamera Sonoff: bílé tělo s černým čelem. */
const cam = (pan: boolean) => svg`
  ${pan
    ? svg`<rect x="12" y="32" width="24" height="12" rx="4" fill="url(#s)" /><circle cx="24" cy="21" r="12" fill="url(#s)" /><rect x="15" y="16" width="18" height="10" rx="5" style="fill: var(--_dark)" />`
    : svg`<rect x="19" y="34" width="10" height="10" rx="2" fill="url(#s)" /><rect x="12" y="8" width="24" height="27" rx="7" fill="url(#s)" /><rect x="15" y="12" width="18" height="18" rx="5" style="fill: var(--_dark)" />`}
  <circle cx="24" cy="${pan ? 21 : 21}" r="3" style="fill: var(--_metal-dark)" />
  <circle cx="24" cy="21" r="1.1" style="fill: var(--_metal-light)" />
  <circle class="pulse" cx="${pan ? 30 : 30}" cy="${pan ? 18 : 15}" r="0.7" style="fill: var(--_on)" />`;

export const BRANDS_SONOFF: IconDef[] = [
  // ---------- relé do krabičky a za vypínač ----------
  def("sonoff-basic-r2", "BASICR2", "mdi:electric-switch", () => basic("BASICR2")),
  def("sonoff-basic-r3", "BASICR3", "mdi:electric-switch", () => basic("BASICR3")),
  def("sonoff-basic-r4", "BASICR4", "mdi:electric-switch", () => basic("BASICR4")),
  def("sonoff-pow-r2", "POWR2", "mdi:meter-electric", () => basic("POWR2")),
  def("sonoff-pow-r3", "POWR3", "mdi:meter-electric", () => basic("POWR3")),
  def("sonoff-mini-r2", "MINIR2", "mdi:electric-switch", () => mini("MINIR2")),
  def("sonoff-mini-r3", "MINIR3", "mdi:electric-switch", () => mini("MINIR3")),
  def("sonoff-mini-r4", "MINIR4", "mdi:electric-switch", () => mini("MINIR4", 18)),
  def("sonoff-mini-r4m", "MINIR4M (Matter)", "mdi:electric-switch", () => mini("R4M", 18)),
  def("sonoff-mini-d", "MINI-D (dimmer)", "mdi:brightness-6", () => mini("MINI-D")),
  def("sonoff-zbmini", "ZBMINI", "mdi:electric-switch", () => zb("ZBMINI")),
  def("sonoff-zbmini-l2", "ZBMINIL2 (no neutral)", "mdi:electric-switch", () => zb("ZBML2")),
  def("sonoff-zbmini-r2", "ZBMINIR2", "mdi:electric-switch", () => zb("ZBMR2")),
  def("sonoff-zbrbs", "MINI-ZBRBS (roller shutter)", "mdi:window-shutter", () => zb("ZBRBS")),
  def("sonoff-dual-r3", "DUALR3", "mdi:electric-switch", () => relayBox("SONOFF", "DUALR3", { w: 30, n: 6, light: true, button: true })),
  def("sonoff-dual-r3-lite", "DUALR3 Lite", "mdi:electric-switch", () => relayBox("SONOFF", "DUAL Lite", { w: 30, n: 6, light: true })),
  def("sonoff-4ch-r3", "4CHR3", "mdi:electric-switch", () => relayBox("SONOFF", "4CHR3", { w: 36, h: 28, n: 8, light: true })),
  def("sonoff-4ch-pro", "4CHPROR3", "mdi:electric-switch", () => relayBox("SONOFF", "4CH PRO", { w: 36, h: 28, n: 8, light: true, button: true })),
  def("sonoff-sv", "SV (safe voltage)", "mdi:electric-switch", () => relayBox("SONOFF", "SV", { w: 20, h: 26, n: 4, light: true })),
  def("sonoff-d1", "D1 dimmer", "mdi:brightness-6", () => relayBox("SONOFF", "D1", { w: 26, h: 22, n: 4, light: true })),

  // ---------- DIN lišta a Elite ----------
  def("sonoff-pow-origin", "POW Origin (POWR316)", "mdi:meter-electric", () => dinBox("POWR316", 22, { light: true })),
  def("sonoff-th-origin", "TH Origin (THR316)", "mdi:thermometer", () => dinBox("THR316", 22, { light: true })),
  def("sonoff-pow-elite", "POW Elite (POWR320D)", "mdi:meter-electric", () => elite("2.1kW")),
  def("sonoff-th-elite", "TH Elite (THR320D)", "mdi:thermometer", () => elite("21.5°")),
  def("sonoff-spm-main", "SPM-Main", "mdi:meter-electric", () => dinBox("SPM", 26, { light: true, display: true })),
  def("sonoff-spm-4relay", "SPM-4Relay", "mdi:electric-switch", () => dinBox("4Relay", 30, { light: true })),
  def("sonoff-pow-ct", "POWCT", "mdi:current-ac", () => svg`
    ${dinBox("POWCT", 20, { light: true })}
    <circle cx="40" cy="38" r="5" fill="none" style="stroke: var(--_dark)" stroke-width="2.6" />
    <path d="M34 31 L36 34" style="stroke: var(--_dark)" stroke-width="1" />`),

  // ---------- zásuvky ----------
  def("sonoff-s26r2", "S26R2 (EU plug)", "mdi:power-socket-eu", () => plug(true)),
  def("sonoff-s40", "S40 iPlug", "mdi:power-socket-eu", () => plug(false)),
  def("sonoff-s60", "S60 (energy monitoring)", "mdi:power-socket-eu", () => plug(true, true)),
  def("sonoff-s60zb", "S60ZBTPF (Zigbee)", "mdi:power-socket-eu", () => plug(false, true)),
  def("sonoff-iw101", "IW101 wall socket", "mdi:power-socket-eu", () => svg`
    ${shadow(svg`<rect x="6" y="6" width="36" height="36" rx="3" />`)}
    <rect x="6" y="6" width="36" height="36" rx="3" fill="url(#s)" />
    <circle cx="24" cy="26" r="10" style="fill: var(--_metal-dark)" opacity="0.35" />
    ${socketHoles(24, 26, 4)}
    <rect x="18" y="9" width="12" height="4" rx="2" fill="url(#g)" />
    ${led(24, 11, 0.6)}`),
  def("sonoff-s55", "S55 waterproof socket", "mdi:power-socket-eu", () => svg`
    ${shadow(svg`<rect x="8" y="6" width="32" height="38" rx="4" />`)}
    <rect x="8" y="6" width="32" height="38" rx="4" style="fill: var(--_metal-dark)" />
    <rect x="11" y="16" width="26" height="25" rx="3" fill="url(#s)" />
    ${socketHoles(24, 29, 4)}
    <path d="M10 15 Q24 4 38 15" fill="none" style="stroke: url(#s)" stroke-width="2.4" />
    ${led(24, 10, 0.7)}`),

  // ---------- nástěnné vypínače ----------
  def("sonoff-t0-1", "TX T0 (1 gang)", "mdi:light-switch", () => touchPanel(1)),
  def("sonoff-t0-2", "TX T0 (2 gang)", "mdi:light-switch", () => touchPanel(2)),
  def("sonoff-t0-3", "TX T0 (3 gang)", "mdi:light-switch", () => touchPanel(3)),
  def("sonoff-t3-1", "TX T3 (1 gang, black)", "mdi:light-switch", () => touchPanel(1, { dark: true })),
  def("sonoff-t3-2", "TX T3 (2 gang, black)", "mdi:light-switch", () => touchPanel(2, { dark: true })),
  def("sonoff-t3-3", "TX T3 (3 gang, black)", "mdi:light-switch", () => touchPanel(3, { dark: true })),
  // TX Ultimate: černé sklo se světelným pruhem kolem a 4 dotykovými zónami.
  def("sonoff-tx-ultimate", "TX Ultimate", "mdi:light-switch", () => svg`
    ${gradient("txu")}
    ${touchPanel(4, { dark: true })}
    <rect class="shade-lit" x="8" y="8" width="32" height="32" rx="2" fill="none" style="stroke: url(#txu)" stroke-width="1.2" />`),
  def("sonoff-m5-1", "M5 (1 gang)", "mdi:light-switch", () => m5(1)),
  def("sonoff-m5-2", "M5 (2 gang)", "mdi:light-switch", () => m5(2)),
  def("sonoff-m5-3", "M5 (3 gang)", "mdi:light-switch", () => m5(3)),
  // NSPanel (EU): čtvercový panel s displejem a dvěma tlačítky dole.
  def("sonoff-nspanel-eu", "NSPanel (EU)", "mdi:tablet-dashboard", () => svg`
    ${shadow(svg`<rect x="6" y="6" width="36" height="36" rx="3" />`)}
    <rect x="6" y="6" width="36" height="36" rx="3" style="fill: var(--_dark)" />
    <rect x="9" y="9" width="30" height="20" rx="1.4" style="fill: var(--_metal-dark)" />
    <g class="shade-lit"><rect x="9" y="9" width="30" height="20" rx="1.4" fill="url(#k)" opacity="0.6" />${text(24, 22, 7, "22°", 600, INK)}</g>
    <path d="M24 31 V39" style="stroke: var(--_metal-dark)" stroke-width="0.6" />
    ${led(15, 35, 0.7)}${led(33, 35, 0.7)}`),
  def("sonoff-nspanel-pro-120", "NSPanel Pro 120", "mdi:tablet-dashboard", () => svg`
    ${shadow(svg`<rect x="10" y="3" width="28" height="42" rx="3" />`)}
    <rect x="10" y="3" width="28" height="42" rx="3" fill="url(#s)" />
    <rect x="13" y="6" width="22" height="36" rx="1.6" style="fill: var(--_dark)" />
    ${[[14.5, 8], [24.5, 8], [14.5, 18], [24.5, 18], [14.5, 28], [24.5, 28]].map(([x, y], i) => svg`
      <rect x="${x}" y="${y}" width="9" height="9" rx="1.2" style="fill: var(--_metal-dark)" />
      <rect class="${i % 2 ? "shade-lit" : "bulb"}" x="${x}" y="${y}" width="9" height="9" rx="1.2" style="fill: var(--_on)" opacity="0.75" />`)}`),
  // SwitchMan R5: ovladač scén se šesti tlačítky.
  def("sonoff-r5", "SwitchMan R5 scene controller", "mdi:remote", () => svg`
    ${shadow(svg`<rect x="9" y="6" width="30" height="36" rx="4" />`)}
    <rect x="9" y="6" width="30" height="36" rx="4" fill="url(#s)" />
    ${[0, 1, 2].map((r) => [0, 1].map((c) => svg`<rect x="${12 + c * 12.5}" y="${9 + r * 11}" width="11.5" height="10" rx="1.5" fill="url(#g)" />`))}
    ${led(24, 39.5, 0.6)}`),
  def("sonoff-s-mate", "S-MATE (switch mate)", "mdi:gesture-tap-button", () => relayBox("SONOFF", "S-MATE", { w: 22, h: 22, n: 3, light: true })),
  def("sonoff-rm433", "RM433 remote", "mdi:remote", () => svg`
    ${shadow(svg`<rect x="14" y="4" width="20" height="40" rx="5" />`)}
    <rect x="14" y="4" width="20" height="40" rx="5" fill="url(#s)" />
    ${[0, 1, 2, 3].map((r) => [0, 1].map((c) => svg`<circle cx="${20 + c * 8}" cy="${12 + r * 7}" r="2.4" fill="url(#g)" />`))}
    ${led(24, 39, 0.6)}`),

  // ---------- senzory ----------
  def("sonoff-snzb-01", "SNZB-01 wireless button", "mdi:gesture-tap-button", () => button(true)),
  def("sonoff-snzb-01p", "SNZB-01P wireless button", "mdi:gesture-tap-button", () => button(false)),
  def("sonoff-snzb-02", "SNZB-02 temperature sensor", "mdi:thermometer", () => tempBox(false, 22)),
  def("sonoff-snzb-02d", "SNZB-02D (LCD)", "mdi:thermometer", () => tempBox(true, 30)),
  def("sonoff-snzb-02p", "SNZB-02P temperature sensor", "mdi:thermometer", () => tempBox(false, 18)),
  def("sonoff-snzb-03", "SNZB-03 motion sensor", "mdi:motion-sensor", () => motion(true)),
  def("sonoff-snzb-03p", "SNZB-03P motion sensor", "mdi:motion-sensor", () => motion(false)),
  def("sonoff-snzb-04", "SNZB-04 door/window sensor", "mdi:door-sensor", () => doorPair(26)),
  def("sonoff-snzb-04p", "SNZB-04P door/window sensor", "mdi:door-sensor", () => doorPair(20)),
  def("sonoff-snzb-05p", "SNZB-05P water leak sensor", "mdi:water-alert", () => svg`
    ${drips([[16, 10], [32, 12]])}
    <rect x="13" y="22" width="22" height="16" rx="5" fill="url(#s)" />
    <rect x="15" y="36" width="18" height="3" rx="1" style="fill: var(--_metal-dark)" />
    ${led(24, 27)}
    <rect x="0" y="42" width="48" height="1.6" rx="0.8" style="fill: var(--_metal-dark)" opacity="0.6" />`),
  def("sonoff-snzb-06p", "SNZB-06P presence sensor", "mdi:account-eye", () => svg`
    ${waves(24, 22, 14)}
    ${sensor(svg`<rect x="12" y="10" width="24" height="24" rx="12" fill="url(#s)" /><rect x="18" y="16" width="12" height="12" rx="6" style="fill: var(--_metal-dark)" opacity="0.5" />`)}
    <rect x="21" y="34" width="6" height="8" rx="1.5" fill="url(#s)" />
    ${led(24, 22, 0.8)}`),
  def("sonoff-dw2-rf", "DW2-RF door sensor", "mdi:door-sensor", () => doorPair(30)),
  def("sonoff-pir3-rf", "PIR3-RF motion sensor", "mdi:motion-sensor", () => svg`
    ${waves(24, 22, 14)}
    <rect x="14" y="8" width="20" height="30" rx="4" fill="url(#s)" />
    <path d="M17 16 Q24 10 31 16 V22 Q24 26 17 22 Z" fill="url(#g)" />
    ${led(24, 32, 0.7)}`),
  def("sonoff-ths01", "THS01 temperature/humidity probe", "mdi:thermometer-probe", () => probe(false)),
  def("sonoff-ms01", "MS01 soil moisture sensor", "mdi:water-percent", () => probe(true)),
  def("sonoff-wts01", "WTS01 waterproof temperature sensor", "mdi:thermometer-water", () => svg`
    <path d="M24 22 V36" style="stroke: var(--_dark)" stroke-width="1.4" />
    <rect x="21" y="34" width="6" height="10" rx="3" fill="url(#m)" />
    ${tempBox(false, 22)}`),

  // ---------- huby a dongly ----------
  def("sonoff-zbbridge-pro", "ZBBridge-P (Zigbee bridge Pro)", "mdi:router-wireless", () => svg`
    ${shadow(svg`<rect x="10" y="10" width="28" height="28" rx="6" />`)}
    <rect x="10" y="10" width="28" height="28" rx="6" fill="url(#s)" />
    ${text(24, 26, 4.6, "SONOFF", 700, INK)}
    ${[18, 24, 30].map((x) => led(x, 33, 0.7))}`),
  def("sonoff-zbbridge-u", "ZBBridge-U (Zigbee bridge Ultra)", "mdi:router-wireless", () => svg`
    <rect x="22.5" y="3" width="3" height="12" rx="1.5" style="fill: var(--_dark)" />
    ${shadow(svg`<rect x="8" y="14" width="32" height="24" rx="5" />`)}
    <rect x="8" y="14" width="32" height="24" rx="5" fill="url(#s)" />
    ${[16, 22, 28, 34].map((x) => led(x, 32, 0.7))}`),
  def("sonoff-zbdongle-e", "ZBDongle-E (USB)", "mdi:usb", () => dongle(true)),
  def("sonoff-zbdongle-p", "ZBDongle-P (USB)", "mdi:usb", () => dongle(false)),
  def("sonoff-micro", "Micro USB smart adaptor", "mdi:usb-port", () => svg`
    <rect x="4" y="20" width="10" height="8" fill="url(#m)" />
    ${shadow(svg`<rect x="13" y="16" width="20" height="16" rx="3" />`)}
    <rect x="13" y="16" width="20" height="16" rx="3" fill="url(#s)" />
    <rect x="33" y="19" width="9" height="10" rx="1" style="fill: var(--_dark)" />
    ${led(23, 24, 0.8)}`),
  def("sonoff-ihost","iHost smart home hub", "mdi:server-network", () => svg`
    ${shadow(svg`<rect x="8" y="10" width="32" height="30" rx="8" />`)}
    <rect x="8" y="10" width="32" height="30" rx="8" fill="url(#s)" />
    <rect x="12" y="15" width="24" height="3" rx="1.5" style="fill: var(--_metal-dark)" opacity="0.5" />
    <rect class="bulb" x="12" y="15" width="24" height="3" rx="1.5" style="fill: var(--_on)" />
    ${text(24, 31, 5, "iHost", 700, INK)}`),
  def("sonoff-rf-bridge", "RF Bridge R2", "mdi:radio-tower", () => svg`
    ${waves(24, 16, 10, 4)}
    ${shadow(svg`<rect x="10" y="18" width="28" height="22" rx="5" />`)}
    <rect x="10" y="18" width="28" height="22" rx="5" fill="url(#s)" />
    ${text(24, 31, 4.6, "433", 700, INK)}
    ${led(24, 36, 0.6)}`),

  // ---------- světla ----------
  def("sonoff-b02-bl", "B02-BL bulb", "mdi:lightbulb", () =>
    bulb("M24 6 A12 12 0 0 1 33.5 25.3 Q30 28 29.5 29 H18.5 Q18 28 14.5 25.3 A12 12 0 0 1 24 6 Z", { cx: 24, cy: 17, r: 22 }, svg`<rect x="18" y="29" width="12" height="4" rx="1" fill="url(#s)" />${screwBase(33, 10)}`),
  ),
  def("sonoff-b05-bl", "B05-BL color bulb", "mdi:lightbulb-on", () => svg`
    ${gradient("b5", true)}
    ${bulb("M24 6 A12 12 0 0 1 33.5 25.3 Q30 28 29.5 29 H18.5 Q18 28 14.5 25.3 A12 12 0 0 1 24 6 Z", { cx: 24, cy: 17, r: 22 }, svg`<rect x="18" y="29" width="12" height="4" rx="1" fill="url(#s)" />${screwBase(33, 10)}`)}
    <path class="shade-lit" d="M24 6 A12 12 0 0 1 33.5 25.3 Q30 28 29.5 29 H18.5 Q18 28 14.5 25.3 A12 12 0 0 1 24 6 Z" fill="url(#b5)" opacity="0.6" />`),
  def("sonoff-b02-f", "B02-F filament bulb", "mdi:lightbulb", () =>
    filamentBulb("M24 3 C30 3 33 10 33 17 C33 24 29.5 28 29.5 31 H18.5 C18.5 28 15 24 15 17 C15 10 18 3 24 3 Z", "M21 31 V21 M27 31 V21 M21 21 C21 11 27 11 27 21", { cx: 24, cy: 17, r: 21 }, screwBase(31, 11)),
  ),
  def("sonoff-l3-pro", "L3 Pro LED strip", "mdi:led-strip-variant", () => svg`
    ${gradient("l3")}
    ${strip("M10 32 C16 14 30 40 44 18", 3.4, "url(#l3)")}
    <rect x="2" y="27" width="9" height="10" rx="2" fill="url(#s)" />`),

  // ---------- kamery ----------
  def("sonoff-cam-slim", "CAM Slim", "mdi:webcam", () => cam(false)),
  def("sonoff-cam-pt2", "CAM PT2 (pan-tilt)", "mdi:cctv", () => cam(true)),

  // ---------- klima a voda ----------
  def("sonoff-trvzb", "TRVZB radiator valve", "mdi:thermostat", () => svg`
    ${waves(24, 20, 12)}
    <rect x="20" y="38" width="8" height="6" fill="url(#m)" />
    ${shadow(svg`<rect x="15" y="5" width="18" height="34" rx="5" />`)}
    <rect x="15" y="5" width="18" height="34" rx="5" fill="url(#s)" />
    <rect x="18" y="10" width="12" height="8" rx="1.6" style="fill: var(--_dark)" />
    ${text(24, 16.2, 5, "21", 700, "var(--vi-color-light, #fff)")}`),
  def("sonoff-swv", "SWV smart water valve", "mdi:valve", () => svg`
    <rect x="2" y="30" width="44" height="7" rx="1" fill="url(#m)" />
    <rect x="15" y="27" width="18" height="13" rx="2" fill="url(#m)" />
    ${shadow(svg`<rect x="13" y="6" width="22" height="22" rx="5" />`)}
    <rect x="13" y="6" width="22" height="22" rx="5" fill="url(#s)" />
    <g class="turn"><rect x="23" y="10" width="2" height="14" rx="1" style="fill: var(--_cold)" /></g>
    ${led(30, 11, 0.6)}`),
];
