// @vitest-environment happy-dom
// Karta Port Manager: porty, varování, filtry, tabulka, podrobnosti a ovládání.
import { afterEach, describe, expect, it } from "vitest";
import "../src/index";
import own from "./vi-network.json";
import { demoNet } from "../demo/net-data";
import { netTree } from "../src/core/net-map";
import { portActionsOf } from "../src/core/net-control";
import { bytesText, portDevices, portMatches, portsOf, portWarn, type PortView } from "../src/core/net-ports";
import { parseViNetwork } from "../src/core/net-source";
import type { HomeAssistant } from "../src/core/types";

const tree = netTree(parseViNetwork(own)!);
const wait = () => new Promise((r) => setTimeout(r, 30));
afterEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
});

describe("výpočty", () => {
  it("prvky s porty: nejdřív switch, pak router; port routeru k internetu je označený", () => {
    const l = portDevices(tree);
    expect(l.map((n) => n.name)).toEqual(["Hlavní switch", "Router", "AP garáž", "AP obývák", "AP patro"]);
    expect(portsOf(tree, l[1]).filter((p) => p.uplink).map((p) => p.port)).toEqual([9]);
  });
  it("prázdný port s hlášenými 10 Mb/s je volný, se zařízením obsazený", () => {
    const map = parseViNetwork(own)!;
    const t = netTree({ ...map, nodes: map.nodes.map((n) => (n.role === "switch" ? { ...n, ports: [{ port: 2, speed: 10 }, { port: 6, speed: 10 }] } : n)) });
    const ports = portsOf(t, t.byId.get(portDevices(t).find((n) => n.role === "switch")!.id)!);
    expect([ports[1].link, ports[5].link]).toEqual(["off", "slow"]);
  });
  it("varování: pomalá linka jen u síťových prvků, smyčka u všech", () => {
    const p = (o: object) => ({ port: 1, more: 0, uplink: false, link: "slow", ...o }) as unknown as PortView;
    expect(portWarn(p({ node: { role: "client" } }))).toBeUndefined();
    expect(portWarn(p({ node: { role: "ap" } }))).toBe("slow");
    expect(portWarn(p({ uplink: true }))).toBe("slow");
    expect(portWarn(p({ link: "gig", stp: "blocking" }))).toBe("blocked");
    expect(portWarn(p({ link: "off", stp: "blocking" }))).toBeUndefined();
    expect([portMatches(p({}), "used"), portMatches(p({}), "free"), portMatches(p({}), "warn"), portMatches(p({ link: "off" }), "free")]).toEqual([true, false, false, true]);
  });
  it("množství dat", () => {
    expect([bytesText(0, "cs"), bytesText(950, "cs"), bytesText(3.4e9, "cs"), bytesText(1.14e11, "cs")]).toEqual(["0 B", "950 B", "3,4 GB", "114 GB"]);
  });
  it("ovládání se u portu k internetu nikdy nenabídne", () => {
    const hass = { states: { "button.c": { state: "x" }, "switch.poe": { state: "on" }, "switch.p": { state: "off" } } } as unknown as HomeAssistant;
    const e = { cycle: "button.c", poe: "switch.poe", port: "switch.p" };
    const p = (o: object) => ({ port: 3, more: 0, uplink: false, link: "gig", ...o }) as unknown as PortView;
    const ids = (x: PortView, c: object | undefined, gw = false) => portActionsOf(hass, x, e, c, gw).map((a) => [a.id, a.label, a.call[1]].join(" "));
    expect(ids(p({}), { show: true })).toEqual(["cycle act_cycle press", "poe act_poe_off turn_off", "port act_port_on turn_on"]);
    expect(ids(p({ uplink: true }), { show: true })).toEqual([]);
    expect(ids(p({}), { show: true }, true)).toEqual([]);
    expect(ids(p({}), undefined)).toEqual([]);
    expect(ids(p({ link: "off" }), { show: true, poe: false })).toEqual(["port act_port_on turn_on"]);
  });
});

type El = HTMLElement & { setConfig(c: unknown): void; hass: unknown; updateComplete: Promise<unknown>; w: number; requestUpdate(): void };
const mount = async (cfg: object, from: "map" | "own" | "none" = "own", w = 1000) => {
  const d = demoNet({ traffic: true, slow: "AP garáž" });
  const sent: unknown[] = [];
  const states: Record<string, unknown> = from === "map" ? d.states : from === "own" ? { "sensor.s": { entity_id: "sensor.s", state: "28", attributes: { vi_network: "s1" } } } : {};
  for (const [k, state] of [["button.c13", "unknown"], ["switch.poe13", "on"], ["switch.p49", "on"]]) states[k] = { entity_id: k, state, attributes: {} };
  const reg = [["button.c13", "power_cycle", 13], ["switch.poe13", "poe", 13], ["switch.p49", "port", 49]].map(([entity_id, k, i]) => ({ entity_id, platform: "unifi", unique_id: `${k}-02:00:00:00:00:02_${i}`, disabled_by: null }));
  const hass = {
    states, entities: { ...(from === "map" ? d.entities : {}), ...Object.fromEntries(reg.map((r) => [r.entity_id, { platform: "unifi", entity_id: r.entity_id, device_id: "d" }])) },
    language: "cs", user: { is_admin: true, id: "u" }, services: {}, devices: { d: { model: "USW 48 PoE", connections: [["mac", "02:00:00:00:00:02"]] } }, areas: {}, localize: () => "",
    callService: async (...a: unknown[]) => void sent.push(a.slice(0, 3)), callApi: async () => [],
    callWS: async (m: { type: string }) => (m.type.includes("entity_registry/get_entries") ? Object.fromEntries(reg.map((r) => [r.entity_id, r])) : m.type.includes("entity_registry") ? reg : {}),
    connection: { subscribeMessage: async (cb: (m: unknown) => void) => (cb({ payload: from === "own" ? own : d.payload }), () => {}), addEventListener() {}, removeEventListener() {} },
  };
  const el = document.createElement("vi-ports-card") as El;
  el.setConfig({ type: "custom:vi-ports-card", ...cfg });
  el.hass = hass;
  document.body.appendChild(el);
  el.w = w;
  await wait();
  el.requestUpdate();
  await wait();
  return { r: el.shadowRoot!, el, sent };
};

describe("karta", () => {
  it.each([{}, { port_colors: "vlan" }, { port_devices: false }, { table: { ports: "all", columns: ["stp", "label"] } }, { table: "x", controls: "x", replay: "x" }, { filters: false }, { device: "02:00:00:00:00:01" }, { device: "neznámý" }, { layout: "compact" }, { layout: "minimal" }, { traffic: false, warnings: false }])("vykreslí %j ze všech zdrojů a šířek", async (cfg) => {
    for (const from of ["own", "map", "none"] as const)
      for (const w of [300, 640, 1600]) expect((await mount(cfg, from, w)).r.innerHTML).not.toMatch(/undefined|NaN|\[object/);
  });
  it("52 portů, řádky jen obsazených; filtry a řazení", async () => {
    const { r } = await mount({});
    expect(r.querySelectorAll('[part="port"]').length).toBe(52);
    expect(r.querySelectorAll(".pm-row").length).toBe(17);
    const tap = async (text: string) => {
      [...r.querySelectorAll<HTMLElement>(".nm-chip, .pm-head button")].find((b) => b.textContent!.includes(text))!.click();
      await wait();
    };
    await tap("Kamery");
    expect(r.querySelectorAll(".pm-row").length).toBe(4);
    expect(r.querySelectorAll(".npc.dim").length).toBe(48);
    await tap("Kamery");
    await tap("PoE");
    await tap("PoE");
    expect(r.querySelector<HTMLElement>(".pm-row")!.dataset.port).toBe("44");
    await tap("Volné");
    expect(r.querySelectorAll(".pm-row").length).toBe(35);
  });
  it("pomalá linka vysílače je v tabulce i v záhlaví, vypnout jde", async () => {
    expect((await mount({}, "map")).r.querySelectorAll(".pm-bad").length).toBe(1);
    expect((await mount({}, "map")).r.textContent).toContain("Port 44: pomalá linka");
    expect((await mount({ warnings: false }, "map")).r.textContent).not.toContain("pomalá linka");
  });
  it("podrobnosti portu; ovládání se zeptá a u portu k internetu není", async () => {
    const open = async (cfg: object, port: number) => {
      const m = await mount(cfg);
      m.r.querySelector<HTMLElement>(`[part="port"][data-port="${port}"]`)!.click();
      await wait();
      return m;
    };
    const a = await open({ controls: { show: true } }, 13);
    expect(a.r.querySelector('[part="details"]')!.textContent).toContain("6,5 W");
    const btn = () => [...a.r.querySelectorAll<HTMLElement>('[part="controls"] .nm-chip')];
    expect(btn().map((b) => b.textContent!.trim())).toEqual(["Restart napájení portu", "Vypnout napájení portu"]);
    btn()[1].click();
    await wait();
    expect(a.sent).toEqual([]);
    a.r.querySelector<HTMLElement>('[part="controls"] .nm-chip.sel')!.click();
    await wait();
    expect(a.sent).toEqual([["switch", "turn_off", { entity_id: "switch.poe13" }]]);
    expect((await open({ controls: { show: true } }, 49)).r.querySelector('[part="controls"]')).toBeNull();
    expect((await open({}, 13)).r.querySelector('[part="controls"]')).toBeNull();
  });
  it("přepnutí na router si karta pamatuje", async () => {
    const { r } = await mount({});
    [...r.querySelectorAll<HTMLElement>(".pm-devs .nm-chip")][1].click();
    await wait();
    expect(r.querySelectorAll('[part="port"]').length).toBe(11);
    expect((await mount({})).r.querySelectorAll('[part="port"]').length).toBe(11);
  });
});
