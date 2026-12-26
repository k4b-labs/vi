// Sdílený díl: ovládání zámku (návrh 35, bod 4; vzniklo z karty Zámek). Potvrzení (odemknutí a otevření =
// turn_on, zamknutí = turn_off), zadání kódu u zámků s code_format (okno s polem, kód se nikam neukládá),
// zamknout / odemknout / otevřít a slovo stavu (Zamčeno, Zaseknuto…). Používají ho karty Zámek, Entity
// (řádek zámku) a Tlačítko (zámek jako entita tlačítka).
import { css, nothing, type ReactiveControllerHost, type TemplateResult } from "lit";
import { stateText, tv } from "../tokens/tokens";
import type { HomeAssistant } from "../core/types";
import type { ConfirmConfig, ConfirmController } from "./confirm";
import { confirmText } from "./confirm";
import { FieldsController, renderFieldsDialog, type ScriptField } from "./fields-dialog";
import { holdButton } from "./modes";
import { keypadStyles, renderKeypad } from "./keypad";

/** Čím odemkl – slovo pro klíč překladu (lock.by_*), nebo undefined. */
export function lockMethod(v: unknown): string | undefined {
  const s = String(v ?? "").toLowerCase();
  if (!s) return undefined;
  if (/finger|otisk|bio/.test(s)) return "fingerprint";
  if (/face|obli/.test(s)) return "face";
  if (/key ?pad|pin|code|k[oó]d/.test(s)) return "code";
  if (/rfid|nfc|card|tag|karta|čip/.test(s)) return "card";
  if (/app|remote|phone|bluetooth|ble|aplik/.test(s)) return "app";
  if (/manual|key\b|kl[ií][cč]|thumb|knob/.test(s)) return "manual";
  if (/auto/.test(s)) return "auto";
  return undefined;
}

/** Hodnoty, které znamenají „nic“ (i pomlčka v pomocníkovi). */
const EMPTY = ["unknown", "unavailable", "none", "null", "-", "–", ""];

/** Kdo a čím odemkl z entity hlášení nebo atributů zámku: { who, method } (prázdné = nic). */
export function lockBy(lock: { attributes?: Record<string, unknown> } | undefined, by?: { state?: string; attributes?: Record<string, unknown> }): { who?: string; method?: string } {
  const a = lock?.attributes ?? {};
  const b = by?.attributes ?? {};
  const pick = (...v: unknown[]) => v.map((x) => (typeof x === "string" ? x.trim() : "")).find((x) => x && !EMPTY.includes(x.toLowerCase()));
  const who = pick(b.user, b.user_name, b.name, b.person, a.changed_by, a.user, a.last_user);
  const method = pick(b.method, b.unlock_method, b.source, b.event_type, a.method, a.unlock_method, a.operation_method, a.last_method);
  const fromState = by?.state && !EMPTY.includes(by.state.toLowerCase()) && !/^\d{4}-/.test(by.state) ? by.state : undefined;
  return { who: who ?? (fromState && !lockMethod(fromState) ? fromState : undefined), method: method ?? (fromState && lockMethod(fromState) ? fromState : undefined) };
}


/** Třída řady tlačítek podle počtu (sdílené Zabezpečení a Robot): al3 / al4 / al6, jen když je u tlačítek nápis. */
export function buttonsCountClass(show: string | undefined, n: number): string {
  if (show === "icon") return "";
  return n > 4 ? "al6" : n > 3 ? "al4" : n === 3 ? "al3" : "";
}

/** Kdo a čím jako text („Eva, otisk prstu“) – Zámek i Zabezpečení (sdílený díl); prázdné, když nic nehlásí. */
export function lockByText(t: (k: string) => string, lock: { attributes?: Record<string, unknown> } | undefined, by?: { state?: string; attributes?: Record<string, unknown> }): string {
  const r = lockBy(lock, by);
  const m = lockMethod(r.method);
  return [r.who, m ? t(`lock.by_${m}`) : r.method].filter(Boolean).join(", ");
}

export type LockCmd = "lock" | "unlock" | "open";

/** Funkce zámku (supported_features v HA): 1 = otevřít (západka). */
export const LOCK_FEATURE_OPEN = 1;

/** Umí zámek otevřít dveře (západku)? */
export function lockCanOpen(attrs: Record<string, unknown> | undefined): boolean {
  const f = attrs?.supported_features;
  return typeof f === "number" && (f & LOCK_FEATURE_OPEN) !== 0;
}

/** Pořadí tlačítek zámku: nejdřív odemknout, pak zamknout, stejně jako Otevřít a Zavřít u rolet a vrat (koment O322). */
export const LOCK_BUTTONS: readonly LockCmd[] = ["unlock", "lock"];

/** Nápis tlačítka: co udělá, a když už to platí, stav („Zamknout“ / „Zamknuto“, koment O321). */
export function lockButtonText(t: (k: string) => string, cmd: LockCmd, state: string | undefined): string {
  const done = { lock: "locked", unlock: "unlocked", open: "open" }[cmd];
  return t(state === done ? `lock.state_${done}` : `lock.${cmd}`);
}

/** Která položka řady svítí podle stavu zámku. */
export function lockActive(state: string | undefined): LockCmd | undefined {
  if (state === "locked" || state === "locking") return "lock";
  if (state === "unlocked" || state === "unlocking") return "unlock";
  if (state === "open" || state === "opening") return "open";
  return undefined;
}

/** Ikona zámku podle stavu (klasická; Vi ikona zámku ji převezme a třmen zvedne podle stavu). */
export function lockIcon(state: string | undefined): string {
  if (state === "jammed") return "mdi:lock-alert";
  if (state === "open") return "mdi:door-open";
  return state === "locked" ? "mdi:lock" : "mdi:lock-open-variant";
}

/** Ikona tlačítka Zamknout / Odemknout / Otevřít. */
export function lockCmdIcon(cmd: LockCmd): string {
  return { lock: "mdi:lock", unlock: "mdi:lock-open-variant", open: "mdi:door-open" }[cmd];
}

/** Co karta dá dílu: překlad, stav, službu a potvrzení. */
export interface LockDeps {
  t: (key: string, vars?: Record<string, string>) => string;
  hass: () => HomeAssistant | undefined;
  call: (domain: string, service: string, data: Record<string, unknown>) => Promise<boolean>;
  confirm: ConfirmController;
}

/** Slovo stavu zámku: překlad Vi, jinak HA; nedostupný = „Nedostupné“. */
export function lockWord(t: LockDeps["t"], hass: HomeAssistant | undefined, id: string | undefined): string {
  const raw = (id ? hass?.states?.[id]?.state : undefined) ?? "";
  if (!raw || raw === "unavailable" || raw === "unknown") return t("card.unavailable");
  // Slovo Vi má přednost, ať je v záhlaví stejné jako na tlačítku (O321); překlad HA jen pro neznámý stav.
  const own = t(`lock.state_${raw}`);
  return own !== `lock.state_${raw}` ? own : hass?.localize?.(`component.lock.entity_component._.state.${raw}`) || raw;
}

/** Ovládání zámků jedné karty: potvrzení, kód a služba; okno s kódem patří do renderu karty (render()). */
export class LockRunner {
  readonly dlg: FieldsController;
  /** Zámek, na který se právě ptá okno s kódem (podle něj číslice / text). */
  private asking?: string;

  constructor(
    private host: ReactiveControllerHost & HTMLElement,
    private d: LockDeps,
  ) {
    this.dlg = new FieldsController(host);
  }

  word(id: string | undefined): string {
    return lockWord(this.d.t, this.d.hass(), id);
  }

  /** Zeptá se na kód, když ho zámek chce (code_format). Vrátí kód, "" bez kódu, undefined po zrušení. */
  async askCode(entity: string, title: string): Promise<string | undefined> {
    const fmt = this.d.hass()?.states?.[entity]?.attributes?.code_format;
    if (typeof fmt !== "string" || !fmt) return "";
    this.asking = entity;
    const field: ScriptField = { key: "code", name: this.d.t("lock.code"), required: true, selector: { text: { type: "password" } } };
    const v = await this.dlg.askFields(title, [field]);
    return v ? String(v.code ?? "") : undefined;
  }

  /**
   * Zamknout / odemknout / otevřít zámky: jedno potvrzení (podle `confirm`), kód u každého, kdo ho chce.
   * `button` (klepnuté tlačítko) zůstane zvýrazněné, dokud je otevřené potvrzení nebo okno s kódem (koment 421).
   */
  async run(ids: string[], cmd: LockCmd, name: string, confirm: ConfirmConfig | undefined, button?: HTMLElement | null): Promise<void> {
    if (!ids.length) return;
    const release = holdButton(button ?? null);
    let done = false;
    try {
      const key = cmd === "lock" ? "turn_off" : "turn_on";
      const text = confirmText(
        confirm,
        key,
        { turn_on: this.d.t(cmd === "open" ? "lock.confirm_open" : "lock.confirm_unlock"), turn_off: this.d.t("lock.confirm_lock") },
        { name, state: ids.length === 1 ? this.word(ids[0]) : "" },
      );
      if (text && !(await this.d.confirm.ask(text))) return;
      const hass = this.d.hass();
      for (const id of ids) {
        const who = ids.length === 1 ? name : String(hass?.states?.[id]?.attributes?.friendly_name ?? id);
        const code = await this.askCode(id, `${this.d.t(`lock.${cmd}`)} – ${who}`);
        if (code === undefined) return;
        await this.d.call("lock", cmd, { entity_id: id, ...(code ? { code } : {}) });
        done = true;
      }
    } finally {
      release(done);
    }
  }

  /** Zamčený zámek odemknout, jinak zamknout (Tlačítko, řádek Entit). */
  toggle(id: string, name: string, confirm: ConfirmConfig | undefined, button?: HTMLElement | null): Promise<void> {
    const s = this.d.hass()?.states?.[id]?.state;
    return this.run([id], s === "locked" ? "unlock" : "lock", name, confirm, button);
  }

  /** Okno pro kód (patří ke každé podobě karty). */
  render(): TemplateResult | typeof nothing {
    return renderFieldsDialog(this.dlg, { cancel: this.d.t("confirm.cancel"), ok: this.d.t("confirm.ok") }, this.renderCode);
  }

  /** Číselný kód (code_format jen z číslic): velká klávesnice jako u Zabezpečení (návrh 38, bod 5); jinak pole pro heslo. */
  private renderCode = (f: ScriptField, v: unknown): TemplateResult => {
    const fmt = this.asking ? this.d.hass()?.states?.[this.asking]?.attributes?.code_format : undefined;
    const digits = typeof fmt === "string" && /^\^?\\d/.test(fmt);
    return renderKeypad({
      value: v === undefined || v === null ? "" : String(v),
      label: f.name || f.key,
      labels: { clear: this.d.t("alarm.key_clear"), back: this.d.t("alarm.key_back") },
      text: !digits,
      onChange: (x) => this.dlg.setValue(f.key, x, this.host),
      onEnter: () => {
        if (this.dlg.valid) this.dlg.close(true);
      },
    });
  };
}

/**
 * Zaseknuto: stav tučně, červeně a s červenou tečkou, ať je to vidět i na světlém skle (koment 423); klávesnice
 * a pole kódu (parts/keypad.ts). Řádek zámku má třídu lk-jam, stav je .cv-mstate (Zámek), .es (Entity), název čipu Entit .en nebo .bstate (Tlačítko).
 */
export const lockStyles = css`
  ${keypadStyles}
  .lk-jam .cv-mstate,
  .lk-jam .es,
  .lk-jam .bstate,
  .lk-jam.echip .en {
    color: ${stateText("status-crit")};
    font-weight: ${tv("font-weight-label")};
  }
  .lk-jam .cv-mstate::before,
  .lk-jam .es::before {
    content: "";
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-right: 5px;
    border-radius: 50%;
    vertical-align: 1px;
    background: ${tv("status-crit")};
    box-shadow: 0 0 6px ${tv("status-crit")};
  }
  /* Tři tlačítka (.al3) na kartě pod 320 px: malý nápis pod ikonou („Pokračovat“ se vedle ikony nevejde). */
  @container (max-width: 320px) {
    .al3 .mode {
      flex-direction: column;
      gap: 2px;
      padding-block: ${tv("space-gap-small")};
    }
    .al3 .mode span {
      font-size: ${tv("font-size-small")};
      -webkit-line-clamp: 1;
    }
    .cbar.al3 .modes.fill .mode {
      flex: 1 1 auto;
    }
  }
  /* Čtyři tlačítka (.al4) na úzké kartě pod 420 px: malý nápis pod ikonou (Zabezpečení, Robot). */
  @container (max-width: 420px) {
    .al4 .mode {
      flex-direction: column;
      gap: 2px;
      padding-block: ${tv("space-gap-small")};
    }
    .al4 .mode span {
      font-size: ${tv("font-size-small")};
      -webkit-line-clamp: 1;
    }
    /* Šířka podle nápisu: „Odjistit“ dostane víc místa než „Noc“ (na 280 px se jinak nevejde). */
    .cbar.al4 .modes.fill .mode {
      flex: 1 1 auto;
    }
  }
  /* Čtyři tlačítka pod 250 px: jen ikony; nápis zůstane pro čtečku. */
  @container (max-width: 250px) {
    .al4 .mode span {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
  }
  /* Pět až sedm tlačítek (.al6, Zabezpečení, Robot): pod 680 px nápis pod ikonou (u sedmi se „Pokračovat“ vedle ikony
     na 640 px nevejde), pod 480 px dvě řady, pod 210 px jen ikony. */
  @container (max-width: 680px) {
    .al6 .mode {
      flex-direction: column;
      gap: 2px;
      padding-block: ${tv("space-gap-small")};
    }
    .al6 .mode span {
      font-size: ${tv("font-size-small")};
      -webkit-line-clamp: 1;
    }
  }
  /* Pět a šest režimů na telefonu (pod 480 px): dvě řady po třech, ať se nápisy vejdou. */
  @container (max-width: 480px) {
    .cbar.al6 .modes.fill {
      flex-wrap: wrap;
    }
    .cbar.al6 .modes.fill .mode {
      flex: 1 1 auto;
      min-width: 28%;
    }
  }
  @container (max-width: 210px) {
    .al6 .mode span {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
  }
  /* Zamyká se / zajišťuje se: vybraná položka jemně pulzuje (omezený pohyb = bez pulzu). Zámek, Zabezpečení. */
  .lk-busy .mode[aria-checked="true"] {
    animation: lk-pulse 1.2s ease-in-out infinite alternate;
  }
  @keyframes lk-pulse {
    to {
      opacity: 0.55;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .lk-busy .mode[aria-checked="true"] {
      animation: none;
    }
  }
`;
