// LED pásek: entity zařízení (WLED a podobné), segmenty a druh efektu pro náhled (průzkum docs/vyzkum/led-pasek.md).
import { deviceSiblings } from "../parts/device-info";
import { lightLook } from "./light-look";
import type { HassEntity, HomeAssistant } from "./types";

export interface StripSegment {
  entity: string;
  name?: string;
  /** Rychlost, intenzita (number, 0–255) a paleta (select) tohoto segmentu. */
  speed_entity?: string;
  intensity_entity?: string;
  palette_entity?: string;
  /** Číslo segmentu ve WLED (od 0); jen u nalezených, do nastavení se neukládá. */
  no?: number;
}

export interface StripFound {
  /** Hlavní světlo celého pásku: jen zapnout a jas. */
  master?: string;
  segments: StripSegment[];
  speed?: string;
  intensity?: string;
  palette?: string;
  preset?: string;
  playlist?: string;
  nightlight?: string;
  sound?: string;
  reverse?: string;
  freeze?: string;
  current?: string;
}

/** Číslo segmentu z ID entity („…_segment_2_speed“); bez čísla je to segment 0. */
export function segmentNo(id: string): number {
  const o = id.slice(id.indexOf(".") + 1);
  const m = /segment_?(\d+)/.exec(o);
  return m ? Number(m[1]) : 0;
}

type Key = "speed" | "intensity" | "palette" | "reverse" | "freeze";
const SEG_KEYS: Record<string, [string, Key]> = {
  speed: ["number", "speed"],
  segment_speed: ["number", "speed"],
  intensity: ["number", "intensity"],
  segment_intensity: ["number", "intensity"],
  color_palette: ["select", "palette"],
  segment_color_palette: ["select", "palette"],
  reverse: ["switch", "reverse"],
  segment_reverse: ["switch", "reverse"],
  freeze: ["switch", "freeze"],
  segment_freeze: ["switch", "freeze"],
};
const DEV_KEYS: Record<string, [string, "preset" | "playlist" | "nightlight" | "sound" | "current"]> = {
  preset: ["select", "preset"],
  playlist: ["select", "playlist"],
  nightlight: ["switch", "nightlight"],
  audio_reactive: ["switch", "sound"],
  estimated_current: ["sensor", "current"],
};

const cache = new WeakMap<object, Map<string, StripFound>>();

/** Entity pásku téhož zařízení. Závisí jen na registru HA, proto se pamatuje, dokud se registr nezmění. */
export function stripFind(hass: HomeAssistant | undefined, entity: string | undefined): StripFound {
  const reg = hass?.entities;
  if (!reg || !entity) return { segments: [] };
  let m = cache.get(reg);
  if (!m) cache.set(reg, (m = new Map()));
  const had = m.get(entity);
  if (had) return had;
  const out = findIn(hass, entity);
  m.set(entity, out);
  return out;
}

function findIn(hass: HomeAssistant, entity: string): StripFound {
  const reg = hass.entities!;
  const sib = deviceSiblings(hass, entity);
  const out: StripFound = { segments: [] };
  const ids = [entity, ...sib];
  const key = (id: string) => String(reg[id]?.translation_key ?? "");
  const by: Record<Key, Map<number, string>> = { speed: new Map(), intensity: new Map(), palette: new Map(), reverse: new Map(), freeze: new Map() };
  for (const id of ids) {
    const dom = id.split(".")[0];
    const s = SEG_KEYS[key(id)];
    if (s && s[0] === dom) {
      const n = segmentNo(id);
      if (!by[s[1]].has(n)) by[s[1]].set(n, id);
    }
    const d = DEV_KEYS[key(id)];
    if (d && d[0] === dom) out[d[1]] ??= id;
  }
  // Segmenty umíme poznat jen u WLED: hlavní světlo má klíč main, segmenty segment a první je bez klíče.
  if (by.speed.size || by.palette.size) {
    const lights = ids.filter((id) => id.startsWith("light."));
    out.master = lights.find((id) => key(id) === "main");
    out.segments = lights
      .filter((id) => id !== out.master)
      .map((id) => ({ id, n: key(id) === "segment" ? segmentNo(id) : 0 }))
      .sort((a, b) => a.n - b.n)
      .map(({ id, n }) => ({ entity: id, no: n, speed_entity: by.speed.get(n), intensity_entity: by.intensity.get(n), palette_entity: by.palette.get(n) }));
  }
  const n0 = entity === out.master ? 0 : segmentNo(entity);
  for (const k of ["speed", "intensity", "palette", "reverse", "freeze"] as const) out[k] = by[k].get(n0);
  return out;
}

export type StripFx = "solid" | "rainbow" | "run" | "fire" | "breathe" | "twinkle" | "wave";

const FX: [StripFx, RegExp][] = [
  ["solid", /^(solid|none|static|off|plný|plna|žádný|stálá)$/],
  ["fire", /fire|candle|flame|lava|flicker|volcano|svíčk|oheň|plamen/],
  ["rainbow", /rainbow|colorloop|colorful|pride|duha|prism|spectrum/],
  ["breathe", /breath|heart|strobe|blink|puls|^fade|dých|tep/],
  ["twinkle", /twinkle|sparkle|glitter|fairy|star|dissolve|confetti|snow|solid glitter|třpyt|hvězd/],
  ["run", /chase|run|scan|wipe|sweep|theater|comet|meteor|rain|lighthouse|traffic|tetrix|sinelon|juggle|bpm|saw|android|loading|police|circus|halloween|merry|stream|honič|kometa/],
];

/** Druh pohybu pro náhled podle názvu efektu. Neznámý efekt = klidná vlna. */
export function stripFx(effect: unknown, palette?: string): StripFx {
  const e = String(effect ?? "").trim().toLowerCase();
  if (!e || e === "unknown") return "solid";
  const fx = FX.find(([, re]) => re.test(e))?.[0] ?? "wave";
  // Duhová paleta obarví i ostatní efekty (stálá barva paletu nepoužívá).
  return fx === "wave" && /rainbow|party|duha/i.test(palette ?? "") ? "rainbow" : fx;
}

export type Rgb = [number, number, number];

/** Barva světla jako RGB (rgb_color; jinak z barvy ikony); undefined = nesvítí nebo neznámá. */
export function lightRgb(st: HassEntity | undefined): Rgb | undefined {
  const a = st?.attributes?.rgb_color;
  if (Array.isArray(a) && a.length >= 3 && a.every((x) => typeof x === "number")) return [a[0], a[1], a[2]] as Rgb;
  const c = lightLook(st, true).color;
  const m = c && /^rgb\((\d+), (\d+), (\d+)\)$/.exec(c);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : undefined;
}

export const rgbCss = (c: readonly number[]): string => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

/** Barva jako odstín 0–360 a sytost 0–100 (barevné kolo). */
export function rgbHs([r, g, b]: readonly number[]): [number, number] {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (!max || !d) return [0, 0];
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round((h * 60 + 360) % 360), Math.round((d / max) * 100)];
}

/** Barva z barevného kola v plném jasu (jas řídí posuvník). */
export function hsRgb(h: number, s: number): Rgb {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * (1 - (s / 100) * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [f(5), f(3), f(1)];
}

/** Přechod: `n` barev plynule mezi zadanými body (2 nebo 3 barvy přes segmenty). */
export function blend(stops: readonly Rgb[], n: number): Rgb[] {
  if (!stops.length) return [];
  return Array.from({ length: n }, (_, i) => {
    const x = n > 1 ? (i / (n - 1)) * (stops.length - 1) : 0;
    const a = stops[Math.floor(x)];
    const b = stops[Math.min(stops.length - 1, Math.floor(x) + 1)];
    const t = x - Math.floor(x);
    return [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * t)) as Rgb;
  });
}
