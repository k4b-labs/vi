// Bazén se schématem (návrh 36, body 1 a 7): tenká podtřída karty Topení, stejně jako Energie. Karta Bazén ji
// vykreslí místo sebe, když má `schema: pipes` (potrubí jako Topení) nebo `schema: image` (fotka s hodnotami a
// cestami jako Energie). `schema: none` (výchozí) = karta Bazén jako dřív. Části bazénu jsou ve sdíleném
// schématu (parts/heat-schema.ts: pool, pump, filter; ohřev = tepelné čerpadlo source).
import { ViHeatingCard, type HeatPartConfig, type ImgMark, ICON_CHOICES_POOL, runEntity } from "./vi-heating-card";
import { viAsset } from "../core/assets";
import { poolDevices, deviceKind, poolSensors, type PoolCardConfig } from "./vi-pool-card";

export const POOL_SCHEMA_TYPE = "vi-pool-schema";
export const POOL_SCHEMA_EDITOR = "vi-pool-schema-editor";

/** Schéma Bazénu: none = karta Bazén, pipes = potrubí (Topení), image = fotka (Energie). */
export type PoolSchema = "none" | "pipes" | "image";

export function poolSchema(c: { schema?: unknown } | undefined): PoolSchema {
  return c?.schema === "pipes" || c?.schema === "image" ? c.schema : "none";
}

/**
 * Výchozí části schématu z nastavení karty Bazén (nic se nezadává dvakrát): bazén s teplotou vody a měřením,
 * filtrační čerpadlo, filtr a ohřev. Okruh se propojí sám (poolLinks).
 */
export function poolSchemaParts(c: PoolCardConfig): HeatPartConfig[] {
  const dev = poolDevices(c);
  const pump = dev.find((d) => deviceKind(d) === "pump");
  const heater = dev.find((d) => deviceKind(d) === "heater");
  const lines = poolSensors(c)
    .slice(0, 2)
    .map((s) => ({ entity: s.entity }));
  const run = pump?.entity ? { entity: pump.entity } : undefined;
  const parts: HeatPartConfig[] = [
    { id: "pump", type: "pump", x: 20, y: 170, ...(pump ? { name: pump.name, run, switch: /^(switch|input_boolean|light)\./.test(pump.entity) ? { entity: pump.entity } : undefined } : {}) },
    { id: "filter", type: "filter", x: 190, y: 170, ...(run ? { run } : {}) },
    { id: "heat", type: "source", icon: "vi:pool-heat-pump", x: 350, y: 150, ...(heater ? { name: heater.name, run: { entity: heater.entity } } : {}), ...(c.heat_power_entity ? { value: { entity: c.heat_power_entity } } : {}) },
    { id: "pool", type: "pool", x: 570, y: 130, name: c.water_name, ...(c.water_entity ? { value: { entity: c.water_entity } } : {}), ...(lines.length ? { lines } : {}), ...(run ? { run } : {}) },
  ];
  return parts.map((p) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) as unknown as HeatPartConfig);
}

/** Vestavěná fotka bazénu (dodá ji integrace Vi): zhasnuto a se světly. */
export const POOL_PHOTO = "bazen/bazen.jpg";
export const POOL_PHOTO_LIT = "bazen/bazen-svetla.jpg";

type SchemaCfg = PoolCardConfig & { parts?: HeatPartConfig[]; marks?: ImgMark[]; image?: string; image_on?: string; image_on_entity?: string; photo?: "builtin" | "own" };

/** Vestavěná fotka, dokud uživatel nezvolí vlastní. */
export function poolBuiltinPhoto(c: { photo?: unknown }): boolean {
  return c.photo !== "own";
}

/**
 * Hotové rozmístění na vestavěné fotce (návrh 36, bod 2): teplota vody u plovoucího teploměru, ohřev u tepelného
 * čerpadla vpravo, měření vody u kraje bazénu. Uživatel je pak může posunout (uloží se jako vlastní).
 */
export function poolBuiltinMarks(c: PoolCardConfig, parts: HeatPartConfig[]): ImgMark[] {
  const has = (id: string) => parts.some((p) => p.id === id && (p.value?.entity || runEntity(p.run)));
  const marks: ImgMark[] = [];
  if (has("pool")) marks.push({ id: "m-water", part: "pool", x: 61.4, y: 58 });
  if (has("heat")) marks.push({ id: "m-heat", part: "heat", x: 79.5, y: 37 });
  const spots: [number, number][] = [[39, 68], [26, 60], [50, 74]];
  poolSensors(c)
    .slice(0, spots.length)
    .forEach((s, i) => marks.push({ id: `m-s${i + 1}`, own: true, entity: s.entity, x: spots[i][0], y: spots[i][1] }));
  return marks;
}

/** Nastavení pro schéma: schéma Topení `auto` (potrubí) nebo `image`, části z karty Bazén, když vlastní nejsou. */
export function poolSchemaConfig(c: SchemaCfg): Record<string, unknown> {
  const parts = Array.isArray(c.parts) && c.parts.length ? c.parts : poolSchemaParts(c);
  const img = poolSchema(c) === "image";
  const out: Record<string, unknown> = { ...c, type: `custom:${POOL_SCHEMA_TYPE}`, schema: img ? "image" : "auto", parts };
  if (img && poolBuiltinPhoto(c)) {
    out.image = viAsset(POOL_PHOTO);
    out.image_on = viAsset(POOL_PHOTO_LIT);
    out.image_on_entity = c.image_on_entity ?? poolDevices(c).find((d) => deviceKind(d) === "light")?.entity;
    if (!(Array.isArray(c.marks) && c.marks.length)) out.marks = poolBuiltinMarks(c, parts);
  }
  return out;
}

/** Ze změny v editoru schématu zpět do nastavení Bazénu: vestavěné cesty k fotkám se neukládají. */
export function poolFromSchema(cfg: Record<string, unknown>, type: string): Record<string, unknown> {
  const next: Record<string, unknown> = { ...cfg, type, schema: cfg.schema === "image" ? "image" : "pipes" };
  if (poolBuiltinPhoto(next)) {
    // Zapsaná vlastní cesta = vlastní fotka.
    if (typeof next.image === "string" && next.image && next.image !== viAsset(POOL_PHOTO)) next.photo = "own";
    else delete next.image;
    if (next.image_on === viAsset(POOL_PHOTO_LIT)) delete next.image_on;
  }
  return next;
}

export class ViPoolSchema extends ViHeatingCard {
  protected pushTiles(): boolean {
    return true;
  }

  /** Texty Bazénu mají přednost (klíč s příponou _pool), jinak texty Topení. */
  protected t(key: string, vars?: Record<string, string>): string {
    const e = `${key}_pool`;
    const v = super.t(e, vars);
    return v && v !== e ? v : super.t(key, vars);
  }

  /** Fotka jen u schématu Obrázek; Potrubí se chová přesně jako Topení. */
  protected defaultIconChoices(): string[] {
    return ICON_CHOICES_POOL;
  }

  protected imageAllowed(): boolean {
    return (this.config as { schema?: string } | undefined)?.schema === "image";
  }

  static getConfigElement(): HTMLElement {
    return document.createElement(POOL_SCHEMA_EDITOR);
  }
}
