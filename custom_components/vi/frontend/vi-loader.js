// Zavaděč Vi (24. 11. 2026): načte vi.js v aktuální verzi i bez restartu HA.
// Verze je v malém souboru version.txt (zapíše ho integrace při startu a skript nasazení), který se
// pokaždé čte bez mezipaměti; velký vi.js se tak stáhne znovu jen po změně, jinak z mezipaměti.
const here = new URL(import.meta.url);
let v = here.searchParams.get("v") || "";
try {
  const r = await fetch(new URL("version.txt", here), { cache: "no-store" });
  if (r.ok) v = (await r.text()).trim() || v;
} catch (e) {
  // bez spojení: verze z adresy zavaděče
}
await import(new URL("vi.js?v=" + encodeURIComponent(v), here).href);
