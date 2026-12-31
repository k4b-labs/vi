// Mapa sítě: společný tvar sítě (uzly a spoje) bez ohledu na zdroj dat, strom, filtry, stav a rychlosti.
// Čtení konkrétní integrace je v core/net-source.ts, kreslení v cards/vi-network-card.ts, rozložení v parts/net-layout.ts.
// Neznámý nebo chybějící údaj nikdy nevyhodí výjimku: prostě se neukáže.
import type { HomeAssistant } from "./types";

export type NetRole = "internet" | "gateway" | "switch" | "ap" | "client";
export type NetState = "online" | "offline" | "unknown";
export type NetQuality = "good" | "fair" | "poor";
export type NetBand = "2.4" | "5" | "6";

export interface NetPort {
  port: number;
  name?: string;
  speed?: number;
  /** Příkon připojeného zařízení ve W. */
  poe?: number;
  /** Port umí a má zapnuté napájení. */
  poeOn?: boolean;
  /** Je na něm spojení; bez údaje se bere podle rychlosti. */
  up?: boolean;
  sfp?: boolean;
  /** Teď teče k zařízení a od něj, bity za sekundu. */
  downBits?: number;
  upBits?: number;
  /** Celkem přeneseno k zařízení a od něj, bajty. */
  downTotal?: number;
  upTotal?: number;
  /** Port umí napájet, je vypnutý v nastavení, stav STP a jeho síť. */
  poeCap?: boolean;
  disabled?: boolean;
  /** Port směrem k internetu podle zdroje (u routeru WAN). */
  uplink?: boolean;
  stp?: string;
  vlan?: number;
}

/** Síť, kterou vysílač vysílá (umí jen vlastní připojení Vi k UniFi). */
export interface NetWifi {
  ssid: string;
  band?: NetBand;
  channel?: number;
  width?: number;
}

export interface NetNode {
  id: string;
  name: string;
  role: NetRole;
  /** Uzel, přes který je připojený (blíž k internetu). */
  parent?: string;
  /** Druh zařízení pro ikonu (net-kind.ts). */
  kind?: string;
  model?: string;
  ip?: string;
  vlan?: number;
  ssid?: string;
  wireless?: boolean;
  /** Port rodiče, do kterého je zapojený. */
  port?: number;
  /** Jeho vlastní port, kterým je zapojený (switch, vysílač). */
  portIn?: number;
  speed?: number;
  poe?: boolean;
  poeW?: number;
  signal?: number;
  quality?: NetQuality;
  channel?: number;
  band?: NetBand;
  /** Šířka kanálu v MHz. */
  width?: number;
  /** Generace Wi-Fi z dat zdroje (jinak z atributu entity). */
  proto?: string;
  /** Priorita STP switche. */
  stp?: number;
  /** Verze systému a kolik W smí switch rozdat. */
  version?: string;
  poeMax?: number;
  wifis?: NetWifi[];
  /** Rychlost přímo ze zdroje v bitech za sekundu (bez senzoru v HA). */
  downBits?: number;
  upBits?: number;
  /** Všechny entity zařízení v HA (tlačítka, vypínače, senzory). */
  related?: string[];
  /** Entita s podrobnostmi, stavem a senzory rychlosti (stahování, odesílání). */
  entity?: string;
  statusEntity?: string;
  /** Stav ze zdroje, když pro něj není entita. */
  state?: NetState;
  down?: string;
  up?: string;
  ports?: NetPort[];
}

export interface NetMap {
  nodes: NetNode[];
  vlans: { id: number; name: string }[];
  ssids: string[];
  /** Wi-Fi sítě v domě a internet ze zdroje, který je zná. */
  wlans?: { name: string; on: boolean }[];
  wan?: { latency?: number; down?: number; up?: number };
}

/** Úprava jednoho zařízení v nastavení karty. */
export interface NetDeviceConfig {
  id: string;
  name?: string;
  kind?: string;
  icon?: string;
  image?: string;
  hidden?: boolean;
  /** Výpadek hlásit i u tohoto zařízení (jinak jen router, switche a vysílače). */
  watch?: boolean;
  /** Topologie Zigbee: nedostupnost nehlásit (lampa, která se vypíná vypínačem). */
  mute?: boolean;
  /** K čemu je zařízení připojené, když to zdroj ukazuje špatně. */
  parent?: string;
  entity?: string;
  down_entity?: string;
  up_entity?: string;
}

export const INTERNET = "internet";

/** Pásmo z čísla kanálu; nejednoznačná čísla (1, 5, 9, 13 a od 149) raději ne – kryjí se s 6 GHz. */
export function bandOf(channel: number | undefined): NetBand | undefined {
  if (!channel || !Number.isInteger(channel)) return undefined;
  if (channel <= 14) return channel % 4 === 1 ? undefined : "2.4";
  if (channel >= 36 && channel <= 144 && channel % 4 === 0) return "5";
  if (channel < 149 && channel % 4 === 1) return "6";
  return undefined;
}

export const bandFor = (n: Pick<NetNode, "band" | "channel">): NetBand | undefined => n.band ?? bandOf(n.channel);

/** Kvalita spoje podle síly signálu (barva čísla). */
export function signalQuality(dbm: number | undefined): NetQuality | undefined {
  if (dbm === undefined || !Number.isFinite(dbm)) return undefined;
  return dbm >= -70 ? "good" : dbm >= -80 ? "fair" : "poor";
}

export interface NetTree {
  map: NetMap;
  byId: Map<string, NetNode>;
  kids: Map<string, NetNode[]>;
  root: string;
}

/**
 * Strom od internetu: smyčky a neznámé rodiče připojí k routeru, router bez rodiče k internetu.
 * Bez routeru visí nejvyšší prvky přímo pod internetem, žádné zařízení se neztratí.
 */
export function netTree(map: NetMap, devices: NetDeviceConfig[] = [], internet: Partial<NetNode> = {}, names: Readonly<Record<string, string>> = {}): NetTree {
  const own = new Map(devices.filter((d) => d?.id).map((d) => [d.id, d]));
  const byId = new Map<string, NetNode>([[INTERNET, { id: INTERNET, role: "internet", kind: "internet", ...internet, name: names[INTERNET] || internet.name || "Internet" }]]);
  for (const n of map.nodes) {
    const d = own.get(n.id);
    byId.set(n.id, d ? { ...n, name: d.name || names[n.id] || n.name, kind: d.kind || n.kind, parent: d.parent || n.parent, entity: d.entity || n.entity, down: d.down_entity || n.down, up: d.up_entity || n.up } : { ...n, name: names[n.id] || n.name });
  }
  const list = [...byId.values()].filter((n) => n.role !== "internet");
  const gw = list.find((n) => n.role === "gateway");
  if (gw) gw.parent = INTERNET;
  const top = gw?.id ?? INTERNET;
  for (const n of list) {
    if (n === gw) continue;
    if (!n.parent || n.parent === n.id || !byId.has(n.parent)) n.parent = top;
    const seen = new Set([n.id]);
    for (let p: string | undefined = n.parent; p && p !== INTERNET; p = byId.get(p)?.parent) {
      if (seen.has(p)) {
        n.parent = top;
        break;
      }
      seen.add(p);
    }
  }
  // Skryté zařízení: co je pod ním, převezme jeho rodič.
  const hidden = (id: string | undefined): boolean => !!id && own.get(id)?.hidden === true && id !== INTERNET;
  const kids = new Map<string, NetNode[]>();
  for (const n of list) {
    if (hidden(n.id)) continue;
    let p = n.parent;
    while (hidden(p)) p = byId.get(p!)?.parent;
    n.parent = p ?? INTERNET;
    kids.set(n.parent, [...(kids.get(n.parent) ?? []), n]);
  }
  for (const d of own.values()) if (hidden(d.id)) byId.delete(d.id);
  return { map, byId, kids, root: INTERNET };
}

/** Všechno pod uzlem (bez něj). */
export function below(tree: NetTree, id: string): NetNode[] {
  const out: NetNode[] = [];
  const walk = (x: string) => {
    for (const k of tree.kids.get(x) ?? []) {
      out.push(k);
      walk(k.id);
    }
  };
  walk(id);
  return out;
}

export interface NetFilter {
  vlans: number[];
  ssids: string[];
}

/** Zařízení vyhovuje filtru (VLAN a Wi-Fi platí současně). */
export function matches(n: NetNode, f: NetFilter): boolean {
  return (!f.vlans.length || (n.vlan !== undefined && f.vlans.includes(n.vlan))) && (!f.ssids.length || (!!n.ssid && f.ssids.includes(n.ssid)));
}

/** Uzly, které zůstanou rozsvícené: vyhovující zařízení a cesta od nich k internetu. Bez filtru undefined. */
export function litNodes(tree: NetTree, f: NetFilter): Set<string> | undefined {
  if (!f.vlans.length && !f.ssids.length) return undefined;
  const out = new Set<string>();
  for (const n of tree.byId.values()) {
    if (n.role !== "client" || !matches(n, f)) continue;
    for (let p: string | undefined = n.id; p && !out.has(p); p = tree.byId.get(p)?.parent) out.add(p);
  }
  return out;
}

/** Strom jen s vybranými uzly (filtr „skrýt ostatní“ a pevný filtr karty). */
export function pruneTree(tree: NetTree, keep: Set<string> | undefined): NetTree {
  if (!keep) return tree;
  const ok = (id: string) => id === tree.root || keep.has(id);
  return {
    ...tree,
    byId: new Map([...tree.byId].filter(([id]) => ok(id))),
    kids: new Map([...tree.kids].filter(([id]) => ok(id)).map(([id, l]) => [id, l.filter((n) => ok(n.id))])),
  };
}

// ---------- stav ----------

const ONLINE = new Set(["home", "on", "online", "connected", "1"]);
const OFFLINE = new Set(["not_home", "off", "offline", "disconnected", "heartbeat_missed", "isolated", "0"]);

export function stateOfNode(hass: HomeAssistant | undefined, n: NetNode): NetState {
  const id = n.statusEntity;
  const st = id ? hass?.states?.[id] : undefined;
  if (st) {
    const s = String(st.state).toLowerCase().replace(/\s+/g, "_");
    if (ONLINE.has(s)) return "online";
    if (OFFLINE.has(s)) return "offline";
    // Router v zóně s vlastním názvem je připojený; „unavailable“ a ostatní neznámé stavy nic neříkají.
    return "unknown";
  }
  return n.state ?? "unknown";
}

export interface NetOutage {
  /** Prvky, u kterých se hlásí výpadek. */
  down: NetNode[];
  /** Zařízení, která jsou kvůli nim bez spojení. */
  cut: Set<string>;
}

/** Výpadek: router, switch, vysílač nebo hlídané zařízení offline, a vše, co je pod ním. */
export function outages(hass: HomeAssistant | undefined, tree: NetTree, devices: NetDeviceConfig[] = []): NetOutage {
  const watch = new Set(devices.filter((d) => d?.watch).map((d) => d.id));
  const down: NetNode[] = [];
  const cut = new Set<string>();
  const walk = (id: string, dead: boolean) => {
    for (const n of tree.kids.get(id) ?? []) {
      const off = (n.role !== "client" || watch.has(n.id)) && stateOfNode(hass, n) === "offline";
      if (off && !dead) down.push(n);
      else if (dead) cut.add(n.id);
      walk(n.id, dead || off);
    }
  };
  walk(tree.root, false);
  // Hlídané zařízení, které zdroj už vůbec neposílá.
  for (const d of devices) if (d?.watch && !d.hidden && !tree.map.nodes.some((n) => n.id === d.id)) down.push({ id: d.id, name: d.name || d.id, role: "client" });
  return { down, cut };
}

// ---------- provoz ----------

export interface NetRate {
  /** Bity za sekundu; undefined = zařízení senzor nemá. */
  down?: number;
  up?: number;
  /** Součet zařízení pod prvkem, ne jeho vlastní měření. */
  sum?: boolean;
}

const UNIT: Record<string, number> = { "bit/s": 1, "kbit/s": 1e3, "mbit/s": 1e6, "gbit/s": 1e9, "b/s": 8, "kb/s": 8e3, "mb/s": 8e6, "gb/s": 8e9, "kib/s": 8192, "mib/s": 8 * 1024 ** 2, "gib/s": 8 * 1024 ** 3 };

/** Kolik bitů za sekundu je jedna jednotka senzoru. */
export const bitUnit = (hass: HomeAssistant | undefined, id: string | undefined): number | undefined => (id ? UNIT[String(hass?.states?.[id]?.attributes?.unit_of_measurement ?? "").toLowerCase()] : undefined);

/** Senzor rychlosti v bitech za sekundu (jednotku smí uživatel v HA změnit). */
export function bitsOf(hass: HomeAssistant | undefined, id: string | undefined): number | undefined {
  const st = id ? hass?.states?.[id] : undefined;
  if (!st || st.state === "" || st.state === null) return undefined;
  const v = Number(st.state);
  const k = bitUnit(hass, id);
  return Number.isFinite(v) && k ? Math.max(0, v * k) : undefined;
}

/** „476 Kbps“, „1.39 Mbps“ – stejné jednotky jako UniFi. */
export function rateText(bits: number, lang?: string): string {
  const [v, u] = bits >= 1e9 ? [bits / 1e9, "Gbps"] : bits >= 1e6 ? [bits / 1e6, "Mbps"] : bits >= 1e3 ? [bits / 1e3, "Kbps"] : [bits, "bps"];
  const digits = u === "bps" || v >= 100 ? 0 : v >= 10 ? 1 : 2;
  try {
    return `${v.toLocaleString(lang, { maximumFractionDigits: digits })} ${u}`;
  } catch {
    return `${v.toFixed(digits)} ${u}`;
  }
}

/** Rychlost každého prvku; router, switch a vysílač bez vlastního senzoru = součet zařízení pod nimi. */
export function netRates(hass: HomeAssistant | undefined, tree: NetTree, swap = false, live = true): Map<string, NetRate> {
  const out = new Map<string, NetRate>();
  const add = (a: number | undefined, b: number | undefined) => (a === undefined ? b : b === undefined ? a : a + b);
  const walk = (id: string): NetRate => {
    const n = tree.byId.get(id);
    let down: number | undefined;
    let up: number | undefined;
    for (const k of tree.kids.get(id) ?? []) {
      const r = walk(k.id);
      down = add(down, r.down);
      up = add(up, r.up);
    }
    // Internet má senzory vybrané přímo, tam se směr neprohazuje. Rychlost ze zdroje platí jen živě, ne v historii.
    const flip = swap && n?.role !== "internet";
    const a = bitsOf(hass, flip ? n?.up : n?.down) ?? (live ? n?.downBits : undefined);
    const b = bitsOf(hass, flip ? n?.down : n?.up) ?? (live ? n?.upBits : undefined);
    const own = a !== undefined || b !== undefined;
    const r: NetRate = own ? { down: a, up: b } : { down, up, sum: down !== undefined || up !== undefined || undefined };
    if (r.down !== undefined || r.up !== undefined) out.set(id, r);
    return r;
  };
  walk(tree.root);
  return out;
}

/** Rychlost animace: krok 0 (pár Kb/s) až 12 (1 Gb/s), každý desetinásobek provozu o dva kroky. */
export const FLOW_STEPS = 12;
/** Bez údaje o provozu má připojené zařízení běžnou klidnou rychlost. */
export const FLOW_DEFAULT = 4;
export const flowStep = (bits: number): number => Math.min(FLOW_STEPS, Math.max(0, Math.round(2 * (Math.log10(Math.max(1, bits)) - 3))));
/** Body mapy za sekundu. */
export const flowSpeed = (step: number): number => 16 * 1.2 ** step;

/** Krok animace pro úsek k prvkům `ids`; undefined = nic neteče. `quiet` = odpojené nebo ztlumené. */
export function flowsOf(tree: NetTree, rates: Map<string, NetRate>, quiet: (n: NetNode) => boolean): (ids: string[]) => number | undefined {
  const seen = new Map<string, { bits: number; blind: boolean }>();
  const of = (id: string): { bits: number; blind: boolean } => {
    const old = seen.get(id);
    if (old) return old;
    const n = tree.byId.get(id);
    const r = rates.get(id);
    const kids = tree.kids.get(id) ?? [];
    let v = { bits: 0, blind: false };
    if (n && !quiet(n)) {
      if (r && !r.sum) v.bits = (r.down ?? 0) + (r.up ?? 0);
      else if (!kids.length) v.blind = true;
      else for (const k of kids) v = { bits: v.bits + of(k.id).bits, blind: v.blind || of(k.id).blind };
    }
    seen.set(id, v);
    return v;
  };
  return (ids) => {
    const l = ids.map(of);
    const bits = l.reduce((s, x) => s + x.bits, 0);
    const blind = l.some((x) => x.blind);
    return bits > 0 ? Math.max(flowStep(bits), blind ? FLOW_DEFAULT : 0) : blind ? FLOW_DEFAULT : undefined;
  };
}

// ---------- štítky ----------

export const NET_LABELS = ["ssid", "signal", "channel", "wifi", "wired", "stp"] as const;
export type NetLabel = (typeof NET_LABELS)[number];

const WIFI_GEN: Record<string, string> = { be: "7", ax: "6", "6e": "6E", ac: "5", na: "4", ng: "4", n: "4" };

/** Generace Wi-Fi podle atributu `radio_proto` entity zařízení (integrace UniFi Network). */
export function wifiGen(hass: HomeAssistant | undefined, n: NetNode): string | undefined {
  if (!n.wireless) return undefined;
  const own = WIFI_GEN[String(n.proto ?? "").toLowerCase()];
  if (own) return own === "6" && bandFor(n) === "6" ? "6E" : own;
  for (const id of [n.statusEntity, n.entity]) {
    const g = id ? WIFI_GEN[String(hass?.states?.[id]?.attributes?.radio_proto ?? "").toLowerCase()] : undefined;
    if (g) return g === "6" && bandFor(n) === "6" ? "6E" : g;
  }
  return undefined;
}

/** Kanály vysílače = kanály zařízení, která jsou na něj připojená. */
export function channelsOf(tree: NetTree, n: NetNode): number[] {
  if (n.role !== "ap") return n.wireless && n.channel ? [n.channel] : [];
  return [...new Set((n.wifis?.length ? n.wifis : (tree.kids.get(n.id) ?? []).filter((k) => k.wireless)).map((k) => k.channel).filter((c): c is number => !!c))].sort((a, b) => a - b);
}

/** Teče spojem k prvku něco? */
export const flows = (r: NetRate | undefined): boolean => (r?.down ?? 0) + (r?.up ?? 0) > 0;

// ---------- hledání, nejvytíženější ----------

const plain = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Zařízení podle názvu, adresy, sítě nebo modelu; bez ohledu na diakritiku, začátek názvu první. */
export function searchNodes(tree: NetTree, text: string, max = 8): NetNode[] {
  const q = plain(text.trim());
  if (!q) return [];
  const rank = (n: NetNode): number => {
    const name = plain(n.name);
    if (name.startsWith(q)) return 0;
    if (name.split(/\s+/).some((w) => w.startsWith(q))) return 1;
    if (name.includes(q)) return 2;
    return [n.ip, n.id, n.ssid, n.model].some((x) => x && plain(x).includes(q)) ? 3 : 9;
  };
  return [...tree.byId.values()]
    .map((n) => ({ n, r: rank(n) }))
    .filter((x) => x.r < 9)
    .sort((a, b) => a.r - b.r || a.n.name.localeCompare(b.n.name))
    .slice(0, max)
    .map((x) => x.n);
}

/** Zařízení, která teď nejvíc stahují a odesílají. */
export function topNodes(tree: NetTree, rates: Map<string, NetRate>, max: number): { n: NetNode; bits: number }[] {
  return [...tree.byId.values()]
    .filter((n) => n.role === "client")
    .map((n) => ({ n, bits: (rates.get(n.id)?.down ?? 0) + (rates.get(n.id)?.up ?? 0) }))
    .filter((x) => x.bits > 0)
    .sort((a, b) => b.bits - a.bits)
    .slice(0, max);
}

/** Klienti vysílače po sítích; síť bez klientů jen když ji zdroj u vysílače hlásí. */
export function wifisOf(tree: NetTree, ap: NetNode): { ssid: string; wifi: NetWifi[]; clients: NetNode[] }[] {
  const out = new Map<string, { ssid: string; wifi: NetWifi[]; clients: NetNode[] }>();
  const get = (ssid: string) => out.get(ssid) ?? (out.set(ssid, { ssid, wifi: [], clients: [] }), out.get(ssid)!);
  for (const w of ap.wifis ?? []) get(w.ssid).wifi.push(w);
  for (const k of tree.kids.get(ap.id) ?? []) if (k.wireless) get(k.ssid ?? "").clients.push(k);
  for (const x of out.values()) x.clients.sort((a, b) => a.name.localeCompare(b.name));
  return [...out.values()].sort((a, b) => b.clients.length - a.clients.length || a.ssid.localeCompare(b.ssid));
}
