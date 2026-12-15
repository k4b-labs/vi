// @vitest-environment happy-dom
// Karta Upozornění („Vi final“ fáze 2.5): odběr oznámení, opravy, aktualizace, vlastní upozornění, zavření, chyby.
import { describe, expect, it } from "vitest";
import { ViNotifyCard, alertActive, repairTitle, updateItems } from "../src/cards/vi-notify-card";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-notify-card")) customElements.define("vi-notify-card", ViNotifyCard);

const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {
  "update.a": { entity_id: "update.a", state: "on", attributes: { title: "Vi", installed_version: "0.9", latest_version: "1.0" } },
  "update.b": { entity_id: "update.b", state: "off", attributes: {} },
  "binary_sensor.okno": { entity_id: "binary_sensor.okno", state: "on", attributes: { friendly_name: "Okno" } },
  "sensor.co2": { entity_id: "sensor.co2", state: "900", attributes: {} },
};
const calls: unknown[][] = [];
let push: ((m: unknown) => void) | undefined;
const hass = {
  language: "cs",
  states,
  entities: {},
  devices: {},
  user: { is_admin: true },
  connection: { subscribeMessage: async (cb: (m: unknown) => void) => ((push = cb), cb({ type: "current", notifications: { n1: { notification_id: "n1", title: "Ahoj", message: "Zpráva" } } }), async () => undefined) },
  callWS: async () => ({ issues: [{ domain: "x", issue_id: "y_z", severity: "error" }, { domain: "q", issue_id: "ign", ignored: true }] }),
  callService: async (...a: unknown[]) => void calls.push(a),
} as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>, h: unknown = hass) {
  const card = document.createElement("vi-notify-card") as ViNotifyCard;
  card.setConfig({ type: "custom:vi-notify-card", ...config } as never);
  card.hass = h as HomeAssistant;
  document.body.appendChild(card);
  await card.updateComplete;
  await new Promise((r) => setTimeout(r, 0));
  await card.updateComplete;
  return card;
}

describe("Upozornění", () => {
  it("vlastní upozornění, aktualizace, název opravy", () => {
    expect(alertActive(hass, { entity: "binary_sensor.okno" })).toBe(true);
    expect(alertActive(hass, { entity: "sensor.co2", above: 1200 })).toBe(false);
    expect(alertActive(hass, { entity: "sensor.co2", below: 1000 })).toBe(true);
    expect(alertActive(hass, { entity: "sensor.chybi" })).toBe(false);
    expect(updateItems(hass, (k) => k)).toHaveLength(1);
    expect(repairTitle(undefined, { domain: "x", issue_id: "a_b", translation_placeholders: { title: "T" } })).toBe("T");
    expect(repairTitle(undefined, { domain: "x", issue_id: "a_b" })).toBe("x: a b");
  });
  it("oznámení z odběru, opravy, zavření a nikdy nevyhodí výjimku", async () => {
    const card = await mount({ alerts: [{ entity: "binary_sensor.okno" }] });
    const items = card.items();
    expect(items.map((x) => x.kind)).toEqual(["repair", "alert", "notification", "update"]);
    push?.({ type: "added", notifications: { n2: { notification_id: "n2", title: "Druhé" } } });
    expect(card.items()).toHaveLength(5);
    push?.({ type: "removed", notifications: { n1: { notification_id: "n1" } } });
    expect(card.items().some((x) => x.id === "n1")).toBe(false);
    const user = await mount({}, { ...hass, user: { is_admin: false } });
    expect(user.items().map((x) => x.kind)).toEqual(["notification"]);
    for (const cfg of [{ layout: "compact" }, { layout: "minimal" }, { max_rows: 1 }, { hide_empty: true }, { show: { notifications: false } }]) await mount(cfg);
    await mount({}, { language: "cs", states: {} });
    await mount({}, { ...hass, connection: { subscribeMessage: () => Promise.reject(new Error("x")) }, callWS: () => Promise.reject(new Error("y")) });
  });
});
