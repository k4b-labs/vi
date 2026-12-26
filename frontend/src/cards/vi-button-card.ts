// Karta One button (vi-button-card): malá karta jen s ikonou nebo se stavem (22. 11. 2026,
// průzkum docs/vyzkum/tlacitko.md). Dlaždice ikony je stejná jako v záhlaví karet Vi (renderTile),
// ťuknutí = zapnout / vypnout, podržení = podrobnosti; obojí jde nastavit. Animace podle stavu
// (switch_rules) rozsvítí kartu, záře kolem karty (aura) jako u ostatních karet.
import { changedAt } from "../core/last-change";
import { coverIcon } from "../core/cover-icon";
import { css, html, nothing, type TemplateResult } from "lit";
import { ViModeCard, type ModeCardConfig } from "./vi-mode-card";
import { renderTile } from "../parts/header";
import { press } from "../parts/press";
import { confirmText, renderConfirm } from "../parts/confirm";
import { RunFeedback, runIcon, scriptRunning } from "../parts/run-feedback";
import { stateText } from "../core/entity-actions";
import { relTime, valueOf } from "../core/value-items";
import { pickRule, ruleStyle } from "../core/anim-rules";
import type { HassEntity, HomeAssistant } from "../core/types";
import { tv } from "../tokens/tokens";
import { withWidth, type EntityStatus } from "../core/card-base";
import type { TextSpec } from "../core/text-styles";
import { LockRunner, lockIcon, lockStyles } from "../parts/lock-control";
import { AlarmRunner, alarmIcon, type AlarmMode } from "../parts/alarm-control";

export const BUTTON_CARD_TYPE = "vi-button-card";
export const BUTTON_CARD_EDITOR = "vi-button-card-editor";

export interface ButtonCardConfig extends ModeCardConfig {
  /** Starší zápis (dál se čte): icon (ikona), state (stav), both (ikona a stav). Nově texts.icon / texts.state. */
  show?: "icon" | "state" | "both";
  /** Starší zápis názvu pod ikonou (dál se čte). Nově texts.name. */
  show_name?: boolean;
  /** Odezva spuštění (návrh 26): u scény, skriptu, tlačítka a automatizace ✓ po spuštění, běžící skript pulzuje
   *  a ťuknutí ho zastaví. Výchozí vypnuto. */
  run_feedback?: boolean;
  /** Kdy se změnil stav („před 2 h“) pod stavem (návrh 30, bod 9). */
  texts?: ModeCardConfig["texts"] & { changed?: boolean };
  /** Ústředna alarmu: který režim ťuknutí zajistí (výchozí Pryč); zajištěnou odjistí (návrh 38, bod 7). */
  alarm_mode?: AlarmMode;
  /** Kdo smí tlačítko ovládat (id uživatelů HA); bez seznamu všichni (koment O141). */
  allowed_users?: string[];
}

/** Entity, které se spouští (odezva spuštění). */
const RUN_LIKE = ["scene", "script", "button", "input_button", "automation"];

/** Zvolená šířka od poloviny výš: tlačítko přes celou šířku, ikona vlevo a texty vedle ní (koment O126). */
export const buttonWide = (c: ButtonCardConfig): boolean => ["half", "two_thirds", "full"].includes(String(c.width));

/** Co tlačítko ukazuje: texts (Obsah), jinak starší show / show_name. Vždy aspoň ikona nebo stav. */
export function buttonShows(c: ButtonCardConfig): { icon: boolean; state: boolean; name: boolean } {
  const show = c.show ?? "icon";
  let icon = c.texts?.icon ?? show !== "state";
  const state = c.texts?.state ?? show !== "icon";
  if (!icon && !state) icon = true;
  return { icon, state, name: c.texts?.name ?? c.show_name ?? buttonWide(c) };
}

/** Texty tlačítka pro Vzhled → Písmo. */
export const BUTTON_TEXT_SPECS: TextSpec[] = [
  { id: "name", label: "editor.text_name", selector: ".bname", sizeToken: "font-size-small", weightToken: "font-weight-label" },
  { id: "state", label: "editor.text_state", selector: ".bstate, .bvalue", sizeToken: "font-size-small", weightToken: "font-weight-number" },
];

export class ViButtonCard extends ViModeCard {
  private runFb = new RunFeedback(this);
  /** Zámek jako entita tlačítka (návrh 35, bod 4): potvrzení, kód a služba ze sdíleného dílu karty Zámek. */
  private locker = new LockRunner(this, { t: (k, v) => this.t(k, v), hass: () => this.hass, call: (d, s, x) => this.callService(d, s, x), confirm: this.confirm });

  /** Ústředna jako entita tlačítka (návrh 38, bod 7): otázka, kód a služba ze sdíleného dílu karty Zabezpečení. */
  private alarm = new AlarmRunner(this, { t: (k, v) => this.t(k, v), hass: () => this.hass, call: (d, s, x) => this.callService(d, s, x), confirm: this.confirm });

  private isLock(): boolean {
    return !!this.config?.entity?.startsWith("lock.");
  }

  private isAlarm(): boolean {
    return !!this.config?.entity?.startsWith("alarm_control_panel.");
  }

  /** Odezva spuštění zapnutá a entita se spouští. */
  private runMode(): boolean {
    const c = this.config as ButtonCardConfig | undefined;
    return c?.run_feedback === true && !!c.entity && RUN_LIKE.includes(c.entity.split(".")[0]);
  }

  /** S odezvou spuštění běžící skript kartu nerozsvítí (komentáře 340, 346): běh ukazuje pulzující ikona ⏹. */
  protected mainStatus(): EntityStatus {
    const s = super.mainStatus();
    // Nezajištěná ústředna = vypnuto (nesvítí).
    if (s === "on" && this.isAlarm() && this.stateOf(this.config?.entity)?.state === "disarmed") return "off";
    return s === "on" && this.runMode() && this.config!.entity!.startsWith("script.") ? "off" : s;
  }

  /** S odezvou spuštění: spustí (běžící skript zastaví) a ukáže ✓ / ⚠; jinak jako dřív. */
  protected async togglePower(): Promise<void> {
    // Zámek: zamčený odemknout, jinak zamknout; s kódem a potvrzením (odemknutí = turn_on).
    if (this.isLock()) return this.locker.toggle(this.config!.entity!, this.cardTitle(), this.config?.confirm);
    // Ústředna: nezajištěná zajistit (alarm_mode, Pryč), jinak odjistit; otázka a kód jako na kartě Zabezpečení.
    if (this.isAlarm()) {
      void (await this.alarm.toggle(this.config!.entity!, { name: this.cardTitle(), confirm: this.config?.confirm, want: (this.config as ButtonCardConfig).alarm_mode }));
      return;
    }
    if (!this.runMode()) return super.togglePower();
    const id = this.config!.entity!;
    const d = id.split(".")[0];
    const running = scriptRunning(this.hass, id);
    const text = confirmText(this.config?.confirm, running ? "turn_off" : "turn_on", { turn_on: this.t("confirm.turn_on"), turn_off: this.t("confirm.turn_off") }, { name: this.cardTitle(), state: "" });
    if ((text || this.inConfirmHours(!running)) && !(await this.confirmGate(text, !running, { name: this.cardTitle() }))) return;
    let ok: boolean;
    if (running) ok = await this.callService("script", "turn_off", { entity_id: id });
    else if (d === "button" || d === "input_button") ok = await this.callService(d, "press", { entity_id: id });
    else if (d === "automation") ok = await this.callService("automation", "trigger", { entity_id: id });
    else ok = await this.callService(d, "turn_on", { entity_id: id });
    this.runFb.set("b", ok ? "ok" : "err", 2400);
  }
  static getConfigElement(): HTMLElement {
    return document.createElement(BUTTON_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    return { entity: ids.find((id) => /^(light|switch|input_boolean|fan)\./.test(id)) ?? "" };
  }

  protected textSpecs(): TextSpec[] {
    return BUTTON_TEXT_SPECS;
  }

  getCardSize(): number {
    return 2;
  }

  getGridOptions() {
    return withWidth(this.config?.width, { columns: 3, min_columns: 2, rows: "auto" });
  }

  protected renderCard(): TemplateResult {
    const c = this.config as ButtonCardConfig;
    const st = this.stateOf(c.entity);
    const status = this.mainStatus();
    const on = status === "on";
    const unavailable = status === "unavailable" || status === "missing";
    const title = this.cardTitle();
    const baseIcon =
      (status === "off" && c.icon_off) ||
      c.icon ||
      (typeof st?.attributes?.icon === "string" ? st.attributes.icon : "") ||
      // Roleta podle druhu a stavu (návrh 29, bod 12).
      (c.entity?.startsWith("cover.") ? coverIcon(st?.attributes?.device_class as string | undefined, status === "on") : "") ||
      // Zámek podle stavu, Zaseknuto = ikona s vykřičníkem (návrh 35, bod 4).
      (this.isLock() ? lockIcon(st?.state) : "") ||
      (this.isAlarm() ? alarmIcon(st?.state, this.tokenValue("icon-style") === "classic") : "") ||
      "mdi:gesture-tap-button";
    const fb = this.runMode();
    const running = fb && scriptRunning(this.hass, c.entity);
    const flash = fb ? this.runFb.get("b") : undefined;
    // Bez oprávnění: zámek místo ikony a „Nemáte oprávnění“ místo stavu.
    const denied = this.controlDenied();
    const icon = denied ? "mdi:lock-outline" : fb ? runIcon(baseIcon, flash, running) : baseIcon;
    const rf = fb ? `${running ? "rf-run" : ""} ${flash ? `rf-${flash}` : ""}` : "";
    const shown = buttonShows(c);
    // Skrytá hlavní ikona (token icon-visible, Nastavení Vi nebo Vzhled → Ikony): tlačítko ukáže hodnotu.
    const shows = this.tokenValue("icon-visible") === "off" ? { ...shown, icon: false } : shown;
    // Zaseknutý zámek ukáže stav vždy (červeně), i když tlačítko jinak jen ikonu.
    const jammed = (this.isLock() && st?.state === "jammed") || (this.isAlarm() && st?.state === "triggered");
    const g = this.gestures("icon", c.entity, title, c.entity ? () => void this.togglePower() : undefined);
    const hold = g.hold ?? (c.entity ? () => this.openMoreInfo() : undefined);
    const look = this.look({ entity: c.entity });
    const ra = ruleStyle(c.switch_rules_off ? undefined : pickRule(c.switch_rules, this.hass, c.entity));
    // Zapnuto / vypnuto přeloženě, jinak hodnota entity (např. 21,5 °C).
    const raw = st?.state === "on" || st?.state === "off" ? this.stateText(status) : this.isLock() ? this.locker.word(c.entity) : this.isAlarm() ? this.alarm.word(c.entity) : stateText(st, this.hass) || this.stateText(status);
    // Vlastní text stavu ({state}) jen u dostupné entity.
    const value = denied ? this.t("card.denied") : c.state_text && !unavailable ? c.state_text.replace(/\{state\}/g, raw) : raw;
    // Obrys karty: podle dlaždice ikony (výchozí), podle zaoblení karty, nebo vlastní.
    const from = this.tokenValue("radius-button-from");
    const outline = from === "card" ? "" : from === "custom" ? "o-custom" : "o-icon";
    const mode = from === "card" || from === "custom" ? from : "icon";
    if (this.getAttribute("data-outline") !== mode) this.setAttribute("data-outline", mode);
    const vp = press(g.tap, hold);
    const wide = buttonWide(c);
    const state = shows.icon && (shows.state || jammed || (denied && shows.name)) ? html`<span class="bstate" part="state">${value}</span>` : nothing;
    const name = shows.name ? html`<span class="bname" part="title">${title}</span>` : nothing;
    const extra = this.renderExtra(c, st);
    const card = html`<div
      class="card btn ${wide ? "wide" : ""} ${outline} ${on ? "on" : "off"} ${unavailable ? "unavailable" : ""} ${ra.cls} ${rf} ${jammed ? "lk-jam" : ""}"
      part="card"
      style="${this.cardStyle()};${ra.style}"
    >
      ${shows.icon
        ? renderTile(
            {
              icon,
              tileRanim: this.iconRanim(),
              tileOn: on,
              iconOn: on,
              iconLight: look.light,
              iconLevel: look.level,
              classicIcons: this.tokenValue("icon-style") === "classic",
              image: denied ? undefined : c.image,
              title,
              stateText: "",
              buttons: [],
              infoLabel: denied ? `${title} – ${this.t("card.denied")}` : title,
            },
            g.tap,
            hold,
          )
        : html`<button
            type="button"
            class="bvalue"
            aria-label=${title}
            @pointerdown=${vp.down}
            @pointermove=${vp.move}
            @pointerup=${vp.up}
            @pointercancel=${vp.up}
            @click=${vp.click}
            @contextmenu=${vp.contextmenu}
          >
            ${value}
          </button>`}
      ${wide
        ? html`<div class="btxt" @pointerdown=${vp.down} @pointermove=${vp.move} @pointerup=${vp.up} @pointercancel=${vp.up} @click=${vp.click} @contextmenu=${vp.contextmenu}>${name}${state}${extra}</div>`
        : html`${state}${name}${extra}`}
      ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}${this.locker.render()}${this.alarm.render()}
    </div>`;
    // Obrys podle ikony / vlastní: karta jen kolem obsahu, uprostřed buňky, záře kolem ní.
    return mode === "card" ? card : html`<div class="bshape ${wide ? "wide" : ""}">${this.renderAura()}${card}</div>`;
  }

  /** Kdy se změnil stav a nejvýš dvě Další hodnoty malým písmem (návrh 30, body 9 a 11). */
  private renderExtra(c: ButtonCardConfig, st: HassEntity | undefined): TemplateResult | typeof nothing {
    const ago = c.texts?.changed ? relTime(changedAt(st, this.hass), this.hass) : "";
    const vals = Array.isArray(c.values) && c.elements?.values !== false ? c.values.filter((v) => v && typeof v === "object").slice(0, 2) : [];
    if (!ago && !vals.length) return nothing;
    return html`${ago ? html`<span class="bago" part="state-changed">${ago}</span>` : nothing}
      ${vals.length
        ? html`<span class="bvals" part="values"
            >${vals.map((v) => {
              const r = valueOf(v, this.hass, c.entity);
              return html`<span class="bv">${v.hide_icon || !r.icon ? nothing : html`<vi-icon .icon=${r.icon} still></vi-icon>`}${r.text}</span>`;
            })}</span
          >`
        : nothing}`;
  }

  protected auraOutside(): boolean {
    const from = this.tokenValue("radius-button-from");
    return from === "card";
  }

  static styles = [
    ...ViModeCard.styles,
    lockStyles,
    css`
      .card.btn {
        display: grid;
        justify-items: center;
        align-content: center;
        gap: ${tv("space-status-top")};
        padding: ${tv("space-panel")};
      }
      /* Obrys karty podle dlaždice ikony: zaoblení dlaždice + odstup (24. 11. 2026). */
      :host([data-outline="icon"]) {
        --_brad: calc(${tv("radius-tile")} + ${tv("space-button-gap")});
      }
      :host([data-outline="custom"]) {
        --_brad: ${tv("radius-button")};
      }
      .bshape {
        position: relative;
        width: fit-content;
        max-width: 100%;
        margin-inline: auto;
        border-radius: var(--_brad);
      }
      .card.btn.o-icon,
      .card.btn.o-custom {
        padding: ${tv("space-button-gap")};
        border-radius: var(--_brad);
      }
      /* Přes celou šířku (koment O126): ikona vlevo, název a stav vedle ní; ťuknutí platí i na texty. */
      .bshape.wide {
        width: 100%;
      }
      .card.btn.wide {
        grid-template-columns: auto minmax(0, 1fr);
        align-items: center;
        justify-items: start;
        gap: ${tv("space-gap")};
      }
      .btxt {
        display: grid;
        align-content: center;
        justify-items: start;
        gap: ${tv("space-status-top")};
        width: 100%;
        height: 100%;
        min-width: 0;
        cursor: pointer;
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
      }
      .btxt .bname {
        font-size: ${tv("font-size-title")};
        font-weight: ${tv("font-weight-title")};
      }
      .btxt .bvals {
        justify-content: flex-start;
      }
      .bshape .aura {
        border-radius: var(--_brad);
      }
      .bvalue {
        min-width: ${tv("size-tile")};
        min-height: ${tv("size-tile")};
        padding: 0 ${tv("space-panel")};
        border: 0;
        border-radius: ${tv("radius-tile")};
        background: ${tv("color-tile")};
        color: ${tv("color-text")};
        font: inherit;
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-number")};
        cursor: pointer;
      }
      .card.on .bvalue {
        color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
      }
      .bstate {
        font-size: ${tv("font-size-small")};
        font-weight: ${tv("font-weight-number")};
        color: ${tv("color-text-muted")};
      }
      .card.on .bstate {
        color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
      }
      .bago,
      .bvals {
        max-width: 100%;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      /* Hodnoty se nevejdou vedle sebe: zalomí se pod sebe, žádná se neořízne (koment 409). */
      .bvals {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        column-gap: ${tv("space-row")};
        row-gap: 0;
        white-space: normal;
      }
      .bv {
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        gap: 2px;
        --vi-icon-size: 1.1em;
      }
      .bname {
        max-width: 100%;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        font-size: ${tv("font-size-small")};
        font-weight: ${tv("font-weight-label")};
      }
    `,
  ];
}
