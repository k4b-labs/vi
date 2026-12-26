// @vitest-environment happy-dom
// Graf: zapamatovaná legenda (O176), hodnoty v barvě grafu (O178), zvýraznění dílu (O179).
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import "../src/index";
import { shareAt } from "../src/parts/chart";

beforeEach(() => localStorage.clear());
afterEach(() => document.body.replaceChildren());
const st = (v: string) => ({ state: v, attributes: { unit_of_measurement: "kWh" } });
type El = HTMLElement & { hass: unknown; setConfig(c: unknown): void; updateComplete: Promise<unknown> };
const card = async (cfg: object = {}) => {
  document.body.replaceChildren();
  const el = document.createElement("vi-graph-card") as El;
  el.hass = { language: "cs", states: { "sensor.a": st("6"), "sensor.b": st("2") }, callWS: async () => ({}), locale: { language: "cs" } };
  el.setConfig({ type: "custom:vi-graph-card", chart: "share", entities: [{ entity: "sensor.a", color: "#ff0000" }, { entity: "sensor.b", color: "#00ff00" }], ...cfg });
  document.body.append(el);
  await el.updateComplete;
  return el;
};
const lg = (el: El) => [...el.shadowRoot!.querySelectorAll<HTMLElement>(".lg")];
const off = (el: El) => lg(el).map((x) => x.classList.contains("off"));

describe("O176: skrytí v legendě přežije obnovení", () => {
  it.each(["share", "history", "bars"])("%s", async (chart) => {
    let el = await card({ chart });
    lg(el)[1].click();
    await el.updateComplete;
    expect(off(el)).toEqual([false, true]);
    el = await card({ chart });
    expect(off(el)).toEqual([false, true]);
    expect(off(await card({ chart, name: "Jiná karta" }))).toEqual([false, false]);
    el = await card({ chart });
    lg(el)[1].click();
    expect(localStorage.length).toBe(0);
  });
  it("výchozí skrytou řadu jde natrvalo zapnout, změna v editoru platí hned", async () => {
    const ents = (hidden: boolean) => ({ entities: ["sensor.a", { entity: "sensor.b", ...(hidden ? { hidden: true } : {}) }] });
    const el = await card(ents(true));
    expect(off(el)).toEqual([false, true]);
    lg(el)[1].click();
    expect(off(await card(ents(true)))).toEqual([false, false]);
    expect(off(await card(ents(false)))).toEqual([false, false]);
  });
});

it("O178: hodnota v barvě dílu jen na přání", async () => {
  const col = (el: El) => el.shadowRoot!.querySelector<HTMLElement>(".lg b .lgv")?.getAttribute("style") ?? "";
  expect(col(await card())).toBe("");
  expect(col(await card({ legend_value_color: true }))).toMatch(/color: #f8/);
  expect(col(await card({ legend_value_color: true, share_legend: "top" }))).toMatch(/color: #f8/);
  expect(col(await card({ legend_value_color: true, chart: "history" }))).toMatch(/color: #f8/);
  // Jen číslo; jednotka a procenta v barvě textu.
  const b = (await card({ legend_value_color: true })).shadowRoot!.querySelector(".lg b")!;
  expect(b.querySelector(".lgv")!.textContent).toBe("6");
  expect(b.textContent).toBe("6 kWh · 75 %");
});

describe("O179: díl pod myší", () => {
  const p = [{ v: 6 }, { v: 2 }];
  it("podle úhlu, prstenec bez středu", () => {
    expect(shareAt(p, "ring", 0.9, 0.5)).toBe(0);
    expect(shareAt(p, "ring", 0.22, 0.22)).toBe(1);
    expect(shareAt(p, "ring", 0.5, 0.5)).toBeUndefined();
    expect(shareAt(p, "pie", 0.55, 0.5)).toBe(0);
    expect(shareAt(p, "pie", 0.02, 0.02)).toBeUndefined();
    expect(shareAt([{ v: 0 }, { v: 3 }], "ring", 0.9, 0.5)).toBe(1);
    expect(shareAt([{ v: 0 }], "ring", 0.9, 0.5)).toBeUndefined();
  });
  it("najetí na legendu zvýrazní i díl a po odjetí zmizí", async () => {
    const el = await card();
    const ev = (n: string) => Object.assign(new Event(n), { pointerType: "mouse" });
    lg(el)[1].dispatchEvent(ev("pointerenter"));
    await el.updateComplete;
    const cls = () => [...el.shadowRoot!.querySelectorAll(".shg")].map((x) => x.getAttribute("class")!.trim());
    expect(cls()).toEqual(["shg dim", "shg hot"]);
    expect(lg(el)[1].classList.contains("hot")).toBe(true);
    lg(el)[1].dispatchEvent(ev("pointerleave"));
    await el.updateComplete;
    expect(cls()).toEqual(["shg", "shg"]);
  });
});
