// Sdílený díl editoru: podmenu jedné položky s akcí (předvolby, později i další karty).
// Tři typy: hodnota posuvníku, ovládat entitu, zobrazit stav. Ukazují se jen pole, která mají
// pro zvolený typ, entitu a akci smysl (21. 11. 2026).
import { html, nothing, type TemplateResult } from "lit";
import { ACTION_DOMAINS, actionsFor, confirmKeysFor, domainOf, itemKind, resolveItem, type ActionItem, type ActionKind, type ItemKind } from "../core/entity-actions";
import type { HomeAssistant } from "../core/types";
import { entityField, iconField, numberField, segmentedField, selectField, switchField, textField, tokenField } from "./fields";
import { confirmField } from "./confirm-field";
import { actionField } from "./action-field";
import { renderTextStyle } from "./font-settings";

export { itemKind, type ItemKind };

export interface ActionItemEditorOptions {
  hass?: HomeAssistant;
  t: (key: string, vars?: Record<string, string>) => string;
  item: ActionItem;
  /** Entita posuvníku karty (typ „hodnota posuvníku“); bez ní se typ nenabízí. */
  sliderEntity?: string;
  slider?: { min: number; max: number; step: number };
  /** Světlo karty (typ „Světlo: jas, teplota, barva, efekt“ – karta Světlo). */
  lightEntity?: string;
  /** Entita kruhového ovladače karty (typ „hodnota kruhového ovladače“). */
  dialEntity?: string;
  dial?: { min: number; max: number; step: number };
  onChange: (item: ActionItem) => void;
  onBack: () => void;
}

/** Jiná entita: vzhled, potvrzení a gesta zůstanou; akce a hodnoty jen u stejného typu entity. */
export function changeEntity(item: ActionItem, entity: string | undefined, hass?: HomeAssistant): ActionItem {
  const next: ActionItem = { ...item, type: "entity", entity };
  if (domainOf(entity) !== domainOf(item.entity)) for (const k of ["action", "value", "option", "tilt"] as const) delete next[k];
  else if (entity && next.option !== undefined) {
    // Stejná volba zůstane, když ji nová entita nabízí; jinak by položka po klepnutí nic neudělala.
    const opts = hass?.states?.[entity]?.attributes?.options;
    // Volba se maže jen tehdy, když je seznam dostupný a prokazatelně ji neobsahuje (nenačtená entita ji nesmaže).
    if (Array.isArray(opts) && !opts.map(String).includes(String(next.option))) delete next.option;
  } else delete next.option;
  return next;
}

/** Rozsah hodnoty „nastavit hodnotu“ podle typu entity. */
function valueRange(hass: HomeAssistant | undefined, entity: string): { min: number; max: number; step: number; unit: string } {
  const a = (hass?.states?.[entity]?.attributes ?? {}) as Record<string, unknown>;
  const num = (k: string, d: number) => (typeof a[k] === "number" ? (a[k] as number) : d);
  switch (domainOf(entity)) {
    case "light":
    case "fan":
    case "cover":
    case "valve":
      return { min: 0, max: 100, step: 1, unit: "%" };
    case "climate":
    case "water_heater":
      return { min: num("min_temp", 5), max: num("max_temp", 35), step: num("target_temp_step", 0.5), unit: "°" };
    case "humidifier":
      return { min: num("min_humidity", 0), max: num("max_humidity", 100), step: 1, unit: "%" };
    default:
      return { min: num("min", 0), max: num("max", 100), step: num("step", 1), unit: typeof a.unit_of_measurement === "string" ? a.unit_of_measurement : "" };
  }
}

/** Položky „Ovládat entitu“ před přepnutím na „Zobrazit stav“ (jen po dobu otevřené stránky). */
const entityItems = new Map<string, ActionItem>();

/** Vypnuté „Podle stavu jiné entity“: volby se po zapnutí vrátí (jen po dobu otevřené stránky). */
const keptState = new Map<string, Partial<ActionItem>>();

export function renderActionItemEditor(o: ActionItemEditorOptions): TemplateResult {
  const { t, item, hass } = o;
  const kind = itemKind(item, o.sliderEntity, o.dialEntity);
  const set = (patch: Partial<ActionItem>) => o.onChange({ ...item, ...patch });
  const st = item.entity ? hass?.states?.[item.entity] : undefined;
  const r = resolveItem(item, hass, kind === "slider" ? o.sliderEntity : kind === "dial" ? o.dialEntity : kind === "light" ? o.lightEntity : undefined);
  // Aktualizace ukazuje ikonu sama od sebe.
  const isUpdate = kind === "entity" && domainOf(item.entity) === "update";
  const withIcon = item.show_icon === true || (isUpdate && item.show_icon === undefined);
  const kinds: { value: ItemKind; label: string }[] = [
    ...(o.sliderEntity ? [{ value: "slider" as ItemKind, label: t("editor.item_kind_slider") }] : []),
    ...(o.dialEntity ? [{ value: "dial" as ItemKind, label: t("editor.item_kind_dial") }] : []),
    ...(o.lightEntity ? [{ value: "light" as ItemKind, label: t("light.item_kind") }] : []),
    { value: "entity", label: t("editor.item_kind_entity") },
    { value: "state", label: t("editor.item_kind_state") },
  ];
  const changeKind = (k: ItemKind) => {
    if (k === kind) return;
    // Potvrzení a gesta se při změně typu zachovají (jde o společná nastavení položky).
    // Vzhled (ikona, názvy, písma) patří položce, ne jejímu druhu.
    // Potvrzení se nemaže ani přes druh „Stav“ (cesta Stav → Ovládat entitu by ochranu tiše ztratila).
    const keep = ["confirm", "tap_action", "hold_action"] as const;
    const look = ["icon", "name_off", "icon_off", "state_entity", "entity_off", "confirm_off", "show_name", "show_icon", "fonts", "hide_icon", "main_icon"] as const;
    const common = Object.fromEntries([...keep, ...look].filter((x) => (item as Record<string, unknown>)[x] !== undefined).map((x) => [x, (item as Record<string, unknown>)[x]])) as Partial<ActionItem>;
    // Typ se zapíše do položky, aby „Ovládat entitu“ zůstal vybraný i bez entity.
    if (k === "slider") o.onChange({ ...common, type: "slider", name: item.name, value: item.value ?? o.slider?.min ?? 0 });
    else if (k === "dial") o.onChange({ ...common, type: "dial", name: item.name, entity: o.dialEntity, value: item.value ?? o.dial?.min ?? 0 });
    else if (k === "light") o.onChange({ ...common, type: "light", name: item.name, brightness: 50 });
    else if (k === "entity") {
      // Zpět ze „Zobrazit stav“: entita zůstane a vrátí se i dřívější akce (koment O216).
      const own = !item.entity || ACTION_DOMAINS.includes(item.entity.split(".")[0]);
      const old = item.entity ? entityItems.get(`${item.entity}|${item.name ?? ""}`) : undefined;
      o.onChange({ ...(old ?? {}), ...common, type: "entity", name: item.name, ...(item.entity && own ? { entity: item.entity } : {}) });
    } else {
      if (kind === "entity" && item.entity) entityItems.set(`${item.entity}|${item.name ?? ""}`, item);
      o.onChange({ ...common, type: "state", name: item.name, display: "state", ...(item.entity ? { entity: item.entity } : {}) });
    }
  };

  let body: TemplateResult;
  if (kind === "slider" || kind === "dial") {
    const range = kind === "slider" ? o.slider : o.dial;
    body = html`${numberField({ placeholder: null,
      label: t("editor.item_value"),
      value: item.value,
      min: range?.min,
      max: range?.max,
      step: range?.step,
      hint: t(kind === "slider" ? "editor.presets_hint" : "editor.presets_dial_hint"),
      onChange: (v) => set({ value: v }),
    })}`;
  } else if (kind === "light") {
    const lst = o.lightEntity ? hass?.states?.[o.lightEntity] : undefined;
    const effects = Array.isArray(lst?.attributes?.effect_list) ? (lst!.attributes.effect_list as unknown[]).map(String) : [];
    body = html`
      ${numberField({ label: t("light.ed_brightness"), value: item.brightness, min: 1, max: 100, step: 1, placeholder: null, onChange: (v) => set({ brightness: v }) })}
      ${numberField({ label: t("light.ed_kelvin"), value: item.kelvin, min: 1500, max: 9000, step: 50, hint: t("light.ed_kelvin_hint"), placeholder: null, onChange: (v) => set({ kelvin: v }) })}
      ${tokenField({ name: "glow-aura-color", label: t("light.ed_color"), value: item.color, inherited: "", color: true, t, onChange: (v) => set({ color: v }) })}
      <span class="hint">${t("light.ed_color_hint")}</span>
      ${effects.length
        ? selectField({ label: t("light.ed_effect"), value: item.effect ?? "", options: [{ value: "", label: "—" }, ...effects.map((x) => ({ value: x, label: x }))], onChange: (v) => set({ effect: v || undefined }) })
        : nothing}
      ${numberField({ label: t("light.ed_transition"), value: item.transition, min: 0, max: 60, step: 0.5, placeholder: null, onChange: (v) => set({ transition: v }) })}
    `;
  } else if (kind === "state") {
    const numeric = st !== undefined && st.state !== "" && !isNaN(Number(st.state));
    body = html`
      ${entityField({ hass, label: t("editor.item_entity"), value: item.entity, onChange: (v) => set({ entity: v || undefined }) })}
      ${iconField({ hass, label: t("editor.icon"), value: item.icon, placeholder: r.icon, onChange: (v) => set({ icon: v || undefined }) })}
      ${numeric
        ? numberField({ label: t("editor.item_decimals"), value: item.decimals, min: 0, max: 4, step: 1, placeholder: t("graph.auto"), onChange: (v) => set({ decimals: v }) })
        : nothing}
      <span class="hint">${t("editor.item_state_hint")}</span>
    `;
  } else {
    const actions = actionsFor(item.entity);
    const action = r.action;
    const range = item.entity ? valueRange(hass, item.entity) : undefined;
    const options = Array.isArray(st?.attributes?.options) ? (st!.attributes.options as unknown[]).map(String) : [];
    body = html`
      ${entityField({ hass, label: t("editor.item_entity"), value: item.entity, domains: ACTION_DOMAINS, onChange: (v) => o.onChange(changeEntity(item, v || undefined, hass)) })}
      ${item.entity
        ? html`
            ${actions.length > 1
              ? segmentedField<ActionKind>({
                  label: t("editor.item_action"),
                  value: action,
                  options: actions.map((a) => ({ value: a, label: t(`action.${a}`) })),
                  onChange: (a) => set({ action: a, value: a === "set_value" ? item.value : undefined, option: a === "select_option" ? item.option : undefined }),
                })
              : nothing}
            ${action === "set_value" && range
              ? numberField({ placeholder: null,
                  label: `${t("editor.item_value")}${range.unit ? ` (${range.unit})` : ""}`,
                  value: item.value,
                  min: range.min,
                  max: range.max,
                  step: range.step,
                  onChange: (v) => set({ value: v }),
                })
              : nothing}
            ${action === "select_option"
              ? selectField({ label: t("editor.item_option"), value: item.option, options: options.map((x) => ({ value: x, label: x })), onChange: (v) => set({ option: v }) })
              : nothing}
            ${action === "set_value"
              ? segmentedField<"icon" | "value">({
                  label: t("editor.item_display"),
                  value: r.display === "value" ? "value" : "icon",
                  options: [
                    { value: "icon", label: t("editor.item_display_icon") },
                    { value: "value", label: t("editor.item_display_value") },
                  ],
                  onChange: (d) => set({ display: d }),
                })
              : nothing}
            ${r.display === "icon"
              ? iconField({ hass, label: t("editor.icon"), value: item.icon, placeholder: r.icon, onChange: (v) => set({ icon: v || undefined }) })
              : nothing}
            ${isUpdate ? html`<span class="hint">${t("update.ed_hint")}</span>` : nothing}
            ${domainOf(item.entity) === "light"
              ? switchField({ label: t("editor.item_tint"), checked: item.tint === true, onChange: (v) => set({ tint: v || undefined }) })
              : nothing}
          `
        : nothing}
    `;
  }

  // Entita zapnuto / vypnuto: vlastní název a ikona pro vypnutý stav (koment O232).
  const byState = kind === "entity" && item.state_entity !== undefined;
  const onOff = byState || ((kind === "entity" || kind === "state") && ["on", "off"].includes(st?.state ?? ""));
  const offLook = onOff
    ? html`${item.show_name === false ? nothing : textField({ label: t("editor.item_name_off"), value: item.name_off, placeholder: item.name || r.name, hint: t("editor.item_name_off_hint"), onChange: (v) => set({ name_off: v || undefined }) })}
      ${iconField({ hass, label: t("editor.item_icon_off"), value: item.icon_off, placeholder: item.icon || r.icon, onChange: (v) => set({ icon_off: v || undefined }) })}`
    : nothing;

  // Tlačítko podle stavu jiné entity (koment O317): zapnutá = svítí a dělá akci výše, vypnutá = jiný název a jiná akce.
  const keyS = `${item.entity ?? ""}|${item.name ?? ""}`;
  const offRes = item.entity_off ? resolveItem({ entity: item.entity_off }, hass) : undefined;
  const stateBlock =
    kind === "entity" && item.entity
      ? html`${switchField({
          label: t("editor.item_by_state"),
          checked: byState,
          hint: t("editor.item_by_state_hint"),
          onChange: (v) => {
            if (v) return set(keptState.get(keyS) ?? { state_entity: "" });
            keptState.set(keyS, { state_entity: item.state_entity, entity_off: item.entity_off, confirm_off: item.confirm_off });
            set({ state_entity: undefined, entity_off: undefined, confirm_off: undefined });
          },
        })}
        ${byState
          ? html`${entityField({ hass, label: t("editor.item_state_entity"), value: item.state_entity || undefined, onChange: (v) => set({ state_entity: v || "" }) })}
              ${offLook}
              ${entityField({ hass, label: t("editor.item_entity_off"), value: item.entity_off, domains: ACTION_DOMAINS, onChange: (v) => set({ entity_off: v || undefined }) })}
              <span class="hint">${t("editor.item_entity_off_hint")}</span>
              ${offRes
                ? confirmField({
                    t,
                    id: `off|${item.entity_off}`,
                    label: t("editor.item_confirm_off"),
                    value: item.confirm_off,
                    keys: ["change"],
                    defaults: { turn_on: t("confirm.turn_on"), turn_off: t("confirm.turn_off"), change: t("confirm.change") },
                    onChange: (v) => set({ confirm_off: v }),
                  })
                : nothing}`
          : nothing}`
      : nothing;

  // Potvrzení před provedením (posuvník, ovladač a ovládání entity; stav se jen zobrazuje).
  const keys = kind === "state" ? [] : confirmKeysFor(r.action);
  const confirm =
    keys.length && (kind !== "entity" || item.entity)
      ? html`${confirmField({
            t,
            id: `${kind}|${item.entity ?? ""}|${item.name ?? ""}|${r.action}`,
            value: item.confirm,
            keys,
            defaults: { turn_on: t("confirm.turn_on"), turn_off: t("confirm.turn_off"), change: t("confirm.change") },
            hint: t("editor.confirm_item_vars"),
            preview: (text) =>
              text.replace(/\{(\w+)\}/g, (m, k: string) => (k === "name" ? r.name || r.entity || m : k === "action" ? t(`action.${r.action}`).toLowerCase() : m)),
            onChange: (v) => set({ confirm: v }),
          })}`
      : nothing;
  return html`
    <div class="submenu">
      <div class="submenu-head">
        <button type="button" class="back" @click=${o.onBack}>‹ ${t("editor.back")}</button>
        <span class="submenu-title">${r.name || t("editor.preset_new")}</span>
      </div>
      ${switchField({ label: t("editor.item_show_name"), checked: item.show_name !== false, onChange: (v) => set({ show_name: v ? undefined : false }) })}
      ${item.show_name === false ? nothing : textField({ label: t("editor.item_name"), value: item.name, placeholder: r.name, onChange: (v) => set({ name: v || undefined }) })}
      ${switchField({ label: t("editor.item_show_icon"), checked: withIcon, hint: t("editor.item_show_icon_hint"), onChange: (v) => set({ show_icon: isUpdate ? (v ? undefined : false) : v || undefined }) })}
      ${withIcon ? iconField({ hass, label: t("editor.icon"), value: item.icon, placeholder: r.icon, onChange: (v) => set({ icon: v || undefined }) }) : nothing}
      ${segmentedField<ItemKind>({ label: t("editor.item_kind"), value: kind, options: kinds, onChange: changeKind })}
      ${body}
      ${byState ? nothing : offLook}
      ${confirm}
      ${stateBlock}
      ${actionField({
        t,
        hass,
        label: t("editor.tap_action"),
        value: item.tap_action,
        defaultLabel: kind === "slider" || kind === "dial" ? t("action.set_value") : t(`action.${r.action}`),
        onChange: (v) => set({ tap_action: v }),
      })}
      ${actionField({
        t,
        hass,
        label: t("editor.hold_action"),
        value: item.hold_action,
        defaultLabel: t("tap.none"),
        onChange: (v) => set({ hold_action: v }),
      })}
      ${renderTextStyle({ t, label: t("editor.font_preset_name"), value: item.fonts?.name, sizeToken: "font-size-body", weightToken: "font-weight-label", onChange: (v) => set({ fonts: { ...(item.fonts ?? {}), name: v } }) })}
      ${presetHasText(item)
        ? renderTextStyle({ t, label: t("editor.font_preset_value"), value: item.fonts?.value, sizeToken: "font-size-small", weightToken: "font-weight-label", onChange: (v) => set({ fonts: { ...(item.fonts ?? {}), value: v } }) })
        : nothing}
    </div>
  `;
}

/** Má předvolba vpravo text (hodnotu nebo stav), ne jen ikonu? */
export function presetHasText(item: ActionItem): boolean {
  const k = item.type;
  if (k === "slider" || k === "dial" || k === "light" || k === "state") return true;
  if (item.display === "icon") return false;
  return domainOf(item.entity) === "update" || item.display === "value" || item.display === "state" || item.value !== undefined;
}
