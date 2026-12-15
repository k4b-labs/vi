// @vitest-environment happy-dom
// Návrh 35 (3. 12. 2026): ze Zámku do ostatních karet. Čidlo okna (Termostat, Topení, Rolety), souhrn seznamu
// v záhlaví (Světlo, Rolety), zámek v řádku Entit a v Tlačítku (kód, potvrzení, Zaseknuto), barevné kolo v Entitách.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViThermostatCard } from "../src/cards/vi-thermostat-card";
import { ViCoverCard } from "../src/cards/vi-cover-card";
import { ViLightCard } from "../src/cards/vi-light-card";
import { ViEntitiesCard, rowControl } from "../src/cards/vi-entities-card";
import { ViButtonCard } from "../src/cards/vi-button-card";
import { openWindows, windowChip, windowIds } from "../src/parts/window-sensor";
import { lightHs } from "../src/parts/color-wheel";
import { floatSupported } from "../src/parts/floating";
import type { HomeAssistant } from "../src/core/types";

const defs: [string, CustomElementConstructor][] = [
  ["vi-thermostat-card", ViThermostatCard],
  ["vi-cover-card", ViCoverCard],
  ["vi-light-card", ViLightCard],
  ["vi-entities-card", ViEntitiesCard],
  ["vi-button-card", ViButtonCard],
];
for (const [n, c] of defs) customElements.get(n) ?? customElements.define(n, c);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const mk = (call = vi.fn(async () => undefined), over: Record<string, unknown> = {}) =>
  ({
    language: "cs",
    states: {
      "climate.obyvak": { entity_id: "climate.obyvak", state: "heat", attributes: { friendly_name: "Obývák", hvac_action: "heating", current_temperature: 21, temperature: 22, hvac_modes: ["off", "heat"] } },
      "binary_sensor.okno": { entity_id: "binary_sensor.okno", state: "on", attributes: { friendly_name: "Okno" } },
      "binary_sensor.okno2": { entity_id: "binary_sensor.okno2", state: "off", attributes: { friendly_name: "Okno 2" } },
      "cover.balkon": { entity_id: "cover.balkon", state: "open", attributes: { friendly_name: "Balkon", current_position: 100, supported_features: 15 } },
      "light.a": { entity_id: "light.a", state: "on", attributes: { friendly_name: "A", brightness: 200, supported_color_modes: ["hs"], color_mode: "hs", hs_color: [120, 50] } },
      "light.b": { entity_id: "light.b", state: "off", attributes: { friendly_name: "B", supported_color_modes: ["brightness"] } },
      "light.c": { entity_id: "light.c", state: "on", attributes: { friendly_name: "C", supported_color_modes: ["brightness"], brightness: 100 } },
      "lock.vchod": { entity_id: "lock.vchod", state: "locked", attributes: { friendly_name: "Vchod" } },
      "lock.sklep": { entity_id: "lock.sklep", state: "jammed", attributes: { friendly_name: "Sklep" } },
      "lock.kod": { entity_id: "lock.kod", state: "locked", attributes: { friendly_name: "Branka", code_format: "^\\d{4}$" } },
      ...over,
    },
    callService: call,
  }) as unknown as HomeAssistant;

async function mount<T extends HTMLElement>(tag: string, cfg: Record<string, unknown>, hass: HomeAssistant): Promise<T> {
  const el = document.createElement(tag) as T & { hass: HomeAssistant; setConfig(c: unknown): void; updateComplete: Promise<unknown> };
  el.hass = hass;
  el.setConfig({ type: `custom:${tag}`, ...cfg });
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}
const tick = () => new Promise((x) => setTimeout(x, 0));

describe("Návrh 35", () => {
  it("čidlo okna: seznam, otevřená okna, štítek", () => {
    const h = mk();
    expect(windowIds({ window_entities: "binary_sensor.okno" })).toEqual(["binary_sensor.okno"]);
    expect(windowIds({ window_entities: ["a", "", "a", "b"] })).toEqual(["a", "b"]);
    expect(openWindows(h, { window_entities: ["binary_sensor.okno", "binary_sensor.okno2", "binary_sensor.neni"] })).toEqual(["binary_sensor.okno"]);
    const t = (k: string, v?: Record<string, string>) => (v ? `${k}:${v.n}` : k);
    expect(windowChip(t, h, { window_entities: ["binary_sensor.okno2"] })).toEqual([]);
    expect(windowChip(t, h, { window_entities: ["binary_sensor.okno"] })[0].name).toBe("window.open");
  });

  it("Termostat: štítek Okno otevřené a stav Topí · okno otevřené; bez čidla beze změny", async () => {
    const el = await mount<ViThermostatCard>("vi-thermostat-card", { entity: "climate.obyvak", window_entities: ["binary_sensor.okno"] }, mk());
    const r = el.shadowRoot!;
    expect(r.querySelector(".vchip")!.textContent).toContain("Okno otevřené");
    expect(r.querySelector("[part=state]")!.textContent).toMatch(/· okno otevřené/);
    const el2 = await mount<ViThermostatCard>("vi-thermostat-card", { entity: "climate.obyvak" }, mk());
    expect(el2.shadowRoot!.querySelector(".vchip")).toBeNull();
    expect(el2.shadowRoot!.querySelector("[part=state]")!.textContent).not.toMatch(/okno/);
  });

  it("Rolety: štítek okna; se zamknutím zavírání jen štítek zamknutí a Zavřít nejde", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount<ViCoverCard>("vi-cover-card", { entity: "cover.balkon", window_entities: ["binary_sensor.okno"] }, mk(call));
    expect([...el.shadowRoot!.querySelectorAll(".vchip")].map((x) => x.textContent?.trim())).toEqual(["Okno otevřené"]);
    const el2 = await mount<ViCoverCard>("vi-cover-card", { entity: "cover.balkon", window_entities: ["binary_sensor.okno"], lock: [{ entity: "binary_sensor.okno", block: "close", text: "Okno otevřené" }] }, mk(call));
    expect(el2.shadowRoot!.querySelectorAll(".vchip").length).toBe(1);
    (el2.shadowRoot!.querySelector('.mode[data-mode="close"]') as HTMLButtonElement | null)?.click();
    await tick();
    expect(call).not.toHaveBeenCalledWith("cover", "close_cover", expect.anything());
  });

  it("Světlo: souhrn Svítí 2 z 3 jen se zapnutou volbou", async () => {
    const el = await mount<ViLightCard>("vi-light-card", { entity: "light.a", lights: ["light.b", "light.c"], members_summary: true }, mk());
    expect(el.shadowRoot!.querySelector("[part=state]")!.textContent).toContain("Svítí 2 z 3");
    const el2 = await mount<ViLightCard>("vi-light-card", { entity: "light.a", lights: ["light.b", "light.c"] }, mk());
    expect(el2.shadowRoot!.querySelector("[part=state]")!.textContent).not.toContain("z 3");
  });

  it("Entity: řádek zámku má Zamknout / Odemknout, Zaseknuto červeně, kód v okně", async () => {
    expect(rowControl({ entity: "lock.vchod" }, mk())).toBe("lock");
    const call = vi.fn(async () => undefined);
    const el = await mount<ViEntitiesCard>("vi-entities-card", { rows: ["lock.vchod", "lock.sklep", "lock.kod"] }, mk(call));
    const r = el.shadowRoot!;
    const rows = [...r.querySelectorAll(".erow")];
    expect([...rows[0].querySelectorAll(".mode")].map((m) => m.getAttribute("data-mode"))).toEqual(["lock", "unlock"]);
    expect(rows[1].className).toContain("lk-jam");
    (rows[0].querySelector('.mode[data-mode="unlock"]') as HTMLButtonElement).click();
    await tick();
    expect(call).toHaveBeenCalledWith("lock", "unlock", { entity_id: "lock.vchod" });
    (rows[2].querySelector('.mode[data-mode="unlock"]') as HTMLButtonElement).click();
    await el.updateComplete;
    expect(r.querySelector("input.kp-code")).not.toBeNull();
  });

  it("Entity: potvrzení odemknutí zámku", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount<ViEntitiesCard>("vi-entities-card", { rows: [{ entity: "lock.vchod", confirm: { turn_on: true } }] }, mk(call));
    (el.shadowRoot!.querySelector('.mode[data-mode="unlock"]') as HTMLButtonElement).click();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("dialog.confirm")).not.toBeNull();
    expect(call).not.toHaveBeenCalled();
  });

  it("Entity: barevné kolo jen u barevného světla se zapnutou volbou", async () => {
    const el = await mount<ViEntitiesCard>("vi-entities-card", { rows: [{ entity: "light.a", color_wheel: true }, { entity: "light.b", color_wheel: true }, "light.c"] }, mk());
    const rows = [...el.shadowRoot!.querySelectorAll(".erow")];
    // Kolo je v plovoucím okně (popover, Chrome 114+); prohlížeč bez něj tlačítko neukáže.
    expect(rows.map((x) => !!x.querySelector(".lt-wbtn"))).toEqual([floatSupported, false, false]);
    expect(lightHs({ attributes: { hs_color: [120, 50] } })).toEqual([120, 50]);
    expect(lightHs(undefined)).toEqual([0, 0]);
  });

  it("Tlačítko se zámkem: odemkne zamčený, Zaseknuto ukáže stav, kód v okně", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount<ViButtonCard>("vi-button-card", { entity: "lock.vchod" }, mk(call));
    (el as unknown as { togglePower(): Promise<void> }).togglePower();
    await tick();
    expect(call).toHaveBeenCalledWith("lock", "unlock", { entity_id: "lock.vchod" });
    const j = await mount<ViButtonCard>("vi-button-card", { entity: "lock.sklep" }, mk());
    expect(j.shadowRoot!.querySelector(".card")!.className).toContain("lk-jam");
    expect(j.shadowRoot!.querySelector(".bstate")!.textContent).toContain("Zaseknuto");
    const k = await mount<ViButtonCard>("vi-button-card", { entity: "lock.kod" }, mk());
    void (k as unknown as { togglePower(): Promise<void> }).togglePower();
    await k.updateComplete;
    expect(k.shadowRoot!.querySelector("input.kp-code")).not.toBeNull();
  });
});
