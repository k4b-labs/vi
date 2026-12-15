// @vitest-environment happy-dom
// Karta Rolety a pergola (2. 12. 2026): tlačítka podle funkcí, poloha a lamely, předvolby, otočený
// posuvník, stav s polohou, ikona podle druhu, nedostupná a chybějící entita bez výjimky.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViCoverCard, coverFeatures, coverIcon, coverLimits, coverLocked, coverMemberControl, coverMembers } from "../src/cards/vi-cover-card";
import { pickRule, ruleStyle } from "../src/core/anim-rules";
import { sliderValueAt } from "../src/parts/slider";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-cover-card") ?? customElements.define("vi-cover-card", ViCoverCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const mk = (call = vi.fn(async () => undefined)) =>
  ({
    language: "cs",
    states: {
      "cover.r": { entity_id: "cover.r", state: "open", attributes: { friendly_name: "Roleta", device_class: "shutter", current_position: 30, supported_features: 15 } },
      "cover.z": { entity_id: "cover.z", state: "closing", attributes: { friendly_name: "Žaluzie", device_class: "blind", current_position: 60, current_tilt_position: 40, supported_features: 255 } },
      "cover.p": { entity_id: "cover.p", state: "open", attributes: { friendly_name: "Pergola", current_tilt_position: 70, supported_features: 240 } },
      "cover.g": { entity_id: "cover.g", state: "closed", attributes: { friendly_name: "Vrata", device_class: "garage", supported_features: 3 } },
      "cover.n": { entity_id: "cover.n", state: "unavailable", attributes: { friendly_name: "Nedostupná", supported_features: 15 } },
    },
    callService: call,
  }) as unknown as HomeAssistant;

async function mount(cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement("vi-cover-card") as ViCoverCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-cover-card", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("Karta Rolety", () => {
  it("funkce rolety z supported_features a ikona podle druhu", () => {
    expect(coverFeatures({ supported_features: 15 })).toEqual({ position: true, tilt: false, stop: true, open: true, close: true });
    expect(coverFeatures({ supported_features: 240 }).tilt).toBe(true);
    expect(coverFeatures({ supported_features: 240 }).position).toBe(false);
    expect(coverFeatures({ current_position: 3 }).position).toBe(true);
    expect(coverIcon("garage", true)).toBe("mdi:garage-open");
    expect(coverIcon(undefined, false)).toBe("mdi:window-shutter");
  });

  it("roleta s polohou: tři tlačítka, posuvník polohy, předvolby a vybraná Stín", async () => {
    const el = await mount({ entity: "cover.r" }, mk());
    const r = el.shadowRoot!;
    expect(r.querySelectorAll(".mode").length).toBe(3);
    expect(r.querySelector("[part=state]")!.textContent).toContain("30 %");
    expect(r.querySelectorAll(".slider").length).toBe(1);
    expect(r.querySelectorAll(".preset").length).toBe(3);
    expect(r.querySelector(".preset.active")!.textContent).toContain("Stín");
  });

  it("pohyb = vybrané tlačítko, lamely jako druhý posuvník", async () => {
    const el = await mount({ entity: "cover.z" }, mk());
    const r = el.shadowRoot!;
    expect(r.querySelector(".mode.active")!.getAttribute("data-mode")).toBe("close");
    expect(r.querySelectorAll(".slider").length).toBe(2);
  });

  it("tlačítka volají služby; pergola jen s lamelami posílá *_cover_tilt", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "cover.p" }, mk(call));
    (el.shadowRoot!.querySelector('.mode[data-mode="open"]') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(call).toHaveBeenCalledWith("cover", "open_cover_tilt", { entity_id: "cover.p" });
    // Pergola: posuvník lamel a předvolby natočení.
    expect(el.shadowRoot!.querySelectorAll(".slider").length).toBe(1);
    expect(el.shadowRoot!.querySelectorAll(".preset").length).toBe(3);
  });

  it("vrata bez polohy a bez stop: jen Otevřít a Zavřít, žádný posuvník", async () => {
    const el = await mount({ entity: "cover.g" }, mk());
    const r = el.shadowRoot!;
    expect(r.querySelectorAll(".mode").length).toBe(2);
    expect(r.querySelector(".slider")).toBeNull();
    expect(r.querySelector(".preset")).toBeNull();
  });

  it("otočený posuvník: poloha 30 = 70 % zavření, odeslání se přepočte", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "cover.r", invert: true }, mk(call));
    expect(el.shadowRoot!.querySelector(".sl-main")?.textContent ?? el.shadowRoot!.textContent).toContain("70");
    await (el as unknown as { setNumber(id: string, k: string, v: number): Promise<void> }).setNumber("cover.r", "slider", 100);
    expect(call).toHaveBeenCalledWith("cover", "set_cover_position", { entity_id: "cover.r", position: 0 });
  });

  it("zjednodušená a minimalistická podoba, nedostupná a chybějící entita bez výjimky", async () => {
    const c = await mount({ entity: "cover.r", layout: "compact" }, mk());
    expect(c.shadowRoot!.querySelectorAll(".cbar.small .mode").length).toBe(3);
    const m = await mount({ entity: "cover.r", layout: "minimal" }, mk());
    expect(m.shadowRoot!.querySelector("[part=state]")!.textContent).toContain("30 %");
    const n = await mount({ entity: "cover.n" }, mk());
    expect(n.shadowRoot!.querySelector(".card.unavailable")).not.toBeNull();
    const x = await mount({ entity: "cover.chybi" }, mk());
    expect(x.shadowRoot!.textContent).toBeTruthy();
  });

  // Návrh 29
  it("seznam rolet, meze a zamknutí (čisté funkce)", () => {
    expect(coverMembers(["cover.a", "cover.b"], { entity: "cover.g", covers: ["cover.b", { entity: "cover.c", name: "C" }] })).toEqual([{ entity: "cover.a" }, { entity: "cover.b" }, { entity: "cover.c", name: "C" }]);
    expect(coverMembers(undefined, { entity: "cover.r", covers: ["cover.r", ""] })).toEqual([]);
    expect(coverLimits({ min_position: 20, max_position: 80 })).toEqual([20, 80]);
    expect(coverLimits({ min_position: 90, max_position: 10 })).toEqual([10, 90]);
    expect(coverLimits(undefined)).toEqual([0, 100]);
    const h = { states: { "sensor.v": { state: "14" }, "binary_sensor.d": { state: "on" } } } as unknown as HomeAssistant;
    expect(coverLocked(h, { entity: "sensor.v", op: "gt", value: "12" })).toBe(true);
    expect(coverLocked(h, { entity: "sensor.v", op: "gt", value: "20" })).toBe(false);
    expect(coverLocked(h, { entity: "binary_sensor.d" })).toBe(true);
    expect(coverLocked(h, { entity: "sensor.chybi" })).toBe(false);
  });

  it("svislý posuvník dolů: hodnota roste směrem dolů", () => {
    const rect = { left: 0, top: 0, bottom: 100, width: 20, height: 100 } as DOMRect;
    expect(sliderValueAt(rect, 10, 25, { min: 0, max: 100, step: 1 }, true)).toBe(75);
    expect(sliderValueAt(rect, 10, 25, { min: 0, max: 100, step: 1 }, true, true)).toBe(25);
  });

  it("seznam rolet na kartě, hlavní tlačítko ovládá všechny, Otevřít jede na mez", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "cover.r", covers: ["cover.z", "cover.g"], max_position: 80 }, mk(call));
    const r = el.shadowRoot!;
    expect(r.querySelectorAll(".cv-member").length).toBe(3);
    expect(r.querySelector("[part=state]")!.textContent).toContain("1 z 3");
    (r.querySelector('.cbar:not(.small) .mode[data-mode="open"]') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(call).toHaveBeenCalledWith("cover", "set_cover_position", { entity_id: ["cover.r", "cover.z", "cover.g"], position: 80 });
  });

  it("zamčené otevírání: štítek, Otevřít ztlumené a nic nepošle, Zavřít jde", async () => {
    const call = vi.fn(async () => undefined);
    const h = mk(call);
    (h.states as Record<string, unknown>)["sensor.vitr"] = { entity_id: "sensor.vitr", state: "15", attributes: { unit_of_measurement: "m/s" } };
    const el = await mount({ entity: "cover.r", lock: { entity: "sensor.vitr", op: "gt", value: "12", text: "Silný vítr" } }, h);
    const r = el.shadowRoot!;
    expect(r.querySelector(".vchip")!.textContent).toContain("Silný vítr · 15 m/s");
    expect(r.querySelector('.mode[data-mode="open"]')!.classList.contains("locked")).toBe(true);
    (r.querySelector('.mode[data-mode="close"]') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(call).toHaveBeenCalledWith("cover", "close_cover", { entity_id: "cover.r" });
  });

  it("komenty 380, 384, 385, 389: zamknutí zavírání v seznamu, štítek hned po změně, předvolby během jízdy", async () => {
    const call = vi.fn(async () => undefined);
    const h = mk(call);
    const st = h.states as Record<string, unknown>;
    st["binary_sensor.dest"] = { entity_id: "binary_sensor.dest", state: "off", attributes: {} };
    const h2 = { ...h, states: { ...h.states, "binary_sensor.dest": { entity_id: "binary_sensor.dest", state: "on", attributes: {} } } } as unknown as HomeAssistant;
    expect(coverLocked(h2, [{ entity: "binary_sensor.dest", block: "close" }])).toBe(false);
    expect(coverLocked(h2, [{ entity: "binary_sensor.dest", block: "close" }], "close")).toBe(true);
    expect(coverLocked(h2, [{ entity: "binary_sensor.dest", block: "both" }], "open")).toBe(true);
    const el = await mount({ entity: "cover.r", lock: [{ entity: "binary_sensor.dest", block: "close" }] }, h);
    const r = el.shadowRoot!;
    expect(r.querySelector(".vchip")).toBeNull();
    // Jen změna entity zámku (hlavní roleta beze změny): karta se překreslí hned.
    el.hass = h2;
    await el.updateComplete;
    expect(r.querySelector(".vchip")!.textContent).toContain("Zavírání zamčené");
    expect(r.querySelector('.mode[data-mode="close"]')!.classList.contains("locked")).toBe(true);
    (r.querySelector('.mode[data-mode="close"]') as HTMLButtonElement).click();
    (r.querySelector('.mode[data-mode="open"]') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(call).not.toHaveBeenCalledWith("cover", "close_cover", { entity_id: "cover.r" });
    expect(call).toHaveBeenCalledWith("cover", "open_cover", { entity_id: "cover.r" });
    // Klepnutí blikne pozadím vybrané položky.
    expect(r.querySelector('.mode[data-mode="open"]')!.hasAttribute("data-flash")).toBe(true);
    // Roleta jede: žádná předvolba se nerozsvítí, i když poloha projíždí hodnotou předvolby.
    const still = await mount({ entity: "cover.r" }, mk());
    expect(still.shadowRoot!.querySelector(".preset.active")).not.toBeNull();
    const hm = mk();
    (hm.states as Record<string, { state: string }>)["cover.r"].state = "opening";
    const moving = await mount({ entity: "cover.r" }, hm);
    expect(moving.shadowRoot!.querySelector(".preset.active")).toBeNull();
  });

  it("komenty 392, 398, 399, 402: ovládání rolet seznamu, svislé vedle sebe, zvolená předvolba svítí během jízdy, Bez animace", async () => {
    expect(coverMemberControl({ entity: "cover.a" }, undefined)).toBe("arrows");
    expect(coverMemberControl({ entity: "cover.a" }, "slider")).toBe("slider");
    expect(coverMemberControl({ entity: "cover.a", control: "vertical" }, "sliders")).toBe("vertical");
    // Pořadí: členové skupiny mimo covers, pak covers v jejich pořadí.
    expect(coverMembers(["cover.a", "cover.b"], { entity: "cover.g", covers: ["cover.b", "cover.a"] }).map((m) => m.entity)).toEqual(["cover.b", "cover.a"]);
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "cover.r", covers: [{ entity: "cover.z", control: "vertical" }, { entity: "cover.p", control: "vertical" }, { entity: "cover.g", control: "slider" }], covers_tilt: true }, mk(call));
    const r = el.shadowRoot!;
    // Hlavní roleta (šipky), dvě svislé vedle sebe (žaluzie s lamelami = 2 posuvníky; pergola jen lamely = šipky), vrata bez polohy = šipky.
    expect(r.querySelectorAll(".cv-cols .cv-col").length).toBe(1);
    expect(r.querySelectorAll(".cv-col .slider.vertical").length).toBe(2);
    expect(r.querySelectorAll(".cv-member").length).toBe(3);
    // Zvolená předvolba svítí, i když roleta ještě jede jinde.
    const presets = r.querySelectorAll(".preset");
    (presets[2] as HTMLButtonElement).click();
    await el.updateComplete;
    const hm = mk(call);
    (hm.states as Record<string, { state: string }>)["cover.r"].state = "closing";
    el.hass = hm;
    await el.updateComplete;
    expect(r.querySelectorAll(".preset")[2].classList.contains("active")).toBe(true);
    // Bez animace: pravidlo platí, ale nic nerozsvítí (a přebije pravidlo pod sebou).
    const h = { states: { "cover.x": { state: "closed" }, "binary_sensor.d": { state: "on" } } } as unknown as HomeAssistant;
    const rules = [{ entity: "cover.x", op: "eq", value: "closed", animation: "off" }, { entity: "binary_sensor.d", op: "eq", value: "on", animation: "pulse" }];
    expect(ruleStyle(pickRule(rules, h)).cls).toBe("");
  });

  it("bez hlavní entity jen seznam rolet (bez hlavních tlačítek, posuvníku a předvoleb)", async () => {
    const el = await mount({ covers: ["cover.r", "cover.z", "cover.g"] }, mk());
    const r = el.shadowRoot!;
    expect(r.querySelector(".message")).toBeNull();
    expect(r.querySelector("[part=title]")!.textContent).toBe("Rolety");
    expect(r.querySelector("[part=state]")!.textContent).toContain("1 z 3");
    expect(r.querySelectorAll(".cv-member").length).toBe(3);
    expect(r.querySelector(".cbar:not(.small)")).toBeNull();
    expect(r.querySelector(".preset")).toBeNull();
    const empty = await mount({}, mk());
    expect(empty.shadowRoot!.textContent).toContain("entit");
  });

  it("↶ Vrátit vrátí předchozí polohu", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "cover.r", undo: 30 }, mk(call));
    const r = el.shadowRoot!;
    (r.querySelector('.mode[data-mode="close"]') as HTMLButtonElement).click();
    await el.updateComplete;
    await new Promise((x) => setTimeout(x, 0));
    const u = r.querySelector(".sundo") as HTMLButtonElement;
    expect(u.textContent).toContain("30 %");
    u.click();
    await Promise.resolve();
    expect(call).toHaveBeenCalledWith("cover", "set_cover_position", { entity_id: "cover.r", position: 30 });
  });

  it("kreslené ikony šipek a minimalistická s posuvníkem", async () => {
    const el = await mount({ entity: "cover.r", layout: "minimal", minimal: { control: "slider" } }, mk());
    expect(el.shadowRoot!.querySelector(".mslider .slider")).not.toBeNull();
    const n = await mount({ entity: "cover.r" }, mk());
    expect((n.shadowRoot!.querySelector('.mode[data-mode="open"] vi-icon') as unknown as { icon: string }).icon).toBe("vi:cover-open");
  });
});
