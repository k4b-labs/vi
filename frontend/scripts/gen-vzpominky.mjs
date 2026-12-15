// Zkušební fotky pro vzpomínky a údaje z fotky (návrh 41): z kreslených obrázků v demo/foto udělá fotky s názvem
// bez data (IMG_0001…), datem pořízení v EXIF kolem dnešního dne v minulých letech a polohou.
// Spuštění: node scripts/gen-vzpominky.mjs <cílová složka> <zeměpisná šířka> <zeměpisná délka>
// Za několik dní „tento týden“ uplyne – spustit znovu.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { withExif } from "./exif-seg.mjs";

const [out, lat, lon] = process.argv.slice(2);
if (!out) throw new Error("chybí cílová složka");
const src = join(dirname(fileURLToPath(import.meta.url)), "..", "demo", "foto");
mkdirSync(out, { recursive: true });

const stamp = (years, days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear() - years}:${p(d.getMonth() + 1)}:${p(d.getDate())} 12:00:00`;
};
const place = lat && lon ? { lat: Number(lat), lon: Number(lon) } : {};
const LIST = [
  ["IMG_0001", "Dovolená u moře/IMG_20260715_090500", { date: stamp(3, 0), ...place }],
  ["IMG_0002", "Zahrada/2026-05-02 jaro", { date: stamp(1, 1), ...place }],
  // Mimo týden a bez polohy.
  ["IMG_0003", "Zahrada/2026-10-11 podzim", { date: stamp(2, 90) }],
  ["IMG_0004", "Dovolená u moře/IMG_20260714_183000", { date: stamp(2, 150) }],
];
for (const [name, from, info] of LIST) {
  const file = join(out, `${name}.jpg`);
  writeFileSync(file, withExif(readFileSync(join(src, `${from}.jpg`)), info));
  console.log(file);
}
