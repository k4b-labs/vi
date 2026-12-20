// @vitest-environment happy-dom
// Karta Audio (24. 11. 2026): hlasitost na ovladači s nejvyšší hodnotou, ztlumení, − / +,
// zdroje jako předvolby, zvukové režimy, zóny, přehrávání a podoby Přehrávač a minimalistická.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViMediaCard, fmtTime, hasFeature, mediaPosition } from "../src/cards/vi-media-card";
import type { HomeAssistant, HassEntity } from "../src/core/types";

customElements.get("vi-media-card") ?? customElements.define("vi-media-card", ViMediaCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const ALL = 1 | 2 | 4 | 8 | 16 | 32 | 128 | 256 | 1024 | 2048 | 16384 | 65536;
const mk = (call = vi.fn(async () => undefined), extra: Record<string, unknown> = {}) =>
  ({
    language: "cs",
    states: {
      "media_player.r": { entity_id: "media_player.r", state: "playing", attributes: { friendly_name: "Receiver", supported_features: ALL, volume_level: 0.5, is_volume_muted: false, source: "TV", source_list: ["TV", "Spotify", "SAT/CBL"], sound_mode: "MOVIE", sound_mode_list: ["STEREO", "MOVIE"], media_title: "Píseň", media_artist: "Kapela", media_duration: 200, media_position: 50, ...extra } },
      "media_player.z": { entity_id: "media_player.z", state: "on", attributes: { friendly_name: "Zóna 2", supported_features: ALL, volume_level: 0.3 } },
      "media_player.k": { entity_id: "media_player.k", state: "on", attributes: { friendly_name: "Krok", supported_features: 8 | 1024 } },
    },
    callService: call,
  }) as unknown as HomeAssistant;

async function mount(cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement("vi-media-card") as ViMediaCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-media-card", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("Karta Audio", () => {
  it("stav se zdrojem a režimem, hlasitost, zdroje jako předvolby, zvukové režimy", async () => {
    const el = await mount({ entity: "media_player.r", sources: { names: { "SAT/CBL": "Satelit" } } }, mk());
    const r = el.shadowRoot!;
    const state = r.querySelector("[part=state]")!.textContent!;
    expect(state).toContain("TV");
    expect(state).toContain("Movie");
    expect(r.querySelector(".dial .n")!.textContent).toBe("50");
    const presets = [...r.querySelectorAll(".preset")].map((p) => p.textContent!.trim());
    expect(presets).toEqual(["TV", "Spotify", "Satelit"]);
    expect(r.querySelector(".preset.active")!.textContent).toContain("TV");
    expect(r.querySelectorAll(".mode").length).toBe(2);
    expect(r.querySelector(".now")).not.toBeNull();
  });

  it("nejvyšší hlasitost omezí ovladač i +, ztlumení a zdroj volají služby", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "media_player.r", volume: { max: 51, step: 5 } }, mk(call));
    const r = el.shadowRoot!;
    expect(r.querySelector(".dial .cap")!.textContent).toContain("max 51");
    const btns = [...r.querySelectorAll(".stepper .stp")] as HTMLButtonElement[];
    btns[btns.length - 1].click();
    expect(call).toHaveBeenCalledWith("media_player", "volume_set", { entity_id: "media_player.r", volume_level: 0.51 });
    (r.querySelector(".stp.mute") as HTMLButtonElement).click();
    expect(call).toHaveBeenCalledWith("media_player", "volume_mute", { entity_id: "media_player.r", is_volume_muted: true });
    (r.querySelectorAll(".preset")[1] as HTMLButtonElement).click();
    expect(call).toHaveBeenCalledWith("media_player", "select_source", { entity_id: "media_player.r", source: "Spotify" });
  });

  it("přehrávač bez nastavení hlasitosti: jen − / + o krok zařízení", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "media_player.k" }, mk(call));
    const r = el.shadowRoot!;
    expect(r.querySelector(".dial")).toBeNull();
    const plus = [...r.querySelectorAll(".vsteps .stp")].pop() as HTMLButtonElement;
    plus.click();
    expect(call).toHaveBeenCalledWith("media_player", "volume_up", { entity_id: "media_player.k" });
  });

  it("zóny: přepínač a „Obě“ nastaví hlasitost všem", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "media_player.r", zones: [{ entity: "media_player.z" }] }, mk(call));
    const r = el.shadowRoot!;
    const seg = [...r.querySelectorAll(".zones .lt-seg button")] as HTMLButtonElement[];
    expect(seg.map((b) => b.textContent!.trim())).toEqual(["Hlavní", "Zóna 2", "Obě"]);
    seg[2].click();
    await el.updateComplete;
    (r.querySelector(".stp.mute") as HTMLButtonElement).click();
    expect(call).toHaveBeenCalledWith("media_player", "volume_mute", { entity_id: "media_player.z", is_volume_muted: true });
  });

  it("Přehrávač a minimalistická podoba", async () => {
    let el = await mount({ entity: "media_player.r", layout: "player", player: { cover: "top" } }, mk());
    let r = el.shadowRoot!;
    expect(r.querySelector(".card.player.cover-top")).not.toBeNull();
    expect(r.querySelector(".meta b")!.textContent).toBe("Píseň");
    expect(r.querySelector(".seek input")).not.toBeNull();
    expect(r.querySelector(".vrow input")).not.toBeNull();
    document.body.innerHTML = "";
    el = await mount({ entity: "media_player.r", layout: "minimal" }, mk());
    r = el.shadowRoot!;
    expect(r.querySelector(".mv")!.textContent).toBe("50 %");
  });

  it("pomocné funkce: čas, poloha skladby, funkce přehrávače", () => {
    expect(fmtTime(92)).toBe("1:32");
    expect(fmtTime(3725)).toBe("1:02:05");
    const st = { state: "playing", attributes: { media_duration: 200, media_position: 50, media_position_updated_at: new Date(Date.now() - 10000).toISOString() } } as unknown as HassEntity;
    expect(Math.round(mediaPosition(st)!.pos)).toBe(60);
    expect(hasFeature({ attributes: { supported_features: 4 | 8 } } as unknown as HassEntity, 8)).toBe(true);
    expect(hasFeature({ attributes: { supported_features: 4 } } as unknown as HassEntity, 8)).toBe(false);
  });
});

import { bandColor, parseBands } from "../src/tokens/control-looks";
describe("Stupnice a pásma barev", () => {
  it("pásma: rozbor, řazení a barva podle hodnoty", () => {
    const b = parseBands("70:#ff0,50:#0f0,100:rgba(255, 0, 0, 0.5)");
    expect(b).toEqual([[0.5, "#0f0"], [0.7, "#ff0"], [1, "rgba(255, 0, 0, 0.5)"]]);
    expect(bandColor(b, 0.3)).toBe("#0f0");
    expect(bandColor(b, 0.6)).toBe("#ff0");
    expect(bandColor(b, 0.95)).toBe("rgba(255, 0, 0, 0.5)");
  });
  it("Hi-Fi: 51 dílků, 11 velkých s čísly 0–100 a bez oblouku; knoflík Hliník", async () => {
    const el = await mount({ entity: "media_player.r", style: { "disc-style": "alu", "dial-scale": "hifi" } }, mk());
    const r = el.shadowRoot!;
    expect(r.querySelectorAll(".dial .hf").length).toBe(51);
    expect([...r.querySelectorAll(".dial .hn")].map((n) => n.textContent)).toEqual(["0", "10", "20", "30", "40", "50", "60", "70", "80", "90", "100"]);
    expect(r.querySelector(".dial .track")).toBeNull();
    expect(r.querySelector(".dial .kn-alu")).not.toBeNull();
  });
});

describe("Audio: ekvalizér, obrázek, Přehrávač s ovladačem, časovač", () => {
  const eqHass = (call = vi.fn(async () => undefined)) => {
    const h = mk(call) as unknown as { states: Record<string, unknown> };
    h.states["number.b"] = { entity_id: "number.b", state: "3", attributes: { min: -10, max: 10, step: 1, friendly_name: "Basy" } };
    h.states["select.p"] = { entity_id: "select.p", state: "Film", attributes: { options: ["Plochý", "Film"] } };
    return h as unknown as HomeAssistant;
  };
  it("ekvalizér: přerušené tažení vrátí pásmo, zvednutí prstu hodnotu odešle a číslo sedí i po změně odjinud", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "media_player.r", eq: { display: "card", bands: [{ entity: "number.b" }] } }, eqHass(call));
    const sent = () => (call.mock.calls as unknown as [string, string, { value: number }][]).map((c) => c[2].value);
    const vt = el.shadowRoot!.querySelector(".eqband .vt") as HTMLElement;
    const label = () => el.shadowRoot!.querySelector(".eqband b")!.textContent;
    vt.getBoundingClientRect = () => ({ left: 0, top: 0, width: 20, height: 200, right: 20, bottom: 200, x: 0, y: 0 }) as DOMRect;
    vt.setPointerCapture = () => undefined;
    const ev = (type: string, clientY: number) => vt.dispatchEvent(new PointerEvent(type, { clientY, pointerId: 1 }));
    ev("pointerdown", 100);
    ev("pointercancel", 0);
    expect(sent()).toEqual([]);
    expect(label()).toBe("+3");
    ev("pointerdown", 100);
    ev("pointermove", 0);
    expect(sent().length).toBe(1);
    expect(label()).not.toBe("+3");
    ev("pointercancel", 0);
    expect(sent().at(-1)).toBe(3);
    expect(label()).toBe("+3");
    ev("pointerdown", 100);
    ev("pointerup", 100);
    expect(sent().length).toBe(3);
    expect(sent().at(-1)).not.toBe(3);
    const h = { ...el.hass!, states: { ...el.hass!.states } }; // změní se jen pásmo
    h.states["number.b"] = { ...h.states["number.b"], state: "5" };
    el.hass = h;
    await el.updateComplete;
    expect(label()).toBe("+5");
  });

  it("ekvalizér na kartě: předvolby, pásmo, uložení vlastní předvolby", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "media_player.r", eq: { display: "card", preset_entity: "select.p", bands: [{ entity: "number.b" }] } }, eqHass(call));
    const r = el.shadowRoot!;
    expect([...r.querySelectorAll(".eqpre .preset")].map((b) => b.textContent!.trim())).toEqual(["Plochý", "Film"]);
    expect(r.querySelector(".eqpre .preset.active")!.textContent).toContain("Film");
    expect(r.querySelector(".eqband b")!.textContent).toBe("+3");
    (r.querySelector(".eqpre .preset") as HTMLButtonElement).click();
    expect(call).toHaveBeenCalledWith("select", "select_option", { entity_id: "select.p", option: "Plochý" });
    (r.querySelector("button.eqc.add") as HTMLButtonElement).click();
    await el.updateComplete;
    const form = r.querySelector(".eqname") as HTMLFormElement;
    (form.querySelector("input") as HTMLInputElement).value = "Můj";
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    await new Promise((res) => setTimeout(res, 0));
    await el.updateComplete;
    expect([...r.querySelectorAll(".eqpre .preset")].map((b) => b.textContent!.trim())).toContain("Můj");
  });
  it("obrázek zařízení místo ovladače, tlačítko EQ, časovač", async () => {
    let el = await mount({ entity: "media_player.r", device_image: "/local/r.png" }, mk());
    let r = el.shadowRoot!;
    expect(r.querySelector(".devimg")!.getAttribute("src")).toBe("/local/r.png");
    expect(r.querySelector(".dial")).toBeNull();
    expect(r.querySelector(".dev .big")!.textContent).toContain("50");
    document.body.innerHTML = "";
    el = await mount({ entity: "media_player.r", sleep: true, eq: { preset_entity: "select.p" } }, eqHass());
    r = el.shadowRoot!;
    expect(r.querySelector(".stp.eqb")).not.toBeNull();
    expect(r.querySelector(".stp.sleepb")).not.toBeNull();
  });
  it("Přehrávač s kruhovým ovladačem: záhlaví, ovladač, obal, průběh", async () => {
    const el = await mount({ entity: "media_player.r", layout: "player", player: { volume: "dial" } }, mk());
    const r = el.shadowRoot!;
    expect(r.querySelector(".pdcard .pdgrid .dial")).not.toBeNull();
    expect(r.querySelector(".pdcard .pdgrid .art")).not.toBeNull();
    expect(r.querySelector(".pdbottom .seek")).not.toBeNull();
  });
});

describe("Karta Média – ovladač TV", () => {
  const lg = (call = vi.fn(async () => undefined)) => {
    const h = mk(call) as unknown as { states: Record<string, unknown>; entities: Record<string, unknown> };
    h.states["media_player.lg"] = { entity_id: "media_player.lg", state: "on", attributes: { friendly_name: "LG", supported_features: ALL, device_class: "tv" } };
    h.entities = { "media_player.lg": { platform: "webostv" } };
    return h as unknown as HomeAssistant;
  };

  it("LG webOS bez remote: šipky jen po zapnutí ovládání, příkaz přes webostv.button", async () => {
    const off = await mount({ entity: "media_player.lg", tv: { image_entity: "camera.x" } }, lg());
    expect(off.shadowRoot!.querySelector(".dpad, .tvpad")).toBeNull();
    const call = vi.fn(async () => undefined);
    const on = await mount({ entity: "media_player.lg", tv: { control: "arrows" } }, lg(call));
    const ok = on.shadowRoot!.querySelector<HTMLButtonElement>(".dpad .tb.main")!;
    ok.click();
    expect(call).toHaveBeenCalledWith("webostv", "button", { entity_id: "media_player.lg", button: "ENTER" });
  });

  it("šipky s výchozími tlačítky Zpět a Domů zůstávají v rozích, vlastní tlačítka jsou v řadě pod nimi", async () => {
    const def = await mount({ entity: "media_player.r", tv: { remote: "remote.tv", buttons: ["back", "home"] } }, mk());
    expect(def.shadowRoot!.querySelectorAll(".dpad .tb").length).toBe(7);
    expect(def.shadowRoot!.querySelector(".tvbtns")).toBeNull();
    const own = await mount({ entity: "media_player.r", tv: { remote: "remote.tv", buttons: ["back", "home", "menu"] } }, mk());
    expect(own.shadowRoot!.querySelectorAll(".dpad .tb").length).toBe(5);
    expect(own.shadowRoot!.querySelectorAll(".tvbtns .tb").length).toBe(3);
  });
});
