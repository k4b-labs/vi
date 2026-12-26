// Sdílený díl editoru: předpověď do budoucna (entita počasí nebo senzor s předpovědí a jaká hodnota).
// Karta Graf (návrh 22, bod 3) a mini grafy Senzoru, Termostatu a Topení (návrhy 31–33).
import { html, nothing, type TemplateResult } from "lit";
import { entityField, segmentedField, selectField } from "./fields";
import type { HomeAssistant } from "../core/types";

export interface ForecastFieldOptions {
  /** Název pole (výchozí „Předpověď“). */
  label?: string;
  t: (key: string, vars?: Record<string, string>) => string;
  hass?: HomeAssistant;
  entity?: string;
  attribute?: string;
  onChange: (patch: { forecast?: string; forecast_attribute?: string }) => void;
  /** Text pod entitou (Graf: kde se nastaví délka předpovědi). */
  hint?: TemplateResult | typeof nothing;
  /** Délka předpovědi v hodinách (mini grafy); bez onFuture se pole neukáže. */
  future?: number;
  onFuture?: (hours: number | undefined) => void;
}

export function forecastField(o: ForecastFieldOptions): TemplateResult {
  const { t } = o;
  const fe = o.entity;
  const attrs = fe && !fe.startsWith("weather.") ? Object.keys(o.hass?.states?.[fe]?.attributes ?? {}).filter((k) => typeof o.hass?.states?.[fe]?.attributes?.[k] === "object") : [];
  return html`${entityField({ hass: o.hass, label: o.label ?? t("graph.ed_forecast"), value: fe, domains: ["weather", "sensor"], onChange: (v) => o.onChange({ forecast: v || undefined, forecast_attribute: undefined }) })}
    ${fe ? (o.hint ?? nothing) : nothing}
    ${fe?.startsWith("weather.")
      ? selectField({
          label: t("graph.ed_forecast_value"),
          value: o.attribute ?? "",
          options: [
            { value: "", label: t("graph.fc_temperature") },
            { value: "apparent_temperature", label: t("graph.fc_apparent") },
            { value: "humidity", label: t("graph.fc_humidity") },
            { value: "precipitation", label: t("graph.fc_precipitation") },
            { value: "wind_speed", label: t("graph.fc_wind") },
            { value: "pressure", label: t("graph.fc_pressure") },
            { value: "cloud_coverage", label: t("graph.fc_clouds") },
          ],
          onChange: (v) => o.onChange({ forecast: fe, forecast_attribute: v || undefined }),
        })
      : attrs.length
        ? selectField({
            label: t("graph.ed_forecast_value"),
            value: o.attribute ?? "",
            options: [{ value: "", label: t("graph.auto") }, ...attrs.map((a2) => ({ value: a2, label: a2 }))],
            onChange: (v) => o.onChange({ forecast: fe, forecast_attribute: v || undefined }),
          })
        : nothing}
    ${fe && o.onFuture
      ? segmentedField<string>({
          label: t("graph.ed_future"),
          value: String([3, 6, 12, 24].includes(Number(o.future)) ? o.future : 6),
          options: ["3", "6", "12", "24"].map((h) => ({ value: h, label: `${h} h` })),
          onChange: (v) => o.onFuture!(v === "6" ? undefined : Number(v)),
        })
      : nothing}`;
}
