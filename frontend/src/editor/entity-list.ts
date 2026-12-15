// Sdílený díl editoru (návrh 39): seznam entit jako Blok 2 – řádky s úchytem ⠿, názvem, × a po rozbalení
// entita, vlastní název a případná další pole. Kamery (Kamera, Zabezpečení) a čidla detekcí.
// Položka bez dalších polí a bez názvu se uloží jako řetězec (entita), jinak jako objekt.
import { html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { listRow, moveItem } from "./row-drag";
import { entityField, textField } from "./fields";

export type ListEntry = { entity: string; name?: string; [k: string]: unknown };

export function toEntries(raw: unknown): ListEntry[] {
  return Array.isArray(raw) ? raw.map((x) => (typeof x === "string" ? { entity: x } : x && typeof x === "object" ? ({ entity: "", ...(x as object) } as ListEntry) : { entity: "" })) : [];
}

function pack(list: ListEntry[]): (string | ListEntry)[] | undefined {
  if (!list.length) return undefined;
  return list.map((x) => {
    const rest = Object.fromEntries(Object.entries(x).filter(([k, v]) => k !== "entity" && v !== undefined && v !== ""));
    return Object.keys(rest).length ? { entity: x.entity, ...rest } : x.entity;
  });
}

export function entityListBlock(o: {
  t: (key: string, vars?: Record<string, string>) => string;
  hass?: HomeAssistant;
  title: string;
  hint?: string;
  value: unknown;
  domains: string[];
  itemLabel: string;
  addLabel: string;
  removeLabel: string;
  open: number;
  onOpen: (i: number) => void;
  /** Další pole pod entitou a názvem (např. čidlo pohybu kamery). */
  extra?: (entry: ListEntry, put: (patch: Partial<ListEntry>) => void) => TemplateResult | typeof nothing;
  onChange: (v: (string | ListEntry)[] | undefined) => void;
}): TemplateResult {
  const raw = toEntries(o.value);
  const save = (list: ListEntry[]) => o.onChange(pack(list));
  const fname = (id: string) => (o.hass?.states?.[id]?.attributes?.friendly_name as string | undefined) ?? id;
  return html`<p class="group-title">${o.title}</p>
    ${o.hint ? html`<span class="hint">${o.hint}</span>` : nothing}
    ${raw.map((x, i) => {
      const put = (patch: Partial<ListEntry>) => save(raw.map((y, j) => (j === i ? ({ ...y, ...patch } as ListEntry) : y)));
      return listRow({
        drag: { label: o.t("editor.item_move"), index: i, count: raw.length, move: (from, to) => save(moveItem(raw, from, to)) },
        name: `${o.itemLabel} ${i + 1}`,
        sub: x.name || (x.entity ? fname(x.entity) : ""),
        open: o.open === i,
        onToggle: (op) => o.onOpen(op ? i : o.open === i ? -1 : o.open),
        remove: { label: o.removeLabel, onRemove: () => save(raw.filter((_, j) => j !== i)) },
        body: html`${entityField({ hass: o.hass, label: o.itemLabel, value: x.entity, domains: o.domains, onChange: (v) => put({ entity: v || "" }) })}
        ${textField({ label: o.t("editor.text_custom"), value: x.name, placeholder: x.entity ? fname(x.entity) : "", onChange: (v) => put({ name: v || undefined }) })}
        ${o.extra ? o.extra(x, put) : nothing}`,
      });
    })}
    <button
      type="button"
      class="add"
      @click=${() => {
        o.onOpen(raw.length);
        save([...raw, { entity: "" }]);
      }}
    >
      + ${o.addLabel}
    </button>`;
}
