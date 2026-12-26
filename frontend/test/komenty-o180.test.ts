// @vitest-environment happy-dom
// Graf: písmo hodnot a názvů v legendě a součtu uprostřed (O180).
import { afterEach, expect, it } from "vitest";
import "../src/index";
import { GRAPH_TEXT_SPECS } from "../src/cards/vi-graph-card";

afterEach(() => document.body.replaceChildren());
const hass = { language: "cs", states: { "sensor.a": { state: "6", attributes: { unit_of_measurement: "kWh" } }, "sensor.b": { state: "2", attributes: {} } }, callWS: async () => ({}), locale: { language: "cs" } };
const cfg = (x: object = {}) => ({ type: "custom:vi-graph-card", chart: "share", entities: ["sensor.a", "sensor.b"], ...x });

it.each(["side", "top"])("styl se dostane na hodnoty, názvy i střed (%s)", async (share_legend) => {
  const el = document.createElement("vi-graph-card") as any;
  el.hass = hass;
  el.setConfig(cfg({ share_legend, fonts: { legend_value: { size: 22 }, legend_name: { size: 15 }, center: { size: 30 } } }));
  document.body.append(el);
  await el.updateComplete;
  const css = [...el.shadowRoot.querySelectorAll("style")].map((s: any) => s.textContent).join("\n");
  for (const [sel, px] of [[".lg b", 22], [".lg .lgn", 15], [".shc b", 30]]) {
    expect(el.shadowRoot.querySelector(`.card ${sel}`)).toBeTruthy();
    expect(css).toMatch(new RegExp(`${String(sel).replace(/\./g, "\\.")} \\{ font-size: ${px}px`));
  }
});

it("editor nabízí jen texty, které graf ukazuje", () => {
  const ids = (x: object) => {
    const e = document.createElement("vi-graph-card-editor") as any;
    e.hass = hass;
    e.setConfig(cfg(x));
    return e.textSpecs().map((s: { id: string }) => s.id);
  };
  expect(ids({})).toEqual(["name", "state", "legend_value", "legend_name", "center"]);
  expect(ids({ share_shape: "pie" })).not.toContain("center");
  expect(ids({ fonts: { axis: { size: 9 } } })).toContain("axis");
  expect(ids({ chart: "history" })).toEqual(GRAPH_TEXT_SPECS.map((s) => s.id).filter((i) => i !== "center"));
  expect(ids({ chart: "history", legend: false })).not.toContain("legend_value");
});
