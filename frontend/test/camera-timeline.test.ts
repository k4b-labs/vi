// @vitest-environment happy-dom
// Časová osa záznamů (koment O108): čtení událostí UniFi Protect z názvů v Médiích HA.
import { describe, expect, it, vi } from "vitest";
import { parseProtectTitle } from "../src/parts/camera-events";

const day = new Date(2026, 11, 21).getTime();
const at = (h: number, m: number, s: number) => new Date(2026, 11, 21, h, m, s).getTime();

describe("parseProtectTitle", () => {
  it("čas, délka a druh detekce", () => {
    expect(parseProtectTitle("12/21/26 17:04:39 7s Object Detection - Vehicle", day)).toEqual({ start: at(17, 4, 39), end: at(17, 4, 46), kind: "smart", what: "Vehicle" });
  });
  it("delší událost v minutách a zvuk", () => {
    const e = parseProtectTitle("12/21/26 00:00:58 1m 14s Audio Detection - Bark", day)!;
    expect(e.end - e.start).toBe(74_000);
    expect(e.kind).toBe("audio");
    expect(e.what).toBe("Bark");
  });
  it("pohyb a zvonek bez upřesnění", () => {
    expect(parseProtectTitle("12/21/26 08:00:00 0s Motion Event", day)?.kind).toBe("motion");
    expect(parseProtectTitle("12/21/26 08:00:00 3s Ring Event", day)?.what).toBe("");
  });
  it("12hodinový formát (anglické locale serveru)", () => {
    expect(parseProtectTitle("12/21/2026 08:15:03 PM 5s Motion Event", day)?.start).toBe(at(20, 15, 3));
    expect(parseProtectTitle("12/21/2026 12:01:00 AM 5s Motion Event", day)?.start).toBe(at(0, 1, 0));
  });
  it("nesrozumitelný název = nic", () => {
    expect(parseProtectTitle("Whole Month", day)).toBeUndefined();
  });
});

import { matchCamera } from "../src/parts/camera-events";

describe("matchCamera (UniFi Protect)", () => {
  const items = ["All Cameras", "Pergola", "Domeček", "Zahradní domeček", "Brána"].map((title, i) => ({ title, media_content_id: `media-source://unifiprotect/n:browse:${i}`, can_expand: true }));
  it("podle zařízení", () => {
    const hass = { states: {}, entities: { "camera.unifi_cam_5": { device_id: "d" } }, devices: { d: { name: "Zahradní domeček" } } };
    expect(matchCamera(items, "camera.unifi_cam_5", "Unifi cam 5", hass as never)?.title).toBe("Zahradní domeček");
  });
  it("nejdelší název obsažený v entitě", () => {
    expect(matchCamera(items, "camera.unifi_cam_domecek_low_resolution_channel", "Unifi CAM - Domeček Low resolution channel")?.title).toBe("Domeček");
    expect(matchCamera(items, "camera.x", "Unifi CAM - Zahradní domeček")?.title).toBe("Zahradní domeček");
  });
});

import { protectDay, rawCats, titleCats, type ProtectCamera } from "../src/parts/camera-events";
import { ViCameraTimeline } from "../src/parts/camera-timeline";

const cam: ProtectCamera = { nvr: "n", cam: "c", types: ["smart", "motion"] };
const viDay = {
  events: [
    { id: "a", start: at(8, 0, 0), end: at(8, 0, 9), type: "motion", smart: [] },
    { id: "b", start: at(9, 0, 0), end: at(9, 0, 9), type: "smartDetectZone", smart: ["vehicle", "licensePlate"] },
    { id: "d", start: at(10, 0, 0), end: at(10, 0, 9), type: "smartDetectZone", smart: ["face", "person", "vehicle"] },
  ],
  cut: null,
  first: new Date(2026, 11, 5, 13).getTime(),
  can: ["person", "vehicle", "audio"],
};

describe("druhy událostí (koment O113)", () => {
  it("z integrace Vi", () => {
    expect(rawCats("smartDetectZone", ["licensePlate", "face"])).toEqual(["person", "car"]);
    expect(rawCats("smartAudioDetect", ["alrmBark"])).toEqual(["audio"]);
    expect(rawCats("smartDetectZone", ["neco"])).toEqual(["motion"]);
  });
  it("z názvu v Médiích (vozidlo s barvou a značkou)", () => {
    expect(titleCats("smart", "Black Suv: 1AB2345, Person")).toEqual(["person", "car"]);
    expect(titleCats("audio", "Bark")).toEqual(["audio"]);
  });
});

describe("protectDay (komenty O111, O112)", () => {
  it("integrace Vi: celý den, první den se záznamem, náhled a klip", async () => {
    const calls: Record<string, unknown>[] = [];
    const d = await protectDay({ states: {}, callWS: async (m: Record<string, unknown>) => (calls.push(m), viDay) } as never, cam, "camera.a", day);
    expect(calls).toEqual([{ type: "vi/protect/day", entity: "camera.a", nvr: "n", camera: "c", start: day, end: new Date(2026, 11, 22).getTime() }]);
    expect(d.events[1]).toMatchObject({ id: "media-source://unifiprotect/n:event:b", cats: ["car"], thumb: "/api/unifiprotect/thumbnail/n/b?width=185&height=185" });
    expect(d).toMatchObject({ gap: undefined, fast: true, can: ["person", "car", "audio"], first: viDay.first });
  });
  it("starší integrace: tiše Média HA, chybějící úsek je na konci dne", async () => {
    let asked = 0;
    const hass = {
      states: {},
      callWS: async (m: { type: string; media_content_id?: string }) => {
        if (m.type === "vi/protect/day") {
          asked++;
          throw { code: "unknown_command" };
        }
        const id = m.media_content_id!;
        const n = (x: string, title = "") => ({ media_content_id: x, title, can_expand: /range|browse/.test(x) });
        if (/browse:c:smart$/.test(id)) return { title: "", children: [n(`${id}:recent:1`), n(`${id}:range:2026:12`), n(`${id}:range:2026:11`)] };
        if (/range:2026:11$/.test(id)) return { title: "", children: [n(`${id}:all`), n(`${id}:18`), n(`${id}:9`)] };
        if (/browse:all:smart:/.test(id)) return { title: "TRUNCATED", children: [n("x:event:z", "12/21/26 20:28:00 1s Object Detection - Person")] };
        if (/browse:c:smart:range/.test(id)) return { title: "", children: [n("x:event:1", "12/21/26 07:00:00 1s Object Detection - Vehicle")] };
        return { title: "", children: [] };
      },
    } as never;
    const d = await protectDay(hass, cam, "camera.a", day);
    expect(d.events.map((e) => e.cats)).toEqual([["car"]]);
    expect(d.gap).toEqual({ from: at(20, 28, 0) });
    expect(d.first).toBe(new Date(2026, 10, 9).getTime());
    await protectDay(hass, cam, "camera.a", day);
    expect(asked).toBe(1);
  });
});

describe("filtr na ose", () => {
  if (!customElements.get("vi-camera-timeline")) customElements.define("vi-camera-timeline", ViCameraTimeline);
  it("skryje ostatní druhy a klepnutí přehraje tu správnou událost; legenda a první den", async () => {
    const el = document.createElement("vi-camera-timeline") as ViCameraTimeline;
    const inner = el as unknown as { data: Map<string, unknown>; setWindow: (f: number, t: number) => void; follow: boolean; day: number; from: number; to: number; playEvent: (c: unknown, e: { id: string }) => void; onDown: (e: unknown) => void; onUp: (e: unknown) => void; setDay: (d: number) => void };
    el.cameras = [{ entity: "camera.a", name: "A" }];
    const cats = [["motion"], ["car"], ["person", "car"]] as never[];
    inner.data.set("camera.a", { first: viDay.first, can: new Set(["animal"]), days: new Map([[day, { events: viDay.events.map((e, i) => ({ ...e, kind: "smart", what: "", cats: cats[i], thumb: "/local/x.jpg" })) }]]) });
    inner.from = day;
    inner.to = day + 86_400_000;
    document.body.appendChild(el);
    await el.updateComplete;
    const root = el.shadowRoot!;
    expect(root.querySelectorAll(".track .ev")).toHaveLength(3);
    expect([...root.querySelectorAll(".fil .fn")]).toHaveLength(4);
    expect([...root.querySelectorAll(".legend i")].map((x) => x.className)).toEqual(["person", "car", "animal", "motion"]);
    // Vlastní výběr filtrů (koment O127); legenda ukazuje dál všechny barvy.
    el.filterKinds = ["person", "car"];
    await el.updateComplete;
    expect([...root.querySelectorAll(".fil")]).toHaveLength(2);
    expect(root.querySelectorAll(".legend i")).toHaveLength(4);
    expect(root.querySelector<HTMLInputElement>("input.date")!.min).toBe("2026-12-05");
    root.querySelector<HTMLButtonElement>(".fil.person")!.click();
    await el.updateComplete;
    expect([...root.querySelectorAll(".track .ev")].map((x) => x.className)).toEqual(["ev person"]);
    const played: string[] = [];
    inner.playEvent = (_c, e) => void played.push(e.id);
    const path = [{ dataset: { ev: "d" } }, { dataset: { cam: "0" } }];
    const ev = { button: 0, pointerId: 1, clientX: 5, clientY: 5, type: "pointerup", composedPath: () => path, currentTarget: el };
    inner.onDown(ev);
    inner.onUp(ev);
    expect(played).toEqual(["d"]);
    inner.setDay(new Date(2026, 10, 1).getTime());
    expect(inner.day).toBe(new Date(2026, 11, 5).getTime());
    // Tažením do jiného dne se změní den v tlačítku, dál než do prvního záznamu to nejde (koment O124).
    const d10 = new Date(2026, 11, 10).getTime();
    inner.setWindow(d10 - 3_600_000, d10 + 3 * 3_600_000);
    expect(inner.day).toBe(d10);
    inner.setWindow(d10 - 4 * 3_600_000, d10);
    expect(inner.day).toBe(new Date(2026, 11, 9).getTime());
    inner.setWindow(0, 3_600_000);
    expect(inner.from).toBe(new Date(2026, 11, 5).getTime());
    // Teď zhasne až po větším posunu zpět (koment O123).
    const n = Date.now() + 300_000;
    inner.setWindow(n - 3 * 3_600_000, n);
    expect(inner.follow).toBe(true);
    inner.setWindow(n - 4 * 3_600_000, n - 3_600_000);
    expect(inner.follow).toBe(false);
    el.remove();
  });
});

describe("osa krátce po půlnoci", () => {
  it("dnešek ukáže i večer předchozího dne a po půlnoci přejde na nový den", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    try {
      // Jiný rok: předchozí test vypnul dotazy na integraci Vi na 5 minut.
      vi.setSystemTime(new Date(2027, 0, 21, 23, 59, 50));
      const eve = new Date(2027, 0, 21).getTime();
      const next = new Date(2027, 0, 22).getTime();
      const asked: number[] = [];
      const hass = {
        states: {},
        callWS: async (m: { type: string; start?: number; media_content_id?: string }) => {
          if (m.type === "vi/protect/day") {
            asked.push(m.start!);
            return { events: [{ id: `e${m.start}`, start: m.start! + (m.start === next ? 60_000 : 23 * 3_600_000), end: m.start! + (m.start === next ? 70_000 : 23 * 3_600_000 + 9_000), type: "motion", smart: [] }], cut: null, first: null, can: [] };
          }
          const id = m.media_content_id ?? "";
          const d = (i: string, title: string, children?: unknown[]) => ({ media_content_id: i, title, can_expand: true, children });
          const n = "media-source://unifiprotect/pn";
          if (id === "media-source://") return d("", "", [d(n, "UniFi Protect")]);
          if (id === n) return d(id, "", [d(`${n}:browse:c1`, "Brana")]);
          return d(id, "", id.endsWith(":c1") ? [d(`${id}:motion`, "")] : []);
        },
      };
      const el = document.createElement("vi-camera-timeline") as ViCameraTimeline;
      const inner = el as unknown as { eventsOf: (c: unknown) => { id: string }[]; day: number; from: number };
      el.cameras = [{ entity: "camera.brana_pul", name: "Brana" }];
      el.hass = hass as never;
      document.body.appendChild(el);
      await el.updateComplete;
      vi.advanceTimersByTime(5 * 60_000);
      for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 5));
      expect(inner.day).toBe(next);
      expect(inner.from).toBeLessThan(next);
      expect(asked).toContain(eve);
      expect(inner.eventsOf(el.cameras[0]).map((e) => e.id.split(":").pop())).toEqual([`e${eve}`, `e${next}`]);
      el.remove();
    } finally {
      vi.useRealTimers();
    }
  });
});

import { cameraSensors, frigateCat, recordingCamera, reolinkCats } from "../src/parts/camera-events";

describe("další zdroje osy (koment O129)", () => {
  const hassOf = (states: object, callWS: (m: Record<string, unknown>) => unknown, entities = {}) => ({ states, entities, callWS: async (m: Record<string, unknown>) => callWS(m) }) as never;
  it("jména osob z UniFi Protect", async () => {
    // Předchozí test na 5 minut vypnul dotazy na integraci.
    const clock = vi.spyOn(Date, "now").mockReturnValue(new Date(2027, 0, 10).getTime());
    const d = await protectDay(hassOf({}, () => ({ ...viDay, events: [{ ...viDay.events[2], who: ["Jana"] }, viDay.events[0]] })), { ...cam, nvr: "jmena" }, "camera.a", new Date(2027, 0, 9).getTime());
    clock.mockRestore();
    expect(d.events.map((e) => e.who)).toEqual([["Jana"], undefined]);
  });
  it("Frigate: kamera podle entity, události, jméno a stránkování", async () => {
    const asked: Record<string, unknown>[] = [];
    const t0 = day / 1000;
    const hass = hassOf({ "camera.f": { attributes: { client_id: "fr", camera_name: "zadni" } } }, (m) => {
      asked.push(m);
      if (m.type === "frigate/recordings/summary") return JSON.stringify([{ day: "2026-12-20" }, { day: "2026-12-11" }]);
      return JSON.stringify([
        { id: "1", label: "person", sub_label: ["Jana", 0.8], start_time: t0 + 100, end_time: t0 + 110 },
        { id: "2", label: "dog", sub_label: null, start_time: t0 + 50, end_time: t0 + 60 },
      ]);
    });
    const c = (await recordingCamera(hass, "camera.f", "Zadní"))!;
    expect(c).toMatchObject({ src: "frigate", nvr: "fr", cam: "zadni" });
    const d = await protectDay(hass, c, "camera.f", day);
    expect(d.events.map((e) => [e.cats[0], e.who?.[0], e.thumb])).toEqual([["animal", undefined, "/api/frigate/fr/thumbnail/2"], ["person", "Jana", "/api/frigate/fr/thumbnail/1"]]);
    expect(d.first).toBe(new Date(2026, 11, 11).getTime());
    expect(asked[0]).toMatchObject({ type: "frigate/events/get", instance_id: "fr", cameras: ["zadni"], after: t0 });
    expect(["bus", "bark", "amazon", "umbrella"].map(frigateCat)).toEqual(["car", "audio", "package", "motion"]);
  });
  it("Reolink: soubory dne z Médií, průběžný záznam jen k přehrání", async () => {
    const R = "media-source://reolink";
    const hass = hassOf({}, (m) => {
      const id = String(m.media_content_id);
      const n = (x: string, title: string, can_expand = true) => ({ media_content_id: x, title, can_expand });
      if (id === "media-source://") return { children: [n(R, "Reolink")] };
      if (id === R) return { children: [n(`${R}/CAM|ab|0`, "Dvůr")] };
      if (id === `${R}/CAM|ab|0`) return { children: [n(`${R}/RES|ab|0|sub`, "Low"), n(`${R}/RES|ab|0|main`, "High")] };
      if (id === `${R}/DAY|ab|0|sub|2026|12|21`) return { children: [n(`${R}/EVE|x`, "Person"), n(`${R}/FILE|ab|0|sub|a.mp4|20261221080000|20261221080020`, "08:00:00 0:00:20 Motion Person", false), n(`${R}/FILE|ab|0|sub|b.mp4|20261221090000|20261221090500`, "09:00:00 0:05:00 Timer", false)] };
      return undefined;
    });
    const c = (await recordingCamera(hass, "camera.dvur", "Dvůr"))!;
    expect(c).toMatchObject({ src: "reolink", nvr: "ab", cam: "0", stream: "sub" });
    const d = await protectDay(hass, c, "camera.dvur", day);
    expect(d.events.map((e) => [e.start, e.cats])).toEqual([[at(8, 0, 0), ["person"]]]);
    expect(d.clips).toHaveLength(2);
    expect(reolinkCats("08:00:00 0:00:20 Motion")).toEqual(["motion"]);
  });
  it("jen čidla: události z historie, čidla ze stejného zařízení", async () => {
    const states = { "binary_sensor.a_person": { attributes: {} }, "binary_sensor.b": { attributes: { device_class: "motion" } }, "binary_sensor.c": { attributes: { device_class: "battery" } } };
    const hass = hassOf(states, (m) => (m.type === "history/history_during_period" ? { "binary_sensor.a_person": [{ s: "off", lu: day / 1000 }, { s: "on", lu: at(8, 0, 0) / 1000 }, { s: "on", lu: at(8, 0, 3) / 1000 }, { s: "off", lu: at(8, 0, 9) / 1000 }] } : undefined), { "camera.x": { device_id: "d" }, "binary_sensor.b": { device_id: "d" }, "binary_sensor.c": { device_id: "d" } });
    const ids = cameraSensors(hass, "camera.x", ["binary_sensor.a_person", undefined, ""]);
    expect(ids).toEqual(["binary_sensor.a_person", "binary_sensor.b"]);
    const c = (await recordingCamera(hass, "camera.x", "X", undefined, ids))!;
    const d = await protectDay(hass, c, "camera.x", day);
    expect(d.events).toHaveLength(1);
    expect(d.events[0]).toMatchObject({ start: at(8, 0, 0), end: at(8, 0, 9), cats: ["person"] });
    expect(await recordingCamera(hass, "camera.y", "Y")).toBeUndefined();
  });
});

describe("výběr osob na ose (koment O129)", () => {
  it("jméno zúží filtr Osoba, zrušení filtru jméno zapomene", async () => {
    const el = document.createElement("vi-camera-timeline") as ViCameraTimeline;
    el.cameras = [{ entity: "camera.a", name: "A" }];
    const inner = el as unknown as { data: Map<string, unknown>; from: number; to: number; whoOpen: boolean; pickWho: Set<string> };
    const e = (id: string, h: number, cats: string[], who?: string[]) => ({ id, start: at(h, 0, 0), end: at(h, 0, 9), kind: "smart", what: "", cats, who });
    inner.data.set("camera.a", { can: new Set(), days: new Map([[day, { events: [e("a", 8, ["person"], ["Jana"]), e("b", 9, ["person"], ["Petr"]), e("c", 10, ["person"]), e("d", 11, ["car"])] }]]) });
    inner.from = day;
    inner.to = day + 86_400_000;
    inner.whoOpen = true;
    document.body.appendChild(el);
    await el.updateComplete;
    const root = el.shadowRoot!;
    const names = () => [...root.querySelectorAll<HTMLButtonElement>("[part=camera-timeline-people] button")];
    expect(names().map((b) => b.textContent)).toHaveLength(3);
    names()[1].click();
    await el.updateComplete;
    expect(root.querySelectorAll(".track .ev")).toHaveLength(1);
    expect(root.querySelector(".fil.person .fn")!.textContent).toBe("Person");
    root.querySelector<HTMLButtonElement>(".fil.person")!.click();
    await el.updateComplete;
    expect(inner.pickWho.size).toBe(0);
    expect(names()).toHaveLength(0);
    // Vše schová lištu jmen, i když žádné jméno vybrané není.
    inner.whoOpen = true;
    await el.updateComplete;
    expect(names()).toHaveLength(3);
    root.querySelector<HTMLButtonElement>("[part=camera-timeline-filters] button")!.click();
    await el.updateComplete;
    expect(names()).toHaveLength(0);
    expect(root.querySelectorAll(".track .ev")).toHaveLength(4);
    // Vlastní pořadí filtrů (koment O132).
    el.filterKinds = ["car", "person"];
    await el.updateComplete;
    expect([...root.querySelectorAll(".fil")].map((x) => x.classList[2])).toEqual(["car", "person"]);
  });
});
