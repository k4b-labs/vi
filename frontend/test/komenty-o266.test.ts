// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { render } from "lit";
import { renderPresets } from "../src/parts/presets";
import { partsStyles } from "../src/parts/parts-styles";

describe("zapnuté tlačítko (O266)", () => {
  it("bílé pozadí a ikona bez barvy stavu platí u každé karty, bez volby", () => {
    const d = document.createElement("div");
    render(renderPresets({ items: [{ name: "Automatizace", value: 0, icon: "mdi:power", on: true }], activeIndex: -1, label: "x", disabled: false, onSelect: () => undefined }), d);
    expect(d.querySelector(".presets.onbg .preset.on")).not.toBeNull();
    const css = String((partsStyles as { cssText?: string }).cssText ?? partsStyles);
    const icon = css.split(".presets.onbg .preset.on .pi {")[1].split("}")[0];
    expect(icon).toContain("var(--_selfg)");
    expect(icon).not.toContain("--_state");
  });
});
