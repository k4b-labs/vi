// Mapa sítě: odkud se síť bere. Zdroj = najít v HA, odebírat živě a převést na společný tvar (core/net-map.ts).
// Vlastní připojení Vi k UniFi (custom_components/vi/network.py), jinak integrace UniFi Network Map (unifi_network_map),
// u které karta čte jen její veřejný websocket; žádné cizí přihlášení Vi nepoužívá (docs/RESENI.md, Cizí přihlášení). Další zdroj = další položka v SOURCES, karta se nemění.
import { keepSubscribed } from "./keep-subscribed";
import type { NetBand, NetMap, NetNode, NetPort, NetQuality, NetRole } from "./net-map";
import { guessKind } from "./net-kind";
import type { HassEntity, HomeAssistant } from "./types";

export interface NetSource {
  /** Entity v HA, které na tento zdroj ukazují (víc sítí = víc entit). */
  entities(hass: HomeAssistant | undefined): string[];
  subscribe(hass: HomeAssistant, entity: string, onMap: (raw: unknown) => void, onError: (err: unknown) => void): (() => void) | undefined;
  parse(raw: unknown, hass: HomeAssistant | undefined): NetMap | undefined;
}

type Dict = Record<string, unknown>;
const obj = (v: unknown): Dict => (v && typeof v === "object" && !Array.isArray(v) ? (v as Dict) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const num = (v: unknown): number | undefined => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? undefined : Number(v));

const PAYLOAD = /^\/api\/unifi_network_map\/([^/]+)\/payload$/;
/** ID záznamu integrace podle atributů senzoru, ne podle jeho názvu (ten smí uživatel změnit). */
const entryOf = (st: HassEntity | undefined): string | undefined => {
  const url = PAYLOAD.exec(String(st?.attributes?.payload_url ?? ""));
  return url ? (str(st?.attributes?.entry_id) ?? url[1]) : undefined;
};

const roleOf = (type: string | undefined): NetRole => (type === "gateway" || type === "switch" || type === "ap" ? type : "client");
const QUALITY: Record<string, NetQuality> = { excellent: "good", good: "good", fair: "fair", poor: "poor" };

/** Číslo portu na straně rodiče: „Switch: Port 5 <-> AP: Port 1“, nebo jen „Port 5“. */
export function portOf(label: unknown, left: boolean): number | undefined {
  const s = str(label);
  if (!s) return undefined;
  const sides = s.split(" <-> ");
  const m = /Port\s*(\d+)/i.exec(sides.length === 2 ? sides[left ? 0 : 1] : s);
  return m ? Number(m[1]) : undefined;
}

/** Entity zařízení: stav, senzory rychlosti a ta, kterou otevřít v podrobnostech. */
function entitiesOf(hass: HomeAssistant | undefined, main: string | undefined, related: unknown[], status: string | undefined, role: NetRole): Pick<NetNode, "entity" | "statusEntity" | "down" | "up" | "related"> {
  const ids = related.map((r) => str(obj(r).entity_id)).filter((x): x is string => !!x);
  const key = (id: string) => hass?.entities?.[id]?.translation_key ?? "";
  const rate = (id: string) => String(hass?.states?.[id]?.attributes?.device_class ?? "") === "data_rate";
  // „tx“ = z vysílače nebo switche k zařízení, tedy stahování.
  const speed = (dir: "rx" | "tx") => ids.find((id) => key(id) === `client_bandwidth_${dir}`) ?? (role === "client" ? ids.find((id) => id.startsWith("sensor.") && new RegExp(`_${dir}(_\\d+)?$`).test(id) && rate(id)) : undefined);
  const tracker = status ?? ids.find((id) => id.startsWith("device_tracker.")) ?? (main?.startsWith("device_tracker.") ? main : undefined);
  const state = tracker ?? ids.find((id) => id.startsWith("sensor.") && (key(id) === "device_state" || /_state$/.test(id)));
  return { entity: main ?? tracker ?? ids[0], statusEntity: state, down: speed("tx"), up: speed("rx"), related: ids };
}

/** Data integrace UniFi Network Map → společný tvar. Klíče uzlů jsou adresy MAC. */
export function parseUnifiMap(raw: unknown, hass?: HomeAssistant): NetMap | undefined {
  const p = obj(raw);
  const types = obj(p.node_types);
  const edges = arr(p.edges).map(obj);
  if (!Object.keys(types).length && !edges.length) return undefined;
  const low = (v: unknown) => str(v)?.toLowerCase();
  const pick = (k: string) => new Map(Object.entries(obj(p[k])).map(([id, v]) => [id.toLowerCase(), v]));
  const [names, cips, dips, vlans, ssids, details, cdetails, ents, status, related, ports] = ["node_names", "client_ips", "device_ips", "node_vlans", "node_ssids", "device_details", "client_details", "node_entities", "node_status", "related_entities", "device_ports"].map(pick);
  const gateways = new Set(arr(p.gateways).map(low).filter(Boolean));
  const ids = new Set<string>(Object.keys(types).map((x) => x.toLowerCase()));
  for (const e of edges) for (const x of [low(e.left), low(e.right)]) if (x) ids.add(x);
  const typeOf = new Map(Object.entries(types).map(([id, v]) => [id.toLowerCase(), str(v)]));

  const nodes = new Map<string, NetNode>();
  for (const id of ids) {
    const role = gateways.has(id) ? "gateway" : roleOf(typeOf.get(id));
    const d = obj(details.get(id));
    const st = obj(status.get(id));
    const s = str(st.state);
    const n: NetNode = {
      id,
      name: str(names.get(id)) ?? str(obj(cdetails.get(id)).name) ?? id,
      role,
      model: str(d.model_name) ?? str(d.model),
      ip: str(cips.get(id)) ?? str(dips.get(id)) ?? str(d.ip),
      vlan: num(vlans.get(id)),
      ssid: str(ssids.get(id)),
      state: s === "online" || s === "offline" ? s : undefined,
      ...entitiesOf(hass, str(ents.get(id)), arr(related.get(id)), str(st.entity_id), role),
    };
    const pl: NetPort[] = arr(ports.get(id))
      .map(obj)
      .map((x) => ({ port: num(x.port) ?? 0, name: str(x.name), speed: num(x.speed) || undefined, poe: num(x.poe_power) || undefined, poeOn: x.poe_enabled === true }))
      .filter((x) => x.port > 0);
    if (pl.length) n.ports = pl;
    n.kind = guessKind(n.name, role, n.model, typeOf.get(id));
    nodes.set(id, n);
  }

  // Spoje nemají zaručený směr: kdo je blíž routeru, je rodič (průchod od routerů do šířky).
  const near = new Map<string, { to: string; e: Dict; left: boolean }[]>();
  for (const e of edges) {
    const a = low(e.left);
    const b = low(e.right);
    if (!a || !b || a === b) continue;
    near.set(a, [...(near.get(a) ?? []), { to: b, e, left: true }]);
    near.set(b, [...(near.get(b) ?? []), { to: a, e, left: false }]);
  }
  const weight = (id: string) => ["gateway", "switch", "ap", "client"].indexOf(nodes.get(id)?.role ?? "client");
  const done = new Set<string>();
  const start = [...nodes.keys()].filter((id) => near.has(id)).sort((a, b) => weight(a) - weight(b) || (near.get(b)?.length ?? 0) - (near.get(a)?.length ?? 0));
  for (const s of start) {
    if (done.has(s)) continue;
    done.add(s);
    for (let queue = [s]; queue.length; ) {
      const next: string[] = [];
      for (const id of queue)
        for (const { to, e, left } of near.get(id) ?? []) {
          if (done.has(to)) continue;
          done.add(to);
          next.push(to);
          const n = nodes.get(to)!;
          const c = obj(e.connection);
          n.parent = id;
          n.wireless = e.wireless === true;
          n.speed = num(e.speed) || undefined;
          n.poe = e.poe === true;
          n.channel = num(e.channel);
          n.signal = num(c.signal_dbm);
          n.quality = QUALITY[str(c.quality)?.toLowerCase() ?? ""];
          if (!n.wireless) n.port = portOf(e.label, left);
          if (!n.wireless && n.role !== "client" && String(e.label ?? "").includes(" <-> ")) n.portIn = portOf(e.label, !left);
          const port = nodes.get(id)?.ports?.find((x) => x.port === n.port);
          n.poeW = port?.poe;
          n.speed ??= n.wireless ? undefined : port?.speed;
        }
      queue = next;
    }
  }
  // Bez spoje (typicky vypnutý vysílač): rodiče zná někdy popis zařízení.
  for (const n of nodes.values()) {
    if (n.parent) continue;
    const up = low(obj(details.get(n.id)).uplink_device) ?? low(obj(cdetails.get(n.id)).connected_to_mac);
    if (up && up !== n.id && nodes.has(up) && nodes.get(up)!.parent !== n.id) n.parent = up;
  }

  const list = [...nodes.values()];
  const info = obj(p.vlan_info);
  const vlanIds = [...new Set(list.map((n) => n.vlan).filter((v): v is number => v !== undefined))].sort((a, b) => a - b);
  return {
    nodes: list,
    vlans: vlanIds.map((id) => ({ id, name: str(obj(info[String(id)]).name) ?? `VLAN ${id}` })),
    ssids: [...new Set(list.map((n) => n.ssid).filter((s): s is string => !!s))].sort((a, b) => a.localeCompare(b)),
  };
}

export const UNIFI_MAP: NetSource = {
  entities: (hass) => Object.keys(hass?.states ?? {}).filter((id) => id.startsWith("sensor.") && !!entryOf(hass?.states?.[id])),
  subscribe(hass, entity, onMap, onError) {
    const entry = entryOf(hass.states?.[entity]);
    if (!entry || !hass.connection?.subscribeMessage) return undefined;
    return keepSubscribed<{ payload?: unknown }>(hass.connection, (m) => m?.payload && onMap(m.payload), { type: "unifi_network_map/subscribe", entry_id: entry }, onError);
  },
  parse: parseUnifiMap,
};

let index: { devices: unknown; entities: unknown; byMac: Map<string, { model?: string; ids: string[] }> } | undefined;

/** Zařízení integrace UniFi v HA podle adresy MAC: model a entity. */
function unifiByMac(hass: HomeAssistant | undefined): Map<string, { model?: string; ids: string[] }> {
  if (index && index.devices === hass?.devices && index.entities === hass?.entities) return index.byMac;
  const ids = new Map<string, string[]>();
  for (const [id, e] of Object.entries(hass?.entities ?? {})) if (e?.platform === "unifi" && e.device_id) ids.set(e.device_id, [...(ids.get(e.device_id) ?? []), id]);
  const byMac = new Map<string, { model?: string; ids: string[] }>();
  for (const [dev, l] of ids) {
    const d = hass?.devices?.[dev];
    for (const [kind, mac] of Array.isArray(d?.connections) ? d.connections : []) if (kind === "mac") byMac.set(String(mac).toLowerCase(), { model: str(d?.model), ids: l });
  }
  index = { devices: hass?.devices, entities: hass?.entities, byMac };
  return byMac;
}

const BANDS = ["2.4", "5", "6"];
const bandIn = (v: unknown): NetBand | undefined => (BANDS.includes(String(v)) ? (String(v) as NetBand) : undefined);

/** Data vlastního připojení Vi (network.py, shape) → společný tvar. */
export function parseViNetwork(raw: unknown, hass?: HomeAssistant): NetMap | undefined {
  const p = obj(raw);
  const devices = arr(p.devices).map(obj);
  if (!devices.length) return undefined;
  const inHa = unifiByMac(hass);
  const node = (x: Dict, role: NetRole): NetNode => {
    const id = str(x.mac)!.toLowerCase();
    const ha = inHa.get(id);
    const signal = num(x.signal);
    const n: NetNode = {
      id,
      name: str(x.name) ?? id,
      role,
      model: ha?.model ?? str(x.model),
      ip: str(x.ip),
      parent: str(x.parent)?.toLowerCase(),
      port: num(x.port),
      portIn: num(x.port_in),
      speed: num(x.speed),
      wireless: x.wireless === true,
      ssid: str(x.ssid),
      vlan: num(x.vlan),
      signal,
      quality: signal === undefined ? undefined : signal >= -65 ? "good" : signal >= -75 ? "fair" : "poor",
      channel: num(x.channel),
      width: num(x.width),
      band: bandIn(x.band),
      proto: str(x.proto),
      stp: num(x.stp),
      version: str(x.version),
      poeMax: num(x.poe_max),
      downBits: num(x.down),
      upBits: num(x.up_bits),
      state: x.state === "online" || x.state === "offline" ? x.state : undefined,
      ...(ha ? entitiesOf(hass, undefined, ha.ids.map((entity_id) => ({ entity_id })), undefined, role) : {}),
    };
    // Stav říká přímo konzole; entita v HA může být vypnutá nebo zpožděná.
    if (n.state) n.statusEntity = undefined;
    n.kind = guessKind(n.name, role, n.model);
    return n;
  };
  const list = devices.filter((d) => str(d.mac)).map((d) => {
    const n = node(d, roleOf(str(d.role)));
    const ports: NetPort[] = arr(d.ports)
      .map(obj)
      .map((x) => ({ port: num(x.port) ?? 0, name: str(x.name), speed: num(x.speed), poe: num(x.poe), poeOn: x.poe_on === true, up: x.up === true, sfp: x.sfp === true, downBits: num(x.down), upBits: num(x.up_bits), downTotal: num(x.down_total), upTotal: num(x.up_total), poeCap: x.poe_cap === true, disabled: x.disabled === true, uplink: x.uplink === true, stp: str(x.stp), vlan: num(x.vlan) }))
      .filter((x) => x.port > 0);
    if (ports.length) n.ports = ports;
    const wifis = arr(d.wifis).map(obj).filter((w) => str(w.ssid)).map((w) => ({ ssid: str(w.ssid)!, band: bandIn(w.band), channel: num(w.channel), width: num(w.width) }));
    if (wifis.length) n.wifis = wifis;
    return n;
  });
  const infra = new Map(list.map((n) => [n.id, n]));
  // Prvek sítě může konzole vypsat i mezi klienty (přemostěný router): platí jen jednou.
  for (const c of arr(p.clients).map(obj)) if (str(c.mac) && !infra.has(str(c.mac)!.toLowerCase())) list.push(node(c, "client"));
  for (const n of list) {
    const port = n.wireless ? undefined : infra.get(n.parent ?? "")?.ports?.find((x) => x.port === n.port);
    n.poeW = port?.poe;
    n.poe = !!port?.poe;
    n.speed ??= port?.speed;
  }
  const named = new Map(arr(p.vlans).map(obj).map((v) => [num(v.id), str(v.name)]));
  const vlanIds = [...new Set(list.map((n) => n.vlan).filter((v): v is number => v !== undefined))].sort((a, b) => a - b);
  const wan = obj(p.wan);
  return {
    nodes: list,
    vlans: vlanIds.map((id) => ({ id, name: named.get(id) ?? `VLAN ${id}` })),
    ssids: [...new Set(list.map((n) => n.ssid).filter((s): s is string => !!s))].sort((a, b) => a.localeCompare(b)),
    wlans: arr(p.wlans).length ? arr(p.wlans).map(obj).map((w) => ({ name: str(w.name) ?? "", on: w.on === true })).filter((w) => w.name) : undefined,
    wan: { latency: num(wan.latency), down: num(wan.down), up: num(wan.up_bits) },
  };
}

/** Vlastní připojení Vi k UniFi; na síť ukazuje senzor integrace Vi. */
export const VI_NETWORK: NetSource = {
  entities: (hass) => Object.keys(hass?.states ?? {}).filter((id) => id.startsWith("sensor.") && !!str(hass?.states?.[id]?.attributes?.vi_network)),
  subscribe(hass, entity, onMap, onError) {
    if (!hass.connection?.subscribeMessage) return undefined;
    return keepSubscribed<{ payload?: unknown; error?: string }>(hass.connection, (m) => (m?.payload ? onMap(m.payload) : onError(m?.error)), { type: "vi/network/subscribe", entity }, onError);
  },
  parse: parseViNetwork,
};

export const SOURCES: NetSource[] = [VI_NETWORK, UNIFI_MAP];

/** Entita zdroje: zvolená v nastavení, jinak první, která odpovídá (výpadek jednoho zdroje nahradí druhý). */
export function findSource(hass: HomeAssistant | undefined, wanted?: string): { source: NetSource; entity: string } | undefined {
  const all = SOURCES.flatMap((source) => source.entities(hass).map((entity) => ({ source, entity })));
  return wanted ? all.find((x) => x.entity === wanted) : (all.find((x) => hass?.states?.[x.entity]?.state !== "unavailable") ?? all[0]);
}
