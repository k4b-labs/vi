// Sdílený díl: odezva po spuštění (návrh 26, s8; původně karta Scény a skripty). Krátké ✓ po úspěchu,
// ⚠ po chybě; běžící skript pozná `scriptRunning`. Používají Scény (vždy), Entity a Tlačítko (volba
// run_feedback, výchozí vypnuto – hotové karty se nemění).
import type { ReactiveController, ReactiveControllerHost } from "lit";
import type { HomeAssistant } from "../core/types";

export type RunFlash = "ok" | "err";

export class RunFeedback implements ReactiveController {
  private flash = new Map<string, RunFlash>();
  private timers = new Map<string, number>();

  constructor(private host: ReactiveControllerHost) {
    host.addController(this);
  }

  hostDisconnected(): void {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers.clear();
    this.flash.clear();
  }

  get(key: string | number): RunFlash | undefined {
    return this.flash.get(String(key));
  }

  /** Ukáže ✓ / ⚠ na 1,5 s. */
  set(key: string | number, v: RunFlash, ms = 1500): void {
    const k = String(key);
    this.flash.set(k, v);
    clearTimeout(this.timers.get(k));
    this.timers.set(
      k,
      window.setTimeout(() => {
        this.flash.delete(k);
        this.timers.delete(k);
        this.host.requestUpdate();
      }, ms),
    );
    this.host.requestUpdate();
  }
}

/** Skript právě běží (stav on). */
export function scriptRunning(hass: HomeAssistant | undefined, id: string | undefined): boolean {
  return !!id && id.startsWith("script.") && hass?.states?.[id]?.state === "on";
}

/** Ikona podle odezvy: ✓, ⚠, ■ u běžícího skriptu (ťuknutí zastaví), jinak vlastní. */
export function runIcon(base: string, flash: RunFlash | undefined, running: boolean, stopOnTap = true): string {
  if (flash === "ok") return "mdi:check";
  if (flash === "err") return "mdi:alert-circle-outline";
  return running && stopOnTap ? "mdi:stop" : base;
}
