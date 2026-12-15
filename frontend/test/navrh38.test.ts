// @vitest-environment happy-dom
// Návrh 38 (7. 12. 2026): Zabezpečení – kdy a kdo naposledy, klávesnice na kartě, poplach otevře okno; zámky
// s velkou klávesnicí a srozumitelnými chybami kódu; ústředna v řádku Entit a v Tlačítku (sdílený díl).
import { afterEach, describe, expect, it, vi } from "vitest";

const popup = vi.hoisted(() => ({ open: vi.fn(), close: vi.fn(), isOpen: vi.fn(() => false) }));
vi.mock("../src/parts/popup", async (orig) => ({
  ...(await orig<typeof import("../src/parts/popup")>()),
  openPopup: popup.open,
  closePopup: popup.close,
  isPopupOpen: popup.isOpen,
}));

import { ViAlarmCard } from "../src/cards/vi-alarm-card";
import { ViLockCard } from "../src/cards/vi-lock-card";
import { ViEntitiesCard, rowControl } from "../src/cards/vi-entities-card";
import { ViButtonCard } from "../src/cards/vi-button-card";
import { codeError } from "../src/core/card-base";
import { alarmToggleMode } from "../src/parts/alarm-control";
import type { HomeAssistant } from "../src/core/types";

const defs: [string, CustomElementConstructor][] = [
  ["vi-alarm-card", ViAlarmCard],
  ["vi-lock-card", ViLockCard],
  ["vi-entities-card", ViEntitiesCard],
  ["vi-button-card", ViButtonCard],
];
for (const [n, c] of defs) customElements.get(n) ?? customElements.define(n, c);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => {
  document.body.innerHTML = "";
  popup.open.mockClear();
  popup.close.mockClear();
});

const ago = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
const mk = (call = vi.fn(async () => undefined), over: Record<string, unknown> = {}) =>
  ({
    language: "cs",
    states: {
      "alarm_control_panel.dum": { entity_id: "alarm_control_panel.dum", state: "armed_away", last_changed: ago, attributes: { friendly_name: "Dům", supported_features: 7, code_format: "number", changed_by: "Eva" } },
      "alarm_control_panel.bez": { entity_id: "alarm_control_panel.bez", state: "disarmed", last_changed: ago, attributes: { friendly_name: "Garáž", supported_features: 3 } },
      "lock.kod": { entity_id: "lock.kod", state: "locked", attributes: { friendly_name: "Branka", code_format: "^\\d{4}$" } },
      "lock.heslo": { entity_id: "lock.heslo", state: "locked", attributes: { friendly_name: "Sklep", code_format: "^\\w+$" } },
      ...over,
    },
    callService: call,
  }) as unknown as HomeAssistant;

async function mount<T extends HTMLElement & { updateComplete: Promise<unknown> }>(tag: string, cfg: Record<string, unknown>, hass: HomeAssistant): Promise<T> {
  const el = document.createElement(tag) as T & { hass: HomeAssistant; setConfig(c: unknown): void };
  el.hass = hass;
  el.setConfig({ type: `custom:${tag}`, ...cfg });
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}
const tick = () => new Promise((x) => setTimeout(x, 0));

describe("Návrh 38 – Zabezpečení", () => {
  it("bod 1: ve stavu kdy a kdo naposledy; jde vypnout", async () => {
    const el = await mount<ViAlarmCard>("vi-alarm-card", { entity: "alarm_control_panel.dum" }, mk());
    const s = el.shadowRoot!.querySelector("[part=state]")!.textContent!;
    expect(s).toContain("Zajištěno – pryč");
    expect(s).toMatch(/2 h/);
    expect(s).toContain("Eva");
    const off = await mount<ViAlarmCard>("vi-alarm-card", { entity: "alarm_control_panel.dum", texts: { changed: false, changed_by: false } }, mk());
    const s2 = off.shadowRoot!.querySelector("[part=state]")!.textContent!;
    expect(s2).not.toMatch(/2 h/);
    expect(s2).not.toContain("Eva");
  });

  it("bod 2: klávesnice na kartě – kód se použije při ťuknutí na režim a pak smaže", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount<ViAlarmCard>("vi-alarm-card", { entity: "alarm_control_panel.dum", keypad: "card" }, mk(call));
    const r = el.shadowRoot!;
    expect(r.querySelector("dialog")).toBeNull();
    const keys = [...r.querySelectorAll<HTMLButtonElement>(".al-kp .kp-key")];
    expect(keys.length).toBe(12);
    for (const d of ["1", "2", "3", "4"]) keys.find((k) => k.getAttribute("aria-label") === d)!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
    (r.querySelector('.mode[data-mode="disarm"]') as HTMLButtonElement).click();
    await tick();
    expect(call).toHaveBeenCalledWith("alarm_control_panel", "alarm_disarm", { entity_id: "alarm_control_panel.dum", code: "1234" });
    await el.updateComplete;
    expect(r.querySelector<HTMLInputElement>(".al-kp .kp-code")!.value).toBe("");
  });

  it("bod 2: bez napsaného kódu se zeptá oknem; ústředna bez kódu klávesnici na kartě nemá", async () => {
    const el = await mount<ViAlarmCard>("vi-alarm-card", { entity: "alarm_control_panel.dum", keypad: "card" }, mk());
    (el.shadowRoot!.querySelector('.mode[data-mode="disarm"]') as HTMLButtonElement).click();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("dialog .kp-code")).not.toBeNull();
    const bez = await mount<ViAlarmCard>("vi-alarm-card", { entity: "alarm_control_panel.bez", keypad: "card" }, mk());
    expect(bez.shadowRoot!.querySelector(".al-kp")).toBeNull();
  });

  it("bod 3: poplach otevře okno jen se zapnutou volbou, jednou; po odjištění se zavře", async () => {
    const trig = { "alarm_control_panel.dum": { entity_id: "alarm_control_panel.dum", state: "triggered", attributes: { friendly_name: "Dům", supported_features: 7, code_format: "number", open_sensors: { "binary_sensor.okno": "on" } } } };
    await mount<ViAlarmCard>("vi-alarm-card", { entity: "alarm_control_panel.dum" }, mk(undefined, trig));
    expect(popup.open).not.toHaveBeenCalled();
    const el = await mount<ViAlarmCard>("vi-alarm-card", { entity: "alarm_control_panel.dum", alarm_popup: true }, mk(undefined, trig));
    expect(popup.open).toHaveBeenCalledTimes(1);
    const o = popup.open.mock.calls[0][0] as { id: string; cards: Record<string, unknown>[] };
    expect(o.cards[0]).toMatchObject({ entity: "alarm_control_panel.dum", modes: ["disarm"], keypad: "card" });
    expect(o.cards[0].sensors).toEqual([{ entity: "binary_sensor.okno" }]);
    el.hass = mk(undefined, trig);
    await el.updateComplete;
    expect(popup.open).toHaveBeenCalledTimes(1);
    popup.isOpen.mockReturnValueOnce(true);
    el.hass = mk();
    await el.updateComplete;
    expect(popup.close).toHaveBeenCalledWith(o.id);
  });

  it("jeden režim tlačítka: nezajištěno → zvolený / Pryč, jinak Odjistit", () => {
    expect(alarmToggleMode("disarmed", ["disarm", "home", "away"])).toBe("away");
    expect(alarmToggleMode("disarmed", ["disarm", "home", "away"], "home")).toBe("home");
    expect(alarmToggleMode("armed_home", ["disarm", "home"])).toBe("disarm");
  });
});

describe("Návrh 38 – zámky (body 5 a 6)", () => {
  it("číselný kód: velká klávesnice", async () => {
    const el = await mount<ViLockCard>("vi-lock-card", { entity: "lock.kod" }, mk());
    (el.shadowRoot!.querySelector('.mode[data-mode="unlock"]') as HTMLButtonElement).click();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelectorAll("dialog .kp-key").length).toBe(12);
  });

  it("kód s písmeny: pole pro heslo bez klávesnice", async () => {
    const h = await mount<ViLockCard>("vi-lock-card", { entity: "lock.heslo" }, mk());
    (h.shadowRoot!.querySelector('.mode[data-mode="unlock"]') as HTMLButtonElement).click();
    await h.updateComplete;
    expect(h.shadowRoot!.querySelector("dialog .kp-code")).not.toBeNull();
    expect(h.shadowRoot!.querySelector("dialog .kp-key")).toBeNull();
  });

  it("chyby kódu srozumitelně", async () => {
    expect(codeError({ translation_key: "invalid_code" })).toBe("invalid_code");
    expect(codeError({ translation_key: "add_default_code" })).toBe("code_format");
    expect(codeError({ message: "Alarm requires a code" })).toBe("code_required");
    expect(codeError(new Error("boom"))).toBe("");
    const call = vi.fn(async () => {
      throw { translation_key: "invalid_code", message: "invalid_code" };
    });
    const el = await mount<ViLockCard>("vi-lock-card", { entity: "lock.kod" }, mk(call as never, { "lock.kod": { entity_id: "lock.kod", state: "unlocked", attributes: { friendly_name: "Branka" } } }));
    (el.shadowRoot!.querySelector('.mode[data-mode="lock"]') as HTMLButtonElement).click();
    await tick();
    await el.updateComplete;
    expect(el.shadowRoot!.textContent).toContain("Špatný kód");
  });
});

describe("Návrh 38 – ústředna v Entitách a Tlačítku (bod 7)", () => {
  it("Entity: řádek ústředny s ikonami režimů, stav slovy Vi, kód v okně", async () => {
    expect(rowControl({ entity: "alarm_control_panel.dum" }, mk())).toBe("alarm");
    const call = vi.fn(async () => undefined);
    const el = await mount<ViEntitiesCard>("vi-entities-card", { rows: ["alarm_control_panel.dum", "alarm_control_panel.bez"] }, mk(call));
    const r = el.shadowRoot!;
    const rows = [...r.querySelectorAll(".erow")];
    expect([...rows[0].querySelectorAll(".mode")].map((m) => m.getAttribute("data-mode"))).toEqual(["disarm", "home", "away"]);
    expect([...rows[1].querySelectorAll(".mode")].map((m) => m.getAttribute("data-mode"))).toEqual(["disarm", "home", "away"]);
    expect(rows[0].textContent).toContain("Zajištěno – pryč");
    (rows[1].querySelector('.mode[data-mode="home"]') as HTMLButtonElement).click();
    await tick();
    expect(call).toHaveBeenCalledWith("alarm_control_panel", "alarm_arm_home", { entity_id: "alarm_control_panel.bez" });
    (rows[0].querySelector('.mode[data-mode="disarm"]') as HTMLButtonElement).click();
    await el.updateComplete;
    expect(r.querySelectorAll("dialog .kp-key").length).toBe(12);
  });

  it("Tlačítko: nezajištěnou zajistí (Pryč nebo zvolený režim), zajištěnou odjistí s kódem", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount<ViButtonCard>("vi-button-card", { entity: "alarm_control_panel.bez", alarm_mode: "home" }, mk(call));
    expect(el.shadowRoot!.querySelector(".card")!.className).toContain("off");
    await (el as unknown as { togglePower(): Promise<void> }).togglePower();
    expect(call).toHaveBeenCalledWith("alarm_control_panel", "alarm_arm_home", { entity_id: "alarm_control_panel.bez" });
    const k = await mount<ViButtonCard>("vi-button-card", { entity: "alarm_control_panel.dum", texts: { state: true } }, mk());
    expect(k.shadowRoot!.querySelector(".bstate")!.textContent).toContain("Zajištěno – pryč");
    void (k as unknown as { togglePower(): Promise<void> }).togglePower();
    await k.updateComplete;
    expect(k.shadowRoot!.querySelectorAll("dialog .kp-key").length).toBe(12);
  });
});
