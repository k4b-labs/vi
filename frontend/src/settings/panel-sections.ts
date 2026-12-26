// Obsah záložek Nastavení Vi (Vzhled, Tvar a písmo, Ovládací prvky, Efekty). Každá volba je
// dlaždice s náhledem („ne jen seznam vypínačů“), podrobné hodnoty jsou v rozbalovacím
// bloku „Podrobně“ (režim Pokročilý z DESIGN.md). Vše pracuje s návrhem vrstvy (draft), uloží
// se až tlačítkem Uložit.
import { plainRange } from "../parts/slider";
import { html, nothing, type TemplateResult } from "lit";
import { TOKEN_DEFAULTS, type TokenName } from "../tokens/tokens";
import { renderPalettes } from "../editor/palettes";
import { PALETTE_KEYS } from "../tokens/palettes";
import { renderIconSettings } from "../editor/icon-settings";
import { renderControlSettings } from "../editor/control-settings";
import { shadowField, tokenField } from "../editor/fields";
import { isLocalUrl } from "../tokens/page-bg";
import { renderGlassSettings } from "../editor/glass-settings";
import { currentBackground, getTokens } from "../tokens/engine";
import { glassInfo } from "../tokens/readable";
import type { TokenValues } from "../tokens/tokens";

export interface PanelCtx {
  draft: Record<string, string>;
  /** Hodnota, která platí bez návrhu (u mého vzhledu výchozí vzhled, jinak vestavěná). */
  inherited: (n: TokenName) => string;
  t: (key: string, vars?: Record<string, string>) => string;
  set: (next: Record<string, string>) => void;
  /** Při úpravě výchozího vzhledu: můj vzhled, který má u mě přednost. */
  mine?: Record<string, string>;
  editMine?: () => void;
}

/** Upozornění, že volbu výchozího vzhledu u mě přebíjí můj vzhled (jinak změna „nic nedělá“, O260, O262). */
const mineWins = (c: PanelCtx, names: readonly string[]) =>
  c.mine && names.some((n) => c.mine?.[n] !== undefined)
    ? html`<div class="row mine-wins"><span class="hint warn">${c.t("panel2.mine_wins")}</span><button type="button" class="pill" @click=${c.editMine}>${c.t("layers.mine")}</button></div>`
    : nothing;

/** Nastaví nebo smaže (undefined) několik tokenů najednou. */
function patch(c: PanelCtx, values: Partial<Record<TokenName, string | undefined>>): void {
  const next = { ...c.draft };
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined) delete next[k];
    else next[k] = v;
  }
  c.set(next);
}

const now = (c: PanelCtx, n: TokenName) => c.draft[n] ?? c.inherited(n);

/** Dlaždice volby s náhledem. */
function choice(o: { label: string; hint?: string; checked: boolean; preview?: TemplateResult; onClick: () => void }): TemplateResult {
  return html`<button type="button" role="radio" class="tile" aria-checked=${o.checked ? "true" : "false"} @click=${o.onClick}>
    ${o.preview ? html`<span class="tile-prev" aria-hidden="true">${o.preview}</span>` : nothing}
    <span class="tile-name">${o.label}</span>
    ${o.hint ? html`<span class="tile-hint">${o.hint}</span>` : nothing}
  </button>`;
}

/** undefined = výchozí hodnota Vi; když výchozí vzhled domu nastavuje jinou, musí se zapsat výslovně. */
function resolved(c: PanelCtx, tokens: Partial<Record<TokenName, string | undefined>>): Partial<Record<TokenName, string | undefined>> {
  return Object.fromEntries(
    Object.entries(tokens).map(([k, v]) => {
      const def = TOKEN_DEFAULTS[k as TokenName];
      return [k, v ?? (c.inherited(k as TokenName) === def ? undefined : def)];
    }),
  );
}

/** Skupina dlaždic: předvolba = sada tokenů; vybraná je ta, jejíž hodnoty platí. */
function presets<T extends string>(
  c: PanelCtx,
  label: string,
  items: { id: T; tokens: Partial<Record<TokenName, string | undefined>>; preview?: TemplateResult; hint?: string }[],
): TemplateResult {
  const active = items.find((p) =>
    Object.entries(p.tokens).every(([k, v]) => (now(c, k as TokenName) === (v ?? TOKEN_DEFAULTS[k as TokenName]))),
  );
  return html`<div class="tiles" role="radiogroup" aria-label=${label}>
    ${items.map((p) =>
      choice({ label: c.t(`panel2.${p.id}`), hint: p.hint, checked: active?.id === p.id, preview: p.preview, onClick: () => patch(c, resolved(c, p.tokens)) }),
    )}
  </div>`;
}

const field = (c: PanelCtx, name: TokenName) =>
  name.startsWith("shadow-")
    ? shadowField({ label: c.t(`token.${name}`), value: c.draft[name], inherited: c.inherited(name), t: c.t, onChange: (v) => patch(c, { [name]: v }) })
    : tokenField({
        name,
        label: c.t(`token.${name}`),
        value: c.draft[name],
        inherited: c.inherited(name),
        color: name.startsWith("color-") || name === "glow-aura-color",
        t: c.t,
        onChange: (v) => patch(c, { [name]: v }),
      });

/** Rozbalovací „Podrobně“ s poli tokenů. */
const details = (c: PanelCtx, names: TokenName[]) => html`<details class="subsec">
  <summary><span>${c.t("panel2.details")}</span></summary>
  <div class="group">${names.map((n) => field(c, n))}</div>
</details>`;

const block = (title: string, hint: string, body: TemplateResult) => html`<section class="block">
  ${title ? html`<h2>${title}</h2>` : nothing}
  ${hint ? html`<p class="hint">${hint}</p>` : nothing}
  ${body}
</section>`;

// ---------- Vzhled: palety, povrch, pozadí ----------

/** Přechody pozadí z barev palety (akcenty), tmavé i světlé. */
const GRADIENTS: { id: string; value: string }[] = [
  {
    id: "bg_glow",
    value:
      "radial-gradient(60% 50% at 12% 8%, color-mix(in srgb, var(--vi-color-accent-1) 40%, transparent), transparent 70%), radial-gradient(55% 50% at 90% 30%, color-mix(in srgb, var(--vi-color-accent-2) 35%, transparent), transparent 70%), radial-gradient(60% 55% at 50% 100%, color-mix(in srgb, var(--vi-color-accent-3) 30%, transparent), transparent 70%), #10121a",
  },
  { id: "bg_night", value: "radial-gradient(120% 70% at 10% 0%, #3a2a4a 0%, #1b2430 45%, #0f1a1e 100%)" },
  { id: "bg_evening", value: "linear-gradient(160deg, #1d2333 0%, #2b2420 55%, #3a2a1e 100%)" },
  // Další barevné přechody (27. 11. 2026: „Mlha a Svítání jsou skoro bílé, chce to víc možností“).
  { id: "bg_violet", value: "radial-gradient(55% 45% at 20% 25%, #c0307a 0%, transparent 70%), radial-gradient(50% 45% at 85% 75%, #6a2bd1 0%, transparent 70%), linear-gradient(135deg, #17142a 0%, #3a1840 55%, #12101e 100%)" },
  { id: "bg_aurora", value: "radial-gradient(60% 40% at 25% 15%, #1fb58f 0%, transparent 70%), radial-gradient(55% 45% at 80% 35%, #5b3fd6 0%, transparent 70%), linear-gradient(170deg, #071a24 0%, #0d1530 60%, #090b18 100%)" },
  { id: "bg_ocean", value: "radial-gradient(60% 50% at 80% 10%, #1e88e5 0%, transparent 70%), radial-gradient(50% 45% at 15% 85%, #00acc1 0%, transparent 70%), linear-gradient(160deg, #06142a 0%, #0a2340 55%, #051020 100%)" },
  { id: "bg_sunset", value: "radial-gradient(60% 45% at 85% 15%, #ff8a3a 0%, transparent 70%), radial-gradient(55% 50% at 15% 80%, #d6336c 0%, transparent 70%), linear-gradient(160deg, #2a1230 0%, #3d1726 55%, #1a0d1a 100%)" },
  { id: "bg_forest", value: "radial-gradient(55% 45% at 20% 20%, #3f8f4a 0%, transparent 70%), radial-gradient(50% 45% at 85% 80%, #8a7a2e 0%, transparent 70%), linear-gradient(160deg, #0c1a12 0%, #13261a 55%, #0a120c 100%)" },
  { id: "bg_graphite", value: "radial-gradient(70% 50% at 30% 0%, #3a3f4a 0%, transparent 70%), linear-gradient(160deg, #1c1f26 0%, #121419 100%)" },
  { id: "bg_mist", value: "linear-gradient(160deg, #e8edf3 0%, #f4efe9 55%, #e3e9df 100%)" },
  { id: "bg_peach", value: "radial-gradient(55% 45% at 85% 15%, #ffc6a8 0%, transparent 70%), radial-gradient(50% 45% at 15% 85%, #ffd6e7 0%, transparent 70%), linear-gradient(160deg, #fff4ec 0%, #fbe9ef 100%)" },
  { id: "bg_sky", value: "radial-gradient(60% 50% at 80% 10%, #a9d4ff 0%, transparent 70%), radial-gradient(50% 45% at 15% 85%, #c7f0e8 0%, transparent 70%), linear-gradient(160deg, #eef6ff 0%, #e9f4f2 100%)" },
  { id: "bg_lavender", value: "radial-gradient(55% 45% at 20% 20%, #d9c8ff 0%, transparent 70%), radial-gradient(50% 45% at 85% 80%, #ffd0e6 0%, transparent 70%), linear-gradient(160deg, #f5f0ff 0%, #fbeff6 100%)" },
  {
    id: "bg_dawn",
    value:
      "radial-gradient(55% 45% at 85% 10%, color-mix(in srgb, var(--vi-color-accent-3) 35%, transparent), transparent 70%), linear-gradient(160deg, #f6f1ea 0%, #eef3f8 100%)",
  },
];

type BgKind = "theme" | "color" | "gradient" | "image";
const bgKind = (v: string | undefined): BgKind =>
  !v || v === "none" ? "theme" : /url\(/i.test(v) ? "image" : /gradient\(/i.test(v) ? "gradient" : "color";
const imagePath = (v: string | undefined) => /url\(\s*['"]?([^'")]*)/i.exec(v ?? "")?.[1] ?? "";

function background(c: PanelCtx): TemplateResult {
  const v = c.draft["page-bg"] ?? (c.inherited("page-bg") !== "none" ? c.inherited("page-bg") : undefined);
  const kind = bgKind(v);
  const set = (bg: string | undefined) => patch(c, { "page-bg": bg });
  const kinds: { id: BgKind; preview: string; value: () => string | undefined }[] = [
    // „none“ výslovně: prázdná hodnota by převzala obrázek z výchozího vzhledu (nešlo kliknout).
    { id: "theme", preview: "var(--primary-background-color, #111)", value: () => "none" },
    { id: "color", preview: "#1b2430", value: () => "#1b2430" },
    { id: "gradient", preview: GRADIENTS[0].value, value: () => GRADIENTS[0].value },
    { id: "image", preview: "repeating-linear-gradient(45deg, #555 0 6px, #666 6px 12px)", value: () => 'url("/local/vi/pozadi.jpg")' },
  ];
  const path = imagePath(v);
  const dim = Number(now(c, "page-bg-dim")) || 0;
  return html`
    <div class="tiles" role="radiogroup" aria-label=${c.t("panel2.background")}>
      ${kinds.map((k) =>
        choice({
          label: c.t(`panel2.bg_${k.id}`),
          checked: kind === k.id,
          preview: html`<span class="swatch-big" style="background:${k.preview}"></span>`,
          onClick: () => (kind === k.id ? undefined : set(k.value())),
        }),
      )}
    </div>
    ${kind === "color"
      ? tokenField({ name: "page-bg", label: c.t("panel2.bg_color"), value: v, inherited: "#1b2430", color: true, t: c.t, onChange: (x) => set(x) })
      : nothing}
    ${kind === "gradient"
      ? html`<div class="tiles small" role="radiogroup" aria-label=${c.t("panel2.bg_gradient")}>
          ${GRADIENTS.map((g) =>
            choice({
              label: c.t(`panel2.${g.id}`),
              checked: v === g.value,
              preview: html`<span class="swatch-big" style="background:${g.value}"></span>`,
              onClick: () => set(g.value),
            }),
          )}
        </div>`
      : nothing}
    ${kind === "image"
      ? html`<div class="field">
          <label class="label" for="vi-bg-image">${c.t("panel2.bg_image_path")}</label>
          <input
            id="vi-bg-image"
            type="text"
            spellcheck="false"
            .value=${path}
            placeholder="/local/vi/pozadi.jpg"
            @change=${(e: Event) => {
              const p = (e.target as HTMLInputElement).value.trim().replace(/["'()\\]/g, "");
              set(p ? `url("${p}")` : undefined);
            }}
          />
          <span class="hint ${v && !isLocalUrl(v) ? "warn" : ""}">${c.t(v && !isLocalUrl(v) ? "panel2.bg_image_local" : "panel2.bg_image_hint")}</span>
        </div>`
      : nothing}
    ${kind !== "theme"
      ? html`<div class="field">
          <label class="label" for="vi-bg-dim">${c.t("panel2.bg_dim")}: ${Math.round(dim * 100)} %</label>
          ${plainRange({
            id: "vi-bg-dim",
            min: 0,
            max: 80,
            step: 5,
            value: Math.round(dim * 100),
            onCommit: (v) => patch(c, { "page-bg-dim": v > 0 ? String(v / 100) : undefined }),
          })}
        </div>`
      : nothing}
  `;
}

export function renderLookTab(c: PanelCtx): TemplateResult {
  const glass = now(c, "glass-mode") === "glass";
  const surfacePrev = (mode: "solid" | "glass") =>
    html`<span class="surf ${mode}"><span class="surf-card"></span></span>`;
  return html`
    ${block("", "", html`${renderPalettes({ style: c.draft, t: c.t, setStyle: c.set })}${mineWins(c, PALETTE_KEYS)}`)}
    ${block(
      c.t("surface.title"),
      c.t("surface.hint"),
      html`
        <div class="tiles" role="radiogroup" aria-label=${c.t("surface.title")}>
          ${(["solid", "glass"] as const).map((m) =>
            choice({
              label: c.t(`surface.${m}`),
              hint: c.t(`panel2.surface_${m}_hint`),
              checked: (m === "glass") === glass,
              preview: surfacePrev(m),
              onClick: () => patch(c, { "glass-mode": m === "solid" && c.inherited("glass-mode") === "solid" ? undefined : m }),
            }),
          )}
        </div>
        <div class="group">${renderGlassSettings({
          get: (n) => c.draft[n] as string | undefined,
          inherited: (n) => c.inherited(n),
          set: (p) => patch(c, p),
          t: c.t,
          info: glassInfo({ ...getTokens(), ...c.draft } as TokenValues, currentBackground()),
        })}</div>
      `,
    )}
    ${block(c.t("panel2.background"), c.t("panel2.background_hint"), html`${background(c)}${mineWins(c, ["page-bg"])}`)}
    ${block(
      c.t("panel2.ha_theme"),
      c.t("panel2.ha_theme_hint"),
      html`${presets(c, c.t("panel2.ha_theme"), [
        { id: "ha_theme_off", tokens: { "ha-theme": undefined } },
        { id: "ha_theme_on", tokens: { "ha-theme": "on" } },
      ])}${mineWins(c, ["ha-theme"])}`,
    )}
    ${block(
      c.t("panel2.colors"),
      c.t("panel2.colors_hint"),
      details(c, [
        "color-accent-1",
        "color-accent-2",
        "color-accent-3",
        "color-text",
        "color-text-muted",
        "color-surface-base",
        "color-surface-1",
        "color-panel",
        "color-border",
        "status-on",
        "status-warn",
        "status-crit",
      ]),
    )}
  `;
}

// ---------- Tvar a písmo ----------

const shapePrev = (r: number) => html`<span class="shape" style="border-radius:${r}px"></span>`;
const FONT_SIZES: TokenName[] = ["font-size-title", "font-size-status", "font-size-body", "font-size-small", "font-size-value", "font-size-unit"];
const scaled = (k: number) =>
  Object.fromEntries(FONT_SIZES.map((n) => [n, k === 1 ? undefined : `${Math.round(parseFloat(TOKEN_DEFAULTS[n]) * k)}px`])) as Partial<
    Record<TokenName, string | undefined>
  >;

/**
 * Hustota plynule (koment O56, 21. 12. 2026): posuvník 0–100, body 25 / 50 / 75 = Kompaktní / Normální /
 * Prostorná, okraje o 15 % hustší než Kompaktní a o 15 % prostornější než Prostorná.
 */
const DENSITY: Record<"space-card" | "space-gap" | "space-section" | "space-row", number[]> = {
  "space-card": [13 * 0.85, 13, 18, 24, 24 * 1.15],
  "space-gap": [10 * 0.85, 10, 14, 18, 18 * 1.15],
  "space-section": [12 * 0.85, 12, 16, 20, 20 * 1.15],
  "space-row": [9 * 0.85, 9, 12, 15, 15 * 1.15],
};
const densityAt = (pos: number, a: number[]): number => {
  const x = Math.max(0, Math.min(100, pos)) / 25;
  const i = Math.min(3, Math.floor(x));
  return a[i] + (a[i + 1] - a[i]) * (x - i);
};
function densitySlider(c: PanelCtx): TemplateResult {
  const card = parseFloat(now(c, "space-card")) || 18;
  const a = DENSITY["space-card"];
  let pos = 50;
  for (let i = 0; i < 4; i++) if (card >= a[i] && card <= a[i + 1]) pos = (i + (card - a[i]) / (a[i + 1] - a[i])) * 25;
  if (card < a[0]) pos = 0;
  if (card > a[4]) pos = 100;
  pos = Math.round(pos / 5) * 5;
  return html`<div class="field">
    <label class="label" for="vi-density">${c.t("panel2.density_fine")}: ${Math.round((card / 18) * 100)} %</label>
    ${plainRange({
      id: "vi-density",
      min: 0,
      max: 100,
      step: 5,
      list: "vi-density-marks",
      value: pos,
      onCommit: (p) => {
        const px = (n: number) => `${Math.round(n * 2) / 2}px`;
        patch(
          c,
          resolved(c, Object.fromEntries(Object.entries(DENSITY).map(([k, arr]) => [k, p === 50 ? undefined : px(densityAt(p, arr))])) as Partial<Record<TokenName, string | undefined>>),
        );
      },
    })}
    <datalist id="vi-density-marks"><option value="25"></option><option value="50"></option><option value="75"></option></datalist>
  </div>`;
}

export function renderShapeTab(c: PanelCtx): TemplateResult {
  return html`
    ${block(
      c.t("panel2.shape"),
      c.t("panel2.shape_hint"),
      presets(c, c.t("panel2.shape"), [
        { id: "shape_square", preview: shapePrev(4), tokens: { "radius-card": "8px", "radius-panel": "6px", "radius-tile": "6px", "radius-slider": "6px", "radius-row": "4px" } },
        { id: "shape_soft", preview: shapePrev(10), tokens: { "radius-card": "18px", "radius-panel": "12px", "radius-tile": "12px", "radius-slider": "10px", "radius-row": "8px" } },
        { id: "shape_round", preview: shapePrev(16), tokens: { "radius-card": undefined, "radius-panel": undefined, "radius-tile": undefined, "radius-slider": undefined, "radius-row": undefined } },
        { id: "shape_pill", preview: shapePrev(26), tokens: { "radius-card": "40px", "radius-panel": "26px", "radius-tile": "28px", "radius-slider": "24px", "radius-row": "20px" } },
      ]),
    )}
    ${block(
      c.t("panel2.density"),
      c.t("panel2.density_hint"),
      html`${presets(c, c.t("panel2.density"), [
        { id: "density_compact", tokens: { "space-card": "13px", "space-gap": "10px", "space-section": "12px", "space-row": "9px" } },
        { id: "density_normal", tokens: { "space-card": undefined, "space-gap": undefined, "space-section": undefined, "space-row": undefined } },
        { id: "density_airy", tokens: { "space-card": "24px", "space-gap": "18px", "space-section": "20px", "space-row": "15px" } },
      ])}${densitySlider(c)}`,
    )}
    ${block(
      c.t("panel2.border"),
      "",
      presets(c, c.t("panel2.border"), [
        { id: "border_none", tokens: { "border-width": "0px" } },
        { id: "border_thin", tokens: { "border-width": undefined } },
        { id: "border_bold", tokens: { "border-width": "2px" } },
      ]),
    )}
    ${block(
      c.t("panel2.font"),
      c.t("panel2.font_hint"),
      html`
        ${presets(c, c.t("panel2.font"), [
          { id: "font_ha", tokens: { "font-body": undefined }, preview: html`<span class="font-prev">Aa</span>` },
          { id: "font_system", tokens: { "font-body": "system-ui, 'Segoe UI', Roboto, sans-serif" }, preview: html`<span class="font-prev" style="font-family:system-ui, 'Segoe UI', Roboto, sans-serif">Aa</span>` },
          { id: "font_rounded", tokens: { "font-body": "ui-rounded, 'SF Pro Rounded', 'Nunito', 'Varela Round', system-ui, sans-serif" }, preview: html`<span class="font-prev" style="font-family:ui-rounded, 'Nunito', 'Varela Round', system-ui, sans-serif">Aa</span>` },
          { id: "font_serif", tokens: { "font-body": "Georgia, 'Times New Roman', serif" }, preview: html`<span class="font-prev" style="font-family:Georgia, serif">Aa</span>` },
          { id: "font_narrow", tokens: { "font-body": "'Roboto Condensed', 'Arial Narrow', sans-serif-condensed, sans-serif" }, preview: html`<span class="font-prev" style="font-family:'Roboto Condensed', 'Arial Narrow', sans-serif">Aa</span>` },
        ])}
        <p class="group-title">${c.t("panel2.font_size")}</p>
        ${presets(c, c.t("panel2.font_size"), [
          { id: "size_small", tokens: scaled(0.9) },
          { id: "size_normal", tokens: scaled(1) },
          { id: "size_large", tokens: scaled(1.15) },
        ])}
      `,
    )}
    ${block(
      c.t("editor.status_dot"),
      c.t("panel2.status_dot_hint"),
      presets(c, c.t("editor.status_dot"), [
        { id: "haptic_on", tokens: { "dot-visible": undefined } },
        { id: "haptic_off", tokens: { "dot-visible": "none" } },
      ]),
    )}
    ${block(
      c.t("panel2.shape_details"),
      "",
      details(c, ["radius-card", "radius-panel", "radius-tile", "radius-slider", "border-width", "space-card", "space-gap", "font-body", ...FONT_SIZES, "font-weight-title", "font-weight-number"]),
    )}
  `;
}

// ---------- Ovládací prvky a ikony ----------

export function renderControlsTab(c: PanelCtx): TemplateResult {
  return html`
    ${block(
      c.t("looks.title"),
      c.t("looks.hint"),
      html`<div class="group">${renderControlSettings({ style: c.draft, inherited: c.inherited, t: c.t, setStyle: c.set })}</div>`,
    )}
    ${block(
      c.t("panel.icons_title"),
      c.t("panel.icons_hint"),
      html`<div class="group">${renderIconSettings({ style: c.draft, inherited: c.inherited, t: c.t, setStyle: c.set })}</div>`,
    )}
  `;
}

// ---------- Chování: výchozí hodnoty pro všechny karty (karta s vlastním nastavením má přednost) ----------

export function renderBehaviorTab(c: PanelCtx): TemplateResult {
  return html`
    ${block(
      c.t("panel2.confirm"),
      c.t("panel2.confirm_hint"),
      presets(c, c.t("panel2.confirm"), [
        { id: "confirm_card", tokens: { "confirm-sensitive": undefined } },
        { id: "confirm_always", tokens: { "confirm-sensitive": "always" } },
      ]),
    )}
    ${block(
      c.t("panel2.touch"),
      c.t("panel2.touch_hint"),
      presets(c, c.t("panel2.touch"), [
        { id: "touch_normal", tokens: { "size-touch": undefined } },
        { id: "touch_large", tokens: { "size-touch": "52px" } },
      ]),
    )}
    ${block(
      c.t("panel2.haptic"),
      c.t("panel2.haptic_hint"),
      presets(c, c.t("panel2.haptic"), [
        { id: "haptic_off", tokens: { "motion-haptic": undefined } },
        { id: "haptic_on", tokens: { "motion-haptic": "on" } },
      ]),
    )}
  `;
}

// ---------- Efekty: stín, záře, pohyb ----------

const shadowPrev = (s: string) => html`<span class="shadow-prev" style="box-shadow:${s}"></span>`;

export function renderEffectsTab(c: PanelCtx): TemplateResult {
  const SH = {
    none: "none",
    low: "0 4px 12px rgba(0, 0, 0, 0.22)",
    mid: TOKEN_DEFAULTS["shadow-card"],
    high: "0 22px 54px rgba(0, 0, 0, 0.5)",
  };
  return html`
    ${block(
      c.t("panel2.shadow"),
      c.t("panel2.shadow_hint"),
      html`${presets(c, c.t("panel2.shadow"), [
        { id: "shadow_none", tokens: { "shadow-card": SH.none }, preview: shadowPrev(SH.none) },
        { id: "shadow_low", tokens: { "shadow-card": SH.low }, preview: shadowPrev(SH.low) },
        { id: "shadow_mid", tokens: { "shadow-card": undefined }, preview: shadowPrev(SH.mid) },
        { id: "shadow_high", tokens: { "shadow-card": SH.high }, preview: shadowPrev(SH.high) },
      ])}
      ${details(c, ["shadow-card"])}`,
    )}
    ${block(
      c.t("panel2.aura"),
      c.t("panel2.aura_hint"),
      html`${presets(c, c.t("panel2.aura"), [
        { id: "aura_off", tokens: { "glow-aura-opacity": undefined } },
        { id: "aura_soft", tokens: { "glow-aura-opacity": "0.35" } },
        { id: "aura_strong", tokens: { "glow-aura-opacity": "0.75" } },
      ])}
      ${Number(now(c, "glow-aura-opacity")) > 0
        ? html`<p class="group-title">${c.t("panel2.aura_animation")}</p>
            ${presets(c, c.t("panel2.aura_animation"), [
              { id: "anim_none", tokens: { "glow-aura-animation": undefined } },
              { id: "anim_pulse", tokens: { "glow-aura-animation": "pulse" } },
              { id: "anim_breathe", tokens: { "glow-aura-animation": "breathe" } },
            ])}
            ${details(c, ["glow-aura-color", "glow-aura-size", "glow-aura-speed"])}`
        : nothing}`,
    )}
    ${block(
      c.t("panel2.corner"),
      c.t("panel2.corner_hint"),
      presets(c, c.t("panel2.corner"), [
        { id: "corner_off", tokens: { "glow-corner-opacity": "0" } },
        { id: "corner_soft", tokens: { "glow-corner-opacity": undefined } },
        { id: "corner_strong", tokens: { "glow-corner-opacity": "0.6" } },
      ]),
    )}
    ${block(
      c.t("panel2.motion"),
      c.t("panel2.motion_hint"),
      presets(c, c.t("panel2.motion"), [
        { id: "motion_slow", tokens: { "motion-fast": "200ms", "motion-base": "400ms", "motion-slow": "800ms" } },
        { id: "motion_normal", tokens: { "motion-fast": undefined, "motion-base": undefined, "motion-slow": undefined } },
        { id: "motion_fast", tokens: { "motion-fast": "80ms", "motion-base": "150ms", "motion-slow": "300ms" } },
        { id: "motion_off", tokens: { "motion-fast": "0ms", "motion-base": "0ms", "motion-slow": "0ms" } },
      ]),
    )}
  `;
}
