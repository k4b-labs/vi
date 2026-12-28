// Karta Zámek, brána a garáž (vi-lock-card, 2. 12. 2026, průzkum docs/vyzkum/zamek.md). Postavená na kartě
// Rolety (dědí, nic se nekopíruje): u entity cover (garáž, brána, dveře) se chová jako Rolety, jen výchozí
// předvolby sedí na vrata (Pro pěší / Větrání). U entity lock: řada Zamknout / Odemknout / Otevřít (Otevřít
// jen u zámků se západkou, jde i ze zamčeného stavu), ikona a stav zámku (zaseknuto = štítek poruchy),
// čidlo dveří (stav „dveře otevřené“ a štítek), zadání kódu u zámků s code_format (sdílené okno s poli,
// kód se nikam neukládá) a seznam dalších zámků s tlačítkem Zamknout vše.
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViCoverCard, coverFeatures, type CoverCardConfig, type CoverCmd } from "./vi-cover-card";
import type { CardPart, CardSection } from "./vi-mode-card";
import { openPopup } from "../parts/popup";
import { snapshotUrl } from "../parts/camera-view";
import type { HassEntity, HomeAssistant } from "../core/types";
import { entityStatus, type EntityStatus } from "../core/card-base";
import type { ActionItem } from "../core/entity-actions";
import type { StatusChip } from "../parts/status-chips";
import { pickRule, ruleStyle, type AnimRule } from "../core/anim-rules";
import { renderModes } from "../parts/modes";
import { press } from "../parts/press";
import { tv } from "../tokens/tokens";
import { sensitiveConfirm } from "../parts/confirm";
export { lockBy, lockMethod } from "../parts/lock-control";
import { LOCK_BUTTONS, LockRunner, lockButtonText, lockByText, lockStyles, lockActive, lockCanOpen, lockCmdIcon, lockIcon, type LockCmd } from "../parts/lock-control";

export const LOCK_CARD_TYPE = "vi-lock-card";
export const LOCK_CARD_EDITOR = "vi-lock-card-editor";
export const LOCK_DOMAINS = ["lock", "cover"];

// Ovládání zámku je sdílený díl (návrh 35, bod 4): parts/lock-control.ts.
export { LOCK_FEATURE_OPEN, lockActive, lockCanOpen, lockIcon, type LockCmd } from "../parts/lock-control";

export interface LockMember {
  entity: string;
  name?: string;
}

export interface LockCardConfig extends CoverCardConfig {
  /** Čidlo dveří (binary_sensor, zapnuto = otevřeno): stav a štítek „Dveře otevřené“. */
  door_entity?: string;
  /** Vrata: stav z jiné entity (otevřeno, zavřeno, otevírá se, zavírá se; cokoli jiného = nedostupné; koment O306). */
  state_entity?: string;
  /** Vrata na jedno tlačítko (relé): Otevřít jde jen u zavřených, Zavřít jen u otevřených, během jízdy nic. */
  single_button?: boolean;
  /** Kdy karta svítí: on = otevřeno / odemčeno (výchozí), off = zavřeno / zamčeno (koment O360). Mění jen záři. */
  glow_when?: "on" | "off";
  /** Další zámky: řádky se stavem a tlačítky; hlavní tlačítka pak ovládají všechny zámky (Zamknout / Odemknout vše). */
  locks?: (string | LockMember)[];
  /** Animace tlačítek Zamknout / Odemknout / Otevřít podle stavu. */
  lock_rules?: Partial<Record<LockCmd, AnimRule[]>>;
  elements?: CoverCardConfig["elements"] & { open_button?: boolean; locks?: boolean };
  /** Návrh 39, bod 11: kamera u dveří (zvonek) – náhled místo ikony, ťuknutí = živý obraz s odemknutím. */
  camera_entity?: string;
  /** Kdo a čím odemkl: entita, která to hlásí (sensor, event); jinak atributy zámku (changed_by, method…). */
  by_entity?: string;
  texts?: CoverCardConfig["texts"] & { by?: boolean };
}

/** Zámky seznamu (bez prázdných a bez opakování; hlavní zámek se vynechá). */
export function lockMembers(c: Pick<LockCardConfig, "locks" | "entity"> | undefined): LockMember[] {
  const out: LockMember[] = [];
  for (const x of Array.isArray(c?.locks) ? c!.locks : []) {
    const m = typeof x === "string" ? { entity: x } : x && typeof x === "object" && typeof x.entity === "string" ? x : undefined;
    if (!m || !m.entity || m.entity === c?.entity || out.some((o) => o.entity === m.entity)) continue;
    out.push(m);
  }
  return out;
}

/** Stav vrat z jiné entity na stav vrat HA; neznámý = nedostupné. */
export function gateState(raw: unknown): "open" | "closed" | "opening" | "closing" | "unavailable" {
  const s = String(raw ?? "").toLowerCase();
  if (s === "on" || s === "open") return "open";
  if (s === "off" || s === "closed") return "closed";
  return s === "opening" || s === "closing" ? s : "unavailable";
}

/** Výchozí předvolby vrat s polohou (skutečná poloha HA: 100 = otevřeno). */
export function gatePresets(deviceClass: string | undefined): { key: string; value: number }[] {
  return [
    { key: "open", value: 100 },
    deviceClass === "gate" ? { key: "walk", value: 20 } : { key: "vent", value: 10 },
    { key: "closed", value: 0 },
  ];
}

export class ViLockCard extends ViCoverCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(LOCK_CARD_EDITOR);
  }

  /** Nová karta: první zámek (jinak garáž nebo brána) a předvyplněné potvrzení (odemknutí; u vrat obojí). */
  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const st = hass?.states ?? {};
    const ids = Object.keys(st);
    const lock = ids.find((id) => id.startsWith("lock."));
    // Zaseknutý zámek: tlačítko Zamknout dvakrát červeně blikne (koment 424).
    if (lock) return { entity: lock, confirm: { turn_on: true }, lock_rules: { lock: [{ value: "jammed", animation: "double", color: "var(--vi-status-crit, #ff6b6b)" }] } };
    const gate = ids.find((id) => id.startsWith("cover.") && ["garage", "gate", "door"].includes(String(st[id]?.attributes?.device_class)));
    return { entity: gate ?? "", confirm: { turn_on: true, turn_off: true } };
  }

  /** Bez hlavní entity se seznamem zámků: první zámek je hlavní, název karty „Zámky“. */
  private listOnly = false;

  setConfig(config: LockCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as LockCardConfig;
    const first = !c.entity ? lockMembers({ locks: c.locks })[0] : undefined;
    this.listOnly = !!first;
    // Jedno relé: příkaz seznamu by šel i vratům v opačném stavu, seznam se proto nepoužije.
    if (c.single_button === true && !first && c.entity?.startsWith("cover.")) return super.setConfig({ ...c, covers: undefined } as LockCardConfig);
    super.setConfig((first ? { ...c, entity: first.entity, name: c.name ?? (first.name || undefined) } : c) as LockCardConfig);
  }

  private get lc(): LockCardConfig {
    return (this.config ?? {}) as LockCardConfig;
  }

  /** Je hlavní entita zámek (jinak vrata / brána = chování karty Rolety)? */
  protected isLock(): boolean {
    return (this.lc.entity ?? "").startsWith("lock.");
  }

  /** Vrata se stavem z jiné entity: všude na kartě platí její stav (text, ikona, tlačítka). */
  protected stateOf(id: string | undefined): HassEntity | undefined {
    const st = super.stateOf(id);
    const c = this.lc;
    if (!st || id !== c.entity || !c.state_entity || this.isLock()) return st;
    const src = super.stateOf(c.state_entity);
    return { ...st, state: st.state === "unavailable" ? st.state : gateState(src?.state), last_changed: src?.last_changed ?? st.last_changed };
  }

  protected statusOf(id: string | undefined): EntityStatus {
    const st = id && id === this.lc.entity ? this.stateOf(id) : undefined;
    return st ? entityStatus({ states: { [id!]: st } } as unknown as HomeAssistant, id) : super.statusOf(id);
  }

  /** Obrácená záře (koment O360): svítí jen jistě zavřeno / zamčeno; za jízdy, při poruše a výpadku ne. */
  private closedGlow(): boolean | undefined {
    const c = this.lc;
    if (c.glow_when !== "off") return undefined;
    const ids = this.isLock() ? (this.locksShown() ? this.allLocks() : [c.entity]) : c.entity ? [c.entity] : this.members().map((m) => m.entity);
    return ids.length > 0 && ids.every((id) => this.stateOf(id)?.state === (this.isLock() ? "locked" : "closed"));
  }

  protected auraOn(): boolean {
    return this.closedGlow() ?? super.auraOn();
  }

  /** Atribut data-glow řídí jen záři; stav, ikona a ovládání zůstávají podle skutečnosti. */
  protected willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const g = this.config ? this.closedGlow() : undefined;
    if (g === undefined) this.removeAttribute("data-glow");
    else this.setAttribute("data-glow", g ? "on" : "off");
  }

  private oneButton(): boolean {
    return this.lc.single_button === true && !this.isLock();
  }

  /** Jedno relé: povolený je jen směr, který ze současného stavu dává smysl. */
  protected moveBlocked(cmd: CoverCmd): boolean {
    if (!this.oneButton()) return false;
    const s = this.stateOf(this.lc.entity)?.state;
    return !((cmd === "open" && s === "closed") || (cmd === "close" && s === "open"));
  }

  /** Jedno relé: zvýrazněný je současný stav, jako u zámku. */
  protected activeCmd(): CoverCmd | undefined {
    if (!this.oneButton()) return super.activeCmd();
    const s = this.stateOf(this.lc.entity)?.state;
    return s === "closed" || s === "closing" ? "close" : s === "open" || s === "opening" ? "open" : undefined;
  }

  /** Potvrzení, kód a služba zámku (sdílený díl parts/lock-control.ts). */
  private locker = new LockRunner(this, { t: (k, v) => this.t(k, v), hass: () => this.hass, call: (d, s, x) => this.callService(d, s, x), confirm: this.confirm });

  private lockList(): LockMember[] {
    return this.isLock() ? lockMembers(this.lc) : [];
  }

  /** Seznam zámků je vidět: v normální podobě, když nějaké zámky jsou. */
  private locksShown(): boolean {
    const c = this.lc;
    return c.layout !== "compact" && c.layout !== "minimal" && c.elements?.locks !== false && this.lockList().length > 0;
  }

  protected watchedEntities() {
    const c = this.lc;
    const rules = Object.values(c.lock_rules ?? {}).flatMap((r) => (Array.isArray(r) ? r.map((x) => x?.entity) : []));
    return [...super.watchedEntities(), c.door_entity, ...this.lockList().map((m) => m.entity), ...rules, c.camera_entity, c.by_entity, c.state_entity];
  }

  /** Zámek nemá polohu ani lamely: žádný posuvník, žádné předvolby. */
  protected feats() {
    // Jedno relé neumí polohu ani zastavit: jen Otevřít a Zavřít.
    if (this.oneButton()) return { position: false, tilt: false, stop: false, open: true, close: true };
    if (!this.isLock()) return super.feats();
    return { position: false, tilt: false, stop: false, open: false, close: false };
  }

  protected defaultPresets(): ActionItem[] {
    if (this.isLock()) return [];
    const st = this.stateOf(this.lc.entity);
    const f = coverFeatures(st?.attributes as Record<string, unknown> | undefined);
    if (!f.position || this.oneButton()) return [];
    const inv = this.lc.invert === true;
    return gatePresets(st?.attributes?.device_class as string | undefined).map(
      (p) => ({ type: "slider", name: this.t(p.key === "walk" || p.key === "vent" ? `lock.preset_${p.key}` : `cover.preset_${p.key}`), value: inv ? 100 - p.value : p.value }) as ActionItem,
    );
  }

  private doorOpen(): boolean {
    const d = this.lc.door_entity;
    return !!d && ["on", "open"].includes(String(this.stateOf(d)?.state));
  }

  /** Zaseknuto (porucha) a otevřené dveře: štítky bez nastavování, před nastavenými. */
  /** Štítky baterie a problémů zařízení (návrh 40, bod 8). */
  protected deviceChipsOn(): boolean {
    return true;
  }

  /** Podoba Velký obrázek (návrh 40, bod 11). */
  protected pictureOn(): boolean {
    return true;
  }

  protected extraChips(): StatusChip[] {
    const out = [...super.extraChips()];
    const c = this.lc;
    if (this.isLock() && this.stateOf(c.entity)?.state === "jammed")
      out.push({ kind: "fault", entity: c.entity, state: "jammed", name: this.t("lock.jammed"), icon: "mdi:lock-alert", show: "active", text_attr: "-" });
    // text_attr "-": štítek poruchy bez přípony „: jammed“ (text už říká, co se děje).
    if (c.door_entity && this.doorOpen()) {
      const locked = this.isLock() && this.stateOf(c.entity)?.state === "locked";
      out.push({
        kind: "custom",
        entity: c.door_entity,
        name: this.t(locked ? "lock.door_open_locked" : "lock.door_open"),
        icon: "mdi:door-open",
        color: "var(--vi-status-warn, #ffb43a)",
        show: "always",
      });
    }
    return out;
  }

  private lockWord(id: string | undefined): string {
    return this.locker.word(id);
  }

  /** Stav: Zamčeno / Odemčeno / Zaseknuto…, se seznamem „Zamčeno 3 ze 4“; s čidlem „· dveře otevřené“. */
  protected stateText(s: EntityStatus): string {
    if (!this.isLock()) {
      if (s === "unavailable" && this.lc.state_entity && super.stateOf(this.lc.entity)?.state !== "unavailable") return this.t("lock.sensor_offline");
      const base = super.stateText(s);
      return this.lc.door_entity && this.doorOpen() && s !== "unavailable" && s !== "missing" ? `${base} · ${this.t("lock.door_open_short")}` : base;
    }
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const c = this.lc;
    const all = this.locksShown() ? [c.entity, ...this.lockList().map((m) => m.entity)] : [];
    const lockedN = all.filter((id) => this.stateOf(id)?.state === "locked").length;
    const word = all.length ? this.t("lock.members_locked", { locked: String(lockedN), all: String(all.length) }) : this.lockWord(c.entity);
    const text = [word, c.door_entity ? this.t(this.doorOpen() ? "lock.door_open_short" : "lock.door_closed_short") : "", this.byText()].filter(Boolean).join(" · ");
    return c.state_text ? c.state_text.replace(/\{state\}/g, text) : text;
  }

  /** Kdo a čím (bod 11): „Eva, otisk prstu“ – jen když to zámek nebo entita hlášení hlásí. */
  private byText(): string {
    const c = this.lc;
    if (c.texts?.by === false) return "";
    return lockByText((k) => this.t(k), this.stateOf(c.entity), c.by_entity ? this.stateOf(c.by_entity) : undefined);
  }

  /** Kamera u dveří: náhled snímku místo ikony (vlastní obrázek má přednost). */
  protected headerImage(): string | undefined {
    const c = this.lc;
    if (c.image || !c.camera_entity) return super.headerImage();
    const st = this.stateOf(c.camera_entity);
    return st && st.state !== "unavailable" && st.state !== "unknown" ? snapshotUrl(st) || undefined : undefined;
  }

  /** Ťuknutí na náhled kamery: okno s živým obrazem a zámkem (odemknout přímo v okně). */
  protected gestures(part: CardPart, entity: string | undefined, name: string, fallback?: () => void): { tap?: () => void; hold?: () => void } {
    const c = this.lc;
    if (part === "icon" && c.camera_entity && !c.actions?.icon?.tap_action) {
      const g = super.gestures(part, entity, name, fallback);
      return { tap: () => this.openDoorCamera(), hold: g.hold };
    }
    return super.gestures(part, entity, name, fallback);
  }

  openDoorCamera(): void {
    const c = this.lc;
    if (!c.camera_entity || this.hasAttribute("data-in-editor")) return;
    openPopup({
      id: `vi-lock-camera-${c.camera_entity}`,
      title: this.cardTitle(),
      icon: "mdi:doorbell-video",
      hass: this.hass,
      width: "min(960px, 96vw)",
      cards: [
        { type: "custom:vi-camera-card", entity: c.camera_entity, camera_view: "live", in_popup: true, aspect_ratio: "auto", texts: { name: false, subtitle: false } },
        { type: "custom:vi-lock-card", entity: c.entity, ...(c.name ? { name: c.name } : {}), ...(c.door_entity ? { door_entity: c.door_entity } : {}), ...(c.by_entity ? { by_entity: c.by_entity } : {}), ...(c.confirm ? { confirm: c.confirm } : {}), ...(c.lock ? { lock: c.lock } : {}), ...(c.min_position !== undefined ? { min_position: c.min_position } : {}), ...(c.max_position !== undefined ? { max_position: c.max_position } : {}), ...(c.limit_buttons !== undefined ? { limit_buttons: c.limit_buttons } : {}), ...(c.invert !== undefined ? { invert: c.invert } : {}), ...(c.state_entity ? { state_entity: c.state_entity } : {}), ...(c.single_button ? { single_button: true } : {}), ...(c.glow_when ? { glow_when: c.glow_when } : {}), ...(c.confirm_hours ? { confirm_hours: c.confirm_hours } : {}), ...(c.elements ? { elements: c.elements } : {}), ...((c as { style?: unknown }).style ? { style: (c as { style?: unknown }).style } : {}), layout: "compact" },
      ],
    });
  }

  protected cardTitle(): string {
    if (this.listOnly && !this.lc.name) return this.t("lock.list_title");
    return super.cardTitle();
  }

  /** Ikona zámku podle stavu (se seznamem: odemčený kterýkoli = odemčeno). */
  protected headerIcon(icon: string): string {
    const c = this.lc;
    if (!this.isLock()) {
      const s = c.state_entity && !c.icon ? this.stateOf(c.entity)?.state : undefined;
      return s === "opening" ? "mdi:arrow-up-box" : s === "closing" ? "mdi:arrow-down-box" : s === "unavailable" ? "mdi:garage-alert" : super.headerIcon(icon);
    }
    const st = this.stateOf(c.entity);
    if (c.icon || typeof st?.attributes?.icon === "string") return icon;
    const anyOpen = this.locksShown() && this.lockList().some((m) => this.stateOf(m.entity)?.state !== "locked");
    return lockIcon(anyOpen && st?.state === "locked" ? "unlocked" : st?.state);
  }

  /** Ťuknutí na ikonu minimalistické podoby: zamknout / odemknout. */
  protected async togglePower(): Promise<void> {
    if (!this.isLock()) return super.togglePower();
    return this.lockCmd(this.lc.entity, this.stateOf(this.lc.entity)?.state === "locked" ? "unlock" : "lock");
  }

  /** Zamknout / odemknout / otevřít jeden zámek. */
  private lockCmd(entity: string | undefined, cmd: LockCmd, nameOf?: string): Promise<void> {
    return this.runLock(entity ? [entity] : [], cmd, nameOf ?? this.cardTitle());
  }

  /** Všechny zámky karty (hlavní + seznam). */
  private allLocks(): string[] {
    return [this.lc.entity, ...this.lockList().map((m) => m.entity)].filter((id): id is string => !!id);
  }

  /** Zamknout / Odemknout vše: jen zámky, které v tom stavu ještě nejsou (jedno potvrzení, kód u každého, kdo ho chce). */
  private lockMany(cmd: LockCmd): Promise<void> {
    const want = cmd === "lock" ? "locked" : "unlocked";
    const ids = this.allLocks().filter((id) => !["unavailable", "unknown", want].includes(String(this.stateOf(id)?.state ?? "unavailable")));
    return this.runLock(ids, cmd, this.t("lock.all_name", { n: String(ids.length) }));
  }

  /** Potvrzení, kód a služba; klepnuté tlačítko zůstane zvýrazněné, dokud je otevřené okno (koment 421). */
  private runLock(ids: string[], cmd: LockCmd, name: string): Promise<void> {
    return this.locker.run(ids, cmd, name, sensitiveConfirm(this.lc.confirm, this.tokenValue("confirm-sensitive") === "always"), this.renderRoot.querySelector<HTMLElement>(".mode[data-flash]"));
  }

  protected async press(cmd: CoverCmd): Promise<void> {
    if (!this.isLock()) return super.press(cmd);
    return this.lockCmd(this.lc.entity, cmd === "close" ? "lock" : "unlock");
  }

  private cmdIconL(cmd: LockCmd): string {
    return lockCmdIcon(cmd);
  }

  /** Řada Zamknout / Odemknout / Otevřít; minimalistická dlaždice jen jedno tlačítko podle stavu. */
  protected buttons(show: "both" | "icon" | "text", small = false): TemplateResult | typeof nothing {
    if (!this.isLock()) return super.buttons(show, small);
    const c = this.lc;
    const st = this.stateOf(c.entity);
    const off = !st || st.state === "unavailable" || st.state === "unknown";
    // Se seznamem ovládají hlavní tlačítka všechny zámky (koment 425): Zamknout vše / Odemknout vše, bez Otevřít.
    const many = this.locksShown();
    const canOpen = !many && lockCanOpen(st?.attributes as Record<string, unknown> | undefined) && c.elements?.open_button !== false;
    let cmds: LockCmd[] = [...LOCK_BUTTONS, ...(canOpen ? (["open"] as LockCmd[]) : [])];
    if (small && c.layout === "minimal") cmds = [st?.state === "locked" ? "unlock" : "lock"];
    const states = many ? this.allLocks().map((id) => this.stateOf(id)?.state) : [st?.state];
    const active = states.every((x) => x === "locked") ? "lock" : states.every((x) => x === "unlocked") ? "unlock" : many ? undefined : lockActive(st?.state);
    const items = cmds.map((k) => {
      const r = ruleStyle(pickRule(c.lock_rules?.[k], this.hass, c.entity));
      // Vi zámek: Zamknout = vždy zavřený třmen, Odemknout = vždy zvednutý (jinak by ikonu určil výběr).
      return { id: k, label: many && k !== "open" && k !== active ? this.t(`lock.${k}_all`) : lockButtonText((x) => this.t(x), k, show === "icon" ? undefined : many ? (active === "lock" ? "locked" : active === "unlock" ? "unlocked" : undefined) : st?.state), icon: this.cmdIconL(k), show, cls: r.cls, style: r.style, iconOn: k === "lock" ? false : k === "unlock" ? true : undefined };
    });
    const busy = states.some((x) => ["locking", "unlocking", "opening"].includes(String(x)));
    return html`<div class="cbar ${small ? "small" : ""} ${busy ? "lk-busy" : ""} ${items.length > 2 && show === "both" ? "lk3" : ""}">${renderModes({
      items,
      active: small && c.layout === "minimal" ? undefined : active,
      label: this.t("lock.buttons"),
      width: small ? "inline" : c.buttons?.width,
      animate: c.buttons?.animate,
      lang: this.hass?.locale?.language ?? this.hass?.language,
      disabled: off,
      flash: true,
      onSelect: (id) => void (many ? this.lockMany(id as LockCmd) : this.lockCmd(c.entity, id as LockCmd)),
    })}</div>`;
  }

  /**
   * Seznam zámků: hlavní zámek první, pak ostatní; řádek s názvem a stavem (podrobnosti) a tlačítky Zamknout /
   * Odemknout s animací podle stavu toho zámku (koment 424).
   */
  private renderLocks(): TemplateResult | typeof nothing {
    if (!this.locksShown()) return nothing;
    const c = this.lc;
    const members: LockMember[] = [{ entity: c.entity ?? "" }, ...this.lockList()];
    const rows = members.map((m) => {
      const st = this.stateOf(m.entity);
      const name = m.name || (typeof st?.attributes?.friendly_name === "string" ? st.attributes.friendly_name : m.entity);
      const off = !st || st.state === "unavailable" || st.state === "unknown";
      const np = press(() => this.moreInfoOf(m.entity));
      const items = LOCK_BUTTONS.map((k) => {
        const r = ruleStyle(pickRule(c.lock_rules?.[k], this.hass, m.entity));
        return { id: k, label: `${this.t(`lock.${k}`)} – ${name}`, icon: this.cmdIconL(k), show: "icon" as const, iconOn: k === "unlock", cls: r.cls, style: r.style };
      });
      return html`<div class="cv-member ${st?.state === "locked" || off ? "" : "on"} ${st?.state === "jammed" ? "lk-jam" : ""}" role="listitem">
        <div class="cv-mrow">
          <span class="cv-mname" role="button" tabindex="0" @pointerdown=${np.down} @pointermove=${np.move} @pointerup=${np.up} @pointercancel=${np.up} @click=${np.click} @keydown=${np.keydown}
            ><span class="cv-mtitle">${name}</span><span class="cv-mstate">${this.lockWord(m.entity)}</span></span
          >
          <div class="cbar small">
            ${renderModes({ items, active: lockActive(st?.state), label: name, width: "inline", animate: c.buttons?.animate, disabled: off, flash: true, onSelect: (id) => void this.lockCmd(m.entity, id as LockCmd, name) })}
          </div>
        </div>
      </div>`;
    });
    return html`<div class="cv-members" role="list">${rows}</div>`;
  }

  protected extraPart(p: CardSection): unknown {
    if (p === "covers" && this.isLock()) return this.renderLocks();
    return super.extraPart(p);
  }

  /** Okno pro kód patří ke každé podobě karty. */
  protected renderCard(): TemplateResult {
    return html`${super.renderCard()}${this.locker.render()}`;
  }

  getCardSize(): number {
    const c = this.lc;
    return c.layout === "compact" || c.layout === "minimal" ? 1 : this.isLock() ? 2 + Math.ceil(this.lockList().length / 2) : super.getCardSize();
  }

  static styles = [
    ...ViCoverCard.styles,
    lockStyles,
    css`
      /* Obrácená záře (glow_when: off, koment O360): v rohu karty i za ikonou. */
      :host([data-glow="on"]) .card::before {
        opacity: var(--vi-glow-level, 1);
      }
      :host([data-glow="off"]) .card.on::before {
        opacity: 0;
      }
      :host([data-glow="on"]) .card .tile .glow {
        opacity: calc(${tv("glow-opacity")} * var(--vi-glow-level, 1));
        transform: scale(1);
      }
      :host([data-glow="off"]) .card .tile .glow {
        opacity: 0;
        transform: scale(0.6);
      }
      /* Pulz během zamykání je ve sdíleném lockStyles. */
      /* Tři tlačítka na střední šířce: těsnější, aby se tučné „Odemknout“ nedělilo. */
      @container (max-width: 420px) {
        .lk3 .mode {
          gap: 4px;
          padding-left: 4px;
          padding-right: 4px;
        }
      }
      /* Úzká karta se třemi tlačítky: jen ikony (nápisy zůstanou pro čtečku), slova se nedělí. */
      @container (max-width: 330px) {
        .lk3 .mode span {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }
      }
    `,
  ];
}
