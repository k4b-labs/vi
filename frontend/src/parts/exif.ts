// Sdílený díl (návrh 41, bod 5): datum pořízení a místo z fotky (EXIF v JPEG). Čte se jen začátek souboru ze
// stejného serveru (Home Assistant), nic se neposílá na internet. Nic tu nevyhodí výjimku.
import type { HomeAssistant } from "../core/types";

export interface ExifInfo {
  taken?: Date;
  lat?: number;
  lon?: number;
}

/** EXIF blok v JPEG má nejvýš 64 KB a je na začátku souboru. */
const HEAD = 128 * 1024;

export function parseExif(buf: ArrayBuffer): ExifInfo {
  try {
    const v = new DataView(buf);
    if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return {};
    let at = 2;
    while (at + 4 <= v.byteLength) {
      const marker = v.getUint16(at);
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) break;
      const size = v.getUint16(at + 2);
      if (marker === 0xffe1 && at + 10 <= v.byteLength && v.getUint32(at + 4) === 0x45786966) return tiff(v, at + 10);
      at += 2 + size;
    }
  } catch {
    /* poškozený soubor */
  }
  return {};
}

function tiff(v: DataView, base: number): ExifInfo {
  const le = v.getUint16(base) === 0x4949;
  const u16 = (o: number) => v.getUint16(base + o, le);
  const u32 = (o: number) => v.getUint32(base + o, le);
  /** Záznamy jednoho adresáře: značka → pozice záznamu. */
  const dir = (offset: number): Map<number, number> => {
    const out = new Map<number, number>();
    if (!offset || base + offset + 2 > v.byteLength) return out;
    const n = u16(offset);
    for (let i = 0; i < n; i++) {
      const e = offset + 2 + i * 12;
      if (base + e + 12 > v.byteLength) break;
      out.set(u16(e), e);
    }
    return out;
  };
  const text = (e: number): string => {
    const len = u32(e + 4);
    const from = len > 4 ? u32(e + 8) : e + 8;
    let s = "";
    for (let i = 0; i < len && base + from + i < v.byteLength; i++) {
      const c = v.getUint8(base + from + i);
      if (!c) break;
      s += String.fromCharCode(c);
    }
    return s;
  };
  /** Stupně, minuty, vteřiny (tři zlomky). */
  const degrees = (e: number): number | undefined => {
    const from = u32(e + 8);
    if (base + from + 24 > v.byteLength) return undefined;
    const part = (i: number) => u32(from + i * 8) / (u32(from + i * 8 + 4) || 1);
    return part(0) + part(1) / 60 + part(2) / 3600;
  };

  const root = dir(u32(4));
  const exif = root.has(0x8769) ? dir(u32(root.get(0x8769)! + 8)) : new Map<number, number>();
  const gps = root.has(0x8825) ? dir(u32(root.get(0x8825)! + 8)) : new Map<number, number>();
  const out: ExifInfo = {};
  const stamp = exif.get(0x9003) ?? exif.get(0x9004) ?? root.get(0x0132);
  const m = stamp !== undefined ? /^(\d{4}):(\d\d):(\d\d)(?: (\d\d):(\d\d))?/.exec(text(stamp)) : null;
  if (m && Number(m[1]) > 1900 && Number(m[2]) >= 1) out.taken = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 12), Number(m[5] ?? 0));
  const la = gps.get(2);
  const lo = gps.get(4);
  if (la !== undefined && lo !== undefined) {
    const lat = degrees(la);
    const lon = degrees(lo);
    if (lat !== undefined && lon !== undefined && (lat || lon)) {
      out.lat = text(gps.get(1) ?? la) === "S" ? -lat : lat;
      out.lon = text(gps.get(3) ?? lo) === "W" ? -lon : lon;
    }
  }
  return out;
}

/** Načte začátek souboru a vrátí jeho EXIF; undefined = soubor nejde číst. Jen vlastní server. */
export async function readExif(url: string): Promise<ExifInfo | undefined> {
  try {
    const full = new URL(url, location.href);
    if (full.origin !== location.origin) return {};
    const res = await fetch(full.href, { headers: { Range: `bytes=0-${HEAD - 1}` } });
    if (!res.ok) return undefined;
    // Server, který rozsah neumí, pošle celý soubor: přečte se jen začátek.
    const reader = res.body?.getReader();
    if (!reader) return parseExif((await res.arrayBuffer()).slice(0, HEAD));
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < HEAD) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      size += value.length;
    }
    void reader.cancel().catch(() => undefined);
    const all = new Uint8Array(size);
    let o = 0;
    for (const c of chunks) {
      all.set(c, o);
      o += c.length;
    }
    return parseExif(all.buffer);
  } catch {
    return undefined;
  }
}

/** Název zóny HA, ve které místo leží (nejmenší); mimo zóny prázdné. */
export function zoneName(hass: HomeAssistant | undefined, lat: number | undefined, lon: number | undefined): string {
  if (lat === undefined || lon === undefined) return "";
  let best = "";
  let radius = Infinity;
  for (const [id, st] of Object.entries(hass?.states ?? {})) {
    if (!id.startsWith("zone.")) continue;
    const a = st.attributes as { latitude?: number; longitude?: number; radius?: number; friendly_name?: string };
    if (typeof a.latitude !== "number" || typeof a.longitude !== "number") continue;
    const r = Number(a.radius) || 100;
    const dy = (lat - a.latitude) * 111_320;
    const dx = (lon - a.longitude) * 111_320 * Math.cos((lat * Math.PI) / 180);
    if (Math.hypot(dx, dy) <= r && r < radius) {
      radius = r;
      best = String(a.friendly_name ?? id.slice(5));
    }
  }
  return best;
}
