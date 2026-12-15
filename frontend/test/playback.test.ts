// @vitest-environment happy-dom
// Média: více přehrávačů v jedné kartě, oblíbené, procházení a hledání (parts/playback.ts).
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViMediaCard } from "../src/cards/vi-media-card";
import { playMedia, safeImage, searchMedia } from "../src/parts/playback";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-media-card") ?? customElements.define("vi-media-card", ViMediaCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const mp = (id: string, state: string, name: string) => ({ entity_id: id, state, attributes: { friendly_name: name, supported_features: 1 | 4 | 512 | 16384 | 131072, volume_level: 0.4 } });
const mk = (tv: string, kodi: string, call = vi.fn(async () => undefined)) =>
  ({ language: "cs", states: { "media_player.tv": mp("media_player.tv", tv, "Televize"), "media_player.kodi": mp("media_player.kodi", kodi, "Kodi") }, callService: call }) as unknown as HomeAssistant;

async function mount(cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement("vi-media-card") as ViMediaCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-media-card", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}
const checked = (el: ViMediaCard) => [...el.shadowRoot!.querySelectorAll(".players button")].map((b) => b.getAttribute("aria-checked"));

describe("Média: více přehrávačů", () => {
  const cfg = { entity: "media_player.tv", players: [{ entity: "media_player.kodi" }], tv: { remote: "remote.tv" } };

  it("při načtení ukáže ten, který hraje; nic nehraje = hlavní", async () => {
    expect(checked(await mount(cfg, mk("on", "playing")))).toEqual(["false", "true"]);
    expect(checked(await mount(cfg, mk("off", "paused")))).toEqual(["true", "false"]);
  });

  it("přepne na přehrávač, který začal hrát; ovladač TV patří jen hlavnímu", async () => {
    const el = await mount(cfg, mk("playing", "paused"));
    expect(checked(el)).toEqual(["true", "false"]);
    el.hass = mk("playing", "playing");
    await el.updateComplete;
    expect(checked(el)).toEqual(["false", "true"]);
    expect((el as unknown as { config: { tv?: unknown; entity: string } }).config.tv).toBeUndefined();
  });

  it("ruční výběr; players_auto: false nepřepíná samo", async () => {
    const el = await mount({ ...cfg, players_auto: false }, mk("on", "paused"));
    el.hass = mk("on", "playing");
    await el.updateComplete;
    expect(checked(el)).toEqual(["true", "false"]);
    (el.shadowRoot!.querySelectorAll(".players button")[1] as HTMLButtonElement).click();
    await el.updateComplete;
    expect(checked(el)).toEqual(["false", "true"]);
  });

  it("oblíbená dlaždice přehraje na zobrazeném přehrávači", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "media_player.tv", favorites: [{ name: "Rádio", media_content_id: "radio/1", media_content_type: "music" }] }, mk("on", "off", call));
    (el.shadowRoot!.querySelector(".mfav .mtile") as HTMLButtonElement).click();
    expect(call).toHaveBeenCalledWith("media_player", "play_media", { entity_id: "media_player.tv", media_content_id: "radio/1", media_content_type: "music" });
  });
});

describe("parts/playback", () => {
  it("bezpečný obrázek, skript místo přehrání, odpověď hledání", async () => {
    expect(safeImage("javascript:alert(1)")).toBeUndefined();
    expect(safeImage("/local/a.png")).toBe("/local/a.png");
    const call = vi.fn(async () => undefined);
    await playMedia({ callService: call } as unknown as HomeAssistant, "media_player.x", { script: "scene.vecer" });
    expect(call).toHaveBeenCalledWith("scene", "turn_on", { entity_id: "scene.vecer" });
    const ws = vi.fn(async () => ({ response: { "media_player.x": { result: [{ title: "A", media_content_id: "a", media_content_type: "music", can_play: true }] } } }));
    const r = await searchMedia({ callWS: ws } as unknown as HomeAssistant, "media_player.x", " jazz ");
    expect(r?.[0].title).toBe("A");
    expect(ws).toHaveBeenCalledWith(expect.objectContaining({ service: "search_media", return_response: true, service_data: { entity_id: "media_player.x", search_query: "jazz" } }));
  });
});
