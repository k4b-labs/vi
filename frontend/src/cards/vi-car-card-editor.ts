// Editor karty Auto (8. 12. 2026): postavený na editoru Rolet jako editor Robota. Entity (auto, rozbalovací
// skupiny entit – prázdné = nalezené u zařízení, dveře a okna, pneumatiky, obrázek), Obsah (stav, hodnoty nad
// proužky a proužky s vlastními názvy), Chování (potvrzení, meze, kapacita a ceny), Předvolby a hodnoty
// (přepínače nebo dlaždice, režimy a předvolby – vše s pořadím ⠿), Rozložení (podoba, obrázek, části,
// záložky, statistiky) a animace podle stavu. Návrh 44: vše volitelné.
import { ICON_CHOICES_CAR } from "./vi-heating-card";
import { itemList } from "../editor/item-list";
import { EmbeddedPictureEditor } from "../editor/picture-embed";
import { html, nothing, type TemplateResult } from "lit";
import type { StatusKind } from "../parts/status-chips";
import { ViCoverCardEditor } from "./vi-cover-card-editor";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import {
  CAR_ACTIONS,
  CAR_DOMAINS,
  CAR_ROLE_DOMAINS,
  CAR_TABS,
  CAR_VALUES,
  carActions,
  carBars,
  carDrawImage,
  carEntities,
  carFind,
  carOpenings,
  carStatList,
  carTires,
  carValueDefault,
  type CarAction,
  type CarBar,
  type CarCardConfig,
  type CarChargeMode,
  type CarClimatePreset,
  type CarRole,
  type CarTile,
  type CarValue,
  type CarValueItem,
  CAR_LAYOUT_OFF,
} from "./vi-car-card";
import { CAR_POS } from "../parts/car-top";
import { BATTERY_DEFAULT, BATTERY_STATS, CAR_STATS } from "../parts/car-stats-view";
import { CAR_PERIODS, type CarPeriod } from "../parts/car-stats";
import type { CardSection } from "./vi-mode-card";
import type { SectionId } from "../editor/editor-base";
import { renderAnimRules } from "../editor/anim-rules-editor";
import { entityField, iconField, numberField, segmentedField, selectField, switchField, textField } from "../editor/fields";

const GROUPS: { key: string; roles: CarRole[] }[] = [
  { key: "drive", roles: ["level", "range", "fuel", "fuel_range", "odometer", "service"] },
  { key: "charging", roles: ["charging", "plug", "power", "time", "limit", "charge_switch", "current", "energy_added", "charge_mode", "departure", "precondition"] },
  { key: "control", roles: ["lock", "climate", "trunk", "flash", "horn", "location", "map"] },
  { key: "stats", roles: ["consumption", "energy", "home_energy", "solar_energy", "trip_distance", "trip_duration", "trip_speed", "trip_consumption"] },
  { key: "battery", roles: ["soh", "capacity", "temp", "cell_min", "cell_max", "balancing", "v12"] },
];

const clean = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== "")) as T;

export class ViCarCardEditor extends ViCoverCardEditor {
  protected ownPresetsBlock(): boolean {
    return false;
  }

  private get ac(): CarCardConfig {
    return (this.config ?? {}) as CarCardConfig;
  }

  protected entityDomains(): string[] {
    return CAR_DOMAINS;
  }

  protected entityLabelKey(): string {
    return "car.ed_entity";
  }

  protected statusKinds(): StatusKind[] {
    return ["fault", "custom", "rain"];
  }

  protected confirmDefaults() {
    return { turn_on: this.t("lock.confirm_unlock"), turn_off: this.t("lock.confirm_lock"), change: this.t("car.confirm_action") };
  }

  protected confirmLabel(): string {
    return this.t("car.ed_confirm");
  }

  /** Bez přepínače zapnutí v záhlaví. */
  protected switchRulesLabel(): string | undefined {
    return undefined;
  }

  private ent() {
    return carEntities(this.hass, this.ac);
  }

  private fname(id: string | undefined): string {
    return id ? String(this.hass?.states?.[id]?.attributes?.friendly_name ?? id) : "";
  }

  protected extraParts(): CardSection[] {
    const c = this.ac;
    const e = this.ent();
    const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k] !== false;
    const out: CardSection[] = [];
    if (this.valueItems().length) out.push("values");
    if (el("picture")) out.push("photo");
    if (c.top_view !== "off") out.push("topview");
    if ((e.range || e.level || e.fuel) && el("range")) out.push("range");
    if ((e.charging || e.plug || e.limit) && el("charge")) out.push("charge");
    if ((e.lock && el("buttons")) || carActions(c, e).length) out.push("modes");
    if (carOpenings(this.hass, c).length && el("openings") && c.openings_show !== "hidden" && c.top_view !== "instead") out.push("covers");
    if (carTires(this.hass, c).length && el("tires") && c.tires_show !== "hidden" && c.top_view !== "instead") out.push("tires");
    if (c.map_show === "card" && e.map) out.push("map");
    if (carStatList(c, e).length) out.push("stats");
    return out;
  }

  protected orderName(p: CardSection): string | undefined {
    const key = { photo: "car.picture", topview: "car.top_view", range: "car.range", charge: "car.charging_part", modes: "car.buttons", covers: "car.openings", tires: "car.tires", map: "car.map", stats: "car.stats" }[p as string];
    return key ? this.t(key) : super.orderName(p);
  }

  /** Animace podle stavu: obrázek, proužek, Zamknout / Odemknout a každý přepínač. */
  protected extraAnimations(): TemplateResult | typeof nothing {
    const c = this.ac;
    const e = this.ent();
    type Key = keyof NonNullable<CarCardConfig["car_rules"]>;
    const items: { key: Key; label: string; entity?: string }[] = [
      { key: "picture" as Key, label: this.t("car.picture"), entity: c.entity },
      ...(e.level || e.fuel ? [{ key: "bar" as Key, label: this.t("car.ed_bar"), entity: e.level ?? e.fuel }] : []),
      ...(e.lock && c.elements?.buttons !== false ? (["unlock", "lock"] as const).map((k) => ({ key: k as Key, label: this.t(`lock.${k}`), entity: e.lock })) : []),
      ...carActions(c, e).map((a) => ({ key: a as Key, label: this.t(`car.act_${a}`), entity: e[a === "charge" ? "charge_switch" : a] })),
    ];
    if (!items.length) return nothing;
    const count = (r: unknown) => (Array.isArray(r) && r.length ? html`<span class="badge custom">${r.length}</span>` : nothing);
    return html`<p class="group-title">${this.t("car.title")}</p>
      ${items.map(
        (it) => html`<details class="subsec">
          <summary><span>${it.label}</span>${count(c.car_rules?.[it.key])}</summary>
          ${renderAnimRules({
            hass: this.hass,
            t: (key, v) => this.t(key, v),
            rules: c.car_rules?.[it.key],
            key: `car-${it.key}`,
            entityHint: this.t("looks.rules_card_entity"),
            fallbackEntity: it.entity,
            onChange: (r) => this.set(`car_rules.${it.key}`, r),
          })}
        </details>`,
      )}`;
  }

  // ---------- Seznamy s pořadím ----------

  private openIdx: Record<string, number> = {};

  /** Seznam položek (Blok 2): ⠿, ×, rozbalení, tlačítka na přidání. */
  private list<T>(o: {
    id: string;
    title: string;
    hint?: string;
    items: T[];
    name: (x: T, i: number) => string;
    sub?: (x: T) => string;
    body: (x: T, put: (v: T) => void) => unknown;
    save: (list: T[]) => void;
    add: { label: string; make: () => T }[];
  }): TemplateResult {
    return itemList(o, { moveLabel: this.t("editor.item_move"), removeLabel: this.t("car.ed_remove"), openIdx: this.openIdx, update: () => this.requestUpdate() });
  }

  /** Výběr z pevné nabídky s pořadím (záložky, statistiky, bloky baterie, přepínače). */
  private pickList<T extends string>(id: string, title: string, hint: string | undefined, cur: T[], all: readonly T[], name: (x: T) => string, save: (l: T[]) => void, body?: (x: T) => unknown): TemplateResult {
    return this.list<T>({
      id,
      title,
      hint,
      items: cur,
      name: (x) => name(x),
      body: (x) => body?.(x) ?? nothing,
      save,
      add: all.filter((x) => !cur.includes(x)).map((x) => ({ label: name(x), make: () => x })),
    });
  }

  /** Hodnoty nad proužky (koment 622): co, vlastní název, jiná entita, pořadí. */
  private valuesRowBlock(): TemplateResult | typeof nothing {
    const c = this.ac;
    const e = this.ent();
    const items: CarValueItem[] = Array.isArray(c.range_values) ? c.range_values : carValueDefault(e).filter((v) => e[v]);
    const obj = (x: CarValueItem) => (typeof x === "string" ? { value: x } : x) as { value?: CarValue; entity?: string; name?: string };
    const label = (v: CarValue) => this.t(v === "level" ? "car.battery" : v === "fuel" ? "car.fuel" : v === "odometer" ? "car.odometer" : v === "fuel_range" ? "car.range_fuel" : e.fuel_range ? "car.range_electric" : "car.range");
    return this.list<CarValueItem>({
      id: "values",
      title: this.t("car.ed_values_row"),
      hint: this.t("car.ed_values_row_hint"),
      items,
      name: (x) => obj(x).name || (obj(x).value ? label(obj(x).value!) : this.fname(obj(x).entity) || this.t("car.ed_own_value")),
      body: (x, put) => {
        const o = obj(x);
        const set = (patch: Partial<typeof o>) => {
          const next = clean({ ...o, ...patch });
          put(next.value && !next.entity && !next.name ? next.value : next);
        };
        return html`${textField({ label: this.t("editor.text_custom"), value: o.name, placeholder: o.value ? label(o.value) : this.fname(o.entity), onChange: (v) => set({ name: v || undefined }) })}
        ${entityField({ hass: this.hass, label: this.t("car.ed_value_entity"), value: o.entity, domains: ["sensor", "input_number", "number"], onChange: (v) => set({ entity: v || undefined }) })}
        ${o.value && !o.entity && e[o.value] ? html`<span class="hint">${this.t("car.ed_found", { name: this.fname(e[o.value]) })}</span>` : nothing}`;
      },
      save: (l) => this.set("range_values", l),
      add: [
        ...CAR_VALUES.filter((v) => e[v] && !items.some((x) => obj(x).value === v)).map((v) => ({ label: label(v), make: (): CarValueItem => v })),
        { label: this.t("car.ed_own_value"), make: (): CarValueItem => ({ entity: "" }) },
      ],
    });
  }

  private barsBlock(): TemplateResult | typeof nothing {
    const c = this.ac;
    const e = this.ent();
    if (!e.level && !e.fuel) return nothing;
    const cur = carBars(c, e);
    const label = (v: CarBar) => this.t(v === "level" ? "car.battery" : "car.fuel");
    return this.list<{ value: CarBar; name?: string }>({
      id: "bars",
      title: this.t("car.ed_bars"),
      items: cur,
      name: (x) => x.name || label(x.value),
      body: (x, put) => textField({ label: this.t("editor.text_custom"), value: x.name, placeholder: label(x.value), onChange: (v) => put(clean({ ...x, name: v || undefined })) }),
      save: (l) => this.set("bars", l.map((x) => (x.name ? x : x.value))),
      add: (["level", "fuel"] as CarBar[]).filter((v) => e[v] && !cur.some((x) => x.value === v)).map((v) => ({ label: label(v), make: () => ({ value: v }) })),
    });
  }

  private rolesBlock(): TemplateResult {
    const c = this.ac;
    const found = carFind(this.hass, c.entity);
    return html`<span class="hint">${this.t("car.ed_auto_hint")}</span>
      ${GROUPS.map((g) => {
        const own = g.roles.filter((r) => (c as unknown as Record<string, unknown>)[`${r}_entity`]).length;
        return html`<details class="subsec">
          <summary><span>${this.t(`car.ed_group_${g.key}`)}</span>${own ? html`<span class="badge custom">${own}</span>` : nothing}</summary>
          ${g.roles.map((r) => {
            const value = (c as unknown as Record<string, string | undefined>)[`${r}_entity`];
            return html`${entityField({ hass: this.hass, label: this.t(`car.role_${r}`), value, domains: CAR_ROLE_DOMAINS[r], onChange: (v) => this.set(`${r}_entity`, v || undefined) })}
            ${!value && found[r] ? html`<span class="hint">${this.t("car.ed_found", { name: this.fname(found[r]) })}</span>` : nothing}`;
          })}
        </details>`;
      })}`;
  }

  /** Dveře a okna / pneumatiky: entita, název a místo na autě pro pohled shora. */
  private partsList(key: "openings" | "tires", domains: string[]): TemplateResult {
    const c = this.ac;
    type Item = { entity: string; name?: string; pos?: string };
    const items: Item[] = (Array.isArray(c[key]) ? c[key]! : []).map((x) => (typeof x === "string" ? { entity: x } : { ...(x as Item) }));
    const found = Array.isArray(c[key]) ? [] : key === "openings" ? carOpenings(this.hass, c) : carTires(this.hass, c);
    const positions = key === "openings" ? CAR_POS : CAR_POS.slice(0, 4);
    return html`${this.list<Item>({
      id: key,
      title: this.t(`car.${key}`),
      hint: this.t(`car.ed_${key}_hint`),
      items,
      name: (x, i) => x.name || this.fname(x.entity) || `${this.t(`car.ed_${key}_item`)} ${i + 1}`,
      body: (x, put) => html`${entityField({ hass: this.hass, label: this.t(`car.ed_${key}_item`), value: x.entity, domains, onChange: (v) => put({ ...x, entity: v || "" }) })}
      ${textField({ label: this.t("editor.text_custom"), value: x.name, placeholder: this.fname(x.entity), onChange: (v) => put(clean({ ...x, name: v || undefined })) })}
      ${selectField({
        label: this.t("car.ed_pos"),
        value: x.pos ?? "",
        options: [{ value: "", label: this.t("car.ed_pos_auto") }, ...positions.map((p) => ({ value: p, label: this.t(`car.pos_${p}`) }))],
        onChange: (v) => put(clean({ ...x, pos: v || undefined })),
      })}`,
      save: (l) => this.set(key, l.length ? l.map((x) => (x.name || x.pos ? x : x.entity)) : undefined),
      add: [{ label: this.t(`car.ed_${key}_add`), make: () => ({ entity: "" }) }],
    })}${found.length ? html`<span class="hint">${this.t("car.ed_found", { name: found.map((id) => this.fname(id)).join(", ") })}</span>` : nothing}`;
  }

  private pictureEditor = new EmbeddedPictureEditor((v) => this.set("picture_card", v));

  private pictureBlock(): TemplateResult {
    const c = this.ac;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    return html`<p class="group-title">${t("car.picture")}</p>
      ${textField({ label: t("car.ed_image"), value: c.car_image, placeholder: "/local/", hint: t("car.ed_image_hint"), onChange: (v) => this.set("car_image", v || undefined) })}
      ${entityField({ hass: this.hass, label: t("car.ed_image_entity"), value: c.image_entity, domains: ["image", "camera"], onChange: (v) => this.set("image_entity", v || undefined) })}
      <details class="subsec">
        <summary><span>${t("car.ed_state_images")}</span></summary>
        ${(["charging", "climate", "unlocked", "open"] as const).map((k) => textField({ label: t(`car.ed_img_${k}`), value: c.images?.[k], placeholder: "/local/", onChange: (v) => this.set(`images.${k}`, v || undefined) }))}
        <span class="hint">${t("car.ed_state_images_hint")}</span>
      </details>
      <div class="row-buttons">
        <button type="button" class="secondary" @click=${() => this.pictureEditor.open()}>✎ ${t("car.ed_draw")}</button>
        ${c.picture_card ? html`<button type="button" class="secondary" @click=${() => this.set("picture_card", undefined)}>× ${t("car.ed_draw_clear")}</button>` : nothing}
      </div>
      <span class="hint">${t("car.ed_draw_hint")}</span>`;
  }

  /** Okno kreslení leží mimo sekce, jinak by se ve sbaleném bloku neukázalo. */
  render() {
    const base = super.render();
    if (!this.config) return base;
    const e = this.ent();
    return html`${base}${this.pictureEditor.get(this.ac.picture_card, this.hass, { image: carDrawImage(this.hass, this.ac), flows: true, flowEntity: e.power ?? e.charging, extra: { icon_choices: ICON_CHOICES_CAR } })}`;
  }

  private tilesBlock(): TemplateResult {
    const c = this.ac;
    const e = this.ent();
    const all = (["lock", "climate", "charge", "trunk", "flash", "horn"] as const).filter((t) => e[t === "charge" ? "charge_switch" : t]);
    const cur: CarTile[] = Array.isArray(c.tiles) ? c.tiles : (["lock", "climate", "charge", "trunk"] as const).filter((t) => (all as readonly string[]).includes(t));
    const name = (x: CarTile) => (typeof x === "object" ? x.name || this.fname(x.entity) || this.t("car.ed_own_button") : x === "lock" ? this.t("car.lock_buttons") : x === "trunk" ? this.t("car.trunk") : this.t(`car.act_${x}`));
    return this.list<CarTile>({
      id: "tiles",
      title: this.t("car.ed_tiles"),
      hint: this.t("car.ed_tiles_hint"),
      items: cur,
      name,
      body: (x, put) =>
        typeof x === "object"
          ? html`${entityField({ hass: this.hass, label: this.t("car.ed_own_button"), value: x.entity, domains: ["switch", "script", "button", "input_boolean", "input_button", "scene", "cover", "lock", "light"], onChange: (v) => put({ ...x, entity: v || "" }) })}
            ${textField({ label: this.t("editor.text_custom"), value: x.name, placeholder: this.fname(x.entity), onChange: (v) => put(clean({ ...x, name: v || undefined })) })}
            ${iconField({ hass: this.hass, label: this.t("car.ed_icon"), value: x.icon, onChange: (v) => put(clean({ ...x, icon: v || undefined })) })}`
          : nothing,
      save: (l) => this.set("tiles", l),
      add: [...all.filter((t) => !cur.includes(t)).map((t) => ({ label: name(t), make: (): CarTile => t })), { label: this.t("car.ed_own_button"), make: (): CarTile => ({ entity: "" }) }],
    });
  }

  private actionsBlock(): TemplateResult {
    const c = this.ac;
    const e = this.ent();
    const cur = carActions(c, e);
    const all = CAR_ACTIONS.filter((a) => e[a === "charge" ? "charge_switch" : a]);
    return this.pickList<CarAction>("actions", this.t("car.actions"), this.t("car.ed_actions_hint"), cur, all, (a) => this.t(`car.act_${a}`), (l) => this.set("commands", l), (a) => html`<span class="hint">${this.t(`car.ed_act_${a}`)}</span>`);
  }

  private chargeModesBlock(): TemplateResult {
    const c = this.ac;
    const id = this.ent().charge_mode;
    const options = id && Array.isArray(this.hass?.states?.[id]?.attributes?.options) ? (this.hass!.states[id].attributes.options as unknown[]).map(String) : [];
    const cur: CarChargeMode[] = Array.isArray(c.charge_modes) ? c.charge_modes : options.map((option) => ({ option }));
    return this.list<CarChargeMode>({
      id: "modes",
      title: this.t("car.charge_modes"),
      hint: this.t("car.ed_modes_hint"),
      items: cur,
      name: (x, i) => x.name || x.option || this.fname(x.entity) || `${this.t("car.ed_mode")} ${i + 1}`,
      body: (x, put) => html`${options.length
          ? selectField({ label: this.t("car.ed_mode_option"), value: x.option ?? "", options: [{ value: "", label: "—" }, ...options.map((o) => ({ value: o, label: o }))], onChange: (v) => put(clean({ ...x, option: v || undefined })) })
          : nothing}
        ${entityField({ hass: this.hass, label: this.t("car.ed_mode_entity"), value: x.entity, domains: ["script", "switch", "input_boolean", "button", "scene"], onChange: (v) => put(clean({ ...x, entity: v || undefined })) })}
        ${textField({ label: this.t("editor.text_custom"), value: x.name, placeholder: x.option, onChange: (v) => put(clean({ ...x, name: v || undefined })) })}
        ${iconField({ hass: this.hass, label: this.t("car.ed_icon"), value: x.icon, onChange: (v) => put(clean({ ...x, icon: v || undefined })) })}`,
      save: (l) => this.set("charge_modes", l.length ? l : undefined),
      add: [{ label: this.t("car.ed_mode_add"), make: () => ({}) }],
    });
  }

  private limitPresetsBlock(): TemplateResult {
    type P = { name?: string; value: number };
    const raw = this.ac.limit_presets;
    const cur: P[] = Array.isArray(raw) ? raw.map((x) => (typeof x === "number" ? { value: x } : x)) : [];
    return html`${this.list<P>({
      id: "limits",
      title: this.t("car.ed_limit_presets"),
      items: cur,
      name: (x) => x.name || `${x.value} %`,
      body: (x, put) => html`${numberField({ label: this.t("car.limit"), value: x.value, min: 0, max: 100, step: 1, placeholder: 80, onChange: (v) => put({ ...x, value: v ?? 80 }) })}
        ${textField({ label: this.t("editor.text_custom"), value: x.name, placeholder: `${x.value} %`, onChange: (v) => put(clean({ ...x, name: v || undefined })) })}`,
      save: (l) => this.set("limit_presets", l.length ? l.map((x) => (x.name ? x : x.value)) : undefined),
      add: [{ label: this.t("car.ed_preset_add"), make: () => ({ value: 80 }) }],
    })}
    ${cur.length ? nothing : html`<button type="button" class="add" @click=${() => this.set("limit_presets", [50, { name: this.t("car.preset_daily"), value: 80 }, 90, { name: this.t("car.preset_trip"), value: 100 }])}>${this.t("car.ed_preset_fill")}</button>`}`;
  }

  private climatePresetsBlock(): TemplateResult {
    const cur: CarClimatePreset[] = Array.isArray(this.ac.climate_presets) ? this.ac.climate_presets : [];
    return html`${this.list<CarClimatePreset>({
      id: "climate",
      title: this.t("car.ed_climate_presets"),
      hint: this.t("car.ed_climate_hint"),
      items: cur,
      name: (x, i) => x.name || (x.temp !== undefined ? `${x.temp}°` : this.fname(x.entity) || `${this.t("car.ed_preset")} ${i + 1}`),
      body: (x, put) => html`${numberField({ label: this.t("car.ed_temp"), value: x.temp, min: 10, max: 32, step: 0.5, placeholder: null, onChange: (v) => put(clean({ ...x, temp: v })) })}
        ${entityField({ hass: this.hass, label: this.t("car.ed_preset_entity"), value: x.entity, domains: ["switch", "script", "button", "input_boolean", "scene"], onChange: (v) => put(clean({ ...x, entity: v || undefined })) })}
        ${textField({ label: this.t("editor.text_custom"), value: x.name, onChange: (v) => put(clean({ ...x, name: v || undefined })) })}
        ${iconField({ hass: this.hass, label: this.t("car.ed_icon"), value: x.icon, onChange: (v) => put(clean({ ...x, icon: v || undefined })) })}`,
      save: (l) => this.set("climate_presets", l.length ? l : undefined),
      add: [{ label: this.t("car.ed_preset_add"), make: () => ({ temp: 21 }) }],
    })}`;
  }

  /** Záložky, statistiky a bloky baterie s pořadím. */
  private statsBlock(): TemplateResult {
    const c = this.ac;
    const e = this.ent();
    const stats = carStatList(c, e);
    const battery = Array.isArray(c.battery_stats) ? c.battery_stats : BATTERY_DEFAULT;
    return html`${this.pickList("tabs", this.t("car.tabs"), this.t("car.ed_tabs_hint"), Array.isArray(c.tabs) ? c.tabs : [], CAR_TABS, (x) => this.t(`car.tab_${x}`), (l) => this.set("tabs", l.length ? l : undefined))}
      ${this.pickList("stats", this.t("car.stats"), this.t("car.ed_stats_hint"), stats, CAR_STATS, (x) => this.t(`car.stat_${x}`), (l) => this.set("stats", l.length ? l : undefined))}
      ${stats.length
        ? selectField({
            label: this.t("car.ed_period"),
            value: c.stats_period ?? "month",
            options: CAR_PERIODS.map((p) => ({ value: p, label: this.t(`car.period_${p}`) })),
            onChange: (v) => this.set("stats_period", v === "month" ? undefined : (v as CarPeriod)),
          })
        : nothing}
      ${stats.includes("battery") ? this.pickList("battery", this.t("car.stat_battery"), this.t("car.ed_battery_hint"), battery, BATTERY_STATS, (x) => this.t(`car.bat_opt_${x}`), (l) => this.set("battery_stats", l)) : nothing}`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.ac;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const e = this.ent();
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("car.ed_entity"), value: c.entity, domains: CAR_DOMAINS, onChange: (v) => this.set("entity", v || undefined) })}
          <span class="hint">${t("car.ed_entity_hint")}</span>
          ${this.rolesBlock()}
          ${this.partsList("openings", ["binary_sensor", "cover", "input_boolean"])}
          ${this.partsList("tires", ["sensor", "input_number"])}
          ${this.pictureBlock()}
        `;
      case "content":
        return html`${super.renderSection(id) ?? nothing}
          ${switchField({ label: t("car.ed_show_location"), checked: c.texts?.location !== false, onChange: (v) => this.set("texts.location", v ? undefined : false) })}
          ${switchField({ label: t("car.ed_show_changed"), checked: c.texts?.changed === true, onChange: (v) => this.set("texts.changed", v ? true : undefined) })}
          ${this.valuesRowBlock()}${this.barsBlock()}`;
      case "behavior": {
        const price = (key: "price_kwh" | "price_l", label: string) =>
          textField({
            label,
            value: c[key] === undefined ? undefined : String(c[key]),
            hint: t("car.ed_price_hint"),
            onChange: (v) => {
              const n = Number(v.replace(",", "."));
              this.set(key, !v ? undefined : Number.isFinite(n) ? n : v);
            },
          });
        return html`
          ${e.level || e.fuel ? numberField({ label: t("car.ed_level_low"), value: c.level_low, min: 0, max: 100, step: 5, placeholder: 20, onChange: (v) => this.set("level_low", v) }) : nothing}
          ${carTires(this.hass, c).length ? numberField({ label: t("car.ed_tire_min"), value: c.tire_min, min: 0, max: 6, step: 0.1, placeholder: 2.1, onChange: (v) => this.set("tire_min", v) }) : nothing}
          ${e.service
            ? html`${numberField({ label: t("car.ed_service_days"), value: c.service_days, min: 0, step: 1, placeholder: 30, onChange: (v) => this.set("service_days", v) })}
              ${numberField({ label: t("car.ed_service_km"), value: c.service_km, min: 0, step: 100, placeholder: 1500, onChange: (v) => this.set("service_km", v) })}`
            : nothing}
          <details class="subsec">
            <summary><span>${t("car.ed_costs")}</span></summary>
            ${numberField({ label: t("car.ed_battery_kwh"), value: c.battery_kwh, min: 1, max: 250, step: 0.1, placeholder: null, onChange: (v) => this.set("battery_kwh", v) })}
            ${numberField({ label: t("car.ed_tank_l"), value: c.tank_l, min: 1, max: 200, step: 1, placeholder: null, onChange: (v) => this.set("tank_l", v) })}
            ${price("price_kwh", t("car.ed_price_kwh"))}${price("price_l", t("car.ed_price_l"))}
            ${textField({ label: t("car.ed_currency"), value: c.currency, placeholder: "Kč", onChange: (v) => this.set("currency", v || undefined) })}
          </details>
          ${(ViModeCardEditor.prototype as unknown as { renderSection(i: SectionId): TemplateResult | undefined }).renderSection.call(this, id) ?? nothing}`;
      }
      case "values":
        return html`${c.buttons_layout === "tiles" ? this.tilesBlock() : this.actionsBlock()}
          ${e.climate ? this.climatePresetsBlock() : nothing}
          ${e.limit ? this.limitPresetsBlock() : nothing}
          ${e.charging || e.plug || e.charge_mode ? this.chargeModesBlock() : nothing}
          ${this.blocksBlock()}`;
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        const layout = (c.layout as string | undefined) ?? "normal";
        const small = layout === "compact" || layout === "minimal";
        // Části, které podoba sama vypíná (stejný seznam jako setConfig karty); zapnutí se proto zapíše jako true.
        const offByLayout = (Object.hasOwn(CAR_LAYOUT_OFF, layout) ? CAR_LAYOUT_OFF[layout] : []);
        const sw = (k: string, label: string) => switchField({ label, checked: el(k) !== false && !(el(k) === undefined && offByLayout.includes(k)), onChange: (v) => this.set(`elements.${k}`, v ? (offByLayout.includes(k) ? true : undefined) : false) });
        const seg = <T extends string>(label: string, value: T, options: [T, string][], on: (v: T) => void) => segmentedField<T>({ label, ess: label === t("editor.layout"), value, options: options.map(([v, l]) => ({ value: v, label: l })), onChange: on });
        return html`
          ${e.lock ? sw("buttons", t("car.lock_buttons")) : nothing}
          ${e.lock && !small && c.buttons_layout !== "tiles"
            ? html`${seg(t("cover.buttons_show"), c.buttons_show ?? "both", [["both", t("cover.show_both")], ["icon", t("cover.show_icon")], ["text", t("cover.show_text")]], (v) => this.set("buttons_show", v === "both" ? undefined : v))}
              ${this.buttonsWidthField()}`
            : nothing}
          ${small
            ? nothing
            : html`${e.range || e.level || e.fuel ? sw("range", t("car.ed_range")) : nothing}
              ${e.charging || e.plug || e.limit ? sw("charge", t("car.charging_part")) : nothing}
              ${e.limit && el("limit") !== false
                ? numberField({ label: t("car.ed_limit_step"), value: c.limit_step, min: 1, max: 25, step: 1, placeholder: Number(this.hass?.states?.[e.limit]?.attributes?.step ?? 1), onChange: (v) => this.set("limit_step", v) })
                : nothing}
              ${e.limit
                ? seg(t("car.limit"), el("limit") === false ? "hidden" : el("limit") === true ? "always" : "plugged", [["plugged", t("car.ed_limit_plugged")], ["always", t("car.ed_limit_always")], ["hidden", t("car.ed_hidden")]], (v) => this.set("elements.limit", v === "plugged" ? undefined : v === "always"))
                : nothing}
              ${carActions(c, e).length || (c.climate_presets ?? []).length ? sw("actions", t("car.actions")) : nothing}
              ${carOpenings(this.hass, c).length
                ? seg(t("car.openings"), el("openings") === false ? "hidden" : c.openings_show ?? "open", [["open", t("car.ed_openings_open")], ["all", t("car.ed_all")], ["hidden", t("car.ed_hidden")]], (v) => {
                    this.set("elements.openings", v === "hidden" ? false : offByLayout.includes("openings") ? true : undefined);
                    this.set("openings_show", v === "open" || v === "hidden" ? undefined : v);
                  })
                : nothing}
              ${carTires(this.hass, c).length
                ? seg(t("car.tires"), el("tires") === false ? "hidden" : c.tires_show ?? "low", [["low", t("car.ed_tires_low")], ["all", t("car.ed_all")], ["hidden", t("car.ed_hidden")]], (v) => {
                    this.set("elements.tires", v === "hidden" ? false : offByLayout.includes("tires") ? true : undefined);
                    this.set("tires_show", v === "low" || v === "hidden" ? undefined : v);
                  })
                : nothing}
              ${this.valueItems().length ? sw("values", t("editor.values_title")) : nothing}
              ${this.valueItems().length && el("values") !== false
                ? html`${seg(t("car.ed_values_style"), c.values_style ?? "list", [["list", t("car.ed_list")], ["chips", t("car.ed_chips")]], (v) => this.set("values_style", v === "list" ? undefined : v))}
                    ${c.values_style === "chips" ? nothing : this.valuesLayoutFields()}`
                : nothing}`}
          ${switchField({ label: t("editor.el_more"), checked: el("more_button") === true, hint: t("editor.el_more_hint"), onChange: (v) => this.set("elements.more_button", v ? true : undefined) })}
          ${small ? nothing : this.renderOrder()}
        `;
      }
      case "layout": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        const layout = (c.layout as string | undefined) ?? "normal";
        const small = layout === "compact" || layout === "minimal";
        // Části, které podoba sama vypíná (stejný seznam jako setConfig karty); zapnutí se proto zapíše jako true.
        const offByLayout = (Object.hasOwn(CAR_LAYOUT_OFF, layout) ? CAR_LAYOUT_OFF[layout] : []);
        const sw = (k: string, label: string) => switchField({ label, checked: el(k) !== false && !(el(k) === undefined && offByLayout.includes(k)), onChange: (v) => this.set(`elements.${k}`, v ? (offByLayout.includes(k) ? true : undefined) : false) });
        const seg = <T extends string>(label: string, value: T, options: [T, string][], on: (v: T) => void) => segmentedField<T>({ label, ess: label === t("editor.layout"), value, options: options.map(([v, l]) => ({ value: v, label: l })), onChange: on });
        return html`
          ${this.widthField()}
          ${seg(
            t("editor.layout"),
            layout,
            [
              ["normal", t("editor.layout_normal")],
              ["overview", t("car.layout_overview")],
              ["stats", t("car.layout_stats")],
              ["compact", t("editor.layout_compact")],
              ["minimal", t("editor.layout_minimal")],
            ],
            (v) => this.set("layout", v === "normal" ? undefined : v),
          )}
          <span class="hint">${t("car.layout_hint")}</span>
          ${small
            ? nothing
            : html`<details class="subsec">
                  <summary><span>${t("car.picture")}</span></summary>
                  ${sw("picture", t("car.picture"))}
                  ${el("picture") !== false
                    ? html`${numberField({ label: t("car.ed_picture_width"), value: c.picture_width, min: 30, max: 130, step: 5, placeholder: 100, onChange: (v) => this.set("picture_width", v) })}
                        ${numberField({ label: t("car.ed_picture_size"), value: c.picture_size, min: 60, max: 600, step: 10, placeholder: 260, onChange: (v) => this.set("picture_size", v) })}
                        ${seg(t("car.ed_align"), c.picture_align ?? "center", [["left", t("car.ed_left")], ["center", t("car.ed_center")], ["right", t("car.ed_right")]], (v) => this.set("picture_align", v === "center" ? undefined : v))}
                        ${numberField({ label: t("car.ed_offset"), value: c.picture_offset, min: -200, max: 200, step: 4, placeholder: 0, onChange: (v) => this.set("picture_offset", v) })}
                        ${switchField({ label: t("car.ed_fx"), checked: c.picture_fx === true, hint: t("car.ed_fx_hint"), onChange: (v) => this.set("picture_fx", v ? true : undefined) })}
                        ${switchField({ label: t("car.ed_cable"), checked: c.cable_anim !== false, hint: t("car.ed_cable_hint"), onChange: (v) => this.set("cable_anim", v ? undefined : false) })}`
                    : nothing}
                </details>
                ${seg(t("car.top_view"), c.top_view ?? "auto", [["auto", t("car.ed_top_auto")], ["below", t("car.ed_top_below")], ["instead", t("car.ed_top_instead")], ["off", t("car.ed_no")]], (v) => this.set("top_view", v === "auto" ? undefined : v))}
                ${e.level || e.fuel ? seg(t("car.ed_bar"), c.bar_style ?? "thin", [["thin", t("car.ed_thin")], ["wide", t("car.ed_wide")]], (v) => this.set("bar_style", v === "thin" ? undefined : v)) : nothing}
                ${seg(t("car.ed_buttons_layout"), c.buttons_layout ?? "rows", [["rows", t("car.ed_rows")], ["tiles", t("car.ed_tiles")]], (v) => this.set("buttons_layout", v === "rows" ? undefined : v))}
                ${e.charging || e.plug ? seg(t("car.ed_charge_style"), c.charge_style ?? "line", [["line", t("car.ed_line")], ["panel", t("car.ed_panel")]], (v) => this.set("charge_style", v === "line" ? undefined : v)) : nothing}
                ${e.map ? seg(t("car.map"), c.map_show ?? "hidden", [["chip", t("car.ed_map_chip")], ["card", t("car.ed_map_card")], ["hidden", t("car.ed_hidden")]], (v) => this.set("map_show", v === "hidden" ? undefined : v)) : html`<span class="hint">${t("car.ed_map_hint")}</span>`}
                ${this.statsBlock()}`}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      default:
        return super.renderSection(id);
    }
  }
}
