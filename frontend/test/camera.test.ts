// @vitest-environment happy-dom
// Karta Kamera (7. 12. 2026): adresy snímku a proudu, HLS jen když jde, poměr stran, PTZ, šířka, stav, pohyb,
// náhled ve zjednodušené podobě, bez vypínače; nedostupná a chybějící kamera bez výjimky.
import { afterEach, describe, expect, it } from "vitest";
import { ViCameraCard, cameraMinWidth, ptzKeys } from "../src/cards/vi-camera-card";
import { cameraRatio, canHls, mjpegUrl, snapshotUrl } from "../src/parts/camera-view";
import type { HassEntity, HomeAssistant } from "../src/core/types";

customElements.get("vi-camera-card") ?? customElements.define("vi-camera-card", ViCameraCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const cam = (state: string, attributes: Record<string, unknown> = {}): HassEntity => ({ entity_id: "camera.vchod", state, attributes: { friendly_name: "Vjezd", entity_picture: "/api/camera_proxy/camera.vchod?token=abc", access_token: "abc", ...attributes } });

const mk = () =>
  ({
    language: "cs",
    states: {
      "camera.vchod": cam("recording", { supported_features: 2 }),
      "camera.pryc": { entity_id: "camera.pryc", state: "unavailable", attributes: { friendly_name: "Sklep" } },
      "binary_sensor.pohyb": { entity_id: "binary_sensor.pohyb", state: "on", attributes: { friendly_name: "Pohyb", device_class: "motion" } },
    },
    callService: async () => undefined,
  }) as unknown as HomeAssistant;

async function mount(cfg: Record<string, unknown>, hass = mk()) {
  const el = document.createElement("vi-camera-card") as ViCameraCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-camera-card", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("Karta Kamera", () => {
  it("adresy snímku a proudu", () => {
    expect(snapshotUrl(cam("idle"))).toBe("/api/camera_proxy/camera.vchod?token=abc");
    expect(snapshotUrl(cam("idle"), 5)).toBe("/api/camera_proxy/camera.vchod?token=abc&_vi=5");
    expect(snapshotUrl(cam("idle", { entity_picture: undefined }))).toBe("/api/camera_proxy/camera.vchod?token=abc");
    expect(snapshotUrl(undefined)).toBe("");
    expect(mjpegUrl(cam("idle"))).toBe("/api/camera_proxy_stream/camera.vchod?token=abc");
    expect(mjpegUrl(cam("idle", { access_token: undefined }))).toBe("");
  });

  it("HLS jen když ho umí kamera i prohlížeč a není zvolený MJPEG", () => {
    const yes = () => "maybe";
    expect(canHls(cam("idle", { supported_features: 2 }), "auto", yes)).toBe(true);
    expect(canHls(cam("idle", { supported_features: 0 }), "auto", yes)).toBe(false);
    expect(canHls(cam("idle", { supported_features: 2 }), "mjpeg", yes)).toBe(false);
    expect(canHls(cam("idle", { supported_features: 2 }), "auto", () => "")).toBe(false);
  });

  it("poměr stran, PTZ a šířka", () => {
    expect(cameraRatio("4:3")).toBe("4 / 3");
    expect(cameraRatio("nesmysl")).toBe("16 / 9");
    expect(cameraRatio(undefined)).toBe("16 / 9");
    expect(ptzKeys({ ptz: { up: { action: "perform-action" }, down: { action: "none" }, zoom_in: { action: "toggle" } } as never })).toEqual(["up", "zoom_in"]);
    expect(ptzKeys(undefined)).toEqual([]);
    expect(cameraMinWidth({})).toBe("half");
    expect(cameraMinWidth({ layout: "compact" })).toBe("third");
    expect(cameraMinWidth({ layout: "minimal" })).toBe("quarter");
  });

  it("obraz, stav, pohyb a žádný vypínač", async () => {
    const el = await mount({ entity: "camera.vchod", motion_entity: "binary_sensor.pohyb" });
    const r = el.shadowRoot!;
    expect(r.querySelector("vi-camera-view")).not.toBeNull();
    expect(r.querySelector(".cam.motion")).not.toBeNull();
    expect(r.textContent).toContain("Nahrává");
    expect(r.textContent).toContain("Pohyb");
    expect(r.querySelector(".rbtn.power")).toBeNull();
  });

  it("PTZ: v okně ano, na kartě jen s ptz_show: card", async () => {
    const ptz = { up: { action: "perform-action", perform_action: "script.nahoru" } };
    expect((await mount({ entity: "camera.vchod", ptz })).shadowRoot!.querySelector(".ptz")).toBeNull();
    expect((await mount({ entity: "camera.vchod", ptz, in_popup: true })).shadowRoot!.querySelector(".ptz-up")).not.toBeNull();
    expect((await mount({ entity: "camera.vchod", ptz, ptz_show: "card" })).shadowRoot!.querySelector(".ptz-up")).not.toBeNull();
  });

  it("zjednodušená podoba: náhled snímku místo ikony, bez velkého obrazu", async () => {
    const r = (await mount({ entity: "camera.vchod", layout: "compact" })).shadowRoot!;
    expect(r.querySelector("vi-camera-view")).toBeNull();
    expect(r.querySelector<HTMLImageElement>(".tile-image")?.getAttribute("src")).toContain("camera_proxy");
  });

  it("nedostupná a chybějící kamera bez výjimky", async () => {
    for (const entity of ["camera.pryc", "camera.neni", undefined]) {
      for (const layout of [undefined, "compact", "minimal"]) {
        const el = await mount({ entity, layout });
        expect(el.shadowRoot!.textContent).toBeTruthy();
      }
    }
  });
});
