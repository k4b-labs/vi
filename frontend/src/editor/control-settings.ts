// Nastavení posuvníků (skupina Posuvníky): galerie 13 vzhledů posuvníku, 13 vzhledů kruhového
// ovladače a 13 vzorů jeho středu s živým náhledem, pod každou galerií vlastní úpravy.
// Sdílí ho editor karty (Vzhled → Posuvníky) i Nastavení Vi (sekce Posuvníky); zapisuje tokeny.
import { bandsField } from "./bands-field";
import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import { property } from "lit/decorators.js";
import { DialController, renderDial } from "../parts/dial";
import { partsStyles } from "../parts/parts-styles";
import { renderSlider } from "../parts/slider";
import { switchClasses, switchFace, switchWide } from "../parts/switch";
import { LOOKS, PART_TOKENS, STYLE_TOKEN, applyLook, dialLook, sliderLook, switchLook, type ControlPart } from "../tokens/control-looks";
import { limitFor } from "../tokens/limits";
import { TOKEN_DEFAULTS, cssVar, tv, type TokenName } from "../tokens/tokens";
import { segmentedField, tokenField } from "./fields";

/** Posuvník karty s vlastním stylem i úpravami (tokeny jen pro něj, přes společné). */
export type SliderTarget = { key?: string; title: string; tokens: Record<string, string> | undefined; setTokens: (tokens: Record<string, string> | undefined) => void };

export interface ControlSettingsOptions {
  style: Record<string, string> | undefined;
  /** Hodnota z vyšší vrstvy (výchozí vzhled, můj vzhled, vestavěná). */
  inherited: (name: TokenName) => string;
  t: (key: string, vars?: Record<string, string>) => string;
  setStyle: (style: Record<string, string>) => void;
  /**
   * Posuvníky karty, každý s vlastním stylem: místo jedné galerie stylu posuvníku se
   * ukáže galerie pro každý. value = vybraný styl (jinak styl z tokenu slider-style).
   */
  sliderTargets?: SliderTarget[];
  /** Další oblouky kruhového ovladače s vlastním stylem (Termostat: Druhý oblouk). Hlavní oblouk se pak jmenuje Hlavní oblouk. */
  dialTargets?: (SliderTarget & { inherited?: (n: TokenName) => string | undefined })[];
  /** Které části ukázat (výchozí všechny; editor karty má Posuvníky a Přepínače zvlášť). */
  parts?: ControlPart[];
  /**
   * Volby karty na začátku „Upravit tvar a barvy“ (23. 11. 2026): tloušťka, popisky minima
   * a maxima. Klíč = část (dial, slider) nebo klíč posuvníku karty (SliderTarget.key).
   */
  partExtra?: Partial<Record<string, TemplateResult>>;
}

/** Živý náhled jednoho vzhledu (posuvník nebo ovladač) se stejnými díly jako karta. */
export class ViControlPreview extends LitElement {
  @property() kind: ControlPart = "slider";
  /** Výsledné tokeny náhledu (vyšší vrstva + vzhled). */
  @property({ attribute: false }) tokens: Record<string, string> = {};
  private dial = new DialController(this, () => ({ min: 0, max: 100, step: 1, value: 70, disabled: true }), () => undefined);

  protected updated(): void {
    for (const [k, v] of Object.entries(this.tokens)) this.style.setProperty(cssVar(k as TokenName), v);
  }

  render() {
    const v = (n: TokenName) => this.tokens[n] ?? TOKEN_DEFAULTS[n];
    if (this.kind === "switch") {
      const l = switchLook(v);
      const tx = { on: "ON", off: "OFF" };
      const one = (on: boolean) => {
        const face = switchFace(l, on, tx);
        return html`<span class="rbtn power ${face ? "bev" : ""} ${switchWide(l) ? "wide" : ""} shape-${l.shape} ${switchClasses(l)} ${on ? "on" : ""}"
          >${face ?? html`<vi-icon .icon=${"mdi:power"}></vi-icon>`}</span
        >`;
      };
      return html`<div class="swrow">${one(false)}${one(true)}</div>`;
    }
    if (this.kind === "slider")
      return renderSlider({
        min: 0,
        max: 100,
        step: 1,
        value: 60,
        label: "",
        valueText: "",
        ticks: [25, 75],
        active: true,
        look: sliderLook(v),
        onInput: () => undefined,
        onCommit: () => undefined,
      });
    return renderDial(
      {
        min: 0,
        max: 100,
        step: 1,
        value: 70,
        active: true,
        offText: "",
        unit: "%",
        caption: "",
        label: "",
        minLabel: "",
        maxLabel: "",
        minIcon: "",
        maxIcon: "",
        disabled: true,
        look: { ...dialLook(v), ends: false },
      },
      this.dial,
    );
  }

  static styles = [
    partsStyles,
    css`
      :host {
        display: block;
        --_state: ${tv("color-accent-2")};
        pointer-events: none;
      }
      .slider {
        margin: 0;
        width: 100%;
      }
      .srow {
        display: none;
      }
      /* Vypnutý a zapnutý vedle sebe; široké (posuvné) se do políčka galerie nevejdou, proto pod sebou. */
      .swrow {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: ${tv("space-buttons")};
        min-width: 0;
      }
      .swrow .rbtn {
        flex: none;
      }
    `,
  ];
}

/** Volby (enum) části: v úpravách jako přepínač, ostatní tokeny jako pole. */
const ENUMS: Partial<Record<TokenName, string[]>> = {};
for (const part of Object.keys(PART_TOKENS) as ControlPart[])
  for (const n of PART_TOKENS[part]) {
    const l = limitFor(n);
    if (l.kind === "enum") ENUMS[n] = l.values;
  }

export function renderControlSettings(o: ControlSettingsOptions): TemplateResult {
  /** Jedna část (posuvník, ovladač, knoflík, přepínač) nad zdrojem tokenů: galerie a úpravy v jednom rámečku. */
  const part = (
    p: ControlPart,
    title: string,
    src: { style: Record<string, string> | undefined; inherited: (n: TokenName) => string; setStyle: (s: Record<string, string>) => void },
    extraKey: string = p,
  ) => {
    const extra = o.partExtra?.[extraKey];
    const value = (n: TokenName) => src.style?.[n] ?? src.inherited(n);
    const patch = (name: TokenName, v: string | undefined) => {
      const next = { ...(src.style ?? {}) };
      if (v === undefined) delete next[name];
      else next[name] = v;
      src.setStyle(next);
    };
    // Vybraný styl: vlastní, jinak převzatý (u posuvníku karty společný styl karty / Nastavení Vi).
    const styleNow = src.style?.[STYLE_TOKEN[p]] ?? src.inherited(STYLE_TOKEN[p]);
    const active = LOOKS[p].find((l) => l.id === styleNow)?.id;
    // Náhled: hodnoty z vyšší vrstvy a zdroje, přes ně tokeny vzhledu.
    const base = Object.fromEntries(PART_TOKENS[p].map((n) => [n, value(n)]));
    const fields = PART_TOKENS[p]
      .filter((n) => n !== STYLE_TOKEN[p])
      // Vlastní barva výplně jen u výplně Vlastní (24. 11. 2026).
      .filter((n) => n !== "dial-fill-color" || value("dial-fill") === "custom")
      // Pásma barev jen u výplně Pásma barev; editor s posuvnými hranicemi (24. 11. 2026).
      .filter((n) => n !== "dial-bands" || value("dial-fill") === "bands")
      .map((n) =>
        n === "dial-bands"
          ? bandsField({ label: o.t("looks.t_dial-bands"), value: src.style?.[n], inherited: src.inherited(n), onChange: (x) => patch(n, x), t: o.t })
          : ENUMS[n]
          ? segmentedField<string>({
              label: o.t(`looks.t_${n}`),
              value: value(n),
              options: ENUMS[n]!.map((x) => ({ value: x, label: o.t(`looks.opt_${x}`) })),
              onChange: (x) => patch(n, x),
            })
          : tokenField({ name: n, label: o.t(`looks.t_${n}`), value: src.style?.[n], inherited: src.inherited(n), color: n.startsWith("color-") || limitFor(n).kind === "color", t: o.t, onChange: (x) => patch(n, x) }),
      );
    return html`<div class="look-part">
      <details class="look-pick">
        <summary class="group-title">${title}: <b>${o.t(`looks.${p}_${active ?? "custom"}`)}</b></summary>
        <div class="look-gallery" role="radiogroup" aria-label=${title}>
          ${LOOKS[p].map(
            (l) => html`<button
              type="button"
              class="look-tile"
              role="radio"
              aria-checked=${active === l.id ? "true" : "false"}
              @click=${() => src.setStyle(applyLook(src.style, p, l.id === LOOKS[p][0].id && src !== main ? { ...l, tokens: { [STYLE_TOKEN[p]]: l.id } } : l))}
            >
              <vi-control-preview .kind=${p === "disc" ? "dial" : p} .tokens=${{ ...base, ...(p === "disc" ? dialBase(o) : {}), [STYLE_TOKEN[p]]: l.id, ...l.tokens }}></vi-control-preview>
              <span>${o.t(`looks.${p}_${l.id}`)}</span>
            </button>`,
          )}
        </div>
      </details>
      ${fields.length || extra
        ? html`<details class="look-custom">
            <summary>${o.t("looks.customize")}</summary>
            <div class="look-fields">${extra ?? nothing}${fields}</div>
          </details>`
        : nothing}
    </div>`;
  };
  const main = { style: o.style, inherited: o.inherited, setStyle: o.setStyle };
  return html`${(o.parts ?? (["slider", "dial", "disc", "switch"] as ControlPart[])).map((p) =>
    p === "slider" && o.sliderTargets?.length
      ? o.sliderTargets.map((tg) =>
          part(
            p,
            tg.title,
            {
              style: tg.tokens,
              // Posuvník bez vlastní hodnoty přebírá společné nastavení karty (a výš Nastavení Vi).
              inherited: (n) => o.style?.[n] ?? o.inherited(n),
              setStyle: (s) => tg.setTokens(Object.keys(s).length ? s : undefined),
            },
            tg.key ?? p,
          ),
        )
      : p === "dial" && o.dialTargets?.length
        ? html`${part(p, o.t("looks.dial_main"), main)}${o.dialTargets.map((tg) =>
            part(
              p,
              tg.title,
              {
                style: tg.tokens,
                inherited: (n) => tg.inherited?.(n) ?? o.style?.[n] ?? o.inherited(n),
                setStyle: (s) => tg.setTokens(Object.keys(s).length ? s : undefined),
              },
              tg.key ?? p,
            ),
          )}`
        : part(p, o.t(`looks.${p}`), main),
  )}`;
}

/** Ovladač v náhledu středu má vzhled ovladače z vyšší vrstvy a vlastního nastavení. */
function dialBase(o: ControlSettingsOptions): Record<string, string> {
  return Object.fromEntries(PART_TOKENS.dial.map((n) => [n, o.style?.[n] ?? o.inherited(n)]));
}

/** Styly galerie (patří do stylů editoru a panelu). */
export const controlSettingsStyles = css`
  /* Styl a jeho úpravy patří k sobě: jeden rámeček na část (posuvník, ovladač, knoflík, přepínač). */
  .look-part {
    border: ${tv("border-width")} solid var(--_line);
    border-radius: ${tv("radius-row")};
    padding: 0 ${tv("space-panel")};
    margin: ${tv("space-panel")} 0;
    background: ${tv("color-panel")};
  }
  .look-part .look-custom {
    border-top: ${tv("border-width")} dashed var(--_line);
    margin-top: ${tv("space-panel")};
  }
  .look-gallery {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    gap: ${tv("space-panel")};
  }
  .look-tile {
    display: grid;
    gap: ${tv("space-status-top")};
    padding: ${tv("space-panel")};
    border-radius: ${tv("radius-row")};
    border: ${tv("border-width")} solid var(--_line);
    background: ${tv("color-panel")};
    color: inherit;
    font: inherit;
    font-size: ${tv("font-size-small")};
    cursor: pointer;
    text-align: center;
  }
  .look-tile[aria-checked="true"] {
    border-color: var(--_accent);
    box-shadow: 0 0 0 ${tv("border-width")} var(--_accent);
  }
  .look-tile vi-control-preview {
    min-height: ${tv("size-touch")};
    display: grid;
    align-items: center;
    padding: 0 ${tv("space-panel")};
  }
  .look-pick > summary,
  .look-custom summary {
    cursor: pointer;
    min-height: ${tv("size-touch")};
    display: flex;
    align-items: center;
    font-weight: ${tv("font-weight-label")};
  }
  .look-fields {
    display: grid;
    gap: ${tv("space-section")};
  }
`;
