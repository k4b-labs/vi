// @vitest-environment happy-dom
// Falešné vynulování měřiče v součtu HA (O172, O173) a hodnoty Podílů nad grafem (O175).
import { afterEach, describe, expect, it } from "vitest";
import "../src/index";
import { loadStatistics, needsRepair, repairByHours, repairByState, repairHours, type StatPoint } from "../src/core/history";
import { meterUnit } from "../src/core/series";
import type { HomeAssistant } from "../src/core/types";

afterEach(() => document.body.replaceChildren());
const D = 86400_000;
const T = 1.7e12;
const pts = (rows: [state: number, change: number][]): StatPoint[] => rows.map(([state, change], i) => ({ t: (i + 1) * D, state, change }));
const ch = (p: StatPoint[]) => p.map((x) => (x.change === undefined ? undefined : Math.round(x.change * 10) / 10));

describe("O172: přírůstek po falešném vynulování", () => {
  it("po hodinách opraví jen vadný úsek, noční vynulování denního měřiče nechá", () => {
    expect(ch(repairHours(pts([[37, 1], [38, 40], [1.3, 1.3], [2.8, 1.5], [4, 1.2]]), 36))).toEqual([1, 1, 1.3, 1.5, 1.2]);
    // falešné vynulování ve stejné hodině jako půlnoc
    expect(ch(repairHours(pts([[38, 1], [1.3, 40.3]]), 37))).toEqual([1, 1.3]);
  });
  it("správná data nic nespustí", () => {
    for (const p of [
      pts([[1040, 40], [1080, 40], [1120, 40]]),
      pts([[10, 10], [12, 12], [14, 14], [17, 17], [20, 20]]),
      pts([[38, 38], [36, 36], [40, 40]]),
    ]) expect(needsRepair(p)).toBe(false);
  });
  it("den i jediný měsíc opraví podle hodin; nový měřič od nuly nechá", () => {
    const H = 3600_000;
    const hours: StatPoint[] = [{ t: D - H, state: 1000, change: 1 }, { t: D, state: 1002, change: 2 }, { t: D + H, state: 1005, change: 2007 }, { t: 2 * D, state: 1009, change: 4 }, { t: 2 * D + H, state: 1010, change: 1 }];
    expect(ch(repairByHours([{ t: D, state: 1005, change: 2009 }, { t: 2 * D, state: 1010, change: 5 }], hours))).toEqual([5, 5]);
    expect(ch(repairByHours([{ t: D, state: 1010, change: 2014 }], hours))).toEqual([10]);
    expect(ch(repairByHours([{ t: D, state: 9, change: 9 }], [{ t: D, state: 4, change: 4 }, { t: D + H, state: 9, change: 5 }]))).toEqual([9]);
    // denní měřič po měsících: víc vynulování, žádná oprava
    expect(ch(repairByHours([{ t: D, state: 3, change: 12 }], [{ t: D, state: 5, change: 5 }, { t: D + H, state: 4, change: 4 }, { t: D + 2 * H, state: 3, change: 3 }]))).toEqual([12]);
  });
  it("dlouhé období: jen měřič, který neklesá", () => {
    expect(ch(repairByState(pts([[1040, 40], [1080, 5040], [1120, 40], [1165, 2130], [1200, 35]])))).toEqual([40, 40, 40, 45, 35]);
    const monthly = pts([[38, 1100], [20, 900], [41, 1200], [15, 800], [30, 1000]]);
    expect(repairByState(monthly)).toBe(monthly);
  });
  it("hodiny si načte jen při chybě", async () => {
    const calls: string[] = [];
    const mk = (bad: number) => ({
      callWS: async (m: { period: string }) => {
        calls.push(m.period);
        const day = (k: number, change: number) => ({ start: T + k * D, state: 1000 + 40 * k, change });
        const rows = m.period === "day" ? [day(1, 40 + bad), day(2, 40), day(3, 40)] : [{ start: T + D - 3600_000, state: 1000, change: 0 }, day(1, 40 + bad), day(2, 40), day(3, 40)];
        return { "sensor.x": rows };
      },
    }) as unknown as HomeAssistant;
    expect(ch(await loadStatistics(mk(9000), "sensor.x", T + D, T + 4 * D, "day"))).toEqual([40, 40, 40]);
    expect(calls).toEqual(["day", "hour"]);
    calls.length = 0;
    expect(ch(await loadStatistics(mk(0), "sensor.x", T + D, T + 5 * D, "day"))).toEqual([40, 40, 40]);
    expect(calls).toEqual(["day"]);
  });
  it("měřič ve W nebo kW má jednotku energie", () => {
    expect(meterUnit("kW", { state_class: "total_increasing" })).toBe("kWh");
    expect(meterUnit("kW", { state_class: "measurement" })).toBe("kW");
    expect(meterUnit("m³", { state_class: "total" })).toBe("m³");
  });
});

it("O175: Podíly s hodnotami nad grafem", async () => {
  const st = (v: string) => ({ state: v, attributes: { unit_of_measurement: "kWh" } });
  const el = document.createElement("vi-graph-card") as HTMLElement & { hass: unknown; setConfig(c: unknown): void; updateComplete: Promise<unknown> };
  el.hass = { language: "cs", states: { "sensor.a": st("5"), "sensor.b": st("3") }, callWS: async () => ({}), locale: { language: "cs" } };
  const base = { type: "custom:vi-graph-card", chart: "share", entities: ["sensor.a", "sensor.b"] };
  el.setConfig(base);
  document.body.append(el);
  await el.updateComplete;
  expect(el.shadowRoot!.querySelector(".sharew.top")).toBeNull();
  el.setConfig({ ...base, share_legend: "top" });
  await el.updateComplete;
  expect(el.shadowRoot!.querySelectorAll(".sharew.top .shl .lg")).toHaveLength(2);
});
