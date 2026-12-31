// Editor karty Topení (25. 11. 2026, schválený návrh https://claude.ai/artifact/6kFbNHzRbeg7UFkmFgk9oS).
// Entity: venkovní teplota, období, chlazení. Nová sekce Schéma: části (přidat, odebrat, pořadí,
// druh, název, ikona, poloha), u každé části co zobrazit a z jaké entity (běží, hodnota, řádky,
// přepínač, − / + s vlastními akcemi a komfort / úspora, stupně, cirkulace), barva podle teploty,
// animace, ťuknutí a podržení a uzly (strana, poloha, druh, propojení Auto / Nepropojeno / s uzlem).
// Dále potrubí (barvy, animace, směr u propojení), tlačítka pod schématem, animace podle stavu
// a ekvitermní křivka pod schématem (sekce Ekvitermní křivka). Vzhled, Rozložení a Pokročilé ze vzoru.
import { MEDIA_FOLDERS, ViMediaFolders } from "../editor/media-folders";
import { define } from "../core/define";
import { tv } from "../tokens/tokens";
import { windowField } from "../editor/window-field";
import { usesTecomat } from "../parts/step-entity";
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { forecastField } from "../editor/forecast-field";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import type { ModeCardConfig } from "./vi-mode-card";
import type { SectionId } from "../editor/editor-base";
import type { CardWidth } from "../core/card-base";
import type { HaAction } from "../core/actions";
import type { HomeAssistant } from "../core/types";
import { actionField } from "../editor/action-field";
import { confirmField } from "../editor/confirm-field";
import type { ConfirmConfig } from "../parts/confirm";
import { entityStep, colorField, entityField, iconField, numberField, numberOrEntityField, segmentedField, selectField, switchField, textField } from "../editor/fields";
import { confirmOf, sumIds, sumWatts, nodeColor, nodeName, tagOrder, tcOf, TG_COLORS, type TempGraph, HEATING_TEXT_SPECS, NODE_COLORS, PIPE_ANIMS, DEFAULT_RANGES, waterGradient, waterTarget, TOGGLE_DOMAINS, type FlowDevice, type FlowRow, type HeatButton, type HeatRun, batterySoc, runEntity, runList, type HeatField, type HeatPartConfig, type HeatingCardConfig, type MiniItem, heatMinWidth, type HeatCop, type HeatBoost, type ImgFlow, type ImgMark, MARK_ROW_KEYS, MARK_SIZE_MAX, type MarkRow, type EnergyGraph, ENERGY_COLOR, energyGroup, IMG_EDIT_EVENT, schemaHist, imgDeselect, imgEditState, imgFullscreen, newImgFlow, setImgEdit, setImgMark, snapOn, toggleSnap, type ViHeatingCard } from "./vi-heating-card";
import { CURVE_ICONS, MODE_KEYS, type CurveConfig, type CurveMode, mqttTopic } from "./vi-heating-curve-card";
import type { WindowConfig } from "./vi-settings-card";
import type { TextSpec } from "../core/text-styles";
import type { TokenGroup, TokenName } from "../tokens/tokens";
import { renderAnimRules } from "../editor/anim-rules-editor";
import { renderTextStyle } from "../editor/font-settings";
import { listRow, moveItem } from "../editor/row-drag";
import { statusEditor } from "../editor/status-editor";
import { faultRule, moveFaultRule, type StatusKind } from "../parts/status-chips";
import { gradientField } from "../editor/gradient-field";
import type { AnimRule } from "../core/anim-rules";
import type { Threshold } from "../core/thresholds";
import {
  defaultNodes,
  freeSpot,
  linkId,
  partNodes,
  pushApart,
  schemaLinks,
  ENERGY_PARTS,
  type Link,
  type NodeConfig,
  type PipeKind,
  type PartType,
} from "../parts/heat-schema";

/** Výchozí barvy potrubí (stejné jako záložní hodnoty v kartě), ukážou se ve výběru barvy. */
const KIND_DEFAULT: Record<string, string> = { s: "#ff8a3a", r: "#35c6ff", w: "#ff4fa3", c: "#b388ff" };
const TYPES: PartType[] = ["source", "booster", "valve", "dhw", "buffer", "house", "circulation", "label"];
const TYPE_ICON: Record<PartType, string> = { source: "vi:heat-pump", booster: "vi:electric-boiler", valve: "vi:valve-3way", dhw: "vi:water-heater", buffer: "vi:buffer-tank", house: "vi:house", circulation: "vi:grundfos-alpha2", label: "mdi:tag-outline", pv: "vi:solar-panel", inverter: "vi:inverter", grid: "vi:power-pylon", battery: "vi:battery", home: "vi:house", load: "vi:ev-charger", pool: "vi:pool", pump: "vi:pool-pump", filter: "vi:sand-filter", hrv: "vi:hrv", room_in: "vi:air-vent", room_out: "vi:air-vent", outside: "vi:weather-partlycloudy" };

/** Mapa stavů z textu „on=komfort, off=úspora“ a zpět. */
export function parseMap(text: string): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  for (const part of text.split(",")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return Object.keys(out).length ? out : undefined;
}
export const mapText = (m: Record<string, string> | undefined): string => (m ? Object.entries(m).map(([k, v]) => `${k}=${v}`).join(", ") : "");
import { consumablesListBlock, consumablesLowField, consumablesShowField, serviceListBlock, careBlock } from "../editor/device-blocks";
import type { ServiceConfig } from "../parts/service";
import type { CareConfig } from "../parts/care";
import type { ConsumablesConfig } from "../parts/device-info";

/** Název ikony Vi pro seznam prvků („vi:duct-fan“ → „duct fan“). */
function iconTitle(icon: string): string {
  return icon.replace(/^[a-z]+:/, "").replace(/-/g, " ");
}

export class ViHeatingCardEditor extends ViModeCardEditor {
  private openPart = "";
  /** Otevřené nastavení tlačítka (index v buttons). */
  private _openBtn?: number;
  private get openBtn(): number | undefined {
    return this._openBtn;
  }
  private set openBtn(v: number | undefined) {
    this._openBtn = v;
    this.requestUpdate();
  }
  /** Otevřené zařízení Toku tepla a hodnota Řady hodnot. */
  private openItem: Record<string, number | undefined> = {};
  private setOpenItem(key: string, k: number | undefined): void {
    this.openItem = { ...this.openItem, [key]: k };
    this.requestUpdate();
  }

  /** Podoba karty: editor ukazuje jen to, co k ní patří (připomínka 106). */
  private get view(): "schema" | "list" | "compact" | "minimal" {
    const v = this.hc.view;
    return v === "list" || v === "compact" || v === "minimal" ? v : "schema";
  }

  private get variant(): string {
    if (this.view === "compact" && this.imageAllowed() && this.hc.compact_style === "flow") return "tiles";
    return this.view === "compact" ? (this.hc.compact_style ?? "summary") : this.view === "minimal" ? (this.hc.minimal_style ?? "pill") : this.view;
  }

  protected t(key: string, vars?: Record<string, string>): string {
    // Mimo Schéma se sekce části jmenuje Části (bez potrubí, uzlů a polohy).
    if (key === "editor.section_schema" && this.view !== "schema") return super.t("heat.ed_section_parts", vars);
    return super.t(key, vars);
  }

  /** Polohy částí, jak je karta v náhledu kreslí (pro pole X / Y a uložení při tažení). */
  private geo = new Map<
    string,
    { x: number; y: number; w?: number; h?: number }
  >();
  /** Zpět: předchozí stavy částí a potrubí (úpravy v náhledu i v editoru rozložení). */
  private undoStack: string[] = [];
  /** Krok vpřed (dávka A, bod 3). */
  private redoStack: string[] = [];

  connectedCallback(): void {
    super.connectedCallback();
    define(MEDIA_FOLDERS, ViMediaFolders);
    window.addEventListener("vi-heating-edit", this.onPreviewEdit);
    window.addEventListener(IMG_EDIT_EVENT, this.onImgEdit);
    window.addEventListener("resize", this.onImgResize);
    window.addEventListener("keydown", this.onImgKey, true);
    this.syncHist();
  }

  /** Vybraná cesta v náhledu: zvýraznit ji i v seznamu cest (komentář 200). */
  private imgFlowsOpen = false;
  /** Celá obrazovka: všechny seznamy výchozí sbalené, rozbalí se ten s vybranou položkou (komenty 523, 524). */
  private fsOpen = {
    flows: false,
    marks: false,
    lp: false,
    labels: false,
    buttons: false,
    tiles: false,
    pipes: false,
    sbtns: false,
    pills: false,
    icons: false,
    images: false,
  };
  /** Karta jen se schématem v okně celé obrazovky editoru (komentáře 219, 220). */
  private fsCard?: ViHeatingCard;
  private fsConfig?: unknown;

  /**
   * Schéma Vlastní (obrázek) má jen karta Energie. Topení je hotové a zůstává bez něj (27. 11. 2026):
   * novinky pro Energii se do editoru Topení nesmí dostat.
   */
  protected imageAllowed(): boolean {
    return false;
  }

  protected isImg(): boolean {
    return this.imageAllowed() && this.hc?.schema === "image";
  }

  private touchDev(): boolean {
    try {
      return window.matchMedia("(pointer: coarse)").matches;
    } catch {
      return false;
    }
  }

  private portrait(): boolean {
    try {
      return this.touchDev() && window.matchMedia("(orientation: portrait)").matches;
    } catch {
      return false;
    }
  }

  /** Úpravy přes celou obrazovku: vybraná cesta nebo hodnota; telefon na výšku ne (posun na náhled a výzva). */
  private imgFullOpen(): boolean {
    const st = imgEditState();
    return this.isImg() && !!(st.sel || st.msel || st.fs) && !this.portrait();
  }

  private onImgResize = (): void => {
    if (this.isImg() || this.autoFs) this.requestUpdate();
  };

  /**
   * Energie, Zjednodušené schéma: tlačítko Upravit schéma (#275, #276). Celá obrazovka prohlížeče hned
   * v tomtéž klepnutí (dřív až po dalším ťuknutí – obrazovka problikla); telefon na výšku, tablet na šířku,
   * PC jen celé okno. Otáčení telefonu úpravy už neotvírá.
   */
  private fsLock?: () => void;

  private openSchemaFs(): void {
    this.autoFs = true;
    if (!this.touchDev()) return;
    imgFullscreen(true);
    const small = Math.min(window.screen?.width ?? 0, window.screen?.height ?? 0) < 600;
    const o = (screen as { orientation?: { lock?: (o: string) => Promise<void> } }).orientation;
    const lock = () => void o?.lock?.(small ? "portrait" : "landscape").catch(() => undefined);
    if (document.fullscreenElement) lock();
    else {
      if (this.fsLock) document.removeEventListener("fullscreenchange", this.fsLock);
      this.fsLock = lock;
      document.addEventListener("fullscreenchange", lock, { once: true });
    }
  }

  /** Esc ukončí úpravy a nezavře editor karty (komentář 213). */
  private onImgKey = (e: KeyboardEvent): void => {
    // Koment 505 d: Delete odstraní vybrané v úpravách schématu s potrubím (fotku řeší karta).
    if (e.key === "Delete" && this.autoFs && !this.isImg()) {
      const el = e.composedPath()[0] as HTMLElement | undefined;
      if (
        el &&
        (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName ?? "") ||
          el.isContentEditable)
      )
        return;
      if (!this.schPicked()) return;
      e.preventDefault();
      this.schDelete();
      return;
    }
    if (e.key === "Escape" && this.autoFs && this.fsCard?.adding) {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.fsCard.setAddMode(undefined);
      return;
    }
    if (e.key !== "Escape" || (!this.imgFullOpen() && !this.autoFs)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (this.autoFs) this.autoFs = false;
    else {
      this.fsCard?.fitCanvas();
      setImgEdit(undefined, false);
    }
  };

  /** Celá obrazovka Zjednodušeného schématu: vybraný tok a panel ⚙ (30. 11.). */
  private schSel?: string;
  private schTile?: string;
  /** Koment 505: vybrané tlačítko, pilulka a uzel ve schématu s potrubím. */
  private schBtn?: number;
  private schSm?: string;
  private schNode?: { part: string; node: string };

  /** Uložit v panelu na dotyku: zruší výběr, panel se zavře (koment 530). */
  private schSave(): void {
    this.schNone();
    if (this.fsCard) this.fsCard.clearSel();
    this.requestUpdate();
  }

  private schNone(): void {
    this.schSel = undefined;
    this.schTile = undefined;
    this.schBtn = undefined;
    this.schSm = undefined;
    this.schNode = undefined;
  }

  /** Odstranit vybrané (tlačítko × Odstranit i klávesa Delete, koment 505 c, d). */
  private schDelete(): void {
    const parts = this.parts();
    if (this.schSel) {
      const id = this.schSel;
      const links = Array.isArray(this.hc.links)
        ? (this.hc.links as { a: string; b: string }[])
        : [];
      const own = links.filter((x) => `${x.a}>${x.b}` !== id);
      this.remember();
      if (own.length !== links.length)
        this.set("links", own.length ? own : undefined);
      else {
        // Automatické potrubí: uzel na začátku se odpojí (Propojit › Nepropojeno).
        const [a] = id.split(">");
        const dot = a.lastIndexOf(".");
        const i = parts.findIndex((p) => p.id === a.slice(0, dot));
        if (i >= 0)
          this.saveNodes(
            i,
            parts[i],
            partNodes(parts[i].type, parts[i].nodes).map((n) =>
              n.id === a.slice(dot + 1) ? { ...n, to: "none" } : n,
            ),
          );
      }
      this.setPipe(id, {
        path: undefined,
        via: undefined,
        direction: undefined,
        color: undefined,
      });
    } else if (this.schTile) {
      const id = this.schTile;
      this.remember();
      this.saveParts(parts.filter((p) => p.id !== id));
    } else if (this.schBtn !== undefined) {
      const k = this.schBtn;
      const list = (
        Array.isArray(this.hc.buttons) ? this.hc.buttons : []
      ) as HeatButton[];
      this.remember();
      // Animace podle stavu „btn<číslo>“ se posunou s tlačítky.
      const all = this.animRules();
      const next: Record<string, AnimRule[]> = {};
      for (const [key, r] of Object.entries(all)) {
        const m = /^btn(\d+)$/.exec(key);
        if (!m) next[key] = r;
        else if (Number(m[1]) < k) next[key] = r;
        else if (Number(m[1]) > k) next[`btn${Number(m[1]) - 1}`] = r;
      }
      if (Object.keys(all).some((x) => /^btn\d+$/.test(x)))
        this.set("anim_rules", Object.keys(next).length ? next : undefined);
      this.openBtn = undefined;
      this.set(
        "buttons",
        list.length > 1 ? list.filter((_, j) => j !== k) : undefined,
      );
    } else if (this.schSm) {
      const id = this.schSm;
      const l = (this.hc.schema_marks ?? []).filter((m) => m.id !== id);
      this.remember();
      this.set("schema_marks", l.length ? l : undefined);
    } else if (this.schNode) {
      const { part, node } = this.schNode;
      const i = parts.findIndex((p) => p.id === part);
      if (i < 0) return;
      this.remember();
      this.saveNodes(
        i,
        parts[i],
        partNodes(parts[i].type, parts[i].nodes).filter((n) => n.id !== node),
      );
    } else return;
    this.schNone();
    this.fsCard?.selectPipe(undefined);
    this.fsCard?.selectTile(undefined);
    this.requestUpdate();
  }

  private schPicked(): boolean {
    return !!(
      this.schSel ||
      this.schTile ||
      this.schBtn !== undefined ||
      this.schSm ||
      this.schNode
    );
  }

  /** ＋ Přidat (koment 505 e): dlaždice, uzel, potrubí, tlačítko, pilulka, štítek. */
  private schAdd(v: string): void {
    if (!v) return;
    if (v === "node" || v === "pipe") {
      this.schNone();
      this.fsCard?.setAddMode(v);
      this.requestUpdate();
      return;
    }
    this.remember();
    // Nové tlačítko a pilulka vlevo nahoře (koment 513), další vedle.
    const list = (
      Array.isArray(this.hc.buttons) ? this.hc.buttons : []
    ) as HeatButton[];
    const taken: [number, number][] = [
      ...list
        .filter((b) => b.place === "schema" && Number.isFinite(b.x))
        .map((b) => [Number(b.x), Number(b.y)] as [number, number]),
      ...(this.hc.schema_marks ?? []).map(
        (m) =>
          [Number(m.x ?? 0) - 40, Number(m.y ?? 0) - 20] as [number, number],
      ),
    ];
    const c0 = freeSpot(taken, 20, 20, 120, 60);
    if (v === "button") {
      this.set("buttons", [
        ...list,
        { icon: "mdi:gesture-tap-button", place: "schema", x: c0[0], y: c0[1] },
      ]);
      this.schNone();
      this.schBtn = list.length;
      this.openBtn = list.length;
      this.fsCard?.selectBtn(list.length);
    } else if (v === "mark") {
      const l = this.hc.schema_marks ?? [];
      let n = l.length + 1;
      while (l.some((m) => m.id === `s${n}`)) n++;
      this.set("schema_marks", [
        ...l,
        { id: `s${n}`, x: c0[0] + 40, y: c0[1] + 20 },
      ]);
      this.schNone();
      this.schSm = `s${n}`;
      this.fsCard?.selectSm(`s${n}`);
    } else this.addPart(v as PartType);
    this.requestUpdate();
  }

  /** #288: dlaždice – velikost a co ukázat (Energie, Zjednodušené schéma). */
  private tileEditor(i: number, p: HeatPartConfig): TemplateResult {
    const t = (k: string) => this.t(k);
    const tile = p.tile ?? {};
    const put = (patch: Partial<NonNullable<HeatPartConfig["tile"]>>) => {
      const next: Record<string, unknown> = { ...tile, ...patch };
      for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
      this.patchPart(i, { tile: Object.keys(next).length ? (next as HeatPartConfig["tile"]) : undefined });
    };
    return html`<div class="group">
      <p class="group-head">${t("heat.tile_head")}</p>
      ${numberField({ label: t("heat.tile_scale"), value: tile.scale, min: 50, max: 200, step: 10, placeholder: 100, onChange: (v) => put({ scale: v === undefined || v === 100 ? undefined : v }) })}
      ${tile.icon !== false && tile.value !== false && p.type !== "label" ? numberField({ label: t("heat.ed_value_gap"), value: tile.value_gap, min: 0, max: 40, step: 2, placeholder: this.hc.value_gap ?? 0, onChange: (v) => put({ value_gap: v }) }) : nothing}
      ${(["icon", "name", "value", "lines"] as const).map((k) => switchField({ label: t(`heat.tile_${k}`), checked: tile[k] !== false, onChange: (v) => put({ [k]: v ? undefined : false }) }))}
    </div>`;
  }

  /** Energie (návrh 14, bod 2): úpravy Zjednodušeného schématu přes celou obrazovku (Esc, Hotovo, klik vedle). */
  @state() private autoFs = false;

  /** Karta jen se schématem pro úpravy přes celou obrazovku (sdílí Vlastní i Zjednodušené). */
  private ensureFsCard(): void {
    const tag = String(this.config?.type ?? "").replace(/^custom:/, "");
    if (!this.fsCard || this.fsCard.localName !== tag) {
      const el = customElements.get(tag) ? (document.createElement(tag) as ViHeatingCard) : undefined;
      if (el) el.schemaOnly = true;
      this.fsCard = el;
      this.fsConfig = undefined;
    }
    if (this.fsCard) {
      // Odpojená karta neslyší změnu výběru: po novém otevření se překreslí (komentář 236).
      // Komentář 244: překreslit vždy, ať je vybraná cesta hned vidět.
      this.fsCard.requestUpdate();
      this.fsCard.hass = this.hass;
      if (this.fsConfig !== this.config) {
        this.fsConfig = this.config;
        this.fsCard.setConfig(this.config as never);
      }
    }
  }

  /** Nastavení karty při otevření úprav schématu – Zrušit se k němu vrátí (koment 520). */
  private fsStart?: unknown;

  private cancelFs(): void {
    const st = this.fsStart as typeof this.config;
    this.fsStart = undefined;
    this.autoFs = false;
    this.schNone();
    setImgEdit(undefined, false);
    if (!st || st === this.config) return;
    this.config = st;
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: st },
        bubbles: true,
        composed: true,
      }),
    );
    this.requestUpdate();
  }

  /** Obsah editoru pod oknem celé obrazovky (vložený editor obrázku žádný nemá). */
  protected baseRender() {
    return super.render();
  }

  render() {
    const base = this.baseRender();
    if (!this.config) return base;
    const fsNow = this.autoFs || this.imgFullOpen();
    if (fsNow && !this.fsStart) this.fsStart = this.config;
    else if (!fsNow) this.fsStart = undefined;
    if (!this.isImg()) {
      if (!this.autoFs) return base;
      this.ensureFsCard();
      // Zavře se jen Hotovo nebo Esc, klik vedle nic nedělá (komentář 237).
      // Jako u schématu Vlastní (30. 11.): lišta nahoře (výběr toku ▾, ⚙, ↶ ↷, Hotovo); na dotyku
      // nastavení toku v panelu ⚙ vpravo, na PC seznam pod schématem.
      const t = (k: string) => this.t(k);
      const touch = this.touchDev();
      const links = this.pipeLinks();
      const sel = links.some((l) => linkId(l) === this.schSel) ? this.schSel : undefined;
      const parts = this.hc.parts ?? [];
      const ti = this.schTile ? parts.findIndex((p) => p.id === this.schTile) : -1;
      const tile = ti >= 0 ? parts[ti] : undefined;
      const btnK =
        this.schBtn !== undefined &&
        Array.isArray(this.hc.buttons) &&
        this.schBtn < this.hc.buttons.length
          ? this.schBtn
          : undefined;
      const sm = this.schSm
        ? (this.hc.schema_marks ?? []).find((m) => m.id === this.schSm)
        : undefined;
      // Koment 530: na dotyku bez ⚙ – klepnutí na položku hned ukáže její nastavení, Uložit výběr zruší.
      const panel = touch && (!!sel || !!tile || btnK !== undefined || !!sm);
      const selBody =
        btnK !== undefined
          ? this.buttonEd(btnK)
          : sm
            ? this.markFields(sm, (patch) => this.patchSm(sm.id, patch), [
                { value: "", label: t("heat.img_entity_own") },
              ])
            : undefined;
      const selTitle =
        btnK !== undefined
          ? t("heat.add_button")
          : sm
            ? t("heat.add_mark")
            : "";
      const bar = html`<div class="sfs-bar">
        ${this.addPartPick()}
        ${this.schPicked() ? html`<button type="button" class="secondary del" @click=${() => this.schDelete()}>× ${t("heat.add_delete")}</button>` : nothing}
        <button type="button" class="secondary ${snapOn() ? "on" : ""}" aria-pressed=${snapOn() ? "true" : "false"} @click=${() => {
          toggleSnap();
          this.requestUpdate();
        }}>⌗ ${t("heat.img_snap")}</button>
        <button type="button" class="secondary" ?disabled=${!this.undoStack.length} @click=${() => this.undo()}>↶ ${t("heat.img_step_back")}</button>
        <button type="button" class="secondary" ?disabled=${!this.redoStack.length} @click=${() => this.redo()}>↷ ${t("heat.img_step_fwd")}</button>
        ${panel ? nothing : html`<button type="button" class="secondary" title=${t("heat.fs_cancel_hint")} @click=${() => this.cancelFs()}>✕ ${t("heat.fs_cancel")}</button><button type="button" class="done" @click=${() => (this.autoFs = false)}>✓ ${t("heat.img_done")}</button>`}
      </div>`;
      const selLink = links.find((l) => linkId(l) === sel);
      // Telefon na výšku: nastavení toku pod schématem (#278), schéma zabere jen horní polovinu.
      if (this.fsCard) this.fsCard.fsFrac = panel && this.portrait() ? 0.45 : 1;
      return html`${base}<div class="ifs ${panel ? "ipanel" : ""}" popover="manual" @pointerdown=${this.onFsBackDown}>
        <div class="ifs-card">${bar}${this.fsCard ?? nothing}</div>
          ${
            panel && selBody
              ? html`<div class="ifs-panel">
                  <div class="ifp-head">${selTitle}</div>
                  <div class="ifp-body">${selBody}</div>
              <div class="ifp-save"><button type="button" @click=${() => this.schSave()}>✓ ${t("heat.img_save")}</button></div></div>`
              : panel && tile
                ? html`<div class="ifs-panel">
                    <div class="ifp-head">
                      ${tile.name ?? t(`heat.type_${tile.type}`)}
                    </div>
                    <div class="ifp-body">
                      ${this.tileEditor(ti, tile)}${this.partEditor(ti, tile)}
                    </div>
              <div class="ifp-save"><button type="button" @click=${() => this.schSave()}>✓ ${t("heat.img_save")}</button></div></div>`
                : panel && selLink
                  ? html`<div class="ifs-panel">
                      <div class="ifp-head">${this.pipeName(selLink)}</div>
                      <div class="ifp-body">${this.pipeGroup(selLink)}</div>
                      <div class="ifp-save">
                        <button
                          type="button"
                          @click=${() => this.schSave()}
                        >
                          ✓ ${t("heat.img_save")}
                        </button>
                      </div>
                    </div>`
                  : touch
                    ? nothing
                    : this.fsPipeLists()
          }
      </div>`;
    }
    const full = this.imgFullOpen();
    if (full) this.ensureFsCard();
    // Úpravy ukončí jen Hotovo nebo Esc, klik vedle ani na obrázek okno nezavře (komentář 237).
    const panel = full && this.touchDev() && imgEditState().panel;
    return html`${base}${full
      ? html`<div class="ifs ${panel ? "ipanel" : ""}" popover="manual" @pointerdown=${(e: PointerEvent) => { if (this.touchDev()) imgFullscreen(true); this.onFsBackDown(e); }}>
          <div class="ifs-card">${this.fsCard ?? nothing}</div>
            ${panel ? this.imgPanel() : this.touchDev() ? nothing : html`<div class="ifs-lists wide">${this.imgLists(true)}</div>`}
        </div>`
      : nothing}`;
  }

  protected updated(changed: Map<PropertyKey, unknown>): void {
    super.updated?.(changed);
    const el = this.shadowRoot?.querySelector(".ifs") as (HTMLElement & { showPopover?: () => void }) | null;
    try {
      if (el?.showPopover && !el.matches(":popover-open")) el.showPopover();
    } catch {
      /* bez horní vrstvy zůstane position: fixed */
    }
    if (!el) imgFullscreen(false);
    this.followSel(el);
  }

  /**
   * Koment 536: po zrušení výběru se seznamy vpravo zase sbalí. Koment 538: vybraná položka se v seznamu
   * hned ukáže (seznam se posune k ní).
   */
  private selKey = "";
  private followSel(el: HTMLElement | null): void {
    const st = imgEditState();
    const key = el
      ? [this.schSel, this.schTile, this.schBtn, this.schSm, this.schNode ? `${this.schNode.part}.${this.schNode.node}` : "", st.sel, st.msel].map((v) => v ?? "").join("|")
      : "";
    if (key === this.selKey) return;
    const had = /[^|]/.test(this.selKey);
    this.selKey = key;
    if (!el) return;
    if (!/[^|]/.test(key)) {
      if (!had) return;
      for (const k of Object.keys(this.fsOpen) as (keyof typeof this.fsOpen)[]) this.fsOpen[k] = false;
      this.imgFlowsOpen = false;
      this.requestUpdate();
      return;
    }
    requestAnimationFrame(() => {
      const rows = [...el.querySelectorAll(".ifs-lists details[open]:not(.subsec)")] as HTMLElement[];
      const row = rows[rows.length - 1];
      row?.scrollIntoView({ block: "nearest" });
    });
  }

  /**
   * Komenty 525, 537, 540: klepnutí vedle schématu nebo fotky (tmavá plocha kolem, prázdné místo pod
   * seznamy) zruší výběr stejně jako klepnutí do prázdného místa schématu.
   */
  private onFsBackDown = (e: PointerEvent): void => {
    const path = e.composedPath() as Element[];
    const inside = path.some((x) => x instanceof Element && x.matches?.(".stage-wrap, .ischema, .sfs-bar, .itools, .paddbar, .ifs-panel, details, button, select, input, textarea, label, .pmenu"));
    if (inside) return;
    if (this.isImg()) {
      const st = imgEditState();
      if (st.sel || st.msel) imgDeselect();
    } else this.fsCard?.clearSel();
  };

  private onImgEdit = (): void => {
    if (!this.isImg()) return;
    // Dotyk na šířku: celá obrazovka prohlížeče hned po ťuknutí (oko, Nová cesta) – komentář 220.
    if (this.imgFullOpen() && this.touchDev()) imgFullscreen(true);
    this.requestUpdate();
  };



  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("vi-heating-edit", this.onPreviewEdit);
    window.removeEventListener(IMG_EDIT_EVENT, this.onImgEdit);
    window.removeEventListener("resize", this.onImgResize);
    window.removeEventListener("keydown", this.onImgKey, true);
    if (this.fsLock) document.removeEventListener("fullscreenchange", this.fsLock);
    this.fsLock = undefined;
    imgFullscreen(false);
    // Výběr cesty nebo hodnoty je společný pro celou stránku: další otevřený editor by začal uprostřed úprav.
    const st = imgEditState();
    if (st.sel || st.msel || st.fs) setImgEdit(undefined, false);
    schemaHist.undo = schemaHist.redo = 0;
  }

  /** Krok zpět vrací vše, co jde upravit ve schématu (i ruční potrubí, tlačítka, pilulky a plochy, koment 505). */
  private static readonly HIST_KEYS = [
    "parts",
    "pipe_settings",
    "flows",
    "marks",
    "links",
    "buttons",
    "schema_marks",
    "anim_rules",
  ] as const;

  private snapshot(): string {
    const c = this.hc as Record<string, unknown>;
    return JSON.stringify(
      Object.fromEntries(
        ViHeatingCardEditor.HIST_KEYS.map((k) => [k, c[k] ?? null]),
      ),
    );
  }

  private remember(): void {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > 30) this.undoStack.shift();
    this.redoStack = [];
    this.syncHist();
  }

  /** Karta v náhledu ukáže, jestli jde Krok zpět / vpřed. */
  private syncHist(): void {
    if (schemaHist.undo === this.undoStack.length && schemaHist.redo === this.redoStack.length) return;
    schemaHist.undo = this.undoStack.length;
    schemaHist.redo = this.redoStack.length;
    window.dispatchEvent(new CustomEvent(IMG_EDIT_EVENT));
  }

  private redo(): void {
    const st = this.redoStack.pop();
    if (!st) return;
    this.undoStack.push(this.snapshot());
    this.restore(st);
  }

  private undo(): void {
    const st = this.undoStack.pop();
    if (!st) return;
    this.redoStack.push(this.snapshot());
    this.restore(st);
  }

  private restore(st: string): void {
    this.syncHist();
    const o = JSON.parse(st) as Record<string, unknown>;
    const c = this.hc as Record<string, unknown>;
    for (const k of ViHeatingCardEditor.HIST_KEYS)
      if (
        k in o &&
        JSON.stringify(o[k] ?? null) !== JSON.stringify(c[k] ?? null)
      )
        this.set(k, o[k] ?? undefined);
  }

  /** Úprava z náhledu karty (tažení části, uzlu, bodu trasy, nebo ťuknutí = výběr části). */
  private onPreviewEdit = (e: Event): void => {
    const d = (e as CustomEvent<Record<string, unknown>>).detail ?? {};
    const parts = this.parts();
    if (d.parts !== parts.map((p) => p.id).join(",")) return;
    if (Array.isArray(d.all)) {
      const next = new Map(
        (
          d.all as {
            id: string;
            x: number;
            y: number;
            w?: number;
            h?: number;
          }[]
        ).map((g) => [g.id, { x: g.x, y: g.y, w: g.w, h: g.h }] as const),
      );
      const changed = JSON.stringify([...next]) !== JSON.stringify([...this.geo]);
      this.geo = next;
      if (d.kind === "layout") {
        if (changed) this.requestUpdate();
        return;
      }
    }
    const i = parts.findIndex((p) => p.id === d.part);
    // Ťuknutí v náhledu v editoru nic nerozbaluje ani neposouvá (26. 11. 2026: na telefonu je
    // editor nad náhledem a každé rozbalení posunulo náhled pryč z obrazovky).
    if (d.kind === "select_pipe") {
      // Celá obrazovka Zjednodušeného schématu: vybraný tok ve ▾ a v panelu ⚙.
      this.schNone();
      this.schSel = typeof d.link === "string" ? d.link : undefined;
      if (this.autoFs) this.requestUpdate();
      return;
    }
    // Koment 505: klepnutí vedle, tlačítko, pilulka a uzel ve schématu.
    if (
      d.kind === "select_none" ||
      d.kind === "select_btn" ||
      d.kind === "select_sm"
    ) {
      this.schNone();
      if (d.kind === "select_btn") this.schBtn = Number(d.index);
      if (d.kind === "select_sm") this.schSm = String(d.id);
      if (this.autoFs) this.requestUpdate();
      return;
    }
    // #288: dlaždice vybraná v Upravit schéma – nastavení v ⚙ (na PC pod schématem).
    if (d.kind === "select") {
      if (this.autoFs && typeof d.part === "string") {
        this.schNone();
        if (d.node) this.schNode = { part: d.part, node: String(d.node) };
        else this.schTile = d.part;
        this.requestUpdate();
      }
      return;
    }
    // Energie, Zjednodušené schéma: tlačítka v náhledu karty (dávka A, bod 3 a #273).
    if (d.kind === "cancel_fs") {
      this.cancelFs();
      return;
    }
    if (d.kind === "undo" || d.kind === "redo" || d.kind === "fs") {
      if (d.kind === "undo") this.undo();
      else if (d.kind === "redo") this.redo();
      else this.openSchemaFs();
      return;
    }
    this.remember();
    // Schéma Vlastní: cesty a hodnoty nakreslené v náhledu.
    if (d.kind === "img") {
      this.set("flows", Array.isArray(d.flows) && d.flows.length ? d.flows : undefined);
      this.set("marks", Array.isArray(d.marks) && d.marks.length ? d.marks : undefined);
      // Zvětšené plátno (koment 647): nové prázdné pozadí jiné velikosti.
      if (typeof d.image === "string" && d.image) this.set("image", d.image);
      // Plátno kolem fotky (koment O265): null = fotka zase přes celé plátno.
      if (d.image_area !== undefined) this.set("image_area", Array.isArray(d.image_area) ? d.image_area : undefined);
      return;
    }
    if (d.kind === "part" && i >= 0) {
      // Návrh 18 (j2): dosavadní trasy zůstanou (uloží se jako body), přestaví se jen konec u dlaždice.
      if (d.frozen && typeof d.frozen === "object") {
        const all = { ...(this.hc.pipe_settings ?? {}) } as Record<string, Record<string, unknown>>;
        for (const [id, path] of Object.entries(d.frozen as Record<string, unknown>))
          if (Array.isArray(path) && path.length && !(Array.isArray(all[id]?.path) && (all[id].path as unknown[]).length)) all[id] = { ...(all[id] ?? {}), path, via: undefined };
        this.set("pipe_settings", Object.keys(all).length ? all : undefined);
      }
      if (Number.isFinite(Number(d.rx)) && Number.isFinite(Number(d.ry)))
        this.placeTile(i, Number(d.rx), Number(d.ry), this.pushOnDrop());
      else this.placePart(i, Number(d.x), Number(d.y));
    }
    // Tlačítko ve schématu přetažené v náhledu (připomínka 64).
    if (d.kind === "button" && Array.isArray(this.hc.buttons)) {
      const k = Number(d.index);
      this.set("buttons", (this.hc.buttons as HeatButton[]).map((b, j) => (j === k ? { ...b, x: Number(d.x), y: Number(d.y) } : b)));
    }
    if (d.kind === "node" && i >= 0) {
      const p = parts[i];
      const nodes = partNodes(p.type, p.nodes).map((n) => (n.id === d.node ? { ...n, side: d.side as NodeConfig["side"], pos: Number(d.pos) } : n));
      this.saveNodes(i, p, nodes);
    }
    // Nový a odebraný uzel přímo ve schématu (připomínka 107).
    if (d.kind === "node_add" && i >= 0) {
      const p = parts[i];
      const nodes = partNodes(p.type, p.nodes);
      let k = nodes.length + 1;
      while (nodes.some((n) => n.id === `n${k}`)) k++;
      this.saveNodes(i, p, [...nodes, { id: `n${k}`, side: d.side as NodeConfig["side"], pos: Number(d.pos), kind: this.newNodeKind(nodes, d.side as NodeConfig["side"], Number(d.pos)), to: "none" }]);
    }
    // Koment 505: pilulka ve schématu posunutá, nové nakreslené potrubí (ruční spojení + trasa).
    if (d.kind === "smark" && typeof d.id === "string") {
      this.set(
        "schema_marks",
        (this.hc.schema_marks ?? []).map((m) =>
          m.id === d.id ? { ...m, x: Number(d.x), y: Number(d.y) } : m,
        ),
      );
    }
    if (
      d.kind === "pipe_new" &&
      typeof d.a === "string" &&
      typeof d.b === "string"
    ) {
      const links = Array.isArray(this.hc.links)
        ? (this.hc.links as { a: string; b: string }[])
        : [];
      const id = `${d.a}>${d.b}`;
      if (
        !links.some(
          (x) => (x.a === d.a && x.b === d.b) || (x.a === d.b && x.b === d.a),
        )
      )
        this.set("links", [...links, { a: d.a, b: d.b }]);
      if (Array.isArray(d.path) && d.path.length)
        this.setPipe(id, { path: d.path, via: undefined });
      this.schNone();
      this.schSel = id;
      this.fsCard?.selectPipe(id);
    }
    // Ruční spojení uzlů (Energie, Spojit s uzlem).
    if (d.kind === "links" && Array.isArray(d.links)) this.set("links", d.links.length ? d.links : undefined);
    if (d.kind === "node_remove" && i >= 0) {
      const p = parts[i];
      this.saveNodes(i, p, partNodes(p.type, p.nodes).filter((n) => n.id !== d.node));
    }
    if (d.kind === "path" && typeof d.link === "string") this.setPipe(d.link, { path: Array.isArray(d.path) && d.path.length ? d.path : undefined, via: undefined });
    // Několik potrubí naráz (společný úsek se táhne pro všechna, 26. 11. 2026).
    if (d.kind === "paths" && d.paths && typeof d.paths === "object") {
      const all = { ...(this.hc.pipe_settings ?? {}) } as Record<string, Record<string, unknown>>;
      for (const [id, path] of Object.entries(d.paths as Record<string, unknown>)) {
        const next: Record<string, unknown> = { ...(all[id] ?? {}) };
        delete next.via;
        if (Array.isArray(path) && path.length) next.path = path;
        else delete next.path;
        if (Object.keys(next).length) all[id] = next;
        else delete all[id];
      }
      this.set("pipe_settings", Object.keys(all).length ? all : undefined);
    }
    // Koment 514: potrubí, tlačítko nebo pilulka tažené za levý a horní okraj – schéma se zvětší (vše se posune).
    if (
      ["paths", "path", "pipe_new", "button", "smark"].includes(String(d.kind))
    )
      this.fitOrigin();
  };

  /** Nic nesmí ležet vlevo a nahoře mimo schéma: posune dlaždice, trasy, tlačítka a pilulky (koment 514). */
  private fitOrigin(): void {
    const c = this.hc;
    const xs: number[] = [];
    const ys: number[] = [];
    const ps = (c.pipe_settings ?? {}) as Record<
      string,
      { path?: [number, number][] }
    >;
    for (const v of Object.values(ps))
      for (const q of Array.isArray(v?.path) ? v.path : [])
        if (Array.isArray(q)) {
          xs.push(q[0]);
          ys.push(q[1]);
        }
    for (const b of (Array.isArray(c.buttons) ? c.buttons : []) as HeatButton[])
      if (Number.isFinite(b?.x) && Number.isFinite(b?.y)) {
        xs.push(Number(b.x));
        ys.push(Number(b.y));
      }
    for (const m of c.schema_marks ?? []) {
      xs.push(Number(m.x ?? 40));
      ys.push(Number(m.y ?? 40));
    }
    // Koment 543: dlaždice se počítají také – prázdný pruh nahoře a vlevo po posunu zpět zmizí (vše se
    // posune společně, nic se od sebe neodtrhne).
    const placed = this.parts().every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    if (placed)
      for (const p of this.parts()) {
        xs.push(Number(p.x));
        ys.push(Number(p.y));
      }
    const sx = xs.length ? (placed ? 20 - Math.min(...xs) : Math.max(0, 20 - Math.min(...xs))) : 0;
    const sy = ys.length ? (placed ? 20 - Math.min(...ys) : Math.max(0, 20 - Math.min(...ys))) : 0;
    if (!sx && !sy) return;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(ps))
      out[k] = Array.isArray(v?.path)
        ? { ...v, path: v.path.map((q) => [q[0] + sx, q[1] + sy]) }
        : v;
    this.set("pipe_settings", out);
    if (Array.isArray(c.buttons))
      this.set(
        "buttons",
        (c.buttons as HeatButton[]).map((b) =>
          Number.isFinite(b.x) && Number.isFinite(b.y)
            ? { ...b, x: Number(b.x) + sx, y: Number(b.y) + sy }
            : b,
        ),
      );
    if (Array.isArray(c.schema_marks))
      this.set(
        "schema_marks",
        c.schema_marks.map((m) => ({
          ...m,
          x: Number(m.x ?? 40) + sx,
          y: Number(m.y ?? 40) + sy,
        })),
      );
    this.saveParts(
      this.parts().map((p) => {
        const g = this.geo.get(p.id);
        return {
          ...p,
          x: Math.round((placed ? Number(p.x) : (g?.x ?? Number(p.x ?? 0))) + sx),
          y: Math.round((placed ? Number(p.y) : (g?.y ?? Number(p.y ?? 0))) + sy),
        };
      }),
    );
  }

  /** Uloží uzly části jen jako rozdíl proti výchozím (odebrané se označí). */
  private saveNodes(i: number, p: HeatPartConfig, list: NodeConfig[]): void {
    const base = defaultNodes(p.type);
    const own = list
      .map((n) => {
        const b = base.find((x) => x.id === n.id);
        if (!b) return n;
        const diff: Record<string, unknown> = { id: n.id };
        for (const k of ["side", "pos", "kind", "to", "name", "color"] as const) if (n[k] !== undefined && n[k] !== b[k]) diff[k] = n[k];
        return Object.keys(diff).length > 1 ? (diff as unknown as NodeConfig) : undefined;
      })
      .filter(Boolean) as NodeConfig[];
    const removed = base.filter((b) => !list.some((n) => n.id === b.id)).map((b) => ({ id: b.id, removed: true }) as unknown as NodeConfig);
    const all = [...own, ...removed];
    this.patchPart(i, { nodes: all.length ? all : undefined });
  }

  /**
   * Nastavení jednoho potrubí. Id propojení obsahuje tečky („tuv.cout>hp.ret“), proto se zapisuje celý
   * objekt pipe_settings, ne cesta s tečkami (připomínka 1: tažení potrubí se neukládalo).
   */
  private setPipe(id: string, patch: Record<string, unknown>): void {
    const all = { ...(this.hc.pipe_settings ?? {}) } as Record<string, Record<string, unknown>>;
    const next = { ...(all[id] ?? {}), ...patch };
    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
    if (Object.keys(next).length) all[id] = next;
    else delete all[id];
    this.set("pipe_settings", Object.keys(all).length ? all : undefined);
  }

  /**
   * Posun části (tažení nebo pole X / Y): uloží se polohy všech částí tak, jak je karta kreslí, a této
   * části nová. Schéma pak už nic nepřepočítává ani neořezává, takže nic neposkočí (připomínka 9).
   */
  /** Puštěná dlaždice zůstane, kde je, a sousedé uhnou (Bazén, koment 483); Topení a Energie beze změny. */
  /** Volba Zjednodušená / Vlastní v sekci Schéma; Bazén ji má nahoře jako Žádné / Potrubí / Obrázek (koment 484). */
  protected schemaKindChoice(): boolean {
    return true;
  }

  protected pushOnDrop(): boolean {
    return false;
  }

  /**
   * Puštěná dlaždice (koment 487): smí i za levý a horní okraj – celé schéma (dlaždice, ruční trasy a tlačítka)
   * se posune, aby byla 20 px od okraje. U Bazénu (pushOnDrop) sousedé uhnou doprava, jinak je odsune karta.
   */
  private placeTile(i: number, x: number, y: number, push: boolean): void {
    const parts = this.parts();
    const id = parts[i]?.id;
    if (!id || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const box = parts.map((p) => {
      const g = this.geo.get(p.id);
      return {
        p,
        x: p.id === id ? x : (g?.x ?? Number(p.x ?? 0)),
        y: p.id === id ? y : (g?.y ?? Number(p.y ?? 0)),
        w: g?.w ?? 140,
        h: g?.h ?? 140,
      };
    });
    const sx = Math.max(0, 20 - Math.min(...box.map((b) => b.x)));
    const sy = Math.max(0, 20 - Math.min(...box.map((b) => b.y)));
    for (const b of box) {
      b.x += sx;
      b.y += sy;
    }
    const moved = new Set(
      push
        ? pushApart(
            box,
            box.find((b) => b.p.id === id)!,
          ).map((b) => b.p.id)
        : [],
    );
    const ps = { ...(this.hc.pipe_settings ?? {}) } as Record<
      string,
      Record<string, unknown>
    >;
    let psChanged = false;
    for (const k of Object.keys(ps)) {
      const path = ps[k]?.path;
      if (!Array.isArray(path) || !path.length) continue;
      // Trasy dlaždic, které uhnuly, se nakreslí znovu (jinak by zůstaly kličky); ostatní se posunou se schématem.
      if (k.split(">").some((e) => moved.has(e.split(".")[0]))) {
        const rest = { ...ps[k] };
        delete rest.path;
        delete rest.via;
        if (Object.keys(rest).length) ps[k] = rest;
        else delete ps[k];
        psChanged = true;
      } else if (sx || sy) {
        ps[k] = {
          ...ps[k],
          path: (path as [number, number][]).map((q) => [q[0] + sx, q[1] + sy]),
        };
        psChanged = true;
      }
    }
    if (psChanged)
      this.set("pipe_settings", Object.keys(ps).length ? ps : undefined);
    if ((sx || sy) && Array.isArray(this.hc.buttons))
      this.set(
        "buttons",
        (this.hc.buttons as HeatButton[]).map((b) =>
          Number.isFinite(b.x) && Number.isFinite(b.y)
            ? { ...b, x: Number(b.x) + sx, y: Number(b.y) + sy }
            : b,
        ),
      );
    if ((sx || sy) && Array.isArray(this.hc.schema_marks))
      this.set(
        "schema_marks",
        this.hc.schema_marks.map((m) => ({
          ...m,
          x: Number(m.x ?? 40) + sx,
          y: Number(m.y ?? 40) + sy,
        })),
      );
    this.saveParts(
      box.map((b) => ({ ...b.p, x: Math.round(b.x), y: Math.round(b.y) })),
    );
  }

  private placePart(i: number, x: number, y: number): void {
    const parts = this.parts();
    const id = parts[i]?.id;
    if (!id || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const list = parts.map((p) => {
      const g = this.geo.get(p.id);
      if (p.id === id) return { ...p, x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) };
      // Ostatní části v souřadnicích, jak je karta kreslí (po oříznutí prázdného okraje). Dřív zůstaly
      // uložené polohy a posunutá část odskočila o šířku okraje (dávka A, bod 3: TČ, wallbox, baterie).
      if (g) return { ...p, x: g.x, y: g.y };
      return p;
    });
    this.saveParts(list);
  }

  protected get hc(): HeatingCardConfig {
    return (this.config ?? {}) as HeatingCardConfig;
  }

  protected get cfg(): ModeCardConfig {
    return this.hc as ModeCardConfig;
  }

  // Šířky podle podoby (připomínka 166): schéma od poloviny, ostatní podoby užší.
  protected minWidth(): CardWidth {
    return heatMinWidth(this.hc);
  }

  // Vzhled jen s tím, co karta má (připomínky 25. 11. 2026): bez posuvníků, hlavní ikony a předvoleb.
  protected appearanceGroups(): TokenGroup[] {
    // Ikony (návrh 13, bod 5): jako ostatní karty; hlavní ikonu karta nemá, ikony částí a tlačítek jsou u nich.
    return ["colors", "shape", "font", "effects", "icons", "switches"];
  }

  /** Vzhled → Ikony: ikony v záhlaví Barevné / Bez barev (dřív Obsah → Záhlaví, návrh 13, bod 5). */
  protected extraIcons(): TemplateResult {
    const t = (k: string) => this.t(k);
    return segmentedField<string>({ label: t("heat.ed_header_icons"), value: this.hc.header_icons ?? "color", options: [{ value: "color", label: t("heat.header_icons_color") }, { value: "plain", label: t("heat.header_icons_plain") }], onChange: (v) => this.set("header_icons", v === "color" ? undefined : v) });
  }

  protected fontText(id: string): TemplateResult | undefined {
    // Názvy dlaždic (připomínka 131): nejdřív texty názvů, pak písmo.
    if (id === "part_name" || id === "row_name")
      return html`${this.parts().map((p, i) => textField({ label: `${i + 1}. ${this.t(`heat.type_${p.type}`)}`, value: p.name, placeholder: this.t(`heat.type_${p.type}`), onChange: (v) => this.patchPart(i, { name: v || undefined }) }))}`;
    if (id !== "subtitle") return undefined;
    return textField({ label: this.t("heat.ed_subtitle_text"), value: this.hc.subtitle, note: this.t("heat.ed_subtitle_auto"), onChange: (v) => this.set("subtitle", v || undefined) });
  }

  protected textSpecs(): TextSpec[] {
    // Podtitul jen v podobě Zjednodušená, kde ho karta ukazuje (připomínka 147).
    const rows = this.view === "list";
    return HEATING_TEXT_SPECS.filter((s) => (s.id !== "subtitle" || this.view === "compact") && ((s.id !== "part_name" && s.id !== "part_line") || this.view === "schema" || this.variant === "tiles" || this.variant === "flow") && (!s.id.startsWith("row_") || rows));
  }

  /** Vzhled → Barvy: pozadí všech dlaždic místo Pozadí vybrané položky (připomínky 143, 145). */
  protected highlightField(): TemplateResult {
    const c = this.hc;
    // Pozadí vybrané položky jako u ostatních karet (1. 12. 2026).
    return html`${this.tileBgField((k) => this.t(k), c.part_background ?? "default", c.part_bg_color, false, (mode, color) => {
      this.set("part_background", mode === "default" ? undefined : mode);
      this.set("part_bg_color", color);
    })}${super.highlightField()}`;
  }

  /** Energie (návrh 14, bod 3; komenty O165, O166): Obsah › Prvky karty (zobrazit / skrýt) a Pořadí částí karty (⠿). */
  private cardPartsEditor(): TemplateResult {
    const t = (k: string) => this.t(k);
    const c = this.hc as typeof this.hc & { part_order?: string[]; elements?: Record<string, boolean>; energy_graph?: { show?: boolean } };
    const base = ["header", "schema", "graph", "modes", "buttons"];
    const saved = Array.isArray(c.part_order) ? c.part_order.filter((k) => base.includes(k)) : [];
    const order = [...saved, ...base.filter((k) => !saved.includes(k))];
    const name = (k: string) => t(`heat.cpart_${k}`);
    const el = (k: string, v: boolean) => this.set(`elements.${k}`, v ? undefined : false);
    return html`${switchField({ label: name("header"), checked: c.elements?.header !== false, onChange: (v) => el("header", v) })}
      ${switchField({ label: t("heat.ed_tags_title"), checked: c.tags === true, hint: t("heat.ed_tags_hint"), onChange: (v) => this.set("tags", v || undefined) })}
      ${switchField({ label: name("schema"), checked: c.elements?.schema !== false, onChange: (v) => el("schema", v) })}
      ${switchField({ label: name("graph"), checked: !!c.energy_graph?.show, onChange: (v) => this.set("energy_graph.show", v || undefined) })}
      ${switchField({ label: name("buttons"), checked: c.buttons_show !== false && c.flow_buttons !== false, onChange: (v) => (this.set("flow_buttons", undefined), this.set("buttons_show", v ? undefined : false)) })}
      <p class="group-title">${t("editor.order")}</p>
      <vi-action-list
        fixed
        .items=${order.map((k) => ({ name: name(k) }))}
        .labels=${{ move: t("editor.item_move"), remove: "", open: "" }}
        @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
          const next = [...order];
          const [x] = next.splice(e.detail.from, 1);
          next.splice(e.detail.to, 0, x);
          this.set("part_order", next.join() === base.join() ? undefined : next);
        }}
      ></vi-action-list>`;
  }

  /** Vzhled → Pozadí schématu (27. 11. 2026): výchozí, sklo, vlastní barva, žádné. */
  protected appearanceTail(): TemplateResult | typeof nothing {
    // Ve schématu Vlastní (obrázek) se pozadí schématu neuplatní (návrh 12).
    if (this.view !== "schema" || this.isImg()) return nothing;
    const c = this.hc;
    const mode = c.schema_background ?? "default";
    return html`<details class="subsec">
      <summary><span>${this.t("heat.ed_schema_bg")}</span></summary>
      ${segmentedField<string>({ label: this.t("heat.ed_schema_bg"), value: mode, options: ["default", "glass", "color", "none"].map((x) => ({ value: x, label: this.t(`heat.sbg_${x}`) })), onChange: (v) => {
        this.set("schema_background", v === "default" ? undefined : v);
        if (v !== "color") this.set("schema_bg_color", undefined);
      } })}
      <span class="hint">${this.t(`heat.sbg_${mode}_hint`)}</span>
      ${mode === "color" ? colorField({ label: this.t("heat.ed_schema_bg_color"), value: c.schema_bg_color, inherited: "#1d2030", clearLabel: this.t("editor.use_default"), onChange: (v) => this.set("schema_bg_color", v) }) : nothing}
    </details>`;
  }

  /** Vzhled → Tvar karty: jen tvary, které karta má, a tvar dlaždic (připomínka 146). */
  protected hiddenTokens(): TokenName[] {
    return ["radius-preset"];
  }

  protected shapeExtra(): TemplateResult {
    return html`${segmentedField<string>({ label: this.t("heat.ed_tile_shape"), value: this.hc.tile_shape ?? "round", options: (["square", "soft", "round"] as const).map((x) => ({ value: x, label: this.t(`heat.tile_shape_${x}`) })), onChange: (v) => this.set("tile_shape", v === "round" ? undefined : v) })}
      ${this.view === "schema" && !this.isImg() ? numberField({ label: this.t("heat.ed_value_gap"), value: this.hc.value_gap, min: 0, max: 40, step: 2, placeholder: 0, hint: this.t("heat.ed_value_gap_hint"), onChange: (v) => this.set("value_gap", v || undefined) }) : nothing}`;
  }

  /** Pozadí dlaždice: 5 voleb, u Podle stavu a Vlastní barva výběr barvy (připomínka 143). */
  private tileBgField(t: (k: string) => string, mode: string, color: string | undefined, part: boolean, onChange: (mode: string, color: string | undefined) => void): TemplateResult {
    const opts = ["default", "glass", "state", "none", "color"];
    return html`${segmentedField<string>({ label: t(part ? "heat.ed_tile_bg" : "heat.ed_tiles_bg"), value: mode, options: opts.map((x) => ({ value: x, label: t(`heat.tbg_${x}`) })), onChange: (v) => onChange(v, v === "state" || v === "color" ? color : undefined) })}
      <span class="hint">${t(part ? (mode === "default" ? "heat.tbg_default_part_hint" : `heat.tbg_${mode}_hint`) : `heat.tbg_${mode}_hint`)}</span>
      ${mode === "state" || mode === "color"
        ? colorField({ label: t(mode === "state" ? "heat.ed_tile_bg_lit" : "heat.ed_tile_bg_color"), value: color, inherited: mode === "state" ? "#ffa726" : "#2a2c33", preview: mode === "state" ? String(tv("color-heat")) : undefined, clearLabel: t("editor.use_default"), onChange: (v) => onChange(mode, v) })
        : nothing}`;
  }

  /** Druhy částí, které jde přidat (karta Energie má své). */
  /** Druh nového uzlu přidaného podržením na kraji dlaždice (Rekuperace: jako nejbližší uzel na téže straně). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected newNodeKind(_nodes: NodeConfig[], _side: NodeConfig["side"], _pos: number): PipeKind {
    return "s";
  }

  /** Druhy potrubí na výběr u uzlu. */
  protected nodeKinds(): PipeKind[] {
    return ["s", "r", "w", "c"];
  }

  protected partTypes(): PartType[] {
    return TYPES;
  }

  protected hasMainIcon(): boolean {
    return false;
  }

  /** Přepínač Hlavní ikona: dlaždice je jen ve zjednodušené a minimalistické podobě (21. 12. 2026). */
  protected mainIconShown(): boolean {
    return this.view === "compact" || this.view === "minimal";
  }

  protected switchRulesLabel(): undefined {
    return undefined;
  }

  protected hasPresetBlock(): boolean {
    return false;
  }

  protected sectionIds(): SectionId[] {
    // Okna a Ekvitermní křivka jen v YAML (připomínky 42, 43),
    // Chování bez hlavního tlačítka nemá co nastavit (připomínka 44).
    // Topení: Chování jen s „Ovládat smí jen vybraní“ (návrh 48).
    const own = this.allowedField() !== nothing;
    return ["schema", "content", ...(own ? (["behavior"] as SectionId[]) : []), "appearance", "layout", "advanced"];
  }

  private parts(): HeatPartConfig[] {
    return Array.isArray(this.hc.parts) ? this.hc.parts : [];
  }

  private saveParts(list: HeatPartConfig[]): void {
    this.set("parts", list);
  }

  private patchPart(i: number, patch: Partial<HeatPartConfig>): void {
    const list = this.parts().map((p, j) => {
      if (j !== i) return p;
      const next = { ...p, ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === "") delete next[k];
      return next as unknown as HeatPartConfig;
    });
    this.saveParts(list);
  }

  /**
   * Seznamy pod schématem na PC (komenty 510, 511): Dlaždice, Potrubí, Tlačítka, Pilulky. Klepnutí na
   * položku ve schématu ji tu rozbalí; rozbalení v seznamu ji vybere ve schématu.
   */
  private fsPipeLists(): TemplateResult {
    const t = (k: string) => this.t(k);
    const parts = this.parts();
    const links = this.pipeLinks();
    const btns = (
      (Array.isArray(this.hc.buttons) ? this.hc.buttons : []) as HeatButton[]
    )
      .map((b, k) => ({ b, k }))
      .filter(({ b }) => b?.place === "schema");
    const pills = this.hc.schema_marks ?? [];
    const selTile = this.schTile ?? this.schNode?.part;
    const pick = (
      what: "tile" | "pipe" | "btn" | "sm",
      id: string | number,
    ) => {
      this.schNone();
      if (what === "tile") {
        this.schTile = String(id);
        this.fsCard?.selectTile(this.schTile);
      } else if (what === "pipe") {
        this.schSel = String(id);
        this.fsCard?.selectPipe(this.schSel);
      } else if (what === "btn") {
        this.schBtn = Number(id);
        this.fsCard?.selectBtn(this.schBtn);
      } else {
        this.schSm = String(id);
        this.fsCard?.selectSm(this.schSm);
      }
      this.requestUpdate();
    };
    const col = (
      key: "tiles" | "pipes" | "sbtns" | "pills",
      title: string,
      n: number,
      sel: boolean,
      body: unknown,
    ) =>
      html`<details
        class="subsec"
        ?open=${this.fsOpen[key] || sel}
        @toggle=${(e: Event) => {
          if (e.target === e.currentTarget)
            this.fsOpen[key] = (e.target as HTMLDetailsElement).open;
        }}
      >
        <summary><span>${title}</span><small>${n}</small></summary>
        ${body}
      </details>`;
    const tiles = parts.map((p, i) =>
      listRow({
        icon: p.icon || TYPE_ICON[p.type],
        name: p.name ?? t(`heat.type_${p.type}`),
        open: selTile === p.id,
        onToggle: (o) => {
          if (o && selTile !== p.id) pick("tile", p.id);
        },
        remove: {
          label: t("heat.ed_remove"),
          onRemove: () => {
            this.remember();
            this.saveParts(this.parts().filter((_, j) => j !== i));
          },
        },
        body: html`${this.tileEditor(i, p)}${this.partEditor(i, p)}`,
      }),
    );
    const pipes = links.map((l) =>
      listRow({
        name: this.pipeName(l),
        open: this.schSel === linkId(l),
        onToggle: (o) => {
          if (o && this.schSel !== linkId(l)) pick("pipe", linkId(l));
        },
        body: this.pipeGroup(l),
      }),
    );
    const bl = btns.map(({ b, k }) =>
      listRow({
        icon: b.icon,
        name:
          b.name ||
          (b.entity
            ? String(
                this.hass?.states?.[b.entity]?.attributes?.friendly_name ??
                  b.entity,
              )
            : t("heat.add_button")),
        open: this.schBtn === k,
        onToggle: (o) => {
          if (o && this.schBtn !== k) pick("btn", k);
        },
        remove: {
          label: t("heat.ed_remove"),
          onRemove: () => {
            this.schNone();
            this.schBtn = k;
            this.schDelete();
          },
        },
        body: this.buttonEd(k),
      }),
    );
    const pl = pills.map((m, i) =>
      listRow({
        name:
          m.name ||
          (m.entity
            ? String(
                this.hass?.states?.[m.entity]?.attributes?.friendly_name ??
                  m.entity,
              )
            : `${t("heat.add_mark")} ${i + 1}`),
        open: this.schSm === m.id,
        onToggle: (o) => {
          if (o && this.schSm !== m.id) pick("sm", m.id);
        },
        remove: {
          label: t("heat.ed_remove"),
          onRemove: () => {
            this.schNone();
            this.schSm = m.id;
            this.schDelete();
          },
        },
        body: this.markFields(m, (patch) => this.patchSm(m.id, patch), [
          { value: "", label: t("heat.img_entity_own") },
        ]),
      }),
    );
    const add = (v: string, label: string) =>
      html`<div class="row-buttons">
        <button type="button" class="secondary" @click=${() => this.schAdd(v)}>
          ＋ ${label}
        </button>
      </div>`;
    return html`<div class="ifs-lists wide">
      ${col("tiles", t("heat.sch_tiles"), parts.length, !!selTile, html`${tiles}`)}
      ${col("pipes", t("heat.ed_pipes"), links.length, !!this.schSel, html`<span class="hint">${t("heat.ed_preview_hint")}</span>${pipes}${add("pipe", t("heat.add_pipe"))}`)}
      ${col("sbtns", t("heat.img_buttons"), btns.length, this.schBtn !== undefined, html`${bl}${add("button", t("heat.add_button"))}`)}
      ${col("pills", t("heat.img_pills"), pills.length, !!this.schSm, html`${pl}${add("mark", t("heat.add_mark"))}`)}
    </div>`;
  }

  /** ＋ Přidat v úpravách schématu (koment 505 e; dřív Přidat položku schématu, komenty 496–502). */
  private addPartPick(): TemplateResult {
    const t = (k: string) => this.t(k);
    return html`<select
      class="sadd"
      aria-label=${t("heat.add")}
      @change=${(e: Event) => {
        const el = e.target as HTMLSelectElement;
        const v = el.value;
        el.value = "";
        this.schAdd(v);
      }}
    >
      <option value="" selected>＋ ${t("heat.add")}</option>
      <optgroup label=${t("heat.add_tiles")}>
        ${this.partTypes()
          .filter((x) => x !== "label")
          .map((x) => html`<option value=${x}>${t(`heat.type_${x}`)}</option>`)}
      </optgroup>
      <option value="node">${t("heat.add_node")}</option>
      <option value="pipe">${t("heat.add_pipe")}</option>
      <option value="button">${t("heat.add_button")}</option>
      <option value="mark">${t("heat.add_mark")}</option>
      <option value="label">${t("heat.add_label")}</option>
    </select>`;
  }

  private patchSm(id: string, patch: Partial<ImgMark>): void {
    const l = this.hc.schema_marks ?? [];
    this.set(
      "schema_marks",
      l.map((m) =>
        m.id === id
          ? (Object.fromEntries(
              Object.entries({ ...m, ...patch }).filter(
                ([, v]) => v !== undefined && v !== "",
              ),
            ) as unknown as ImgMark)
          : m,
      ),
    );
  }

  private addPart(type: PartType): void {
    const ids = new Set(this.parts().map((p) => p.id));
    let n = 1;
    while (ids.has(`${type}${n}`)) n++;
    const p: HeatPartConfig = { id: `${type}${n}`, type, icon: TYPE_ICON[type] };
    if (type === "dhw") p.temp_color = { on: true, smooth: true };
    // Nová část se nerozbalí (připomínka 60).
    this.saveParts([...this.parts(), p]);
    // Vlastní Řada hodnot: nová dlaždice se přidá i do ní (připomínka 174).
    const mi = this.hc.mini_items;
    if (Array.isArray(mi) && mi.length && mi.length < 6 && type !== "valve" && type !== "label") this.set("mini_items", [...mi, { part: p.id }]);
  }

  /**
   * Přesun dlaždice v seznamu tažením (připomínka 160). Pořadí jinde (dlaždice v řadě, řádky,
   * ikony pod kruhem, tok tepla) se nezmění: dosavadní výchozí pořadí se nejdřív uloží.
   */
  private reorderParts(from: number, to: number): void {
    if (from === to) return;
    const ids = this.parts().filter((q) => q.type !== "valve").map((q) => q.id);
    const c = this.hc;
    this.remember();
    if (!Array.isArray(c.compact_order)) this.set("compact_order", ids);
    if (!Array.isArray(c.list_order)) this.set("list_order", this.parts().map((q) => q.id));
    if (!Array.isArray(c.mini_parts)) this.set("mini_parts", this.parts().filter((q) => q.type === "dhw" || q.type === "buffer" || q.type === "house").slice(0, 4).map((q) => q.id));
    if (!Array.isArray(c.flow) || !c.flow.length) {
      const rank = (t: string) => ["source", "booster", "dhw", "buffer", "house"].indexOf(t);
      this.set("flow", this.parts().filter((q) => rank(q.type) >= 0).sort((a, b) => rank(a.type) - rank(b.type)).map((q) => ({ part: q.id })));
    }
    const list = [...this.parts()];
    const [x] = list.splice(from, 1);
    list.splice(to, 0, x);
    this.saveParts(list);
  }

  private fieldRow(label: string, f: HeatField | undefined, onChange: (f: HeatField | undefined) => void, withMap = false, extra?: unknown, textSize?: number): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const set = (patch: Partial<HeatField>) => {
      const next = { ...(f ?? {}), ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === "") delete next[k];
      onChange(Object.keys(next).length ? (next as HeatField) : undefined);
    };
    return html`<div class="group">
      <p class="group-head">${label}</p>
      ${entityField({ hass: this.hass, label: t("editor.entity"), value: f?.entity, onChange: (v) => set({ entity: v || undefined }) })}
      ${f?.entity && extra ? extra : nothing}
      ${f?.entity && !extra
        ? html`${textField({ label: t("heat.ed_unit"), value: f.unit, placeholder: String(this.hass?.states?.[f.entity]?.attributes?.unit_of_measurement ?? ""), onChange: (v) => set({ unit: v || undefined }) })}
            ${numberField({ label: t("heat.ed_decimals"), value: f.decimals, min: 0, max: 3, step: 1, placeholder: t("graph.auto"), onChange: (v) => set({ decimals: v }) })}
            ${textField({ label: t("heat.ed_text"), value: f.text, placeholder: "{state}", onChange: (v) => set({ text: v || undefined }) })}
            ${textSize ? numberField({ label: t("heat.ed_text_size"), value: f.size, min: 6, max: 60, step: 0.5, placeholder: textSize, onChange: (v) => set({ size: v }) }) : nothing}
            ${textSize && withMap ? colorField({ label: t("heat.ed_line_color"), value: f.color, inherited: t("editor.use_default"), preview: String(tv("color-text")), clearLabel: t("editor.use_default"), onChange: (v) => set({ color: v || undefined }) }) : nothing}
            ${withMap ? textField({ label: t("heat.ed_map"), value: mapText(f.map), example: "on=komfort, off=úspora", hint: t("heat.ed_map_hint"), onChange: (v) => set({ map: parseMap(v) }) }) : nothing}
            ${withMap ? textField({ label: t("heat.ed_colors"), value: mapText(f.colors), example: "on=#ffa726, off=#3fcf7a", onChange: (v) => set({ colors: parseMap(v) }) }) : nothing}
            ${withMap ? this.lineIcons(f, set) : nothing}`
        : nothing}
    </div>`;
  }

  /** Potvrzení zvlášť pro zapnutí a vypnutí s vlastními texty (sdílený díl, připomínky 70, 71). */
  private confirmRow(value: ConfirmConfig, name: string, onChange: (c: ConfirmConfig | false) => void): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    return html`<div class="group">${confirmField({
      t,
      value,
      keys: ["turn_on", "turn_off"],
      defaults: { turn_on: t("heat.confirm_on", { name: "{name}" }), turn_off: t("heat.confirm_off", { name: "{name}" }), change: "" },
      hint: t("heat.ed_confirm_text_hint"),
      preview: (x) => x.replace(/\{name\}/g, name),
      // Bez potvrzení se uloží false (prázdný objekt by editor smazal a platilo by výchozí „obojí“).
      onChange: (c) => onChange(c && (c.turn_on || c.turn_off) ? c : false),
    })}</div>`;
  }

  /**
   * Řádek: Text / Ikona / Obojí a ikona pro každý stav výběrem (připomínky 68, 69).
   * Stavy: přejmenované (map), možnosti entity, zapnuto / vypnuto a „jiný stav“ (*).
   */
  private lineIcons(f: HeatField, set: (patch: Partial<HeatField>) => void): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = f.entity ? this.hass?.states?.[f.entity] : undefined;
    const domain = f.entity?.split(".")[0] ?? "";
    const opts = Array.isArray(st?.attributes?.options) ? (st!.attributes.options as unknown[]).map(String) : [];
    const onOff = ["binary_sensor", "switch", "input_boolean", "light", "fan"].includes(domain) ? ["on", "off"] : [];
    const states = [...new Set([...Object.keys(f.map ?? {}), ...opts, ...onOff, ...Object.keys(f.icons ?? {}).filter((k) => k !== "*"), "*"])];
    const icons = f.icons ?? {};
    const put = (k: string, v: string) => {
      const next = { ...icons };
      if (v) next[k] = v;
      else delete next[k];
      set({ icons: Object.keys(next).length ? next : undefined });
    };
    return html`${segmentedField<string>({ label: t("heat.ed_line_show"), value: f.show ?? "both", options: (["text", "icon", "both"] as const).map((x) => ({ value: x, label: t(`heat.line_show_${x}`) })), onChange: (v) => set({ show: v === "both" ? undefined : (v as HeatField["show"]) }) })}
      ${f.show !== "text"
        ? html`${states.length > 1 ? html`<p class="group-head">${t("heat.ed_icons")}</p>` : nothing}
            ${states.map((k) => iconField({ hass: this.hass, label: k === "*" ? t(states.length > 1 ? "heat.ed_icon_other" : "heat.ed_icon") : f.map?.[k] ? `${f.map[k]} (${k})` : k, value: icons[k], onChange: (v) => put(k, v || "") }))}`
        : nothing}`;
  }

  private actionRow(label: string, value: HaAction | undefined, def: string, onChange: (v: HaAction | undefined) => void): TemplateResult {
    return actionField({ t: (k, v) => this.t(k, v), hass: this.hass, label, value, defaultLabel: def, onChange });
  }

  private nodesEditor(i: number, p: HeatPartConfig): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const nodes = partNodes(p.type, p.nodes);
    const targets = this.parts()
      .filter((q) => q.id !== p.id)
      .flatMap((q) => partNodes(q.type, q.nodes).map((n) => ({ value: `${q.id}.${n.id}`, label: `${q.name ?? t(`heat.type_${q.type}`)} · ${n.name ?? nodeName(t, n.id)}` })));
    const save = (list: NodeConfig[]) => this.saveNodes(i, p, list);
    const upd = (j: number, patch: Partial<NodeConfig>) => save(nodes.map((n, k) => (k === j ? { ...n, ...patch } : n)));
    return html`<span class="hint">${t("heat.ed_nodes_hint")}</span>
      ${nodes.map(
        (n, j) => html`<div class="group node">
          <p class="group-head node-head"><span class="node-dot" style=${`--_nc:${nodeColor(n, j)}`}></span>${n.name ?? nodeName(t, n.id)}</p>
          ${textField({ label: t("heat.ed_node_name"), value: n.name, placeholder: nodeName(t, n.id), onChange: (v) => upd(j, { name: v || undefined }) })}
          ${colorField({ label: t("heat.ed_node_color"), value: n.color, inherited: NODE_COLORS[j % NODE_COLORS.length], clearLabel: t("editor.use_default"), onChange: (v) => upd(j, { color: v }) })}
          ${segmentedField<string>({ label: t("heat.ed_node_kind"), value: n.kind ?? "s", options: this.nodeKinds().map((k) => ({ value: k, label: t(`heat.kind_${k}`) })), onChange: (v) => upd(j, { kind: v as NodeConfig["kind"] }) })}
          ${selectField({ label: t("heat.ed_node_to"), value: n.to ?? "auto", options: [{ value: "auto", label: t("heat.to_auto") }, { value: "none", label: t("heat.to_none") }, ...targets.map((x) => ({ value: x.value, label: `→ ${x.label}` }))], onChange: (v) => upd(j, { to: v }) })}
          <button type="button" class="secondary" @click=${() => save(nodes.filter((_, k) => k !== j))}>${t("heat.ed_node_remove")}</button>
        </div>`,
      )}
      <div class="row-buttons">
        <button type="button" class="secondary" @click=${() => save([...nodes, { id: `n${nodes.length + 1}`, side: "t", pos: 0.5, kind: "s", to: "none" }])}>${t("heat.ed_node_add")}</button>
        <button type="button" class="secondary" @click=${() => this.patchPart(i, { nodes: undefined })}>${t("heat.ed_nodes_reset")}</button>
      </div>`;
  }

  /** Štítek (připomínka 159): hodnota entity nebo vlastní text, ikona, písmo, barvy, pozadí a akce podle stavu. */
  private labelEditor(i: number, p: HeatPartConfig): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const set = (patch: Partial<HeatPartConfig>) => this.patchPart(i, patch);
    const sub = (title: string, content: unknown, open = false) => html`<details class="subsec" ?open=${open}><summary><span>${title}</span></summary>${content}</details>`;
    const show = p.value?.show ?? "both";
    return html`<div class="part-body">
      <span class="hint">${t("heat.ed_label_hint")}</span>
      ${this.fieldRow(t("heat.ed_value"), p.value, (f) => set({ value: f }), true)}
      ${textField({ label: t("heat.ed_label_name"), value: p.name, hint: t("heat.ed_label_name_hint"), onChange: (v) => set({ name: v || undefined }) })}
      ${show === "text" ? nothing : iconField({ hass: this.hass, label: t("heat.ed_icon"), value: p.icon, placeholder: TYPE_ICON.label, onChange: (v) => set({ icon: v || undefined }) })}
      ${show === "text" ? nothing : html`<span class="hint">${t("heat.ed_label_icon_hint")}</span>`}
      ${sub(
        t("heat.ed_look"),
        html`${numberField({ label: t("heat.ed_label_size"), value: p.text_size, min: 10, max: 48, step: 1, placeholder: 16, onChange: (v) => set({ text_size: v === 16 ? undefined : v }) })}
          ${colorField({ label: t("heat.ed_label_color"), value: p.text_color, inherited: t("editor.use_default"), preview: String(tv("color-text")), clearLabel: t("editor.use_default"), onChange: (v) => set({ text_color: v }) })}
          ${show === "text" ? nothing : colorField({ label: t("heat.ed_label_icon_color"), value: p.icon_color, inherited: t("editor.use_default"), preview: String(tv("color-text")), clearLabel: t("editor.use_default"), onChange: (v) => set({ icon_color: v }) })}
          ${this.tileBgField(t, p.bg_mode ?? (p.bg ? "color" : "default"), p.bg, true, (mode, color) => set({ bg_mode: mode === "default" ? undefined : (mode as HeatPartConfig["bg_mode"]), bg: color }))}
          ${this.runFields({ title: t("heat.ed_run"), run: p.run, mode: p.run_mode, stateLabel: t("heat.ed_run_state"), stateHint: t("heat.ed_run_hint"), modeLabel: t("heat.run_mode"), save: (run, run_mode) => set({ run, run_mode }) })}
          <span class="hint">${t("heat.ed_label_run_hint")}</span>
          <details class="subsec"><summary><span>${t("looks.rules_title")}</span></summary>${this.partRules(p)}</details>`,
      )}
      ${sub(
        t("editor.gestures"),
        html`${this.actionRow(t("heat.ed_tap"), p.tap_action, t("tap.more-info"), (v) => set({ tap_action: v, tap_window: undefined }))}
          ${this.actionRow(t("heat.ed_hold"), p.hold_action, t("tap.none"), (v) => set({ hold_action: v, hold_window: undefined }))}`,
      )}
      <div class="row-buttons">
        <button type="button" class="secondary danger" @click=${() => this.saveParts(this.parts().filter((_, j) => j !== i))}>${t("heat.ed_remove")}</button>
      </div>
    </div>`;
  }

  /** Schéma Vlastní: obrázek, ztmavení, seznam cest a hodnot (kreslí se v náhledu karty). */
  private uploadState: "" | "busy" | "error" = "";

  /** Nahrání obrázku z počítače nebo telefonu do HA (nahrávání obrázků HA, adresa /api/image/serve/…). */
  private upload(onPick: (v: string) => void): void {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/gif";
    input.addEventListener("change", () => void this.send(input.files?.[0], onPick));
    input.click();
  }

  private async send(file: File | undefined, onPick: (v: string) => void): Promise<void> {
    if (!file) return;
    this.uploadState = "busy";
    this.requestUpdate();
    const body = new FormData();
    body.append("file", file);
    const res = await this.hass?.fetchWithAuth?.("/api/image/upload", { method: "POST", body }).catch(() => undefined);
    const id = res?.ok ? ((await res.json().catch(() => undefined)) as { id?: string } | undefined)?.id : undefined;
    this.uploadState = id ? "" : "error";
    if (id) onPick(`/api/image/serve/${id}/original`);
    this.requestUpdate();
  }

  /** Výběr obrázku jedním ťuknutím (Média, složka www) a nahrání – Obrázková karta i schémata. */
  protected pickImage(value: string | undefined, onPick: (v: string) => void): TemplateResult {
    const list = value?.startsWith("media-source://") ? [value] : [];
    return html`<vi-media-folders
        files
        single
        .hass=${this.hass}
        .value=${list}
        @folders-changed=${(e: CustomEvent<{ value: string[] }>) => onPick(e.detail.value[0] ?? "")}
      ></vi-media-folders>
      <button type="button" class="secondary" ?disabled=${this.uploadState === "busy"} @click=${() => this.upload(onPick)}>
        ⬆ ${this.t(this.uploadState === "busy" ? "picture.ed_uploading" : "picture.ed_upload")}
      </button>
      ${this.uploadState === "error" ? html`<span class="hint" role="alert">${this.t("picture.ed_upload_error")}</span>` : nothing}`;
  }

  /** Cesta napsaná ručně: znaky, které by rozbily CSS, pryč (soubor z Médií se nechá celý). */
  private cleanPath(v: string): string | undefined {
    const s = v.trim();
    return (s.startsWith("media-source://") ? s : s.replace(/["'()<>\\]/g, "")) || undefined;
  }

  protected imageEditor(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const c = this.hc;
    return html`
      ${textField({ label: t("heat.img_path"), value: c.image, placeholder: "/local/", onChange: (v) => this.set("image", this.cleanPath(v)) })}
      <span class="hint">${t("heat.img_path_hint")}</span>
      ${this.pickImage(c.image, (v) => this.set("image", v || undefined))}
      ${numberField({ label: t("heat.img_dim"), value: c.image_dim !== undefined ? Math.round(c.image_dim * 100) : undefined, min: 0, max: 80, step: 5, placeholder: 0, onChange: (v) => this.set("image_dim", v ? v / 100 : undefined) })}
      ${this.imageLitAllowed()
        ? html`${textField({ label: t("heat.img_on_path"), value: c.image_on, placeholder: "/local/", onChange: (v) => this.set("image_on", this.cleanPath(v)) })}
            ${this.pickImage(c.image_on, (v) => this.set("image_on", v || undefined))}
            ${entityField({ hass: this.hass, label: t("heat.img_on_entity"), value: c.image_on_entity, domains: ["light", "switch", "input_boolean", "sensor"], onChange: (v) => this.set("image_on_entity", v || undefined) })}
            <span class="hint">${t("heat.img_on_hint")}</span>`
        : nothing}
    `;
  }

  /** Cesty toku na obrázku (Obrázková karta je nenabízí). */
  protected flowsAllowed(): boolean {
    return true;
  }

  /** Fotka „rozsvíceno“ podle entity (návrh 36, bod 3); zatím jen Bazén (Energie beze změny). */
  protected imageLitAllowed(): boolean {
    return false;
  }

  /** Panel ⚙ v celé obrazovce (návrh 15): nastavení vybrané cesty nebo hodnoty, stejná pole jako v seznamech. */
  private imgPanel(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const c = this.hc;
    const flows = Array.isArray(c.flows) ? c.flows : [];
    const marks = Array.isArray(c.marks) ? c.marks : [];
    const parts = this.parts().filter((p) => p.type !== "label");
    const sums = [...new Set(parts.map((p) => p.type))].filter((ty) => parts.filter((p) => p.type === ty).length > 1);
    const partOpts = [
      { value: "", label: t("heat.img_entity_own") },
      ...sums.map((ty) => ({ value: `type:${ty}`, label: t("heat.img_sum", { what: t(`heat.type_${ty}`) }) })),
      ...parts.map((p) => ({ value: p.id, label: p.name ?? t(`heat.type_${p.type}`) })),
    ];
    const setFlow = (i: number, patch: Partial<ImgFlow>) => {
      const next = flows.map((f, j) => (j === i ? { ...f, ...patch } : f)).map((f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== "")) as unknown as ImgFlow);
      this.set("flows", next);
    };
    const st = imgEditState();
    const fi = flows.findIndex((f) => f.id === st.sel);
    const m = marks.find((x) => x.id === st.msel);
    const dev = m && this.isDeviceMark(m) ? this.parts().find((q) => q.id === m.part) : undefined;
    let title = "";
    let body: unknown;
    if (fi >= 0 && flows[fi].area) {
      title = `${t("heat.add_area")}: ${flows[fi].name || flows[fi].entity || ""}`;
      body = this.areaFields(flows[fi]);
    } else if (fi >= 0) {
      const f = flows[fi];
      title = `${t("heat.img_flow")}: ${f.name || (f.part ? partOpts.find((o) => o.value === f.part)?.label : f.entity) || f.id.replace(/^f/, "")}`;
      body = this.flowFields(f, fi, partOpts, setFlow);
    } else if (dev) {
      title = dev.name ?? t(`heat.type_${dev.type}`);
      body = this.devicePill(dev, true);
    } else if (m) {
      title = `${t("heat.img_mark")}: ${m.name || m.id.replace(/^m/, "")}`;
      body = this.markFields(m, (patch) => this.patchMark(m.id, patch), partOpts.filter((o) => !o.value || o.value.startsWith("type:")));
    } else body = html`<span class="hint">${t("heat.img_pick_hint")}</span>`;
    return html`<div class="ifs-panel">
      <div class="ifp-head">${title}</div>
      <div class="ifp-body">${body}</div>
      <div class="ifp-save"><button type="button" @click=${() => imgDeselect()}>✓ ${t("heat.img_save")}</button></div>
    </div>`;
  }

  /** Seznamy Cesty toku a Hodnoty na obrázku (v sekci Schéma i pod obrázkem v celé obrazovce, komentář 219). */
  protected imgLists(fs = false): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const c = this.hc;
    const flows = Array.isArray(c.flows) ? c.flows : [];
    const marks = Array.isArray(c.marks) ? c.marks : [];
    const parts = this.parts().filter((p) => p.type !== "label");
    const sums = [...new Set(parts.map((p) => p.type))].filter((ty) => parts.filter((p) => p.type === ty).length > 1);
    const partOpts = [
      { value: "", label: t("heat.img_entity_own") },
      ...sums.map((ty) => ({ value: `type:${ty}`, label: t("heat.img_sum", { what: t(`heat.type_${ty}`) }) })),
      ...parts.map((p) => ({ value: p.id, label: p.name ?? t(`heat.type_${p.type}`) })),
    ];
    const setFlow = (i: number, patch: Partial<ImgFlow>) => {
      const next = flows.map((f, j) => (j === i ? { ...f, ...patch } : f)).map((f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== "")) as unknown as ImgFlow);
      this.set("flows", next);
    };
    // Celá obrazovka: vybraná pilulka zařízení se nastaví tady (zařízení › Na obrázku), seznam zařízení tu není.
    const sel = fs ? marks.find((m) => m.id === imgEditState().msel && this.isDeviceMark(m)) : undefined;
    const dev = sel ? this.parts().find((q) => q.id === sel.part) : undefined;
    return html`${dev ? html`<p class="group-title">${dev.name ?? t(`heat.type_${dev.type}`)}</p>${this.devicePill(dev, true)}` : nothing}${this.flowsAllowed() || flows.some((f) => !f.area) ? this.imgFlowsEditor(flows, partOpts, setFlow, fs) : nothing}${this.areasAllowed() ? this.imgAreasEditor(flows, fs) : nothing}${this.imgMarksEditor(marks, partOpts, fs)}
      ${marks.length ? numberField({ label: t("heat.img_marks_size"), value: c.marks_size, min: 20, max: MARK_SIZE_MAX, step: 5, placeholder: 100, onChange: (v) => this.set("marks_size", v && v !== 100 ? v : undefined) }) : nothing}`;
  }

  /** Název ikony Vi (Ventilátor, Klapka…), jinak z jejího id. */
  private iconName(icon: string): string {
    const k = `heat.icon_${icon.replace(/^vi:/, "").replace(/-/g, "_")}`;
    const v = this.t(k);
    return v && v !== k ? v : iconTitle(icon);
  }

  /** Nápověda k cestě jako trubka: u Topení a Bazénu potrubí s vodou (návrh 47 bod 3). */
  protected ductHintKey(): string {
    return "heat.img_duct_hint_water";
  }

  /** Ikony Vi a obrázky v seznamu prvků (návrh 47: kromě hostitele s icons: false). */
  protected iconsOn(): boolean {
    return (this.config as { icons?: boolean } | undefined)?.icons !== false;
  }

  /** Plochy místností (jen Obrázková karta). */
  protected areasAllowed(): boolean {
    return false;
  }

  private areasOpen = false;

  private areaFields(f: ImgFlow): TemplateResult {
    const t = (k: string) => this.t(k);
    const put = (patch: Partial<ImgFlow>) => {
      const flows = Array.isArray(this.hc.flows) ? this.hc.flows : [];
      this.set("flows", flows.map((x) => (x.id === f.id ? (Object.fromEntries(Object.entries({ ...x, ...patch }).filter(([, v]) => v !== undefined && v !== "")) as unknown as ImgFlow) : x)));
    };
    return html`${textField({ label: t("heat.img_area_name"), value: f.name, onChange: (v) => put({ name: v || undefined }) })}
      ${entityField({ hass: this.hass, label: t("heat.img_area_entity"), value: f.entity, onChange: (v) => put({ entity: v || undefined }) })}
      ${colorField({ label: t("heat.img_area_color"), value: f.color, inherited: "#ffc86e", preview: "#ffc86e", clearLabel: t("editor.use_default"), onChange: (v) => put({ color: v }) })}
      ${this.actionRow(t("heat.ed_tap"), f.tap_action, f.entity ? t("heat.ed_tap_toggle") : t("tap.none"), (v) => put({ tap_action: v }))}
      ${this.actionRow(t("heat.ed_hold"), f.hold_action, f.entity ? t("tap.more-info") : t("tap.none"), (v) => put({ hold_action: v }))}`;
  }

  private imgAreasEditor(flows: ImgFlow[], fs: boolean): TemplateResult {
    const t = (k: string) => this.t(k);
    const st = imgEditState();
    const areas = flows.filter((f) => f.area);
    return html`<details class="subsec" ?open=${this.areasOpen || areas.some((f) => f.id === st.sel)} @toggle=${(e: Event) => {
      if (e.target === e.currentTarget) this.areasOpen = (e.target as HTMLDetailsElement).open;
    }}>
      <summary><span>${t("heat.img_areas")}</span><small>${areas.length}</small></summary>
      <span class="hint">${t("heat.img_area_hint")}</span>
      ${areas.map((f, i) => {
        const shown = st.sel === f.id;
        return listRow({
          cls: `irow ${shown ? "shown" : ""}`,
          drag: {
            label: t("editor.item_move"),
            index: i,
            count: areas.length,
            move: (a, b) => {
              this.remember();
              this.set("flows", [...flows.filter((x) => !x.area), ...moveItem(areas, a, b)]);
            },
          },
          name: f.name || String(this.hass?.states?.[f.entity ?? ""]?.attributes?.friendly_name ?? "") || `${t("heat.add_area")} ${i + 1}`,
          open: shown,
          onToggle: (o) => {
            if (o && !shown) setImgEdit(f.id, false);
          },
          body: this.areaFields(f),
          remove: {
            label: t("heat.ed_remove"),
            onRemove: () => {
              this.remember();
              if (shown) imgDeselect();
              this.set("flows", flows.filter((x) => x.id !== f.id));
            },
          },
        });
      })}
      ${fs ? nothing : html`<div class="row-buttons"><button type="button" class="secondary" @click=${() => {
        let n = 1;
        while (flows.some((f) => f.id === `a${n}`)) n++;
        const o = ((n - 1) % 4) * 6;
        this.remember();
        this.areasOpen = true;
        this.set("flows", [...flows, { id: `a${n}`, area: true, points: [[30 + o, 30 + o], [60 + o, 30 + o], [60 + o, 60 + o], [30 + o, 60 + o]] }]);
      }}>＋ ${t("heat.add_area")}</button></div>`}
    </details>`;
  }

  /** Barva podle prahu u hodnoty na obrázku (ze Senzoru): od hodnoty → barva. */
  private markThresholds(m: MarkRow, power: boolean, save: (th: Threshold[] | undefined) => void): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const list: Threshold[] = Array.isArray(m.thresholds) ? m.thresholds : [];
    const put = (i: number, patch: Partial<Threshold>) => save(list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    return html`<span class="hint">${t(power ? "heat.img_th_hint_power" : "heat.img_th_hint")}</span>
      ${list.map((x, i) => html`<div class="throw">
        ${numberField({ label: t("heat.img_th_from"), value: typeof x.value === "number" ? x.value : Number(x.value), step: power ? 0.1 : 1, placeholder: null, onChange: (v) => put(i, { value: v ?? 0 }) })}
        ${colorField({ label: t("heat.img_color"), value: x.color, inherited: "#3fcf7a", clearLabel: t("editor.use_default"), onChange: (v) => put(i, { color: v }) })}
        <button type="button" class="icon-btn" aria-label=${t("heat.ed_remove")} title=${t("heat.ed_remove")} @click=${() => save(list.filter((_, j) => j !== i).length ? list.filter((_, j) => j !== i) : undefined)}>×</button>
      </div>`)}
      <div class="row-buttons"><button type="button" class="secondary" @click=${() => save([...list, { value: list.length ? Number(list[list.length - 1].value) + (power ? 1 : 20) : 0, color: list.length ? "#3fcf7a" : "#ff5d5d" }])}>+ ${t("heat.img_th_add")}</button></div>`;
  }

  /** Nabití baterie pro dílky ikony (komenty O372, O375): první v „Co zobrazit“, i s nalezenou entitou. */
  private batterySocField(p: HeatPartConfig, set: (patch: Partial<HeatPartConfig>) => void): TemplateResult {
    const id = batterySoc((x) => (x ? this.hass?.states?.[x] : undefined), p)?.entity;
    const st = id ? this.hass?.states?.[id] : undefined;
    return html`<div class="group">
      <p class="group-head">${this.t("energy.ed_soc")}</p>
      ${entityField({ hass: this.hass, label: this.t("editor.entity"), value: p.soc, domains: ["sensor", "input_number", "number"], onChange: (v) => set({ soc: v || undefined }) })}
      ${st ? html`<span class="hint">✓ ${st.attributes?.friendly_name ?? id}: ${st.state} %</span>` : nothing}
      <span class="hint">${this.t("energy.ed_soc_hint")}</span>
    </div>`;
  }

  /** Návrh 19.3: barva ikony (5 dílků) a hodnoty baterie podle nabití; výchozí zapnuto, rozsahy v %. */
  private batteryColorEditor(p: HeatPartConfig, set: (patch: Partial<HeatPartConfig>) => void): TemplateResult {
    const t = (k: string) => this.t(k);
    const tc = tcOf(p);
    const put = (patch: Record<string, unknown>) => {
      const next = { ...p.temp_color, ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
      set({ temp_color: Object.keys(next).length ? (next as HeatPartConfig["temp_color"]) : undefined });
    };
    return html`${switchField({ label: t("heat.ed_bat_icon"), checked: !!tc.on, hint: t("heat.ed_bat_icon_hint"), onChange: (v) => put({ on: v ? undefined : false }) })}
      ${switchField({ label: t("heat.ed_tc_text"), checked: !!tc.text, onChange: (v) => put({ text: v ? undefined : false }) })}
      ${tc.text
        ? html`${tc.ranges.map((r, k) => html`<div class="pair">
              ${numberField({ label: t("heat.ed_bat_to"), value: r.to, min: 0, max: 100, placeholder: null, onChange: (v) => put({ ranges: tc.ranges.map((x, j) => (j === k ? { ...x, to: v ?? x.to } : x)) }) })}
              <vi-color-picker .label=${t("heat.ed_tc_color")} .value=${r.color} @value-changed=${(e: CustomEvent<{ value: string }>) => put({ ranges: tc.ranges.map((x, j) => (j === k ? { ...x, color: e.detail.value } : x)) })}></vi-color-picker>
            </div>`)}
            <div class="row-buttons">
              <button type="button" class="secondary" @click=${() => put({ ranges: [...tc.ranges, { to: 100, color: "#ffffff" }] })}>${t("heat.ed_tc_add")}</button>
              ${p.temp_color?.ranges ? html`<button type="button" class="secondary" @click=${() => put({ ranges: undefined })}>${t("editor.use_default")}</button>` : nothing}
            </div>`
        : nothing}`;
  }

  /** Návrh 19.4: graf teplot pod schématem Topení (venku a hodnoty částí). */
  private tempGraphEditor(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const g = (this.hc.temp_graph ?? {}) as TempGraph;
    const put = (patch: Partial<TempGraph>) => {
      const next = { ...g, ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
      this.set("temp_graph", Object.keys(next).length ? next : undefined);
    };
    const all = [...(this.hc.outdoor_entity ? [{ key: "outdoor", name: t("heat.outdoor") }] : []), ...this.parts().filter((p) => p.value?.entity && p.type !== "label").map((p) => ({ key: p.id, name: p.name ?? t(`heat.type_${p.type}`) }))];
    // Výchozí: všechny dlaždice schématu s hodnotou a venkovní teplota (30. 11.).
    const series = Array.isArray(g.series) && g.series.length ? g.series : all.map((x) => x.key);
    return html`<details class="subsec"><summary><span>${t("heat.tg_title")}</span></summary>
      ${switchField({ label: t("heat.eg_show"), checked: !!g.show, hint: t("heat.tg_hint"), onChange: (v) => put({ show: v || undefined }) })}
      ${g.show
        ? html`<p class="group-title">${t("heat.eg_series")}</p>
          ${all.length ? all.map((x) => switchField({ label: x.name, checked: series.includes(x.key), onChange: (v) => { const next = v ? [...series.filter((k) => k !== x.key), x.key] : series.filter((k) => k !== x.key); put({ series: next.length ? next : undefined }); } })) : html`<span class="hint">${t("heat.tg_none")}</span>`}
          ${segmentedField<string>({ label: t("heat.eg_period"), value: g.period ?? "24", options: ["today", "24", "6", "custom"].map((x) => ({ value: x, label: t(`heat.eg_${x}`) })), onChange: (v) => put({ period: v === "24" ? undefined : (v as TempGraph["period"]) }) })}
          ${g.period === "custom" ? numberField({ label: t("heat.eg_hours"), value: g.hours, min: 1, max: 168, step: 1, placeholder: 12, onChange: (v) => put({ hours: v || undefined }) }) : nothing}
          ${segmentedField<string>({ label: t("heat.eg_kind"), value: g.kind ?? "line", options: ["line", "area", "bars"].map((x) => ({ value: x, label: t(`heat.eg_kind_${x}`) })), onChange: (v) => put({ kind: v === "line" ? undefined : (v as TempGraph["kind"]) }) })}
          ${numberField({ label: t("heat.eg_height"), value: g.height, min: 40, max: 300, step: 10, placeholder: 72, onChange: (v) => put({ height: v && v !== 72 ? v : undefined }) })}
          ${segmentedField<string>({ label: t("heat.eg_y_axis"), value: g.y_axis ?? "minmax", options: ["none", "minmax", "grid"].map((x) => ({ value: x, label: t(`heat.eg_y_${x}`) })), onChange: (v) => put({ y_axis: v === "minmax" ? undefined : (v as TempGraph["y_axis"]) }) })}
          ${switchField({ label: t("heat.eg_x_axis"), checked: g.x_axis === "time", onChange: (v) => put({ x_axis: v ? "time" : undefined }) })}
          ${switchField({ label: t("sensor.g_cursor"), checked: (g as { cursor?: boolean }).cursor !== false, onChange: (v) => put({ cursor: v ? undefined : false } as never) })}
          ${switchField({ label: t("heat.eg_smooth"), checked: g.smooth !== false, onChange: (v) => put({ smooth: v ? undefined : false }) })}
          ${numberField({ label: t("heat.eg_line_width"), value: g.line_width, min: 1, max: 6, step: 0.5, placeholder: 2, onChange: (v) => put({ line_width: v || undefined }) })}
          ${switchField({ label: t("heat.eg_legend"), checked: g.legend !== false, onChange: (v) => put({ legend: v ? undefined : false }) })}
          ${g.kind === "bars"
            ? nothing
            : html`<details class="subsec"><summary><span>${t("graph.ed_forecast")}</span>${g.forecast ? html`<span class="badge custom">1</span>` : nothing}</summary>
                ${forecastField({ t, hass: this.hass, entity: g.forecast, attribute: g.forecast_attribute, hint: html`<span class="hint">${t("heat.tg_forecast_hint")}</span>`, future: g.future, onFuture: (h) => put({ future: h }), onChange: (x) => put({ forecast: x.forecast, forecast_attribute: x.forecast_attribute }) })}
              </details>`}
          <details class="subsec"><summary><span>${t("heat.eg_colors")}</span></summary>
            ${all.filter((x) => series.includes(x.key)).map((x, i) => colorField({ label: x.name, value: g.colors?.[x.key], inherited: TG_COLORS[i % TG_COLORS.length].match(/#[0-9a-f]{3,8}/i)?.[0] ?? "#35c6ff", preview: TG_COLORS[i % TG_COLORS.length].match(/#[0-9a-f]{3,8}/i)?.[0], clearLabel: t("editor.use_default"), onChange: (v) => { const c = { ...g.colors }; if (v) c[x.key] = v; else delete c[x.key]; put({ colors: Object.keys(c).length ? c : undefined }); } }))}
          </details>`
        : nothing}
    </details>`;
  }

  /** Graf pod schématem karty Energie (ze Senzoru, 27. 11. 2026). */
  private energyGraphEditor(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const g = ((this.hc as { energy_graph?: EnergyGraph }).energy_graph ?? {}) as EnergyGraph;
    const put = (patch: Partial<EnergyGraph>) => {
      const next = { ...g, ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
      this.set("energy_graph", Object.keys(next).length ? next : undefined);
    };
    const types = [...new Set(this.parts().filter((p) => p.type !== "label" && p.type !== "inverter").map((p) => p.type))];
    const series = Array.isArray(g.series) && g.series.length ? g.series : (["pv", "home"] as PartType[]);
    return html`<details class="subsec"><summary><span>${t("heat.eg_title")}</span></summary>
      ${this.imageAllowed() ? nothing : switchField({ label: t("heat.eg_show"), checked: !!g.show, hint: t("heat.eg_hint"), onChange: (v) => put({ show: v || undefined }) })}
      ${g.show
        ? html`<p class="group-title">${t("heat.eg_series")}</p>
          ${types.map((ty) => switchField({ label: t(`heat.type_${ty}`), checked: series.includes(ty), onChange: (v) => { const next = v ? [...series.filter((x) => x !== ty), ty] : series.filter((x) => x !== ty); put({ series: next.length ? next : undefined }); } }))}
          ${segmentedField<string>({ label: t("heat.eg_period"), value: g.period ?? "today", options: ["today", "24", "6", "custom"].map((x) => ({ value: x, label: t(`heat.eg_${x}`) })), onChange: (v) => put({ period: v === "today" ? undefined : (v as EnergyGraph["period"]), hours: v === "custom" ? g.hours ?? 12 : undefined }) })}
          ${g.period === "custom" ? numberField({ label: t("heat.eg_hours"), value: g.hours, min: 1, max: 168, step: 1, placeholder: 12, onChange: (v) => put({ hours: v || undefined }) }) : nothing}
          ${segmentedField<string>({ label: t("heat.eg_kind"), value: g.kind ?? "area", options: ["area", "line", "bars"].map((x) => ({ value: x, label: t(`heat.eg_kind_${x}`) })), onChange: (v) => put({ kind: v === "area" ? undefined : (v as EnergyGraph["kind"]) }) })}
          ${numberField({ label: t("heat.eg_height"), value: g.height, min: 40, max: 300, step: 10, placeholder: 72, onChange: (v) => put({ height: v && v !== 72 ? v : undefined }) })}
          ${segmentedField<string>({ label: t("heat.eg_y_axis"), value: g.y_axis ?? (g.grid ? "grid" : "none"), options: ["none", "minmax", "grid"].map((x) => ({ value: x, label: t(`heat.eg_y_${x}`) })), onChange: (v) => put({ y_axis: v === "none" ? undefined : (v as EnergyGraph["y_axis"]), grid: undefined }) })}
          ${switchField({ label: t("heat.eg_x_axis"), checked: g.x_axis === "time", onChange: (v) => put({ x_axis: v ? "time" : undefined }) })}
          ${switchField({ label: t("sensor.g_cursor"), checked: (g as { cursor?: boolean }).cursor !== false, onChange: (v) => put({ cursor: v ? undefined : false } as never) })}
          ${switchField({ label: t("heat.eg_smooth"), checked: g.smooth !== false, onChange: (v) => put({ smooth: v ? undefined : false }) })}
          ${switchField({ label: t("heat.eg_from_zero"), checked: g.from_zero !== false, hint: t("heat.eg_from_zero_hint"), onChange: (v) => put({ from_zero: v ? undefined : false }) })}
          ${numberField({ label: t("heat.eg_line_width"), value: g.line_width, min: 1, max: 6, step: 0.5, placeholder: 2, onChange: (v) => put({ line_width: v || undefined }) })}
          ${switchField({ label: t("heat.eg_legend"), checked: g.legend !== false, onChange: (v) => put({ legend: v ? undefined : false }) })}
          ${(g.period ?? "today") === "today" && g.kind !== "bars" && series.includes("pv")
            ? html`<details class="subsec"><summary><span>${t("heat.eg_pv_forecast")}</span>${g.forecast ? html`<span class="badge custom">1</span>` : nothing}</summary>
                ${forecastField({ t, hass: this.hass, entity: g.forecast, attribute: g.forecast_attribute, hint: html`<span class="hint">${t("heat.eg_pv_forecast_hint")}</span>`, onChange: (x) => put({ forecast: x.forecast, forecast_attribute: x.forecast_attribute }) })}
              </details>`
            : nothing}
          <details class="subsec"><summary><span>${t("heat.eg_colors")}</span></summary>
            ${series.map((ty) => { const def = ENERGY_COLOR[ty]?.match(/#[0-9a-f]{3,8}/i)?.[0] ?? "#35c6ff"; return colorField({ label: t(`heat.type_${ty}`), value: g.colors?.[ty], inherited: def, preview: def, clearLabel: t("editor.use_default"), onChange: (v) => { const c = { ...(g.colors ?? {}) } as Record<string, string | undefined>; c[ty] = v || undefined; for (const k of Object.keys(c)) if (!c[k]) delete c[k]; put({ colors: Object.keys(c).length ? (c as EnergyGraph["colors"]) : undefined }); } }); })}
          </details>`
        : this.imageAllowed() ? html`<span class="hint">${t("heat.eg_off_hint")}</span>` : nothing}
    </details>`;
  }

  /** Pole jedné cesty: v seznamu Cesty toků i v panelu ⚙ celé obrazovky (návrh 15). */
  /**
   * Zdroj hodnoty (komentář 253): Ze zařízení (výchozí) + pole Zařízení, součty druhů, Vlastní entita + pole Entita.
   * `sums` = volby součtů z partOpts.
   */
  /** Zdroj je rovnou entita (vložený obrázek u Auta nemá zařízení). */
  protected plainSource(): boolean {
    return false;
  }

  private sourceFields(label: string, x: { part?: string; entity?: string; own?: boolean }, sums: { value: string; label: string }[], domains: string[] | undefined, put: (patch: { part?: string; entity?: string; own?: boolean; free?: boolean }) => void, free = false): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const parts = this.parts().filter((p) => p.type !== "label");
    // Starší hodnota jen s entitou: když entita patří zařízení, ukáže se jako Ze zařízení (komentář 257).
    if (this.plainSource())
      return html`${entityField({ hass: this.hass, label, value: x.entity, onChange: (v) => put({ entity: v || undefined, own: v ? true : undefined }) })}
        ${domains ? html`<span class="hint">${t((this.config as { flow_hint?: string } | undefined)?.flow_hint ?? "heat.img_flow_charging")}</span>` : nothing}`;
    const byEnt = !x.part && !x.own && x.entity ? parts.find((p) => p.power?.entity === x.entity || p.value?.entity === x.entity) : undefined;
    const mode = x.part?.startsWith("type:") ? x.part : x.own || (!x.part && x.entity && !byEnt) ? "@own" : "@dev";
    const dev = mode === "@dev" ? (x.part && parts.some((p) => p.id === x.part) ? x.part : byEnt?.id ?? "") : "";
    return html`${selectField({
        label,
        value: mode,
        options: [{ value: "@dev", label: t("heat.img_from_device") }, ...sums, { value: "@own", label: t("heat.img_entity_own") }],
        onChange: (v) =>
          v === "@own" ? put({ part: undefined, own: true, free: undefined }) : v === "@dev" ? put({ part: undefined, entity: undefined, own: undefined, free: undefined }) : put({ part: v, entity: undefined, own: undefined, free: undefined }),
      })}
      ${mode === "@dev"
        ? selectField({
            label: t("heat.img_device"),
            value: dev,
            options: [{ value: "", label: t("heat.img_device_pick") }, ...parts.map((p) => ({ value: p.id, label: p.name ?? t(`heat.type_${p.type}`) }))],
            onChange: (v) => put({ part: v || undefined, entity: undefined, own: undefined, free: v && free ? true : undefined }),
          })
        : mode === "@own"
        ? entityField({ hass: this.hass, label: t("heat.img_entity"), value: x.entity, domains, onChange: (v) => put({ entity: v || undefined }) })
        : nothing}`;
  }

  private flowFields(f: ImgFlow, i: number, partOpts: { value: string; label: string }[], setFlow: (i: number, patch: Partial<ImgFlow>) => void): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    // Barva, kterou cesta má bez vlastní volby (podle druhu části), ukázaná v poli Barva (komentář 203).
    const autoColor = (f: ImgFlow): string => {
      const ty = f.part?.startsWith("type:") ? f.part.slice(5) : this.parts().find((p) => p.id === f.part)?.type;
      return (ty ? ENERGY_COLOR[ty as PartType]?.match(/#[0-9a-f]{3,8}/i)?.[0] : undefined) ?? "#35c6ff";
    };
    const maxP = (this.hc as { energy?: { max_power?: number } }).energy?.max_power;
    return html`
          ${textField({ label: t("heat.img_name"), value: f.name, onChange: (v) => setFlow(i, { name: v || undefined }) })}
          ${this.sourceFields(t("heat.img_power_from"), f, partOpts.filter((o) => o.value.startsWith("type:")), ["sensor", "input_number", "number"], (patch) => setFlow(i, patch as Partial<ImgFlow>))}
          ${switchField({ label: t("heat.img_invert"), checked: !!f.invert, hint: t("heat.img_invert_hint"), onChange: (v) => setFlow(i, { invert: v || undefined }) })}
          ${this.fieldRow(t("heat.img_run"), f.run, (x) => setFlow(i, { run: x?.entity ? { ...f.run, entity: x.entity } : undefined }), false,
            f.run?.entity ? textField({ label: t("heat.img_run_state"), value: Array.isArray(f.run.state) ? f.run.state.join(", ") : f.run.state, note: "on / > 0", hint: t("heat.img_run_hint"), onChange: (v) => setFlow(i, { run: { ...f.run, state: v ? (v.includes(",") ? v.split(",").map((x) => x.trim()) : v) : undefined } }) }) : undefined)}
          ${segmentedField<string>({ label: t("heat.img_direction"), value: f.direction ?? "auto", options: ["auto", "forward", "reverse", "none"].map((x) => ({ value: x, label: t(`heat.img_dir_${x}`) })), onChange: (v) => setFlow(i, { direction: v === "auto" ? undefined : (v as ImgFlow["direction"]) }) })}
          ${selectField({ label: t("heat.ed_pipe_anim"), value: f.anim ?? "", options: [{ value: "", label: t("editor.use_default") }, ...PIPE_ANIMS.map((a) => ({ value: a, label: t(`heat.panim_${a}`) }))], onChange: (v) => setFlow(i, { anim: (v || undefined) as ImgFlow["anim"] }) })}
          ${f.anim === "none" ? nothing : html`${segmentedField<string>({ label: t("heat.img_speed_mode"), value: f.speed_mode ?? "power", options: ["power", "fixed"].map((x) => ({ value: x, label: t(`heat.img_speed_${x}`) })), onChange: (v) => setFlow(i, { speed_mode: v === "fixed" ? "fixed" : undefined }) })}
          ${numberField({ label: t("heat.img_speed"), value: f.speed, min: 0.25, max: 4, step: 0.25, placeholder: 1, hint: t(f.speed_mode === "fixed" ? "heat.img_speed_fixed_hint" : "heat.img_speed_power_hint", { kw: String((maxP || 5000) / 1000) }), onChange: (v) => setFlow(i, { speed: v && v !== 1 ? v : undefined }) })}`}
          ${colorField({ label: t("heat.img_color"), value: f.color, inherited: autoColor(f), preview: autoColor(f), clearLabel: t("editor.use_default"), onChange: (v) => setFlow(i, { color: v }) })}
          ${entityField({ hass: this.hass, label: t("heat.img_color_temp"), value: f.color_temp_entity, domains: ["sensor", "input_number", "number"], onChange: (v) => setFlow(i, { color_temp_entity: v || undefined }) })}
          ${f.color_temp_entity ? html`${numberField({ label: t("heat.img_temp_cold"), value: f.temp_cold, min: -50, max: 100, step: 1, placeholder: 0, onChange: (v) => setFlow(i, { temp_cold: v }) })}${numberField({ label: t("heat.img_temp_warm"), value: f.temp_warm, min: -50, max: 100, step: 1, placeholder: 30, onChange: (v) => setFlow(i, { temp_warm: v }) })}` : nothing}
          ${switchField({ label: t("heat.img_color_power"), checked: !!f.color_by_power, hint: t("heat.img_color_power_hint"), onChange: (v) => setFlow(i, { color_by_power: v || undefined }) })}
          ${numberField({ label: t("heat.img_width"), value: f.width, min: 2, max: 30, step: 1, placeholder: 6, onChange: (v) => setFlow(i, { width: v || undefined }) })}
          ${segmentedField<string>({ label: t("heat.img_look"), value: f.duct ? "duct" : "line", options: ["line", "duct"].map((x) => ({ value: x, label: t(`heat.img_look_${x}`) })), onChange: (v) => setFlow(i, { duct: v === "duct" || undefined }) })}<span class="hint">${t(f.duct ? this.ductHintKey() : "heat.img_look_line_hint")}</span>
          ${f.duct ? numberField({ label: t("heat.img_flow_width"), value: f.flow_width, min: 1, max: 30, step: 1, placeholder: Math.round((Number(f.width) || 6) * 0.36 * 10) / 10, onChange: (v) => setFlow(i, { flow_width: v || undefined }) }) : nothing}
          <span class="hint">${t("heat.img_points", { n: String(f.points?.length ?? 0) })}</span>
    `;
  }

  /** Cesty toku: rozbalovací skupina, řádek = úchyt, panel cesty, Zobrazit cestu, křížek (komentáře 198–200). */
  private imgFlowsEditor(flows: ImgFlow[], partOpts: { value: string; label: string }[], setFlow: (i: number, patch: Partial<ImgFlow>) => void, fs = false): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = imgEditState();
    // Nová cesta se hned vybere a kreslí; do konfigurace přijde až s prvním bodem (komentáře 196, 214).
    const add = () => newImgFlow(flows);
    const maxP = (this.hc as { energy?: { max_power?: number } }).energy?.max_power;
    // Plochy jsou ve stejném poli: pořadí se počítá jen z cest, které jsou v seznamu vidět.
    const vis = flows.filter((f) => !f.area);
    const rows = flows.map((f, i) => {
      if (f.area) return nothing;
      const shown = st.sel === f.id;
      return listRow({
        cls: `irow ${shown ? "shown" : ""}`,
        drag: { label: t("editor.item_move"), index: vis.indexOf(f), count: vis.length, move: (a, b) => { this.remember(); this.set("flows", [...moveItem(vis, a, b), ...flows.filter((x) => x.area)]); } },
        name: f.name || (f.part ? partOpts.find((o) => o.value === f.part)?.label : f.entity) || `${t("heat.img_flow")} ${f.id.replace(/^f/, "")}`,
        open: shown,
        body: this.flowFields(f, i, partOpts, setFlow),
        remove: { label: t("heat.ed_remove"), onRemove: () => { this.remember(); if (shown) imgDeselect(); this.set("flows", flows.filter((_, j) => j !== i)); } },
        extra: html`<button type="button" ?hidden=${this.touchDev()} class="icon-btn ishow ${shown ? "on" : ""}" aria-pressed=${shown ? "true" : "false"} aria-label=${shown ? t("heat.img_done") : t("heat.img_show_flow")} title=${shown ? t("heat.img_done") : t("heat.img_show_flow")} @click=${() => (shown ? imgDeselect() : setImgEdit(f.id, false))}><vi-icon .icon=${"mdi:eye-outline"}></vi-icon></button>
`,
      });
    });
    return html`<details class="subsec" ?open=${(fs ? this.fsOpen.flows : this.imgFlowsOpen) || !!st.sel} @toggle=${(e: Event) => { if (e.target !== e.currentTarget) return; const o = (e.target as HTMLDetailsElement).open; if (fs) this.fsOpen.flows = o; else this.imgFlowsOpen = o; }}>
      <summary><span>${t("heat.img_flows")}</span><small>${flows.filter((f) => !f.area).length}</small></summary>
      <span class="hint">${t("heat.img_draw_hint")}</span>
      ${numberField({ label: t("heat.img_max_power"), value: maxP ? maxP / 1000 : undefined, min: 0.5, max: 100, step: 0.5, placeholder: 5, hint: t("heat.img_max_power_hint"), onChange: (v) => this.set("energy.max_power", v && v !== 5 ? Math.round(v * 1000) : undefined) })}
      <div class="iflows-list">${rows}</div>
      <div class="row-buttons"><button type="button" class="secondary" @click=${add}>＋ ${t("heat.img_new_flow")}</button></div>
    </details>`;
  }

  /** Kdy je prvek vidět (návrh 42). */
  private visibleFields(m: ImgMark, setM: (patch: Partial<ImgMark>) => void): TemplateResult {
    const t = (k: string) => this.t(k);
    const v = m.visible;
    const by = v ? (v.by ?? "state") : "always";
    const put = (patch: Partial<NonNullable<ImgMark["visible"]>>) =>
      setM({ visible: Object.fromEntries(Object.entries({ ...v, ...patch }).filter(([, x]) => x !== undefined && x !== "")) as ImgMark["visible"] });
    const num = (x: number | undefined | null) => (x === undefined || x === null || Number.isNaN(x) ? undefined : x);
    return html`<details class="subsec"><summary><span>${t("heat.img_vis_title")}</span><small>${t(`heat.img_vis_${by}`)}</small></summary>
      ${segmentedField<string>({ label: t("heat.img_vis_title"), value: by, options: ["always", "state", "value"].map((x) => ({ value: x, label: t(`heat.img_vis_${x}`) })), onChange: (x) => setM({ visible: x === "always" ? undefined : { ...(v?.entity ? { entity: v.entity } : {}), by: x as "state" | "value" } }) })}
      ${by === "always"
        ? nothing
        : html`${entityField({ hass: this.hass, label: t("heat.img_vis_entity"), value: v?.entity, onChange: (x) => put({ entity: x || undefined }) })}
          ${by === "state"
            ? textField({ label: t("heat.img_vis_state_val"), value: v?.state, example: "on", hint: t("heat.img_vis_state_hint"), onChange: (x) => put({ state: x }) })
            : html`${numberField({ label: t("heat.img_vis_above"), value: v?.above, step: 1, placeholder: null, onChange: (x) => put({ above: num(x) }) })}
              ${numberField({ label: t("heat.img_vis_below"), value: v?.below, step: 1, placeholder: null, onChange: (x) => put({ below: num(x) }) })}`}`}
    </details>`;
  }

  /** Nastavení jedné pilulky na obrázku. U zařízení (partOpts chybí) bez výběru zdroje a ikony při nule – ta je u zařízení (návrh 12). */
  private markFields(m: ImgMark, setM: (patch: Partial<ImgMark>) => void, partOpts: { value: string; label: string }[] | undefined): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const sub = (title: string, body: unknown) => html`<details class="subsec"><summary><span>${title}</span></summary>${body}</details>`;
    const p = m.part ? this.parts().find((q) => q.id === m.part) : undefined;
    const mty = m.part?.startsWith("type:") ? m.part.slice(5) : p?.type;
    const markAuto = (mty ? ENERGY_COLOR[mty as PartType]?.match(/#[0-9a-f]{3,8}/i)?.[0] : undefined) ?? "#35c6ff";
    const device = !partOpts;
    // Koment 505: štítek = jen text; tlačítko = entita, ikona, barva a gesta.
    if (m.kind === "label")
      return html`${textField({ label: t("heat.add_label_text"), value: m.name, onChange: (v) => setM({ name: v || undefined }) })}
      ${this.visibleFields(m, setM)}
      ${numberField({ label: t("heat.img_mark_size"), value: m.size !== undefined && m.size >= 20 ? m.size : undefined, min: 20, max: MARK_SIZE_MAX, step: 5, placeholder: 100, onChange: (v) => setM({ size: v && v !== 100 ? v : undefined }) })}
      ${renderTextStyle({ t, label: t("heat.img_mark_value_font"), value: m.value_font, sizeToken: "font-size-body", weightToken: "font-weight-title", onChange: (v) => setM({ value_font: v }) })}`;
    if (m.kind === "image")
      return html`${this.pickImage(m.image, (v) => setM({ image: v || undefined }))}
      ${textField({ label: t("heat.img_path"), value: m.image, placeholder: "/local/", onChange: (v) => setM({ image: v || undefined }) })}
      ${numberField({ label: t("heat.img_el_width"), value: m.w, min: 1, max: 200, step: 1, placeholder: 30, hint: t("heat.img_el_width_hint"), onChange: (v) => setM({ w: v }) })}
      ${textField({ label: t("editor.text_name"), value: m.name, onChange: (v) => setM({ name: v || undefined }) })}`;
    if (m.kind === "icon")
      return html`${iconField({ hass: this.hass, label: t("heat.img_icon"), value: m.icon, onChange: (v) => setM({ icon: v || undefined }) })}
      ${entityField({ hass: this.hass, label: t("heat.img_icon_entity"), value: m.entity, onChange: (v) => setM({ entity: v || undefined }) })}
      <span class="hint">${t("heat.img_icon_entity_hint")}</span>
      ${m.entity ? textField({ label: t("heat.img_icon_state"), value: Array.isArray(m.state) ? m.state.join(", ") : m.state, note: "on / > 0", hint: t("heat.img_icon_state_hint"), onChange: (v) => setM({ state: v ? (v.includes(",") ? v.split(",").map((x) => x.trim()) : v) : undefined }) }) : nothing}
      ${m.entity ? segmentedField<string>({ label: t("heat.img_icon_spin"), value: m.spin ?? "fixed", options: ["fixed", "value"].map((x) => ({ value: x, label: t(`heat.img_icon_spin_${x}`) })), onChange: (v) => setM({ spin: v === "value" ? "value" : undefined }) }) : nothing}
      ${/air-valve/.test(m.icon ?? "") ? html`${segmentedField<string>({ label: t("heat.img_arrows"), value: m.arrows ?? "direction", options: ["direction", "temp"].map((x) => ({ value: x, label: t(`heat.img_arrows_${x}`) })), onChange: (v) => setM({ arrows: v === "temp" ? "temp" : undefined }) })}
        ${m.arrows === "temp" ? entityField({ hass: this.hass, label: t("heat.img_arrows_temp_entity"), value: m.temp_entity, domains: ["sensor", "input_number", "number"], onChange: (v) => setM({ temp_entity: v || undefined }) }) : nothing}` : nothing}
      ${/weather/.test(m.icon ?? "") ? html`${entityField({ hass: this.hass, label: t("heat.img_weather_entity"), value: m.weather_entity, domains: ["weather"], onChange: (v) => setM({ weather_entity: v || undefined }) })}<span class="hint">${t("heat.img_weather_hint")}</span>` : nothing}
      ${switchField({ label: t("heat.img_icon_reverse"), checked: m.reverse === true, hint: t("heat.img_icon_reverse_hint"), onChange: (v) => setM({ reverse: v || undefined }) })}
      ${m.spin === "value" ? numberField({ label: t("heat.img_icon_spin_max"), value: m.spin_max, min: 1, max: 100000, step: 1, placeholder: 100, onChange: (v) => setM({ spin_max: v }) }) : nothing}
      ${textField({ label: t("editor.text_name"), value: m.name, onChange: (v) => setM({ name: v || undefined }) })}
      ${numberField({ label: t("heat.img_mark_size"), value: m.size !== undefined && m.size >= 20 ? m.size : undefined, min: 20, max: MARK_SIZE_MAX, step: 5, placeholder: 100, onChange: (v) => setM({ size: v && v !== 100 ? v : undefined }) })}
      ${this.visibleFields(m, setM)}`;
    const only = m.show === "icon";
    const onlyField = switchField({ label: t("heat.img_mark_only_icon"), checked: only, onChange: (v) => setM({ show: v ? "icon" : undefined }) });
    if (m.kind === "button")
      return html`${entityField({ hass: this.hass, label: t("heat.ed_button_entity"), value: m.entity, onChange: (v) => setM({ entity: v || undefined }) })}
      ${onlyField}
      ${only ? nothing : switchField({ label: t("heat.tile_name"), checked: m.show !== "value", onChange: (v) => setM({ show: v ? undefined : "value" }) })}
      ${m.show === "value" ? nothing : textField({ label: t("editor.text_name"), value: m.name, onChange: (v) => setM({ name: v || undefined }) })}
      ${only ? nothing : switchField({ label: t("heat.img_icon_show"), checked: !m.hide_icon, onChange: (v) => setM({ hide_icon: v ? undefined : true }) })}
      ${m.hide_icon && !only ? nothing : iconField({ hass: this.hass, label: t("heat.img_icon"), value: m.icon, onChange: (v) => setM({ icon: v || undefined }) })}
      ${numberField({ label: t("heat.img_mark_size"), value: m.size !== undefined && m.size >= 20 ? m.size : undefined, min: 20, max: MARK_SIZE_MAX, step: 5, placeholder: 100, onChange: (v) => setM({ size: v && v !== 100 ? v : undefined }) })}
      ${colorField({ label: t("heat.ed_button_color"), value: m.color, inherited: t("heat.ed_button_color_auto"), preview: String(tv("color-selected")), clearLabel: t("editor.use_default"), onChange: (v) => setM({ color: v }) })}
      ${sub(
        t("editor.gestures"),
        html`${this.actionRow(t("heat.ed_tap"), m.tap_action, m.entity ? t("heat.ed_tap_toggle") : t("tap.none"), (v) => setM({ tap_action: v }))}
        ${this.actionRow(t("heat.ed_hold"), m.hold_action, t("tap.more-info"), (v) => setM({ hold_action: v }))}`,
      )}
      ${this.visibleFields(m, setM)}
      ${sub(t("looks.rules_title"), this.rulesFor(`mk${m.id}`, m.entity))}`;
    // Koment O167: řádky pilulky (první je v pilulce, další v `rows`), pod nimi nastavení celé pilulky.
    const row0 = Object.fromEntries(MARK_ROW_KEYS.filter((k) => m[k] !== undefined).map((k) => [k, m[k]])) as MarkRow;
    const rows: MarkRow[] = [row0, ...(Array.isArray(m.rows) ? m.rows.filter((r) => r && typeof r === "object") : [])];
    const clean = (r: MarkRow) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined && v !== "")) as MarkRow;
    const save = (l: MarkRow[]) => {
      const [first, ...rest] = l.map(clean);
      setM({ ...Object.fromEntries(MARK_ROW_KEYS.map((k) => [k, undefined])), ...first, rows: rest.length ? rest : undefined });
    };
    const sums = (partOpts ?? []).filter((o) => o.value.startsWith("type:"));
    const key = (i: number) => `${m.id}:${i}`;
    const mine = this.markRow?.startsWith(`${m.id}:`) ? this.markRow : rows.length === 1 ? key(0) : "";
    const rowName = (r: MarkRow, i: number) => {
      const q = r.part ? this.parts().find((x) => x.id === r.part) : undefined;
      const ty = r.part?.startsWith("type:") ? r.part.slice(5) : q?.type;
      return r.name || q?.name || (ty ? t(`heat.type_${ty}`) : "") || (r.entity ? String(this.hass?.states?.[r.entity]?.attributes?.friendly_name ?? r.entity) : `${t("heat.img_row")} ${i + 1}`);
    };
    const list = html`<p class="group-title">${t("heat.img_rows")}</p>
      ${rows.map((r, i) =>
        listRow({
          drag: !device && rows.length > 1 ? { label: t("editor.item_move"), index: i, count: rows.length, move: (a, b) => { this.markRow = `${m.id}:-1`; save(moveItem(rows, a, b)); } } : undefined,
          name: rowName(r, i),
          open: mine === key(i),
          onToggle: (o) => {
            if (o) this.markRow = key(i);
            else if (this.markRow === key(i)) this.markRow = `${m.id}:-1`;
          },
          remove: rows.length > 1 && (i > 0 || !device) ? { label: t("heat.ed_remove"), onRemove: () => { this.markRow = `${m.id}:-1`; save(rows.filter((_, k) => k !== i)); } } : undefined,
          body: this.markRowFields(r, (patch) => save(rows.map((x, k) => (k === i ? { ...x, ...patch } : x))), i > 0 || !device ? sums : undefined),
        }),
      )}
      <div class="row-buttons"><button type="button" class="secondary" @click=${() => { this.markRow = key(rows.length); save([...rows, { own: true, show: row0.show, hide_icon: row0.hide_icon }]); }}>＋ ${t("heat.img_row_add")}</button></div>
      <p class="group-title">${t("heat.img_pill_all")}</p>`;
    return html`${only ? this.markRowFields(row0, (patch) => setM(patch as Partial<ImgMark>), device ? undefined : sums, true) : list}
      ${onlyField}
      ${numberField({ label: t("heat.img_mark_size"), value: m.size !== undefined && m.size >= 20 ? m.size : undefined, min: 20, max: MARK_SIZE_MAX, step: 5, placeholder: 100, onChange: (v) => setM({ size: v && v !== 100 ? v : undefined }) })}
      ${sub(t("heat.img_mark_colors"), html`
        ${switchField({ label: t("heat.img_mark_border"), checked: m.border !== false, onChange: (v) => setM({ border: v ? undefined : false }) })}
        ${switchField({ label: t("heat.img_mark_glow"), checked: m.glow !== false, onChange: (v) => setM({ glow: v ? undefined : false }) })}
        ${m.border === false && m.glow === false ? nothing : colorField({ label: t("heat.img_mark_color"), value: m.color, inherited: markAuto, preview: markAuto, clearLabel: t("editor.use_default"), onChange: (v) => setM({ color: v }) })}
        ${colorField({ label: t("heat.img_mark_bg"), value: m.bg, inherited: t("editor.use_default"), preview: String(tv("color-surface-base")), clearLabel: t("editor.use_default"), onChange: (v) => setM({ bg: v }) })}`)}
      ${this.visibleFields(m, setM)}
      ${sub(t("looks.rules_title"), this.rulesFor(`mk${m.id}`, m.entity ?? p?.power?.entity ?? p?.value?.entity ?? runEntity(p?.run)))}`;
  }

  /** Otevřený řádek pilulky („id:pořadí“; -1 = žádný). */
  @state() private markRow?: string;

  /** Jeden řádek pilulky (koment O167): zdroj, název, ikona, jednotka, barva podle hodnoty, gesta a písmo. */
  private markRowFields(r: MarkRow, put: (patch: MarkRow) => void, sums: { value: string; label: string }[] | undefined, only = false): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const sub = (title: string, body: unknown) => html`<details class="subsec"><summary><span>${title}</span></summary>${body}</details>`;
    const p = r.part ? this.parts().find((q) => q.id === r.part) : undefined;
    const power = !!r.part?.startsWith("type:") || (!!p && !p.value?.entity);
    return html`${sums ? this.sourceFields(t("heat.img_value_from"), r, sums, undefined, (patch) => put({ ...(patch as MarkRow), battery: undefined }), true) : nothing}
      ${p?.type === "battery" ? this.batteryPill(r, p, put) : nothing}
      ${only ? nothing : switchField({ label: t("heat.tile_name"), checked: r.show !== "value", onChange: (v) => put({ show: v ? undefined : "value" }) })}
      ${r.show === "value" ? nothing : textField({ label: t("heat.img_name"), value: r.name, placeholder: p ? (p.name ?? t(`heat.type_${p.type}`)) : undefined, onChange: (v) => put({ name: v || undefined }) })}
      ${only ? nothing : switchField({ label: t("heat.img_icon_show"), checked: !r.hide_icon, onChange: (v) => put({ hide_icon: v ? undefined : true }) })}
      ${r.hide_icon && !only ? nothing : iconField({ hass: this.hass, label: t("heat.img_icon"), value: r.icon, placeholder: p ? p.icon || TYPE_ICON[p.type] : undefined, onChange: (v) => put({ icon: v || undefined }) })}
      ${r.hide_icon || (!sums && !r.icon_zero) ? nothing : iconField({ hass: this.hass, label: t("heat.img_icon_zero"), value: r.icon_zero, onChange: (v) => put({ icon_zero: v || undefined }) })}
      ${power ? segmentedField<string>({ label: t("heat.img_unit"), value: r.unit ?? "auto", options: ["auto", "W", "kW"].map((x) => ({ value: x, label: x === "auto" ? t("heat.img_unit_auto") : x })), onChange: (v) => put({ unit: v === "auto" ? undefined : (v as ImgMark["unit"]) }) }) : nothing}
      ${numberField({ label: t("heat.img_decimals"), value: r.decimals, min: 0, max: 3, step: 1, placeholder: t("heat.img_unit_auto"), onChange: (v) => put({ decimals: v === undefined || v === null || Number.isNaN(v) ? undefined : v }) })}
      ${sub(t("heat.img_th_title"), this.markThresholds(r, power, (th) => put({ thresholds: th })))}
      ${sub(t("editor.gestures"), html`${this.actionRow(t("heat.ed_tap"), r.tap_action, p ? t("heat.ed_tap_like_part") : t("tap.more-info"), (v) => put({ tap_action: v }))}
        ${this.actionRow(t("heat.ed_hold"), r.hold_action, p ? t("heat.ed_tap_like_part") : t("tap.none"), (v) => put({ hold_action: v }))}`)}
      ${renderTextStyle({ t, label: t("heat.img_mark_value_font"), value: r.value_font, sizeToken: "font-size-body", weightToken: "font-weight-title", onChange: (v) => put({ value_font: v }) })}
      ${renderTextStyle({ t, label: t("heat.img_mark_name_font"), value: r.name_font, sizeToken: "font-size-small", weightToken: "font-weight-label", onChange: (v) => put({ name_font: v }) })}`;
  }

  /** Pilulka baterie (koment O246): stav nabití, nebo čas nabití a vybití; k času kapacita a rezerva. */
  private batteryPill(r: MarkRow, p: HeatPartConfig, put: (patch: MarkRow) => void): TemplateResult {
    const t = (k: string) => this.t(k);
    const i = this.parts().findIndex((q) => q.id === p.id);
    return html`${segmentedField<"soc" | "time">({ label: t("energy.ed_pill_show"), value: r.battery ?? "soc", options: [{ value: "soc", label: t("storage.soc") }, { value: "time", label: t("energy.ed_pill_time") }], onChange: (v) => put({ battery: v === "time" ? "time" : undefined }) })}
      ${r.battery === "time"
        ? html`<span class="hint">${t("energy.ed_pill_time_hint")}</span>
            ${sumIds(p.power?.entity, p.power?.add).length ? nothing : html`<span class="hint">${t("energy.ed_pill_no_power")}</span>`}
            ${numberOrEntityField({ hass: this.hass, label: t("energy.ed_capacity"), value: p.capacity, onChange: (v) => this.patchPart(i, { capacity: v }) })}
            ${numberOrEntityField({ hass: this.hass, label: t("energy.ed_reserve"), value: this.hc.battery_reserve, onChange: (v) => this.set("battery_reserve", v) })}`
        : nothing}`;
  }

  /** Pilulka patří zařízení (ne vlastní entita ani součet druhu). */
  private isDeviceMark(m: ImgMark): boolean {
    return !!m.part && !m.free && !m.part.startsWith("type:") && this.parts().some((q) => q.id === m.part);
  }

  /** Změna pilulky v seznamu marks (prázdné hodnoty pryč). */
  private patchMark(id: string, patch: Partial<ImgMark>): void {
    const marks = Array.isArray(this.hc.marks) ? this.hc.marks : [];
    const next = marks.map((m) => (m.id === id ? { ...m, ...patch } : m)).map((m) => Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined && v !== "")) as unknown as ImgMark);
    this.set("marks", next);
  }

  /** Zařízení › Na obrázku (návrh 12): pilulka tohoto zařízení – ukázat, oko a celé nastavení. */
  private devicePill(p: HeatPartConfig, open = false): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const marks = Array.isArray(this.hc.marks) ? this.hc.marks : [];
    const m = marks.find((x) => x.part === p.id && !x.free);
    const mshown = !!m && imgEditState().msel === m.id;
    const show = (v: boolean) => {
      this.remember();
      if (v && !m) {
        let n = marks.length + 1;
        while (marks.some((x) => x.id === `m${n}`)) n++;
        this.set("marks", [...marks, { id: `m${n}`, part: p.id, x: 50, y: 50 }]);
      } else if (!v && m) {
        if (mshown) setImgMark(undefined);
        this.set("marks", marks.filter((x) => x !== m));
      }
    };
    return html`<details class="subsec" ?open=${open || mshown}>
      <summary><span>${t("heat.dev_on_image")}</span></summary>
      <div class="pill-row ${mshown ? "shown" : ""}">
        ${switchField({ label: t("heat.dev_on_image_show"), checked: !!m, onChange: show })}
        ${m ? html`<button type="button" ?hidden=${this.touchDev()} class="icon-btn ishow ${mshown ? "on" : ""}" aria-pressed=${mshown ? "true" : "false"} aria-label=${mshown ? t("heat.img_done") : t("heat.img_show_mark")} title=${mshown ? t("heat.img_done") : t("heat.img_show_mark")} @click=${() => (mshown ? imgDeselect() : setImgMark(m.id))}><vi-icon .icon=${"mdi:eye-outline"}></vi-icon></button>` : nothing}
      </div>
      ${m ? this.markFields(m, (patch) => this.patchMark(m.id, patch), undefined) : nothing}
    </details>`;
  }

  /**
   * Hodnoty na obrázku (koment 516, 517): Štítky a pilulky (dvě rozbalovací podsekce) a zvlášť Tlačítka.
   * Pilulky zařízení jsou u zařízení (návrh 12), tady jen s vlastní entitou nebo součtem druhu.
   */
  private imgMarksEditor(marks: ImgMark[], partOpts: { value: string; label: string }[], fs = false): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const opts = partOpts.filter((o) => !o.value || o.value.startsWith("type:"));
    const msel = imgEditState().msel;
    const kindOf = (m: ImgMark) => m.kind ?? "value";
    const group = (kind: "value" | "label" | "button" | "icon" | "image") =>
      marks
        .map((m, i) => ({ m, i }))
        .filter(({ m }) => !this.isDeviceMark(m) && kindOf(m) === kind);
    const rows = (list: { m: ImgMark; i: number }[]) =>
      list.map(({ m, i }, pos) => {
        const mshown = msel === m.id;
        return listRow({
          cls: `irow ${mshown ? "shown" : ""}`,
          drag: {
            label: t("editor.item_move"),
            index: pos,
            count: list.length,
            move: (a, b) => {
              this.remember();
              // Seznam ukazuje jen jeden druh: přeskládá se na místech, která v poli zabírá.
              const moved = moveItem(list.map((x) => x.m), a, b);
              const next = [...marks];
              list.forEach((x, j) => (next[x.i] = moved[j]));
              this.set("marks", next);
            },
          },
          name:
            m.name ||
            (m.kind === "icon" && m.icon ? this.iconName(m.icon) : "") ||
            (m.part
              ? partOpts.find((o) => o.value === m.part)?.label
              : m.entity) ||
            `${t(m.kind === "button" ? "heat.add_button" : m.kind === "label" ? "heat.add_label" : m.kind === "icon" ? "heat.add_icon" : "heat.add_mark")} ${m.id.replace(/^m/, "")}`,
          open: mshown,
          onToggle: (o) => {
            if (o && !mshown) setImgMark(m.id);
          },
          body: this.markFields(
            m,
            (patch) => this.patchMark(m.id, patch),
            opts,
          ),
          remove: {
            label: t("heat.ed_remove"),
            onRemove: () => {
              this.remember();
              if (mshown) setImgMark(undefined);
              this.set(
                "marks",
                marks.filter((_, j) => j !== i),
              );
            },
          },
          extra: html`<button
            type="button"
            ?hidden=${this.touchDev()}
            class="icon-btn ishow ${mshown ? "on" : ""}"
            aria-pressed=${mshown ? "true" : "false"}
            aria-label=${mshown ? t("heat.img_done") : t("heat.img_show_mark")}
            title=${mshown ? t("heat.img_done") : t("heat.img_show_mark")}
            @click=${() => (mshown ? imgDeselect() : setImgMark(m.id))}
          >
            <vi-icon .icon=${"mdi:eye-outline"}></vi-icon>
          </button> `,
        });
      });
    const addMark = (kind?: "label" | "button" | "icon" | "image") => {
      this.remember();
      let n = marks.length + 1;
      while (marks.some((m) => m.id === `m${n}`)) n++;
      const at = freeSpot(
        marks.map(
          (m) => [Number(m.x ?? 50), Number(m.y ?? 50)] as [number, number],
        ),
        8,
        8,
        14,
        7,
      );
      const m: ImgMark =
        kind === "button"
          ? {
              id: `m${n}`,
              x: at[0],
              y: at[1],
              kind,
              icon: "mdi:gesture-tap-button",
            }
          : kind === "label"
            ? {
                id: `m${n}`,
                x: at[0],
                y: at[1],
                kind,
                name: t("heat.add_label"),
              }
            : kind === "image"
              ? { id: `m${n}`, x: 50, y: 50, kind, image: "", w: 30 }
              : kind === "icon"
              ? { id: `m${n}`, x: at[0], y: at[1], kind, icon: "vi:duct-fan" }
              : { id: `m${n}`, x: at[0], y: at[1] };
      this.set("marks", [...marks, m]);
      setImgMark(m.id);
    };
    const sub = (
      key: "labels" | "marks" | "buttons" | "icons" | "images",
      title: string,
      list: { m: ImgMark; i: number }[],
      hint: unknown,
      addLabel: string,
      kind?: "label" | "button" | "icon" | "image",
    ) =>
      html`<details
        class="subsec"
        ?open=${this.fsOpen[key] || list.some(({ m }) => m.id === msel)}
        @toggle=${(e: Event) => {
          if (e.target === e.currentTarget)
            this.fsOpen[key] = (e.target as HTMLDetailsElement).open;
        }}
      >
        <summary><span>${title}</span><small>${list.length}</small></summary>
        ${hint}
        <div class="imarks-list">${rows(list)}</div>
        <div class="row-buttons">
          <button type="button" class="secondary" @click=${() => addMark(kind)}>
            ＋ ${addLabel}
          </button>
        </div>
      </details>`;
    const pills = group("value");
    const labels = group("label");
    const buttons = group("button");
    const lp = html`<details
      class="subsec"
      ?open=${this.fsOpen.lp || [...pills, ...labels].some(({ m }) => m.id === msel)}
      @toggle=${(e: Event) => {
        if (e.target === e.currentTarget)
          this.fsOpen.lp = (e.target as HTMLDetailsElement).open;
      }}
    >
      <summary>
        <span>${t("heat.img_labels_pills")}</span
        ><small>${pills.length + labels.length}</small>
      </summary>
      ${sub("labels", t("heat.img_labels"), labels, nothing, t("heat.add_label"), "label")}
      ${sub("marks", t("heat.img_pills"), pills, html`<span class="hint">${t("heat.img_more_values_hint")}</span>`, t("heat.add_mark"))}
    </details>`;
    void fs;
    // Ikony Vi (Rekuperace, koment 653): vlastní seznam; klepnutí na ikonu ve schématu ji tu rozbalí.
    const icons = group("icon");
    const images = group("image");
    return html`${images.length || this.iconsOn() ? sub("images", t("heat.img_images"), images, nothing, t("heat.add_image"), "image") : nothing}${lp}${sub("buttons", t("heat.img_buttons"), buttons, nothing, t("heat.add_button"), "button")}${icons.length || this.iconsOn() ? sub("icons", t("heat.img_icons"), icons, nothing, t("heat.add_icon"), "icon") : nothing}`;
  }

  /** Entita a další, které se s ní sčítají (koment O367); pod poslední je prázdné pole pro přidání. */
  private sumFields(label: string, v: { entity?: string; add?: string[] }, more: boolean, domains: string[], set: (v: { entity?: string; add?: string[] }) => void): TemplateResult {
    const add = sumIds(undefined, v.add);
    const save = (entity: string | undefined, list: string[]) => {
      // Smazaná první entita: na její místo přijde další.
      const [first, ...rest] = entity ? [entity, ...list] : list;
      const next = rest.filter((x) => x && x !== first);
      set({ entity: first || undefined, add: next.length ? [...new Set(next)] : undefined });
    };
    // První pole prázdné = entita hodnoty; další se k ní přičtou a zůstanou na svém místě.
    const keep = (list: string[]) => (v.entity ? save(v.entity, list) : set({ entity: undefined, add: list.length ? [...new Set(list)] : undefined }));
    return html`${entityField({ hass: this.hass, label, value: v.entity, domains, onChange: (x) => save(x || undefined, add) })}
      ${add.map((id, k) => entityField({ hass: this.hass, label: `${label} ${k + 2}`, value: id, domains, onChange: (x) => keep(x ? add.map((y, j) => (j === k ? x : y)) : add.filter((_, j) => j !== k)) }))}
      ${more || add.length ? entityField({ hass: this.hass, label: this.t("heat.pipe_run_more"), value: "", domains, onChange: (x) => x && keep([...add, x]) }) : nothing}`;
  }

  /** Energie: výkon části a co znamená kladná hodnota (s živou ukázkou). */
  private powerEditor(i: number, p: HeatPartConfig): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const pw = p.power ?? {};
    const id = pw.entity ?? p.value?.entity;
    const sum = sumIds(id, pw.add);
    const st = id ? this.hass?.states?.[id] : undefined;
    // Víc entit: ukázka je součet ve W, jinak hodnota entity.
    const n = sum.length > 1 ? sumWatts(this.hass, sum) : st ? Number(st.state) : NaN;
    const unit = sum.length > 1 ? "W" : String(st?.attributes?.unit_of_measurement ?? "");
    const pos = p.type === "battery" ? "charge" : p.type === "grid" ? "import" : p.type === "pv" ? "produce" : "consume";
    const neg = p.type === "battery" ? "discharge" : p.type === "grid" ? "export" : "back";
    const now = Number.isFinite(n) ? t(`heat.pw_now_${(n >= 0) !== !!pw.invert ? pos : neg}`, { v: `${Math.abs(n).toLocaleString()} ${unit}`.trim() }) : "";
    const set = (patch: Partial<NonNullable<HeatPartConfig["power"]>>) => {
      const next = { ...pw, ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === "" || next[k] === false) delete next[k];
      this.patchPart(i, { power: Object.keys(next).length ? (next as HeatPartConfig["power"]) : undefined });
    };
    return html`<details class="subsec" open>
      <summary><span>${t("heat.pw_title")}</span></summary>
      ${this.sumFields(t("heat.pw_entity"), pw, !!(p.type === "battery" ? pw.entity : id), ["sensor", "input_number", "number"], set)}
      <span class="hint">${t("heat.pw_entity_hint")} ${t("heat.sum_hint")}</span>
      ${sum.length > 1 && p.value?.entity ? html`<span class="hint">${t("heat.sum_value_hint")}</span>` : nothing}
      ${p.type === "inverter" || p.type === "home" ? nothing : segmentedField<string>({ label: t("heat.pw_positive"), value: pw.invert ? "neg" : "pos", options: [{ value: "pos", label: t(`heat.pw_is_${pos}`) }, { value: "neg", label: t(`heat.pw_is_${neg}`) }], onChange: (v) => set({ invert: v === "neg" || undefined }) })}
      ${now ? html`<span class="hint">${now}</span>` : nothing}
      ${p.type === "battery" ? nothing : html`${this.sumFields(t("heat.en_entity"), p.energy ?? {}, !!p.energy?.entity, ["sensor", "input_number"], (v) => this.patchPart(i, { energy: v.entity ? { entity: v.entity, ...(v.add ? { add: v.add } : {}) } : undefined }))}
        <span class="hint">${t("heat.en_entity_hint")}</span>`}
    </details>`;
  }

  private partEditor(i: number, p: HeatPartConfig): TemplateResult {
    if (p.type === "label") return this.labelEditor(i, p);
    const powerBlock = ENERGY_PARTS.includes(p.type) && p.type !== "inverter" ? this.powerEditor(i, p) : nothing;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const set = (patch: Partial<HeatPartConfig>) => this.patchPart(i, patch);
    const lines = p.lines ?? [];
    // Nově zapnutá barva podle teploty přechází plynule (koment O40); dřív nastavené rozsahy zůstanou po stupních.
    const smoothModes = ["smooth", "steps"] as const;
    const wTarget = waterTarget(this.hass, p);
    const water = waterGradient(p.temp_color?.gradient, wTarget);
    const smooth = p.temp_color?.smooth ?? (p.temp_color?.on || p.temp_color?.text ? undefined : true);
    const sub = (title: string, content: unknown) => html`<details class="subsec"><summary><span>${title}</span></summary>${content}</details>`;
    // Energie (návrh 12): zařízení společné pro obě schémata; dlaždice jen ve Zjednodušeném, pilulka jen ve Vlastním.
    const dev = this.imageAllowed();
    const img = this.isImg();
    const look = sub(
      t("heat.ed_look"),
      html`${this.tileBgField(t, p.bg_mode ?? (p.bg ? "color" : "default"), p.bg, true, (mode, color) => set({ bg_mode: mode === "default" ? undefined : (mode as HeatPartConfig["bg_mode"]), bg: color }))}
        ${switchField({ label: t("heat.ed_icon_anim"), checked: p.anim !== "still", hint: t("heat.ed_icon_anim_hint"), onChange: (v) => set({ anim: v ? undefined : "still" }) })}
        ${p.anim !== "still" && (p.type === "source" || /fan|heat-pump/.test(p.icon ?? "")) ? this.spinEditor(p, set) : nothing}
        <details class="subsec"><summary><span>${t("looks.rules_title")}</span></summary>${this.partRules(p)}</details>`,
    );
    const nodes = this.view === "schema" ? sub(`${t("heat.ed_nodes")} (${p.name ?? t(`heat.type_${p.type}`)})`, this.nodesEditor(i, p)) : nothing;
    // Přehledně po skupinách (připomínka 7): nahoře jen název, ikona a poloha, zbytek v rozbalovacích
    // panelech; druh části se určí při přidání a je až v Pokročilé (připomínka 8).
    return html`<div class="part-body">${powerBlock}
      ${textField({ label: t("editor.text_name"), value: p.name, placeholder: t(`heat.type_${p.type}`), onChange: (v) => set({ name: v || undefined }) })}
      ${numberField({ label: t("heat.ed_row_name"), value: p.name_size, min: 6, max: 40, step: 0.5, placeholder: 9.5, onChange: (v) => set({ name_size: v }) })}
      ${iconField({ hass: this.hass, label: t("heat.ed_icon"), value: p.icon, placeholder: TYPE_ICON[p.type], onChange: (v) => set({ icon: v || undefined }) })}
      ${iconField({ hass: this.hass, label: t(dev ? "heat.dev_icon_zero" : "heat.ed_icon_off"), value: p.icon_off, placeholder: p.icon || TYPE_ICON[p.type], onChange: (v) => set({ icon_off: v || undefined }) })}
      <span class="hint">${t("heat.ed_icon_hint")}</span>
      ${sub(
        t("heat.ed_show"),
        html`${p.type === "battery" ? this.batterySocField(p, set) : nothing}
          ${this.runFields({ title: t("heat.ed_run"), run: p.run, mode: p.run_mode, stateLabel: t("heat.ed_run_state"), stateHint: t("heat.ed_run_hint"), modeLabel: t("heat.run_mode"), save: (run, run_mode) => set({ run, run_mode }) })}
          ${p.type === "battery" ? html`<span class="hint">${t("energy.ed_soc_run_hint")}</span>` : nothing}
          ${runEntity(p.run) || p.switch?.entity || p.pump?.entity ? switchField({ label: t("heat.ed_since"), checked: p.since === true, hint: t("heat.ed_since_hint"), onChange: (v) => set({ since: v || undefined }) }) : nothing}
          ${p.type !== "valve" ? this.fieldRow(t("heat.ed_value"), p.value, (f) => set({ value: f }), false, undefined, img ? undefined : 22) : nothing}
          ${[0, 1].map((k) => this.fieldRow(t("heat.ed_line", { n: String(k + 1) }), lines[k], (f) => {
            const next = [...lines];
            if (f) next[k] = f;
            else next.splice(k, 1);
            set({ lines: next.filter(Boolean).length ? next.filter(Boolean) : undefined });
          }, true, undefined, img ? undefined : 10.5))}`,
      )}
      ${sub(
        t("heat.ed_control"),
        html`<div class="group">
            <p class="group-head">${p.type === "circulation" ? t("heat.ed_main_switch") : t("heat.ed_switch")}</p>
            ${entityField({ hass: this.hass, label: t("editor.entity"), value: p.switch?.entity, domains: ["switch", "input_boolean", "light", "climate", "water_heater"], onChange: (v) => set({ switch: v ? { ...p.switch, entity: v } : undefined }) })}
            ${p.switch?.entity ? this.confirmRow(confirmOf(p.switch), p.name ?? t(`heat.type_${p.type}`), (c) => set({ switch: { ...p.switch, confirm: c, confirm_text: undefined } })) : nothing}
          </div>
          ${p.type === "circulation"
            ? html`${entityField({ hass: this.hass, label: t("heat.ed_manual"), value: p.manual?.entity, domains: ["input_boolean", "switch"], onChange: (v) => set({ manual: v ? { entity: v } : undefined }) })}
                ${!p.pump?.entity || p.since ? nothing : entityField({ hass: this.hass, label: t("heat.ed_pump"), value: p.pump?.entity, domains: ["switch", "binary_sensor", "input_boolean"], onChange: (v) => set({ pump: v ? { entity: v } : undefined }) })}`
            : nothing}
          ${p.type === "booster" ? this.stagesEditor(i, p) : nothing}
          ${p.type === "dhw" || p.type === "house" || p.type === "buffer" || p.type === "source" ? html`<div class="group">${this.stepEditor(i, p)}</div>` : nothing}`,
      )}
      ${p.type === "source" ? sub(t("heat.ed_cop"), this.copEditor(p, set)) : nothing}
      ${p.type === "dhw" ? sub(t("heat.ed_boost"), this.boostEditor(p, set)) : nothing}
      ${p.type === "battery" ? sub(t("heat.ed_bat_color"), this.batteryColorEditor(p, set)) : nothing}
      ${p.type === "dhw" || p.type === "buffer"
        ? sub(
            t("heat.ed_temp_color"),
            html`${switchField({ label: p.type === "dhw" ? t("heat.ed_tc_drop") : t("heat.ed_tc_on"), checked: !!p.temp_color?.on, onChange: (v) => set({ temp_color: { ...p.temp_color, on: v || undefined, smooth } }) })}
              ${switchField({ label: t("heat.ed_tc_text"), checked: !!p.temp_color?.text, onChange: (v) => set({ temp_color: { ...p.temp_color, text: v || undefined, smooth } }) })}
              ${p.temp_color?.on || p.temp_color?.text
                ? segmentedField<string>({ label: t("heat.ed_tc_mode"), value: p.temp_color.smooth ? "smooth" : "steps", options: (smoothModes).map((v) => ({ value: v, label: t(`heat.ed_tc_${v}`) })), onChange: (v) => set({ temp_color: { ...p.temp_color, smooth: v === "smooth" } }) })
                : nothing}
              ${(p.temp_color?.on || p.temp_color?.text) && p.temp_color.smooth
                ? html`${entityField({ hass: this.hass, label: t("heat.ed_tc_target"), value: p.temp_color.target, domains: ["number", "input_number", "sensor", "climate", "water_heater"], onChange: (v) => set({ temp_color: { ...p.temp_color, target: v || undefined } }) })}
                  <span class="hint">${t("heat.ed_tc_target_hint")}${wTarget === undefined ? nothing : html` <b>${t("heat.ed_tc_target_now", { value: String(wTarget) })}</b>`}</span>
                  ${gradientField({ t, value: p.temp_color.gradient, lo: water.from, hi: water.to, at: water.at, atColor: water.at_color, unit: "°C", defaults: waterGradient(undefined, wTarget), onChange: (v) => set({ temp_color: { ...p.temp_color, gradient: v } }) })}`
                : nothing}
              ${(p.temp_color?.on || p.temp_color?.text) && !p.temp_color.smooth
                ? html`${(p.temp_color.ranges ?? DEFAULT_RANGES).map((r, k) => html`<div class="pair">
                      ${numberField({ label: t("heat.ed_tc_to"), value: r.to, placeholder: null, onChange: (v) => set({ temp_color: { ...p.temp_color, ranges: (p.temp_color!.ranges ?? DEFAULT_RANGES).map((x, j) => (j === k ? { ...x, to: v ?? x.to } : x)) } }) })}
                      <vi-color-picker .label=${t("heat.ed_tc_color")} .value=${r.color} @value-changed=${(e: CustomEvent<{ value: string }>) => set({ temp_color: { ...p.temp_color, ranges: (p.temp_color!.ranges ?? DEFAULT_RANGES).map((x, j) => (j === k ? { ...x, color: e.detail.value } : x)) } })}></vi-color-picker>
                    </div>`)}
                    <button type="button" class="secondary" @click=${() => set({ temp_color: { ...p.temp_color, ranges: [...(p.temp_color!.ranges ?? DEFAULT_RANGES), { to: 100, color: "#ffffff" }] } })}>${t("heat.ed_tc_add")}</button>`
                : nothing}`,
          )
        : nothing}
      ${dev ? nothing : look}
      ${sub(
        t("editor.gestures"),
        // Bez oken (připomínky 87, 100): vyskakovací okna se nastaví přes Popup.
        html`${this.actionRow(t("heat.ed_tap"), p.tap_action, t("tap.more-info"), (v) => set({ tap_action: v, tap_window: undefined }))}
          ${this.actionRow(t("heat.ed_hold"), p.hold_action, t("tap.none"), (v) => set({ hold_action: v, hold_window: undefined }))}
          <span class="hint">${t("heat.ed_hold_hint")}</span>`,
      )}
      ${this.view === "list" ? sub(t("heat.ed_row_sizes"), this.rowEditor(p, set)) : nothing}
      ${dev ? nothing : nodes}
      ${dev && !img ? sub(t("heat.dev_tile"), html`${look}${nodes}`) : nothing}
      ${dev && img ? this.devicePill(p) : nothing}
      ${sub(
        t("editor.section_advanced"),
        html`${selectField({ label: t("heat.ed_type"), value: p.type, options: this.partTypes().map((x) => ({ value: x, label: t(`heat.type_${x}`) })), onChange: (v) => set({ type: v as PartType, nodes: undefined }) })}
          <span class="hint">${t("heat.ed_type_hint")}</span>`,
      )}
      <div class="row-buttons">
        <button type="button" class="secondary danger" @click=${() => this.saveParts(this.parts().filter((_, j) => j !== i))}>${t("heat.ed_remove")}</button>
      </div>
    </div>`;
  }

  /** COP tepelného čerpadla: entita, nebo výpočet výkon ÷ příkon; barvy podle mezí. */
  private copEditor(p: HeatPartConfig, set: (patch: Partial<HeatPartConfig>) => void): TemplateResult {
    const t = (k: string) => this.t(k);
    const c: HeatCop = p.cop ?? {};
    const put = (patch: Partial<HeatCop>) => {
      const next = { ...c, ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === "") delete next[k];
      set({ cop: Object.keys(next).length ? (next as HeatCop) : undefined });
    };
    const calc = !c.entity && (c.heat !== undefined || c.power !== undefined || this.copCalc);
    return html`${segmentedField<string>({ label: t("heat.ed_cop_source"), value: calc ? "calc" : "entity", options: [{ value: "entity", label: t("heat.cop_entity") }, { value: "calc", label: t("heat.cop_calc") }], onChange: (v) => { this.copCalc = v === "calc"; put(v === "calc" ? { entity: undefined } : { heat: undefined, power: undefined }); } })}
      ${calc
        ? html`${entityField({ hass: this.hass, label: t("heat.ed_cop_heat"), value: c.heat, domains: ["sensor"], onChange: (v) => put({ heat: v || undefined }) })}
            ${entityField({ hass: this.hass, label: t("heat.ed_cop_power"), value: c.power, domains: ["sensor"], onChange: (v) => put({ power: v || undefined }) })}
            <span class="hint">${t("heat.ed_cop_calc_hint")}</span>`
        : entityField({ hass: this.hass, label: t("editor.entity"), value: c.entity, domains: ["sensor", "input_number", "number"], onChange: (v) => put({ entity: v || undefined }) })}
      ${numberField({ label: t("heat.ed_decimals"), value: c.decimals, min: 0, max: 2, step: 1, placeholder: 1, onChange: (v) => put({ decimals: v }) })}
      ${switchField({ label: t("heat.ed_cop_colors"), checked: c.colors !== false, onChange: (v) => put({ colors: v ? undefined : false }) })}
      ${c.colors !== false
        ? html`<div class="pair">
            ${numberField({ label: t("heat.ed_cop_lo"), value: c.lo, step: 0.1, placeholder: 2.5, onChange: (v) => put({ lo: v }) })}
            ${numberField({ label: t("heat.ed_cop_hi"), value: c.hi, step: 0.1, placeholder: 3.5, onChange: (v) => put({ hi: v }) })}
          </div>`
        : nothing}
      ${switchField({ label: t("heat.ed_cop_tile"), checked: c.tile !== false, onChange: (v) => put({ tile: v ? undefined : false }) })}
      ${switchField({ label: t("heat.ed_cop_summary"), checked: c.summary !== false, onChange: (v) => put({ summary: v ? undefined : false }) })}`;
  }

  private copCalc = false;

  /** Rychlý ohřev vody na dlaždici TUV. */
  private boostEditor(p: HeatPartConfig, set: (patch: Partial<HeatPartConfig>) => void): TemplateResult {
    const t = (k: string) => this.t(k);
    const b: HeatBoost = p.boost ?? {};
    const put = (patch: Partial<HeatBoost>) => {
      const next = { ...b, ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === "") delete next[k];
      set({ boost: Object.keys(next).length ? (next as HeatBoost) : undefined });
    };
    return html`${entityField({ hass: this.hass, label: t("editor.entity"), value: b.entity, domains: ["switch", "input_boolean", "button", "input_button", "script"], onChange: (v) => put({ entity: v || undefined }) })}
      ${b.entity
        ? html`${textField({ label: t("editor.text_name"), value: b.name, placeholder: t("heat.boost"), onChange: (v) => put({ name: v || undefined }) })}
            ${iconField({ hass: this.hass, label: t("heat.ed_icon"), value: b.icon, placeholder: "mdi:flash", onChange: (v) => put({ icon: v || undefined }) })}
            ${entityField({ hass: this.hass, label: t("heat.ed_boost_until"), value: b.until, onChange: (v) => put({ until: v || undefined }) })}
            <span class="hint">${t("heat.ed_boost_until_hint")}</span>
            ${this.confirmRow(confirmOf({ confirm: b.confirm, confirm_text: b.confirm_text }), b.name ?? t("heat.boost"), (cf) => put({ confirm: cf, confirm_text: undefined }))}`
        : html`<span class="hint">${t("heat.ed_boost_hint")}</span>`}`;
  }

  /** Stavové štítky: sdílený editor (předvolby, pořadí tažením, poloha). */
  protected statusEditor(faultOnly = false): TemplateResult {
    return statusEditor({
      t: (k, v) => this.t(k, v),
      hass: this.hass,
      config: this.hc,
      set: (key, value) => this.set(key, value),
      open: this.openItem.st,
      setOpen: (k) => this.setOpenItem("st", k),
      parts: this.parts().filter((q) => q.type !== "label").map((q) => ({ id: q.id, name: q.name ?? this.t(`heat.type_${q.type}`) })),
      rules: (k, entity) => this.rulesFor(`st${k}`, entity),
      moveRules: (from, to, count) => this.moveKeyedRules("st", count, from, to),
      dropRules: (k) => this.dropKeyedRules("st", k),
      hasFaultRule: (e) => (this.animRules().card ?? []).some((r) => r.entity === e),
      onFaultEntity: (from, to) => {
        const all = this.animRules();
        const card = moveFaultRule(this.hass, all.card ?? [], from, to);
        if (card === all.card) return;
        const { card: _old, ...rest } = all;
        void _old;
        const next = card.length ? { ...rest, card } : rest;
        this.set("anim_rules", Object.keys(next).length ? next : undefined);
      },
      onFaultRule: (e) => {
        const all = this.animRules();
        if ((all.card ?? []).some((r) => r.entity === e)) return;
        this.set("anim_rules", { ...all, card: [faultRule(this.hass, e), ...(all.card ?? [])] });
      },
      faultOnly,
      kinds: this.statusKinds(),
    });
  }

  /** Druhy stavových štítků k nabídnutí (Energie má vlastní). */
  protected statusKinds(): StatusKind[] | undefined {
    return undefined;
  }

  /** Režimy: sdílený editor; v Zjednodušené navíc volba zobrazení. */
  protected modesEditor(): TemplateResult {
    const t = (k: string) => this.t(k);
    const n = Array.isArray(this.hc.mode_groups) ? this.hc.mode_groups.length : 0;
    return html`${super.modesEditor()}
      ${n && this.view === "compact" ? switchField({ label: t("heat.ed_modes_compact"), checked: this.hc.modes_compact === true, onChange: (v) => this.set("modes_compact", v || undefined) }) : nothing}`;
  }

  /** Podoba Řádky: velikosti v tomto řádku (připomínka 171). Texty stavů se přepisují v Hodnota / Řádek. */
  private rowEditor(p: HeatPartConfig, set: (patch: Partial<HeatPartConfig>) => void): TemplateResult {
    const t = (k: string) => this.t(k);
    const rw = p.row ?? {};
    const put = (k: "icon" | "name" | "line" | "value" | "graph_hours", v: number | undefined) => {
      const next = { ...rw, [k]: v };
      for (const x of Object.keys(next) as (keyof typeof next)[]) if (next[x] === undefined) delete next[x];
      set({ row: Object.keys(next).length ? next : undefined });
    };
    return html`${numberField({ label: t("heat.ed_row_icon"), value: rw.icon, min: 16, max: 64, step: 2, placeholder: 30, onChange: (v) => put("icon", v) })}
      ${numberField({ label: t("heat.ed_row_name"), value: rw.name, min: 8, max: 40, step: 1, placeholder: 15, onChange: (v) => put("name", v) })}
      ${numberField({ label: t("heat.ed_row_line"), value: rw.line, min: 8, max: 32, step: 1, placeholder: 11, onChange: (v) => put("line", v) })}
      ${numberField({ label: t("heat.ed_row_value"), value: rw.value, min: 10, max: 48, step: 1, placeholder: 26, onChange: (v) => put("value", v) })}
      ${switchField({ label: t("heat.ed_row_graph"), checked: rw.graph === true, hint: t("heat.ed_row_graph_hint"), onChange: (v) => set({ row: { ...rw, graph: v || undefined } }) })}
      ${rw.graph ? numberField({ label: t("sensor.g_hours"), value: rw.graph_hours, min: 1, max: 168, step: 1, placeholder: 6, onChange: (v) => set({ row: { ...rw, graph_hours: v } }) }) : nothing}
      <span class="hint">${t("heat.ed_row_hint")}</span>`;
  }

  private stagesEditor(i: number, p: HeatPartConfig): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const stages = p.stages ?? [];
    const save = (list: NonNullable<HeatPartConfig["stages"]>) => this.patchPart(i, { stages: list.length ? list : undefined });
    return html`<p class="group-title">${t("heat.ed_stages")}</p>
      ${stages.map((s, k) => html`<div class="group">
        ${entityField({ hass: this.hass, label: `${k + 1}. ${t("heat.ed_stage")}`, value: s.entity, domains: ["switch", "input_boolean"], onChange: (v) => save(stages.map((x, j) => (j === k ? { ...x, entity: v } : x))) })}
        ${numberField({ label: "kW", value: s.kw, placeholder: null, onChange: (v) => save(stages.map((x, j) => (j === k ? { ...x, kw: v } : x))) })}
        ${s.entity ? this.confirmRow(confirmOf(s), `${p.name ?? t(`heat.type_${p.type}`)} ${s.kw ?? k + 1}`, (c) => save(stages.map((x, j) => (j === k ? { ...x, confirm: c, confirm_text: undefined } : x)))) : nothing}
        <button type="button" class="secondary" @click=${() => save(stages.filter((_, j) => j !== k))}>${t("heat.ed_node_remove")}</button>
      </div>`)}
      <button type="button" class="secondary" @click=${() => save([...stages, { entity: "", kw: (stages.length + 1) * 3 }])}>${t("heat.ed_stage_add")}</button>`;
  }

  private stepEditor(i: number, p: HeatPartConfig): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const s = p.step ?? {};
    const set = (patch: Record<string, unknown>) => {
      const next = { ...s, ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === "") delete next[k];
      this.patchPart(i, { step: Object.keys(next).length ? (next as HeatPartConfig["step"]) : undefined });
    };
    const e = s.else ?? {};
    return html`<p class="group-title">${t("heat.ed_step")}</p>
      ${entityField({ hass: this.hass, label: t("heat.ed_step_entity"), value: s.entity, domains: ["number", "input_number", "select", "input_select"], onChange: (v) => set({ entity: v || undefined }) })}
      ${s.entity
        ? html`${segmentedField<string>({ label: t("heat.ed_step_control"), value: s.control ?? "buttons", options: [{ value: "buttons", label: "− / +" }, { value: "slider", label: t("heat.ed_step_slider") }], onChange: (v) => set({ control: v === "slider" ? "slider" : undefined }) })}
            ${s.control === "slider" ? html`<span class="hint">${t("heat.ed_step_slider_hint")}</span>` : nothing}
            ${numberField({ label: t("heat.ed_step_by"), value: s.step, step: 0.1, placeholder: entityStep(this.hass, s.entity), onChange: (v) => set({ step: v }) })}
            ${this.actionRow(t("heat.ed_step_down"), s.down_action, t("heat.ed_step_default"), (v) => set({ down_action: v }))}
            ${this.actionRow(t("heat.ed_step_up"), s.up_action, t("heat.ed_step_default"), (v) => set({ up_action: v }))}
            ${entityField({ hass: this.hass, label: t("heat.ed_step_when"), value: s.when?.entity, onChange: (v) => set({ when: v ? { entity: v } : undefined }) })}
            ${s.when?.entity
              ? html`<span class="hint">${t("heat.ed_step_when_hint")}</span>
                  ${entityField({ hass: this.hass, label: t("heat.ed_step_else"), value: e.entity, domains: ["number", "input_number", "select", "input_select"], onChange: (v) => set({ else: v ? { ...e, entity: v } : undefined }) })}
                  ${e.entity ? this.actionRow(t("heat.ed_step_down"), e.down_action, t("heat.ed_step_default"), (v) => set({ else: { ...e, down_action: v } })) : nothing}
                  ${e.entity ? this.actionRow(t("heat.ed_step_up"), e.up_action, t("heat.ed_step_default"), (v) => set({ else: { ...e, up_action: v } })) : nothing}`
              : nothing}`
        : nothing}`;
  }

  private schemaSection(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const c = this.hc;
    const parts = this.parts();
    const pipes = c.pipes ?? {};
    const setPipes = (patch: Record<string, unknown>) => {
      const next = { ...pipes, ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === "") delete next[k];
      this.set("pipes", Object.keys(next).length ? next : undefined);
    };
    const full = this.view === "schema";
    const energy = this.partTypes().includes("pv");
    const img = this.isImg();
    // Vybraná pilulka zařízení v náhledu otevře to zařízení (návrh 12).
    const selMark = img ? (Array.isArray(c.marks) ? c.marks : []).find((m) => m.id === imgEditState().msel) : undefined;
    const selPart = selMark && this.isDeviceMark(selMark) ? selMark.part : undefined;
    const partsList = html`
      ${parts.map(
        (p, i) =>
          listRow({
            drag: { label: t("editor.item_move"), index: i, count: parts.length, move: (a, b) => this.reorderParts(a, b) },
            icon: p.icon || TYPE_ICON[p.type],
            name: p.name ?? t(`heat.type_${p.type}`),
            sub: p.name && p.name !== t(`heat.type_${p.type}`) ? t(`heat.type_${p.type}`) : undefined,
            open: this.openPart === p.id || selPart === p.id,
            onToggle: (o) => {
              if (o) this.openPart = p.id;
            },
            remove: { label: t("heat.ed_remove"), onRemove: () => { this.remember(); this.saveParts(this.parts().filter((_, j) => j !== i)); } },
            // Koment 556: volby dlaždice (Zobrazit název, ikonu…) i tady, stejně jako v celé obrazovce.
            body: html`${img ? nothing : this.tileEditor(i, p)}${this.partEditor(i, p)}`,
          }),
      )}
      ${selectField({ label: t("heat.ed_add"), value: "", options: [{ value: "", label: "+" }, ...this.partTypes().map((x) => ({ value: x, label: t(`heat.type_${x}`) }))], onChange: (v) => v && this.addPart(v as PartType) })}
    `;
    const chips = html` ${
      full && this.imageAllowed() && this.schemaKindChoice()
        ? segmentedField<string>({
            label: t("heat.ed_schema_kind"),
            value: img ? "image" : "auto",
            options: [
              { value: "auto", label: t("heat.schema_auto") },
              { value: "image", label: t("heat.schema_image") },
            ],
            onChange: (v) => {
        this.set("schema", v === "image" ? "image" : undefined);
        // Vlastní poprvé: pilulky všech částí rozložené po obrázku, aby bylo co táhnout (komentář 193).
        if (v === "image" && !(Array.isArray(c.marks) && c.marks.length)) {
          const ps = parts.filter((p) => p.type !== "label");
          const cols = Math.max(1, Math.ceil(Math.sqrt(ps.length * 2)));
          this.set("marks", ps.map((p, k) => ({ id: `m${k + 1}`, part: p.id, x: Math.round(((k % cols) + 0.5) * (100 / cols)), y: Math.round((Math.floor(k / cols) + 0.5) * (100 / Math.ceil(ps.length / cols))) })));
        }
      } }) : nothing}`;
    const imgEd = html`      ${full && img ? this.imageEditor() : nothing}`;
    const graph = html`      ${full && energy ? this.energyGraphEditor() : full && !energy ? this.tempGraphEditor() : nothing}`;
    const buttons = html`      ${full && img ? html`<div class="row-buttons"><button type="button" class="secondary" ?disabled=${!this.undoStack.length} @click=${() => this.undo()}>↶ ${t("heat.ed_undo")}</button></div>` : full ? html`<span class="hint">${t("heat.ed_schema_hint")}</span>
      <div class="row-buttons"><button type="button" class="secondary" @click=${() => this.openSchemaFs()}>✎ ${t("heat.ed_fullscreen_edit")}</button></div>
      <span class="hint">${t("heat.ed_preview_hint")}</span>
      <div class="row-buttons">
        <button type="button" class="secondary" ?disabled=${!this.undoStack.length} @click=${() => this.undo()}>↶ ${t("heat.ed_undo")}</button>
        <button type="button" class="secondary" @click=${() => { this.remember(); const ps = { ...(c.pipe_settings ?? {}) }; for (const k of Object.keys(ps)) { const rest = { ...(ps[k] ?? {}) }; delete rest.via; delete rest.path; if (Object.keys(rest).length) ps[k] = rest; else delete ps[k]; } this.set("pipe_settings", Object.keys(ps).length ? ps : undefined); }}>↺ ${t("heat.ed_reset_pipes")}</button>
        <button type="button" class="secondary" @click=${() => this.set("edit_lock", c.edit_lock ? undefined : true)}>${c.edit_lock ? "🔒 " + t("heat.ed_locked") : "🔓 " + t("heat.ed_unlocked")}</button>
      </div>` : html`<span class="hint">${t("heat.ed_parts_hint")}</span>`}`;
    // Energie má bez volby šipky, Topení čárky (stejně jako karta).
    const animDef = energy && full ? "arrows" : "dash";
    const pipesBox = html`      ${!img && (full || this.variant === "flow") ? html`<details class="subsec">
        <summary><span>${t("heat.ed_pipes")}</span></summary>
        ${selectField({ label: t("heat.ed_pipe_anim"), value: pipes.animation ?? animDef, options: PIPE_ANIMS.map((a) => ({ value: a, label: t(`heat.panim_${a}`) })), onChange: (v) => setPipes({ animation: v === animDef ? undefined : v }) })}
        ${energy && full && (pipes.animation ?? animDef) !== "none"
          ? html`${segmentedField<string>({ label: t("heat.img_speed_mode"), value: pipes.speed_mode ?? "power", options: ["power", "fixed"].map((x) => ({ value: x, label: t(`heat.img_speed_${x}`) })), onChange: (v) => setPipes({ speed_mode: v === "fixed" ? "fixed" : undefined }) })}<span class="hint">${t(pipes.speed_mode === "fixed" ? "heat.img_speed_fixed_hint" : "heat.flow_speed_sum_hint")}</span>`
          : nothing}
        ${(pipes.animation ?? animDef) !== "none" ? numberField({ label: t(energy && full ? "heat.img_speed" : "heat.ed_pipe_speed"), value: pipes.speed, min: 0.25, max: 4, step: 0.25, placeholder: 1, hint: t("heat.ed_pipe_speed_hint"), onChange: (v) => setPipes({ speed: v === 1 ? undefined : v }) }) : nothing}
        ${numberField({ label: t("heat.ed_pipe_width"), value: pipes.width, min: 2, max: 12, step: 1, placeholder: 6, hint: t("heat.ed_pipe_width_hint"), onChange: (v) => setPipes({ width: v === 6 ? undefined : v }) })}
        ${full ? nothing : colorField({ label: t("heat.ed_flow_pipe_color"), value: pipes.supply, inherited: t("editor.use_default"), preview: String(tv("color-heat")), clearLabel: t("editor.use_default"), onChange: (v) => setPipes({ supply: v || undefined }) })}
        ${!c.cooling?.entity ? nothing : entityField({ hass: this.hass, label: t("heat.ed_cooling"), value: c.cooling?.entity, onChange: (v) => this.set("cooling", v ? { entity: v } : undefined) })}
        ${/* Koment O29: rychlost podle průtoku a Chlazení jen tam, kde už jsou nastavené (jdou tu zrušit). */ !energy && Object.keys(pipes.flow_entities ?? {}).length && (pipes.animation ?? "dash") !== "none"
          ? html`<details class="subsec">
              <summary><span>${t("heat.ed_flow_rate")}</span>${Object.keys(pipes.flow_entities ?? {}).length ? html`<small>${Object.keys(pipes.flow_entities ?? {}).length}</small>` : nothing}</summary>
              <span class="hint">${t("heat.ed_flow_rate_hint")}</span>
              ${(["s", "r", "w", "c"] as const).map((k) =>
                entityField({
                  hass: this.hass,
                  label: t(`heat.flow_rate_${k}`),
                  value: pipes.flow_entities?.[k],
                  domains: ["sensor", "number", "input_number"],
                  onChange: (v) => {
                    const fe = { ...(pipes.flow_entities ?? {}) } as Record<string, string | undefined>;
                    if (v) fe[k] = v;
                    else delete fe[k];
                    setPipes({ flow_entities: Object.keys(fe).length ? fe : undefined });
                  },
                }),
              )}
              ${Object.keys(pipes.flow_entities ?? {}).length
                ? numberField({ label: t("heat.ed_flow_max"), value: pipes.flow_max, min: 1, max: 500, step: 1, placeholder: 30, hint: t("heat.ed_flow_max_hint"), onChange: (v) => setPipes({ flow_max: v === 30 ? undefined : v }) })
                : nothing}
            </details>`
          : nothing}
        ${full ? this.pipesEditor() : nothing}
      </details>` : nothing}`;
    // Energie (návrh 12): volby vybraného schématu, pak jeden seznam Zařízení pro obě schémata, nakonec Graf pod schématem.
    if (this.imageAllowed())
      return html`${chips}${imgEd}${img ? nothing : html`${pipesBox}${buttons}${full ? html`<div class="row-buttons"><button type="button" class="secondary" @click=${() => this.openSchemaFs()}>✎ ${t("heat.ed_fullscreen_edit")}</button></div>` : nothing}`}
        ${parts.length ? html`<p class="group-title">${t("heat.dev_list")} (${parts.length})</p>` : nothing}${partsList}
        ${full && img ? this.imgLists() : nothing}
        ${graph}`;
    return html`
${chips}${imgEd}${graph}
      ${energy || !usesTecomat(c) ? nothing : switchField({ label: t("curve.ed_tecomat"), checked: c.tecomat !== false, hint: t("curve.ed_tecomat_hint"), onChange: (v) => this.set("tecomat", v ? undefined : false) })}
${buttons}
      ${img
        ? html`<details class="subsec"><summary><span>${t("heat.img_sources")}</span><small>${parts.length}</small></summary>
            <span class="hint">${t("heat.img_sources_hint")}</span>
            ${partsList}
          </details>`
        : html`${parts.length ? html`<p class="group-title">${t("heat.ed_items")}</p>` : nothing}${partsList}`}
${pipesBox}
    `;
  }

  /** Rychlost vrtule podle výkonu (připomínka 63). */
  private spinEditor(p: HeatPartConfig, set: (patch: Partial<HeatPartConfig>) => void): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const sp = p.spin ?? {};
    const put = (patch: Partial<NonNullable<HeatPartConfig["spin"]>>) => {
      const next = { ...sp, ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
      set({ spin: Object.keys(next).length ? (next as HeatPartConfig["spin"]) : undefined });
    };
    const byPower = sp.by_power !== false;
    // Jedno pole (připomínka 148): otáčky při 100 % výkonu; při 20 % výkonu 20 % z nich.
    return html`<div class="group">
      <p class="group-head">${t("heat.ed_spin")}</p>
      ${switchField({ label: t("heat.ed_spin_by_power"), checked: byPower, hint: p.value?.entity ? undefined : t("heat.ed_spin_need_value"), onChange: (v) => put({ by_power: v ? undefined : false }) })}
      ${numberField({ label: t("heat.ed_spin_rpm_top"), value: sp.rpm_max ?? (sp.fast ? Math.round(60 / sp.fast) : undefined), min: 1, max: 600, step: 1, placeholder: 60, hint: t(byPower ? "heat.ed_spin_rpm_top_hint" : "heat.ed_spin_rpm_fixed_hint"), onChange: (v) => put({ rpm_max: v, fast: undefined, rpm_min: undefined, slow: undefined, max_power: undefined }) })}
    </div>`;
  }

  /** Štítky stavu (samostatná část Obsahu, připomínka 115). */
  private tagsEditor(always = false): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    // Štítky stavu zvlášť od tlačítek (připomínky 58, 62); pořadí přetažením (připomínka 94).
    const order = tagOrder(this.parts(), this.hc.tag_items).filter((id) => id !== "cooling" || !!this.hc.cooling?.entity);
    const hide = Array.isArray(this.hc.tag_hide) ? this.hc.tag_hide : [];
    const label = (id: string) => {
      if (id === "cooling") return t("heat.tag_cooling");
      const p = this.parts().find((q) => q.id === id);
      return p ? (p.name ?? t(`heat.type_${p.type}`)) : id;
    };
    const iconOf = (id: string) => {
      if (id === "cooling") return "mdi:snowflake";
      const p = this.parts().find((q) => q.id === id);
      return p ? p.icon || TYPE_ICON[p.type] : undefined;
    };
    return html`${always || this.imageAllowed() ? nothing : switchField({ label: t("heat.ed_tags"), checked: this.hc.tags === true, hint: t("heat.ed_tags_hint"), onChange: (v) => this.set("tags", v || undefined) })}
      ${always || this.hc.tags === true
        ? html`${segmentedField<string>({ label: t("heat.ed_tag_layout"), value: this.hc.tag_layout ?? "inline", options: (["inline", "fill"] as const).map((x) => ({ value: x, label: t(`heat.tag_layout_${x}`) })), onChange: (v) => this.set("tag_layout", v === "inline" ? undefined : v) })}
          ${switchField({ label: t("heat.ed_tag_plain"), checked: this.hc.tag_plain === true, onChange: (v) => this.set("tag_plain", v || undefined) })}
          <p class="group-head">${t("heat.ed_tag_list")}</p>
          <vi-action-list
            fixed
            toggles
            .items=${order.map((id) => ({ name: label(id), icon: this.hc.tag_plain === true ? undefined : iconOf(id), on: !hide.includes(id) }))}
            .labels=${{ move: t("editor.item_move"), remove: "", open: "" }}
            @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
              const next = [...order];
              const [x] = next.splice(e.detail.from, 1);
              next.splice(e.detail.to, 0, x);
              this.set("tag_items", next);
            }}
            @item-toggle=${(e: CustomEvent<{ index: number }>) => {
              const id = order[e.detail.index];
              const h = hide.includes(id) ? hide.filter((x) => x !== id) : [...hide, id];
              this.set("tag_hide", h.length ? h : undefined);
            }}
          ></vi-action-list>
          <span class="hint">${t("editor.buttons_order_hint")}</span>`
        : nothing}`;
  }

  /** Nastavení jednoho tlačítka (Obsah › Tlačítka i vybrané tlačítko v úpravách schématu, koment 505). */
  private buttonEd(k: number): TemplateResult {
    const t = (key: string, v?: Record<string, string>) => this.t(key, v);
    const list = (
      Array.isArray(this.hc.buttons) ? this.hc.buttons : []
    ) as HeatButton[];
    const b = list[k];
    const save = (l: HeatButton[]) =>
      this.set("buttons", l.length ? l : undefined);
    const upd = (j0: number, patch: Partial<HeatButton>) =>
      save(list.map((x, j) => (j === j0 ? { ...x, ...patch } : x)));
    const nameOf = (x: HeatButton) =>
      x.name ||
      (x.entity
        ? String(
            this.hass?.states?.[x.entity]?.attributes?.friendly_name ??
              x.entity,
          )
        : t("heat.ed_button_new"));
    return html`<div class="group">
      <p class="group-head">${k + 1}. ${nameOf(b)}</p>
      ${entityField({ hass: this.hass, label: t("heat.ed_button_entity"), value: b.entity, onChange: (v) => upd(k, { entity: v || undefined }) })}
      ${textField({ label: t("editor.text_name"), value: b.name, onChange: (v) => upd(k, { name: v || undefined }) })}
      ${iconField({ hass: this.hass, label: t("heat.ed_icon"), value: b.icon, onChange: (v) => upd(k, { icon: v || undefined }) })}
      ${segmentedField<string>({ label: t("heat.ed_button_place"), value: b.place ?? "below", options: (["below", "schema"] as const).map((x) => ({ value: x, label: t(`heat.bplace_${x}`) })), onChange: (v) => upd(k, { place: v === "schema" ? "schema" : undefined, x: undefined, y: undefined }) })}
      ${
        b.place === "schema"
          ? html`${segmentedField<string>({ label: t("heat.ed_button_size"), value: b.size ?? "m", options: (["s", "m", "l"] as const).map((x) => ({ value: x, label: t(`heat.bsize_${x}`) })), onChange: (v) => upd(k, { size: v === "m" ? undefined : (v as HeatButton["size"]) }) })}
              ${segmentedField<string>({ label: t("heat.ed_line_show"), value: b.show ?? "both", options: (["icon", "text", "both"] as const).map((x) => ({ value: x, label: t(`heat.line_show_${x}`) })), onChange: (v) => upd(k, { show: v === "both" ? undefined : (v as HeatButton["show"]) }) })}
              <span class="hint">${t("heat.ed_button_drag")}</span>`
          : html`${segmentedField<string>({ label: t("heat.ed_buttons_style"), value: b.style ?? (this.hc.buttons_style === "stack" || this.hc.buttons_style === "icon" ? this.hc.buttons_style : "label"), options: (["label", "stack", "icon"] as const).map((x) => ({ value: x, label: t(`heat.bstyle_${x}`) })), onChange: (v) => upd(k, { style: v === "label" ? undefined : (v as HeatButton["style"]) }) })}
            ${segmentedField<string>({ label: t("heat.ed_button_width"), value: b.width ?? "auto", options: (["auto", "fixed"] as const).map((x) => ({ value: x, label: t(`heat.bwidth_${x}`) })), onChange: (v) => upd(k, { width: v === "fixed" ? "fixed" : undefined, width_px: v === "fixed" ? (b.width_px ?? 120) : undefined }) })}
            ${b.width === "fixed" ? numberField({ label: t("heat.ed_button_width_px"), value: b.width_px ?? 120, min: 44, max: 400, step: 4, placeholder: 120, onChange: (v) => upd(k, { width_px: v }) }) : nothing}`
      }
      ${segmentedField<string>({ label: t("heat.ed_button_color_target"), value: b.color_target === "bg" ? "bg" : "icon", options: (["icon", "bg"] as const).map((x) => ({ value: x, label: t(`heat.bcolor_${x}`) })), onChange: (v) => upd(k, { color_target: v === "bg" ? "bg" : undefined }) })}
      ${colorField({ label: t("heat.ed_button_color"), value: b.color, inherited: t("heat.ed_button_color_auto"), preview: String(tv("color-selected")), clearLabel: t("editor.use_default"), hint: t(b.color_target === "bg" ? "heat.ed_button_color_hint" : "heat.ed_button_color_icon_hint"), onChange: (v) => upd(k, { color: v }) })}
      ${b.place === "schema" && this.hc.part_background !== "glass" ? switchField({ label: t("heat.ed_button_ring"), checked: b.ring !== false, hint: t("heat.ed_button_ring_hint"), onChange: (v) => upd(k, { ring: v ? undefined : false }) }) : nothing}
      ${this.actionRow(t("heat.ed_tap"), b.tap_action, b.entity ? t("heat.ed_tap_toggle") : t("tap.none"), (v) => upd(k, { tap_action: v }))}
      ${this.actionRow(t("heat.ed_hold"), b.hold_action, t("tap.more-info"), (v) => upd(k, { hold_action: v, hold_window: undefined }))}
      ${b.entity && !b.tap_action ? this.confirmRow(confirmOf(b), b.name ?? "", (c) => upd(k, { confirm: c, confirm_text: undefined })) : nothing}
      <details class="subsec">
        <summary><span>${t("looks.rules_title")}</span></summary>
        ${this.rulesFor(`btn${k}`, b.entity)}
      </details>
    </div>`;
  }

  protected buttonsEditor(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const list = (Array.isArray(this.hc.buttons) ? this.hc.buttons : []) as HeatButton[];
    const save = (l: HeatButton[]) => this.set("buttons", l.length ? l : undefined);
    // Tlačítka: seznam s přetažením (připomínka 98), klepnutí otevře nastavení tlačítka.
    const nameOf = (b: HeatButton) => b.name || (b.entity ? String(this.hass?.states?.[b.entity]?.attributes?.friendly_name ?? b.entity) : t("heat.ed_button_new"));
    const k = this.openBtn !== undefined && this.openBtn < list.length ? this.openBtn : -1;
    const b = k >= 0 ? list[k] : undefined;
    const moveRules = (from: number, to: number) => {
      // Animace podle stavu jsou uložené pod „btn<číslo>“: po přesunu se čísla přeskládají s tlačítky.
      const all = this.animRules();
      const idx = list.map((_, j) => j);
      const [x] = idx.splice(from, 1);
      idx.splice(to, 0, x);
      const next: Record<string, AnimRule[]> = {};
      for (const [key, r] of Object.entries(all)) if (!/^btn\d+$/.test(key)) next[key] = r;
      idx.forEach((old, nw) => {
        if (all[`btn${old}`]) next[`btn${nw}`] = all[`btn${old}`];
      });
      this.set("anim_rules", Object.keys(next).length ? next : undefined);
    };
    const editor = b ? this.buttonEd(k) : nothing;
    const shown = this.hc.buttons_show !== false && this.hc.flow_buttons !== false;
    const head = html`${this.imageAllowed() ? nothing : switchField({ label: t("heat.ed_buttons_show"), checked: shown, hint: t("heat.ed_flow_buttons_hint"), onChange: (v) => (this.set("flow_buttons", undefined), this.set("buttons_show", v ? undefined : false)) })}
      ${shown ? segmentedField<string>({ label: t("editor.buttons_width"), value: this.hc.buttons_layout ?? "inline", options: (["inline", "fill"] as const).map((x) => ({ value: x, label: t(`heat.tag_layout_${x}`) })), onChange: (v) => this.set("buttons_layout", v === "inline" ? undefined : v) }) : nothing}`;
    if (!shown) return head;
    return html`${head}${list.length
        ? html`<vi-action-list
            .items=${list.map((x) => ({ name: nameOf(x), icon: x.icon, sub: x.place === "schema" ? t("heat.bplace_schema") : undefined }))}
            .labels=${{ move: t("editor.item_move"), remove: t("heat.ed_node_remove"), open: t("editor.item_open") }}
            @item-open=${(e: CustomEvent<{ index: number }>) => (this.openBtn = this.openBtn === e.detail.index ? undefined : e.detail.index)}
            @item-remove=${(e: CustomEvent<{ index: number }>) => {
              this.remember();
              this.openBtn = undefined;
              this.dropKeyedRules("btn", e.detail.index);
              save(list.filter((_, j) => j !== e.detail.index));
            }}
            @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
              const next = [...list];
              const [x] = next.splice(e.detail.from, 1);
              next.splice(e.detail.to, 0, x);
              moveRules(e.detail.from, e.detail.to);
              if (this.openBtn === e.detail.from) this.openBtn = e.detail.to;
              save(next);
            }}
            .open=${editor === nothing ? -1 : (this.openBtn ?? -1)}
            >${editor === nothing ? nothing : html`<div slot="open">${editor}</div>`}</vi-action-list
          >`
        : nothing}
      <button type="button" class="secondary" @click=${() => { this.openBtn = list.length; save([...list, { icon: "mdi:weather-night", color: "#b388ff" }]); }}>${t("heat.ed_button_add")}</button>`;
  }

  /**
   * Animace podle stavu (připomínka 41): stejné jako u ostatních karet (sdílený editor pravidel),
   * zvlášť pro kartu, schéma a každou část. Starší pravidla rules: se převedou.
   */
  private animRules(): Record<string, AnimRule[]> {
    const c = this.hc;
    if (c.anim_rules && typeof c.anim_rules === "object") return c.anim_rules;
    const out: Record<string, AnimRule[]> = {};
    for (const r of Array.isArray(c.rules) ? c.rules : []) {
      if (!r) continue;
      const rule: AnimRule = {
        entity: r.entity,
        op: r.above !== undefined ? "gt" : r.below !== undefined ? "lt" : "eq",
        value: r.above !== undefined ? String(r.above) : r.below !== undefined ? String(r.below) : (r.state ?? "on"),
        animation: r.anim === "glow" ? "static" : r.anim,
        color: r.color,
      };
      (out[r.target ?? "card"] ??= []).push(rule);
    }
    return out;
  }

  /** Animace podle stavu jedné části (místo pevných Záře / Pulz / Jen svítí, připomínka 76). */
  private partRules(p: HeatPartConfig): TemplateResult {
    return this.rulesFor(p.id, runEntity(p.run) ?? p.value?.entity ?? p.switch?.entity);
  }

  /** Animace podle stavu jednoho cíle (část, tlačítko ve schématu „btn<číslo>“). */
  private rulesFor(id: string, fallback: string | undefined): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const all = this.animRules();
    return renderAnimRules({
      hass: this.hass,
      t,
      rules: all[id],
      key: id,
      entityHint: this.t("looks.rules_card_entity"),
      fallbackEntity: fallback,
      onChange: (r) => {
        const next = { ...all };
        if (r?.length) next[id] = r;
        else delete next[id];
        this.set("rules", undefined);
        this.set("anim_rules", Object.keys(next).length ? next : undefined);
      },
    });
  }

  protected extraAnimations(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const all = this.animRules();
    const save = (id: string, rules: AnimRule[] | undefined) => {
      const next = { ...all };
      if (rules?.length) next[id] = rules;
      else delete next[id];
      this.set("rules", undefined);
      this.set("anim_rules", Object.keys(next).length ? next : undefined);
    };
    // Pravidla jednotlivých částí jsou u části (Vzhled částí, připomínka 76); tady karta a schéma.
    const targets = [
      { id: "card", label: t("heat.rule_card"), fb: undefined as string | undefined },
      ...(this.view === "schema" ? [{ id: "schema", label: t("heat.rule_schema"), fb: undefined as string | undefined }] : []),
    ];
    const count = (r: unknown) => (Array.isArray(r) && r.length ? html`<span class="badge custom">${r.length}</span>` : nothing);
    return html`${targets.map(
      (x) => html`<details class="subsec">
        <summary><span>${x.label}</span>${count(all[x.id])}</summary>
        ${renderAnimRules({ hass: this.hass, t, rules: all[x.id], key: x.id, entityHint: this.t("looks.rules_card_entity"), fallbackEntity: x.fb, onChange: (r) => save(x.id, r) })}
      </details>`,
    )}`;
  }

  /** Směr a barva každého potrubí (připomínka 35: barva u položky, ne zvlášť nahoře). */
  /** Toky schématu (automatické i ruční spojení uzlů). */
  private pipeLinks(): Link[] {
    const parts = this.parts();
    const geo = parts.map((p) => ({ id: p.id, type: p.type, x: 0, y: 0, w: 0, h: 0, nodes: partNodes(p.type, p.nodes) }));
    const extra = Array.isArray((this.hc as { links?: unknown }).links) ? ((this.hc as { links?: { a: string; b: string }[] }).links ?? []) : [];
    return schemaLinks(geo, extra);
  }

  private pipeName(l: Link): string {
    const t = (k: string) => this.t(k);
    const parts = this.parts();
    const nameOf = (pid: string, nid: string) => {
      const p = parts.find((q) => q.id === pid);
      const n = p ? partNodes(p.type, p.nodes).find((x) => x.id === nid) : undefined;
      return `${p ? (p.name ?? t(`heat.type_${p.type}`)) : pid} · ${n?.name ?? nodeName(t, nid)}`;
    };
    return `${nameOf(l.a[0], l.a[1])} → ${nameOf(l.b[0], l.b[1])}`;
  }

  /** Nastavení jednoho toku: směr, barva, automatická trasa. */
  /** Energie: barva skupiny toků (panely, síť, baterie, odběr) – změní všechny toky skupiny (#281). */
  private energyColorField(l: Link): TemplateResult {
    const part = (this.hc.parts ?? []).find((p) => p.id === (l.when as { part?: string }).part);
    const g = energyGroup(part?.type);
    const cur = this.hc.energy_colors ?? {};
    return colorField({
      label: this.t(`heat.ecolor_${g}`),
      value: cur[g],
      hint: this.t("heat.ecolor_hint"),
      // Barva, kterou tok opravdu má: starší vlastní barva toku, jinak barva druhu z palety (#284, #286, O377).
      inherited: this.hc.pipe_settings?.[linkId(l)]?.color || String(ENERGY_COLOR[g === "use" ? "load" : g] ?? "#35c6ff"),
      clearLabel: this.t("editor.use_default"),
      onChange: (v) => {
        const next = { ...cur, [g]: v || undefined };
        if (!v) delete next[g];
        // Starší barvy jednotlivých toků skupiny se zahodí, ať barva platí všude.
        const pset = { ...(this.hc.pipe_settings ?? {}) };
        for (const x of this.pipeLinks()) {
          const k = linkId(x);
          if (!pset[k]?.color || x.when.type !== "power") continue;
          const from = (x.when as { part?: string }).part;
          if (energyGroup(this.parts().find((p) => p.id === from)?.type) !== g) continue;
          const { color: _old, ...rest } = pset[k];
          void _old;
          if (Object.keys(rest).length) pset[k] = rest;
          else delete pset[k];
        }
        this.set("pipe_settings", Object.keys(pset).length ? pset : undefined);
        this.set("energy_colors", Object.keys(next).length ? next : undefined);
      },
    });
  }

  /**
   * Kdy potrubí teče (koment O16): bez entity podle propojených dlaždic; s entitami, když platí kterákoli nebo
   * všechny. Platí pro celou trasu, ve společném úseku se animace potrubí sčítají.
   */
  private pipeRunFields(l: Link): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const id = linkId(l);
    const ps = this.hc.pipe_settings?.[id] ?? {};
    const runs = runList(ps.run);
    const w = l.when;
    const auto = w.type === "source" ? w.source : "part" in w ? w.part : undefined;
    const p = this.parts().find((x) => x.id === auto);
    return this.runFields({
      title: t("heat.pipe_run"),
      entityLabel: t("heat.img_run"),
      run: ps.run,
      mode: ps.run_mode,
      stateLabel: t("heat.img_run_state"),
      stateHint: t("heat.pipe_run_hint"),
      modeLabel: t("heat.pipe_run_mode"),
      save: (run, run_mode) => this.setPipe(id, { run: run && !Array.isArray(run) ? [run] : run, run_mode }),
      hint: html`<span class="hint">${runs.length || !p ? nothing : t("heat.pipe_run_auto", { name: p.name ?? t(`heat.type_${p.type}`) })} ${t("heat.pipe_run_shared")}</span>`,
    });
  }

  /** Sdílené pole podmínek běhu (potrubí O16, dlaždice O196): víc entit se stavem, platí kterákoli, nebo všechny. */
  private runFields(o: { title: string; entityLabel?: string; run?: HeatRun | HeatRun[]; mode?: "any" | "all"; stateLabel: string; stateHint: string; modeLabel: string; save: (run: HeatRun | HeatRun[] | undefined, mode: "any" | "all" | undefined) => void; hint?: unknown }): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const runs = runList(o.run);
    const label = o.entityLabel ?? t("editor.entity");
    // Jedna podmínka se uloží jako dřív (objekt), víc jako seznam.
    const save = (list: HeatRun[], mode = o.mode) => o.save(list.length > 1 ? list : list[0], list.length > 1 ? mode : undefined);
    return html`<div class="group">
      <p class="group-head">${o.title}</p>
      ${runs.map(
        (r, i) => html`<div class=${runs.length > 1 ? "group cond" : "cond"} data-cond=${i}>${runs.length > 1 ? html`<p class="group-head">${t("heat.pipe_run_n", { n: String(i + 1) })}</p>` : nothing}${entityField({ hass: this.hass, label, value: r.entity, onChange: (v) => save(v ? runs.map((x, j) => (j === i ? { entity: v } : x)) : runs.filter((_, j) => j !== i)) })}
        ${textField({
          label: o.stateLabel,
          value: Array.isArray(r.state) ? r.state.join(", ") : r.state,
          note: "on / > 0",
          hint: i === runs.length - 1 ? o.stateHint : undefined,
          onChange: (v) => save(runs.map((x, j) => (j === i ? { ...x, state: v ? (v.includes(",") ? v.split(",").map((y) => y.trim()).filter(Boolean) : v) : undefined } : x))),
        })}</div>`,
      )}
      ${entityField({ hass: this.hass, label: runs.length ? t("heat.pipe_run_more") : label, value: "", onChange: (v) => v && save([...runs, { entity: v }]) })}
      ${runs.length > 1
        ? segmentedField<"any" | "all">({
            label: o.modeLabel,
            value: o.mode === "all" ? "all" : "any",
            options: (["any", "all"] as const).map((v) => ({ value: v, label: t(`heat.pipe_run_${v}`) })),
            onChange: (v) => o.save(runs, v === "all" ? v : undefined),
          })
        : nothing}
      ${o.hint ?? nothing}
    </div>`;
  }

  private pipeGroup(l: Link): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const c = this.hc;
    const kindColor: Record<string, string | undefined> = { s: c.pipes?.supply, r: c.pipes?.return, w: c.pipes?.hot_water, c: c.pipes?.circulation };
    const id = linkId(l);
    const ps = c.pipe_settings?.[id] ?? {};
    return html`${l.kind === "e" ? nothing : html`<span class="hint">${t(`heat.kind_${l.kind}`)}</span>`}
      ${selectField({
        label: t("heat.ed_pipe_dir"),
        value: ps.direction ?? "forward",
        options: (["forward", "reverse", "none"] as const).map((d) => ({ value: d, label: t(`heat.dir_${d}`) })),
        onChange: (v) => this.setPipe(id, { direction: v === "forward" ? undefined : v }),
      })}
      ${l.kind === "e" ? nothing : this.pipeRunFields(l)}
      ${l.kind === "e" && l.when.type === "power" ? this.energyColorField(l) : colorField({ label: t("heat.ed_pipe_color"), value: ps.color, inherited: kindColor[l.kind] ?? KIND_DEFAULT[l.kind] ?? "#ff8a3a", clearLabel: t("editor.use_default"), onChange: (v) => this.setPipe(id, { color: v }) })}
      ${ps.path || ps.via ? html`<button type="button" class="secondary" @click=${() => (this.remember(), this.setPipe(id, { path: undefined, via: undefined }))}>↺ ${t("heat.ed_pipe_auto")}</button>` : nothing}`;
  }

  private pipesEditor(): TemplateResult {
    const t = (k: string) => this.t(k);
    // Topení: jen automatické toky (beze změny); Energie i ruční spojení uzlů.
    const links = this.pipeLinks();
    // Celá sekce rozbalovací (připomínka 46).
    return html`<details class="subsec"><summary><span>${t("heat.ed_directions")}</span></summary>
      ${links.map((l) => html`<div class="group"><p class="group-head">${this.pipeName(l)}</p>${this.pipeGroup(l)}</div>`)}</details>`;
  }

  /** Obsah podle podoby (připomínka 106): jen položky, které daná podoba ukazuje. */
  /** Přehrát den (návrh 34, bod 14): zapnout a co udělá Teď (obě podoby jako volba). */
  private replayEditor(): TemplateResult {
    const t = (k: string) => this.t(k);
    const r = this.hc.replay ?? {};
    const setR = (patch: Record<string, unknown>) => {
      const next = { ...r, ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
      this.set("replay", Object.keys(next).length ? next : undefined);
    };
    return html`${switchField({ label: t("heat.ed_replay"), checked: r.show === true, hint: t("heat.ed_replay_hint"), onChange: (v) => setR({ show: v || undefined }) })}
      ${r.show === true
        ? segmentedField<string>({
            label: t("heat.ed_replay_style"),
            value: r.style ?? "collapse",
            options: [
              { value: "collapse", label: t("heat.replay_collapse") },
              { value: "dim", label: t("heat.replay_dim") },
            ],
            onChange: (v) => setR({ style: v === "collapse" ? undefined : v }),
          })
        : nothing}`;
  }

  private openWear = -1;

  /** Spotřební díly (návrh 40, bod 9; sdílené bloky z Robota): seznam, zobrazení a hranice opotřebení. */
  private openService = -1;

  private wearEditor(): TemplateResult {
    const c = this.hc as ConsumablesConfig;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const set = (p: string, v: unknown) => this.set(p, v);
    return html`${consumablesListBlock({
      t,
      hass: this.hass,
      value: c.consumables,
      open: this.openWear,
      hint: t("editor.wear_hint"),
      onOpen: (i) => {
        this.openWear = i;
        this.requestUpdate();
      },
      onChange: (v) => this.set("consumables", v),
    })}${(c.consumables ?? []).length ? html`${consumablesShowField(t, c, set)}${consumablesLowField(t, c, set)}` : nothing}
    ${serviceListBlock({ t, hass: this.hass, config: this.hc as ServiceConfig, open: this.openService, onOpen: (i) => { this.openService = i; this.requestUpdate(); }, set })}
    ${careBlock(t, this.hass, this.hc as CareConfig, set)}`;
  }

  private contentSection(): TemplateResult {
    const c = this.hc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const sub = (title: string, body: unknown, open = false) => html`<details class="subsec" ?open=${open}><summary><span>${title}</span></summary>${body}</details>`;
    // Název jako u ostatních karet (návrh 20, s7): přepínač Název a pod ním Vlastní; zapnutí vyplní výchozí název.
    const named = typeof c.name === "string" && c.name !== "";
    const defName = t(this.imageAllowed() ? "energy.name" : "heat.name");
    const name = html`<div class="text-item">
      ${switchField({ label: t("editor.text_name"), checked: named, hint: t("heat.ed_name_hint"), onChange: (v) => this.keepSwitch("name", v, () => defName) })}
      ${named ? textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: defName, onChange: (v) => this.set("name", v || defName) }) : nothing}
    </div>`;
    const header = sub(t("heat.ed_header"), this.renderSection("entity"), this.view === "schema");
    // Energie: Štítky běžících částí jen když jsou zapnuté (jinak prázdný seznam; komentář 261).
    const tags = this.imageAllowed() && this.hc.tags !== true ? nothing : sub(t("heat.ed_tags_title"), this.tagsEditor());
    // Stavové štítky a Režimy (27. 11. 2026) před Tlačítky.
    const buttons = html`${sub(t("heat.ed_status"), this.statusEditor())}${sub(t("heat.ed_mode_groups"), this.modesEditor())}<details class="subsec" ?open=${this.openBtn !== undefined}><summary><span>${t("heat.ed_buttons")}</span></summary>${this.buttonsEditor()}</details>`;
    switch (this.variant) {
      case "summary":
        return html`${name}${header}${sub(t("heat.ed_tags_title"), this.tagsEditor(true))}${buttons}`;
      case "tiles":
        return html`${name}${header}${sub(t("heat.ed_tiles_list"), this.tilesEditor(), true)}${buttons}`;
      case "flow":
        return html`${name}${header}${sub(t("heat.ed_flow"), this.flowEditor(), true)}${buttons}`;
      case "pill":
        if (this.imageAllowed()) return html`${sub(t("heat.ed_pill_list"), this.energyPillEditor(), true)}${sub(t("heat.ed_status"), this.statusEditor(true))}${header}`;
        return html`${sub(t("heat.ed_status"), this.statusEditor(true))}${sub(t("heat.ed_mini_value"), html`<span class="hint">${t("heat.ed_mini_pill_hint")}</span>${this.miniEditor(c.mini, (m) => this.set("mini", m), false, "mini")}`, true)}${header}`;
      case "ring":
        if (this.imageAllowed()) return sub(t("heat.var_ring_energy"), this.energyRingEditor(), true);
        return html`${sub(t("heat.ed_mini_ring"), html`<span class="hint">${t("heat.ed_mini_ring_hint")}</span>${this.miniEditor(c.mini, (m) => this.set("mini", m), true, "mini")}`, true)}
          ${sub(t("heat.ed_mini_parts"), this.miniPartsEditor())}`;
      case "temps":
        return sub(t("heat.ed_mini_values"), this.valuesEditor(), true);
      default:
        // Řádky: pořadí a výběr řádků jako Dlaždice v řadě (připomínky 162, 163).
        // Energie má seznam řádků přímo u volby Řádky v Rozložení (komentář 263).
        return html`${name}${this.imageAllowed() ? html`<div class="card-parts">${sub(t("editor.elements"), this.cardPartsEditor())}</div>` : nothing}${header}${this.view === "list" && !this.imageAllowed() ? sub(t("heat.ed_tiles_list"), this.tilesEditor(true), true) : nothing}${tags}${this.view === "schema" ? sub(t("heat.ed_replay"), this.replayEditor()) : nothing}${buttons}${this.imageAllowed() ? nothing : sub(t("robot.ed_parts"), this.wearEditor())}`;
    }
  }

  /** Uloží upravenou hodnotu; řádky, které úpravou zanikly (prázdná entita), posunou pravidla animací jako křížek. */
  private saveValueRow(list: MiniItem[], k: number, m: MiniItem | undefined, save: (l: MiniItem[]) => void): void {
    const mapped = list.map((x, j) => (j === k ? (m ?? {}) : x));
    const keep = (x: MiniItem) => !!(x.entity || x.part);
    // Od nejvyššího indexu, aby se předchozí posun nepletl do dalšího; neodvozuje se z délky celého seznamu.
    for (let j = mapped.length - 1; j >= 0; j--) if (!keep(mapped[j])) this.dropKeyedRules("val", j);
    save(mapped.filter(keep));
  }

  /** Smazání položky seznamu: její pravidla animací „<předpona><číslo>“ zmizí a další se posunou. */
  private dropKeyedRules(prefix: string, k: number): void {
    const all = this.animRules();
    const re = new RegExp(`^${prefix}(\\d+)$`);
    if (!Object.keys(all).some((x) => re.test(x))) return;
    const next: Record<string, AnimRule[]> = {};
    for (const [key, rules] of Object.entries(all)) {
      const n = re.exec(key)?.[1];
      if (n === undefined || Number(n) < k) next[key] = rules;
      else if (Number(n) > k) next[`${prefix}${Number(n) - 1}`] = rules;
    }
    this.set("anim_rules", Object.keys(next).length ? next : undefined);
  }

  /** Přesun pravidel animací „<předpona><číslo>“ spolu s položkou seznamu. */
  private moveKeyedRules(prefix: string, count: number, from: number, to: number): void {
    const all = this.animRules();
    const idx = Array.from({ length: count }, (_, j) => j);
    const [x] = idx.splice(from, 1);
    idx.splice(to, 0, x);
    const re = new RegExp(`^${prefix}\\d+$`);
    const next: Record<string, AnimRule[]> = {};
    for (const [key, r] of Object.entries(all)) if (!re.test(key)) next[key] = r;
    idx.forEach((old, nw) => {
      if (all[`${prefix}${old}`]) next[`${prefix}${nw}`] = all[`${prefix}${old}`];
    });
    this.set("anim_rules", Object.keys(next).length ? next : undefined);
  }

  private partLabel(id: string): string {
    const p = this.parts().find((q) => q.id === id);
    return p ? (p.name ?? this.t(`heat.type_${p.type}`)) : id;
  }

  private partIcon(id: string): string | undefined {
    const p = this.parts().find((q) => q.id === id);
    return p ? p.icon || TYPE_ICON[p.type] : undefined;
  }

  /** Energie, pilulka (návrh 16, #264): pořadí ⠿ a vypínače hodnot, názvy pod hodnotou. */
  private energyPillEditor(): TemplateResult {
    const t = (k: string) => this.t(k);
    const ids = this.parts().filter((p) => p.type !== "label").map((p) => p.id);
    const saved = Array.isArray(this.hc.pill_order) ? this.hc.pill_order.filter((id) => ids.includes(id)) : [];
    const order = [...saved, ...ids.filter((id) => !saved.includes(id))];
    const hide = Array.isArray(this.hc.pill_hide) ? this.hc.pill_hide : [];
    return html`${switchField({ label: t("heat.ed_pill_names"), checked: this.hc.pill_names === true, onChange: (v) => this.set("pill_names", v || undefined) })}
      <vi-action-list
        fixed
        toggles
        .items=${order.map((id) => ({ name: this.partLabel(id), icon: this.partIcon(id), on: !hide.includes(id) }))}
        .labels=${{ move: t("editor.item_move"), remove: "", open: "" }}
        @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
          const next = [...order];
          const [x] = next.splice(e.detail.from, 1);
          next.splice(e.detail.to, 0, x);
          this.set("pill_order", next);
        }}
        @item-toggle=${(e: CustomEvent<{ index: number }>) => {
          const id = order[e.detail.index];
          const h = hide.includes(id) ? hide.filter((x) => x !== id) : [...hide, id];
          this.set("pill_hide", h.length ? h : undefined);
        }}
      ></vi-action-list>
      <span class="hint">${t("editor.buttons_order_hint")}</span>`;
  }

  /** Energie, kruh výroby FVE (návrh 16, #265): režim, výkon elektrárny, co kruh zahrnuje a barvy. */
  private energyRingEditor(): TemplateResult {
    const t = (k: string) => this.t(k);
    const er = this.hc.energy_ring ?? {};
    const put = (patch: Record<string, unknown>) => {
      const next: Record<string, unknown> = { ...er, ...patch };
      for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
      this.set("energy_ring", Object.keys(next).length ? next : undefined);
    };
    const mode = er.mode ?? "split";
    const kwpOk = Number(er.kwp) > 0;
    const kwp = html`${numberField({ label: t("heat.ed_ering_kwp"), value: er.kwp, min: 0, step: 0.1, hint: t("heat.ed_ering_kwp_hint"), placeholder: null, onChange: (v) => put({ kwp: v || undefined }) })}
      ${!kwpOk && (mode === "split" || !this.hc.mini?.entity) ? html`<span class="hint warn">${t("heat.ed_ering_kwp_missing")}</span>` : nothing}`;
    const modeF = segmentedField<string>({ label: t("heat.ed_ering_mode"), value: mode, options: (["split", "value"] as const).map((v) => ({ value: v, label: t(`heat.ering_${v}`) })), onChange: (v) => put({ mode: v === "split" ? undefined : v }) });
    if (mode === "value")
      return html`${modeF}${kwp}
        <p class="group-head">${t("heat.ed_ering_value")}</p><span class="hint">${t("heat.ed_ering_value_hint")}</span>
        ${this.miniEditor(this.hc.mini, (m) => this.set("mini", m), true, "mini")}
        ${colorField({ label: t("heat.ed_ering_color"), value: er.color, inherited: t("editor.use_default"), preview: String(ENERGY_COLOR.pv), clearLabel: t("editor.use_default"), onChange: (v) => put({ color: v || undefined }) })}`;
    const ps = this.parts().filter((p) => ["home", "battery", "grid", "load"].includes(p.type));
    const def = ps.filter((p) => p.type !== "load").map((p) => p.id);
    const on = Array.isArray(er.parts) ? er.parts.filter((id) => ps.some((p) => p.id === id)) : def;
    const order = [...on, ...ps.map((p) => p.id).filter((id) => !on.includes(id))];
    const save = (o: string[], list: string[]) => put({ parts: o.filter((id) => list.includes(id)) });
    return html`${modeF}${kwp}
      <p class="group-head">${t("heat.ed_ering_parts")}</p>
      <vi-action-list
        fixed
        toggles
        .items=${order.map((id) => ({ name: this.partLabel(id), icon: this.partIcon(id), on: on.includes(id) }))}
        .labels=${{ move: t("editor.item_move"), remove: "", open: "" }}
        @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
          const next = [...order];
          const [x] = next.splice(e.detail.from, 1);
          next.splice(e.detail.to, 0, x);
          save(next, on);
        }}
        @item-toggle=${(e: CustomEvent<{ index: number }>) => {
          const id = order[e.detail.index];
          save(order, on.includes(id) ? on.filter((x) => x !== id) : [...on, id]);
        }}
      ></vi-action-list>
      <span class="hint">${t("heat.ed_ering_parts_hint")}</span>
      <details class="subsec"><summary><span>${t("heat.ed_ering_colors")}</span></summary>
        ${on.map((id) => {
          const p = this.parts().find((q) => q.id === id)!;
          return colorField({ label: this.partLabel(id), value: er.colors?.[id], inherited: t("editor.use_default"), preview: String(ENERGY_COLOR[p.type] ?? ENERGY_COLOR.load), clearLabel: t("editor.use_default"), onChange: (v) => {
            const c = { ...(er.colors ?? {}) };
            if (v) c[id] = v;
            else delete c[id];
            put({ colors: Object.keys(c).length ? c : undefined });
          } });
        })}
      </details>`;
  }

  /** Z2 a Řádky: které části se ukážou a v jakém pořadí (stejně jako Štítky stavu; připomínka 162). */
  private tilesEditor(list = false): TemplateResult {
    const t = (k: string) => this.t(k);
    const ok = list ? "list_order" : "compact_order";
    const hk = list ? "list_hide" : "compact_hide";
    const ids = this.parts().filter((p) => list || p.type !== "valve").map((p) => p.id);
    const savedOrder = this.hc[ok];
    const saved = Array.isArray(savedOrder) ? savedOrder.filter((id) => ids.includes(id)) : [];
    const order = [...saved, ...ids.filter((id) => !saved.includes(id))];
    const savedHide = this.hc[hk];
    const hide = Array.isArray(savedHide) ? savedHide : list ? [] : this.parts().filter((p) => p.type === "circulation").map((p) => p.id);
    return html`<vi-action-list
        fixed
        toggles
        .items=${order.map((id) => ({ name: this.partLabel(id), icon: this.partIcon(id), on: !hide.includes(id) }))}
        .labels=${{ move: t("editor.item_move"), remove: "", open: "" }}
        @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
          const next = [...order];
          const [x] = next.splice(e.detail.from, 1);
          next.splice(e.detail.to, 0, x);
          this.set(ok, next);
        }}
        @item-toggle=${(e: CustomEvent<{ index: number }>) => {
          const id = order[e.detail.index];
          this.set(hk, hide.includes(id) ? hide.filter((x) => x !== id) : [...hide, id]);
        }}
      ></vi-action-list>
      <span class="hint">${t("heat.ed_tiles_hint")}</span>`;
  }

  /** M2: ikony pod kruhem (zapnuté části v pořadí). */
  private miniPartsEditor(): TemplateResult {
    const t = (k: string) => this.t(k);
    const ids = this.parts().filter((p) => p.type !== "valve").map((p) => p.id);
    const on = Array.isArray(this.hc.mini_parts)
      ? this.hc.mini_parts.filter((id) => ids.includes(id))
      : this.parts().filter((p) => p.type === "dhw" || p.type === "buffer" || p.type === "house").slice(0, 4).map((p) => p.id);
    const order = [...on, ...ids.filter((id) => !on.includes(id))];
    const save = (list: string[], vis: string[]) => this.set("mini_parts", list.filter((id) => vis.includes(id)));
    const cfgAll = this.hc.mini_cfg ?? {};
    const openId = this.openRing && order.includes(this.openRing) ? this.openRing : undefined;
    const mc = openId ? cfgAll[openId] ?? {} : {};
    const put = (patch: Record<string, unknown>) => {
      if (!openId) return;
      const next = { ...mc, ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === "") delete next[k];
      const all = { ...cfgAll } as Record<string, unknown>;
      if (Object.keys(next).length) all[openId] = next;
      else delete all[openId];
      this.set("mini_cfg", Object.keys(all).length ? all : undefined);
    };
    const editor = openId
      ? html`<div class="group">
          <p class="group-head">${this.partLabel(openId)}</p>
          ${iconField({ hass: this.hass, label: t("heat.ed_icon"), value: mc.icon, placeholder: this.partIcon(openId), onChange: (v) => put({ icon: v || undefined }) })}
          ${textField({ label: t("editor.text_name"), value: mc.name, placeholder: this.partLabel(openId), onChange: (v) => put({ name: v || undefined }) })}
          ${colorField({ label: t("heat.ed_ring_color"), value: mc.color, inherited: t("editor.use_default"), preview: String(tv("color-accent-1")), clearLabel: t("editor.use_default"), onChange: (v) => put({ color: v || undefined }) })}
          ${this.actionRow(t("heat.ed_tap"), mc.tap_action, t("heat.ed_ring_tap_default"), (v) => put({ tap_action: v }))}
          ${this.actionRow(t("heat.ed_hold"), mc.hold_action, t("heat.ed_ring_tap_default"), (v) => put({ hold_action: v }))}
          <span class="hint">${t("heat.ed_ring_hint")}</span>
        </div>`
      : nothing;
    return html`<vi-action-list
        fixed
        toggles
        .items=${order.map((id) => ({ name: cfgAll[id]?.name || this.partLabel(id), icon: cfgAll[id]?.icon || this.partIcon(id), on: on.includes(id) }))}
        .labels=${{ move: t("editor.item_move"), remove: "", open: t("editor.item_open") }}
        @item-open=${(e: CustomEvent<{ index: number }>) => (this.openRing = this.openRing === order[e.detail.index] ? undefined : order[e.detail.index])}
        @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
          const next = [...order];
          const [x] = next.splice(e.detail.from, 1);
          next.splice(e.detail.to, 0, x);
          save(next, on);
        }}
        @item-toggle=${(e: CustomEvent<{ index: number }>) => {
          const id = order[e.detail.index];
          save(order, on.includes(id) ? on.filter((x) => x !== id) : [...on, id]);
        }}
        .open=${openId ? order.indexOf(openId) : -1}
        >${editor === nothing ? nothing : html`<div slot="open">${editor}</div>`}</vi-action-list
      >
      <span class="hint">${t("heat.ed_tiles_hint")}</span>`;
  }

  /** Otevřená ikona pod kruhem (id části). */
  private _openRing?: string;
  private get openRing(): string | undefined {
    return this._openRing;
  }
  private set openRing(v: string | undefined) {
    this._openRing = v;
    this.requestUpdate();
  }

  /** Zařízení Toku tepla: uložený seznam, jinak výchozí z částí (zdroje, pak spotřebiče). */
  private flowList(): FlowDevice[] {
    const own = Array.isArray(this.hc.flow) ? this.hc.flow.filter((d) => d && typeof d === "object") : [];
    if (own.length) return own;
    const rank = (x: string) => ["source", "booster", "dhw", "buffer", "house"].indexOf(x);
    return this.parts().filter((p) => rank(p.type) >= 0).sort((a, b) => rank(a.type) - rank(b.type)).map((p) => ({ part: p.id }));
  }

  /** Z3 (26. 11. 2026): zařízení v pořadí tažením, každé s hlavní ikonou a až třemi řádky. */
  private flowEditor(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const list = this.flowList();
    const save = (l: FlowDevice[]) => this.set("flow", l.length ? l : undefined);
    const upd = (k: number, patch: Partial<FlowDevice>) =>
      save(list.map((d, j) => {
        if (j !== k) return d;
        const next = { ...d, ...patch } as Record<string, unknown>;
        for (const key of Object.keys(next)) if (next[key] === undefined || next[key] === "") delete next[key];
        return next as FlowDevice;
      }));
    const nameOf = (d: FlowDevice) => d.name || (d.part ? this.partLabel(d.part) : t("heat.ed_flow_custom"));
    const iconOf = (d: FlowDevice) => d.icon || (d.part ? this.partIcon(d.part) : "mdi:radiator");
    const k = this.openItem.dev !== undefined && this.openItem.dev < list.length ? this.openItem.dev! : -1;
    const d = k >= 0 ? list[k] : undefined;
    const p = d?.part ? this.parts().find((q) => q.id === d.part) : undefined;
    const rows = d ? (Array.isArray(d.rows) ? d.rows : p?.value?.entity ? [{ entity: p.value.entity, show: "value" as const }] : []) : [];
    const setRow = (j: number, patch: Partial<FlowRow> | undefined) => {
      const next = [...rows];
      if (patch === undefined) next.splice(j, 1);
      else {
        const r = { ...(next[j] ?? {}), ...patch } as Record<string, unknown>;
        for (const key of Object.keys(r)) if (r[key] === undefined || r[key] === "") delete r[key];
        next[j] = r as FlowRow;
      }
      upd(k, { rows: next });
    };
    const editor = d
      ? html`<div class="group">
          <p class="group-head">${k + 1}. ${nameOf(d)}</p>
          ${selectField({ label: t("heat.ed_flow_part"), value: d.part ?? "", options: [{ value: "", label: t("heat.ed_flow_none") }, ...this.parts().map((q) => ({ value: q.id, label: this.partLabel(q.id) }))], onChange: (v) => upd(k, { part: v || undefined }) })}
          ${textField({ label: t("editor.text_name"), value: d.name, placeholder: p ? this.partLabel(p.id) : "", onChange: (v) => upd(k, { name: v || undefined }) })}
          ${iconField({ hass: this.hass, label: t("heat.ed_main_icon"), value: d.icon, placeholder: p ? this.partIcon(p.id) : "mdi:radiator", onChange: (v) => upd(k, { icon: v || undefined }) })}
          <div class="group">
            <p class="group-head">${t("heat.ed_flow_run")}</p>
            ${entityField({ hass: this.hass, label: t("editor.entity"), value: d.run?.entity, onChange: (v) => upd(k, { run: v ? { ...d.run, entity: v } : undefined }) })}
            ${d.run?.entity
              ? textField({ label: t("heat.ed_run_state"), value: Array.isArray(d.run.state) ? d.run.state.join(", ") : d.run.state, note: "on / > 0", hint: t("heat.ed_run_hint"), onChange: (v) => upd(k, { run: { ...d.run, state: v ? (v.includes(",") ? v.split(",").map((x) => x.trim()) : v) : undefined } }) })
              : html`<span class="hint">${t(p ? "heat.ed_flow_run_hint" : "heat.ed_flow_run_need")}</span>`}
          </div>
          ${[0, 1, 2].map((j) => (j > rows.length ? nothing : this.flowRowEditor(j, rows[j], (patch) => setRow(j, patch))))}
          <details class="subsec"><summary><span>${t("editor.gestures")}</span></summary>
            ${this.actionRow(t("heat.ed_tap"), d.tap_action, p ? t("heat.ed_tap_like_part") : t("tap.more-info"), (v) => upd(k, { tap_action: v }))}
            ${this.actionRow(t("heat.ed_hold"), d.hold_action, p ? t("heat.ed_tap_like_part") : t("tap.none"), (v) => upd(k, { hold_action: v }))}
          </details>
          <details class="subsec"><summary><span>${t("looks.rules_title")}</span></summary>${this.rulesFor(`dev${k}`, d.run?.entity ?? runEntity(p?.run) ?? p?.value?.entity)}</details>
        </div>`
      : nothing;
    const used = new Set(list.map((x) => x.part).filter(Boolean));
    return html`<span class="hint">${t("heat.ed_flow_hint")}</span>
      <vi-action-list
        .items=${list.map((x) => ({ name: nameOf(x), icon: iconOf(x) }))}
        .labels=${{ move: t("editor.item_move"), remove: t("heat.ed_node_remove"), open: t("editor.item_open") }}
        @item-open=${(e: CustomEvent<{ index: number }>) => this.setOpenItem("dev", this.openItem.dev === e.detail.index ? undefined : e.detail.index)}
        @item-remove=${(e: CustomEvent<{ index: number }>) => {
          this.setOpenItem("dev", undefined);
          this.dropKeyedRules("dev", e.detail.index);
          save(list.filter((_, j) => j !== e.detail.index));
        }}
        @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
          const next = [...list];
          const [x] = next.splice(e.detail.from, 1);
          next.splice(e.detail.to, 0, x);
          this.moveKeyedRules("dev", list.length, e.detail.from, e.detail.to);
          if (this.openItem.dev === e.detail.from) this.setOpenItem("dev", e.detail.to);
          save(next);
        }}
      .open=${editor === nothing ? -1 : (this.openItem.dev ?? -1)}
        >${editor === nothing ? nothing : html`<div slot="open">${editor}</div>`}</vi-action-list
      >
      ${selectField({
        label: t("heat.ed_flow_add"),
        value: "",
        options: [{ value: "", label: "+" }, ...this.parts().filter((q) => !used.has(q.id)).map((q) => ({ value: q.id, label: this.partLabel(q.id) })), { value: "*", label: t("heat.ed_flow_custom") }],
        onChange: (v) => {
          if (!v) return;
          const next = [...list, v === "*" ? { name: t("heat.ed_flow_custom"), icon: "mdi:radiator" } : { part: v }];
          this.setOpenItem("dev", next.length - 1);
          save(next);
        },
      })}`;
  }

  /** Řádek zařízení: entita, nebo vlastní text, jednotka, ikona a co ukázat. */
  private flowRowEditor(j: number, r: FlowRow | undefined, set: (patch: Partial<FlowRow> | undefined) => void): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const show = r?.show ?? (r?.entity ? "icon_value" : r?.text ? "text" : "icon");
    return html`<div class="group">
      <p class="group-head">${t("heat.ed_row", { n: String(j + 1) })}</p>
      ${entityField({ hass: this.hass, label: t("editor.entity"), value: r?.entity, onChange: (v) => set({ entity: v || undefined }) })}
      ${r?.entity ? html`<div class="pair">
          ${textField({ label: t("heat.ed_unit"), value: r.unit, placeholder: String(this.hass?.states?.[r.entity]?.attributes?.unit_of_measurement ?? ""), onChange: (v) => set({ unit: v || undefined }) })}
          ${numberField({ label: t("heat.ed_decimals"), value: r.decimals, min: 0, max: 3, step: 1, placeholder: t("graph.auto"), onChange: (v) => set({ decimals: v }) })}
        </div>` : nothing}
      ${textField({ label: t("heat.ed_row_text"), value: r?.text, onChange: (v) => set({ text: v || undefined }) })}
      ${iconField({ hass: this.hass, label: t("heat.ed_icon"), value: r?.icon, onChange: (v) => set({ icon: v || undefined }) })}
      ${segmentedField<string>({ label: t("heat.ed_line_show"), value: show, options: (["icon_value", "value", "icon", "text"] as const).map((x) => ({ value: x, label: t(`heat.row_show_${x}`) })), onChange: (v) => set({ show: v as FlowRow["show"] }) })}
      ${r ? html`<button type="button" class="secondary" @click=${() => set(undefined)}>${t("heat.ed_node_remove")}</button>` : nothing}
    </div>`;
  }

  /** M3: hodnoty v řadě (uložené, jinak venku, TUV a dům). */
  private valuesList(): MiniItem[] {
    const own = Array.isArray(this.hc.mini_items) ? this.hc.mini_items.filter((x) => x && typeof x === "object") : [];
    if (own.length) return own;
    const out: MiniItem[] = this.hc.outdoor_entity ? [{ entity: this.hc.outdoor_entity, icon: "vi:outdoor-temp", name: this.t("heat.outdoor") }] : [];
    for (const p of this.parts()) if (p.type !== "valve" && p.type !== "label" && p.value?.entity) out.push({ entity: p.value.entity, part: p.id });
    return out.slice(0, 6);
  }

  private valuesEditor(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const list = this.valuesList();
    const save = (l: MiniItem[]) => this.set("mini_items", l.length ? l : undefined);
    const nameOf = (m: MiniItem) => m.name || (m.part ? this.partLabel(m.part) : m.entity ? String(this.hass?.states?.[m.entity]?.attributes?.friendly_name ?? m.entity) : t("heat.ed_mini_value"));
    const k = this.openItem.val !== undefined && this.openItem.val < list.length ? this.openItem.val! : -1;
    return html`<span class="hint">${t("heat.ed_mini_values_hint")}</span>
      <vi-action-list
        .items=${list.map((m) => ({ name: nameOf(m), icon: m.icon || (m.part ? this.partIcon(m.part) : undefined) }))}
        .labels=${{ move: t("editor.item_move"), remove: t("heat.ed_node_remove"), open: t("editor.item_open") }}
        @item-open=${(e: CustomEvent<{ index: number }>) => this.setOpenItem("val", this.openItem.val === e.detail.index ? undefined : e.detail.index)}
        @item-remove=${(e: CustomEvent<{ index: number }>) => {
          this.setOpenItem("val", undefined);
          this.dropKeyedRules("val", e.detail.index);
          save(list.filter((_, j) => j !== e.detail.index));
        }}
        @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
          const next = [...list];
          const [x] = next.splice(e.detail.from, 1);
          next.splice(e.detail.to, 0, x);
          this.moveKeyedRules("val", list.length, e.detail.from, e.detail.to);
          if (this.openItem.val === e.detail.from) this.setOpenItem("val", e.detail.to);
          save(next);
        }}
        .open=${k}
        >${k >= 0 ? html`<div slot="open" class="group"><p class="group-head">${k + 1}. ${nameOf(list[k])}</p>${this.miniEditor(list[k], (m) => this.saveValueRow(list, k, m, save), false, `val${k}`)}</div>` : nothing}</vi-action-list
      >
      ${list.length < 6 ? html`<button type="button" class="secondary" @click=${() => { this.setOpenItem("val", list.length); save([...list, { entity: "" }]); }}>${t("heat.ed_mini_add")}</button>` : nothing}`;
  }

  /**
   * Hodnota Minimalistické podoby: jakákoli entita a jen nastavení, která se k ní hodí (26. 11. 2026):
   * číslo – jednotka, desetinná místa (kruh: rozsah); termostat – aktuální / cílová teplota; vypínač – texty
   * a potvrzení; vždy název, ikona, ťuknutí a podržení a animace podle stavu.
   */
  private miniEditor(m: MiniItem | undefined, put: (m: MiniItem | undefined) => void, ring: boolean, ruleKey: string): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const v = m ?? {};
    const set = (patch: Partial<MiniItem>) => {
      const next = { ...v, ...patch } as Record<string, unknown>;
      for (const key of Object.keys(next)) if (next[key] === undefined || next[key] === "") delete next[key];
      put(Object.keys(next).length ? (next as MiniItem) : undefined);
    };
    const e = v.entity;
    const dom = e?.split(".")[0] ?? "";
    const st = e ? this.hass?.states?.[e] : undefined;
    const climate = dom === "climate" || dom === "water_heater";
    const toggle = TOGGLE_DOMAINS.includes(dom);
    const onoff = toggle || dom === "binary_sensor";
    const numeric = !climate && !onoff && (["number", "input_number", "counter"].includes(dom) || (st !== undefined && st.state !== "" && Number.isFinite(Number(st.state))) || (dom === "sensor" && !st));
    const name = v.name || String(st?.attributes?.friendly_name ?? e ?? "");
    const attrMax = Number(st?.attributes?.max);
    return html`${entityField({ hass: this.hass, label: t("editor.entity"), value: e, onChange: (x) => set({ entity: x || undefined }) })}
      ${e
        ? html`${textField({ label: t("editor.text_name"), value: v.name, placeholder: String(st?.attributes?.friendly_name ?? ""), onChange: (x) => set({ name: x || undefined }) })}
            ${iconField({ hass: this.hass, label: t("heat.ed_icon"), value: v.icon, onChange: (x) => set({ icon: x || undefined }) })}
            ${climate ? segmentedField<string>({ label: t("heat.ed_attr"), value: v.attr ?? "current", options: (["current", "target"] as const).map((x) => ({ value: x, label: t(`heat.attr_${x}`) })), onChange: (x) => set({ attr: x === "current" ? undefined : (x as MiniItem["attr"]) }) }) : nothing}
            ${numeric || climate
              ? html`<div class="pair">
                  ${textField({ label: t("heat.ed_unit"), value: v.unit, placeholder: climate ? "°" : String(st?.attributes?.unit_of_measurement ?? ""), onChange: (x) => set({ unit: x || undefined }) })}
                  ${numberField({ label: t("heat.ed_decimals"), value: v.decimals, min: 0, max: 3, step: 1, placeholder: t("graph.auto"), onChange: (x) => set({ decimals: x }) })}
                </div>`
              : nothing}
            ${ring && (numeric || climate)
              ? html`<div class="pair">
                  ${numberField({ label: t("heat.ed_min"), value: v.min, placeholder: 0, onChange: (x) => set({ min: x }) })}
                  ${numberField({ label: t("heat.ed_max"), value: v.max, placeholder: Number.isFinite(attrMax) ? attrMax : 100, onChange: (x) => set({ max: x }) })}
                </div>`
              : nothing}
            ${onoff
              ? html`<div class="pair">
                  ${textField({ label: t("heat.ed_text_on"), value: v.text_on, onChange: (x) => set({ text_on: x || undefined }) })}
                  ${textField({ label: t("heat.ed_text_off"), value: v.text_off, onChange: (x) => set({ text_off: x || undefined }) })}
                </div>`
              : nothing}
            ${toggle && !v.tap_action ? this.confirmRow(confirmOf(v), name, (c) => set({ confirm: c, confirm_text: undefined })) : nothing}
            <details class="subsec"><summary><span>${t("editor.gestures")}</span></summary>
              ${this.actionRow(t("heat.ed_tap"), v.tap_action, toggle ? t("heat.ed_tap_toggle") : t("tap.more-info"), (x) => set({ tap_action: x }))}
              ${this.actionRow(t("heat.ed_hold"), v.hold_action, t("heat.ed_hold_schema"), (x) => set({ hold_action: x }))}
            </details>
            <details class="subsec"><summary><span>${t("looks.rules_title")}</span></summary>${this.rulesFor(ruleKey, e)}</details>`
        : nothing}`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.hc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    switch (id) {
      case "behavior":
        return html`${this.allowedField()}`;
      case "entity":
        // Záhlaví (připomínky 47, 48): kreslí se v Obsah → Záhlaví, samostatná sekce Entity není.
        return html`
          ${this.imageAllowed()
            ? html`<div class="group">
                <p class="group-head">${t("heat.ed_today_toggle")}</p>
                ${switchField({ label: t("heat.ed_today_show"), checked: this.hc.energy_today?.toggle !== false, hint: t("heat.ed_today_toggle_hint"), onChange: (v) => this.set("energy_today.toggle", v ? undefined : false) })}
                ${segmentedField<string>({ label: t("heat.ed_today_default"), value: this.hc.energy_today?.default ?? "now", options: [{ value: "now", label: t("heat.today_now") }, { value: "today", label: t("heat.today_day") }], onChange: (v) => this.set("energy_today.default", v === "today" ? "today" : undefined) })}
              </div>`
            : nothing}
          <div class="group">
            <p class="group-head">${t("heat.ed_head_outdoor")}</p>
            ${entityField({ hass: this.hass, label: t("editor.entity"), value: c.outdoor_entity, domains: ["sensor", "weather"], onChange: (v) => this.set("outdoor_entity", v || undefined) })}
            ${c.outdoor_entity
              ? html`${segmentedField<string>({
                    label: t("heat.ed_outdoor_show"),
                    value: c.outdoor_show ?? "both",
                    options: [
                      { value: "both", label: t("heat.show_both_icon_value") },
                      { value: "icon", label: t("heat.show_icon") },
                      { value: "value", label: t("heat.show_value") },
                      { value: "none", label: t("heat.show_none") },
                    ],
                    onChange: (v) => this.set("outdoor_show", v === "both" ? undefined : v),
                  })}
                  ${c.outdoor_show !== "icon" && c.outdoor_show !== "none"
                    ? html`${switchField({ label: t("heat.ed_outdoor_label"), checked: c.outdoor_label !== false, onChange: (v) => this.set("outdoor_label", v ? undefined : false) })}
                        ${c.outdoor_label !== false ? textField({ label: t("heat.ed_outdoor_label_text"), value: c.outdoor_label || undefined, placeholder: t("heat.outdoor"), onChange: (v) => this.set("outdoor_label", v || undefined) }) : nothing}`
                    : nothing}`
              : nothing}
          </div>
          ${this.parts().some((p) => ENERGY_PARTS.includes(p.type)) ? nothing : windowField({ t, hass: this.hass, value: c.window_entities, onChange: (v) => this.set("window_entities", v) })}
          <div class="group">
            <p class="group-head">${t("heat.ed_head_season")}</p>
            ${entityField({ hass: this.hass, label: t("heat.ed_season"), value: c.season_entity, onChange: (v) => this.set("season_entity", v || undefined) })}
            ${c.season_entity
              ? html`${segmentedField<string>({
                    label: t("heat.ed_season_on_means"),
                    value: c.season_on ?? "summer",
                    options: [
                      { value: "summer", label: t("heat.summer") },
                      { value: "winter", label: t("heat.winter") },
                    ],
                    onChange: (v) => this.set("season_on", v === "summer" ? undefined : v),
                  })}
                  ${segmentedField<string>({
                    label: t("heat.ed_season_show"),
                    value: c.season_show ?? "both",
                    options: [
                      { value: "both", label: t("heat.show_both_icon_text") },
                      { value: "icon", label: t("heat.show_icon") },
                      { value: "text", label: t("heat.show_text") },
                      { value: "none", label: t("heat.show_none") },
                    ],
                    onChange: (v) => this.set("season_show", v === "both" ? undefined : v),
                  })}
                  ${c.season_show !== "icon" && c.season_show !== "none"
                    ? html`${textField({ label: t("heat.ed_season_on"), value: c.season_texts?.on, placeholder: t("heat.summer"), onChange: (v) => this.set("season_texts.on", v || undefined) })}
                        ${textField({ label: t("heat.ed_season_off"), value: c.season_texts?.off, placeholder: t("heat.winter"), onChange: (v) => this.set("season_texts.off", v || undefined) })}`
                    : nothing}`
              : nothing}
          </div>
        `;
      case "schema":
        return this.schemaSection();
      case "content":
        return this.contentSection();
      case "parts":
        return undefined;
      case "layout":
        return html`${this.widthField()}
          ${segmentedField<string>({ ess: true, label: t("editor.layout"), value: c.view ?? "schema", options: (["schema", "list", "compact", "minimal"] as const).map((v) => ({ value: v, label: t(`heat.view_${v}`) })), onChange: (v) => this.set("view", v === "schema" ? undefined : v) })}
          ${this.view === "list" && this.imageAllowed() ? html`<p class="group-head">${t("heat.ed_tiles_list")}</p>${this.tilesEditor(true)}` : nothing}
          ${this.view === "compact"
            ? segmentedField<string>({ label: t("heat.ed_variant"), value: this.variant, options: (this.imageAllowed() ? (["summary", "tiles"] as const) : (["summary", "tiles", "flow"] as const)).map((v) => ({ value: v, label: t(`heat.var_${v}`) })), onChange: (v) => this.set("compact_style", v === "summary" ? undefined : v) })
            : nothing}
          ${this.view === "compact" && this.imageAllowed()
            ? html`${switchField({ label: t("energy.ed_battery_bar"), checked: c.battery_bar === true, hint: t("energy.ed_battery_bar_hint"), onChange: (v) => this.set("battery_bar", v ? true : undefined) })}
                ${c.battery_bar ? numberOrEntityField({ hass: this.hass, label: t("energy.ed_reserve"), value: c.battery_reserve, onChange: (v) => this.set("battery_reserve", v) }) : nothing}`
            : nothing}
          ${this.view === "minimal"
            ? html`${segmentedField<string>({ label: t("heat.ed_variant"), value: c.minimal_style ?? "pill", options: (["pill", "ring", "temps"] as const).map((v) => ({ value: v, label: t(`heat.var_${v}`) })), onChange: (v) => this.set("minimal_style", v === "pill" ? undefined : v) })}
                ${segmentedField<string>({ label: t("heat.ed_size"), value: c.minimal_size ?? "m", options: (["s", "m", "l"] as const).map((v) => ({ value: v, label: t(`heat.size_${v}`) })), onChange: (v) => this.set("minimal_size", v === "m" ? undefined : v) })}`
            : nothing}
          ${(c.view ?? "schema") === "schema"
            ? html`${switchField({ label: t("heat.ed_auto_fullscreen"), checked: c.auto_fullscreen === true || c.mobile === "landscape", hint: t("heat.ed_auto_fullscreen_hint"), onChange: (v) => (c.mobile === "landscape" ? this.set("mobile", undefined) : undefined, this.set("auto_fullscreen", v || undefined)) })}`
            : nothing}
          ${this.variant === "temps" ? switchField({ label: t("heat.ed_values_dividers"), checked: c.values_dividers === true, onChange: (v) => this.set("values_dividers", v || undefined) }) : nothing}
          ${this.variant === "temps" && this.imageAllowed() ? switchField({ label: t("heat.ed_values_names"), checked: c.values_names !== false, onChange: (v) => this.set("values_names", v ? undefined : false) }) : nothing}
          `;
      case "advanced":
        return this.renderAdvanced(["parts"]);
      default:
        return super.renderSection(id);
    }
  }
}

/** Pole ekvitermní křivky (sdílí editor Topení a editor karty Ekvitermní křivka). */
export function curveFields(ed: { hass?: HomeAssistant; t(k: string, v?: Record<string, string>): string }, cv: CurveConfig, set: (patch: Record<string, unknown>) => void): TemplateResult {
  const t = (k: string, v?: Record<string, string>) => ed.t(k, v);
  return html`
    ${entityField({ hass: ed.hass, label: t("curve.outdoor_entity"), value: cv.outdoor_entity, domains: ["sensor"], onChange: (v) => set({ outdoor_entity: v || undefined }) })}
    ${entityField({ hass: ed.hass, label: t("curve.computed_entity"), value: cv.computed_entity, domains: ["sensor", "number", "input_number"], onChange: (v) => set({ computed_entity: v || undefined }) })}
    <span class="hint">${t("curve.computed_hint")}</span>
    ${!usesTecomat(cv) ? nothing : switchField({ label: t("curve.ed_tecomat"), checked: cv.tecomat !== false, hint: t("curve.ed_tecomat_hint"), onChange: (v) => set({ tecomat: v ? undefined : false }) })}
    ${segmentedField<string>({ label: t("curve.mode"), value: cv.mode ?? "two_point", options: (["two_point", "slope", "points"] as const).map((m) => ({ value: m, label: t(`curve.mode_${m}`) })), onChange: (v) => set({ mode: v === "two_point" ? undefined : v }) })}
    ${cv.mode === "slope" ? numberField({ label: t("curve.room"), value: cv.room, step: 0.5, placeholder: 20, onChange: (v) => set({ room: v }) }) : nothing}
    ${cv.mode === "points"
      ? html`${(cv.points ?? []).map((q, i) => html`<div class="pair">
            ${numberField({ label: t("curve.point_out"), value: q.out, placeholder: null, onChange: (v) => set({ points: (cv.points ?? []).map((x, j) => (j === i ? { ...x, out: v ?? 0 } : x)) }) })}
            ${numberField({ label: t("curve.point_water"), value: q.water, placeholder: null, onChange: (v) => set({ points: (cv.points ?? []).map((x, j) => (j === i ? { ...x, water: v ?? 0 } : x)) }) })}
            <button type="button" class="secondary" aria-label=${t("heat.ed_node_remove")} title=${t("heat.ed_node_remove")} @click=${() => set({ points: (cv.points ?? []).filter((_, j) => j !== i) })}>×</button>
          </div>`)}
          <button type="button" class="secondary" ?disabled=${(cv.points ?? []).length >= 6} @click=${() => set({ points: [...(cv.points ?? []), { out: 0, water: 32 }] })}>${t("curve.point_add")}</button>`
      : nothing}
    ${(MODE_KEYS[cv.mode as CurveMode] ?? MODE_KEYS.two_point).map((k) => {
      const st = cv.steps?.[k] ?? {};
      const setStep = (patch: Record<string, unknown>) => {
        const next = { ...st, ...patch } as Record<string, unknown>;
        for (const x of Object.keys(next)) if (next[x] === undefined) delete next[x];
        set({ steps: { ...(cv.steps ?? {}), [k]: Object.keys(next).length ? next : undefined } });
      };
      return html`<div class="group">
        <p class="group-head">${t(`curve.${k}`)}</p>
        ${iconField({ hass: ed.hass, label: t("heat.ed_icon"), value: cv.icons?.[k], placeholder: CURVE_ICONS[k], onChange: (v) => set({ icons: { ...(cv.icons ?? {}), [k]: v || undefined } }) })}
        ${entityField({ hass: ed.hass, label: t("editor.entity"), value: cv[k], domains: ["number", "input_number", "sensor"], onChange: (v) => set({ [k]: v || undefined }) })}
        ${cv[k]
          ? html`${numberField({ label: t("heat.ed_step_by"), value: st.step, step: 0.1, placeholder: entityStep(ed.hass, cv[k]), onChange: (v) => setStep({ step: v }) })}
              ${actionField({ t, hass: ed.hass, label: t("heat.ed_step_down"), value: st.down_action, defaultLabel: t("heat.ed_step_default"), onChange: (v) => setStep({ down_action: v }) })}
              ${actionField({ t, hass: ed.hass, label: t("heat.ed_step_up"), value: st.up_action, defaultLabel: t("heat.ed_step_default"), onChange: (v) => setStep({ up_action: v }) })}
              <details class="subsec" ?open=${!!(st.down_topic || st.up_topic)}><summary><span>${t("curve.ed_mqtt")}</span></summary>
                ${textField({ label: t("curve.ed_topic_down"), value: st.down_topic, example: "topic: tecomat/…/down", onChange: (v) => setStep({ down_topic: mqttTopic(v) }) })}
                ${textField({ label: t("curve.ed_topic_up"), value: st.up_topic, example: "topic: tecomat/…/up", onChange: (v) => setStep({ up_topic: mqttTopic(v) }) })}
                ${textField({ label: t("curve.ed_payload"), value: st.payload, placeholder: "1", onChange: (v) => setStep({ payload: v || undefined }) })}
                <span class="hint">${t("curve.ed_mqtt_hint")}</span>
              </details>`
          : nothing}
      </div>`;
    })}
  `;
}

/** Barvy čáry křivky podle teploty vody (sdílené pole gradientField); ve Vzhled → Barvy (připomínka 186). */
export function curveColors(ed: { hass?: HomeAssistant; t(k: string, v?: Record<string, string>): string }, cv: CurveConfig, set: (patch: Record<string, unknown>) => void): TemplateResult {
  const num = (id?: string) => { const n = Number(id ? ed.hass?.states?.[id]?.state : NaN); return Number.isFinite(n) ? n : undefined; };
  return gradientField({ t: (k, v) => ed.t(k, v), title: ed.t("curve.ed_colors"), value: cv.colors, lo: num(cv.water_low) ?? 28, hi: num(cv.water_high) ?? 40, unit: "°C", onChange: (v) => set({ colors: v }) });
}

/** Předvyplněná okna (okna jako vzor): řádky bez entit, entity se doplní v editoru okna. */
export function windowTemplate(kind: string, t: (k: string) => string): WindowConfig {
  const days = () => [{ name: t("settings.weekdays") }, { name: t("settings.weekend") }];
  switch (kind) {
    case "comfort":
      return { title: t("heat.win_comfort"), sections: [{ rows: [{ type: "value", name: t("heat.win_comfort_temp"), icon: "mdi:sofa" }, { type: "value", name: t("heat.win_eco_temp"), icon: "mdi:leaf" }] }, { title: t("heat.win_schedule"), rows: [{ type: "schedule", lines: [{ days: days() }, { days: days() }, { days: days() }] }] }] };
    case "night":
      return { title: t("heat.win_night"), sections: [{ rows: [{ type: "switch", name: t("heat.win_night"), icon: "mdi:weather-night" }, { type: "select", name: t("settings.from"), icon: "mdi:weather-night" }, { type: "select", name: t("settings.to"), icon: "mdi:weather-sunset-up" }] }] };
    case "circulation":
      return { title: t("heat.win_circulation"), sections: [{ rows: [{ type: "switch", name: t("heat.ed_main_switch"), icon: "mdi:power" }, { type: "text", name: t("heat.win_active_mode"), icon: "mdi:water-sync" }, { type: "switch", name: t("heat.manual"), icon: "mdi:hand-back-right" }] }, { title: t("heat.win_timing"), rows: [{ type: "value", name: t("heat.win_circ_on"), icon: "mdi:play" }, { type: "value", name: t("heat.win_circ_off"), icon: "mdi:pause" }] }, { title: t("heat.win_schedule"), rows: [{ type: "schedule", lines: [{ days: days() }] }] }] };
    case "mode":
      return { title: t("heat.win_mode"), sections: [{ rows: [{ type: "modes", name: t("heat.win_mode") }] }, { title: t("heat.cooling"), rows: [{ type: "value", name: t("heat.win_cool_temp"), icon: "mdi:snowflake-thermometer" }] }] };
    case "dhw":
      return { title: t("heat.win_dhw"), sections: [{ rows: [{ type: "value", name: t("heat.win_dhw_temp"), icon: "mdi:water-thermometer" }, { type: "graph", hours: 6 }] }] };
    default:
      return { title: "", sections: [{ rows: [] }] };
  }
}
