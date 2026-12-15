// Soubory, které dodává integrace Vi (vestavěná fotka bazénu…): složka vi.js (např. /vi_static/), nic se nestahuje
// z internetu. Ukázka (frontend/demo) nastaví vlastní základ přes globalThis.VI_ASSET_BASE.
export function viAsset(path: string): string {
  const own = (globalThis as { VI_ASSET_BASE?: unknown }).VI_ASSET_BASE;
  const base = typeof own === "string" ? own : import.meta.url.replace(/[^/?#]*([?#].*)?$/, "");
  return `${base}${path}`;
}

/** Obrázek od Vi s číslem verze sestavení (z adresy vi.js): po aktualizaci ho prohlížeč nevezme ze staré mezipaměti. */
export function viFresh(url: string): string {
  const v = /\?v=[^#]+/.exec(import.meta.url)?.[0];
  return v && url.includes("/vi_static/") && !url.includes("?") ? `${url}${v}` : url;
}
