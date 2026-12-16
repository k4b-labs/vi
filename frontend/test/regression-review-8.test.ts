// @vitest-environment happy-dom
// Regression tests for the bugs found in the 1.1.0 code review, part 8 (heating card editor).
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViHeatingCardEditor, curveFields } from "../src/cards/vi-heating-card-editor";
import { imgEditState, setImgEdit } from "../src/cards/vi-heating-card";
import { defaultNodes } from "../src/parts/heat-schema";

customElements.get("vi-heating-card-editor") ?? customElements.define("vi-heating-card-editor", ViHeatingCardEditor);
afterEach(() => { document.body.innerHTML = ""; setImgEdit(undefined, false); vi.restoreAllMocks(); });
const make = (cfg: Record<string, unknown>) => {
  const ed = document.createElement("vi-heating-card-editor") as any;
  ed.setConfig({ type: "custom:vi-heating-card", ...cfg });
  ed.hass = { language: "en", states: {}, entities: {}, devices: {}, callWS: vi.fn(async () => ({})) };
  return ed;
};
// Values of a lit template (nested templates and arrays included) that match a test.
const walk = (v: any, f: (t: any) => void): void => {
  if (Array.isArray(v)) v.forEach((x) => walk(x, f));
  else if (v?.strings && v.values) { f(v); v.values.forEach((x: any) => walk(x, f)); }
};
const handler = (tpl: any, name: string) => {
  let out: any;
  walk(tpl, (t) => t.strings.forEach((s: string, i: number) => { if (s.trimEnd().endsWith(`@${name}=`)) out ??= t.values[i]; }));
  return out;
};

describe("heating editor", () => {
  it("keeps the colour of a default node", () => {
    const b = defaultNodes("source" as any);
    const ed = make({ parts: [{ id: "k", type: "source" }] });
    ed.saveNodes(0, ed.config.parts[0], b.map((n, i) => (i ? n : { ...n, color: "#123456" })));
    expect(ed.config.parts[0].nodes).toEqual([{ id: b[0].id, color: "#123456" }]);
  });
  it("removing a button moves the animation rules of the next ones", () => {
    const rule = [{ entity: "switch.b", state: "on", animation: "pulse" }];
    const ed = make({ parts: [], buttons: [{ name: "A" }, { name: "B" }], anim_rules: { btn1: rule } });
    handler(ed.buttonsEditor(), "item-remove")({ detail: { index: 0 } });
    expect(ed.config.buttons).toEqual([{ name: "B" }]);
    expect(ed.config.anim_rules).toEqual({ btn0: rule });
  });
  it("Undo after removing a button brings back the animation rules too", () => {
    const rules = { btn0: [{ entity: "switch.a", state: "on", animation: "pulse" }], btn1: [{ entity: "switch.b", state: "on", animation: "pulse" }] };
    const ed = make({ parts: [], buttons: [{ name: "A" }, { name: "B" }], anim_rules: rules });
    handler(ed.buttonsEditor(), "item-remove")({ detail: { index: 0 } });
    expect(ed.config.anim_rules).toEqual({ btn0: rules.btn1 });
    ed.undo();
    expect(ed.config.buttons).toEqual([{ name: "A" }, { name: "B" }]);
    expect(ed.config.anim_rules).toEqual(rules);
  });
  it("editing a value keeps its rules even when an empty row disappears; clearing a row shifts like the cross", () => {
    const r0 = [{ entity: "switch.a", state: "on", animation: "pulse" }];
    const r1 = [{ entity: "switch.b", state: "on", animation: "pulse" }];
    const ed = make({ parts: [], anim_rules: { val0: r0, val1: r1 } });
    const saved: any[] = [];
    ed.saveValueRow([{ entity: "sensor.a" }, { entity: "sensor.b" }, { entity: "" }], 0, { entity: "sensor.a", name: "N" }, (l: any) => saved.push(l));
    expect(saved[0]).toEqual([{ entity: "sensor.a", name: "N" }, { entity: "sensor.b" }]);
    expect(ed.config.anim_rules).toEqual({ val0: r0, val1: r1 });
    ed.saveValueRow([{ entity: "sensor.a" }, { entity: "sensor.b" }], 0, { entity: "" }, (l: any) => saved.push(l));
    expect(saved[1]).toEqual([{ entity: "sensor.b" }]);
    expect(ed.config.anim_rules).toEqual({ val0: r1 });
  });
  it("closing the editor ends the shared picture selection", () => {
    const ed = make({ parts: [] });
    document.body.appendChild(ed);
    setImgEdit("f1", false);
    ed.remove();
    expect(imgEditState().sel).toBeUndefined();
  });
  it("an upload answered with plain text ends as an error", async () => {
    const ed = make({ parts: [] });
    ed.hass.fetchWithAuth = async () => ({ ok: true, json: async () => { throw new SyntaxError("x"); } });
    await ed.send(new File(["x"], "a.png"), () => undefined).catch(() => undefined);
    expect(ed.uploadState).toBe("error");
  });
  it("an unknown curve mode does not break the editor", () => {
    expect(() => curveFields({ t: (k) => k }, { mode: "nonsense" } as any, () => undefined)).not.toThrow();
  });
  it("picture values of one kind are reordered among themselves", () => {
    const marks = [{ id: "m1", kind: "button" }, { id: "m2" }, { id: "m3", kind: "button" }, { id: "m4" }];
    const ed = make({ parts: [], schema: "image", marks });
    const moves: any[] = [];
    walk(ed.imgMarksEditor(marks, []), (t) => { if (t.strings.join("").includes("drag-handle")) moves.push(t); });
    // Second value (m4) up with the keyboard.
    const tpl = moves[1];
    const key = tpl.values[tpl.strings.findIndex((s: string) => s.trimEnd().endsWith("@keydown="))];
    key({ key: "ArrowUp", preventDefault() {}, currentTarget: document.createElement("button") });
    expect(ed.config.marks.map((m: any) => m.id)).toEqual(["m1", "m4", "m3", "m2"]);
  });
});
