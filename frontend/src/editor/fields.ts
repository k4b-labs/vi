// Sdílená pole editoru (vlastní, bez prvků ha-*). Každé pole má popisek, je ovladatelné
// klávesnicí a chyba nebo upozornění se ukáže u pole (DESIGN.md, Pravidla editoru).
import { Directive, directive, type PropertyPart } from "lit/directive.js";
import { live } from "lit/directives/live.js";
import { localize } from "../core/localize";
import { html, nothing, type TemplateResult, noChange } from "lit";
import type { HomeAssistant } from "../core/types";
import { clampToken, type Limit } from "../tokens/limits";
import { parseColor } from "./color-picker";
import { TOKEN_DEFAULTS, type TokenName } from "../tokens/tokens";

/** Barva pro <input type="color"> (umí jen #rrggbb): rgb()/rgba() se převede bez průhlednosti. */
export function toHexColor(v: string): string {
  const s = v.trim();
  if (/^#[0-9a-f]{6}$/i.test(s)) return s;
  if (/^#[0-9a-f]{3}$/i.test(s)) return `#${[...s.slice(1)].map((c) => c + c).join("")}`;
  const m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(s);
  if (m) return `#${m.slice(1, 4).map((n) => Math.min(255, +n).toString(16).padStart(2, "0")).join("")}`;
  return "#ffffff";
}

/**
 * Výběr barvy vrací jen #rrggbb. Když byla původní barva průhledná (rgba), průhlednost zůstane,
 * aby se z povrchu skla nestala plná barva.
 */
export function keepAlpha(picked: string, previous: string): string {
  const a = /^rgba?\([^)]*?[\s,/]\s*([\d.]+%?)\s*\)$/i.exec(previous.trim());
  const parts = /^rgba?\(\s*\d+[\s,]+\d+[\s,]+\d+[\s,/]+([\d.]+%?)\s*\)$/i.exec(previous.trim());
  if (!a || !parts) return picked;
  const alpha = parts[1];
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(picked.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

let uid = 0;
const nextId = () => `f${++uid}`;

/** Křížek vpravo u pole: smaže zadanou hodnotu (u všech polí Vi). Popisek pro čtečky
 * podle jazyka prohlížeče (pole nemají hass). */
export function clearButton(value: string | undefined, onClear: () => void): TemplateResult {
  // Křížek je vidět vždy; u prázdného pole je ztlumený a nedá se stisknout.
  return html`<button type="button" class="icon-btn clear" aria-label=${localize(undefined, "editor.clear")} ?disabled=${!value} @click=${onClear}>×</button>`;
}

export function textField(o: {
  label: string;
  value: string | undefined;
  placeholder?: string;
  hint?: string;
  multiline?: boolean;
  /** Pole patří do úrovně Nezbytné (editor-base: ess). */
  ess?: boolean;
  onChange: (v: string) => void;
}): TemplateResult {
  const id = nextId();
  const change = (e: Event) => o.onChange((e.target as HTMLInputElement).value.trim());
  // Náhled se mění už při psaní (23. 11. 2026); mezery na krajích se ořežou až po dopsání.
  const typing = (e: Event) => o.onChange((e.target as HTMLInputElement).value);
  return html`
    <div class="field ${o.ess ? "lv-ess" : ""}">
      <label class="label" for=${id}>${o.label}</label>
      <div class="input-row">
        ${o.multiline
          ? html`<textarea id=${id} rows="2" .value=${o.value ?? ""} placeholder=${o.placeholder ?? ""} @input=${typing} @change=${change}></textarea>`
          : html`<input id=${id} type="text" .value=${o.value ?? ""} placeholder=${o.placeholder ?? ""} @input=${typing} @change=${change} />`}
        ${clearButton(o.value, () => o.onChange(""))}
      </div>
      ${o.hint ? html`<span class="hint">${o.hint}</span>` : nothing}
    </div>
  `;
}

export function switchField(o: { label: string | TemplateResult; checked: boolean; hint?: string; onChange: (v: boolean) => void }): TemplateResult {
  const id = nextId();
  return html`
    <div class="field row">
      <label class="label" for=${id}>${o.label}</label>
      <button
        id=${id}
        type="button"
        role="switch"
        class="switch"
        aria-checked=${o.checked ? "true" : "false"}
        @click=${() => o.onChange(!o.checked)}
      >
        <span class="knob"></span>
      </button>
      ${o.hint ? html`<span class="hint full">${o.hint}</span>` : nothing}
    </div>
  `;
}

export function segmentedField<T extends string>(o: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  ess?: boolean;
  /** Od úrovně Základní (v Nezbytné skryté). */
  bas?: boolean;
  onChange: (v: T) => void;
}): TemplateResult {
  return html`
    <div class="field ${o.ess ? "lv-ess" : o.bas ? "lv-bas" : ""}">
      <span class="label" id="seg-${o.label}">${o.label}</span>
      <div class="seg" role="radiogroup" aria-label=${o.label}>
        ${o.options.map(
          (opt) => html`<button
            type="button"
            role="radio"
            aria-checked=${opt.value === o.value ? "true" : "false"}
            @click=${() => o.onChange(opt.value)}
          >
            ${opt.label}
          </button>`,
        )}
      </div>
    </div>
  `;
}

/**
 * Barva s výběrem, polem pro zápis a křížkem (připomínka 57). Prázdné = výchozí barva (`inherited`),
 * kterou výběr ukazuje. Stejná podoba jako tokenField, ale bez tokenu (např. barva jednoho potrubí).
 */
export function colorField(o: { label: string; value: string | undefined; inherited: string; clearLabel: string; hint?: string; preview?: string; onChange: (v: string | undefined) => void }): TemplateResult {
  const id = nextId();
  return html`
    <div class="field">
      <label class="label" for=${id}>${o.label}</label>
      <div class="token-row">
        <vi-color-picker .label=${o.label} .value=${o.value || (/^(#|rgb|hsl)/i.test(o.inherited) ? o.inherited : "")} .preview=${o.preview ?? ""} @value-changed=${(e: CustomEvent<{ value: string }>) => o.onChange(e.detail.value || undefined)}></vi-color-picker>
        <input id=${id} type="text" spellcheck="false" .value=${o.value ?? ""} placeholder=${o.inherited}
          @change=${(e: Event) => o.onChange((e.target as HTMLInputElement).value.trim() || undefined)} />
        <button type="button" class="icon-btn clear" aria-label=${o.clearLabel} ?disabled=${!o.value} @click=${() => o.onChange(undefined)}>×</button>
      </div>
      ${o.hint ? html`<span class="hint">${o.hint}</span>` : nothing}
    </div>
  `;
}

/**
 * Pole pro jeden token (vlastní vzhled karty). Prázdné = převzít výchozí vzhled.
 * Hodnota mimo rozsah se ukáže s upozorněním „Upraveno na …“ (tokens/limits.ts).
 */
/** Skutečná barva z CSS (i z var(--vi-…)) jako kód #rrggbb; mimo prohlížeč nebo nečitelná = "". */
export function resolveColor(css: string): string {
  if (!css || typeof document === "undefined" || !document.body) return "";
  const el = document.createElement("span");
  el.style.color = css;
  el.style.display = "none";
  document.body.appendChild(el);
  const c = parseColor(getComputedStyle(el).color);
  el.remove();
  const hex2 = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  const out = c && el.style.color ? `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}${c.a < 1 ? hex2(c.a * 255) : ""}` : "";
  return out;
}

export function tokenField(o: {
  name: TokenName;
  label: string;
  value: string | undefined;
  inherited: string;
  color?: boolean;
  /** Náhled barvy, když pole je prázdné a výchozí hodnota není kód barvy (např. „Podle stavu“). */
  preview?: string;
  /** Vlastní rozsah místo rozsahu tokenu (např. velikost popisků os grafu 3–25 px). */
  limit?: Limit;
  t: (key: string, vars?: Record<string, string>) => string;
  onChange: (v: string | undefined) => void;
}): TemplateResult {
  const id = nextId();
  const r = o.value ? clampToken(o.name, o.value, o.limit) : undefined;
  const note = !o.value
    ? ""
    : !r
      ? o.t("editor.value_invalid")
      : r.adjusted
        ? o.t("editor.value_adjusted", { value: r.value, min: r.adjusted.min, max: r.adjusted.max })
        : "";
  const hex = (o.value ?? (/^(#|rgb|hsl)/i.test(o.inherited.trim()) ? o.inherited : "")).trim();
  // Prázdné barevné pole ukáže výchozí barvu i s kódem (#298, 30. 11. 2026): náhled ve vzorku,
  // kód v poli šedě; křížek vrátí výchozí.
  const def = o.color && !hex ? resolveColor(o.preview || `var(--vi-${o.name}, ${(TOKEN_DEFAULTS as Record<string, string>)[o.name] ?? ""})`) : "";
  const placeholder = def ? (o.inherited.trim() ? `${o.inherited} · ${def}` : def) : o.inherited;
  return html`
    <div class="field">
      <label class="label" for=${id}>${o.label}</label>
      <div class="token-row">
        ${o.color
          ? html`<vi-color-picker
              .label=${o.label}
              .value=${hex}
              .preview=${o.preview || def}
              @value-changed=${(e: CustomEvent<{ value: string }>) => o.onChange(e.detail.value)}
            ></vi-color-picker>`
          : nothing}
        <input
          id=${id}
          type="text"
          spellcheck="false"
          .value=${o.value ?? ""}
          placeholder=${placeholder}
          @input=${(e: Event) => o.onChange((e.target as HTMLInputElement).value.trim() || undefined)}
          @change=${(e: Event) => o.onChange((e.target as HTMLInputElement).value.trim() || undefined)}
        />
        <button type="button" class="icon-btn clear" aria-label=${o.t("editor.use_default")} ?disabled=${!o.value} @click=${() => o.onChange(undefined)}>×</button>
      </div>
      ${note ? html`<span class="hint warn" role="status">${note}</span>` : nothing}
    </div>
  `;
}

// ---------- stín: kód i výběr (propojené) ----------

export interface ShadowParts {
  x: number;
  y: number;
  blur: number;
  spread: number;
  /** Barva bez průhlednosti (#rrggbb) a průhlednost 0–1 zvlášť. */
  color: string;
  alpha: number;
}

/** Rozloží jednoduchý stín „x y blur [spread] barva“. Složitější zápis vrátí undefined. */
export function parseShadow(v: string): ShadowParts | undefined {
  // Více vrstev (čárka mimo závorky) nebo vnitřní stín jen kódem.
  if (/,/.test(v.replace(/\([^)]*\)/g, "")) || /\binset\b/.test(v)) return undefined;
  const m = /^\s*(-?\d+(?:\.\d+)?)(?:px)?\s+(-?\d+(?:\.\d+)?)(?:px)?\s+(\d+(?:\.\d+)?)(?:px)?(?:\s+(-?\d+(?:\.\d+)?)(?:px)?)?\s+(.+?)\s*$/.exec(v);
  if (!m) return undefined;
  const col = m[5];
  const rgba = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i.exec(col);
  let color = toHexColor(col);
  let alpha = 1;
  if (rgba) {
    color = toHexColor(`rgb(${rgba[1]}, ${rgba[2]}, ${rgba[3]})`);
    if (rgba[4]) alpha = rgba[4].endsWith("%") ? parseFloat(rgba[4]) / 100 : +rgba[4];
  } else if (/^#[0-9a-f]{8}$/i.test(col)) {
    alpha = parseInt(col.slice(7, 9), 16) / 255;
    color = col.slice(0, 7);
  }
  return { x: +m[1], y: +m[2], blur: +m[3], spread: m[4] ? +m[4] : 0, color, alpha: Math.round(alpha * 100) / 100 };
}

export function composeShadow(p: ShadowParts): string {
  const r = parseInt(p.color.slice(1, 3), 16);
  const g = parseInt(p.color.slice(3, 5), 16);
  const b = parseInt(p.color.slice(5, 7), 16);
  const spread = p.spread ? ` ${p.spread}px` : "";
  return `${p.x}px ${p.y}px ${p.blur}px${spread} rgba(${r}, ${g}, ${b}, ${p.alpha})`;
}

/** Stín: pole pro kód a pod ním výběr barvy, rozostření, posun a intenzita (propojené). */
export function shadowField(o: {
  label: string;
  value: string | undefined;
  inherited: string;
  t: (key: string, vars?: Record<string, string>) => string;
  onChange: (v: string | undefined) => void;
}): TemplateResult {
  const id = nextId();
  const parts = parseShadow(o.value ?? o.inherited);
  const set = (patch: Partial<ShadowParts>) => parts && o.onChange(composeShadow({ ...parts, ...patch }));
  const num = (label: string, value: number, min: number, max: number, step: number, key: keyof ShadowParts, scale = 1) => html`
    <label class="mini">
      <span>${label}</span>
      <input
        type="number"
        min=${min}
        max=${max}
        step=${step}
        .value=${String(Math.round(value * scale * 100) / 100)}
        @input=${(e: Event) => {
          const raw = (e.target as HTMLInputElement).value;
          if (raw === "" || /[.,]$/.test(raw) || isNaN(+raw)) return;
          set({ [key]: Math.min(max, Math.max(min, +raw)) / scale } as Partial<ShadowParts>);
        }}
        @change=${(e: Event) => {
          const n = Math.min(max, Math.max(min, +(e.target as HTMLInputElement).value || 0));
          set({ [key]: n / scale } as Partial<ShadowParts>);
        }}
      />
    </label>
  `;
  return html`
    <div class="field">
      <label class="label" for=${id}>${o.label}</label>
      <div class="token-row">
        <input
          id=${id}
          type="text"
          spellcheck="false"
          .value=${o.value ?? ""}
          placeholder=${o.inherited}
          @input=${(e: Event) => o.onChange((e.target as HTMLInputElement).value.trim() || undefined)}
          @change=${(e: Event) => o.onChange((e.target as HTMLInputElement).value.trim() || undefined)}
        />
        ${o.value
          ? html`<button type="button" class="icon-btn" aria-label=${o.t("editor.use_default")} @click=${() => o.onChange(undefined)}>×</button>`
          : nothing}
      </div>
      ${parts
        ? html`<div class="shadow-parts">
            <vi-color-picker
              .label=${o.t("editor.shadow_color")}
              .value=${composeShadow({ ...parts, x: 0, y: 0, blur: 0, spread: 0 }).replace(/^[^r]*/, "")}
              @value-changed=${(e: CustomEvent<{ value: string }>) => {
                // Průhlednost z výběru = intenzita stínu.
                const c = parseColor(e.detail.value);
                if (c) set({ color: `#${[c.r, c.g, c.b].map((n) => n.toString(16).padStart(2, "0")).join("")}`, alpha: c.a });
              }}
            ></vi-color-picker>
            ${num(o.t("editor.shadow_blur"), parts.blur, 0, 80, 1, "blur")}
            ${num(o.t("editor.shadow_offset"), parts.y, -40, 40, 1, "y")}
            ${num(o.t("editor.shadow_strength"), parts.alpha, 0, 100, 5, "alpha", 100)}
          </div>`
        : html`<span class="hint">${o.t("editor.shadow_complex")}</span>`}
    </div>
  `;
}

export function entityField(o: {
  hass?: HomeAssistant;
  label: string;
  value: string | undefined;
  domains?: string[];
  onChange: (v: string) => void;
}): TemplateResult {
  return html`<vi-entity-picker
    .hass=${o.hass}
    .value=${live(o.value ?? "")}
    .label=${o.label}
    .domains=${o.domains ?? []}
    @value-changed=${(e: CustomEvent<{ value: string }>) => o.onChange(e.detail.value)}
  ></vi-entity-picker>`;
}

/** Číslo, nebo entita s hledáním (rezerva, kapacita, cena; koment O250). Číslo vrací jako číslo. */
export function numberOrEntityField(o: { hass?: HomeAssistant; label: string; value: number | string | undefined; domains?: string[]; placeholder?: string; hint?: string; onChange: (v: number | string | undefined) => void }): TemplateResult {
  return html`<vi-entity-picker
      .hass=${o.hass}
      .value=${live(o.value === undefined ? "" : String(o.value))}
      .label=${o.label}
      .number=${true}
      .placeholder=${o.placeholder ?? ""}
      .domains=${o.domains ?? ["sensor", "number", "input_number"]}
      @value-changed=${(e: CustomEvent<{ value: string }>) => {
        const v = e.detail.value;
        o.onChange(v === "" ? undefined : Number.isFinite(Number(v)) ? Number(v) : v);
      }}
    ></vi-entity-picker>
    ${o.hint ? html`<span class="hint">${o.hint}</span>` : nothing}`;
}

export function iconField(o: { hass?: HomeAssistant; label: string; value: string | undefined; placeholder?: string; ess?: boolean; onChange: (v: string) => void }): TemplateResult {
  return html`<vi-icon-picker
    class=${o.ess ? "lv-ess" : ""}
    .hass=${o.hass}
    .value=${o.value ?? ""}
    .placeholder=${o.placeholder ?? ""}
    .label=${o.label}
    @value-changed=${(e: CustomEvent<{ value: string }>) => o.onChange(e.detail.value)}
  ></vi-icon-picker>`;
}

/** Hodnota číselného pole (komenty 615, 616): editor výchozí hodnotu neukládá, ale právě zadaná
 *  (šipkami nebo psaním) musí v poli zůstat, jinak další krok začne znovu od nejmenší. */
class NumberValue extends Directive {
  render(...[value]: [number | undefined, (number | string)?]): string {
    return value === undefined ? "" : String(value);
  }
  update(part: PropertyPart, [value, def]: [number | undefined, (number | string)?]) {
    const el = part.element as HTMLInputElement;
    if (value === undefined && def !== undefined && el.value === String(def) && el.matches(":focus")) return noChange;
    return this.render(value, def);
  }
}
const numberValue = directive(NumberValue);

/** Šipky v prázdném poli začínají na výchozí hodnotě (šedé), ne na nejmenší. */
function stepFromDefault(el: HTMLInputElement, def: number | string | undefined): void {
  if (el.value === "" && def !== undefined && !isNaN(Number(def))) el.value = String(def);
}

/** Číslo (prázdné = undefined). */
export function numberField(o: {
  label: string;
  value: number | undefined;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  /** Výchozí hodnota zobrazená šedě v prázdném poli (připomínky 108, 109). */
  placeholder?: number | string;
  onChange: (v: number | undefined) => void;
}): TemplateResult {
  const id = nextId();
  return html`
    <div class="field">
      <label class="label" for=${id}>${o.label}</label>
      <div class="input-row">
      <input
        id=${id}
        placeholder=${o.placeholder === undefined ? "" : String(o.placeholder)}
        type="number"
        inputmode="decimal"
        .value=${numberValue(o.value, o.placeholder)}
        min=${o.min ?? ""}
        max=${o.max ?? ""}
        step=${o.step ?? "any"}
        @keydown=${(e: KeyboardEvent) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") stepFromDefault(e.target as HTMLInputElement, o.placeholder);
        }}
        @pointerdown=${(e: PointerEvent) => {
          // Šipky pole jsou u pravého okraje; ťuknutí jinam je psaní a pole zůstane prázdné.
          const el = e.target as HTMLInputElement;
          if (e.pointerType === "mouse" && e.offsetX >= el.clientWidth - 28) stepFromDefault(el, o.placeholder);
        }}
        @input=${(e: Event) => {
          // Náhled se mění už při psaní; rozepsané číslo („4.“) počká na dopsání.
          const raw = (e.target as HTMLInputElement).value.trim();
          if (raw !== "" && !/[.,]$/.test(raw) && !isNaN(+raw) && +raw !== o.value) o.onChange(+raw);
        }}
        @change=${(e: Event) => {
          const raw = (e.target as HTMLInputElement).value.trim();
          o.onChange(raw === "" || isNaN(+raw) ? undefined : +raw);
        }}
      />
      ${clearButton(o.value === undefined ? "" : String(o.value), () => o.onChange(undefined))}
      </div>
      ${o.hint ? html`<span class="hint">${o.hint}</span>` : nothing}
    </div>
  `;
}

/** Rozbalovací výběr z možností (např. možnosti input_select). */
export function selectField(o: { label: string; value: string | undefined; options: { value: string; label: string }[]; onChange: (v: string) => void }): TemplateResult {
  const id = nextId();
  return html`
    <div class="field">
      <label class="label" for=${id}>${o.label}</label>
      <div class="input-row">
        <select id=${id} @change=${(e: Event) => o.onChange((e.target as HTMLSelectElement).value)}>
          ${o.value === undefined || !o.options.some((x) => x.value === o.value) ? html`<option value="" selected disabled>—</option>` : nothing}
          ${o.options.map((x) => html`<option value=${x.value} ?selected=${x.value === o.value}>${x.label}</option>`)}
        </select>
        ${clearButton(o.value, () => o.onChange(""))}
      </div>
    </div>
  `;
}
