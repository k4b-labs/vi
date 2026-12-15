// Výběr palety v editoru karty (Vzhled) a později v Nastavení Vi: mřížka dlaždic s náhledem.
// „Výchozí“ = převzít barvy z výchozího vzhledu (smaže tokeny palet z vlastního vzhledu).
import { html, type TemplateResult } from "lit";
import { PALETTES, PALETTE_GROUPS, activePalette, applyPalette, PALETTE_KEYS, type Palette } from "../tokens/palettes";

function tile(o: {
  id: string;
  label: string;
  fullLabel?: string;
  checked: boolean;
  preview: TemplateResult;
  onClick: () => void;
}): TemplateResult {
  return html`
    <button type="button" role="radio" class="pal" aria-checked=${o.checked ? "true" : "false"} aria-label=${o.fullLabel ?? o.label} @click=${o.onClick}>
      <span class="pal-prev" aria-hidden="true">${o.preview}</span>
      <span class="pal-name">${o.label}</span>
      <span class="pal-check" aria-hidden="true">✓</span>
    </button>
  `;
}

/**
 * Náhled palety: přechod akcentů, tmavý panel a tečka záře. Barvy palety se předají jako
 * proměnné; co paleta nedefinuje, doplní styly z tokenů (editor-styles.ts, .pal-*).
 */
function preview(p: Palette): TemplateResult {
  const t = p.tokens;
  const vars = Object.entries({
    "--pa1": t["color-accent-1"],
    "--pa2": t["color-accent-2"],
    "--pa3": t["color-accent-3"],
    "--ppanel": t["color-panel"],
    "--psurf": t["color-surface-1"],
    "--pborder": t["color-border"],
    "--paura": t["glow-aura-color"],
  })
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join("; ");
  return html`
    <span class="pal-card" style=${vars}>
      <span class="pal-dot"></span>
      <span class="pal-panel"></span>
      <span class="pal-bar"></span>
    </span>
  `;
}

/** Název palety (každá paleta má vlastní název, i odvozená – rozhodnutí uživatele). */
export function paletteName(p: Palette, t: (key: string, vars?: Record<string, string>) => string): string {
  return t(`palette.${p.id}`);
}

export function renderPalettes(o: {
  style: Record<string, string> | undefined;
  t: (key: string, vars?: Record<string, string>) => string;
  setStyle: (style: Record<string, string>) => void;
}): TemplateResult {
  const active = activePalette(o.style);
  const usesPalette = Object.keys(o.style ?? {}).some((k) => PALETTE_KEYS.includes(k as never));
  const groups = PALETTE_GROUPS;
  return html`
    <div class="field">
      <span class="label">${o.t("editor.palette")}</span>
      <span class="hint">${o.t("editor.palette_hint")}</span>
      <span class="hint">${o.t("looks.palette_current", { name: active ? paletteName(active, o.t) : o.t("palette.default") })}</span>
      ${groups.map(
        (g) => html`
          <details class="pal-group" ?open=${(active ? active.group : usesPalette ? "" : "dark") === g}>
          <summary class="group-title">${o.t(`palette.group_${g}`)} <span class="pal-count">${PALETTES.filter((p) => p.group === g).length}</span></summary>
          <div class="pal-grid" role="radiogroup" aria-label=${o.t(`palette.group_${g}`)}>
            ${g === "dark"
              ? tile({
                  id: "default",
                  label: o.t("palette.default"),
                  checked: !usesPalette,
                  preview: html`<span class="pal-card pal-default">↺</span>`,
                  onClick: () => o.setStyle(applyPalette(o.style, undefined)),
                })
              : ""}
            ${PALETTES.filter((p) => p.group === g).map((p) =>
              tile({
                id: p.id,
                label: paletteName(p, o.t),
                checked: active?.id === p.id,
                preview: preview(p),
                onClick: () => o.setStyle(applyPalette(o.style, p)),
              }),
            )}
          </div>
          </details>
        `,
      )}
    </div>
  `;
}
