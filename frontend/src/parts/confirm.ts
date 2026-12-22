// Sdílený díl: potvrzovací dialog ve stylu Vi (DESIGN.md, Potvrzení zapnutí a vypnutí).
// Nativní <dialog> s showModal(): Esc zavře, fokus zůstane v dialogu a pak se vrátí na tlačítko.
// Výchozí (zaostřená) volba je Zrušit.
// Části pro vlastní CSS: confirm, confirm-text, confirm-cancel, confirm-ok.
import { html, nothing, type ReactiveController, type ReactiveControllerHost, type TemplateResult } from "lit";

export interface ConfirmConfig {
  turn_on?: boolean | string;
  turn_off?: boolean | string;
  /** Jiná změna (spustit scénu, nastavit hodnotu, zamknout…). */
  change?: boolean | string;
}

/** Text potvrzení pro danou akci, nebo undefined, když se nepotvrzuje. */
/**
 * Potvrzení citlivé akce: vlastní nastavení karty má přednost; bez něj platí výchozí hodnota z Nastavení Vi
 * (token confirm-sensitive: always = ptát se před odemknutím a otevřením).
 */
export function sensitiveConfirm(own: ConfirmConfig | undefined, always: boolean): ConfirmConfig | undefined {
  return own ?? (always ? { turn_on: true } : undefined);
}

export function confirmText(
  confirm: ConfirmConfig | undefined,
  action: "turn_on" | "turn_off" | "change",
  defaults: { turn_on: string; turn_off: string; change?: string },
  vars: Record<string, string>,
): string | undefined {
  const v = confirm?.[action];
  if (!v) return undefined;
  const text = typeof v === "string" && v.trim() ? v : (defaults[action] ?? defaults.turn_on);
  return text.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`);
}

/** Posouvatelní předkové prvku (i přes Shadow DOM) a jejich posun. */
function scrollParents(el: Element): [Element, number][] {
  const out: [Element, number][] = [];
  let n: Node | null = el;
  while (n) {
    if (n instanceof Element && n.scrollHeight > n.clientHeight) out.push([n, n.scrollTop]);
    n = n instanceof ShadowRoot ? n.host : (n.parentNode ?? null);
  }
  const se = document.scrollingElement;
  if (se && !out.some(([x]) => x === se)) out.push([se, se.scrollTop]);
  return out;
}

export class ConfirmController implements ReactiveController {
  text = "";
  private resolve?: (ok: boolean) => void;
  private returnFocus?: HTMLElement | null;
  /** Místo posledního ťuknutí do karty: okno se ukáže u něj, ne uprostřed obrazovky (27. 11. 2026). */
  private lastDown?: { x: number; y: number; t: number };
  private anchor?: { x: number; y: number };
  private readonly onDown = (e: PointerEvent): void => {
    this.lastDown = { x: e.clientX, y: e.clientY, t: Date.now() };
  };

  constructor(private host: ReactiveControllerHost & HTMLElement) {
    host.addController(this);
  }

  hostConnected(): void {
    this.host.addEventListener("pointerdown", this.onDown, true);
  }

  hostDisconnected(): void {
    this.host.removeEventListener("pointerdown", this.onDown, true);
    this.close(false);
  }

  get open(): boolean {
    return !!this.resolve;
  }

  /** Volby místo jednoho potvrzení (askChoice); vybraná volba po zavření. */
  choices: string[] = [];
  picked = -1;

  /** Zeptá se a nabídne několik voleb (koment O70: vrátit / vypnout); vrátí pořadí volby, nebo undefined. */
  async askChoice(text: string, choices: string[]): Promise<number | undefined> {
    const p = this.ask(text);
    this.choices = choices;
    this.picked = -1;
    return (await p) && this.picked >= 0 ? this.picked : undefined;
  }

  /** Zeptá se; vrátí true po potvrzení. */
  ask(text: string): Promise<boolean> {
    this.close(false);
    this.choices = [];
    this.text = text;
    this.returnFocus = (this.host.shadowRoot?.activeElement as HTMLElement | null) ?? null;
    this.anchor = this.findAnchor();
    this.host.requestUpdate();
    return new Promise((resolve) => {
      this.resolve = resolve;
    });
  }

  close(ok: boolean): void {
    const r = this.resolve;
    this.resolve = undefined;
    const dlg = this.host.shadowRoot?.querySelector<HTMLDialogElement>("dialog.confirm");
    if (dlg?.open) dlg.close();
    if (r) {
      r(ok);
      this.host.requestUpdate();
      this.returnFocus?.focus?.();
    }
  }

  hostUpdated(): void {
    const dlg = this.host.shadowRoot?.querySelector<HTMLDialogElement>("dialog.confirm");
    if (dlg && this.open && !dlg.open) {
      const scrolls = scrollParents(this.host);
      try {
        dlg.showModal();
      } catch {
        dlg.setAttribute("open", "");
      }
      this.place(dlg);
      dlg.querySelector<HTMLButtonElement>(".cancel")?.focus({ preventScroll: true });
      // Pojistka: kdyby otevření okna přesto posunulo stránku, vrátí se zpět.
      for (const [el, top] of scrolls) if (el.scrollTop !== top) el.scrollTop = top;
    }
  }

  /** Bod, u kterého se okno ukáže: ťuknutí (poslední 3 s), jinak zaostřený prvek; jinak střed. */
  private findAnchor(): { x: number; y: number } | undefined {
    const d = this.lastDown;
    if (d && Date.now() - d.t < 3000) return { x: d.x, y: d.y };
    const el = this.returnFocus;
    if (el && el.isConnected && typeof el.getBoundingClientRect === "function") {
      const r = el.getBoundingClientRect();
      if (r.width || r.height) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return undefined;
  }

  /** Okno pod místem ťuknutí (nebo nad ním, když se dolů nevejde), vždy celé na obrazovce. */
  private place(dlg: HTMLDialogElement): void {
    const a = this.anchor;
    if (!a || typeof window === "undefined") return;
    const r = dlg.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (!r.width || !r.height || !vw || !vh) return;
    const gap = 16;
    const m = 8;
    let top = a.y + gap;
    if (top + r.height > vh - m) top = a.y - gap - r.height;
    top = Math.max(m, Math.min(vh - r.height - m, top));
    const left = Math.max(m, Math.min(vw - r.width - m, a.x - r.width / 2));
    dlg.style.position = "fixed";
    dlg.style.margin = "0";
    dlg.style.inset = "auto";
    dlg.style.top = `${Math.round(top)}px`;
    dlg.style.left = `${Math.round(left)}px`;
  }
}

export function renderConfirm(
  c: ConfirmController,
  labels: { cancel: string; ok: string },
  danger = false,
): TemplateResult | typeof nothing {
  if (!c.open) return nothing;
  return html`
    <dialog
      class="confirm ${danger ? "danger" : ""}"
      part="confirm"
      aria-labelledby="confirm-text"
      @cancel=${(e: Event) => {
        e.preventDefault();
        c.close(false);
      }}
    >
      <p id="confirm-text" part="confirm-text">${c.text}</p>
      <div class="cbtns">
        <button type="button" class="cancel" part="confirm-cancel" @click=${() => c.close(false)}>${labels.cancel}</button>
        ${c.choices.length
          ? c.choices.map(
              (label, i) => html`<button type="button" class="ok" part="confirm-ok" @click=${() => {
                c.picked = i;
                c.close(true);
              }}>${label}</button>`,
            )
          : html`<button type="button" class="ok" part="confirm-ok" @click=${() => c.close(true)}>${labels.ok}</button>`}
      </div>
    </dialog>
  `;
}

/** Čas od–do (hh:mm), i přes půlnoc (návrh 36: potvrzení jen v určitou dobu). */
export interface ConfirmHours {
  from?: string;
  to?: string;
}

/** Potvrzení v čase od–do s textem upozornění a štítkem (návrh 36 Bazén, návrh 37 ostatní karty). */
export type ConfirmHoursConfig = ConfirmHours & { text?: string; chip?: boolean };

/** Rozsah hodin ve štítku se na řádku nerozdělí u pomlčky (spojka slov okolo ní). */
export const keepRange = (s: string): string => s.replace(/(\d)–(\d)/g, "$1\u2060–\u2060$2");

/** Je teď v čase od–do? Prázdné nebo stejné meze = ne. */
export function inHours(q: ConfirmHours | undefined, now = new Date()): boolean {
  const mins = (v: string | undefined) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(v ?? "");
    return m ? Number(m[1]) * 60 + Number(m[2]) : undefined;
  };
  const a = mins(q?.from);
  const b = mins(q?.to);
  if (a === undefined || b === undefined || a === b) return false;
  const n = now.getHours() * 60 + now.getMinutes();
  return a < b ? n >= a && n < b : n >= a || n < b;
}

/** Entity a všichni členové skupin (i skupina ve skupině); navštívené se nevracejí znovu. */
export function coverMembersDeep(states: Record<string, { attributes?: Record<string, unknown> } | undefined> | undefined, ids: string[]): string[] {
  const seen = new Set<string>();
  const walk = (e: string) => {
    if (seen.has(e)) return;
    seen.add(e);
    const m = states?.[e]?.attributes?.entity_id;
    if (Array.isArray(m)) for (const x of m) if (typeof x === "string") walk(x);
  };
  ids.forEach(walk);
  return [...seen];
}
