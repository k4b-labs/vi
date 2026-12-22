// Sdílený díl: barevné kolo (návrh 34, bod 15). Odstín = úhel, sytost = vzdálenost od středu.
// Nový díl: žádný stávající nevybírá odstín a sytost najednou (posuvník umí jen odstín).
// Během tažení se značka hýbe hned a barva se průběžně posílá (koment 602), poslední po puštění.
// Šipky na klávesnici: vlevo / vpravo odstín ±10°, nahoru / dolů sytost ±10 %.
// Tlačítko 🎨 s kolem v okně (wheelButton) mají Světlo a řádek světla v Entitách (návrh 35, bod 6).
// Části pro vlastní CSS: color-wheel, color-wheel-thumb.
import { html, nothing, type TemplateResult } from "lit";
import { floatSupported, renderFloat, toggleFloat } from "./floating";
import { LIGHT_MS, Throttle } from "./live";

export interface ColorWheelOptions {
  /** Odstín 0–360. */
  h: number;
  /** Sytost 0–100. */
  s: number;
  label: string;
  disabled?: boolean;
  /** Velikost kola (CSS délka); výchozí token size-color-wheel. */
  size?: string;
  onPick: (h: number, s: number) => void;
}

/** Průběžné odesílání a barva před tažením pro každé kolo. */
const drags = new WeakMap<Element, { sent: Throttle; from: [number, number] }>();

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Odstín a sytost z bodu v kole (střed 0,0, poloměr 1). */
export function wheelHs(x: number, y: number): [number, number] {
  const h = ((Math.atan2(y, x) * 180) / Math.PI + 360 + 90) % 360;
  const s = clamp(Math.hypot(x, y), 0, 1) * 100;
  return [Math.round(h), Math.round(s)];
}

/** Poloha značky v % (left, top) pro odstín a sytost. */
export function wheelPos(h: number, s: number): [number, number] {
  const a = ((h - 90) * Math.PI) / 180;
  const r = clamp(s, 0, 100) / 100;
  return [50 + Math.cos(a) * r * 50, 50 + Math.sin(a) * r * 50];
}

export function renderColorWheel(o: ColorWheelOptions): TemplateResult {
  const [l, t] = wheelPos(o.h, o.s);
  const at = (el: HTMLElement, e: PointerEvent): [number, number] => {
    const r = el.getBoundingClientRect();
    return wheelHs(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const move = (el: HTMLElement, h: number, s: number) => {
    const th = el.querySelector(".cwthumb") as HTMLElement | null;
    const [x, y] = wheelPos(h, s);
    if (th) {
      th.style.left = `${x}%`;
      th.style.top = `${y}%`;
      th.style.background = `hsl(${h} ${s}% ${100 - s / 2}%)`;
    }
    el.setAttribute("aria-valuetext", `${h}° · ${s} %`);
  };
  return html`<div
    class="cwheel"
    part="color-wheel"
    role="slider"
    tabindex=${o.disabled ? -1 : 0}
    aria-label=${o.label}
    aria-valuemin="0"
    aria-valuemax="360"
    aria-valuenow=${String(Math.round(o.h))}
    aria-valuetext=${`${Math.round(o.h)}° · ${Math.round(o.s)} %`}
    aria-disabled=${o.disabled ? "true" : "false"}
    style=${o.size ? `--_cw:${o.size}` : ""}
    @pointerdown=${(e: PointerEvent) => {
      if (o.disabled) return;
      const el = e.currentTarget as HTMLElement;
      el.setPointerCapture(e.pointerId);
      el.dataset.drag = "1";
      drags.set(el, { sent: new Throttle(LIGHT_MS), from: [Math.round(o.h), Math.round(o.s)] });
      const [h, s] = at(el, e);
      move(el, h, s);
    }}
    @pointermove=${(e: PointerEvent) => {
      const el = e.currentTarget as HTMLElement;
      if (el.dataset.drag !== "1") return;
      const [h, s] = at(el, e);
      move(el, h, s);
      drags.get(el)?.sent.run(() => o.onPick(h, s));
    }}
    @pointerup=${(e: PointerEvent) => {
      const el = e.currentTarget as HTMLElement;
      if (el.dataset.drag !== "1") return;
      delete el.dataset.drag;
      const [h, s] = at(el, e);
      const sent = drags.get(el)?.sent;
      if (sent) sent.finish(() => o.onPick(h, s));
      else o.onPick(h, s);
    }}
    @pointercancel=${(e: PointerEvent) => {
      const el = e.currentTarget as HTMLElement;
      delete el.dataset.drag;
      const d = drags.get(el);
      d?.sent.stop();
      if (d?.sent.used) o.onPick(...d.from);
      move(el, ...(d?.from ?? [Math.round(o.h), Math.round(o.s)]));
    }}
    @keydown=${(e: KeyboardEvent) => {
      if (o.disabled) return;
      const d: Record<string, [number, number]> = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] };
      const k = d[e.key];
      if (!k) return;
      e.preventDefault();
      o.onPick(Math.round((o.h + k[0] + 360) % 360), clamp(Math.round(o.s + k[1]), 0, 100));
    }}
  >
    <i class="cwthumb" part="color-wheel-thumb" style=${`left:${l}%;top:${t}%;background:hsl(${Math.round(o.h)} ${Math.round(o.s)}% ${100 - o.s / 2}%)`}></i>
  </div>`;
}

/** Odstín a sytost světla (atribut hs_color), jinak 0, 0. */
export function lightHs(st: { attributes?: Record<string, unknown> } | undefined): [number, number] {
  const hs = Array.isArray(st?.attributes?.hs_color) ? (st!.attributes!.hs_color as unknown[]) : [];
  return [Number(hs[0]) || 0, Number(hs[1]) || 0];
}

/**
 * Tlačítko 🎨: v okně (popup, plovoucí nad kartou) nebo pod kartou (below: karta kolo ukáže sama podle `open`).
 * Ve starším prohlížeči bez plovoucích oken se v podobě popup nic neukáže.
 */
export function wheelButton(o: { label: string; dialogLabel: string; mode: "popup" | "below"; floatId: string; open?: boolean; onToggle?: () => void; content: () => TemplateResult }): TemplateResult | typeof nothing {
  if (o.mode === "popup" && !floatSupported) return nothing;
  return html`<button
      type="button"
      class="lt-wbtn ${o.mode === "below" && o.open ? "on" : ""}"
      aria-label=${o.label}
      aria-haspopup=${o.mode === "popup" ? "dialog" : nothing}
      aria-expanded=${o.mode === "below" ? (o.open ? "true" : "false") : nothing}
      @click=${(e: Event) => {
        e.stopPropagation();
        if (o.mode === "popup") toggleFloat(e.currentTarget as HTMLElement, o.floatId);
        else o.onToggle?.();
      }}
    >
      <span class="lt-wico" aria-hidden="true"></span></button
    >${o.mode === "popup" ? renderFloat({ id: o.floatId, label: o.dialogLabel, content: html`<div class="lt-wheel">${o.content()}</div>` }) : nothing}`;
}
