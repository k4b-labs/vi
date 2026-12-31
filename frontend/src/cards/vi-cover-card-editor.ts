// Editor karty Rolety a pergola (2. 12. 2026): bloky z editoru karty Režim. Entity: roleta a otočený
// posuvník. Obsah: název, stav (stav a poloha), podtitul, popisky posuvníků. Chování (Ťuknutí a
// podržení, Potvrzení otevření a zavření), Předvolby a hodnoty (Otevřeno / Stín / Zavřeno), Vzhled,
// Rozložení (podoba, tlačítka Otevřít / Stop / Zavřít, posuvníky, pořadí částí) a Pokročilé.
// Návrh 29: další rolety (Blok 2), automatika, meze polohy, Za sebou, lamely u předvolby, ↶ Vrátit,
// zamknutí otevírání, animace tlačítek, svislý posuvník s výplní, minimalistická s posuvníkem.
import type { StatusKind } from "../parts/status-chips";
import { windowField } from "../editor/window-field";
import { windowIds } from "../parts/window-sensor";
import { renderTextStyle } from "../editor/font-settings";
import { hasTextStyles, type TextSpec } from "../core/text-styles";
import { html, nothing, type TemplateResult } from "lit";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { COVER_DOMAINS, COVER_PRESETS, coverFeatures, coverLocks, coverMembers, coverTextSpecs, isCoverConfig, type CoverCardConfig, type CoverCmd, type CoverLock, type CoverMember } from "./vi-cover-card";
import { RULE_OPS } from "../core/anim-rules";
import { renderAnimRules } from "../editor/anim-rules-editor";
import { listRow, moveItem, switchBlock } from "../editor/row-drag";
import type { CardSection, ModeCardConfig } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, numberField, segmentedField, selectField, switchField, textField } from "../editor/fields";
import { entityArea, entityName } from "../core/entity-filter";
import type { ActionItem } from "../core/entity-actions";
import type { TokenGroup } from "../tokens/tokens";

interface TimedItem {
  open_s: number;
  close_s: number;
  tilt_deg?: number | null;
  entity_id?: string | null;
}

export class ViCoverCardEditor extends ViModeCardEditor {
  /** Rolety: vítr, déšť, porucha a vlastní (koment 388). */
  protected hasSunValues(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["wind", "rain", "fault", "custom"];
  }

  protected hasStatusChips(): boolean {
    return true;
  }

  protected hasButtonRows(): boolean {
    return true;
  }

  private get cc(): CoverCardConfig {
    return (this.config ?? {}) as CoverCardConfig;
  }

  private feats() {
    const id = this.cc.entity;
    return coverFeatures(id ? (this.hass?.states?.[id]?.attributes as Record<string, unknown> | undefined) : undefined);
  }

  /** Bloky vzoru vidí roletu jako posuvník polohy a (umí-li to) posuvník lamel. */
  protected get cfg(): ModeCardConfig {
    const c = this.cc;
    const f = this.feats();
    return {
      ...c,
      slider_entity: f.position ? c.entity : undefined,
      slider_attribute: "position",
      dial_entity: f.tilt ? c.entity : undefined,
      dial_attribute: "tilt",
      dial_type: c.dial_type === "round" ? undefined : "slider",
    } as ModeCardConfig;
  }

  /** Otevřený řádek seznamu dalších rolet. */
  private openCover = -1;

  private setCovers(list: CoverMember[] | undefined): void {
    this.set(
      "covers",
      list?.map((x) => {
        const fonts = hasTextStyles(x.fonts) ? { fonts: x.fonts } : {};
        return x.name || x.control || x.fonts ? { entity: x.entity, ...(x.name ? { name: x.name } : {}), ...(x.control ? { control: x.control } : {}), ...fonts } : x.entity;
      }),
    );
  }

  /** Má některá roleta seznamu lamely? */
  private membersWithTilt(): boolean {
    const c = this.cc;
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    return coverMembers(st?.attributes?.entity_id, c).some((m) => coverFeatures(this.hass?.states?.[m.entity]?.attributes as Record<string, unknown> | undefined).tilt);
  }

  /** Lze ukázat seznam rolet (skupina nebo covers:)? */
  private hasMembers(): boolean {
    const c = this.cc;
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    return coverMembers(st?.attributes?.entity_id, c).length > 0;
  }

  /** Domény hlavní entity (karta Zámek přidá lock). */
  protected entityDomains(): string[] {
    return COVER_DOMAINS;
  }

  protected entityLabelKey(): string {
    return "cover.ed_entity";
  }

  protected hasPresetsLayout(): boolean {
    return true;
  }

  /** Předvolba polohy: lamely po dojetí (bod 8). */
  protected presetExtra(item: ActionItem, put: (it: ActionItem) => void): TemplateResult | typeof nothing {
    const f = this.feats();
    if (!f.position || !f.tilt || (item.type && item.type !== "slider")) return nothing;
    return numberField({ placeholder: null,
      label: this.t("cover.ed_preset_tilt"),
      value: item.tilt,
      min: 0,
      max: 100,
      step: 1,
      hint: this.t("cover.ed_preset_tilt_hint"),
      onChange: (v) => {
        const next = { ...item, tilt: v };
        if (v === undefined) delete next.tilt;
        put(next);
      },
    });
  }

  /** Animace tlačítek Otevřít / Stop / Zavřít podle stavu (bod 7b). */
  protected extraAnimations(): TemplateResult | typeof nothing {
    const c = this.cc;
    if (c.elements?.buttons === false) return nothing;
    const f = this.feats();
    const cmds = (["open", "stop", "close"] as CoverCmd[]).filter((k) => (k === "open" ? f.open : k === "stop" ? f.stop : f.close));
    const count = (r: unknown) => (Array.isArray(r) && r.length ? html`<span class="badge custom">${r.length}</span>` : nothing);
    return html`<p class="group-title">${this.t("cover.buttons")}</p>
      ${cmds.map(
        (k) => html`<details class="subsec">
          <summary><span>${this.t(`cover.${k}`)}</span>${count(c.button_rules?.[k])}</summary>
          ${renderAnimRules({
            hass: this.hass,
            t: (key, v) => this.t(key, v),
            rules: c.button_rules?.[k],
            key: `cover-${k}`,
            entityHint: this.t("looks.rules_card_entity"),
            fallbackEntity: c.entity,
            onChange: (r) => this.set(`button_rules.${k}`, r),
          })}
        </details>`,
      )}`;
  }

  /** Čáry a šířka Dalších hodnot jsou v Prvcích karty u přepínače Další hodnoty, ne podruhé na konci (komenty 403, 404). */
  protected sectionExtra(id: SectionId): TemplateResult | typeof nothing {
    if (id === "parts") return nothing;
    return super.sectionExtra(id);
  }

  protected minWidth(): CardWidth {
    return this.cc.layout === "minimal" ? "quarter" : "third";
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "appearance", "layout", "advanced"];
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls"];
  }

  protected extraParts(): CardSection[] {
    const c = this.cc;
    return [
      ...super.extraParts(),
      ...(c.elements?.buttons !== false ? (["modes"] as CardSection[]) : []),
      ...(c.automation && c.elements?.automation !== false ? (["auto"] as CardSection[]) : []),
      ...(this.hasMembers() && c.covers_layout !== "hidden" && c.elements?.covers !== false ? (["covers"] as CardSection[]) : []),
    ];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "modes"
      ? this.t("cover.buttons")
      : p === "slider"
        ? this.t("cover.position")
        : p === "dial"
          ? this.t("cover.tilt")
          : p === "auto"
            ? this.t("cover.auto")
            : p === "covers"
              ? this.t("cover.ed_covers")
              : undefined;
  }

  protected sliderPresetItems(): ActionItem[] {
    const inv = this.cc.invert === true;
    return COVER_PRESETS.map((p) => ({ type: "slider", name: this.t(`cover.preset_${p.key}`), value: inv ? 100 - p.value : p.value }) as ActionItem);
  }

  protected defaultPresetItems(): ActionItem[] {
    // Roleta jen s lamelami (pergola): předvolby natočení.
    if (!this.feats().tilt) return [];
    const inv = this.cc.invert === true;
    return COVER_PRESETS.map((p) => ({ type: "dial", name: this.t(`cover.tilt_${p.key}`), value: inv ? 100 - p.value : p.value }) as ActionItem);
  }

  /** Lamely jako posuvník (výchozí), nebo kruhový ovladač (dial_type: round). */
  protected dialTypeField(): TemplateResult {
    return segmentedField<"round" | "slider">({
      label: this.t("cover.tilt_type"),
      value: this.cc.dial_type === "round" ? "round" : "slider",
      options: [
        { value: "slider", label: this.t("editor.dial_type_slider") },
        { value: "round", label: this.t("editor.dial_type_round") },
      ],
      onChange: (v) => this.set("dial_type", v === "round" ? "round" : undefined),
    });
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.cc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const f = this.feats();
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t(this.entityLabelKey()), value: this.timedSource(c.entity), domains: this.entityDomains(), onChange: (v) => this.set("entity", (v && this.timed?.[v]?.entity_id) || v || undefined) })}
          ${!c.entity || this.hasMembers() ? html`<span class="hint">${t("cover.ed_entity_optional")}</span>` : nothing}
          ${st
            ? html`<span class="hint">${t("cover.ed_features", {
                list: [f.position ? t("cover.position") : "", f.tilt ? t("cover.tilt") : "", f.stop ? t("cover.stop") : ""].filter(Boolean).join(", ") || t("cover.ed_only_buttons"),
              })}</span>`
            : nothing}
          ${this.timedBlock()}
          ${f.position || f.tilt ? switchField({ label: t("cover.invert"), checked: c.invert === true, hint: t("cover.invert_hint"), onChange: (v) => this.set("invert", v || undefined) }) : nothing}
          ${this.coversBlock()}
          ${entityField({ hass: this.hass, label: t("cover.ed_automation"), value: c.automation, domains: ["automation", "input_boolean", "switch"], onChange: (v) => this.set("automation", v || undefined) })}
          <span class="hint">${t("cover.ed_automation_hint")}</span>
          ${this.windowBlock()}
          ${c.automation ? textField({ label: t("cover.ed_automation_name"), value: c.automation_name, placeholder: t("cover.auto"), onChange: (v) => this.set("automation_name", v || undefined) }) : nothing}
        `;
      case "behavior":
        return html`${super.renderSection(id) ?? nothing}
          ${segmentedField<string>({
            label: t("cover.ed_undo"),
            value: String(c.undo ?? 0),
            options: [
              { value: "0", label: t("cover.undo_off") },
              { value: "15", label: "15 s" },
              { value: "30", label: "30 s" },
              { value: "60", label: "1 min" },
            ],
            onChange: (v) => this.set("undo", v === "0" ? undefined : Number(v)),
          })}
          <span class="hint">${t("cover.ed_undo_hint")}</span>
          ${f.open || f.close || !st ? this.lockBlock() : nothing}`;
      case "values":
        return html`${super.renderSection(id) ?? nothing}
          ${f.position
            ? html`<details class="subsec">
                <summary><span>${t("cover.ed_limits")}</span></summary>
                ${numberField({ label: t("cover.ed_min"), value: c.min_position, min: 0, max: 100, step: 1, placeholder: 0, onChange: (v) => this.set("min_position", v) })}
                ${numberField({ label: t("cover.ed_max"), value: c.max_position, min: 0, max: 100, step: 1, placeholder: 100, onChange: (v) => this.set("max_position", v) })}
                <span class="hint">${t("cover.ed_limits_hint")}</span>
                ${switchField({ label: t("cover.ed_limit_buttons"), checked: c.limit_buttons !== false, onChange: (v) => this.set("limit_buttons", v ? undefined : false) })}
              </details>`
            : nothing}`;
      case "content": {
        // Robot a Zabezpečení dědí tento editor: bity supported_features vysavače či alarmu nejsou poloha rolety (21. 12. 2026).
        const isCover = COVER_DOMAINS.includes(String(c.entity ?? "").split(".")[0]);
        type K = "name" | "state" | "subtitle" | "slider_name" | "dial_name";
        const on = (k: K) => (c.texts as Record<string, boolean> | undefined)?.[k] !== false;
        const toggle = (k: K, label: string, field?: TemplateResult) => html`<div class="text-item">
          ${switchField({ label, checked: on(k), onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) })}
          ${on(k) && field ? field : nothing}
        </div>`;
        return html`
          ${toggle("name", t("editor.text_name"), textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: entityName(st, c.entity ?? ""), onChange: (v) => this.set("name", v) }))}
          ${toggle("state", t("editor.text_state"), textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) }))}
          ${toggle("subtitle", t("editor.text_subtitle"), textField({ label: t("editor.text_custom"), value: c.subtitle, placeholder: entityArea(this.hass, c.entity ?? ""), onChange: (v) => this.set("subtitle", v) }))}
          ${f.position && isCover ? toggle("slider_name", t("cover.text_position"), textField({ label: t("editor.text_custom"), value: c.slider_name, placeholder: t(c.invert ? "cover.closing_amount" : "cover.position"), onChange: (v) => this.set("slider_name", v) })) : nothing}
          ${f.tilt && isCover ? toggle("dial_name", t("cover.text_tilt"), textField({ label: t("editor.text_custom"), value: c.tilt_name, placeholder: t("cover.tilt"), onChange: (v) => this.set("tilt_name", v) })) : nothing}
          ${this.hasMembers() ? switchField({ label: t("cover.ed_members_summary"), checked: c.members_summary !== false, hint: t("cover.ed_members_summary_hint"), onChange: (v) => this.set("members_summary", v ? undefined : false) }) : nothing}
        `;
      }
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        const small = c.layout === "compact" || c.layout === "minimal";
        return html`
          ${switchField({ label: t("cover.buttons"), checked: el("buttons") !== false, onChange: (v) => this.set("elements.buttons", v ? undefined : false) })}
          ${el("buttons") !== false && !small
            ? segmentedField<"both" | "icon" | "text">({
                label: t("cover.buttons_show"),
                value: c.buttons_show ?? "both",
                options: [
                  { value: "both", label: t("cover.show_both") },
                  { value: "icon", label: t("cover.show_icon") },
                  { value: "text", label: t("cover.show_text") },
                ],
                onChange: (v) => this.set("buttons_show", v === "both" ? undefined : v),
              })
            : nothing}
          ${el("buttons") !== false && !small ? this.buttonsWidthField() : nothing}
          ${!small && f.position ? switchField({ label: t("cover.position"), checked: el("slider") !== false, onChange: (v) => this.set("elements.slider", v ? undefined : false) }) : nothing}
          ${!small && f.position && el("slider") !== false
            ? switchField({ label: t("cover.ed_vertical"), checked: c.vertical?.slider === true, hint: t("cover.ed_vertical_hint"), onChange: (v) => this.set("vertical.slider", v ? true : undefined) })
            : nothing}
          ${!small && f.position && el("slider") !== false && c.vertical?.slider === true
            ? segmentedField<"solid" | "slats">({
                label: t("cover.ed_fill"),
                value: c.blind_fill === "slats" ? "slats" : "solid",
                options: [
                  { value: "solid", label: t("cover.fill_solid") },
                  { value: "slats", label: t("cover.fill_slats") },
                ],
                onChange: (v) => this.set("blind_fill", v === "slats" ? v : undefined),
              })
            : nothing}
          ${!small && f.tilt ? switchField({ label: t("cover.tilt"), checked: el("tilt") !== false, onChange: (v) => this.set("elements.tilt", v ? undefined : false) }) : nothing}
          ${!small && c.automation ? switchField({ label: t("cover.auto"), checked: el("automation") !== false, onChange: (v) => this.set("elements.automation", v ? undefined : false) }) : nothing}
          ${!small && this.hasMembers()
            ? html`${selectField({
                label: t("cover.ed_covers_layout"),
                value: c.covers_layout ?? "rows",
                options: (["hidden", "rows", "slider", "sliders", "vertical"] as const).map((v) => ({ value: v, label: t(`cover.cl_${v}`) })),
                onChange: (v) => this.set("covers_layout", v === "rows" ? undefined : v),
              })}
              <span class="hint">${t("cover.ed_covers_layout_hint")}</span>
              ${c.covers_layout !== "hidden" && this.membersWithTilt()
                ? switchField({ label: t("cover.ed_covers_tilt"), checked: c.covers_tilt === true, onChange: (v) => this.set("covers_tilt", v || undefined) })
                : nothing}`
            : nothing}
          ${!small ? switchField({ label: t("mode.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => this.set("elements.presets", v ? undefined : false) }) : nothing}
          ${!small && this.valueItems().length ? switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
          ${!small && this.valueItems().length && el("values") !== false ? this.valuesLayoutFields() : nothing}
          ${switchField({ label: t("editor.el_more"), checked: el("more_button") === true, hint: t("editor.el_more_hint"), onChange: (v) => this.set("elements.more_button", v ? true : undefined) })}
          ${small ? nothing : this.renderOrder()}
        `;
      }
      case "layout": {
        const small = c.layout === "compact" || c.layout === "minimal";
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "compact" | "minimal">({
            ess: true, label: t("editor.layout"),
            value: small ? (c.layout as "compact" | "minimal") : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          <span class="hint">${t("cover.layout_hint")}</span>
          ${c.layout === "minimal" && f.position
            ? segmentedField<"arrows" | "slider">({
                label: t("cover.ed_min_control"),
                value: c.minimal?.control === "slider" ? "slider" : "arrows",
                options: [
                  { value: "arrows", label: t("cover.control_arrows") },
                  { value: "slider", label: t("cover.control_slider") },
                ],
                onChange: (v) => this.set("minimal.control", v === "slider" ? "slider" : undefined),
              })
            : nothing}
          ${c.layout === "minimal" ? this.minimalHeightField() : nothing}
          ${small ? nothing : f.tilt ? this.dialTypeField() : nothing}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["entity"]);
      default:
        return super.renderSection(id);
    }
  }

  /** Popisky v pořadí částí (koment O147); karta jen se seznamem rolet pořadí částí nemá. */
  protected hasLabels(): boolean {
    return !!this.cc.entity || !isCoverConfig(this.cc);
  }

  /** Vzhled → Písmo: u Rolet navíc písmo seznamu rolet (koment O144). */
  protected textSpecs(): TextSpec[] {
    const c = this.cc;
    if (!isCoverConfig(c)) return super.textSpecs();
    return [...super.textSpecs(), ...coverTextSpecs(c, this.hasMembers() && c.covers_layout !== "hidden" && c.elements?.covers !== false)];
  }

  /** Nízká minimalistická podoba jen s posuvníkem (dlaždice se šipkami má vlastní rozměry). */
  protected hasMinimalHeight(): boolean {
    const id = String(this.cc.entity ?? "");
    return COVER_DOMAINS.includes(id.split(".")[0]) && this.cc.minimal?.control === "slider" && this.feats().position;
  }

  protected minimalSwitch(): boolean {
    return false;
  }

  protected resetLayout(): void {
    for (const k of ["layout", "dial_type", "order", "captions", "elements", "width", "buttons_show", "vertical", "blind_fill", "minimal", "covers_layout", "covers_tilt"]) this.set(k, undefined);
  }

  /** Další rolety (bod 1): seznam řádků ⠿ (Blok 2), u každé entita a vlastní název. */
  private coversBlock(): TemplateResult {
    const c = this.cc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const list = Array.isArray(c.covers) ? coverMembers(undefined, { covers: c.covers }) : [];
    // Prázdné řádky (rozpracované) se drží i bez entity.
    const raw = Array.isArray(c.covers) ? c.covers.map((x) => (typeof x === "string" ? { entity: x } : ({ entity: "", ...(x as object) } as CoverMember))) : [];
    const put = (i: number, patch: Partial<CoverMember>) => this.setCovers(raw.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const group = Array.isArray(st?.attributes?.entity_id);
    return html`<p class="group-title">${t("cover.ed_covers")}</p>
      <span class="hint">${t(group ? "cover.ed_covers_group_hint" : "cover.ed_covers_hint")}</span>
      ${group ? html`<span class="hint">${t("cover.ed_covers_order_hint")}</span>` : nothing}
      ${raw.map((x, i) =>
        listRow({
          drag: { label: t("editor.item_move"), index: i, count: raw.length, move: (from, to) => this.setCovers(moveItem(raw, from, to)) },
          name: `${t("cover.ed_cover_item")} ${i + 1}`,
          sub: x.name || (x.entity ? (this.hass?.states?.[x.entity]?.attributes?.friendly_name as string | undefined) ?? x.entity : ""),
          open: this.openCover === i,
          onToggle: (o) => {
            this.openCover = o ? i : this.openCover === i ? -1 : this.openCover;
          },
          remove: { label: t("cover.ed_cover_remove"), onRemove: () => this.setCovers(raw.filter((_, j) => j !== i).length ? raw.filter((_, j) => j !== i) : undefined) },
          body: html`${entityField({ hass: this.hass, label: t("cover.ed_entity"), value: x.entity, domains: COVER_DOMAINS, onChange: (v) => put(i, { entity: v }) })}
            ${textField({ label: t("editor.text_custom"), value: x.name, placeholder: x.entity ? ((this.hass?.states?.[x.entity]?.attributes?.friendly_name as string | undefined) ?? "") : "", onChange: (v) => put(i, { name: v || undefined }) })}
            ${(["name", "value"] as const).map((k) =>
              renderTextStyle({
                t,
                label: t(k === "name" ? "cover.ed_font_name" : "cover.ed_font_state"),
                value: x.fonts?.[k],
                sizeToken: k === "name" ? "font-size-body" : "font-size-small",
                weightToken: "font-weight-label",
                onChange: (v) => put(i, { fonts: { ...(x.fonts ?? {}), [k]: v } }),
              }),
            )}
            ${selectField({
              label: t("cover.ed_cover_control"),
              value: x.control ?? "",
              options: [
                { value: "", label: `${t("cover.cc_card")} (${t(`cover.cl_${c.covers_layout && c.covers_layout !== "hidden" ? c.covers_layout : "rows"}`)})` },
                ...(["arrows", "slider", "both", "vertical"] as const).map((v) => ({ value: v, label: t(`cover.cc_${v}`) })),
              ],
              onChange: (v) => put(i, { control: (v || undefined) as CoverMember["control"] }),
            })}`,
        }),
      )}
      <button
        type="button"
        class="add"
        @click=${() => {
          this.openCover = raw.length;
          this.setCovers([...raw, { entity: "" }]);
        }}
      >
        + ${t("cover.ed_cover_add")}
      </button>
      ${list.length && !group ? html`<span class="hint">${t("cover.ed_covers_all")}</span>` : nothing}`;
  }

  /**
   * Čidla oken (návrh 35, bod 2). „Nezavírat při otevřeném okně“ jen předvyplní zamknutí zavírání (lock)
   * každým čidlem; zapnuté je, když každé okno takovou podmínku má.
   */
  private windowBlock(): TemplateResult {
    const c = this.cc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const locks = coverLocks(c.lock);
    const isWin = (l: CoverLock, ids: string[]) => !!l.entity && ids.includes(l.entity) && l.block === "close" && (l.value ?? "on") === "on" && (l.op ?? "eq") === "eq";
    const wins = windowIds(c);
    const checked = wins.length > 0 && wins.every((id) => locks.some((l) => isWin(l, [id])));
    const withLocks = (ids: string[], on: boolean): CoverLock[] => {
      const rest = locks.filter((l) => !isWin(l, windowIds(c)));
      return on ? [...rest, ...ids.map((id) => ({ entity: id, block: "close" as const, text: t("window.open") }))] : rest;
    };
    return windowField({
      t,
      hass: this.hass,
      value: c.window_entities,
      block: { checked, onChange: (v) => this.set("lock", withLocks(wins, v).length ? withLocks(wins, v) : undefined) },
      onChange: (v) => {
        // Zamknutí zapnuté: nové okno ho dostane taky, odebrané o něj přijde.
        if (checked) {
          const next = withLocks(v ?? [], true);
          this.set("lock", next.length ? next : undefined);
        }
        this.set("window_entities", v);
      },
    });
  }

  /** Otevřená podmínka zamknutí. */
  private openLock = -1;

  // ---------- Poloha podle času (komenty O86 a O142) ----------
  /** Uložená nastavení z integrace Vi: {původní roleta: {open_s, close_s, tilt_deg, entity_id}}. */
  private timed?: Record<string, TimedItem>;
  private timedLoading = false;
  private timedFailed = false;
  /** Probíhá zapnutí nebo vypnutí: další klepnutí se nepočítá. */
  private timedBusy = false;
  private timedSave?: number;
  private timedMsg = "";
  /** Doby jsou uložené v integraci (ukládají se samy hned po zadání). */
  private timedSaved = false;

  private loadTimed(): void {
    if (!this.hass?.callWS || this.timedLoading || this.timed || this.timedFailed) return;
    this.timedLoading = true;
    void this.hass
      .callWS<{ items: Record<string, TimedItem> }>({ type: "vi/timed_cover/list" })
      .then((r) => (this.timed = r?.items ?? {}))
      .catch(() => (this.timedFailed = true))
      .finally(() => {
        this.timedLoading = false;
        this.requestUpdate();
      });
  }

  /**
   * Původní roleta: karta s polohou podle času ovládá entitu Vi, editor ale všude ukazuje roletu, kterou
   * vybral uživatel. Rozhoduje seznam z integrace; atribut nestačí, nedostupná entita ho v HA nemá.
   */
  private timedSource(id: string | undefined): string | undefined {
    if (!id?.startsWith("cover.")) return id;
    const hit = Object.entries(this.timed ?? {}).find(([, x]) => x.entity_id === id);
    const attr = this.hass?.states?.[id]?.attributes?.vi_timed_source;
    return hit?.[0] ?? (typeof attr === "string" ? attr : id);
  }

  private async timedSet(source: string, item: Partial<TimedItem> | null): Promise<string | null | undefined> {
    if (!this.hass?.callWS) return undefined;
    try {
      const r = await this.hass.callWS<{ entity_id: string | null }>(
        item ? { type: "vi/timed_cover/set", source, ...item } : { type: "vi/timed_cover/set", source, remove: true },
      );
      this.timedMsg = "";
      return r?.entity_id ?? null;
    } catch (e) {
      this.timedMsg = String((e as { message?: string })?.message ?? e);
      return undefined;
    } finally {
      this.requestUpdate();
    }
  }

  /** Zapne (Vi založí svou entitu a karta ji ovládá), nebo vypne (entita Vi se smaže, karta se vrátí k roletě). */
  private async timedToggle(source: string, on: boolean): Promise<void> {
    if (this.timedBusy || !this.timed) return;
    this.timedBusy = true;
    window.clearTimeout(this.timedSave);
    try {
      const item: TimedItem = { open_s: 30, close_s: 30 };
      const id = await this.timedSet(source, on ? item : null);
      if (id === undefined) return;
      const next = { ...this.timed };
      if (on) next[source] = { ...item, entity_id: id };
      else delete next[source];
      this.timed = next;
      this.timedSaved = false;
      if (!on) this.set("timed", undefined);
      this.set("entity", on && id ? id : source);
    } finally {
      this.timedBusy = false;
      this.requestUpdate();
    }
  }

  /** Sekce Entita → Počítat polohu podle času: jen přepínač, doby a úhel (koment O142). */
  private timedBlock(): TemplateResult | typeof nothing {
    const c = this.cc;
    const t = (k: string) => this.t(k);
    if (!c.entity?.startsWith("cover.")) return nothing;
    this.loadTimed();
    const source = this.timedSource(c.entity) as string;
    const item = this.timed?.[source];
    // Starší Vi bez této funkce, nebo se seznam ještě nenačetl: přepínač by lhal.
    if (!this.timed) return nothing;
    if (this.hass?.user?.is_admin !== true) return item ? html`<span class="hint">${t("cover.ed_timed_admin")}</span>` : nothing;
    const put = (patch: Partial<TimedItem>) => {
      const now = this.timed?.[source];
      if (!now) return;
      const next = { ...now, ...patch };
      this.timed = { ...this.timed, [source]: next };
      this.timedSaved = false;
      this.set("timed", { open_s: next.open_s, close_s: next.close_s, ...(next.tilt_deg ? { tilt_deg: next.tilt_deg } : {}) });
      window.clearTimeout(this.timedSave);
      this.timedSave = window.setTimeout(
        () =>
          void this.timedSet(source, { open_s: next.open_s, close_s: next.close_s, tilt_deg: next.tilt_deg ?? null }).then((id) => {
            this.timedSaved = id !== undefined;
            this.requestUpdate();
          }),
        600,
      );
      this.requestUpdate();
    };
    return html`${switchBlock({
        label: t("cover.ed_timed_on"),
        checked: !!item,
        onChange: (v) => void this.timedToggle(source, v),
        body: () => html`<span class="hint">${t("cover.ed_timed_hint")}</span>
          ${numberField({ label: t("cover.ed_timed_open"), value: item?.open_s, min: 0.5, max: 600, step: 0.1, placeholder: 30, onChange: (v) => v !== undefined && put({ open_s: v }) })}
          ${numberField({ label: t("cover.ed_timed_close"), value: item?.close_s, min: 0.5, max: 600, step: 0.1, placeholder: 30, onChange: (v) => v !== undefined && put({ close_s: v }) })}
          <span class="hint">${t("cover.ed_timed_times_hint")}</span>
          ${numberField({ label: t("cover.ed_timed_tilt"), value: item?.tilt_deg ?? undefined, min: 1, max: 360, step: 1, placeholder: null, onChange: (v) => put({ tilt_deg: v }) })}
          <span class="hint">${t("cover.ed_timed_tilt_hint")}</span>
          ${this.timedSaved ? html`<span class="hint" role="status">✓ ${t("panel2.saved")}</span>` : nothing}`,
      })}
      ${this.timedMsg ? html`<span class="hint err">${this.timedMsg}</span>` : nothing}`;
  }

  /** Zamknutí (bod 9, komenty 384 a 389): seznam podmínek ⠿ (Blok 2); u každé co zamknout, entita, podmínka, text. */
  private lockBlock(): TemplateResult {
    const c = this.cc;
    const t = (k: string) => this.t(k);
    const list = coverLocks(c.lock);
    const save = (l: CoverLock[]) => this.set("lock", l.length ? l : undefined);
    const put = (i: number, patch: Partial<CoverLock>) =>
      save(
        list.map((x, j) => {
          if (j !== i) return x;
          const next = { ...x, ...patch } as Record<string, unknown>;
          for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === "") delete next[k];
          return next as CoverLock;
        }),
      );
    const f = this.feats();
    const blockName = (b: CoverLock["block"]) => t(`cover.lock_${b ?? "open"}`);
    return html`<details class="subsec" ?open=${this.openLock >= 0}>
      <summary><span>${t("cover.ed_lock")}</span>${list.length ? html`<span class="badge custom">${list.length}</span>` : nothing}</summary>
      <span class="hint">${t("cover.ed_lock_hint")}</span>
      ${list.map((x, i) =>
        listRow({
          drag: { label: t("editor.item_move"), index: i, count: list.length, move: (from, to) => save(moveItem(list, from, to)) },
          name: `${t("cover.ed_lock_item")} ${i + 1} · ${blockName(x.block)}`,
          sub: x.entity ? `${(this.hass?.states?.[x.entity]?.attributes?.friendly_name as string | undefined) ?? x.entity} ${this.t(`looks.op_${x.op ?? "eq"}`)} ${x.value ?? "on"}` : "",
          open: this.openLock === i,
          onToggle: (o) => {
            this.openLock = o ? i : this.openLock === i ? -1 : this.openLock;
          },
          remove: { label: t("cover.ed_lock_remove"), onRemove: () => save(list.filter((_, j) => j !== i)) },
          body: html`${segmentedField<"open" | "close" | "both">({
              label: t("cover.ed_lock_block"),
              value: x.block ?? "open",
              options: (["open", "close", "both"] as const).filter((b) => b === "both" || (b === "open" ? f.open : f.close) || !this.cc.entity).map((b) => ({ value: b, label: blockName(b) })),
              onChange: (v) => put(i, { block: v === "open" ? undefined : v }),
            })}
            ${entityField({ hass: this.hass, label: t("cover.ed_lock_entity"), value: x.entity, onChange: (v) => put(i, { entity: v || undefined }) })}
            ${selectField({ label: t("cover.ed_lock_op"), value: x.op ?? "eq", options: RULE_OPS.map((o) => ({ value: o, label: this.t(`looks.op_${o}`) })), onChange: (v) => put(i, { op: v === "eq" ? undefined : (v as CoverLock["op"]) }) })}
            ${textField({ label: t("cover.ed_lock_value"), value: x.value, example: "on", onChange: (v) => put(i, { value: v || undefined }) })}
            ${textField({ label: t("cover.ed_lock_text"), value: x.text, placeholder: t(x.block && x.block !== "open" ? `cover.locked_${x.block}` : "cover.locked"), onChange: (v) => put(i, { text: v || undefined }) })}`,
        }),
      )}
      <button
        type="button"
        class="add"
        @click=${() => {
          this.openLock = list.length;
          save([...list, { entity: "" }]);
        }}
      >
        + ${t("cover.ed_lock_add")}
      </button>
    </details>`;
  }
}
