// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "../src/index";
import { dayKey, defaultWeatherValues, rainOutlook, weatherDays, weatherIcon, weatherPoints, windFrom, sampleHours } from "../src/core/weather";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void; updateComplete: Promise<unknown> };

const HOUR = 3_600_000;
const now = new Date(2026, 11, 8, 10, 0).getTime();
const at = (h: number) => new Date(now + h * HOUR).toISOString();

describe("počasí – výpočty", () => {
  it("ikona a neznámá podmínka", () => {
    expect(weatherIcon("rainy")).toBe("vi:weather-rainy");
    expect(weatherIcon("windy-variant")).toBe("vi:weather-windy");
    expect(weatherIcon("nesmysl")).toBe("vi:weather-partlycloudy");
  });

  it("dny z hodin: nejvyšší, nejnižší a součet srážek; chybějící nejnižší zůstane prázdná", () => {
    const days = weatherDays(weatherPoints([{ datetime: at(0), temperature: 3, precipitation: 1 }, { datetime: at(2), temperature: 7, precipitation: 2 }]), now);
    expect(days).toHaveLength(1);
    expect([days[0].temp, days[0].low, days[0].rain]).toEqual([7, 3, 3]);
    expect(weatherDays(weatherPoints([{ datetime: at(0), temperature: 3 }]), now)[0].low).toBeUndefined();
    expect(weatherDays(weatherPoints([{ datetime: at(-48), temperature: 3 }]), now)).toEqual([]);
    expect(days[0].key).toBe(dayKey(now));
  });

  it("kdy bude pršet", () => {
    const hours = weatherPoints([0, 1, 2, 3, 4].map((h) => ({ datetime: at(h), precipitation: h === 2 || h === 3 ? 1.5 : 0 })));
    expect(rainOutlook(hours, now)).toEqual({ from: now + 2 * HOUR, total: 3, snow: false });
    expect(rainOutlook(hours, now + 2 * HOUR)?.until).toBe(now + 4 * HOUR);
    expect(rainOutlook(weatherPoints([{ datetime: at(1), precipitation: 0 }]), now)).toBeUndefined();
  });

  it("směr větru a výchozí údaje", () => {
    expect(windFrom(225, "cs")).toBe("JZ");
    expect(windFrom(359, "en")).toBe("N");
    expect(windFrom(undefined)).toBe("");
    expect(defaultWeatherValues({ humidity: 70, pressure: 1000 })).toEqual([{ attribute: "humidity" }, { attribute: "pressure" }]);
  });

  it("nesmysly nevyhodí výjimku", () => {
    expect(weatherPoints(null)).toEqual([]);
    expect(weatherPoints([null, 5, { datetime: "x" }])).toEqual([]);
  });
});

describe("karta Počasí", () => {
  const states = { "weather.x": { entity_id: "weather.x", state: "sunny", attributes: { temperature: 8, humidity: 50 } } };
  const connection = {
    subscribeMessage: async (cb: (m: unknown) => void, msg: { forecast_type: string }) => {
      const base = Date.now();
      setTimeout(() => cb({ forecast: [0, 1, 2].map((i) => ({ datetime: new Date(base + i * (msg.forecast_type === "hourly" ? HOUR : 24 * HOUR)).toISOString(), temperature: 8 + i, templow: 1, condition: "cloudy" })) }), 0);
      return async () => undefined;
    },
  };
  const make = async (cfg: Record<string, unknown>) => {
    const c = document.createElement("vi-weather-card") as Card;
    c.setConfig({ type: "custom:vi-weather-card", ...cfg });
    c.hass = { language: "cs", states, connection, callService: async () => undefined };
    document.body.appendChild(c);
    await c.updateComplete;
    await new Promise((r) => setTimeout(r, 30));
    await c.updateComplete;
    return c.shadowRoot!;
  };

  it("teplota, hodiny a dny", async () => {
    const r = await make({ entity: "weather.x" });
    expect(r.querySelector(".wx-temp")!.textContent!.trim()).toBe("8°");
    expect(r.querySelectorAll(".wx-hour").length).toBeGreaterThan(1);
    expect(r.querySelectorAll(".wx-day").length).toBe(3);
  });

  it("minimalistická ukáže teplotu, zjednodušená pruh dní", async () => {
    expect((await make({ entity: "weather.x", layout: "minimal" })).querySelector(".mval")!.textContent!.trim()).toBe("8°");
    const r = await make({ entity: "weather.x", layout: "compact" });
    expect(r.querySelector(".wx-strip")).toBeTruthy();
    expect(r.querySelector(".wx-hours")).toBeNull();
  });

  it("chybějící entita a prázdná konfigurace", async () => {
    expect((await make({ entity: "weather.neni" })).querySelector(".err")).toBeTruthy();
    await make({});
  });
});

describe("koment 613: hodiny vybraného dne", () => {
  it("počet hodin platí, srážky přeskočených hodin se sečtou", () => {
    const list = Array.from({ length: 24 }, (_, i) => ({ t: i * 3_600_000, rain: i === 2 ? 1.5 : 0, chance: i === 3 ? 80 : 5 }));
    const out = sampleHours(list, 6);
    expect(out.map((p) => p.t / 3_600_000)).toEqual([0, 4, 8, 12, 16, 20]);
    expect(out[0].rain).toBe(1.5);
    expect(out[0].chance).toBe(80);
    expect(sampleHours(list.slice(0, 3), 6)).toHaveLength(3);
  });
});

describe("přepínač Hodiny | Dny (O350)", () => {
  it("první záložka je vlevo a vybraná; jiná úprava vybranou záložku nepřepne", async () => {
    const c = document.createElement("vi-weather-card") as Card;
    c.hass = { language: "cs", states: { "weather.x": { entity_id: "weather.x", state: "cloudy", attributes: {} } }, entities: {}, devices: {}, areas: {} };
    const cfg = { type: "custom:vi-weather-card", entity: "weather.x", forecast_view: "switch" };
    c.setConfig(cfg);
    document.body.append(c);
    await c.updateComplete;
    const tabs = () => [...c.shadowRoot!.querySelectorAll<HTMLButtonElement>(".lt-seg button")].map((b) => `${b.textContent!.trim()}${b.classList.contains("on") ? "*" : ""}`);
    expect(tabs()).toEqual(["Hodiny*", "Dny"]);
    c.setConfig({ ...cfg, forecast_first: "daily" });
    await c.updateComplete;
    expect(tabs()).toEqual(["Dny*", "Hodiny"]);
    c.shadowRoot!.querySelectorAll<HTMLButtonElement>(".lt-seg button")[1].click();
    c.setConfig({ ...cfg, forecast_first: "daily", days: 3 });
    await c.updateComplete;
    expect(tabs()).toEqual(["Dny", "Hodiny*"]);
    c.remove();
  });
});
