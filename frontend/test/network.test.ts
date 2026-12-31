// @vitest-environment happy-dom
// Mapa sítě: data integrace → strom, filtry, výpadky, rychlosti a rozložení (bez karty).
import { describe, expect, it } from "vitest";
import { FLOW_DEFAULT, INTERNET, bandOf, bitsOf, channelsOf, flowSpeed, flowsOf, litNodes, matches, netRates, netTree, outages, pruneTree, rateText, searchNodes, stateOfNode, topNodes, wifiGen, wifisOf, type NetTree } from "../src/core/net-map";
import { actionsOf, feedActionsOf, latencyOf, wlansOf } from "../src/core/net-control";
import { parsePortEntities, portRows, portsOf } from "../src/core/net-ports";
import { findSource, parseUnifiMap, parseViNetwork, portOf } from "../src/core/net-source";
import viNetwork from "./vi-network.json";
import { NET_KINDS, guessKind, kindIcon } from "../src/core/net-kind";
import { fanLayout, fanListLayout, listLayout, treeLayout, type NetExtra, type NetLayout } from "../src/parts/net-layout";
import "../src/index";
import { viIconFor } from "../src/icons/catalog";
import type { HomeAssistant } from "../src/core/types";
import { APS, GW, SW, demoNet } from "../demo/net-data";

const make = (o: Parameters<typeof demoNet>[0] = {}) => {
  const d = demoNet(o);
  const hass = { states: d.states, entities: d.entities } as unknown as HomeAssistant;
  const map = parseUnifiMap(d.payload, hass)!;
  return { d, hass, map, tree: netTree(map) };
};
const named = (t: NetTree, name: string) => [...t.byId.values()].find((n) => n.name === name)!;

describe("data integrace", () => {
  it("strom od internetu bez ohledu na směr spojů, porty, PoE, signál", () => {
    const { tree } = make();
    expect(tree.kids.get(INTERNET)!.map((n) => n.id)).toEqual([GW]);
    expect(tree.kids.get(GW)!.map((n) => n.id)).toEqual([SW]);
    expect(tree.kids.get(SW)!.length).toBe(16);
    expect(tree.kids.get(APS[0])!.length).toBe(8);
    const cam = named(tree, "Kamera vjezd Bullet");
    expect([cam.parent, cam.port, cam.poeW, cam.speed, cam.kind]).toEqual([SW, 13, 6.5, 1000, "camera_bullet"]);
    const tel = named(tree, "Telefon Petr");
    expect([tel.signal, tel.quality, tel.ssid, tel.wireless, tel.kind]).toEqual([-86, "poor", "Doma", true, "phone"]);
  });

  it("nesmyslná a neúplná data kartu neshodí a žádné zařízení se neztratí", () => {
    for (const x of [undefined, null, 5, "x", [], {}, { node_types: null, edges: "ne" }]) expect(parseUnifiMap(x)).toBeUndefined();
    const m = parseUnifiMap({ node_types: { a: "client", b: "ap", c: "client" }, edges: [null, {}, { left: "a" }, { left: "b", right: "b" }, { left: "b", right: "c", wireless: true, connection: null }] })!;
    const t = netTree(m);
    expect([...t.byId.keys()].sort()).toEqual(["a", "b", "c", "internet"]);
    expect(t.byId.get("c")!.parent).toBe("b");
    expect(t.kids.get(INTERNET)!.map((n) => n.id).sort()).toEqual(["a", "b"]);
    // Smyčka se rozpojí.
    const loop = netTree({ nodes: [{ id: "x", name: "x", role: "switch", parent: "y" }, { id: "y", name: "y", role: "switch", parent: "x" }], vlans: [], ssids: [] });
    expect(treeLayout(loop, new Set()).nodes.length).toBe(3);
  });

  it("vypnutý vysílač bez spoje zůstane pod switchem podle popisu zařízení", () => {
    const { d, hass } = make();
    d.payload.edges = d.payload.edges.filter((e) => e.left !== APS[2] && e.right !== APS[2]);
    (d.payload.device_details[APS[2]] as Record<string, unknown>).uplink_device = SW;
    expect(netTree(parseUnifiMap(d.payload, hass)!).byId.get(APS[2])!.parent).toBe(SW);
  });

  it("porty a pásmo; nejednoznačný kanál pásmo neukáže", () => {
    expect([portOf("SW: Port 5 <-> AP: Port 1", true), portOf("SW: Port 5 <-> AP: Port 1", false), portOf("Port 7", false), portOf(null, true)]).toEqual([5, 1, 7, undefined]);
    expect([6, 11, 1, 13, 36, 100, 37, 41, 149, 161, undefined, 0].map((c) => bandOf(c))).toEqual(["2.4", "2.4", undefined, undefined, "5", "5", "6", "6", undefined, undefined, undefined, undefined]);
  });

  it("zdroj se pozná podle atributů, i po přejmenování senzoru", () => {
    const { hass } = make();
    expect(findSource(hass)?.entity).toBe("sensor.demo_network_map_status");
    expect(findSource(hass, "sensor.jiny")).toBeUndefined();
    expect(findSource({ states: {} } as unknown as HomeAssistant)).toBeUndefined();
  });
});

describe("filtry, výpadky a provoz", () => {
  it("VLAN a Wi-Fi platí současně a cesta k zařízením zůstane rozsvícená", () => {
    const { tree } = make();
    const f = { vlans: [4], ssids: ["Doma Děti"] };
    const lit = litNodes(tree, f)!;
    expect([...lit].filter((id) => tree.byId.get(id)!.role === "client").length).toBe(3);
    expect([INTERNET, GW, SW, APS[1]].every((x) => lit.has(x))).toBe(true);
    expect(lit.has(APS[0])).toBe(false);
    expect(litNodes(tree, { vlans: [], ssids: [] })).toBeUndefined();
    expect(matches(named(tree, "TV pokoj"), { vlans: [4], ssids: [] })).toBe(true);
    const small = pruneTree(tree, lit);
    expect(treeLayout(small, new Set()).nodes.length).toBe(7);
  });

  it("výpadek vysílače počítá jednou, zařízení pod ním jsou bez spojení; vypnutá televize výpadek není", () => {
    const { hass, tree } = make({ off: ["AP garáž", "TV pokoj"] });
    const o = outages(hass, tree);
    expect(o.down.map((n) => n.name)).toEqual(["AP garáž"]);
    expect(o.cut.size).toBe(4);
    const tv = named(tree, "TV pokoj");
    expect(outages(hass, tree, [{ id: tv.id, watch: true }]).down.map((n) => n.name).sort()).toEqual(["AP garáž", "TV pokoj"]);
    expect(outages(hass, tree, [{ id: "02:ff", name: "Zmizelá", watch: true }]).down.map((n) => n.name)).toContain("Zmizelá");
  });

  it("chybějící nebo nedostupný stav je neznámý, ne offline", () => {
    const { hass, tree } = make();
    const n = { ...named(tree, "Server"), statusEntity: undefined, state: undefined };
    expect(stateOfNode(hass, n)).toBe("unknown");
    hass.states["device_tracker.server"] = { ...hass.states["device_tracker.server"], state: "unavailable" };
    expect(stateOfNode(hass, named(tree, "Server"))).toBe("unknown");
  });

  it("rychlost v bitech podle jednotky, součet pod prvkem, vlastní senzor má přednost", () => {
    const h = { states: { "sensor.a": { state: "0.0595", attributes: { unit_of_measurement: "MB/s" } }, "sensor.b": { state: "unavailable", attributes: { unit_of_measurement: "MB/s" } }, "sensor.c": { state: "2", attributes: { unit_of_measurement: "Mbit/s" } }, "sensor.d": { state: "5", attributes: { unit_of_measurement: "°C" } } } } as unknown as HomeAssistant;
    expect([bitsOf(h, "sensor.a"), bitsOf(h, "sensor.b"), bitsOf(h, "sensor.c"), bitsOf(h, "sensor.d"), bitsOf(h, undefined)]).toEqual([476000, undefined, 2e6, undefined, undefined]);
    expect([rateText(476000, "en"), rateText(1390, "en"), rateText(768, "en"), rateText(26_200_000, "en")]).toEqual(["476 Kbps", "1.39 Kbps", "768 bps", "26.2 Mbps"]);
    const { hass, tree } = make({ traffic: true });
    const r = netRates(hass, tree);
    const ap = tree.kids.get(APS[1])!.reduce((s, n) => s + r.get(n.id)!.down!, 0);
    expect(r.get(APS[1])).toMatchObject({ down: ap, sum: true });
    expect(named(tree, "Server").down).toBe("sensor.server_tx");
    expect(netRates(make().hass, make().tree).size).toBe(0);
  });

  it("úpravy zařízení: název, druh, skrytí a jiný rodič", () => {
    const { map } = make();
    const id = (name: string) => map.nodes.find((n) => n.name === name)!.id;
    const t = netTree(map, [{ id: id("Server"), name: "Můj server", kind: "nas" }, { id: APS[1], hidden: true }, { id: id("TV pokoj"), parent: APS[0] }]);
    expect(named(t, "Můj server").kind).toBe("nas");
    expect(t.byId.has(APS[1])).toBe(false);
    expect(named(t, "Telefon Ela").parent).toBe(SW);
    expect(named(t, "TV pokoj").parent).toBe(APS[0]);
  });
});

describe("rozložení", () => {
  const overlap = (l: NetLayout) => {
    const box = l.nodes.map((n) => {
      const half = n.label === "below" ? Math.max(n.size, n.lw) / 2 : n.size / 2;
      const x0 = n.label === "left" ? n.x - n.size / 2 - 8 - n.lw : n.x - half;
      const x1 = n.label === "right" ? n.x + n.size / 2 + 8 + n.lw : n.x + half;
      return { id: n.id, x0, x1, y0: n.y - n.size / 2, y1: n.y + n.size / 2 + (n.label === "below" ? 40 : 0) };
    });
    return box.flatMap((a, i) => box.slice(i + 1).filter((b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1).map((b) => `${a.id}×${b.id}`));
  };
  const { tree } = make();
  const all: [string, NetLayout][] = [
    ["strom", treeLayout(tree, new Set())],
    ["strom do řad", treeLayout(tree, new Set(), 8)],
    ["strom svisle", listLayout(tree, new Set(), 300)],
    ["vějíř", fanLayout(tree, new Set())],
    ["vějíř úzký", fanListLayout(tree, new Set(), 340)],
  ];
  it.each(all)("%s: všechna zařízení, nic přes sebe, vše na ploše, spoj ke každému", (_n, l) => {
    expect(l.nodes.length).toBe(tree.byId.size);
    expect(new Set(l.wires.map((w) => w.id)).size).toBe(tree.byId.size - 1);
    expect(overlap(l)).toEqual([]);
    for (const n of l.nodes) expect(n.x >= 0 && n.y >= 0 && n.x <= l.w && n.y <= l.h).toBe(true);
    expect(l.wires.every((w) => w.d.startsWith("M") && !/NaN|undefined/.test(w.d))).toBe(true);
  });
  it.each([["strom", (x: NetExtra) => treeLayout(tree, new Set(), Infinity, true, x)], ["strom do řad", (x: NetExtra) => treeLayout(tree, new Set(), 8, true, x)], ["svisle", (x: NetExtra) => listLayout(tree, new Set(), 368, x)], ["vějíř", (x: NetExtra) => fanLayout(tree, new Set(), x)], ["vějíř úzký", (x: NetExtra) => fanListLayout(tree, new Set(), 368, x)]] as const)("%s se štítky: vyšší, bez překryvu, vše na ploše", (_n, make) => {
    const l = make({ tags: 3, signal: true, px: (id) => (tree.byId.get(id)?.wireless ? 62 : 22) });
    expect(l.h).toBeGreaterThan(make({ tags: 0, signal: false, px: () => 0 }).h);
    expect(overlap(l)).toEqual([]);
    for (const n of l.nodes) expect(n.y > 0 && n.y < l.h && n.x > 0 && n.x < l.w).toBe(true);
  });
  it("úseky provozu pokryjí každé zařízení a společný úsek nese všechna za ním", () => {
    for (const [, l] of all) {
      for (const id of tree.byId.keys()) if (id !== tree.root) expect(l.flows.some((f) => f.ids.includes(id))).toBe(true);
      expect(l.flows.every((f) => f.d.startsWith("M") && !/NaN|undefined/.test(f.d))).toBe(true);
      expect(Math.max(...l.flows.map((f) => f.ids.length))).toBeGreaterThan(3);
    }
  });
  it("rychlost animace roste s provozem; bez senzoru běžná, bez provozu žádná", () => {
    const rates = new Map([["a", { down: 1e4 }], ["b", { down: 1e8 }], ["z", { down: 0 }]]);
    const t = { ...tree, byId: new Map(["a", "b", "z", "x"].map((id) => [id, { id, name: id, role: "client" as const }])), kids: new Map() };
    const step = flowsOf(t, rates, (n) => n.id === "off");
    expect(step(["a"])!).toBeLessThan(step(["b"])!);
    expect(step(["a", "b"])).toBe(step(["b"]));
    expect(step(["z"])).toBeUndefined();
    expect(step(["x"])).toBe(FLOW_DEFAULT);
    expect(step(["z", "x"])).toBe(FLOW_DEFAULT);
    expect(flowSpeed(12)).toBeGreaterThan(flowSpeed(0) * 5);
  });
  it("štítky: generace Wi-Fi z atributu entity, kanály vysílače ze zařízení, vlastní název", () => {
    const h = (p: string) => ({ states: { "device_tracker.a": { state: "home", attributes: { radio_proto: p } } } }) as never;
    const n = { id: "a", name: "a", role: "client" as const, wireless: true, statusEntity: "device_tracker.a", channel: 37 };
    expect([wifiGen(h("ng"), n), wifiGen(h("ac"), n), wifiGen(h("ax"), n), wifiGen(h("ax"), { ...n, channel: 6 }), wifiGen(h("be"), n), wifiGen(h("?"), n)]).toEqual(["4", "5", "6E", "6", "7", undefined]);
    expect(channelsOf(tree, tree.byId.get(APS[0])!).length).toBeGreaterThan(1);
    const m = tree.map;
    expect(netTree(m, [], {}, { [APS[0]]: "Chodba" }).byId.get(APS[0])!.name).toBe("Chodba");
    expect(netTree(m, [{ id: APS[0], name: "Z karty" }], {}, { [APS[0]]: "Chodba" }).byId.get(APS[0])!.name).toBe("Z karty");
  });
  it("zalomení strom zúží, sbalení větví zkrátí", () => {
    expect(all[1][1].w).toBeLessThan(all[0][1].w / 2);
    expect(treeLayout(tree, new Set(APS)).nodes.length).toBe(tree.byId.size - 15);
    expect(fanLayout(tree, new Set(APS)).nodes.length).toBe(tree.byId.size - 15);
  });
});

describe("druhy a ikony", () => {
  it("každý druh má kreslenou ikonu Vi", () => {
    for (const icon of Object.values(NET_KINDS)) expect(viIconFor(icon), icon).toBeTruthy();
    for (const [k, m] of [["router", "Dream Machine SE"], ["router", "Express"], ["router", "Cloud Gateway Ultra"], ["router", "Cloud Gateway Fiber"], ["router", "UDR"], ["switch", "Flex Mini"], ["switch", "USW Ultra"], ["switch", "Lite 8"], ["ap", "U6 Mesh"], ["ap", "In-Wall"], ["ap", "U7 Outdoor"]]) expect(viIconFor(kindIcon(k, m)), m).toBeTruthy();
  });
  it("pozná běžné názvy", () => {
    expect(guessKind("Brána", "client", "G6 Pro Bullet")).toBe("camera_bullet");
    expect(guessKind("Garáž", "client", "G6 Turret")).toBe("camera");
    expect(guessKind("Brána", "client")).toBe("garage");
    expect(guessKind("Vchod", "client", "G4 Doorbell Pro")).toBe("doorbell");
    const g = (n: string) => guessKind(n, "client");
    expect(["TEL - Jana", "TAB - S2", "NTB - Lenovo", "TV - Obývák", "PS4 Pro", "SLZB-06", "Tepelné čerpadlo", "Cirkulace TUV", "Samsung - Pračka", "Samsung - Sušička", "Solax", "Garáž - Vrata", "Somfy - Tahoma", "Zásuvka - Vánoce", "ESP32 - Bluetooth", "něco"].map(g)).toEqual(["phone", "tablet", "laptop", "tv", "console", "zigbee", "heatpump", "pump", "washer", "dryer", "inverter", "garage", "blinds", "plug", "esp", "unknown"]);
  });
});

describe("vlastní připojení Vi (stejná data jako tests/test_network.py)", () => {
  const map = parseViNetwork(viNetwork, undefined)!;
  const tree = netTree(map);
  it("strom, porty, sítě vysílače a provoz bez senzorů", () => {
    expect(tree.kids.get(SW)!.length).toBe(16);
    expect([map.wan!.latency, map.wlans!.length, named(tree, "Hlavní switch").stp]).toEqual([9, 4, 4096]);
    const cam = named(tree, "Kamera vjezd Bullet");
    expect([cam.parent, cam.port, cam.poeW, cam.speed, cam.vlan]).toEqual([SW, 13, 6.5, 1000, 5]);
    const ap = named(tree, "AP garáž");
    expect(wifisOf(tree, ap).map((w) => [w.ssid, w.clients.length])).toEqual([["Doma IoT", 4], ["Doma", 0], ["Doma Děti", 0]]);
    expect(ap.wifis![0]).toMatchObject({ band: "2.4", channel: 11, width: 20 });
    const live = netRates(undefined, tree, true);
    expect(live.get(cam.id)).toEqual({ down: 152000, up: 4000 });
    // V historii se dnešní rychlost nekreslí.
    expect(netRates(undefined, tree, false, false).size).toBe(0);
    const ports = portsOf(tree, named(tree, "Hlavní switch"));
    expect([ports.length, ports.filter((p) => p.sfp).length, ports[48].uplink, ports[48].node!.name, ports[1].link]).toEqual([52, 4, true, "Router", "off"]);
  });
  it("zařízení v HA se najde podle MAC a nesmyslná data nevadí", () => {
    const hass = {
      states: { "button.r": { state: "unknown", attributes: { device_class: "restart" } } },
      entities: { "button.r": { platform: "unifi", device_id: "d" }, "light.x": { platform: "hue", device_id: "d" } },
      devices: { d: { model: "USW Pro", connections: [["mac", SW.toUpperCase()]] } },
    } as unknown as HomeAssistant;
    const sw = named(netTree(parseViNetwork(viNetwork, hass)!), "Hlavní switch");
    expect([sw.model, sw.related]).toEqual(["USW Pro", ["button.r"]]);
    for (const x of [undefined, null, 5, {}, { devices: "x" }, { devices: [] }]) expect(parseViNetwork(x)).toBeUndefined();
    expect(parseViNetwork({ devices: [{ mac: "a", role: "ap", ports: [null], wifis: [{}] }, {}], clients: [null, { mac: "b", parent: "a", wireless: true }] })!.nodes.length).toBe(2);
  });
  it("vlastní připojení má přednost, při výpadku ho nahradí integrace", () => {
    const { hass } = make();
    const states = hass.states as Record<string, unknown>;
    states["sensor.z_vi"] = { entity_id: "sensor.z_vi", state: "28", attributes: { vi_network: "s1" } };
    expect(findSource(hass)?.entity).toBe("sensor.z_vi");
    states["sensor.z_vi"] = { entity_id: "sensor.z_vi", state: "unavailable", attributes: { vi_network: "s1" } };
    expect(findSource(hass)?.entity).toBe("sensor.demo_network_map_status");
    expect(findSource(hass, "sensor.z_vi")?.entity).toBe("sensor.z_vi");
  });
});

describe("hledání, porty a ovládání", () => {
  it("hledá podle názvu bez diakritiky, IP i MAC", () => {
    const { tree } = make();
    expect(searchNodes(tree, "tv ")[0].name).toMatch(/^TV/);
    expect(searchNodes(tree, "kuchyn").map((n) => n.name)).toEqual(["Tablet kuchyň"]);
    expect(searchNodes(tree, "192.0.2.2")[0].id).toBe(SW);
    expect(searchNodes(tree, SW.toUpperCase())[0].id).toBe(SW);
    expect(searchNodes(tree, "  ")).toEqual([]);
  });
  it("nejvytíženější od největšího", () => {
    const { hass, tree } = make({ traffic: true });
    const l = topNodes(tree, netRates(hass, tree), 5);
    expect(l.length).toBe(5);
    expect(l.map((x) => x.bits)).toEqual([...l.map((x) => x.bits)].sort((a, b) => b - a));
  });
  it("řady portů jako na switchi; málo portů v jedné", () => {
    const p = (n: number) => Array.from({ length: n }, (_, i) => ({ port: i + 1, more: 0, uplink: false, link: "off" as const }));
    expect(portRows(p(48)).rows.map((r) => [r[0].port, r[1].port, r.length])).toEqual([[1, 3, 12], [2, 4, 12], [25, 27, 12], [26, 28, 12]]);
    expect(portRows(p(8)).rows.length).toBe(1);
    expect(portRows([]).rows).toEqual([]);
  });
  it("entity portů podle unique_id, vypnuté a cizí ne", () => {
    const e = (unique_id: string, o = {}) => ({ unique_id, platform: "unifi", ...o });
    const m = parsePortEntities({ "button.a": e("power_cycle-AA:BB_13"), "switch.b": e("poe-aa:bb_13"), "sensor.c": e("port_rx-aa:bb_1", { disabled_by: "integration" }), "x.y": null, "button.z": e("power_cycle-aa:bb_2", { platform: "jina" }) });
    expect([...m]).toEqual([["aa:bb_13", { cycle: "button.a", poe: "switch.b" }]]);
  });
  const withControls = () => {
    const m = make();
    const cam = named(m.tree, "Kamera vjezd Bullet");
    const tab = named(m.tree, "Tablet kuchyň");
    const sw = m.tree.byId.get(SW)!;
    Object.assign(m.hass.states!, {
      "button.sw": { state: "unknown", attributes: { device_class: "restart" } },
      "button.p13": { state: "unknown", attributes: { device_class: "restart" } },
      "switch.b": { state: "on", attributes: {} },
      "switch.w": { state: "on", attributes: { friendly_name: "Doma" } },
      "sensor.lat": { state: "9", attributes: { unit_of_measurement: "ms" } },
    });
    Object.assign(m.hass, {
      services: { unifi: { reconnect_client: {} } }, devices: { w: { name: "Doma" } },
      entities: { "button.sw": { platform: "unifi", device_id: "s" }, "button.p13": { platform: "unifi", translation_key: "port_power_cycle" }, "switch.b": { platform: "unifi", device_id: "t", translation_key: "block_client" }, "switch.w": { platform: "unifi", device_id: "w", translation_key: "wlan_control" }, "sensor.lat": { platform: "unifi", translation_key: "wan_latency" } },
    });
    sw.related = ["button.p13", "button.sw"];
    tab.related = ["switch.b"];
    m.tree.byId.get(GW)!.related = ["sensor.lat"];
    return { ...m, cam, tab, sw, ports: parsePortEntities({ "button.p13": { unique_id: `power_cycle-${SW}_13`, platform: "unifi" } }) };
  };
  it("nabídne jen to, co v HA je; bez zapnutí nic", () => {
    const { hass, tree, cam, tab, sw, ports } = withControls();
    const on = { show: true };
    const ids = (n: typeof sw, c: object | undefined = on) => actionsOf(hass, tree, n, c).map((a) => a.call);
    expect(actionsOf(hass, tree, sw, undefined)).toEqual([]);
    expect(ids(sw, {})).toEqual([]);
    expect(ids(sw)).toEqual([["button", "press", { entity_id: "button.sw" }]]);
    expect(actionsOf(hass, tree, sw, on)[0].vars.n).toBe("28");
    expect(ids(cam)).toEqual([]);
    expect(feedActionsOf(hass, tree, cam, ports, on).map((a) => a.call)).toEqual([["button", "press", { entity_id: "button.p13" }]]);
    expect(ids(tab)).toEqual([["unifi", "reconnect_client", { device_id: "t" }], ["switch", "turn_off", { entity_id: "switch.b" }]]);
    expect(ids(tab, { show: true, reconnect: false })).toEqual([["switch", "turn_off", { entity_id: "switch.b" }]]);
    expect(ids(tree.byId.get(APS[0])!)).toEqual([["switch", "turn_off", { entity_id: "switch.w" }]]);
    expect(wlansOf(hass)).toEqual([{ id: "switch.w", name: "Doma", on: true }]);
    (hass.states as Record<string, { state: string }>)["button.sw"].state = "unavailable";
    expect(ids(sw)).toEqual([]);
    expect(latencyOf(hass, tree)).toEqual({ ms: 9, entity: "sensor.lat" });
    expect(latencyOf({ states: {} } as unknown as HomeAssistant, tree)).toBeUndefined();
  });
});

describe("karta", () => {
  type Card = HTMLElement & { setConfig(c: unknown): void; hass: unknown; updateComplete: Promise<unknown> };
  let ws: ((m: Record<string, unknown>) => Promise<unknown>) | undefined;
  const mount = async (cfg: object, o?: Parameters<typeof demoNet>[0]) => {
    const d = o && demoNet(o);
    const hass = {
      states: d?.states ?? {}, entities: d?.entities ?? {}, language: "cs", user: { is_admin: true, id: "u" }, services: {}, devices: {}, areas: {},
      callService: async () => {}, callWS: async (m: Record<string, unknown>) => (ws ? ws(m) : {}), callApi: async () => [], localize: () => "",
      connection: { subscribeMessage: async (cb: (m: unknown) => void) => (cb({ payload: d?.payload }), () => {}), addEventListener() {}, removeEventListener() {} },
    };
    const el = document.createElement("vi-network-card") as Card;
    el.setConfig({ type: "custom:vi-network-card", ...cfg });
    el.hass = hass;
    document.body.appendChild(el);
    // happy-dom nemá rozměry: šířku karty nastaví test.
    (el as unknown as { w: number }).w = 1000;
    await new Promise((r) => setTimeout(r, 30));
    (el as unknown as { requestUpdate(): void }).requestUpdate();
    await el.updateComplete;
    return el.shadowRoot!;
  };
  it.each([{}, { view: "fan" }, { wrap: true }, { vlans: [4] }, { traffic: false }, { traffic_anim: "dash" }, { traffic_anim: "pulse" }, { view: "fan", traffic_anim: "glide" }, { traffic_anim: "none" }, { traffic_anim: "dots2" }, { labels: ["ssid", "signal", "channel", "wifi", "wired"] }, { view: "fan", labels: ["wired", "nic"] }, { labels: "blbost" }, { top: 5, controls: { show: true } }, { top: "x", search: false, controls: "x" }, { traffic_anim: "blbost" }])("vykreslí síť %j", async (cfg) => {
    const r = await mount(cfg, { traffic: true });
    expect(r.querySelectorAll(".nm-node").length).toBeGreaterThan(5);
    expect(r.innerHTML).not.toMatch(/undefined|NaN/);
  });
  it("výpadek vysílače zčervená i s tím, co je pod ním", async () => {
    const r = await mount({}, { off: ["AP garáž"] });
    expect(r.querySelectorAll(".nm-node.outage").length).toBe(1);
    expect(r.querySelectorAll(".nm-node.cut").length).toBe(4);
  });
  it("zjednodušená ukáže jen router, switche a vysílače", async () => {
    expect((await mount({ layout: "compact" }, {})).querySelectorAll(".nm-tile").length).toBe(5);
  });
  it("správce přejmenuje zařízení po ťuknutí; název se uloží do Vi, ne do UniFi", async () => {
    const calls: Record<string, unknown>[] = [];
    let store: Record<string, string> = {};
    ws = async (m) => {
      calls.push(m);
      if (m.type === "vi/names/set") store = { [String(m.device)]: String(m.name) };
      return String(m.type).startsWith("vi/names/") ? store : {};
    };
    const r = await mount({}, {});
    const wait = () => new Promise((x) => setTimeout(x, 30));
    r.querySelector<HTMLElement>(`.nm-node[data-id="${SW}"]`)!.click();
    await wait();
    r.querySelector<HTMLElement>(".nm-dh .nm-tool")!.click();
    await wait();
    r.querySelector<HTMLInputElement>(".nm-edit input")!.value = " Switch ve sklepě ";
    r.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    await wait();
    expect(calls.filter((c) => c.type === "vi/names/set")).toEqual([{ type: "vi/names/set", device: SW, name: "Switch ve sklepě" }]);
    expect(r.querySelector(`.nm-node[data-id="${SW}"] .nm-name`)!.textContent).toBe("Switch ve sklepě");
    ws = undefined;
  });
  it("podrobnosti: sítě vysílače, porty switche; ovládání se vždy zeptá a „jen vybraní“ platí jen pro něj", async () => {
    const wait = () => new Promise((x) => setTimeout(x, 30));
    const open = async (cfg: object, id: string) => {
      const r = await mount(cfg, { traffic: true });
      const h = (r.host as unknown as { hass: { states: Record<string, unknown>; entities: Record<string, unknown>; callService: unknown } }).hass;
      h.states["switch.w"] = { entity_id: "switch.w", state: "on", attributes: {} };
      h.entities["switch.w"] = { platform: "unifi", translation_key: "wlan_control" };
      const sent: unknown[] = [];
      h.callService = async (...a: unknown[]) => void sent.push(a.slice(0, 3));
      r.querySelector<HTMLElement>(`.nm-node[data-id="${id}"]`)!.click();
      await wait();
      return { r, sent };
    };
    const a = await open({ controls: { show: true } }, APS[0]);
    // Vše výchozí sbalené (O391–O393): nejdřív Sítě a klienti, pak teprve klienti jedné sítě.
    const tap = async (s: string, i = 0) => (a.r.querySelectorAll<HTMLElement>(s)[i].click(), await wait());
    expect(a.r.querySelectorAll(".nm-fold.open").length).toBe(0);
    await tap('[part="wifis"] .nm-net');
    expect(a.r.querySelectorAll('[part="wifis"] .nm-in .nm-net').length).toBe(2);
    expect(a.r.querySelectorAll(".nm-cl").length).toBe(0);
    await tap('[part="wifis"] .nm-in .nm-net');
    expect(a.r.querySelectorAll(".nm-cl > div").length).toBe(4);
    await tap('[part="controls"] .nm-net');
    a.r.querySelector<HTMLElement>('[part="controls"] .nm-chip')!.click();
    await wait();
    expect(a.r.querySelector(".nm-ask")!.textContent).toContain("celém domě");
    expect(a.sent).toEqual([]);
    a.r.querySelector<HTMLElement>('[part="controls"] .nm-chip.sel')!.click();
    await wait();
    expect(a.sent).toEqual([["switch", "turn_off", { entity_id: "switch.w" }]]);
    const b = await open({ controls: { show: true }, allowed_users: ["jiny"] }, APS[0]);
    expect(b.r.querySelector('[part="wifis"]')).not.toBeNull();
    expect(b.r.querySelector('[part="controls"]')).toBeNull();
    expect((await open({}, APS[0])).r.querySelector('[part="controls"]')).toBeNull();
    const c = await open({}, SW);
    const btn = [...c.r.querySelectorAll<HTMLElement>(".nm-sec .nm-net")].pop()!;
    btn.click();
    await wait();
    const port = [...c.r.querySelectorAll<HTMLElement>('[part="port"]')].find((p) => p.getAttribute("aria-label")!.includes("Kamera vjezd Bullet"))!;
    port.click();
    await wait();
    expect(c.r.querySelector(".nm-port")!.textContent).toContain("6,5 W");
  });
  it("editor: ovládání vypnuté, po zapnutí volby a kdo smí", async () => {
    const ed = document.createElement("vi-network-card-editor") as Card & { renderSection(i: string): unknown };
    const { render } = await import("lit");
    const names = async (cfg: object) => {
      ed.setConfig({ type: "custom:vi-network-card", ...cfg });
      ed.hass = { states: {}, entities: {}, language: "cs", user: { is_admin: true, id: "u" }, services: {}, devices: {}, callWS: async () => [] };
      if (!ed.isConnected) document.body.appendChild(ed);
      await ed.updateComplete;
      const box = document.createElement("div");
      render(ed.renderSection("behavior") as never, box);
      return box.textContent!;
    };
    expect(await names({})).toContain("Ovládání v podrobnostech");
    expect(await names({})).not.toContain("Ovládat smí jen vybraní");
    expect((await names({ controls: { show: true } })).split("Ovládat smí jen vybraní").length).toBe(2);
  });
  it("bez integrace nevyhodí výjimku a neukáže historii", async () => {
    const r = await mount({});
    expect(r.querySelectorAll(".nm-node, .rpopen").length).toBe(0);
    expect(r.textContent).toContain("UniFi Network Map");
  });
});
