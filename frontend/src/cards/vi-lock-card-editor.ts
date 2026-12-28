// Editor karty Zámek, brána a garáž (2. 12. 2026): postavený na editoru karty Rolety. U vrat a bran (cover) je
// stejný jako u Rolet. U zámku: Entity (zámek, čidlo dveří, seznam zámků – Blok 2), Chování (potvrzení odemknutí
// a zamknutí, ťuknutí a podržení), Předvolby a hodnoty (jen Další hodnoty), Rozložení (podoba, tlačítka,
// Otevřít, seznam, Zamknout vše) a animace tlačítek podle stavu.
import { html, nothing, type TemplateResult } from "lit";
import type { StatusKind } from "../parts/status-chips";
import { ViCoverCardEditor } from "./vi-cover-card-editor";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { LOCK_DOMAINS, lockCanOpen, lockMembers, type LockCardConfig, type LockCmd, type LockMember } from "./vi-lock-card";
import { gatePresets } from "./vi-lock-card";
import type { CardSection } from "./vi-mode-card";
import type { SectionId } from "../editor/editor-base";
import type { ActionItem } from "../core/entity-actions";
import { renderAnimRules } from "../editor/anim-rules-editor";
import { listRow, moveItem, switchBlock } from "../editor/row-drag";
import { LOCK_BUTTONS } from "../parts/lock-control";
import { entityField, segmentedField, switchField, textField } from "../editor/fields";
import { batteryLowField, deviceBatteryBlock, pictureSizeField } from "../editor/device-blocks";

export class ViLockCardEditor extends ViCoverCardEditor {
  protected ownPresetsBlock(): boolean {
    return false;
  }

  private get lc(): LockCardConfig {
    return (this.config ?? {}) as LockCardConfig;
  }

  private isLock(): boolean {
    return (this.lc.entity ?? "").startsWith("lock.") || (!this.lc.entity && Array.isArray(this.lc.locks) && this.lc.locks.length > 0);
  }

  protected entityDomains(): string[] {
    return LOCK_DOMAINS;
  }

  protected entityLabelKey(): string {
    return "lock.ed_entity";
  }

  /** Zámek: porucha (zaseknuto je automaticky), baterie a vlastní; vrata jako Rolety. */
  protected hasSunValues(): boolean {
    return false;
  }

  protected statusKinds(): StatusKind[] {
    return this.isLock() ? ["fault", "custom"] : super.statusKinds();
  }

  protected confirmDefaults() {
    if (!this.isLock()) return { turn_on: this.t("cover.confirm_open"), turn_off: this.t("cover.confirm_close"), change: this.t("confirm.change") };
    return { turn_on: this.t("lock.confirm_unlock"), turn_off: this.t("lock.confirm_lock"), change: this.t("confirm.change") };
  }

  protected confirmLabel(): string {
    return this.t(this.isLock() ? "lock.ed_confirm" : "lock.ed_confirm_cover");
  }

  /** Vrata s polohou: předvolby Otevřeno / Pro pěší (brána) nebo Větrání / Zavřeno. */
  protected sliderPresetItems(): ActionItem[] {
    const inv = this.lc.invert === true;
    const dc = this.lc.entity ? (this.hass?.states?.[this.lc.entity]?.attributes?.device_class as string | undefined) : undefined;
    return gatePresets(dc).map((p) => ({ type: "slider", name: this.t(p.key === "walk" || p.key === "vent" ? `lock.preset_${p.key}` : `cover.preset_${p.key}`), value: inv ? 100 - p.value : p.value }) as ActionItem);
  }

  protected extraParts(): CardSection[] {
    if (!this.isLock()) return super.extraParts();
    const c = this.lc;
    const hasList = Array.isArray(c.locks) && c.locks.length > (c.entity ? 0 : 1);
    return [...(c.elements?.buttons !== false ? (["modes"] as CardSection[]) : []), ...(hasList && c.elements?.locks !== false ? (["covers"] as CardSection[]) : []), ...(this.valueItems().length ? (["values"] as CardSection[]) : [])];
  }

  protected orderName(p: CardSection): string | undefined {
    if (!this.isLock()) return super.orderName(p);
    return p === "modes" ? this.t("lock.buttons") : p === "covers" ? this.t("lock.ed_locks") : super.orderName(p);
  }

  /** Animace tlačítek Zamknout / Odemknout / Otevřít podle stavu. */
  protected extraAnimations(): TemplateResult | typeof nothing {
    if (!this.isLock()) return super.extraAnimations();
    const c = this.lc;
    if (c.elements?.buttons === false) return nothing;
    const canOpen = lockCanOpen(this.hass?.states?.[c.entity ?? ""]?.attributes as Record<string, unknown> | undefined);
    const cmds: LockCmd[] = [...LOCK_BUTTONS, ...(canOpen ? (["open"] as LockCmd[]) : [])];
    const count = (r: unknown) => (Array.isArray(r) && r.length ? html`<span class="badge custom">${r.length}</span>` : nothing);
    return html`<p class="group-title">${this.t("lock.buttons")}</p>
      ${cmds.map(
        (k) => html`<details class="subsec">
          <summary><span>${this.t(`lock.${k}`)}</span>${count(c.lock_rules?.[k])}</summary>
          ${renderAnimRules({
            hass: this.hass,
            t: (key, v) => this.t(key, v),
            rules: c.lock_rules?.[k],
            key: `lock-${k}`,
            entityHint: lockMembers(c).length ? `${this.t("looks.rules_card_entity")} ${this.t("lock.ed_rules_hint")}` : this.t("looks.rules_card_entity"),
            fallbackEntity: c.entity,
            onChange: (r) => this.set(`lock_rules.${k}`, r),
          })}
        </details>`,
      )}`;
  }

  private openLockRow = -1;

  private setLocks(list: LockMember[] | undefined): void {
    this.set(
      "locks",
      list?.map((x) => (x.name ? { entity: x.entity, name: x.name } : x.entity)),
    );
  }

  /** Seznam zámků (Blok 2): řádky ⠿, u každého zámek a vlastní název. */
  private locksBlock(): TemplateResult {
    const c = this.lc;
    const t = (k: string) => this.t(k);
    const raw: LockMember[] = Array.isArray(c.locks) ? c.locks.map((x) => (typeof x === "string" ? { entity: x } : ({ entity: "", ...(x as object) } as LockMember))) : [];
    const put = (i: number, patch: Partial<LockMember>) => this.setLocks(raw.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    const fname = (id: string) => (this.hass?.states?.[id]?.attributes?.friendly_name as string | undefined) ?? id;
    return html`<p class="group-title">${t("lock.ed_locks")}</p>
      <span class="hint">${t("lock.ed_locks_hint")}</span>
      ${raw.map((x, i) =>
        listRow({
          drag: { label: t("editor.item_move"), index: i, count: raw.length, move: (from, to) => this.setLocks(moveItem(raw, from, to)) },
          name: `${t("lock.ed_lock_item")} ${i + 1}`,
          sub: x.name || (x.entity ? fname(x.entity) : ""),
          open: this.openLockRow === i,
          onToggle: (o) => {
            this.openLockRow = o ? i : this.openLockRow === i ? -1 : this.openLockRow;
          },
          remove: { label: t("lock.ed_lock_remove"), onRemove: () => this.setLocks(raw.filter((_, j) => j !== i).length ? raw.filter((_, j) => j !== i) : undefined) },
          body: html`${entityField({ hass: this.hass, label: t("lock.ed_lock_entity"), value: x.entity, domains: ["lock"], onChange: (v) => put(i, { entity: v }) })}
          ${textField({ label: this.t("editor.text_custom"), value: x.name, placeholder: x.entity ? fname(x.entity) : "", onChange: (v) => put(i, { name: v || undefined }) })}`,
        }),
      )}
      <button
        type="button"
        class="add"
        @click=${() => {
          this.openLockRow = raw.length;
          this.setLocks([...raw, { entity: "" }]);
        }}
      >
        + ${t("lock.ed_lock_add")}
      </button>`;
  }

  /** Kdy karta svítí (koment O360): otevřeno / odemčeno, nebo zavřeno / zamčeno. */
  protected effectsExtra(): TemplateResult {
    const lock = this.isLock();
    return html`${segmentedField<"on" | "off">({
        label: this.t("lock.ed_glow"),
        value: this.lc.glow_when === "off" ? "off" : "on",
        options: [
          { value: "on", label: this.t(lock ? "lock.ed_glow_unlocked" : "lock.ed_glow_open") },
          { value: "off", label: this.t(lock ? "lock.ed_glow_locked" : "lock.ed_glow_closed") },
        ],
        onChange: (v) => this.set("glow_when", v === "off" ? "off" : undefined),
      })}
      <span class="hint">${this.t("lock.ed_glow_hint")}</span>`;
  }

  private doorField(): TemplateResult {
    const t = (k: string) => this.t(k);
    return html`${entityField({ hass: this.hass, label: t("lock.ed_door"), value: this.lc.door_entity, domains: ["binary_sensor", "sensor", "input_boolean"], onChange: (v) => this.set("door_entity", v || undefined) })}
      <span class="hint">${t("lock.ed_door_hint")}</span>`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.lc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    if (!this.isLock()) {
      // Vrata a brány: jako Rolety, navíc čidlo (třeba kontakt vrat, když motor stav nehlásí).
      if (id === "entity") return html`${super.renderSection(id) ?? nothing}
        ${entityField({ hass: this.hass, label: t("lock.ed_state_entity"), value: c.state_entity, domains: ["input_select", "select", "sensor", "binary_sensor", "input_boolean", "cover"], onChange: (v) => this.set("state_entity", v || undefined) })}
        <span class="hint">${t("lock.ed_state_entity_hint")}</span>
        ${switchField({ label: t("lock.ed_single_button"), checked: c.single_button === true, hint: t("lock.ed_single_button_hint"), onChange: (v) => this.set("single_button", v || undefined) })}
        ${this.doorField()}`;
      return super.renderSection(id);
    }
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const canOpen = lockCanOpen(st?.attributes as Record<string, unknown> | undefined);
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("lock.ed_entity"), value: c.entity, domains: LOCK_DOMAINS, onChange: (v) => this.set("entity", v || undefined) })}
          ${st
            ? html`<span class="hint">${t("lock.ed_features", {
                list: [t("lock.unlock"), t("lock.lock"), canOpen ? t("lock.open") : "", typeof st.attributes?.code_format === "string" ? t("lock.code") : ""].filter(Boolean).join(", "),
              })}</span>`
            : html`<span class="hint">${t("lock.ed_entity_optional")}</span>`}
          ${this.doorField()} ${this.locksBlock()}
          ${entityField({ hass: this.hass, label: t("lock.ed_camera"), value: c.camera_entity, domains: ["camera"], onChange: (v) => this.set("camera_entity", v || undefined) })}
          <span class="hint">${t("lock.ed_camera_hint")}</span>
          ${switchBlock({
            label: t("lock.ed_by"),
            checked: c.texts?.by !== false,
            onChange: (v) => this.set("texts.by", v ? undefined : false),
            body: () => html`<span class="hint">${t("lock.ed_by_hint")}</span>
              ${entityField({ hass: this.hass, label: t("lock.ed_by_entity"), value: c.by_entity, domains: ["sensor", "event", "input_text"], onChange: (v) => this.set("by_entity", v || undefined) })}`,
          })}
          ${deviceBatteryBlock(t, this.hass, c.entity, c, (p, v) => this.set(p, v))}
        `;
      case "behavior":
        return html`${c.device_chips !== false ? batteryLowField(t, c, (p, v) => this.set(p, v)) : nothing}${(ViModeCardEditor.prototype as unknown as { renderSection(i: SectionId): TemplateResult | undefined }).renderSection.call(this, id) ?? nothing}`;
      case "values":
        return this.blocksBlock();
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        const small = c.layout === "compact" || c.layout === "minimal";
        const hasList = Array.isArray(c.locks) && c.locks.length > 0;
        return html`
          ${switchField({ label: t("lock.buttons"), checked: el("buttons") !== false, onChange: (v) => this.set("elements.buttons", v ? undefined : false) })}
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
          ${el("buttons") !== false && canOpen && c.layout !== "minimal"
            ? switchField({ label: t("lock.ed_open_button"), checked: el("open_button") !== false, hint: t("lock.ed_open_button_hint"), onChange: (v) => this.set("elements.open_button", v ? undefined : false) })
            : nothing}
          ${!small && hasList ? switchField({ label: t("lock.ed_locks"), checked: el("locks") !== false, onChange: (v) => this.set("elements.locks", v ? undefined : false) }) : nothing}
          ${!small && this.valueItems().length ? switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
          ${!small && this.valueItems().length && el("values") !== false ? this.valuesLayoutFields() : nothing}
          ${switchField({ label: t("editor.el_more"), checked: el("more_button") === true, hint: t("editor.el_more_hint"), onChange: (v) => this.set("elements.more_button", v ? true : undefined) })}
          ${small ? nothing : this.renderOrder()}
        `;
      }
      case "layout": {
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "picture" | "compact" | "minimal">({
            ess: true, label: t("editor.layout"),
            value: c.layout === "compact" || c.layout === "minimal" || c.layout === "picture" ? c.layout : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "picture", label: t("editor.layout_picture") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          <span class="hint">${t("lock.layout_hint")}</span>
          ${c.layout === "picture" ? switchField({ label: t("editor.picture_name"), checked: (c.texts as { name?: unknown } | undefined)?.name === true, hint: t("editor.picture_hint"), onChange: (v) => this.set("texts.name", v ? true : undefined) }) : nothing}
          ${c.layout === "picture" ? pictureSizeField({ t, value: (c as { picture_size?: unknown }).picture_size, onChange: (v) => this.set("picture_size", v) }) : nothing}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      default:
        return super.renderSection(id);
    }
  }
}
