// Sdílený díl ↶ Vrátit (CLAUDE.md bod 8, 2. 12. 2026): jeden díl pro karty Režim, Světlo, Scény a Rolety.
// Každá změna je záznam (klíč, název, hodnota před změnou, snímek stavu). Stejný klíč v okně jen prodlouží
// čas (vrací se stav před první změnou). Víc záznamů = nabídka, co vrátit, u Režimu a Světla i „Obojí / Vše“
// (komenty 408, 411). Starší záznam, jehož vše přepsala novější změna, odpadne (dřív karta Scény).
import { css, html, nothing, type ReactiveController, type ReactiveControllerHost, type TemplateResult } from "lit";
import { closeFloat, floatSupported, renderFloat, toggleFloat } from "./floating";
import { renderPresets } from "./presets";
import { tv } from "../tokens/tokens";

export type UndoStates = Record<string, Record<string, unknown>>;

export interface UndoEntry {
  /** Co se měnilo (stejný klíč = stejný záznam). */
  key: string;
  /** Název v nabídce (Jas, Barva, scéna…). */
  label: string;
  /** Hodnota před změnou (54 %), může být prázdná. */
  text: string;
  t: number;
  until: number;
  /** Snímek stavu před změnou. */
  states: UndoStates;
  /** Které atributy změna mění (bez = celá entita i se stavem). */
  attrs?: string[];
  /** Co ukáže tlačítko s jedním záznamem (výchozí hodnota před změnou, jinak název). */
  title?: string;
  /** Vlastní data karty (index dlaždice…). */
  data?: unknown;
}

/** Co vrátit u záznamu: bez toho, co potom změnila novější změna (to zůstane). */
export function undoTargets(list: Pick<UndoEntry, "t" | "states" | "attrs">[], entry: Pick<UndoEntry, "t" | "states" | "attrs">): UndoStates {
  const newer = list.filter((e) => e.t > entry.t);
  const out: UndoStates = {};
  for (const [id, st] of Object.entries(entry.states)) {
    const over = newer.filter((e) => id in e.states);
    if (over.some((e) => !e.attrs)) continue;
    const taken = new Set(over.flatMap((e) => e.attrs ?? []));
    const own = entry.attrs ?? Object.keys(st).filter((k) => k !== "state");
    const left = own.filter((k) => !taken.has(k));
    if (entry.attrs && !left.length) continue;
    if (!entry.attrs && over.length && own.length && !left.length) continue;
    const keep = entry.attrs ? left : Object.keys(st).filter((k) => k !== "state" && !taken.has(k));
    out[id] = { ...("state" in st ? { state: st.state } : {}), ...Object.fromEntries(keep.filter((k) => k in st).map((k) => [k, st[k]])) };
  }
  return out;
}

/** Vrátit vše: u každé entity a atributu stav před nejstarší změnou. */
export function undoAll(list: Pick<UndoEntry, "t" | "states">[]): UndoStates {
  const out: UndoStates = {};
  for (const e of [...list].sort((a, b) => b.t - a.t)) for (const [id, st] of Object.entries(e.states)) out[id] = { ...out[id], ...st };
  return out;
}

/** Atributy barvy světla (Barva = barva i teplota bílé). */
export const UNDO_COLOR_ATTRS = ["color_mode", "hs_color", "rgb_color", "xy_color", "rgbw_color", "rgbww_color", "color_temp_kelvin", "color_temp"];

/** Jen vybrané atributy snímku (a stav). */
export function pickAttrs(states: UndoStates, attrs: string[]): UndoStates {
  return Object.fromEntries(Object.entries(states).map(([id, st]) => [id, { state: st.state, ...Object.fromEntries(attrs.filter((k) => k in st).map((k) => [k, st[k]])) }]));
}

export interface UndoOptions {
  /** Id plovoucí nabídky. */
  id: string;
  /** Nabídka má i položku „Obojí / Vše“. */
  all?: boolean;
  t: (key: string, vars?: Record<string, string>) => string;
  /** Popisek nabídky a počet (výchozí: Co vrátit, N změny). */
  pickLabel?: string;
  countText?: (n: number) => string;
  /** Popis tlačítka s jedním záznamem pro čtečku. */
  aria?: (e: UndoEntry) => string;
  /** Provede vrácení (výchozí scene.apply řeší karta). */
  apply: (states: UndoStates, entries: UndoEntry[]) => Promise<void> | void;
}

type Host = ReactiveControllerHost & HTMLElement;

export class UndoController implements ReactiveController {
  list: UndoEntry[] = [];
  private timer?: number;

  constructor(
    private host: Host,
    private opts: () => UndoOptions,
  ) {
    host.addController(this);
  }

  hostDisconnected(): void {
    clearTimeout(this.timer);
  }

  live(): UndoEntry[] {
    const now = Date.now();
    return this.list.filter((e) => e.until > now);
  }

  /** Záznamy v nabídce: bez těch, které novější změny celé přepsaly (zůstanou jen pro „Vše“). */
  shown(): UndoEntry[] {
    const list = this.live();
    return list.filter((x) => Object.keys(undoTargets(list, x)).length);
  }

  /** Zapamatuje změnu. merge: stejný klíč v okně jen prodlouží čas. */
  push(e: Omit<UndoEntry, "t" | "until">, secs: number, merge = true): void {
    if (!(secs > 0) || !Object.keys(e.states).length) return;
    const now = Date.now();
    this.list = this.live();
    const found = merge ? [...this.list].reverse().find((x) => x.key === e.key && Object.keys(x.states).length === Object.keys(e.states).length && Object.keys(e.states).every((id) => id in x.states)) : undefined;   // nejnovější záznam téhož klíče a týchž cílů (shoda množin cílů; jiná roleta je samostatný záznam)
    // Mezitím stejné hodnoty změnilo něco jiného (předvolba, scéna): nová změna je samostatný záznam.
    const over = found && this.list.some((x) => x.t > found.t && Object.keys(e.states).some((id) => id in x.states) && (!x.attrs || !e.attrs || x.attrs.some((a) => e.attrs!.includes(a))));
    const same = over ? undefined : found;
    if (same) same.until = now + secs * 1000;
    else {
      // Dvě změny ve stejné milisekundě: pořadí musí zůstat poznat (undoTargets porovnává `t`).
      const t = Math.max(now, ...this.list.map((x) => x.t + 1));
      this.list.push({ ...e, t, until: now + secs * 1000 });
    }
    this.schedule();
    this.host.requestUpdate();
  }

  clear(): void {
    this.list = [];
    clearTimeout(this.timer);
    this.host.requestUpdate();
  }

  private schedule(): void {
    clearTimeout(this.timer);
    const next = Math.min(...this.list.map((e) => e.until));
    if (!Number.isFinite(next)) return;
    this.timer = window.setTimeout(
      () => {
        this.list = this.live();
        if (!this.list.length) closeFloat(this.host, this.opts().id);
        this.schedule();
        this.host.requestUpdate();
      },
      Math.max(50, next - Date.now()),
    );
  }

  /** Vrátí jeden záznam, nebo vše (entry neuvedeno). */
  async undo(entry?: UndoEntry): Promise<void> {
    const o = this.opts();
    const list = this.live();
    const states = entry ? undoTargets(list, entry) : undoAll(list);
    const done = entry ? [entry] : list;
    this.list = this.list.filter((e) => !done.includes(e));
    this.schedule();
    closeFloat(this.host, o.id);
    this.host.requestUpdate();
    await o.apply(states, done);
  }

  /** Tlačítko ↶ Vrátit (vzhled nabídky efektů Světla); víc záznamů = nabídka. */
  render(): TemplateResult | typeof nothing {
    const o = this.opts();
    const list = this.shown();
    if (!list.length) return nothing;
    const latest = list[list.length - 1];
    const many = list.length > 1 && floatSupported;
    const pick = o.pickLabel ?? o.t("undo.pick");
    const count = o.countText ? o.countText(list.length) : o.t("undo.count", { n: String(list.length) });
    const one = latest.title ?? (latest.text || latest.label);
    const ALL = -1;
    const items = [...list].reverse().map((e) => ({ name: e.label, value: e.t, valueText: e.text }));
    if (o.all) items.unshift({ name: o.t(list.length === 2 ? "undo.both" : "undo.all"), value: ALL, valueText: "" });
    return html`<button
        type="button"
        class="lt-menu sundo"
        aria-haspopup=${many ? "dialog" : nothing}
        aria-label=${many ? pick : (o.aria?.(latest) ?? `${o.t("scenes.undo")} ${one}`)}
        @click=${(ev: Event) => (many ? toggleFloat(ev.currentTarget as HTMLElement, o.id) : void this.undo(latest))}
      >
        <vi-icon class="sic" .icon=${"mdi:undo-variant"} still></vi-icon>
        <span>${o.t("scenes.undo")}</span>
        <b>${many ? count : one}</b>
        ${many ? html`<span class="lt-chev" aria-hidden="true">›</span>` : nothing}
      </button>
      ${many
        ? renderFloat({
            id: o.id,
            label: pick,
            content: renderPresets({
              items,
              activeIndex: -1,
              label: pick,
              onSelect: (p) => {
                if (p.value === ALL) return void this.undo();
                const e = list.find((x) => x.t === p.value);
                if (e) void this.undo(e);
              },
            }),
          })
        : nothing}`;
  }
}

/** Vzhled tlačítka ↶ Vrátit (dřív zvlášť v kartách Scény a Rolety). */
export const undoStyles = css`
  .sundo .sic {
    color: ${tv("color-text-muted")};
  }
  .sundo b {
    color: ${tv("color-text")};
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .sundo:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
`;
