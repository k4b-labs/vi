// Sdílený díl: okno s poli skriptu před spuštěním (návrh 26, s6). Stejné okno jako potvrzení
// (parts/confirm.ts: nativní <dialog>, u místa ťuknutí, Esc zavře, výchozí fokus Zrušit), navíc pole.
// Pole bere z popisu služby skriptu (hass.services.script.<id>.fields). Jak se které pole kreslí,
// dodá karta (renderField), aby použila své díly (přepínač − / +, segment, přepínač ano/ne).
// Části pro vlastní CSS: confirm, confirm-text, fields, field, confirm-cancel, confirm-ok.
import { html, nothing, type TemplateResult } from "lit";
import { ConfirmController } from "./confirm";
import type { HassServiceField, HomeAssistant } from "../core/types";

export interface ScriptField extends HassServiceField {
  key: string;
  /** Pole je vidět (a počítá se), jen když to platí pro ostatní hodnoty (např. konec opakování). */
  when?: (values: Record<string, unknown>) => boolean;
  /** Ovládání přes celou šířku okna pod názvem. */
  wide?: boolean;
}

/** Pole skriptu (jen ta, která jde vyplnit; skrytá pole „advanced“ se nepočítají zvlášť). */
export function scriptFields(hass: HomeAssistant | undefined, scriptId: string | undefined): ScriptField[] {
  if (!scriptId?.startsWith("script.")) return [];
  const svc = hass?.services?.script?.[scriptId.slice(7)];
  const f = svc?.fields;
  if (!f || typeof f !== "object") return [];
  return Object.entries(f)
    .filter(([, v]) => !!v && typeof v === "object")
    .map(([key, v]) => ({ key, ...v }));
}

/** Druh pole podle selektoru. */
export function fieldKind(f: HassServiceField): "number" | "boolean" | "select" | "text" {
  const s = f.selector && typeof f.selector === "object" ? Object.keys(f.selector)[0] : "";
  if (s === "number") return "number";
  if (s === "boolean") return "boolean";
  if (s === "select") return "select";
  return "text";
}

/** Možnosti výběru (text, nebo {value, label}). */
export function fieldOptions(f: HassServiceField): { value: string; label: string }[] {
  const o = (f.selector?.select as { options?: unknown[] } | null | undefined)?.options;
  return (Array.isArray(o) ? o : []).map((x) =>
    x && typeof x === "object" ? { value: String((x as { value?: unknown }).value ?? ""), label: String((x as { label?: unknown }).label ?? (x as { value?: unknown }).value ?? "") } : { value: String(x), label: String(x) },
  );
}

/** Výchozí hodnota pole: z karty (data), jinak default skriptu. */
export function fieldStart(f: ScriptField, data: Record<string, unknown> | undefined): unknown {
  if (data && f.key in data) return data[f.key];
  if (f.default !== undefined) return f.default;
  const k = fieldKind(f);
  if (k === "boolean") return false;
  if (k === "number") {
    const n = f.selector?.number as { min?: number } | null | undefined;
    return typeof n?.min === "number" ? n.min : 0;
  }
  return "";
}

const empty = (v: unknown) => v === undefined || v === null || v === "";

export class FieldsController extends ConfirmController {
  fields: ScriptField[] = [];
  values: Record<string, unknown> = {};

  /** Zeptá se na pole; vrátí vyplněné hodnoty, nebo undefined po zrušení. */
  async askFields(title: string, fields: ScriptField[], data?: Record<string, unknown>): Promise<Record<string, unknown> | undefined> {
    this.fields = fields;
    this.values = Object.fromEntries(fields.map((f) => [f.key, fieldStart(f, data)]));
    const ok = await this.ask(title);
    if (!ok) return undefined;
    const seen = new Set(this.visible.map((f) => f.key));
    return Object.fromEntries(Object.entries(this.values).filter(([k, v]) => seen.has(k) && !empty(v)));
  }

  setValue(key: string, v: unknown, host: { requestUpdate(): void }): void {
    this.values = { ...this.values, [key]: v };
    host.requestUpdate();
  }

  /** Pole, která jsou právě vidět. */
  get visible(): ScriptField[] {
    return this.fields.filter((f) => !f.when || f.when(this.values));
  }

  /** Povinná pole vyplněná. */
  get valid(): boolean {
    return this.visible.every((f) => !f.required || !empty(this.values[f.key]));
  }
}

export function renderFieldsDialog(
  c: FieldsController,
  labels: { cancel: string; ok: string },
  renderField: (f: ScriptField, value: unknown) => TemplateResult,
): TemplateResult | typeof nothing {
  if (!c.open) return nothing;
  return html`
    <dialog
      class="confirm fields"
      part="confirm"
      aria-labelledby="fields-title"
      @cancel=${(e: Event) => {
        e.preventDefault();
        c.close(false);
      }}
    >
      <p id="fields-title" part="confirm-text">${c.text}</p>
      <div class="fgrid" part="fields">
        ${c.visible.map(
          (f) => html`<div class="frow ${f.wide ? "wide" : ""}" part="field">
            <span class="fname">${f.name || f.key}${f.required ? html`<b aria-hidden="true"> *</b>` : nothing}</span>
            <span class="fctl">${renderField(f, c.values[f.key])}</span>
          </div>`,
        )}
      </div>
      <div class="cbtns">
        <button type="button" class="cancel" part="confirm-cancel" @click=${() => c.close(false)}>${labels.cancel}</button>
        <button type="button" class="ok" part="confirm-ok" ?disabled=${!c.valid} @click=${() => c.close(true)}>${labels.ok}</button>
      </div>
    </dialog>
  `;
}
