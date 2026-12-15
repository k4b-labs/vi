// Sekce Vzhled v editoru každé karty: přepínač „Převzít výchozí vzhled“ (hlavní a podskupiny
// Barvy, Tvar, Písmo, Efekty). Zapnutí smaže vlastní hodnoty skupiny; vypnutí ukáže pole,
// u každého je vidět hodnota z Nastavení Vi (výchozí vzhled a můj vzhled).
import { html, nothing, type TemplateResult } from "lit";
import { TOKEN_DEFAULTS, cssVar, tokenGroup, type TokenGroup, type TokenName } from "../tokens/tokens";
import { limitFor } from "../tokens/limits";
import { entityField, segmentedField, selectField, shadowField, switchField, textField, tokenField } from "./fields";
import type { AuraConfig } from "../core/card-base";
import { renderPalettes } from "./palettes";
import { renderIconSettings } from "./icon-settings";
import { renderControlSettings, type ControlSettingsOptions, type SliderTarget } from "./control-settings";
import type { HomeAssistant } from "../core/types";
import { renderGlassSettings } from "./glass-settings";
import { currentBackground, getTokens } from "../tokens/engine";
import { glassInfo } from "../tokens/readable";
import type { TokenValues } from "../tokens/tokens";

/** Tokeny skla mají vlastní posuvníky (editor/glass-settings.ts). */
const GLASS_TOKENS: string[] = ["glass-mode", "glass-floor", "glass-blur", "glass-saturate", "glass-floor-safe", "glass-floor-auto", "glass-surface-k", "glass-under-k"];

export const APPEARANCE_FIELDS: Record<TokenGroup, TokenName[]> = {
  colors: ["color-accent-1", "color-accent-2", "color-accent-3", "color-text", "color-panel", "color-border", "color-selected", "color-on-selected"],
  shape: ["radius-card", "radius-panel", "radius-preset", "border-width"],
  font: ["font-size-title", "font-size-status", "font-size-body", "font-size-value", "font-size-dialog", "font-weight-title"],
  effects: ["glass-blur", "glow-corner-opacity", "shadow-card"],
  // Ikony mají vlastní vykreslení (editor/icon-settings.ts); seznam slouží jen pro úplnost.
  icons: ["size-tile", "icon-scale", "color-tile", "color-lamp", "glow-opacity"],
  // Posuvníky mají vlastní vykreslení (editor/control-settings.ts): galerie vzhledů a úpravy.
  controls: ["size-slider", "size-dial-stroke"],
  // Přepínače mají vlastní vykreslení (editor/control-settings.ts, jen část „switch“).
  switches: ["switch-style"],
  graph: ["graph-color", "graph-line-width", "graph-fill-opacity", "graph-height", "graph-axis-size", "graph-stats-size"],
};
export const GROUPS = Object.keys(APPEARANCE_FIELDS) as TokenGroup[];

/**
 * Pole skupiny: hlavní pole a navíc každý token skupiny, který je ve vlastním vzhledu nastavený
 * (typicky z vybrané palety: povrch skla, dráha posuvníku, okraje…). Hodnoty palety tak zůstanou
 * předvyplněné a jde upravit i detail (21. 11. 2026).
 */
export function fieldsOf(group: TokenGroup, style: Record<string, string> | undefined): TokenName[] {
  const main = APPEARANCE_FIELDS[group];
  const order = Object.keys(TOKEN_DEFAULTS) as TokenName[];
  const extra = order.filter(
    (n) => style?.[n] !== undefined && tokenGroup(n) === group && !main.includes(n),
  );
  return [...main, ...extra];
}

/** Hodnota, kterou by karta měla bez vlastního vzhledu (Nastavení Vi, jinak vestavěná). */
export function inheritedValue(name: TokenName): string {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(cssVar(name)).trim();
    if (v) return v;
  } catch {
    // mimo prohlížeč
  }
  return TOKEN_DEFAULTS[name];
}

export function groupHasCustom(style: Record<string, string> | undefined, group: TokenGroup): boolean {
  return Object.keys(style ?? {}).some((k) => tokenGroup(k as TokenName) === group);
}

/** Smaže z vlastního vzhledu tokeny skupiny (nebo všech skupin). */
export function withoutGroup(style: Record<string, string> | undefined, group?: TokenGroup): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(style ?? {})) {
    if (group ? tokenGroup(k as TokenName) !== group : !tokenGroup(k as TokenName)) out[k] = v;
  }
  return out;
}

/** Animace záře kolem karty (core/card-styles.ts). */
const AURA_ANIMATIONS = ["none",  "pulse",  "breathe",  "blink",  "strobe",  "double",  "triple",  "flicker",  "heartbeat"];

/**
 * Blok „Záře kolem karty“ (DESIGN.md, Nastavení Vi bod 14): podle výchozího / zapnuto / vypnuto,
 * kdy svítí, entita výstrahy, barva, šířka, intenzita, animace a rychlost.
 */
export function renderAura(o: {
  hass?: HomeAssistant;
  /** Hlavní entita karty (pro „Co porovnat“ u pravidel bez vlastní entity). */
  entity?: string;
  aura: AuraConfig | undefined;
  style: Record<string, string> | undefined;
  t: (key: string, vars?: Record<string, string>) => string;
  setAura: (a: AuraConfig | undefined) => void;
  setStyle: (style: Record<string, string>) => void;
}): TemplateResult {
  const mode = o.aura?.mode ?? "default";
  const own = mode !== "default";
  const setToken = (name: TokenName, v: string | undefined) => {
    const next = { ...(o.style ?? {}) };
    if (v === undefined) delete next[name];
    else next[name] = v;
    o.setStyle(next);
  };
  const token = (name: TokenName, color = false) =>
    tokenField({ name, label: o.t(`token.${name}`), value: o.style?.[name], inherited: inheritedValue(name), color, t: o.t, onChange: (v) => setToken(name, v) });
  const when = o.aura?.when ?? "always";
  // (23. 11. 2026): přepínač „převzít výchozí“ jako u ostatních skupin, pak Zapnuto | Vypnuto.
  return html`
    ${switchField({
      label: o.t("editor.aura_inherit"),
      checked: !own,
      onChange: (inherit) => o.setAura({ ...(o.aura ?? {}), mode: inherit ? undefined : "on" }),
    })}
    ${own
      ? segmentedField<"on" | "off">({
          label: "",
          value: mode as "on" | "off",
          options: [
            { value: "on", label: o.t("editor.aura_on") },
            { value: "off", label: o.t("editor.aura_off") },
          ],
          onChange: (m) => o.setAura({ ...(o.aura ?? {}), mode: m }),
        })
      : nothing}
    ${mode === "on"
      ? html`<div class="group">
          ${segmentedField<"always" | "on" | "alert" | "state">({
            label: o.t("editor.aura_when"),
            value: when,
            options: [
              { value: "always", label: o.t("editor.aura_always") },
              { value: "on", label: o.t("editor.aura_when_on") },
              { value: "alert", label: o.t("editor.aura_alert") },
              { value: "state", label: o.t("editor.aura_by_state") },
            ],
            onChange: (w) => o.setAura({ ...(o.aura ?? {}), when: w === "always" ? undefined : w }),
          })}
          ${when === "alert"
            ? html`${entityField({ hass: o.hass, label: o.t("editor.aura_entity"), value: o.aura?.entity, onChange: (v) => o.setAura({ ...(o.aura ?? {}), entity: v }) })}
              ${textField({ label: o.t("editor.aura_state"), value: o.aura?.state, placeholder: "on", onChange: (v) => o.setAura({ ...(o.aura ?? {}), state: v }) })}`
            : nothing}
          ${when === "state" ? html`<span class="hint">${o.t("editor.aura_by_state_hint")}</span>` : nothing}
          ${token("glow-aura-color", true)} ${token("glow-aura-size")} ${token("glow-aura-opacity")}
          ${when === "state" ? nothing : selectField({
            label: o.t("token.glow-aura-animation"),
            value: o.style?.["glow-aura-animation"] ?? "none",
            options: AURA_ANIMATIONS.map((a) => ({ value: a, label: o.t(`editor.anim_${a}`) })),
            onChange: (v) => setToken("glow-aura-animation", v === "none" ? undefined : v),
          })}
          ${when !== "state" && o.style?.["glow-aura-animation"] ? token("glow-aura-speed") : nothing}
        </div>`
      : nothing}
  `;
}

/** Název skupiny pro záhlaví panelu („Barvy: převzít výchozí“ → „Barvy“). */
const groupName = (t: (key: string) => string, g: TokenGroup) => t(`editor.inherit_${g}`).split(/\s*:/)[0];

export function renderAppearance(o: {
  style: Record<string, string> | undefined;
  /** Skupiny, které uživatel otevřel k úpravám (i bez zatím vyplněných hodnot). */
  editing: Set<TokenGroup>;
  t: (key: string, vars?: Record<string, string>) => string;
  setStyle: (style: Record<string, string>) => void;
  setEditing: (groups: Set<TokenGroup>) => void;
  /** Volby karty na začátku skupiny (Ikony: ikona a obrázek karty), vždy vidět. */
  extra?: Partial<Record<TokenGroup, TemplateResult>>;
  /** Volby karty na konci skupiny, vždy vidět (Efekty: záře kolem karty). */
  extraAfter?: Partial<Record<TokenGroup, TemplateResult>>;
  /** Vlastní obsah skupiny místo polí tokenů (Písmo: texty karty jednotlivě). */
  groupBody?: Partial<Record<TokenGroup, TemplateResult>>;
  /** Části v Posuvnících (kruhový ovladač a knoflík jen u kruhového posuvníku). */
  controlParts?: ("slider" | "dial" | "disc")[];
  /** Volby karty v „Upravit tvar a barvy“ jednotlivých posuvníků (tloušťka, popisky). */
  partExtra?: Partial<Record<string, TemplateResult>>;
  /** Skupina má vlastní volby i mimo tokeny (např. styl jednotlivého posuvníku). */
  groupCustom?: Partial<Record<TokenGroup, boolean>>;
  /** „Převzít výchozí“ smaže i tyto volby karty (převzít opravdu vše). */
  onInherit?: Partial<Record<TokenGroup, () => void>>;
  /** Posuvníky karty s vlastním stylem (editor/control-settings.ts). */
  sliderTargets?: SliderTarget[];
  /** Další oblouky kruhového ovladače (Termostat: Druhý oblouk). */
  dialTargets?: ControlSettingsOptions["dialTargets"];
  /** Skupiny, které karta má (Tlačítko: bez Posuvníků a Přepínačů); výchozí všechny. */
  groups?: TokenGroup[];
  /** Pole, která karta nemá (Tlačítko: panel a zaoblení předvoleb). */
  hide?: TokenName[];
}): TemplateResult {
  const customOf = (g: TokenGroup) => groupHasCustom(o.style, g) || o.editing.has(g) || o.groupCustom?.[g] === true;
  const groups = o.groups ?? GROUPS;
  const allInherit = groups.every((g) => !customOf(g));
  return html`
    ${switchField({
      label: o.t("editor.inherit_all"),
      checked: allInherit,
      hint: o.t("editor.inherit_hint"),
      onChange: (inherit) => {
        if (inherit) {
          o.setEditing(new Set());
          o.setStyle(withoutGroup(o.style));
          for (const f of Object.values(o.onInherit ?? {})) f?.();
        } else o.setEditing(new Set(groups));
      },
    })}
    <details class="subsec">
      <summary><span>${o.t("editor.palette")}</span></summary>
      ${renderPalettes({ style: o.style, t: o.t, setStyle: o.setStyle })}
    </details>
    ${groups.map((g) => {
      const custom = customOf(g);
      return html`<details class="subsec">
        <summary>
          <span>${groupName(o.t, g)}</span>
          <span class="badge ${custom ? "custom" : ""}">${o.t(custom ? "looks.badge_custom" : "looks.badge_default")}</span>
        </summary>
        ${switchField({
          label: o.t(`editor.inherit_${g}`),
          checked: !custom,
          onChange: (inherit) => {
            const next = new Set(o.editing);
            if (inherit) {
              next.delete(g);
              o.setEditing(next);
              o.setStyle(withoutGroup(o.style, g));
              o.onInherit?.[g]?.();
            } else {
              next.add(g);
              o.setEditing(next);
            }
          },
        })}
        ${custom && g === "icons" && !o.groupBody?.icons ? renderIconSettings({ style: o.style, inherited: inheritedValue, t: o.t, setStyle: o.setStyle, only: "style" }) : nothing}
        ${o.extra?.[g] ?? nothing}
        ${custom && o.groupBody?.[g]
          ? o.groupBody[g]
          : custom && g === "icons"
          ? html`<div class="group">${renderIconSettings({ style: o.style, inherited: inheritedValue, t: o.t, setStyle: o.setStyle, only: "rest" })}</div>`
          : custom && (g === "controls" || g === "switches")
          ? html`<div class="group">${renderControlSettings({ style: o.style, inherited: inheritedValue, t: o.t, setStyle: o.setStyle, sliderTargets: o.sliderTargets, dialTargets: o.dialTargets, parts: g === "switches" ? ["switch"] : (o.controlParts ?? ["slider", "dial", "disc"]), partExtra: o.partExtra })}</div>`
          : custom && o.groupBody?.[g]
          ? o.groupBody[g]
          : custom
          ? html`<div class="group">
              ${g === "effects"
                ? renderGlassSettings({
                    get: (n) => o.style?.[n],
                    inherited: (n) => inheritedValue(n),
                    set: (patch) => {
                      const next = { ...(o.style ?? {}) };
                      for (const [k, v] of Object.entries(patch)) {
                        if (v === undefined) delete next[k];
                        else next[k] = v;
                      }
                      o.setStyle(next);
                    },
                    t: o.t,
                    withMode: true,
                    info: glassInfo({ ...getTokens(), ...(o.style ?? {}) } as TokenValues, currentBackground()),
                  })
                : nothing}
              ${fieldsOf(g, o.style).filter((n) => !o.hide?.includes(n) && !GLASS_TOKENS.includes(n)).map((name) =>
                name.startsWith("shadow-")
                  ? shadowField({
                      label: o.t(`token.${name}`),
                      value: o.style?.[name],
                      inherited: inheritedValue(name),
                      t: o.t,
                      onChange: (v) => {
                        const next = { ...(o.style ?? {}) };
                        if (v === undefined) delete next[name];
                        else next[name] = v;
                        o.setStyle(next);
                      },
                    })
                  : tokenField({
                  name,
                  label: o.t(`token.${name}`),
                  value: o.style?.[name],
                  inherited: inheritedValue(name),
                  color: name.startsWith("color-") || limitFor(name as TokenName).kind === "color",
                  t: o.t,
                  onChange: (v) => {
                    const next = { ...(o.style ?? {}) };
                    if (v === undefined) delete next[name];
                    else next[name] = v;
                    o.setStyle(next);
                  },
                }),
              )}
            </div>`
          : nothing}
        ${o.extraAfter?.[g] ?? nothing}
      </details>`;
    })}
  `;
}
