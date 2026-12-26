import { describe, expect, it, vi } from "vitest";
import { ChannelList, current, filterChannels, programmeShare, type Channel } from "../src/parts/channels";
import { screenLabel } from "../src/parts/tv-remote";

const list: Channel[] = [
  { id: 1, number: 1, name: "ČT1 HD", last: "2026-12-24", groups: [2], now: { title: "Mrazík", start: 0, end: 100 }, next: { title: "Zprávy", start: 100, end: 200 } },
  { id: 2, number: 2, name: "Nova HD", last: "1970-01-01", groups: [], now: null, next: null },
  { id: 3, number: 11, name: "Déčko", last: "2026-12-25", groups: [2], now: { title: "Večerníček", start: 50, end: 70 } },
];

describe("seznam kanálů z Kodi (25. 12. 2026)", () => {
  it("poloha pořadu", () => {
    expect(programmeShare(list[0].now, 25)).toBe(0.25);
    expect(programmeShare(list[0].now, 500)).toBe(1);
    expect(programmeShare({ title: "x" }, 5)).toBeUndefined();
  });

  it("po konci pořadu platí další", () => {
    expect(current(list[0], 150).now?.title).toBe("Zprávy");
    expect(current(list[0], 250).now).toBeUndefined();
    expect(current(list[1], 5).now).toBeUndefined();
  });

  it("hledání a skupiny", () => {
    const f = (o: object) => filterChannels(list, { now: 10, ...o }).map((c) => c.id);
    expect(f({ query: "vecer" })).toEqual([3]);
    expect(f({ query: "ct1" })).toEqual([1]);
    expect(f({ query: "1" })).toEqual([1]);
    expect(f({ group: 2 })).toEqual([1, 3]);
    expect(f({ group: "recent" })).toEqual([3, 1]);
  });

  it("starší integrace seznam nezná: jen vysvětlení", async () => {
    const l = new ChannelList(() => undefined);
    const callWS = vi.fn().mockRejectedValue({ code: "unknown_command" });
    const hass = { callWS, states: { "media_player.kodi": { state: "off" } } } as never;
    l.sync(hass, "media_player.kodi");
    await new Promise((r) => setTimeout(r, 0));
    const out = l.render({ cfg: {}, hass, host: {} as never, t: (k) => k, running: false, ask: async () => true });
    expect(JSON.stringify(out.values)).toContain("audio.ch_restart");
    l.stop();
  });

  it("obrazovka TV: živé vysílání, známá i neznámá aplikace", () => {
    const t = (k: string) => k;
    expect(screenLabel(["org.droidtv.playtv", "org.droidtv.playtv"], t)).toBe("audio.app_tv");
    expect(screenLabel([undefined, "com.netflix.ninja"], t)).toBe("Netflix");
    expect(screenLabel(["com.neco.tv"], t)).toBe("audio.app_other");
    expect(screenLabel([undefined, ""], t)).toBeUndefined();
  });
});
