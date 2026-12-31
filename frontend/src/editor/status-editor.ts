// Sdílený editor stavových štítků (27. 11. 2026): předvolby, seznam s tažením ⠿, nastavení
// štítku, poloha (nahoře, dole, vlevo, vpravo) a rozložení. Používá Topení, Termostat, Přepínač,
// Senzor a Audio.
import { html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { actionField } from "./action-field";
import { colorField, entityField, iconField, numberField, segmentedField, selectField, textField } from "./fields";
import { RULE_OPS, type RuleOp } from "../core/anim-rules";
import { STATUS_GUESS, STATUS_PRESETS, chipCond, chipCondText, type StatusChip, type StatusConfig, type StatusKind } from "../parts/status-chips";

const DEFAULT_KINDS: StatusKind[] = ["compressor", "defrost", "tariff", "fault", "custom"];

/** Štítky přepnuté na „je rovno“, dokud hodnota není vyplněná (jen po dobu otevřené stránky). */
const asState = new Set<string>();

export function statusEditor(o: {
  t: (k: string, v?: Record<string, string>) => string;
  hass?: HomeAssistant;
  config: StatusConfig;
  set: (key: string, value: unknown) => void;
  /** Otevřený štítek (index) a jeho změna. */
  open: number | undefined;
  setOpen: (k: number | undefined) => void;
  /** Topení: dlaždice pro odznak. */
  parts?: { id: string; name: string }[];
  /** Animace podle stavu štítku (Topení). */
  rules?: (k: number, entity: string | undefined) => TemplateResult;
  /** Přesun pravidel animací se štítkem. */
  moveRules?: (from: number, to: number, count: number) => void;
  /** Smazání položky: její pravidla animací zmizí a další se posunou. */
  dropRules?: (index: number) => void;
  /** Jen porucha (Minimalistická podoba). */
  faultOnly?: boolean;
  /** Bez polohy vlevo / vpravo (karta je nemá). */
  noSides?: boolean;
  /** Přidá pravidlo Animací podle stavu: karta se při poruše rozsvítí červeně. */
  onFaultRule?: (entity: string) => void;
  /** Entita štítku Porucha se změnila nebo štítek zmizel: automatické pravidlo jde s ním. */
  onFaultEntity?: (from: string, to: string | undefined) => void;
  /** Má karta už pravidlo pro tuto entitu? */
  hasFaultRule?: (entity: string) => boolean;
  /** Druhy štítků k nabídnutí (Energie má vlastní; komentář 262). */
  kinds?: StatusKind[];
  /** Klíč nápovědy u entity štítku Déšť. */
  rainHint?: string;
  /** Pole „Jen když trvá déle než (h)“ (Bazén, návrh 36; ostatní karty jen schváleně). */
  forHours?: boolean;
}): TemplateResult {
  const t = o.t;
  const KINDS = o.kinds ?? DEFAULT_KINDS;
  const list = (Array.isArray(o.config.status) ? o.config.status : []) as StatusChip[];
  const save = (l: StatusChip[]) => o.set("status", l.length ? l : undefined);
  const k = o.open !== undefined && o.open < list.length ? o.open : undefined;
  const x = k !== undefined ? list[k] : undefined;
  const upd = (patch: Partial<StatusChip>) =>
    save(
      list.map((c, j) => {
        if (j !== k) return c;
        const next = { ...c, ...patch } as Record<string, unknown>;
        for (const key of Object.keys(next)) if (next[key] === undefined || next[key] === "") delete next[key];
        return next as StatusChip;
      }),
    );
  const add = (kind: StatusKind) => {
    const ids = Object.keys(o.hass?.states ?? {});
    const found = kind === "custom" ? [] : ids.filter((id) => /^(binary_sensor|sensor|switch|input_boolean|input_select)\./.test(id) && STATUS_GUESS[kind].test(id));
    // Přednost má entita stejného zařízení (stejný začátek názvu jako entity karty), ne třeba sušička (koment O39).
    const own = new Set([...JSON.stringify(o.config).matchAll(/"[a-z_]+\.([a-z0-9]+)_[a-z0-9_]+"/g)].map((m) => m[1]));
    const entity = found.find((id) => own.has(id.split(".")[1].split("_")[0])) ?? found[0];
    o.setOpen(list.length);
    save([...list, { kind, ...(entity ? { entity } : {}) }]);
    if (kind === "fault" && entity) o.onFaultRule?.(entity);
  };
  /** Kdy je štítek aktivní (koment O305): samo, stav, nebo porovnání čísla (< 20). */
  const whenField = (c: StatusChip, put: (p: Partial<StatusChip>) => void) => {
    const cond = chipCond(c.state);
    const id = c.entity ?? "";
    const value = cond ? cond.op : c.state !== undefined || asState.has(id) ? "eq" : "auto";
    const plain = cond ? cond.value : typeof c.state === "string" ? c.state : "";
    return html`${selectField({
      label: t("heat.ed_st_state"),
      value,
      options: [{ value: "auto", label: t(c.kind === "fault" ? "heat.st_when_auto_fault" : "heat.st_when_auto") }, ...RULE_OPS.map((op) => ({ value: op as string, label: t(`looks.op_${op}`) }))],
      onChange: (v) => {
        if (v === "eq") asState.add(id);
        else asState.delete(id);
        put({ state: v === "auto" ? undefined : v === "eq" ? plain || undefined : chipCondText(v as RuleOp, plain) });
      },
    })}
    ${cond ? textField({ label: t("looks.rules_value"), value: cond.value, example: "20", onChange: (v) => put({ state: chipCondText(cond.op, v) }) }) : nothing}`;
  };
  const nameOf = (c: StatusChip) => c.name || t(`heat.st_${c.kind ?? "custom"}`);
  const act = (label: string, value: StatusChip["tap_action"], def: string, onChange: (v: StatusChip["tap_action"]) => void) => actionField({ t, hass: o.hass, label, value, defaultLabel: def, onChange });
  const pos = o.config.status_pos ?? "top";
  const editor = x
    ? html`<div class="group">
        <p class="group-head">${(k ?? 0) + 1}. ${nameOf(x)}</p>
        ${selectField({ label: t("heat.ed_st_kind"), value: x.kind ?? "custom", options: KINDS.map((v) => ({ value: v, label: t(`heat.st_${v}`) })), onChange: (v) => upd({ kind: v as StatusKind }) })}
        ${x.kind === "autarky"
          ? html`<span class="hint">${t("heat.ed_st_autarky_hint")}</span>`
          : html`${entityField({ hass: o.hass, label: t("editor.entity"), value: x.entity, onChange: (v) => {
              const old = x.entity;
              upd({ entity: v || undefined });
              if (x.kind === "fault" && old) o.onFaultEntity?.(old, v || undefined);
            } })}
            ${x.kind === "rain" && o.rainHint ? html`<span class="hint">${t(o.rainHint)}</span>` : nothing}
            ${whenField(x, upd)}
            ${chipCond(x.state) || (x.state === undefined && !asState.has(x.entity ?? "")) ? nothing : textField({ label: t("looks.rules_value"), value: Array.isArray(x.state) ? x.state.join(", ") : x.state, example: "on", hint: t(x.kind === "fault" ? "heat.ed_st_state_fault" : "heat.ed_st_state_hint"), onChange: (v) => upd({ state: v ? (v.includes(",") ? v.split(",").map((y) => y.trim()) : v) : undefined }) })}
            ${o.forHours ? numberField({ label: t("heat.ed_st_for_hours"), value: x.for_hours, min: 0.5, max: 72, step: 0.5, hint: t("heat.ed_st_for_hours_hint"), placeholder: null, onChange: (v) => upd({ for_hours: v }) }) : nothing}`}
        ${textField({ label: t("editor.text_name"), value: x.name, placeholder: t(`heat.st_${x.kind ?? "custom"}`), onChange: (v) => upd({ name: v || undefined }) })}
        ${x.kind === "fault" ? textField({ label: t("heat.ed_st_attr"), value: x.text_attr, hint: t("heat.ed_st_attr_hint"), onChange: (v) => upd({ text_attr: v || undefined }) }) : nothing}
        ${x.kind === "fault" && x.entity && o.onFaultRule
          ? o.hasFaultRule?.(x.entity)
            ? html`<span class="hint">${t("heat.ed_fault_rule_has")}</span>`
            : html`<button type="button" class="secondary" @click=${() => o.onFaultRule!(x.entity!)}>${t("heat.ed_fault_rule_add")}</button><span class="hint">${t("heat.ed_fault_rule_hint")}</span>`
          : nothing}
        ${segmentedField<string>({ label: t("heat.ed_st_show"), value: x.show ?? "active", options: (["active", "always"] as const).map((v) => ({ value: v, label: t(`heat.st_show_${v}`) })), onChange: (v) => upd({ show: v === "active" ? undefined : "always" }) })}
        ${x.show === "always" ? textField({ label: t("heat.ed_st_off"), value: x.off_name, placeholder: x.kind === "tariff" ? t("heat.st_tariff_off") : nameOf(x), onChange: (v) => upd({ off_name: v || undefined }) }) : nothing}
        ${iconField({ hass: o.hass, label: t("heat.ed_icon"), value: x.icon, placeholder: STATUS_PRESETS[x.kind ?? "custom"].icon, onChange: (v) => upd({ icon: v || undefined }) })}
        ${colorField({ label: t("heat.ed_st_color"), value: x.color, inherited: STATUS_PRESETS[x.kind ?? "custom"].color, clearLabel: t("editor.use_default"), onChange: (v) => upd({ color: v || undefined }) })}
        ${o.parts
          ? selectField({ label: t("heat.ed_st_badge"), value: x.badge ?? "", options: [{ value: "", label: t("heat.ed_st_badge_none") }, ...o.parts.map((q) => ({ value: q.id, label: q.name }))], onChange: (v) => upd({ badge: v || undefined }) })
          : nothing}
        ${act(t("heat.ed_tap"), x.tap_action, t("tap.more-info"), (v) => upd({ tap_action: v }))}
        ${act(t("heat.ed_hold"), x.hold_action, t("tap.none"), (v) => upd({ hold_action: v }))}
        ${o.rules ? html`<details class="subsec"><summary><span>${t("looks.rules_title")}</span></summary>${o.rules(k!, x.entity)}</details>` : nothing}
      </div>`
    : nothing;
  return html`<span class="hint">${t(o.faultOnly ? "heat.ed_status_min_hint" : "heat.ed_status_hint")}</span>
    <div class="row-buttons">${KINDS.map((kind) => html`<button type="button" class="secondary" @click=${() => add(kind)}>+ ${t(`heat.st_${kind}`)}</button>`)}</div>
    ${list.length
      ? html`<vi-action-list
          .items=${list.map((c) => ({ name: nameOf(c), icon: c.icon || STATUS_PRESETS[c.kind ?? "custom"].icon, sub: c.kind === "autarky" ? t("heat.ed_st_autarky_sub") : c.entity ?? t("heat.ed_st_no_entity") }))}
          .labels=${{ move: t("editor.item_move"), remove: t("heat.ed_node_remove"), open: t("editor.item_open") }}
          @item-open=${(e: CustomEvent<{ index: number }>) => o.setOpen(k === e.detail.index ? undefined : e.detail.index)}
          @item-remove=${(e: CustomEvent<{ index: number }>) => {
            o.dropRules?.(e.detail.index);
            o.setOpen(undefined);
            const gone = list[e.detail.index];
            save(list.filter((_, j) => j !== e.detail.index));
            if (gone?.kind === "fault" && gone.entity) o.onFaultEntity?.(gone.entity, undefined);
          }}
          @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
            const next = [...list];
            const [y] = next.splice(e.detail.from, 1);
            next.splice(e.detail.to, 0, y);
            o.moveRules?.(e.detail.from, e.detail.to, list.length);
            o.setOpen(undefined);
            save(next);
          }}
          .open=${editor === nothing ? -1 : (k ?? -1)}
          >${editor === nothing ? nothing : html`<div slot="open">${editor}</div>`}</vi-action-list
        >
        <span class="hint">${t("editor.buttons_order_hint")}</span>`
      : nothing}
    ${list.length && !o.faultOnly
      ? html`${segmentedField<string>({ label: t("heat.ed_status_pos"), value: pos, options: (o.noSides ? (["top", "bottom"] as const) : (["top", "bottom", "left", "right"] as const)).map((v) => ({ value: v, label: t(`heat.st_pos_${v}`) })), onChange: (v) => o.set("status_pos", v === "top" ? undefined : v) })}
          ${segmentedField<string>({ label: t("heat.ed_status_layout"), value: pos === "left" || pos === "right" ? (o.config.status_layout === "icons" ? "icons" : "inline") : o.config.status_layout ?? "inline", options: (pos === "left" || pos === "right" ? (["inline", "icons"] as const) : (["inline", "fill", "icons"] as const)).map((v) => ({ value: v, label: t(`heat.st_layout_${v}`) })), onChange: (v) => o.set("status_layout", v === "inline" ? undefined : v) })}`
      : nothing}
`;
}
