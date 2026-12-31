// Sdílený díl editoru: písmo jednoho textu (23. 11. 2026). Font, Velikost, Tloušťka, Barva
// (výběr i kód) a Pozice X / Y vedle sebe. Prázdné pole = výchozí vzhled; šedá hodnota v poli je
// výchozí hodnota, křížek vrátí výchozí.
import { FONT_CHOICES } from "../core/fonts";
import { html, nothing, type TemplateResult } from "lit";
import type { TextStyle } from "../core/text-styles";
import { TOKEN_DEFAULTS, type TokenName } from "../tokens/tokens";
import { inheritedValue } from "./appearance";
import { numberField, tokenField, selectField } from "./fields";

export interface TextStyleOptions {
  t: (key: string, vars?: Record<string, string>) => string;
  label: string;
  value: TextStyle | undefined;
  sizeToken?: TokenName;
  weightToken?: TokenName;
  /** Rozsah velikosti v px místo rozsahu tokenu. */
  sizeRange?: [number, number];
  onChange: (v: TextStyle | undefined) => void;
  /** Pole pro samotný text (název karty) nad nastavením písma. */
  text?: TemplateResult;
  /** Bez rozbalovacího rámečku (editor předvolby má vlastní nadpis). */
  open?: boolean;
}

const clean = (s: TextStyle): TextStyle | undefined => {
  const out = Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined && v !== "")) as TextStyle;
  return Object.keys(out).length ? out : undefined;
};

export function renderTextStyle(o: TextStyleOptions): TemplateResult {
  const v = o.value ?? {};
  const set = (patch: Partial<TextStyle>) => o.onChange(clean({ ...v, ...patch }));
  const inh = (n: TokenName | undefined, fallback: TokenName) => {
    const name = n ?? fallback;
    try {
      return inheritedValue(name);
    } catch {
      return TOKEN_DEFAULTS[name];
    }
  };
  const custom = !!o.value && Object.keys(o.value).length > 0;
  const body = html`<div class="group">
    ${o.text ?? nothing}
    ${(() => {
      // Písma Vi na výběr (24. 11. 2026), nebo vlastní název písma.
      const known = FONT_CHOICES.find((f) => f.family === v.family);
      const mode = !v.family ? "" : known ? known.family : "custom";
      return html`${selectField({
        label: o.t("editor.font_family"),
        value: mode,
        options: [{ value: "", label: o.t("editor.font_default") }, ...FONT_CHOICES.map((f) => ({ value: f.family, label: f.label })), { value: "custom", label: o.t("editor.font_custom") }],
        onChange: (x) => set({ family: x === "custom" ? (known ? "" : v.family) || "sans-serif" : x || undefined }),
      })}
      ${mode === "custom" ? tokenField({ name: "font-body", label: o.t("editor.font_custom"), value: v.family, inherited: o.t("editor.font_default"), t: o.t, onChange: (x) => set({ family: x }) }) : nothing}`;
    })()}
    ${tokenField({ name: o.sizeToken ?? "font-size-body", label: o.t("editor.font_size"), value: v.size === undefined ? undefined : String(v.size), inherited: inh(o.sizeToken, "font-size-body"), limit: o.sizeRange ? { kind: "px", min: o.sizeRange[0], max: o.sizeRange[1] } : undefined, t: o.t, onChange: (x) => set({ size: x }) })}
    ${tokenField({ name: o.weightToken ?? "font-weight-label", label: o.t("editor.font_weight"), value: v.weight === undefined ? undefined : String(v.weight), inherited: inh(o.weightToken, "font-weight-label"), t: o.t, onChange: (x) => set({ weight: x }) })}
    ${tokenField({ name: "color-text", label: o.t("editor.font_color"), value: v.color, inherited: inh("color-text", "color-text"), color: true, t: o.t, onChange: (x) => set({ color: x }) })}
    <div class="xy">
      ${numberField({ label: o.t("editor.font_x"), value: v.x, min: -200, max: 200, step: 1, placeholder: 0, onChange: (x) => set({ x }) })}
      ${numberField({ label: o.t("editor.font_y"), value: v.y, min: -200, max: 200, step: 1, placeholder: 0, onChange: (y) => set({ y }) })}
    </div>
  </div>`;
  if (o.open) return html`<p class="group-title">${o.label}</p>${body}`;
  return html`<details class="subsec">
    <summary><span>${o.label}</span>${custom ? html`<span class="badge custom">${o.t("looks.badge_custom")}</span>` : nothing}</summary>
    ${body}
  </details>`;
}
