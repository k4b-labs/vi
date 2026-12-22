// Nastavení ikon (skupina Ikony): tvar dlaždice, styl, světlo, animace, velikosti.
// Sdílí ho editor karty (Vzhled → Ikony) i Nastavení Vi (sekce Ikony); zapisuje jen tokeny.
// Tvar dlaždice není token: je to volba, která nastaví radius-tile, color-tile a icon-tile-border.
import { html, nothing, type TemplateResult } from "lit";
import { TOKEN_DEFAULTS, type TokenName } from "../tokens/tokens";
import { segmentedField, tokenField } from "./fields";

type LampKind = "warm" | "cool" | "bulb" | "custom";

export type TileShape = "rounded" | "circle" | "square" | "none" | "hidden";

export interface IconSettingsOptions {
  style: Record<string, string> | undefined;
  /** Hodnota z vyšší vrstvy (výchozí vzhled, můj vzhled, vestavěná). */
  inherited: (name: TokenName) => string;
  t: (key: string, vars?: Record<string, string>) => string;
  setStyle: (style: Record<string, string>) => void;
  /** Část: „style“ = jen Styl ikon (hned pod přepínačem převzít výchozí), „rest“ = ostatní; bez volby vše. */
  only?: "style" | "rest" | "plain";
  /** Bez velikostí dlaždice: editor karty má jedno pole pro svou podobu nad skupinou (koment O59). */
  noSizes?: boolean;
}

const pxOf = (v: string) => parseFloat(v) || 0;

/** Tvar dlaždice podle výsledných hodnot tokenů. */
export function tileShape(value: (n: TokenName) => string): TileShape {
  if (value("icon-visible") === "off") return "hidden";
  if (value("color-tile") === "transparent" && pxOf(value("icon-tile-border")) === 0) return "none";
  const r = pxOf(value("radius-tile"));
  if (r >= 28) return "circle";
  if (r === 0) return "square";
  return "rounded";
}

/** Tokeny, které nastaví zvolený tvar (undefined = smazat, převzít z vyšší vrstvy). */
export function shapeTokens(shape: TileShape): Partial<Record<TokenName, string | undefined>> {
  const base = { "radius-tile": undefined, "radius-tile-small": undefined, "color-tile": undefined, "icon-tile-border": undefined, "icon-visible": undefined };
  switch (shape) {
    case "hidden":
      return { ...base, "icon-visible": "off" };
    case "circle":
      return { ...base, "radius-tile": "48px", "radius-tile-small": "48px" };
    case "square":
      return { ...base, "radius-tile": "0px", "radius-tile-small": "0px" };
    case "none":
      return { ...base, "color-tile": "transparent", "icon-tile-border": "0px" };
    default:
      return base;
  }
}

export function renderIconSettings(o: IconSettingsOptions): TemplateResult {
  const value = (n: TokenName) => o.style?.[n] ?? o.inherited(n);
  const patch = (changes: Partial<Record<TokenName, string | undefined>>) => {
    const next = { ...(o.style ?? {}) };
    for (const [k, v] of Object.entries(changes)) {
      if (v === undefined) delete next[k];
      else next[k] = v;
    }
    o.setStyle(next);
  };
  const field = (name: TokenName) =>
    tokenField({
      name,
      label: o.t(`token.${name}`),
      value: o.style?.[name],
      inherited: o.inherited(name),
      color: name.startsWith("color-"),
      t: o.t,
      onChange: (v) => patch({ [name]: v }),
    });
  const seg = <T extends string>(name: TokenName, label: string, options: [T, string][]) =>
    segmentedField<T>({
      label,
      value: value(name) as T,
      options: options.map(([v, l]) => ({ value: v, label: l })),
      onChange: (v) => patch({ [name]: v }),
    });
  const shape = tileShape(value);
  const style = seg<"vi" | "classic">("icon-style", o.t("editor.icon_style"), [
    ["vi", o.t("editor.icon_style_vi")],
    ["classic", o.t("editor.icon_style_classic")],
  ]);
  if (o.only === "style") return style;
  // Karta bez hlavní ikony (Topení, připomínka 102): jen styl a animace ikon, tvar a velikost dlaždice nemá.
  if (o.only === "plain")
    return html`${style}
      ${seg<"running" | "paused">("icon-animation", o.t("editor.icon_animation"), [
        ["running", o.t("editor.icon_animation_on")],
        ["paused", o.t("editor.icon_animation_off")],
      ])}`;
  // Barva světla z ikon: teplá bílá, studená bílá, podle žárovky, vlastní (token color-lamp).
  // Výsledná barva (vlastní nebo zděděná): jinak by editor ukazoval „teplou bílou“ i při zděděné vlastní barvě.
  const lampNow = value("color-lamp");
  const warmDefault = TOKEN_DEFAULTS["color-lamp"].toLowerCase();
  const lamp: LampKind =
    value("icon-tint") === "on"
      ? "bulb"
      : !lampNow || lampNow.toLowerCase() === warmDefault
        ? "warm"
        : lampNow.toLowerCase() === value("color-lamp-cool").toLowerCase()
          ? "cool"
          : "custom";
  // „Vlastní“ musí vyjít jako vlastní: výchozí teplá ani studená barva by se hned vyhodnotila zpět jako teplá/studená.
  const customStart = (): string => {
    const cur = value("color-lamp");
    return cur.toLowerCase() === warmDefault || cur.toLowerCase() === value("color-lamp-cool").toLowerCase() ? "#ffd9a7" : cur;
  };
  // Pořadí (23. 11. 2026): barva světla z ikon nad tvarem dlaždice, animace výchozí vypnutá.
  return html`
    ${o.only === "rest" ? nothing : style}
    ${segmentedField<LampKind>({
      label: o.t("editor.icon_tint"),
      value: lamp,
      options: (["warm", "cool", "bulb", "custom"] as LampKind[]).map((k) => ({ value: k, label: o.t(`editor.lamp_${k}`) })),
      onChange: (k) =>
        patch({
          // Zapnuté v Nastavení Vi: smazání by ho nepřebilo, proto výslovné „off“.
          "icon-tint": k === "bulb" ? "on" : o.inherited("icon-tint") === "on" ? "off" : undefined,
          "color-lamp":
            k === "cool"
              ? value("color-lamp-cool")
              : k === "custom"
                ? customStart()
                : k === "warm" && o.inherited("color-lamp") && o.inherited("color-lamp").toLowerCase() !== warmDefault
                  ? TOKEN_DEFAULTS["color-lamp"]
                  : undefined,
        }),
    })}
    ${lamp === "custom" ? field("color-lamp") : nothing}
    <span class="hint">${o.t("editor.icon_tint_hint")}</span>
    ${segmentedField<TileShape>({
      label: o.t("editor.icon_shape"),
      value: shape,
      options: (["rounded", "circle", "square", "none", "hidden"] as TileShape[]).map((s) => ({ value: s, label: o.t(`editor.icon_shape_${s}`) })),
      onChange: (s) => patch(shapeTokens(s)),
    })}
    ${seg<"running" | "paused">("icon-animation", o.t("editor.icon_animation"), [
      ["running", o.t("editor.icon_animation_on")],
      ["paused", o.t("editor.icon_animation_off")],
    ])}
    ${shape === "rounded" ? field("radius-tile") : nothing}
    ${o.noSizes ? nothing : html`${field("size-tile")} ${field("size-tile-compact")} ${field("size-tile-minimal")}`} ${field("icon-scale")}
    ${shape === "none" ? nothing : html`${field("color-tile")} ${field("icon-tile-border")}`}
    ${field("glow-opacity")} ${field("icon-light-strength")}
  `;
}
