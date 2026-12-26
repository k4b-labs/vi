// Sdílený díl: stavové štítky (27. 11. 2026) – kompresor, odmrazování, nízký tarif, porucha
// a vlastní. Štítek ukazuje stav entity; porucha je vždy první a rozsvítí kartu červeně.
// Poloha: nahoře, dole, vlevo, vpravo; rozložení za sebou, na celou šířku nebo jen ikony.
// Používají ho Topení, Termostat, Přepínač, Senzor a Audio (a každá karta postavená na kartě Režim).
import { html, nothing, type TemplateResult } from "lit";
import type { HaAction } from "../core/actions";
import type { HomeAssistant } from "../core/types";
import { ruleMatches, type AnimRule, type RuleOp } from "../core/anim-rules";
import { fitTextOn } from "../tokens/readable";

export type StatusKind = "compressor" | "defrost" | "tariff" | "fault" | "custom" | "charging" | "export" | "outage" | "autarky" | "wind" | "rain";
export type StatusPos = "top" | "bottom" | "left" | "right";
export type StatusLayout = "inline" | "fill" | "icons";

export interface StatusChip {
  kind?: StatusKind;
  entity?: string;
  state?: string | string[];
  name?: string;
  off_name?: string;
  icon?: string;
  color?: string;
  show?: "active" | "always";
  text_attr?: string;
  /** Topení: odznak na dlaždici (id části). */
  badge?: string;
  /** Aktivní, až stav trvá aspoň N hodin (návrh 36: „běží déle než N h“); v názvu jde použít {hours}. */
  for_hours?: number;
  tap_action?: HaAction;
  hold_action?: HaAction;
}

/** Konfigurace štítků na kartě. */
export interface StatusConfig {
  status?: StatusChip[];
  status_pos?: StatusPos;
  status_layout?: StatusLayout;
}

export const STATUS_PRESETS: Record<StatusKind, { icon: string; color: string; pulse?: boolean }> = {
  // Barvy přes tokeny stavů, aby je čitelnost stylu (tokens/readable.ts) doladila.
  compressor: { icon: "mdi:cog", color: "var(--vi-status-ok, #3fcf7a)" },
  defrost: { icon: "mdi:snowflake-melt", color: "var(--vi-color-cool, #35c6ff)", pulse: true },
  tariff: { icon: "mdi:flash", color: "var(--vi-status-warn, #ffb43a)" },
  fault: { icon: "mdi:alert-circle", color: "var(--vi-status-crit, #ff5d5d)" },
  custom: { icon: "mdi:information-outline", color: "#b388ff" },
  // Energie (komentář 262): nabíjení, přetoky do sítě, výpadek sítě.
  charging: { icon: "mdi:battery-charging", color: "var(--vi-status-ok, #3fcf7a)" },
  export: { icon: "mdi:transmission-tower-export", color: "var(--vi-color-cool, #35c6ff)" },
  outage: { icon: "mdi:transmission-tower-off", color: "var(--vi-status-crit, #ff5d5d)", pulse: true },
  // Návrh 19.2: soběstačnost dopočítaná kartou Energie (entita není potřeba).
  autarky: { icon: "mdi:leaf", color: "var(--vi-status-ok, #3fcf7a)" },
  // Rolety (koment 388): silný vítr a déšť.
  wind: { icon: "mdi:weather-windy", color: "var(--vi-status-warn, #ffb43a)" },
  rain: { icon: "mdi:weather-pouring", color: "var(--vi-color-cool, #35c6ff)" },
};

/** Hledání entity podle názvu pro předvolbu (Vi ji zkusí najít sama). */
export const STATUS_GUESS: Record<StatusKind, RegExp> = {
  compressor: /kompres|compressor/i,
  defrost: /odmraz|defrost/i,
  tariff: /hdo|tarif|tariff|low_rate|nizky/i,
  fault: /porucha|fault|error|alarm|chyba/i,
  custom: /^$/,
  charging: /charging|nabij/i,
  export: /export|pretok|feed.?in|dodavka/i,
  outage: /grid.?(lost|off|status)|vypadek|off.?grid|island|ostrov/i,
  autarky: /^$/,
  wind: /vitr|wind|gust|naraz/i,
  rain: /dest|rain|srazk|precip/i,
};

const ONOFF = ["binary_sensor", "switch", "input_boolean"];
const OK_TEXTS = ["", "ok", "none", "off", "false", "0", "no", "žádná", "bez poruchy", "normal"];

export function statusList(c: StatusConfig | undefined): StatusChip[] {
  return (Array.isArray(c?.status) ? c!.status : []).filter((x) => x && typeof x === "object" && x.entity);
}

const CHIP_OPS: Record<string, RuleOp> = { "<": "lt", "<=": "le", ">": "gt", ">=": "ge", "!=": "ne" };

/** Podmínka zapsaná v poli stavu štítku: „< 20“, „>= 5“, „!= ok“ (koment O305); jinak undefined. */
export function chipCond(state: StatusChip["state"]): { op: RuleOp; value: string } | undefined {
  const m = typeof state === "string" ? /^\s*(<=|>=|!=|<|>)\s*(.*?)\s*(?:%)?\s*$/.exec(state) : null;
  return m ? { op: CHIP_OPS[m[1]], value: m[2].replace(/^(-?\d+),(\d+)$/, "$1.$2") } : undefined;
}

/** Zápis podmínky do pole stavu (opak chipCond). */
export function chipCondText(op: RuleOp, value: string): string {
  return `${Object.keys(CHIP_OPS).find((k) => CHIP_OPS[k] === op) ?? ""} ${value}`.trim();
}

/** Je štítek aktivní: vlastní stav, jinak zapnuto / číslo > 0; porucha z textu = cokoli kromě „bez poruchy“. */
export function chipActive(hass: HomeAssistant | undefined, x: StatusChip): boolean {
  const on = chipActiveNow(hass, x);
  if (!on || !(Number(x.for_hours) > 0)) return on;
  return chipHours(hass, x) >= Number(x.for_hours);
}

/** Kolik celých hodin trvá současný stav entity štítku (0 = neznámo). */
export function chipHours(hass: HomeAssistant | undefined, x: StatusChip): number {
  const since = Date.parse(String((x.entity ? hass?.states?.[x.entity] : undefined)?.last_changed ?? ""));
  return Number.isFinite(since) ? Math.max(0, (Date.now() - since) / 3600e3) : 0;
}

function chipActiveNow(hass: HomeAssistant | undefined, x: StatusChip): boolean {
  if (x.kind === "autarky") return true;
  const st = x.entity ? hass?.states?.[x.entity] : undefined;
  if (!st) return false;
  const s = String(st.state);
  const cond = chipCond(x.state);
  if (cond) return cond.value !== "" && s !== "unavailable" && s !== "unknown" && ruleMatches(cond, s);
  if (x.state !== undefined) return (Array.isArray(x.state) ? x.state : [x.state]).map((v) => String(v).toLowerCase()).includes(s.toLowerCase());
  if (s === "unavailable" || s === "unknown") return false;
  const dom = x.entity!.split(".")[0];
  const n = Number(s);
  if (x.kind === "fault" && !ONOFF.includes(dom) && !Number.isFinite(n)) return !OK_TEXTS.includes(s.toLowerCase());
  return Number.isFinite(n) && s.trim() !== "" ? n > 0 : ["on", "heat", "heating", "open", "true", "home", "playing"].includes(s);
}

export function chipText(hass: HomeAssistant | undefined, t: (k: string) => string, x: StatusChip, active: boolean): string {
  const kind = x.kind ?? "custom";
  if (!active) return x.off_name || (kind === "tariff" ? t("heat.st_tariff_off") : x.name || t(`heat.st_${kind}`));
  const name = (x.name || t(`heat.st_${kind}`)).replace(/\{hours\}/g, String(Math.floor(chipHours(hass, x))));
  if (kind !== "fault") return name;
  const st = x.entity ? hass?.states?.[x.entity] : undefined;
  const extra = x.text_attr ? st?.attributes?.[x.text_attr] : st && !["on", "off"].includes(String(st.state)) && !Number.isFinite(Number(st.state)) ? st.state : undefined;
  return extra ? `${name}: ${String(extra)}` : name;
}

/**
 * Pravidlo Animací podle stavu pro poruchu (27. 11. 2026): karta se při poruše rozsvítí
 * červeně přes sdílené animace (upravit jde v Efekty → Animace podle stavu).
 * Vypínač / binární čidlo = zapnuto, číslo > 0, text jiný než „ok“.
 */
export function faultRule(hass: HomeAssistant | undefined, entity: string): AnimRule {
  const dom = entity.split(".")[0];
  const n = Number(hass?.states?.[entity]?.state);
  const cond: Pick<AnimRule, "op" | "value"> = ONOFF.includes(dom) ? { op: "eq", value: "on" } : Number.isFinite(n) ? { op: "gt", value: "0" } : { op: "ne", value: "ok" };
  return { entity, ...cond, animation: "pulse", color: "#ff5d5d", intensity: 80 };
}

/**
 * Automatické pravidlo poruchy jde za štítkem (koment O39): štítek dostal jinou entitu nebo zmizel, pravidlo se
 * přepíše nebo odebere. Pravidlo, které uživatel upravil, zůstane. Beze změny vrátí stejné pole.
 */
export function moveFaultRule(hass: HomeAssistant | undefined, rules: AnimRule[], from: string, to: string | undefined): AnimRule[] {
  const auto = (r: AnimRule) => r.entity === from && r.animation === "pulse" && r.color === "#ff5d5d" && r.intensity === 80;
  if (from === to || !rules.some(auto)) return rules;
  const has = rules.some((r) => r.entity === to);
  return rules.flatMap((r) => (!auto(r) ? [r] : to && !has ? [faultRule(hass, to)] : []));
}

export interface ChipGestures {
  down: (e: PointerEvent) => void;
  move: (e: PointerEvent) => void;
  up: (e: PointerEvent) => void;
  click: (e: MouseEvent) => void;
  ctx: (e: Event) => void;
  key: (e: KeyboardEvent) => void;
}

/**
 * Řada (nebo sloupec vlevo / vpravo) štítků; porucha první. faultOnly = Minimalistická podoba.
 * gest vrátí gesta štítku (ťuknutí = podrobnosti, vlastní akce), look třídy a styl animací podle stavu.
 */
export function renderStatusChips(o: {
  /** Karta: vlastní barva štítku se doladí pro čitelnost na jejím povrchu. */
  host?: Element;
  config: StatusConfig | undefined;
  hass: HomeAssistant | undefined;
  t: (k: string) => string;
  gest: (x: StatusChip, text: string) => ChipGestures;
  look?: (k: number) => { cls?: string; style?: string };
  faultOnly?: boolean;
  /** Poloha vynucená kartou (např. nahoře v malé podobě). */
  pos?: StatusPos;
}): TemplateResult | typeof nothing {
  const all = statusList(o.config).map((x, k) => ({ x, k, on: chipActive(o.hass, x) }));
  const shown = all.filter(({ x, on }) => (o.faultOnly ? x.kind === "fault" && on : on || x.show === "always"));
  if (!shown.length) return nothing;
  shown.sort((a, b) => Number(b.x.kind === "fault" && b.on) - Number(a.x.kind === "fault" && a.on));
  const pos = o.pos ?? o.config?.status_pos ?? "top";
  const side = pos === "left" || pos === "right";
  const lay = o.config?.status_layout ?? "inline";
  return html`<div class="vstat ${lay} p-${pos} ${side ? "side" : ""}" part="status">${shown.map(({ x, k, on }) => {
    const pre = STATUS_PRESETS[x.kind ?? "custom"];
    const text = chipText(o.hass, o.t, x, on);
    const rule = o.look?.(k) ?? {};
    const g = o.gest(x, text);
    return html`<span class="vchip ${on ? "on" : "off"} ${on && pre.pulse ? "pulse" : ""} ${x.kind === "fault" && on ? "fault" : ""} ${rule.cls ?? ""}" style=${`--_c:${(o.host && x.color ? fitTextOn(x.color, o.host) : x.color) || pre.color};${rule.style ?? ""}`}
      role="button" tabindex="0" aria-label=${text} title=${text}
      @pointerdown=${g.down} @pointermove=${g.move} @pointerup=${g.up} @pointercancel=${g.up} @click=${(e: MouseEvent) => (e.stopPropagation(), g.click(e))} @contextmenu=${g.ctx} @keydown=${g.key}>
      <vi-icon .icon=${x.icon || pre.icon} ?on=${on}></vi-icon>${lay === "icons" ? nothing : html`<span>${text}</span>`}
    </span>`;
  })}</div>`;
}

/** Obal pro polohu vlevo / vpravo: sloupec štítků vedle obsahu (nahoře / dole vrátí obsah beze změny). */
export function wrapStatusSide(chips: TemplateResult | typeof nothing, pos: StatusPos | undefined, body: unknown): unknown {
  if (chips === nothing || (pos !== "left" && pos !== "right")) return body;
  return html`<div class="vstat-row ${pos}">${pos === "left" ? chips : nothing}<div class="vstat-main">${body}</div>${pos === "right" ? chips : nothing}</div>`;
}
