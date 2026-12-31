// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { render } from "lit";
import { colorField, numberField, textField } from "../src/editor/fields";

const input = (box: Element) => box.querySelector("input")!;
const type = (el: HTMLInputElement, v: string) => {
  el.value = v;
  el.dispatchEvent(new Event("input"));
};
const leave = (el: HTMLInputElement) => {
  el.dispatchEvent(new Event("change"));
  el.blur();
};

// Komenty 615, 616, O377: výchozí hodnota je v poli jako upravitelný šedý text, vlastní je bílá.
describe("předvyplněná pole editoru", () => {
  it("číslo: výchozí v poli, vlastní se uloží, smazané se vrátí k výchozímu", () => {
    const box = document.body.appendChild(document.createElement("div"));
    let value: number | undefined;
    const draw = () => render(numberField({ label: "Dny", value, placeholder: 5, min: 1, max: 16, step: 1, onChange: (v) => ((value = v), draw()) }), box);
    draw();
    const el = input(box);
    expect([el.value, el.classList.contains("is-def")]).toEqual(["5", true]);
    el.focus();
    type(el, "6");
    expect([value, el.classList.contains("is-def")]).toEqual([6, false]);
    type(el, "5");
    expect([value, el.value, el.classList.contains("is-def")]).toEqual([undefined, "5", true]);
    type(el, "");
    draw();
    expect(el.value).toBe("");
    leave(el);
    expect([value, el.value, el.classList.contains("is-def")]).toEqual([undefined, "5", true]);
  });

  it("číslo bez výchozí hodnoty nic nepředstírá", () => {
    const box = document.createElement("div");
    render(numberField({ label: "kWh", value: undefined, placeholder: null, onChange: () => undefined }), box);
    expect([input(box).value, input(box).placeholder]).toEqual(["", "—"]);
  });

  it("text: {state} jde rovnou doplnit a rozepsaný text se nepřepíše", () => {
    const box = document.body.appendChild(document.createElement("div"));
    let value: string | undefined;
    const draw = () => render(textField({ label: "Text", value, placeholder: "{state}", onChange: (v) => ((value = v || undefined), draw()) }), box);
    draw();
    const el = input(box);
    expect([el.value, el.classList.contains("is-def")]).toEqual(["{state}", true]);
    el.focus();
    type(el, "{state} doma");
    expect([value, el.value, el.classList.contains("is-def")]).toEqual(["{state} doma", "{state} doma", false]);
    type(el, "{state} ");
    draw();
    expect(el.value).toBe("{state} ");
    leave(el);
    expect(value).toBeUndefined();
  });

  it("ukázka zápisu není výchozí hodnota", () => {
    const box = document.createElement("div");
    render(textField({ label: "Stav", value: undefined, example: "on", onChange: () => undefined }), box);
    expect(input(box).value).toBe("");
    expect(input(box).placeholder).toMatch(/ on$/);
  });

  it("barva: kód výchozí barvy je v poli", () => {
    const box = document.createElement("div");
    let value: string | undefined = "#112233";
    render(colorField({ label: "Barva", value: undefined, inherited: "#9b8cff", clearLabel: "x", onChange: (v) => (value = v) }), box);
    const el = input(box);
    expect([el.value, el.classList.contains("is-def")]).toEqual(["#9b8cff", true]);
    el.dispatchEvent(new Event("change"));
    expect(value).toBeUndefined();
  });
});
