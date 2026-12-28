// @vitest-environment happy-dom
// Univerzální karta a sdílený díl šablon: odběr render_template, výsledek v textech, ikona, barva, zvýraznění, úklid odběrů.
import { describe, expect, it } from "vitest";
import { ViTemplateCard, safeColor } from "../src/cards/vi-template-card";
import { OFF_TIMER_NEVER } from "../src/parts/off-timer";
import { TemplateWatch, isTemplate, truthy } from "../src/core/templates";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-template-card")) customElements.define("vi-template-card", ViTemplateCard);

const subs: { template: string; variables: Record<string, unknown>; cb: (m: { result: unknown }) => void; closed: boolean }[] = [];
const connection = {
  subscribeMessage: async (cb: (m: { result: unknown }) => void, msg: { template: string; variables: Record<string, unknown> }) => {
    const s = { template: msg.template, variables: msg.variables, cb, closed: false };
    subs.push(s);
    return async () => void (s.closed = true);
  },
};
const states = { "binary_sensor.vrata": { entity_id: "binary_sensor.vrata", state: "on", attributes: { friendly_name: "Vrata" } } };
const hass = { language: "cs", states, entities: {}, devices: {}, user: { name: "Jana" }, connection, callService: async () => undefined, callWS: async () => ({}) } as unknown as HomeAssistant;
const tick = () => new Promise((r) => setTimeout(r, 0));

async function mount(config: Record<string, unknown>) {
  const card = document.createElement("vi-template-card") as ViTemplateCard;
  card.setConfig({ type: "custom:vi-template-card", ...config } as never);
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  await tick();
  return card;
}
const text = (c: HTMLElement) => c.shadowRoot?.textContent?.replace(/\s+/g, " ") ?? "";

describe("šablony", () => {
  it("pozná šablonu a pravdu", () => {
    expect(isTemplate("{{ x }}")).toBe(true);
    expect(isTemplate("{% if %}")).toBe(true);
    expect(isTemplate("Obývák")).toBe(false);
    expect(truthy("True")).toBe(true);
    expect(truthy(" on ")).toBe(true);
    expect(truthy("False")).toBe(false);
    expect(truthy("0")).toBe(false);
    expect(truthy("")).toBe(false);
  });
  it("obyčejný text bez odběru, šablona se odebírá jednou", async () => {
    const n = subs.length;
    let redraws = 0;
    const w = new TemplateWatch(() => redraws++);
    expect(w.value(hass, "Ahoj")).toBe("Ahoj");
    expect(subs.length).toBe(n);
    expect(w.value(hass, "{{ 1 }}")).toBe("");
    expect(w.value(hass, "{{ 1 }}")).toBe("");
    await tick();
    expect(subs.length).toBe(n + 1);
    subs[n].cb({ result: 1 });
    expect(redraws).toBe(1);
    expect(w.value(hass, "{{ 1 }}")).toBe("1");
    w.keep(new Set());
    await tick();
    expect(subs[n].closed).toBe(true);
  });
  it("bez spojení a s chybou nikdy výjimka", () => {
    const w = new TemplateWatch(() => undefined);
    expect(w.value(undefined, "{{ x }}")).toBe("");
    const bad = { connection: { subscribeMessage: () => { throw new Error("x"); } } } as unknown as HomeAssistant;
    expect(() => w.value(bad, "{{ x }}")).not.toThrow();
  });
  it("bezpečná barva", () => {
    expect(safeColor("orange")).toBe("orange");
    expect(safeColor("#ff8800")).toBe("#ff8800");
    expect(safeColor("rgb(1, 2, 3)")).toBe("rgb(1, 2, 3)");
    expect(safeColor("red;background:url(x)")).toBeUndefined();
    expect(safeColor("")).toBeUndefined();
  });
});

describe("Univerzální karta", () => {
  it("texty ze šablon s proměnnými entity a user", async () => {
    const card = await mount({ entity: "binary_sensor.vrata", primary: "{{ user }} doma", secondary: "Stav {{ states(entity) }}" });
    const p = subs.find((s) => s.template === "{{ user }} doma")!;
    expect(p.variables).toMatchObject({ entity: "binary_sensor.vrata", user: "Jana" });
    p.cb({ result: "Jana doma" });
    subs.find((s) => s.template === "Stav {{ states(entity) }}")!.cb({ result: "Stav on" });
    await card.updateComplete;
    expect(text(card)).toContain("Jana doma");
    expect(text(card)).toContain("Stav on");
  });
  it("zvýraznění podle šablony a úklid po odpojení", async () => {
    const card = await mount({ primary: "Pračka", active: "{{ is_state('x','on') }}" });
    const a = subs.find((s) => s.template === "{{ is_state('x','on') }}" && !s.closed)!;
    a.cb({ result: "True" });
    await card.updateComplete;
    expect(text(card)).toContain("Pračka");
    card.remove();
    await tick();
    expect(a.closed).toBe(true);
  });
  it("prázdná, chybějící a nedostupná entita bez výjimky", async () => {
    for (const cfg of [{}, { entity: "sensor.neni" }, { primary: "{{ chyba" }]) {
      const card = await mount(cfg);
      expect(card.shadowRoot).toBeTruthy();
    }
  });
});

describe("Vypnout za (off_timer)", () => {
  const cfg = { entity: "input_boolean.navsteva", primary: "Návštěva", off_timer: { end: "input_datetime.konec", minutes: "input_number.doba", confirm: false } };
  function offHass(on: boolean, endS: number, user?: Record<string, unknown>) {
    const calls: unknown[][] = [];
    const st = {
      "input_boolean.navsteva": { entity_id: "input_boolean.navsteva", state: on ? "on" : "off", attributes: {} },
      "input_datetime.konec": { entity_id: "input_datetime.konec", state: "x", attributes: { has_date: true, has_time: true, timestamp: endS } },
      "input_number.doba": { entity_id: "input_number.doba", state: "60", attributes: { min: 1, max: 720 } },
    };
    return { calls, hass: { ...hass, ...user, states: st, callService: async (...a: unknown[]) => void calls.push(a) } as unknown as HomeAssistant };
  }
  async function show(h: HomeAssistant, more: Record<string, unknown> = {}) {
    const card = document.createElement("vi-template-card") as ViTemplateCard;
    card.setConfig({ type: "custom:vi-template-card", ...cfg, ...more } as never);
    card.hass = h;
    document.body.appendChild(card);
    await card.updateComplete;
    return card;
  }
  const pick = (c: ViTemplateCard, m: number) => (c as unknown as { pickOff(m: number): Promise<void> }).pickOff(m);

  it("vypnutá entita: Nečinný, i když je konec v budoucnu; zapnutá: odpočet a proužek", async () => {
    const end = Math.floor(Date.now() / 1000) + 1800;
    let c = await show(offHass(false, end).hass);
    expect(c.shadowRoot!.querySelector(".tvg-timer b")!.textContent).toBe("Nečinný");
    expect(c.shadowRoot!.querySelector(".tvg-bar")).toBeNull();
    c = await show(offHass(true, end).hass);
    expect(c.shadowRoot!.querySelector(".tvg-timer.run b")!.textContent).toMatch(/^(30:00|29:\d\d)$/);
    expect(c.shadowRoot!.querySelector(".tvg-bar")).not.toBeNull();
  });
  it("výběr délky: zapíše minuty a konec, pak zapne; běžící jen posune konec od teď", async () => {
    const now = Math.round(Date.now() / 1000);
    let h = offHass(false, 0);
    await pick(await show(h.hass), 45);
    expect(h.calls.map((x) => `${x[0]}.${x[1]}`)).toEqual(["input_number.set_value", "input_datetime.set_datetime", "input_boolean.turn_on"]);
    expect(h.calls[0][2]).toEqual({ entity_id: "input_number.doba", value: 45 });
    expect(Math.abs((h.calls[1][2] as { timestamp: number }).timestamp - now - 2700)).toBeLessThan(3);
    h = offHass(true, now + 60);
    await pick(await show(h.hass), 30);
    expect(h.calls.map((x) => x[1])).toEqual(["set_value", "set_datetime"]);
  });
  it("potvrzení zapnutí u karty platí i pro výběr délky (O362)", async () => {
    const h = offHass(false, 0);
    const c = await show(h.hass, { confirm: { turn_on: true } });
    const p = pick(c, 45);
    await c.updateComplete;
    c.shadowRoot!.querySelector<HTMLElement>("dialog.confirm .cancel")!.click();
    await p;
    expect(h.calls).toEqual([]);
  });
  it("zrušení odpočtu entitu vypne (výchozí)", async () => {
    const h = offHass(true, Math.round(Date.now() / 1000) + 60);
    const c = await show(h.hass);
    await pick(c, 0);
    expect(h.calls).toEqual([["input_boolean", "turn_off", { entity_id: "input_boolean.navsteva" }]]);
  });
  it("cancel: keep nechá entitu zapnutou a posune konec daleko; bez pomocníka s koncem a ve zjednodušené podobě řádek není", async () => {
    const h = offHass(true, Math.round(Date.now() / 1000) + 60);
    await pick(await show(h.hass, { off_timer: { end: "input_datetime.konec", confirm: false, cancel: "keep" } }), 0);
    expect(h.calls).toEqual([["input_datetime", "set_datetime", { entity_id: "input_datetime.konec", timestamp: OFF_TIMER_NEVER }]]);
    const c = await show(offHass(true, OFF_TIMER_NEVER).hass);
    expect(c.shadowRoot!.querySelector(".tvg-timer b")!.textContent).toBe("Nečinný");
    expect(c.shadowRoot!.querySelector(".tvg-bar")).toBeNull();
    expect((await show(h.hass, { off_timer: { end: "input_datetime.neni" } })).shadowRoot!.querySelector(".tvg-timer")).toBeNull();
    expect((await show(h.hass, { layout: "compact" })).shadowRoot!.querySelector(".tvg-timer")).toBeNull();
  });
});
