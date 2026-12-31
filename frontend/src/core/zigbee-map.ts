// Topologie Zigbee: data z integrace Vi (custom_components/vi/zigbee.py, Zigbee2MQTT) → společný tvar sítě (core/net-map.ts).
// Zigbee je mřížka: každý router slyší víc sousedů. Strom ukazuje hlavní cestu ke koordinátoru, ostatní spoje jsou zvlášť.
// Hlavní cesta: 1) směrovací tabulka zařízení, 2) koncové zařízení podle routeru, který ho má za potomka,
// 3) nejsilnější cesta podle LQI. Zařízení bez známé cesty se označí (`loose`), nikdy se netváří jako připojené.
import { keepSubscribed } from "./keep-subscribed";
import { INTERNET, netTree, type NetDeviceConfig, type NetMap, type NetNode, type NetQuality, type NetTree } from "./net-map";
import type { NetSource } from "./net-source";
import type { HomeAssistant } from "./types";
import { zigbeeKind } from "./zigbee-kind";

export type ZigbeeType = "coordinator" | "router" | "end";

export interface ZigbeeNode extends NetNode {
  zt: ZigbeeType;
  /** Síla spoje k rodiči při sběru mapy (0–255). */
  lqi?: number;
  /** Cesta ke koordinátoru není známá. */
  loose?: boolean;
  /** Na dotaz na sousedy neodpovědělo. */
  silent?: boolean;
  battery?: string;
  seen?: string;
  code?: string;
  vendor?: string;
}

export interface ZigbeeLink {
  id: string;
  lqi?: number;
}

export interface ZigbeeMap extends NetMap {
  nodes: ZigbeeNode[];
  /** Kdo koho slyší, od nejsilnějšího. */
  near: Map<string, ZigbeeLink[]>;
  /** Kdy byla mapa sebraná (ms); undefined = ještě nikdy. */
  time?: number;
  scanning?: number;
  scanError?: string;
  /** Automatické načítání: den (-1 = každý, 0 = pondělí), čas a kdy bude příště (ms). */
  auto?: ZigbeeAuto;
  /** Zigbee2MQTT hlásí, že neběží. */
  stopped?: boolean;
}

export interface ZigbeeAuto {
  day: number;
  time: string;
  next?: number;
}

type Dict = Record<string, unknown>;
const obj = (v: unknown): Dict => (v && typeof v === "object" && !Array.isArray(v) ? (v as Dict) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

export const WEAK_LQI = 50;
/** Kvalita spoje: pod mezí slabý, do dvojnásobku střední. */
export const lqiQuality = (lqi: number | undefined, weak = WEAK_LQI): NetQuality | undefined => (lqi === undefined ? undefined : lqi < weak ? "poor" : lqi < 2 * weak ? "fair" : "good");

/** Cena spoje: silný 1, nejslabší 7. Dva silné skoky jsou tak lepší než jeden velmi slabý. */
const cost = (lqi: number | undefined): number => 1 + 6 * (1 - Math.min(255, Math.max(0, lqi ?? 0)) / 255);

export interface RawLink {
  asked: string;
  near: string;
  lqi?: number;
  rel?: number;
  up: boolean;
}

/** Rodič každého zařízení; co v mapě nemá cestu, ve výsledku chybí. Výsledek nikdy neobsahuje smyčku. */
export function zigbeeParents(nodes: readonly Pick<ZigbeeNode, "id" | "zt">[], links: readonly RawLink[]): Map<string, string> {
  const type = new Map(nodes.map((n) => [n.id, n.zt]));
  const root = nodes.find((n) => n.zt === "coordinator")?.id;
  const out = new Map<string, string>();
  if (!root) return out;
  const pair = lqiOf(links);
  // Nejsilnější cesta mezi koordinátorem a routery (Dijkstra).
  const next = new Map<string, string[]>();
  for (const l of links) {
    if (!type.has(l.asked) || !type.has(l.near) || type.get(l.asked) === "end" || type.get(l.near) === "end") continue;
    next.set(l.asked, [...(next.get(l.asked) ?? []), l.near]);
    next.set(l.near, [...(next.get(l.near) ?? []), l.asked]);
  }
  const dist = new Map([[root, 0]]);
  const open = new Set([root]);
  while (open.size) {
    let at = "";
    for (const id of open) if (!at || dist.get(id)! < dist.get(at)!) at = id;
    open.delete(at);
    for (const to of next.get(at) ?? []) {
      const d = dist.get(at)! + cost(pair(at, to));
      if (d >= (dist.get(to) ?? Infinity) - 1e-9) continue;
      dist.set(to, d);
      out.set(to, at);
      open.add(to);
    }
  }
  // Skutečná cesta ze směrovací tabulky má přednost, pokud z ní nevznikne smyčka.
  const reaches = (id: string): boolean => {
    const seen = new Set<string>();
    let p: string | undefined = id;
    while (p && p !== root) {
      if (seen.has(p)) return false;
      seen.add(p);
      p = out.get(p);
    }
    return p === root;
  };
  const best = (l: RawLink[], side: "asked" | "near") => [...l].sort((a, b) => (pair(b.asked, b.near) ?? 0) - (pair(a.asked, a.near) ?? 0))[0]?.[side];
  for (const n of nodes) {
    if (n.zt !== "router") continue;
    const via = best(links.filter((l) => l.up && l.asked === n.id && type.has(l.near) && type.get(l.near) !== "end"), "near");
    if (!via) continue;
    const old = out.get(n.id);
    out.set(n.id, via);
    if (reaches(n.id)) continue;
    if (old) out.set(n.id, old);
    else out.delete(n.id);
  }
  for (const n of nodes) {
    if (n.zt !== "end") continue;
    const heard = links.filter((l) => l.near === n.id && type.has(l.asked) && type.get(l.asked) !== "end");
    const kids = heard.filter((l) => l.rel === 1);
    const via = best(kids.length ? kids : heard, "asked");
    if (via && (via === root || reaches(via))) out.set(n.id, via);
  }
  return out;
}

/** LQI spoje: obě strany měří zvlášť, platí ta horší; nula znamená „nezměřeno“. */
export function lqiOf(links: readonly RawLink[]): (a: string, b: string) => number | undefined {
  const m = new Map<string, number>();
  const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  for (const l of links) {
    if (!l.lqi) continue;
    const k = key(l.asked, l.near);
    m.set(k, Math.min(l.lqi, m.get(k) ?? 256));
  }
  return (a, b) => m.get(key(a, b));
}

// ---------- zařízení v HA ----------

interface HaDevice {
  name?: string;
  ids: string[];
}
let index: { devices: unknown; entities: unknown; byId: Map<string, HaDevice>; bridges: string[][] } | undefined;
const PREFIX = "zigbee2mqtt_";
const BRIDGE = `${PREFIX}bridge_`;

/** Zařízení Zigbee2MQTT v HA podle adresy a entity mostů. */
function inHa(hass: HomeAssistant | undefined): { byId: Map<string, HaDevice>; bridges: string[][] } {
  if (index && index.devices === hass?.devices && index.entities === hass?.entities) return index;
  const ids = new Map<string, string[]>();
  for (const [id, e] of Object.entries(hass?.entities ?? {})) if (e?.platform === "mqtt" && e.device_id) ids.set(e.device_id, [...(ids.get(e.device_id) ?? []), id]);
  const byId = new Map<string, HaDevice>();
  const bridges: string[][] = [];
  for (const [dev, d] of Object.entries(hass?.devices ?? {}))
    for (const [domain, id] of Array.isArray(d?.identifiers) ? d.identifiers : []) {
      if (domain !== "mqtt" || !String(id).startsWith(PREFIX)) continue;
      const l = ids.get(dev) ?? [];
      if (String(id).startsWith(BRIDGE)) {
        if (l.length) bridges.push(l);
      } else byId.set(String(id).slice(PREFIX.length).toLowerCase(), { name: str(d.name_by_user) ?? str(d.name), ids: l });
    }
  index = { devices: hass?.devices, entities: hass?.entities, byId, bridges };
  return index;
}

const MAIN = ["light", "switch", "cover", "climate", "lock", "fan", "valve", "siren", "binary_sensor", "event", "sensor"];

/** Entita pro okno HA, baterie a čas posledního spojení. */
function entitiesOf(hass: HomeAssistant | undefined, ids: string[]): Pick<ZigbeeNode, "entity" | "battery" | "seen" | "related"> {
  const attr = (id: string, k: string) => String(hass?.states?.[id]?.attributes?.[k] ?? "");
  const rank = (id: string) => {
    const i = MAIN.indexOf(id.split(".")[0]);
    return (i < 0 ? 50 : i) + (hass?.entities?.[id]?.entity_category ? 100 : 0) + (attr(id, "device_class") === "battery" ? 200 : 0);
  };
  const is = (cls: string, domain: string) => ids.filter((id) => id.startsWith(`${domain}.`) && attr(id, "device_class") === cls);
  return {
    entity: [...ids].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))[0],
    battery: is("battery", "sensor")[0] ?? is("battery", "binary_sensor")[0],
    seen: is("timestamp", "sensor").find((id) => /last_seen/.test(id)),
    related: ids,
  };
}

/** Zařízení je nedostupné, když jsou nedostupné všechny jeho entity (Zigbee2MQTT je vypíná najednou). */
export function zigbeeOffline(hass: HomeAssistant | undefined, n: Pick<NetNode, "related">): boolean | undefined {
  const l = (n.related ?? []).map((id) => hass?.states?.[id]?.state).filter((s) => s !== undefined);
  return l.length ? l.every((s) => s === "unavailable") : undefined;
}

/** Baterie v procentech; hlásí-li zařízení jen slabou baterii, `low`. */
export function zigbeeBattery(hass: HomeAssistant | undefined, n: ZigbeeNode, limit: number): { pct?: number; low: boolean } | undefined {
  const st = n.battery ? hass?.states?.[n.battery] : undefined;
  if (!st) return undefined;
  if (n.battery!.startsWith("binary_sensor.")) return st.state === "on" ? { low: true } : undefined;
  const pct = st.state === "" ? NaN : Number(st.state);
  return Number.isFinite(pct) ? { pct, low: pct <= limit } : undefined;
}

export function parseZigbee(raw: unknown, hass?: HomeAssistant): ZigbeeMap | undefined {
  const p = obj(raw);
  const map = obj(p.map);
  // Živý seznam zařízení má přednost: nová i odebraná zařízení od sběru mapy.
  const found = (arr(p.devices).length ? arr(p.devices) : arr(map.nodes)).map(obj).filter((d) => str(d.id));
  if (!found.length) return undefined;
  const ha = inHa(hass).byId;
  const failed = new Set(arr(map.failed));
  const links: RawLink[] = arr(map.links).flatMap((x) => {
    const [asked, near, lqi, rel, up] = arr(x);
    return typeof asked === "string" && typeof near === "string" ? [{ asked, near, lqi: num(lqi), rel: num(rel), up: up === 1 }] : [];
  });
  const nodes = found.map((d): ZigbeeNode => {
    const id = str(d.id)!.toLowerCase();
    const zt: ZigbeeType = d.type === "Coordinator" ? "coordinator" : d.type === "Router" ? "router" : "end";
    const own = ha.get(id);
    const name = own?.name ?? str(d.name) ?? id;
    // Zařízení, které Zigbee2MQTT nezná, má místo popisu jen „Automatically generated definition“.
    const model = /^automatically generated/i.test(str(d.model) ?? "") ? undefined : str(d.model);
    return {
      id,
      zt,
      name: zt === "coordinator" && /^coordinator$/i.test(name) ? "" : name,
      role: zt === "coordinator" ? "gateway" : zt === "router" ? "ap" : "client",
      model,
      code: str(d.code),
      vendor: str(d.vendor),
      silent: failed.has(id) || undefined,
      ...(own ? entitiesOf(hass, own.ids) : {}),
      kind: zt === "coordinator" ? "coordinator" : zigbeeKind(name, model, own?.ids),
    };
  });
  const parents = zigbeeParents(nodes, links);
  const lqi = lqiOf(links);
  const ids = new Set(nodes.map((n) => n.id));
  const near = new Map<string, ZigbeeLink[]>();
  for (const l of links) {
    if (!ids.has(l.asked) || !ids.has(l.near)) continue;
    for (const [a, b] of [[l.asked, l.near], [l.near, l.asked]]) if (!near.get(a)?.some((x) => x.id === b)) near.set(a, [...(near.get(a) ?? []), { id: b, lqi: lqi(a, b) }]);
  }
  for (const l of near.values()) l.sort((a, b) => (b.lqi ?? -1) - (a.lqi ?? -1));
  for (const n of nodes) {
    if (n.zt === "coordinator") continue;
    n.parent = parents.get(n.id);
    if (n.parent) n.lqi = lqi(n.id, n.parent);
    else n.loose = true;
  }
  const time = num(map.time);
  return { nodes, vlans: [], ssids: [], near, time: time ? time * 1000 : undefined, scanning: num(p.scanning) ? num(p.scanning)! * 1000 : undefined, scanError: str(p.scan_error), auto: autoOf(p.auto), stopped: p.state === "offline" };
}

/** Strom od koordinátoru; vlastní „Připojeno k“ z nastavení cestu doplní. */
export function zigbeeTree(map: ZigbeeMap, devices: NetDeviceConfig[], names: Readonly<Record<string, string>>, coordinator: string): NetTree {
  const root = map.nodes.find((n) => n.zt === "coordinator")?.id;
  const own = new Set(devices.filter((d) => d.parent).map((d) => d.id));
  const nodes = map.nodes.map((n) => ({ ...n, name: n.name || coordinator, ...(own.has(n.id) ? { loose: undefined, lqi: undefined } : {}) }));
  // Koordinátor je kořen, skrýt nejde.
  const t = netTree({ ...map, nodes }, devices.filter((d) => !(d.hidden && d.id === root)), {}, names);
  if (!root) return t;
  t.byId.delete(INTERNET);
  t.kids.delete(INTERNET);
  t.byId.get(root)!.parent = undefined;
  return { ...t, root };
}

/** Zigbee2MQTT v HA: na síť ukazuje stav spojení mostu. */
export const ZIGBEE: NetSource = {
  entities: (hass) => inHa(hass).bridges.map((l) => l.find((id) => id.startsWith("binary_sensor.") && hass?.states?.[id]?.attributes?.device_class === "connectivity") ?? l.find((id) => hass?.states?.[id]) ?? l[0]).sort(),
  subscribe(hass, entity, onMap, onError) {
    if (!hass.connection?.subscribeMessage) return undefined;
    return keepSubscribed<{ payload?: Dict }>(
      hass.connection,
      (m) => {
        const p = obj(m?.payload);
        if (arr(p.devices).length || p.map) onMap(p);
        else if (p.error) onError(p.error);
      },
      { type: "vi/zigbee/subscribe", entity },
      onError,
    );
  },
  parse: parseZigbee,
};

const autoOf = (v: unknown): ZigbeeAuto | undefined => {
  const a = obj(v);
  const [day, time, next] = [num(a.day), str(a.time), num(a.next)];
  return day === undefined || !time ? undefined : { day, time, next: next ? next * 1000 : undefined };
};
/** Kdy se má mapa načítat sama; bez `day` se to vypne. Ukládá integrace Vi, jen správce. */
export const autoZigbee = (hass: HomeAssistant, entity: string, auto?: { day: number; time: string }): Promise<unknown> => hass.callWS!<unknown>({ type: "vi/zigbee/auto", entity, ...auto });
export const scanZigbee = (hass: HomeAssistant, entity: string): Promise<unknown> => hass.callWS!<unknown>({ type: "vi/zigbee/scan", entity });
