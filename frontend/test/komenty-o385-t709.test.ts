// @vitest-environment happy-dom
// Komenty T707–T709 a O385–O389: porty jako vlastní zařízení HA, porty vysílače, celá obrazovka po otočení, kolečko, editor.
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "lit";
import "../src/index";
import own from "./vi-network.json";
import { actionsOf, feedActionsOf } from "../src/core/net-control";
import { netTree } from "../src/core/net-map";
import { portDevices, portEntities, portsOf } from "../src/core/net-ports";
import { parseViNetwork } from "../src/core/net-source";
import type { HomeAssistant } from "../src/core/types";

const SW = "02:00:00:00:00:02";
const wait = () => new Promise((r) => setTimeout(r, 30));
const tree = netTree(parseViNetwork(own)!);
const ap = [...tree.byId.values()].find((n) => n.role === "ap" && !n.wireless && n.port)!;
const reg = [["button.c", "power_cycle"], ["switch.poe", "poe"], ["switch.p", "port"]].map(([entity_id, k]) => ({ entity_id, platform: "unifi", unique_id: `${k}-${SW}_${ap.port}`, disabled_by: null }));
const makeHass = () =>
  ({
    states: { "sensor.s": { entity_id: "sensor.s", state: "28", attributes: { vi_network: "s1" } }, ...Object.fromEntries(reg.map((r) => [r.entity_id, { entity_id: r.entity_id, state: "on", attributes: {} }])) },
    entities: Object.fromEntries(reg.map((r) => [r.entity_id, { platform: "unifi", device_id: "p" }])),
    devices: { p: { name: `Port ${ap.port}`, connections: [], identifiers: [["unifi", `port-${SW}_${ap.port}`]] } },
    language: "cs", user: { is_admin: true, id: "u" }, services: {}, areas: {}, localize: () => "", callService: async () => {}, callApi: async () => [],
    callWS: async (m: { type: string }) => (m.type.includes("get_entries") ? Object.fromEntries(reg.map((r) => [r.entity_id, r])) : {}),
    connection: { subscribeMessage: async (cb: (m: unknown) => void) => (cb({ payload: own }), () => {}), addEventListener() {}, removeEventListener() {} },
  }) as unknown as HomeAssistant;
type El = HTMLElement & { setConfig(c: unknown): void; hass: unknown; w: number; requestUpdate(): void; view?: { k: number; x: number; y: number } };
const mount = async (type: string, cfg: object, w = 1000) => {
  const el = document.createElement(type) as El;
  el.setConfig({ type: `custom:${type}`, ...cfg });
  el.hass = makeHass();
  document.body.appendChild(el);
  el.w = w;
  await wait();
  el.requestUpdate();
  await wait();
  return el;
};
const media = (land: boolean) => {
  const on = new Set<() => void>();
  const mq = { matches: land, addEventListener: (_: string, f: () => void) => on.add(f), removeEventListener: (_: string, f: () => void) => on.delete(f) };
  vi.spyOn(window, "matchMedia").mockImplementation((q: string) => (q.includes("landscape") ? mq : { matches: false, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
  return (v: boolean) => ((mq.matches = v), [...on].forEach((f) => f()));
};
afterEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("ovládání portů", () => {
  it("najde entity portu, i když má port v HA vlastní zařízení", async () => {
    const hass = makeHass();
    const sw = { ...tree.byId.get(SW)!, related: [] };
    portEntities(hass, sw, () => undefined);
    await wait();
    const ents = portEntities(hass, sw, () => undefined);
    expect([...ents.values()]).toEqual([{ cycle: "button.c", poe: "switch.poe", port: "switch.p" }]);
    expect(feedActionsOf(hass, tree, ap, ents, { show: true }).map((a) => a.id)).toEqual(["cycle", "poe", "port"]);
    expect(feedActionsOf(hass, tree, ap, ents, undefined)).toEqual([]);
  });
  it("vysílač má port k switchi, i když ho zdroj nepošle nebo hlásí jako volný; v Port Manageru je za switchem a routerem", () => {
    const p = portsOf(tree, { ...ap, ports: undefined, portIn: undefined });
    expect([p.length, p[0].uplink, p[0].node?.id, p[0].link !== "off"]).toEqual([1, true, SW, true]);
    const q = portsOf(tree, { ...ap, ports: [{ port: 4, up: false }], portIn: undefined });
    expect([q.length, q[0].port, q[0].uplink, q[0].link !== "off"]).toEqual([1, 4, true, true]);
    expect(portDevices(tree).map((n) => n.role).filter((r, i, l) => r !== l[i - 1])).toEqual(["switch", "gateway", "ap"]);
  });
  it("Mapa sítě: v podrobnostech vysílače porty i ovládání napájení", async () => {
    const el = await mount("vi-network-card", { controls: { show: true } });
    el.shadowRoot!.querySelector<HTMLElement>(`.nm-node[data-id="${ap.id}"]`)!.click();
    await wait();
    const text = () => el.shadowRoot!.querySelector('[part="details"]')!.textContent!;
    expect(text()).not.toContain("Vypnout napájení portu");
    el.shadowRoot!.querySelector<HTMLElement>('[part="controls"] .nm-net')!.click();
    await wait();
    expect(text()).toContain("Vypnout napájení portu");
    [...el.shadowRoot!.querySelectorAll<HTMLElement>(".nm-net")].find((b) => b.textContent!.includes("Porty"))!.click();
    await wait();
    expect(el.shadowRoot!.querySelectorAll(".nm-fold.open [part=port]").length).toBeGreaterThan(0);
  });
  it("Port Manager: port vysílače ovládá port switche", async () => {
    const el = await mount("vi-ports-card", { device: ap.id, controls: { show: true } });
    el.shadowRoot!.querySelector<HTMLElement>('[part="port"]')!.click();
    await wait();
    expect(el.shadowRoot!.querySelector('[part="controls"]')!.textContent).toContain("Restart napájení portu");
  });
});

it("znovu připojit najde zařízení podle MAC, i když nemá entitu UniFi (O395)", () => {
  const n = [...tree.byId.values()].find((x) => x.role === "client" && x.wireless)!;
  const hass = { ...makeHass(), services: { unifi: { reconnect_client: {} } }, devices: { tel: { connections: [["mac", n.id.toUpperCase()]] } } } as unknown as HomeAssistant;
  const ids = (c: object) => actionsOf(hass, tree, { ...n, related: [] }, { show: true, ...c }).map((a) => a.call);
  expect(ids({})).toEqual([["unifi", "reconnect_client", { device_id: "tel" }]]);
  expect(ids({ reconnect: false })).toEqual([]);
});

describe.each(["vi-network-card", "vi-ports-card"])("%s: Auto fullscreen po otočení", (type) => {
  const full = () => document.querySelectorAll(".vi-full-stage").length;
  it("otevře se po otočení a zavře zpátky; zavřená křížkem počká", async () => {
    const turn = media(false);
    await mount(type, { auto_fullscreen: true });
    expect(full()).toBe(0);
    turn(true);
    expect(full()).toBe(1);
    turn(false);
    expect(full()).toBe(0);
    turn(true);
    document.querySelector<HTMLElement>(".vi-full-stage button")!.click();
    await wait();
    expect(full()).toBe(0);
    turn(false);
    turn(true);
    expect(full()).toBe(1);
  });
  it("bez volby se neotevře; ručně otevřená po otočení zůstane", async () => {
    const turn = media(false);
    const el = await mount(type, {});
    turn(true);
    expect(full()).toBe(0);
    (el as unknown as { openFull(): void }).openFull();
    turn(false);
    expect(full()).toBe(1);
  });
});

describe("posun a přiblížení", () => {
  const wheel = (el: El, dy: number) => {
    const e = new WheelEvent("wheel", { deltaY: dy, bubbles: true, composed: true, cancelable: true });
    el.shadowRoot!.querySelector(".nm-stage")!.dispatchEvent(e);
    return e.defaultPrevented;
  };
  it.each([{}, { full_view: true }])("kolečko mapu nemění a stránka se roluje dál (O400)", async (cfg) => {
    const el = await mount("vi-network-card", cfg);
    expect(wheel(el, -200)).toBe(false);
    expect(el.view).toBeUndefined();
  });
  it("svislý seznam na telefonu jde přiblížit a pak posouvat", async () => {
    const el = await mount("vi-network-card", {}, 360);
    expect(wheel(el, -200)).toBe(false);
    (el as unknown as { zoomAt(f: number, x: number, y: number): void }).zoomAt(2, 100, 100);
    await wait();
    expect(el.shadowRoot!.querySelector(".nm-stage.list.zoomed")).not.toBeNull();
    expect(el.shadowRoot!.querySelector('[title="Celá síť"], .nm-tools')).not.toBeNull();
  });
});

it.each(["vi-network-card", "vi-ports-card"])("%s: volby editoru ve stejných sekcích jako u Topení (O385, O386)", async (type) => {
  const ed = document.createElement(`${type}-editor`) as El & { renderSection(i: string): unknown };
  ed.setConfig({ type: `custom:${type}` });
  ed.hass = makeHass();
  document.body.appendChild(ed);
  await wait();
  const text = (id: string) => {
    const box = document.createElement("div");
    render(ed.renderSection(id) as never, box);
    return [...box.querySelectorAll("label, summary")].map((x) => x.textContent!.trim()).join("|");
  };
  expect(text("layout")).toMatch(/Tlačítko Celá obrazovka.*Auto fullscreen po otočení telefonu/);
  expect(text("content")).toMatch(/Provoz.*Přehrát den/);
  expect(text("parts")).not.toMatch(/Celá obrazovka|Přehrát den|Rychlost provozu/);
  expect(text("entity")).not.toContain("Animace");
});
