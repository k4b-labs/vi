// Vymyšlená síť pro ukázku a testy karty Mapa sítě: tvar dat jako integrace unifi_network_map 0.5.15.
// Názvy, adresy MAC i IP jsou smyšlené (MAC z místně spravovaného rozsahu 02:…).
type Dev = [name: string, type: string, vlan: number, port: number, speed: number, poe: number];
type Wifi = [name: string, vlan: number, dbm: number, channel: number, quality: string];

const mac = (n: number) => `02:00:00:00:${Math.floor(n / 256).toString(16).padStart(2, "0")}:${(n % 256).toString(16).padStart(2, "0")}`;
export const GW = mac(1);
export const SW = mac(2);
export const APS = [mac(3), mac(4), mac(5)];
const SSID: Record<number, string> = { 2: "Doma", 3: "Doma IoT", 4: "Doma Děti" };

const WIRED: Dev[] = [
  ["Server", "client", 1, 48, 1000, 0], ["Tepelné čerpadlo", "client", 1, 47, 100, 0], ["Kamera ulice", "camera", 5, 17, 100, 3.6], ["Kamera vjezd Bullet", "camera", 5, 13, 1000, 6.5],
  ["Kamera zahrada", "camera", 5, 15, 100, 3.9], ["Kamera terasa", "camera", 5, 21, 100, 3.2], ["TV ložnice", "client", 4, 10, 100, 0], ["TV pokoj", "client", 4, 14, 100, 0],
  ["TV obývák", "client", 3, 32, 100, 0], ["PlayStation", "client", 3, 16, 100, 0], ["Hue Bridge dole", "client", 3, 30, 100, 0], ["Hue Bridge nahoře", "client", 3, 6, 100, 0], ["Zigbee brána", "client", 3, 8, 100, 0],
];
const WIFI: Wifi[][] = [
  [["Telefon Jana", 2, -64, 37, "good"], ["Telefon Petr", 2, -86, 37, "poor"], ["Notebook práce", 2, -84, 37, "poor"], ["Raspberry záloha", 2, -81, 100, "fair"], ["Žaluzie Somfy", 3, -47, 6, "excellent"], ["ESP32 Bluetooth proxy", 3, -59, 6, "good"], ["Cirkulace vody", 3, -67, 6, "good"], ["Zásuvka stromek", 3, -63, 6, "good"]],
  [["Telefon Ela", 4, -42, 11, "excellent"], ["Tablet kuchyň", 4, -50, 11, "excellent"], ["Notebook škola", 4, -53, 11, "good"]],
  [["Solární střídač", 3, -45, 11, "excellent"], ["Garážová vrata", 3, -53, 11, "fair"], ["Pračka", 3, -37, 11, "excellent"], ["Sušička", 3, -36, 11, "excellent"]],
];

export interface DemoState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  last_changed: string;
}

/** Data integrace a entity k nim. traffic = i senzory rychlosti; off = názvy zařízení, která jsou offline; slow = vysílač na pomalé lince. */
export function demoNet(o: { traffic?: boolean; off?: string[]; slow?: string } = {}) {
  const p = {
    schema_version: "1.4", edges: [] as Record<string, unknown>[], node_types: {} as Record<string, string>, node_names: {} as Record<string, string>, gateways: [GW],
    client_ips: {} as Record<string, string>, device_ips: { [GW]: "192.0.2.1", [SW]: "192.0.2.2", [APS[0]]: "192.0.2.3", [APS[1]]: "192.0.2.4", [APS[2]]: "192.0.2.5" }, node_vlans: {} as Record<string, number>, node_ssids: {} as Record<string, string>,
    vlan_info: { 1: { id: 1, name: "Správa" }, 2: { id: 2, name: "Domácí" }, 3: { id: 3, name: "IoT" }, 4: { id: 4, name: "Děti" }, 5: { id: 5, name: "Kamery" } },
    device_details: { [GW]: { model: "UDMPROMAX", model_name: "UniFi Dream Machine Pro Max" }, [SW]: { model: "US48P", model_name: "USW 48 PoE" }, [APS[0]]: { model_name: "U7 Pro" }, [APS[1]]: { model_name: "U7 Pro" }, [APS[2]]: { model_name: "UAP LR" } },
    device_ports: { [SW]: [] as Record<string, unknown>[] }, node_entities: {} as Record<string, string>, node_status: {} as Record<string, unknown>, related_entities: {} as Record<string, { entity_id: string; domain: string }[]>,
  };
  const states: Record<string, DemoState> = {};
  const entities: Record<string, { translation_key?: string }> = {};
  const now = new Date().toISOString();
  const put = (id: string, state: string, attributes: Record<string, unknown>, tk?: string) => {
    states[id] = { entity_id: id, state, attributes, last_changed: now };
    if (tk) entities[id] = { translation_key: tk };
  };
  const slug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_");
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const node = (id: string, name: string, type: string, client: boolean) => {
    p.node_types[id] = type;
    p.node_names[id] = name;
    const e = `device_tracker.${slug(name)}`;
    put(e, o.off?.includes(name) ? "not_home" : "home", { friendly_name: name, mac: id, source_type: "router" });
    p.node_entities[id] = e;
    p.node_status[id] = { entity_id: e, state: o.off?.includes(name) ? "offline" : "online" };
    p.related_entities[id] = [{ entity_id: e, domain: "device_tracker" }];
    if (o.traffic && client) {
      const quiet = rnd() < 0.45;
      for (const d of ["rx", "tx"]) {
        const s = `sensor.${slug(name)}_${d}`;
        put(s, quiet ? "0.0" : (rnd() * (d === "tx" ? 0.4 : 0.03)).toFixed(5), { friendly_name: `${name} ${d.toUpperCase()}`, device_class: "data_rate", unit_of_measurement: "MB/s" }, `client_bandwidth_${d}`);
        p.related_entities[id].push({ entity_id: s, domain: "sensor" });
      }
    }
  };
  node(GW, "Router", "gateway", false);
  node(SW, "Hlavní switch", "switch", false);
  p.edges.push({ left: GW, right: SW, label: "Router: Port 11 <-> Hlavní switch: Port 49", speed: 1000, wireless: false, poe: false });
  ["AP obývák", "AP patro", "AP garáž"].forEach((name, i) => {
    node(APS[i], name, "ap", false);
    const port = [26, 1, 44][i];
    const speed = o.slow === name ? 100 : 1000;
    p.edges.push({ left: SW, right: APS[i], label: `Hlavní switch: Port ${port} <-> ${name}: Port 1`, speed, poe: true, wireless: false });
    p.device_ports[SW].push({ port, name: `Port ${port}`, speed, poe_enabled: true, poe_active: true, poe_power: 9.3 + i });
  });
  WIRED.forEach(([name, type, vlan, port, speed, poe], i) => {
    const id = mac(20 + i);
    node(id, name, type, true);
    p.node_vlans[id] = vlan;
    p.client_ips[id] = `192.0.2.${20 + i}`;
    // Záměrně obráceně: směr spoje zdroj nezaručuje.
    p.edges.push(i % 2 ? { left: id, right: SW, label: `Port ${port}`, speed, poe: poe > 0, wireless: false } : { left: SW, right: id, label: `Port ${port}`, speed, poe: poe > 0, wireless: false });
    p.device_ports[SW].push({ port, name: `Port ${port}`, speed, poe_enabled: poe > 0, poe_active: poe > 0, poe_power: poe || null });
  });
  WIFI.forEach((l, a) =>
    l.forEach(([name, vlan, dbm, channel, quality], i) => {
      const id = mac(300 + a * 20 + i);
      node(id, name, "client", true);
      p.node_vlans[id] = vlan;
      p.node_ssids[id] = SSID[vlan];
      p.client_ips[id] = `198.51.100.${a * 20 + i + 10}`;
      const tracker = states[p.node_entities[id]];
      if (tracker) tracker.attributes = { ...tracker.attributes, radio_proto: channel > 14 ? (i % 2 ? "ax" : "ac") : "ng" };
      p.edges.push({ left: APS[a], right: id, wireless: true, channel, connection: { signal_dbm: dbm, quality, tx_rate_mbps: 480, rx_rate_mbps: 120, noise_dbm: -96, satisfaction: 98 } });
    }),
  );
  put("sensor.demo_network_map_status", "ok", { friendly_name: "Mapa sítě", entry_id: "demo", payload_url: "/api/unifi_network_map/demo/payload" });
  return { payload: p, states, entities };
}
