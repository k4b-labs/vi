// Sdílený díl (návrh 39, body 2–4): detekce kamer a záznamy z Médií HA.
// - Poslední detekce: z historie HA (binary_sensor osoba / auto / zvíře / pohyb – UniFi Protect, Frigate,
//   Reolink…), druh podle device_class, názvu a id entity.
// - Záznamy: zdroj v Médiích HA (media_source) – UniFi Protect a Frigate tam dávají události s náhledy a klipy.
// Nic tu nevyhodí výjimku: chyba = prázdný seznam.
import type { HassEntity, HomeAssistant } from "../core/types";

export type DetectKind = "person" | "car" | "animal" | "package" | "ring" | "motion";

export const DETECT_ICONS: Record<DetectKind, string> = {
  person: "mdi:account",
  car: "mdi:car",
  animal: "mdi:paw",
  package: "mdi:package-variant",
  ring: "mdi:bell-ring",
  motion: "mdi:motion-sensor",
};

/** Druh detekce podle device_class, id a názvu entity. */
export function detectKind(id: string, st?: HassEntity): DetectKind {
  const s = `${id} ${String(st?.attributes?.friendly_name ?? "")} ${String(st?.attributes?.device_class ?? "")}`.toLowerCase();
  if (/person|osob|people|human|face|obli/.test(s)) return "person";
  if (/vehicle|car\b|_car|auto|vozid|licen/.test(s)) return "car";
  if (/animal|pet|dog|cat|zv[ií]ř|pes|ko[cč]k|bird/.test(s)) return "animal";
  if (/package|parcel|bal[ií]k/.test(s)) return "package";
  if (/doorbell|ring|zvon/.test(s)) return "ring";
  return "motion";
}

export interface Detection {
  entity: string;
  kind: DetectKind;
  /** Začátek detekce (ms). */
  at: number;
}

const ON = new Set(["on", "detected", "home"]);

/** Začátky detekcí z odpovědi history/history_during_period (minimal_response, zkrácený zápis s/lu/lc). */
export function parseDetections(raw: unknown, states?: Record<string, HassEntity>): Detection[] {
  const out: Detection[] = [];
  if (!raw || typeof raw !== "object") return out;
  for (const [entity, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    let prev = "";
    for (const p of list as Record<string, unknown>[]) {
      const s = String(p?.s ?? p?.state ?? "");
      const tRaw = p?.lc ?? p?.lu ?? p?.last_changed;
      const at = typeof tRaw === "number" ? tRaw * 1000 : Date.parse(String(tRaw ?? ""));
      if (ON.has(s) && !ON.has(prev) && Number.isFinite(at)) out.push({ entity, kind: detectKind(entity, states?.[entity]), at });
      prev = s;
    }
  }
  return out.sort((a, b) => b.at - a.at);
}

/** Právě probíhající detekce ze stavu (historie HA se zapisuje se zpožděním), bez opakování. */
export function withLive(list: Detection[], ids: string[], states?: Record<string, HassEntity>): Detection[] {
  const out = [...list];
  for (const id of ids) {
    const st = states?.[id];
    if (!st || !ON.has(String(st.state))) continue;
    const at = Date.parse(String(st.last_changed ?? ""));
    if (!Number.isFinite(at) || out.some((d) => d.entity === id && Math.abs(d.at - at) < 2000)) continue;
    out.push({ entity: id, kind: detectKind(id, st), at });
  }
  return out.sort((a, b) => b.at - a.at);
}

/** Detekce za posledních `hours` hodin (nejnovější první). */
export async function loadDetections(hass: HomeAssistant | undefined, entities: string[], hours = 24, now = Date.now()): Promise<Detection[]> {
  const ids = entities.filter(Boolean);
  if (!hass?.callWS || !ids.length) return [];
  try {
    const raw = await hass.callWS<unknown>({
      type: "history/history_during_period",
      start_time: new Date(now - hours * 3600_000).toISOString(),
      entity_ids: ids,
      minimal_response: true,
      no_attributes: true,
      significant_changes_only: false,
    });
    return parseDetections(raw, hass.states);
  } catch {
    return [];
  }
}

// ---------- Záznamy (Média HA) ----------

export interface MediaItem {
  title: string;
  media_content_id: string;
  media_class?: string;
  can_play?: boolean;
  can_expand?: boolean;
  thumbnail?: string | null;
  children?: MediaItem[];
}

/** Zdroje záznamů, které Vi pozná v Médiích HA. */
export const RECORDING_SOURCES = ["unifiprotect", "frigate", "reolink"] as const;

/** Kořen záznamů: vlastní cesta, jinak první známý zdroj v Médiích HA (UniFi Protect, Frigate, Reolink). */
export async function recordingsRoot(hass: HomeAssistant | undefined, custom?: string): Promise<string | undefined> {
  if (custom) return custom;
  const root = await browseMedia(hass, "media-source://");
  const found = root?.children?.find((c) => RECORDING_SOURCES.some((s) => c.media_content_id.startsWith(`media-source://${s}`)));
  return found?.media_content_id;
}

export async function browseMedia(hass: HomeAssistant | undefined, id: string): Promise<MediaItem | undefined> {
  if (!hass?.callWS) return undefined;
  try {
    return await hass.callWS<MediaItem>({ type: "media_source/browse_media", media_content_id: id });
  } catch {
    return undefined;
  }
}

export async function resolveMedia(hass: HomeAssistant | undefined, id: string): Promise<string | undefined> {
  if (!hass?.callWS) return undefined;
  try {
    const r = await hass.callWS<{ url?: string }>({ type: "media_source/resolve_media", media_content_id: id });
    return r?.url || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Složka kamery ve zdroji: podle názvu zařízení, názvu kamery nebo id (bez ohledu na velikost písmen a diakritiku).
 * UniFi Protect pojmenuje složku podle zařízení („Pergola“), entita bývá delší („Unifi CAM - Pergola Low
 * resolution channel“): když nic nesedí přesně, vezme se nejdelší název složky obsažený v názvu nebo id entity.
 */
export function matchCamera(items: MediaItem[] | undefined, entity: string, name: string, hass?: HomeAssistant): MediaItem | undefined {
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  const dev = hass?.devices?.[hass?.entities?.[entity]?.device_id ?? ""];
  const devName = dev?.name_by_user || dev?.name || "";
  const keys = [norm(devName), norm(name), norm(entity.replace(/^camera\./, ""))].filter(Boolean);
  const dirs = (items ?? []).filter((c) => c.can_expand && norm(c.title) !== "allcameras");
  const exact = dirs.find((c) => keys.some((k) => norm(c.title) === k || norm(c.media_content_id).includes(k)));
  if (exact) return exact;
  return dirs
    .filter((c) => norm(c.title).length >= 3 && keys.some((k) => k.includes(norm(c.title))))
    .sort((a, b) => norm(b.title).length - norm(a.title).length)[0];
}

/**
 * Náhledy za přihlášením (/api/…, koment O97): UniFi Protect, Frigate a další – obyčejný <img> je nenačte.
 * Jako HA je stáhne s přihlášením a dá jako blob:, nejvýš 4 naráz. Veřejné adresy (http, /local) přímo.
 * Sdílí okno Záznamy a časová osa.
 */
export class AuthThumbs {
  private done = new Map<string, string>();
  private wait = new Set<string>();
  private busy = 0;
  constructor(private readonly changed: () => void) {}

  src(hass: HomeAssistant | undefined, url: string): string | undefined {
    if (!url.startsWith("/api/")) return url;
    const d = this.done.get(url);
    if (d !== undefined) return d || undefined;
    if (!this.wait.has(url)) {
      this.wait.add(url);
      this.pump(hass);
    }
    return undefined;
  }

  private pump(hass: HomeAssistant | undefined): void {
    while (this.busy < 4 && this.wait.size) {
      const url = this.wait.values().next().value as string;
      this.wait.delete(url);
      this.busy++;
      const f = hass?.fetchWithAuth;
      void (f ? f(url) : Promise.reject(new Error("no auth")))
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
        .then((b) => this.done.set(url, URL.createObjectURL(b)))
        .catch(() => this.done.set(url, ""))
        .finally(() => {
          this.busy--;
          this.changed();
          this.pump(hass);
        });
    }
  }

  clear(): void {
    for (const u of this.done.values()) if (u) URL.revokeObjectURL(u);
    this.done.clear();
    this.wait.clear();
  }
}

// ---------- Časová osa záznamů (koment O108, UniFi Protect) ----------
// Strom v Médiích HA: {nvr}:browse:{kamera}:{all|motion…}:range:{rok}:{měsíc}:{den} = události dne (chronologicky),
// název „12/21/26 17:04:39 7s Object Detection - Vehicle“ (místní čas HA). Souvislý záznam libovolného úseku:
// /api/unifiprotect/video/{nvr}/{kamera}/{od}/{do} (ISO čas), podepsaný přes auth/sign_path.

// Od komentu O112 má přednost integrace Vi (`vi/protect/day`, protect.py): celý den bez limitu, od nejnovější,
// s druhy detekcí. Bez ní (starší integrace, výpadek) se čte strom v Médiích HA jako dřív.

export type TimelineKind = "smart" | "motion" | "ring" | "audio";

/** Druhy na ose, ve filtru a v legendě (komenty O113); pořadí = přednost barvy, když jich má událost víc. */
export const EVENT_CATS = ["person", "car", "animal", "package", "ring", "audio", "motion"] as const;
export type EventCat = (typeof EVENT_CATS)[number];

export const CAT_ICONS: Record<EventCat, string> = {
  person: DETECT_ICONS.person,
  car: DETECT_ICONS.car,
  animal: DETECT_ICONS.animal,
  package: DETECT_ICONS.package,
  ring: DETECT_ICONS.ring,
  audio: "mdi:volume-high",
  motion: DETECT_ICONS.motion,
};

const SMART_CATS: Record<string, EventCat> = { person: "person", face: "person", vehicle: "car", car: "car", licensePlate: "car", animal: "animal", pet: "animal", package: "package", ring: "ring", audio: "audio" };

/** Druh podle označení UniFi Protect (person, licensePlate, alrmBark…); neznámé = undefined. */
export function smartCat(s: string): EventCat | undefined {
  return SMART_CATS[s] ?? (/^alrm|^smoke/i.test(s) ? "audio" : undefined);
}

const sortCats = (cats: Iterable<EventCat>): EventCat[] => {
  const set = new Set(cats);
  return EVENT_CATS.filter((c) => set.has(c));
};

/** Druhy události z Médií HA: název nese popis („Person, Black Suv: 1AB2345“), vozidla poznáme podle zbytku. */
export function titleCats(kind: TimelineKind, what: string): EventCat[] {
  if (kind !== "smart") return [kind];
  const cats = what
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean)
    .map((p): EventCat => (/^(person|face)$/.test(p) ? "person" : /^(animal|pet)$/.test(p) ? "animal" : p === "package" ? "package" : "car"));
  return cats.length ? sortCats(cats) : ["motion"];
}

/** Druhy události z integrace Vi. */
export function rawCats(type: string, smart: string[]): EventCat[] {
  if (type === "ring") return ["ring"];
  if (type === "smartAudioDetect") return ["audio"];
  if (type === "motion") return ["motion"];
  const cats = sortCats(smart.map(smartCat).filter((x): x is EventCat => !!x));
  return cats.length ? cats : ["motion"];
}

export interface TimelineEvent {
  id: string;
  start: number;
  end: number;
  kind: TimelineKind;
  /** Co UniFi Protect poznal (Vehicle, Person…), bez druhu. */
  what: string;
  /** Druhy (aspoň jeden); první určuje barvu. */
  cats: EventCat[];
  thumb?: string;
  /** Jména poznaných osob (UniFi Protect, Frigate). */
  who?: string[];
}

export interface ProtectCamera {
  /** Odkud se čte: bez hodnoty UniFi Protect; Frigate, Reolink, nebo jen historie čidel (koment O129). */
  src?: "frigate" | "reolink" | "sensors";
  /** Konzole UniFi Protect, instance Frigate, položka integrace Reolink. */
  nvr: string;
  cam: string;
  /** Reolink: proud (sub = menší). */
  stream?: string;
  /** Čidla kamery (jen `sensors`). */
  sensors?: string[];
  /** Druhy událostí kamery (smart, motion, ring, audio): každý se načítá zvlášť, limit událostí platí pro každý dotaz. */
  types: string[];
}

export interface TimelineDay {
  events: TimelineEvent[];
  /** Úsek dne, ze kterého události chybí (limit UniFi Protect); bez `to` = až do teď nebo do konce dne. */
  gap?: { from: number; to?: number };
  /** Od kdy má kamera záznam (ms). */
  first?: number;
  /** Soubory záznamu (Reolink): klepnutí na osu přehraje ten, do kterého se trefí. */
  clips?: { id: string; start: number; end: number }[];
  /** Co kamera umí rozpoznat (tlačítka filtru), i když to dnes ještě nebylo. */
  can: EventCat[];
  /** Data z integrace Vi (levná obnova), ne z Médií HA. */
  fast?: boolean;
}

/** Událost z názvu položky; `day` = půlnoc dne v místním čase (ms). Nesrozumitelný název = undefined. */
export function parseProtectTitle(title: string, day: number): Omit<TimelineEvent, "id" | "thumb" | "cats"> | undefined {
  const m = /(\d{1,2}):(\d{2}):(\d{2})(?:\s*([AaPp][Mm]))?/.exec(title);
  if (!m) return undefined;
  let h = Number(m[1]);
  const pm = m[4]?.toLowerCase();
  if (pm === "pm" && h < 12) h += 12;
  if (pm === "am" && h === 12) h = 0;
  const d = new Date(day);
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, Number(m[2]), Number(m[3])).getTime();
  let rest = title.slice(m.index + m[0].length);
  const dm = /^\s*((?:\d+[hms]\s*)+)/.exec(rest);
  let sec = 0;
  if (dm) {
    for (const [, n, u] of dm[1].matchAll(/(\d+)([hms])/g)) sec += Number(n) * (u === "h" ? 3600 : u === "m" ? 60 : 1);
    rest = rest.slice(dm[0].length);
  }
  rest = rest.trim();
  const kind: TimelineKind = /ring/i.test(rest) ? "ring" : /object/i.test(rest) ? "smart" : /audio/i.test(rest) ? "audio" : "motion";
  const what = rest.includes(" - ") ? rest.slice(rest.indexOf(" - ") + 3).trim() : "";
  return { start, end: start + Math.max(1, sec) * 1000, kind, what };
}

const protectCams = new Map<string, Promise<ProtectCamera | undefined>>();

/** Kamera v UniFi Protect (podle názvu nebo id entity); jiný zdroj nebo nenalezená = undefined. */
export function protectCamera(hass: HomeAssistant | undefined, entity: string, name: string, root?: string): Promise<ProtectCamera | undefined> {
  const key = `${root ?? ""}|${entity}`;
  let p = protectCams.get(key);
  if (!p) {
    p = (async () => {
      const rootId = root || (await browseMedia(hass, "media-source://"))?.children?.find((x) => x.media_content_id.startsWith("media-source://unifiprotect"))?.media_content_id;
      if (!rootId?.startsWith("media-source://unifiprotect")) return undefined;
      let node = await browseMedia(hass, rootId);
      let cam = matchCamera(node?.children, entity, name, hass);
      if (!cam && node?.children?.length === 1 && node.children[0].can_expand) {
        node = await browseMedia(hass, node.children[0].media_content_id);
        cam = matchCamera(node?.children, entity, name, hass);
      }
      const m = cam && /^media-source:\/\/unifiprotect\/([^:]+):browse:([^:]+)$/.exec(cam.media_content_id);
      if (!m) return undefined;
      const kinds = await browseMedia(hass, cam!.media_content_id);
      const types = (kinds?.children ?? []).map((k) => /:([a-z]+)$/.exec(k.media_content_id)?.[1] ?? "").filter((t) => t && t !== "all");
      return { nvr: m[1], cam: m[2], types: types.length ? types : ["motion"] };
    })().catch(() => undefined);
    protectCams.set(key, p);
    // Neúspěch se nepamatuje napořád (HA se mohl teprve spouštět).
    void p.then((r) => {
      if (!r) window.setTimeout(() => protectCams.delete(key), 60_000);
    });
  }
  return p;
}

const dayId = (c: Pick<ProtectCamera, "nvr">, cam: string, type: string, day: number) => {
  const d = new Date(day);
  return `media-source://unifiprotect/${c.nvr}:browse:${cam}:${type}:range:${d.getFullYear()}:${d.getMonth() + 1}:${d.getDate()}`;
};

const cuts = new Map<string, { at: number; p: Promise<number | undefined> }>();

/**
 * Kde UniFi Protect useknul události dne (limit platí pro všechny kamery dohromady, posílá nejstarší):
 * čas poslední události ze složky „All Cameras“, když je v názvu TRUNCATED. Dnešek se ověří nejvýš po 10 min.
 */
function protectCut(hass: HomeAssistant | undefined, c: ProtectCamera, type: string, day: number): Promise<number | undefined> {
  const key = `${c.nvr}|${type}|${day}`;
  const old = cuts.get(key);
  const today = day === new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime();
  if (old && (!today || Date.now() - old.at < 600_000)) return old.p;
  const p = browseMedia(hass, dayId(c, "all", type, day)).then((n) => {
    if (!n || !/TRUNCATED/i.test(n.title)) return undefined;
    const last = [...(n.children ?? [])].reverse().find((x) => !x.can_expand);
    return last ? parseProtectTitle(last.title, day)?.start : undefined;
  });
  cuts.set(key, { at: Date.now(), p });
  return p;
}

const nextDay = (day: number) => {
  const d = new Date(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
};

/** Integrace Vi příkaz nezná (nová karta, HA ještě nerestartovaný): chvíli se neptat znovu. */
let viOffUntil = 0;

interface ViProtectDay {
  events?: { id: string; start: number; end: number; type: string; smart?: string[]; who?: string[] }[];
  cut?: number | null;
  first?: number | null;
  can?: string[];
}

/** Den z integrace Vi; undefined = nejde (použijí se Média HA). */
async function viProtectDay(hass: HomeAssistant | undefined, c: ProtectCamera, entity: string, day: number): Promise<TimelineDay | undefined> {
  if (!hass?.callWS || Date.now() < viOffUntil) return undefined;
  try {
    const r = await hass.callWS<ViProtectDay>({ type: "vi/protect/day", entity, nvr: c.nvr, camera: c.cam, start: day, end: nextDay(day) });
    if (!Array.isArray(r?.events)) return undefined;
    return {
      events: r.events.map((e) => ({
        id: `media-source://unifiprotect/${c.nvr}:event:${e.id}`,
        start: e.start,
        end: Math.max(e.end, e.start + 1000),
        kind: e.type === "ring" ? "ring" : e.type === "motion" ? "motion" : e.type === "smartAudioDetect" ? "audio" : "smart",
        what: "",
        cats: rawCats(e.type, e.smart ?? []),
        ...(e.who?.length ? { who: e.who } : {}),
        thumb: `/api/unifiprotect/thumbnail/${c.nvr}/${e.id}?width=185&height=185`,
      })),
      gap: typeof r.cut === "number" ? { from: day, to: r.cut } : undefined,
      first: r.first ?? undefined,
      can: sortCats((r.can ?? []).map(smartCat).filter((x): x is EventCat => !!x)),
      fast: true,
    };
  } catch (err) {
    if ((err as { code?: string })?.code === "unknown_command") viOffUntil = Date.now() + 300_000;
    return undefined;
  }
}

const firsts = new Map<string, Promise<number | undefined>>();

/** První den se záznamem podle složek v Médiích HA (nejstarší měsíc a v něm nejstarší den). */
function mediaFirst(hass: HomeAssistant | undefined, c: ProtectCamera): Promise<number | undefined> {
  const key = `${c.nvr}|${c.cam}`;
  let p = firsts.get(key);
  if (!p) {
    p = (async () => {
      const root = `media-source://unifiprotect/${c.nvr}:browse:${c.cam}:${c.types[0]}`;
      const min = (n: MediaItem | undefined, re: RegExp) =>
        (n?.children ?? [])
          .map((x) => re.exec(x.media_content_id)?.slice(1).map(Number))
          .filter((x): x is number[] => !!x)
          .sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] ?? 0) - (b[2] ?? 0))[0];
      const m = min(await browseMedia(hass, root), /:range:(\d+):(\d+)$/);
      if (!m) return undefined;
      const d = min(await browseMedia(hass, `${root}:range:${m[0]}:${m[1]}`), /:range:(\d+):(\d+):(\d+)$/);
      return new Date(m[0], m[1] - 1, d?.[2] ?? 1).getTime();
    })();
    firsts.set(key, p);
    void p.then((r) => r === undefined && firsts.delete(key));
  }
  return p;
}

/** Události kamery za den (`day` = půlnoc, místní čas), seřazené podle začátku; přednost má integrace Vi. */
export async function protectDay(hass: HomeAssistant | undefined, c: ProtectCamera, entity: string, day: number): Promise<TimelineDay> {
  if (c.src === "frigate") return frigateDay(hass, c, day);
  if (c.src === "reolink") return reolinkDay(hass, c, day);
  if (c.src === "sensors") return sensorDay(hass, c, day);
  return (await viProtectDay(hass, c, entity, day)) ?? mediaDay(hass, c, day);
}

/** Druhy událostí, které kamery umí rozpoznat nebo je zachytily dnes a včera (výběr filtrů v editoru, koment O127). */
export async function protectKinds(hass: HomeAssistant | undefined, cams: { entity: string; name: string; sensors?: string[] }[], root?: string): Promise<EventCat[]> {
  const now = new Date();
  const day = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n).getTime();
  const out = new Set<EventCat>();
  await Promise.all(
    cams.map(async (c) => {
      try {
        const cam = await recordingCamera(hass, c.entity, c.name, root, c.sensors);
        if (!cam) return;
        for (const t of cam.types) if (t === "motion" || t === "ring" || t === "audio") out.add(t);
        for (const d of await Promise.all([protectDay(hass, cam, c.entity, day(0)), protectDay(hass, cam, c.entity, day(1))])) {
          d.can.forEach((k) => out.add(k));
          d.events.forEach((e) => e.cats.forEach((k) => out.add(k)));
        }
      } catch {
        // Kamera bez záznamů: ostatní druhy platí dál.
      }
    }),
  );
  return sortCats([...out]);
}

/** Den z Médií HA; každý druh zvlášť (limit platí pro každý dotaz). */
async function mediaDay(hass: HomeAssistant | undefined, c: ProtectCamera, day: number): Promise<TimelineDay> {
  const out = new Map<string, TimelineEvent>();
  let cut: number | undefined;
  await Promise.all(
    c.types.map(async (type) => {
      const node = await browseMedia(hass, dayId(c, c.cam, type, day));
      const items = (node?.children ?? []).filter((it) => !it.can_expand);
      for (const it of items) {
        const e = parseProtectTitle(it.title, day);
        if (e) out.set(it.media_content_id, { ...e, cats: titleCats(e.kind, e.what), id: it.media_content_id, thumb: it.thumbnail || undefined });
      }
      // Kamera mohla být useknuta i s málo vlastními událostmi (limit je za všechny kamery).
      const at = await protectCut(hass, c, type, day);
      if (at !== undefined) cut = cut === undefined ? at : Math.min(cut, at);
    }),
  );
  return {
    events: [...out.values()].sort((a, b) => a.start - b.start),
    gap: cut !== undefined ? { from: cut } : undefined,
    first: await mediaFirst(hass, c),
    can: c.types.filter((t): t is "ring" | "audio" => t === "ring" || t === "audio"),
  };
}

/** Podepsaná adresa souvislého záznamu úseku [from, to] (ms). */
export async function protectVideoUrl(hass: HomeAssistant | undefined, c: ProtectCamera, from: number, to: number): Promise<string | undefined> {
  if (!hass?.callWS || c.src === "reolink" || c.src === "sensors") return undefined;
  if (c.src === "frigate") return sign(hass, `/api/frigate/${c.nvr}/recording/${c.cam}/start/${Math.floor(from / 1000)}/end/${Math.ceil(to / 1000)}`);
  const iso = (t: number) => new Date(t).toISOString().replace(/\.\d{3}Z$/, "+00:00");
  return sign(hass, `/api/unifiprotect/video/${c.nvr}/${c.cam}/${iso(from)}/${iso(to)}`);
}

/** Adresa podepsaná na hodinu (video za přihlášením). */
async function sign(hass: HomeAssistant, path: string): Promise<string | undefined> {
  try {
    const r = await hass.callWS!<{ path?: string }>({ type: "auth/sign_path", path, expires: 3600 });
    return r?.path || undefined;
  } catch {
    return undefined;
  }
}

// ---------- Další zdroje časové osy (koment O129): Frigate, Reolink a čidla kamery ----------

/** Podrobnosti kamery z integrace Frigate (atributy entity). */
export function frigateOf(hass: HomeAssistant | undefined, entity: string): { nvr: string; cam: string } | undefined {
  const a = hass?.states?.[entity]?.attributes;
  return typeof a?.client_id === "string" && typeof a?.camera_name === "string" ? { nvr: a.client_id, cam: a.camera_name } : undefined;
}

/** Čidla kamery pro osu: vybraná v kartě a čidla pohybu na stejném zařízení HA. */
export function cameraSensors(hass: HomeAssistant | undefined, entity: string, own: (string | undefined)[] = []): string[] {
  const out = new Set(own.filter((x): x is string => !!x));
  const dev = hass?.entities?.[entity]?.device_id;
  if (dev) {
    for (const [id, e] of Object.entries(hass?.entities ?? {})) {
      if (e?.device_id === dev && id.startsWith("binary_sensor.") && /^(motion|occupancy|sound)$/.test(String(hass?.states?.[id]?.attributes?.device_class ?? ""))) out.add(id);
    }
  }
  return [...out];
}

const FRIGATE_CATS: [RegExp, EventCat][] = [
  [/^(person|face)$/, "person"],
  [/^(car|motorcycle|bicycle|bus|truck|boat|license_plate|school_bus)$/, "car"],
  [/^(dog|cat|bird|horse|sheep|cow|bear|deer|fox|raccoon|squirrel|rabbit|animal|goat|skunk|kangaroo)$/, "animal"],
  [/^(package|amazon|ups|fedex|dhl|usps|gls|dpd|an_post|purolator|postnl|nzpost|postnord|canada_post|royal_mail)$/, "package"],
  [/^(doorbell|ding-dong)$/, "ring"],
  [/^(bark|speech|scream|yell|fire_alarm|smoke_detector|glass|music|crying|laughter|siren|alarm)$/, "audio"],
];

/** Druh podle popisku Frigate. */
export function frigateCat(label: string): EventCat {
  return FRIGATE_CATS.find(([re]) => re.test(label))?.[1] ?? "motion";
}

/** Odpověď Frigate: integrace posílá JSON jako text. */
const parsed = (r: unknown): unknown => (typeof r === "string" ? JSON.parse(r) : r);
const FRIGATE_PAGE = 1000;

async function frigateDay(hass: HomeAssistant | undefined, c: ProtectCamera, day: number): Promise<TimelineDay> {
  const events = new Map<string, TimelineEvent>();
  let before = Math.floor(nextDay(day) / 1000);
  const after = Math.floor(day / 1000);
  let gap: TimelineDay["gap"];
  for (let page = 0; ; page++) {
    const list = parsed(await hass!.callWS!({ type: "frigate/events/get", instance_id: c.nvr, cameras: [c.cam], after, before, limit: FRIGATE_PAGE }));
    if (!Array.isArray(list)) break;
    let oldest = before;
    for (const e of list as Record<string, unknown>[]) {
      const start = Number(e.start_time);
      if (!e.id || !Number.isFinite(start)) continue;
      oldest = Math.min(oldest, Math.ceil(start));
      const label = String(e.label ?? "");
      const cat = frigateCat(label);
      const sub = Array.isArray(e.sub_label) ? e.sub_label[0] : e.sub_label;
      const end = typeof e.end_time === "number" ? e.end_time : Math.min(Date.now() / 1000, start + 60);
      events.set(String(e.id), {
        id: `frigate:${String(e.id)}`,
        start: start * 1000,
        end: Math.max(end, start + 1) * 1000,
        kind: cat === "audio" ? "audio" : cat === "ring" ? "ring" : cat === "motion" ? "motion" : "smart",
        what: cat !== "person" && typeof sub === "string" ? sub : cat === "motion" ? label : "",
        cats: [cat],
        thumb: `/api/frigate/${c.nvr}/thumbnail/${String(e.id)}`,
        ...(cat === "person" && typeof sub === "string" && sub ? { who: [sub] } : {}),
      });
    }
    if (list.length < FRIGATE_PAGE || oldest >= before) break;
    before = oldest;
    if (page >= 4) {
      gap = { from: day, to: before * 1000 };
      break;
    }
  }
  return { events: [...events.values()].sort((a, b) => a.start - b.start), gap, first: await frigateFirst(hass, c), can: [] };
}

/** První den se záznamem podle přehledu záznamů Frigate. */
function frigateFirst(hass: HomeAssistant | undefined, c: ProtectCamera): Promise<number | undefined> {
  const key = `frigate|${c.nvr}|${c.cam}`;
  let p = firsts.get(key);
  if (!p) {
    p = (async () => {
      const list = parsed(await hass!.callWS!({ type: "frigate/recordings/summary", instance_id: c.nvr, camera: c.cam }));
      const days = (Array.isArray(list) ? list : []).map((x) => String((x as { day?: unknown }).day ?? "")).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
      if (!days.length) return undefined;
      const [y, m, d] = days[0].split("-").map(Number);
      return new Date(y, m - 1, d).getTime();
    })().catch(() => undefined);
    firsts.set(key, p);
    void p.then((r) => r === undefined && firsts.delete(key));
  }
  return p;
}

const reolinks = new Map<string, Promise<ProtectCamera | undefined>>();

/** Kamera Reolink v Médiích HA (CAM|položka|kanál); menší proud, když ho má. */
function reolinkCamera(hass: HomeAssistant | undefined, entity: string, name: string, root?: string): Promise<ProtectCamera | undefined> {
  const key = `${root ?? ""}|${entity}`;
  let p = reolinks.get(key);
  if (!p) {
    p = (async () => {
      const src = "media-source://reolink";
      if (root && !root.startsWith(src)) return undefined;
      if (!root && !(await browseMedia(hass, "media-source://"))?.children?.some((x) => x.media_content_id.startsWith(src))) return undefined;
      const cam = matchCamera((await browseMedia(hass, src))?.children, entity, name, hass);
      const m = cam && /\/CAM\|([^|]+)\|(\d+)$/.exec(cam.media_content_id);
      if (!m) return undefined;
      const kids = (await browseMedia(hass, cam!.media_content_id))?.children ?? [];
      const stream = kids.map((k) => /\/(?:RES|DAY)\|[^|]+\|\d+\|([^|]+)/.exec(k.media_content_id)?.[1]).find(Boolean);
      return { src: "reolink" as const, nvr: m[1], cam: m[2], types: [], stream: stream ?? "sub" };
    })().catch(() => undefined);
    reolinks.set(key, p);
    void p.then((r) => {
      if (!r) window.setTimeout(() => reolinks.delete(key), 60_000);
    });
  }
  return p;
}

const stamp = (s: string): number => {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(s);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : NaN;
};

/** Druhy z názvu souboru Reolink („08:15:03 0:00:20 Person Vehicle“); jen průběžný záznam = prázdné. */
export function reolinkCats(title: string): EventCat[] {
  const s = title.toLowerCase();
  const has: [RegExp, EventCat][] = [[/person|face/, "person"], [/vehicle/, "car"], [/animal|pet/, "animal"], [/package/, "package"], [/doorbell|visitor/, "ring"], [/cry/, "audio"], [/motion/, "motion"]];
  const cats = sortCats(has.filter(([re]) => re.test(s)).map(([, c]) => c));
  // Pohyb bývá u každé detekce; vlastní druh je jen, když nic přesnějšího není.
  return cats.length > 1 ? cats.filter((x) => x !== "motion") : cats;
}

async function reolinkDay(hass: HomeAssistant | undefined, c: ProtectCamera, day: number): Promise<TimelineDay> {
  const d = new Date(day);
  const node = await browseMedia(hass, `media-source://reolink/DAY|${c.nvr}|${c.cam}|${c.stream}|${d.getFullYear()}|${d.getMonth() + 1}|${d.getDate()}`);
  const events: TimelineEvent[] = [];
  const clips: NonNullable<TimelineDay["clips"]> = [];
  for (const it of node?.children ?? []) {
    if (it.can_expand) continue;
    const p = it.media_content_id.split("|");
    const start = stamp(p[p.length - 2] ?? "");
    const end = stamp(p[p.length - 1] ?? "");
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    clips.push({ id: it.media_content_id, start, end });
    const cats = reolinkCats(it.title);
    if (cats.length) events.push({ id: it.media_content_id, start, end: Math.max(end, start + 1000), kind: "smart", what: "", cats, thumb: it.thumbnail || undefined });
  }
  return { events: events.sort((a, b) => a.start - b.start), clips, can: [] };
}

/** Události z historie čidel kamery v HA (kamery bez záznamů v HA): kdy a co, bez videa. */
async function sensorDay(hass: HomeAssistant | undefined, c: ProtectCamera, day: number): Promise<TimelineDay> {
  const now = Date.now();
  const ids = c.sensors ?? [];
  const raw = await hass!.callWS!<Record<string, Record<string, unknown>[]>>({
    type: "history/history_during_period",
    start_time: new Date(day).toISOString(),
    end_time: new Date(Math.min(nextDay(day), now)).toISOString(),
    entity_ids: ids,
    minimal_response: true,
    no_attributes: true,
    significant_changes_only: false,
  });
  const events: TimelineEvent[] = [];
  for (const id of ids) {
    const cat = detectKind(id, hass?.states?.[id]);
    let on: number | undefined;
    const close = (end: number) => {
      if (on !== undefined) events.push({ id: `sensor:${id}:${on}`, start: on, end: Math.max(end, on + 1000), kind: cat === "ring" ? "ring" : cat === "motion" ? "motion" : "smart", what: "", cats: [cat] });
      on = undefined;
    };
    for (const p of raw?.[id] ?? []) {
      const t = p?.lc ?? p?.lu ?? p?.last_changed;
      const at = typeof t === "number" ? t * 1000 : Date.parse(String(t ?? ""));
      if (!Number.isFinite(at)) continue;
      if (ON.has(String(p?.s ?? p?.state ?? ""))) on ??= Math.max(day, at);
      else close(at);
    }
    close(Math.min(nextDay(day), now));
  }
  return { events: events.sort((a, b) => a.start - b.start), can: sortCats(ids.map((id) => detectKind(id, hass?.states?.[id]))) };
}

/**
 * Odkud osa kamery čte: Frigate (podle entity), UniFi Protect, Reolink, jinak historie čidel kamery.
 * `root` = vlastní cesta v Médiích HA omezí výběr na daný zdroj. Nic z toho = undefined.
 */
export async function recordingCamera(hass: HomeAssistant | undefined, entity: string, name: string, root?: string, sensors?: string[]): Promise<ProtectCamera | undefined> {
  const f = frigateOf(hass, entity);
  if (f && (!root || root.startsWith("media-source://frigate"))) return { src: "frigate", ...f, types: [] };
  const found = (await protectCamera(hass, entity, name, root)) ?? (await reolinkCamera(hass, entity, name, root));
  if (found) return found;
  return sensors?.length ? { src: "sensors", nvr: "", cam: entity, types: [], sensors } : undefined;
}
