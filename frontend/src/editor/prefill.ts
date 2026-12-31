// Výchozí hodnota v poli jako skutečný upravitelný text (koment O377): šedá, dokud platí výchozí,
// bílá, jakmile ji uživatel změní nebo doplní. Do nastavení karty se výchozí hodnota neukládá.
import { css, noChange } from "lit";
import { Directive, directive, type PropertyPart } from "lit/directive.js";
import { tv } from "../tokens/tokens";

type Field = HTMLInputElement | HTMLTextAreaElement;
const text = (v: unknown): string => (v === undefined || v === null ? "" : String(v));
const mark = (el: Field, def: string) => el.classList.toggle("is-def", def !== "" && el.value.trim() === def);

class Prefill extends Directive {
  private last?: string;
  render(value: unknown, def?: unknown): string {
    return text(value) || text(def);
  }
  update(part: PropertyPart, [value, def]: [unknown, unknown?]) {
    const el = part.element as Field;
    const own = text(value);
    const next = own || text(def);
    // Rozepsaný text se během psaní nepřepíše (smazané pole čeká na opuštění, rozepsané „4.“ na dopsání).
    const typing = el.matches(":focus") && (!own || own === this.last);
    if (!typing && el.value !== next) el.value = next;
    this.last = own;
    el.classList.toggle("is-def", !own && el.value.trim() === text(def) && el.value !== "");
    return noChange;
  }
}
/** `.value=${prefill(vlastní, výchozí)}` */
export const prefill = directive(Prefill);

/** Barva textu hned při psaní. */
export const prefillTyped = (e: Event, def: unknown): boolean => mark(e.target as Field, text(def));
/** Prázdné pole po opuštění zase ukáže výchozí hodnotu. */
export const prefillBlur = (e: Event, def: unknown): void => {
  const el = e.target as Field;
  if (el.value.trim() === "" && text(def) !== "") el.value = text(def);
  mark(el, text(def));
};
/** Co se uloží: text shodný s výchozím = nic vlastního. */
export const ownValue = (raw: string, def: unknown): string => (raw.trim() === text(def).trim() ? "" : raw);

export const prefillStyles = css`
  input.is-def.is-def,
  textarea.is-def.is-def {
    color: var(--_muted, var(--vi-color-field-muted, var(--secondary-text-color, ${tv("color-text-muted")})));
  }
`;
