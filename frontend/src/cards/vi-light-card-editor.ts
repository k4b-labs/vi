// Editor karty Světlo: vychází z editoru karty Režim (vzor všech editorů). Sekce Entity má jedno pole
// pro světlo nebo skupinu (skupina zapne seznam světel), u světla volitelně druhou část téhož svítidla
// a volitelně další světla do seznamu, každé i s ovládáním spolu s hlavní entitou (23. 11. 2026); Chování přidává přechod, nejnižší jas a skrytí při vypnutí.
// Sekce Seznam světel (24. 11. 2026) je postavená jako Předvolby a hodnoty: volby celého seznamu
// a pod nimi každé světlo (název, hodnota vpravo, minimalistická podoba, ťuknutí, podržení, písmo);
// ikony světel jsou ve Vzhled → Ikony, animace podle stavu ve Vzhled → Efekty, písmo i ve Vzhled → Písmo.
// Ostatní sekce vidí kartu jako Režim se světlem na ovladači (jas) a posuvníku (teplota / barva).
import { TOKEN_DEFAULTS } from "../tokens/tokens";
import { html, nothing, type TemplateResult } from "lit";

import { ViModeCardEditor } from "./vi-mode-card-editor";
import type { CardPart, CardSection, ModeCardConfig } from "./vi-mode-card";
import { actionField } from "../editor/action-field";
import { POPUP_ACTION } from "../core/actions";
import { extraLights, lightParts, lightPresets, memberIds, type LightCardConfig, type LightLink, type LightPart, type MemberItem } from "./vi-light-card";
import { listRow, moveItem, switchBlock } from "../editor/row-drag";
import { entityName } from "../core/entity-filter";
import type { SectionId } from "../editor/editor-base";
import { entityField, iconField, numberField, segmentedField, switchField, textField } from "../editor/fields";
import { renderTextStyle } from "../editor/font-settings";
import { renderAnimRules } from "../editor/anim-rules-editor";
import { hasTextStyles, type TextStyle } from "../core/text-styles";
import { kindsFor } from "../core/value-source";

/** Tečka světla ve výčtu členů, když karta nemá vlastní velikost. */
const MEMBER_MARKER = parseInt(TOKEN_DEFAULTS["size-tick"], 10);

export class ViLightCardEditor extends ViModeCardEditor {
  protected hasConfirmHours(): boolean {
    return true;
  }

  /** Zaškrtnuté „Svítidlo má dvě části“, dokud ještě není vybraná druhá část. */
  private twoParts = false;

  private isGroup(id: string | undefined): boolean {
    return !!id && Array.isArray(this.hass?.states?.[id]?.attributes?.entity_id);
  }

  /** Hlavní světlo nebo skupina; nově vybraná skupina zapne seznam světel a zruší druhou část svítidla. */
  private setMain(v: string): void {
    const c = (this.config ?? {}) as LightCardConfig;
    const group = this.isGroup(v);
    if (group && !this.isGroup(c.entity) && c.elements?.members === undefined) this.set("elements.members", true);
    // Seznam částí: hlavní světlo je první část (koment O73).
    if (Array.isArray(c.parts) && c.parts.length) {
      const list = this.rawParts();
      list[0] = { ...list[0], entity: v };
      this.setParts(list);
    }
    this.set("entity", v);
  }

  /** Části svítidla tak, jak jsou v nastavení (i rozepsané bez světla). */
  private rawParts(): LightPart[] {
    const c = this.lcfg;
    if (Array.isArray(c.parts)) return c.parts.map((x) => (typeof x === "string" ? { entity: x } : { entity: "", ...(x as Partial<LightPart>) }));
    return lightParts(c);
  }

  /** Uloží části; starší zápis entity_2 a entity_names se převede na seznam. */
  private setParts(list: LightPart[] | undefined): void {
    const c = this.lcfg;
    if (c.entity_2 !== undefined) this.set("entity_2", undefined);
    if (c.entity_names !== undefined) this.set("entity_names", undefined);
    if (!list) {
      this.set("parts", undefined);
      this.set("part_icons", undefined);
      return;
    }
    this.set(
      "parts",
      list.map((x) => {
        const o: Record<string, string> = {};
        if (x.entity) o.entity = x.entity;
        if (x.name) o.name = x.name;
        if (x.icon) o.icon = x.icon;
        return o.entity && Object.keys(o).length === 1 ? o.entity : o;
      }),
    );
    if (list[0]?.entity && list[0].entity !== c.entity) this.set("entity", list[0].entity);
  }

  /** Svítidlo s víc částmi (koment O73): seznam světel s ⠿, názvy a ikonami, vždy k dispozici. */
  private renderParts(c: LightCardConfig, t: (k: string) => string): TemplateResult {
    const list = this.rawParts();
    const on = this.twoParts || list.length >= 2 || Array.isArray(c.parts);
    const put = (i: number, patch: Partial<LightPart>) => this.setParts(list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    const defNames = [t("light.upper"), t("light.lower")];
    return html`${switchField({
        label: t("light.ed_parts"),
        checked: on,
        hint: t("light.ed_parts_hint"),
        onChange: (v) => {
          this.twoParts = v;
          if (v) {
            const old = this.takeKept<{ parts: LightPart[]; icons?: boolean }>("parts");
            this.setParts(old?.parts ?? [{ entity: c.entity ?? "" }, { entity: "" }]);
            if (old?.icons) this.set("part_icons", true);
          } else {
            this.keepValue("parts", { parts: list, icons: c.part_icons || undefined });
            this.setParts(undefined);
          }
          this.requestUpdate();
        },
      })}
      ${on
        ? html`<div class="rules">
            ${list.map((x, i) => {
              const st = x.entity ? this.hass?.states?.[x.entity] : undefined;
              const name = x.name || (list.length === 2 ? defNames[i] : x.entity ? entityName(st, x.entity) : `${t("light.ed_part")} ${i + 1}`);
              return listRow({
                drag: { label: t("editor.item_move"), index: i, count: list.length, move: (a, b) => this.setParts(moveItem(list, a, b)) },
                name,
                sub: `${t("light.ed_part")} ${i + 1}`,
                icon: c.part_icons ? x.icon || c.icon || undefined : undefined,
                open: !x.entity,
                remove: list.length > 2 ? { label: t("light.ed_part_remove"), onRemove: () => this.setParts(list.filter((_, j) => j !== i)) } : undefined,
                body: html`${entityField({ hass: this.hass, label: t("light.ed_entity"), value: x.entity, domains: ["light"], onChange: (v) => put(i, { entity: v }) })}
                  ${textField({ label: t("editor.item_name"), value: x.name, placeholder: name, onChange: (v) => put(i, { name: v || undefined }) })}
                  ${c.part_icons ? iconField({ hass: this.hass, label: t("light.ed_part_icon"), value: x.icon, placeholder: c.icon, onChange: (v) => put(i, { icon: v || undefined }) }) : nothing}`,
              });
            })}
            <button type="button" class="add" @click=${() => this.setParts([...list, { entity: "" }])}>+ ${t("light.ed_part_add")}</button>
          </div>
          ${switchField({ label: t("light.ed_part_icons"), checked: c.part_icons === true, hint: t("light.ed_part_icons_hint"), onChange: (v) => this.set("part_icons", v || undefined) })}`
        : nothing}`;
  }

  private setLights(list: LightLink[] | undefined): void {
    this.set("lights", list?.map((x) => (x.linked ? { entity: x.entity, linked: true } : x.entity || {})));
  }

  private get lcfg(): LightCardConfig {
    return (this.config ?? {}) as LightCardConfig;
  }

  /** Světla seznamu (skupina a další světla). */
  private memberList(): string[] {
    const c = this.lcfg;
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    return memberIds(st?.attributes?.entity_id, c);
  }

  /** Seznam se ukazuje (u skupiny nebo s dalšími světly; jde vypnout). */
  private membersShown(): boolean {
    const c = this.lcfg;
    return (c.elements?.members ?? extraLights(c).length > 0) && this.memberList().length > 0;
  }

  private memberName(id: string): string {
    const own = this.lcfg.member_items?.[id]?.name;
    const n = this.hass?.states?.[id]?.attributes?.friendly_name;
    return own || (typeof n === "string" ? n : id);
  }

  private putMember(id: string, patch: Partial<MemberItem>): void {
    const all = this.lcfg.member_items ?? {};
    this.set("member_items", { ...all, [id]: { ...all[id], ...patch } });
  }

  /** Řádek světla v podmenu (jako řádek předvolby): ikona, název, entita. */
  private memberSummary(id: string, badge?: TemplateResult | typeof nothing): TemplateResult {
    const it = this.lcfg.member_items?.[id] ?? {};
    const ic = this.hass?.states?.[id]?.attributes?.icon;
    const icon = it.icon || (typeof ic === "string" ? ic : "mdi:lightbulb");
    return html`<summary>
      <span class="pr-title"><vi-icon class="pr-icon" .icon=${icon} still></vi-icon><span><b>${this.memberName(id)}</b><small>${id}</small></span></span>
      ${badge ?? nothing}
    </summary>`;
  }

  /** Sekce Seznam světel: volby celého seznamu a každé světlo zvlášť. */
  private renderMembers(): TemplateResult {
    const c = this.lcfg;
    const t = (k: string) => this.t(k);
    const tt = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const possible = Array.isArray(st?.attributes?.entity_id) || Array.isArray(c.lights) || extraLights(c).length > 0;
    if (!possible) return html`<p class="hint">${t("light.ed_members_none")}</p>`;
    const ids = this.memberList();
    const own = c.member_actions ?? {};
    const putAct = (id: string, key: "tap_action" | "hold_action", v: unknown) => this.set("member_actions", { ...own, [id]: { ...own[id], [key]: v } });
    const minimal = Array.isArray(c.member_minimal) ? c.member_minimal : [];
    const valueOpts = (withDefault: boolean) => [
      ...(withDefault ? [{ value: "default", label: t("light.mv_default") }] : []),
      { value: "brightness", label: t("light.mv_brightness") },
      { value: "state", label: t("light.mv_state") },
      { value: "none", label: t("light.mk_none") },
    ];
    return html`
      ${switchField({ label: t("light.ed_members"), checked: c.elements?.members ?? extraLights(c).length > 0, hint: t("light.ed_members_hint"), onChange: (v) => this.set("elements.members", v) })}
      ${this.membersShown()
        ? html`
            ${switchField({ label: t("light.ed_members_summary"), checked: c.members_summary === true, hint: t("light.ed_members_summary_hint"), onChange: (v) => this.set("members_summary", v ? true : undefined) })}
            ${segmentedField<string>({ label: t("light.ed_member_value"), value: c.member_value ?? "brightness", options: valueOpts(false), onChange: (v) => this.set("member_value", v === "brightness" ? undefined : v) })}
            <p class="group-title">${t("light.ed_member_actions")}</p>
            ${actionField({ t: tt, hass: this.hass, label: t("light.ed_member_tap"), value: c.member_tap_action, defaultLabel: t("light.ed_member_tap_default"), extra: [POPUP_ACTION], onChange: (v) => this.set("member_tap_action", v) })}
            ${actionField({ t: tt, hass: this.hass, label: t("light.ed_member_hold"), value: c.member_hold_action, defaultLabel: t("light.ed_member_hold_default"), extra: [POPUP_ACTION], onChange: (v) => this.set("member_hold_action", v) })}
            <p class="group-title">${t("light.ed_member_lights")}</p>
            <span class="hint">${t("light.ed_member_lights_hint")}</span>
            ${ids.map((id) => {
              const it = c.member_items?.[id] ?? {};
              const custom = Object.keys(it).length > 0 || !!own[id]?.tap_action || !!own[id]?.hold_action || minimal.includes(id);
              const n = this.hass?.states?.[id]?.attributes?.friendly_name;
              const bri = kindsFor(this.hass, id).includes("brightness");
              return html`<details class="subsec preset-row">
                ${this.memberSummary(id, custom ? html`<span class="badge custom">${t("looks.badge_custom")}</span>` : nothing)}
                ${switchField({ label: t("editor.text_name"), checked: it.show_name !== false, onChange: (v) => this.putMember(id, { show_name: v ? undefined : false }) })}
                ${it.show_name === false ? nothing : textField({ label: t("editor.text_custom"), value: it.name, placeholder: typeof n === "string" ? n : id, onChange: (v) => this.putMember(id, { name: v || undefined }) })}
                ${segmentedField<string>({ label: t("light.ed_member_value"), value: it.value ?? "default", options: valueOpts(true), onChange: (v) => this.putMember(id, { value: v === "default" ? undefined : (v as MemberItem["value"]) }) })}
                ${bri
                  ? switchField({
                      label: t("light.ed_member_minimal"),
                      checked: minimal.includes(id),
                      hint: t("light.ed_minimal_hint"),
                      onChange: (v) => {
                        const next = v ? [...minimal.filter((x) => x !== id), id] : minimal.filter((x) => x !== id);
                        this.set("member_minimal", next.length ? next : undefined);
                      },
                    })
                  : nothing}
                ${actionField({ t: tt, hass: this.hass, label: t("light.ed_member_tap_one"), value: own[id]?.tap_action, defaultLabel: t("light.ed_member_as_all"), extra: [POPUP_ACTION], onChange: (v) => putAct(id, "tap_action", v) })}
                ${actionField({ t: tt, hass: this.hass, label: t("light.ed_member_hold_one"), value: own[id]?.hold_action, defaultLabel: t("light.ed_member_as_all"), extra: [POPUP_ACTION], onChange: (v) => putAct(id, "hold_action", v) })}
                ${this.memberFontFields(id)}
                <span class="hint">${t("light.ed_member_where")}</span>
              </details>`;
            })}`
        : nothing}
    `;
  }

  /** Písmo názvu a hodnoty jednoho světla (v Seznamu světel i ve Vzhled → Písmo). */
  private memberFontFields(id: string, open = false): TemplateResult {
    const it = this.lcfg.member_items?.[id] ?? {};
    const tt = (k: string, v?: Record<string, string>) => this.t(k, v);
    const setF = (k: "name" | "value", v: TextStyle | undefined) => this.putMember(id, { fonts: { ...(it.fonts ?? {}), [k]: v } });
    return html`${renderTextStyle({ t: tt, label: this.t("light.ed_member_font_name"), value: it.fonts?.name, sizeToken: "font-size-body", weightToken: "font-weight-label", onChange: (v) => setF("name", v), open })}
      ${renderTextStyle({ t: tt, label: this.t("light.ed_member_font_value"), value: it.fonts?.value, sizeToken: "font-size-small", weightToken: "font-weight-label", onChange: (v) => setF("value", v), open })}`;
  }

  /** Předvolby Za sebou (návrh 30, bod 4) a ↶ Vrátit (bod 5). */
  protected hasPresetsLayout(): boolean {
    return true;
  }

  protected hasModeUndo(): boolean {
    return true;
  }

  /** Obsah → Stav: co ukázat, když je zadaný příkon (návrh 30, bod 2). */
  protected stateFieldExtra(): TemplateResult | typeof nothing {
    const c = this.lcfg;
    if (!c.power_entity) return nothing;
    return segmentedField<"power" | "state" | "both">({
      label: this.t("switch.ed_state_show"),
      value: c.state_show ?? "both",
      options: [
        { value: "state", label: this.t("switch.show_state") },
        { value: "power", label: this.t("switch.show_power") },
        { value: "both", label: this.t("switch.show_both") },
      ],
      onChange: (v) => this.set("state_show", v === "both" ? undefined : v),
    });
  }

  /** Přepínače Bílá / Barva a Horní / Dolní / Obě: šířka a animace tlačítek. */
  protected hasSunValues(): boolean {
    return true;
  }

  protected hasButtonRows(): boolean {
    return true;
  }

  // ---------- minimalistická podoba: jen co se v ní uplatní (komenty O4–O15) ----------

  protected minimalLow(): boolean {
    return true;
  }

  /** Svítidlo ze dvou částí má dva posuvníky jasu. */
  protected minimalControlChoice(): boolean {
    return lightParts(this.lcfg).length < 2;
  }

  protected minimalHint(): TemplateResult {
    return html`<span class="hint">${this.t("minimal.hint_form")} ${this.t("minimal.hint_window")}</span>`;
  }

  protected minimalGestureParts() {
    const parts = super.minimalGestureParts().filter((p) => p.id !== "value" || lightParts(this.lcfg).length < 2);
    return [
      ...parts.filter((p) => p.id !== "card"),
      { id: "card" as CardPart, def: this.t("minimal.card_default"), extra: [POPUP_ACTION] },
    ];
  }

  protected sectionIds(): SectionId[] {
    const base = super.sectionIds();
    if (this.minimalRow()) return base;
    const i = base.indexOf("values") + 1;
    return [...base.slice(0, i), "members", ...base.slice(i)];
  }

  /** Vzhled → Písmo: světla seznamu (název a hodnota). */
  protected extraFonts(): TemplateResult | typeof nothing {
    if (!this.membersShown()) return nothing;
    return html`<p class="group-title">${this.t("editor.section_members")}</p>
      ${this.memberList().map(
        (id) => html`<details class="subsec preset-row">
          ${this.memberSummary(id, hasTextStyles(this.lcfg.member_items?.[id]?.fonts) ? html`<span class="badge custom">${this.t("looks.badge_custom")}</span>` : nothing)}
          ${this.memberFontFields(id, true)}
        </details>`,
      )}`;
  }

  /** Vzhled → Ikony → Ikony seznamu světel: značka, velikost a ikona každého světla. */
  protected extraIcons(): TemplateResult | typeof nothing {
    if (!this.membersShown()) return nothing;
    const c = this.lcfg;
    const t = (k: string) => this.t(k);
    return html`<details class="subsec">
      <summary><span>${t("light.ed_member_icons")}</span></summary>
      ${segmentedField<"dot" | "square" | "rounded" | "icon" | "none">({
        label: t("light.ed_marker"),
        value: c.member_marker ?? "dot",
        options: [
          { value: "dot", label: t("light.mk_dot") },
          { value: "square", label: t("light.mk_square") },
          { value: "rounded", label: t("light.mk_rounded") },
          { value: "icon", label: t("light.mk_icon") },
          { value: "none", label: t("light.mk_none") },
        ],
        onChange: (v) => this.set("member_marker", v === "dot" ? undefined : v),
      })}
      ${c.member_marker !== "none" ? numberField({ label: t("light.ed_marker_size"), value: c.member_marker_size, min: 4, max: 32, step: 1, placeholder: MEMBER_MARKER, onChange: (v) => this.set("member_marker_size", v) }) : nothing}
      ${this.memberList().map((id) => {
        const it = c.member_items?.[id] ?? {};
        const ic = this.hass?.states?.[id]?.attributes?.icon;
        return html`<details class="subsec preset-row">
          ${this.memberSummary(id)}
          ${switchField({ label: this.t("editor.icon_none"), checked: it.hide_icon === true, onChange: (v) => this.putMember(id, { hide_icon: v || undefined }) })}
          ${it.hide_icon
            ? nothing
            : html`${iconField({ hass: this.hass, label: this.t("editor.icon"), value: it.icon, placeholder: typeof ic === "string" ? ic : "mdi:lightbulb", onChange: (v) => this.putMember(id, { icon: v || undefined }) })}
                ${numberField({ label: this.t("editor.icon_size"), value: it.icon_size, min: 4, max: 64, step: 1, hint: t("light.ed_member_icon_hint"), placeholder: c.member_marker_size ?? MEMBER_MARKER, onChange: (v) => this.putMember(id, { icon_size: v }) })}`}
        </details>`;
      })}
    </details>`;
  }

  /** Vzhled → Efekty → Animace podle stavu: každé světlo seznamu. */
  protected extraAnimations(): TemplateResult | typeof nothing {
    if (!this.membersShown()) return nothing;
    const tt = (k: string, v?: Record<string, string>) => this.t(k, v);
    return html`<p class="group-title">${this.t("editor.section_members")}</p>
      ${this.memberList().map((id) => {
        const it = this.lcfg.member_items?.[id] ?? {};
        const n = Array.isArray(it.animation_rules) ? it.animation_rules.length : 0;
        return html`<details class="subsec preset-row">
          ${this.memberSummary(id, n ? html`<span class="badge custom">${n}</span>` : nothing)}
          ${segmentedField<"on" | "off">({
            label: "",
            value: it.animation_rules_off ? "off" : "on",
            options: [
              { value: "on", label: this.t("editor.aura_on") },
              { value: "off", label: this.t("editor.aura_off") },
            ],
            onChange: (v) => this.putMember(id, { animation_rules_off: v === "off" ? true : undefined }),
          })}
          ${it.animation_rules_off
            ? nothing
            : renderAnimRules({ hass: this.hass, t: tt, rules: it.animation_rules, entityHint: this.t("looks.rules_item_entity"), fallbackEntity: id, onChange: (r) => this.putMember(id, { animation_rules: r }) })}
        </details>`;
      })}`;
  }

  private renderEntity(c: LightCardConfig, t: (k: string) => string): TemplateResult {
    const group = this.isGroup(c.entity);
    const more = Array.isArray(c.lights);
    const lights = Array.isArray(c.lights) ? c.lights.map((x) => (typeof x === "string" ? { entity: x } : { entity: "", ...(x as object) } as LightLink)) : [];
    const put = (i: number, patch: Partial<LightLink>) => this.setLights(lights.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    return html`
      ${entityField({ hass: this.hass, label: t("light.ed_entity"), value: c.entity ?? lightParts(c)[0]?.entity, domains: ["light"], onChange: (v) => this.setMain(v) })}
      <span class="hint">${t(group ? "light.ed_entity_group_hint" : "light.ed_entity_hint")}</span>
      ${this.minimalRow()
        ? nothing
        : html`${entityField({ hass: this.hass, label: t("light.ed_power"), value: c.power_entity, domains: ["sensor"], onChange: (v) => this.set("power_entity", v || undefined) })}
            <span class="hint">${t("light.ed_power_hint")}</span>`}
      ${this.renderParts(c, t)}
      ${switchField({
        label: t("light.ed_more"),
        checked: more,
        hint: t("light.ed_more_hint"),
        onChange: (v) => {
          if (v && c.elements?.members === undefined) this.set("elements.members", true);
          this.keepSwitch("lights", v, () => (extraLights(c).length ? extraLights(c) : [{ entity: "" }]));
        },
      })}
      ${more
        ? html`<div class="rules">
            ${lights.map(
              (x, i) => html`<div class="rule">
                <div class="rule-head">
                  <b>${t("light.ed_more_item")} ${i + 1}</b>
                  <button type="button" class="rule-btn" aria-label=${t("light.ed_more_remove")} @click=${() => this.setLights(lights.filter((_, j) => j !== i))}>×</button>
                </div>
                ${entityField({ hass: this.hass, label: t("light.ed_more_entity"), value: x.entity, domains: ["light"], onChange: (v) => put(i, { entity: v }) })}
                ${switchField({ label: t("light.ed_linked"), checked: x.linked === true, hint: t("light.ed_linked_hint"), onChange: (v) => put(i, { linked: v || undefined }) })}
              </div>`,
            )}
            <button type="button" class="add" @click=${() => this.setLights([...lights, { entity: "" }])}>+ ${t("light.ed_more_add")}</button>
          </div>`
        : nothing}
    `;
  }
  protected get cfg(): ModeCardConfig {
    const c = (this.config ?? {}) as LightCardConfig;
    const kinds = c.entity ? kindsFor(this.hass, c.entity) : [];
    const slider = kinds.includes("color_temp") ? "color_temp" : kinds.includes("hue") ? "hue" : undefined;
    return {
      ...c,
      dial_entity: c.dial_entity ?? c.entity,
      dial_attribute: c.dial_attribute ?? "brightness",
      slider_entity: c.slider_entity ?? (slider ? c.entity : undefined),
      slider_attribute: c.slider_attribute ?? slider,
      presets: c.presets ?? lightPresets((k) => this.t(k)),
    } as ModeCardConfig;
  }

  protected extraParts(): CardSection[] {
    const c = (this.config ?? {}) as LightCardConfig;
    return [...super.extraParts(), ...(c.elements?.effects ? (["effects"] as CardSection[]) : []), ...((c.elements?.members ?? extraLights(c).length > 0) ? (["members"] as CardSection[]) : [])];
  }

  protected presetLight(): string | undefined {
    return (this.config as LightCardConfig | undefined)?.entity;
  }

  /** Rozložení: výběr efektu na kartě (nad tlačítkem Obnovit původní rozložení, které je vždy poslední). */
  protected layoutExtra(): unknown {
    const c = (this.config ?? {}) as LightCardConfig;
    const t = (k: string) => this.t(k);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const hasEffects = Array.isArray(st?.attributes?.effect_list) && (st!.attributes.effect_list as unknown[]).length > 0;
    return hasEffects
      ? switchBlock({
          label: t("light.part_effects"),
          checked: c.elements?.effects === true,
          onChange: (v) => this.set("elements.effects", v || undefined),
          body: () => html`<span class="hint">${t("light.ed_effects_hint")}</span>
            ${segmentedField<"menu" | "chips" | "list">({
                label: t("light.ed_effect_style"),
                value: c.effect_style ?? "menu",
                options: [
                  { value: "menu", label: t("light.es_menu") },
                  { value: "chips", label: t("light.es_chips") },
                  { value: "list", label: t("light.es_list") },
                ],
                onChange: (v) => this.set("effect_style", v === "menu" ? undefined : v),
              })}`,
        })
      : nothing;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = (this.config ?? {}) as LightCardConfig;
    const t = (k: string) => this.t(k);
    if (id === "entity") return this.renderEntity(c, t);
    if (id === "behavior")
      return html`
        ${numberField({ label: t("light.ed_transition"), value: c.transition, min: 0, max: 60, step: 0.5, hint: t("light.ed_transition_hint"), placeholder: null, onChange: (v) => this.set("transition", v) })}
        ${numberField({ label: t("light.ed_min"), value: c.min_brightness, min: 1, max: 50, step: 1, hint: t("light.ed_min_hint"), placeholder: null, onChange: (v) => this.set("min_brightness", v) })}
        ${this.minimalRow() ? nothing : switchField({ label: t("light.ed_hide"), checked: c.hide_when_off === true, onChange: (v) => this.set("hide_when_off", v || undefined) })}
        ${super.renderSection(id)}
      `;
    if (id === "members") return this.renderMembers();
    if (id === "dial") {
      // Barevné kolo (návrh 34, bod 15): jen u světel s barvou; výchozí posuvník beze změny.
      const hue = [c.entity, ...lightParts(c).map((p) => p.entity)].some((e) => e && kindsFor(this.hass, e).includes("hue"));
      return html`${super.renderSection(id)}
        ${hue
          ? segmentedField<string>({
              label: t("light.ed_wheel"),
              value: c.color_wheel ?? "slider",
              options: (["slider", "popup", "card", "below"] as const).map((v) => ({ value: v, label: t(`light.wheel_${v}`) })),
              onChange: (v) => this.set("color_wheel", v === "slider" ? undefined : v),
            })
          : nothing}
        ${hue ? html`<span class="hint">${t("light.ed_wheel_hint")}</span>` : nothing}`;
    }
    return super.renderSection(id);
  }
}
