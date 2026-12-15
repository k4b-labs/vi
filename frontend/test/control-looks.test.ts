import { describe, expect, it } from "vitest";
import { LOOKS, PART_TOKENS, activeLook, applyLook, dialLook, sliderLook } from "../src/tokens/control-looks";
import { TOKEN_DEFAULTS, tokenGroup, type TokenName } from "../src/tokens/tokens";
import { clampToken } from "../src/tokens/limits";

describe("vzhledy posuvníků, ovladače a středu", () => {
  it("posuvník i ovladač mají stejné styly, střed má knoflíky; první je výchozí", () => {
    expect(LOOKS.slider.map((l) => l.id)).toEqual(["vi", "ruler", "radio", "gauge", "segments", "dots", "fine", "numbers", "duo", "bars", "neumorph", "metal"]);
    expect(LOOKS.dial.map((l) => l.id)).toEqual(LOOKS.slider.map((l) => l.id));
    expect(LOOKS.disc.map((l) => l.id)).toEqual(["white", "radio", "metal", "display", "brushed", "bezel", "raised", "sunken", "ring-sunken", "studio", "gold", "neumorph", "alu", "none"]);
    for (const looks of Object.values(LOOKS)) expect(looks[0].tokens).toEqual({});
  });

  it("styly mají platné hodnoty tokenu stylu", () => {
    for (const [part, looks] of Object.entries(LOOKS))
      for (const l of looks)
        for (const [k, v] of Object.entries(l.tokens)) {
          expect(PART_TOKENS[part as keyof typeof PART_TOKENS]).toContain(k);
          expect(clampToken(k as TokenName, v as string)?.value, `${l.id}.${k}`).toBe(v);
        }
  });

  it("výběr stylu mění jen styl; tvar a barvy zůstanou", () => {
    const style = { "color-accent-1": "#ff0000", "size-slider": "30px", "slider-style": "dots" };
    const ruler = LOOKS.slider.find((l) => l.id === "ruler")!;
    const next = applyLook(style, "slider", ruler);
    expect(next).toEqual({ "color-accent-1": "#ff0000", "size-slider": "30px", "slider-style": "ruler" });
    expect(activeLook(next, "slider")).toBe("ruler");
    expect(activeLook(applyLook(next, "slider", LOOKS.slider[0]), "slider")).toBe("vi");
    expect(activeLook(undefined, "disc")).toBe("white");
  });

  it("nové tokeny patří do skupiny Posuvníky", () => {
    for (const n of Object.keys(TOKEN_DEFAULTS) as TokenName[])
      {
        if (n.startsWith("slider-") || n.startsWith("dial-") || n.startsWith("disc-")) expect(tokenGroup(n), n).toBe("controls");
        if (n.startsWith("switch-")) expect(tokenGroup(n), n).toBe("switches");
      }
  });

  it("karta čte vzhled z tokenů (výchozí = dnešní Vi)", () => {
    const v = (n: TokenName) => TOKEN_DEFAULTS[n];
    expect(sliderLook(v)).toEqual({ style: "vi", fill: "solid", thumb: "bar", ticks: "dot", label: "above", segments: 0, glass: false, numbers: true, value: true });
    const d = dialLook(v);
    expect(d).toMatchObject({ style: "vi", fill: "gradient", cap: "round", knob: "circle", scale: "none", segments: 0, ends: true, numbers: true });
    expect(d.disc).toEqual({ style: "white", fill: "light", scale: 1, pointer: "auto", mono: false, unit: true, caption: true, relief: false });
  });
});
