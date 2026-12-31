// Editor karty Robot (7. 12. 2026): postavený na editoru Rolet stejně jako editor Zabezpečení. Entity (robot,
// baterie, chyba, mapa, spotřební díly – Blok 2), Obsah (baterie a kdy naposledy ve stavu), Chování (potvrzení,
// ťuknutí a podržení), Předvolby a hodnoty (tlačítka – Blok 2 s ⠿, místnosti – Blok 2, Další hodnoty),
// Rozložení (podoba, tlačítka, sací výkon, seznam dílů) a animace tlačítek podle stavu.
import { consumableMax } from "../parts/device-info";
import { ROBOT_PLAN_EXTRA } from "./vi-robot-card";
import { itemList } from "../editor/item-list";
import { EmbeddedPictureEditor } from "../editor/picture-embed";
import { PICTURE_SAMPLE } from "./vi-picture-card";
import { pictureSizeField } from "../editor/device-blocks";
import { html, nothing, type TemplateResult } from "lit";
import type { StatusKind } from "../parts/status-chips";
import { ViCoverCardEditor } from "./vi-cover-card-editor";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { ROBOT_TABS, type RobotTab,
  ROBOT_CMDS,
  ROBOT_DOMAINS,
  consumableKey,
  isPicture,
  loadRobotRooms,
  robotCleansAreas,
  robotCommands,
  robotConsumables,
  robotInfo,
  robotMap,
  robotMapShow,
  robotSelects,
  robotStation,
  robotSupports,
  type RobotCardConfig,
  type RobotCmd,
  type RobotInfo,
  type RobotProgram,
  type RobotRoom,
} from "./vi-robot-card";
import type { CardSection } from "./vi-mode-card";
import type { SectionId } from "../editor/editor-base";
import { renderAnimRules } from "../editor/anim-rules-editor";
import { listRow, moveItem } from "../editor/row-drag";
import { entityField, iconField, numberField, segmentedField, selectField, switchField, textField } from "../editor/fields";
import { actionField } from "../editor/action-field";
import { entityListBlock } from "../editor/entity-list";

const isMowerId = (id: string | undefined): boolean => (id ?? "").startsWith("lawn_mower.");

export class ViRobotCardEditor extends ViCoverCardEditor {
  protected ownPresetsBlock(): boolean {
    return false;
  }

  private get rc(): RobotCardConfig {
    return (this.config ?? {}) as RobotCardConfig;
  }

  private attrs(): Record<string, unknown> | undefined {
    const id = this.rc.entity;
    return id ? (this.hass?.states?.[id]?.attributes as Record<string, unknown> | undefined) : undefined;
  }

  protected entityDomains(): string[] {
    return ROBOT_DOMAINS;
  }

  protected entityLabelKey(): string {
    return "robot.ed_entity";
  }

  /** Chyba, baterie a díly jsou automaticky; navíc porucha a vlastní. */
  protected statusKinds(): StatusKind[] {
    return ["fault", "custom"];
  }

  protected confirmDefaults() {
    return { turn_on: this.t("robot.confirm_start"), turn_off: this.t("robot.confirm_stop"), change: this.t("confirm.change") };
  }

  protected confirmLabel(): string {
    return this.t("robot.ed_confirm");
  }

  protected extraParts(): CardSection[] {
    const c = this.rc;
    return [
      ...(robotMap(this.hass, c) && robotMapShow(c) === "card" ? (["map"] as CardSection[]) : []),
      ...(robotInfo(this.hass, c).progress && c.elements?.progress !== false ? (["progress"] as CardSection[]) : []),
      ...(this.valueItems().length ? (["values"] as CardSection[]) : []),
      ...(c.elements?.buttons !== false ? (["modes"] as CardSection[]) : []),
      ...(!Array.isArray(c.rooms) || c.rooms.length || c.elements?.fan_speed === true || robotSelects(this.hass, c).length || robotStation(this.hass, c).length || (c.programs ?? []).length ? (["rooms"] as CardSection[]) : []),
      ...(c.elements?.consumables !== false && c.consumables_show !== "hidden" && robotConsumables(this.hass, c).length ? (["covers"] as CardSection[]) : []),
    ];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "map" ? this.t("robot.map") : p === "progress" ? this.t("robot.progress") : p === "modes" ? this.t("robot.buttons") : p === "rooms" ? this.t("robot.rooms") : p === "covers" ? this.t("robot.parts") : super.orderName(p);
  }

  private cmds(): RobotCmd[] {
    return robotCommands(this.rc, this.attrs());
  }

  /** Animace tlačítek podle stavu. */
  protected extraAnimations(): TemplateResult | typeof nothing {
    const c = this.rc;
    if (c.elements?.buttons === false) return nothing;
    const count = (r: unknown) => (Array.isArray(r) && r.length ? html`<span class="badge custom">${r.length}</span>` : nothing);
    return html`<p class="group-title">${this.t("robot.buttons")}</p>
      ${this.cmds().map(
        (k) => html`<details class="subsec">
          <summary><span>${this.t(`robot.${k}`)}</span>${count(c.robot_rules?.[k])}</summary>
          ${renderAnimRules({
            hass: this.hass,
            t: (key, v) => this.t(key, v),
            rules: c.robot_rules?.[k],
            key: `robot-${k}`,
            entityHint: this.t("looks.rules_card_entity"),
            fallbackEntity: c.entity,
            onChange: (r) => this.set(`robot_rules.${k}`, r),
          })}
        </details>`,
      )}`;
  }

  /** Tlačítka na kartě (Blok 2): řádky ⠿ s křížkem, pod nimi přidání příkazů, které robot umí. */
  private commandsBlock(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const c = this.rc;
    const a = this.attrs();
    const cur = this.cmds();
    const put = (list: RobotCmd[]) => this.set("commands", list.length ? list : undefined);
    const rest = ROBOT_CMDS.filter((m) => !cur.includes(m) && robotSupports(c.entity, a, m));
    return html`<p class="group-title">${t("robot.ed_commands")}</p>
      <span class="hint">${t("robot.ed_commands_hint")}</span>
      ${cur.map((m, i) =>
        listRow({
          drag: { label: t("editor.item_move"), index: i, count: cur.length, move: (from, to) => put(moveItem(cur, from, to)) },
          name: t(`robot.${m}`),
          remove: cur.length > 1 ? { label: t("robot.ed_cmd_remove"), onRemove: () => put(cur.filter((x) => x !== m)) } : undefined,
          body: html`<span class="hint">${t(`robot.ed_cmd_${m}`)}</span>`,
        }),
      )}
      ${rest.map((m) => html`<button type="button" class="add" @click=${() => put([...cur, m])}>+ ${t(`robot.${m}`)}</button>`)}`;
  }

  private openRoom = -1;
  private roomsMsg = "";

  /** Načíst místnosti z robota (oblasti, když je má robot přiřazené, jinak jeho segmenty); stávající nahradí. */
  private async loadRooms(): Promise<void> {
    const list = await loadRobotRooms(this.hass, this.rc.entity);
    this.roomsMsg = list.length ? this.t("robot.ed_rooms_loaded", { n: String(list.length) }) : this.t("robot.ed_rooms_none");
    if (list.length) this.set("rooms", list);
    this.requestUpdate();
  }
  private openPart = -1;

  /** Místnosti (Blok 2): řádky ⠿, u každé název, číslo segmentu, ikona a případně vlastní akce. */
  private roomsBlock(): TemplateResult {
    const c = this.rc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const raw: RobotRoom[] = Array.isArray(c.rooms) ? c.rooms.map((r) => ({ ...(r ?? {}) })) : [];
    const save = (list: RobotRoom[]) => this.set("rooms", list.length ? list : undefined);
    const put = (i: number, patch: Partial<RobotRoom>) =>
      save(raw.map((x, j) => (j === i ? (Object.fromEntries(Object.entries({ ...x, ...patch }).filter(([, v]) => v !== undefined && v !== "")) as RobotRoom) : x)));
    return html`<p class="group-title">${t("robot.rooms")}</p>
      <span class="hint">${t(robotCleansAreas(c.entity, this.attrs()) ? "robot.ed_rooms_hint_area" : "robot.ed_rooms_hint")}</span>
      ${raw.map((x, i) =>
        listRow({
          drag: { label: t("editor.item_move"), index: i, count: raw.length, move: (from, to) => save(moveItem(raw, from, to)) },
          name: x.name || (x.area ? this.hass?.areas?.[x.area]?.name : undefined) || `${t("robot.room")} ${i + 1}`,
          sub: x.segment !== undefined ? `#${x.segment}` : "",
          icon: x.icon,
          open: this.openRoom === i,
          onToggle: (o) => {
            this.openRoom = o ? i : this.openRoom === i ? -1 : this.openRoom;
          },
          remove: { label: t("robot.ed_room_remove"), onRemove: () => save(raw.filter((_, j) => j !== i)) },
          body: html`${selectField({
            label: t("robot.ed_room_area"),
            value: x.area ?? "",
            options: [{ value: "", label: "—" }, ...Object.entries(this.hass?.areas ?? {}).map(([id, a]) => ({ value: id, label: a.name }))],
            onChange: (v) => put(i, { area: v || undefined }),
          })}
          ${textField({ label: t("robot.ed_room_name"), value: x.name, placeholder: x.area ? this.hass?.areas?.[x.area]?.name : "", onChange: (v) => put(i, { name: v || undefined }) })}
          ${textField({
            label: t("robot.ed_room_segment"),
            value: x.segment !== undefined ? String(x.segment) : "",
            onChange: (v) => put(i, { segment: v === "" ? undefined : /^\d+$/.test(v) ? Number(v) : v }),
          })}
          ${iconField({ hass: this.hass, label: t("robot.ed_room_icon"), value: x.icon, onChange: (v) => put(i, { icon: v || undefined }) })}
          ${actionField({ t, hass: this.hass, label: t("robot.ed_room_action"), value: x.tap_action, defaultLabel: t("robot.rooms"), onChange: (v) => put(i, { tap_action: v }) })}`,
        }),
      )}
      <button
        type="button"
        class="add"
        @click=${() => {
          this.openRoom = raw.length;
          save([...raw, { name: "" }]);
        }}
      >
        + ${t("robot.ed_room_add")}
      </button>
      ${!raw.length ? html`<span class="hint">${t("robot.ed_rooms_auto")}</span>` : nothing}
      <button type="button" class="add" @click=${() => void this.loadRooms()}>${t("robot.ed_rooms_load")}</button>
      ${this.roomsMsg ? html`<span class="hint">${this.roomsMsg}</span>` : nothing}
      ${raw.length
        ? html`${numberField({ label: t("robot.ed_rooms_repeat"), value: c.rooms_repeat, min: 1, max: 3, step: 1, placeholder: 1, onChange: (v) => this.set("rooms_repeat", v && v > 1 ? v : undefined) })}
            ${textField({
              label: t("robot.ed_rooms_service"),
              value: c.rooms_service?.action,
              example: "vacuum.send_command",
              onChange: (v) => this.set("rooms_service", v ? { ...(c.rooms_service ?? {}), action: v } : undefined),
            })}
            <span class="hint">${t("robot.ed_rooms_service_hint")}</span>`
        : nothing}`;
  }

  private openProg = -1;
  private openSel = -1;
  private openSt = -1;

  /** Uložené úklidy (Blok 2, návrh 40 bod 7): název, ikona, místnosti, sací výkon, výběry, opakování. */
  private programsBlock(): TemplateResult {
    const c = this.rc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const a = this.attrs();
    const raw: RobotProgram[] = Array.isArray(c.programs) ? c.programs.map((p) => ({ ...(p ?? {}) })) : [];
    const save = (list: RobotProgram[]) => this.set("programs", list.length ? list : undefined);
    const put = (i: number, patch: Partial<RobotProgram>) =>
      save(raw.map((x, j) => (j === i ? (Object.fromEntries(Object.entries({ ...x, ...patch }).filter(([, v]) => v !== undefined && v !== "")) as RobotProgram) : x)));
    const fans = Array.isArray(a?.fan_speed_list) ? (a!.fan_speed_list as unknown[]).map(String) : [];
    const sels = robotSelects(this.hass, c);
    return html`<p class="group-title">${t("robot.programs")}</p>
      <span class="hint">${t("robot.ed_programs_hint")}</span>
      ${raw.map((x, i) =>
        listRow({
          drag: { label: t("editor.item_move"), index: i, count: raw.length, move: (from, to) => save(moveItem(raw, from, to)) },
          name: x.name || `${t("robot.program")} ${i + 1}`,
          sub: (x.rooms ?? []).join(", "),
          icon: x.icon,
          open: this.openProg === i,
          onToggle: (o) => {
            this.openProg = o ? i : this.openProg === i ? -1 : this.openProg;
          },
          remove: { label: t("robot.ed_program_remove"), onRemove: () => save(raw.filter((_, j) => j !== i)) },
          body: html`${textField({ label: t("robot.ed_room_name"), value: x.name, onChange: (v) => put(i, { name: v || undefined }) })}
          ${iconField({ hass: this.hass, label: t("robot.ed_room_icon"), value: x.icon, onChange: (v) => put(i, { icon: v || undefined }) })}
          ${textField({
            label: t("robot.ed_program_rooms"),
            value: (x.rooms ?? []).join(", "),
            onChange: (v) => {
              const list = v.split(",").map((s) => s.trim()).filter(Boolean);
              put(i, { rooms: list.length ? list : undefined });
            },
          })}
          <span class="hint">${t("robot.ed_program_rooms_hint")}</span>
          ${fans.length
            ? selectField({
                label: t("robot.fan_speed"),
                value: x.fan_speed ?? "",
                options: [{ value: "", label: "—" }, ...fans.map((f) => ({ value: f, label: f.replace(/_/g, " ") }))],
                onChange: (v) => put(i, { fan_speed: v || undefined }),
              })
            : nothing}
          ${sels.map((id) => {
            const opts = Array.isArray(this.hass?.states?.[id]?.attributes?.options) ? (this.hass!.states[id].attributes.options as unknown[]).map(String) : [];
            return opts.length
              ? selectField({
                  label: String(this.hass?.states?.[id]?.attributes?.friendly_name ?? id),
                  value: x.options?.[id] ?? "",
                  options: [{ value: "", label: "—" }, ...opts.map((o) => ({ value: o, label: o.replace(/_/g, " ") }))],
                  onChange: (v) => {
                    const o = { ...(x.options ?? {}) };
                    if (v) o[id] = v;
                    else delete o[id];
                    put(i, { options: Object.keys(o).length ? o : undefined });
                  },
                })
              : nothing;
          })}
          ${numberField({ label: t("robot.ed_rooms_repeat"), value: x.repeat, min: 1, max: 3, step: 1, placeholder: 1, onChange: (v) => put(i, { repeat: v && v > 1 ? v : undefined }) })}`,
        }),
      )}
      <button
        type="button"
        class="add"
        @click=${() => {
          this.openProg = raw.length;
          save([...raw, { name: "" }]);
        }}
      >
        + ${t("robot.ed_program_add")}
      </button>`;
  }

  /** Čidla „co robot dělá“ (bod 2) a výběry a stanice (body 3, 4): bez volby nalezené u zařízení. */
  private deviceBlock(): TemplateResult {
    const c = this.rc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const found = robotInfo(this.hass, { entity: c.entity });
    const info = (k: keyof RobotInfo) =>
      entityField({
        hass: this.hass,
        label: t(`robot.ed_info_${k}`),
        value: c.info?.[k],
        domains: ["sensor", "input_number", "input_text", "input_select"],
        onChange: (v) => {
          const o: RobotInfo = { ...(c.info ?? {}) };
          if (v) o[k] = v;
          else delete o[k];
          this.set("info", Object.keys(o).length ? o : undefined);
        },
      });
    const foundList = (Object.keys(found) as (keyof RobotInfo)[]).filter((k) => !c.info?.[k]).map((k) => t(`robot.ed_info_${k}`));
    const fSel = Array.isArray(c.selects) ? [] : robotSelects(this.hass, c);
    const fSt = Array.isArray(c.station) ? [] : robotStation(this.hass, c);
    const nm = (id: string) => String(this.hass?.states?.[id]?.attributes?.friendly_name ?? id);
    return html`<p class="group-title">${t("robot.ed_info")}</p>
      <span class="hint">${t("robot.ed_info_hint")}</span>
      ${info("room")}${info("area")}${info("time")}${info("progress")}
      ${foundList.length ? html`<span class="hint">${t("robot.ed_found", { list: foundList.join(", ") })}</span>` : nothing}
      ${entityListBlock({
        t,
        hass: this.hass,
        title: t("robot.ed_selects"),
        hint: t("robot.ed_selects_hint"),
        value: c.selects,
        domains: ["select", "input_select"],
        itemLabel: t("robot.ed_select"),
        addLabel: t("robot.ed_select_add"),
        removeLabel: t("robot.ed_select_remove"),
        open: this.openSel,
        onOpen: (i) => {
          this.openSel = i;
          this.requestUpdate();
        },
        onChange: (v) => this.set("selects", v),
      })}${fSel.length ? html`<span class="hint">${t("robot.ed_found", { list: fSel.map(nm).join(", ") })}</span>` : nothing}
      ${entityListBlock({
        t,
        hass: this.hass,
        title: t("robot.station"),
        hint: t("robot.ed_station_hint"),
        value: c.station,
        domains: ["button", "script", "input_button"],
        itemLabel: t("robot.ed_station_item"),
        addLabel: t("robot.ed_station_add"),
        removeLabel: t("robot.ed_station_remove"),
        open: this.openSt,
        onOpen: (i) => {
          this.openSt = i;
          this.requestUpdate();
        },
        onChange: (v) => this.set("station", v),
      })}${fSt.length ? html`<span class="hint">${t("robot.ed_found", { list: fSt.map(nm).join(", ") })}</span>` : nothing}`;
  }

  /** Spotřební díly (Blok 2): bez seznamu karta najde díly sama – ukáže, co našla. */
  private partsBlock(): TemplateResult {
    const c = this.rc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const found = Array.isArray(c.consumables) ? [] : robotConsumables(this.hass, c);
    const label = (id: string) => {
      const k = consumableKey(id, this.hass?.entities?.[id]?.translation_key);
      return k ? t(`robot.part_${k}`) : id;
    };
    return html`${entityListBlock({
      t,
      hass: this.hass,
      title: t("robot.ed_parts"),
      hint: t("robot.ed_parts_hint"),
      value: c.consumables,
      domains: ["sensor", "input_number", "number"],
      itemLabel: t("robot.ed_part"),
      addLabel: t("robot.ed_part_add"),
      removeLabel: t("robot.ed_part_remove"),
      open: this.openPart,
      onOpen: (i) => {
        this.openPart = i;
        this.requestUpdate();
      },
      extra: (x, put) => html`${numberField({ label: t("robot.ed_part_max"), value: x.max as number | undefined, min: 1, step: 1, placeholder: consumableMax(this.hass, x.entity), onChange: (v) => put({ max: v }) })}
      ${entityField({ hass: this.hass, label: t("robot.ed_part_reset"), value: x.reset as string | undefined, domains: ["button", "input_button", "script"], onChange: (v) => put({ reset: v || undefined }) })}`,
      onChange: (v) => this.set("consumables", v),
    })}${found.length ? html`<span class="hint">${t("robot.ed_parts_found", { list: found.map((x) => label(x.entity)).join(", ") })}</span>` : nothing}`;
  }

  private openIdx: Record<string, number> = {};
  private planEditor = new EmbeddedPictureEditor((v) => this.set("picture_card", v));

  /** Záložky na kartě s pořadím (návrh 45 bod 5). */
  private tabsBlock(): TemplateResult {
    const c = this.rc;
    const cur: RobotTab[] = Array.isArray(c.tabs) ? c.tabs : [];
    const name = (x: RobotTab) => this.t(`robot.tab_${x}`);
    return itemList<RobotTab>(
      {
        id: "tabs",
        title: this.t("robot.tabs"),
        hint: this.t("robot.ed_tabs_hint"),
        items: cur,
        name,
        body: () => nothing,
        save: (l) => this.set("tabs", l.length ? l : undefined),
        add: ROBOT_TABS.filter((x) => !cur.includes(x)).map((x) => ({ label: name(x), make: () => x })),
      },
      { moveLabel: this.t("editor.item_move"), removeLabel: this.t("car.ed_remove"), openIdx: this.openIdx, update: () => this.requestUpdate() },
    );
  }

  /** Vlastní půdorys: Obrázková karta i s editorem (návrh 45 bod 6). */
  private planBlock(): TemplateResult {
    const c = this.rc;
    return html`${switchField({ label: this.t("robot.ed_plan"), checked: !!c.picture_card, hint: this.t("robot.ed_plan_hint"), onChange: (v) => this.keepSwitch("picture_card", v, () => ({ image: PICTURE_SAMPLE })) })}
      ${c.picture_card
        ? html`${textField({ label: this.t("heat.img_path"), value: c.picture_card.image as string | undefined, placeholder: "/local/", onChange: (v) => this.set("picture_card", { ...c.picture_card, image: v.trim() || PICTURE_SAMPLE }) })}
            <div class="row-buttons"><button type="button" class="secondary" @click=${() => this.planEditor.open()}>✎ ${this.t("robot.ed_plan_edit")}</button></div>`
        : nothing}`;
  }

  /** Okno úprav půdorysu leží mimo sekce, jinak by se ve sbaleném bloku neukázalo. */
  render() {
    const base = super.render();
    const plan = (this.config ? this.rc.picture_card : undefined) as Record<string, unknown> | undefined;
    return plan ? html`${base}${this.planEditor.get(plan, this.hass, { extra: ROBOT_PLAN_EXTRA })}` : base;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.rc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const a = this.attrs();
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("robot.ed_entity"), value: c.entity, domains: ROBOT_DOMAINS, onChange: (v) => this.set("entity", v || undefined) })}
          ${a ? html`<span class="hint">${t("robot.ed_features", { list: ROBOT_CMDS.filter((m) => robotSupports(c.entity, a, m)).map((m) => t(`robot.${m}`)).join(", ") })}</span>` : nothing}
          ${entityField({ hass: this.hass, label: t("robot.ed_battery"), value: c.battery_entity, domains: ["sensor", "input_number"], onChange: (v) => this.set("battery_entity", v || undefined) })}
          <span class="hint">${t("robot.ed_battery_hint")}</span>
          ${entityField({ hass: this.hass, label: t("robot.ed_error"), value: c.error_entity, domains: ["sensor", "input_select", "input_text", "event"], onChange: (v) => this.set("error_entity", v || undefined) })}
          <span class="hint">${t("robot.ed_error_hint")}</span>
          ${entityField({ hass: this.hass, label: t("robot.ed_map"), value: c.map_entity, domains: ["camera", "image"], onChange: (v) => this.set("map_entity", v || undefined) })}
          ${!c.map_entity && robotMap(this.hass, c) ? html`<span class="hint">${t("robot.ed_found", { list: robotMap(this.hass, c)! })}</span>` : nothing}
          ${this.deviceBlock()}
          ${this.partsBlock()}
        `;
      case "content":
        return html`${super.renderSection(id) ?? nothing}
          ${switchField({ label: t("robot.ed_show_battery"), checked: c.texts?.battery !== false, onChange: (v) => this.set("texts.battery", v ? undefined : false) })}
          ${switchField({ label: t("robot.ed_changed"), checked: c.texts?.changed !== false, hint: t("robot.ed_changed_hint"), onChange: (v) => this.set("texts.changed", v ? undefined : false) })}
          <p class="group-title">${t("robot.ed_info_state")}</p>
          ${(["room", "area", "time"] as const).map((k) =>
            switchField({ label: t(`robot.ed_info_${k}`), checked: c.texts?.[k] !== false, onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) }),
          )}`;
      case "behavior":
        return html`${numberField({ label: t("robot.ed_battery_low"), value: c.battery_low, min: 0, max: 100, step: 5, placeholder: 20, onChange: (v) => this.set("battery_low", v) })}
          ${numberField({ label: t("robot.ed_parts_low"), value: c.consumables_low, min: 0, max: 100, step: 5, placeholder: 10, onChange: (v) => this.set("consumables_low", v) })}
          ${(ViModeCardEditor.prototype as unknown as { renderSection(i: SectionId): TemplateResult | undefined }).renderSection.call(this, id) ?? nothing}`;
      case "values":
        return html`${this.commandsBlock()}${this.roomsBlock()}${isMowerId(c.entity) ? nothing : this.programsBlock()}${this.blocksBlock()}`;
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        const small = c.layout === "compact" || c.layout === "minimal";
        const fans = Array.isArray(a?.fan_speed_list) && (a!.fan_speed_list as unknown[]).length > 0;
        const parts = robotConsumables(this.hass, c).length > 0;
        return html`
          ${switchField({ label: t("robot.buttons"), checked: el("buttons") !== false, onChange: (v) => this.set("elements.buttons", v ? undefined : false) })}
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
          ${!small && !isMowerId(c.entity) ? switchField({ label: t("robot.rooms"), checked: el("rooms") !== false, hint: Array.isArray(c.rooms) ? undefined : t("robot.ed_rooms_auto"), onChange: (v) => this.set("elements.rooms", v ? undefined : false) }) : nothing}
          ${!small && (c.programs ?? []).length ? switchField({ label: t("robot.programs"), checked: el("programs") !== false, onChange: (v) => this.set("elements.programs", v ? undefined : false) }) : nothing}
          ${!small && robotInfo(this.hass, c).progress ? switchField({ label: t("robot.progress"), checked: el("progress") !== false, onChange: (v) => this.set("elements.progress", v ? undefined : false) }) : nothing}
          ${!small && robotSelects(this.hass, c).length ? switchField({ label: t("robot.ed_selects"), checked: el("selects") !== false, onChange: (v) => this.set("elements.selects", v ? undefined : false) }) : nothing}
          ${!small && robotStation(this.hass, c).length ? switchField({ label: t("robot.station"), checked: el("station") !== false, hint: t("robot.ed_station_layout_hint"), onChange: (v) => this.set("elements.station", v ? undefined : false) }) : nothing}
          ${!small && fans ? switchField({ label: t("robot.ed_fan"), checked: el("fan_speed") === true, hint: t("robot.ed_fan_hint"), onChange: (v) => this.set("elements.fan_speed", v ? true : undefined) }) : nothing}
          ${!small && robotMap(this.hass, c)
            ? segmentedField<"card" | "chip" | "hidden">({
                label: t("robot.map"),
                value: robotMapShow(c),
                options: [
                  { value: "card", label: t("robot.ed_map_card") },
                  { value: "chip", label: t("robot.ed_map_chip") },
                  { value: "hidden", label: t("robot.ed_show_hidden") },
                ],
                onChange: (v) => {
                  this.set("elements.map", undefined);
                  this.set("map_show", v === (c.map_entity ? "card" : "chip") ? undefined : v);
                },
              })
            : nothing}
          ${!small && parts
            ? segmentedField<"low" | "all" | "hidden">({
                label: t("robot.ed_parts_show"),
                value: c.consumables_show ?? "low",
                options: [
                  { value: "low", label: t("robot.ed_show_low") },
                  { value: "all", label: t("robot.ed_show_all") },
                  { value: "hidden", label: t("robot.ed_show_hidden") },
                ],
                onChange: (v) => this.set("consumables_show", v === "low" ? undefined : v),
              })
            : nothing}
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
          ${segmentedField<"normal" | "picture" | "compact" | "minimal">({
            ess: true, label: t("editor.layout"),
            value: small ? (c.layout as "compact" | "minimal") : isPicture(c) ? "picture" : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "picture", label: t("robot.layout_picture") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          <span class="hint">${t("robot.layout_hint")}</span>
          ${isPicture(c) && robotMap(this.hass, c)
            ? segmentedField<"icon" | "map">({
                label: t("robot.ed_picture"),
                value: c.picture ?? "icon",
                options: [
                  { value: "icon", label: t("robot.ed_picture_icon") },
                  { value: "map", label: t("robot.map") },
                ],
                onChange: (v) => this.set("picture", v === "icon" ? undefined : v),
              })
            : nothing}
          ${isPicture(c) ? switchField({ label: t("robot.ed_picture_name"), checked: c.texts?.name === true, hint: t("robot.ed_picture_hint"), onChange: (v) => this.set("texts.name", v ? true : undefined) }) : nothing}
          ${isPicture(c) ? pictureSizeField({ t, value: (c as { picture_size?: unknown }).picture_size, onChange: (v) => this.set("picture_size", v) }) : nothing}
          ${small ? nothing : this.tabsBlock()}
          ${small ? nothing : this.planBlock()}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      default:
        return super.renderSection(id);
    }
  }
}
