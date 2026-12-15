// Údaje EXIF do zkušebních fotek a testů: datum pořízení a (volitelně) poloha. Jen to, co karta čte.
export function exifSegment({ date, lat, lon }) {
  const le = true;
  const gps = typeof lat === "number" && typeof lon === "number";
  const buf = new ArrayBuffer(256);
  const v = new DataView(buf);
  const text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  const entry = (at, tag, type, count, value) => {
    v.setUint16(at, tag, le);
    v.setUint16(at + 2, type, le);
    v.setUint32(at + 4, count, le);
    if (typeof value === "string") text(at + 8, value);
    else v.setUint32(at + 8, value, le);
  };
  // TIFF hlavička, hlavní adresář (8), EXIF (38), datum (56), GPS (80), stupně (134 a 158).
  text(0, "II");
  v.setUint16(2, 42, le);
  v.setUint32(4, 8, le);
  v.setUint16(8, gps ? 2 : 1, le);
  entry(10, 0x8769, 4, 1, 38);
  if (gps) entry(22, 0x8825, 4, 1, 80);
  v.setUint16(38, 1, le);
  entry(40, 0x9003, 2, 20, 56);
  text(56, date);
  if (gps) {
    v.setUint16(80, 4, le);
    entry(82, 1, 2, 2, lat < 0 ? "S" : "N");
    entry(94, 2, 5, 3, 134);
    entry(106, 3, 2, 2, lon < 0 ? "W" : "E");
    entry(118, 4, 5, 3, 158);
    [
      [134, Math.abs(lat)],
      [158, Math.abs(lon)],
    ].forEach(([at, deg]) => {
      const d = Math.floor(deg);
      const m = Math.floor((deg - d) * 60);
      const s = Math.round(((deg - d) * 60 - m) * 60 * 1000);
      [d, 1, m, 1, s, 1000].forEach((n, i) => v.setUint32(at + i * 4, n, le));
    });
  }
  const tiff = new Uint8Array(buf, 0, gps ? 182 : 80);
  const out = new Uint8Array(10 + tiff.length);
  out.set([0xff, 0xe1, (tiff.length + 8) >> 8, (tiff.length + 8) & 255, 0x45, 0x78, 0x69, 0x66, 0, 0]);
  out.set(tiff, 10);
  return out;
}

/** Vloží EXIF hned za začátek JPEG. */
export function withExif(jpeg, info) {
  const seg = exifSegment(info);
  const out = new Uint8Array(jpeg.length + seg.length);
  out.set(jpeg.subarray(0, 2));
  out.set(seg, 2);
  out.set(jpeg.subarray(2), 2 + seg.length);
  return out;
}
