// @vitest-environment happy-dom
// Karta Televize: párování podle místnosti, výběr toho, co je na obrazovce, a že vypínač a hlasitost patří televizi.
import { afterEach, describe, expect, it, vi } from "vitest";
import { TV_CARD_EDITOR, TV_CARD_TYPE, tvOrder, ViTvCard } from "../src/cards/vi-tv-card";
import { ViTvCardEditor } from "../src/cards/vi-tv-card-editor";
import { tvLinks } from "../src/parts/tv-links";
import { findSources, findTvParts, firstTv, pickScreen } from "../src/parts/tv-screen";

if (!customElements.get(TV_CARD_TYPE)) customElements.define(TV_CARD_TYPE, ViTvCard);
if (!customElements.get(TV_CARD_EDITOR)) customElements.define(TV_CARD_EDITOR, ViTvCardEditor);
afterEach(() => (document.body.innerHTML = ""));

// Dvě místnosti; v dětském pokoji má stejná televize i druhou integraci (philips_js).
const REG: [string, string, string, string][] = [
  ["media_player.yt_obyvak", "youtube_on_tv", "obyvak", "y1"],
  ["media_player.tv_obyvak", "androidtv_remote", "obyvak", "t1"],
  ["remote.tv_obyvak", "androidtv_remote", "obyvak", "t1"],
  ["media_player.kodi_obyvak", "kodi", "obyvak", "k1"],
  ["media_player.tv_deti", "androidtv_remote", "deti", "t2"],
  ["remote.philips_deti", "philips_js", "deti", "p2"],
  ["remote.tv_deti", "androidtv_remote", "deti", "t2"],
  ["media_player.kodi_deti", "kodi", "deti", "k2"],
  ["media_player.philips_deti", "philips_js", "deti", "p2"],
];
const FEAT = 8 | 16 | 32 | 128 | 256 | 1024 | 16384;
function home(state: Record<string, string> = {}, app = "", attr: Record<string, Record<string, unknown>> = {}) {
  const calls = vi.fn(async () => undefined);
  const states = Object.fromEntries(
    REG.map(([id, p]) => [
      id,
      { entity_id: id, state: state[id] ?? "off", attributes: { friendly_name: id, supported_features: FEAT, ...(p === "kodi" ? {} : { device_class: "tv" }), ...(id === "media_player.tv_obyvak" && app ? { app_id: app, app_name: app } : {}), ...attr[id] } },
    ]),
  );
  return {
    calls,
    hass: {
      language: "cs",
      states,
      entities: Object.fromEntries(REG.map(([id, platform, , device_id]) => [id, { entity_id: id, platform, device_id }])),
      devices: Object.fromEntries(REG.map(([, , area_id, id]) => [id, { id, area_id }])),
      callService: calls,
      callWS: async () => ({}),
    } as never,
  };
}
const TV = "media_player.tv_obyvak";
const KODI = "media_player.kodi_obyvak";
const YT = "media_player.yt_obyvak";
const P = [KODI, YT];

describe("co patří k televizi", () => {
  it("ovladač podle zařízení, Kodi a YouTube podle místnosti", () => {
    expect(findTvParts(home().hass, TV)).toEqual({ remote: "remote.tv_obyvak", players: [KODI, YT] });
    expect(findTvParts(home().hass, "media_player.tv_deti")).toEqual({ remote: "remote.tv_deti", players: ["media_player.kodi_deti"] });
  });
  it("dvě stejná Kodi nebo dvě stejné televize v místnosti: nic se nehádá", () => {
    const h = home().hass as unknown as { entities: Record<string, object>; states: Record<string, object>; devices: object };
    h.entities["media_player.kodi2"] = { platform: "kodi", area_id: "obyvak" };
    h.states["media_player.kodi2"] = { state: "off", attributes: {} };
    expect(findTvParts(h as never, TV).players).toEqual([YT]);
    h.entities["media_player.tv2"] = { platform: "androidtv_remote", area_id: "obyvak" };
    h.states["media_player.tv2"] = { state: "off", attributes: {} };
    expect(findTvParts(h as never, TV).players).toEqual([]);
  });
  it("nová karta začne televizí, ne YouTube", () => {
    expect(firstTv(home().hass)).toBe(TV);
    expect(firstTv(undefined)).toBeUndefined();
  });
});

describe("vstupy televize (O340)", () => {
  const DETI = "media_player.tv_deti";
  const PHILIPS = "media_player.philips_deti";
  const inputs = { supported_features: 2048, source_list: ["Watch TV", "HDMI 1"] };
  it("druhá integrace téže televize v místnosti; vlastní vstupy a ruční výběr mají přednost", () => {
    expect(findSources(home({}, "", { [PHILIPS]: inputs }).hass, DETI)).toBe(PHILIPS);
    expect(findSources(home({}, "", { [PHILIPS]: inputs, [DETI]: inputs }).hass, DETI)).toBe(DETI);
    expect(findSources(home({}, "", { [PHILIPS]: inputs }).hass, DETI, "media_player.x")).toBe("media_player.x");
    expect(findSources(home().hass, DETI)).toBe(DETI);
    const h = home({}, "", { [PHILIPS]: inputs }).hass as unknown as { entities: Record<string, object> };
    h.entities["media_player.lg"] = { platform: "webostv", area_id: "deti" };
    expect(findSources(h as never, DETI)).toBe(DETI);
  });
  it("Philips: Sledování TV pustí první naladěný kanál, bez kanálů pošle původní povel (O344)", async () => {
    for (const [children, service] of [[[{ media_content_id: "all/1" }], "play_media"], [[], "select_source"]] as const) {
      const h = home({ [DETI]: "on", [PHILIPS]: "on" }, "", { [PHILIPS]: inputs });
      (h.hass as { callWS: unknown }).callWS = async (m: { type: string }) => (m.type === "media_player/browse_media" ? { children } : {});
      const el = await mount({ entity: DETI }, h.hass);
      ([...el.shadowRoot.querySelectorAll("button")].find((b) => /Sledování TV/.test(b.textContent ?? "")) as HTMLButtonElement).click();
      await new Promise((r) => setTimeout(r));
      expect(h.calls).toHaveBeenCalledWith("media_player", service, expect.objectContaining({ entity_id: PHILIPS }));
      el.remove();
    }
  });
  it("aplikace jako ikony; Philips je spustí přes svou entitu, jinak ovladač; logo toho, co hraje (O347, O348)", async () => {
    const h = home({ [DETI]: "on", [PHILIPS]: "on" }, "", { [PHILIPS]: inputs, [DETI]: { app_id: "com.stremio.one" } });
    (h.hass as { callWS: unknown }).callWS = async (m: { type: string }) => (m.type === "media_player/browse_media" ? { children: [{ title: "Kodi", media_content_type: "app", media_content_id: "org.xbmc.kodi.Splash-org.xbmc.kodi" }] } : {});
    const apps = [{ name: "Kodi", activity: "org.xbmc.kodi" }, { name: "Skylink CZ", activity: "nl.skylink" }, { name: "Stremio", activity: "com.stremio.one" }];
    const el = await mount({ entity: DETI, tv: { apps } }, h.hass);
    const btn = [...el.shadowRoot.querySelectorAll<HTMLButtonElement>('[part="tv-app"]')];
    expect(btn.map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "false", "true"]);
    expect(btn[1].textContent!.trim()).toBe("SC");
    btn[0].click();
    btn[1].click();
    await new Promise((r) => setTimeout(r));
    expect(h.calls).toHaveBeenCalledWith("media_player", "play_media", expect.objectContaining({ entity_id: PHILIPS, media_content_id: "org.xbmc.kodi.Splash-org.xbmc.kodi" }));
    expect(h.calls).toHaveBeenCalledWith("remote", "turn_on", expect.objectContaining({ entity_id: "remote.tv_deti", activity: "nl.skylink" }));
    expect(el.shadowRoot.querySelector('[part="app-logo"]')!.textContent!.trim()).toBe("Stremio");
    expect(el.shadowRoot.querySelector('[part="app-background"]')).not.toBeNull();
    const off = await mount({ entity: DETI, playback: { logo: "none" } }, h.hass);
    expect(off.shadowRoot.querySelector('[part="app-logo"], [part="app-background"]')).toBeNull();
  });
  it("tlačítka ovladače jde dát jinam než touchpad; starší pořadí je drží u sebe (O345)", async () => {
    expect(tvOrder(["playback", "tv"])).toEqual(["playback", "tvguard", "tv", "tvbuttons", "tvapps"]);
    const at = async (order: string[]) => {
      const el = await mount({ order, tv: { control: "pad" }, playback: { show: "always" } }, home({ [TV]: "on" }).hass);
      return [...el.shadowRoot.querySelectorAll('[part="tv-pad"],[part="tv-buttons"],[part="playback"]')].map((x) => x.getAttribute("part"));
    };
    expect(await at(["tvbuttons", "playback", "tv"])).toEqual(["tv-buttons", "playback", "tv-pad"]);
    expect(await at(["playback", "tv"])).toEqual(["playback", "tv-pad", "tv-buttons"]);
  });
  it("ťuknutí přepne entitu, která vstupy umí; „Watch TV“ je přeložené", async () => {
    const h = home({ [DETI]: "on", [PHILIPS]: "on" }, "", { [PHILIPS]: inputs });
    const el = await mount({ entity: DETI }, h.hass);
    const btn = [...el.shadowRoot.querySelectorAll("button")].filter((b) => /HDMI 1|Sledování TV/.test(b.textContent ?? "")) as HTMLButtonElement[];
    expect(btn.map((b) => b.textContent!.trim())).toEqual(["Sledování TV", "HDMI 1"]);
    btn[1].click();
    expect(h.calls).toHaveBeenCalledWith("media_player", "select_source", expect.objectContaining({ entity_id: PHILIPS, source: "HDMI 1" }));
  });
});

describe("přehled propojení v editoru", () => {
  type H = { entities: Record<string, Record<string, unknown>>; states: Record<string, unknown>; devices: Record<string, Record<string, unknown>>; user?: object; callWS: unknown };
  const links = (h: H, tv: string, apps: string[] = []) => {
    const p = findTvParts(h as never, tv);
    return Object.fromEntries(tvLinks(h as never, { tv, ...p, sources: findSources(h as never, tv), apps }).map((l) => [l.id, l]));
  };
  it("vše nalezené; Philips hlásí vstupy jen zapnutý", () => {
    const l = links(home().hass as never, "media_player.tv_deti");
    expect([l.control.state, l.apps.state, l.kodi.state]).toEqual(["ok", "ok", "ok"]);
    expect(l.inputs).toMatchObject({ state: "info", need: "inputs_on" });
    expect(l.room).toBeUndefined();
    // Volitelné, dokud televize aplikaci nemá; YouTube z jiné místnosti s vlastní televizí se nenabízí.
    expect(l.youtube).toMatchObject({ state: "info", domain: "youtube_on_tv", use: [] });
    expect(links(home().hass as never, "media_player.tv_deti", ["com.google.android.youtube.tv"]).youtube.state).toBe("warn");
  });
  it("Android TV od Philipsu bez integrace Philips: vstupy chybí; neznámý výrobce se nehádá", () => {
    const h = home().hass as unknown as H;
    expect(links(h, TV).inputs).toMatchObject({ state: "info", need: "inputs_none" });
    h.devices.t1.manufacturer = "TPV";
    expect(links(h, TV).inputs).toMatchObject({ state: "warn", domain: "philips_js", use: [] });
  });
  it("televize bez ovládání, bez místnosti a s nepřiřazeným Kodi", () => {
    const h = home().hass as unknown as H;
    h.entities["media_player.cast"] = { platform: "cast", device_id: "c" };
    h.states["media_player.cast"] = { state: "on", attributes: {} };
    h.devices.c = { id: "c", manufacturer: "Samsung" };
    h.entities["media_player.kodi_volne"] = { platform: "kodi" };
    h.states["media_player.kodi_volne"] = { state: "off", attributes: {} };
    const l = links(h, "media_player.cast");
    expect(l.room.state).toBe("warn");
    expect(l.control).toMatchObject({ state: "warn", domain: "samsungtv" });
    expect(l.kodi.use).toEqual(["media_player.kodi_volne"]);
    expect(l.apps).toBeUndefined();
  });
  it("editor: Přidat jen správci, YouTube až po instalaci, výběr doplní přehrávač a jde vrátit", async () => {
    const h = home({}, "org.xbmc.kodi").hass as unknown as H;
    h.devices.k1.area_id = undefined;
    h.devices.y1.area_id = "deti";
    h.user = { is_admin: true };
    h.callWS = async () => Promise.reject(new Error("not_found"));
    const ed = document.createElement(TV_CARD_EDITOR) as El & { config: { players?: unknown } };
    ed.hass = h as never;
    ed.setConfig({ type: `custom:${TV_CARD_TYPE}`, entity: TV });
    document.body.append(ed);
    await ed.updateComplete;
    await new Promise((r) => setTimeout(r));
    await ed.updateComplete;
    const hrefs = () => [...ed.shadowRoot.querySelectorAll(".tvlink a")].map((a) => a.getAttribute("href"));
    expect(hrefs()).toEqual(["/config/integrations/dashboard/add?domain=kodi"]);
    expect(ed.shadowRoot.textContent).toContain("Marketplace");
    const choose = async (value: string) => {
      const sel = [...ed.shadowRoot.querySelectorAll<HTMLSelectElement>(".tvlink select")].find((s) => [...s.options].some((o) => o.value === KODI))!;
      sel.value = value;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      await ed.updateComplete;
    };
    await choose(KODI);
    expect(ed.config.players).toEqual([{ entity: KODI }]);
    // Vlastní výběr zůstane vidět, ať jde vrátit.
    await choose("");
    expect(ed.config.players).toBeUndefined();
    ed.hass = { ...h, user: { is_admin: false } } as never;
    ed.setConfig({ type: `custom:${TV_CARD_TYPE}`, entity: TV });
    await ed.updateComplete;
    expect(hrefs()).toEqual([]);
  });
});

describe("co je na obrazovce", () => {
  const pick = (s: Record<string, string>, app = "") => pickScreen(home(s, app).hass, TV, P, "remote.tv_obyvak");
  it("podle spuštěné aplikace", () => {
    const both = { [TV]: "on", [KODI]: "playing", [YT]: "playing" };
    expect(pick(both, "org.xbmc.kodi")).toBe(KODI);
    expect(pick(both, "com.google.android.youtube.tv")).toBe(YT);
    expect(pick(both, "com.netflix.ninja")).toBe(TV);
    expect(pick({ [TV]: "on" }, "org.xbmc.kodi")).toBe(TV);
  });
  it("domů a HDMI: ten, který hraje; pozastavený na pozadí ne", () => {
    expect(pick({ [TV]: "on", [KODI]: "playing" }, "org.droidtv.playtv")).toBe(KODI);
    expect(pick({ [TV]: "on", [KODI]: "paused" }, "com.google.android.tvlauncher")).toBe(TV);
  });
  it("vypnutá televize nic, nedostupná to, co hraje", () => {
    expect(pick({ [TV]: "off", [KODI]: "playing" })).toBeUndefined();
    expect(pick({ [TV]: "unavailable", [KODI]: "playing" })).toBe(KODI);
    expect(pick({ [TV]: "unavailable" })).toBe(TV);
  });
  it("pozastavený přehrávač jde z karty znovu spustit", () => {
    expect(pick({ [TV]: "unavailable", [KODI]: "paused" })).toBe(KODI);
    expect(pick({ [TV]: "on", [KODI]: "paused" })).toBe(KODI);
    expect(pick({ [TV]: "on", [KODI]: "paused" }, "org.xbmc.kodi")).toBe(KODI);
  });
});

type El = HTMLElement & { hass: unknown; setConfig(c: unknown): void; updateComplete: Promise<unknown>; shadowRoot: ShadowRoot };
async function mount(cfg: object, hass: unknown): Promise<El> {
  const el = document.createElement(TV_CARD_TYPE) as El;
  el.setConfig({ type: `custom:${TV_CARD_TYPE}`, entity: TV, ...cfg });
  el.hass = hass;
  document.body.append(el);
  await el.updateComplete;
  await el.updateComplete;
  return el;
}
const title = (el: El) => el.shadowRoot.querySelector('[part="media-title"]')?.textContent?.trim();

describe("karta Televize", () => {
  it("ukáže pořad z Kodi, přehrávání ovládá Kodi, vypínač a hlasitost televizi", async () => {
    const h = home({ [TV]: "on", [KODI]: "playing" }, "org.xbmc.kodi", { [KODI]: { media_title: "Jan Žižka" } });
    const el = await mount({ name: "TV Obývák" }, h.hass);
    expect(el.shadowRoot.querySelector('[part="title"]')?.textContent).toContain("TV Obývák");
    expect(title(el)).toBe("Jan Žižka");
    expect(el.shadowRoot.querySelector('[part="tv-remote"], .tvr, [part="tv-buttons"]')).toBeTruthy();
    expect(el.shadowRoot.querySelectorAll('[part="volume"]')).toHaveLength(0);
    (el.shadowRoot.querySelector('[part="transport"] .main') as HTMLButtonElement).click();
    expect(h.calls).toHaveBeenLastCalledWith("media_player", "media_play_pause", { entity_id: KODI });
    (el.shadowRoot.querySelector('[part="stepper"] .stp') as HTMLButtonElement).click();
    expect(JSON.stringify(h.calls.mock.calls.at(-1))).toContain(TV);
    expect(JSON.stringify(h.calls.mock.calls.at(-1))).not.toContain(KODI);
  });

  it("ovladač: v Kodi jdou klávesy přímo do Kodi, Domů a jiná aplikace do televize (O334)", async () => {
    const press = async (state: Record<string, string>, app: string, cfg: object = {}) => {
      const h = home(state, app);
      (h.hass as { services: unknown }).services = { kodi: { call_method: {} } };
      const el = await mount({ tv: { control: "pad", buttons: ["back", "home", "info", "ch_up"], ...cfg } }, h.hass);
      el.shadowRoot.querySelectorAll<HTMLButtonElement>(".tvbtns button").forEach((b) => b.click());
      el.remove();
      return (h.calls.mock.calls as unknown as [string, string, Record<string, unknown>][]).map(([d, , x]) => `${d} ${String(x.method ?? x.command)}${x.action ? ` ${String(x.action)}` : ""}`);
    };
    const kodi = { [TV]: "on", [KODI]: "playing", "remote.tv_obyvak": "on" };
    expect(await press(kodi, "org.xbmc.kodi")).toEqual(["kodi Input.Back", "remote HOME", "kodi Input.ShowOSD", "kodi Input.ExecuteAction channelup"]);
    expect((await press({ ...kodi, [KODI]: "idle" }, "org.xbmc.kodi"))[2]).toBe("kodi Input.Info");
    const own = ["remote BACK", "remote HOME", "remote INFO", "remote CHANNEL_UP"];
    expect(await press(kodi, "com.netflix.ninja")).toEqual(own);
    expect(await press({ ...kodi, [KODI]: "off" }, "org.xbmc.kodi")).toEqual(own);
    expect((await press(kodi, "org.xbmc.kodi", { commands: { back: "MOJE" } }))[0]).toBe("remote MOJE");
  });

  it("živá televize: logo a stanice nad pořadem, popis až po ťuknutí na pořad nebo následující (O335–O342)", async () => {
    const show = async (playback: object, info: object = {}) => {
      const h = home({ [TV]: "on", [KODI]: "playing" }, "org.xbmc.kodi");
      let send: (m: unknown) => void = () => undefined;
      (h.hass as { connection: unknown }).connection = { subscribeMessage: async (cb: (m: unknown) => void, m: { type: string }) => (m.type === "vi/kodi/subscribe" && (send = cb), async () => undefined) };
      const el = await mount({ playback }, h.hass);
      await new Promise((r) => setTimeout(r));
      const push = async (x: object) => (send({ title: "Zprávy", channel: "ČT24 HD", logo: "/logo?k=1", live: true, plot: "Popis", next: { title: "Počasí", plot: "Zataženo" }, ...x }), await el.updateComplete);
      await push(info);
      const parts = () => [...el.shadowRoot.querySelectorAll(".meta [part]")].map((x) => x.getAttribute("part"));
      return { el, push, parts, tap: async (i = 0) => (el.shadowRoot.querySelectorAll<HTMLButtonElement>(".mplot")[i].click(), await el.updateComplete) };
    };
    const a = await show({ next: true, plot: true });
    expect(a.parts()).toEqual(["station", "station-logo", "media-artist", "media-title", "media-next"]);
    expect(a.el.shadowRoot.querySelector('[part="media-next"]')!.textContent!.trim()).toBe("Následující: Počasí");
    await a.tap(1);
    expect(a.parts().at(-1)).toBe("media-next-plot");
    await a.tap();
    expect(a.parts()).toContain("media-plot");
    expect(a.parts()).not.toContain("media-next-plot");
    await a.push({ title: "Jiný pořad" });
    expect(a.parts()).not.toContain("media-plot");
    // Bez zapnutého popisu není co otevírat; film stanici nemá.
    const b = await show({ plot: true });
    await b.tap();
    expect(b.parts().at(-1)).toBe("media-plot");
    expect((await show({ next: true })).el.shadowRoot.querySelector(".mplot")).toBeNull();
    expect((await show({}, { live: false, channel: null })).parts()).toEqual(["media-title"]);
  });

  it("Kodi, ke kterému se HA nepřipojilo: Vi se ho zeptá samo, obrázek i tlačítka fungují (O381)", async () => {
    const open = async (state: Record<string, string>, app: string, cfg: object = {}) => {
      const h = home({ [TV]: "on", ...state }, app);
      const subs: Record<string, unknown>[] = [];
      let send: (m: unknown) => void = () => undefined;
      const ws = vi.fn(async (_m: Record<string, unknown>) => ({ ok: true }));
      Object.assign(h.hass as object, { callWS: ws, connection: { subscribeMessage: async (cb: (m: unknown) => void, m: { type: string }) => (m.type === "vi/kodi/subscribe" && (subs.push(m), (send = cb)), async () => undefined) } });
      const el = await mount({ playback: { show: "playing" }, ...cfg }, h.hass);
      await new Promise((r) => setTimeout(r));
      return { h, el, subs, ws, push: async (x: object) => (send(x), await el.updateComplete, await el.updateComplete) };
    };
    const play = { title: "Zprávy", image: "/obr?k=1", live: true, speed: 1, direct: true, position: 10, duration: 100, can_seek: true };
    const a = await open({ [KODI]: "off" }, "org.xbmc.kodi");
    expect(a.subs).toEqual([{ type: "vi/kodi/subscribe", entity_id: KODI, direct: true }]);
    expect(title(a.el)).toBe("Kodi");
    await a.push(play);
    expect(title(a.el)).toBe("Zprávy");
    expect(a.el.shadowRoot.querySelector(".tvnow .art img")?.getAttribute("src")).toBe("/obr?k=1");
    const main = () => a.el.shadowRoot.querySelector('[part="transport"] .main') as HTMLButtonElement;
    const icon = () => (main().querySelector("vi-icon") as unknown as { icon: string }).icon;
    expect(icon()).toBe("mdi:pause");
    main().click();
    expect(a.ws).toHaveBeenCalledWith({ type: "vi/kodi/control", entity_id: KODI, action: "media_play_pause" });
    expect(a.h.calls).not.toHaveBeenCalled();
    await a.push({ ...play, speed: 0 });
    expect(icon()).toBe("mdi:play");
    // Kodi skončilo: zpět na televizi.
    await a.push({ direct: true });
    expect(title(a.el)).toBe("Kodi");

    // Kdo kartu ovládat nesmí, nesmí ani touto cestou.
    const b = await open({ [KODI]: "unavailable" }, "org.xbmc.kodi", { allowed_users: ["nikdo"] });
    await b.push(play);
    (b.el.shadowRoot.querySelector('[part="transport"] .main') as HTMLButtonElement | null)?.click();
    expect(b.ws.mock.calls.some(([m]) => m.type === "vi/kodi/control")).toBe(false);

    // Spojené Kodi, jiná aplikace a vypnutá televize: přímo se neptá.
    for (const [state, app] of [[{ [KODI]: "playing" }, "org.xbmc.kodi"], [{ [KODI]: "idle" }, "org.xbmc.kodi"], [{ [KODI]: "off" }, "com.netflix.ninja"], [{ [KODI]: "off", [TV]: "off" }, "org.xbmc.kodi"]] as [Record<string, string>, string][])
      expect((await open(state, app)).subs.filter((m) => m.direct)).toEqual([]);
  });

  it("jiná aplikace a HDMI: název; na HDMI bez tlačítek přehrávání; vypnutá TV bez části", async () => {
    const el = await mount({}, home({ [TV]: "on", [KODI]: "paused" }, "com.netflix.ninja").hass);
    expect(title(el)).toBe("Netflix");
    expect(el.shadowRoot.querySelector('[part="transport"]')).toBeTruthy();
    el.hass = home({ [TV]: "on" }, "org.droidtv.playtv").hass;
    await el.updateComplete;
    expect(title(el)).toBe("Televize nebo HDMI");
    expect(el.shadowRoot.querySelector('[part="transport"]')).toBeNull();
    el.hass = home({ [TV]: "off", [KODI]: "playing" }).hass;
    await el.updateComplete;
    expect(el.shadowRoot.querySelector('[part="playback"]')).toBeNull();
  });

  it("zařízení načtená později než entity: Kodi se najde dodatečně", async () => {
    const h = home({ [TV]: "on", [KODI]: "playing" }, "org.xbmc.kodi", { [KODI]: { media_title: "Jan Žižka" } }).hass as unknown as object;
    const el = await mount({}, { ...h, devices: {} });
    expect(title(el)).not.toBe("Jan Žižka");
    el.hass = h;
    await el.updateComplete;
    expect(title(el)).toBe("Jan Žižka");
  });

  it("televize se zdrojem místo aplikace ukáže zdroj", async () => {
    const el = await mount({ players: [] }, home({ [TV]: "on" }, "", { [TV]: { source: "HDMI 1" } }).hass);
    expect(title(el)).toBe("HDMI 1");
  });

  it("velikost obrázku: v mezích podle umístění, bez volby výchozí", async () => {
    const h = home({ [TV]: "on" }, "com.netflix.ninja").hass;
    const size = async (player: object) => (await mount({ player }, h)).shadowRoot.querySelector(".pl")!.getAttribute("style") ?? "";
    expect(await size({ cover: "top" })).toBe("");
    expect(await size({ cover: "top", cover_size: 45 })).toContain("--_cover:45%");
    expect(await size({ cover_size: 90 })).toContain("--_cover:60%");
  });

  it("hlasitost u přehrávání: sama při skrytém řádku, na kartě jen jednou, mění televizi", async () => {
    const h = home({ [TV]: "on", [KODI]: "playing" }, "org.xbmc.kodi");
    const at = async (c: object) => (await mount(c, h.hass)).shadowRoot;
    expect((await at({})).querySelector(".tctl")).toBeNull();
    const r = await at({ elements: { stepper: false } });
    expect(r.querySelectorAll('[part="stepper"]')).toHaveLength(1);
    (r.querySelector(".tctl .stp") as HTMLButtonElement).click();
    expect(JSON.stringify(h.calls.mock.calls.at(-1))).toContain(TV);
    expect((await at({ elements: { stepper: false }, playback: { volume: false } })).querySelector('[part="stepper"]')).toBeNull();
  });

  it("hlasitost má i televize s nastavením hlasitosti", async () => {
    const el = await mount({}, home({ [TV]: "on" }, "", { [TV]: { supported_features: FEAT | 4, volume_level: 0.2 } }).hass);
    expect(el.shadowRoot.querySelectorAll('[part="stepper"]')).toHaveLength(1);
  });

  it("zjednodušená a minimalistická řeknou, co běží; nic nespadne bez entity", async () => {
    const h = home({ [TV]: "on", [KODI]: "playing" }, "org.xbmc.kodi", { [KODI]: { media_title: "Jan Žižka" } }).hass;
    expect((await mount({ layout: "compact" }, h)).shadowRoot.textContent).toContain("Jan Žižka");
    expect((await mount({ layout: "minimal" }, h)).shadowRoot.querySelector('[part="value"]')?.textContent).toBe("Jan Žižka");
    const loud = home({ [TV]: "on", [KODI]: "playing" }, "org.xbmc.kodi", { [KODI]: { media_title: "Jan Žižka" }, [TV]: { supported_features: FEAT | 4, volume_level: 0.3 } }).hass;
    expect((await mount({ layout: "minimal" }, loud)).shadowRoot.querySelector('[part="value"]')?.textContent).toBe("Jan Žižka");
    const lost = home({ [TV]: "unavailable", [KODI]: "playing" }, "", { [KODI]: { media_title: "Jan Žižka" } }).hass;
    expect((await mount({ layout: "compact" }, lost)).shadowRoot.querySelector('[part="state"]')?.textContent).toBe("Jan Žižka");
    expect((await mount({ layout: "compact" }, home({ [TV]: "unavailable" }).hass)).shadowRoot.querySelector('[part="state"]')?.textContent).toBe("Nedostupné");
    await expect(mount({ entity: undefined }, h)).resolves.toBeTruthy();
    await expect(mount({ entity: "media_player.neni" }, h)).resolves.toBeTruthy();
    await expect(mount({}, undefined)).resolves.toBeTruthy();
  });

  it("editor: krátké sekce, nalezené přehrávače, ruční výběr je převezme", async () => {
    const ed = document.createElement(TV_CARD_EDITOR) as El & { sectionIds(): string[]; config: { players?: unknown }; set(k: string, v: unknown): void };
    ed.hass = home({ [TV]: "on" }).hass;
    ed.setConfig({ type: `custom:${TV_CARD_TYPE}`, entity: TV });
    document.body.append(ed);
    await ed.updateComplete;
    expect(ed.sectionIds()).toEqual(["entity", "content", "screen", "remote", "channels", "guard", "behavior", "values", "appearance", "layout", "advanced"]);
    // Co Vi našlo, má jen fajfku; řádek pro výběr je jen u toho, co chybí (O353).
    const pickIn = () => [...ed.shadowRoot.querySelectorAll(".tvlink")].filter((s) => s.querySelector("select")).map((s) => s.querySelector("b")!.textContent);
    expect(pickIn()).toEqual(["Vstupy (HDMI)"]);
    expect([...ed.shadowRoot.querySelectorAll(".tvlink.ok")].map((x) => x.textContent).join()).toContain(KODI);
    expect(ed.shadowRoot.textContent).not.toContain("Zóny");
    // Ručně zapsané totéž, co by Vi našlo samo, se neukazuje; jiný ovladač ano.
    ed.setConfig({ type: `custom:${TV_CARD_TYPE}`, entity: TV, tv: { remote: "remote.tv_obyvak" } });
    await ed.updateComplete;
    expect(pickIn()).toEqual(["Vstupy (HDMI)"]);
    ed.setConfig({ type: `custom:${TV_CARD_TYPE}`, entity: TV, tv: { remote: "remote.tv_deti" }, players: [{ entity: "media_player.plex" }] });
    await ed.updateComplete;
    expect(pickIn()).toEqual(["Ovládání", "Vstupy (HDMI)", "Kodi: pořad, kanály a program", "YouTube: název a obrázek videa"]);
    expect((ed.shadowRoot.querySelector("details.subsec > vi-entity-picker") as unknown as { value: string }).value).toBe("media_player.plex");
  });
});
