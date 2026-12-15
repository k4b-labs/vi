// Sdílené bloky editoru (návrh 40, 7. 12. 2026), převzaté z editoru Robota: spotřební díly (Blok 2 v Entitách,
// seznam v Rozložení, hranice v Chování) a baterie zařízení (v Entitách, hranice v Chování).
import { html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { consumableKey, deviceBattery, deviceSiblings, type ConsumablesConfig, type DeviceChipsConfig } from "../parts/device-info";
import { entityListBlock } from "./entity-list";
import type { ServiceConfig } from "../parts/service";
import type { CareConfig } from "../parts/care";
import { entityField, numberField, segmentedField, switchField, textField } from "./fields";

type T = (k: string, v?: Record<string, string>) => string;

/** Spotřební díly (Blok 2): entita, životnost, tlačítko vynulování; found = díly nalezené u zařízení (Robot). */
export function consumablesListBlock(o: {
  t: T;
  hass?: HomeAssistant;
  value: unknown;
  open: number;
  onOpen: (i: number) => void;
  found?: string[];
  hint?: string;
  onChange: (v: unknown) => void;
}): TemplateResult {
  const t = o.t;
  const label = (id: string) => {
    const k = consumableKey(id, o.hass?.entities?.[id]?.translation_key);
    return k ? t(`robot.part_${k}`) : id;
  };
  return html`${entityListBlock({
    t,
    hass: o.hass,
    title: t("robot.ed_parts"),
    hint: o.hint ?? t("robot.ed_parts_hint"),
    value: o.value,
    domains: ["sensor", "input_number", "number"],
    itemLabel: t("robot.ed_part"),
    addLabel: t("robot.ed_part_add"),
    removeLabel: t("robot.ed_part_remove"),
    open: o.open,
    onOpen: o.onOpen,
    extra: (x, put) => html`${numberField({ label: t("robot.ed_part_max"), value: x.max as number | undefined, min: 1, step: 1, onChange: (v) => put({ max: v }) })}
    ${entityField({ hass: o.hass, label: t("robot.ed_part_reset"), value: x.reset as string | undefined, domains: ["button", "input_button", "script"], onChange: (v) => put({ reset: v || undefined }) })}`,
    onChange: o.onChange,
  })}${o.found?.length ? html`<span class="hint">${t("robot.ed_parts_found", { list: o.found.map(label).join(", ") })}</span>` : nothing}`;
}

/** Rozložení: seznam dílů jen opotřebené / všechny / skrytý. */
export function consumablesShowField(t: T, c: ConsumablesConfig, set: (path: string, v: unknown) => void): TemplateResult {
  return segmentedField<"low" | "all" | "hidden">({
    label: t("robot.ed_parts_show"),
    value: c.consumables_show ?? "low",
    options: [
      { value: "low", label: t("robot.ed_show_low") },
      { value: "all", label: t("robot.ed_show_all") },
      { value: "hidden", label: t("robot.ed_show_hidden") },
    ],
    onChange: (v) => set("consumables_show", v === "low" ? undefined : v),
  });
}

/** Chování: pod kolik % je díl opotřebený. */
export function consumablesLowField(t: T, c: ConsumablesConfig, set: (path: string, v: unknown) => void): TemplateResult {
  return numberField({ label: t("robot.ed_parts_low"), value: c.consumables_low, min: 0, max: 100, step: 5, placeholder: 10, onChange: (v) => set("consumables_low", v) });
}

/** Entity: baterie zařízení (výchozí nalezená) a štítky baterie a problémů zařízení. */
export function deviceBatteryBlock(t: T, hass: HomeAssistant | undefined, entity: string | undefined, c: DeviceChipsConfig, set: (path: string, v: unknown) => void): TemplateResult {
  const b = deviceBattery(hass, entity);
  const problems = deviceSiblings(hass, entity).filter((x) => x.startsWith("binary_sensor.") && hass?.states?.[x]?.attributes?.device_class === "problem");
  const found = [...(b.entity && !c.battery_entity ? [b.entity] : []), ...problems].map((x) => String(hass?.states?.[x]?.attributes?.friendly_name ?? x));
  return html`<p class="group-title">${t("editor.device_title")}</p>
    ${switchField({ label: t("editor.device_chips"), checked: c.device_chips !== false, hint: t("editor.device_chips_hint"), onChange: (v) => set("device_chips", v ? undefined : false) })}
    ${c.device_chips !== false
      ? html`${entityField({ hass, label: t("robot.ed_battery"), value: c.battery_entity, domains: ["sensor", "input_number"], onChange: (v) => set("battery_entity", v || undefined) })}
        ${found.length ? html`<span class="hint">${t("robot.ed_found", { list: found.join(", ") })}</span>` : nothing}`
      : nothing}`;
}

/** Chování: pod kolik % je baterie slabá. */
export function batteryLowField(t: T, c: DeviceChipsConfig, set: (path: string, v: unknown) => void): TemplateResult {
  return numberField({ label: t("robot.ed_battery_low"), value: c.battery_low, min: 0, max: 100, step: 5, placeholder: 20, onChange: (v) => set("battery_low", v) });
}

/** Velikost obrázku nebo ikony v podobě Velký obrázek (koment 589; Zámek, Termostat, Spínač, Robot). */
export function pictureSizeField(o: { t: T; value: unknown; onChange: (v: number | undefined) => void }): TemplateResult {
  const v = Number(o.value);
  return numberField({
    label: o.t("editor.picture_size"),
    value: Number.isFinite(v) && v > 0 ? v : undefined,
    min: 48,
    max: 480,
    step: 4,
    placeholder: 180,
    hint: o.t("editor.picture_size_hint"),
    onChange: o.onChange,
  });
}

/** Servis a termíny (Blok 2, návrh 45 bod 1): entita, název a kolik dní předem upozornit. */
export function serviceListBlock(o: { t: T; hass?: HomeAssistant; config: ServiceConfig; open: number; onOpen: (i: number) => void; set: (path: string, v: unknown) => void }): TemplateResult {
  const t = o.t;
  return html`${entityListBlock({
    t,
    hass: o.hass,
    title: t("service.ed_title"),
    hint: t("service.ed_hint"),
    value: o.config.services,
    domains: ["sensor", "input_datetime", "input_number", "number", "date"],
    itemLabel: t("service.ed_item"),
    addLabel: t("service.ed_add"),
    removeLabel: t("service.ed_remove"),
    open: o.open,
    onOpen: o.onOpen,
    extra: (x, put) => textField({ label: t("service.ed_name"), value: x.name as string | undefined, onChange: (v) => put({ name: v || undefined }) }),
    onChange: (v) => o.set("services", v),
  })}${(o.config.services ?? []).length ? numberField({ label: t("service.ed_warn"), value: o.config.service_warn, min: 0, max: 365, step: 1, placeholder: 30, onChange: (v) => o.set("service_warn", v) }) : nothing}`;
}

/** Spotřeba za období a servisní kniha (návrh 45 body 2 a 3). */
export function careBlock(t: T, hass: HomeAssistant | undefined, c: CareConfig, set: (path: string, v: unknown) => void): TemplateResult {
  return html`<details class="subsec">
    <summary><span>${t("care.ed_title")}</span></summary>
    ${entityField({ hass, label: t("care.ed_use"), value: c.use_entity, domains: ["sensor", "input_number", "number"], onChange: (v) => set("use_entity", v || undefined) })}
    ${c.use_entity
      ? html`${textField({ label: t("care.ed_price"), value: c.use_price === undefined ? undefined : String(c.use_price), onChange: (v) => set("use_price", !v ? undefined : Number.isFinite(Number(v.replace(",", "."))) ? Number(v.replace(",", ".")) : v) })}
        ${textField({ label: t("care.ed_currency"), value: c.currency, placeholder: "Kč", onChange: (v) => set("currency", v || undefined) })}`
      : nothing}
    ${switchField({ label: t("care.ed_book"), checked: c.service_book === true, hint: t("care.ed_book_hint"), onChange: (v) => set("service_book", v ? true : undefined) })}
    ${c.service_book ? textField({ label: t("care.ed_tasks"), value: c.service_tasks?.join(", "), onChange: (v) => set("service_tasks", v ? v.split(",").map((x) => x.trim()).filter(Boolean) : undefined) }) : nothing}
  </details>`;
}
