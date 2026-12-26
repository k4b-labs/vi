// Sdílený díl: články baterie (karta Domácí baterie, „Vi final“ 14. 12. 2026; průzkum docs/vyzkum/domaci-baterie.md).
// Nový díl (CLAUDE.md bod 9): žádný hotový díl neukazuje řadu sloupců s nejnižším a nejvyšším článkem. Souhrn
// (počet, Δ mV, min a max) je jedno tlačítko 44 px, které rozbalí hodnoty článků. Hodí se i kartě Auto.
import { css, html, nothing, type TemplateResult } from "lit";
import { stateText, tv } from "../tokens/tokens";
import type { HomeAssistant } from "../core/types";

export interface Cell {
  entity: string;
  /** Napětí ve voltech (NaN = neznámé). */
  v: number;
}

/** Napětí článku ve voltech (čidlo v V nebo mV). */
export function cellVolts(hass: HomeAssistant | undefined, id: string): number {
  const st = hass?.states?.[id];
  const n = Number(st?.state);
  if (!st || !Number.isFinite(n)) return NaN;
  return String(st.attributes?.unit_of_measurement ?? "V").toLowerCase() === "mv" ? n / 1000 : n;
}

/** Souhrn článků: nejnižší, nejvyšší, rozdíl v mV a indexy. */
export function cellStats(cells: Cell[]): { min: number; max: number; delta: number; minI: number; maxI: number } | undefined {
  const ok = cells.map((c, i) => ({ v: c.v, i })).filter((c) => Number.isFinite(c.v));
  if (!ok.length) return undefined;
  let lo = ok[0];
  let hi = ok[0];
  for (const c of ok) {
    if (c.v < lo.v) lo = c;
    if (c.v > hi.v) hi = c;
  }
  return { min: lo.v, max: hi.v, delta: Math.round((hi.v - lo.v) * 1000), minI: lo.i, maxI: hi.i };
}

export function renderCells(o: {
  cells: Cell[];
  open: boolean;
  /** Varování nad tolik mV rozdílu (výchozí 50). */
  warn?: number;
  balancing?: boolean;
  lang?: string;
  t: (k: string, v?: Record<string, string>) => string;
  onToggle: () => void;
  onCell: (entity: string) => void;
}): TemplateResult | typeof nothing {
  const s = cellStats(o.cells);
  if (!s) return nothing;
  const fmt = (v: number) => (Number.isFinite(v) ? v.toLocaleString(o.lang, { minimumFractionDigits: 3, maximumFractionDigits: 3 }) : "–");
  const warn = s.delta >= (o.warn ?? 50);
  // Sloupce: rozsah od nejnižšího k nejvyššímu článku (malé rozdíly jsou vidět), nejmenší sloupec 15 %.
  const span = Math.max(0.005, s.max - s.min);
  const h = (v: number) => (Number.isFinite(v) ? 15 + Math.round(((v - s.min) / span) * 85) : 0);
  return html`<div class="cl ${warn ? "cl-warn" : ""}">
    <button type="button" class="cl-sum" aria-expanded=${o.open ? "true" : "false"} @click=${o.onToggle}>
      <span class="cl-title">${o.t("storage.cells", { n: String(o.cells.length) })}${o.balancing ? html` · <b>${o.t("storage.balancing")}</b>` : nothing}</span>
      <span class="cl-delta">Δ ${s.delta} mV</span>
      <span class="cl-bars" aria-hidden="true">
        ${o.cells.map((c, i) => html`<i class=${i === s.minI ? "lo" : i === s.maxI ? "hi" : ""} style="height: ${h(c.v)}%"></i>`)}
      </span>
      <span class="cl-mm">${o.t("storage.cell_min", { n: String(s.minI + 1), v: fmt(s.min) })} · ${o.t("storage.cell_max", { n: String(s.maxI + 1), v: fmt(s.max) })}</span>
    </button>
    ${o.open
      ? html`<div class="cl-list" role="list">
          ${o.cells.map(
            (c, i) => html`<button type="button" role="listitem" class="cl-cell ${i === s.minI ? "lo" : i === s.maxI ? "hi" : ""}" @click=${() => o.onCell(c.entity)}>
              <span>${i + 1}</span><b>${fmt(c.v)}</b>
            </button>`,
          )}
        </div>`
      : nothing}
  </div>`;
}

export const cellsStyles = css`
  .cl {
    margin-top: ${tv("space-section")};
    display: grid;
    gap: ${tv("space-gap-small")};
  }
  .cl-sum {
    all: unset;
    box-sizing: border-box;
    min-height: 44px;
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 4px ${tv("space-gap-small")};
    padding: 6px ${tv("space-preset-x")};
    border-radius: ${tv("radius-tile")};
    cursor: pointer;
    color: ${tv("color-text-muted")};
    font-size: ${tv("font-size-small")};
  }
  .cl-sum:focus-visible,
  .cl-cell:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  .cl-title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cl-title b {
    font-weight: inherit;
    color: ${stateText("status-ok")};
  }
  .cl-delta {
    color: ${tv("color-text")};
    font-variant-numeric: tabular-nums;
  }
  .cl-warn .cl-delta {
    color: ${stateText("status-warn")};
  }
  .cl-bars {
    grid-column: 1 / -1;
    display: flex;
    align-items: flex-end;
    gap: 2px;
    height: 28px;
  }
  .cl-bars i {
    flex: 1;
    min-width: 2px;
    border-radius: 2px 2px 0 0;
    background: ${tv("color-track")};
  }
  .cl-bars i.lo {
    background: ${tv("status-warn")};
  }
  .cl-bars i.hi {
    background: ${tv("status-ok")};
  }
  .cl-mm {
    grid-column: 1 / -1;
    font-variant-numeric: tabular-nums;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cl-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
    gap: 4px;
    padding: 0 ${tv("space-preset-x")};
  }
  .cl-cell {
    all: unset;
    box-sizing: border-box;
    min-height: 44px;
    display: grid;
    place-content: center;
    text-align: center;
    border-radius: ${tv("radius-preset")};
    background: ${tv("color-surface-1")};
    font-size: ${tv("font-size-small")};
    color: ${tv("color-text-muted")};
    cursor: pointer;
    font-variant-numeric: tabular-nums;
  }
  .cl-cell b {
    font-weight: 500;
    color: ${tv("color-text")};
  }
  .cl-cell.lo b {
    color: ${stateText("status-warn")};
  }
  .cl-cell.hi b {
    color: ${stateText("status-ok")};
  }
`;
