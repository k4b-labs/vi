// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { closePopup, isPopupOpen, openPopup, shareHass, type ViPopupWindow } from "../src/parts/popup";
import { ViPopupCard, normalizeHash } from "../src/cards/vi-popup-card";
import { _check, _resetPopupRouter, checkTriggers, dashboardPath, findPopupDef, listAllPopups, listPopups, registerPopup, showPopupDef } from "../src/parts/popup-router";
import type { HomeAssistant } from "../src/core/types";
import { ViPopupPicker } from "../src/editor/vi-popup-picker";

customElements.get("vi-popup-picker") ?? customElements.define("vi-popup-picker", ViPopupPicker);

customElements.get("vi-popup-card") ?? customElements.define("vi-popup-card", ViPopupCard);
customElements.get("x-test-card") ??
  customElements.define(
    "x-test-card",
    class extends HTMLElement {
      hass?: unknown;
      setConfig() {}
    },
  );

const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
afterEach(() => {
  document.body.innerHTML = "";
  history.replaceState(null, "", location.pathname);
});

describe("okno popupu", () => {
  it("otevře okno s kartami, stejné id jen jednou, předává hass, zavře se", async () => {
    const w = openPopup({ id: "t1", title: "Kuchyň", cards: [{ type: "custom:x-test-card" }, { type: "custom:x-test-card" }] });
    expect(openPopup({ id: "t1", cards: [] })).toBe(w);
    await wait(10);
    await (w as ViPopupWindow).updateComplete;
    const cards = w.shadowRoot!.querySelectorAll("x-test-card");
    expect(cards.length).toBe(2);
    const hass = { states: {} } as unknown as HomeAssistant;
    shareHass(hass);
    await (w as ViPopupWindow).updateComplete;
    expect((cards[0] as unknown as { hass: unknown }).hass).toBe(hass);
    expect(isPopupOpen("t1")).toBe(true);
    closePopup("t1");
    await wait(250);
    expect(isPopupOpen("t1")).toBe(false);
    expect(document.querySelector("vi-popup-window")).toBeNull();
  });
});

describe("karta Popup", () => {
  it("hash: doplní #, bez mezer, prázdný = #popup", () => {
    expect(normalizeHash("kuchyn")).toBe("#kuchyn");
    expect(normalizeHash("##obyvaci pokoj")).toBe("#obyvaci-pokoj");
    expect(normalizeHash("")).toBe("#popup");
  });

  it("na dashboardu skrytá; otevře se s hashem a zavře, když hash zmizí", async () => {
    _resetPopupRouter();
    const c = document.createElement("vi-popup-card") as ViPopupCard;
    c.setConfig({ type: "custom:vi-popup-card", hash: "kuchyn", cards: [{ type: "custom:x-test-card" }] });
    document.body.appendChild(c);
    await c.updateComplete;
    expect(c.hasAttribute("data-hidden")).toBe(true);
    await _check();
    expect(isPopupOpen("hash:#kuchyn")).toBe(false);
    history.pushState(null, "", "#kuchyn");
    await _check();
    expect(isPopupOpen("hash:#kuchyn")).toBe(true);
    history.replaceState(null, "", location.pathname);
    await _check();
    await wait(250);
    expect(isPopupOpen("hash:#kuchyn")).toBe(false);
  });

  it("popup z jiné stránky dashboardu: najde se v konfiguraci dashboardu", async () => {
    _resetPopupRouter();
    const config = { views: [{ path: "obyvak", cards: [] }, { path: "kuchyn", sections: [{ cards: [{ type: "custom:vi-popup-card", hash: "#kuchyn", name: "Kuchyň", cards: [] }] }] }] };
    const callWS = vi.fn(async () => config);
    shareHass({ states: {}, callWS } as unknown as HomeAssistant);
    history.pushState(null, "", "/dashboard-zk/obyvak#kuchyn");
    await _check();
    expect(callWS).toHaveBeenCalledWith({ type: "lovelace/config", url_path: "dashboard-zk" });
    expect(isPopupOpen("hash:#kuchyn")).toBe(true);
    closePopup("hash:#kuchyn");
    await wait(250);
  });

  it("hledání v konfiguraci a adresa dashboardu", () => {
    expect(findPopupDef({ a: [{ type: "vertical-stack", cards: [{ type: "custom:vi-popup-card", hash: "x" }] }] }, "#x")?.hash).toBe("x");
    expect(findPopupDef({ a: [] }, "#x")).toBeUndefined();
    expect(dashboardPath("/dashboard-zk/0")).toBe("dashboard-zk");
    expect(dashboardPath("/lovelace/0")).toBeNull();
  });

  it("v režimu úprav náhled: záhlaví a karty uvnitř, hash ho neotevře", async () => {
    _resetPopupRouter();
    const c = document.createElement("vi-popup-card") as ViPopupCard;
    c.preview = true;
    c.setConfig({ type: "custom:vi-popup-card", hash: "#a", name: "Obývák", cards: [{ type: "custom:x-test-card" }] });
    document.body.appendChild(c);
    await c.updateComplete;
    await wait(10);
    await c.updateComplete;
    expect(c.shadowRoot!.querySelector(".frame")!.textContent).toContain("Obývák");
    expect(c.shadowRoot!.querySelectorAll("x-test-card").length).toBe(1);
  });

  it("seznam popupů pro výběr: celý dashboard, bez opakování, seřazený", async () => {
    _resetPopupRouter();
    const config = { views: [{ cards: [{ type: "custom:vi-popup-card", hash: "obyvak", name: "Obývák" }] }, { sections: [{ cards: [{ type: "custom:vi-popup-card", hash: "#kuchyn" }, { type: "custom:vi-popup-card", hash: "#obyvak" }] }] }] };
    const hass = { states: {}, callWS: vi.fn(async () => config) } as unknown as HomeAssistant;
    const list = await listPopups(hass);
    expect(list.map((p) => p.hash)).toEqual(["#kuchyn", "#obyvak"]);
    expect(list[1].name).toBe("Obývák");
  });

  it("popupy z jiných panelů: ve výběru s názvem panelu, stejná adresa jen z tohoto, admin panel ne (O258)", async () => {
    _resetPopupRouter();
    const card = (hash: string) => ({ views: [{ cards: [{ type: "custom:vi-popup-card", hash, name: hash }] }] });
    const callWS = vi.fn(async (m: { type: string; url_path?: string | null }) => {
      if (m.type === "lovelace/dashboards/list") return [{ url_path: "tc", title: "TČ" }, { url_path: "same", title: "Same" }, { url_path: "adm", title: "Adm", require_admin: true }, { url_path: "bad", title: "Bad" }];
      if (m.url_path === "tc") return card("#komfort");
      if (m.url_path === "same") return card("#a");
      if (m.url_path === "adm") return card("#tajne");
      if (m.url_path === "bad") throw new Error("x");
      return card("#a");
    });
    const list = await listAllPopups({ states: {}, user: { is_admin: false }, callWS } as unknown as HomeAssistant);
    expect(list.map((p) => [p.hash, p.board])).toEqual([["#a", undefined], ["#komfort", "TČ"]]);
  });

  it("výběr adresy: klepnutí do pole nabídne popupy, výběr i ruční zápis pošle #nazev", async () => {
    _resetPopupRouter();
    const hass = { states: {}, callWS: vi.fn(async () => ({ views: [{ cards: [{ type: "custom:vi-popup-card", hash: "#kuchyn", name: "Kuchyň" }] }] })) } as unknown as HomeAssistant;
    const pk = document.createElement("vi-popup-picker") as ViPopupPicker;
    pk.hass = hass;
    document.body.appendChild(pk);
    await pk.updateComplete;
    const got: string[] = [];
    pk.addEventListener("value-changed", (e) => got.push((e as CustomEvent).detail.value));
    const input = pk.shadowRoot!.querySelector("input")!;
    input.dispatchEvent(new Event("focus"));
    await wait(10);
    await pk.updateComplete;
    const li = pk.shadowRoot!.querySelector("li")!;
    expect(li.textContent).toContain("Kuchyň");
    li.click();
    input.dispatchEvent(new Event("focus"));
    input.value = "obyvak";
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new Event("blur"));
    expect(got).toEqual(["#kuchyn", "#obyvak"]);
  });

  it("otevření podle stavu: jen při přechodu do stavu, zavření po jeho skončení", async () => {
    _resetPopupRouter();
    history.replaceState(null, "", "/dashboard-zk/0");
    registerPopup({ hash: "#zvonek", trigger_entity: "binary_sensor.zvonek", trigger_close: true, cards: [] });
    const h = (s: string) => ({ states: { "binary_sensor.zvonek": { entity_id: "binary_sensor.zvonek", state: s, attributes: {} } } }) as unknown as HomeAssistant;
    await checkTriggers(h("on"));
    expect(isPopupOpen("hash:#zvonek")).toBe(false);
    await checkTriggers(h("off"));
    await checkTriggers(h("on"));
    await _check();
    expect(isPopupOpen("hash:#zvonek")).toBe(true);
    await checkTriggers(h("off"));
    await wait(250);
    expect(isPopupOpen("hash:#zvonek")).toBe(false);
  });

  it("akce při otevření a zavření po ťuknutí do karet", async () => {
    _resetPopupRouter();
    const callService = vi.fn(async () => undefined);
    shareHass({ states: {}, callService } as unknown as HomeAssistant);
    showPopupDef({ hash: "#scena", close_on_action: true, open_action: { action: "perform-action", perform_action: "light.turn_on", data: { entity_id: "light.a" } }, cards: [] });
    await wait(10);
    const w = document.querySelector("vi-popup-window") as ViPopupWindow;
    await w.updateComplete;
    expect(callService).toHaveBeenCalledWith("light", "turn_on", { entity_id: "light.a" });
    w.shadowRoot!.querySelector(".body")!.dispatchEvent(new Event("pointerup"));
    await wait(700);
    expect(isPopupOpen("hash:#scena")).toBe(false);
  });
});

