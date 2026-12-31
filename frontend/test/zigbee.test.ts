// @vitest-environment happy-dom
// Karta Topologie Zigbee: hlavní cesta, síla spojů, nedostupnost, všechny podoby a načtení mapy.
import { afterEach, describe, expect, it } from "vitest";
import { render } from "lit";
import "../src/index";
import data from "./vi-zigbee.json";
import { demoZigbee, ZIG_BRIDGE } from "../demo/zigbee-data";
import { lqiOf, lqiQuality, parseZigbee, zigbeeParents, zigbeeTree, type RawLink } from "../src/core/zigbee-map";
import { ZIGBEE_KINDS, zigbeeKind } from "../src/core/zigbee-kind";
import { fanLayout, fanLayoutFor } from "../src/parts/net-layout";
import cs from "../src/i18n/cs.json";

const wait = () => new Promise((r) => setTimeout(r, 30));
afterEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
});

const node = (id: string, zt: "coordinator" | "router" | "end") => ({ id, zt });
const link = (asked: string, near: string, lqi: number, rel = 2, up = false): RawLink => ({ asked, near, lqi, rel, up });

describe("hlavní cesta", () => {
  const nodes = [node("c", "coordinator"), node("a", "router"), node("b", "router"), node("e", "end")];
  const p = (l: RawLink[]) => Object.fromEntries(zigbeeParents(nodes, l));
  it("směrovací tabulka má přednost před silou spoje", () => {
    expect(p([link("c", "a", 200), link("c", "b", 200), link("b", "a", 60, 2, true)])).toEqual({ a: "c", b: "a" });
  });
  it("bez tabulky dvě silná spojení místo jednoho velmi slabého", () => {
    expect(p([link("c", "a", 250), link("a", "b", 250), link("c", "b", 5)])).toEqual({ a: "c", b: "a" });
  });
  it("smyčka ve směrovacích tabulkách nevznikne", () => {
    const out = p([link("c", "a", 100), link("a", "b", 200, 2, true), link("b", "a", 200, 2, true)]);
    for (const id of ["a", "b"]) {
      let at: string | undefined = id;
      for (let i = 0; at && at !== "c" && i < 5; i++) at = out[at];
      expect(at).toBe("c");
    }
  });
  it("koncové zařízení je u routeru, který ho má za potomka", () => {
    expect(p([link("c", "a", 200), link("c", "b", 200), link("a", "e", 90, 1), link("b", "e", 200, 3)]).e).toBe("a");
  });
  it("bez spoje nemá rodiče a nikdy se netváří jako připojené", () => {
    expect(p([link("c", "a", 200)])).toEqual({ a: "c" });
    expect(Object.fromEntries(zigbeeParents([node("a", "router")], []))).toEqual({});
  });
  it("síla spoje: horší ze dvou stran, nula = nezměřeno", () => {
    const l = lqiOf([link("a", "b", 120), link("b", "a", 80), link("a", "c", 0)]);
    expect([l("b", "a"), l("a", "c")]).toEqual([80, undefined]);
    expect([49, 50, 99, 100, undefined].map((x) => lqiQuality(x))).toEqual(["poor", "fair", "fair", "good", undefined]);
  });
});

describe("data", () => {
  it("celá síť je v jednom stromu a nové zařízení je bez spojení", () => {
    const d = demoZigbee();
    const m = parseZigbee(d.payload, d as never)!;
    expect(m.nodes).toHaveLength(data.devices.length);
    expect(m.nodes.filter((n) => n.loose).map((n) => n.name)).toEqual(["Pokoj pro hosty teploměr"]);
    const t = zigbeeTree(m, [], {}, "Koordinátor");
    expect(t.byId.size).toBe(data.devices.length);
    expect(t.byId.get(t.root)!.name).toBe("Koordinátor");
    expect(m.nodes.find((n) => n.name === "Garáž strop")!.silent).toBe(true);
    expect(m.nodes.find((n) => n.name === "Kuchyně voda")!.battery).toBe("sensor.kuchyne_voda_battery");
  });
  it("rozbitá data kartu neshodí", () => {
    for (const x of [undefined, null, 5, {}, { devices: [] }, { devices: [null, 5, {}] }]) expect(parseZigbee(x)).toBeUndefined();
    expect(parseZigbee({ devices: [{ id: "x", type: "Router" }], map: { links: [null, [1, 2], ["x", "y"]], failed: 3 } })!.nodes[0]).toMatchObject({ id: "x", loose: true });
  });
  it("druhy zařízení mají ikonu i název v editoru", () => {
    for (const k of Object.keys(ZIGBEE_KINDS)) if (k !== "coordinator") expect((cs as Record<string, Record<string, string>>).zig[`k_${k}`], k).toBeTruthy();
    expect([zigbeeKind("x", "Hue motion outdoor sensor"), zigbeeKind("x", "Door and window sensor"), zigbeeKind("x", "Zigbee smart switch"), zigbeeKind("Lampa", undefined, ["light.x"]), zigbeeKind("x")]).toEqual(["motion_out", "contact", "wallswitch", "bulb", "unknown"]);
    // „Controller“ v sobě má „roller“: 20 LED pásků se tak tvářilo jako žaluzie (ostrá síť, 31. 12. 2026).
    expect([zigbeeKind("x", "Zigbee LED Controller WW/CW (pro)", ["light.x"]), zigbeeKind("x", "Roller blind"), zigbeeKind("Závěsné světlo", undefined, ["light.x"]), zigbeeKind("x", "FYRTUR roller blind, block-out")]).toEqual(["strip", "blinds", "pendant", "blinds"]);
    expect(parseZigbee({ devices: [{ id: "x", type: "Router", model: "Automatically generated definition", code: "GL-1" }] })!.nodes[0].model).toBeUndefined();
  });
});

type El = HTMLElement & { setConfig(c: unknown): void; hass: unknown; updateComplete: Promise<unknown>; w: number; requestUpdate(): void };
const mount = async (cfg: object = {}, o: Parameters<typeof demoZigbee>[0] = {}, admin = true, callWS: (m: { type: string }) => Promise<unknown> = async () => ({})) => {
  const d = demoZigbee(o);
  const calls: { type: string }[] = [];
  let push: (m: unknown) => void = () => undefined;
  const el = document.createElement("vi-zigbee-card") as El;
  el.hass = {
    language: "cs", states: d.states, entities: d.entities, devices: d.devices, themes: { darkMode: true }, user: { is_admin: admin, id: "u" }, callService: async () => undefined,
    callWS: (m: { type: string }) => (calls.push(m), callWS(m)),
    connection: { subscribeMessage: async (cb: (m: unknown) => void, m: { type: string }) => (calls.push(m), (push = cb), cb({ payload: d.payload }), async () => undefined) },
  };
  el.setConfig({ type: "custom:vi-zigbee-card", ...cfg });
  document.body.appendChild(el);
  await wait();
  el.w = 1000;
  el.requestUpdate();
  await el.updateComplete;
  const text = () => el.shadowRoot!.textContent!.replace(/\s+/g, " ");
  const tap = async (label: string) => {
    const b = [...el.shadowRoot!.querySelectorAll("button")].find((x) => x.textContent!.trim().startsWith(label));
    expect(b, label).toBeTruthy();
    b!.click();
    await wait();
    await el.updateComplete;
  };
  return { el, calls, text, tap, push: (extra: object) => push({ payload: { ...d.payload, ...extra } }) };
};

describe("karta", () => {
  it.each([{}, { view: "fan" }, { mesh: "all" }, { layout: "compact" }, { layout: "minimal" }, { view: "fan", mesh: "all" }])("%j: bez undefined a NaN ve všech stavech", async (cfg) => {
    for (const o of [{}, { off: ["Garáž strop"] }, { bridge: false }, { map: false }, { scanning: true }, { error: true }, { empty: true }]) {
      const { el, text } = await mount(cfg, o);
      expect(text()).not.toMatch(/undefined|NaN|zig\.|net\./);
      expect(el.shadowRoot!.innerHTML).not.toMatch(/="[^"]*(undefined|NaN)/);
      el.remove();
    }
  });
  it("v pořádku ukáže počet zařízení a mapu nikdy nenačítá sama", async () => {
    const { text, calls } = await mount();
    expect(text()).toContain("Vše dostupné – zařízení: 73");
    expect(calls.map((c) => c.type)).not.toContain("vi/zigbee/scan");
    expect(calls.find((c) => c.type === "vi/zigbee/subscribe")).toEqual({ type: "vi/zigbee/subscribe", entity: ZIG_BRIDGE });
  });
  it("nedostupné zařízení se hlásí, s vypnutým hlášením ne", async () => {
    const id = data.devices.find((d) => d.name === "Terasa nástěnné 1")!.id;
    expect((await mount({}, { off: ["Terasa nástěnné 1"] })).text()).toContain("Nedostupné: Terasa nástěnné 1");
    expect((await mount({ devices: [{ id, mute: true }] }, { off: ["Terasa nástěnné 1"] })).text()).toContain("Vše dostupné");
  });
  it("Zigbee2MQTT neběží: jedna hláška místo desítek výpadků, bez načtení", async () => {
    const { text } = await mount({}, { bridge: false });
    expect(text()).toContain("Zigbee2MQTT neběží");
    expect(text()).not.toContain("Nedostupné: ");
    expect(text()).not.toContain("Načíst znovu");
  });
  it("bez mapy strom nekreslí", async () => {
    const { el, text } = await mount({}, { map: false });
    expect(text()).toContain("Mapa spojení ještě není načtená");
    expect(el.shadowRoot!.querySelectorAll(".nm-node").length).toBe(0);
  });
  it("načtení se nejdřív zeptá, pak pošle požadavek; chybu ukáže", async () => {
    const { tap, calls, text, push, el } = await mount();
    await tap("Načíst znovu");
    expect(calls.map((c) => c.type)).not.toContain("vi/zigbee/scan");
    await tap("Načíst");
    expect(calls.filter((c) => c.type === "vi/zigbee/scan")).toHaveLength(1);
    push({ scanning: 1767000000 });
    await wait();
    await el.updateComplete;
    expect(text()).toContain("Načítám mapu");
    push({ scanning: null, scan_error: "timeout" });
    await wait();
    await el.updateComplete;
    expect(text()).toContain("Mapu se nepodařilo načíst");
  });
  it("načítat smí jen správce a jen s povoleným tlačítkem", async () => {
    expect((await mount({}, {}, false)).text()).not.toContain("Načíst");
    expect((await mount({ scan_button: false })).text()).not.toContain("Načíst");
    expect((await mount({}, { map: false }, false)).text()).toContain("Načíst ji může správce");
  });
  it("filtr slabých baterií nechá svítit jen je a jejich cestu", async () => {
    const { el, tap } = await mount({ filter_mode: "hide" });
    const all = el.shadowRoot!.querySelectorAll(".nm-node").length;
    await tap("Slabá baterie");
    const n = el.shadowRoot!.querySelectorAll(".nm-node").length;
    expect(n).toBeGreaterThan(2);
    expect(n).toBeLessThan(all / 2);
  });
  it("zjednodušená ukáže jen to, co potřebuje pozornost", async () => {
    const { el, text } = await mount({ layout: "compact" }, { off: ["Obývák teploměr"] });
    expect(text()).toContain("Obývák teploměr");
    expect(text()).toContain("Kuchyně voda");
    expect(el.shadowRoot!.querySelectorAll(".nm-node").length).toBeLessThanOrEqual(6);
  });
});

describe("velký vějíř na široké kartě (O402)", () => {
  const d = demoZigbee();
  const tree = zigbeeTree(parseZigbee(d.payload, d as never)!, [], {}, "Koordinátor");
  const extra = { tags: 0, signal: false, px: () => 0, even: true };
  const at = (W: number, H = 0, closed = new Set<string>()) => fanLayoutFor(tree, closed, extra, W, H);
  it("dva sloupce na každé straně, skoro o polovinu nižší, bez překryvu a se spojem ke každému", () => {
    const [one, two] = [at(1200), at(2180)];
    expect(two.h).toBeLessThan(one.h * 0.62);
    expect(new Set(two.wires.map((w) => w.id)).size).toBe(tree.byId.size - 1);
    const box = two.nodes.map((n) => {
      const mid = n.label === "below";
      return { id: n.id, x0: n.label === "left" ? n.x - n.size / 2 - 8 - n.lw : n.x - (mid ? n.lw : n.size) / 2, x1: n.label === "right" ? n.x + n.size / 2 + 8 + n.lw : n.x + (mid ? n.lw : n.size) / 2, y0: n.y - n.size / 2, y1: n.y + n.size / 2 + (mid ? 40 : 0) };
    });
    for (const n of box) expect(n.x0 >= 0 && n.x1 <= two.w && n.y0 >= 0 && n.y1 <= two.h, n.id).toBe(true);
    expect(box.flatMap((a, i) => box.slice(i + 1).filter((b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1).map((b) => `${a.id}×${b.id}`))).toEqual([]);
    expect([...two.wires, ...two.flows].every((w) => w.d.startsWith("M") && !/NaN|undefined/.test(w.d))).toBe(true);
  });
  it("užší karta a malá síť zůstanou, jak byly; celá obrazovka vybere větší mapu", () => {
    expect(at(1300)).toEqual(fanLayout(tree, new Set(), extra));
    const small = zigbeeTree(parseZigbee({ ...(d.payload as object), devices: data.devices.slice(0, 26) }, d as never)!, [], {}, "Koordinátor");
    expect(fanLayoutFor(small, new Set(), extra, 2180).w).toBe(1220);
    expect(at(1280, 650).w).toBeGreaterThan(1220);
    expect(at(800, 1600).w).toBe(1220);
  });
});

describe("editor", () => {
  it("všechny sekce ve všech podobách bez chyb a bez nepřeložených textů", async () => {
    const d = demoZigbee();
    const C = customElements.get("vi-zigbee-card") as unknown as { getConfigElement(): El };
    for (const layout of ["normal", "compact", "minimal"]) {
      const ed = C.getConfigElement() as El & { renderSection(id: string): unknown };
      ed.hass = { language: "cs", states: d.states, entities: d.entities, devices: d.devices, user: { is_admin: true, id: "u" }, callWS: async () => ({}), connection: { subscribeMessage: async (cb: (m: unknown) => void) => (cb({ payload: d.payload }), async () => undefined) } };
      ed.setConfig({ type: "custom:vi-zigbee-card", layout });
      document.body.appendChild(ed);
      await wait();
      for (const id of ["entity", "content", "parts", "behavior", "look", "layout", "advanced"]) {
        const box = document.createElement("div");
        render(ed.renderSection(id) as never, box);
        expect(box.innerHTML, `${layout} ${id}`).not.toMatch(/(zig|net)\.(ed|k|f)_|undefined/);
        expect(box.innerHTML, `${layout} ${id}`).not.toMatch(/Wi-Fi|UniFi/);
      }
    }
  });
  it("automatické načítání se zapíše i do karty, jinak HA nerozsvítí Uložit (O401)", async () => {
    const d = demoZigbee();
    let fail = false;
    const sent: Record<string, unknown>[] = [];
    const C = customElements.get("vi-zigbee-card") as unknown as { getConfigElement(): El };
    const ed = C.getConfigElement() as El & { renderSection(id: string): unknown };
    ed.hass = { language: "cs", states: d.states, entities: d.entities, devices: d.devices, user: { is_admin: true, id: "u" }, callWS: async (m: Record<string, unknown>) => { if (m.type === "vi/zigbee/auto") { sent.push(m); if (fail) throw new Error("x"); } return {}; }, connection: { subscribeMessage: async (cb: (m: unknown) => void) => (cb({ payload: d.payload }), async () => undefined) } };
    ed.setConfig({ type: "custom:vi-zigbee-card" });
    const saved: { auto_load?: unknown }[] = [];
    ed.addEventListener("config-changed", (e) => saved.push((e as CustomEvent).detail.config));
    document.body.appendChild(ed);
    await wait();
    const box = document.createElement("div");
    const draw = () => render(ed.renderSection("content") as never, box);
    const pick = async (v: string) => {
      draw();
      const s = [...box.querySelectorAll("select")].find((x) => [...x.options].some((o) => o.value === "-1"))!;
      s.value = v;
      s.dispatchEvent(new Event("change"));
      await wait();
      draw();
    };
    await pick("-1");
    expect(saved.at(-1)!.auto_load).toEqual({ day: -1, time: "03:00" });
    expect(sent.at(-1)).toMatchObject({ day: -1, time: "03:00" });
    expect(box.textContent).toContain("Uloženo");
    await pick("off");
    expect(saved.at(-1)!.auto_load).toBe(false);
    fail = true;
    await pick("2");
    expect(saved.at(-1)!.auto_load).toBe(false);
    expect(box.textContent).not.toContain("✓");
  });
});
