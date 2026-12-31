// Vymyšlená síť Zigbee pro ukázku a testy karty Topologie Zigbee: data z tests/test_zigbee.py (docs/panely/vi_test_zigbee/sit.py).
import data from "../test/vi-zigbee.json";

type Raw = { id: string; name: string; type: string; model?: string; battery?: boolean };
export const ZIG_BRIDGE = "binary_sensor.zig_most";
const slug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_");

/** Baterie: dvě slabé, ostatní v pořádku. */
const LOW: Record<string, number> = { "Kuchyně voda": 8, "Garáž dveře": 14 };

export function demoZigbee(o: { off?: string[]; bridge?: boolean; map?: boolean; scanning?: boolean; error?: boolean; empty?: boolean } = {}) {
  const states: Record<string, { state: string; attributes: Record<string, unknown> }> = {};
  const entities: Record<string, unknown> = {};
  const devices: Record<string, unknown> = {};
  const add = (dev: string, id: string, state: string, attributes: Record<string, unknown>) => {
    states[id] = { state, attributes };
    entities[id] = { entity_id: id, platform: "mqtt", device_id: dev };
  };
  if (!o.empty) {
    const running = o.bridge !== false;
    devices.most = { id: "most", name: "Zigbee2MQTT Bridge", identifiers: [["mqtt", "zigbee2mqtt_bridge_0xfeed000000000000"]] };
    add("most", ZIG_BRIDGE, running ? "on" : "off", { friendly_name: "Zigbee2MQTT", device_class: "connectivity" });
    (data.devices as Raw[]).forEach((d, i) => {
      if (d.type === "Coordinator") return;
      const dev = `d${i}`;
      const off = !running || o.off?.includes(d.name);
      devices[dev] = { id: dev, name: d.name, identifiers: [["mqtt", `zigbee2mqtt_${d.id}`]] };
      const id = slug(d.name);
      add(dev, d.type === "Router" ? `light.${id}` : `sensor.${id}`, off ? "unavailable" : "on", { friendly_name: d.name });
      if (d.battery) add(dev, `sensor.${id}_battery`, off ? "unavailable" : String(LOW[d.name] ?? 60 + ((i * 7) % 41)), { friendly_name: `${d.name} Baterie`, device_class: "battery", unit_of_measurement: "%" });
      add(dev, `sensor.${id}_last_seen`, off ? "unavailable" : new Date(Date.now() - i * 180_000).toISOString(), { friendly_name: `${d.name} Last seen`, device_class: "timestamp" });
    });
  }
  const payload = {
    ...data,
    map: o.map === false ? null : { ...data.map, time: Date.now() / 1000 - 3 * 3600 },
    state: o.bridge === false ? "offline" : "online",
    scanning: o.scanning ? Date.now() / 1000 : null,
    scan_error: o.error ? "failed" : null,
  };
  return { states, entities, devices, payload };
}
