// Sdílený díl hodin (fáze 10): čas a datum v jazyce uživatele, 12/24 h podle nastavení profilu HA, časové pásmo,
// pozdrav podle denní doby a překreslení přesně na začátku minuty (nebo sekundy). Používá karta Hodiny a Počasí
// (hodiny v záhlaví). Neplatné časové pásmo tiše spadne na místní čas.
import type { HomeAssistant } from "./types";

export type HourFormat = "auto" | "12" | "24";
export type DateStyle = "long" | "short" | "none";

export interface ClockOptions {
  seconds?: boolean;
  hour?: HourFormat;
  timeZone?: string;
}

/** Jazyk uživatele HA. */
export function clockLang(hass: HomeAssistant | undefined): string {
  return hass?.locale?.language ?? hass?.language ?? "en";
}

/** 12hodinový čas? Volba karty, jinak profil HA (time_format 12 / 24), jinak podle jazyka (undefined). */
export function hour12(hass: HomeAssistant | undefined, hour: HourFormat | undefined): boolean | undefined {
  if (hour === "12") return true;
  if (hour === "24") return false;
  const f = String((hass?.locale as { time_format?: string } | undefined)?.time_format ?? "");
  return f === "12" ? true : f === "24" ? false : undefined;
}

function safeTz(tz: string | undefined): string | undefined {
  if (!tz) return undefined;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return undefined;
  }
}

/** Čas „14:05“ / „2:05 PM“ (se sekundami „14:05:09“). */
export function clockTime(d: Date, lang: string, o: ClockOptions & { h12?: boolean } = {}): string {
  const opts: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit", timeZone: safeTz(o.timeZone) };
  if (o.seconds) opts.second = "2-digit";
  if (o.h12 !== undefined) opts.hour12 = o.h12;
  try {
    return d.toLocaleTimeString(lang, opts);
  } catch {
    return d.toLocaleTimeString();
  }
}

/** Čas rozdělený na hlavní část a příponu (AM/PM), aby šla příponu vysázet menším písmem. */
export function clockParts(d: Date, lang: string, o: ClockOptions & { h12?: boolean } = {}): { main: string; suffix: string } {
  const t = clockTime(d, lang, o);
  const m = /^(.*?\d)\s*([^\d\s:.]+\.?(?:\s?[^\d\s:.]+\.?)?)$/.exec(t);
  const lead = /^([^\d\s]+\.?)\s*(\d.*)$/.exec(t);
  if (m) return { main: m[1], suffix: m[2] };
  if (lead) return { main: lead[2], suffix: lead[1] };
  return { main: t, suffix: "" };
}

/** Datum: dlouhé „pondělí 15. prosince“, krátké „po 15. 12.“. */
export function clockDate(d: Date, lang: string, style: DateStyle = "long", timeZone?: string): string {
  if (style === "none") return "";
  const opts: Intl.DateTimeFormatOptions =
    style === "short" ? { weekday: "short", day: "numeric", month: "numeric" } : { weekday: "long", day: "numeric", month: "long" };
  opts.timeZone = safeTz(timeZone);
  try {
    return d.toLocaleDateString(lang, opts);
  } catch {
    return d.toLocaleDateString();
  }
}

/** Hodina v daném pásmu (pro pozdrav). */
export function clockHour(d: Date, timeZone?: string): number {
  const tz = safeTz(timeZone);
  if (!tz) return d.getHours();
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(d));
  return Number.isFinite(h) ? h % 24 : d.getHours();
}

/** Klíč pozdravu: ráno 5–10, den 11–17, večer 18–21, noc 22–4. */
export function greetingKey(hour: number): "morning" | "day" | "evening" | "night" {
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 18) return "day";
  if (hour >= 18 && hour < 22) return "evening";
  return "night";
}

/** Překreslení na začátku každé minuty (nebo sekundy); stop() v disconnectedCallback. */
export class ClockTicker {
  private timer?: number;
  constructor(private readonly cb: () => void) {}

  start(seconds = false): void {
    this.stop();
    const step = seconds ? 1000 : 60_000;
    const run = () => {
      this.timer = window.setTimeout(() => {
        this.cb();
        run();
      }, step + 50 - (Date.now() % step));
    };
    run();
  }

  stop(): void {
    if (this.timer) window.clearTimeout(this.timer);
    this.timer = undefined;
  }

  get running(): boolean {
    return this.timer !== undefined;
  }
}
