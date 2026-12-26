// Karta 3D tiskárna (vi-printer-card, „Vi final“ fáze 10, průzkum docs/vyzkum/tiskarna.md): Bambu Lab, OctoPrint,
// Moonraker / Klipper a PrusaLink. Dědí kartu Spotřebič (stav, zbývá a hotovo v, proužek průběhu, štítky, podoby);
// navíc název výtisku, teploty trysky, podložky a komory s cílem při nahřívání, vrstvy, obrázek modelu nebo snímek
// z kamery a tlačítka podle stavu (zastavení se vždy potvrzuje). Čidla zařízení se najdou sama.
import { css, html } from "lit";
import { ViApplianceCard, type ApplianceCardConfig, type ApplianceFound } from "./vi-appliance-card";
import type { CardSection } from "./vi-mode-card";
import type { EntityStatus } from "../core/card-base";
import type { HomeAssistant } from "../core/types";
import type { ActionItem } from "../core/entity-actions";
import type { ValueItem } from "../core/value-items";
import { clockLang } from "../core/clock";
import type { StatusChip } from "../parts/status-chips";
import { deviceSiblings } from "../parts/device-info";
import { snapshotUrl } from "../parts/camera-view";
import { press } from "../parts/press";
import { tv } from "../tokens/tokens";

export const PRINTER_CARD_TYPE = "vi-printer-card";
export const PRINTER_CARD_EDITOR = "vi-printer-card-editor";
export type PrinterView = "auto" | "model" | "camera" | "none";

export interface PrinterCardConfig extends ApplianceCardConfig {
  nozzle_entity?: string;
  bed_entity?: string;
  chamber_entity?: string;
  layer_entity?: string;
  total_layers_entity?: string;
  /** Obrázek modelu (entita image nebo camera s náhledem). */
  image_entity?: string;
  camera_entity?: string;
  /** Co ukázat: auto = model při tisku, jinak nic; model, camera, none. */
  view?: PrinterView;
}

export type PrinterPart = "nozzle" | "nozzleTarget" | "bed" | "bedTarget" | "chamber" | "layer" | "layers" | "image" | "camera";
export interface PrinterFound extends ApplianceFound, Partial<Record<PrinterPart, string>> {}

/** Čidla tiskárny u téhož zařízení (i hlavní entita); dřívější vzor v seznamu má přednost. */
export function printerFind(hass: HomeAssistant | undefined, entity: string | undefined): PrinterFound {
  const out: PrinterFound = { buttons: [] };
  if (!entity) return out;
  const ids = [entity, ...deviceSiblings(hass, entity)].filter((id) => hass?.states?.[id]);
  const text = (id: string) => `${hass?.entities?.[id]?.translation_key ?? ""} ${id.slice(id.indexOf(".") + 1)}`.toLowerCase();
  const unit = (id: string) => String(hass!.states[id].attributes?.unit_of_measurement ?? "");
  const dc = (id: string) => String(hass!.states[id].attributes?.device_class ?? "");
  const find = (domains: string[], patterns: RegExp[], ok: (id: string) => boolean = () => true): string | undefined => {
    for (const re of patterns) {
      const hit = ids.find((id) => domains.includes(id.split(".")[0]) && re.test(text(id)) && ok(id));
      if (hit) return hit;
    }
    return undefined;
  };
  const temp = (id: string) => dc(id) === "temperature" || /°/.test(unit(id));
  const isTarget = (id: string) => /target|cil|cíl|setpoint/.test(text(id));
  const now = (id: string) => temp(id) && !isTarget(id);
  const goal = (id: string) => temp(id) && isTarget(id);
  const NOZZLE = [/nozzle|extruder|tool_?0|hot_?end|trysk/];
  const BED = [/bed|podlozk|podložk/];
  out.status = find(["sensor"], [/print_status|print_state|printer_state|current_state/, /status|state|stav(?!eb)/], (id) => !unit(id) && dc(id) !== "timestamp");
  out.progress = find(["sensor"], [/print_progress|job_percentage/, /progress|percentage|prubeh|průběh/], (id) => unit(id) === "%");
  out.remaining = find(["sensor"], [/remaining|time_left|zbyva|zbývá/, /finish|end_time|print_eta|_eta|konec/]);
  out.program = find(["sensor"], [/task_name|subtask|job_name|print_name/, /file_?name|gcode_file|current_file|soubor/], (id) => !unit(id) && dc(id) !== "timestamp");
  out.nozzle = find(["sensor"], NOZZLE, now);
  out.nozzleTarget = find(["sensor", "number"], NOZZLE, goal);
  out.bed = find(["sensor"], BED, now);
  out.bedTarget = find(["sensor", "number"], BED, goal);
  out.chamber = find(["sensor"], [/chamber|enclosure|komor/], now);
  out.layers = find(["sensor"], [/total_layer|layer_count|vrstev/]);
  out.layer = find(["sensor"], [/current_layer/, /layer|vrstv/], (id) => id !== out.layers && !/height|total|vysk/.test(text(id)));
  out.image = find(["image", "camera"], [/cover|thumbnail|preview|model|nahled/]);
  out.camera = find(["camera"], [/./], (id) => id !== out.image);
  out.door = find(["binary_sensor"], [/door|dver|dveř/]);
  out.power = find(["sensor"], [/./], (id) => dc(id) === "power");
  // Nouzové zastavení a restart nikdy samy (jen kdo si je přidá jako předvolbu).
  out.buttons = ids.filter((id) => id.startsWith("button.") && /pause|resume|stop|cancel|pauz|pokrac|zastav/.test(text(id)) && !/emergency|restart|reboot|shutdown|firmware|host|nouz/.test(text(id)));
  return out;
}

/** Stav tisku z textu integrace (Bambu Lab, OctoPrint, Moonraker, PrusaLink). */
export function printerPhase(state: string | undefined): string | undefined {
  const s = String(state ?? "").toLowerCase();
  if (!s || s === "unknown" || s === "unavailable") return undefined;
  if (/offline|^off$|disconnect|closed/.test(s)) return "off";
  if (/error|fail|attention|fault|chyb/.test(s)) return "error";
  if (/paus|pozastav/.test(s)) return "paused";
  if (/finish|complete|done|hotov/.test(s)) return "done";
  if (/cancel|stop|standby|idle|operational|ready|init|not_?print/.test(s)) return "ready";
  if (/prepar|heat|slic|level|calib|busy|priprav|připrav/.test(s)) return "preparing";
  if (/print|run|tisk/.test(s)) return "printing";
  return undefined;
}

export class ViPrinterCard extends ViApplianceCard {
  private shot?: number;
  private badImage?: string;

  static getConfigElement(): HTMLElement {
    return document.createElement(PRINTER_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {}).filter((id) => id.startsWith("sensor."));
    return { entity: ids.find((id) => /print_status|current_print_state|octoprint.*current_state|printer_state/.test(id)) ?? "" };
  }

  private get pc(): PrinterCardConfig {
    return (this.config ?? {}) as PrinterCardConfig;
  }

  protected found(): PrinterFound {
    return this.pc.auto_find === false ? { buttons: [] } : printerFind(this.hass, this.pc.entity);
  }

  /** Vlastní entita z editoru, jinak nalezená. */
  private src(k: PrinterPart): string | undefined {
    const c = this.pc;
    const own: Partial<Record<PrinterPart, string | undefined>> = { nozzle: c.nozzle_entity, bed: c.bed_entity, chamber: c.chamber_entity, layer: c.layer_entity, layers: c.total_layers_entity, image: c.image_entity, camera: c.camera_entity };
    return own[k] || this.found()[k];
  }

  private numOf(id: string | undefined): number | undefined {
    const s = this.stateOf(id)?.state;
    const n = s === undefined || s === "" ? NaN : Number(s);
    return Number.isFinite(n) ? n : undefined;
  }

  phase(): string | undefined {
    const c = this.pc;
    const st = this.stateOf(this.pick("status") || c.entity);
    const p = printerPhase(st?.state);
    if (p) return p;
    // Tiskárna není dostupná: starý průběh neznamená, že tiskne.
    if (st?.state === "unavailable") return "off";
    // Bez srozumitelného stavu: zásuvka a příkon, jinak průběh mezi 0 a 100 %.
    const w = this.numOf(this.pick("power"));
    if (!this.pick("status") && w !== undefined) return w > (c.power_threshold ?? 30) ? "printing" : "ready";
    const pct = this.numOf(this.pick("progress"));
    return pct !== undefined && pct > 0 && pct < 100 ? "printing" : "ready";
  }

  /** Tisk běží i při přípravě a pozastavení (průběh zůstane vidět). */
  running(): boolean {
    return ["printing", "preparing", "paused"].includes(this.phase() ?? "");
  }

  protected phaseText(): string {
    const p = this.phase();
    return p === "printing" || p === "preparing" ? this.t(`printer.ph_${p}`) : super.phaseText();
  }

  /** Název výtisku bez cesty a přípony; jen když se tiskne nebo je hotovo. */
  protected programText(): string {
    if (!this.running() && this.phase() !== "done") return "";
    return super.programText().replace(/^.*[\\/]/, "").replace(/\.(gcode|bgcode|3mf|stl)(\.3mf)?$/i, "").trim();
  }

  /** Zbývající čas je velký pod záhlavím, ve stavu jen u zjednodušené podoby. */
  protected stateText(s: EntityStatus): string {
    const compact = this.pc.layout === "compact" || this.pc.layout === "minimal";
    if (compact || this.pc.state_text || s === "unavailable" || s === "missing") return super.stateText(s);
    return [this.phaseText(), this.programText()].filter(Boolean).join(" · ");
  }

  /** Tisk často končí až další den: za čas doplní den („12:28 (st)“). */
  protected finishAt(sec: number): string {
    const end = new Date(Date.now() + sec * 1000);
    const time = super.finishAt(sec);
    if (end.toDateString() === new Date().toDateString()) return time;
    return `${time} (${end.toLocaleDateString(clockLang(this.hass), { weekday: "short" })})`;
  }

  /** Bez štítku Hotovo (je už ve stavu). */
  protected extraChips(): StatusChip[] {
    const done = this.t(`appliance.done_${this.kind()}`);
    return super.extraChips().filter((c) => this.phase() !== "done" || c.name !== done);
  }

  protected headerIcon(icon: string): string {
    if (this.pc.icon || typeof this.stateOf(this.pc.entity)?.attributes?.icon === "string") return icon;
    return "vi:printer-3d";
  }

  protected watchedEntities() {
    const f = this.found();
    const c = this.pc;
    return [...super.watchedEntities(), f.nozzle, f.nozzleTarget, f.bed, f.bedTarget, f.chamber, f.layer, f.layers, f.image, f.camera, c.nozzle_entity, c.bed_entity, c.chamber_entity, c.layer_entity, c.total_layers_entity, c.image_entity, c.camera_entity];
  }

  /** Teplota s cílem, dokud se nahřívá („148 / 220 °C“). */
  private tempValue(k: "nozzle" | "bed" | "chamber"): ValueItem | undefined {
    const id = this.src(k);
    if (!id || !this.stateOf(id)) return undefined;
    const goal = k === "chamber" || !this.running() ? undefined : this.numOf(this.found()[k === "nozzle" ? "nozzleTarget" : "bedTarget"]);
    const cur = this.numOf(id);
    const heating = goal && cur !== undefined && goal - cur > 2;
    const unit = String(this.stateOf(id)?.attributes?.unit_of_measurement ?? "°C");
    return { entity: id, decimals: 0, name: this.t(`printer.${k}`), ...(heating ? { unit: `/ ${Math.round(goal)} ${unit}` } : {}) };
  }

  /** Další hodnoty: teploty a vrstva, pak vlastní hodnoty (stejná entita se neopakuje). */
  protected rowValues(): ValueItem[] {
    const own = super.rowValues();
    if (this.pc.layout === "compact" || this.pc.layout === "minimal") return own;
    const auto = [this.tempValue("nozzle"), this.tempValue("bed"), this.tempValue("chamber")].filter((v): v is ValueItem => !!v);
    const layer = this.src("layer");
    if (layer && this.running() && this.numOf(layer) !== undefined) {
      const all = this.numOf(this.src("layers"));
      auto.push({ entity: layer, decimals: 0, name: all ? this.t("printer.layer_of", { n: String(all) }) : this.t("printer.layer") });
    }
    return [...auto.filter((a) => !own.some((v) => v.entity === a.entity)), ...own];
  }

  /** Při tisku Pozastavit, při pauze Pokračovat, k tomu Zastavit s potvrzením; jinak žádná tlačítka. */
  protected defaultPresets(): ActionItem[] {
    if (this.pc.device_buttons === false || !this.running()) return [];
    const b = this.found().buttons;
    const paused = this.phase() === "paused";
    const main = b.find((id) => (paused ? /resume|pokrac/ : /pause|pauz/).test(id));
    const stop = b.find((id) => /stop|cancel|zastav/.test(id));
    const out: ActionItem[] = [];
    if (main) out.push({ entity: main, action: "press", name: this.t(paused ? "appliance.btn_resume" : "appliance.btn_pause"), icon: paused ? "mdi:play" : "mdi:pause" } as ActionItem);
    if (stop) out.push({ entity: stop, action: "press", name: this.t("appliance.btn_stop"), icon: "mdi:stop", confirm: { change: this.t("printer.confirm_stop") } } as ActionItem);
    return out;
  }

  /** Pozastavit / Pokračovat se mění podle tisku: do editoru jako pevný seznam nepatří. */
  editorPresets(): ActionItem[] {
    return [];
  }

  /** Obrázek: model (při tisku a po dokončení), nebo snímek z kamery (každých 10 s). */
  private picture(): { id: string; url: string; camera: boolean } | undefined {
    const c = this.pc;
    const view = c.view ?? "auto";
    if (view === "none" || c.elements?.image === false || c.layout === "compact" || c.layout === "minimal") return undefined;
    const camera = view === "camera";
    if (view === "auto" && !this.running()) return undefined;
    const id = this.src(camera ? "camera" : "image");
    const st = this.stateOf(id);
    if (!id || !st || st.state === "unavailable") return undefined;
    const url = snapshotUrl(st, camera ? Math.floor(Date.now() / 10_000) : 0);
    return url && url !== this.badImage ? { id, url, camera } : undefined;
  }

  private renderPicture(p: { id: string; url: string; camera: boolean }): unknown {
    const label = this.t(p.camera ? "printer.camera" : "printer.model");
    const h = press(() => this.openMoreInfo(p.id));
    return html`<button type="button" class="pr-img ${p.camera ? "cam" : ""}" part="image" aria-label=${label} @pointerdown=${h.down} @pointermove=${h.move} @pointerup=${h.up} @pointercancel=${h.up} @click=${h.click} @contextmenu=${h.contextmenu} @keydown=${h.keydown}>
      <img src=${p.url} alt="" @error=${() => ((this.badImage = p.url), this.requestUpdate())} />
    </button>`;
  }

  protected extraPart(p: CardSection): unknown {
    const base = super.extraPart(p);
    if (p !== "progress") return base;
    const pic = this.picture();
    if (!pic) return base;
    return html`<div class="pr ${pic.camera ? "wide" : ""}">${this.renderPicture(pic)}${base}</div>`;
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.shot = window.setInterval(() => {
      if (this.pc.view === "camera" && !document.hidden) this.requestUpdate();
    }, 10_000);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearInterval(this.shot);
    this.shot = undefined;
  }

  static styles = [
    ...ViApplianceCard.styles,
    css`
      .pr {
        margin-top: ${tv("space-gap")};
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        align-items: center;
        gap: ${tv("space-gap")};
      }
      /* Vedle obrázku: čas na jeden řádek, „hotovo v“ pod ním. */
      .pr .ap-left {
        white-space: nowrap;
        font-size: ${tv("font-size-value")};
      }
      .pr:not(.wide) .ap-row {
        display: grid;
        gap: ${tv("space-gap-small")};
      }
      @container (max-width: 300px) {
        .pr:not(.wide) .ap-left {
          font-size: calc(${tv("font-size-value")} * 0.75);
        }
        .pr:not(.wide) .pr-img {
          width: 68px;
        }
      }
      .pr.wide {
        grid-template-columns: minmax(0, 1fr);
      }
      .pr-img {
        appearance: none;
        display: block;
        width: 84px;
        aspect-ratio: 1;
        padding: 0;
        border: 0;
        overflow: hidden;
        cursor: pointer;
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
      }
      .pr-img.cam {
        width: 100%;
        aspect-ratio: 16 / 9;
      }
      .pr-img img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
      }
      .pr-img.cam img {
        object-fit: cover;
      }
      .pr-img:focus-visible {
        outline: 2px solid ${tv("color-text")};
        outline-offset: 2px;
      }
    `,
  ];
}
