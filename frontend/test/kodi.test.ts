// @vitest-environment happy-dom
// Kodi na kartě Média (O315, O325): obrázek a název z Vi, živé vysílání s posunem, další pořad, název aplikace TV.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViMediaCard } from "../src/cards/vi-media-card";
import { episodeText, kodiPosition, kodiSub, type KodiNow } from "../src/parts/kodi";
import { appLabel } from "../src/parts/tv-remote";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-media-card") ?? customElements.define("vi-media-card", ViMediaCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const LIVE: KodiNow & { now: number } = {
  type: "channel", title: "Mrazík", channel: "Vánoční kino", source: "IPTV Simple Client", plot: "Pohádka", live: true, position: 600, duration: 5400,
  speed: 1, can_seek: true, image: "/api/vi/kodi_image/media_player.kodi?v=1&authSig=x", next: { title: "Zprávy", start: "2026-12-25T19:30:00+00:00" }, updated: 0, now: 0,
};

function home(kodi: string, tv = "on", tvAttr: Record<string, unknown> = {}, platform = "kodi") {
  const subs: { msg: Record<string, unknown>; cb: (m: unknown) => void }[] = [];
  const call = vi.fn(async () => undefined);
  const make = (k: string) =>
    ({
      language: "cs",
      callService: call,
      connection: { subscribeMessage: async (cb: (m: unknown) => void, msg: Record<string, unknown>) => (subs.push({ msg, cb }), async () => undefined) },
      entities: { "media_player.kodi": { platform }, "media_player.tv": { platform: "androidtv_remote" } },
      states: {
        "media_player.kodi": { entity_id: "media_player.kodi", state: k, attributes: { friendly_name: "Kodi", supported_features: 1 | 2 | 4 | 16384, media_title: "Vánoční kino" } },
        "media_player.tv": { entity_id: "media_player.tv", state: tv, attributes: { friendly_name: "TV", supported_features: 4, ...tvAttr } },
      },
    }) as unknown as HomeAssistant;
  return { hass: make(kodi), make, subs, call };
}

async function mount(cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement("vi-media-card") as ViMediaCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-media-card", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  await new Promise((r) => setTimeout(r));
  return el;
}
const text = (el: ViMediaCard, part: string) => el.shadowRoot!.querySelector(`[part="${part}"]`)?.textContent?.trim();

describe("Kodi: data", () => {
  it("poloha se dopočítá, bez délky žádná", () => {
    expect(kodiPosition({ position: 10, duration: 100, speed: 1, updated: 1000 }, true, 6000)).toEqual({ pos: 15, dur: 100 });
    expect(kodiPosition({ position: 10, duration: 100, updated: 1000 }, false, 6000)?.pos).toBe(10);
    expect(kodiPosition({ position: 99, duration: 100, updated: 1000 }, true, 60000)?.pos).toBe(100);
    expect(kodiPosition({ position: 10, duration: null }, true)).toBeUndefined();
  });

  it("druhý řádek bez opakování názvu", () => {
    expect(episodeText({ season: 1, episode: 2 })).toBe("S01E02");
    expect(kodiSub({ title: "Pilot", show: "Seriál", season: 1, episode: 2, year: 2020 })).toBe("Seriál S01E02 · 2020");
    expect(kodiSub({ title: "Kino", channel: "Kino", live: true, year: 1964 })).toBe("");
  });

  it("název aplikace, technické jméno nikdy", () => {
    expect(appLabel("com.google.android.youtube.tv")).toBe("YouTube");
    expect(appLabel("Skylink")).toBe("Skylink");
    expect(appLabel("com.neco.tv")).toBeUndefined();
  });
});

describe("Kodi: karta Média", () => {
  it("obrázek, pořad, kanál, posun; další pořad a popis jen volitelně", async () => {
    const h = home("playing");
    const el = await mount({ entity: "media_player.kodi", layout: "player" }, h.hass);
    expect(h.subs[0].msg).toEqual({ type: "vi/kodi/subscribe", entity_id: "media_player.kodi" });
    expect(text(el, "media-title")).toBe("Vánoční kino");
    h.subs[0].cb({ ...LIVE, now: Date.now(), updated: Date.now() });
    await el.updateComplete;
    expect(text(el, "media-title")).toBe("Mrazík");
    expect(text(el, "media-artist")).toBe("Vánoční kino");
    expect(el.shadowRoot!.querySelector('[part="cover"] img')?.getAttribute("src")).toBe(LIVE.image);
    const bar = el.shadowRoot!.querySelector('[part="seek"] input') as HTMLInputElement;
    expect([bar.max, bar.disabled]).toEqual(["5400", false]);
    expect(text(el, "media-next")).toBeUndefined();
    el.setConfig({ type: "custom:vi-media-card", entity: "media_player.kodi", layout: "player", playback: { next: true, plot: true, source: true } } as never);
    await el.updateComplete;
    expect(text(el, "media-next")).toContain("Zprávy");
    expect(text(el, "media-plot")).toBe("Pohádka");
    expect(text(el, "media-artist")).toContain("IPTV Simple Client");
  });

  it("Kodi nedovolí posun = lišta jen ukazuje; jiný přehrávač se neptá", async () => {
    const h = home("playing");
    const el = await mount({ entity: "media_player.kodi", layout: "player" }, h.hass);
    h.subs[0].cb({ ...LIVE, can_seek: false, now: Date.now(), updated: Date.now() });
    await el.updateComplete;
    expect((el.shadowRoot!.querySelector('[part="seek"] input') as HTMLInputElement).disabled).toBe(true);
    const other = home("playing", "on", {}, "cast");
    await mount({ entity: "media_player.kodi", layout: "player" }, other.hass);
    expect(other.subs).toHaveLength(0);
  });

  it("po konci Kodi zpět na TV s názvem aplikace; ruční výběr zůstane", async () => {
    const h = home("idle", "on", { app_id: "com.google.android.youtube.tv", app_name: "com.google.android.youtube.tv" });
    const cfg = { entity: "media_player.tv", layout: "player", players: [{ entity: "media_player.kodi" }] };
    const el = await mount(cfg, h.hass);
    const on = () => [...el.shadowRoot!.querySelectorAll(".players button")].map((b) => b.getAttribute("aria-checked"));
    expect(text(el, "media-title")).toBe("YouTube");
    el.hass = h.make("playing");
    await el.updateComplete;
    expect(on()).toEqual(["false", "true"]);
    el.hass = h.make("paused");
    await el.updateComplete;
    expect(on()).toEqual(["false", "true"]);
    el.hass = h.make("idle");
    await el.updateComplete;
    expect(on()).toEqual(["true", "false"]);
    (el.shadowRoot!.querySelectorAll(".players button")[1] as HTMLButtonElement).click();
    el.hass = h.make("off");
    await el.updateComplete;
    expect(on()).toEqual(["false", "true"]);
  });
});
