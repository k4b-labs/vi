// Sdílený díl editoru: kolotoč – ťuknutí na boční položku (Scény, předvolby Režimu a Audia, čipy Entit; koment 412).
import { html, type TemplateResult } from "lit";
import { segmentedField } from "./fields";

export function sideTapField(o: {
  t: (key: string) => string;
  value: unknown;
  onChange: (v: "rotate" | undefined) => void;
  /** Vlastní popisek a nápověda (Scény: „boční scénu“). */
  label?: string;
  hint?: string;
}): TemplateResult {
  return html`${segmentedField<"run" | "rotate">({
      label: o.label ?? o.t("wheel.side_tap"),
      value: o.value === "rotate" ? "rotate" : "run",
      options: [
        { value: "run", label: o.t("scenes.side_tap_run") },
        { value: "rotate", label: o.t("scenes.side_tap_rotate") },
      ],
      onChange: (v) => o.onChange(v === "rotate" ? v : undefined),
    })}
    <span class="hint">${o.hint ?? o.t("wheel.side_tap_hint")}</span>`;
}
