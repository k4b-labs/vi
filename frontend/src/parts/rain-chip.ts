// Sdílený díl: štítek „Déšť od 20:00“ z předpovědi (karta Počasí; návrh 43: Rolety a Zabezpečení).
// Štítek druhu Déšť s entitou počasí se počítá z hodinové předpovědi; bez očekávaných srážek se neukáže.
import { WeatherLoader, rainOutlook, type WeatherPoint } from "../core/weather";
import type { HomeAssistant } from "../core/types";
import type { StatusChip } from "./status-chips";

export const isForecastChip = (x: StatusChip): boolean => x.kind === "rain" && !!x.entity?.startsWith("weather.");

/** Kdy bude pršet nebo sněžit během příštích 12 hodin; undefined = beze srážek. */
export function rainSoon(o: { hours: WeatherPoint[]; locale: string; t: (k: string, v?: Record<string, string>) => string; now?: number }): { text: string; total: number; snow: boolean } | undefined {
  const r = rainOutlook(o.hours, o.now ?? Date.now());
  if (!r) return undefined;
  const time = (t: number) => new Date(t).toLocaleTimeString(o.locale, { hour: "numeric", minute: "2-digit" });
  const kind = r.snow ? "snow" : "rain";
  const text = r.from ? o.t(`weather.${kind}_from`, { time: time(r.from) }) : r.until ? o.t(`weather.${kind}_until`, { time: time(r.until) }) : o.t(`weather.${kind}_now`);
  return { text, total: r.total, snow: r.snow };
}

/** Předpovědi pro štítky karty: jedno načítání na entitu počasí. */
export class RainWatch {
  private loaders = new Map<string, WeatherLoader>();

  constructor(private redraw: () => void) {}

  update(hass: HomeAssistant | undefined, chips: StatusChip[]): void {
    for (const x of chips.filter(isForecastChip)) {
      let l = this.loaders.get(x.entity!);
      if (!l) this.loaders.set(x.entity!, (l = new WeatherLoader(this.redraw)));
      l.update(hass, x.entity);
    }
  }

  /**
   * Nastavené štítky se štítky deště přepočtenými z předpovědi. suffix: text za časem (Zabezpečení:
   * otevřená okna), null = štítek se neukáže.
   */
  resolve(chips: StatusChip[], o: { hass: HomeAssistant | undefined; locale: string; t: (k: string, v?: Record<string, string>) => string; suffix?: string | null }): StatusChip[] {
    return chips.flatMap((x) => {
      if (!isForecastChip(x)) return [x];
      const st = o.hass?.states?.[x.entity!];
      const soon = st && st.state !== "unavailable" && o.suffix !== null ? rainSoon({ hours: this.loaders.get(x.entity!)?.hours ?? [], locale: o.locale, t: o.t }) : undefined;
      if (!soon) return [];
      return [{ ...x, state: String(st!.state), name: `${x.name ? `${x.name}: ` : ""}${soon.text}${o.suffix ?? ""}`, show: "always" as const, text_attr: "-" }];
    });
  }
}
