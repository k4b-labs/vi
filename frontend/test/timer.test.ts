// @vitest-environment happy-dom
// Karta Časovač („Vi final“ fáze 2.2): sdílené akce časovače, délky, odpočet, předvolby podle stavu, podoby a chyby.
import { describe, expect, it } from "vitest";
import { ViTimerCard, timerDurations, timerTotal } from "../src/cards/vi-timer-card";
import { minutesHms, serviceFor, type ResolvedItem } from "../src/core/entity-actions";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-timer-card")) customElements.define("vi-timer-card", ViTimerCard);

const at = (sec: number) => new Date(Date.now() + sec * 1000).toISOString();
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {
  "timer.a": { entity_id: "timer.a", state: "active", attributes: { duration: "0:10:00", finishes_at: at(272) } },
  "timer.p": { entity_id: "timer.p", state: "paused", attributes: { duration: "0:08:00", remaining: "0:03:15" } },
  "timer.i": { entity_id: "timer.i", state: "idle", attributes: { duration: "0:45:00" } },
  "timer.u": { entity_id: "timer.u", state: "unavailable", attributes: {} },
};
const hass = { language: "cs", states, entities: {}, devices: {}, callService: async () => undefined } as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>) {
  const card = document.createElement("vi-timer-card") as ViTimerCard;
  card.setConfig({ type: "custom:vi-timer-card", ...config } as never);
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

describe("Časovač", () => {
  it("sdílené akce: start s délkou, přidat čas, zrušit", () => {
    expect(minutesHms(5)).toBe("0:05:00");
    expect(minutesHms(90)).toBe("1:30:00");
    expect(serviceFor({ entity: "timer.a", action: "start", value: 5 } as ResolvedItem)).toEqual(["timer", "start", { entity_id: "timer.a", duration: "0:05:00" }]);
    expect(serviceFor({ entity: "timer.a", action: "start" } as ResolvedItem)).toEqual(["timer", "start", { entity_id: "timer.a" }]);
    expect(serviceFor({ entity: "timer.a", action: "reset" } as ResolvedItem)).toEqual(["timer", "cancel", { entity_id: "timer.a" }]);
  });
  it("délky a celková doba", () => {
    expect(timerDurations({})).toEqual([5, 10, 15, 30]);
    expect(timerDurations({ durations: [1, -2, 3000, 7] })).toEqual([1, 7]);
    expect(timerTotal(states["timer.a"])).toBe(600);
    expect(timerTotal({ attributes: {} })).toBeUndefined();
  });
  it("odpočet, předvolby podle stavu a nikdy nevyhodí výjimku", async () => {
    const run = await mount({ entity: "timer.a" });
    const rt = run.shadowRoot?.textContent ?? "";
    expect(rt).toMatch(/4:3\d/);
    expect(rt).toContain("Pauza");
    expect(rt).toContain("+1 min");
    const p = await mount({ entity: "timer.p" });
    expect(p.shadowRoot?.textContent).toContain("Pokračovat");
    expect(p.shadowRoot?.textContent).toContain("3:15");
    const idle = await mount({ entity: "timer.i" });
    expect(idle.shadowRoot?.textContent).toContain("15 min");
    for (const cfg of [{}, { entity: "timer.neexistuje" }, { entity: "timer.u" }, { entity: "timer.a", layout: "compact" }, { entity: "timer.a", layout: "minimal" }, { entity: "timer.i", layout: "minimal" }]) await mount(cfg);
    run.remove();
  });
});

describe("Časovač – Hotovo", () => {
  it("po doběhnutí (last_transition finished) ukáže Hotovo", async () => {
    states["timer.f"] = { entity_id: "timer.f", state: "idle", attributes: { duration: "0:00:20", last_transition: "finished" }, last_changed: new Date().toISOString() } as never;
    const card = await mount({ entity: "timer.f" });
    expect(card.shadowRoot?.textContent).toContain("Hotovo");
    states["timer.g"] = { entity_id: "timer.g", state: "idle", attributes: { duration: "0:00:20", last_transition: "cancelled" }, last_changed: new Date().toISOString() } as never;
    const g = await mount({ entity: "timer.g" });
    expect(g.shadowRoot?.textContent).not.toContain("Hotovo");
    card.remove();
  });
});
