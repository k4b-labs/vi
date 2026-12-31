// Sdílený díl editoru: nastavení grafu na kartě (CLAUDE.md bod 8, 2. 12. 2026). Jedna sada polí pro
// Senzor a Termostat (dřív dvě kopie): období, druh, vyhlazení, barevný přechod, předpověď, rozsah,
// výška a osy. Hodnoty patří ke sdílenému dílu parts/mini-graph.ts (GraphLook).
import { html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import type { GraphLook } from "../parts/mini-graph";
import { numberField, segmentedField } from "./fields";
import { switchField } from "./fields";
import { gradientField } from "./gradient-field";
import { forecastField } from "./forecast-field";

/** Období grafu (malé grafy Režimu a řádku Entit: 1 / 6 / 24 h; graf Senzoru a Termostatu i 7 dní). */
export function graphHoursField(o: { t: (key: string, vars?: Record<string, string>) => string; value: unknown; hours?: number[]; onChange: (h: number | undefined) => void }): TemplateResult {
  const list = o.hours ?? [1, 6, 24, 168];
  return segmentedField<string>({
    label: o.t("sensor.g_hours"),
    value: String(list.includes(Number(o.value)) ? o.value : 24),
    options: list.map((h) => ({ value: String(h), label: h === 168 ? o.t("sensor.period_short_7d") : o.t("sensor.period_short_h", { h: String(h) }) })),
    onChange: (v) => o.onChange(v === "24" ? undefined : Number(v)),
  });
}

export function graphFields(o: {
  t: (key: string, vars?: Record<string, string>) => string;
  hass?: HomeAssistant;
  g: GraphLook;
  /** Zápis jednoho klíče grafu (karta doplní cestu, např. graph.kind). */
  set: (key: string, value: unknown) => void;
  unit?: string;
  /** Dvoustavový senzor: jen období (graf je časová osa). */
  binary?: boolean;
  /** Předpověď jde použít (Senzor s jednou čarou, Termostat). */
  forecast?: boolean;
  forecastHint?: TemplateResult;
  /** Další pole na konci (Senzor: umístění grafu). */
  extra?: TemplateResult | typeof nothing;
  /** Jedna barva čáry (token graph-color karty), komentář 459. */
  single?: { value: string | undefined; onChange: (v: string | undefined) => void };
}): TemplateResult {
  const { t, g, set } = o;
  const hours = graphHoursField({ t, value: g.hours, onChange: (h) => set("hours", h) });
  if (o.binary) return html`${hours}<span class="hint">${t("sensor.g_binary_hint")}</span>`;
  const bars = g.kind === "bars";
  return html`${hours}
    ${segmentedField<"line" | "area" | "bars">({
      label: t("sensor.g_kind"),
      value: g.kind ?? "area",
      options: [
        { value: "line", label: t("sensor.g_line") },
        { value: "area", label: t("sensor.g_area") },
        { value: "bars", label: t("sensor.g_bars") },
      ],
      onChange: (v) => set("kind", v === "area" ? undefined : v),
    })}
    ${bars
      ? nothing
      : html`${segmentedField<string>({
            label: t("sensor.g_smooth"),
            value: g.smooth === false ? "off" : g.smooth === "light" || g.smooth === "strong" ? g.smooth : "medium",
            options: [
              { value: "off", label: t("graph.sm_off") },
              { value: "light", label: t("graph.sm_light") },
              { value: "medium", label: t("graph.sm_medium") },
              { value: "strong", label: t("graph.sm_strong") },
            ],
            onChange: (v) => set("smooth", v === "off" ? false : v === "medium" ? undefined : v),
          })}
          ${g.smooth === false
            ? nothing
            : numberField({ label: t("graph.ed_pph"), value: g.points_per_hour, min: 0.1, max: 600, step: 0.1, placeholder: t("graph.ed_pph_ph"), hint: t("graph.ed_pph_hint"), onChange: (v) => set("points_per_hour", v && v > 0 ? v : undefined) })}`}
    ${gradientField({ t, value: g.gradient, toggle: true, single: o.single, title: o.single ? t("curve.ed_colors_line") : undefined, unit: o.unit ?? "", onChange: (v) => set("gradient", v) })}
    ${o.forecast && !bars
      ? html`<details class="subsec" ?open=${!!g.forecast}>
          <summary><span>${t("graph.ed_forecast")}</span></summary>
          ${o.forecastHint ?? nothing}
          ${forecastField({
            t,
            hass: o.hass,
            entity: g.forecast,
            attribute: g.forecast_attribute,
            future: g.future,
            onChange: (x) => (set("forecast", x.forecast), set("forecast_attribute", x.forecast_attribute)),
            onFuture: (h) => set("future", h),
          })}
        </details>`
      : nothing}
    ${switchField({ label: t("sensor.g_zero"), checked: g.from_zero === true, onChange: (v) => set("from_zero", v || undefined) })}
    ${numberField({ label: t("sensor.g_min"), value: g.min, placeholder: t("graph.auto"), onChange: (v) => set("min", v) })}
    ${numberField({ label: t("sensor.g_max"), value: g.max, hint: t("sensor.g_minmax_hint"), placeholder: t("graph.auto"), onChange: (v) => set("max", v) })}
    ${numberField({ label: t("sensor.g_height"), value: g.height, min: 24, max: 240, step: 4, placeholder: t("graph.auto"), onChange: (v) => set("height", v) })}
    ${segmentedField<"none" | "minmax" | "grid">({
      label: t("sensor.g_y"),
      value: g.y_axis ?? "none",
      options: [
        { value: "none", label: t("sensor.ax_none") },
        { value: "minmax", label: t("sensor.ax_minmax") },
        { value: "grid", label: t("sensor.ax_grid") },
      ],
      onChange: (v) => set("y_axis", v === "none" ? undefined : v),
    })}
    ${segmentedField<"none" | "time">({
      label: t("sensor.g_x"),
      value: g.x_axis ?? "none",
      options: [
        { value: "none", label: t("sensor.ax_none") },
        { value: "time", label: t("sensor.ax_time") },
      ],
      onChange: (v) => set("x_axis", v === "none" ? undefined : v),
    })}
    ${switchField({ label: t("sensor.g_cursor"), checked: g.cursor !== false, onChange: (v) => set("cursor", v ? undefined : false) })}
    ${o.extra ?? nothing}`;
}
