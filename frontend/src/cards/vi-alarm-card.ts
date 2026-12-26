// Karta Zabezpečení (vi-alarm-card, 7. 12. 2026, průzkum docs/vyzkum/zabezpeceni.md). Entita
// alarm_control_panel. Postavená stejně jako Zámek na kartě Rolety (dědí, nic se nekopíruje): záhlaví, řada
// tlačítek, štítky, Další hodnoty, podoby. Nové: řada Odjistit + režimy, které ústředna umí (výchozí Doma,
// Pryč, Noc; Dovolená a Vlastní volitelně), vybraný = aktuální stav, během zajišťování pulzuje cílový režim;
// kód přes velkou klávesnici v okně (sdílený díl parts/keypad.ts, jen když ho ústředna chce); čidla oken a
// dveří (sensors:): seznam otevřených, štítek a otázka před zajištěním; poplach = červený štítek.
// Návrh 38: ovládání ústředny je sdílený díl parts/alarm-control.ts (i pro Entity a Tlačítko); kdy a kdo
// naposledy ve stavu, klávesnice natrvalo na kartě (keypad: card), poplach otevře okno (alarm_popup, Vi Popup),
// na úzké kartě nápisy pod ikonou.
import { changedAt } from "../core/last-change";
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViCoverCard, type CoverCardConfig } from "./vi-cover-card";
import type { CardSection } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import type { EntityStatus } from "../core/card-base";
import type { ActionItem } from "../core/entity-actions";
import type { StatusChip } from "../parts/status-chips";
import { pickRule, ruleStyle, type AnimRule } from "../core/anim-rules";
import { renderModes } from "../parts/modes";
import { press } from "../parts/press";
import { openWindows } from "../parts/window-sensor";
import { buttonsCountClass, lockByText, lockStyles } from "../parts/lock-control";
import { codeError } from "../core/card-base";
import { relTime } from "../core/value-items";
import { closePopup, isPopupOpen, openPopup } from "../parts/popup";
import { cameraGridStyles, cameraItems, renderCameraGrid, type CameraItem } from "../parts/camera-grid";
import { CAMERA_VIEW, ViCameraView } from "../parts/camera-view";
import { define } from "../core/define";
import {
  AlarmRunner,
  alarmActive,
  alarmIcon,
  alarmModeIcon,
  alarmModes,
  alarmNeedsCode,
  alarmToggleMode,
  renderAlarmKeypad,
  type AlarmMode,
} from "../parts/alarm-control";
import { stateText, tv } from "../tokens/tokens";

export {
  ALARM_MODES,
  ALARM_MODE_IDS,
  ALARM_DEFAULT_MODES,
  alarmActive,
  alarmIcon,
  alarmModes,
  alarmNeedsCode,
  alarmSupports,
  type AlarmMode,
} from "../parts/alarm-control";

export const ALARM_CARD_TYPE = "vi-alarm-card";
export const ALARM_CARD_EDITOR = "vi-alarm-card-editor";
export const ALARM_DOMAINS = ["alarm_control_panel"];

export interface AlarmSensor {
  entity: string;
  name?: string;
}

export interface AlarmCardConfig extends CoverCardConfig {
  /** Režimy na kartě a jejich pořadí (výchozí Odjistit, Doma, Pryč, Noc – jen ty, které ústředna umí). */
  modes?: AlarmMode[];
  /** Čidla oken a dveří (binary_sensor, zapnuto = otevřeno). */
  sensors?: (string | AlarmSensor)[];
  /** Seznam čidel: jen otevřená (výchozí), všechna, nebo skrytý (štítek a otázka zůstanou). */
  sensors_show?: "open" | "all" | "hidden";
  /** Otázka před zajištěním, když je něco otevřené (výchozí ano). */
  warn_open?: boolean;
  /** Minimalistická podoba: který režim zajistí (výchozí Pryč, jinak první režim). */
  minimal_mode?: AlarmMode;
  /** Animace tlačítek režimů podle stavu. */
  alarm_rules?: Partial<Record<AlarmMode, AnimRule[]>>;
  /** Klávesnice: v okně po ťuknutí na režim (výchozí), nebo natrvalo na kartě (panel na zdi). */
  keypad?: "dialog" | "card";
  /** Při poplachu otevřít okno (Vi Popup) s velkým Odjistit a klávesnicí (výchozí ne). */
  alarm_popup?: boolean;
  /** Ve stavu: kdy naposledy (changed) a kdo (changed_by); obojí výchozí zapnuto. */
  texts?: CoverCardConfig["texts"] & { changed?: boolean; changed_by?: boolean };
  /** Kdo a čím odjistil: entita, která to hlásí (sensor, event, input_text); jinak atributy ústředny. */
  by_entity?: string;
  elements?: CoverCardConfig["elements"] & { sensors?: boolean; cameras?: boolean };
  /** Návrh 39, bod 10: kamery – malé náhledy nad režimy (ťuknutí = živý obraz), při poplachu i v okně. */
  cameras?: (string | CameraItem)[];
}

/** Čidla (bez prázdných a bez opakování). */
export function alarmSensors(c: Pick<AlarmCardConfig, "sensors"> | undefined): AlarmSensor[] {
  const out: AlarmSensor[] = [];
  for (const x of Array.isArray(c?.sensors) ? c!.sensors : []) {
    const m = typeof x === "string" ? { entity: x } : x && typeof x === "object" && typeof x.entity === "string" ? x : undefined;
    if (!m || !m.entity || out.some((o) => o.entity === m.entity)) continue;
    out.push(m);
  }
  return out;
}

/** Karta Kamera s živým obrazem do okna (náhled kamery, okno poplachu). */
function alarmCameraCard(entity: string): Record<string, unknown> {
  return { type: "custom:vi-camera-card", entity, camera_view: "live", in_popup: true, aspect_ratio: "auto", texts: { name: false, subtitle: false } };
}

/** Poplachy, u kterých už okno vyskočilo (id okna); smaže se, když poplach skončí. */
const alarmPopupSeen = new Set<string>();

export class ViAlarmCard extends ViCoverCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(ALARM_CARD_EDITOR);
  }

  /** Nová karta: první ústředna; poplach = Odjistit dvakrát červeně blikne. */
  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const id = Object.keys(hass?.states ?? {}).find((x) => x.startsWith("alarm_control_panel.")) ?? "";
    return { entity: id, alarm_rules: { disarm: [{ value: "triggered", animation: "double", color: "var(--vi-status-crit, #ff6b6b)" }] } };
  }

  private get ac(): AlarmCardConfig {
    return (this.config ?? {}) as AlarmCardConfig;
  }

  private alarm = new AlarmRunner(this, { t: (k, v) => this.t(k, v), hass: () => this.hass, call: (d, s, x) => this.callService(d, s, x), confirm: this.confirm });
  /** Kód napsaný na klávesnici na kartě (keypad: card); po odeslání se smaže, nikam se neukládá. */
  private typed = "";

  private attrs(): Record<string, unknown> | undefined {
    return this.stateOf(this.ac.entity)?.attributes as Record<string, unknown> | undefined;
  }

  private sensors(): AlarmSensor[] {
    return alarmSensors(this.ac);
  }

  private openSensors(): string[] {
    return openWindows(this.hass, { window_entities: this.sensors().map((s) => s.entity) });
  }

  private sensorName(id: string): string {
    const m = this.sensors().find((s) => s.entity === id);
    return m?.name || String(this.stateOf(id)?.attributes?.friendly_name ?? id);
  }

  protected watchedEntities() {
    const rules = Object.values(this.ac.alarm_rules ?? {}).flatMap((r) => (Array.isArray(r) ? r.map((x) => x?.entity) : []));
    return [...super.watchedEntities(), ...this.sensors().map((s) => s.entity), ...rules, ...cameraItems(this.ac.cameras).map((x) => x.entity), this.ac.by_entity];
  }

  /** Nezajištěno = vypnuto (štít nesvítí), zajištěno a poplach = zapnuto. */
  protected mainStatus(): EntityStatus {
    const s = super.mainStatus();
    return s === "on" && this.stateOf(this.ac.entity)?.state === "disarmed" ? "off" : s;
  }

  /** Ústředna nemá polohu: žádný posuvník ani předvolby. */
  protected feats() {
    return { position: false, tilt: false, stop: false, open: false, close: false };
  }

  protected defaultPresets(): ActionItem[] {
    return [];
  }

  /** Poplach (červeně) a otevřená čidla (oranžově): štítky bez nastavování. */
  /** Štítky baterie a problémů zařízení (návrh 40, bod 8). */
  protected deviceChipsOn(): boolean {
    return true;
  }

  /** Štítek deště z předpovědi jen tehdy, když je něco otevřené (návrh 43). */
  protected rainSuffix(): string | null {
    const open = this.openSensors().filter((id) => !this.isMotion(id));
    return open.length ? ` · ${this.t("alarm.rain_open", { list: open.map((id) => this.sensorName(id)).join(", ") })}` : null;
  }

  protected extraChips(): StatusChip[] {
    const out = [...super.extraChips()];
    const c = this.ac;
    if (this.stateOf(c.entity)?.state === "triggered")
      out.push({ kind: "fault", entity: c.entity, state: "triggered", name: this.t("alarm.triggered"), icon: "mdi:alarm-light", show: "active", text_attr: "-" });
    // Odpočet před poplachem (pending): upozornění, ať uživatel odjistí (zkouška 7. 12.).
    if (this.stateOf(c.entity)?.state === "pending")
      out.push({ kind: "custom", entity: c.entity, name: this.t("alarm.pending_chip"), icon: "mdi:timer-alert-outline", color: "var(--vi-status-warn, #ffb43a)", show: "always" });
    // Otevřená okna a dveře zvlášť od pohybu („Otevřeno: Kuchyň · Pohyb: Chodba“).
    const all = this.openSensors();
    const open = all.filter((id) => !this.isMotion(id));
    const motion = all.filter((id) => this.isMotion(id));
    const part = (ids: string[], one: string, many: string) => (ids.length > 1 ? this.t(many, { n: String(ids.length) }) : ids.length ? this.t(one, { name: this.sensorName(ids[0]) }) : "");
    const name = [part(open, "alarm.open_one", "alarm.open_n"), part(motion, "alarm.motion_one", "alarm.motion_n")].filter(Boolean).join(" · ");
    if (name)
      out.push({
        kind: "custom",
        entity: all[0],
        name,
        icon: open.length ? "mdi:window-open-variant" : "mdi:motion-sensor",
        color: "var(--vi-status-warn, #ffb43a)",
        show: "always",
      });
    return out;
  }

  /** Stav: Zajištěno – pryč / Zajišťuje se · Pryč; s čidly „· otevřeno 2“; kdy a kdo naposledy. */
  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const c = this.ac;
    const st = this.stateOf(c.entity);
    const next = ["arming", "pending"].includes(String(st?.state)) ? alarmActive(st?.state, this.attrs()) : undefined;
    const all = this.openSensors();
    const open = all.filter((id) => !this.isMotion(id)).length;
    const motion = all.length - open;
    // Kdy a kdo naposledy (návrh 38, bod 1): „· před 2 h · Eva“; kdo jen, když ho ústředna hlásí.
    const ago = c.texts?.changed !== false ? relTime(changedAt(st, this.hass), this.hass) : "";
    // Kdo a čím (sdílené se Zámkem): z entity hlášení `by_entity`, jinak changed_by / user / method ústředny.
    const by = c.texts?.changed_by !== false ? lockByText((k) => this.t(k), st, c.by_entity ? this.stateOf(c.by_entity) : undefined) : "";
    const text = [this.alarm.word(c.entity), next ? this.t(`alarm.${next}`) : "", open ? this.t("alarm.open_short", { n: String(open) }) : "", motion ? this.t("alarm.motion").toLowerCase() : "", ago, by].filter(Boolean).join(" · ");
    return c.state_text ? c.state_text.replace(/\{state\}/g, text) : text;
  }

  protected headerIcon(icon: string): string {
    const c = this.ac;
    const st = this.stateOf(c.entity);
    if (c.icon || typeof st?.attributes?.icon === "string") return icon;
    return alarmIcon(st?.state, this.tokenValue("icon-style") === "classic");
  }

  /** Ikona tlačítka režimu: kreslený štít Vi, nebo klasická. */
  private modeIcon(m: AlarmMode): string {
    return alarmModeIcon(m, this.tokenValue("icon-style") === "classic");
  }

  protected cardTitle(): string {
    return this.ac.entity ? super.cardTitle() : this.ac.name || this.t("alarm.title");
  }

  private modes(): AlarmMode[] {
    return alarmModes(this.ac, this.attrs());
  }

  /** Režim minimalistické podoby: nezajištěno → zajistit (minimal_mode, Pryč, první režim), jinak Odjistit. */
  private minimalMode(): AlarmMode {
    return alarmToggleMode(this.stateOf(this.ac.entity)?.state, this.modes(), this.ac.minimal_mode);
  }

  protected async togglePower(): Promise<void> {
    return this.run(this.minimalMode());
  }

  protected async press(): Promise<void> {
    return this.togglePower();
  }

  /** Chybějící kód u ústředny vlastními slovy (komenty 561–565); ostatní chyby kódu obecně (card-base). */
  protected serviceErrorText(err: unknown): string {
    return codeError(err) === "code_required" ? this.t("alarm.err_code_required") : super.serviceErrorText(err);
  }

  /** Klávesnice na kartě: jen v normální podobě a jen když ústředna kód chce (nebo ho chce aspoň k odjištění). */
  private keypadOnCard(): boolean {
    const c = this.ac;
    if (c.keypad !== "card" || c.layout === "compact" || c.layout === "minimal") return false;
    const a = this.attrs();
    return this.modes().some((m) => alarmNeedsCode(a, m));
  }

  /**
   * Zajistit / odjistit (sdílený díl): otázka na otevřená čidla (jen při zajištění), potvrzení, kód
   * (napsaný na kartě, jinak okno s klávesnicí) a služba. Klepnuté tlačítko zůstane zvýrazněné.
   */
  async run(m: AlarmMode): Promise<void> {
    const c = this.ac;
    if (!c.entity) return;
    const open = c.warn_open === false ? [] : this.openSensors().map((id) => (this.isMotion(id) ? `${this.sensorName(id)} (${this.t("alarm.motion").toLowerCase()})` : this.sensorName(id)));
    const code = this.keypadOnCard() ? this.typed : "";
    const ok = await this.alarm.run(c.entity, m, {
      name: this.cardTitle(),
      confirm: c.confirm,
      open,
      code,
      button: this.renderRoot.querySelector<HTMLElement>(".mode[data-flash]"),
    });
    // Kód z karty se po odeslání smaže (i po chybě: nikam se neukládá).
    if (code && (ok || this.serviceError)) {
      this.typed = "";
      this.requestUpdate();
    }
  }

  /** Řada režimů; minimalistická dlaždice jen jedno tlačítko podle stavu. */
  protected buttons(show: "both" | "icon" | "text", small = false): TemplateResult | typeof nothing {
    const c = this.ac;
    const st = this.stateOf(c.entity);
    const off = !st || st.state === "unavailable" || st.state === "unknown";
    const minimal = small && c.layout === "minimal";
    const ids = minimal ? [this.minimalMode()] : this.modes();
    if (!ids.length) return nothing;
    const items = ids.map((k) => {
      const r = ruleStyle(pickRule(c.alarm_rules?.[k], this.hass, c.entity));
      return { id: k, label: this.t(`alarm.${k}`), icon: this.modeIcon(k), show, cls: r.cls, style: r.style, ...(k === "disarm" ? { iconOn: false } : {}) };
    });
    const busy = ["arming", "pending", "disarming"].includes(String(st?.state));
    // Čtyři režimy se nápisy vedle ikony vejdou od 420 px šířky karty, pět a šest od 600 px; na užší kartě je
    // nápis pod ikonou (návrh 38, bod 4).
    const many = buttonsCountClass(show, items.length);
    const kp =
      !small && this.keypadOnCard()
        ? renderAlarmKeypad((k) => this.t(k), this.attrs(), this.typed, (v) => {
            this.typed = v;
          })
        : nothing;
    return html`${kp}<div class="cbar ${small ? "small" : ""} ${busy ? "lk-busy" : ""} ${many}">${renderModes({
      items,
      active: minimal || st?.state === "triggered" ? undefined : alarmActive(st?.state, st?.attributes as Record<string, unknown> | undefined),
      label: this.t("alarm.buttons"),
      width: small ? "inline" : c.buttons?.width,
      animate: c.buttons?.animate,
      lang: this.hass?.locale?.language ?? this.hass?.language,
      disabled: off,
      flash: true,
      onSelect: (id) => void this.run(id as AlarmMode),
    })}</div>`;
  }

  private sensorsShown(): boolean {
    const c = this.ac;
    return c.layout !== "compact" && c.layout !== "minimal" && c.elements?.sensors !== false && c.sensors_show !== "hidden" && this.sensors().length > 0;
  }

  private isMotion(id: string): boolean {
    return ["motion", "occupancy", "presence"].includes(String(this.stateOf(id)?.attributes?.device_class));
  }

  /** Slovo čidla: Otevřeno / Zavřeno (pohyb: Pohyb / Klid), nedostupné. */
  private sensorWord(id: string): string {
    const st = this.stateOf(id);
    if (!st || st.state === "unavailable" || st.state === "unknown") return this.t("card.unavailable");
    const on = ["on", "open"].includes(st.state);
    const motion = this.isMotion(id);
    return this.t(`alarm.${motion ? (on ? "motion" : "still") : on ? "opened" : "closed"}`);
  }

  /** Seznam čidel: jen otevřená (výchozí) nebo všechna; nic otevřené = jeden řádek „Vše zavřeno“. */
  private renderSensors(): TemplateResult | typeof nothing {
    if (!this.sensorsShown()) return nothing;
    const open = new Set(this.openSensors());
    const list = this.ac.sensors_show === "all" ? this.sensors() : this.sensors().filter((s) => open.has(s.entity));
    if (!list.length) return html`<div class="al-none" part="sensors-none">${this.t("alarm.all_closed")}</div>`;
    const rows = list.map((s) => {
      const np = press(() => this.moreInfoOf(s.entity));
      return html`<div class="cv-member ${open.has(s.entity) ? "on al-open" : ""}" role="listitem">
        <div class="cv-mrow">
          <span class="cv-mname" role="button" tabindex="0" @pointerdown=${np.down} @pointermove=${np.move} @pointerup=${np.up} @pointercancel=${np.up} @click=${np.click} @keydown=${np.keydown}
            ><span class="cv-mtitle">${this.sensorName(s.entity)}</span><span class="cv-mstate">${this.sensorWord(s.entity)}</span></span
          >
        </div>
      </div>`;
    });
    return html`<div class="cv-members" role="list" aria-label=${this.t("alarm.sensors")}>${rows}</div>`;
  }

  /** Kamery (část „camera“) nad režimy. */
  protected sectionDefaults(): CardSection[] {
    return ["camera", ...super.sectionDefaults()];
  }

  /** Bod 10: náhledy kamer (sdílená mřížka kamer, malé); ťuknutí = okno s živým obrazem, podržení = podrobnosti. */
  private renderCameras(): TemplateResult | typeof nothing {
    const c = this.ac;
    const cams = cameraItems(c.cameras);
    if (!cams.length || c.elements?.cameras === false || c.layout === "compact" || c.layout === "minimal") return nothing;
    define(CAMERA_VIEW, ViCameraView);
    return renderCameraGrid({
      hass: this.hass,
      items: cams,
      layout: cams.length <= 3 ? (cams.length as 2 | 3) : 3,
      label: this.t("alarm.cameras"),
      small: true,
      texts: { live: this.t("camera.live"), off: this.t("camera.off"), failed: this.t("camera.no_image"), at: (time: string) => this.t("camera.at", { time }) },
      name: (x) => this.camName(x),
      onTap: (x) => this.openCamera(x),
      onHold: (x) =>
        this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: x.entity }, bubbles: true, composed: true })),
    });
  }

  private camName(x: CameraItem): string {
    return x.name || String(this.stateOf(x.entity)?.attributes?.friendly_name ?? x.entity);
  }

  private openCamera(x: CameraItem): void {
    if (this.hasAttribute("data-in-editor")) return;
    openPopup({ id: `vi-camera-${x.entity}`, title: this.camName(x), icon: "mdi:cctv", hass: this.hass, width: "min(960px, 96vw)", cards: [alarmCameraCard(x.entity)] });
  }

  protected extraPart(p: CardSection): unknown {
    if (p === "camera") return this.renderCameras();
    if (p === "covers") return this.renderSensors();
    return super.extraPart(p);
  }

  /** Okno s klávesnicí patří ke každé podobě karty. */
  protected renderCard(): TemplateResult {
    return html`${super.renderCard()}${this.alarm.render()}`;
  }

  /**
   * Poplach otevře okno (návrh 38, bod 3; alarm_popup): Vi Popup s kartou Zabezpečení jen s Odjistit,
   * klávesnicí na kartě a čidly, která poplach spustila (vlastní čidla + open_sensors, když je ústředna hlásí).
   * Stejné id = jedno okno, i když je karta na stránce víckrát; zavřené okno se znovu neotevře, dokud poplach
   * neskončí. Po odjištění se zavře samo. V editoru ne.
   */
  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    const c = this.ac;
    if (!c.entity || !changed.has("hass")) return;
    const st = this.stateOf(c.entity);
    const id = `vi-alarm-${c.entity}`;
    const on = st?.state === "triggered";
    if (!on) {
      alarmPopupSeen.delete(id);
      if (isPopupOpen(id)) closePopup(id);
      return;
    }
    if (!c.alarm_popup || this.hasAttribute("data-in-editor") || alarmPopupSeen.has(id)) return;
    alarmPopupSeen.add(id);
    const extra = st?.attributes?.open_sensors;
    const fromPanel = extra && typeof extra === "object" ? Object.keys(extra as Record<string, unknown>) : [];
    const sensors = [...this.sensors(), ...fromPanel.filter((e) => !this.sensors().some((s) => s.entity === e)).map((entity) => ({ entity }))];
    // Bod 10: v okně poplachu i živý obraz – kamery u čidel, která poplach spustila, mají přednost (nejvýš 2).
    const cams = cameraItems(c.cameras);
    const hit = cams.filter((x) => x.sensor && (fromPanel.includes(x.sensor) || ["on", "open", "detected"].includes(String(this.stateOf(x.sensor)?.state))));
    const shown = (hit.length ? hit : cams).slice(0, 2);
    openPopup({
      id,
      title: this.t("alarm.popup_title"),
      icon: "vi:alarm-siren",
      hass: this.hass,
      closeOutside: false,
      cards: [
        {
          type: `custom:${ALARM_CARD_TYPE}`,
          entity: c.entity,
          name: c.name,
          modes: ["disarm"],
          keypad: "card",
          sensors,
          warn_open: false,
          // Kdo nesmí ovládat kartu, neodjistí poplach ani v okně (okno zavřít může).
          ...(c.allowed_users ? { allowed_users: c.allowed_users } : {}),
          ...(c.alarm_rules?.disarm ? { alarm_rules: { disarm: c.alarm_rules.disarm } } : {}),
        },
        ...shown.map((x) => ({ ...alarmCameraCard(x.entity), texts: { name: true, subtitle: false } })),
      ],
    });
  }

  getCardSize(): number {
    const c = this.ac;
    return c.layout === "compact" || c.layout === "minimal" ? 1 : 2 + (this.sensorsShown() ? 1 : 0);
  }

  static styles = [
    ...ViCoverCard.styles,
    lockStyles,
    cameraGridStyles,
    css`
      /* Otevřené čidlo: stav oranžově (barva upozornění). */
      .al-open .cv-mstate {
        color: ${stateText("status-warn")};
        font-weight: ${tv("font-weight-label")};
      }
      .al-none {
        padding: ${tv("space-gap-small")} 0;
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
      }
      /* Klávesnice na kartě (keypad: card): nad řadou režimů, na široké kartě nejvýš 360 px uprostřed. */
      .al-kp {
        width: 100%;
        max-width: 360px;
        /* Odstup od stavu nad polem pro číslice (koment 568). */
        margin: ${tv("space-section")} auto 0;
      }
    `,
  ];
}
