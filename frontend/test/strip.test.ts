// @vitest-environment happy-dom
// Karta LED pásek: nalezené entity WLED, cíl ovládání (celý pásek / segment), hlavní světlo, barvy a přechod, podoby.
import { render } from "lit";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { wled } from "../demo/wled";
import { blend, hsRgb, rgbHs, segmentNo, stripFind, stripFx } from "../src/core/strip";
import { searchOptions } from "../src/parts/pick-menu";
import { stripSetup } from "../src/cards/vi-strip-card";
import type { HomeAssistant } from "../src/core/types";

beforeAll(async () => {
  await import("../src/index");
});
afterEach(() => {
  document.body.innerHTML = "";
});

const mk = (change?: (w: ReturnType<typeof wled>) => void) => {
  const w = wled();
  change?.(w);
  const call = vi.fn(async () => undefined);
  const ws = vi.fn(async (m: { type: string; entities?: string[] }) => (m.type === "vi/strip/get" ? { segments: Object.fromEntries((m.entities ?? []).filter((e) => w.info[e]).map((e) => [e, w.info[e]])) } : {}));
  const hass = { language: "cs", user: { id: "u1", name: "A", is_admin: true }, states: w.states, entities: w.entities, devices: w.devices, areas: {}, callService: call, callWS: ws } as unknown as HomeAssistant;
  return { hass, call, ws };
};
type El = HTMLElement & { hass?: HomeAssistant; setConfig(c: never): void; updateComplete: Promise<unknown>; config: Record<string, unknown> };
const tick = () => new Promise((r) => setTimeout(r, 0));
async function mount(cfg: Record<string, unknown>, hass: HomeAssistant, tag = "vi-strip-card") {
  const el = document.createElement(tag) as El;
  el.setConfig({ type: "custom:vi-strip-card", ...cfg } as never);
  el.hass = hass;
  document.body.appendChild(el);
  for (let i = 0; i < 3; i++) {
    await el.updateComplete;
    await tick();
  }
  return el;
}
const all = (el: El, s: string) => [...el.shadowRoot!.querySelectorAll<HTMLElement>(s)];
const rows = (el: El) => all(el, ".sg-main");
const pick = async (el: El, i: number) => {
  rows(el)[i].click();
  await el.updateComplete;
};

describe("výpočty", () => {
  it("číslo segmentu, druh efektu, přechod, hledání", () => {
    expect([segmentNo("light.tv"), segmentNo("number.tv_segment_2_speed")]).toEqual([0, 2]);
    expect(["Solid", undefined, "Fire 2012", "Rainbow", "Chase", "Breathe", "Twinklefox", "Pacifica"].map((x) => stripFx(x))).toEqual(["solid", "solid", "fire", "rainbow", "run", "breathe", "twinkle", "wave"]);
    expect(blend([[0, 0, 0], [100, 200, 50]], 3)).toEqual([[0, 0, 0], [50, 100, 25], [100, 200, 50]]);
    expect(blend([[0, 0, 0], [100, 0, 0], [0, 0, 0]], 5).map((c) => c[0])).toEqual([0, 50, 100, 50, 0]);
    expect(blend([[1, 2, 3]], 1)).toEqual([[1, 2, 3]]);
    expect(searchOptions(["Večer", "Film", "Fire 2012"], "vecer")).toEqual(["Večer"]);
    expect(searchOptions(["Večer", "Film", "Fire 2012"], "fi 20")).toEqual(["Fire 2012"]);
  });
  it("barva kola tam a zpět", () => {
    for (const c of [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 128, 0], [255, 255, 255]]) {
      const back = hsRgb(...rgbHs(c));
      c.forEach((v, i) => expect(Math.abs(v - back[i])).toBeLessThanOrEqual(4));
    }
  });
});

describe("entity WLED", () => {
  it("hlavní světlo, segmenty s vlastními entitami a entity zařízení", () => {
    const f = stripFind(mk().hass, "light.tv");
    expect(f.master).toBe("light.tv_main");
    expect(f.segments.map((s) => s.entity)).toEqual(["light.tv", "light.tv_segment_1", "light.tv_segment_2"]);
    expect(f.segments[1]).toMatchObject({ speed_entity: "number.tv_segment_1_speed", intensity_entity: "number.tv_segment_1_intensity", palette_entity: "select.tv_segment_1_color_palette" });
    expect(f).toMatchObject({ preset: "select.tv_preset", nightlight: "switch.tv_nightlight", sound: "switch.tv_audio_reactive", current: "sensor.tv_estimated_current" });
  });
  it("stejný výsledek z hlavního světla i z posledního segmentu", () => {
    const h = mk().hass;
    for (const id of ["light.tv_main", "light.tv_segment_2"]) expect(stripFind(h, id).segments.length).toBe(3);
  });
  it("nastavená entita má přednost, hledání jde vypnout, jiné světlo nic nenajde", () => {
    const h = mk().hass;
    expect(stripSetup(h, { type: "x", entity: "light.tv", preset_entity: "select.jina" } as never).preset).toBe("select.jina");
    expect(stripSetup(h, { type: "x", entity: "light.tv", auto_find: false } as never)).toMatchObject({ segments: [], master: undefined, preset: undefined });
    expect(stripFind(h, "light.kuchyn_leva").segments).toEqual([]);
  });
});

describe("karta", () => {
  it("náhled, seznam segmentů, efekt, paleta a předvolby; název zařízení", async () => {
    const el = await mount({ entity: "light.tv" }, mk().hass);
    expect(el.shadowRoot!.textContent).toContain("Za televizí");
    expect(all(el, ".st-seg").length).toBe(3);
    // Délka podle počtu LED z WLED.
    expect(all(el, ".st-seg").map((s) => s.style.flexGrow || /flex-grow: (\d+)/.exec(s.getAttribute("style")!)![1])).toEqual(["60", "120", "60"]);
    expect(rows(el).length).toBe(4);
    expect(all(el, ".sg-row.active").length).toBe(1);
    expect(all(el, ".lt-menu").length).toBeGreaterThanOrEqual(3);
    // Barvy se otvírají v plovoucím okně, které testovací prohlížeč nemá; stačí jejich zdroj.
    expect((el as unknown as { colorSlots(): unknown }).colorSlots()).toEqual({ mode: "wled", colors: [[255, 90, 40], [0, 0, 0], [0, 0, 0]] });
  });
  it("celý pásek: rychlost a paleta jdou všem segmentům, vypínač hlavnímu světlu", async () => {
    const { hass, call } = mk();
    const el = await mount({ entity: "light.tv" }, hass);
    await (el as unknown as { sendFx(k: string, ids: string[], v: number): Promise<void> }).sendFx("speed", (el as unknown as { fxIds(k: string): string[] }).fxIds("speed"), 200);
    expect(call).toHaveBeenCalledWith("number", "set_value", { entity_id: ["number.tv_speed", "number.tv_segment_1_speed", "number.tv_segment_2_speed"], value: 200 });
    call.mockClear();
    all(el, ".rbtn.power:not(.vsw)")[0].click();
    await tick();
    expect(call.mock.calls).toEqual([["light", "turn_off", { entity_id: "light.tv_main" }]]);
  });
  it("vybraný segment: jeho rychlost, jas i vypínač v řádku; druhé ťuknutí vrátí celý pásek", async () => {
    const { hass, call } = mk();
    const el = await mount({ entity: "light.tv" }, hass);
    await pick(el, 2);
    const own = el as unknown as { fxIds(k: string): string[]; targets(): string[] };
    expect(own.fxIds("speed")).toEqual(["number.tv_segment_1_speed"]);
    expect(own.targets()).toEqual(["light.tv_segment_1"]);
    expect(el.config.dial_entity).toBe("light.tv_segment_1");
    all(el, ".sg-sw")[1].click();
    await tick();
    expect(call.mock.calls).toEqual([["light", "turn_off", { entity_id: "light.tv_segment_1" }]]);
    await pick(el, 2);
    expect(own.targets().length).toBe(3);
    expect(el.config.dial_entity).toBe("light.tv_main");
  });
  it("vypnuté hlavní světlo = vypnutá karta i náhled; zapnutí segmentu zapne i hlavní", async () => {
    const { hass, call } = mk((w) => (w.states["light.tv_main"].state = "off"));
    const el = await mount({ entity: "light.tv" }, hass);
    expect(all(el, ".card.on").length).toBe(0);
    expect(all(el, ".st-seg.on").length).toBe(0);
    hass.states["light.tv_segment_1"] = { ...hass.states["light.tv_segment_1"], state: "off" };
    el.hass = { ...hass };
    await el.updateComplete;
    all(el, ".sg-sw")[1].click();
    await tick();
    await tick();
    expect(call.mock.calls).toEqual([
      ["light", "turn_on", { entity_id: "light.tv_main" }],
      ["light", "turn_on", { entity_id: "light.tv_segment_1" }],
    ]);
  });
  it("bez oprávnění vypínač nezapne ani segmenty; se všemi vypnutými segmenty zapne všechno", async () => {
    const dark = (w: ReturnType<typeof wled>) => ["light.tv", "light.tv_segment_1", "light.tv_segment_2"].forEach((id) => (w.states[id].state = "off"));
    const a = mk(dark);
    const no = await mount({ entity: "light.tv", allowed_users: ["nikdo"] }, a.hass);
    await (no as unknown as { togglePower(): Promise<void> }).togglePower();
    await tick();
    expect(a.call).not.toHaveBeenCalled();
    const b = mk(dark);
    const yes = await mount({ entity: "light.tv" }, b.hass);
    await (yes as unknown as { togglePower(): Promise<void> }).togglePower();
    expect(b.call.mock.calls.map((c) => (c as unknown[])[2])).toEqual([{ entity_id: "light.tv_main" }, { entity_id: ["light.tv", "light.tv_segment_1", "light.tv_segment_2"] }]);
  });
  it("jeden vypnutý segment: hlavní vypínač zhasne celý pásek i s vybraným segmentem", async () => {
    const { hass, call } = mk((w) => (w.states["light.tv_segment_1"].state = "off"));
    const el = await mount({ entity: "light.tv" }, hass);
    await pick(el, 2);
    await (el as unknown as { togglePower(): Promise<void> }).togglePower();
    expect(call.mock.calls).toEqual([["light", "turn_off", { entity_id: "light.tv_main" }]]);
  });
  it("WLED po restartu HA ještě neodpoví: barvy se načtou při další změně", async () => {
    const { hass, ws } = mk();
    ws.mockImplementationOnce(async () => ({ segments: {} }) as never);
    const el = await mount({ entity: "light.tv" }, hass);
    const mode = () => (el as unknown as { colorSlots(): { mode: string } }).colorSlots().mode;
    expect(mode()).toBe("blend");
    hass.states["light.tv"] = { ...hass.states["light.tv"], last_updated: "2026-12-25T10:00:00Z" } as never;
    el.hass = { ...hass };
    for (let i = 0; i < 3; i++) await tick();
    expect(mode()).toBe("wled");
  });
  it("různé efekty segmentů: Různé, u vybraného segmentu jeho efekt", async () => {
    const el = await mount({ entity: "light.tv" }, mk().hass);
    const text = () => all(el, ".lt-menu b")[0].textContent;
    expect(text()).toBe("Různé");
    await pick(el, 3);
    expect(text()).toBe("Chase");
  });
  it("druhá barva WLED jde přes Vi, první běžnou službou", async () => {
    const { hass, call, ws } = mk();
    const el = await mount({ entity: "light.police" }, hass);
    const own = el as unknown as { setColor(i: number, c: number[]): Promise<void> };
    await own.setColor(1, [0, 0, 255]);
    expect(ws).toHaveBeenCalledWith({ type: "vi/strip/colors", entities: ["light.police"], colors: [null, [0, 0, 255], null] });
    await own.setColor(0, [255, 0, 0]);
    expect(call).toHaveBeenCalledWith("light", "turn_on", expect.objectContaining({ rgb_color: [255, 0, 0] }));
  });
  it("jiný pásek: přechod od prvního segmentu k poslednímu", async () => {
    const { hass, call, ws } = mk();
    const el = await mount({ entity: "light.kuchyn_leva", segments: ["light.kuchyn_leva", "light.kuchyn_stred", "light.kuchyn_prava"] }, hass);
    expect(ws).not.toHaveBeenCalled();
    expect((el as unknown as { colorSlots(): { mode: string } }).colorSlots().mode).toBe("blend");
    await (el as unknown as { setColor(i: number, c: number[]): Promise<void> }).setColor(0, [0, 0, 0]);
    expect(call.mock.calls.map((c) => (c as unknown[])[2])).toEqual([
      { entity_id: "light.kuchyn_leva", rgb_color: [0, 0, 0] },
      { entity_id: "light.kuchyn_stred", rgb_color: [220, 80, 160] },
      { entity_id: "light.kuchyn_prava", rgb_color: [90, 80, 255] },
    ]);
  });
  it("obyčejné světlo, nedostupné, chybějící i bez entity: bez výjimky a bez prázdných částí", async () => {
    const h = mk().hass;
    for (const cfg of [{ entity: "light.vypnuty" }, { entity: "light.nedostupny" }, { entity: "light.neexistuje" }, {}]) {
      const el = await mount(cfg, h);
      expect(all(el, ".card").length, JSON.stringify(cfg)).toBe(1);
      expect(all(el, ".sg-list, .sc-box").length).toBe(0);
    }
  });
  it("podoby: zjednodušená má náhled a jas, minimalistická jeden posuvník; části jdou vypnout", async () => {
    const h = mk().hass;
    const compact = await mount({ entity: "light.tv", layout: "compact" }, h);
    expect([all(compact, ".strip").length, all(compact, ".sg-list").length, all(compact, ".lt-menu").length]).toEqual([1, 0, 0]);
    const min = await mount({ entity: "light.tv", layout: "minimal" }, h);
    expect(all(min, ".slider").length).toBe(1);
    const bare = await mount({ entity: "light.tv", elements: { strip: false, segs: false, colors: false, effects: false, fx: false, saved: false } }, h);
    expect(all(bare, ".strip, .sg-list, .sc-box, .lt-menu").length).toBe(0);
  });
});

describe("editor", () => {
  it("nalezené segmenty jdou upravit; první zápis uloží celý seznam", async () => {
    const ed = await mount({ entity: "light.tv" }, mk().hass, "vi-strip-card-editor");
    const box = document.createElement("div");
    render((ed as unknown as { renderSection(i: string): unknown }).renderSection("entity") as never, box);
    expect(box.textContent).toContain("Nalezeno: Za televizí Preset");
    box.querySelector<HTMLElement>("button.add")!.click();
    expect(ed.config.segments).toEqual(["light.tv", "light.tv_segment_1", "light.tv_segment_2", {}]);
  });
  it("zjednodušená podoba nenabízí entity, které na ní nejsou", async () => {
    const h = mk().hass;
    const text = async (layout?: string) => {
      const ed = await mount({ entity: "light.tv", layout }, h, "vi-strip-card-editor");
      const box = document.createElement("div");
      render((ed as unknown as { renderSection(i: string): unknown }).renderSection("entity") as never, box);
      return box.textContent!;
    };
    for (const x of ["Playlist", "Nightlight", "Audio reactive", "Intensity"]) expect(await text()).toContain(x);
    expect(await text("minimal")).toContain("Playlist");
    const compact = await text("compact");
    for (const x of ["Playlist", "Nightlight", "Audio reactive", "Intensity"]) expect(compact).not.toContain(x);
    for (const x of ["Main", "Estimated current", "Speed"]) expect(compact).toContain(x);
  });
  it("prvky karty nabídnou jen to, co pásek má", async () => {
    const h = mk().hass;
    const text = async (entity: string) => {
      const ed = await mount({ entity }, h, "vi-strip-card-editor");
      const box = document.createElement("div");
      render((ed as unknown as { layoutExtra(): unknown }).layoutExtra() as never, box);
      return box.textContent!;
    };
    expect(await text("light.tv")).toContain("Seznam segmentů");
    const plain = await text("light.vypnuty");
    expect(plain).not.toContain("Seznam segmentů");
    expect(plain).not.toContain("Paleta, rychlost");
  });
});
