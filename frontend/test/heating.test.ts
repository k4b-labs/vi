// @vitest-environment happy-dom
// Karta Topení a Ekvitermní křivka (25. 11. 2026): schéma, potrubí podle běhu, elektrokotel sám,
// společné úseky jednou, uzly, komfort / úspora, vlastní akce šipek, barva kapky podle teploty,
// tlačítka pod schématem, animace podle stavu a výchozí karta.
import { afterEach, describe, expect, it, vi } from "vitest";
import { alongPath, confirmOf, nodeColor, polyPoints, projectNode, tagOrder, ViHeatingCard } from "../src/cards/vi-heating-card";
import { mdiMatches } from "../src/editor/vi-icon-picker";
import { ViHeatingCurveCard, curveAt } from "../src/cards/vi-heating-curve-card";
import { parseMap, mapText } from "../src/cards/vi-heating-card-editor";
import { autoLinks, createRouter, freshRuns, GAP, nodePoint, partNodes, schemaLinks, separate, type PartGeometry } from "../src/parts/heat-schema";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-heating-card") ?? customElements.define("vi-heating-card", ViHeatingCard);
customElements.get("vi-heating-curve-card") ?? customElements.define("vi-heating-curve-card", ViHeatingCurveCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const S = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes });
const mk = (over: Record<string, string> = {}, call = vi.fn(async () => undefined)) => {
  const st = (id: string, def: string, a: Record<string, unknown> = {}) => S(id, over[id] ?? def, a);
  return {
    language: "cs",
    states: Object.fromEntries(
      [
        st("sensor.out", "-4.2", { unit_of_measurement: "°C", friendly_name: "Venkovní teplota" }),
        st("sensor.vykon", "62", { unit_of_measurement: "%" }),
        st("switch.provoz", "on"),
        st("switch.biv1", "off"),
        st("switch.biv2", "off"),
        st("sensor.tuv", "43.7", { unit_of_measurement: "°C" }),
        st("binary_sensor.tuv_ohrev", "off"),
        st("sensor.an", "34.7", { unit_of_measurement: "°C" }),
        st("binary_sensor.an", "off"),
        st("sensor.dum", "22", { unit_of_measurement: "°C" }),
        st("binary_sensor.dum", "on"),
        st("binary_sensor.komfort", "off"),
        st("number.komfort", "22", { min: 15, max: 26, step: 0.5 }),
        st("number.uspora", "20", { min: 15, max: 26, step: 0.5 }),
        st("switch.nocni", "on"),
        st("switch.nouzovy", "off"),
      ].map((s) => [s.entity_id, s]),
    ),
    callService: call,
  } as unknown as HomeAssistant;
};

const PARTS = [
  { id: "hp", type: "source", name: "Čerpadlo", run: { entity: "sensor.vykon" }, value: { entity: "sensor.vykon" }, switch: { entity: "switch.provoz" } },
  { id: "biv", type: "booster", stages: [{ entity: "switch.biv1", kw: 3 }, { entity: "switch.biv2", kw: 6 }] },
  { id: "tuv", type: "dhw", run: { entity: "binary_sensor.tuv_ohrev" }, value: { entity: "sensor.tuv" }, temp_color: { on: true } },
  { id: "an", type: "buffer", run: { entity: "binary_sensor.an" }, value: { entity: "sensor.an" } },
  {
    id: "house",
    type: "house",
    run: { entity: "binary_sensor.dum" },
    value: { entity: "sensor.dum" },
    lines: [{ entity: "binary_sensor.komfort", map: { on: "komfort", off: "úspora" } }],
    step: { entity: "number.komfort", when: { entity: "binary_sensor.komfort" }, else: { entity: "number.uspora", up_action: { action: "perform-action", perform_action: "mqtt.publish", data: { topic: "tecomat/tc/step/topeni_uspora_teplota/up", payload: "1" } } } },
  },
];

async function mount(cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement("vi-heating-card") as ViHeatingCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-heating-card", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("Schéma topení (logika)", () => {
  it("obvyklé propojení: zdroj → elektrokotel → TUV a akumulace, akumulace → dům, zpátečky", () => {
    const L = autoLinks(PARTS.map((p) => ({ id: p.id, type: p.type as never })));
    const has = (a: string, b: string) => L.some((l) => l.a.join(".") === a && l.b.join(".") === b);
    expect(has("hp.out", "biv.in")).toBe(true);
    expect(has("biv.out", "tuv.cin")).toBe(true);
    expect(has("biv.out", "an.cin")).toBe(true);
    expect(has("an.cout", "house.in")).toBe(true);
    expect(has("house.out", "hp.ret")).toBe(true);
    expect(has("house.out", "biv.ret")).toBe(true);
  });

  it("cirkulace: jen potrubí přes čerpadlo, bez teplé vody TUV → dům; bez cirkulace nic", () => {
    const parts = [{ id: "hp", type: "source" }, { id: "t", type: "dhw" }, { id: "h", type: "house" }] as { id: string; type: never }[];
    const withCirc = autoLinks([...parts, { id: "c", type: "circulation" as never }]);
    expect(withCirc.filter((l) => l.kind === "w")).toHaveLength(0);
    expect(withCirc.filter((l) => l.kind === "c").map((l) => `${l.a.join(".")}>${l.b.join(".")}`)).toEqual(["t.cir>c.in", "c.out>h.cir"]);
    expect(autoLinks(parts).filter((l) => l.kind === "w" || l.kind === "c")).toHaveLength(0);
  });

  it("ventil: větev A do TUV, větev B do akumulace", () => {
    const L = autoLinks([{ id: "hp", type: "source" }, { id: "v", type: "valve" }, { id: "t", type: "dhw" }, { id: "a", type: "buffer" }]);
    expect(L.some((l) => l.a.join(".") === "v.a" && l.b.join(".") === "t.cin")).toBe(true);
    expect(L.some((l) => l.a.join(".") === "v.b" && l.b.join(".") === "a.cin")).toBe(true);
  });

  it("uzel nepropojený nebo ručně propojený vypadne z automatiky", () => {
    const geo: PartGeometry[] = [
      { id: "hp", type: "source", x: 20, y: 20, w: 170, h: 200, nodes: partNodes("source", [{ id: "out", side: "r", pos: 0.3, to: "none" }]) },
      { id: "t", type: "dhw", x: 400, y: 20, w: 110, h: 200, nodes: partNodes("dhw", undefined) },
    ];
    expect(schemaLinks(geo).some((l) => l.a.join(".") === "hp.out")).toBe(false);
    geo[0].nodes = partNodes("source", [{ id: "out", side: "r", pos: 0.3, to: "t.cin" }]);
    expect(schemaLinks(geo).filter((l) => l.a.join(".") === "hp.out").map((l) => l.b.join("."))).toEqual(["t.cin"]);
  });

  it("trasa vede jen vodorovně a svisle a obchází dlaždici", () => {
    const geo: PartGeometry[] = [
      { id: "a", type: "source", x: 20, y: 100, w: 100, h: 100, nodes: partNodes("source", undefined) },
      { id: "m", type: "booster", x: 200, y: 60, w: 100, h: 200, nodes: partNodes("booster", undefined) },
    ];
    const route = createRouter(500, 400, geo);
    const pts = route({ x: 140, y: 130 }, { x: 400, y: 130 }, "s");
    for (let i = 1; i < pts.length; i++) expect(pts[i][0] === pts[i - 1][0] || pts[i][1] === pts[i - 1][1]).toBe(true);
    expect(pts.some(([x, y]) => x > 202 && x < 298 && y > 62 && y < 258)).toBe(false);
  });

  it("společný úsek se kreslí jen jednou", () => {
    const drawn = new Set<string>();
    expect(freshRuns([[0, 0], [100, 0]], drawn)).toHaveLength(1);
    expect(freshRuns([[0, 0], [100, 0], [100, 50]], drawn)).toEqual(["M100 0 L100 50"]);
  });

  it("společný úsek dvou různě dlouhých potrubí se kreslí jen jednou", () => {
    const drawn = new Set<string>();
    freshRuns([[340, 260], [340, 400], [575, 400]], drawn);
    expect(freshRuns([[340, 260], [340, 400], [430, 400], [430, 344]], drawn)).toEqual(["M430 400 L430 344"]);
  });

  it("překrývající se části se rozestoupí a uzly sedí na mřížce", () => {
    const geo: PartGeometry[] = [
      { id: "a", type: "source", x: 20, y: 20, w: 100, h: 100, nodes: partNodes("source", undefined) },
      { id: "b", type: "dhw", x: 40, y: 40, w: 100, h: 100, nodes: partNodes("dhw", undefined) },
    ];
    separate(geo);
    const [a, b] = geo;
    expect(a.x + a.w + GAP <= b.x || b.x + b.w + GAP <= a.x || a.y + a.h + GAP <= b.y || b.y + b.h + GAP <= a.y).toBe(true);
    const n = nodePoint(b, "cin")!;
    expect(n.x % 10).toBe(0);
    expect(n.y % 10).toBe(0);
  });

  it("přejmenování stavů z textu a zpět", () => {
    expect(parseMap("on=komfort, off=úspora")).toEqual({ on: "komfort", off: "úspora" });
    expect(mapText({ on: "komfort" })).toBe("on=komfort");
  });
});

describe("Karta Topení", () => {
  it("tlačítko ve schématu: jen ve schématu, ne pod ním; uzel jezdí po obvodu; potvrzení zvlášť", async () => {
    const el = await mount({ parts: PARTS, buttons: [{ entity: "switch.nocni", name: "Noc", icon: "mdi:weather-night", place: "schema", size: "s", show: "icon" }, { entity: "switch.nouzovy", name: "Nouze" }] }, mk());
    const r = el.shadowRoot!;
    expect(r.querySelectorAll(".stage .sbtn").length).toBe(1);
    expect(r.querySelector(".stage .sbtn span")).toBeNull();
    expect(r.querySelectorAll(".hmodes .mode").length).toBe(1);
    expect(projectNode({ x: 0, y: 0, w: 100, h: 100 }, { x: 97, y: 40 })).toMatchObject({ side: "r", pos: 0.4, x: 100, y: 40 });
    expect(confirmOf({})).toEqual({ turn_on: true, turn_off: true });
    expect(confirmOf({ confirm: false })).toEqual({});
    expect(confirmOf({ confirm: { turn_off: "Vypnout?" } })).toEqual({ turn_off: "Vypnout?" });
  });

  it("štítky stavu: každá běžící část zvlášť, vlastní pořadí, skryté vynechá", async () => {
    const el = await mount({ parts: PARTS, tags: true, tag_items: ["hp"], tag_hide: ["house"] }, mk({ "binary_sensor.an": "on" }));
    const tags = [...el.shadowRoot!.querySelectorAll(".htag")].map((x) => x.textContent!.trim());
    expect(tags).toEqual(["Čerpadlo", "Akumulace"]);
    expect(tagOrder([{ id: "a", type: "source" }, { id: "b", type: "house" }, { id: "v", type: "valve" }])).toEqual(["b", "a", "cooling"]);
  });

  it("vrtule se točí podle výkonu", async () => {
    // Připomínka 148: Max. otáčky při 100 %, při 20 % výkonu 20 % z nich (150 → 30 ot./min = 2 s), při 0 % stojí.
    const parts = [{ ...PARTS[0], spin: { max_power: 100, fast: 0.5 } }];
    const el = await mount({ parts: [PARTS[0]] }, mk({ "sensor.vykon": "50" }));
    expect((el.shadowRoot!.querySelector("[data-part=hp] vi-icon.picon") as HTMLElement).style.getPropertyValue("--vi-icon-spin-duration")).toBe("2s");
    const p20 = await mount({ parts: [{ ...PARTS[0], spin: { rpm_max: 150 } }] }, mk({ "sensor.vykon": "20" }));
    expect((p20.shadowRoot!.querySelector("[data-part=hp] vi-icon.picon") as HTMLElement).style.getPropertyValue("--vi-icon-spin-duration")).toBe("2s");
    const p0 = await mount({ parts: [{ ...PARTS[0], spin: { rpm_max: 150 } }] }, mk({ "sensor.vykon": "0" }));
    expect(p0.shadowRoot!.querySelector("[data-part=hp] vi-icon.picon")!.hasAttribute("still")).toBe(true);
    const off = await mount({ parts: [{ ...parts[0], spin: { ...parts[0].spin, by_power: false } }] }, mk({ "sensor.vykon": "50" }));
    expect((off.shadowRoot!.querySelector("[data-part=hp] vi-icon.picon") as HTMLElement).style.getPropertyValue("--vi-icon-spin-duration")).toBe("0.5s");
  });

  it("Zjednodušená a Minimalistická podoba: Z1–Z3 a M1–M3 (26. 11. 2026)", async () => {
    const h = mk();
    const q = (el: ViHeatingCard, sel: string) => el.shadowRoot!.querySelectorAll(sel);
    // Z1: štítky všech částí s hodnotou, svítí běžící (čerpadlo a dům).
    const z1 = await mount({ parts: PARTS, view: "compact" }, h);
    expect(q(z1, ".htag.hot").length).toBe(2);
    expect(q(z1, ".htag").length).toBeGreaterThan(2);
    // Z2: dlaždice bez ventilů a cirkulace, vlastní výběr a pořadí.
    const z2 = await mount({ parts: PARTS, view: "compact", compact_style: "tiles", compact_order: ["house", "hp"], compact_hide: ["biv", "an"] }, h);
    expect([...q(z2, ".ztile")].map((x) => (x as HTMLElement).dataset.part)).toEqual(["house", "hp", "tuv"]);
    // Z3: jen běžící zařízení v pořadí (čerpadlo a dům), mezi nimi potrubí; řádek s vlastním textem.
    const z3 = await mount({ parts: PARTS, view: "compact", compact_style: "flow", flow: [{ part: "tuv" }, { part: "hp" }, { part: "house", rows: [{ text: "komfort", show: "text" }] }] }, h);
    expect(q(z3, ".fdev").length).toBe(2);
    expect(q(z3, ".fpipe").length).toBe(1);
    expect(z3.shadowRoot!.querySelector(".fdev:last-of-type .frow")!.textContent).toContain("komfort");
    // M1: vlastní entita (vypínač) s textem; M2: kruh výkonu 62 %; M3: výchozí hodnoty venku, TUV a dům.
    const m1 = await mount({ parts: PARTS, view: "minimal", mini: { entity: "switch.nocni", name: "Noc", text_on: "Zapnuto" } }, h);
    expect(m1.shadowRoot!.querySelector(".mpill")!.textContent).toContain("Zapnuto");
    const m2 = await mount({ parts: PARTS, view: "minimal", minimal_style: "ring", minimal_size: "l" }, h);
    expect(m2.shadowRoot!.querySelector(".rin b")!.textContent).toBe("62 %");
    expect(m2.shadowRoot!.querySelector(".card.ms-l")).not.toBeNull();
    const m3 = await mount({ parts: PARTS, view: "minimal", minimal_style: "temps", outdoor_entity: "sensor.out" }, h);
    // Výchozí: venku a všechny dlaždice s hodnotou (připomínka 174).
    expect(q(m3, ".mval").length).toBeGreaterThan(3);
    expect(q(m3, ".mval.run").length).toBeGreaterThan(0);
    // Šířka podle podoby (připomínka 166): Auto podle obsahu, zvolená šířka nejméně tolik, aby se podoba vešla.
    expect(m2.getGridOptions().columns).toBeLessThan(12);
    const half = await mount({ parts: PARTS, view: "minimal", minimal_style: "ring", width: "half" }, h);
    expect(half.getGridOptions().columns).toBe(6);
    const quarter = await mount({ parts: PARTS, view: "minimal", width: "quarter" }, h);
    expect(quarter.getGridOptions().columns).toBe(4);
  });

  it("Štítek, pořadí řádků, tlačítka za sebou / vypnutá, čáry mezi hodnotami (připomínky 159–165)", async () => {
    const h = mk();
    const q = (el: ViHeatingCard, sel: string) => el.shadowRoot!.querySelectorAll(sel);
    const lab = await mount({ parts: [...PARTS, { id: "lab", type: "label", name: "Venku", value: { entity: "sensor.out" }, x: 20, y: 20 }] }, h);
    const tile = lab.shadowRoot!.querySelector(".part.t-label") as HTMLElement;
    expect(tile.textContent).toContain("Venku");
    expect(tile.querySelector(".ltexts b")!.textContent).not.toBe("—");
    const own = await mount({ parts: [{ id: "lab", type: "label", text: "Ahoj", label_show: "text" }] }, h);
    expect(own.shadowRoot!.querySelector(".ltexts b")!.textContent).toBe("Ahoj");
    expect(own.shadowRoot!.querySelector(".licon")).toBeNull();
    const list = await mount({ parts: PARTS, view: "list", list_order: ["house", "tuv"], list_hide: ["biv"] }, h);
    const ids = [...q(list, ".hrow")].map((x) => (x as HTMLElement).dataset.part);
    expect(ids.slice(0, 2)).toEqual(["house", "tuv"]);
    expect(ids).not.toContain("biv");
    const btn = { entity: "switch.nocni", name: "Noc" };
    const b1 = await mount({ parts: PARTS, buttons: [btn] }, h);
    expect(b1.shadowRoot!.querySelector(".hmodes.inline")).not.toBeNull();
    const b2 = await mount({ parts: PARTS, buttons: [btn], buttons_layout: "fill" }, h);
    expect(b2.shadowRoot!.querySelector(".hmodes.fill")).not.toBeNull();
    const b3 = await mount({ parts: PARTS, buttons: [btn], buttons_show: false }, h);
    expect(b3.shadowRoot!.querySelector(".hmodes")).toBeNull();
    const m3 = await mount({ parts: PARTS, view: "minimal", minimal_style: "temps", values_dividers: true }, h);
    expect(m3.shadowRoot!.querySelector(".mtemps.divs")).not.toBeNull();
  });

  it("pozadí a tvar dlaždic, název nad záhlavím (připomínky 130, 143, 146)", async () => {
    const el = await mount({ parts: PARTS, name: "Topení", outdoor_entity: "sensor.out", part_background: "glass", tile_shape: "square" }, mk());
    const r = el.shadowRoot!;
    expect(r.querySelector(".htitle + .hhead")).not.toBeNull();
    expect(r.querySelectorAll(".part.glass").length).toBe(PARTS.length);
    expect((r.querySelector(".card.heat") as HTMLElement).getAttribute("style")).toContain("--_tile-r:6px");
    const own = await mount({ parts: [{ ...PARTS[0], bg_mode: "color", bg: "#ff0000" }, PARTS[4]], part_background: "none" }, mk());
    expect(own.shadowRoot!.querySelector("[data-part=hp]")!.getAttribute("style")).toContain("#ff0000");
    expect(own.shadowRoot!.querySelector("[data-part=house]")!.classList.contains("bare")).toBe(true);
  });

  it("vrtule v otáčkách za minutu, šipky po potrubí, barvy uzlů, hledání ikon HA", async () => {
    // Připomínky 85, 86: 30 ot./min = 2 s na otáčku.
    const el = await mount({ parts: [{ ...PARTS[0], spin: { by_power: false, rpm_max: 30 } }] }, mk({ "sensor.vykon": "50" }));
    expect((el.shadowRoot!.querySelector("[data-part=hp] vi-icon.picon") as HTMLElement).style.getPropertyValue("--vi-icon-spin-duration")).toBe("2s");
    // Připomínka 93: šipky ve stejných rozestupech, ve směru úseku.
    expect(polyPoints("M0 0 L100 0 L100 50")).toEqual([[0, 0], [100, 0], [100, 50]]);
    const m = alongPath([[0, 0], [100, 0], [100, 50]], 50);
    expect(m.length).toBe(3);
    expect(m[0]).toMatchObject({ x: 25, y: 0, a: 0 });
    expect(m[2]).toMatchObject({ x: 100, y: 25, a: 90 });
    const arrows = await mount({ parts: PARTS, pipes: { animation: "dash_arrows", speed: 2 } }, mk({ "binary_sensor.an": "on" }));
    expect(arrows.shadowRoot!.querySelectorAll(".parrow").length).toBeGreaterThan(0);
    expect(arrows.shadowRoot!.querySelector("svg.pipes")!.getAttribute("style")).toContain("--_pd:0.5");
    // Připomínka 90: každý uzel dlaždice jinou barvou, vlastní barva přednost.
    expect(nodeColor({}, 0)).not.toBe(nodeColor({}, 1));
    expect(nodeColor({ color: "#123456" }, 0)).toBe("#123456");
    // Připomínky 82, 83: ikony HA podle názvu i klíčových slov.
    const list = [{ name: "fan", keywords: ["vent"] }, { name: "radiator" }, { name: "air-filter", keywords: ["fan"] }];
    expect(mdiMatches(list, "fan")).toEqual(["mdi:fan", "mdi:air-filter"]);
    expect(mdiMatches(list, "f")).toEqual([]);
  });

  it("vykreslí části, hodnoty, venkovní teplotu a teče jen kudy běží", async () => {
    const el = await mount({ outdoor_entity: "sensor.out", parts: PARTS, tags: true }, mk());
    const r = el.shadowRoot!;
    expect(r.querySelectorAll(".part").length).toBe(5);
    expect(r.querySelector(".hwx b")!.textContent).toMatch(/4,2/);
    expect(r.querySelector("[data-part=tuv] .pval")!.textContent).toContain("43,7");
    // Dům topí a čerpadlo běží: přívod i zpátečka do čerpadla tečou.
    expect(r.querySelectorAll(".pflow").length).toBeGreaterThan(0);
    expect(r.querySelector("[data-part=house] .pline")!.textContent).toBe("úspora");
    expect(r.querySelector(".htag.hot")!.textContent).toContain("Dům");
  });

  it("běží jen elektrokotel: zpátečka do elektrokotle, čerpadlo stojí", async () => {
    const el = await mount({ parts: PARTS }, mk({ "sensor.vykon": "0", "switch.biv1": "on" }));
    const flows = [...el.shadowRoot!.querySelectorAll("path.pl")].map((p) => p.getAttribute("data-l"));
    expect(flows).toContain("house.out>biv.ret");
    const flowing = [...el.shadowRoot!.querySelectorAll(".pflow")].length;
    expect(flowing).toBeGreaterThan(0);
    expect(el.shadowRoot!.querySelector("[data-part=biv]")!.classList.contains("run")).toBe(true);
    expect(el.shadowRoot!.querySelector("[data-part=hp]")!.classList.contains("run")).toBe(false);
  });

  it("úspora: šipka + pošle vlastní akci (mqtt), komfort mění číslo o krok", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ parts: PARTS }, mk({}, call));
    (el.shadowRoot!.querySelectorAll("[data-part=house] .pstep .stp")[1] as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("mqtt", "publish", expect.objectContaining({ topic: "tecomat/tc/step/topeni_uspora_teplota/up" }));
    const el2 = await mount({ parts: PARTS }, mk({ "binary_sensor.komfort": "on" }, call));
    expect(el2.shadowRoot!.querySelector("[data-part=house] .pstep b")!.textContent).toContain("22");
    (el2.shadowRoot!.querySelectorAll("[data-part=house] .pstep .stp")[1] as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("number", "set_value", { entity_id: "number.komfort", value: 22.5 });
  });

  it("přepínač části se ptá na potvrzení", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ parts: PARTS }, mk({}, call));
    (el.shadowRoot!.querySelector("[data-part=hp] .hsw") as HTMLButtonElement).click();
    await el.updateComplete;
    expect(el.shadowRoot!.textContent).toContain("VYPNOUT");
    expect(call).not.toHaveBeenCalled();
  });

  it("kapka TUV podle teploty, tlačítka pod schématem a animace podle stavu", async () => {
    const el = await mount(
      {
        parts: PARTS,
        buttons: [{ entity: "switch.nocni", name: "Noční režim", icon: "mdi:weather-night", color: "#b388ff" }, { entity: "switch.nouzovy", name: "Nouzový provoz" }],
        rules: [{ entity: "switch.nocni", anim: "pulse", color: "#ff3c3c", target: "card" }],
      },
      mk(),
    );
    const r = el.shadowRoot!;
    expect((r.querySelector("[data-part=tuv] vi-icon") as HTMLElement).getAttribute("style")).toContain("#ffb43a");
    expect(r.querySelectorAll(".hmodes .mode").length).toBe(2);
    expect(r.querySelector(".hmodes .mode.active")!.textContent).toContain("Noční");
    expect(r.querySelector(".card.heat")!.classList.contains("ra-pulse")).toBe(true);
  });

  it("výchozí karta najde entity podle názvů", () => {
    const stub = ViHeatingCard.getStubConfig(mk()) as { parts: { value?: { entity: string } }[]; outdoor_entity?: string };
    expect(stub.parts.length).toBe(4);
    expect(stub.parts[0].value?.entity).toBe("sensor.vykon");
    expect(stub.outdoor_entity).toBe("sensor.out");
  });

  it("bez částí ukáže výzvu, nikdy nespadne", async () => {
    const el = await mount({ parts: [{ id: "x", type: "nesmysl" }] }, mk());
    expect(el.shadowRoot!.textContent).toContain("Přidej části");
  });
});

describe("Ekvitermní křivka", () => {
  const v = { correction: 0, water_high: 40, water_low: 28, outdoor_low: -20, outdoor_high: 17 };
  it("dva body, mimo meze rovně", () => {
    expect(curveAt(-25, v)).toBe(40);
    expect(curveAt(20, v)).toBe(28);
    expect(curveAt(-1.5, v)).toBeCloseTo(34, 5);
  });

  it("karta: řádky mezí, vlastní akce šipky a graf hned po stisku", async () => {
    const call = vi.fn(async () => undefined);
    const hass = {
      language: "cs",
      states: { "sensor.out": S("sensor.out", "-4.2"), "number.hi": S("number.hi", "40"), "number.lo": S("number.lo", "28"), "number.k": S("number.k", "0") },
      callService: call,
    } as unknown as HomeAssistant;
    const el = document.createElement("vi-heating-curve-card") as ViHeatingCurveCard;
    el.hass = hass;
    el.setConfig({ type: "custom:vi-heating-curve-card", outdoor_entity: "sensor.out", water_high: "number.hi", water_low: "number.lo", correction: "number.k", steps: { correction: { up_action: { action: "perform-action", perform_action: "mqtt.publish", data: { topic: "tecomat/tc/step/ekv_korekce/up", payload: "1" } } } } } as never);
    document.body.appendChild(el);
    await el.updateComplete;
    const r = el.shadowRoot!;
    expect(r.querySelectorAll(".crow").length).toBe(3);
    expect(r.querySelector(".cnt")!.textContent).toContain("→");
    (r.querySelector(".crow [part=stepper-plus]") as HTMLButtonElement).click();
    await el.updateComplete;
    expect(call).toHaveBeenCalledWith("mqtt", "publish", expect.objectContaining({ topic: "tecomat/tc/step/ekv_korekce/up" }));
    expect(r.querySelector(".cc")).not.toBeNull();
  });
});

import { ViSettingsCard } from "../src/cards/vi-settings-card";
import { ViHeatingCardEditor } from "../src/cards/vi-heating-card-editor";
import { curveFn } from "../src/cards/vi-heating-curve-card";
customElements.get("vi-settings-card") ?? customElements.define("vi-settings-card", ViSettingsCard);
customElements.get("vi-heating-card-editor") ?? customElements.define("vi-heating-card-editor", ViHeatingCardEditor);

describe("Okno nastavení a další podoby", () => {
  it("řádky: vypínač s potvrzením, hodnota s vlastní akcí, rozvrh s dny, vypnutá skupina se neukáže", async () => {
    const call = vi.fn(async () => undefined);
    const hass = { ...mk({}, call) } as HomeAssistant;
    (hass.states as Record<string, unknown>)["select.k1_start"] = S("select.k1_start", "05:30");
    const el = document.createElement("vi-settings-card") as ViSettingsCard;
    el.hass = hass;
    el.setConfig({
      type: "custom:vi-settings-card",
      sections: [
        { rows: [{ type: "switch", entity: "switch.nocni", name: "Noční režim" }, { type: "value", entity: "number.komfort", name: "Komfort", up_action: { action: "perform-action", perform_action: "mqtt.publish", data: { topic: "t/up" } } }] },
        { title: "Rozvrh", rows: [{ type: "schedule", lines: [{ start: { entity: "select.k1_start" }, days: [{ entity: "binary_sensor.komfort", name: "Po–Pá" }, { entity: "switch.nouzovy", name: "So–Ne" }] }] }] },
        { title: "Skrytá", hidden: true, rows: [{ type: "text", entity: "sensor.dum" }] },
      ],
    } as never);
    document.body.appendChild(el);
    await el.updateComplete;
    const r = el.shadowRoot!;
    expect(r.querySelectorAll(".sgroup").length).toBe(2);
    expect(r.querySelector(".stimes .sval")!.textContent).toBe("5:30");
    expect(r.querySelectorAll(".sday").length).toBe(2);
    (r.querySelectorAll(".sarrows .stp")[1] as HTMLButtonElement).click();
    await new Promise((res) => setTimeout(res, 0));
    expect(call).toHaveBeenCalledWith("mqtt", "publish", expect.objectContaining({ topic: "t/up" }));
    (r.querySelector(".vsw") as HTMLButtonElement).click();
    await el.updateComplete;
    expect(r.textContent).toContain("VYPNOUT");
  });

  it("rozklikávací skupina je zpočátku sbalená a klepnutím na nadpis se ukážou řádky", async () => {
    const el = document.createElement("vi-settings-card") as ViSettingsCard;
    el.hass = mk();
    el.setConfig({ type: "custom:vi-settings-card", sections: [{ title: "Skrytá", hidden: true }, { title: "Další", collapsible: true, rows: [{ type: "text", entity: "sensor.dum", name: "Dům" }] }] } as never);
    document.body.appendChild(el);
    await el.updateComplete;
    const r = el.shadowRoot!;
    const head = () => r.querySelector(".sfold") as HTMLButtonElement;
    expect(r.querySelectorAll(".srow").length).toBe(0);
    expect(head().getAttribute("aria-expanded")).toBe("false");
    head().click();
    await el.updateComplete;
    expect(r.querySelectorAll(".srow").length).toBe(1);
    expect(head().getAttribute("aria-expanded")).toBe("true");
    head().click();
    await el.updateComplete;
    expect(r.querySelectorAll(".srow").length).toBe(0);
  });

  it("řádky, zjednodušená a minimalistická podoba bez schématu", async () => {
    const list = await mount({ parts: PARTS, view: "list" }, mk());
    expect(list.shadowRoot!.querySelectorAll(".hrow").length).toBe(5);
    const compact = await mount({ parts: PARTS, view: "compact", outdoor_entity: "sensor.out" }, mk());
    expect(compact.shadowRoot!.querySelector(".hcompact .hrow-v")!.textContent).toContain("-4,2");
    const min = await mount({ parts: PARTS, view: "minimal" }, mk());
    expect(min.shadowRoot!.querySelector(".hmin")).not.toBeNull();
  });

  it("ikona stavu v řádku a bod trasy potrubí", async () => {
    const parts = PARTS.map((p) => (p.id === "house" ? { ...p, lines: [{ entity: "binary_sensor.komfort", icons: { off: "mdi:leaf" } }] } : p));
    const el = await mount({ parts, pipe_settings: { "house.out>hp.ret": { via: { x: 600, y: 600 } } } }, mk());
    expect(el.shadowRoot!.querySelector("[data-part=house] .licon")).not.toBeNull();
    const d = el.shadowRoot!.querySelector('path.pl[data-l="house.out>hp.ret"]')!.getAttribute("d")!;
    expect(d).toContain("600");
  });

  it("editor přijme posun části z náhledu a jde vrátit", async () => {
    const ed = document.createElement("vi-heating-card-editor") as ViHeatingCardEditor & { setConfig(c: unknown): void; hass?: unknown };
    ed.hass = mk();
    ed.setConfig({ type: "custom:vi-heating-card", parts: PARTS });
    document.body.appendChild(ed);
    await (ed as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    const got: unknown[] = [];
    ed.addEventListener("config-changed", (e) => got.push((e as CustomEvent).detail.config));
    window.dispatchEvent(new CustomEvent("vi-heating-edit", { detail: { parts: PARTS.map((p) => p.id).join(","), kind: "part", part: "tuv", x: 500, y: 300 } }));
    const last = got[got.length - 1] as { parts: { id: string; x?: number; y?: number }[] };
    expect(last.parts.find((p) => p.id === "tuv")).toMatchObject({ x: 500, y: 300 });
  });

  it("doplňky: COP, stavové štítky a porucha, režimy, rychlý ohřev (27. 11. 2026)", async () => {
    const call = vi.fn(async () => undefined);
    const h = mk({ "sensor.porucha": "E12 vysoký tlak" }, call) as ReturnType<typeof mk> & { states: Record<string, unknown> };
    Object.assign(h.states, {
      "sensor.cop": { entity_id: "sensor.cop", state: "4.1", attributes: {} },
      "binary_sensor.komp": { entity_id: "binary_sensor.komp", state: "on", attributes: {} },
      "binary_sensor.hdo": { entity_id: "binary_sensor.hdo", state: "off", attributes: {} },
      "sensor.porucha": { entity_id: "sensor.porucha", state: "E12 vysoký tlak", attributes: {} },
      "select.rezim": { entity_id: "select.rezim", state: "Topení", attributes: { options: ["Topení", "Chlazení"] } },
      "switch.ohrev": { entity_id: "switch.ohrev", state: "on", attributes: {} },
    });
    const cfg = {
      parts: PARTS.map((p) => (p.type === "source" ? { ...p, cop: { entity: "sensor.cop" } } : p.type === "dhw" ? { ...p, boost: { entity: "switch.ohrev" } } : p)),
      status: [{ kind: "compressor", entity: "binary_sensor.komp", badge: "hp" }, { kind: "tariff", entity: "binary_sensor.hdo", show: "always" }, { kind: "fault", entity: "sensor.porucha" }],
      mode_groups: [{ items: [{ name: "Topení", entity: "select.rezim", state: "Topení" }, { name: "Chlazení", entity: "select.rezim", state: "Chlazení" }, { name: "Vypnuto", entity: "switch.provoz", state: "off", priority: 1 }] }],
    };
    const el = await mount(cfg, h);
    const r = el.shadowRoot!;
    expect(r.querySelector(".pcop")!.textContent).toContain("4,1");
    const chips = [...r.querySelectorAll(".vchip")].map((x) => x.textContent!.trim());
    expect(chips[0]).toContain("E12");
    expect(chips).toContain("Vysoký tarif");
    expect(r.querySelector(".pbadge")).not.toBeNull();
    expect(r.querySelector(".pboost-btn.on")).not.toBeNull();
    expect(r.querySelector(".vmg .mode.active")!.textContent).toContain("Topení");
    (r.querySelectorAll(".vmg .mode")[1] as HTMLElement).click();
    await Promise.resolve();
    expect(call).toHaveBeenCalledWith("select", "select_option", { entity_id: "select.rezim", option: "Chlazení" });
  });

  it("režimy: vzhled tlačítka, jen stav; rychlý ohřev s vlastní animací (připomínky 183–185)", async () => {
    const call = vi.fn(async () => undefined);
    const h = mk({}, call) as ReturnType<typeof mk> & { states: Record<string, unknown> };
    Object.assign(h.states, {
      "select.rezim": { entity_id: "select.rezim", state: "Topení", attributes: { options: ["Topení", "Chlazení"] } },
      "switch.ohrev": { entity_id: "switch.ohrev", state: "on", attributes: {} },
    });
    const items = [
      { name: "Topení", icon: "mdi:fire", show: "icon", icon_size: 30, color: "#ff0000", entity: "select.rezim", state: "Topení", rules: [{ value: "Topení", animation: "pulse" }] },
      { name: "Chlazení", entity: "select.rezim", state: "Chlazení", text_size: 16 },
    ];
    const el = await mount({ parts: PARTS.map((p) => (p.type === "dhw" ? { ...p, boost: { entity: "switch.ohrev" } } : p)), anim_rules: { tuv: [{ entity: "switch.ohrev", value: "on", animation: "blink" }] }, mode_groups: [{ readonly: true, items }] }, h);
    const r = el.shadowRoot!;
    const btns = [...r.querySelectorAll<HTMLElement>(".vmg .mode")];
    expect(btns[0].querySelector("span")).toBeNull();
    expect(btns[0].getAttribute("aria-label")).toBe("Topení");
    expect(btns[0].getAttribute("style")).toContain("--vi-icon-size:30px");
    expect(btns[0].classList.contains("ranim")).toBe(true);
    expect(btns[1].getAttribute("style")).toContain("font-size:16px");
    expect(r.querySelector<HTMLElement>(".vmg .modes")!.getAttribute("style")).toContain("--_state:#ff0000");
    btns[1].click();
    await Promise.resolve();
    expect(call).not.toHaveBeenCalled();
    const dhw = r.querySelector<HTMLElement>(".part.t-dhw")!;
    expect(dhw.classList.contains("pboost")).toBe(false);
    expect(dhw.classList.contains("ranim")).toBe(true);
    expect(dhw.getAttribute("style")).toContain("blink");
  });

  it("ekviterma: sklon a posun, body", () => {
    const v = { correction: 0, water_high: 40, water_low: 28, outdoor_low: -20, outdoor_high: 17, slope: 1, shift: 2 };
    expect(curveFn({ mode: "slope", room: 20 }, v)(0)).toBe(42);
    const f = curveFn({ mode: "points", points: [{ out: -10, water: 40 }, { out: 10, water: 30 }] }, v);
    expect(f(0)).toBe(35);
    expect(f(-30)).toBe(40);
  });

  it("okno při podržení otevře popup s kartou Okno nastavení", async () => {
    const el = await mount({ parts: PARTS.map((p) => (p.id === "house" ? { ...p, hold_window: "komfort" } : p)), windows: { komfort: { title: "Komfort", sections: [{ rows: [{ type: "value", entity: "number.komfort" }] }] } } }, mk());
    el.openWindow("komfort");
    await new Promise((res) => setTimeout(res, 0));
    expect(document.querySelector("vi-popup-window")).not.toBeNull();
  });
});

describe("Topení v Home Assistantu", () => {
  it("text stavu od HA, který selže, kartu neshodí", async () => {
    const hass = mk();
    (hass as unknown as { formatEntityState: () => string }).formatEntityState = function (this: unknown) {
      if (this !== hass) throw new Error("bez this");
      throw new Error("HA selhalo");
    };
    const el = await mount({ parts: [{ id: "hp", type: "source", value: { entity: "sensor.vykon" }, lines: [{ entity: "switch.provoz" }] }] }, hass);
    expect(el.shadowRoot!.textContent).not.toContain("nepodařilo");
    expect(el.shadowRoot!.querySelector("[data-part=hp] .pline")!.textContent).toBe("on");
  });
});

describe("Topení: připomínky B (25. 11. 2026)", () => {
  it("nespadne, když je místo seznamu jiná hodnota", async () => {
    const el = await mount({ parts: [{ id: "hp", type: "source", lines: { entity: "x" }, stages: "y" }], buttons: {}, rules: "z" }, mk());
    expect(el.shadowRoot?.innerHTML).toBeTruthy();
  });

  it("plocha schématu se přizpůsobí obsahu (připomínka 28): krajní část dál = plocha větší, nic neposkočí", async () => {
    const pos = (el: ViHeatingCard) => [...el.shadowRoot!.querySelectorAll<HTMLElement>(".part")].map((p) => `${p.dataset.part}:${p.style.left},${p.style.top}`);
    const parts = (x: number) => [
      { id: "hp", type: "source", x: 20, y: 20 },
      { id: "house", type: "house", x, y: 20 },
    ];
    const a = await mount({ parts: parts(500) }, mk());
    const b = await mount({ parts: parts(700) }, mk());
    expect(pos(a)[0]).toBe("hp:20px,20px");
    expect(pos(b)[0]).toBe("hp:20px,20px");
    const w = (el: ViHeatingCard) => parseFloat(el.shadowRoot!.querySelector<HTMLElement>(".stage")!.style.width);
    expect(w(b)).toBeGreaterThan(w(a));
  });
});

describe("Topení: připomínky C (25. 11. 2026)", () => {
  it("štítky stavu jsou výchozí vypnuté", async () => {
    const el = await mount({ outdoor_entity: "sensor.out", parts: PARTS }, mk());
    expect(el.shadowRoot!.querySelector(".htags")).toBeNull();
  });

  it("období ikonou Vi a volby zobrazení záhlaví", async () => {
    const icons = (el: ViHeatingCard) => [...el.shadowRoot!.querySelectorAll(".hhead vi-icon")].map((i) => (i as unknown as { icon: string }).icon);
    const both = await mount({ outdoor_entity: "sensor.out", season_entity: "switch.nocni", parts: PARTS }, mk());
    expect(icons(both)).toEqual(["vi:outdoor-temp", "vi:season-summer"]);
    expect(both.shadowRoot!.querySelector(".hwx .hlabel")!.textContent).toBe("venku");
    const winter = await mount({ outdoor_entity: "sensor.out", season_entity: "switch.nouzovy", season_show: "icon", outdoor_show: "value", outdoor_label: false, parts: PARTS }, mk());
    expect(icons(winter)).toEqual(["vi:season-winter"]);
    expect(winter.shadowRoot!.querySelector(".hper b")).toBeNull();
    expect(winter.shadowRoot!.querySelector(".hwx .hlabel")).toBeNull();
    const none = await mount({ outdoor_entity: "sensor.out", season_entity: "switch.nocni", season_show: "none", outdoor_show: "none", parts: PARTS }, mk());
    expect(none.shadowRoot!.querySelector(".hhead")).toBeNull();
  });
});

describe("Topení: potrubí po úsecích a celá obrazovka (25. 11. 2026)", () => {
  it("ručně upravená trasa se kreslí přes uložené ohyby, bez hledání cesty", async () => {
    const parts = [
      { id: "hp", type: "source", x: 20, y: 20 },
      { id: "house", type: "house", x: 500, y: 20 },
    ];
    const el = await mount({ parts }, mk());
    const id = el.shadowRoot!.querySelector<SVGPathElement>(".pl")?.dataset.l;
    expect(id).toBeTruthy();
    const el2 = await mount({ parts, pipe_settings: { [id!]: { path: [[300, 400], [300, 420]] } } }, mk());
    const d = el2.shadowRoot!.querySelector<SVGPathElement>(`.pl[data-l="${id}"]`)!.getAttribute("d")!;
    expect(d).toContain("300 420");
  });

  it("bez volby Auto fullscreen zůstává karta v dashboardu", async () => {
    const el = await mount({ parts: PARTS }, mk());
    expect(el.shadowRoot!.querySelector(".card.heat")!.classList.contains("land")).toBe(false);
  });
  it("přepínač dlaždice z galerie, vlastní podtitul, barva ikony tlačítka", async () => {
    // Připomínky 123, 126, 113.
    const el = await mount({ parts: [PARTS[0]], view: "compact", subtitle: "Můj dům", buttons: [{ entity: "switch.provoz", icon: "mdi:weather-night", color: "#ff0000", color_target: "icon" }] }, mk({ "switch.provoz": "on" }));
    const list = await mount({ parts: [PARTS[0]], view: "list" }, mk({ "switch.provoz": "on" }));
    const sw = list.shadowRoot!.querySelector(".hsw")!;
    expect(sw.classList.contains("rbtn")).toBe(true);
    expect(sw.classList.contains("power")).toBe(true);
    expect(el.shadowRoot!.querySelector(".hrow-t .pline")!.textContent).toContain("Můj dům");
    const sch = await mount({ parts: [PARTS[0]], buttons: [{ entity: "switch.provoz", icon: "mdi:weather-night", color: "#ff0000", color_target: "icon" }] }, mk({ "switch.provoz": "on" }));
    const btn = sch.shadowRoot!.querySelector(".hmodes .mode") as HTMLElement;
    expect(btn.getAttribute("style")).toContain("--_ic:#ff0000");
    expect(btn.getAttribute("style")).not.toContain("background");
  });
});

describe("Šipky přes Tecomat (27. 11. 2026)", () => {
  it("výchozí u entit tc_: zpráva na tecomat/tc/step, jinak přímé nastavení", async () => {
    const { stepEntity, tecomatTopic } = await import("../src/parts/step-entity");
    const hass = { states: { "number.tc_tuv_pozadovana_teplota": { entity_id: "x", state: "48", attributes: { min: 30, max: 55, step: 1 } }, "number.jina": { entity_id: "y", state: "5", attributes: { step: 1 } } } } as never;
    const call = vi.fn();
    await stepEntity(hass, { entity: "number.tc_tuv_pozadovana_teplota" }, 1, () => undefined, call);
    expect(call).toHaveBeenLastCalledWith("mqtt", "publish", { topic: "tecomat/tc/step/tuv_pozadovana_teplota/up", payload: "1" });
    await stepEntity(hass, { entity: "number.tc_tuv_pozadovana_teplota", tecomat: false }, 1, () => undefined, call);
    expect(call).toHaveBeenLastCalledWith("number", "set_value", { entity_id: "number.tc_tuv_pozadovana_teplota", value: 49 });
    await stepEntity(hass, { entity: "number.jina" }, -1, () => undefined, call);
    expect(call).toHaveBeenLastCalledWith("number", "set_value", { entity_id: "number.jina", value: 4 });
    expect(tecomatTopic("select.tc_komfort_1_start", -1)).toBe("tecomat/tc/step/komfort_1_start/down");
  });
});
