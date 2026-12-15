// Sdílený díl: hledání entit pro výběr v editoru (bez prvků ha-*).
import type { HassEntity, HomeAssistant } from "./types";

export interface EntityOption {
  entityId: string;
  name: string;
  domain: string;
  /** Název místnosti (z entity, jinak ze zařízení), nebo "". */
  area: string;
}

/** Místnost entity: přímo u entity, jinak u jejího zařízení. */
export function entityArea(hass: HomeAssistant | undefined, entityId: string): string {
  const reg = hass?.entities?.[entityId];
  const areaId = reg?.area_id || (reg?.device_id ? hass?.devices?.[reg.device_id]?.area_id : undefined);
  return (areaId && hass?.areas?.[areaId]?.name) || "";
}

export function entityName(entity: HassEntity | undefined, entityId: string): string {
  const name = entity?.attributes?.friendly_name;
  return typeof name === "string" && name.trim() ? name : entityId;
}

/** Odstraní diakritiku a velká písmena, aby „svetlo“ našlo „Světlo“. */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Najde entity podle názvu, ID nebo místnosti (všechna slova hledání musí sedět).
 * domains: povolené domény (prázdné = všechny). Výsledek je seřazený podle názvu.
 */
export function filterEntities(
  hass: HomeAssistant | undefined,
  query: string,
  domains: string[] = [],
  limit = 50,
): EntityOption[] {
  if (!hass?.states) return [];
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const out: EntityOption[] = [];
  for (const [entityId, entity] of Object.entries(hass.states)) {
    const domain = entityId.split(".")[0];
    if (domains.length && !domains.includes(domain)) continue;
    const name = entityName(entity, entityId);
    const area = entityArea(hass, entityId);
    const haystack = normalize(`${name} ${entityId} ${area}`);
    if (words.every((w) => haystack.includes(w))) out.push({ entityId, name, domain, area });
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out.slice(0, limit);
}

/** Vrátí konfiguraci bez prázdných hodnot, aby YAML obsahoval jen to, co uživatel nastavil. */
export function cleanConfig<T extends Record<string, unknown>>(config: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(config)) {
    if (value === undefined || value === null || value === "") continue;
    out[key] = value;
  }
  return out as T;
}
