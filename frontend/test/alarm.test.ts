// @vitest-environment happy-dom
// Karta Zabezpečení (7. 12. 2026): režimy podle supported_features, vybraný podle stavu (i během zajišťování),
// poplach, čidla (štítek, seznam, otázka), klávesnice s kódem, minimalistická podoba, nedostupná a chybějící entita.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViAlarmCard, alarmActive, alarmIcon, alarmModes, alarmNeedsCode, alarmSensors, alarmSupports } from "../src/cards/vi-alarm-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-alarm-card") ?? customElements.define("vi-alarm-card", ViAlarmCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const mk = (call = vi.fn(async () => undefined), over: Record<string, { state: string; attributes?: Record<string, unknown> }> = {}) => {
  const states: Record<string, unknown> = {
    "alarm_control_panel.dum": { entity_id: "alarm_control_panel.dum", state: "disarmed", attributes: { friendly_name: "Dům", supported_features: 7, code_format: "number", code_arm_required: false } },
    "alarm_control_panel.bez": { entity_id: "alarm_control_panel.bez", state: "armed_away", attributes: { friendly_name: "Garáž", supported_features: 3 } },
    "alarm_control_panel.jede": { entity_id: "alarm_control_panel.jede", state: "arming", attributes: { friendly_name: "Jede", supported_features: 7, next_state: "armed_night" } },
    "alarm_control_panel.poplach": { entity_id: "alarm_control_panel.poplach", state: "triggered", attributes: { friendly_name: "Poplach", supported_features: 3 } },
    "alarm_control_panel.pryc": { entity_id: "alarm_control_panel.pryc", state: "unavailable", attributes: {} },
    "binary_sensor.kuchyn": { entity_id: "binary_sensor.kuchyn", state: "on", attributes: { friendly_name: "Kuchyň", device_class: "window" } },
    "binary_sensor.vchod": { entity_id: "binary_sensor.vchod", state: "off", attributes: { friendly_name: "Vchod", device_class: "door" } },
  };
  for (const [id, v] of Object.entries(over)) states[id] = { entity_id: id, attributes: {}, ...v };
  return { language: "cs", states, callService: call } as unknown as HomeAssistant;
};

async function mount(cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement("vi-alarm-card") as ViAlarmCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-alarm-card", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

const modes = (el: ViAlarmCard) => [...el.shadowRoot!.querySelectorAll(".mode")].map((m) => m.getAttribute("data-mode"));

describe("Karta Zabezpečení", () => {
  it("pomocné funkce", () => {
    expect(alarmSupports({ supported_features: 4 }, "night")).toBe(true);
    expect(alarmSupports({ supported_features: 4 }, "away")).toBe(false);
    expect(alarmSupports({}, "away")).toBe(true);
    expect(alarmSupports({}, "night")).toBe(false);
    expect(alarmModes({ modes: ["away", "disarm", "away", "vacation"] }, { supported_features: 2 })).toEqual(["away", "disarm"]);
    expect(alarmActive("arming", { next_state: "armed_night" })).toBe("night");
    expect(alarmActive("armed_home")).toBe("home");
    expect(alarmActive("triggered")).toBeUndefined();
    expect(alarmIcon("triggered")).toBe("mdi:alarm-light");
    expect(alarmIcon("triggered", false)).toBe("vi:alarm-siren");
    expect(alarmNeedsCode({ code_format: "number", code_arm_required: false }, "away")).toBe(false);
    expect(alarmNeedsCode({ code_format: "number", code_arm_required: false }, "disarm")).toBe(true);
    expect(alarmNeedsCode({}, "disarm")).toBe(false);
    expect(alarmSensors({ sensors: ["a", "a", { entity: "b", name: "B" }, ""] })).toEqual([{ entity: "a" }, { entity: "b", name: "B" }]);
  });

  it("nezajištěno: Odjistit, Doma, Pryč, Noc; vybraný Odjistit; štít nesvítí", async () => {
    const el = await mount({ entity: "alarm_control_panel.dum" }, mk());
    expect(modes(el)).toEqual(["disarm", "home", "away", "night"]);
    expect(el.shadowRoot!.querySelector(".mode.active")!.getAttribute("data-mode")).toBe("disarm");
    expect(el.shadowRoot!.querySelector("[part=state]")!.textContent).toContain("Nezajištěno");
    expect(el.shadowRoot!.querySelector(".card")!.classList.contains("off")).toBe(true);
    expect(el.shadowRoot!.querySelectorAll(".slider").length).toBe(0);
  });

  it("jen režimy, které ústředna umí; zajišťování: pulz a cílový režim", async () => {
    const el = await mount({ entity: "alarm_control_panel.bez" }, mk());
    expect(modes(el)).toEqual(["disarm", "home", "away"]);
    const el2 = await mount({ entity: "alarm_control_panel.jede" }, mk());
    expect(el2.shadowRoot!.querySelector(".cbar.lk-busy")).not.toBeNull();
    expect(el2.shadowRoot!.querySelector(".mode.active")!.getAttribute("data-mode")).toBe("night");
    expect(el2.shadowRoot!.querySelector("[part=state]")!.textContent).toContain("Noc");
  });

  it("poplach: štítek a žádný vybraný režim", async () => {
    const el = await mount({ entity: "alarm_control_panel.poplach" }, mk());
    expect(el.shadowRoot!.textContent).toContain("Poplach!");
    expect(el.shadowRoot!.querySelector(".mode.active")).toBeNull();
  });

  it("čidla: štítek, seznam otevřených, otázka před zajištěním", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "alarm_control_panel.dum", sensors: ["binary_sensor.kuchyn", "binary_sensor.vchod"] }, mk(call));
    const r = el.shadowRoot!;
    expect(r.textContent).toContain("Otevřeno: Kuchyň");
    expect(r.querySelectorAll(".cv-member").length).toBe(1);
    (r.querySelector('.mode[data-mode="away"]') as HTMLButtonElement).click();
    await el.updateComplete;
    expect(r.querySelector("dialog")!.textContent).toContain("Přesto zajistit");
    (r.querySelector("dialog .ok") as HTMLButtonElement).click();
    await new Promise((x) => setTimeout(x, 0));
    expect(call).toHaveBeenCalledWith("alarm_control_panel", "alarm_arm_away", { entity_id: "alarm_control_panel.dum" });
    const el2 = await mount({ entity: "alarm_control_panel.dum", sensors: ["binary_sensor.kuchyn", "binary_sensor.vchod"], sensors_show: "all" }, mk());
    expect(el2.shadowRoot!.querySelectorAll(".cv-member").length).toBe(2);
  });

  it("odjištění s kódem: klávesnice, číslice, kód se pošle", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "alarm_control_panel.dum" }, mk(call, { "alarm_control_panel.dum": { state: "armed_away", attributes: { friendly_name: "Dům", supported_features: 7, code_format: "number" } } }));
    const r = el.shadowRoot!;
    (r.querySelector('.mode[data-mode="disarm"]') as HTMLButtonElement).click();
    await el.updateComplete;
    const keys = [...r.querySelectorAll<HTMLButtonElement>(".kp-key")];
    expect(keys.length).toBe(12);
    for (const d of ["1", "2", "3", "4"]) {
      keys.find((k) => k.getAttribute("aria-label") === d)!.click();
      await el.updateComplete;
    }
    (r.querySelector("dialog .ok") as HTMLButtonElement).click();
    await new Promise((x) => setTimeout(x, 0));
    expect(call).toHaveBeenCalledWith("alarm_control_panel", "alarm_disarm", { entity_id: "alarm_control_panel.dum", code: "1234" });
  });

  it("minimalistická: jedno tlačítko podle stavu (nezajištěno → Pryč)", async () => {
    const el = await mount({ entity: "alarm_control_panel.dum", layout: "minimal" }, mk());
    expect(modes(el)).toEqual(["away"]);
    const el2 = await mount({ entity: "alarm_control_panel.bez", layout: "minimal" }, mk());
    expect(modes(el2)).toEqual(["disarm"]);
  });

  it("nedostupná a chybějící entita bez výjimky", async () => {
    const el = await mount({ entity: "alarm_control_panel.pryc" }, mk());
    expect(el.shadowRoot!.textContent).toContain("Nedostupné");
    const el2 = await mount({ entity: "alarm_control_panel.neni" }, mk());
    expect(el2.shadowRoot).not.toBeNull();
    const el3 = await mount({}, mk());
    expect(el3.shadowRoot).not.toBeNull();
  });
});

describe("Karta Zabezpečení – kód a chyby (komenty 561–565)", () => {
  it("bez formátu kódu, ale code_arm_required: zajištění se zeptá na kód (pole)", () => {
    expect(alarmNeedsCode({ code_format: null, code_arm_required: true }, "away")).toBe(true);
    expect(alarmNeedsCode({ code_format: null, code_arm_required: true }, "disarm")).toBe(false);
    expect(alarmNeedsCode({ code_format: null, code_arm_required: false }, "away")).toBe(false);
  });

  it("špatný kód: srozumitelná hláška", async () => {
    const call = vi.fn(async () => {
      throw { code: "service_validation_error", translation_key: "invalid_code", message: "Validation error: invalid_code" };
    });
    const el = await mount({ entity: "alarm_control_panel.bez" }, mk(call as never));
    (el.shadowRoot!.querySelector('.mode[data-mode="disarm"]') as HTMLButtonElement).click();
    await new Promise((x) => setTimeout(x, 0));
    await el.updateComplete;
    expect(el.shadowRoot!.textContent).toContain("Špatný kód");
  });
});

describe("Klávesnice – rychlé psaní (koment 566)", () => {
  it("čtyři dotyky hned po sobě bez překreslení: všechny číslice", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "alarm_control_panel.dum" }, mk(call, { "alarm_control_panel.dum": { state: "armed_away", attributes: { friendly_name: "Dům", supported_features: 7, code_format: "number" } } }));
    const r = el.shadowRoot!;
    (r.querySelector('.mode[data-mode="disarm"]') as HTMLButtonElement).click();
    await el.updateComplete;
    const keys = [...r.querySelectorAll<HTMLButtonElement>(".kp-key")];
    for (const d of ["9", "8", "7", "6"]) keys.find((k) => k.getAttribute("aria-label") === d)!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
    await el.updateComplete;
    expect(r.querySelector<HTMLInputElement>(".kp-code")!.value).toBe("9876");
    (r.querySelector("dialog .ok") as HTMLButtonElement).click();
    await new Promise((x) => setTimeout(x, 0));
    expect(call).toHaveBeenCalledWith("alarm_control_panel", "alarm_disarm", { entity_id: "alarm_control_panel.dum", code: "9876" });
  });
});

describe("Zkouška v HA (7. 12.): pohyb zvlášť, odpočet před poplachem", () => {
  it("pohyb se nepočítá do otevřených oken", async () => {
    const el = await mount(
      { entity: "alarm_control_panel.dum", sensors: ["binary_sensor.kuchyn", "binary_sensor.chodba"] },
      mk(undefined, { "binary_sensor.chodba": { state: "on", attributes: { friendly_name: "Chodba", device_class: "motion" } } }),
    );
    const r = el.shadowRoot!;
    expect(r.querySelector("[part=state]")!.textContent).toContain("otevřeno 1 · pohyb");
    expect(r.textContent).toContain("Otevřeno: Kuchyň · Pohyb: Chodba");
  });

  it("odpočet před poplachem: štítek Odjisti", async () => {
    const el = await mount({ entity: "alarm_control_panel.dum" }, mk(undefined, { "alarm_control_panel.dum": { state: "pending", attributes: { friendly_name: "Dům", supported_features: 7, next_state: "triggered" } } }));
    expect(el.shadowRoot!.textContent).toContain("Odpočet do poplachu");
    expect(el.shadowRoot!.textContent).toContain("Odjisti, jinak bude poplach");
  });
});
