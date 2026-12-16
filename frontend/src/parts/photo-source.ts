// Sdílený díl (Fotorámeček): odkud se berou fotky a v jakém pořadí se střídají.
// Zdroje: složky v Médiích HA (i s podsložkami), adresy obrázků a entity s obrázkem (image, camera, person).
// PhotoPlayer drží seznam, pořadí a časovač; sdílí ho karta i zobrazení na celou obrazovku, takže ukazují
// stejnou fotku. Nic z toho nikdy nevyhodí výjimku.
import type { HomeAssistant } from "../core/types";
import { browseMedia, resolveMedia, type MediaItem } from "./camera-events";
import { readExif } from "./exif";

export type PhotoOrder = "random" | "name" | "reverse" | "list";
/** Vzpomínky: fotky z tohoto týdne minulých let přednostně, nebo jen ony. */
export type PhotoMemories = "off" | "first" | "only";

export interface PhotoItem {
  /** media-source://…, adresa obrázku, nebo id entity. */
  id: string;
  kind: "media" | "url" | "entity";
  title: string;
  /** Název složky (album). */
  folder: string;
  /** Datum pořízení a místo z EXIF (jen když je chce popisek nebo vzpomínky). */
  taken?: Date;
  lat?: number;
  lon?: number;
  exifDone?: boolean;
}

export interface PhotoSourceConfig {
  folder?: string | string[];
  subfolders?: boolean;
  photos?: string[];
  /** Pořadí fotek (`order` je pořadí částí karty). */
  sort?: PhotoOrder;
  /** Datum z fotky (EXIF), jinak z názvu. */
  exif_date?: boolean;
  /** Místo pořízení jako zóna HA v popisku. */
  show_place?: boolean;
  memories?: PhotoMemories;
}

export const LOCAL_MEDIA = "media-source://media_source/local/";
const MAX_PHOTOS = 3000;
const MAX_FOLDERS = 200;
const MAX_DEPTH = 5;
const IMAGE_FILE = /\.(jpe?g|png|webp|gif|avif|bmp|svg)$/i;

/** „Dovolena/Italie“ → media-source cesta; hotovou cestu nechá být. */
export function folderId(path: string): string {
  const p = path.trim();
  if (p.startsWith("media-source://")) return p;
  return LOCAL_MEDIA + p.replace(/^\/+/, "").replace(/^media\//, "");
}

export function folderList(c: PhotoSourceConfig | undefined): string[] {
  const raw = Array.isArray(c?.folder) ? c!.folder : typeof c?.folder === "string" ? [c.folder] : [];
  return raw.filter((x): x is string => typeof x === "string" && !!x.trim()).map(folderId);
}

export function photoList(c: PhotoSourceConfig | undefined): string[] {
  return Array.isArray(c?.photos) ? c!.photos.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim()) : [];
}

/** Je text id entity s obrázkem? */
export function isPhotoEntity(id: string): boolean {
  return /^(image|camera|person)\.[a-z0-9_]+$/.test(id);
}

const fileTitle = (path: string): string => {
  const last = path.split(/[?#]/)[0].replace(/\/+$/, "").split("/").pop() ?? "";
  try {
    return decodeURIComponent(last).replace(IMAGE_FILE, "");
  } catch {
    return last.replace(IMAGE_FILE, "");
  }
};

const isImage = (m: MediaItem): boolean => !m.can_expand && (m.media_class === "image" || IMAGE_FILE.test(m.media_content_id));

/** Fotky ze složek v Médiích HA (do hloubky MAX_DEPTH). */
export async function collectFolders(hass: HomeAssistant | undefined, roots: string[], subfolders = true): Promise<PhotoItem[]> {
  const out: PhotoItem[] = [];
  const seen = new Set<string>();
  let folders = 0;
  const walk = async (id: string, depth: number): Promise<void> => {
    if (seen.has(id) || folders >= MAX_FOLDERS || out.length >= MAX_PHOTOS) return;
    seen.add(id);
    folders++;
    const dir = await browseMedia(hass, id);
    for (const m of dir?.children ?? []) {
      if (out.length >= MAX_PHOTOS) return;
      if (isImage(m)) out.push({ id: m.media_content_id, kind: "media", title: fileTitle(m.title || m.media_content_id), folder: dir!.title ?? "" });
      else if (m.can_expand && subfolders && depth < MAX_DEPTH) await walk(m.media_content_id, depth + 1);
    }
  };
  for (const r of roots) await walk(r, 0);
  return out;
}

/** Vlastní seznam: adresy, jednotlivé soubory z Médií a entity s obrázkem. */
export function listItems(hass: HomeAssistant | undefined, list: string[]): PhotoItem[] {
  return list.map((id) => {
    if (isPhotoEntity(id)) return { id, kind: "entity", title: String(hass?.states?.[id]?.attributes?.friendly_name ?? id.split(".")[1]), folder: "" };
    const media = id.startsWith("media-source://");
    const parts = id.split(/[?#]/)[0].split("/").filter(Boolean);
    return { id, kind: media ? "media" : "url", title: fileTitle(id), folder: media && parts.length > 3 ? fileTitle(parts[parts.length - 2]) : "" };
  });
}

/** Datum pořízení z názvu souboru (IMG_20260715_…, 2026-07-15 …, PXL_20260715…). */
export function dateFromName(name: string): Date | undefined {
  const m = /(?<!\d)(19\d\d|20\d\d)[-_. ]?(0[1-9]|1[0-2])[-_. ]?(0[1-9]|[12]\d|3[01])(?!\d{3})/.exec(name);
  if (!m) return undefined;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : undefined;
}

/** Datum pořízení: z fotky (EXIF), jinak z názvu souboru nebo složky. */
export function photoDate(p: PhotoItem, exif = true): Date | undefined {
  return (exif ? p.taken : undefined) ?? dateFromName(p.title) ?? dateFromName(p.folder);
}

/** Před kolika lety byla fotka pořízena v tomto týdnu (±3 dny); jinak undefined. */
export function memoryYears(date: Date | undefined, today: Date = new Date()): number | undefined {
  if (!date) return undefined;
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  // Kolem Silvestra patří výročí i do sousedního roku.
  for (const y of [today.getFullYear(), today.getFullYear() - 1, today.getFullYear() + 1]) {
    const diff = Math.abs(Math.round((new Date(y, date.getMonth(), date.getDate()).getTime() - now) / 86_400_000));
    const years = y - date.getFullYear();
    if (diff <= 3 && years >= 1) return years;
  }
  return undefined;
}

/** Přednostně: dvě vzpomínky, jedna jiná. Bez vzpomínek zůstane pořadí beze změny. */
export function withMemories(list: PhotoItem[], mode: PhotoMemories | undefined, today: Date = new Date()): PhotoItem[] {
  if (mode !== "first" && mode !== "only") return list;
  const mem = list.filter((p) => memoryYears(photoDate(p), today) !== undefined);
  if (!mem.length) return list;
  if (mode === "only") return mem;
  const rest = list.filter((p) => !mem.includes(p));
  const out: PhotoItem[] = [];
  while (mem.length || rest.length) out.push(...mem.splice(0, 2), ...rest.splice(0, 1));
  return out;
}

export function orderPhotos(items: PhotoItem[], order: PhotoOrder = "random", random: () => number = Math.random): PhotoItem[] {
  const list = [...items];
  // Jak je v seznamu (vlastní pořadí úchytem ⠿).
  if (order === "list") return list;
  if (order === "random") {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  list.sort((a, b) => `${a.folder}/${a.title}`.localeCompare(`${b.folder}/${b.title}`, undefined, { numeric: true }));
  return order === "reverse" ? list.reverse() : list;
}

/** Adresa obrázku k zobrazení (media-source se podepíše, entita dá svůj aktuální obrázek). */
export async function photoUrl(hass: HomeAssistant | undefined, p: PhotoItem): Promise<string | undefined> {
  if (p.kind === "media") return resolveMedia(hass, p.id);
  if (p.kind === "url") return p.id;
  const st = hass?.states?.[p.id];
  const pic = st?.attributes?.entity_picture;
  if (!st || st.state === "unavailable" || typeof pic !== "string") return undefined;
  // Obrázek entity se mění pod stejnou adresou: stav (čas poslední změny) vynutí nové načtení.
  return p.id.startsWith("camera.") ? `${pic}${pic.includes("?") ? "&" : "?"}_vi=${Math.floor(Date.now() / 10_000)}` : pic;
}

export interface Shown {
  item: PhotoItem;
  url: string;
}

const RELOAD_MS = 30 * 60_000;
/** Data pořízení přečtená z fotek se pamatují v prohlížeči, ať se soubory nečtou znovu. */
const EXIF_STORE = "vi-photo-exif";
const EXIF_SCAN = 500;

const exifCache = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(EXIF_STORE) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
};

export class PhotoPlayer {
  hass?: HomeAssistant;
  items: PhotoItem[] = [];
  index = 0;
  paused = false;
  /** "loading" při prvním načtení, "empty" = žádná fotka, "failed" = nejde zobrazit. */
  status: "idle" | "loading" | "ready" | "empty" | "failed" = "idle";
  shown?: Shown;
  private key = "";
  private config: PhotoSourceConfig = {};
  private interval = 20;
  private loadedAt = 0;
  private timer?: number;
  private seq = 0;
  private views = new Set<object>();
  private listeners = new Set<() => void>();

  /** Všechny nalezené fotky v nastaveném pořadí (bez zúžení na vzpomínky). */
  private found: PhotoItem[] = [];

  /** Datum pořízení se čte z fotek (popisek, vzpomínky). */
  get exifDate(): boolean {
    return !!this.config.exif_date;
  }

  get showPlace(): boolean {
    return !!this.config.show_place;
  }

  get memories(): boolean {
    return this.config.memories === "first" || this.config.memories === "only";
  }

  private arrange(found: PhotoItem[]): PhotoItem[] {
    this.found = orderPhotos(found, this.config.sort);
    if (this.exifDate && this.memories) {
      const cache = exifCache();
      for (const p of this.found) if (cache[p.id]) p.taken = new Date(cache[p.id]);
    }
    return withMemories(this.found, this.config.memories);
  }

  /** Vzpomínky s datem z fotky: fotky bez data v názvu se na pozadí přečtou (po jedné) a pořadí se upraví. */
  private async scan(key: string): Promise<void> {
    if (!this.exifDate || !this.memories) return;
    const cache = exifCache();
    const todo = this.found.filter((p) => p.kind !== "entity" && !(p.id in cache) && !dateFromName(p.title)).slice(0, EXIF_SCAN);
    let read = 0;
    for (const p of todo) {
      if (key !== this.key || !this.views.size) break;
      const url = await photoUrl(this.hass, p);
      const info = url ? await readExif(url) : undefined;
      if (!info) continue;
      p.taken = info.taken;
      cache[p.id] = info.taken?.getTime() ?? 0;
      read++;
    }
    if (!read || key !== this.key) return;
    try {
      localStorage.setItem(EXIF_STORE, JSON.stringify(cache));
    } catch {
      /* plné úložiště */
    }
    const current = this.shown?.item.id;
    this.items = withMemories(this.found, this.config.memories);
    this.index = Math.max(0, this.items.findIndex((x) => x.id === current));
    this.emit();
  }

  /** Datum a místo právě zobrazené fotky; po přečtení se popisek překreslí. */
  private async describe(shown: Shown): Promise<void> {
    const p = shown.item;
    if (p.exifDone || p.kind === "entity" || !(this.exifDate || this.showPlace)) return;
    p.exifDone = true;
    const info = await readExif(shown.url);
    if (!info) return;
    Object.assign(p, info);
    if (this.shown === shown) this.emit();
  }

  configure(config: PhotoSourceConfig, interval: number): void {
    const key = JSON.stringify([folderList(config), photoList(config), config.subfolders !== false, config.sort ?? "random", config.memories ?? "off", !!config.exif_date]);
    const looked = this.showPlace || this.exifDate;
    this.config = config;
    const secs = Math.max(3, Number(interval) || 20);
    const retime = secs !== this.interval;
    this.interval = secs;
    if (key !== this.key) {
      this.key = key;
      this.items = [];
      this.index = 0;
      this.shown = undefined;
      this.status = "idle";
      this.loadedAt = 0;
      this.seq++;
      this.emit();
      void this.start();
    } else {
      if (retime) this.schedule();
      // Právě zapnutý popisek z fotky se doplní hned.
      if (!looked && this.shown) void this.describe(this.shown);
    }
  }

  get seconds(): number {
    return this.interval;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    this.listeners.forEach((f) => f());
  }

  /** Časovač běží, jen dokud je aspoň jedno zobrazení vidět. */
  setVisible(view: object, visible: boolean): void {
    const had = this.views.size > 0;
    if (visible) this.views.add(view);
    else this.views.delete(view);
    if (this.views.size > 0 && !had) {
      if (this.status === "idle") void this.start();
      else if (this.status === "failed") void this.show(this.index + 1, 1);
      else this.schedule();
    } else if (!this.views.size) this.stop();
  }

  setPaused(v: boolean): void {
    if (v === this.paused) return;
    this.paused = v;
    this.schedule();
    this.emit();
  }

  private stop(): void {
    if (this.timer !== undefined) window.clearTimeout(this.timer);
    this.timer = undefined;
  }

  private schedule(): void {
    this.stop();
    if (this.paused || !this.views.size || this.status !== "ready") return;
    // Jedna statická fotka se neobnovuje; jedna entita (kamera, image) ano.
    if (this.items.length < 2 && this.items[0]?.kind !== "entity") return;
    this.timer = window.setTimeout(() => void this.next(), this.interval * 1000);
  }

  async start(): Promise<void> {
    if (!this.hass || this.status === "loading") return;
    const roots = folderList(this.config);
    const own = photoList(this.config);
    if (!roots.length && !own.length) {
      this.status = "empty";
      this.emit();
      return;
    }
    this.status = "loading";
    const seq = this.seq;
    const found = [...(await collectFolders(this.hass, roots, this.config.subfolders !== false)), ...listItems(this.hass, own)];
    if (seq !== this.seq) return;
    this.items = this.arrange(found);
    this.loadedAt = Date.now();
    this.index = 0;
    if (!this.items.length) {
      this.status = "empty";
      this.emit();
      return;
    }
    const key = this.key;
    await this.show(0, 1);
    void this.scan(key);
  }

  /** Nové fotky ve složce se objeví samy (seznam se po půl hodině načte znovu). */
  private async reload(): Promise<void> {
    if (Date.now() - this.loadedAt < RELOAD_MS || !folderList(this.config).length) return;
    this.loadedAt = Date.now();
    const seq = this.seq;
    const found = [...(await collectFolders(this.hass, folderList(this.config), this.config.subfolders !== false)), ...listItems(this.hass, photoList(this.config))];
    if (seq !== this.seq || !found.length) return;
    const current = this.shown?.item.id;
    this.items = this.arrange(found);
    this.index = Math.max(0, this.items.findIndex((x) => x.id === current));
  }

  async next(): Promise<void> {
    await this.reload();
    await this.show(this.index + 1, 1);
  }

  async prev(): Promise<void> {
    await this.show(this.index - 1, -1);
  }

  /** Zobrazí fotku; když nejde načíst, zkusí další (nejvýš 5×). */
  private async show(at: number, dir: 1 | -1): Promise<void> {
    this.stop();
    const n = this.items.length;
    if (!n) return;
    const seq = ++this.seq;
    for (let tries = 0; tries < Math.min(5, n); tries++) {
      const i = (((at + tries * dir) % n) + n) % n;
      const url = await photoUrl(this.hass, this.items[i]);
      const ok = !!url && (await preload(url));
      if (seq !== this.seq) return;
      if (ok) {
        this.index = i;
        this.shown = { item: this.items[i], url: url! };
        this.status = "ready";
        this.emit();
        this.schedule();
        void this.describe(this.shown);
        // Přednačíst jen další fotku (slabý tablet).
        if (n > 1) void photoUrl(this.hass, this.items[(i + 1) % n]).then((u) => {
          if (u && this.items[(i + 1) % n]?.kind !== "entity") void preload(u);
        });
        return;
      }
    }
    this.status = "failed";
    this.emit();
    if (this.views.size) this.timer = window.setTimeout(() => void this.show(at + 1, 1), 30_000);
  }
}

/** Obrázek se ukáže až po načtení, ať neproblikne prázdné místo. */
export function preload(url: string): Promise<boolean> {
  if (typeof Image === "undefined") return Promise.resolve(true);
  return new Promise((done) => {
    const img = new Image();
    const t = window.setTimeout(() => done(false), 20_000);
    const end = (ok: boolean) => {
      window.clearTimeout(t);
      done(ok);
    };
    img.onload = () => end(true);
    img.onerror = () => end(false);
    img.src = url;
  });
}
