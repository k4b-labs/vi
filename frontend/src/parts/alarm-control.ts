// Sdílený díl: ovládání ústředny alarmu (návrh 38, bod 7; vzniklo z karty Zabezpečení). Režimy, které ústředna
// umí, slovo stavu, otázka na otevřená čidla, potvrzení (zajistit = turn_on, odjistit = turn_off), kód
// (velká klávesnice parts/keypad.ts v okně, nebo kód napsaný na kartě) a služba. Používají ho karty
// Zabezpečení, Entity (řádek ústředny) a Tlačítko (ústředna jako entita tlačítka).
import { html, nothing, type ReactiveControllerHost, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import type { ConfirmConfig, ConfirmController } from "./confirm";
import { confirmText } from "./confirm";
import { FieldsController, renderFieldsDialog, type ScriptField } from "./fields-dialog";
import { holdButton } from "./modes";
import { renderKeypad } from "./keypad";

export type AlarmMode = "disarm" | "home" | "away" | "night" | "vacation" | "custom";

/** Režimy ústředny: stav HA, služba, bit supported_features (0 = vždy) a ikona. */
export const ALARM_MODES: Record<AlarmMode, { state: string; service: string; feature: number; icon: string }> = {
  disarm: { state: "disarmed", service: "alarm_disarm", feature: 0, icon: "mdi:shield-off-outline" },
  home: { state: "armed_home", service: "alarm_arm_home", feature: 1, icon: "mdi:shield-home" },
  away: { state: "armed_away", service: "alarm_arm_away", feature: 2, icon: "mdi:shield-lock" },
  night: { state: "armed_night", service: "alarm_arm_night", feature: 4, icon: "mdi:shield-moon" },
  vacation: { state: "armed_vacation", service: "alarm_arm_vacation", feature: 32, icon: "mdi:shield-airplane" },
  custom: { state: "armed_custom_bypass", service: "alarm_arm_custom_bypass", feature: 16, icon: "mdi:shield-half-full" },
};
export const ALARM_MODE_IDS = Object.keys(ALARM_MODES) as AlarmMode[];
/** Výchozí režimy (Dovolená a Vlastní jen po zapnutí v editoru). */
export const ALARM_DEFAULT_MODES: AlarmMode[] = ["disarm", "home", "away", "night"];

type Attrs = Record<string, unknown> | undefined;

/** Umí ústředna režim? Bez supported_features: Doma a Pryč. */
export function alarmSupports(attrs: Attrs, m: AlarmMode): boolean {
  const bit = ALARM_MODES[m].feature;
  if (!bit) return true;
  const f = attrs?.supported_features;
  if (typeof f !== "number") return m === "home" || m === "away";
  return (f & bit) !== 0;
}

/** Režimy: z konfigurace (nebo výchozí), jen podporované, bez opakování. */
export function alarmModes(c: { modes?: AlarmMode[] } | undefined, attrs: Attrs): AlarmMode[] {
  const want = Array.isArray(c?.modes) && c!.modes.length ? c!.modes : ALARM_DEFAULT_MODES;
  return [...new Set(want)].filter((m): m is AlarmMode => m in ALARM_MODES && alarmSupports(attrs, m));
}

/** Režim podle stavu; při zajišťování a odpočtu cílový režim (next_state). */
export function alarmActive(state: string | undefined, attrs?: Attrs): AlarmMode | undefined {
  const target = ["arming", "pending"].includes(String(state)) && typeof attrs?.next_state === "string" ? attrs.next_state : state;
  if (state === "disarming") return "disarm";
  return ALARM_MODE_IDS.find((m) => ALARM_MODES[m].state === target);
}

/** Ikona štítu podle stavu (klasické ikony). Kreslené ikony Vi: ústředna (svítí při zajištění), poplach = houkačka. */
export function alarmIcon(state: string | undefined, classic = true): string {
  if (!classic) return state === "triggered" ? "vi:alarm-siren" : "mdi:alarm-panel";
  if (state === "triggered") return "mdi:alarm-light";
  if (state === "arming" || state === "pending") return "mdi:shield-sync";
  const m = ALARM_MODE_IDS.find((x) => ALARM_MODES[x].state === state);
  return m ? ALARM_MODES[m].icon : "mdi:shield-outline";
}

/** Ikona tlačítka režimu: kreslený štít Vi, nebo klasická. */
export function alarmModeIcon(m: AlarmMode, classic = false): string {
  return classic ? ALARM_MODES[m].icon : `vi:alarm-${m}`;
}

/** Chce ústředna kód pro tento režim? (Odjistit vždy s code_format, zajistit jen s code_arm_required.) */
export function alarmNeedsCode(attrs: Attrs, m: AlarmMode): boolean {
  const fmt = attrs?.code_format;
  // Bez formátu kódu HA přesto odmítne zajištění bez kódu, když code_arm_required (koment 561).
  if (typeof fmt !== "string" || !fmt) return m !== "disarm" && attrs?.code_arm_required === true;
  return m === "disarm" || attrs?.code_arm_required !== false;
}

/** Ústředna chce číselný kód (velká klávesnice); jinak pole pro heslo. */
export function alarmCodeDigits(attrs: Attrs): boolean {
  return attrs?.code_format === "number";
}

/**
 * Režim jednoho tlačítka (minimalistická dlaždice, Tlačítko, Entity): nezajištěno → zajistit (want, Pryč,
 * první režim), jinak Odjistit.
 */
export function alarmToggleMode(state: string | undefined, modes: AlarmMode[], want?: AlarmMode): AlarmMode {
  if (state && state !== "disarmed") return "disarm";
  const arms = modes.filter((m) => m !== "disarm");
  return want && want !== "disarm" && arms.includes(want) ? want : arms.includes("away") ? "away" : (arms[0] ?? "away");
}

/** Co karta dá dílu: překlad, stav, službu a potvrzení. */
export interface AlarmDeps {
  t: (key: string, vars?: Record<string, string>) => string;
  hass: () => HomeAssistant | undefined;
  call: (domain: string, service: string, data: Record<string, unknown>) => Promise<boolean>;
  confirm: ConfirmController;
}

/** Slovo stavu: vlastní slova Vi (sedí s tlačítky Zajistit / Odjistit), jinak překlad HA. */
export function alarmWord(t: AlarmDeps["t"], hass: HomeAssistant | undefined, id: string | undefined): string {
  const raw = (id ? hass?.states?.[id]?.state : undefined) ?? "";
  if (!raw || raw === "unavailable" || raw === "unknown") return t("card.unavailable");
  const k = `alarm.state_${raw}`;
  const own = t(k);
  return own !== k ? own : hass?.localize?.(`component.alarm_control_panel.entity_component._.state.${raw}`) || raw;
}

export interface AlarmRunOptions {
  /** Název ústředny (otázka, okno s kódem). */
  name: string;
  confirm?: ConfirmConfig;
  /** Otevřená čidla (názvy): před zajištěním otázka „Otevřeno: … Přesto zajistit?“. */
  open?: string[];
  /** Klepnuté tlačítko: zůstane zvýrazněné, dokud je otevřené potvrzení nebo okno s kódem. */
  button?: HTMLElement | null;
  /** Kód napsaný na kartě (klávesnice na kartě); prázdný = zeptat se oknem. */
  code?: string;
}

/** Ovládání ústředen jedné karty: otázka, potvrzení, kód a služba; okno s kódem patří do renderu karty (render()). */
export class AlarmRunner {
  readonly dlg: FieldsController;
  /** Ústředna, na kterou se právě ptá okno s kódem (podle ní klávesnice / pole pro heslo). */
  private asking?: string;

  constructor(
    private host: ReactiveControllerHost & HTMLElement,
    private d: AlarmDeps,
  ) {
    this.dlg = new FieldsController(host);
  }

  private attrs(id: string | undefined): Attrs {
    return (id ? this.d.hass()?.states?.[id]?.attributes : undefined) as Attrs;
  }

  word(id: string | undefined): string {
    return alarmWord(this.d.t, this.d.hass(), id);
  }

  /** Zeptá se na kód, když ho ústředna chce. Vrátí kód, "" bez kódu, undefined po zrušení. */
  async askCode(id: string, m: AlarmMode, title: string): Promise<string | undefined> {
    if (!alarmNeedsCode(this.attrs(id), m)) return "";
    this.asking = id;
    const field: ScriptField = { key: "code", name: this.d.t("alarm.code"), required: true, selector: { text: { type: "password" } } };
    const v = await this.dlg.askFields(title, [field]);
    return v ? String(v.code ?? "") : undefined;
  }

  /** Zajistit / odjistit jednu ústřednu. Vrátí true, když se služba zavolala. */
  async run(id: string, m: AlarmMode, o: AlarmRunOptions): Promise<boolean> {
    if (!id) return false;
    const release = holdButton(o.button ?? null);
    let done = false;
    try {
      const open = m === "disarm" ? [] : (o.open ?? []);
      if (open.length && !(await this.d.confirm.ask(this.d.t("alarm.confirm_open", { list: open.join(", "), mode: this.d.t(`alarm.${m}`) })))) return false;
      const text = confirmText(
        o.confirm,
        m === "disarm" ? "turn_off" : "turn_on",
        { turn_on: this.d.t("alarm.confirm_arm"), turn_off: this.d.t("alarm.confirm_disarm") },
        { name: o.name, state: this.word(id), mode: this.d.t(`alarm.${m}`) },
      );
      if (text && !(await this.d.confirm.ask(text))) return false;
      const need = alarmNeedsCode(this.attrs(id), m);
      const code = need && o.code ? o.code : await this.askCode(id, m, `${this.d.t(`alarm.${m}`)} – ${o.name}`);
      if (code === undefined) return false;
      done = await this.d.call("alarm_control_panel", ALARM_MODES[m].service, { entity_id: id, ...(code ? { code } : {}) });
      return done;
    } finally {
      release(done);
    }
  }

  /** Nezajištěno → zajistit (want, Pryč, první režim), jinak odjistit (Tlačítko, řádek Entit). */
  toggle(id: string, o: AlarmRunOptions & { modes?: AlarmMode[]; want?: AlarmMode }): Promise<boolean> {
    const st = this.d.hass()?.states?.[id];
    const modes = alarmModes({ modes: o.modes }, st?.attributes as Attrs);
    return this.run(id, alarmToggleMode(st?.state, modes, o.want), o);
  }

  /** Okno pro kód (patří ke každé podobě karty). */
  render(): TemplateResult | typeof nothing {
    return renderFieldsDialog(this.dlg, { cancel: this.d.t("confirm.cancel"), ok: this.d.t("confirm.ok") }, this.renderCode);
  }

  private renderCode = (f: ScriptField, v: unknown): TemplateResult =>
    renderKeypad({
      value: v === undefined || v === null ? "" : String(v),
      label: this.d.t("alarm.code"),
      labels: { clear: this.d.t("alarm.key_clear"), back: this.d.t("alarm.key_back") },
      text: !alarmCodeDigits(this.attrs(this.asking)),
      onChange: (x) => this.dlg.setValue(f.key, x, this.host),
      onEnter: () => {
        if (this.dlg.valid) this.dlg.close(true);
      },
    });
}

/** Klávesnice přímo na kartě (keypad: card): číselná, nebo pole pro heslo. */
export function renderAlarmKeypad(t: AlarmDeps["t"], attrs: Attrs, value: string, onChange: (v: string) => void, onEnter?: () => void): TemplateResult {
  return html`<div class="al-kp">${renderKeypad({
    value,
    label: t("alarm.code"),
    labels: { clear: t("alarm.key_clear"), back: t("alarm.key_back") },
    text: !alarmCodeDigits(attrs),
    onChange,
    onEnter,
  })}</div>`;
}
