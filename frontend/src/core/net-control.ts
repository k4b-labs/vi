// Ovládání zařízení z Mapy sítě a Port Manageru: jen veřejná tlačítka, vypínače a akce integrace UniFi v HA.
// Co v HA není nebo je nedostupné, se nenabídne. Každá akce se na kartě potvrzuje.
import { below, type NetNode, type NetTree } from "./net-map";
import { portKey, portsOf, type PortEntities, type PortKey, type PortView } from "./net-ports";
import type { HomeAssistant } from "./types";

export interface NetControls {
  /** Zapnuto v nastavení (výchozí ne). */
  show?: boolean;
  restart?: boolean;
  /** Znovu připojit zařízení k Wi-Fi. */
  reconnect?: boolean;
  wifi?: boolean;
  block?: boolean;
  /** Napájení portu a celý port (Port Manager). */
  poe?: boolean;
  port?: boolean;
}

export interface NetAction {
  id: string;
  icon: string;
  /** Klíč popisku a otázky v překladech (`net.<label>`, `net.<ask>`) a jejich proměnné. */
  label: string;
  ask: string;
  vars: Record<string, string>;
  call: [domain: string, service: string, data: Record<string, unknown>];
}

const entOf = (hass: HomeAssistant | undefined, id: string) => hass?.entities?.[id];
const live = (hass: HomeAssistant | undefined, id: string): boolean => {
  const s = hass?.states?.[id]?.state;
  return s !== undefined && s !== "unavailable";
};

/** Wi-Fi sítě v domě podle vypínačů UniFi v HA. */
export function wlansOf(hass: HomeAssistant | undefined): { id: string; name: string; on: boolean }[] {
  return Object.entries(hass?.entities ?? {})
    .filter(([id, e]) => e?.platform === "unifi" && e.translation_key === "wlan_control" && id.startsWith("switch.") && live(hass, id))
    .map(([id, e]) => ({ id, name: String(hass?.devices?.[e.device_id ?? ""]?.name ?? hass?.states?.[id]?.attributes?.friendly_name ?? id), on: hass?.states?.[id]?.state === "on" }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const deviceByMac = (hass: HomeAssistant, mac: string): string | undefined =>
  Object.entries(hass.devices ?? {}).find(([, d]) => d?.connections?.some(([k, v]) => k === "mac" && String(v).toLowerCase() === mac.toLowerCase()))?.[0];

/** Co jde se zařízením udělat; port, na kterém je zapojené, má `feedActionsOf`. */
export function actionsOf(hass: HomeAssistant | undefined, tree: NetTree, n: NetNode, c: NetControls | undefined): NetAction[] {
  if (!c?.show || !hass || n.role === "internet") return [];
  const out: NetAction[] = [];
  const ids = n.related ?? [];
  const name = n.name;
  if (c.restart !== false) {
    const restart = ids.find((id) => id.startsWith("button.") && entOf(hass, id)?.translation_key !== "port_power_cycle" && hass.states[id]?.attributes?.device_class === "restart" && live(hass, id));
    if (restart && n.role !== "client") {
      const count = String(below(tree, n.id).filter((x) => x.role === "client").length);
      out.push({ id: "restart", icon: "mdi:restart", label: "act_restart", ask: n.role === "gateway" ? "ask_restart_gw" : "ask_restart", vars: { name, n: count }, call: ["button", "press", { entity_id: restart }] });
    }
  }
  if (c.reconnect !== false) {
    // Zařízení nemusí mít entitu UniFi: akce UniFi ho najde podle adresy MAC u kteréhokoli zařízení HA (koment O395).
    const device = ids.map((id) => entOf(hass, id)).find((e) => e?.platform === "unifi" && e.device_id)?.device_id ?? deviceByMac(hass, n.id);
    if (n.role === "client" && n.wireless && device && hass.services?.unifi?.reconnect_client) out.push({ id: "reconnect", icon: "mdi:wifi-refresh", label: "act_reconnect", ask: "ask_reconnect", vars: { name }, call: ["unifi", "reconnect_client", { device_id: device }] });
  }
  if (c.block !== false && n.role === "client") {
    // Vypínač v HA znamená „smí do sítě“: zapnuto = povolené.
    const block = ids.find((id) => id.startsWith("switch.") && entOf(hass, id)?.translation_key === "block_client" && live(hass, id));
    if (block) {
      const allowed = hass.states[block].state === "on";
      out.push({ id: "block", icon: allowed ? "mdi:cancel" : "mdi:check-circle-outline", label: allowed ? "act_block" : "act_unblock", ask: allowed ? "ask_block" : "ask_unblock", vars: { name }, call: ["switch", allowed ? "turn_off" : "turn_on", { entity_id: block }] });
    }
  }
  if (c.wifi !== false && n.role === "ap")
    for (const w of wlansOf(hass)) out.push({ id: `wifi|${w.id}`, icon: w.on ? "mdi:wifi" : "mdi:wifi-off", label: w.on ? "act_wifi_on" : "act_wifi_off", ask: w.on ? "ask_wifi_off" : "ask_wifi_on", vars: { name: w.name }, call: ["switch", w.on ? "turn_off" : "turn_on", { entity_id: w.id }] });
  return out;
}

/** Co jde s portem udělat. Port k internetu se nenabídne: vypnutí by odřízlo síť i Home Assistant. */
export function portActionsOf(hass: HomeAssistant | undefined, p: PortView, e: Partial<Record<PortKey, string>> | undefined, c: NetControls | undefined, gateway = false): NetAction[] {
  if (!c?.show || !hass || p.uplink || !e) return [];
  // Router, který port k internetu neoznačil: obsazený port bez známého zařízení může být právě on.
  if (gateway && !p.node && p.link !== "off") return [];
  const port = String(p.port);
  const vars = { port, name: p.node?.name ?? `${port}` };
  const out: NetAction[] = [];
  if (c.restart !== false && p.link !== "off" && e.cycle && live(hass, e.cycle)) out.push({ id: "cycle", icon: "mdi:power-cycle", label: "act_cycle", ask: p.node ? "ask_cycle" : "ask_cycle_free", vars, call: ["button", "press", { entity_id: e.cycle }] });
  for (const k of ["poe", "port"] as const) {
    const id = e[k];
    if (c[k] === false || !id || !live(hass, id)) continue;
    const on = hass.states[id].state === "on";
    out.push({ id: k, icon: k === "poe" ? (on ? "mdi:flash-off" : "mdi:flash") : on ? "mdi:ethernet-off" : "mdi:ethernet", label: `act_${k}_${on ? "off" : "on"}`, ask: `ask_${k}_${on ? "off" : "on"}`, vars, call: ["switch", on ? "turn_off" : "turn_on", { entity_id: id }] });
  }
  return out;
}

/** Co jde s portem, na kterém je zařízení zapojené. I bez spojení: zaseknuté zařízení se restartuje právě přes napájení. */
export function feedActionsOf(hass: HomeAssistant | undefined, tree: NetTree, n: NetNode, ports: PortEntities, c: NetControls | undefined): NetAction[] {
  const up = n.parent && n.port && !n.wireless ? tree.byId.get(n.parent) : undefined;
  const p = up && portsOf(tree, up).find((x) => x.port === n.port);
  if (!up || !p) return [];
  return portActionsOf(hass, { ...p, node: n, link: p.link === "off" ? "on" : p.link }, ports.get(portKey(up.id, p.port)), c, up.role === "gateway");
}

/** Odezva internetu v ms: vybraný senzor, jinak první platný senzor odezvy u routeru, jinak ze zdroje. */
export function latencyOf(hass: HomeAssistant | undefined, tree: NetTree, own?: string): { ms: number; entity?: string } | undefined {
  const gw = [...tree.byId.values()].find((n) => n.role === "gateway");
  const ids = own ? [own] : (gw?.related ?? []).filter((id) => entOf(hass, id)?.translation_key === "wan_latency");
  for (const id of ids) {
    const st = hass?.states?.[id];
    const v = st && st.state !== "" ? Number(st.state) : NaN;
    if (!Number.isFinite(v)) continue;
    return { ms: String(st!.attributes?.unit_of_measurement ?? "ms") === "s" ? v * 1000 : v, entity: id };
  }
  const ms = own ? undefined : tree.map.wan?.latency;
  return ms === undefined ? undefined : { ms };
}
