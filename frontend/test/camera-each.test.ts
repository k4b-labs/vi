// @vitest-environment happy-dom
// PTZ a přepínače pro každou kameru v mřížce; kdo a čím odjistil u Zabezpečení (sdílené se Zámkem).
import { describe, expect, it } from "vitest";
import { liveCardConfig, type CameraCardConfig } from "../src/cards/vi-camera-card";
import { lockByText } from "../src/parts/lock-control";

describe("kamera: PTZ a přepínače pro každou kameru", () => {
  const up = { action: "perform-action", perform_action: "button.press", target: { entity_id: "button.up" } };
  const c = {
    type: "custom:vi-camera-card",
    entity: "camera.vjezd",
    ptz: { home: { action: "none" } },
    presets: [{ entity: "light.vjezd" }],
    cameras: ["camera.vjezd", { entity: "camera.zahrada", ptz: { up }, presets: [{ entity: "switch.zahrada" }] }, "camera.garaz"],
  } as unknown as CameraCardConfig;

  it("vlastní PTZ a přepínače kamery jdou do okna s živým obrazem", () => {
    const z = liveCardConfig(c, "camera.zahrada");
    expect(z.ptz).toEqual({ up });
    expect(z.presets).toEqual([{ entity: "switch.zahrada" }]);
  });
  it("hlavní kamera má ty z karty, ostatní bez vlastních nic", () => {
    expect(liveCardConfig(c).ptz).toEqual(c.ptz);
    expect(liveCardConfig(c).presets).toEqual(c.presets);
    const g = liveCardConfig(c, "camera.garaz");
    expect(g.ptz).toBeUndefined();
    expect(g.presets).toBeUndefined();
  });
});

describe("kdo a čím (Zámek, Zabezpečení)", () => {
  const t = (k: string) => (k === "lock.by_code" ? "kódem" : k);
  it("z atributů ústředny i z entity hlášení", () => {
    expect(lockByText(t, { attributes: { changed_by: "Eva" } })).toBe("Eva");
    expect(lockByText(t, { attributes: {} }, { state: "keypad", attributes: { user: "Petr" } })).toBe("Petr, kódem");
    expect(lockByText(t, undefined)).toBe("");
  });
});
