// Porty switche a routeru: co je v kterém portu a které entity HA k němu patří. Používá Mapa sítě (podrobnosti switche)
// a karta Port Manager; kreslí parts/net-ports.ts.
import type { NetNode, NetPort, NetTree } from "./net-map";
import type { HomeAssistant } from "./types";

export type PortLink = "fast" | "gig" | "slow" | "on" | "off";

export interface PortView extends NetPort {
  /** Zařízení na portu; u uplinku prvek blíž k internetu. */
  node?: NetNode;
  /** Na portu může být víc zařízení (hloupý switch za ním). */
  more: number;
  uplink: boolean;
  link: PortLink;
}

/** Zdroj, který druh portu neříká: porty nad 48 jsou u switchů vždy SFP. */
const isSfp = (p: NetPort): boolean => p.sfp ?? (/\bsfp/i.test(p.name ?? "") || p.port > 48);
/** Do tolika portů se doplní i ty, které zdroj vynechal (nejsou obsazené), ať má schéma skutečné rozložení. */
const MAX_PORTS = 56;

/** Porty prvku i s tím, co je v nich; port, který zdroj neposlal, ale něco na něm je, se doplní. */
export function portsOf(tree: NetTree, n: NetNode): PortView[] {
  const kids = new Map<number, NetNode[]>();
  for (const k of tree.kids.get(n.id) ?? []) if (!k.wireless && k.port) kids.set(k.port, [...(kids.get(k.port) ?? []), k]);
  const all = new Map((n.ports ?? []).map((p) => [p.port, p]));
  for (const [port, l] of kids) if (!all.has(port)) all.set(port, { port, speed: l[0].speed });
  if (n.portIn && all.size && !all.has(n.portIn)) all.set(n.portIn, { port: n.portIn, speed: n.speed });
  // Vysílač na kabelu má vždy aspoň port, kterým je připojený, i když ho zdroj nepojmenuje.
  const cable = n.role === "ap" && !n.wireless && !!n.port;
  if (cable && !all.size) all.set(n.portIn ?? 1, { port: n.portIn ?? 1, speed: n.speed });
  const inPort = n.portIn ?? (cable && all.size === 1 && !kids.size ? [...all.keys()][0] : undefined);
  const top = Math.max(0, ...all.keys());
  if (all.size > 1 && top <= MAX_PORTS) for (let i = 1; i < top; i++) if (!all.has(i)) all.set(i, { port: i });
  return [...all.values()]
    .sort((a, b) => a.port - b.port)
    .map((p) => {
      const l = kids.get(p.port) ?? [];
      const l0 = l[0];
      // Router: port k internetu říká zdroj, jinak název portu.
      const uplink = p.port === inPort || (!l0 && (p.uplink === true || (n.role === "gateway" && /\bwan|internet/i.test(p.name ?? ""))));
      const known = p.speed ?? l[0]?.speed ?? (uplink && p.port === inPort ? n.speed : undefined);
      // UniFi u prázdného portu hlásí 10 Mb/s: bez zařízení a potvrzeného spojení je port volný.
      const speed = p.up === undefined && !l.length && !uplink && known === 10 ? undefined : known;
      const on = (uplink && cable) || (p.up ?? (!!speed || l.length > 0 || uplink));
      return { ...p, speed, sfp: isSfp(p), node: uplink ? tree.byId.get(n.parent ?? "") : l0, more: Math.max(0, l.length - 1), uplink, link: !on ? "off" : !speed ? "on" : speed === 1000 ? "gig" : speed > 1000 ? "fast" : "slow" };
    });
}

/** Řady jako na skutečném switchi: lichá nahoře, sudá pod ní; SFP zvlášť. Málo portů je v jedné řadě. */
export function portRows(ports: PortView[], cols = 12): { rows: PortView[][]; sfp: PortView[] } {
  const main = ports.filter((p) => !p.sfp);
  const sfp = ports.filter((p) => p.sfp);
  if (main.length <= 10) return { rows: main.length ? [main] : [], sfp };
  const rows: PortView[][] = [];
  for (let i = 0; i < main.length; i += cols * 2) {
    const part = main.slice(i, i + cols * 2);
    rows.push(part.filter((_, k) => k % 2 === 0), part.filter((_, k) => k % 2 === 1));
  }
  return { rows, sfp };
}

/** Kdo je na portu, i za hloupým switchem. */
export const onPort = (tree: NetTree, n: NetNode, port: number): NetNode[] => (tree.kids.get(n.id) ?? []).filter((k) => !k.wireless && k.port === port);

/** Prvky, které mají porty: nejdřív ten s nejvíc obsazenými, vysílače nakonec. */
export function portDevices(tree: NetTree): NetNode[] {
  const used = (n: NetNode) => portsOf(tree, n).filter((p) => p.link !== "off").length;
  return [...tree.byId.values()]
    .filter((n) => n.role !== "client" && n.role !== "internet" && portsOf(tree, n).length > (n.role === "ap" ? 0 : 1))
    .map((n) => ({ n, u: used(n) }))
    .sort((a, b) => Number(a.n.role === "ap") - Number(b.n.role === "ap") || b.u - a.u || a.n.name.localeCompare(b.n.name))
    .map((x) => x.n);
}

export type PortWarn = "slow" | "blocked";

/** Na co upozornit: vysílač, switch nebo cesta k internetu pod 1 Gb/s, a port zastavený kvůli smyčce. */
export function portWarn(p: PortView): PortWarn | undefined {
  if (p.link === "off") return undefined;
  if (p.stp === "blocking" || p.stp === "discarding") return "blocked";
  return p.link === "slow" && (p.uplink || (!!p.node && p.node.role !== "client")) ? "slow" : undefined;
}

export type PortFilter = "used" | "all" | "free" | "warn";
export const portMatches = (p: PortView, f: PortFilter): boolean => f === "all" || (f === "warn" ? !!portWarn(p) : (p.link !== "off") === (f === "used"));

export type PortSort = "port" | "device" | "speed" | "poe" | "vlan" | "ip" | "mac" | "traffic" | "total";

/** „114 GB“ z bajtů. */
export function bytesText(v: number, lang?: string): string {
  const u = ["B", "kB", "MB", "GB", "TB", "PB"];
  const i = v < 1 ? 0 : Math.min(u.length - 1, Math.floor(Math.log10(v) / 3));
  const n = v / 1000 ** i;
  return `${n.toLocaleString(lang, { maximumFractionDigits: n >= 100 || !i ? 0 : n >= 10 ? 1 : 2 })} ${u[i]}`;
}

export type PortKey = "cycle" | "poe" | "port" | "watts" | "rx" | "tx" | "speed";
export type PortEntities = ReadonlyMap<string, Partial<Record<PortKey, string>>>;

const KEYS: Record<string, PortKey> = { power_cycle: "cycle", poe: "poe", port: "port", poe_power: "watts", port_rx: "rx", port_tx: "tx", port_link_speed: "speed" };
const NONE: PortEntities = new Map();
const cache = new WeakMap<object, Map<string, PortEntities>>();

/** Klíč portu: adresa prvku a číslo portu. */
export const portKey = (id: string, port: number): string => `${id.toLowerCase()}_${port}`;

export function parsePortEntities(list: Record<string, { unique_id?: unknown; platform?: unknown; disabled_by?: unknown } | null>): PortEntities {
  const out = new Map<string, Partial<Record<PortKey, string>>>();
  for (const [id, e] of Object.entries(list ?? {})) {
    const m = e?.platform === "unifi" && !e.disabled_by ? /^(power_cycle|poe_power|poe|port_rx|port_tx|port_link_speed|port)-(.+_\d+)$/.exec(String(e.unique_id ?? "")) : null;
    if (m) out.set(m[2].toLowerCase(), { ...out.get(m[2].toLowerCase()), [KEYS[m[1]]]: id });
  }
  return out;
}

let portIndex: { devices: unknown; entities: unknown; by: Map<string, string[]> } | undefined;

/** Entity portů, které mají v HA vlastní zařízení („Port 5“, identifikátor `port-<MAC>_5`, HA 2026.12), podle adresy prvku. */
function ownPortDevices(hass: HomeAssistant): Map<string, string[]> {
  if (portIndex && portIndex.devices === hass.devices && portIndex.entities === hass.entities) return portIndex.by;
  const mac = new Map<string, string>();
  for (const [dev, d] of Object.entries(hass.devices ?? {}))
    for (const [domain, id] of Array.isArray(d?.identifiers) ? d.identifiers : []) {
      const m = domain === "unifi" ? /^port-(.+)_\d+$/.exec(String(id)) : null;
      if (m) mac.set(dev, m[1].toLowerCase());
    }
  const by = new Map<string, string[]>();
  if (mac.size)
    for (const [id, e] of Object.entries(hass.entities ?? {})) {
      const m = e?.device_id ? mac.get(e.device_id) : undefined;
      if (m) by.set(m, [...(by.get(m) ?? []), id]);
    }
  portIndex = { devices: hass.devices, entities: hass.entities, by };
  return by;
}

/** Entity portů z registru HA (podle unique_id, ne podle názvu); první volání je načte a pak zavolá `redraw`. */
export function portEntities(hass: HomeAssistant | undefined, n: NetNode | undefined, redraw: () => void): PortEntities {
  if (!hass?.callWS || !n) return NONE;
  // Starší HA má porty přímo u switche, novější každý jako vlastní zařízení.
  const ids = [...new Set([...(n.related ?? []), ...(ownPortDevices(hass).get(n.id.toLowerCase()) ?? [])])].filter((id) => /^(button|switch|sensor)\./.test(id));
  if (!ids.length) return NONE;
  const conn = (hass.connection as object | undefined) ?? hass;
  const mem = cache.get(conn) ?? (cache.set(conn, new Map()), cache.get(conn)!);
  const key = ids.join();
  const old = mem.get(key);
  if (old) return old;
  mem.set(key, NONE);
  void hass.callWS<Parameters<typeof parsePortEntities>[0]>({ type: "config/entity_registry/get_entries", entity_ids: ids }).then(
    (r) => {
      mem.set(key, parsePortEntities(r));
      redraw();
    },
    () => undefined,
  );
  return NONE;
}
