// Sdílený díl: šablony HA (Jinja) vykreslené serverem přes odběr render_template (Univerzální karta, „Vi final“ 14. 12.).
// Nový díl (CLAUDE.md bod 9): žádný hotový díl šablony nevykresluje. Text bez {{ / {% se použije rovnou; šablona se
// odebírá jednou, výsledek se uloží a při změně se karta překreslí. Chyba šablony = prázdný text, nikdy výjimka.
import { recall, remember } from "./last-data";
import type { HomeAssistant } from "./types";

export const isTemplate = (s: unknown): s is string => typeof s === "string" && /\{\{|\{%/.test(s);

interface Sub {
  result: string;
  unsub?: Promise<(() => Promise<void>) | undefined>;
}

export class TemplateWatch {
  private subs = new Map<string, Sub>();
  private conn?: unknown;

  constructor(private redraw: () => void) {}

  /** Hodnota textu nebo šablony (šablona se při prvním dotazu začne odebírat). */
  value(hass: HomeAssistant | undefined, tpl: string | undefined, variables: Record<string, unknown> = {}): string {
    if (tpl === undefined || tpl === null) return "";
    if (!isTemplate(tpl)) return String(tpl);
    const conn = hass?.connection;
    if (!conn) return "";
    if (this.conn !== conn) {
      this.clear();
      this.conn = conn;
    }
    const key = `${tpl}\u0000${JSON.stringify(variables)}`;
    const hit = this.subs.get(key);
    if (hit) return hit.result;
    const sub: Sub = { result: recall<string>(`tpl|${key}`) ?? "" };
    this.subs.set(key, sub);
    try {
      sub.unsub = conn
        .subscribeMessage<{ result?: unknown; error?: string }>(
          (m) => {
            const r = m && "result" in m ? m.result : "";
            const text = r === null || r === undefined ? "" : typeof r === "object" ? JSON.stringify(r) : String(r);
            if (text !== sub.result) {
              sub.result = text;
              remember(`tpl|${key}`, text);
              this.redraw();
            }
          },
          { type: "render_template", template: tpl, variables, strict: false, report_errors: false },
        )
        .catch(() => undefined);
    } catch {
      sub.unsub = undefined;
    }
    return sub.result;
  }

  /** Zruší odběry, které už karta nepoužívá (klíče z posledního vykreslení). */
  keep(used: Set<string>, variables: Record<string, unknown> = {}): void {
    const vars = JSON.stringify(variables);
    for (const [k, s] of this.subs) {
      const [tpl, v] = k.split("\u0000");
      if (!used.has(tpl) || v !== vars) {
        void s.unsub?.then((f) => f?.()).catch(() => undefined);
        this.subs.delete(k);
      }
    }
  }

  clear(): void {
    for (const s of this.subs.values()) void s.unsub?.then((f) => f?.()).catch(() => undefined);
    this.subs.clear();
    this.conn = undefined;
  }
}

/** Je výsledek šablony „pravda“ (true, on, 1, yes, ano, neprázdný jiný text než false/off/0)? */
export function truthy(v: string): boolean {
  const s = v.trim().toLowerCase();
  return !!s && !["false", "off", "0", "no", "ne", "none", "unknown", "unavailable"].includes(s);
}
