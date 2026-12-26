// Sdílený díl: řada režimů (Termostat: topení, chlazení, auto, vypnuto; 24. 11. 2026).
// Segmentový přepínač, aktivní režim v barvě stavu. Části pro vlastní CSS: modes, mode.
import { html, nothing, type TemplateResult } from "lit";

export interface ModeItem {
  id: string;
  label: string;
  icon?: string;
  /** Vzhled jednoho tlačítka (připomínka 183): co ukázat, velikost ikony a textu, barva aktivního. */
  show?: "both" | "icon" | "text";
  iconSize?: number;
  textSize?: number;
  color?: string;
  /** Animace podle stavu (core/anim-rules.ts ruleStyle). */
  cls?: string;
  style?: string;
  /** Ikona vždy zapnutá (true) nebo vždy vypnutá (false) bez ohledu na výběr (Zámek: Odemknout = otevřený třmen, Zamknout = zavřený). */
  iconOn?: boolean;
  /** Jen toto tlačítko nejde zmáčknout (vrata na jedno relé). */
  disabled?: boolean;
}

const px = (n: unknown, lo: number, hi: number): number | undefined => {
  const v = Number(n);
  return n !== undefined && n !== "" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined;
};
const safeColor = (c: string | undefined): string | undefined => (c && /^[#a-z0-9(),.%\s-]+$/i.test(c) ? c : undefined);

/** Za lomítkem smí řádek zalomit („Vytápění/<zalomení>Chlazení“), slova se nedělí uprostřed. */
const wrapAtSlash = (s: string): unknown[] => s.split("/").flatMap((x, i) => (i ? [html`/<wbr />`, x] : [x]));

/**
 * Šířka tlačítek: „auto“ (výchozí) = tlačítka v řadě si dělí celou šířku (1 = celá, 2 = půlky, 3 = třetiny…),
 * „fixed“ = stejné sloupce jako v mřížce (24. 11. 2026).
 */
export function renderModes(o: {
  items: ModeItem[];
  active?: string;
  label: string;
  disabled?: boolean;
  /** inline = Za sebou: tlačítka jen tak široká jako obsah (27. 11. 2026). */
  width?: "auto" | "fixed" | "inline";
  /** Animace (výchozí zapnuto): zvýraznění sklouzne, stisk, ikona aktivního režimu podle stavu. */
  animate?: boolean;
  lang?: string;
  /** Jen ukazuje stav: tlačítka nejdou zmáčknout, nevypadají ale vypnutě (připomínka 184). */
  readonly?: boolean;
  /** Po klepnutí tlačítko krátce blikne pozadím vybrané položky (Rolety, komenty 377–382). */
  flash?: boolean;
  onSelect: (id: string) => void;
}): TemplateResult {
  const anim = o.animate !== false;
  const act = o.items.find((m) => m.id === o.active);
  const actColor = safeColor(act?.color);
  return html`<div class="modes ${o.width === "fixed" ? "" : o.width === "inline" ? "inline" : "fill"} ${anim ? "anim" : ""} ${o.readonly ? "ro" : ""}" part="modes" role="radiogroup" aria-label=${o.label} aria-readonly=${o.readonly ? "true" : nothing} lang=${o.lang || nothing} style=${actColor ? `--_state:${actColor}` : nothing}>
    ${anim ? html`<span class="mode-ind" part="mode-indicator" aria-hidden="true"></span>` : nothing}
    ${o.items.map((m) => {
      const icon = m.icon && m.show !== "text" ? m.icon : undefined;
      const text = m.show !== "icon" || !icon;
      const is = px(m.iconSize, 10, 64);
      const ts = px(m.textSize, 8, 32);
      const st = `${is ? `--vi-icon-size:${is}px;` : ""}${ts ? `font-size:${ts}px;` : ""}${m.style ?? ""}`;
      return html`<button
        type="button"
        role="radio"
        class="mode ${m.id === o.active ? "active" : ""} ${m.cls ?? ""}"
        part="mode"
        data-mode=${m.id}
        aria-checked=${m.id === o.active ? "true" : "false"}
        aria-label=${text ? nothing : m.label}
        title=${text ? nothing : m.label}
        tabindex=${o.readonly ? "-1" : nothing}
        style=${st || nothing}
        ?disabled=${o.disabled || m.disabled}
        @click=${(e: Event) => {
          if (o.readonly) return;
          if (o.flash) flashButton(e.currentTarget as HTMLElement);
          o.onSelect(m.id);
        }}
      >
        ${icon ? html`<vi-icon .icon=${icon} ?on=${m.iconOn ?? (anim && m.id === o.active)} ?still=${m.iconOn !== undefined || !anim || m.id !== o.active}></vi-icon>` : nothing}${text ? html`<span>${wrapAtSlash(m.label)}</span>` : nothing}
      </button>`;
    })}
  </div>`;
}

/**
 * Krátké bliknutí po klepnutí (atribut data-flash, ten Lit nepřepisuje): animace vi-mode-flash
 * v parts-styles.ts; znovu spustí i při rychlém opakovaném klepnutí.
 */
const flashTimers = new WeakMap<HTMLElement, number>();

export function flashButton(b: HTMLElement | null): void {
  if (!b) return;
  b.removeAttribute("data-flash");
  void b.offsetWidth;
  b.setAttribute("data-flash", "");
  window.clearTimeout(flashTimers.get(b));
  flashTimers.set(
    b,
    window.setTimeout(() => b.removeAttribute("data-flash"), 1600),
  );
}

/**
 * Podrží zvýraznění klepnutého tlačítka, dokud běží potvrzení nebo zadání kódu (koment 421): atribut
 * data-hold. Vrátí funkci pro uvolnění – po provedení (done) tlačítko ještě chvíli bliká jako po klepnutí,
 * po zrušení zhasne hned.
 */
export function holdButton(b: HTMLElement | null): (done: boolean) => void {
  if (!b) return () => undefined;
  b.setAttribute("data-hold", "");
  return (done) => {
    b.removeAttribute("data-hold");
    if (done) flashButton(b);
    else b.removeAttribute("data-flash");
  };
}

const watched = new WeakSet<Element>();

/**
 * Posune zvýraznění (.mode-ind) pod vybrané tlačítko v každé animované řadě (.anim): režimy,
 * přepínač Bílá / Barva. Volá karta po každém vykreslení; při změně velikosti řady znovu.
 * Poprvé se zvýraznění jen ukáže (bez sklouznutí), další změny sklouznou.
 */
export function placeIndicators(root: ParentNode): void {
  for (const box of root.querySelectorAll<HTMLElement>(".anim")) {
    const ind = box.querySelector<HTMLElement>(":scope > .mode-ind");
    if (!ind) continue;
    // Řada ještě nemusí mít rozměr (karta se teprve vkládá): umístí se při první změně velikosti.
    if (!watched.has(box) && typeof ResizeObserver !== "undefined") {
      watched.add(box);
      new ResizeObserver(() => placeIndicators(box.parentElement ?? box)).observe(box);
    }
    const act = box.querySelector<HTMLElement>(':scope > [aria-checked="true"]');
    if (!act || act.offsetWidth === 0) {
      ind.style.opacity = "0";
      box.classList.remove("placed");
      continue;
    }
    const first = !box.classList.contains("placed");
    if (first) ind.classList.add("jump");
    ind.style.opacity = "";
    ind.style.width = `${act.offsetWidth}px`;
    ind.style.height = `${act.offsetHeight}px`;
    ind.style.transform = `translate(${act.offsetLeft}px, ${act.offsetTop}px)`;
    box.classList.add("placed");
    if (first) requestAnimationFrame(() => requestAnimationFrame(() => ind.classList.remove("jump")));
  }
}
