// Sdílený díl: schéma topné soustavy (karta Topení, 25. 11. 2026, návrh
// https://claude.ai/artifact/6kFbNHzRbeg7UFkmFgk9oS). Čistá logika bez vykreslování:
// části a jejich uzly (vstupy a výstupy), obvyklé propojení podle druhů částí, ruční propojení uzlů,
// trasování potrubí po mřížce (A* s haldou: obchází části, stejný druh potrubí se slévá, jiný se
// nekříží zbytečně), rozložení úseků (společný úsek se kreslí jen jednou) a rozestoupení překryvů.
// Nový díl: žádný stávající díl neuměl potrubí ani schéma; poslouží i kartám Energie, FVE a Bazén.

/** Druh části schématu. */
/** label = Štítek (připomínka 159): hodnota entity kdekoli ve schématu, bez potrubí. */
/** Energie (karta Energie, 27. 11. 2026): pv = FVE / string, inverter = střídač, grid = síť, battery = baterie,
 *  home = dům (spotřeba), load = spotřebič (auto, bazén, tepelné čerpadlo…). Spojení jednou čarou (druh „e“). */
export type PartType = "source" | "booster" | "valve" | "dhw" | "buffer" | "house" | "circulation" | "label" | "pv" | "inverter" | "grid" | "battery" | "home" | "load" | "pool" | "pump" | "filter" | "hrv" | "room_in" | "room_out" | "outside";
/** Druhy částí energie. */
export const ENERGY_PARTS: PartType[] = ["pv", "inverter", "grid", "battery", "home", "load"];
/** Druhy částí bazénu (návrh 36): bazén, filtrační čerpadlo, filtr; ohřev je tepelné čerpadlo (source). */
export const POOL_PARTS: PartType[] = ["pool", "pump", "filter"];
/** Druhy částí rekuperace (9. 12. 2026): jednotka, místnost s přívodem, místnost s odtahem, venku. */
export const VENT_PARTS: PartType[] = ["hrv", "room_in", "room_out", "outside"];
/** Strana dlaždice, na které je uzel. */
export type Side = "l" | "r" | "t" | "b";
/** Druh potrubí: přívod, zpátečka, teplá voda, cirkulace; e = elektřina (jedna čára, směr podle znaménka). */
export type PipeKind = "s" | "r" | "w" | "c" | "e" | "ao" | "as" | "ae" | "ax";
/** Vzduchovody rekuperace: ao = sání venku, as = přívod do místností, ae = odtah z místností, ax = výfuk ven. */
export const AIR_KINDS: PipeKind[] = ["ao", "as", "ae", "ax"];

export interface NodeConfig {
  id: string;
  side: Side;
  /** Poloha na straně 0–1. */
  pos: number;
  kind?: PipeKind;
  name?: string;
  /** Barva uzlu v editoru (připomínka 90); bez ní podle pořadí na dlaždici. */
  color?: string;
  /** „auto“ = propojí Vi, „none“ = nepropojeno, jinak „část.uzel“. */
  to?: string;
}

export interface PartGeometry {
  id: string;
  type: PartType;
  x: number;
  y: number;
  w: number;
  h: number;
  nodes: NodeConfig[];
  /** Energie (#289): dlaždice zmenšená podle obsahu stojí vystředěná – posun shora proti uložené poloze. */
  dy?: number;
  /** Totéž do šířky (#289): zmenšená dlaždice stojí vystředěná i vodorovně. */
  dx?: number;
  /** O kolik je dlaždice dole prodloužená (mezera nad hodnotou, koment O162), záporně zkrácená (O201); uzly na bocích to neposune. */
  grow?: number;
}

export interface Link {
  a: [string, string];
  b: [string, string];
  kind: PipeKind;
  /** Klíč běhu: kdy potrubím teče (vyhodnotí karta). */
  when: FlowWhen;
}

/** Kdy potrubím teče: podle běhu části / zdroje (vyhodnotí karta podle entit). */
export type FlowWhen =
  | { type: "part"; part: string }
  | { type: "source"; source: string }
  | { type: "consumer_source"; part: string; source: string }
  | { type: "consumer_booster"; part: string; booster: string }
  | { type: "any_flow" }
  /** Energie: teče podle výkonu části (směr podle znaménka, rychlost podle velikosti). */
  | { type: "power"; part: string }
  | { type: "never" };

export const GRID = 10;
/** Krok pilulek a tlačítek ve schématu (koment O370): nevedou z nich trasy, stačí jemnější mřížka. */
export const FREE_GRID = 5;
// Koment 542: co nejmenší odstup dlaždic (dřív 20), mezi nimi ještě projde potrubí.
export const GAP = 10;

/** Šířka dlaždice podle druhu. */
export const PART_WIDTH: Record<PartType, number> = { source: 170, booster: 140, valve: 150, dhw: 110, buffer: 110, house: 160, circulation: 230, label: 120, pv: 150, inverter: 140, grid: 130, battery: 120, home: 150, load: 110, pool: 170, pump: 130, filter: 120, hrv: 170, room_in: 130, room_out: 130, outside: 130 };
/** Malé (nízké) dlaždice: ikona vlevo, texty vedle. */
export const SMALL_PARTS: PartType[] = ["valve", "circulation"];

/** Výchozí uzly druhu části. */
export function defaultNodes(type: PartType): NodeConfig[] {
  const n = (id: string, side: Side, pos: number, kind: PipeKind): NodeConfig => ({ id, side, pos, kind, to: "auto" });
  switch (type) {
    case "source":
      return [n("out", "r", 0.3, "s"), n("ret", "b", 0.75, "r")];
    case "booster":
      return [n("in", "l", 0.55, "s"), n("out", "r", 0.55, "s"), n("ret", "b", 0.5, "r")];
    case "valve":
      return [n("in", "l", 0.6, "s"), n("a", "t", 0.3, "s"), n("b", "r", 0.6, "s")];
    case "dhw":
      return [n("cin", "b", 0.25, "s"), n("cout", "b", 0.75, "r"), n("hw", "t", 0.3, "w"), n("cir", "t", 0.75, "c")];
    case "buffer":
      return [n("cin", "b", 0.25, "s"), n("cout", "b", 0.75, "r")];
    case "house":
      return [n("in", "b", 0.2, "s"), n("out", "b", 0.45, "r"), n("hw", "t", 0.3, "w"), n("cir", "t", 0.75, "c")];
    case "circulation":
      return [n("in", "l", 0.5, "c"), n("out", "r", 0.5, "c")];
    case "pv":
      return [n("out", "r", 0.5, "e")];
    case "inverter":
      return [n("in", "l", 0.5, "e"), n("grid", "t", 0.5, "e"), n("bat", "b", 0.3, "e"), n("load", "b", 0.7, "e"), n("out", "r", 0.5, "e")];
    case "grid":
      return [n("out", "b", 0.5, "e")];
    case "battery":
    case "load":
      return [n("in", "t", 0.5, "e")];
    case "home":
      return [n("in", "l", 0.5, "e")];
    // Bazén: voda z bazénu (skimmer) dolem k čerpadlu, ohřátá voda zpět tryskou zleva.
    case "pool":
      return [n("in", "l", 0.4, "s"), n("out", "b", 0.6, "r")];
    case "pump":
      return [n("in", "b", 0.5, "r"), n("out", "r", 0.5, "r")];
    case "filter":
      return [n("in", "l", 0.5, "r"), n("out", "r", 0.5, "r")];
    // Rekuperace: vlevo odtah z domu a přívod do domu, vpravo sání a výfuk.
    case "hrv":
      return [n("eta", "l", 0.3, "ae"), n("sup", "l", 0.7, "as"), n("oda", "r", 0.3, "ao"), n("exh", "r", 0.7, "ax")];
    case "room_in":
      return [n("in", "r", 0.5, "as")];
    case "room_out":
      return [n("out", "r", 0.5, "ae")];
    case "outside":
      return [n("oda", "l", 0.3, "ao"), n("exh", "l", 0.7, "ax")];
    default:
      return [];
  }
}

/** Uzly části: výchozí doplněné vlastními úpravami (poloha, druh, propojení) a vlastními uzly. */
export function partNodes(type: PartType, own: NodeConfig[] | undefined): NodeConfig[] {
  const base = defaultNodes(type);
  if (!Array.isArray(own) || !own.length) return base;
  const byId = new Map(own.filter((n) => n && typeof n.id === "string").map((n) => [n.id, n]));
  const out = base.map((n) => (byId.has(n.id) ? { ...n, ...byId.get(n.id)! } : n)).filter((n) => !(byId.get(n.id) as { removed?: boolean } | undefined)?.removed);
  for (const n of own) if (n && typeof n.id === "string" && !base.some((b) => b.id === n.id) && !(n as { removed?: boolean }).removed) out.push({ to: "none", kind: "s", ...n });
  return out;
}

const onStep = (f: number) => Math.abs(f * 20 - Math.round(f * 20)) < 1e-6;

type Box = { x: number; y: number; w: number; h: number; grow?: number };

/** Délka boku, ke které se vztahuje poloha uzlu vlevo a vpravo. */
export const sideLen = (g: { h: number; grow?: number }): number => g.h - (g.grow ?? 0);

/**
 * Přichytávání dlaždice při tažení (koment O17): horní, dolní nebo střední hrana (a stejně tak levá, pravá
 * a střed) se srovná s jinou dlaždicí do `tol` px, jinak platí mřížka. `h` a `v` = vodicí čáry.
 */
export function alignBox(box: Box, others: Box[], tol: number, off: { x: number; y: number } = { x: 0, y: 0 }): { x: number; y: number; h?: number; v?: number } {
  const axis = (p: number, len: number, list: [number, number][], o: number): [number, number | undefined] => {
    let best: [number, number] | undefined;
    for (const [q, ql] of list)
      for (const [to, line] of [[q, q], [q + ql - len, q + ql], [q + (ql - len) / 2, q + ql / 2]])
        if (Math.abs(to - p) <= tol && (!best || Math.abs(to - p) < Math.abs(best[0] - p))) best = [to, line];
    return best ? [Math.round(best[0]), best[1]] : [Math.round((p - o) / GRID) * GRID + o, undefined];
  };
  const [x, v] = axis(box.x, box.w, others.map((q) => [q.x, q.w]), off.x);
  const [y, h] = axis(box.y, box.h, others.map((q) => [q.y, q.h]), off.y);
  return { x, y, ...(h === undefined ? {} : { h }), ...(v === undefined ? {} : { v }) };
}

/**
 * Přichytávání uzlu (koment O18): na boku dlaždice do výšky jiného uzlu, nahoře a dole do jeho sloupce.
 * `q` = bod ukazatele, `at` = místo po 5 %; bez blízkého uzlu zůstane `at`.
 */
export function alignNode<T extends { side: Side; pos: number; x: number; y: number }>(g: Box, at: T, q: { x: number; y: number }, nodes: { x: number; y: number }[], tol: number): T & { h?: number; v?: number } {
  const vert = at.side === "l" || at.side === "r";
  const [o, len, p] = vert ? [g.y, sideLen(g), q.y] : [g.x, g.w, q.x];
  const to = nodes
    .map((n) => (vert ? n.y : n.x))
    .filter((v) => Math.abs(v - p) <= tol && v >= o + len * 0.05 && v <= o + len * 0.95)
    .sort((a, b) => Math.abs(a - p) - Math.abs(b - p))[0];
  if (to === undefined) return at;
  let pos = Math.round(((to - o) / len) * 1e4) / 1e4;
  // Násobek 5 % by se srovnal na mřížku dlaždice: o vlásek vedle, aby platil přesně.
  if (onStep(pos)) pos += 0.0002;
  return { ...at, pos, ...(vert ? { y: to, h: to } : { x: to, v: to }) };
}

/** Bod uzlu na obvodu dlaždice (na mřížce) a směr ven. */
export function nodePoint(p: PartGeometry, nodeId: string): { x: number; y: number; d: [number, number] } | undefined {
  const n = p.nodes.find((q) => q.id === nodeId);
  if (!n) return undefined;
  const f = Math.min(0.95, Math.max(0.05, Number(n.pos) || 0.5));
  // Poloha po 5 % drží mřížku; jiná poloha je přichycená k uzlu jiné dlaždice (koment O18) a platí přesně.
  const exact = !onStep(f);
  const along = (o: number, len: number) => (exact ? Math.round(o + len * f) : o + Math.round((len * f) / GRID) * GRID);
  const x = n.side === "l" ? p.x : n.side === "r" ? p.x + p.w : along(p.x, p.w);
  const side = along(p.y, sideLen(p));
  // Dlaždice zkrácená dole (koment O201): uzel na boku nikdy pod jejím okrajem.
  const y = n.side === "t" ? p.y : n.side === "b" ? p.y + p.h : (p.grow ?? 0) < 0 ? Math.min(side, p.y + p.h - 4) : side;
  const d: [number, number] = n.side === "l" ? [-1, 0] : n.side === "r" ? [1, 0] : n.side === "t" ? [0, -1] : [0, 1];
  return { x, y, d };
}

/**
 * Obvyklé propojení podle druhů částí (Vi ho navrhne samo): zdroje → elektrokotel (v sérii) →
 * ventil (větev A do TUV, B do akumulace) → TUV a akumulace, akumulace → dům, zpátečky do zdrojů
 * (když běží jen elektrokotel, do elektrokotle), cirkulace TUV → čerpadlo → dům.
 */
export function autoLinks(parts: { id: string; type: PartType }[]): Link[] {
  const of = (t: PartType) => parts.filter((p) => p.type === t).map((p) => p.id);
  if (parts.some((p) => ENERGY_PARTS.includes(p.type))) return energyLinks(of);
  if (parts.some((p) => POOL_PARTS.includes(p.type))) return poolLinks(of);
  if (parts.some((p) => VENT_PARTS.includes(p.type))) return ventLinks(of);
  const sources = of("source");
  const booster = of("booster")[0];
  const valve = of("valve")[0];
  const dhw = of("dhw");
  const buffers = of("buffer");
  const houses = of("house");
  const circ = of("circulation")[0];
  const L: Link[] = [];
  if (booster) for (const s of sources) L.push({ a: [s, "out"], b: [booster, "in"], kind: "s", when: { type: "source", source: s } });
  const feed: [string, string][] = booster ? [[booster, "out"]] : sources.map((s) => [s, "out"] as [string, string]);
  let toDhw = feed;
  let toBuf = feed;
  if (valve) {
    for (const f of feed) L.push({ a: f, b: [valve, "in"], kind: "s", when: { type: "any_flow" } });
    toDhw = [[valve, "a"]];
    toBuf = [[valve, "b"]];
  }
  for (const d of dhw) for (const f of toDhw) L.push({ a: f, b: [d, "cin"], kind: "s", when: { type: "part", part: d } });
  for (const b of buffers) for (const f of toBuf) L.push({ a: f, b: [b, "cin"], kind: "s", when: { type: "part", part: b } });
  houses.forEach((h, i) => {
    const from: [string, string] | undefined = buffers.length ? [buffers[Math.min(i, buffers.length - 1)], "cout"] : feed[0];
    if (from) L.push({ a: from, b: [h, "in"], kind: "s", when: { type: "part", part: h } });
  });
  const returns = (to: [string, string], when: (consumer: string) => FlowWhen) => {
    for (const d of dhw) L.push({ a: [d, "cout"], b: to, kind: "r", when: when(d) });
    for (const h of houses) L.push({ a: [h, "out"], b: to, kind: "r", when: when(h) });
    if (!houses.length) for (const b of buffers) L.push({ a: [b, "cout"], b: to, kind: "r", when: when(b) });
  };
  for (const s of sources) returns([s, "ret"], (c) => ({ type: "consumer_source", part: c, source: s }));
  if (booster) returns([booster, "ret"], (c) => ({ type: "consumer_booster", part: c, booster }));
  // Jen potrubí přes čerpadlo cirkulace (26. 11. 2026): teplou vodu TUV → dům si uživatel
  // propojí sám přes uzly, když ji chce vidět.
  if (dhw[0] && houses[0] && circ) {
    L.push({ a: [dhw[0], "cir"], b: [circ, "in"], kind: "c", when: { type: "part", part: circ } });
    L.push({ a: [circ, "out"], b: [houses[0], "cir"], kind: "c", when: { type: "part", part: circ } });
  }
  return L;
}

/**
 * Energie: hvězda ze střídače – FVE → střídač, síť → střídač, střídač → baterie, dům a spotřebiče.
 * Kladný výkon části teče ve směru spojení (výroba, odběr ze sítě, nabíjení, spotřeba), záporný zpět.
 * Bez střídače vede vše do domu.
 */
function energyLinks(of: (t: PartType) => string[]): Link[] {
  const inv = of("inverter")[0];
  const home = of("home")[0];
  const hub: [string, string] | undefined = inv ? [inv, "out"] : home ? [home, "in"] : undefined;
  const L: Link[] = [];
  const e = (a: [string, string], b: [string, string], part: string): Link => ({ a, b, kind: "e", when: { type: "power", part } });
  for (const p of of("pv")) if (inv || home) L.push(e([p, "out"], inv ? [inv, "in"] : [home!, "in"], p));
  for (const g of of("grid")) if (inv || home) L.push(e([g, "out"], inv ? [inv, "grid"] : [home!, "in"], g));
  for (const b of of("battery")) if (inv) L.push(e([inv, "bat"], [b, "in"], b));
  if (inv && home) L.push(e([inv, "out"], [home, "in"], home));
  for (const l of of("load")) if (hub) L.push(e(inv ? [inv, "load"] : hub, [l, "in"], l));
  return L;
}

/**
 * Bazén (návrh 36): okruh bazén → čerpadlo → filtr → ohřev (tepelné čerpadlo) → bazén. Voda teče, když běží
 * čerpadlo; ohřátá větev, když topí ohřev. Chybějící část se přeskočí.
 */
function poolLinks(of: (t: PartType) => string[]): Link[] {
  const pool = of("pool")[0];
  const pump = of("pump")[0];
  const filter = of("filter")[0];
  const heater = of("source")[0];
  const L: Link[] = [];
  const run = pump ? ({ type: "part", part: pump } as FlowWhen) : ({ type: "any_flow" } as FlowWhen);
  const chain: [string, string, string][] = [];
  if (pool) chain.push([pool, "out", ""]);
  if (pump) chain.push([pump, "in", "out"]);
  if (filter) chain.push([filter, "in", "out"]);
  if (heater) chain.push([heater, "ret", "out"]);
  if (pool) chain.push([pool, "in", ""]);
  for (let i = 0; i + 1 < chain.length; i++) {
    const a = chain[i];
    const b = chain[i + 1];
    const from: [string, string] = [a[0], a[2] || a[1]];
    const toHeated = a[0] === heater;
    L.push({ a: from, b: [b[0], b[1]], kind: toHeated ? "s" : "r", when: toHeated && heater ? { type: "part", part: heater } : run });
  }
  return L;
}

/**
 * Rekuperace: venku → jednotka (sání), jednotka → venku (výfuk), jednotka → místnosti s přívodem, místnosti
 * s odtahem → jednotka. Stejný druh vzduchovodu se slévá do jedné páteře. Teče, když jednotka větrá.
 */
function ventLinks(of: (t: PartType) => string[]): Link[] {
  const hrv = of("hrv")[0];
  const out = of("outside")[0];
  if (!hrv) return [];
  const when: FlowWhen = { type: "part", part: hrv };
  const L: Link[] = [];
  if (out) {
    L.push({ a: [out, "oda"], b: [hrv, "oda"], kind: "ao", when });
    L.push({ a: [hrv, "exh"], b: [out, "exh"], kind: "ax", when });
  }
  for (const r of of("room_in")) L.push({ a: [hrv, "sup"], b: [r, "in"], kind: "as", when });
  for (const r of of("room_out")) L.push({ a: [r, "out"], b: [hrv, "eta"], kind: "ae", when });
  return L;
}

/**
 * Kdy teče ručně spojené potrubí (koment O16): podle toho, komu teplo veze – zpátečka z TUV do čerpadla, když
 * se ohřívá TUV, ne pokaždé, když čerpadlo běží. Zdroj → elektrokotel a ventil podle zdroje, jinak podle cíle.
 */
export function linkWhen(a: string, b: string, typeOf: (id: string) => PartType | undefined): FlowWhen {
  for (const t of ["circulation", "house", "dhw", "buffer"] as PartType[]) for (const id of [b, a]) if (typeOf(id) === t) return { type: "part", part: id };
  const feed = (id: string) => ["source", "booster", "valve"].includes(typeOf(id) ?? "");
  if (feed(a) && feed(b)) for (const t of ["booster", "source"] as PartType[]) for (const id of [a, b]) if (typeOf(id) === t) return { type: "source", source: id };
  return { type: "part", part: b };
}

/**
 * Ke kterému konci potrubí se napojí nové potrubí (koment O35): od spotřebiče (TUV, dům, akumulace) ke zdroji,
 * od zdroje ke spotřebiči. Když to druhy dlaždic neurčí, po směru toku; nikdy zpátky do stejné dlaždice.
 */
export function joinEnd(from: string, l: { a: [string, string]; b: [string, string] }, reverse: boolean, typeOf: (id: string) => PartType | undefined): "a" | "b" {
  if (l.a[0] === from) return "b";
  if (l.b[0] === from) return "a";
  const feed = (id: string) => ["source", "booster", "valve"].includes(typeOf(id) ?? "");
  const [a, b] = [feed(l.a[0]), feed(l.b[0])];
  if (a !== b) return a !== feed(from) ? "a" : "b";
  return reverse ? "a" : "b";
}

/** Propojení schématu: automatika bez uzlů s vlastním nastavením + ruční propojení uzlů. */
export function schemaLinks(parts: PartGeometry[], extra: { a: string; b: string }[] = []): Link[] {
  const node = (id: string, k: string) => parts.find((p) => p.id === id)?.nodes.find((n) => n.id === k);
  const fixed = (e: [string, string]) => { const n = node(...e); return !n || (n.to ?? "auto") !== "auto"; };
  // Energie: odebraný uzel „out“ střídače – dům se napojí na uzel spotřebičů (společná čára, pak odbočka; 30. 11.).
  const auto = autoLinks(parts).map((l) => (l.kind === "e" && l.a[1] === "out" && !node(...l.a) && node(l.a[0], "load") ? { ...l, a: [l.a[0], "load"] as [string, string] } : l));
  const out = auto.filter((l) => !fixed(l.a) && !fixed(l.b));
  // Ruční spojení dvou uzlů (Spojit s uzlem, 30. 11.): automatické toky zůstanou.
  const split = (r: string): [string, string] => [r.slice(0, r.lastIndexOf(".")), r.slice(r.lastIndexOf(".") + 1)];
  for (const x of extra) {
    if (typeof x?.a !== "string" || typeof x?.b !== "string") continue;
    const a = split(x.a);
    const b = split(x.b);
    const na = node(...a);
    if (!na || !node(...b) || out.some((l) => linkId(l) === `${x.a}>${x.b}`)) continue;
    const kind = na.kind ?? "s";
    const typeOf = (id: string) => parts.find((p) => p.id === id)?.type;
    const powerPart = typeOf(b[0]) === "inverter" ? a[0] : b[0];
    out.push({ a, b, kind, when: kind === "e" ? { type: "power", part: powerPart } : linkWhen(a[0], b[0], typeOf) });
  }
  const seen = new Set<string>();
  for (const p of parts)
    for (const n of p.nodes) {
      const to = n.to ?? "auto";
      if (to === "auto" || to === "none") continue;
      const dot = to.lastIndexOf(".");
      const bid = to.slice(0, dot);
      const bk = to.slice(dot + 1);
      if (!node(bid, bk)) continue;
      const key = [`${p.id}.${n.id}`, to].sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ a: [p.id, n.id], b: [bid, bk], kind: n.kind ?? "s", when: linkWhen(p.id, bid, (id) => parts.find((q) => q.id === id)?.type) });
    }
  return out;
}

export const linkId = (l: Pick<Link, "a" | "b">): string => `${l.a.join(".")}>${l.b.join(".")}`;

/** Binární halda pro A*. */
class Heap {
  private h: number[][] = [];
  get size(): number {
    return this.h.length;
  }
  push(n: number[]): void {
    const h = this.h;
    h.push(n);
    let i = h.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (h[p][0] <= h[i][0]) break;
      [h[p], h[i]] = [h[i], h[p]];
      i = p;
    }
  }
  pop(): number[] {
    const h = this.h;
    const top = h[0];
    const last = h.pop()!;
    if (h.length) {
      h[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < h.length && h[l][0] < h[m][0]) m = l;
        if (r < h.length && h[r][0] < h[m][0]) m = r;
        if (m === i) break;
        [h[m], h[i]] = [h[i], h[m]];
        i = m;
      }
    }
    return top;
  }
}

/**
 * Trasovač potrubí na mřížce 10 px. Dlaždice jsou měkká překážka (obejít je vždy levnější, projít jen
 * když jiná cesta není), po položeném potrubí stejného druhu je cesta skoro zadarmo (slévá se),
 * těsně vedle něj draží (žádné souběžné čáry), jiný druh se nekříží zbytečně, zatáčky stojí víc.
 */
export function createRouter(width: number, height: number, parts: PartGeometry[]) {
  const cols = Math.ceil(width / GRID) + 1;
  const rows = Math.ceil(height / GRID) + 1;
  const block = new Uint8Array(cols * rows);
  for (const p of parts)
    for (let i = Math.floor(p.x / GRID); i <= Math.ceil((p.x + p.w) / GRID); i++)
      for (let j = Math.floor(p.y / GRID); j <= Math.ceil((p.y + p.h) / GRID); j++) if (i >= 0 && j >= 0 && i < cols && j < rows) block[j * cols + i] = 1;
  const used: Record<string, Set<number>> = {};
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const clamp = (v: number, n: number) => Math.min(n - 1, Math.max(0, v));
  return function route(a: { x: number; y: number }, b: { x: number; y: number }, kind: string): [number, number][] {
    const u = used[kind] ?? (used[kind] = new Set());
    const sx = clamp(Math.round(a.x / GRID), cols), sy = clamp(Math.round(a.y / GRID), rows);
    const ex = clamp(Math.round(b.x / GRID), cols), ey = clamp(Math.round(b.y / GRID), rows);
    const key = (x: number, y: number, d: number) => (y * cols + x) * 5 + d;
    const best = new Map<number, number>();
    const prev = new Map<number, number>();
    const open = new Heap();
    open.push([0, sx, sy, 4, 0]);
    best.set(key(sx, sy, 4), 0);
    let end: number | undefined;
    // Pojistka: hledání trasy má strop kroků; když ho překročí, potrubí se nakreslí rovně s rohem.
    let budget = 60000;
    while (open.size && budget-- > 0) {
      const [, x, y, d, g] = open.pop();
      if (g > (best.get(key(x, y, d)) ?? Infinity)) continue;
      if (x === ex && y === ey) {
        end = key(x, y, d);
        break;
      }
      for (let nd = 0; nd < 4; nd++) {
        const nx = x + D[nd][0];
        const ny = y + D[nd][1];
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const c = ny * cols + nx;
        const isEnd = nx === ex && ny === ey;
        let other = false;
        for (const k in used) if (k !== kind && used[k].has(c)) { other = true; break; }
        const along = u.has(c);
        const beside = !along && D.some(([ax, ay]) => { const xx = nx + ax, yy = ny + ay; return xx >= 0 && yy >= 0 && xx < cols && yy < rows && u.has(yy * cols + xx); });
        const ng = g + (block[c] && !isEnd ? 400 : along ? 0.1 : other ? 6 : beside ? 3 : 1) + (d !== 4 && d !== nd ? 4 : 0);
        const k2 = key(nx, ny, nd);
        if (ng < (best.get(k2) ?? Infinity)) {
          best.set(k2, ng);
          prev.set(k2, key(x, y, d));
          open.push([ng + 0.1 * (Math.abs(nx - ex) + Math.abs(ny - ey)), nx, ny, nd, ng]);
        }
      }
    }
    const pts: [number, number][] = [];
    let k = end;
    while (k !== undefined) {
      const c = Math.floor(k / 5);
      pts.unshift([(c % cols) * GRID, Math.floor(c / cols) * GRID]);
      u.add(c);
      k = prev.get(k);
    }
    return pts.length ? pts : [[a.x, a.y], [b.x, b.y]];
  };
}

/** Vloží roh, kdyby dva sousední body nebyly v řadě (potrubí je vždy jen vodorovné a svislé). */
export function ortho(pts: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (const q of pts) {
    const l = out[out.length - 1];
    if (l && l[0] !== q[0] && l[1] !== q[1]) out.push([q[0], l[1]]);
    out.push(q);
  }
  return out;
}

/** Odebere body uprostřed rovných úseků. */
export function simplify(pts: [number, number][]): [number, number][] {
  return pts.filter((p, i) => i === 0 || i === pts.length - 1 || !((pts[i - 1][0] === p[0] && p[0] === pts[i + 1][0]) || (pts[i - 1][1] === p[1] && p[1] === pts[i + 1][1])));
}

/**
 * Body trasy pro úpravy po úsecích: [uzel, konec nátrubku, …ohyby…, konec nátrubku, uzel] přesně po nakreslené
 * čáře (koment O28: uložené body mohou ležet vedle ní). Dvojité body z `path` (rozdělený úsek) zůstanou.
 */
export function editPoints(P: [number, number][], path?: [number, number][], stub = 14): [number, number][] {
  const arr = P.map((q) => [q[0], q[1]] as [number, number]);
  const len = (a: [number, number], b: [number, number]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  const at = (a: [number, number], b: [number, number], d: number): [number, number] => [a[0] + Math.sign(b[0] - a[0]) * d, a[1] + Math.sign(b[1] - a[1]) * d];
  if (arr.length === 2) {
    const d = Math.min(stub, Math.floor(len(arr[0], arr[1]) / 3));
    arr.splice(1, 0, at(arr[0], arr[1], d), at(arr[1], arr[0], d));
  } else {
    if (len(arr[0], arr[1]) > stub) arr.splice(1, 0, at(arr[0], arr[1], stub));
    const n = arr.length;
    if (len(arr[n - 1], arr[n - 2]) > stub || n < 4) arr.splice(n - 1, 0, at(arr[n - 1], arr[n - 2], Math.min(stub, Math.floor(len(arr[n - 1], arr[n - 2]) / 2))));
  }
  for (let i = 1; Array.isArray(path) && i < path.length; i++) {
    const q = path[i];
    if (!Array.isArray(q) || !Array.isArray(path[i - 1]) || q[0] !== path[i - 1][0] || q[1] !== path[i - 1][1]) continue;
    const k = arr.findIndex((a, j) => j > 0 && j < arr.length - 2 && len(a, q) + len(q, arr[j + 1]) === len(a, arr[j + 1]) && (a[0] === arr[j + 1][0] || a[1] === arr[j + 1][1]));
    if (k > 0) arr.splice(k + 1, 0, ...(len(arr[k], q) && len(arr[k + 1], q) ? [[q[0], q[1]] as [number, number]] : []), [q[0], q[1]]);
  }
  return arr;
}

export const pathD = (pts: [number, number][]): string => "M" + pts.map((q) => q.join(" ")).join(" L");

/**
 * Rozloží trasu na úseky mřížky a vrátí jen souvislé kusy, které v dané vrstvě ještě nikdo nenakreslil
 * (společný úsek se kreslí a animuje jen jednou, čárky dvou potrubí se tak neslijí do plné čáry).
 */
/** Kousky lomené čáry dělené na čarách mřížky (stejné kousky pro různě dlouhá potrubí), s klíčem úseku. */
export function pieceList(P: [number, number][]): { a: [number, number]; b: [number, number]; key: string }[] {
  const out: { a: [number, number]; b: [number, number]; key: string }[] = [];
  for (let i = 1; i < P.length; i++) {
    const [x1, y1] = P[i - 1];
    const [x2, y2] = P[i];
    // Dělení přesně na čarách mřížky (ne na stejné díly): dvě různě dlouhá potrubí pak mají
    // ve společném úseku stejné kousky a čárky se neslijí do plné čáry (26. 11. 2026).
    const cuts = [0, 1];
    const len = Math.abs(x2 - x1) + Math.abs(y2 - y1);
    if (len > 0) {
      const horiz = y1 === y2;
      const s = horiz ? x1 : y1, e = horiz ? x2 : y2;
      for (let g = Math.ceil(Math.min(s, e) / GRID) * GRID; g < Math.max(s, e); g += GRID) {
        const t = (g - s) / (e - s);
        if (t > 0 && t < 1) cuts.push(t);
      }
      cuts.sort((p, q) => p - q);
    }
    for (let j = 0; j < cuts.length - 1; j++) {
      const ax = x1 + (x2 - x1) * cuts[j], ay = y1 + (y2 - y1) * cuts[j];
      const bx = x1 + (x2 - x1) * cuts[j + 1], by = y1 + (y2 - y1) * cuts[j + 1];
      const ka = `${Math.round(ax)},${Math.round(ay)}`, kb = `${Math.round(bx)},${Math.round(by)}`;
      out.push({ a: [ax, ay], b: [bx, by], key: ka < kb ? `${ka}|${kb}` : `${kb}|${ka}` });
    }
  }
  return out;
}

/**
 * Úseky čáry, které ještě nikdo nekreslil (společné úseky se kreslí jednou). `val` rozdělí čáru
 * i tam, kde se mění hodnota kousku (Energie: součet výkonu toků v úseku, 30. 11.).
 */
export function pieceRuns(P: [number, number][], drawn: Set<string>, val?: (key: string) => number): { d: string; v: number }[] {
  const runs: { pts: [number, number][]; v: number }[] = [];
  let cur: { pts: [number, number][]; v: number } | null = null;
  for (const pc of pieceList(P)) {
    if (drawn.has(pc.key)) {
      if (cur) runs.push(cur);
      cur = null;
      continue;
    }
    drawn.add(pc.key);
    const v = val ? val(pc.key) : 0;
    if (cur && cur.v !== v) {
      runs.push(cur);
      cur = null;
    }
    if (!cur) cur = { pts: [pc.a], v };
    cur.pts.push(pc.b);
  }
  if (cur) runs.push(cur);
  return runs.map((r) => ({ d: pathD(simplify(r.pts)), v: r.v }));
}

/** Nenakreslené úseky čáry jako cesty SVG. */
export function freshRuns(P: [number, number][], drawn: Set<string>): string[] {
  return pieceRuns(P, drawn).map((r) => r.d);
}

/**
 * Tažená dlaždice zůstane a sousedé, kteří by překáželi, uhnou doprava (řetězově; Bazén, koment 483).
 * Vrátí ty, které uhnuly.
 */
/** Odstup dvou dlaždic: popisek (bez potrubí) smí stát těsně u dlaždice, jen se nepřekryje (koment O90). */
function gapOf(a: object, b: object): number {
  return (a as { type?: string }).type === "label" || (b as { type?: string }).type === "label" ? 0 : GAP;
}

export function pushApart<T extends { x: number; y: number; w: number; h: number }>(boxes: T[], first: T): T[] {
  const fixed = [first];
  const hit = (a: T, b: T) => {
    const g = gapOf(a, b);
    return a.x < b.x + b.w + g && a.x + a.w + g > b.x && a.y < b.y + b.h + g && a.y + a.h + g > b.y;
  };
  for (let n = 0; n < 60; n++) {
    const q = boxes.find((b) => !fixed.includes(b) && fixed.some((f) => hit(f, b)));
    if (!q) break;
    q.x = Math.ceil(Math.max(...fixed.filter((f) => hit(f, q)).map((f) => f.x + f.w + gapOf(f, q))) / GRID) * GRID;
    fixed.push(q);
  }
  return fixed.slice(1);
}

/** Rozestoupí části, které se překrývají nebo stojí těsněji než GAP (mezi nimi zůstane volná řada pro potrubí).
 * `full`: rozměry jsou ještě plné rámečky; u štítku se počítá jen to, co je vidět (koment O359: štítek po puštění
 * odskočil od dlaždice o prázdný okraj svého rámečku). Štítek dlaždicí nikdy nehne, uhne on. */
export function separate(parts: PartGeometry[], full = false): void {
  const inset = (p: PartGeometry): [number, number] => (full && p.type === "label" ? [p.dx ?? 0, p.dy ?? 0] : [0, 0]);
  const hits = (p: PartGeometry, x: number, y: number) =>
    parts.some((q) => {
      if (q === p || (q.type === "label" && p.type !== "label")) return false;
      const g = gapOf(p, q);
      const [px, py] = inset(p);
      const [qx, qy] = inset(q);
      return x + px < q.x + q.w - qx + g && x + p.w - px + g > q.x + qx && y + py < q.y + q.h - qy + g && y + p.h - py + g > q.y + qy;
    });
  for (const p of [...parts].sort((a, b) => Number(a.type === "label") - Number(b.type === "label"))) {
    p.x = Math.max(GAP, p.x);
    p.y = Math.max(GAP, p.y);
    if (!hits(p, p.x, p.y)) continue;
    search: for (let r = 1; r < 80; r++)
      for (const [dx, dy] of [[r, 0], [0, r], [-r, 0], [0, -r], [r, r], [-r, r], [r, -r], [-r, -r]]) {
        const x = p.x + dx * GRID, y = p.y + dy * GRID;
        if (x >= GAP && y >= GAP && !hits(p, x, y)) {
          p.x = x;
          p.y = y;
          break search;
        }
      }
  }
}

/** Výchozí rozmístění, když část nemá x a y: zdroje, elektrokotel, ventil, TUV, akumulace, dům; cirkulace nahoře. */
export function defaultPosition(type: PartType, typeIndex: number): { x: number; y: number } {
  const col: Record<PartType, number> = { source: 20, booster: 220, valve: 220, dhw: 400, buffer: 545, house: 700, circulation: 540, label: 20, pv: 20, inverter: 280, grid: 285, battery: 290, home: 520, load: 520, pool: 620, pump: 20, filter: 200, hrv: 380, room_in: 20, room_out: 20, outside: 620 };
  const row: Record<PartType, number> = { source: 150, booster: 180, valve: 440, dhw: 150, buffer: 150, house: 150, circulation: 20, label: 20, pv: 250, inverter: 260, grid: 20, battery: 500, home: 250, load: 500, pool: 130, pump: 160, filter: 160, hrv: 120, room_in: 210, room_out: 30, outside: 120 };
  const x = col[type] + (type === "dhw" || type === "buffer" || type === "house" ? typeIndex * 170 : type === "load" ? typeIndex * 130 : 0);
  const y = row[type] + (type === "room_in" || type === "room_out" ? typeIndex * 90 : 0) + (type === "source" ? typeIndex * 330 : type === "booster" || type === "valve" ? typeIndex * 200 : type === "pv" ? typeIndex * 170 : 0);
  return { x, y };
}

/** Výška zaokrouhlená nahoru na mřížku (potrubí pak vede rovně). */
export const snapH = (v: number): number => Math.ceil(v / GRID) * GRID;


/**
 * Návrh 18 (j3): odskok do `max` px hned u konce trasy se srovná – konec se posune po boku dlaždice
 * (uzel zůstane, čára vstoupí do dlaždice o pár px vedle). Jinde trasa zůstane.
 */
export function unjog(P: [number, number][], max = 5): [number, number][] {
  const pts = P.map((q) => [q[0], q[1]] as [number, number]);
  const n = pts.length;
  if (n < 4) return pts;
  const short = (a: [number, number], b: [number, number]) => {
    const d = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
    return d > 0 && d <= max;
  };
  const par = (a: [number, number], b: [number, number], c: [number, number], d: [number, number]) =>
    (a[1] === b[1] && c[1] === d[1] && a[0] !== b[0] && c[0] !== d[0]) || (a[0] === b[0] && c[0] === d[0] && a[1] !== b[1] && c[1] !== d[1]);
  // Začátek: p0–p1 a p2–p3 souběžné, p1–p2 krátký odskok → posunout p0, p1 o odskok.
  if (short(pts[1], pts[2]) && par(pts[0], pts[1], pts[2], pts[3])) {
    const dx = pts[2][0] - pts[1][0];
    const dy = pts[2][1] - pts[1][1];
    pts[0] = [pts[0][0] + dx, pts[0][1] + dy];
    pts[1] = [pts[1][0] + dx, pts[1][1] + dy];
  }
  const m = pts.length;
  if (m >= 4 && short(pts[m - 3], pts[m - 2]) && par(pts[m - 4], pts[m - 3], pts[m - 2], pts[m - 1])) {
    const dx = pts[m - 3][0] - pts[m - 2][0];
    const dy = pts[m - 3][1] - pts[m - 2][1];
    pts[m - 2] = [pts[m - 2][0] + dx, pts[m - 2][1] + dy];
    pts[m - 1] = [pts[m - 1][0] + dx, pts[m - 1][1] + dy];
  }
  return simplify(pts);
}

/**
 * Automatická trasa bez zubu u dlaždice: hledá se po mřížce 10 px, uzel ale může ležet mimo ni.
 * `straight` (uzly nemá žádná jiná trasa): dva uzly v jedné rovině spojí přesně rovná čára.
 * `snap`: jinak konec vstoupí do dlaždice v rovině trasy, o pár px vedle uzlu (začátek tak srovná `unjog`).
 * `head` a `tail` = body před trasou z mřížky a za ní (uzel, případně i okraj plné dlaždice).
 */
export function autoPath(head: [number, number][], mid: [number, number][], tail: [number, number][], endDir: "h" | "v", o: { straight: boolean; snap: boolean }): [number, number][] {
  const pa = head[0];
  const pb = tail[tail.length - 1];
  const last = mid[mid.length - 1];
  const c = endDir === "h" ? 1 : 0;
  if (o.straight && pa[c] === pb[c] && pa[1 - c] !== pb[1 - c] && [...head, ...mid, ...tail].every((q) => Math.abs(q[c] - pa[c]) <= GRID / 2)) return [pa, pb];
  const off = last ? last[c] - tail[0][c] : 0;
  const end = o.snap && off && Math.abs(off) <= GRID / 2 ? tail.map((q): [number, number] => (c ? [q[0], q[1] + off] : [q[0] + off, q[1]])) : tail;
  return unjog(simplify(ortho([...head, ...mid, ...end])));
}

/**
 * Tažení vrcholu pravoúhlé trasy (známá chyba návrhu 18): sousední body se posunou s ním, takže úsek
 * před bodem i větev za ním zůstanou rovné a nevrací se. Krajní body a nátrubky (0, 1, n-2, n-1) zůstanou.
 */
export function dragVertex(arr: [number, number][], k: number, q: [number, number]): [number, number][] {
  const a = arr.map((x) => [x[0], x[1]] as [number, number]);
  const n = a.length;
  const p = a[k];
  for (const nb of [k - 1, k + 1]) {
    if (nb < 2 || nb > n - 3) continue;
    const o = a[nb];
    if (o[1] === p[1] && o[0] !== p[0]) a[nb] = [o[0], q[1]];
    else if (o[0] === p[0] && o[1] !== p[1]) a[nb] = [q[0], o[1]];
  }
  a[k] = q;
  return a;
}

/**
 * Návrh 18 (j1): spojovací body – místa, kde se toky jedoucí společně rozdělí. Bod je tam, kde dvě trasy
 * sdílejí jeden kousek a dál pokračují každá jinudy (křížení dvou samostatných tras spojovací bod není).
 */
export function joinPoints(routes: Map<string, [number, number][]>): { x: number; y: number; links: string[] }[] {
  const at = new Map<string, Map<string, Set<string>>>();
  for (const [id, P] of routes) {
    for (const pc of pieceList(P)) {
      for (const q of [pc.a, pc.b]) {
        const k = `${Math.round(q[0])},${Math.round(q[1])}`;
        let m = at.get(k);
        if (!m) at.set(k, (m = new Map()));
        let set = m.get(id);
        if (!set) m.set(id, (set = new Set()));
        set.add(pc.key);
      }
    }
  }
  const out: { x: number; y: number; links: string[] }[] = [];
  for (const [k, m] of at) {
    const ids = [...m.keys()];
    if (ids.length < 2) continue;
    let join = false;
    const members = new Set<string>();
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const A = m.get(ids[i])!;
        const B = m.get(ids[j])!;
        const shared = [...A].some((x) => B.has(x));
        const differ = [...A].some((x) => !B.has(x)) || [...B].some((x) => !A.has(x));
        if (shared && differ) {
          join = true;
          members.add(ids[i]).add(ids[j]);
        }
      }
    if (!join) continue;
    const [x, y] = k.split(",").map(Number);
    out.push({ x, y, links: [...members] });
  }
  return out;
}

/** Nejbližší úsek lomené čáry a bod na něm (koment 505: napojení kresleného potrubí na jiné). */
export function nearestOrthoSeg(arr: [number, number][], q: [number, number]): { seg: number; q: [number, number] } | undefined {
  let best: { seg: number; q: [number, number]; d: number } | undefined;
  for (let k = 0; k < arr.length - 1; k++) {
    const [ax, ay] = arr[k];
    const [bx, by] = arr[k + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const u = l2 ? Math.min(1, Math.max(0, ((q[0] - ax) * dx + (q[1] - ay) * dy) / l2)) : 0;
    const p: [number, number] = [ax + u * dx, ay + u * dy];
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (!best || d < best.d) best = { seg: k, q: p, d };
  }
  return best ? { seg: best.seg, q: [Math.round(best.q[0]), Math.round(best.q[1])] } : undefined;
}

/**
 * Volné místo pro novou položku vlevo nahoře (koment 513): první místo v řadách od (x0, y0), kde nic nestojí.
 * `dx` a `dy` = krok sloupce a řádku (stejné jednotky jako body: % fotky nebo body schématu).
 */
export function freeSpot(taken: [number, number][], x0: number, y0: number, dx: number, dy: number): [number, number] {
  for (let r = 0; r < 12; r++)
    for (let c = 0; c < 6; c++) {
      const p: [number, number] = [x0 + c * dx, y0 + r * dy];
      if (!taken.some((q) => Math.abs(q[0] - p[0]) < dx * 0.8 && Math.abs(q[1] - p[1]) < dy * 0.8)) return p;
    }
  return [x0, y0];
}
