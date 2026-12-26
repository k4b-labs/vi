// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { rowEnds } from "../src/parts/values-center";
import { windowPoints } from "../src/parts/chart";
import { smoothPoints } from "../src/core/series";
import { viIconFor } from "../src/icons/catalog";
import "../src/index";

type El = HTMLElement & { hass: unknown; setConfig(c: unknown): void; updateComplete: Promise<unknown> };
const st = (id: string, state: string) => ({ entity_id: id, state, attributes: { friendly_name: id }, last_changed: "2026-12-25T10:00:00Z", last_updated: "2026-12-25T10:00:00Z" });
const hass = { states: { "sensor.a": st("sensor.a", "5"), "sensor.b": st("sensor.b", "7") }, language: "cs", locale: { language: "cs" }, callWS: async () => ({}), callService: async () => undefined };
const graph = { type: "custom:vi-graph-card", entities: ["sensor.a", "sensor.b"] };

async function mount(tag: string, config: Record<string, unknown>): Promise<El> {
  const el = document.createElement(tag) as El;
  el.setConfig(config);
  el.hass = hass;
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

it("O269: poslední hodnota každé řady je vpravo, i po zalomení", () => {
  expect(rowEnds([0, 0, 50, 50])).toEqual([false, true, false, true]);
  expect(rowEnds([0, 0, 0])).toEqual([false, false, true]);
  // Sama v řadě zůstane vlevo.
  expect(rowEnds([0, 0, 50])).toEqual([false, true, false]);
  expect(rowEnds([0])).toEqual([false]);
});

describe("O272: vypnutí a zapnutí vrátí nastavení", () => {
  type Ed = El & { config: Record<string, unknown>; keepSwitch(p: string, on: boolean, make: () => unknown): void };
  it("sdílený keepSwitch i bez schované hodnoty", async () => {
    const ed = (await mount("vi-graph-card-editor", { ...graph, name: "Moje" })) as Ed;
    ed.keepSwitch("name", false, () => "x");
    expect(ed.config.name).toBeUndefined();
    expect(ed.config.kept).toEqual({ name: "Moje" });
    ed.keepSwitch("name", true, () => "x");
    expect(ed.config.name).toBe("Moje");
    expect(ed.config.kept).toBeUndefined();
    ed.keepSwitch("title_x", true, () => "nové");
    expect(ed.config.title_x).toBe("nové");
  });
});

describe("Graf: velké hodnoty", () => {
  const hv = [{ entity: "sensor.a", show_name: false }, { entity: "sensor.b" }];
  it("O273: název pod hodnotou jde vypnout u každé zvlášť", async () => {
    const el = await mount("vi-graph-card", { ...graph, head_values: hv });
    expect([...el.shadowRoot!.querySelectorAll(".svi")].map((x) => !!x.querySelector(".svn"))).toEqual([false, true]);
  });
  it("O278: Žádná akce neotevře podrobnosti, výchozí ano", async () => {
    const opened = async (actions?: unknown) => {
      const el = await mount("vi-graph-card", { ...graph, head_values: hv, actions });
      let n = 0;
      el.addEventListener("hass-more-info", () => n++);
      el.shadowRoot!.querySelector<HTMLElement>(".svi")!.click();
      return n;
    };
    expect(await opened({ value: { tap_action: { action: "none" } } })).toBe(0);
    expect(await opened()).toBe(1);
  });
});

it("O286: ikony sítí", () => {
  for (const id of ["wifi", "bluetooth", "zigbee", "z-wave", "thread", "matter", "lan", "internet", "rf-433"]) expect(viIconFor(`vi:${id}`)?.id).toBe(id);
  expect(viIconFor("mdi:wifi")?.id).toBe("wifi");
  expect(viIconFor("mdi:router")?.id).toBe("router");
});

describe("Komenty O292–O296", () => {
  it("ikona hodnoty stojí v řádku s číslem, název je nad ní", async () => {
    const el = await mount("vi-graph-card", { ...graph, values: [{ entity: "sensor.a", name: "Teplota", icon: "mdi:thermometer" }] });
    const vt = el.shadowRoot!.querySelector(".vals .val .vt")!;
    expect([...vt.children].map((e) => e.className)).toEqual(["vn", "vr"]);
    expect([...vt.querySelector(".vr")!.children].map((e) => e.className)).toEqual(["vicon", "vv"]);
  });

  it("vyhlazená čára začíná na začátku období", () => {
    const pts = Array.from({ length: 20 }, (_, i) => ({ t: i * 10, v: i % 3, s: "" }));
    expect(smoothPoints(pts, 50, 190, 6)[0].t).toBe(50);
    // Data začínají až uvnitř období: čára začne s nimi, nic se nedomýšlí.
    expect(smoothPoints(pts.slice(10), 50, 190, 6)[0].t).toBe(100);
  });

  it("hodnota změněná krátce před obdobím platí od jeho začátku (dřív jen tečka na konci)", () => {
    const P = (t: number, v: number) => ({ t, v, s: String(v) });
    expect(windowPoints([P(10, 1), P(90, 0), P(200, 0)], 100, 200).map((p) => [p.t, p.v])).toEqual([[100, 0], [200, 0]]);
    expect(windowPoints([P(100, 1), P(200, 0)], 100, 200)).toHaveLength(2);
    expect(windowPoints([P(150, 1), P(200, 0)], 100, 200)).toHaveLength(2);
  });

  it("Schody: plocha pod čárou jen po zapnutí (O298)", async () => {
    const area = async (c: object) => (await mount("vi-graph-card", { ...graph, kind: "step", ...c })).shadowRoot!.querySelectorAll(".carea").length;
    expect(await area({})).toBe(0);
    expect(await area({ fill: true })).toBe(1);
    expect(await area({ entities: ["sensor.a", { entity: "sensor.b", kind: "step", fill: true }] })).toBe(1);
  });
});
