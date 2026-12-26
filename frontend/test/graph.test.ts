// @vitest-environment happy-dom
// Karta Graf (30. 11. 2026): období, seskupení, redukce bodů, statistiky, pruhy, kruhy,
// časovač, stavy nedostupné a chybějící entita (karta nikdy nevyhodí výjimku).
import { afterEach, describe, expect, it } from "vitest";
import { aggregate, autoUnit, bucketStarts, isMeter, nextStart, periodWindow, previousWindow, reducePoints, smoothPoints, startOf, valueAt } from "../src/core/series";
import { _clearHistory, type Point } from "../src/core/history";
import { chartRange, timeTicks } from "../src/parts/chart";
import { graphItems, graphPartOrder, parseDuration, ViGraphCard } from "../src/cards/vi-graph-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-graph-card") ?? customElements.define("vi-graph-card", ViGraphCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => {
  document.body.innerHTML = "";
  _clearHistory();
});

const H = 3600_000;
const P = (t: number, v: number): Point => ({ t, v, s: String(v) });

describe("Období a úseky", () => {
  const now = new Date(2026, 10, 30, 14, 30).getTime();
  it("klouzavé a kalendářní okno", () => {
    expect(periodWindow("24h", now)).toEqual({ from: now - 24 * H, to: now, calendar: false });
    const today = periodWindow("today", now);
    expect(today.from).toBe(new Date(2026, 10, 30).getTime());
    expect(today.to).toBe(new Date(2026, 11, 1).getTime());
    expect(new Date(periodWindow("week", now).from).getDay()).toBe(1);
    expect(periodWindow("month", now).from).toBe(new Date(2026, 10, 1).getTime());
    // Návrh 21, bod 9: 90 dní, rok, tento rok; dlouhá období po týdnech a měsících.
    expect(periodWindow("90d", now).from).toBe(now - 90 * 24 * H);
    expect(periodWindow("year", now)).toEqual({ from: new Date(2026, 0, 1).getTime(), to: new Date(2027, 0, 1).getTime(), calendar: true });
    expect(autoUnit(periodWindow("90d", now))).toBe("week");
    expect(autoUnit(periodWindow("365d", now))).toBe("month");
    expect(previousWindow(periodWindow("year", now)).from).toBe(new Date(2025, 0, 1).getTime());
  });
  it("předchozí okno", () => {
    const w = periodWindow("today", now);
    expect(previousWindow(w)).toEqual({ from: w.from - 24 * H, to: w.from, calendar: true });
    expect(previousWindow(periodWindow("month", now)).from).toBe(new Date(2026, 9, 1).getTime());
  });
  it("seskupení podle délky a začátky úseků", () => {
    expect(autoUnit(periodWindow("today", now))).toBe("hour");
    expect(autoUnit(periodWindow("7d", now))).toBe("day");
    expect(autoUnit({ from: 0, to: 60 * 24 * H, calendar: false })).toBe("week");
    expect(bucketStarts(periodWindow("today", now), "hour")).toHaveLength(24);
    expect(bucketStarts(periodWindow("month", now), "day")).toHaveLength(30);
    expect(nextStart(startOf(now, "month"), "month")).toBe(new Date(2026, 11, 1).getTime());
  });
});

describe("Seskupení a redukce", () => {
  const pts = [P(0, 10), P(30 * 60_000, 20), P(H, 30), P(90 * 60_000, 40), P(2 * H, 50)];
  const starts = [0, H];
  it("průměr vážený časem, min, max, poslední, rozdíl, součet", () => {
    expect(aggregate(pts, starts, "hour", "avg", 3 * H).map((p) => p.v)).toEqual([15, 35]);
    expect(aggregate(pts, starts, "hour", "min", 3 * H).map((p) => p.v)).toEqual([10, 30]);
    expect(aggregate(pts, starts, "hour", "max", 3 * H).map((p) => p.v)).toEqual([20, 40]);
    expect(aggregate(pts, starts, "hour", "last", 3 * H).map((p) => p.v)).toEqual([20, 40]);
    expect(aggregate(pts, starts, "hour", "delta", 3 * H).map((p) => p.v)).toEqual([20, 20]);
    expect(aggregate(pts, starts, "hour", "sum", 3 * H).map((p) => p.v)).toEqual([30, 70]);
  });
  it("úsek v budoucnosti a bez dat je prázdný", () => {
    expect(Number.isNaN(aggregate(pts, [5 * H], "hour", "avg", 3 * H)[0].v)).toBe(true);
    expect(Number.isNaN(aggregate([], [0], "hour", "avg", H)[0].v)).toBe(true);
  });
  it("hodnota v čase", () => {
    expect(valueAt(pts, 45 * 60_000)).toBe(20);
    expect(valueAt(pts, -1)).toBeUndefined();
  });
  it("redukce zachová špičky", () => {
    const many = Array.from({ length: 5000 }, (_, i) => P(i * 1000, i === 2500 ? 999 : i % 7));
    const r = reducePoints(many, 0, 5000 * 1000, 100);
    expect(r.length).toBeLessThan(500);
    expect(Math.max(...r.map((p) => p.v))).toBe(999);
    expect(reducePoints(pts, 0, 2 * H, 100)).toBe(pts);
  });
  it("vyhlazení: průměr po úsecích, šum zmizí, konec sedí", () => {
    const noisy = Array.from({ length: 600 }, (_, i) => P(i * 60_000, 10 + (i % 2 ? 3 : -3)));
    const sm = smoothPoints(noisy, 0, 600 * 60_000, 60);
    expect(sm.length).toBeLessThanOrEqual(62);
    expect(sm.slice(0, -1).every((p) => Math.abs(p.v - 10) < 0.5)).toBe(true);
    expect(sm[sm.length - 1]).toBe(noisy[noisy.length - 1]);
  });
  it("měřič energie poznám podle state_class", () => {
    expect(isMeter({ state_class: "total_increasing" })).toBe(true);
    expect(isMeter({ state_class: "measurement" })).toBe(false);
  });
});

describe("Kreslení", () => {
  it("rozsah osy: sloupce od nuly, rovná čára má rozsah", () => {
    expect(chartRange([{ points: [P(0, 5), P(1, 8)], kind: "bars" }], {})[0]).toBe(0);
    const [lo, hi] = chartRange([{ points: [P(0, 5)], kind: "line" }], {});
    expect(hi - lo).toBeGreaterThan(0);
  });
  it("popisky času v okně", () => {
    const now = new Date(2026, 10, 30, 14, 30).getTime();
    const ticks = timeTicks(now - 24 * H, now);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    expect(ticks.every((t) => t >= now - 24 * H && t <= now)).toBe(true);
    expect(new Date(ticks[0]).getMinutes()).toBe(0);
  });
  it("řady z konfigurace a délka časovače", () => {
    expect(graphItems({ entity: "sensor.a", entities: ["sensor.b", { entity: "" }] }).map((x) => x.entity)).toEqual(["sensor.a", "sensor.b"]);
    expect(graphItems({ entities: ["sensor.a"] })).toHaveLength(1);
    expect(parseDuration("1:30:00")).toBe(5400_000);
    expect(parseDuration(3)).toBeUndefined();
  });
  it("pořadí částí karty doplní chybějící a zahodí neznámé", () => {
    expect(graphPartOrder(["stats", "x", "head", "stats"])).toEqual(["stats", "head", "switch", "plot", "legend", "values"]);
    expect(graphPartOrder(undefined)[0]).toBe("head");
  });
});

const st = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() });

async function mount(config: Record<string, unknown>, states: ReturnType<typeof st>[], ws?: (m: { type: string }) => unknown) {
  const el = document.createElement("vi-graph-card") as ViGraphCard;
  const calls: string[] = [];
  el.hass = {
    language: "cs",
    states: Object.fromEntries(states.map((s) => [s.entity_id, s])),
    callService: async () => undefined,
    callWS: async (m: { type: string }) => {
      calls.push(m.type);
      return ws ? ws(m) : {};
    },
  } as unknown as HomeAssistant;
  el.setConfig({ type: "custom:vi-graph-card", ...config } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  await new Promise((r) => setTimeout(r, 0));
  await el.updateComplete;
  return { el, root: el.shadowRoot!, calls };
}

describe("Karta Graf", () => {
  it("historie: hodnota, graf, osy a statistiky", async () => {
    const now = Date.now();
    const { root, calls } = await mount({ entities: ["sensor.t"] }, [st("sensor.t", "22.4", { unit_of_measurement: "°C", friendly_name: "Obývák" })], () => ({
      "sensor.t": [
        { s: "20", lu: (now - 10 * H) / 1000 },
        { s: "21", lu: (now - 5 * H) / 1000 },
      ],
    }));
    expect(calls).toContain("history/history_during_period");
    expect(root.querySelector(".sv")?.textContent).toBe("22,4");
    expect(root.querySelector("svg.chart")).toBeTruthy();
    expect(root.querySelectorAll(".xlab").length).toBeGreaterThan(1);
    expect(root.querySelector(".gstats")?.textContent).toContain("Max");
  });

  it("části karty: pořadí a skrytý graf", async () => {
    const { root } = await mount({ entities: ["sensor.t"], parts_order: ["stats", "head"], elements: { plot: false } }, [st("sensor.t", "1")], () => ({ "sensor.t": [{ s: "1", lu: (Date.now() - H) / 1000 }, { s: "2", lu: (Date.now() - H / 2) / 1000 }] }));
    expect(root.querySelector("svg.chart")).toBeNull();
    const card = root.querySelector(".card")!;
    const kids = [...card.children].map((e) => e.className);
    expect(kids.findIndex((k) => k.includes("gstats"))).toBeLessThan(kids.findIndex((k) => k.includes("head")));
  });

  it("sloupce energie po dnech ze statistik, v záhlaví součet", async () => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    const { root, calls } = await mount({ chart: "bars", entities: ["sensor.e"] }, [st("sensor.e", "1000", { unit_of_measurement: "kWh", state_class: "total_increasing" })], (m) =>
      m.type === "recorder/statistics_during_period" ? { "sensor.e": [{ start: day.getTime() - 24 * H, change: 7 }, { start: day.getTime() - 48 * H, change: 5 }] } : {},
    );
    expect(calls).toContain("recorder/statistics_during_period");
    expect(root.querySelectorAll("rect.cbar").length).toBe(2);
    expect(root.querySelector(".sv")?.textContent).toBe("12");
    expect(root.querySelector(".gstats")?.textContent).toContain("Celkem");
  });

  it("pruhy: podíl, max z entity, časovač; kruhy", async () => {
    const soon = new Date(Date.now() + 30 * 60_000).toISOString();
    const states = [
      st("sensor.b", "25", { unit_of_measurement: "%" }),
      st("sensor.n", "1500", { unit_of_measurement: "l" }),
      st("sensor.max", "3000"),
      st("timer.p", "active", { duration: "1:00:00", finishes_at: soon }),
    ];
    const { root } = await mount({ chart: "progress", entities: ["sensor.b", { entity: "sensor.n", max: "sensor.max" }, "timer.p"], thresholds: [{ value: 0, color: "red" }, { value: 50, color: "green" }] }, states);
    const fills = [...root.querySelectorAll<HTMLElement>(".pfill")];
    expect(fills.map((f) => f.style.width)).toEqual(["25%", "50%", "50%"]);
    expect(fills[0].style.background).toBe("red");
    expect(root.querySelectorAll(".prow")[2].textContent).toMatch(/[23]\d:\d\d/);
    const ring = await mount({ chart: "ring", entities: ["sensor.b"] }, states);
    expect(ring.root.querySelectorAll(".rg").length).toBe(1);
  });

  it("nedostupná a chybějící entita, prázdná konfigurace bez výjimky", async () => {
    const a = await mount({ entities: ["sensor.x"] }, [st("sensor.x", "unavailable")]);
    expect(a.root.querySelector(".sv")?.textContent).toBe("—");
    const b = await mount({ entities: ["sensor.chybi"] }, []);
    expect(b.root.querySelector(".err")).toBeTruthy();
    const c = await mount({}, []);
    expect(c.root.textContent).toContain("Vyber entitu");
  });

  it("legenda: klepnutí řadu skryje", async () => {
    const { el, root } = await mount({ entities: ["sensor.a", "sensor.b"] }, [st("sensor.a", "1"), st("sensor.b", "2")]);
    const lg = root.querySelectorAll<HTMLButtonElement>(".lg");
    expect(lg.length).toBe(2);
    lg[1].click();
    await el.updateComplete;
    expect(root.querySelectorAll(".lg")[1].classList.contains("off")).toBe(true);
  });

  it("návrh 21: panely nad sebou, skládané sloupce s popisky, záporné dolů", async () => {
    const now = Date.now();
    const hist = (v: number) => [{ s: String(v), lu: (now - 5 * H) / 1000 }, { s: String(v + 1), lu: (now - 2 * H) / 1000 }];
    const a = await mount({ entities: [{ entity: "sensor.a" }, { entity: "sensor.b", panel: 1 }], panels: [{ name: "Horní" }, { name: "Dolní", height: 0.5 }] }, [st("sensor.a", "1"), st("sensor.b", "2")], () => ({ "sensor.a": hist(1), "sensor.b": hist(5) }));
    expect(a.root.querySelectorAll("svg.chart").length).toBe(2);
    expect([...a.root.querySelectorAll(".pname")].map((e) => e.textContent)).toEqual(["Horní", "Dolní"]);
    expect(a.root.querySelectorAll(".xaxis").length).toBe(1);
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    const stat = (v: number) => [{ start: day.getTime() - 24 * H, change: v }, { start: day.getTime() - 48 * H, change: v + 1 }];
    const meter = { unit_of_measurement: "kWh", state_class: "total_increasing" };
    const b = await mount({ chart: "bars", stack: "stack", entities: ["sensor.x", { entity: "sensor.y", invert: true }] }, [st("sensor.x", "10", meter), st("sensor.y", "5", meter)], (m) =>
      m.type === "recorder/statistics_during_period" ? { "sensor.x": stat(4), "sensor.y": stat(2) } : {},
    );
    const rects = [...b.root.querySelectorAll<SVGRectElement>("rect.cbar")];
    expect(rects.length).toBe(4);
    expect(rects.some((r) => (r.getAttribute("style") ?? "").includes("status-crit"))).toBe(true);
  });

  it("Pořadí: od 10 000 kWh všechny hodnoty v MWh, menší a vlastní jednotka beze změny (O211)", async () => {
    const meters = (a: string, b: string) => [st("sensor.a", a, { unit_of_measurement: "kWh" }), st("sensor.b", b, { unit_of_measurement: "kWh" })];
    const text = async (cfg: object, s = meters("42504", "265")) => (await mount({ chart: "rank", value_mode: "current", entities: ["sensor.a", "sensor.b"], ...cfg }, s)).root.querySelector(".rlist")!.textContent!;
    const big = await text({});
    expect(big).toMatch(/42[.,]5 MWh/);
    expect(big).toMatch(/0[.,]27 MWh/);
    expect(await text({ entities: [{ entity: "sensor.a", unit: "kWh" }, "sensor.b"] })).not.toContain("MWh");
    expect(await text({}, meters("9000", "265"))).not.toContain("MWh");
  });

  it("návrh 21: Porovnání seřadí, Podíly sečtou a skryjí", async () => {
    const states = [st("sensor.p", "2.4", { friendly_name: "Pračka", unit_of_measurement: "kWh" }), st("sensor.m", "1.1", { friendly_name: "Myčka", unit_of_measurement: "kWh" }), st("sensor.l", "3", { friendly_name: "Lednice", unit_of_measurement: "kWh" })];
    const r = await mount({ chart: "rank", sort: "desc", entities: ["sensor.p", "sensor.m", "sensor.l"] }, states);
    expect([...r.root.querySelectorAll(".rn")].map((e) => e.textContent)).toEqual(["Lednice", "Pračka", "Myčka"]);
    expect(r.root.querySelector(".sv")).toBeNull();
    const sh = await mount({ chart: "share", entities: ["sensor.p", "sensor.m", "sensor.l"] }, states);
    expect(sh.root.querySelectorAll("circle.share").length).toBe(3);
    expect(sh.root.querySelector(".shc b")?.textContent).toBe("6,5");
    sh.root.querySelectorAll<HTMLButtonElement>(".shr")[2].click();
    await sh.el.updateComplete;
    expect(sh.root.querySelectorAll("circle.share").length).toBe(2);
  });
});

// Návrh 22 (1. 12. 2026): hladká čára, posun a přiblížení, předpověď, pruhy událostí, trend.
import { hoursWindow, shiftWindow, smoothSeries, zoomWindow } from "../src/core/series";
import { monoPath } from "../src/parts/graph";
import { attributeForecast, forecastPoints } from "../src/core/forecast";

describe("Návrh 22", () => {
  const now = new Date(2026, 11, 1, 14, 0).getTime();
  it("hladká křivka nepřestřelí a na svahu nemá vodorovné tečny", () => {
    const d = monoPath([[0, 50], [10, 40], [20, 30], [30, 30], [40, 60]], (n) => n);
    const nums = d.replace(/[MC]/g, " ").trim().split(/\s+/).map(Number);
    const ys = nums.filter((_, i) => i % 2 === 1);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(30);
    expect(Math.max(...ys)).toBeLessThanOrEqual(60);
    // druhý bod (svah dolů): řídicí bod před ním není ve stejné výšce (žádný schod)
    expect(nums[3]).not.toBe(40);
    expect(monoPath([], (n) => n)).toBe("");
    expect(monoPath([[1, 2]])).toBe("M1 2");
  });
  it("vyhlazení: méně bodů, body za hodinu, vypnuto beze změny", () => {
    const pts = Array.from({ length: 289 }, (_, i) => P(now - 24 * H + i * 5 * 60_000, Math.sin(i / 20) + (i % 2) * 0.3));
    expect(smoothSeries(pts, now - 24 * H, now, undefined).length).toBeLessThanOrEqual(26);
    expect(smoothSeries(pts, now - 24 * H, now, "light").length).toBeGreaterThan(40);
    expect(smoothSeries(pts, now - 24 * H, now, undefined, 4).length).toBeGreaterThan(80);
    expect(smoothSeries(pts, now - 24 * H, now, false)).toBe(pts);
  });
  it("vlastní hodiny, posun a přiblížení okna", () => {
    expect(hoursWindow(0.2, now)).toEqual({ from: now - 0.2 * H, to: now, calendar: false });
    const w = periodWindow("24h", now);
    expect(shiftWindow(w, "24h", -1)).toEqual({ from: now - 48 * H, to: now - 24 * H, calendar: false });
    const day = shiftWindow(periodWindow("today", now), "today", -1);
    expect(day.from).toBe(new Date(2026, 10, 30).getTime());
    const mon = shiftWindow(periodWindow("month", now), "month", -1);
    expect(mon.from).toBe(new Date(2026, 10, 1).getTime());
    expect(zoomWindow(w, 0.5, 0.75)).toEqual({ from: now - 12 * H, to: now - 6 * H, calendar: false });
  });
  it("předpověď: počasí, Solcast, slovník časů; nesmysl prázdný", () => {
    expect(forecastPoints([{ datetime: "2026-12-01T15:00:00+01:00", temperature: 3 }, { datetime: "x", temperature: 1 }]).length).toBe(1);
    expect(forecastPoints([{ datetime: "2026-12-01T15:00:00Z", temperature: 3, humidity: 80 }], "humidity")[0].v).toBe(80);
    expect(attributeForecast({ detailedForecast: [{ period_start: "2026-12-01T15:00:00Z", pv_estimate: 1.2 }, { period_start: "2026-12-01T15:30:00Z", pv_estimate: 1.5 }] }).map((p) => p.v)).toEqual([1.2, 1.5]);
    expect(attributeForecast({ watts: { "2026-12-01T15:00:00Z": 300, "2026-12-01T16:00:00Z": 500 } }).length).toBe(2);
    expect(attributeForecast({ friendly_name: "x" })).toEqual([]);
    expect(attributeForecast(undefined)).toEqual([]);
  });
  it("karta s předpovědí, pruhy událostí, trendem, posunem a přiblížením nevyhodí výjimku", async () => {
    const t0 = Date.now();
    const hass = {
      states: {
        "sensor.t": { entity_id: "sensor.t", state: "5", attributes: { unit_of_measurement: "°C" } },
        "sensor.fc": { entity_id: "sensor.fc", state: "1", attributes: { detailedForecast: [{ period_start: new Date(t0 + H).toISOString(), pv_estimate: 6 }, { period_start: new Date(t0 + 2 * H).toISOString(), pv_estimate: 7 }] } },
        "binary_sensor.k": { entity_id: "binary_sensor.k", state: "on", attributes: {} },
      },
      callWS: async () => ({}),
    } as unknown as HomeAssistant;
    const el = document.createElement("vi-graph-card") as ViGraphCard;
    el.setConfig({ type: "custom:vi-graph-card", entities: [{ entity: "sensor.t", forecast: "sensor.fc" }], future: 6, period_nav: true, nav_arrows: true, zoom: true, trend: "delta", events: [{ entity: "binary_sensor.k", show: "all" }, { entity: "" }, { entity: "binary_sensor.missing" }] } as never);
    el.hass = hass;
    document.body.appendChild(el);
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    const root = el.shadowRoot!;
    expect(root.querySelector(".gnav")).toBeTruthy();
    expect(root.querySelectorAll(".gev").length).toBe(2);
    expect(root.querySelector(".cnow")).toBeTruthy();
    (root.querySelector(".gnav .stp") as HTMLButtonElement).click();
    await el.updateComplete;
    expect(root.querySelector(".gnow")).toBeTruthy();
    (root.querySelector(".gnow") as HTMLButtonElement).click();
    await el.updateComplete;
    expect(root.querySelector(".gnow")).toBeNull();
  });
});
