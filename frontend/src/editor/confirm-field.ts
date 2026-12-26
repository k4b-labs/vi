// Sdílený díl editoru: nastavení potvrzení před změnou stavu (všude, kde se něco mění).
// Zapnout i vypnout (přepínač) = výběr Ne / Při zapnutí / Při vypnutí / Vždy; jedna akce
// (zapnout, vypnout, spustit, nastavit…) = přepínač „Potvrdit před provedením“.
// Text potvrzení je hned předvyplněný výchozím textem i s proměnnými ({name}…), takže ho jde
// rovnou upravit. Pod polem je náhled s doplněnými proměnnými.
import { html, nothing, type TemplateResult } from "lit";
import type { ConfirmConfig, ConfirmHoursConfig } from "../parts/confirm";
import { segmentedField, switchField, textField } from "./fields";

export type ConfirmKey = "turn_on" | "turn_off" | "change";
/** Vlastní texty vypnutých potvrzení (koment O272): zapnutí je do obnovení stránky vrátí. */
const keptTexts = new Map<string, string>();

type Mode = "none" | "on" | "off" | "both";

export function confirmField(o: {
  t: (key: string, vars?: Record<string, string>) => string;
  value: ConfirmConfig | undefined;
  /** Které potvrzení dává smysl: [turn_on, turn_off] u přepínání, jinak jedno. */
  keys: ConfirmKey[];
  /** Čeho se potvrzení týká (entita, položka), ať se vrátí text té správné. */
  id?: string;
  /** Výchozí texty (předvyplní se do pole). */
  defaults: Record<ConfirmKey, string>;
  hint?: string;
  /** Vlastní popisek (např. „Potvrzení akce u hlavního tlačítka“). */
  label?: string;
  /** Náhled textu s doplněnými proměnnými. */
  preview?: (text: string) => string;
  onChange: (v: ConfirmConfig | undefined) => void;
}): TemplateResult {
  const v = o.value ?? {};
  const textOf = (k: ConfirmKey) => (typeof v[k] === "string" && v[k] ? (v[k] as string) : (keptTexts.get(`${o.id}|${k}`) ?? o.defaults[k]));
  const change = (next: ConfirmConfig | undefined) => {
    for (const k of o.keys) {
      const old = v[k];
      if (typeof old === "string" && old && !next?.[k] && o.id) keptTexts.set(`${o.id}|${k}`, old);
    }
    o.onChange(next);
  };
  const fields = o.keys
    .filter((k) => v[k])
    .map(
      (k) => html`
        ${textField({
          label: o.t(k === "turn_on" ? "editor.confirm_on_text" : k === "turn_off" ? "editor.confirm_off_text" : "editor.confirm_change_text"),
          value: textOf(k),
          onChange: (x) => o.onChange({ ...v, [k]: x || o.defaults[k] }),
        })}
        ${o.preview
          ? html`<div class="preview" aria-live="polite">
              <span class="preview-label">${o.t("editor.preview_label")}</span>
              <q>${o.preview(textOf(k))}</q>
            </div>`
          : nothing}
      `,
    );
  let control: TemplateResult;
  if (o.keys.length === 2) {
    const mode: Mode = v.turn_on && v.turn_off ? "both" : v.turn_on ? "on" : v.turn_off ? "off" : "none";
    control = segmentedField<Mode>({
      label: o.label ?? o.t("editor.confirm"),
      value: mode,
      options: (["none", "on", "off", "both"] as Mode[]).map((m) => ({ value: m, label: o.t(`editor.confirm_${m}`) })),
      onChange: (m) =>
        change(
          m === "none"
            ? undefined
            : {
                turn_on: m === "on" || m === "both" ? textOf("turn_on") : undefined,
                turn_off: m === "off" || m === "both" ? textOf("turn_off") : undefined,
              },
        ),
    });
  } else {
    const k = o.keys[0];
    control = switchField({ label: o.t("editor.confirm_change"), checked: !!v[k], onChange: (on) => change(on ? { [k]: textOf(k) } : undefined) });
  }
  return html`${control}${fields}${o.hint && o.keys.some((k) => v[k]) ? html`<span class="hint">${o.hint}</span>` : nothing}`;
}

/**
 * Potvrzení v čase od–do (návrh 36 Bazén, návrh 37 Přepínač, Světlo, Tlačítko, Entity, Scény): sbalený blok
 * s časem, textem upozornění a štítkem. Prázdný čas = vypnuto.
 */
export function confirmHoursField(o: {
  t: (key: string, vars?: Record<string, string>) => string;
  value: ConfirmHoursConfig | undefined;
  /** Popisek přepínače štítku (Bazén: „…když běží čerpadlo“). */
  chipLabel?: string;
  /** Výchozí text upozornění (Bazén: noční klid u starého nastavení). */
  textPlaceholder?: string;
  onChange: (v: ConfirmHoursConfig | undefined) => void;
}): TemplateResult {
  const { t } = o;
  const h = o.value ?? {};
  const put = (patch: Partial<ConfirmHoursConfig>) => {
    const next = Object.fromEntries(Object.entries({ ...h, ...patch }).filter(([, v]) => v !== undefined && v !== "" && v !== false)) as ConfirmHoursConfig;
    o.onChange(Object.keys(next).length ? next : undefined);
  };
  const on = !!(h.from && h.to);
  return html`<details class="subsec">
    <summary><span>${t("editor.confirm_hours")}</span></summary>
    <span class="hint">${t("editor.confirm_hours_hint")}</span>
    <div class="pair">
      ${textField({ label: t("editor.confirm_hours_from"), value: h.from, placeholder: "22:00", onChange: (v) => put({ from: v || undefined }) })}
      ${textField({ label: t("editor.confirm_hours_to"), value: h.to, placeholder: "07:00", onChange: (v) => put({ to: v || undefined }) })}
    </div>
    ${on
      ? html`${textField({ label: t("editor.confirm_hours_text"), value: h.text, placeholder: o.textPlaceholder ?? t("confirm.hours", { from: h.from ?? "", to: h.to ?? "" }), hint: t("editor.confirm_hours_text_hint"), onChange: (v) => put({ text: v || undefined }) })}
        ${switchField({ label: o.chipLabel ?? t("editor.confirm_hours_chip"), checked: !!h.chip, onChange: (v) => put({ chip: v || undefined }) })}`
      : nothing}
  </details>`;
}
