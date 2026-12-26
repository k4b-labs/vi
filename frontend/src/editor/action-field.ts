// Sdílený díl editoru: nastavení akce ťuknutí nebo podržení (tap_action, hold_action).
// Výběr: Výchozí (co část karty dělá sama), Žádná akce, Přepnout, Podrobnosti, Provést akci HA,
// Přejít na stránku HA, Otevřít odkaz. Ukazují se jen pole zvolené akce (jako u předvoleb);
// u akcí, které mění stav, jde zapnout potvrzení s předvyplněným textem.
import { html, nothing, type TemplateResult } from "lit";
import { ACTION_TYPES, changesState, normalizeHash, type HaAction, type HaActionType } from "../core/actions";
import type { HomeAssistant } from "../core/types";
import { confirmField } from "./confirm-field";
import { entityField, segmentedField, selectField, textField } from "./fields";

/** Druh cíle akce (návrh 34, bod 7): entita, oblast, štítek, zařízení. */
type TargetKind = "entity_id" | "area_id" | "label_id" | "device_id";
const TARGET_KINDS: TargetKind[] = ["entity_id", "area_id", "label_id", "device_id"];

/** Štítky z HA (registr štítků); načtou se jednou, do té doby jde štítek napsat. */
let labels: { value: string; label: string }[] | undefined;
let labelsLoading = false;
function loadLabels(hass: HomeAssistant | undefined): void {
  if (labels || labelsLoading || !hass?.callWS) return;
  labelsLoading = true;
  hass
    .callWS<{ label_id: string; name?: string }[]>({ type: "config/label_registry/list" })
    .then((r) => {
      labels = (Array.isArray(r) ? r : []).map((x) => ({ value: x.label_id, label: x.name || x.label_id })).sort((x, y) => x.label.localeCompare(y.label));
    })
    .catch(() => {
      labels = [];
    });
}

/** Pole cíle: přepínač druhu a výběr hodnoty. Starý zápis (jen entity_id) zůstane beze změny. */
function targetField(t: (key: string) => string, hass: HomeAssistant | undefined, target: Record<string, unknown> | undefined, set: (v: Record<string, unknown> | undefined) => void): TemplateResult {
  const kind: TargetKind = TARGET_KINDS.find((k) => target?.[k] !== undefined) ?? "entity_id";
  const raw = target?.[kind];
  const value = typeof raw === "string" ? raw : Array.isArray(raw) ? String(raw[0] ?? "") : "";
  const pick = (v: string) => set(v ? { [kind]: v } : undefined);
  let field: TemplateResult;
  if (kind === "entity_id") field = entityField({ hass, label: t("tap.target"), value, onChange: pick });
  else if (kind === "area_id") {
    const opts = Object.entries(hass?.areas ?? {}).map(([id, a]) => ({ value: id, label: a.name || id })).sort((x, y) => x.label.localeCompare(y.label));
    field = selectField({ label: t("tap.target_area"), value, options: [{ value: "", label: "—" }, ...opts], onChange: pick });
  } else if (kind === "device_id") {
    const opts = Object.entries(hass?.devices ?? {}).map(([id, d]) => ({ value: id, label: d.name_by_user || d.name || id })).sort((x, y) => x.label.localeCompare(y.label));
    field = selectField({ label: t("tap.target_device"), value, options: [{ value: "", label: "—" }, ...opts], onChange: pick });
  } else {
    loadLabels(hass);
    field = labels?.length
      ? selectField({ label: t("tap.target_label"), value, options: [{ value: "", label: "—" }, ...labels], onChange: pick })
      : textField({ label: t("tap.target_label"), value, placeholder: "vecer", onChange: pick });
  }
  return html`${segmentedField<TargetKind>({
      label: t("tap.target_kind"),
      value: kind,
      options: TARGET_KINDS.map((k) => ({ value: k, label: t(`tap.tk_${k}`) })),
      // Prázdný seznam, ne "": prázdný text by pruneConfig smazal a volba by skočila zpět na entitu.
      onChange: (k) => set(k === kind ? target : k === "entity_id" ? undefined : { [k]: [] }),
    })}
    ${field}`;
}

export function actionField(o: {
  t: (key: string, vars?: Record<string, string>) => string;
  hass?: HomeAssistant;
  label: string;
  value: HaAction | undefined;
  /** Popis výchozího chování, např. „Podrobnosti“ nebo „Nic“. */
  defaultLabel: string;
  /** Další akce, které tato část karty umí (např. karta světla v popupu). */
  extra?: HaActionType[];
  onChange: (v: HaAction | undefined) => void;
}): TemplateResult {
  const { t } = o;
  const a = o.value;
  const type: HaActionType | "" = a ? (a.action === "call-service" ? "perform-action" : a.action) : "";
  const set = (patch: Partial<HaAction>) => o.onChange({ ...(a ?? { action: "none" }), ...patch } as HaAction);
  const options = [{ value: "", label: `${t("tap.default")} (${o.defaultLabel})` }, ...[...ACTION_TYPES, ...(o.extra ?? [])].map((x) => ({ value: x, label: t(`tap.${x}`) }))];
  const service = a?.perform_action ?? a?.service ?? "";
  const confirmText = typeof a?.confirmation === "object" && a.confirmation.text ? a.confirmation.text : a?.confirmation ? t("confirm.change") : undefined;
  return html`
    <div class="action-field">
      ${selectField({
        label: o.label,
        value: type,
        options,
        onChange: (v) => o.onChange(v ? ({ action: v as HaActionType } as HaAction) : undefined),
      })}
      ${type === "perform-action"
        ? html`
            ${textField({ label: t("tap.service"), value: service, placeholder: "light.turn_on", onChange: (v) => set({ perform_action: v || undefined, service: undefined }) })}
            ${targetField(t, o.hass, a?.target, (v) => set({ target: v }))}
            ${textField({
              label: t("tap.data"),
              value: a?.data ? JSON.stringify(a.data) : "",
              placeholder: '{"brightness_pct": 50}',
              hint: t("tap.data_hint"),
              multiline: true,
              onChange: (v) => {
                if (!v) return set({ data: undefined });
                try {
                  set({ data: JSON.parse(v) as Record<string, unknown> });
                } catch {
                  /* neplatný zápis se neuloží; nápověda u pole říká formát */
                }
              },
            })}
          `
        : nothing}
      ${type === "navigate"
        ? textField({ label: t("tap.navigation_path"), value: a?.navigation_path, placeholder: "/lovelace/0", onChange: (v) => set({ navigation_path: v || undefined }) })
        : nothing}
      ${type === "popup"
        ? html`<vi-popup-picker
            .hass=${o.hass}
            .value=${a?.popup ?? ""}
            .label=${t("tap.popup_hash")}
            .hint=${t("tap.popup_hint")}
            @value-changed=${(e: CustomEvent<{ value: string }>) => set({ popup: e.detail.value ? normalizeHash(e.detail.value) : undefined })}
          ></vi-popup-picker>`
        : nothing}
      ${type === "url" ? textField({ label: t("tap.url_path"), value: a?.url_path, placeholder: "https://", onChange: (v) => set({ url_path: v || undefined }) }) : nothing}
      ${changesState(a)
        ? confirmField({
            t,
            id: `${o.label}|${JSON.stringify({ ...a, confirmation: undefined })}`,
            value: confirmText ? { change: confirmText } : undefined,
            keys: ["change"],
            defaults: { turn_on: t("confirm.turn_on"), turn_off: t("confirm.turn_off"), change: t("confirm.change") },
            hint: t("editor.confirm_item_vars"),
            onChange: (v) => set({ confirmation: v?.change ? { text: typeof v.change === "string" ? v.change : t("confirm.change") } : undefined }),
          })
        : nothing}
    </div>
  `;
}
