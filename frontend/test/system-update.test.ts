// @vitest-environment happy-dom
// Koment O397: entita aktualizace (update.*) v předvolbách – co čeká, dotaz, instalace, jinak podrobnosti.
import { afterEach, describe, expect, it, vi } from "vitest";
import "../src/index";
import { canInstall, connectionLost, updateText, updateTone } from "../src/core/system-update";
import { ACTION_DOMAINS, resolveItem } from "../src/core/entity-actions";
import type { HassEntity } from "../src/core/types";

const U = "update.omv";
const OMV = { friendly_name: "OMV", supported_features: 17, installed_version: "7.7", latest_version: "7.7 (+3 packages)", in_progress: false, update_percentage: null };
const st = (state: string, attributes: object = OMV) => ({ entity_id: U, state, attributes }) as unknown as HassEntity;
const t = (k: string) => k;
const mk = (s: HassEntity) => ({
  states: { [U]: s, "sensor.a": { entity_id: "sensor.a", state: "1", attributes: {} }, "binary_sensor.srv": { entity_id: "binary_sensor.srv", state: "on", attributes: {} } },
  entities: {}, devices: {}, areas: {}, language: "cs", user: { is_admin: true, id: "u" }, services: {}, localize: () => "", callWS: async () => ({}), callApi: async () => [], callService: vi.fn(async () => {}),
  connection: { subscribeMessage: async () => () => {}, addEventListener() {}, removeEventListener() {} },
});

describe("stav", () => {
  it("počet balíčků, verze, průběh, aktuální, restart, neznámo", () => {
    expect([st("on"), st("on", { latest_version: "2.1" }), st("on", {}), st("on", { in_progress: true, update_percentage: 40 }), st("on", { in_progress: true }), st("off"), st("off", { reboot_required: true }), st("unavailable"), undefined].map((s) => updateText(s, t))).toEqual(["3", "2.1", "update.available", "40 %", "update.busy", "update.ok", "update.reboot", "–", "–"]);
  });
  it("instalovat jde jen to, co čeká, neběží a integrace to umí", () => {
    expect([st("on"), st("off"), st("on", { ...OMV, in_progress: true }), st("on", { supported_features: 0 }), undefined].map(canInstall)).toEqual([true, false, false, false, false]);
    expect([connectionLost(3), connectionLost({ code: 3 }), connectionLost(new Error("x"))]).toEqual([true, true, false]);
  });
  it("čekající balíčky a restart barvou upozornění, ostatní plným textem", () => {
    expect([st("on"), st("off", { reboot_required: true }), st("off"), st("on", { in_progress: true }), st("unavailable"), undefined].map(updateTone)).toEqual(["warn", "warn", "strong", "strong", "strong", "strong"]);
  });
  it("editor entitu nabídne; ikona je sama od sebe a jde vypnout", () => {
    expect(ACTION_DOMAINS).toContain("update");
    expect(resolveItem({ entity: U }, undefined).leadIcon).toBe("mdi:package-up");
    expect(resolveItem({ entity: U, show_icon: false }, undefined).leadIcon).toBeUndefined();
  });
});

// Předvolby karty Režim i blok předvoleb u karet Graf a Entity (karty Server a Home Assistant).
describe.each([
  ["vi-mode-card", { entity: "binary_sensor.srv", presets_layout: "inline", presets: [{ entity: U, name: "Aktualizace" }] }],
  ["vi-graph-card", { chart: "ring", entities: ["sensor.a"], blocks: [{ id: "b1", kind: "presets", items: [{ entity: U, name: "Aktualizace" }] }] }],
  ["vi-entities-card", { rows: ["sensor.a"], blocks: [{ id: "b1", kind: "presets", items: [{ entity: U, name: "Aktualizace" }] }] }],
])("%s", (type, cfg) => {
  type El = HTMLElement & { setConfig(c: unknown): void; hass: unknown };
  const wait = () => new Promise((r) => setTimeout(r, 40));
  const mount = async (h: ReturnType<typeof mk>) => {
    const el = document.createElement(type) as El;
    el.setConfig({ type: `custom:${type}`, ...cfg });
    el.hass = h;
    document.body.appendChild(el);
    await wait();
    const info = vi.fn();
    el.addEventListener("hass-more-info", info);
    return { r: el.shadowRoot!, info, tap: async () => (el.shadowRoot!.querySelector<HTMLElement>('[part="preset"]')!.click(), await wait()) };
  };
  afterEach(() => (document.body.innerHTML = ""));
  it("ukáže počet, zeptá se a po potvrzení nainstaluje", async () => {
    const h = mk(st("on"));
    const { r, tap, info } = await mount(h);
    expect(r.querySelector('[part="preset"]')!.textContent!.replace(/\s+/g, "")).toBe("Aktualizace3");
    await tap();
    expect(r.querySelector('[part="confirm-text"]')!.textContent).toContain("Nainstalovat: Aktualizace?");
    expect(h.callService).not.toHaveBeenCalled();
    r.querySelector<HTMLElement>('[part="confirm-ok"]')!.click();
    await wait();
    expect(h.callService).toHaveBeenCalledWith("update", "install", { entity_id: U });
    expect(info).not.toHaveBeenCalled();
  });
  it("aktuální systém jen otevře podrobnosti", async () => {
    const h = mk(st("off"));
    const { r, tap, info } = await mount(h);
    expect(r.querySelector('[part="preset-value"]')!.textContent).toBe("Aktuální");
    await tap();
    expect(info).toHaveBeenCalledTimes(1);
    expect(h.callService).not.toHaveBeenCalled();
  });
});
