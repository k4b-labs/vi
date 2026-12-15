// @vitest-environment happy-dom
// Karta Scény a skripty (1. 12. 2026): aktivní scéna, spuštění podle druhu, běžící skript, pomocník.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViScenesCard, activeIndex, activeSet, sceneBrightness, sceneGroups, sceneItems, scaleBrightness } from "../src/cards/vi-scenes-card";
import { parseVars, formatVars } from "../src/cards/vi-scenes-card-editor";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-scenes-card") ?? customElements.define("vi-scenes-card", ViScenesCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const iso = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {
  "scene.kino": { entity_id: "scene.kino", state: iso(5), attributes: { friendly_name: "Kino" } },
  "scene.vecer": { entity_id: "scene.vecer", state: iso(60), attributes: { friendly_name: "Večer" } },
  "scene.nikdy": { entity_id: "scene.nikdy", state: "unknown", attributes: { friendly_name: "Nikdy" } },
  "script.odjezd": { entity_id: "script.odjezd", state: "on", attributes: { friendly_name: "Odjezd", last_triggered: iso(1) } },
  "button.zvonek": { entity_id: "button.zvonek", state: "unknown", attributes: { friendly_name: "Zvonek" } },
  "light.x": { entity_id: "light.x", state: "on", attributes: { friendly_name: "Lampa" } },
  "scene.pryc": { entity_id: "scene.pryc", state: "unavailable", attributes: { friendly_name: "Pryč" } },
  "input_select.rezim": { entity_id: "input_select.rezim", state: "Večer", attributes: { options: ["Kino", "Večer", "Noc"] } },
};
const mk = (call = vi.fn(async () => undefined)) => ({ language: "cs", states, callService: call }) as unknown as HomeAssistant;

async function mount(cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement("vi-scenes-card") as ViScenesCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-scenes-card", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("Karta Scény a skripty", () => {
  it("aktivní je naposledy spuštěná scéna, s omezením minut", () => {
    const items = sceneItems({ scenes: ["scene.vecer", "scene.kino", "scene.nikdy"] });
    expect(activeIndex({}, items, mk())).toBe(1);
    expect(activeIndex({ active_minutes: 2 }, items, mk())).toBe(-1);
    expect(activeIndex({ active: "none" }, items, mk())).toBe(-1);
  });

  it("aktivní podle pomocníka a dlaždice z jeho možností", () => {
    const hass = mk();
    const items = sceneItems({ active_entity: "input_select.rezim" }, hass);
    expect(items.map((i) => i.option)).toEqual(["Kino", "Večer", "Noc"]);
    expect(activeIndex({ active_entity: "input_select.rezim" }, items, hass)).toBe(1);
    const own = sceneItems({ scenes: ["scene.kino", { entity: "scene.vecer" }] });
    expect(activeIndex({ active_entity: "input_select.rezim" }, own, hass)).toBe(1);
  });

  it("spuštění podle druhu, běžící skript se zastaví, pomocník se přepne", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ scenes: ["scene.kino", "script.odjezd", "button.zvonek", "light.x"], active_entity: "input_select.rezim", transition: 2 }, mk(call));
    const it = sceneItems(el["config"] as never);
    await el.runItem(it[0], 0);
    expect(call).toHaveBeenCalledWith("scene", "turn_on", { entity_id: "scene.kino", transition: 2 });
    expect(call).toHaveBeenCalledWith("input_select", "select_option", { entity_id: "input_select.rezim", option: "Kino" });
    await el.runItem(it[1], 1);
    expect(call).toHaveBeenCalledWith("script", "turn_off", { entity_id: "script.odjezd" });
    await el.runItem(it[2], 2);
    expect(call).toHaveBeenCalledWith("button", "press", { entity_id: "button.zvonek" });
    await el.runItem(it[3], 3);
    expect(call).toHaveBeenCalledWith("homeassistant", "toggle", { entity_id: "light.x" });
    // Možnost, kterou pomocník nemá, se nepřepíná.
    expect(call).not.toHaveBeenCalledWith("input_select", "select_option", expect.objectContaining({ option: "Zvonek" }));
  });

  it("proměnné skriptu", async () => {
    const call = vi.fn(async () => undefined);
    const s = { ...states, "script.odjezd": { ...states["script.odjezd"], state: "off" } };
    const el = await mount({ scenes: [{ entity: "script.odjezd", data: { jas: 50 } }] }, { language: "cs", states: s, callService: call } as unknown as HomeAssistant);
    await el.runItem({ entity: "script.odjezd", data: { jas: 50 } }, 0);
    expect(call).toHaveBeenCalledWith("script", "turn_on", { entity_id: "script.odjezd", variables: { jas: 50 } });
    expect(parseVars("jas: 50, barva: red, ok=true")).toEqual({ jas: 50, barva: "red", ok: true });
    expect(formatVars({ jas: 50 })).toBe("jas: 50");
  });

  it("stavy: nedostupná a chybějící entita, prázdná karta, bez výjimky", async () => {
    const el = await mount({ scenes: ["scene.pryc", "scene.chybi", "scene.kino"], name: "Obývák" }, mk());
    const btns = el.shadowRoot!.querySelectorAll<HTMLButtonElement>("[data-s]");
    expect(btns.length).toBe(3);
    expect(btns[0].disabled).toBe(true);
    expect(btns[1].disabled).toBe(true);
    expect(btns[2].classList.contains("sel")).toBe(true);
    expect(el.shadowRoot!.querySelector(".title")?.textContent).toContain("Obývák");
    const empty = await mount({}, mk());
    expect(empty.shadowRoot!.textContent).toContain("Přidej");
  });

  it("scéna, která ještě neběžela (unknown), jde spustit; aktivní scéna kartu nerozsvítí", async () => {
    const el = await mount({ scenes: ["scene.nikdy", "scene.kino"] }, mk());
    const btns = el.shadowRoot!.querySelectorAll<HTMLButtonElement>("[data-s]");
    expect(btns[0].disabled).toBe(false);
    expect(el.shadowRoot!.querySelector(".card")!.classList.contains("on")).toBe(false);
  });

  it("Spustit znovu: běžící skript zastaví a spustí", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ scenes: ["script.odjezd"], running_tap: "restart" }, mk(call));
    await el.runItem({ entity: "script.odjezd" }, 0);
    expect(call.mock.calls.map((c) => (c as unknown[])[1])).toEqual(["turn_off", "turn_on"]);
  });

  it("podoby čipy a jen ikony", async () => {
    const chips = await mount({ layout: "compact", scenes: ["scene.kino"] }, mk());
    expect(chips.shadowRoot!.querySelector(".schip")).toBeTruthy();
    const icons = await mount({ layout: "minimal", scenes: ["scene.kino"], name: "X" }, mk());
    expect(icons.shadowRoot!.querySelector(".sicon")).toBeTruthy();
    expect(icons.shadowRoot!.querySelector(".head")).toBeNull();
  });

  // Návrh 26 (1. 12. 2026).
  const t0 = Date.now() - 10 * 60_000;
  const lit = (min: number, b = 128) => ({ state: "on", last_updated: new Date(t0 + min * 60_000).toISOString(), attributes: { brightness: b, color_mode: "brightness", friendly_name: "L", supported_features: 40 } });
  const hass26 = (l1: object, l2: object, call = vi.fn(async () => undefined)) =>
    ({
      language: "cs",
      callService: call,
      states: {
        "scene.kino": { entity_id: "scene.kino", state: new Date(t0).toISOString(), attributes: { friendly_name: "Kino", entity_id: ["light.a", "light.b"] } },
        "scene.vecer": { entity_id: "scene.vecer", state: new Date(t0 - 60_000).toISOString(), attributes: { friendly_name: "Večer", entity_id: ["light.a"] } },
        "light.a": { entity_id: "light.a", ...l1 },
        "light.b": { entity_id: "light.b", ...l2 },
      },
      entities: { "scene.kino": { area_id: "obyvak" }, "scene.vecer": { device_id: "d1" } },
      devices: { d1: { area_id: "loznice" } },
      areas: { obyvak: { name: "Obývák" }, loznice: { name: "Ložnice" } },
    }) as unknown as HomeAssistant;

  it("s1: scéna je aktivní, dokud se její světla nezmění (přechod a vlastní změny se nepočítají)", () => {
    const items = sceneItems({ scenes: ["scene.vecer", "scene.kino"] });
    expect(activeIndex({}, items, hass26(lit(0.02), lit(0.05)))).toBe(1);
    expect(activeIndex({}, items, hass26(lit(3), lit(0.05)))).toBe(-1);
    expect(activeIndex({ active: "last" }, items, hass26(lit(3), lit(0.05)))).toBe(1);
    expect(activeIndex({}, items, hass26(lit(3), lit(0.05)), { own: new Map([["scene.kino", t0 + 2.99 * 60_000]]) })).toBe(1);
  });

  it("komenty 341, 345: scény s různými světly jsou aktivní zároveň, novější scéna se společným světlem ukončí starší hned", () => {
    const h = (vecerLights: string[], vecerT: number) => {
      const x = hass26(lit(0.01), lit(0.01));
      x.states["scene.vecer"] = { ...x.states["scene.vecer"], state: new Date(t0 + vecerT).toISOString(), attributes: { friendly_name: "Večer", entity_id: vecerLights } };
      x.states["light.c"] = { entity_id: "light.c", ...lit(0.03) } as never;
      return x;
    };
    const items = sceneItems({ scenes: ["scene.vecer", "scene.kino"] });
    // Večer (lampa c) po Kinu (a, b): obě aktivní.
    expect(activeSet({}, items, h(["light.c"], 1000))).toEqual([0, 1]);
    // Večer se společným světlem 2 s po Kinu (ještě v ochranné době): Kino skončí.
    expect(activeSet({}, items, h(["light.a"], 2000))).toEqual([0]);
    expect(activeSet({ active: "last" }, items, h(["light.c"], 1000))).toEqual([0]);
  });

  it("s4: ťuknutí na aktivní scénu vypne její světla", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ scenes: ["scene.kino"], active_tap: "off" }, hass26(lit(0), lit(0), call));
    await el.runItem({ entity: "scene.kino" }, 0, true);
    expect(call).toHaveBeenCalledWith("homeassistant", "turn_off", { entity_id: ["light.a", "light.b"] });
    // Komentář 343: po zhasnutí už scéna není aktivní, i když jsou světla ještě v ochranné době.
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".sel")).toBeNull();
    await el.runItem({ entity: "scene.kino" }, 0, false);
    expect(call).toHaveBeenCalledWith("scene", "turn_on", { entity_id: "scene.kino" });
  });

  it("s2: ↶ Vrátit vrátí světla před scénou, bez těch, které nastavila novější scéna", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ scenes: ["scene.kino", "scene.vecer"], undo: 30 }, hass26(lit(0, 50), lit(0, 90), call));
    await el.runItem({ entity: "scene.kino" }, 0);
    await el.runItem({ entity: "scene.vecer" }, 1);
    await el.updateComplete;
    const u = el["scUndo"] as { list: { data: { scene: string }; states: Record<string, Record<string, unknown>> }[]; undo: (e: unknown) => Promise<void> };
    const list = u.list;
    expect(list.map((e) => e.data.scene)).toEqual(["scene.kino", "scene.vecer"]);
    expect(list[0].states["light.a"]).toEqual({ state: "on", brightness: 50, color_mode: "brightness" });
    // Bez Popover API (happy-dom) ukáže řádek jen poslední scénu; s ním nabídku „2 scény“.
    expect(el.shadowRoot!.querySelector(".sundo")?.textContent).toContain("Večer");
    await u.undo(list[0]);
    expect(call).toHaveBeenCalledWith("scene", "apply", { entities: { "light.b": { state: "on", brightness: 90, color_mode: "brightness" } } });
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".sundo")?.textContent).toContain("Večer");
  });

  it("s3: posuvník jasu mění světla aktivní scény v poměru", async () => {
    expect(scaleBrightness([{ id: "a", pct: 40 }, { id: "b", pct: 80 }], 60, 30)).toEqual([{ id: "a", pct: 20 }, { id: "b", pct: 40 }]);
    expect(sceneBrightness(hass26(lit(0, 255), { state: "off", attributes: {} }), ["light.a", "light.b"])?.avg).toBe(100);
    const el = await mount({ scenes: ["scene.kino"], elements: { brightness: true } }, hass26(lit(0.02), lit(0.02)));
    expect(el.shadowRoot!.querySelector(".sbright input[type=range]")).toBeTruthy();
  });

  it("s6: skript s poli se zeptá a pošle hodnoty", async () => {
    const call = vi.fn(async () => undefined);
    const hass = {
      language: "cs",
      callService: call,
      states: { "script.topit": { entity_id: "script.topit", state: "off", attributes: { friendly_name: "Topit" } } },
      services: { script: { topit: { fields: { teplota: { name: "Teplota", default: 21, selector: { number: { min: 15, max: 25, step: 0.5 } } }, hodin: { name: "Hodin", required: true, selector: { text: null } } } } } },
    } as unknown as HomeAssistant;
    const el = await mount({ scenes: ["script.topit"] }, hass);
    const run = el.runItem({ entity: "script.topit" }, 0);
    await el.updateComplete;
    const dlg = el.shadowRoot!.querySelector("dialog.fields")!;
    expect(dlg.querySelectorAll(".frow").length).toBe(2);
    expect((dlg.querySelector(".ok") as HTMLButtonElement).disabled).toBe(true);
    (dlg.querySelector(".stp:last-of-type") as HTMLButtonElement).click();
    const inp = dlg.querySelector("input") as HTMLInputElement;
    inp.value = "2";
    inp.dispatchEvent(new Event("input"));
    await el.updateComplete;
    (el.shadowRoot!.querySelector("dialog.fields .ok") as HTMLButtonElement).click();
    await run;
    expect(call).toHaveBeenCalledWith("script", "turn_on", { entity_id: "script.topit", variables: { teplota: 21.5, hodin: "2" } });
  });

  it("s7: skupiny podle oblasti; dřívější čipy v řádku jsou kolotoč (návrh 28)", async () => {
    const hass = hass26(lit(0.02), lit(0.02));
    expect(sceneGroups({ group_by: "area" }, sceneItems({ scenes: ["scene.kino", "scene.vecer", "scene.x"] }), hass).map((g) => g.name)).toEqual(["Obývák", "Ložnice", ""]);
    const el = await mount({ scenes: ["scene.kino", "scene.vecer"], group_by: "area", layout: "compact", chips_scroll: true, active: "last" }, hass);
    expect([...el.shadowRoot!.querySelectorAll(".sgt")].map((x) => x.textContent)).toEqual(["Obývák", "Ložnice"]);
    expect(el.shadowRoot!.querySelectorAll(".vwheel").length).toBe(2);
    // Aktivní se hlídá v každé skupině zvlášť.
    expect(el.shadowRoot!.querySelectorAll(".sel").length).toBe(2);
  });

  it("návrh 28: kolotoč – boční ťuknutí otočí a spustí, prostřední spustí, po tažení se nepočítá", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "Date", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    try {
      const call = vi.fn(async () => undefined);
      const el = await mount({ scenes: ["scene.kino", "scene.vecer"], arrange: "wheel", active: "none" }, hass26(lit(0), lit(0), call));
      const tiles = () => [...el.shadowRoot!.querySelectorAll<HTMLElement>(".vwheel > .stile")];
      expect(tiles().length).toBe(2);
      expect(tiles()[0].hasAttribute("data-wcenter")).toBe(true);
      // Komenty 359–361: boční scéna se spustí hned, bez čekání na otočení.
      tiles()[1].click();
      await Promise.resolve();
      expect(call).toHaveBeenCalledWith("scene", "turn_on", { entity_id: "scene.vecer" });
      await el.updateComplete;
      vi.advanceTimersByTime(700);
      expect(tiles()[1].hasAttribute("data-wcenter")).toBe(true);
      // Jen otočit
      const el2 = await mount({ scenes: ["scene.kino", "scene.vecer"], arrange: "wheel", side_tap: "rotate", active: "none" }, hass26(lit(0), lit(0), call));
      call.mockClear();
      el2.shadowRoot!.querySelectorAll<HTMLElement>(".vwheel > .stile")[1].click();
      vi.advanceTimersByTime(400);
      expect(call).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("návrh 28: stav pod názvem", async () => {
    const el = await mount({ scenes: ["scene.kino", "script.odjezd", "light.x"], texts: { item_state: true }, active: "last" }, ({ ...hass26(lit(0), lit(0)), states: { ...hass26(lit(0), lit(0)).states, "script.odjezd": states["script.odjezd"], "light.x": states["light.x"] } }) as never);
    expect([...el.shadowRoot!.querySelectorAll(".ss")].map((x) => x.textContent)).toEqual(["Aktivní", "Běží", "Zapnuto"]);
  });
});
