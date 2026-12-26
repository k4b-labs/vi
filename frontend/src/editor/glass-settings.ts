// Nastavení skla (sdílený díl: Nastavení Vi → Povrch karet i editor karty → Vzhled → Efekty).
// 27. 11. 2026: průhlednost, rozostření a sytost posuvníky; průhlednost Auto podle pozadí.
// Průhlednost = 100 % − hustota spodní vrstvy skla (token glass-floor). Auto = Vi dopočítá jen
// tolik vrstvy, kolik je potřeba ke čtení na pozadí, které zná (tokens/readable.ts).
import { plainRange } from "../parts/slider";
import { html, nothing, type TemplateResult } from "lit";
import { segmentedField } from "./fields";

let uid = 0;

export interface GlassSettingsOptions {
  /** Vlastní hodnota tokenu (undefined = převzatá). */
  get: (name: "glass-mode" | "glass-floor" | "glass-blur" | "glass-saturate") => string | undefined;
  /** Převzatá hodnota (z Nastavení Vi nebo vestavěná). */
  inherited: (name: "glass-mode" | "glass-floor" | "glass-blur" | "glass-saturate") => string;
  set: (patch: Record<string, string | undefined>) => void;
  t: (key: string, vars?: Record<string, string>) => string;
  /** Volba Povrch (Výchozí / Plný / Sklo) – v editoru karty; v Nastavení Vi jsou na to dlaždice. */
  withMode?: boolean;
  /** Krytí skla (0–1): nejmenší čitelné na známém pozadí (varování) a krytí Auto. */
  info?: { safe: number; auto: number };
}

const num = (v: string | undefined, def: number) => {
  const n = parseFloat(v ?? "");
  return isFinite(n) ? n : def;
};

function range(o: { label: string; value: number; min: number; max: number; step: number; unit: string; custom: boolean; t: GlassSettingsOptions["t"]; onInput: (v: number) => void; onReset: () => void; hint?: TemplateResult | typeof nothing }): TemplateResult {
  const id = `glass-${++uid}`;
  return html`<div class="field">
    <label class="label" for=${id}>${o.label}: ${o.value} ${o.unit}</label>
    <div class="token-row">
      ${plainRange({ id, min: o.min, max: o.max, step: o.step, value: o.value, onInput: (v) => o.onInput(v), onCommit: (v) => o.onInput(v) })}
      <button type="button" class="icon-btn clear" aria-label=${o.t("editor.use_default")} ?disabled=${!o.custom} @click=${o.onReset}>×</button>
    </div>
    ${o.hint ?? nothing}
  </div>`;
}

export function renderGlassSettings(o: GlassSettingsOptions): TemplateResult {
  const own = (n: Parameters<GlassSettingsOptions["get"]>[0]) => o.get(n);
  const val = (n: Parameters<GlassSettingsOptions["get"]>[0]) => own(n) ?? o.inherited(n);
  const glass = val("glass-mode") === "glass";
  // Jen vlastní hodnota: převzatá je vždy dopočítané číslo (motor tokenů), ne „auto“.
  const floorRaw = own("glass-floor");
  const auto = !floorRaw || floorRaw === "auto";
  const autoK = o.info?.auto ?? 0.5;
  const transparency = auto ? 100 - Math.round(autoK * 100) : 100 - Math.round(num(floorRaw, 70));
  const below = !auto && o.info !== undefined && num(floorRaw, 70) / 100 < o.info.safe - 0.001;
  return html`
    ${o.withMode
      ? segmentedField<string>({
          label: o.t("glass.surface"),
          value: own("glass-mode") ?? "default",
          options: ["default", "solid", "glass"].map((x) => ({ value: x, label: o.t(`glass.mode_${x}`) })),
          onChange: (v) => o.set({ "glass-mode": v === "default" ? undefined : v }),
        })
      : nothing}
    ${glass
      ? html`
          ${segmentedField<string>({
            label: o.t("glass.transparency"),
            value: auto ? "auto" : "own",
            options: [
              { value: "auto", label: o.t("glass.auto") },
              { value: "own", label: o.t("glass.own") },
            ],
            onChange: (v) => o.set({ "glass-floor": v === "auto" ? (o.withMode ? undefined : "auto") : `${Math.round(autoK * 100)}%` }),
          })}
          ${auto
            ? html`<span class="hint">${o.t("glass.auto_hint", { value: String(transparency) })}</span>`
            : range({
                label: o.t("glass.transparency"),
                value: transparency,
                min: 0,
                max: 100,
                step: 1,
                unit: "%",
                custom: true,
                t: o.t,
                onInput: (v) => o.set({ "glass-floor": `${100 - v}%` }),
                onReset: () => o.set({ "glass-floor": o.withMode ? undefined : "auto" }),
                hint: below ? html`<span class="hint warn" role="status">${o.t("glass.below_safe", { value: String(100 - Math.round((o.info?.safe ?? 0) * 100)) })}</span>` : html`<span class="hint">${o.t("glass.own_hint")}</span>`,
              })}
          ${range({
            label: o.t("token.glass-blur"),
            value: Math.round(num(val("glass-blur"), 22)),
            min: 0,
            max: 40,
            step: 1,
            unit: "px",
            custom: own("glass-blur") !== undefined,
            t: o.t,
            onInput: (v) => o.set({ "glass-blur": `${v}px` }),
            onReset: () => o.set({ "glass-blur": undefined }),
          })}
          ${range({
            label: o.t("token.glass-saturate"),
            value: Math.round(num(val("glass-saturate"), 140)),
            min: 100,
            max: 200,
            step: 1,
            unit: "%",
            custom: own("glass-saturate") !== undefined,
            t: o.t,
            onInput: (v) => o.set({ "glass-saturate": `${v}%` }),
            onReset: () => o.set({ "glass-saturate": undefined }),
          })}
        `
      : nothing}
  `;
}
