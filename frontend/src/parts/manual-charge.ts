// Sdílený díl: ruční nabíjení baterie „nabít do“ (komenty O209 a O210). Nabíjení zapne, hlídá a vypne integrace
// Vi (custom_components/vi/charge.py), karta stav jen odebírá (vi/charge/subscribe) a posílá start, cíl a stop.
import { recall, remember } from "../core/last-data";
import { keepSubscribed } from "../core/keep-subscribed";
import type { HomeAssistant } from "../core/types";

/** Krok: výběr = možnost, přepínač = on / off, tlačítko a skript bez hodnoty. */
export interface ChargeStep {
  entity?: string;
  value?: string;
}

export interface ManualChargeConfig {
  start?: ChargeStep[];
  stop?: ChargeStep[];
  /** Prodleva mezi kroky vypnutí (s, výchozí 5). */
  delay?: number;
  /** Cíl po spuštění (výchozí naposledy použitý, jinak 100 %). */
  target?: number;
  /** Jak dlouho držet plnou baterii (min, výchozí 60; jen cíl 99 % a víc, koment O248). */
  hold?: number;
}

export interface ManualChargeState {
  active: boolean;
  phase?: "running" | "stopping" | null;
  target?: number | null;
  /** Dokdy se drží plná (sekundy od 1970); jinak null. */
  hold_until?: number | null;
}

export const STEP_DOMAINS = ["select", "input_select", "switch", "input_boolean", "button", "input_button", "script"];
const valued = (id: string) => /^(select|input_select|switch|input_boolean)\./.test(id);

export const chargeSteps = (v: unknown): { entity: string; value: string }[] =>
  (Array.isArray(v) ? v : [])
    .filter((x): x is ChargeStep => !!x && typeof x === "object" && typeof (x as ChargeStep).entity === "string" && STEP_DOMAINS.includes((x as ChargeStep).entity!.split(".")[0]))
    .map((x) => ({ entity: x.entity!, value: String(x.value ?? "") }))
    .filter((x) => !valued(x.entity) || !!x.value);

/** Je nastavené (aspoň jeden platný krok zapnutí i vypnutí)? */
export const chargeReady = (c: ManualChargeConfig | undefined): boolean => chargeSteps(c?.start).length > 0 && chargeSteps(c?.stop).length > 0;

const options = (hass: HomeAssistant | undefined, id: string | undefined): string[] => {
  const o = id ? hass?.states?.[id]?.attributes?.options : undefined;
  return Array.isArray(o) ? o.map(String) : [];
};

/** Návrh kroků podle entit střídače; bez jasné shody nic (kroky vybere uživatel). */
export function guessCharge(hass: HomeAssistant | undefined, mode: string | undefined, siblings: string[], force?: string): ManualChargeConfig {
  const modes = options(hass, mode);
  const self = modes.find((o) => /self.?(use|consum)|general/i.test(o));
  // Dva výběry (Solax): režim střídače „Manual Mode“ a k němu „Force Charge“ / „Stop …“.
  const manual = modes.find((o) => /^manual/i.test(o));
  if (mode && self && manual)
    for (const id of siblings.filter((x) => x !== mode && /^(input_)?select\./.test(x))) {
      const o = options(hass, id);
      const on = o.find((x) => /forced?.?charg/i.test(x));
      const off = o.find((x) => /^stop/i.test(x));
      if (on && off) return { start: [{ entity: mode, value: manual }, { entity: id, value: on }], stop: [{ entity: id, value: off }, { entity: mode, value: self }] };
    }
  const direct = modes.find((o) => /forced?.?charg|grid.?charg|eco.?charg/i.test(o));
  if (mode && self && direct) return { start: [{ entity: mode, value: direct }], stop: [{ entity: mode, value: self }] };
  if (force && /^(switch|input_boolean)\./.test(force)) return { start: [{ entity: force, value: "on" }], stop: [{ entity: force, value: "off" }] };
  return {};
}

/** Odběr stavu nabíjení jedné baterie; při změně zavolá onChange. */
export class ManualChargeLink {
  state?: ManualChargeState;
  private entity = "";
  private unsub?: () => void;

  constructor(private onChange: () => void) {}

  sync(hass: HomeAssistant | undefined, entity: string | undefined, on: boolean): void {
    const key = on && entity ? entity : "";
    if (key === this.entity || (key && !hass?.connection)) return;
    this.stop();
    this.entity = key;
    if (!key || !hass?.connection) return;
    this.state = recall<ManualChargeState>(`charge|${key}`);
    this.unsub = keepSubscribed<ManualChargeState>(
      hass.connection,
      (m) => {
        // Pozdní zpráva pro předchozí baterii se zahodí.
        if (this.entity !== key) return;
        this.state = m;
        remember(`charge|${key}`, m);
        this.onChange();
      },
      { type: "vi/charge/subscribe", entity: key },
    );
  }

  stop(): void {
    this.unsub?.();
    this.unsub = undefined;
    this.entity = "";
    this.state = undefined;
  }
}
