// @vitest-environment happy-dom
// Návrh 48 (22. 12. 2026): nízká minimalistická podoba, Ovládat smí jen vybraní, popisky u všech karet, bloky s přepínačem.
import { render } from "lit";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ALLOWED_CARDS } from "../src/cards/vi-mode-card-editor";
import { LAYOUT_HIDDEN } from "../src/editor/layout-hidden-table";
import { fieldFilter } from "../src/editor/editor-base";
import type { HomeAssistant } from "../src/core/types";

beforeAll(async () => {
  await import("../src/index");
});
afterEach(() => {
  document.body.innerHTML = "";
  document.querySelectorAll("vi-popup").forEach((e) => e.remove());
});

const ent = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes: { friendly_name: id, ...attributes }, last_changed: "2026-12-22T10:00:00Z", last_updated: "2026-12-22T10:00:00Z" });
const states = () =>
  Object.fromEntries(
    [
      ent("input_boolean.m", "on"),
      ent("input_number.d", "40", { min: 0, max: 100, step: 1 }),
      ent("input_number.s", "60", { min: 0, max: 100, step: 1 }),
      ent("light.l", "on", { brightness: 128, supported_color_modes: ["brightness"], color_mode: "brightness" }),
      ent("switch.s", "on"),
      ent("cover.c", "open", { supported_features: 15, current_position: 40 }),
      ent("lock.l", "locked"),
      ent("alarm_control_panel.a", "disarmed", { supported_features: 3 }),
      ent("climate.t", "heat", { hvac_modes: ["heat", "off"], fan_modes: ["low", "high"], swing_modes: ["on", "off"], temperature: 21, current_temperature: 20, min_temp: 7, max_temp: 30 }),
      ent("fan.f", "on", { percentage: 60, percentage_step: 10, supported_features: 1, preset_modes: ["auto", "sleep"] }),
      ent("media_player.p", "playing", { volume_level: 0.4, supported_features: 152461, source_list: ["A", "B"] }),
      ent("vacuum.v", "docked", { supported_features: 15000 }),
      ent("valve.z", "closed", { supported_features: 3 }),
      ent("sensor.x", "21", { unit_of_measurement: "°C" }),
      ent("timer.t", "idle", { duration: "0:10:00" }),
      ent("weather.w", "sunny", { temperature: 5 }),
      ent("scene.s", "2026-12-22T10:00:00Z"),
      ent("camera.k", "idle"),
      ent("person.o", "home"),
      ent("calendar.x", "off"),
    ].map((e) => [e.entity_id, e]),
  );
const mk = (o: Record<string, unknown> = {}) => ({ language: "cs", user: { id: "u1", name: "A", is_admin: true }, states: states(), entities: {}, devices: {}, areas: {}, callService: vi.fn(async () => undefined), ...o }) as unknown as HomeAssistant;

type El = HTMLElement & { hass?: HomeAssistant; setConfig(c: never): void; updateComplete: Promise<unknown>; config: Record<string, unknown> & { order?: string[]; captions?: unknown[] } };
async function mount(tag: string, cfg: Record<string, unknown>, hass = mk()) {
  const el = document.createElement(tag) as El;
  el.hass = hass;
  el.setConfig({ type: `custom:${tag.replace(/-editor$/, "")}`, ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}
const q = (el: El, s: string) => el.shadowRoot!.querySelector<HTMLElement>(s);

const CFG: Record<string, Record<string, unknown>> = {
  "vi-mode-card": { entity: "input_boolean.m", dial_entity: "input_number.d", slider_entity: "input_number.s", presets: [{ name: "A", value: 20 }], values: [{ entity: "sensor.x" }] },
  "vi-light-card": { entity: "light.l", values: [{ entity: "sensor.x" }] },
  "vi-strip-card": { entity: "light.l", values: [{ entity: "sensor.x" }] },
  "vi-switch-card": { entity: "switch.s", values: [{ entity: "sensor.x" }], presets: [{ entity: "switch.s", name: "A" }] },
  "vi-cover-card": { entity: "cover.c", values: [{ entity: "sensor.x" }] },
  "vi-lock-card": { entity: "lock.l", values: [{ entity: "sensor.x" }] },
  "vi-alarm-card": { entity: "alarm_control_panel.a", sensors: ["switch.s"], sensors_show: "all", values: [{ entity: "sensor.x" }] },
  "vi-thermostat-card": { entity: "climate.t", values: [{ entity: "sensor.x" }] },
  "vi-fan-card": { entity: "fan.f", values: [{ entity: "sensor.x" }] },
  "vi-media-card": { entity: "media_player.p", values: [{ entity: "sensor.x" }] },
  "vi-pool-card": { entity: "switch.s", water_entity: "sensor.x", values: [{ entity: "sensor.x" }] },
  "vi-ventilation-card": { entity: "fan.f", values: [{ entity: "sensor.x" }] },
  "vi-robot-card": { entity: "vacuum.v", values: [{ entity: "sensor.x" }] },
  "vi-charger-card": { entity: "switch.s", values: [{ entity: "sensor.x" }] },
  "vi-irrigation-card": { entity: "valve.z", values: [{ entity: "sensor.x" }] },
  "vi-weather-card": { entity: "weather.w", values: [{ entity: "sensor.x" }], presets: [{ entity: "switch.s", name: "A" }] },
  "vi-storage-card": { entity: "sensor.x", values: [{ entity: "sensor.x" }] },
  "vi-timer-card": { entity: "timer.t", values: [{ entity: "sensor.x" }] },
  "vi-clock-card": { values: [{ entity: "sensor.x" }], presets: [{ entity: "switch.s", name: "A" }] },
  "vi-template-card": { entity: "switch.s", values: [{ entity: "sensor.x" }] },
  "vi-appliance-card": { entity: "switch.s", values: [{ entity: "sensor.x" }] },
  "vi-room-card": { name: "R", entity: "light.l", values: [{ entity: "sensor.x" }], presets: [{ entity: "switch.s", name: "A" }] },
  "vi-camera-card": { entity: "camera.k", values: [{ entity: "sensor.x" }] },
  "vi-network-card": { values: [{ entity: "sensor.x" }] },
  "vi-ports-card": { values: [{ entity: "sensor.x" }] },
  "vi-zigbee-card": { values: [{ entity: "sensor.x" }] },
  "vi-calendar-card": { entity: "calendar.x", values: [{ entity: "sensor.x" }] },
  "vi-car-card": { entity: "lock.l", values: [{ entity: "sensor.x" }] },
  "vi-photo-card": { values: [{ entity: "sensor.x" }] },
};
type Ed = El & { renderOrder(): unknown };
const orderBox = (ed: Ed) => {
  const box = document.createElement("div");
  render(ed.renderOrder() as never, box);
  return box;
};
/** Podpis pořadí částí na kartě bez popisků. */
const partsOf = (el: El) => [...el.shadowRoot!.querySelectorAll(".card > *, .card > * > *")].filter((x) => !x.classList.contains("plabel")).map((x) => x.className);

describe("vlastní popisky (m7)", () => {
  it.each(Object.keys(CFG))("%s: editor nabídne popisek, karta ho ukáže a ostatní části nezmění pořadí", async (type) => {
    const plain = await mount(type, CFG[type]);
    const ed = (await mount(`${type}-editor`, CFG[type])) as Ed;
    expect(orderBox(ed).querySelector(".add"), "tlačítko").not.toBeNull();
    orderBox(ed).querySelector<HTMLElement>(".add")!.click();
    expect(ed.config.order).toEqual(["label:1"]);
    const el = await mount(type, ed.config);
    expect(el.shadowRoot!.querySelectorAll(".plabel").length).toBe(1);
    expect(partsOf(el)).toEqual(partsOf(plain));
    orderBox(ed).querySelector("vi-action-list")!.dispatchEvent(new CustomEvent("item-remove", { detail: { index: 0 } }));
    expect(ed.config.captions).toBeUndefined();
    expect(ed.config.order).toBeUndefined();
  });

  it("v podobách: kde editor popisek nabízí, tam ho karta ukáže", async () => {
    const bad: string[] = [];
    for (const type of Object.keys(CFG))
      for (const layout of ["compact", "minimal", "picture"]) {
        if (layout === "picture" && !["vi-lock-card", "vi-switch-card", "vi-thermostat-card", "vi-robot-card"].includes(type)) continue;
        const ed = (await mount(`${type}-editor`, { ...CFG[type], layout })) as Ed;
        const sec = document.createElement("div");
        render((ed as unknown as { renderSection(i: string): unknown }).renderSection("parts") as never, sec);
        const offers = [...sec.querySelectorAll("button.add")].some((b) => b.textContent!.includes("Přidat popisek"));
        const el = await mount(type, { ...CFG[type], layout, captions: [{ id: "1", text: "X" }] });
        const shows = !!q(el, ".plabel");
        if (layout === "minimal" ? offers !== shows : offers && !shows) bad.push(`${type} ${layout}: editor ${offers}, karta ${shows}`);
      }
    expect(bad).toEqual([]);
  }, 30_000);

  it("přesun popisku u Ventilátoru nechá posuvník před předvolbami", async () => {
    const ed = (await mount("vi-fan-card-editor", { ...CFG["vi-fan-card"], order: ["label:1"], captions: [{ id: "1" }] })) as Ed;
    orderBox(ed).querySelector("vi-action-list")!.dispatchEvent(new CustomEvent("item-move", { detail: { from: 0, to: 1 } }));
    const o = ed.config.order!;
    expect(o[1]).toBe("label:1");
    expect(o.indexOf("slider")).toBeLessThan(o.indexOf("presets"));
  });
});

describe("Ovládat smí jen vybraní (m4–m6)", () => {
  it("karty jsou přesně ty schválené, Tlačítko a LED pásek (staví na Světle)", () => expect(ALLOWED_CARDS.length).toBe(21));

  // Mapa sítě omezuje jen ovládání v podrobnostech (test/network.test.ts).
  it.each(ALLOWED_CARDS.filter((x) => x !== "vi-network-card" && x !== "vi-ports-card" && x !== "vi-zigbee-card"))("%s: pole v editoru, bez oprávnění nic neudělá", async (type) => {
    const cfg = CFG[type] ?? (type === "vi-scenes-card" ? { scenes: ["scene.s"] } : type === "vi-heating-card" ? { parts: [] } : { entity: "switch.s" });
    const ed = await mount(`${type}-editor`, cfg);
    expect((ed as unknown as { sectionIds(): string[] }).sectionIds()).toContain("behavior");
    const sec = document.createElement("div");
    render((ed as unknown as { renderSection(i: string): unknown }).renderSection("behavior") as never, sec);
    const names = [...sec.querySelectorAll(".swb .nm")].map((x) => x.textContent);
    expect(names.filter((n) => n === "Ovládat smí jen vybraní").length).toBe(1);

    const h = mk();
    const el = await mount(type, { ...cfg, allowed_users: ["u2"] }, h);
    expect(el.hasAttribute("data-denied")).toBe(true);
    expect(el.style.getPropertyValue("--_denied")).toBe('"Nemáte oprávnění"');
    const toast = vi.fn();
    el.addEventListener("hass-notification", toast);
    el.shadowRoot!.querySelectorAll<HTMLElement>("button, [role=button]").forEach((b) => b.click());
    await new Promise((r) => setTimeout(r, 0));
    expect(h.callService).not.toHaveBeenCalled();
    const ok = await mount(type, { ...cfg, allowed_users: ["u1"] }, mk());
    expect(ok.hasAttribute("data-denied")).toBe(false);
  });

  it("karty odvozené (Auto, Energie, Obrázek) pole nemají", async () => {
    for (const type of ["vi-car-card", "vi-energy-card", "vi-picture-card"]) {
      const ed = await mount(`${type}-editor`, {});
      const sec = document.createElement("div");
      render(((ed as unknown as { renderSection(i: string): unknown }).renderSection("behavior") ?? "") as never, sec);
      expect(sec.textContent).not.toContain("Ovládat smí jen vybraní");
    }
  });

  it("okno poplachu převezme omezení", async () => {
    const h = mk();
    h.states["alarm_control_panel.a"].state = "triggered";
    await mount("vi-alarm-card", { entity: "alarm_control_panel.a", alarm_popup: true, allowed_users: ["u2"] }, h);
    await new Promise((r) => setTimeout(r, 30));
    const find = (n: ParentNode): Element[] => [...n.querySelectorAll("*")].flatMap((e) => [e, ...(e.shadowRoot ? find(e.shadowRoot) : [])]);
    const cards = find(document).filter((e) => e.localName === "vi-alarm-card");
    expect(cards.length).toBe(2);
    expect(cards.every((e) => e.hasAttribute("data-denied"))).toBe(true);
  });
});

describe("nízká minimalistická podoba (m1–m3)", () => {
  it("Režim a Ventilátor: vypínač, jde skrýt; bez volby beze změny", async () => {
    for (const type of ["vi-mode-card", "vi-fan-card"]) {
      const cfg = { ...CFG[type], layout: "minimal" };
      expect(q(await mount(type, cfg), ".card.min.tight, .rbtn.power")).toBeNull();
      const low = await mount(type, { ...cfg, minimal: { height: "low" } });
      expect(q(low, ".card.min.tight")).not.toBeNull();
      expect(q(low, ".rbtn.power")).not.toBeNull();
      const off = await mount(type, { ...cfg, minimal: { height: "low" }, elements: { power_button: false } });
      expect(q(off, ".rbtn.power")).toBeNull();
      expect(q(off, ".card.min.tight.nosw")).not.toBeNull();
    }
  });

  it("Rolety a brána s posuvníkem: nízká bez vypínače", async () => {
    for (const type of ["vi-cover-card", "vi-lock-card"]) {
      const el = await mount(type, { entity: "cover.c", layout: "minimal", minimal: { control: "slider", height: "low" } });
      expect(q(el, ".card.min.tight.nosw")).not.toBeNull();
      expect(q(el, ".rbtn.power")).toBeNull();
    }
  });

  const labels = async (type: string, cfg: Record<string, unknown>) => {
    const ed = await mount(`${type}-editor`, cfg);
    const sec = document.createElement("div");
    render((ed as unknown as { renderSection(i: string): unknown }).renderSection("layout") as never, sec);
    return [...sec.querySelectorAll(".label")].map((x) => x.textContent!.trim());
  };
  it("editor: Výška jen kde platí, vypínač jen u nízké", async () => {
    const min = (type: string, minimal?: object) => labels(type, { ...CFG[type], layout: "minimal", ...(minimal ? { minimal } : {}) });
    expect(await min("vi-mode-card")).toContain("Výška");
    expect(await min("vi-mode-card")).not.toContain("Tlačítko zapnutí");
    expect(await min("vi-mode-card", { height: "low" })).toContain("Tlačítko zapnutí");
    expect(await min("vi-fan-card", { height: "low" })).toEqual(expect.arrayContaining(["Výška", "Tlačítko zapnutí"]));
    expect(await min("vi-cover-card")).not.toContain("Výška");
    expect(await min("vi-cover-card", { control: "slider" })).toContain("Výška");
    expect(await min("vi-light-card")).not.toContain("Výška");
    expect(await min("vi-alarm-card")).not.toContain("Výška");
    expect(await labels("vi-mode-card", CFG["vi-mode-card"])).not.toContain("Výška");
  });
  it("Výška není v tabulce skrytých polí", () => expect(JSON.stringify(LAYOUT_HIDDEN)).not.toContain("minimal.height"));
});

describe("bloky s přepínačem (m8)", () => {
  const blocks = async (type: string, id: string, cfg: Record<string, unknown>) => {
    const ed = await mount(`${type}-editor`, { ...CFG[type], ...cfg });
    const sec = document.createElement("div");
    render((ed as unknown as { renderSection(i: string): unknown }).renderSection(id) as never, sec);
    return { ed, sec, get: (n: string) => [...sec.querySelectorAll<HTMLElement>(".swb")].find((b) => b.querySelector(".nm")!.textContent === n) };
  };
  it("Termostat: Graf, Režimy, Ventilátor, Výkyv zapisují stejné klíče jako dřív", async () => {
    const g = await blocks("vi-thermostat-card", "graph", {});
    g.get("Graf")!.querySelector<HTMLElement>(".tog")!.click();
    expect(g.ed.config.graph).toEqual({ show: true });
    const m = await blocks("vi-thermostat-card", "modes", {});
    m.get("Režimy")!.querySelector<HTMLElement>(".tog")!.click();
    m.get("Ventilátor (u klimatizace)")!.querySelector<HTMLElement>(".tog")!.click();
    m.get("Výkyv (u klimatizace)")!.querySelector<HTMLElement>(".tog")!.click();
    expect(m.ed.config.modes).toEqual({ show: false, fan: false, swing: false });
  });
  it("Zámek, Zabezpečení", async () => {
    const l = await blocks("vi-lock-card", "entity", {});
    l.get("Kdo a čím odemkl")!.querySelector<HTMLElement>(".tog")!.click();
    expect(l.ed.config.texts).toEqual({ by: false });
    const a = await blocks("vi-alarm-card", "behavior", {});
    a.get("Při poplachu otevřít okno")!.querySelector<HTMLElement>(".tog")!.click();
    expect(a.ed.config.alarm_popup).toBe(true);
  });
});

describe("Bez oprávnění i tam, kde karta nemá stav", () => {
  // Zámek s textem kreslí styl .card:not(.btn, :has(.stg, .mval))::after; karta musí mít .card a nést text v --_denied.
  it.each([
    ["Scény bez záhlaví", "vi-scenes-card", { scenes: ["scene.s"] }],
    ["Režim se skrytým stavem", "vi-mode-card", { entity: "input_boolean.m", texts: { state: false } }],
    ["Topení", "vi-heating-card", { parts: [{ id: "k", type: "boiler" }] }],
  ] as [string, string, Record<string, unknown>][])("%s", async (_n, type, cfg) => {
    const el = await mount(type, { ...cfg, allowed_users: ["u2"] }, mk());
    const root = el.shadowRoot!;
    expect(root.querySelector(".card")).toBeTruthy();
    expect(root.querySelector(".stg, .mval")).toBeNull();
    expect(el.hasAttribute("data-denied")).toBe(true);
    expect(el.style.getPropertyValue("--_denied")).toContain("Nemáte oprávnění");
  });
});

describe("Úrovně editoru", () => {
  it.each(["vi-mode-card", "vi-fan-card"])("%s: Výška je už od Základní", async (type) => {
    const entity = type === "vi-fan-card" ? "fan.f" : "input_boolean.m";
    const ed = await mount(`${type}-editor`, { entity, slider_entity: "input_number.s", layout: "minimal" });
    const f = [...ed.shadowRoot!.querySelectorAll(".lv-bas")].filter((x) => x.textContent!.includes("Nízká"));
    expect(f.length).toBe(1);
  });
  it("nastavená šířka tlačítek zůstane vidět i v Základní, seznam tlačítek úroveň nemění", () => {
    expect(fieldFilter("basic", { buttons: { width: "fixed" } })).toBe("advanced");
    expect(fieldFilter("basic", { buttons: [{ width: "x" }] })).toBe("basic");
  });
});
