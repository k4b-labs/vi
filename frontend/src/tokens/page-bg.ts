// Pozadí dashboardu z Nastavení Vi (Vzhled → Pozadí). HA kreslí pozadí zobrazení z proměnné
// --lovelace-background (ověřeno v HA 2026.11), motor tokenů ji nastaví, jen když je pozadí zvolené.
// Obrázek smí být jen z HA (adresa začínající /, např. /local/obyvak.jpg): žádné požadavky na internet.
import type { TokenValues } from "./tokens";

/** Adresa obrázku je z HA (ne z internetu). */
export const isLocalUrl = (bg: string): boolean =>
  [...bg.matchAll(/url\(\s*['"]?\s*([^'")\s]*)/gi)].every((m) => m[1].startsWith("/") && !m[1].startsWith("//"));

/** Výsledné CSS pozadí (s ztmavením) nebo undefined, když se pozadí HA nemění. */
export function pageBackground(values: TokenValues): string | undefined {
  const bg = values["page-bg"]?.trim();
  if (!bg || bg === "none" || !isLocalUrl(bg)) return undefined;
  const dim = Math.max(0, Math.min(0.8, Number(values["page-bg-dim"] ?? 0) || 0));
  const layer = /url\(/i.test(bg) ? `${bg} center / cover no-repeat fixed` : bg;
  return dim > 0 ? `linear-gradient(rgba(0, 0, 0, ${dim}), rgba(0, 0, 0, ${dim})) fixed, ${layer}` : layer;
}

export function pageBackgroundCss(values: TokenValues): string {
  const bg = pageBackground(values);
  return bg ? `html:root { --lovelace-background: ${bg} !important; }` : "";
}
