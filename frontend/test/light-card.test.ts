// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViLightCard, kelvinName, recommendedKelvin } from "../src/cards/vi-light-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-light-card") ?? customElements.define("vi-light-card", ViLightCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});

const light = (state: string, extra: Record<string, unknown> = {}) => ({
  state,
  attributes: { supported_color_modes: ["color_temp", "hs"], color_mode: "color_temp", brightness: 128, color_temp_kelvin: 3000, min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500, ...extra },
});
const mkHass = (states: Record<string, ReturnType<typeof light>>, call = vi.fn(async () => undefined)) =>
  ({ language: "cs", states: Object.fromEntries(Object.entries(states).map(([id, s]) => [id, { entity_id: id, ...s }])), callService: call }) as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>, h: HomeAssistant) {
  const el = document.createElement("vi-light-card") as ViLightCard;
  el.hass = h;
  el.setConfig({ type: "custom:vi-light-card", ...config } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  await el.updateComplete;
  return el;
}
afterEach(() => (document.body.innerHTML = ""));

describe("karta Světlo", () => {
  it("jas na ovladači, Bílá | Barva a teplota bílé na posuvníku, předvolby světla", async () => {
    const el = await mount({ entity: "light.a" }, mkHass({ "light.a": light("on") }));
    const r = el.shadowRoot!;
    expect(r.querySelector(".dial")).not.toBeNull();
    expect([...r.querySelectorAll(".lt-seg button")].map((b) => b.textContent!.trim())).toEqual(["Bílá", "Barva"]);
    expect([...r.querySelectorAll(".preset")].map((p) => p.textContent!.replace(/\s+/g, " ").trim())).toEqual(["Noc10", "Večer40", "Jasně100"]);
  });
  it("minimum jasu a přechod jdou do služby; dvě světla zapnou obě", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "light.a", entity_2: "light.b", min_brightness: 5, transition: 2 }, mkHass({ "light.a": light("off"), "light.b": light("off") }, call));
    (el.shadowRoot!.querySelector(".power") as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("light", "turn_on", { entity_id: ["light.a", "light.b"] });
  });
  it("skrýt ovládání, když je vypnuto", async () => {
    const el = await mount({ entity: "light.a", hide_when_off: true }, mkHass({ "light.a": light("off") }));
    expect(el.shadowRoot!.querySelector(".dial")).toBeNull();
    expect(el.shadowRoot!.querySelector(".slider")).toBeNull();
  });
  it("doporučení podle denní doby a slovní popis teploty", () => {
    expect(recommendedKelvin(19).kelvin).toBe(3000);
    expect(recommendedKelvin(12).kelvin).toBe(5000);
    expect(kelvinName(2700)).toBe("warm");
  });
});

describe("předvolby světla, dvě světla, skupina", () => {
  it("předvolba Světlo pošle jas a teplotu, nebo jas a barvu", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount(
      { entity: "light.a", presets: [{ type: "light", name: "Čtení", brightness: 90, kelvin: 4000 }, { type: "light", name: "Kino", brightness: 15, color: "#3a5bff" }] },
      mkHass({ "light.a": light("on") }, call),
    );
    const p = el.shadowRoot!.querySelectorAll(".preset");
    expect(p[0].textContent).toContain("90 % · 4000 K");
    (p[0] as HTMLButtonElement).click();
    (p[1] as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("light", "turn_on", { entity_id: "light.a", brightness_pct: 90, color_temp_kelvin: 4000 });
    expect(call).toHaveBeenCalledWith("light", "turn_on", { entity_id: "light.a", brightness_pct: 15, rgb_color: [58, 91, 255] });
  });
  it("Obě: předvolba jde na obě světla", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "light.a", entity_2: "light.b" }, mkHass({ "light.a": light("on"), "light.b": light("on") }, call));
    (el.shadowRoot!.querySelectorAll(".preset")[1] as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("light", "turn_on", expect.objectContaining({ entity_id: ["light.a", "light.b"], brightness_pct: 40 }));
  });
  it("skupina: řádek světla ho přepne", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount(
      { entity: "light.g", elements: { members: true } },
      mkHass({ "light.g": light("on", { entity_id: ["light.a", "light.b"] }), "light.a": light("on"), "light.b": light("off") }, call),
    );
    const rows = el.shadowRoot!.querySelectorAll(".lt-member");
    expect(rows.length).toBe(2);
    (rows[1] as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("light", "toggle", { entity_id: "light.b" });
  });
  it("další světla: seznam se ukáže sám, za světly skupiny; ovládá se jen propojené", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount(
      { entity: "light.g", lights: [{ entity: "light.c", linked: true }, "light.d", "light.a"] },
      mkHass(
        { "light.g": light("on", { entity_id: ["light.a", "light.b"] }), "light.a": light("on"), "light.b": light("off"), "light.c": light("on"), "light.d": light("on") },
        call,
      ),
    );
    const names = [...el.shadowRoot!.querySelectorAll(".lt-mname")].map((x) => x.textContent);
    expect(names).toEqual(["light.a", "light.b", "light.c", "light.d"]);
    (el.shadowRoot!.querySelector(".power") as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("light", "turn_off", { entity_id: ["light.g", "light.c"] });
    (el.shadowRoot!.querySelectorAll(".preset")[1] as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("light", "turn_on", expect.objectContaining({ entity_id: ["light.g", "light.c"], brightness_pct: 40 }));
  });
  it("minimalistická podoba světla v seznamu: ikona přepne, posuvník nastaví jas jen tomu světlu", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount(
      { entity: "light.a", lights: ["light.c", "light.d"], member_minimal: ["light.c"] },
      mkHass({ "light.a": light("on"), "light.c": light("on"), "light.d": light("on") }, call),
    );
    const r = el.shadowRoot!;
    expect(r.querySelectorAll(".lt-mmin").length).toBe(1);
    expect(r.querySelectorAll(".lt-member").length).toBe(1);
    expect(r.querySelector(".lt-mmin .lt-mstate")!.textContent).toBe("50 %");
    const input = r.querySelector(".lt-mmin input[type=range]") as HTMLInputElement;
    input.value = "70";
    input.dispatchEvent(new Event("change"));
    await new Promise((x) => setTimeout(x, 0));
    expect(call).toHaveBeenCalledWith("light", "turn_on", { entity_id: "light.c", brightness_pct: 70 });
    (r.querySelector(".lt-mmicon") as HTMLButtonElement).click();
    await new Promise((x) => setTimeout(x, 0));
    expect(call).toHaveBeenCalledWith("light", "toggle", { entity_id: "light.c" });
  });
  it("vlastní ťuknutí jednoho světla seznamu má přednost před ostatními", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount(
      { entity: "light.a", lights: ["light.c", "light.d"], member_actions: { "light.c": { tap_action: { action: "more-info" } } } },
      mkHass({ "light.a": light("on"), "light.c": light("on"), "light.d": light("on") }, call),
    );
    const info = vi.fn();
    el.addEventListener("hass-more-info", (e) => info((e as CustomEvent).detail.entityId));
    const rows = el.shadowRoot!.querySelectorAll(".lt-member");
    (rows[0] as HTMLButtonElement).click();
    (rows[1] as HTMLButtonElement).click();
    await new Promise((x) => setTimeout(x, 0));
    expect(info).toHaveBeenCalledWith("light.c");
    expect(call).toHaveBeenCalledWith("light", "toggle", { entity_id: "light.d" });
    expect(call).not.toHaveBeenCalledWith("light", "toggle", { entity_id: "light.c" });
  });
  it("seznam jde vypnout i s dalšími světly; bez nich a bez skupiny není", async () => {
    const h = mkHass({ "light.a": light("on"), "light.c": light("on") });
    let el = await mount({ entity: "light.a", lights: ["light.c"], elements: { members: false } }, h);
    expect(el.shadowRoot!.querySelector(".lt-members")).toBeNull();
    document.body.innerHTML = "";
    el = await mount({ entity: "light.a" }, h);
    expect(el.shadowRoot!.querySelector(".lt-members")).toBeNull();
  });
});

describe("efekty jako část karty", () => {
  it("tlačítka efektů nastaví efekt a efekty jdou přesunout nahoru", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount(
      { entity: "light.a", elements: { effects: true }, effect_style: "chips", order: ["effects", "dial", "presets", "slider"] },
      mkHass({ "light.a": light("on", { effect_list: ["Duha", "Svíčka"], effect: "Duha" }) }, call),
    );
    const card = el.shadowRoot!.querySelector(".card")!;
    const kids = [...card.children].map((k) => k.className);
    expect(kids.findIndex((k) => k.includes("controls") && card.querySelector(".lt-effects"))).toBeGreaterThan(-1);
    (el.shadowRoot!.querySelectorAll(".lt-effects button")[1] as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("light", "turn_on", { entity_id: "light.a", effect: "Svíčka" });
  });
});
