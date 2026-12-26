// @vitest-environment happy-dom
// Návrh 39 (7. 12. 2026): mřížka kamer, detekce, záznamy, okno po detekci, varianty Kamery; kamery u Zabezpečení,
// kamera a kdo / čím u Zámku, obal alba u Audia.
import { afterEach, describe, expect, it } from "vitest";
import { ViCameraCard, detectPopupIds, detectionIds, liveCardConfig, _checkDetect, _resetDetect, _detectTimerCount, _registerDetect } from "../src/cards/vi-camera-card";
import { ViLockCard, lockBy, lockMethod } from "../src/cards/vi-lock-card";
import { ViAlarmCard } from "../src/cards/vi-alarm-card";
import { cameraItems, gridColumns } from "../src/parts/camera-grid";
import { detectKind, matchCamera, parseDetections } from "../src/parts/camera-events";
import { isPopupOpen, closePopup } from "../src/parts/popup";
import type { HassEntity, HomeAssistant } from "../src/core/types";

customElements.get("vi-camera-card") ?? customElements.define("vi-camera-card", ViCameraCard);
customElements.get("vi-lock-card") ?? customElements.define("vi-lock-card", ViLockCard);
customElements.get("vi-alarm-card") ?? customElements.define("vi-alarm-card", ViAlarmCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const cam = (id: string, name: string): HassEntity => ({ entity_id: id, state: "idle", attributes: { friendly_name: name, entity_picture: `/api/camera_proxy/${id}?token=a`, access_token: "a" } });
const mk = (extra: Record<string, HassEntity> = {}) =>
  ({
    language: "cs",
    states: {
      "camera.vjezd": cam("camera.vjezd", "Vjezd"),
      "camera.zahrada": cam("camera.zahrada", "Zahrada"),
      "camera.garaz": cam("camera.garaz", "Garáž"),
      "binary_sensor.pohyb_zahrada": { entity_id: "binary_sensor.pohyb_zahrada", state: "on", attributes: {} },
      "binary_sensor.vjezd_person": { entity_id: "binary_sensor.vjezd_person", state: "off", attributes: { friendly_name: "Vjezd osoba" } },
      "lock.vchod": { entity_id: "lock.vchod", state: "locked", attributes: { friendly_name: "Vchod", changed_by: "Eva", method: "fingerprint" } },
      "alarm_control_panel.dum": { entity_id: "alarm_control_panel.dum", state: "disarmed", attributes: { friendly_name: "Dům", supported_features: 3 } },
      ...extra,
    },
    callService: async () => undefined,
  }) as unknown as HomeAssistant;

async function mount<T extends HTMLElement & { hass?: HomeAssistant; setConfig(c: unknown): void; updateComplete: Promise<boolean> }>(tag: string, cfg: Record<string, unknown>, hass = mk()) {
  const el = document.createElement(tag) as T;
  el.hass = hass;
  el.setConfig({ type: `custom:${tag}`, ...cfg });
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("Návrh 39 – Kamera", () => {
  it("bod 1: kamery z konfigurace a sloupce mřížky", () => {
    expect(cameraItems(["camera.a", { entity: "camera.b", name: "B" }, "light.x", ""])).toEqual([{ entity: "camera.a" }, { entity: "camera.b", name: "B" }]);
    expect(gridColumns("auto", 1)).toBe(1);
    expect(gridColumns("auto", 4)).toBe(2);
    expect(gridColumns("auto", 6)).toBe(3);
    expect(gridColumns("column", 5)).toBe(1);
    expect(gridColumns(4, 2)).toBe(4);
  });

  it("bod 1: mřížka bez hlavní kamery – název Kamery, stav počet a pohyb, ťuknutí zvětší", async () => {
    const el = await mount<ViCameraCard>("vi-camera-card", { cameras: ["camera.vjezd", { entity: "camera.zahrada", motion_entity: "binary_sensor.pohyb_zahrada" }, "camera.garaz"] });
    const r = el.shadowRoot!;
    expect(r.querySelectorAll(".ccell").length).toBe(3);
    expect(r.textContent).toContain("Kamery");
    expect(r.textContent).toContain("3 kamery");
    expect(r.textContent).toContain("pohyb: Zahrada");
    expect(r.querySelector(".ccell.motion")).not.toBeNull();
    const views = [...r.querySelectorAll("vi-camera-view")];
    (r.querySelectorAll(".ccell")[1] as HTMLElement).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await el.updateComplete;
    // Koment O181: zvětší se táž buňka a ostatní zůstanou, obraz se nenačítá znovu.
    expect(r.querySelector(".ccell.zoom .cname")?.textContent).toBe("Zahrada");
    expect([...r.querySelectorAll("vi-camera-view")]).toEqual(views);
    expect(r.querySelectorAll(".ccell").length).toBe(3);
    (r.querySelector(".zclose") as HTMLElement).click();
    await el.updateComplete;
    expect(r.querySelector(".ccell.zoom")).toBeNull();
    expect([...r.querySelectorAll("vi-camera-view")]).toEqual(views);
  });

  it("bod 2: detekce z historie (začátky zapnutí, nejnovější první) a druh", () => {
    const raw = { "binary_sensor.vjezd_person": [{ s: "off", lu: 100 }, { s: "on", lu: 200 }, { s: "off", lu: 210 }, { s: "on", lu: 300 }], "binary_sensor.auto": [{ s: "on", lc: 250 }] };
    const d = parseDetections(raw);
    expect(d.map((x) => x.at)).toEqual([300000, 250000, 200000]);
    expect(d[0].kind).toBe("person");
    expect(detectKind("binary_sensor.vjezd_vehicle")).toBe("car");
    expect(detectKind("binary_sensor.zahrada_animal")).toBe("animal");
    expect(detectKind("binary_sensor.pohyb")).toBe("motion");
    expect(parseDetections(null)).toEqual([]);
    expect(detectionIds({ detections: ["a", { entity: "b" }, ""] as never })).toEqual(["a", "b"]);
  });

  it("bod 3: složka kamery v Médiích podle názvu bez diakritiky", () => {
    const items = [{ title: "Garáž", media_content_id: "media-source://frigate/garaz", can_expand: true }, { title: "Vjezd", media_content_id: "x/vjezd", can_expand: true }];
    expect(matchCamera(items, "camera.garaz", "Garáž")?.title).toBe("Garáž");
    expect(matchCamera(items, "camera.nic", "Nic")).toBeUndefined();
  });

  it("bod 4: okno po detekci se otevře až při změně a zavře po klidu", async () => {
    _resetDetect();
    const cfg = { type: "custom:vi-camera-card", entity: "camera.vjezd", detections: ["binary_sensor.vjezd_person"], detect_popup: { close_after: 5 } };
    expect(detectPopupIds(cfg as never)).toEqual(["binary_sensor.vjezd_person"]);
    expect(detectPopupIds({ entity: "x", motion_entity: "m", detect_popup: true } as never)).toEqual(["m"]);
    await mount<ViCameraCard>("vi-camera-card", cfg);
    const h = mk();
    await _checkDetect(h);
    expect(isPopupOpen("vi-camera-detect-camera.vjezd")).toBe(false);
    const on = mk({ "binary_sensor.vjezd_person": { entity_id: "binary_sensor.vjezd_person", state: "on", attributes: {} } });
    await _checkDetect(on);
    expect(isPopupOpen("vi-camera-detect-camera.vjezd")).toBe(true);
    closePopup("vi-camera-detect-camera.vjezd");
  });

  it("časovač zavření se po vypnutí hlídání zruší a po spuštění uvolní", async () => {
    _resetDetect();
    const cfg = { type: "custom:vi-camera-card", entity: "camera.vjezd", detections: ["binary_sensor.vjezd_person"], detect_popup: { close_after: 5 } };
    await mount<ViCameraCard>("vi-camera-card", cfg);
    const on = mk({ "binary_sensor.vjezd_person": { entity_id: "binary_sensor.vjezd_person", state: "on", attributes: {} } });
    await _checkDetect(mk());
    await _checkDetect(on);
    expect(isPopupOpen("vi-camera-detect-camera.vjezd")).toBe(true);
    await _checkDetect(mk());
    expect(_detectTimerCount()).toBe(1);
    _registerDetect({ ...cfg, detect_popup: false } as never);
    expect(_detectTimerCount()).toBe(0);
    closePopup("vi-camera-detect-camera.vjezd");
  });

  it("obnovená detekce zruší naplánované zavření okna", async () => {
    _resetDetect();
    const cfg = { type: "custom:vi-camera-card", entity: "camera.vjezd", detections: ["binary_sensor.vjezd_person"], detect_popup: { close_after: 5 } };
    await mount<ViCameraCard>("vi-camera-card", cfg);
    const on = mk({ "binary_sensor.vjezd_person": { entity_id: "binary_sensor.vjezd_person", state: "on", attributes: {} } });
    await _checkDetect(mk());
    await _checkDetect(on);
    await _checkDetect(mk());
    expect(_detectTimerCount()).toBe(1);
    await _checkDetect(on);
    expect(_detectTimerCount()).toBe(0);
    closePopup("vi-camera-detect-camera.vjezd");
  });

  it("detekce vypnutá během čekání na dashboard okno neotevře", async () => {
    _resetDetect();
    const cfg = { type: "custom:vi-camera-card", entity: "camera.vjezd", detections: ["binary_sensor.vjezd_person"], detect_popup: { close_after: 5 } };
    await mount<ViCameraCard>("vi-camera-card", cfg);
    await _checkDetect(mk());   // výchozí stav: vypnuto
    const on = mk({ "binary_sensor.vjezd_person": { entity_id: "binary_sensor.vjezd_person", state: "on", attributes: {} } });
    const p = _checkDetect(on);
    _registerDetect({ ...cfg, detect_popup: false } as never);
    await p;
    expect(isPopupOpen("vi-camera-detect-camera.vjezd")).toBe(false);
  });

  it("starší souběžná kontrola uloží výchozí stav čidla a první náběžná hrana se neztratí", async () => {
    _resetDetect();
    const cfg = { type: "custom:vi-camera-card", entity: "camera.vjezd", detections: ["binary_sensor.vjezd_person"], detect_popup: { close_after: 5 } };
    await mount<ViCameraCard>("vi-camera-card", cfg);
    const on = mk({ "binary_sensor.vjezd_person": { entity_id: "binary_sensor.vjezd_person", state: "on", attributes: {} } });
    const p1 = _checkDetect(mk());   // starší kontrola: čidlo vypnuté
    const p2 = _checkDetect(on);     // novější: zapnuté
    await Promise.all([p1, p2]);
    expect(isPopupOpen("vi-camera-detect-camera.vjezd")).toBe(true);
    closePopup("vi-camera-detect-camera.vjezd");
  });

  it("okno s živým obrazem: PTZ, přepínače a zvuk z karty", () => {
    const live = liveCardConfig({ entity: "camera.vjezd", ptz: { up: { action: "toggle" } }, presets: [{ entity: "light.x" }], sound: false } as never);
    expect(live).toMatchObject({ entity: "camera.vjezd", camera_view: "live", in_popup: true, ptz_show: "card", sound: false });
    const other = liveCardConfig({ entity: "camera.vjezd", ptz: { up: { action: "toggle" } } } as never, "camera.garaz");
    expect(other.ptz).toBeUndefined();
  });

  it("body 5–8: přepínače a záhlaví na obraze, široký náhled, vypínač jen na přání", async () => {
    const el = await mount<ViCameraCard>("vi-camera-card", { entity: "camera.vjezd", presets_place: "overlay", header_place: "overlay", presets: [{ entity: "lock.vchod" }] });
    await el.updateComplete;
    expect(el.hasAttribute("data-pp")).toBe(true);
    expect(el.hasAttribute("data-hp")).toBe(true);
    expect(el.shadowRoot!.querySelector(".ocap")?.textContent).toContain("Vjezd");
    expect(el.shadowRoot!.querySelector(".rbtn.power")).toBeNull();
    const mini = await mount<ViCameraCard>("vi-camera-card", { entity: "camera.vjezd", layout: "minimal", thumb: "wide" });
    expect(mini.hasAttribute("data-wide")).toBe(true);
    const pw = await mount<ViCameraCard>("vi-camera-card", { entity: "camera.vjezd", elements: { camera_power: true } });
    expect(pw.shadowRoot!.querySelector(".rbtn.power")).not.toBeNull();
  });
});

describe("Návrh 39 – ostatní karty", () => {
  it("bod 10: Zabezpečení ukáže náhledy kamer jen s cameras:", async () => {
    const a = await mount<ViAlarmCard>("vi-alarm-card", { entity: "alarm_control_panel.dum", cameras: ["camera.vjezd", "camera.zahrada"] });
    expect(a.shadowRoot!.querySelectorAll(".ccell").length).toBe(2);
    const b = await mount<ViAlarmCard>("vi-alarm-card", { entity: "alarm_control_panel.dum" });
    expect(b.shadowRoot!.querySelector(".ccell")).toBeNull();
  });

  it("bod 11: kdo a čím odemkl, náhled kamery u dveří", async () => {
    expect(lockMethod("Fingerprint")).toBe("fingerprint");
    expect(lockMethod("keypad")).toBe("code");
    expect(lockMethod("nic")).toBeUndefined();
    expect(lockBy({ attributes: { changed_by: "Eva" } })).toEqual({ who: "Eva", method: undefined });
    expect(lockBy(undefined, { state: "2026-12-07T10:00:00", attributes: { event_type: "face", user: "Eva" } })).toEqual({ who: "Eva", method: "face" });
    const el = await mount<ViLockCard>("vi-lock-card", { entity: "lock.vchod", camera_entity: "camera.vjezd" });
    expect(el.shadowRoot!.textContent).toContain("Eva, otisk prstu");
    expect(el.shadowRoot!.querySelector<HTMLImageElement>(".tile-image")?.getAttribute("src")).toContain("camera_proxy");
    const off = await mount<ViLockCard>("vi-lock-card", { entity: "lock.vchod", texts: { by: false } });
    expect(off.shadowRoot!.textContent).not.toContain("otisk");
  });
});

describe("O181: živé video se při překreslení nerestartuje", () => {
  it("tentýž proud se videu nepřiřadí znovu", async () => {
    const v = document.createElement("vi-camera-view") as HTMLElement & Record<string, unknown> & { updateComplete: Promise<unknown>; requestUpdate(): void };
    v.hass = { states: { "camera.x": { entity_id: "camera.x", state: "idle", attributes: {} } } };
    v.entity = "camera.x";
    v.live = true;
    document.body.appendChild(v);
    await v.updateComplete;
    const stream = { id: "s" };
    let sets = 0;
    let cur: unknown = null;
    const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "srcObject");
    Object.defineProperty(HTMLMediaElement.prototype, "srcObject", { configurable: true, get: () => cur, set: (x) => ((cur = x), sets++) });
    try {
      v.rtc = stream;
      await v.updateComplete;
      expect(v.shadowRoot!.querySelector("video")).toBeTruthy();
      v.requestUpdate();
      await v.updateComplete;
      v.badge = false;
      await v.updateComplete;
      expect(sets).toBe(1);
    } finally {
      if (d) Object.defineProperty(HTMLMediaElement.prototype, "srcObject", d);
      else delete (HTMLMediaElement.prototype as unknown as Record<string, unknown>).srcObject;
    }
  });
});
