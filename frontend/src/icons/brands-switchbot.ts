// SwitchBot Lock Ultra (podle fotek, čelní 2D pohled): vysoké tělo zaoblené
// nahoře i dole, dole velký kulatý otočný knoflík s kovovým lemem, na lemu vlevo nahoře
// kontrolka. Zapnuto = odemčeno (kontrolka svítí, ryska knoflíku se otočí).
import { svg } from "lit";
import type { IconDef } from "./catalog";
import { brandDef } from "./brand-helpers";

const def = brandDef("SwitchBot");

const lockUltra = (silver: boolean) => svg`
  <rect x="12.5" y="2.5" width="23" height="43" rx="11.5" style="fill: var(--_metal-dark)" opacity="0.5" transform="translate(0.6 0.8)" />
  <rect x="12.5" y="2.5" width="23" height="43" rx="11.5" style="${silver ? "fill: url(#m)" : "fill: var(--_dark)"}" />
  <rect x="15" y="6" width="2.2" height="16" rx="1.1" style="fill: var(--_metal-light)" opacity="${silver ? 0.5 : 0.18}" />
  <circle cx="24" cy="32.5" r="10.4" style="fill: var(--_metal-dark)" opacity="${silver ? 0.9 : 0.4}" />
  <circle cx="24" cy="32.5" r="9.6" fill="url(#m)" />
  <circle cx="24" cy="32.5" r="8.4" style="${silver ? "fill: url(#s)" : "fill: var(--_dark)"}" />
  <circle cx="24" cy="32.5" r="8.4" fill="url(#g)" opacity="0.18" />
  <circle cx="24" cy="32.5" r="8.4" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.7" opacity="${silver ? 0.9 : 0.3}" />
  <circle cx="24" cy="32.5" r="10" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.7" opacity="${silver ? 0.9 : 0.3}" />
  <g class="turn"><rect x="23.4" y="25.8" width="1.2" height="3.2" rx="0.6" style="fill: ${silver ? "var(--_dark)" : "var(--_metal-light)"}" opacity="0.8" /></g>
  <circle cx="17.4" cy="26.2" r="0.85" style="fill: var(--_metal-dark)" />
  <circle class="bulb" cx="17.4" cy="26.2" r="0.85" style="fill: var(--_on)" />`;

export const BRANDS_SWITCHBOT: IconDef[] = [
  def("switchbot-lock-ultra", "Lock Ultra (black)", "mdi:lock-smart", () => lockUltra(false)),
  def("switchbot-lock-ultra-silver", "Lock Ultra (silver)", "mdi:lock-smart", () => lockUltra(true)),
];
