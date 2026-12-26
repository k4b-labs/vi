// @vitest-environment happy-dom
// Karta Zámek, brána a garáž (2. 12. 2026): tlačítka zámku, Otevřít jen se západkou, stav a ikona, zaseknuto,
// čidlo dveří, seznam zámků (hlavní tlačítka = vše), kód, vrata jako Rolety, nedostupná a chybějící entita bez výjimky.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViLockCard, gatePresets, lockActive, lockCanOpen, lockIcon, lockMembers } from "../src/cards/vi-lock-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-lock-card") ?? customElements.define("vi-lock-card", ViLockCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const mk = (call = vi.fn(async () => undefined)) =>
  ({
    language: "cs",
    states: {
      "lock.vchod": { entity_id: "lock.vchod", state: "locked", attributes: { friendly_name: "Vchod", supported_features: 1 } },
      "lock.zadni": { entity_id: "lock.zadni", state: "unlocked", attributes: { friendly_name: "Zadní dveře", supported_features: 0 } },
      "lock.sklep": { entity_id: "lock.sklep", state: "jammed", attributes: { friendly_name: "Sklep" } },
      "lock.kod": { entity_id: "lock.kod", state: "locked", attributes: { friendly_name: "Branka", code_format: "^\\d{4}$" } },
      "lock.pryc": { entity_id: "lock.pryc", state: "unavailable", attributes: { friendly_name: "Pryč" } },
      "binary_sensor.dvere": { entity_id: "binary_sensor.dvere", state: "on", attributes: { friendly_name: "Dveře", device_class: "door" } },
      "cover.garaz": { entity_id: "cover.garaz", state: "closed", attributes: { friendly_name: "Garáž", device_class: "garage", supported_features: 11 } },
      "cover.brana": { entity_id: "cover.brana", state: "open", attributes: { friendly_name: "Brána", device_class: "gate", current_position: 20, supported_features: 15 } },
    },
    callService: call,
  }) as unknown as HomeAssistant;

async function mount(cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement("vi-lock-card") as ViLockCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-lock-card", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("Karta Zámek", () => {
  it("pomocné funkce", () => {
    expect(lockCanOpen({ supported_features: 1 })).toBe(true);
    expect(lockCanOpen({})).toBe(false);
    expect(lockActive("locking")).toBe("lock");
    expect(lockActive("jammed")).toBeUndefined();
    expect(lockIcon("jammed")).toBe("mdi:lock-alert");
    expect(lockIcon("locked")).toBe("mdi:lock");
    expect(lockIcon("locking")).toBe("mdi:lock-open-variant");
    expect(lockMembers({ entity: "lock.a", locks: ["lock.a", "lock.b", { entity: "lock.b" }, "", { entity: "lock.c", name: "C" }] })).toEqual([{ entity: "lock.b" }, { entity: "lock.c", name: "C" }]);
    expect(gatePresets("gate")[1].key).toBe("walk");
    expect(gatePresets("garage")[1].key).toBe("vent");
  });

  it("zamčený zámek se západkou: Zamknout / Odemknout / Otevřít, vybrané Zamknout, žádný posuvník", async () => {
    const el = await mount({ entity: "lock.vchod" }, mk());
    const r = el.shadowRoot!;
    expect([...r.querySelectorAll(".mode")].map((m) => m.getAttribute("data-mode"))).toEqual(["unlock", "lock", "open"]);
    // Co platí, je stav, co jde udělat, je příkaz (O321).
    expect([...r.querySelectorAll(".mode")].map((m) => m.textContent!.trim())).toEqual(["Odemknout", "Zamknuto", "Otevřít"]);
    expect(r.querySelector(".mode.active")!.getAttribute("data-mode")).toBe("lock");
    expect(r.querySelector("[part=state]")!.textContent).toContain("Zamknuto");
    expect(r.querySelectorAll(".slider").length).toBe(0);
    expect(r.querySelectorAll(".preset").length).toBe(0);
  });

  it("zámek bez západky nemá Otevřít; zamknutí volá lock.lock", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "lock.zadni" }, mk(call));
    const r = el.shadowRoot!;
    expect(r.querySelectorAll(".mode").length).toBe(2);
    (r.querySelector('.mode[data-mode="lock"]') as HTMLButtonElement).click();
    await new Promise((x) => setTimeout(x, 0));
    expect(call).toHaveBeenCalledWith("lock", "lock", { entity_id: "lock.zadni" });
  });

  it("zaseknuto: štítek poruchy; čidlo dveří: stav a upozornění", async () => {
    const el = await mount({ entity: "lock.sklep" }, mk());
    expect(el.shadowRoot!.querySelector("[part=state]")!.textContent).toContain("Zaseknuto");
    expect(el.shadowRoot!.textContent).toContain("Zámek je zaseknutý");
    const el2 = await mount({ entity: "lock.vchod", door_entity: "binary_sensor.dvere" }, mk());
    expect(el2.shadowRoot!.querySelector("[part=state]")!.textContent).toContain("dveře otevřené");
    expect(el2.shadowRoot!.textContent).toContain("Zamknuto, ale dveře otevřené");
  });

  it("seznam zámků: Zamknuto 2 z 3, hlavní tlačítka ovládají všechny; bez hlavní entity název Zámky", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "lock.vchod", locks: ["lock.zadni", "lock.sklep"], lock_rules: { lock: [{ value: "jammed", animation: "double" }] } }, mk(call));
    const r = el.shadowRoot!;
    expect(r.querySelector("[part=state]")!.textContent).toContain("Zamknuto 1 z 3");
    // Hlavní zámek je první řádek seznamu.
    expect([...r.querySelectorAll(".cv-mtitle")].map((x) => x.textContent)).toEqual(["Vchod", "Zadní dveře", "Sklep"]);
    const main = [...r.querySelectorAll(".mode")].filter((b) => !b.closest(".cv-member"));
    expect(main.map((b) => b.getAttribute("data-mode"))).toEqual(["unlock", "lock"]);
    expect(main[1].textContent).toContain("Zamknout vše");
    // Smíšený stav: nic vybrané. Zamknout vše zamkne jen odemčené (Zadní dveře, Sklep).
    expect(main.some((b) => b.getAttribute("aria-checked") === "true")).toBe(false);
    (main[1] as HTMLElement).click();
    await new Promise((res) => setTimeout(res, 0));
    expect(call.mock.calls.map((c) => (c as unknown[])[2])).toEqual([{ entity_id: "lock.zadni" }, { entity_id: "lock.sklep" }]);
    // Pravidlo v řádku se řídí zámkem toho řádku: zaseknutý Sklep bliká, Vchod ne.
    const rows = [...r.querySelectorAll(".cv-member")];
    expect(rows[2].querySelector('.mode[data-mode="lock"]')!.className).toContain("ranim");
    expect(rows[0].querySelector('.mode[data-mode="lock"]')!.className).not.toContain("ranim");
    const el2 = await mount({ locks: ["lock.vchod", "lock.zadni"] }, mk());
    expect(el2.shadowRoot!.querySelector("[part=title]")!.textContent).toContain("Zámky");
    expect(el2.shadowRoot!.querySelectorAll(".cv-member").length).toBe(2);
  });

  it("kód: okno s polem, zrušení nic nepošle", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "lock.kod" }, mk(call));
    (el.shadowRoot!.querySelector('.mode[data-mode="unlock"]') as HTMLButtonElement).click();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("input.kp-code")).not.toBeNull();
    (el.shadowRoot!.querySelector("dialog .cancel") as HTMLButtonElement).click();
    await new Promise((x) => setTimeout(x, 0));
    expect(call).not.toHaveBeenCalled();
  });

  it("vrata a brána jako Rolety: šipky, brána s předvolbou Pro pěší", async () => {
    const el = await mount({ entity: "cover.garaz" }, mk());
    expect([...el.shadowRoot!.querySelectorAll(".mode")].map((m) => m.getAttribute("data-mode"))).toEqual(["open", "stop", "close"]);
    const el2 = await mount({ entity: "cover.brana" }, mk());
    expect(el2.shadowRoot!.textContent).toContain("Pro pěší");
    expect(el2.shadowRoot!.querySelector(".preset.active")!.textContent).toContain("Pro pěší");
  });

  it("zjednodušená, minimalistická, nedostupná a chybějící bez výjimky", async () => {
    const m = await mount({ entity: "lock.vchod", layout: "minimal" }, mk());
    expect([...m.shadowRoot!.querySelectorAll(".mode")].map((x) => x.getAttribute("data-mode"))).toEqual(["unlock"]);
    const c = await mount({ entity: "lock.zadni", layout: "compact" }, mk());
    expect(c.shadowRoot!.querySelectorAll(".mode").length).toBe(2);
    const n = await mount({ entity: "lock.pryc" }, mk());
    expect(n.shadowRoot!.textContent).toContain("Nedostupné");
    await mount({ entity: "lock.neni" }, mk());
    await mount({}, mk());
  });

  it("nová karta: první zámek a potvrzení odemknutí", () => {
    expect(ViLockCard.getStubConfig(mk())).toEqual({
      entity: "lock.vchod",
      confirm: { turn_on: true },
      lock_rules: { lock: [{ value: "jammed", animation: "double", color: "var(--vi-status-crit, #ff6b6b)" }] },
    });
  });
});
