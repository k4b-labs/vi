// Vestavěná fotka domu pro kartu Energie (schéma Obrázek bez vlastní fotky), jako vestavěná fotka Bazénu.
// Cesty toků a značky jsou předem rozmístěné na fotce; přiřadí se k částem karty podle druhu
// (1. a 2. FVE, síť, střídač, baterie, dům, 1.–3. spotřebič). Vlastní cesty a značky mají přednost.
import { viAsset } from "../core/assets";

export const ENERGY_PHOTO = "fve/dum-fve.jpg";

type Slot = "s1" | "s2" | "grid" | "inv" | "bat" | "home" | "ev" | "pool" | "hp";
const FLOWS: { id: string; part: Slot; points: number[][] }[] = [
  { id: "f1", part: "s1", points: [[41.2, 24.4], [32.3, 29.7], [25.5, 29.7], [24.7, 56.7]] },
  { id: "f2", part: "s2", points: [[54.3, 18.9], [41.2, 27.2], [32.8, 31.4], [26.2, 31.4], [25.1, 56.7]] },
  { id: "f3", part: "grid", points: [[8.6, 10.0], [24.9, 25.8], [23.8, 26.7], [23.6, 56.7]] },
  { id: "f4", part: "bat", points: [[25.2, 61.9], [29.7, 66.1]] },
  { id: "f5", part: "ev", points: [[24.0, 63.9], [26.0, 65.3], [25.7, 73.3], [22.4, 74.4]] },
  { id: "f6", part: "home", points: [[25.2, 60.0], [35.7, 60.0], [38.5, 65.3]] },
  { id: "f7", part: "hp", points: [[34.3, 60.0], [37.1, 65.3], [38.9, 77.8]] },
  { id: "f8", part: "pool", points: [[38.5, 65.3], [44.6, 72.2], [76.9, 58.3], [84.9, 58.6]] },
];
const MARKS: { id: string; part: Slot | "type:pv"; x: number; y: number }[] = [
  { id: "m1", part: "type:pv", x: 48.1, y: 12.8 },
  { id: "m2", part: "grid", x: 13.0, y: 7.2 },
  { id: "m3", part: "inv", x: 19.9, y: 55.3 },
  { id: "m4", part: "bat", x: 34.3, y: 85.0 },
  { id: "m5", part: "ev", x: 13.0, y: 88.9 },
  { id: "m6", part: "home", x: 52.2, y: 41.7 },
  { id: "m7", part: "hp", x: 49.5, y: 88.9 },
  { id: "m8", part: "pool", x: 68.7, y: 70.1 },
];

type Cfg = { schema?: unknown; image?: unknown; parts?: unknown; flows?: unknown; marks?: unknown };

/** Doplní vestavěnou fotku (a rozmístění), když je schéma Obrázek bez vlastní fotky. Jinak vrátí nastavení beze změny. */
export function energyPhotoConfig<T extends Cfg>(c: T): T {
  if (!c || typeof c !== "object" || c.schema !== "image" || (typeof c.image === "string" && c.image)) return c;
  const parts = (Array.isArray(c.parts) ? c.parts : []).filter((p): p is { id: string; type: string } => !!p && typeof p === "object" && typeof (p as { id?: unknown }).id === "string");
  const nth = (type: string, n = 0) => parts.filter((p) => p.type === type)[n]?.id;
  const slot: Record<string, string | undefined> = {
    s1: nth("pv"), s2: nth("pv", 1), grid: nth("grid"), inv: nth("inverter"), bat: nth("battery"), home: nth("home"),
    ev: nth("load"), pool: nth("load", 1), hp: nth("load", 2), "type:pv": nth("pv") ? "type:pv" : undefined,
  };
  const out: T = { ...c, image: viAsset(ENERGY_PHOTO) };
  if (!(Array.isArray(c.flows) && c.flows.length)) out.flows = FLOWS.filter((f) => slot[f.part]).map((f) => ({ ...f, part: slot[f.part] }));
  if (!(Array.isArray(c.marks) && c.marks.length)) out.marks = MARKS.filter((m) => slot[m.part]).map((m) => ({ ...m, part: slot[m.part] }));
  return out;
}
