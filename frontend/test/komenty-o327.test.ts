import { describe, expect, it } from "vitest";
import { ViMediaCard } from "../src/cards/vi-media-card";
import { tvAppOn } from "../src/parts/tv-remote";

const st = (state: string, attributes: object = {}) => ({ state, attributes }) as never;

describe("co je na televizi na jednom místě (O327)", () => {
  const make = () => {
    const c = new ViMediaCard();
    c.setConfig({ type: "custom:vi-media-card", entity: "media_player.kodi", layout: "player", players: [{ entity: "media_player.yt" }, { entity: "media_player.tv" }], elements: { players: false } } as never);
    const go = (kodi: string, yt: string, tv: string, app?: string) => {
      c.hass = { states: { "media_player.kodi": st(kodi), "media_player.yt": st(yt, { device_class: "tv" }), "media_player.tv": st(tv, { device_class: "tv", app_id: app }) } } as never;
      (c as never as { autoPlayer(): void }).autoPlayer();
      return (c as never as { config: { entity: string } }).config.entity.split(".")[1];
    };
    return { c, go };
  };

  it("Kodi, YouTube i jiná aplikace se střídají, nakonec zpět na hlavní", () => {
    const { go } = make();
    expect(go("playing", "off", "on", "org.xbmc.kodi")).toBe("kodi");
    expect(go("off", "playing", "on", "com.google.android.youtube.tv")).toBe("yt");
    expect(go("off", "off", "on", "com.stremio.one")).toBe("tv");
    expect(go("off", "off", "on", "com.stremio.one")).toBe("tv");
    expect(go("playing", "off", "on", "org.xbmc.kodi")).toBe("kodi");
    expect(go("off", "off", "on", "com.stremio.one")).toBe("tv");
    expect(go("off", "off", "off")).toBe("kodi");
  });

  it("ruční výběr platí, dokud něco nezačne hrát", () => {
    const { c, go } = make();
    go("off", "off", "on", "com.stremio.one");
    (c as never as { pickPlayer(i: number): void }).pickPlayer(0);
    expect(go("off", "off", "on", "com.stremio.one")).toBe("kodi");
    expect(go("off", "playing", "on", "com.google.android.youtube.tv")).toBe("yt");
  });

  it("domovská obrazovka ani Kodi nejsou aplikace k ukázání", () => {
    expect(tvAppOn(st("on", { device_class: "tv", app_id: "com.google.android.tvlauncher" }))).toBe(false);
    expect(tvAppOn(st("on", { device_class: "tv", app_id: "org.xbmc.kodi" }))).toBe(false);
    expect(tvAppOn(st("on", { app_id: "com.stremio.one" }))).toBe(false);
  });
});
