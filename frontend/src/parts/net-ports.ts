// Sdílený díl: schéma portů switche (Mapa sítě, podrobnosti switche; karta Port Manager).
// Barva = rychlost spojení, blesk = napájí zařízení, šipka = směr k internetu. Port je tlačítko, vybraný má rámeček.
// Části pro vlastní CSS: ports, port.
import { css, html, nothing, svg, type TemplateResult } from "lit";
import { portRows, portWarn, type PortView } from "../core/net-ports";
import { tv } from "../tokens/tokens";

// Jednobarevné značky: ikona Vi stejného jména je barevný přístroj a na malém portu by zanikla.
const mark = (d: string) => html`<svg class="nmk" viewBox="0 0 24 24" aria-hidden="true">${svg`<path d=${d}></path>`}</svg>`;
const BOLT = "M13 2 5 14h5l-1 8 9-13h-6z";
const WARN = "M12 3 1.5 21h21zM11 10h2v5h-2zm0 6.5h2v2h-2z";
const UP = "M12 7l8 8-2 2-6-6-6 6-2-2z";

export interface PortsOptions {
  ports: PortView[];
  selected?: number;
  onSelect: (port: number) => void;
  t: (key: string, vars?: Record<string, string>) => string;
  /** Portů v jedné řadě. */
  cols?: number;
  /** Co je zapojené: nad horním a pod spodním portem (Port Manager na široké kartě). */
  face?: (p: PortView) => { icon: TemplateResult; name: string; sub?: string } | undefined;
  /** SFP vpravo vedle ostatních portů. */
  aside?: boolean;
  /** Jiná barva obsazeného portu (podle sítě) a vysvětlivky k ní. */
  color?: (p: PortView) => string | undefined;
  keys?: { color: string; label: string }[];
  dim?: (p: PortView) => boolean;
  /** Ukázat trojúhelník u portu s varováním. */
  warn?: boolean;
}

export function renderPorts(o: PortsOptions): TemplateResult {
  const cols = o.cols ?? 12;
  const { rows, sfp } = portRows(o.ports, cols);
  const one = (p: PortView) => {
    const what = p.node?.name ?? o.t(p.link === "off" ? "net.port_free" : "net.port_used");
    const bad = o.warn ? portWarn(p) : undefined;
    const label = `${o.t("net.d_port")} ${p.port}: ${what}${bad ? `, ${o.t(`ports.warn_${bad}`)}` : ""}`;
    const own = p.link === "off" ? undefined : o.color?.(p);
    const cls = `np ${p.link} ${p.disabled ? "disabled" : ""} ${o.selected === p.port ? "sel" : ""} ${o.dim?.(p) ? "dim" : ""}`;
    const inner = html`${bad ? mark(WARN) : p.poe ? mark(BOLT) : p.uplink ? mark(UP) : nothing}<span>${p.port}</span>`;
    const f = o.face?.(p);
    if (!o.face) return html`<button type="button" part="port" data-port=${p.port} class=${cls} style=${own ? `--_pc:${own}` : ""} aria-pressed=${o.selected === p.port ? "true" : "false"} aria-label=${label} title=${label} @click=${() => o.onSelect(p.port)}>${inner}</button>`;
    return html`<button type="button" part="port" data-port=${p.port} class="npc ${o.dim?.(p) ? "dim" : ""}" aria-pressed=${o.selected === p.port ? "true" : "false"} aria-label=${label} title=${label} @click=${() => o.onSelect(p.port)}>
      ${f ? html`<span class="npf"><small>${f.sub ?? ""}</small><b class=${/\s/.test(f.name) ? "" : "one"}>${f.name}</b><span class="npi">${f.icon}</span><i></i></span>` : nothing}<span class=${cls} style=${own ? `--_pc:${own}` : ""}>${inner}</span>
    </button>`;
  };
  const row = (l: PortView[], cls = "", n = 0) => html`<div class="nprow ${cls} ${o.face ? "rich" : ""}" style="--_n:${n || Math.max(l.length, rows.length > 1 ? cols : Math.min(cols, 8))}">${l.map(one)}</div>`;
  const has = (k: PortView["link"]) => o.ports.some((p) => p.link === k);
  const key = (k: string, label: string) => html`<span class="npk"><i class="np ${k}"></i>${label}</span>`;
  const main = rows.map((r, i) => row(r, i % 2 ? "low" : ""));
  const extra = sfp.length ? html`<div class="npsfp"><small>SFP</small>${row(sfp, "", o.aside ? sfp.length : 0)}</div>` : nothing;
  return html`<div class="nports" part="ports" role="group" aria-label=${o.t("net.ports")}>
    ${o.aside && sfp.length ? html`<div class="npwide" style="grid-template-columns:minmax(0,${Math.max(...rows.map((r) => r.length), 1)}fr) minmax(0,${sfp.length}fr)"><div class="nports">${main}</div>${extra}</div>` : html`${main}${extra}`}
    <div class="npkeys">
      ${o.keys ? o.keys.map((k) => html`<span class="npk"><i class="np" style="--_pc:${k.color}"></i>${k.label}</span>`) : html`${has("fast") ? key("fast", o.t("net.port_fast")) : nothing}${has("gig") ? key("gig", "1 Gb/s") : nothing}${has("slow") ? key("slow", o.t("net.port_slow")) : nothing}`}${has("off") ? key("off", o.t("net.port_free")) : nothing}
      ${o.ports.some((p) => p.poe) ? html`<span class="npk">${mark(BOLT)}${o.t("net.port_poe")}</span>` : nothing}
      ${o.face && o.ports.some((p) => p.uplink) ? html`<span class="npk">${mark(UP)}${o.t("net.port_uplink")}</span>` : nothing}
    </div>
  </div>`;
}

export const netPortsStyles = css`
  .nports {
    display: grid;
    gap: 4px;
  }
  .nprow {
    display: grid;
    grid-template-columns: repeat(var(--_n, 12), minmax(0, 1fr));
    gap: 4px;
  }
  .np {
    box-sizing: border-box;
    position: relative;
    display: grid;
    place-items: end start;
    min-width: 0;
    min-height: 36px;
    padding: 0 0 2px 4px;
    border: 1px solid transparent;
    border-radius: 6px;
    background: var(--_pc);
    color: var(--_pt, var(--vi-net-on-port, #0c2016));
    font: inherit;
    font-size: 11px;
    font-weight: ${tv("font-weight-label")};
    line-height: 1.2;
    cursor: pointer;
  }
  .np.fast {
    --_pc: var(--vi-net-port-fast, #6cc4ff);
  }
  .np.gig {
    --_pc: var(--vi-net-port-gig, #4fd08a);
  }
  .np.slow {
    --_pc: var(--vi-net-port-slow, #f2d64b);
  }
  .np.on {
    --_pc: var(--vi-net-line, #c9d2e0);
  }
  .np.off {
    --_pc: ${tv("color-panel")};
    --_pt: ${tv("color-text-muted")};
    border-color: ${tv("color-panel-border")};
  }
  .nmk {
    width: 13px;
    height: 13px;
    fill: currentColor;
  }
  .np .nmk {
    position: absolute;
    top: 3px;
    right: 2px;
  }
  .np.sel {
    outline: 2px solid ${tv("color-text")};
    outline-offset: 1px;
  }
  .np:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: 1px;
  }
  .np.dim,
  .npc.dim {
    opacity: 0.3;
  }
  .npc .np.dim {
    opacity: 1;
  }
  .np.disabled {
    border-style: dashed;
  }
  /* Se zařízeními: port i to, co je v něm, je jedno tlačítko; porty drží jednu linku, zařízení jsou vně. */
  .nprow.rich {
    /* Mezera mezi porty patří tlačítku, ať má název víc místa. */
    gap: 4px 0;
    margin: 0 -2.5px;
    align-items: end;
  }
  .nprow.rich.low {
    align-items: start;
    margin-bottom: 12px;
  }
  .npc {
    all: unset;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    cursor: pointer;
    border-radius: 6px;
  }
  .low > .npc {
    flex-direction: column-reverse;
  }
  .npc .np {
    width: calc(100% - 5px);
    max-width: 60px;
  }
  .npc:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: 2px;
  }
  .npf {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    min-width: 0;
    font-size: 11px;
    line-height: 1.25;
    text-align: center;
    color: ${tv("color-text")};
  }
  .low .npf {
    flex-direction: column-reverse;
  }
  .npf small,
  .npf b {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .npf small {
    font-size: inherit;
    white-space: nowrap;
    color: ${tv("color-text-muted")};
  }
  .npf b {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    font-weight: ${tv("font-weight-label")};
    overflow-wrap: break-word;
  }
  /* Jedno dlouhé slovo se neláme, zkrátí se třemi tečkami. */
  .npf b.one {
    display: block;
    white-space: nowrap;
  }
  .npi {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    margin: 3px 0;
    --vi-icon-size: 28px;
  }
  .npi img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .npf i {
    width: 1px;
    height: 6px;
    background: ${tv("color-text-muted")};
  }
  .npwide {
    display: grid;
    gap: 22px;
    align-items: center;
  }
  .npwide .npsfp {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }
  .npsfp {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 8px;
  }
  .npsfp small,
  .npk {
    color: ${tv("color-text-muted")};
    font-size: ${tv("font-size-small")};
  }
  .npkeys {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    padding-top: 2px;
  }
  .npk {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .npk .np {
    width: 11px;
    height: 11px;
    min-height: 0;
    padding: 0;
    border-radius: 3px;
    cursor: auto;
  }
`;
