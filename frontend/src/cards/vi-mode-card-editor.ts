// Editor karty Režim: sedm sekcí sdíleného editoru (editor/editor-base.ts).
import { layoutHidden } from "../editor/layout-hidden";
import { graphHoursField } from "../editor/graph-fields";
import type { ControlSettingsOptions } from "../editor/control-settings";
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { entityArea, entityName } from "../core/entity-filter";
import { ViEditorBase, type SectionId } from "../editor/editor-base";
import { GROUPS, inheritedValue, renderAppearance, renderAura, groupHasCustom } from "../editor/appearance";
import { renderAnimRules } from "../editor/anim-rules-editor";
import type { AnimRule } from "../core/anim-rules";
import { CARD_WIDTHS, widthsFrom, type AuraConfig, type CardWidth } from "../core/card-base";
import { colorField, entityField, iconField, numberField, segmentedField, selectField, switchField, textField, tokenField } from "../editor/fields";
import { renderIconSettings } from "../editor/icon-settings";
import { confirmText } from "../parts/confirm";
import { confirmField, confirmHoursField } from "../editor/confirm-field";
import { VALUE_DOMAINS, kindsFor } from "../core/value-source";
import { actionField } from "../editor/action-field";
import type { HaActionType } from "../core/actions";
import { statusEditor } from "../editor/status-editor";
import { faultRule, moveFaultRule, type StatusKind } from "../parts/status-chips";
import { TOKEN_DEFAULTS, type TokenGroup, type TokenName } from "../tokens/tokens";
import { defaultOrder, minCardWidth, modeTextSpecs, partOrder, cardLabels, labelPart, cardBlocks, blockPart, blockItems, type BlockWidth, type CardBlock, type CardLabel, presetList, readNum, type CardPart, type CardSection, type ModeCardConfig, type ModeGroup, type ModeGroupItem } from "./vi-mode-card";
import { resolveItem, stateText, type ActionItem } from "../core/entity-actions";
import { itemKind, presetHasText, renderActionItemEditor } from "../editor/action-item-editor";
import { renderTextStyle } from "../editor/font-settings";
import { hasTextStyles, type TextSpec, type TextStyle } from "../core/text-styles";
import type { ActionListItem } from "../editor/vi-action-list";
import { valueOf, type ValueItem } from "../core/value-items";
import { renderValueItemEditor } from "../editor/value-item-editor";
import type { HomeAssistant } from "../core/types";
import { allowedUsersField, loadUsers, type HaUser } from "../editor/users-field";

const SWITCH_DOMAINS = ["input_boolean", "switch", "light", "fan", "automation", "script"];


/** Karty bez řádku stavu s tečkou a karty, které ji mají i v Minimalistické podobě. */
const NO_DOT_CARDS = ["vi-button-card", "vi-heating-card", "vi-heating-curve-card", "vi-energy-card", "vi-settings-card", "vi-pool-schema", "vi-vent-schema"];
const MINIMAL_DOT_CARDS = ["vi-cover-card", "vi-lock-card", "vi-alarm-card", "vi-robot-card", "vi-car-card"];

/** Karty, jejichž minimalistická podoba je sdílený řádek a editor se jí přizpůsobí. */
// Hlavní ikona (přepínač v Obsahu): karty a podoby bez ní; Tlačítko a Graf mají vlastní přepínač.
const NO_MAIN_ICON_CARDS = ["vi-button-card", "vi-graph-card", "vi-heating-curve-card", "vi-settings-card", "vi-pool-schema", "vi-vent-schema"];
const SMALL_ICON_CARDS = ["vi-heating-card", "vi-energy-card", "vi-picture-card"];
const NO_ICON_LAYOUTS: Record<string, string[]> = {
  "vi-scenes-card": ["compact", "minimal"],
  "vi-sensor-card": ["graph"],
  "vi-robot-card": ["picture"],
  "vi-media-card": ["eq", "browse", "channels", "player"],
};
const MINIMAL_ROW_CARDS = ["vi-mode-card", "vi-light-card", "vi-strip-card"];

/** Karty, jejichž minimalistická podoba kreslí části (pořadí a popisky v ní platí). */
const MINIMAL_PARTS_CARDS = ["vi-switch-card", "vi-ventilation-card"];

/** Karty s volbou „Ovládat smí jen vybraní“ (Tlačítko: koment O141, ostatní: návrh 48). */
export const ALLOWED_CARDS = [
  "vi-button-card",
  ...["vi-lock-card", "vi-alarm-card", "vi-cover-card"],
  ...["vi-light-card", "vi-strip-card", "vi-switch-card", "vi-scenes-card", "vi-thermostat-card", "vi-fan-card", "vi-mode-card", "vi-media-card", "vi-tv-card"],
  ...["vi-heating-card", "vi-pool-card", "vi-ventilation-card", "vi-robot-card", "vi-charger-card", "vi-irrigation-card", "vi-network-card", "vi-ports-card"],
];

export class ViModeCardEditor extends ViEditorBase<ModeCardConfig> {
  /** Konfigurace, jak ji editor zobrazuje (karta Světlo ji doplní o ovladač a posuvník svého světla). */
  protected get cfg(): ModeCardConfig {
    return this.config!;
  }

  @state() private editingGroups = new Set<TokenGroup>();
  /** Otevřené podmenu předvolby (index), undefined = seznam. */
  @state() private openPreset?: number;
  /** Otevřená položka Další hodnoty (podmenu). */
  @state() protected openValue?: number;
  /** Část karty, jejíž ťuknutí a podržení se upravuje (Chování). */
  @state() private tapPart: CardPart = "icon";

  /** Ťuknutí a podržení: výběr části karty a pod ním obě akce (sdílené pole editor/action-field.ts). */
  /** Další části karty pro Ťuknutí a podržení (Kamera: obraz) s popisem výchozího chování. */
  protected extraGestureParts(): { id: CardPart; def: string }[] {
    return [];
  }

  /** Které části karty se v Ťuknutí a podržení nabízejí (Fotorámeček bez záhlaví: jen obraz). */
  protected gestureParts(parts: { id: CardPart; def: string }[]): { id: CardPart; def: string }[] {
    return parts;
  }

  /**
   * Minimalistická podoba se sdíleným řádkem (ikona, název, hodnota, posuvník) u Režimu a Světla:
   * editor nabízí jen to, co se v ní uplatní (komenty O4–O12, O14, O15).
   */
  protected minimalRow(): boolean {
    return this.cfg.layout === "minimal" && MINIMAL_ROW_CARDS.includes(String(this.cfg.type ?? "").replace("custom:", ""));
  }

  /** Karta nabízí výšku minimalistické podoby Běžná / Nízká (návrh 48): Režim, Ventilátor, Rolety a vrata s posuvníkem. */
  protected hasMinimalHeight(): boolean {
    return this.cfg.type === "custom:vi-mode-card";
  }

  /** Minimalistická podoba je nízká (Světlo vždy). */
  protected minimalLow(): boolean {
    return this.hasMinimalHeight() && this.cfg.minimal?.height === "low";
  }

  /** Minimalistická podoba ukazuje přepínač zapnutí (jen nízká). */
  protected minimalSwitch(): boolean {
    return this.minimalLow() && this.cfg.elements?.power_button !== false;
  }

  /** Výška minimalistické podoby. */
  protected minimalHeightField(): TemplateResult | typeof nothing {
    if (!this.hasMinimalHeight()) return nothing;
    return segmentedField<"normal" | "low">({
      bas: true,
      label: this.t("minimal.height"),
      value: this.cfg.minimal?.height === "low" ? "low" : "normal",
      options: [
        { value: "normal", label: this.t("minimal.height_normal") },
        { value: "low", label: this.t("minimal.height_low") },
      ],
      onChange: (v) => this.set("minimal.height", v === "low" ? v : undefined),
    });
  }

  /** Předvolby posuvníku jsou v minimalistické podobě značky na dráze (u ovladače ne). */
  protected minimalTicks(): boolean {
    return this.minimalControlChoice() && this.minimalControl() === "slider" && !!this.cfg.slider_entity;
  }

  /** Posuvník minimalistické podoby: hodnota ovladače, nebo posuvníku. */
  private minimalControl(): "dial" | "slider" {
    const c = this.cfg;
    const dial = !!c.dial_entity && (c.minimal?.control ? c.minimal.control === "dial" : c.elements?.dial !== false);
    return dial ? "dial" : "slider";
  }

  /** Části karty s ťuknutím a podržením v minimalistické podobě. */
  protected minimalGestureParts(): { id: CardPart; def: string; extra?: HaActionType[] }[] {
    const c = this.cfg;
    return [
      { id: "icon", def: this.t("tap.toggle") },
      ...(c.minimal?.value !== false ? [{ id: "value" as CardPart, def: c.entity ? this.t("tap.more-info") : this.t("tap.none") }] : []),
      ...(this.minimalSwitch() ? [{ id: "power" as CardPart, def: this.t("tap.toggle") }] : []),
      { id: "card", def: this.t("tap.none") },
    ];
  }

  /** Uživatelé HA pro „Ovládat smí jen vybraní“; null = nepodařilo se načíst. */
  private allowedUsers?: HaUser[] | null;

  /** Chování → Ovládat smí jen vybraní (koment O141, návrh 48): jen karty ze seznamu ALLOWED_CARDS. */
  protected allowedField(): TemplateResult | typeof nothing {
    const c = this.config as (ModeCardConfig & { allowed_users?: string[] }) | undefined;
    if (!ALLOWED_CARDS.includes(String(c?.type ?? "").replace("custom:", ""))) return nothing;
    // Seznam uživatelů až když je potřeba (blok je zapnutý).
    if (c?.allowed_users?.length && this.allowedUsers === undefined && this.hass?.callWS && this.hass.user?.is_admin)
      void loadUsers(this.hass)
        .then((u) => (this.allowedUsers = u))
        .catch(() => (this.allowedUsers = null))
        .finally(() => this.requestUpdate());
    return allowedUsersField({ t: (k) => this.t(k), hass: this.hass, value: c?.allowed_users, users: this.allowedUsers, onChange: (v) => (v && c?.allowed_users?.length ? this.set("allowed_users", v) : this.keepSwitch("allowed_users", !!v, () => v)) });
  }

  protected renderGestures(): TemplateResult {
    const c = this.cfg;
    const parts: { id: CardPart; def: string; extra?: HaActionType[] }[] = this.minimalRow() ? this.minimalGestureParts() : this.gestureParts([
      { id: "icon", def: c.layout === "minimal" ? this.t("tap.toggle") : c.entity ? this.t("tap.more-info") : this.t("tap.none") },
      ...(c.layout === "minimal" ? [{ id: "value" as CardPart, def: c.entity ? this.t("tap.more-info") : this.t("tap.none") }] : []),
      { id: "name", def: c.entity ? this.t("tap.more-info") : this.t("tap.none") },
      ...(c.entity ? [{ id: "power" as CardPart, def: this.t("tap.toggle") }] : []),
      ...(c.elements?.more_button ? [{ id: "more" as CardPart, def: this.t("tap.more-info") }] : []),
      ...(c.dial_entity && c.dial_type !== "slider" && c.layout !== "compact" && c.layout !== "minimal" ? [{ id: "dial" as CardPart, def: this.t("tap.none") }] : []),
      ...(c.slider_entity ? [{ id: "slider" as CardPart, def: this.t("tap.none") }] : []),
      ...this.extraGestureParts(),
    ]);
    const part = parts.find((p) => p.id === this.tapPart) ?? parts[0];
    const cfg = c.actions?.[part.id];
    return html`
      ${this.allowedField()}
      <div class="group-title">${this.t("editor.gestures")}</div>
      ${segmentedField<CardPart>({
        label: this.t("editor.gesture_part"),
        value: part.id,
        options: parts.map((p) => ({ value: p.id, label: this.t(`editor.part_${p.id}`) })),
        onChange: (v) => (this.tapPart = v),
      })}
      ${actionField({
        t: (k, v) => this.t(k, v),
        hass: this.hass,
        label: this.t("editor.tap_action"),
        value: cfg?.tap_action,
        defaultLabel: part.def,
        extra: part.extra,
        onChange: (v) => this.set(`actions.${part.id}.tap_action`, v),
      })}
      ${part.id === "power" ? html`<span class="hint">${this.t("editor.confirm_power_hint", { field: this.confirmLabel() })}</span>` : nothing}
      ${actionField({
        t: (k, v) => this.t(k, v),
        hass: this.hass,
        label: this.t("editor.hold_action"),
        value: cfg?.hold_action,
        defaultLabel: this.t("tap.none"),
        extra: part.extra,
        onChange: (v) => this.set(`actions.${part.id}.hold_action`, v),
      })}
      <span class="hint">${this.t(part.id === "dial" ? "editor.gesture_dial_hint" : part.id === "slider" ? "editor.gesture_slider_hint" : "editor.gesture_hint")}</span>
    `;
  }

  /**
   * Efekty → Animace podle stavu (23. 11. 2026): záře kolem karty, přepínač zapnutí a každá
   * předvolba na jednom místě; u každé části Zapnuto | Vypnuto (vypnutím pravidla zůstanou uložená).
   */
  protected stateAnimations(): TemplateResult {
    const c = this.cfg;
    const tt = (k: string, v?: Record<string, string>) => this.t(k, v);
    const onOff = (on: boolean, set: (on: boolean) => void) =>
      segmentedField<"on" | "off">({
        label: "",
        value: on ? "on" : "off",
        options: [
          { value: "on", label: this.t("editor.aura_on") },
          { value: "off", label: this.t("editor.aura_off") },
        ],
        onChange: (v) => set(v === "on"),
      });
    const count = (r: unknown) => (Array.isArray(r) && r.length ? html`<span class="badge custom">${r.length}</span>` : nothing);
    const aura = (c.aura ?? {}) as AuraConfig;
    const items = this.presetItems();
    const showPresets = c.presets !== false && c.elements?.presets !== false && c.layout !== "compact" && c.layout !== "minimal" && items.length > 0;
    return html`<details class="subsec">
      <summary><span>${this.t("looks.rules_title")}</span></summary>
      <details class="subsec">
        <summary><span>${this.t("editor.aura_title")}</span>${count(aura.rules)}</summary>
        ${onOff(!aura.rules_off, (on) => this.set("aura.rules_off", on ? undefined : true))}
        ${aura.rules_off
          ? nothing
          : renderAnimRules({ hass: this.hass, t: tt, rules: aura.rules, entityHint: this.t("looks.rules_card_entity"), fallbackEntity: c.entity, onChange: (r) => this.set("aura.rules", r) })}
      </details>
      ${this.hasMainIcon()
        ? html`<details class="subsec">
        <summary><span>${this.t("editor.anim_icon")}</span>${count(c.icon_rules)}</summary>
        ${onOff(!c.icon_rules_off, (on) => this.set("icon_rules_off", on ? undefined : true))}
        ${c.icon_rules_off
          ? nothing
          : renderAnimRules({ hass: this.hass, t: tt, rules: c.icon_rules, entityHint: this.t("looks.rules_card_entity"), fallbackEntity: c.entity, onChange: (r) => this.set("icon_rules", r) })}
      </details>`
        : nothing}
      ${this.switchRulesLabel() && (!this.minimalRow() || this.minimalSwitch())
        ? html`<details class="subsec">
            <summary><span>${this.switchRulesLabel()}</span>${count(c.switch_rules)}</summary>
            ${onOff(!c.switch_rules_off, (on) => this.set("switch_rules_off", on ? undefined : true))}
            ${c.switch_rules_off
              ? nothing
              : renderAnimRules({ hass: this.hass, t: tt, rules: c.switch_rules as AnimRule[] | undefined, entityHint: this.t("looks.rules_card_entity"), fallbackEntity: c.entity, onChange: (r) => this.set("switch_rules", r) })}
          </details>`
        : nothing}
      ${showPresets && this.hasPresetAnimBlock()
        ? html`<p class="group-title">${this.t("mode.presets")}</p>
            ${items.map((p, i) => {
              const li = this.listItem(p);
              const kind = itemKind(p, c.slider_entity, c.dial_entity);
              const r = resolveItem(p, this.hass, kind === "slider" ? c.slider_entity : kind === "dial" || kind === "light" ? c.dial_entity : undefined);
              const put = (patch: Partial<ActionItem>) => this.setPresets(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
              return html`<details class="subsec preset-row">
                <summary>
                  <span class="pr-title">${li.icon ? html`<vi-icon class="pr-icon" .icon=${li.icon} still></vi-icon>` : li.text ? html`<span class="pr-text">${li.text}</span>` : nothing}<span><b>${li.name}</b><small>${li.sub}</small></span></span>
                  ${count(p.animation_rules)}
                </summary>
                ${onOff(!p.animation_rules_off, (on) => put({ animation_rules_off: on ? undefined : true }))}
                ${p.animation_rules_off
                  ? nothing
                  : renderAnimRules({
                      hass: this.hass,
                      t: tt,
                      rules: p.animation_rules,
                      entityHint: this.t("looks.rules_item_entity"),
                      fallbackEntity: r.entity,
                      autoLabel: kind === "slider" ? this.t("looks.rules_attr_slider") : kind === "dial" ? this.t("looks.rules_attr_dial") : undefined,
                      onChange: (rules) => put({ animation_rules: rules }),
                    })}
              </details>`;
            })}
            ${this.buttonsAnimField()}`
        : nothing}
      ${this.minimalRow() ? nothing : html`${this.valueAnimations()}${this.extraAnimations()}${showPresets && this.hasPresetAnimBlock() ? nothing : this.buttonsAnimField()}`}
    </details>`;
  }

  protected valueItems(): ValueItem[] {
    const v = this.cfg.values;
    return Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : [];
  }

  protected setValues(list: ValueItem[]): void {
    this.set("values", list.length ? list : undefined);
  }

  private putValue(i: number, patch: Partial<ValueItem>): void {
    this.setValues(this.valueItems().map((x, j) => (j === i ? { ...x, ...patch } : x)));
  }

  /** Řádek hodnoty v seznamech editoru (jako řádek předvolby). */
  protected valueRow(v: ValueItem): { name: string; icon?: string; text: string; sub: string } {
    const r = valueOf(v, this.hass, this.cfg.entity);
    return { name: r.name || this.t("editor.value_new"), icon: v.hide_icon ? undefined : r.icon, text: r.text, sub: v.attribute ? `${r.entity ?? ""} · ${v.attribute}` : (r.entity ?? "") };
  }

  private valueSummary(v: ValueItem, badge?: TemplateResult | typeof nothing): TemplateResult {
    const li = this.valueRow(v);
    return html`<summary>
      <span class="pr-title">${li.icon ? html`<vi-icon class="pr-icon" .icon=${li.icon} still></vi-icon>` : html`<span class="pr-text">${li.text}</span>`}<span><b>${li.name}</b><small>${li.sub}</small></span></span>
      ${badge ?? nothing}
    </summary>`;
  }

  /**
   * Seznam předvoleb s přetahováním a rozbalením pod řádkem (blok 3, návrh 23); main = předvolby karty
   * (můžou patřit posuvníku a ovladači), jinak předvolby dalšího bloku, kde má položka i svůj vzhled.
   */
  private presetList(items: ActionItem[], save: (l: ActionItem[]) => void, open: number | undefined, setOpen: (i: number | undefined) => void, main: boolean): TemplateResult {
    const c = this.cfg;
    const sliderNum = main ? readNum(this.hass, c.slider_entity, c.slider_attribute) : undefined;
    const dialNum = main ? readNum(this.hass, c.dial_entity, c.dial_attribute) : undefined;
    const po = open !== undefined && items[open] ? open : -1;
    const put = (it: ActionItem) => save(items.map((x, j) => (j === po ? it : x)));
    return html`<vi-action-list
        @item-transfer=${(e: CustomEvent<{ from: number; to: number; source: string; target: string }>) => this.transfer(e)}
        .items=${items.map((p) => this.listItem(p))}
        .open=${po}
        .labels=${{ move: this.t("editor.item_move"), remove: this.t("editor.preset_remove"), open: this.t("editor.item_open") }}
        @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
          const next = [...items];
          const [moved] = next.splice(e.detail.from, 1);
          next.splice(e.detail.to, 0, moved);
          if (open === e.detail.from) setOpen(e.detail.to);
          save(next);
        }}
        @item-open=${(e: CustomEvent<{ index: number }>) => setOpen(open === e.detail.index ? undefined : e.detail.index)}
        @item-remove=${(e: CustomEvent<{ index: number }>) => {
          setOpen(undefined);
          save(items.filter((_, j) => j !== e.detail.index));
        }}
        >${po >= 0
          ? html`<div slot="open">
              ${renderActionItemEditor({
                hass: this.hass,
                t: (k, v) => this.t(k, v),
                item: items[po],
                sliderEntity: main ? c.slider_entity : undefined,
                slider: sliderNum ? { min: sliderNum.min, max: sliderNum.max, step: sliderNum.step } : undefined,
                dialEntity: main ? c.dial_entity : undefined,
                lightEntity: this.presetLight(),
                dial: dialNum ? { min: dialNum.min, max: dialNum.max, step: dialNum.step } : undefined,
                onChange: put,
                onBack: () => setOpen(undefined),
              })}${this.presetExtra(items[po], put)}${main ? nothing : this.itemLook(items[po], (x) => put({ ...items[po], ...x } as ActionItem), true)}
            </div>`
          : nothing}</vi-action-list
      >
      <button
        type="button"
        class="add"
        @click=${() => {
          const fresh: ActionItem = main && c.slider_entity ? { name: this.t("editor.preset_new"), value: items.length ? (items[items.length - 1].value ?? 50) : 50 } : { name: this.t("editor.preset_new") };
          save([...items, fresh]);
          setOpen(items.length);
        }}
      >
        + ${this.t("editor.preset_add")}
      </button>`;
  }

  /** Písmo a animace podle stavu přímo u položky dalšího bloku (hlavní seznamy je mají ve Vzhledu). */
  private itemLook(x: ActionItem | ValueItem, put: (patch: Partial<ActionItem & ValueItem>) => void, preset: boolean): TemplateResult {
    const tt = (k: string, v?: Record<string, string>) => this.t(k, v);
    const font = (k: "name" | "value", st: TextStyle | undefined) => put({ fonts: { ...(x.fonts ?? {}), [k]: st } });
    return html`<details class="subsec">
        <summary><span>${this.t("panel2.font")}</span></summary>
        ${renderTextStyle({ t: tt, label: this.t(preset ? "editor.font_preset_name" : "editor.font_value_name"), value: x.fonts?.name, sizeToken: preset ? "font-size-body" : "font-size-small", weightToken: "font-weight-label", onChange: (v) => font("name", v), open: true })}
        ${renderTextStyle({ t: tt, label: this.t(preset ? "editor.font_preset_value" : "editor.font_value_value"), value: x.fonts?.value, sizeToken: preset ? "font-size-small" : "font-size-body", weightToken: preset ? "font-weight-label" : "font-weight-number", onChange: (v) => font("value", v), open: true })}
      </details>
      <details class="subsec">
        <summary><span>${this.t("looks.rules_title")}</span></summary>
        ${renderAnimRules({ hass: this.hass, t: tt, rules: x.animation_rules, entityHint: this.t("looks.rules_item_entity"), fallbackEntity: x.entity, onChange: (rules) => put({ animation_rules: rules }) })}
      </details>`;
  }

  // ---------- další bloky předvoleb a hodnot (koment O203) ----------

  /** Karta umí další bloky: všechny se sekcí Předvolby a hodnoty (koment O233; výjimky Tlačítko a Obrázek). */
  protected hasBlocks(): boolean {
    return this.sectionIds().includes("values");
  }

  /** Karta má vlastní předvolby (blok Předvolby 1); bez nich se další bloky číslují od 1 (Graf, Senzor, Zámek…). */
  protected ownPresetsBlock(): boolean {
    return true;
  }

  /** Pořadí bloků jde na kartě měnit (Entity a Scény je mají vždy pod záhlavím). */
  protected blocksOrdered(): boolean {
    return true;
  }

  /** Další pole pod bloky hodnot (Rekuperace: stupnice). */
  protected valuesTail(): TemplateResult | typeof nothing {
    return nothing;
  }

  /** Otevřená položka v bloku (id bloku → index). */
  @state() private openBlockItem: Record<string, number | undefined> = {};

  protected blockName(i: number, all: CardBlock[]): string {
    const kind = all[i]?.kind;
    // Číslo 1 jsou předvolby a hodnoty karty, další bloky se číslují od 2.
    return `${this.t(kind === "values" ? "editor.block_values" : "editor.block_presets")} ${all.slice(0, i + 1).filter((b) => b.kind === kind).length + (kind === "values" || this.ownPresetsBlock() ? 1 : 0)}`;
  }

  protected blockSub(b: CardBlock): string {
    return blockItems(b)
      .map((x) => (b.kind === "values" ? this.valueRow(x).name : this.listItem(x).name))
      .join(", ");
  }

  /** Jeden sbalený blok: vypínač celého bloku a pod ním jeho obsah (komenty O217–O220). */
  private blockBox(zone: string, name: string, sub: string, on: boolean, toggle: (v: boolean) => void, body: () => TemplateResult): TemplateResult {
    return html`<details class="subsec" data-zone=${zone}>
      <summary><span>${name}</span><small>${on ? sub : this.t("editor.block_off")}</small></summary>
      ${switchField({ label: this.t("editor.block_show"), checked: on, onChange: toggle })}
      ${on ? body() : nothing}
    </details>`;
  }

  /** Sekce Předvolby a sekce Hodnoty: blok karty (1), další bloky a tlačítko na přidání. */
  protected blocksBlock(): TemplateResult {
    const c = this.cfg;
    const el = (c.elements ?? {}) as Record<string, boolean | undefined>;
    const blocks = cardBlocks(c.blocks);
    const save = (l: CardBlock[]) => this.set("blocks", l.length ? l : undefined);
    const add = (kind: CardBlock["kind"]) => save([...blocks, { id: `b${blocks.reduce((m, b) => Math.max(m, Number(b.id.replace(/\D/g, "")) || 0), 0) + 1}`, kind, items: [] }]);
    const others = (kind: CardBlock["kind"]) =>
      blocks.map((b, i) => {
        if (b.kind !== kind) return nothing;
        const put = (patch: Partial<CardBlock>) => save(blocks.map((x) => (x.id === b.id ? { ...x, ...patch } : x)));
        const open = this.openBlockItem[b.id];
        const setOpen = (n: number | undefined) => (this.openBlockItem = { ...this.openBlockItem, [b.id]: n });
        return this.blockBox(
          `${kind}:${b.id}`,
          this.blockName(i, blocks),
          this.blockSub(b),
          b.show !== false,
          (v) => put({ show: v ? undefined : false }),
          () => html`${kind === "values"
              ? html`${this.valueList(blockItems<ValueItem>(b), (l) => put({ items: l }), open, setOpen, true)}${this.valuesWidthOf(b.width, (width) => put({ width }), b.rows, (rows) => put({ rows }), b.edges === true, (v) => put({ edges: v }))}${switchField({ label: this.t("heat.ed_values_dividers"), checked: b.dividers === true, onChange: (v) => put({ dividers: v || undefined }) })}`
              : html`${this.presetList(blockItems<ActionItem>(b), (l) => put({ items: l }), open, setOpen, false)}${this.presetsWidthOf(b.layout !== "rows", b.width === "fill" || b.width === "fixed" || b.width === "custom" ? b.width : undefined, (inline, width) => put({ layout: inline ? undefined : "rows", width }), b.rows, (rows) => put({ rows }))}`}
            <button
              type="button"
              class="secondary danger"
              @click=${() => {
                save(blocks.filter((x) => x.id !== b.id));
                const left = (Array.isArray(c.order) ? c.order : []).filter((p) => p !== blockPart(b));
                if (Array.isArray(c.order)) this.set("order", left.length ? left : undefined);
              }}
            >
              ${this.t("editor.block_remove")}
            </button>`,
        );
      });
    const presets = this.presetItems();
    const values = this.valueItems();
    return html`<p class="group-title">${this.t("editor.block_presets")}</p>
      ${!this.ownPresetsBlock() ? nothing : this.blockBox(
        "presets:",
        `${this.t("editor.block_presets")} 1`,
        presets.map((x) => this.listItem(x).name).join(", "),
        c.presets !== false && el.presets !== false,
        (v) => this.showPresets(v),
        () => html`${this.presetList(presets, (l) => this.setPresets(l), this.openPreset, (i) => (this.openPreset = i), true)}<div class="hint">${this.t("editor.presets_list_hint")}</div>${this.presetsWidthField()}`,
      )}
      ${others("presets")}
      <button type="button" class="secondary" @click=${() => add("presets")}>+ ${this.t("editor.block_add_presets")}</button>
      <p class="group-title">${this.t("editor.block_values")}</p>
      ${this.blockBox(
        "values:",
        `${this.t("editor.block_values")} 1`,
        values.map((x) => this.valueRow(x).name).join(", "),
        el.values !== false,
        (v) => this.set("elements.values", v ? undefined : false),
        () => html`${this.valuesBlock()}${this.valuesWidthOf(c.values_width, (w) => this.set("values_width", w), c.values_rows, (v) => this.set("values_rows", v), c.values_edges === true, (v) => this.set("values_edges", v))}${switchField({ label: this.t("heat.ed_values_dividers"), checked: c.values_dividers === true, onChange: (v) => this.set("values_dividers", v || undefined) })}`,
      )}
      ${others("values")}
      <button type="button" class="secondary" @click=${() => add("values")}>+ ${this.t("editor.block_add_values")}</button>
      ${this.valuesTail()}
      ${this.blocksOrdered() ? html`<span class="hint">${this.t("editor.blocks_hint")}</span>` : nothing}`;
  }

  /** Přetažení položky do jiného bloku stejného druhu (koment O226); zóna = "druh:id bloku", bez id blok karty. */
  private transfer(e: CustomEvent<{ from: number; to: number; source: string; target: string }>): void {
    const { from, to, source, target } = e.detail;
    const [kind, src] = source.split(":");
    const [kind2, dst] = target.split(":");
    if (kind !== kind2 || src === dst) return;
    const main = (kind === "values" ? this.valueItems() : this.presetItems()) as (ActionItem & ValueItem)[];
    const listOf = (id: string) => (id ? blockItems(cardBlocks(this.cfg.blocks).find((b) => b.id === id) ?? { id, kind: "values" }) : main);
    const a = [...listOf(src)];
    const [moved] = a.splice(from, 1);
    if (!moved) return;
    const b = [...listOf(dst)];
    b.splice(Math.min(to, b.length), 0, moved);
    this.openPreset = this.openValue = undefined;
    this.openBlockItem = {};
    for (const [id, list] of [[src, a], [dst, b]] as const) {
      if (id) this.set("blocks", cardBlocks(this.cfg.blocks).map((x) => (x.id === id ? { ...x, items: list } : x)));
      else if (kind === "values") this.setValues(list);
      else this.setPresets(list);
    }
  }

  /** Šířka hodnot v bloku: stejné volby jako u předvoleb (koment O220). */
  protected valuesWidthOf(width: CardBlock["width"], save: (w: CardBlock["width"]) => void, rows: unknown, saveRows: (v: string | undefined) => void, edges: boolean, saveEdges: (v: true | undefined) => void): TemplateResult {
    return html`${segmentedField<BlockWidth>({
        label: this.t("editor.values_width"),
        value: width ?? "fill",
        options: [
          { value: "rows", label: this.t("editor.presets_rows") },
          { value: "fill", label: this.t("editor.buttons_width_auto") },
          { value: "fixed", label: this.t("editor.buttons_width_fixed") },
          { value: "inline", label: this.t("editor.buttons_width_inline") },
          { value: "custom", label: this.t("editor.width_custom") },
        ],
        onChange: (v) => save(v === "fill" ? undefined : v),
      })}
      ${width === "custom" ? html`${this.rowsField(rows, saveRows)}${switchField({ label: this.t("editor.values_edges"), checked: edges, hint: this.t("editor.values_edges_hint"), onChange: (v) => saveEdges(v || undefined) })}` : html`<span class="hint">${this.t("editor.presets_width_hint")}</span>`}`;
  }

  /** Předvolby a hodnoty → Další hodnoty: seznam s přetahováním (sdílený blok, 24. 11. 2026). */
  protected valuesBlock(): TemplateResult {
    const items = this.valueItems();
    return html`${this.hasBlocks() ? nothing : html`<p class="group-title">${this.t("editor.values_title")}</p>`}
      ${this.valueList(items, (l) => this.setValues(l), this.openValue, (i) => (this.openValue = i), false)}
      ${this.sunButtons(items)}
      <div class="hint">${this.t("editor.values_hint")}</div>`;
  }

  /** Seznam hodnot s přetahováním a rozbalením pod řádkem (blok 3, návrh 23); look = i vzhled položky. */
  protected valueList(items: ValueItem[], save: (l: ValueItem[]) => void, open: number | undefined, setOpen: (i: number | undefined) => void, look: boolean): TemplateResult {
    const vo = open !== undefined && items[open] ? open : -1;
    const put = (it: ValueItem) => save(items.map((x, j) => (j === vo ? it : x)));
    return html`${items.length
        ? html`<vi-action-list
            @item-transfer=${(e: CustomEvent<{ from: number; to: number; source: string; target: string }>) => this.transfer(e)}
            .items=${items.map((v) => this.valueRow(v))}
            .open=${vo}
            .labels=${{ move: this.t("editor.item_move"), remove: this.t("editor.value_remove"), open: this.t("editor.item_open") }}
            @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
              const next = [...items];
              const [moved] = next.splice(e.detail.from, 1);
              next.splice(e.detail.to, 0, moved);
              if (open === e.detail.from) setOpen(e.detail.to);
              save(next);
            }}
            @item-open=${(e: CustomEvent<{ index: number }>) => setOpen(open === e.detail.index ? undefined : e.detail.index)}
            @item-remove=${(e: CustomEvent<{ index: number }>) => {
              setOpen(undefined);
              save(items.filter((_, j) => j !== e.detail.index));
            }}
            >${vo >= 0
              ? html`<div slot="open">
                  ${renderValueItemEditor({
                    hass: this.hass,
                    t: (k, v) => this.t(k, v),
                    item: items[vo],
                    cardEntity: this.cfg.entity,
                    stats: this.valueStatsAvailable(),
                    full: this.lastFullAvailable(),
                    block: look,
                    onChange: put,
                    onBack: () => setOpen(undefined),
                  })}${look ? this.itemLook(items[vo], (x) => put({ ...items[vo], ...x } as ValueItem), false) : nothing}
                </div>`
              : nothing}</vi-action-list
          >`
        : nothing}
      ${items.length >= this.maxValues()
        ? nothing
        : html`<button
            type="button"
            class="add"
            @click=${() => {
              save([...items, {}]);
              setOpen(items.length);
            }}
          >
            + ${this.t("editor.value_add")}
          </button>`}`;
  }

  /** Tlačítka Východ / Západ slunce u Dalších hodnot (Rolety, Světlo; návrh 43). */
  protected hasSunValues(): boolean {
    return false;
  }

  private sunButtons(items: ValueItem[]): TemplateResult | typeof nothing {
    if (!this.hasSunValues() || !this.hass?.states?.["sun.sun"] || items.length >= this.maxValues()) return nothing;
    const missing = (["next_rising", "next_setting"] as const).filter((a) => !items.some((v) => v.entity === "sun.sun" && v.attribute === a));
    return missing.length
      ? html`<div class="row-buttons">${missing.map((attribute) => html`<button type="button" class="secondary" @click=${() => this.setValues([...items, { entity: "sun.sun", attribute }])}>+ ${this.t(attribute === "next_rising" ? "editor.value_sunrise" : "editor.value_sunset")}</button>`)}</div>`
      : nothing;
  }

  /** Nejvíc Dalších hodnot (Tlačítko: 2, návrh 30 bod 11). */
  protected maxValues(): number {
    return Infinity;
  }

  /** Sekce: s kruhovým ovladačem i Ovladač (− / +, druhý oblouk) za Předvolbami a hodnotami. */
  protected sectionIds(): SectionId[] {
    if (this.minimalRow()) return super.sectionIds().filter((id) => id !== "values" || this.minimalTicks());
    if (!this.cfg.dial_entity) return super.sectionIds();
    const base = super.sectionIds();
    const i = base.indexOf("values") + 1;
    return [...base.slice(0, i), "dial", ...base.slice(i)];
  }

  /** Karta umí hodnotu „Naposledy nabito na 100 %“ (Domácí baterie). */
  protected lastFullAvailable(): boolean {
    return false;
  }

  /** Karta umí statistiky za období (Senzor): v Dalších hodnotách Minimum, Maximum, Průměr. */
  protected valueStatsAvailable(): boolean {
    return false;
  }

  /** Vzhled → Písmo: další hodnoty (název a hodnota). */
  private valueFonts(): TemplateResult | typeof nothing {
    const items = this.valueItems();
    if (!items.length) return nothing;
    const tt = (k: string, v?: Record<string, string>) => this.t(k, v);
    return html`<p class="group-title">${this.t("editor.values_title")}</p>
      ${items.map((v, i) => {
        const setF = (k: "name" | "value", st: TextStyle | undefined) => this.putValue(i, { fonts: { ...(v.fonts ?? {}), [k]: st } });
        return html`<details class="subsec preset-row">
          ${this.valueSummary(v, hasTextStyles(v.fonts) ? html`<span class="badge custom">${this.t("looks.badge_custom")}</span>` : nothing)}
          ${renderTextStyle({ t: tt, label: this.t("editor.font_value_name"), value: v.fonts?.name, sizeToken: "font-size-small", weightToken: "font-weight-label", onChange: (x) => setF("name", x), open: true })}
          ${renderTextStyle({ t: tt, label: this.t("editor.font_value_value"), value: v.fonts?.value, sizeToken: "font-size-body", weightToken: "font-weight-number", onChange: (x) => setF("value", x), open: true })}
        </details>`;
      })}`;
  }

  /** Vzhled → Ikony → Ikony dalších hodnot. */
  private valueIcons(): TemplateResult | typeof nothing {
    const items = this.valueItems();
    if (!items.length) return nothing;
    return html`<details class="subsec">
      <summary><span>${this.t("editor.icons_values")}</span></summary>
      ${items.map((v, i) => {
        const r = valueOf(v, this.hass, this.cfg.entity);
        return html`<details class="subsec preset-row">
          ${this.valueSummary(v)}
          ${switchField({ label: this.t("editor.icon_none"), checked: v.hide_icon === true, onChange: (x) => this.putValue(i, { hide_icon: x || undefined }) })}
          ${v.hide_icon ? nothing : iconField({ hass: this.hass, label: this.t("editor.icon"), value: v.icon, placeholder: r.icon ?? "mdi:information-outline", onChange: (x) => this.putValue(i, { icon: x || undefined }) })}
        </details>`;
      })}
    </details>`;
  }

  /** Vzhled → Efekty → Animace podle stavu: další hodnoty. */
  private valueAnimations(): TemplateResult | typeof nothing {
    const items = this.valueItems();
    if (!items.length) return nothing;
    const tt = (k: string, v?: Record<string, string>) => this.t(k, v);
    return html`<p class="group-title">${this.t("editor.values_title")}</p>
      ${items.map((v, i) => {
        const r = valueOf(v, this.hass, this.cfg.entity);
        const n = Array.isArray(v.animation_rules) ? v.animation_rules.length : 0;
        return html`<details class="subsec preset-row">
          ${this.valueSummary(v, n ? html`<span class="badge custom">${n}</span>` : nothing)}
          ${segmentedField<"on" | "off">({
            label: "",
            value: v.animation_rules_off ? "off" : "on",
            options: [
              { value: "on", label: this.t("editor.aura_on") },
              { value: "off", label: this.t("editor.aura_off") },
            ],
            onChange: (x) => this.putValue(i, { animation_rules_off: x === "off" ? true : undefined }),
          })}
          ${v.animation_rules_off
            ? nothing
            : renderAnimRules({ hass: this.hass, t: tt, rules: v.animation_rules, entityHint: this.t("looks.rules_item_entity"), fallbackEntity: r.entity, onChange: (rules) => this.putValue(i, { animation_rules: rules }) })}
        </details>`;
      })}`;
  }

  /** Vzhled → Přepínače: velikost přepínače zapnutí (token switch-scale). */
  private switchScaleField(): TemplateResult {
    const style = (this.cfg.style ?? {}) as Record<string, string>;
    const now = style["switch-scale"] ?? inheritedValue("switch-scale");
    const opts = [
      { value: "0.8", label: this.t("editor.scale_s") },
      { value: "1", label: this.t("editor.scale_m") },
      { value: "1.35", label: this.t("editor.scale_l") },
      { value: "1.7", label: this.t("editor.scale_xl") },
    ];
    return segmentedField<string>({
      label: this.t("editor.switch_scale"),
      value: opts.find((o) => Number(o.value) === Number(now))?.value ?? "1",
      options: opts,
      onChange: (v) => {
        const next = { ...style };
        if (v === "1") delete next["switch-scale"];
        else next["switch-scale"] = v;
        this.set("style", Object.keys(next).length ? next : undefined);
      },
    });
  }

  /** Popisek pravidel switch_rules v Animacích podle stavu (Režim: přepínač zapnutí; bez přepínače nic). */
  protected switchRulesLabel(): string | undefined {
    return this.cfg.elements?.power_button !== false ? this.t("editor.anim_switch") : undefined;
  }

  /** Karta má předvolby (Tlačítko ne): Písmo, Ikony a Animace předvoleb. */
  protected hasPresetBlock(): boolean {
    return true;
  }

  /** Animace podle stavu u předvoleb (Audio: zdroje mají vlastní pravidla, návrh 33, bod 2). */
  protected hasPresetAnimBlock(): boolean {
    return this.hasPresetBlock();
  }

  /** Další oblouky s vlastním stylem v galerii: Druhý oblouk (stejné styly a úpravy jako hlavní). */
  protected dialTargets(): ControlSettingsOptions["dialTargets"] {
    if (!this.hasSecondArc()) return undefined;
    return [
      {
        key: "dial_inner",
        title: this.t("editor.second_title"),
        tokens: this.cfg.dial_inner_tokens,
        setTokens: (t: Record<string, string> | undefined) => this.set("dial_inner_tokens", t),
        // Druhý oblouk je ve výchozím stavu tenčí a bez jezdce.
        inherited: (n: TokenName) => (n === "size-dial-stroke" ? "10" : n === "dial-knob" ? "none" : undefined),
      },
    ];
  }

  /** Má karta druhý oblouk (Režim, Světlo: vybraná entita; Termostat: volba Druhý oblouk). */
  protected hasSecondArc(): boolean {
    return !!this.cfg.second_entity;
  }

  /** Sekce Ovladač: tlačítka − / + a druhý oblouk (24. 11. 2026). */
  protected renderDialSection(): TemplateResult {
    const c = this.cfg;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    return html`
      ${switchField({ label: t("editor.dial_stepper"), checked: c.elements?.stepper === true, hint: t("editor.dial_stepper_hint"), onChange: (v) => this.set("elements.stepper", v || undefined) })}
      <p class="group-title">${t("editor.second_title")}</p>
      ${entityField({ hass: this.hass, label: t("editor.second_entity"), value: c.second_entity, onChange: (v) => this.set("second_entity", v || undefined) })}
      ${c.second_entity
        ? html`${numberField({ label: t("editor.second_min"), value: c.second_min, placeholder: t("graph.auto"), onChange: (v) => this.set("second_min", v) })}
            ${numberField({ label: t("editor.second_max"), value: c.second_max, placeholder: t("graph.auto"), onChange: (v) => this.set("second_max", v) })}`
        : nothing}
      <span class="hint">${t("editor.second_hint")}</span>
      ${this.buttonsWidthField()}
    `;
  }

  /** Další volby ve Vzhled → Posuvníky (Termostat: značka aktuální teploty). */
  protected controlsExtra(): TemplateResult | typeof nothing {
    return nothing;
  }

  /** Vlastní název části v Pořadí částí (Rolety: „Ovládání“ místo „Režimy“); undefined = obvyklý. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected orderName(_p: CardSection): string | undefined {
    return undefined;
  }

  /** Výchozí předvolby posuvníku jinak než Pomalu / Středně / Rychle (Rolety: Otevřeno, Stín, Zavřeno). */
  protected sliderPresetItems(): ActionItem[] | undefined {
    return undefined;
  }

  /** Výchozí předvolby bez posuvníku (Termostat: předvolby termostatu). */
  protected defaultPresetItems(): ActionItem[] {
    return [];
  }

  /** Skupiny Vzhledu, které karta má (výchozí všechny). */
  protected appearanceGroups(): TokenGroup[] | undefined {
    // Skupina Graf jen u karet s grafem (Senzor).
    return GROUPS.filter((g) => g !== "graph");
  }

  /** Pole Vzhledu, která karta nemá. */
  protected hiddenTokens(): TokenName[] | undefined {
    return undefined;
  }

  /** Volby karty na začátku Tvaru karty (Tlačítko: obrys podle ikony). */
  protected shapeExtra(): TemplateResult | undefined {
    return undefined;
  }

  /** Volby karty ve Vzhled → Efekty nad září kolem karty (Zámek: kdy karta svítí). */
  protected effectsExtra(): TemplateResult | typeof nothing {
    return nothing;
  }

  /** Další ikony ve Vzhled → Ikony (Světlo: ikony seznamu světel). */
  protected extraIcons(): TemplateResult | typeof nothing {
    return nothing;
  }

  /** Další položky Animací podle stavu (Světlo: seznam světel). */
  /** Pole navíc v otevřené předvolbě (Rolety: lamely). Ostatní karty nic. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected presetExtra(_item: ActionItem, _put: (it: ActionItem) => void): TemplateResult | typeof nothing {
    return nothing;
  }

  /** Volba Šířka předvoleb (Řádky / Za sebou): Režim a Rolety. */
  /** Obsah → Stav: pole navíc nad vlastním textem stavu (Světlo: co ukázat s příkonem). */
  protected stateFieldExtra(): TemplateResult | typeof nothing {
    return nothing;
  }

  /** Chování → ↶ Vrátit předchozí nastavení (Režim, Světlo; Scény a Rolety mají vlastní pole). */
  /** Potvrzení v čase od–do (návrh 37: Přepínač a Světlo). */
  protected hasConfirmHours(): boolean {
    return false;
  }

  protected hasModeUndo(): boolean {
    return this.cfg.type === "custom:vi-mode-card";
  }

  protected undoField(): TemplateResult {
    const c = this.cfg;
    return html`${segmentedField<string>({
        label: this.t("mode.undo_field"),
        value: String(c.undo ?? 0),
        options: ["0", "15", "30", "60"].map((v) => ({ value: v, label: v === "0" ? this.t("scenes.undo_off") : v === "60" ? this.t("scenes.undo_min") : this.t("scenes.undo_sec", { n: v }) })),
        onChange: (v) => this.set("undo", v === "0" ? undefined : Number(v)),
      })}
      <span class="hint">${this.t("mode.undo_hint")}</span>`;
  }

  /** Výchozí rozložení předvoleb (Kamera: Za sebou). */
  /** Jedno pole: Stejné řádky, nebo Za sebou v šířce Auto / Pevná / podle textu. */
  private presetsWidthField(): TemplateResult {
    const c = (this.config ?? {}) as ModeCardConfig;
    const def = this.presetsLayoutDefault();
    return this.presetsWidthOf((c.presets_layout ?? def) === "inline", c.presets_width, (inline, width) => {
      const layout = inline ? "inline" : "rows";
      this.set("presets_layout", layout === def ? undefined : layout);
      this.set("presets_width", width);
    }, c.presets_rows, this.hasBlocks() ? (v) => this.set("presets_rows", v) : undefined);
  }

  /** Počet v řadách u šířky Vlastní (koment O230). */
  protected rowsField(rows: unknown, save: (v: string | undefined) => void): TemplateResult {
    return textField({ label: this.t("editor.width_rows"), value: Array.isArray(rows) ? rows.join(", ") : typeof rows === "string" ? rows : undefined, example: "1, 3, 2", hint: this.t("editor.width_rows_hint"), onChange: (v) => save(v || undefined) });
  }

  /** Stejné pole pro předvolby karty i pro další bloky. */
  private presetsWidthOf(inline: boolean, width: "fill" | "fixed" | "custom" | undefined, save: (inline: boolean, width: "fill" | "fixed" | "custom" | undefined) => void, rows?: unknown, saveRows?: (v: string | undefined) => void): TemplateResult {
    return html`${segmentedField<"rows" | "fill" | "fixed" | "text" | "custom">({
        label: this.t("editor.buttons_width"),
        value: inline ? (width ?? "text") : "rows",
        options: [
          { value: "rows", label: this.t("editor.presets_rows") },
          { value: "fill", label: this.t("editor.buttons_width_auto") },
          { value: "fixed", label: this.t("editor.buttons_width_fixed") },
          { value: "text", label: this.t("editor.buttons_width_inline") },
          ...(saveRows ? [{ value: "custom" as const, label: this.t("editor.width_custom") }] : []),
        ],
        onChange: (v) => save(v !== "rows", v === "rows" || v === "text" ? undefined : v),
      })}
      ${inline && width === "custom" && saveRows ? this.rowsField(rows, saveRows) : html`<span class="hint">${this.t("editor.presets_width_hint")}</span>`}`;
  }

  /** Šířka tlačítek Za sebou (Auto / Pevná / Podle textu) – koment 575. */
  protected hasPresetsWidth(): boolean {
    return false;
  }

  protected presetsLayoutDefault(): "rows" | "inline" {
    return "rows";
  }

  protected hasPresetsLayout(): boolean {
    return this.cfg.type === "custom:vi-mode-card";
  }

  protected extraAnimations(): TemplateResult | typeof nothing {
    return nothing;
  }

  /** Další volby v Rozložení karty (Světlo: výběr efektu); tlačítko Obnovit původní rozložení je vždy pod nimi. */
  protected layoutExtra(): unknown {
    return nothing;
  }

  /** Má karta řady tlačítek (Světlo: Bílá / Barva; Termostat: režimy, ventilátor, výkyv). */
  protected hasButtonRows(): boolean {
    return false;
  }

  /**
   * Má karta hlavní ikonu (připomínky 25. 11. 2026: v editoru jen to, co karta má)? Bez ní
   * zmizí Animace podle stavu → Hlavní ikona.
   */
  protected hasMainIcon(): boolean {
    return true;
  }

  /** Vzhled → Barvy: pozadí vybrané položky zapnuto / vypnuto (24. 11. 2026). */
  /** Další podkategorie Vzhledu za skupinami (např. Pozadí schématu u Topení). */
  protected appearanceTail(): TemplateResult | typeof nothing {
    return nothing;
  }

  /** Pozadí vybrané položky jako „převzít výchozí“ + vlastní barva pozadí (komentáře 370, 373). Platí pro všechny
   *  karty (1. 12. 2026); pozadí jde i vypnout (buttons: highlight: false, koment 588). */
  protected hasHighlightColor(): boolean {
    return true;
  }

  protected highlightField(): TemplateResult | typeof nothing {
    const b = (this.config as ModeCardConfig | undefined)?.buttons;
    if (this.hasHighlightColor()) {
      // Karta bez pozadí z dřívějška (highlight: false) není „výchozí“: ukáže se pole barvy, výběrem se pozadí vrátí.
      const own = !!b?.highlight_color || b?.highlight === false;
      const sw = switchField({
        label: this.t("editor.selected_bg_default"),
        checked: !own,
        onChange: (v) => {
          // Dřívější vypnutí pozadí (buttons.highlight: false) se smaže, jinak by barvu přebilo (komentář 374).
          if (b?.highlight === false) this.set("buttons.highlight", undefined);
          this.keepSwitch("buttons.highlight_color", !v, () => TOKEN_DEFAULTS["color-selected"]);
        },
      });
      if (!own) return sw;
      // Pozadí lze i úplně vypnout (koment 588): vybraná položka zůstane tučně, bez bílé plochy.
      const fill = b?.highlight !== false || !!b?.highlight_color;
      const off = switchField({
        label: this.t("editor.selected_bg"),
        checked: fill,
        hint: fill ? undefined : this.t("editor.selected_bg_hint"),
        onChange: (v) => {
          this.set("buttons.highlight", v ? undefined : false);
          this.set("buttons.highlight_color", v ? TOKEN_DEFAULTS["color-selected"] : undefined);
        },
      });
      if (!fill) return html`${sw}${off}`;
      return html`${sw}${off}${colorField({
        label: this.t("editor.selected_bg_color"),
        value: b?.highlight_color,
        inherited: TOKEN_DEFAULTS["color-selected"],
        clearLabel: this.t("editor.use_default"),
        onChange: (v) => {
          if (v && b?.highlight === false) this.set("buttons.highlight", undefined);
          this.set("buttons.highlight_color", v);
        },
      })}`;
    }
    return switchField({
      label: this.t("editor.selected_bg"),
      checked: b?.highlight !== false,
      hint: this.t("editor.selected_bg_hint"),
      onChange: (v) => this.set("buttons.highlight", v ? undefined : false),
    });
  }

  /** Stavové štítky v Obsahu (Termostat, Přepínač, Senzor, Audio; 27. 11. 2026). */
  /**
   * Druhy stavových štítků k nabídnutí podle karty (koment 388: Rolety nemají kompresor ani odmrazování);
   * undefined = výchozí (kompresor, odmrazování, tarif, porucha, vlastní – Režim a Termostat).
   */
  /** Výchozí texty potvrzení hlavního ovládání (karta je smí změnit, např. Zámek: odemknout / zamknout). */
  protected confirmDefaults(): { turn_on: string; turn_off: string; change: string } {
    return { turn_on: this.t("confirm.turn_on"), turn_off: this.t("confirm.turn_off"), change: this.t("confirm.change") };
  }

  /** Popisek potvrzení hlavního ovládání. */
  protected confirmLabel(): string {
    return this.t("editor.confirm_main");
  }

  /** Pole „Jen když trvá déle než (h)“ u štítků (Bazén; ostatní karty jen schváleně). */
  protected statusForHours(): boolean {
    return false;
  }

  /** Nápověda u entity štítku Déšť (návrh 43). */
  protected rainHint(): string {
    return "editor.st_rain_hint";
  }

  protected statusKinds(): StatusKind[] | undefined {
    return undefined;
  }

  protected hasStatusChips(): boolean {
    // Návrh 13, bod 10: z hotových karet je dostane jen Režim (Světlo, Tlačítko, Entity ne).
    return this.config?.type === "custom:vi-mode-card";
  }

  private statusOpen?: number;

  /** Jsou na kartě Další hodnoty? (Počasí je má i bez vlastního seznamu.) */
  protected ownValues(): boolean {
    const v = (this.config as ModeCardConfig | undefined)?.values;
    return Array.isArray(v) && v.length > 0;
  }

  /** Další hodnoty v Rozložení: svislé čáry mezi hodnotami a šířka (koment 394). */
  protected valuesLayoutFields(): TemplateResult {
    // Karta s bloky má šířku i čáry přímo u hodnot (Předvolby a hodnoty), ne podruhé v Rozložení.
    if (this.hasBlocks()) return html``;
    const c = (this.config ?? {}) as ModeCardConfig;
    return html`${switchField({ label: this.t("heat.ed_values_dividers"), checked: c.values_dividers === true, onChange: (v) => this.set("values_dividers", v || undefined) })}
      ${this.ownValues()
        ? segmentedField<"fill" | "inline">({
            label: this.t("editor.values_width"),
            value: c.values_width === "inline" ? "inline" : "fill",
            options: [
              { value: "fill", label: this.t("editor.values_width_fill") },
              { value: "inline", label: this.t("editor.values_width_inline") },
            ],
            onChange: (v) => this.set("values_width", v === "inline" ? v : undefined),
          })
        : nothing}`;
  }

  protected sectionExtra(id: SectionId): TemplateResult | typeof nothing {
    if (id === "layout" || id === "parts") {
      const c = (this.config ?? {}) as ModeCardConfig & { layout?: string; entities?: unknown[]; multi?: string };
      // Svislé čáry mezi hodnotami: řada Další hodnot, Senzor s víc senzory v řadě (27. 11. 2026).
      const rowVals = (Array.isArray(c.values) && c.values.length > 0) || (Array.isArray(c.entities) && c.entities.length > 0 && (c.multi ?? "row") === "row");
      const div = rowVals && c.layout !== "minimal" ? this.valuesLayoutFields() : nothing;
      // Čáry a šířka Dalších hodnot patří k přepínači Další hodnoty; karta bez Prvků karty je má v Rozložení.
      if (id === "parts") return div;
      const tc = /^(number|select|input_number|input_select)\.tc_/.test(String(c.dial_entity ?? ""))
        ? switchField({ label: this.t("curve.ed_tecomat"), checked: c.tecomat !== false, hint: this.t("curve.ed_tecomat_hint"), onChange: (v) => this.set("tecomat", v ? undefined : false) })
        : nothing;
      if (c.layout !== "minimal") return html`${this.renderSection("parts") ? nothing : div}${tc}`;
      return this.minimalRow() ? nothing : this.minimalSizeField();
    }
    if (id === this.modeGroupsSection() && !this.minimalRow()) {
      const n = ((this.config as ModeCardConfig | undefined)?.mode_groups ?? []).length;
      return html`<details class="subsec" ?open=${n > 0}><summary><span>${this.t("heat.ed_mode_groups")}</span>${n ? html`<small>${n}</small>` : nothing}</summary>${this.modesEditor()}</details>`;
    }
    if (id !== "content") return nothing;
    if (this.minimalRow()) return this.mainIconField();
    // Sdílená minimalistická podoba (renderMinimal) bere název a hodnotu z minimal.name / minimal.value;
    // přepínače Obsahu se v ní neuplatní (skryje je layout-hidden), proto tytéž volby jako u Režimu (21. 12. 2026).
    if (this.cfg.layout === "minimal" && layoutHidden(this.cfg)?.content?.includes("editor.text_name"))
      return html`${this.minimalContent()}${this.mainIconField()}${this.statusDotField()}${this.statusChipsBlock()}`;
    return html`${this.mainIconField()}${this.statusDotField()}${this.statusChipsBlock()}`;
  }

  /**
   * Má karta v této podobě hlavní ikonu (dlaždici v záhlaví nebo v řádku)? Jen tam se nabízí přepínač.
   * Tlačítko a Graf mají vlastní přepínač Ikona v Textech.
   */
  protected mainIconShown(): boolean {
    if (!this.hasMainIcon()) return false;
    const c = (this.config ?? {}) as ModeCardConfig & { layout?: string; view?: string; minimal?: { name?: boolean } };
    const type = String(c.type ?? "").replace("custom:", "");
    const lay = c.layout ?? c.view ?? "";
    if (NO_MAIN_ICON_CARDS.includes(type) || lay === "chips") return false;
    if (SMALL_ICON_CARDS.includes(type)) return lay === "compact" || lay === "minimal";
    if (NO_ICON_LAYOUTS[type]?.includes(lay)) return false;
    // Minimalistická podoba se skrytým názvem ikonu nechá (jinak by nebylo čím zapnout).
    return !(lay === "minimal" && c.minimal?.name === false);
  }

  /** Hlavní ikona: jen tato karta (style), jinak platí Nastavení Vi (stejně jako Tečka stavu). */
  protected mainIconField(label?: string, always = false): TemplateResult | typeof nothing {
    if (!always && !this.mainIconShown()) return nothing;
    const own = (this.config?.style as Record<string, string> | undefined)?.["icon-visible"];
    const inherited = inheritedValue("icon-visible");
    return switchField({
      label: label ?? this.t("editor.main_icon"),
      checked: (own ?? inherited) !== "off",
      hint: label ? undefined : this.t("editor.main_icon_hint"),
      onChange: (v) => {
        const want = v ? "on" : "off";
        this.setStyleToken("icon-visible", want === inherited ? undefined : want);
      },
    });
  }

  /** Má karta v této podobě tečku před textem stavu? (Nezobrazovat volbu, která by nic nezměnila.) */
  protected hasStatusDot(): boolean {
    const c = (this.config ?? {}) as ModeCardConfig & { layout?: string };
    if (c.texts?.state === false) return false;
    const type = String(c.type ?? "").replace("custom:", "");
    if (NO_DOT_CARDS.includes(type) || c.layout === "chips") return false;
    return c.layout !== "minimal" || MINIMAL_DOT_CARDS.includes(type);
  }

  /** Tečka stavu: jen tato karta (style), jinak platí Nastavení Vi. */
  private statusDotField(): TemplateResult | typeof nothing {
    if (!this.hasStatusDot()) return nothing;
    const own = (this.config?.style as Record<string, string> | undefined)?.["dot-visible"];
    const inherited = inheritedValue("dot-visible");
    return switchField({
      label: this.t("editor.status_dot"),
      checked: (own ?? inherited) !== "none",
      hint: this.t("editor.status_dot_hint"),
      onChange: (v) => {
        const want = v ? "block" : "none";
        this.setStyleToken("dot-visible", want === inherited ? undefined : want);
      },
    });
  }

  /** Štítky, které karta přidává sama, s vypínačem (Domácí baterie: vyvažování; koment O204). */
  protected autoChipFields(): TemplateResult | typeof nothing {
    return nothing;
  }

  private statusChipsBlock(): TemplateResult | typeof nothing {
    if (!this.hasStatusChips()) return nothing;
    const c = (this.config ?? {}) as ModeCardConfig;
    const minimal = (c as { layout?: string }).layout === "minimal";
    const n = Array.isArray(c.status) ? c.status.length : 0;
    return html`<details class="subsec" ?open=${this.statusOpen !== undefined}>
      <summary><span>${this.t("heat.ed_status")}</span>${n ? html`<small>${n}</small>` : nothing}</summary>
      ${this.autoChipFields()}
      ${statusEditor({
        t: (k, v) => this.t(k, v),
        hass: this.hass,
        config: c,
        set: (key, value) => this.set(key, value),
        open: this.statusOpen,
        setOpen: (k) => {
          this.statusOpen = k;
          this.requestUpdate();
        },
        faultOnly: minimal,
        kinds: this.statusKinds(),
        rainHint: this.rainHint(),
        forHours: this.statusForHours(),
        hasFaultRule: (e) => ((c.aura as AuraConfig | undefined)?.rules ?? []).some((r) => r.entity === e),
        onFaultEntity: (from, to) => {
          const rules = (c.aura as AuraConfig | undefined)?.rules ?? [];
          const next = moveFaultRule(this.hass, rules, from, to);
          if (next !== rules) this.set("aura.rules", next.length ? next : undefined);
        },
        onFaultRule: (e) => {
          const rules = (c.aura as AuraConfig | undefined)?.rules ?? [];
          if (rules.some((r) => r.entity === e)) return;
          this.set("aura.rules", [faultRule(this.hass, e), ...rules]);
        },
      })}
    </details>`;
  }

  /** Otevřený režim ve skupině (klíč mg<číslo skupiny>). */
  private mgOpen: Record<string, number | undefined> = {};
  private setMgOpen(key: string, k: number | undefined): void {
    this.mgOpen = { ...this.mgOpen, [key]: k };
    this.requestUpdate();
  }

  /** Sekce, ve které je editor Režimů ze skupin (Režim: Předvolby a hodnoty, Termostat: Režimy). */
  protected modeGroupsSection(): SectionId | undefined {
    return Object.getPrototypeOf(this) === ViModeCardEditor.prototype ? "values" : undefined;
  }

  /** Režimy: skupiny tlačítek z libovolných entit; aktivní podle stavu, přednost při shodě. */
  protected modesEditor(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const groups = (Array.isArray((this.config as ModeCardConfig | undefined)?.mode_groups) ? (this.config as ModeCardConfig).mode_groups! : []) as ModeGroup[];
    const save = (l: ModeGroup[]) => this.set("mode_groups", l.length ? l : undefined);
    const updG = (gi: number, patch: Partial<ModeGroup>) => save(groups.map((g, j) => (j === gi ? { ...g, ...patch } : g)));
    const fromEntity = (e: string): ModeGroupItem[] => {
      const st = this.hass?.states?.[e];
      const dom = e.split(".")[0];
      const opts = Array.isArray(st?.attributes?.options) ? (st!.attributes.options as unknown[]).map(String) : dom === "climate" && Array.isArray(st?.attributes?.hvac_modes) ? (st!.attributes.hvac_modes as unknown[]).map(String) : ["on", "off"];
      return opts.map((o) => ({ entity: e, state: o, name: o === "on" ? t("heat.on") : o === "off" ? t("heat.off") : o }));
    };
    const stateOpts = (e?: string): string[] => {
      const st = e ? this.hass?.states?.[e] : undefined;
      if (!st) return [];
      if (Array.isArray(st.attributes?.options)) return (st.attributes.options as unknown[]).map(String);
      if (Array.isArray(st.attributes?.hvac_modes)) return [...(st.attributes.hvac_modes as unknown[]).map(String), ...(Array.isArray(st.attributes?.preset_modes) ? (st.attributes.preset_modes as unknown[]).map(String) : [])];
      // Zámek, roleta, čidlo…: jiné stavy než zapnuto/vypnuto, zadají se textem.
      return ["on", "off"].includes(st.state) ? ["on", "off"] : [];
    };
    return html`<span class="hint">${t("heat.ed_modes_hint")}</span>
      ${groups.map((g, gi) => {
        const items = Array.isArray(g.items) ? g.items : [];
        const ok = `mg${gi}`;
        const k = this.mgOpen[ok];
        const m = k !== undefined && k < items.length ? items[k] : undefined;
        const saveItems = (l: ModeGroupItem[]) => updG(gi, { items: l });
        const upd = (patch: Partial<ModeGroupItem>) => saveItems(items.map((x, j) => {
          if (j !== k) return x;
          const next = { ...x, ...patch } as Record<string, unknown>;
          for (const key of Object.keys(next)) if (next[key] === undefined || next[key] === "") delete next[key];
          return next as ModeGroupItem;
        }));
        const opts = stateOpts(m?.entity);
        return html`<div class="group">
          <p class="group-head">${g.name || t("heat.ed_mode_group", { n: String(gi + 1) })}</p>
          ${textField({ label: t("heat.ed_mode_group_name"), value: g.name, onChange: (v) => updG(gi, { name: v || undefined }) })}
          ${items.length
            ? html`<vi-action-list
                .items=${items.map((x) => ({ name: x.name || x.state || "—", icon: x.icon, sub: x.entity ? `${x.entity} = ${x.state ?? "?"}${x.priority ? ` · ${t("heat.ed_mode_priority")} ${x.priority}` : ""}` : t("heat.ed_st_no_entity") }))}
                .labels=${{ move: t("editor.item_move"), remove: t("heat.ed_node_remove"), open: t("editor.item_open") }}
                @item-open=${(e: CustomEvent<{ index: number }>) => this.setMgOpen(ok, k === e.detail.index ? undefined : e.detail.index)}
                @item-remove=${(e: CustomEvent<{ index: number }>) => { this.setMgOpen(ok, undefined); saveItems(items.filter((_, j) => j !== e.detail.index)); }}
                @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
                  const next = [...items];
                  const [y] = next.splice(e.detail.from, 1);
                  next.splice(e.detail.to, 0, y);
                  this.setMgOpen(ok, undefined);
                  saveItems(next);
                }}
                .open=${m ? (k ?? -1) : -1}
              >${m
            ? html`<div slot="open" class="group">
                ${textField({ label: t("editor.text_name"), value: m.name, placeholder: m.state, onChange: (v) => upd({ name: v || undefined }) })}
                ${entityField({ hass: this.hass, label: t("editor.entity"), value: m.entity, onChange: (v) => upd({ entity: v || undefined }) })}
                ${opts.length
                  ? selectField({ label: t("heat.ed_mode_state"), value: m.state ?? "", options: [{ value: "", label: "—" }, ...opts.map((o) => ({ value: o, label: o }))], onChange: (v) => upd({ state: v || undefined }) })
                  : textField({ label: t("heat.ed_mode_state"), value: m.state, onChange: (v) => upd({ state: v || undefined }) })}
                ${numberField({ label: t("heat.ed_mode_priority"), value: m.priority, min: 0, max: 9, step: 1, placeholder: 0, hint: t("heat.ed_mode_priority_hint"), onChange: (v) => upd({ priority: v || undefined }) })}
                ${g.readonly ? nothing : actionField({ t, hass: this.hass, label: t("heat.ed_tap"), value: m.tap_action, defaultLabel: t("heat.ed_mode_tap_default"), onChange: (v) => upd({ tap_action: v }) })}
                <details class="subsec" open><summary><span>${t("heat.ed_mode_look")}</span></summary>
                  ${segmentedField<string>({ label: t("heat.ed_outdoor_show"), value: m.show ?? "both", options: [{ value: "both", label: t("heat.show_both_icon_text") }, { value: "icon", label: t("heat.show_icon") }, { value: "text", label: t("heat.show_text") }], onChange: (v) => upd({ show: v === "both" ? undefined : (v as ModeGroupItem["show"]) }) })}
                  ${m.show !== "text" ? iconField({ hass: this.hass, label: t("heat.ed_icon"), value: m.icon, onChange: (v) => upd({ icon: v || undefined }) }) : nothing}
                  ${m.show === "icon" && !m.icon ? html`<span class="hint">${t("heat.ed_mode_need_icon")}</span>` : nothing}
                  ${m.show !== "text" ? numberField({ label: t("heat.ed_mode_icon_size"), value: m.icon_size, min: 10, max: 64, step: 1, placeholder: 20, onChange: (v) => upd({ icon_size: v }) }) : nothing}
                  ${m.show !== "icon" ? numberField({ label: t("heat.ed_mode_text_size"), value: m.text_size, min: 8, max: 32, step: 1, placeholder: 13, onChange: (v) => upd({ text_size: v }) }) : nothing}
                  ${colorField({ label: t("heat.ed_mode_color"), value: m.color, inherited: "var(--vi-state-color)", clearLabel: t("editor.use_default"), hint: t("heat.ed_mode_color_hint"), onChange: (v) => upd({ color: v }) })}
                </details>
                <details class="subsec" ?open=${!!m.rules?.length}><summary><span>${t("looks.rules_title")}</span></summary>
                  ${renderAnimRules({ hass: this.hass, t, rules: m.rules, key: `${ok}_${k}`, entityHint: t("heat.ed_mode_rules_entity"), fallbackEntity: m.entity, onChange: (r) => upd({ rules: r }) })}
                </details>
              </div>`
            : nothing}</vi-action-list
              >`
            : nothing}
          ${entityField({ hass: this.hass, label: t("heat.ed_mode_from"), value: "", onChange: (v) => { if (v) { this.setMgOpen(ok, undefined); saveItems([...items, ...fromEntity(v)]); } } })}
          ${switchField({ label: t("heat.ed_mode_readonly"), checked: g.readonly === true, hint: t("heat.ed_mode_readonly_hint"), onChange: (v) => updG(gi, { readonly: v || undefined }) })}
          ${g.readonly ? nothing : switchField({ label: t("heat.ed_mode_confirm"), checked: g.confirm === true, onChange: (v) => updG(gi, { confirm: v || undefined }) })}
          <div class="row-buttons">
            <button type="button" class="secondary" @click=${() => { this.setMgOpen(ok, items.length); saveItems([...items, {}]); }}>${t("heat.ed_mode_add")}</button>
            <button type="button" class="secondary danger" @click=${() => save(groups.filter((_, j) => j !== gi))}>${t("heat.ed_mode_group_remove")}</button>
          </div>
        </div>`;
      })}
      <button type="button" class="secondary" @click=${() => save([...groups, { items: [] }])}>${t("heat.ed_mode_group_add")}</button>`;
  }

  /** Výchozí šířka tlačítek (24. 11. 2026: Pevná; Termostat Auto). */
  protected buttonsWidthDefault(): "auto" | "fixed" {
    return "fixed";
  }

  /** Šířka tlačítek režimů (Auto / Pevná / Za sebou) – u tlačítek, kterých se týká (návrh 13, bod 3). */
  protected buttonsWidthField(): TemplateResult | typeof nothing {
    if (!this.hasButtonRows()) return nothing;
    const b = (this.config as ModeCardConfig | undefined)?.buttons;
    return html`${segmentedField<"auto" | "fixed" | "inline">({
        label: this.t("editor.buttons_width"),
        value: b?.width ?? this.buttonsWidthDefault(),
        options: [
          { value: "auto", label: this.t("editor.buttons_width_auto") },
          { value: "fixed", label: this.t("editor.buttons_width_fixed") },
          { value: "inline", label: this.t("editor.buttons_width_inline") },
        ],
        onChange: (v) => this.set("buttons.width", v === this.buttonsWidthDefault() ? undefined : v),
      })}
      <span class="hint">${this.t("editor.buttons_width_hint")}</span>`;
  }

  /** Vzhled → Efekty → Animace: animace tlačítek (sklouznutí, stisk, ikona podle stavu). */
  protected buttonsAnimField(): TemplateResult | typeof nothing {
    if (!this.hasButtonRows()) return nothing;
    const b = (this.config as ModeCardConfig | undefined)?.buttons;
    return switchField({
      label: this.t("editor.buttons_anim"),
      checked: b?.animate !== false,
      hint: this.t("editor.buttons_anim_hint"),
      onChange: (v) => this.set("buttons.animate", v ? undefined : false),
    });
  }

  /**
   * Vzhled → Ikony → Ikony předvoleb (23. 11. 2026): u každé předvolby výběr ikony (výchozí
   * ikona entity), velikost, nebo žádná. Řádky vypadají jako v seznamu předvoleb.
   */
  protected presetIcons(): TemplateResult | undefined {
    const c = this.cfg;
    const items = this.presetItems();
    if (!this.hasPresetBlock() || c.presets === false || c.layout === "compact" || c.layout === "minimal" || !items.length) return undefined;
    return html`<details class="subsec">
      <summary><span>${this.t("editor.icons_presets")}</span></summary>
      ${items.map((p, i) => {
        const li = this.listItem(p);
        const kind = itemKind(p, c.slider_entity, c.dial_entity);
        const r = resolveItem(p, this.hass, kind === "slider" ? c.slider_entity : kind === "dial" || kind === "light" ? c.dial_entity : undefined);
        const put = (patch: Partial<ActionItem>) => this.setPresets(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
        const size = p.icon_size === undefined ? undefined : Number(p.icon_size);
        return html`<details class="subsec preset-row">
          <summary>
            <span class="pr-title">${li.icon ? html`<vi-icon class="pr-icon" .icon=${li.icon} still></vi-icon>` : li.text ? html`<span class="pr-text">${li.text}</span>` : nothing}<span><b>${li.name}</b><small>${li.sub}</small></span></span>
          </summary>
          ${switchField({ label: this.t("editor.icon_none"), checked: p.hide_icon === true, onChange: (v) => put({ hide_icon: v || undefined }) })}
          ${p.hide_icon
            ? nothing
            : html`${iconField({ hass: this.hass, label: this.t("editor.icon"), value: p.icon, placeholder: r.icon, onChange: (v) => put({ icon: v || undefined }) })}
                ${numberField({ label: this.t("editor.icon_size"), value: Number.isFinite(size) ? size : undefined, min: 8, max: 64, step: 1, hint: this.t("editor.icon_size_hint"), placeholder: parseInt(TOKEN_DEFAULTS["size-button-icon"], 10), onChange: (v) => put({ icon_size: v }) })}
                ${r.display !== "icon" && !p.show_icon ? html`<span class="hint">${this.t("editor.icon_where_hint")}</span>` : nothing}`}
        </details>`;
      })}
    </details>`;
  }

  /** Má karta vlastní písmo některého textu (i předvolby)? */
  private hasFonts(): boolean {
    const c = this.cfg;
    return hasTextStyles(c.fonts) || this.presetItems().some((p) => hasTextStyles(p.fonts));
  }

  private clearFonts(): void {
    this.set("fonts", undefined);
    const items = this.presetItems();
    if (items.some((p) => p.fonts)) this.setPresets(items.map(({ fonts: _f, ...p }) => (void _f, p)));
  }

  /** Pole pro samotný text u dalších textů v Písmu (jako u Názvu, připomínka 123); karta ho doplní. */
  protected fontText(id: string): TemplateResult | undefined {
    void id;
    return undefined;
  }

  /** Vzhled → Písmo: každý text karty se svými poli, pak předvolby (název a hodnota). */
  protected fontBody(): TemplateResult {
    const c = this.cfg;
    const tt = (k: string, v?: Record<string, string>) => this.t(k, v);
    const fonts = (c.fonts ?? {}) as Record<string, TextStyle>;
    const items = this.presetItems();
    const showPresets = this.hasPresetBlock() && c.presets !== false && c.layout !== "compact" && c.layout !== "minimal";
    return html`${this.textSpecs().map((s) =>
      // Název jde přepsat přímo tady (připomínka 104), nejen v Obsahu.
      renderTextStyle({ t: tt, label: this.t(s.label), value: fonts[s.id], sizeToken: s.sizeToken, weightToken: s.weightToken, sizeRange: s.sizeRange, onChange: (v) => this.set(`fonts.${s.id}`, v),
        text: s.id === "name" ? textField({ ess: true, label: this.t("editor.text_name_value"), value: c.name as string | undefined, onChange: (v) => this.set("name", v || undefined) }) : this.fontText(s.id) }),
    )}
    ${showPresets && items.length
      ? html`<p class="group-title">${this.t("editor.font_presets")}</p>
          ${items.map((p, i) => {
            const r = this.listItem(p);
            const setF = (k: "name" | "value", v: TextStyle | undefined) => this.setPresets(items.map((x, j) => (j === i ? { ...x, fonts: { ...(x.fonts ?? {}), [k]: v } } : x)));
            return html`<details class="subsec">
              <summary><span>${r.name}</span>${hasTextStyles(p.fonts) ? html`<span class="badge custom">${this.t("looks.badge_custom")}</span>` : nothing}</summary>
              ${renderTextStyle({ t: tt, label: this.t("editor.font_preset_name"), value: p.fonts?.name, sizeToken: "font-size-body", weightToken: "font-weight-label", onChange: (v) => setF("name", v), open: true })}
              ${presetHasText(p) ? renderTextStyle({ t: tt, label: this.t("editor.font_preset_value"), value: p.fonts?.value, sizeToken: "font-size-small", weightToken: "font-weight-label", onChange: (v) => setF("value", v), open: true }) : nothing}
            </details>`;
          })}`
      : nothing}
    ${this.minimalRow() ? nothing : html`${this.valueFonts()}${this.extraFonts()}`}`;
  }

  /** Texty karty pro Vzhled → Písmo (Tlačítko jen Název a Stav). */
  protected textSpecs(): TextSpec[] {
    return modeTextSpecs(this.cfg);
  }

  /** Další písma (Světlo: seznam světel). */
  protected extraFonts(): TemplateResult | typeof nothing {
    return nothing;
  }

  /** Kruhový posuvník: kruhový, nebo klasický (Rozložení i Vzhled → Posuvníky). */
  protected dialTypeField(): TemplateResult {
    const c = this.cfg;
    return segmentedField<"round" | "slider">({
      label: this.t("editor.dial_type"),
      value: c.dial_type === "slider" ? "slider" : "round",
      options: [
        { value: "round", label: this.t("editor.dial_type_round") },
        { value: "slider", label: this.t("editor.dial_type_slider") },
      ],
      onChange: (v) => this.set("dial_type", v === "slider" ? "slider" : undefined),
    });
  }

  /** Obnovit původní rozložení: podoba, kruhový posuvník, pořadí, svislé, prvky a šířka (bod 28). */
  protected resetLayout(): void {
    for (const k of ["layout", "dial_type", "minimal", "minimal_size", "order", "captions", "vertical", "elements", "width"]) this.set(k, undefined);
  }

  /** Nová entita ovladače nebo posuvníku: „Co ovládat“ se vrátí na obvyklou hodnotu. */
  private setValueEntity(part: "dial" | "slider", v: string): void {
    this.set(`${part}_entity`, v);
    this.set(`${part}_attribute`, undefined);
  }

  /** „Co ovládat“ (jas, teplota barvy, barva, poloha, náklon…), jen když je z čeho vybírat. */
  /** Ikona a obrázek místo ikony (Vzhled → Ikony). */
  private iconFields(): TemplateResult {
    const c = this.cfg;
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    return html`
      ${iconField({ ess: true, hass: this.hass, label: this.t("editor.icon"), value: c.icon, placeholder: this.shownIcon(typeof st?.attributes?.icon === "string" ? st.attributes.icon : "mdi:party-popper"), onChange: (v) => this.set("icon", v) })}
      ${iconField({ hass: this.hass, label: this.t("editor.icon_off"), value: c.icon_off, placeholder: c.icon || this.shownIcon(typeof st?.attributes?.icon === "string" ? st.attributes.icon : ""), onChange: (v) => this.set("icon_off", v || undefined) })}
      <span class="hint">${this.t("editor.icon_off_hint")}</span>
      ${textField({ label: this.t("editor.image"), value: c.image, placeholder: "/local/", hint: this.t("editor.image_hint"), onChange: (v) => this.set("image", v) })}
    `;
  }

  /** Vzhled → Ikony: velikost dlaždice hlavní ikony pro aktuální podobu karty (token size-tile[-compact|-minimal]). */
  private iconSizeField(): TemplateResult {
    const lay = (this.cfg as { layout?: string }).layout;
    const name = lay === "minimal" ? "size-tile-minimal" : lay === "compact" ? "size-tile-compact" : "size-tile";
    const style = (this.cfg.style ?? {}) as Record<string, string>;
    return tokenField({
      name,
      label: this.t(`token.${name}`),
      value: style[name],
      inherited: inheritedValue(name),
      t: (k, v) => this.t(k, v),
      onChange: (v) => this.setStyleToken(name, v),
    });
  }

  /** Volby minimalistické podoby: strany, co ovládat, název a hodnota. */
  private renderMinimalOptions(): TemplateResult {
    const c = this.cfg;
    const m = c.minimal ?? {};
    const both = !!c.dial_entity && !!c.slider_entity;
    if (this.minimalRow())
      return html`
        ${this.minimalHeightField()}
        ${this.minimalSizeField()}
        ${m.full && !(this.config as { width?: string } | undefined)?.width ? switchField({ label: this.t("minimal.full"), checked: true, onChange: () => this.set("minimal.full", undefined) }) : nothing}
        ${switchField({ label: this.t("minimal.swap"), checked: m.swap === true, onChange: (v) => this.set("minimal.swap", v || undefined) })}
        ${both && this.minimalControlChoice()
          ? segmentedField<"dial" | "slider">({
              label: this.t("minimal.control"),
              value: this.minimalControl(),
              options: this.minimalControlNames(),
              onChange: (v) => this.set("minimal.control", v === (c.elements?.dial !== false ? "dial" : "slider") ? undefined : v),
            })
          : nothing}
        ${this.minimalHint()}
      `;
    return html`
      ${switchField({ label: this.t("minimal.full"), checked: m.full === true, hint: this.t("minimal.full_hint"), onChange: (v) => this.set("minimal.full", v || undefined) })}
      ${switchField({ label: this.t("minimal.swap"), checked: m.swap === true, onChange: (v) => this.set("minimal.swap", v || undefined) })}
      ${both
        ? segmentedField<"dial" | "slider">({
            label: this.t("minimal.control"),
            value: m.control ?? "dial",
            options: [
              { value: "dial", label: this.t("editor.el_dial") },
              { value: "slider", label: this.t("editor.el_slider") },
            ],
            onChange: (v) => this.set("minimal.control", v === "dial" ? undefined : v),
          })
        : nothing}
      ${switchField({ label: this.t("minimal.name"), checked: m.name !== false, onChange: (v) => this.set("minimal.name", v ? undefined : false) })}
      ${switchField({ label: this.t("minimal.value"), checked: m.value !== false, onChange: (v) => this.set("minimal.value", v ? undefined : false) })}
      <span class="hint">${this.t("minimal.hint")}</span>
    `;
  }

  /** Přepínač zapnutí na nízké minimalistické kartě. */
  protected minimalSwitchField(): TemplateResult | typeof nothing {
    if (!this.minimalLow()) return nothing;
    return switchField({ label: this.t("editor.el_power"), checked: this.minimalSwitch(), onChange: (v) => this.set("elements.power_button", v ? undefined : false) });
  }

  /** Velikost minimalistické podoby. */
  private minimalSizeField(): TemplateResult {
    const c = (this.config ?? {}) as ModeCardConfig;
    return segmentedField<string>({ label: this.t("heat.ed_size"), value: c.minimal_size ?? "m", options: (["s", "m", "l"] as const).map((v) => ({ value: v, label: this.t(`heat.size_${v}`) })), onChange: (v) => this.set("minimal_size", v === "m" ? undefined : v) });
  }

  /** Jde v minimalistické podobě vybrat, co posuvník ovládá? */
  protected minimalControlChoice(): boolean {
    return true;
  }

  /** „Posuvník ovládá“ podle toho, co hodnota opravdu je (Jas / Teplota barvy, jinak název entity). */
  private minimalControlNames(): { value: "dial" | "slider"; label: string }[] {
    const c = this.cfg;
    const kind = (e: string | undefined, a: unknown) => (a === "white_color" ? this.t("editor.value_white_color") : this.t(`value.${String(a ?? kindsFor(this.hass, e)[0] ?? "value")}`));
    const same = c.dial_entity === c.slider_entity;
    const name = (e: string | undefined, own: string | undefined, a: unknown) => (same ? kind(e, a) : own || entityName(this.hass?.states?.[e ?? ""], e ?? ""));
    return [
      { value: "dial", label: name(c.dial_entity, c.dial_name, c.dial_attribute) },
      { value: "slider", label: name(c.slider_entity, c.slider_name, c.slider_attribute) },
    ];
  }

  protected minimalHint(): TemplateResult {
    return html`<span class="hint">${this.t("minimal.hint_form")}</span>`;
  }

  /** Obsah minimalistické podoby: název a hodnota. */
  protected minimalContent(): TemplateResult {
    const c = this.cfg;
    const m = c.minimal ?? {};
    return html`<div class="text-item" data-lh-keep>
        ${switchField({ label: this.t("editor.text_name"), checked: m.name !== false, onChange: (v) => this.set("minimal.name", v ? undefined : false) })}
        ${m.name !== false ? textField({ ess: true, label: this.t("editor.text_custom"), value: c.name, placeholder: entityName(this.hass?.states?.[c.entity ?? ""], c.entity ?? ""), onChange: (v) => this.set("name", v) }) : nothing}
      </div>
      <div class="text-item" data-lh-keep>${switchField({ label: this.t("editor.part_value"), checked: m.value !== false, onChange: (v) => this.set("minimal.value", v ? undefined : false) })}</div>
      ${this.minimalHint()}`;
  }

  /** Vlastní popisky v pořadí částí (koment O147, návrh 48): všechny karty, které pořadí částí mají. */
  protected hasLabels(): boolean {
    return true;
  }

  private orderProbe?: { type: string; el: { setConfig(c: unknown): void; hass?: HomeAssistant; sectionDefaults(classic: boolean, vertical: boolean): CardSection[] } };

  /** Výchozí pořadí částí přímo z karty (Ventilátor má posuvník před předvolbami…), ať seznam odpovídá kartě. */
  private cardOrder(classic: boolean, vertical: boolean): CardSection[] {
    try {
      return this.probeCard()?.sectionDefaults(classic, vertical) ?? [];
    } catch {
      return [];
    }
  }

  /** Pomocná karta mimo stránku se stejným nastavením: editor se jí ptá, co karta sama ukazuje. */
  protected probeCard(): { sectionDefaults(classic: boolean, vertical: boolean): CardSection[] } | undefined {
    try {
      const type = String(this.cfg.type ?? "").replace("custom:", "");
      if (this.orderProbe?.type !== type) this.orderProbe = customElements.get(type) ? { type, el: document.createElement(type) as never } : undefined;
      const el = this.orderProbe?.el;
      if (!el) return undefined;
      el.hass = this.hass;
      el.setConfig(this.config);
      return el;
    } catch {
      return undefined;
    }
  }

  /** Část, která na kartě s tímto nastavením není: v pořadí se nenabízí (přesun by nic nezměnil, O345). */
  protected orderHidden(p: CardSection): boolean {
    void p;
    return false;
  }

  /** Rozbalený popisek v pořadí částí. */
  private openLabel?: CardSection;

  /** Pořadí částí karty pod záhlavím: seznam s přetahováním (jen viditelné části). */
  protected renderOrder(): TemplateResult | typeof nothing {
    const c = this.cfg;
    const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k] !== false;
    const compact = c.layout === "compact";
    const classic = compact || c.dial_type === "slider";
    // Minimalistická podoba části nekreslí, pořadí ani popisky se v ní neuplatní (kromě karet, které ji skládají z částí).
    if (c.layout === "minimal" && !MINIMAL_PARTS_CARDS.includes(String(c.type ?? "").replace("custom:", ""))) return nothing;
    const generic = defaultOrder(classic && !compact, classic && c.vertical?.dial_slider === true);
    const own = this.cardOrder(classic && !compact, classic && c.vertical?.dial_slider === true);
    const base = [...own, ...generic.filter((p) => !own.includes(p))];
    const labels = this.hasLabels() ? cardLabels(c.captions) : [];
    const blocks = this.hasBlocks() ? cardBlocks(c.blocks) : [];
    const first = (k: string) => (blocks.some((b) => (b.kind === "values" ? "editor.block_values" : "editor.block_presets") === k) ? `${this.t(k)} 1` : undefined);
    const labelOf = (p: CardSection) => labels.find((l) => labelPart(l) === p);
    const order = partOrder(c.order, [...base, ...this.extraParts().filter((p) => !base.includes(p)), ...labels.map(labelPart), ...blocks.map(blockPart)]).filter((p) =>
      this.orderHidden(p) ? false :
      blocks.some((b) => blockPart(b) === p && b.show === false) ? false :
      p.startsWith("label:") ? true : p.startsWith("block:") ? !compact || blocks.some((b) => blockPart(b) === p && b.kind === "values") : p === "dial"
        ? el("dial") && !!c.dial_entity
        : p === "presets"
          ? !compact && c.presets !== false && el("presets")
          : p === "slider"
            ? el("slider") && !!c.slider_entity
            : this.extraParts().includes(p),
    );
    if (order.length < 2 && !this.hasLabels()) return nothing;
    const openIdx = order.findIndex((p) => p === this.openLabel);
    const opened = openIdx >= 0 ? labelOf(order[openIdx]) : undefined;
    const putLabel = (id: string, patch: Partial<CardLabel>) => this.set("captions", labels.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    const name = (p: CardSection) =>
      (p.startsWith("block:") ? this.blockName(blocks.findIndex((b) => blockPart(b) === p), blocks) : undefined) ??
      this.orderName(p) ??
      (p === "dial"
        ? classic
          ? this.t("editor.dial_type_slider")
          : this.t("editor.el_dial")
        : p === "presets"
          ? (first("editor.block_presets") ?? this.t("mode.presets"))
          : p === "slider"
            ? this.t("editor.el_slider")
            : p === "values"
              ? (first("editor.block_values") ?? this.t("editor.values_title"))
              : p === "modes"
                ? this.t("editor.section_modes")
                : p === "fan"
                  ? this.t("thermo.fan")
                : p === "graph"
                  ? this.t("editor.section_graph")
                  : this.t(`light.part_${p}`));
    return html`<p class="group-title">${this.t("editor.order")}</p>
      <vi-action-list
        fixed
        .items=${order.map((p) => {
          const l = labelOf(p);
          return l ? { name: l.text || this.t("editor.label_item"), sub: l.text ? this.t("editor.label_item") : undefined, fixed: false } : { name: name(p), sub: p.startsWith("block:") ? this.blockSub(blocks.find((b) => blockPart(b) === p)!) || undefined : undefined };
        })}
        .labels=${{ move: this.t("editor.item_move"), remove: this.t("editor.label_remove"), open: this.t("editor.item_open") }}
        .open=${openIdx}
        @item-open=${(e: CustomEvent<{ index: number }>) => {
          const p = order[e.detail.index];
          if (!labelOf(p)) return;
          this.openLabel = this.openLabel === p ? undefined : p;
          this.requestUpdate();
        }}
        @item-remove=${(e: CustomEvent<{ index: number }>) => {
          const l = labelOf(order[e.detail.index]);
          if (!l) return;
          this.openLabel = undefined;
          const rest = labels.filter((x) => x !== l);
          this.set("captions", rest.length ? rest : undefined);
          const left = Array.isArray(c.order) ? c.order.filter((p) => p !== labelPart(l)) : [];
          this.set("order", left.length ? left : undefined);
        }}
        @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
          const next = [...order];
          const [moved] = next.splice(e.detail.from, 1);
          next.splice(e.detail.to, 0, moved);
          this.set("order", next);
        }}
        >${opened
          ? html`<div slot="open">
              ${textField({ label: this.t("editor.text_custom"), value: opened.text, placeholder: this.t("editor.label_item"), onChange: (v) => putLabel(opened.id, { text: v || undefined }) })}
              ${renderTextStyle({ t: (k, v) => this.t(k, v), label: this.t("editor.label_font"), value: opened.font, sizeToken: "font-size-body", weightToken: "font-weight-label", open: true, onChange: (v) => putLabel(opened.id, { font: v }) })}
            </div>`
          : nothing}</vi-action-list
      >
      ${this.hasLabels()
        ? html`<button
            type="button"
            class="add"
            @click=${() => {
              const l: CardLabel = { id: String(labels.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1) };
              this.openLabel = labelPart(l);
              this.set("captions", [...labels, l]);
              // Bez vlastního pořadí jen popisek: ostatní části zůstanou ve výchozím pořadí karty.
              this.set("order", [labelPart(l), ...(Array.isArray(c.order) ? c.order : [])]);
            }}
          >
            + ${this.t("editor.label_add")}
          </button>`
        : nothing}
      <span class="hint">${this.t("editor.order_hint")}</span>`;
  }

  /** Vlastní tokeny karty; změna tloušťky smaže starší sizes: (jinak by pole nic neměnilo). */
  private setStyleDropSizes(s: Record<string, string> | undefined): void {
    this.set("style", s);
    const sz = this.cfg.sizes;
    if (!sz) return;
    if (s?.["size-dial-stroke"] !== undefined && sz.dial !== undefined) this.set("sizes.dial", undefined);
    if (s?.["size-slider"] !== undefined && (sz.slider !== undefined || sz.dial_slider !== undefined)) {
      this.set("sizes.slider", undefined);
      this.set("sizes.dial_slider", undefined);
    }
  }

  /** Posuvníky karty s vlastní galerií stylu: jen když má karta dva posuvníky (jinak jeden společný styl). */
  private sliderTargets() {
    const c = this.cfg;
    // Minimalistická podoba má jediný druh posuvníku: společný styl (dřívější vlastní styl posuvníku jde dál upravit).
    const only = this.minimalControl() === "dial" ? "dial_slider" : "slider";
    if (this.minimalRow() && !c.slider_tokens?.[only]) return undefined;
    const two = (c.layout === "compact" || c.dial_type === "slider") && c.elements?.dial !== false && c.elements?.slider !== false && !!c.dial_entity && !!c.slider_entity;
    if (!two && !this.minimalRow()) return undefined;
    const name = (id?: string) => (id ? entityName(this.hass?.states?.[id], id) : "");
    const target = (which: "slider" | "dial_slider", title: string) => ({
      key: which,
      title,
      tokens: c.slider_tokens?.[which],
      setTokens: (t: Record<string, string> | undefined) => {
        this.set(`slider_tokens.${which}`, t);
        if (t?.["size-slider"] !== undefined && c.sizes?.[which] !== undefined) this.set(`sizes.${which}`, undefined);
      },
    });
    if (this.minimalRow()) return [target(only, this.t("editor.el_slider"))];
    return [
      target("dial_slider", `${this.t("looks.own_style_dial_slider")}: ${c.dial_name ?? name(c.dial_entity)}`),
      target("slider", `${this.t("looks.own_style_slider")}: ${c.slider_name ?? name(c.slider_entity)}`),
    ];
  }

  private kindField(part: "dial" | "slider"): TemplateResult | typeof nothing {
    const c = this.cfg;
    const kinds = kindsFor(this.hass, part === "dial" ? c.dial_entity : c.slider_entity);
    if (kinds.length < 2) return nothing;
    const raw = (part === "dial" ? c.dial_attribute : (this.config as ModeCardConfig | undefined)?.slider_attribute) ?? kinds[0];
    const value = raw as string;
    // Posuvník světla s teplotou i barvou: i obojí, nad posuvníkem Bílá | Barva (23. 11. 2026).
    const both = part === "slider" && kinds.includes("color_temp") && kinds.includes("hue");
    return segmentedField<string>({
      label: this.t("editor.value_kind"),
      value,
      options: [...kinds.map((k) => ({ value: k as string, label: this.t(`value.${k}`) })), ...(both ? [{ value: "white_color", label: this.t("editor.value_white_color") }] : [])],
      onChange: (k) => this.set(`${part}_attribute`, k === kinds[0] ? undefined : k),
    });
  }

  /** Předvolby jako seznam (výchozí tři se převedou na seznam při první úpravě). */
  private presetItems(): ActionItem[] {
    const c = this.cfg;
    if (Array.isArray(c.presets)) return c.presets as ActionItem[];
    // Bez posuvníku nejsou výchozí předvolby (Pomalu / Středně / Rychle patří k posuvníku).
    if (!c.slider_entity) {
      const def = this.defaultPresetItems();
      return def.length ? def : (this.cardPresets() ?? []);
    }
    const own = this.sliderPresetItems() ?? this.cardPresets();
    if (own) return own;
    const n = readNum(this.hass, c.slider_entity, c.slider_attribute) ?? { min: 0, max: 100, step: 1 };
    return presetList(undefined, n, (k) => this.t(`mode.preset_${k}`));
  }

  private presetProbe?: { config: unknown; states: unknown; items?: ActionItem[] };

  /** Předvolby, které karta bez vlastního seznamu sama ukazuje (koment O202: režimy střídače, zóny závlahy…). */
  private cardPresets(): ActionItem[] | undefined {
    const states = this.hass?.states;
    if (!this.presetProbe || this.presetProbe.config !== this.config || this.presetProbe.states !== states) {
      const el = this.probeCard() as { editorPresets?(): ActionItem[] } | undefined;
      let items: ActionItem[] | undefined;
      try {
        items = el?.editorPresets?.();
      } catch {
        items = undefined;
      }
      this.presetProbe = { config: this.config, states, items };
    }
    return this.presetProbe?.items;
  }

  /** Skrytí předvoleb nechá jejich seznam uložený (koment O225; starší presets: false se při zapnutí zruší). */
  private showPresets(on: boolean): void {
    if (on && this.cfg.presets === false) this.set("presets", undefined);
    this.set("elements.presets", on ? undefined : false);
  }

  private setPresets(items: ActionItem[]): void {
    this.set("presets", items);
  }

  /** Řádek seznamu předvoleb: ikona, hodnota nebo stav, název a entita. */
  /** Další části karty, které jsou zapnuté (karta Světlo: efekty, světla skupiny). */
  protected extraParts(): CardSection[] {
    return [...(this.valueItems().length && this.cfg.elements?.values !== false ? (["values"] as CardSection[]) : []), ...(this.miniGraphEntity() && this.cfg.mini_graph?.show === true ? (["graph"] as CardSection[]) : [])];
  }

  /** Entita mini grafu (Režim: ovladač; Přepínač: příkon); jinde žádná. */
  protected miniGraphEntity(): string | undefined {
    const c = this.cfg;
    return c.type === "custom:vi-mode-card" ? (c.dial_entity ?? c.slider_entity) : undefined;
  }

  /** Rozložení → Prvky karty: mini graf a jeho období (návrh 30 bod 6, návrh 32 bod 8). */
  protected miniGraphField(label = this.t("mode.el_graph")): TemplateResult | typeof nothing {
    const c = this.cfg;
    if (!this.miniGraphEntity()) return nothing;
    const on = c.mini_graph?.show === true;
    return html`${switchField({ label, checked: on, hint: this.t("mode.el_graph_hint"), onChange: (v) => this.set("mini_graph.show", v || undefined) })}
      ${on
        ? graphHoursField({ t: (k, v) => this.t(k, v), value: c.mini_graph?.hours, hours: [1, 6, 24], onChange: (h) => this.set("mini_graph.hours", h) })
        : nothing}`;
  }

  /** Světlo pro předvolby typu „Světlo“ (jen karta Světlo). */
  protected presetLight(): string | undefined {
    return undefined;
  }

  private listItem(p: ActionItem): ActionListItem {
    const c = this.cfg;
    const kind = itemKind(p, c.slider_entity, c.dial_entity);
    const r = resolveItem(p, this.hass, kind === "slider" ? c.slider_entity : kind === "dial" || kind === "light" ? c.dial_entity : undefined);
    const st = r.entity ? this.hass?.states?.[r.entity] : undefined;
    return {
      name: r.name || this.t("editor.preset_new"),
      icon: r.display === "icon" ? r.icon : r.leadIcon,
      text: r.text ?? (r.display === "state" ? stateText(st, this.hass, r.decimals) : r.value !== undefined ? String(r.value) : ""),
      sub:
        kind === "light"
          ? this.t("light.item_kind")
          : kind === "slider" || kind === "dial"
          ? this.t(kind === "slider" ? "editor.item_kind_slider" : "editor.item_kind_dial")
          : p.entity
            ? `${this.t(kind === "state" ? "editor.item_kind_state" : `action.${r.action}`)} · ${entityName(st, p.entity)}`
            : this.t("editor.item_no_entity"),
    };
  }

  /** Šířka karty (Rozložení): Automaticky a pět možností – v sekcích HA i ve skupinách Vi (22. 11. 2026). */
  /** Nejmenší šířka, kterou karta v této podobě unese. */
  protected minWidth(): CardWidth {
    return minCardWidth(this.config as ModeCardConfig | undefined);
  }

  protected widthField(): TemplateResult {
    const w = (this.config as { width?: string } | undefined)?.width;
    const allowed = widthsFrom(this.minWidth());
    // Šířka pod minimem (např. po přepnutí podoby) se ukáže jako nejmenší povolená, tak jak ji karta kreslí.
    const shown = w && (CARD_WIDTHS as string[]).includes(w) ? (allowed.includes(w as CardWidth) ? w : allowed[0]) : "auto";
    return segmentedField<"auto" | CardWidth>({
      ess: true, label: this.t("width.title"),
      value: shown as "auto" | CardWidth,
      options: [
        { value: "auto", label: this.t("width.auto") },
        ...allowed.map((v) => ({ value: v, label: this.t(`width.${v}`) })),
      ],
      onChange: (v) => this.set("width", v === "auto" ? undefined : v),
    });
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.cfg;
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: this.t("editor.mode_entity"), value: c.entity, domains: SWITCH_DOMAINS, onChange: (v) => this.set("entity", v) })}
          ${entityField({ hass: this.hass, label: this.t("editor.mode_dial_entity"), value: c.dial_entity, domains: VALUE_DOMAINS, onChange: (v) => this.setValueEntity("dial", v) })}
          ${this.kindField("dial")}
          ${c.type === "custom:vi-mode-card" && c.dial_entity ? switchField({ label: this.t("editor.invert_dial"), checked: c.invert_dial === true, hint: this.t("editor.invert_hint"), onChange: (v) => this.set("invert_dial", v || undefined) }) : nothing}
          ${entityField({ hass: this.hass, label: this.t("editor.mode_slider_entity"), value: c.slider_entity, domains: VALUE_DOMAINS, onChange: (v) => this.setValueEntity("slider", v) })}
          ${this.kindField("slider")}
          ${c.type === "custom:vi-mode-card" && c.slider_entity ? switchField({ label: this.t("editor.invert_slider"), checked: c.invert_slider === true, hint: this.t("editor.invert_hint"), onChange: (v) => this.set("invert_slider", v || undefined) }) : nothing}
        `;
      case "content": {
        if (this.minimalRow()) return this.minimalContent();
        // Každý text: přepínač zobrazit / skrýt a pod ním vlastní text (23. 11. 2026).
        const st = this.hass?.states?.[c.entity ?? ""];
        const shown = (k: keyof NonNullable<ModeCardConfig["texts"]>) => c.texts?.[k] !== false;
        const toggle = (k: keyof NonNullable<ModeCardConfig["texts"]>, label: string, field?: TemplateResult) => html`<div class="text-item">
          ${switchField({ label, checked: shown(k), onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) })}
          ${shown(k) && field ? field : nothing}
        </div>`;
        const hasDial = !!c.dial_entity && c.elements?.dial !== false;
        const hasSlider = !!c.slider_entity && c.elements?.slider !== false;
        return html`
          ${toggle("name", this.t("editor.text_name"), textField({ ess: true, label: this.t("editor.text_custom"), value: c.name, placeholder: entityName(st, c.entity ?? ""), onChange: (v) => this.set("name", v) }))}
          ${toggle("state", this.t("editor.text_state"), html`${this.stateFieldExtra()}${textField({ label: this.t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: this.t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) })}`)}
          ${toggle("subtitle", this.t("editor.text_subtitle"), textField({ label: this.t("editor.text_custom"), value: c.subtitle, placeholder: entityArea(this.hass, c.entity ?? ""), onChange: (v) => this.set("subtitle", v) }))}
          ${hasDial
            ? toggle("dial_name", this.t("editor.text_dial_name"), textField({ label: this.t("editor.text_custom"), value: c.dial_name, placeholder: entityName(this.hass?.states?.[c.dial_entity ?? ""], c.dial_entity ?? ""), onChange: (v) => this.set("dial_name", v) }))
            : nothing}
          ${hasSlider
            ? html`${toggle("slider_name", this.t("editor.text_slider_name"), textField({ label: this.t("editor.text_custom"), value: c.slider_name, placeholder: entityName(this.hass?.states?.[c.slider_entity ?? ""], c.slider_entity ?? ""), onChange: (v) => this.set("slider_name", v) }))}
                ${toggle("slider_value", this.t("editor.text_slider_value"))}
                ${toggle("slider_preset", this.t("editor.text_slider_preset"))}`
            : nothing}
        `;
      }
      case "behavior": {
        // Potvrzení hlavního vypínače: sdílené pole (stejné jako u předvoleb), texty předvyplněné.
        const name = c.name || entityName(this.hass?.states?.[c.entity ?? ""], c.entity ?? "");
        return html`${confirmField({
          t: (k, v) => this.t(k, v),
          id: `card|${c.entity ?? c.name ?? ""}`,
          value: c.confirm,
          keys: ["turn_on", "turn_off"],
          defaults: this.confirmDefaults(),
          hint: this.t("editor.confirm_vars"),
          label: this.confirmLabel(),
          preview: (text) => confirmText({ turn_on: text }, "turn_on", { turn_on: text, turn_off: text }, { name, state: "" }) ?? text,
          onChange: (v) => this.set("confirm", v),
        })}
        ${this.hasConfirmHours() ? confirmHoursField({ t: (k, v) => this.t(k, v), value: c.confirm_hours, onChange: (v) => this.set("confirm_hours", v) }) : nothing}
        ${this.hasModeUndo() && !this.minimalRow() ? this.undoField() : nothing}
        ${this.cfg.type === "custom:vi-mode-card" && !this.minimalRow() && this.presetItems().some((p) => /^(scene|script|automation|button|input_button)\./.test(p.entity ?? ""))
          ? switchField({ label: this.t("mode.preset_feedback"), checked: this.cfg.preset_feedback === true, hint: this.t("mode.preset_feedback_hint"), onChange: (v) => this.set("preset_feedback", v || undefined) })
          : nothing}
        ${this.renderGestures()}`;
      }
      case "dial":
        return this.renderDialSection();
      case "values": {
        const show = c.presets !== false && c.elements?.presets !== false;
        const items = this.presetItems();
        if (this.hasBlocks() && !this.minimalRow()) return this.blocksBlock();
        return html`
          ${switchField({ label: this.t("editor.presets_show"), checked: show, onChange: (v) => this.showPresets(v) })}
          ${show
            ? html`
                ${this.presetList(items, (l) => this.setPresets(l), this.openPreset, (i) => (this.openPreset = i), true)}
                <span class="hint">${this.t("editor.presets_list_hint")}</span>
                ${this.hasPresetsWidth() && !this.minimalRow() ? this.presetsWidthField() : nothing}
                ${!this.minimalRow() && !this.hasPresetsWidth() && this.hasPresetsLayout()
                  ? segmentedField<"rows" | "inline">({ label: this.t("editor.buttons_width"), value: (c.presets_layout ?? this.presetsLayoutDefault()) === "inline" ? "inline" : "rows", options: [{ value: "rows", label: this.t("editor.presets_layout_rows") }, { value: "inline", label: this.t("editor.buttons_width_inline") }], onChange: (v) => this.set("presets_layout", v === this.presetsLayoutDefault() ? undefined : v) })
                  : nothing}
              `
            : nothing}
          ${this.minimalRow() ? nothing : html`${this.valuesBlock()}${this.valuesTail()}`}
        `;
      }
      case "appearance": {
        // Volby karty patří k části, které se týkají (23. 11. 2026): tloušťky a popisky minima
        // a maxima do Posuvníků („Upravit tvar a barvy“), záře kolem karty do Efektů.
        const row = this.minimalRow();
        const dialSlider = row || c.layout === "compact" || c.dial_type === "slider";
        // Tloušťky jsou jen jednou, jako pole „Tloušťka posuvníku“ / „Tloušťka oblouku“ v Upravit tvar
        // a barvy (24. 11. 2026). Starší sizes: se dál čtou; změna tokenu je smaže.
        const dialFields = html`
          ${textField({ label: this.t("editor.mode_min_label"), value: c.dial_min_label, placeholder: this.t("mode.min"), onChange: (v) => this.set("dial_min_label", v) })}
          ${textField({ label: this.t("editor.mode_max_label"), value: c.dial_max_label, placeholder: this.t("mode.max"), onChange: (v) => this.set("dial_max_label", v) })}
        `;
        const style = c.style as Record<string, string> | undefined;
        const controlsCustom = groupHasCustom(style, "controls") || this.editingGroups.has("controls") || (!!c.slider_tokens && Object.keys(c.slider_tokens).length > 0);
        const hasDial = !!c.dial_entity && c.elements?.dial !== false;
        const groups = row && !this.minimalSwitch() ? this.appearanceGroups()?.filter((g) => g !== "switches") : this.appearanceGroups();
        const iconsCustom = groupHasCustom(style, "icons") || this.editingGroups.has("icons");
        return html`
          ${renderAppearance({
            style,
            editing: this.editingGroups,
            t: (k, v) => this.t(k, v),
            setStyle: (s) => this.setStyleDropSizes(s),
            setEditing: (g) => (this.editingGroups = g),
            // Styl jednotlivého posuvníku: při dvou posuvnících má každý svou galerii;
            // „Posuvníky: převzít výchozí“ vrátí i je.
            groupCustom: { controls: !!c.slider_tokens && Object.keys(c.slider_tokens).length > 0, font: this.hasFonts() },
            onInherit: { controls: () => this.set("slider_tokens", undefined), font: () => this.clearFonts() },
            extra: {
              colors: row || this.highlightField() === nothing ? undefined : (this.highlightField() as TemplateResult),
              shape: this.shapeExtra(),
              switches: this.switchScaleField(),
              // Ikona a obrázek karty patří do Vzhled → Ikony (22. 11. 2026); s vlastním vzhledem
              // jsou v podmenu Hlavní ikona.
              // Velikost ikony pro podobu karty vždy, i s převzatým vzhledem (koment O59, 21. 12. 2026).
              icons: !this.hasMainIcon() ? undefined : html`${iconsCustom ? nothing : this.iconFields()}${this.iconSizeField()}`,
              // Kruhový / klasický posuvník i tady (bod 29); při převzatém vzhledu jsou volby karty tady.
              controls: html`${hasDial && !row && c.layout !== "compact" ? this.dialTypeField() : nothing}
                ${controlsCustom || !hasDial || dialSlider ? nothing : html`<div class="group">${dialFields}</div>`}
                ${row ? nothing : this.controlsExtra()}`,
            },
            // Písmo po jednotlivých textech (23. 11. 2026); „Písmo: převzít výchozí“ smaže i je.
            groupBody: {
              font: this.fontBody(),
              icons: !this.hasMainIcon()
                ? html`<div class="group">${renderIconSettings({ style, inherited: inheritedValue, t: (k, v) => this.t(k, v), setStyle: (s) => this.set("style", s), only: "plain" })}
                    <span class="hint">${this.t("editor.icons_no_main_hint")}</span></div>`
                : html`<details class="subsec" open>
                <summary><span>${this.t("editor.icons_main")}</span></summary>
                ${renderIconSettings({ style, inherited: inheritedValue, t: (k, v) => this.t(k, v), setStyle: (s) => this.set("style", s), only: "style" })}
                ${this.iconFields()}
                <div class="group">${renderIconSettings({ style, inherited: inheritedValue, t: (k, v) => this.t(k, v), setStyle: (s) => this.set("style", s), only: "rest", noSizes: true })}</div>
              </details>`,
            },
            extraAfter: { icons: row ? html`` : html`${this.presetIcons() ?? nothing}${this.valueIcons()}${this.extraIcons()}`, effects: html`${this.effectsExtra()}<details class="subsec">
              <summary><span>${this.t("editor.aura_title")}</span></summary>
              ${renderAura({
                hass: this.hass,
                entity: c.entity,
                aura: c.aura as AuraConfig | undefined,
                style,
                t: (k, v) => this.t(k, v),
                setAura: (a) => this.set("aura", a),
                setStyle: (s) => this.set("style", s),
              })}
            </details>
            ${this.stateAnimations()}` },
            // Kruhový ovladač a knoflík ve středu jen u kruhového posuvníku (bod 30).
            controlParts: dialSlider || !hasDial ? ["slider"] : c.slider_entity ? ["slider", "dial", "disc"] : ["dial", "disc"],
            partExtra: { dial: dialFields },
            sliderTargets: this.sliderTargets(),
            dialTargets: row ? undefined : this.dialTargets(),
            // Úroveň Základní (návrh 13, bod 11): paleta, barvy a ikony; ostatní skupiny jen s vlastním nastavením.
            groups: this.editorLevel() === "advanced" ? groups : (groups ?? []).filter((g) => g === "colors" || g === "icons" || groupHasCustom(style, g)),
            hide: this.hiddenTokens(),
          })}
          ${this.appearanceTail()}
        `;
      }
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        if (this.minimalRow()) return undefined;
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${switchField({ label: this.t("editor.el_power"), checked: el("power_button") !== false, onChange: (v) => this.set("elements.power_button", v ? undefined : false) })}
          ${switchField({ label: this.t("editor.el_more"), checked: el("more_button") === true, hint: this.t("editor.el_more_hint"), onChange: (v) => this.set("elements.more_button", v ? true : undefined) })}
          ${switchField({ label: this.t("editor.el_dial"), checked: el("dial") !== false, onChange: (v) => this.set("elements.dial", v ? undefined : false) })}
          ${switchField({ label: this.t("mode.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => (this.set("elements.presets", v ? undefined : false), v && c.presets === false ? this.set("presets", undefined) : undefined) })}
          ${this.valueItems().length ? switchField({ label: this.t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
          ${switchField({ label: this.t("editor.el_slider"), checked: el("slider") !== false, onChange: (v) => this.set("elements.slider", v ? undefined : false) })}
          ${el("slider") !== false
            ? switchField({ label: this.t("editor.el_slider_vertical"), checked: c.vertical?.slider === true, onChange: (v) => this.set("vertical.slider", v ? true : undefined) })
            : nothing}
          ${c.layout === "compact" || c.dial_type === "slider"
            ? switchField({ label: this.t("editor.el_dial_slider_vertical"), checked: c.vertical?.dial_slider === true, onChange: (v) => this.set("vertical.dial_slider", v ? true : undefined) })
            : nothing}
          ${this.miniGraphField()}
          ${this.layoutExtra()}
          ${this.renderOrder()}
        `;
      }
      case "layout": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "compact" | "minimal">({
            ess: true, label: this.t("editor.layout"),
            value: c.layout === "compact" || c.layout === "minimal" ? c.layout : "normal",
            options: [
              { value: "normal", label: this.t("editor.layout_normal") },
              { value: "compact", label: this.t("editor.layout_compact") },
              { value: "minimal", label: this.t("editor.layout_minimal") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          ${c.layout === "minimal" ? this.renderMinimalOptions() : nothing}
          ${this.minimalRow()
            ? html`${this.minimalSwitch() || el("power_button") === false ? this.minimalSwitchField() : nothing}
                <button type="button" class="secondary" @click=${() => this.resetLayout()}>${this.t("editor.layout_reset")}</button>`
            : html`          ${c.layout !== "compact" && el("dial") !== false ? this.dialTypeField() : nothing}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${this.t("editor.layout_reset")}</button>`}
        `;
      }
      case "advanced":
        return this.renderAdvanced(["entity", "dial_entity", "slider_entity"]);
    }
  }
}
