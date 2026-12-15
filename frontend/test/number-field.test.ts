// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { render } from "lit";
import { numberField } from "../src/editor/fields";

// Komenty 615, 616: šipky v číselném poli projdou i přes výchozí hodnotu.
describe("číselné pole", () => {
  it("výchozí hodnota v poli zůstane a šipky v prázdném poli začnou na ní", () => {
    const box = document.body.appendChild(document.createElement("div"));
    const draw = (value: number | undefined) => render(numberField({ label: "Dny", value, placeholder: "5", min: 1, max: 16, step: 1, onChange: () => undefined }), box);
    draw(4);
    const el = box.querySelector("input")!;
    el.focus();
    el.value = "5";
    draw(undefined);
    expect(el.value).toBe("5");
    el.blur();
    draw(6);
    draw(undefined);
    expect(el.value).toBe("");
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp" }));
    expect(el.value).toBe("5");
  });
});
