// @vitest-environment happy-dom
// Regression tests for the review review round.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViLockCard } from "../src/cards/vi-lock-card";
import * as popup from "../src/parts/popup";
import { render } from "lit";
import { renderActionItemEditor } from "../src/editor/action-item-editor";
import type { ActionItem } from "../src/core/entity-actions";
import { ViCameraView } from "../src/parts/camera-view";
import { UndoController } from "../src/parts/undo";
import { MediaBrowser } from "../src/parts/playback";
import { showPopupDef } from "../src/parts/popup-router";
import { ViCoverCard } from "../src/cards/vi-cover-card";
import { ViCameraView as _V } from "../src/parts/camera-view";

const def = (n: string, c: CustomElementConstructor) => customElements.get(n) ?? customElements.define(n, c);
def("vi-lock-card", ViLockCard);
def("vi-icon", class extends HTMLElement {});
def("vi-cover-card", ViCoverCard);
afterEach(() => { document.body.innerHTML = ""; vi.restoreAllMocks(); });
const st = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes });
const mkHass = (list: ReturnType<typeof st>[]) => ({ language: "en", states: Object.fromEntries(list.map((s) => [s.entity_id, s])), entities: {}, devices: {}, callService: vi.fn(async () => undefined), callWS: vi.fn(async () => ({})) });
async function mount(tag: string, cfg: Record<string, unknown>, hass: any) {
  const el = document.createElement(tag) as any;
  el.hass = hass;
  el.setConfig({ type: `custom:${tag}`, ...cfg });
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}


describe("part 1", () => {
  it("camera view: a finished old live request does not release the key of a newer one", async () => {
    def("vi-camera-view", ViCameraView);
    vi.spyOn(HTMLVideoElement.prototype, "canPlayType").mockReturnValue("maybe");
    const answers: ((v: unknown) => void)[] = [];
    const hass = mkHass([st("camera.a", "idle", { supported_features: 2, entity_picture: "/x?token=t", access_token: "t" }), st("camera.b", "idle", { supported_features: 2, entity_picture: "/y?token=t", access_token: "t" })]);
    (hass as any).callWS = vi.fn(() => new Promise((r) => answers.push(r)));
    const el = document.createElement("vi-camera-view") as any;
    el.hass = hass; el.entity = "camera.a"; el.live = true; el.stream = "hls";
    document.body.appendChild(el);
    await el.updateComplete;
    el.visible = true;
    const p1 = el.startLive();
    el.entity = "camera.b"; void el.startLive();
    el.entity = "camera.a"; void el.startLive();
    const key = el.liveKey();
    answers[0]({ url: "/old" });
    await p1;
    expect(el.starting).toBe(key);
  });
  it("playback: an empty search does not cancel folder loading", async () => {
    const b: any = new MediaBrowser(() => undefined);
    b.entity = "media_player.a";
    let answer!: (v: unknown) => void;
    const hass: any = { callWS: vi.fn(() => new Promise((r) => { answer = r; })) };
    const loading = b.load(hass);
    b.query = "";
    await b.search(hass);
    answer({ response: { "media_player.a": { title: "root", media_class: "directory", media_content_id: "r", media_content_type: "t", children: [], can_expand: true } } });
    await loading;
    expect(b.stack.length).toBe(1);
  });
});

describe("part 1 history", () => {
  it("HistoryLoader: emptying the list invalidates a running request", async () => {
    const { HistoryLoader } = await import("../src/core/history");
    let answer!: (v: unknown) => void;
    const hass = { states: {}, callWS: vi.fn(() => new Promise((r) => { answer = r; })) } as any;
    const l: any = new HistoryLoader(() => undefined);
    l.update(hass, [{ id: "sensor.z" }], 24);
    l.update(hass, [], 24);
    answer({ "sensor.z": [{ s: "1", lu: 1000 }] });
    await new Promise((r) => setTimeout(r, 0));
    expect(l.data.size).toBe(0);
  });
});

describe("part 2 cover", () => {
  const lockOpen = [{ entity: "binary_sensor.x", state: "on", block: "open" }];
  it("undo of a position respects the direction lock", async () => {
    const hass = mkHass([st("binary_sensor.x", "on"), st("cover.a", "closed", { supported_features: 15, current_position: 0 })]);
    const el = await mount("vi-cover-card", { entity: "cover.a", lock: lockOpen }, hass);
    await el.applyCoverUndo({ "cover.a": { current_position: 100 } });
    expect(hass.callService).not.toHaveBeenCalled();
  });
  it("a newer preset invalidates a running undo (no stale tilt queued)", async () => {
    const hass = mkHass([st("cover.a", "closed", { supported_features: 255, current_position: 0 })]);
    let done!: () => void;
    hass.callService = vi.fn(() => new Promise<void>((r) => { done = r; }));
    const el = await mount("vi-cover-card", { entity: "cover.a" }, hass);
    const p = el.applyCoverUndo({ "cover.a": { current_position: 30, current_tilt_position: 50 } });
    el.presetApplied({ tilt: 70 });
    done();
    await p;
    expect(el.pendingTilt.map((x: any) => x.value)).toEqual([70]);
  });
});

describe("part 2 small fixes", () => {
  it("chargerPhase: only the plain ready_to_charge state means disconnected", async () => {
    const { chargerPhase } = await import("../src/cards/vi-charger-card");
    expect(chargerPhase("connected_ready_to_charge")).toBe("connected");
    expect(chargerPhase("ready_to_charge")).toBe("disconnected");
  });
  it("wasteDays: trailing dot is fine, a decimal is not read as a whole number", async () => {
    const { wasteDays } = await import("../src/cards/vi-calendar-card");
    expect(wasteDays("svoz za 3.")).toBe(3);
    expect(wasteDays("svoz za 3,5 dne")).toBeUndefined();
  });
  it("car card: a prototype key as layout does not break setConfig", async () => {
    const { ViCarCard } = await import("../src/cards/vi-car-card");
    customElements.get("vi-car-card") ?? customElements.define("vi-car-card", ViCarCard);
    await expect(mount("vi-car-card", { entity: "sensor.car", layout: "constructor" }, mkHass([st("sensor.car", "x")]))).resolves.toBeTruthy();
  });
});

describe("part 2 entities", () => {
  it("bulk toggle shows the card text and the own warning of a row", async () => {
    const { ViEntitiesCard } = await import("../src/cards/vi-entities-card");
    customElements.get("vi-entities-card") ?? customElements.define("vi-entities-card", ViEntitiesCard);
    const hass = mkHass([st("switch.a", "off"), st("switch.b", "off")]);
    const el = await mount("vi-entities-card", { name: "X", confirm: { turn_on: "CARD-TEXT" }, rows: [{ entity: "switch.a", confirm: { turn_on: "ROW-WARNING" } }, { entity: "switch.b" }] }, hass);
    const gate = vi.spyOn(el, "confirmGate").mockResolvedValue(false);
    await el.togglePower();
    const shown = String(gate.mock.calls[0][0]);
    expect(shown).toContain("CARD-TEXT");
    expect(shown).toContain("ROW-WARNING");
  });
});

describe("part 4", () => {
  it("ventilation: a boost read started before Boost start does not overwrite the result", async () => {
    const { ViVentilationCard } = await import("../src/cards/vi-ventilation-card");
    customElements.get("vi-ventilation-card") ?? customElements.define("vi-ventilation-card", ViVentilationCard);
    const hass = mkHass([st("fan.v", "on", { preset_modes: ["boost", "auto"] }), st("switch.b", "off")]);
    const answers: Record<string, (v: unknown) => void> = {};
    (hass as any).callWS = vi.fn((m: any) => new Promise((r) => { answers[m.type] = r; }));
    const el = await mount("vi-ventilation-card", { entity: "fan.v", boost_entity: "switch.b" }, hass);
    el.boostFetched = 0;
    el.boostRefresh();
    const start = el.boostStart(30);
    answers["vi/boost/start"]({ timers: { "switch.b": { end: Date.now() / 1000 + 1800, minutes: 30 } }, now: Date.now() / 1000 });
    await start;
    answers["vi/boost/get"]({ timers: {}, now: Date.now() / 1000 });
    await new Promise((r) => setTimeout(r, 0));
    expect(Object.keys(el.boostEnds)).toEqual(["switch.b"]);
  });
});

describe("part 4 notify", () => {
  const mkNotify = async (hass: any) => {
    const { ViNotifyCard } = await import("../src/cards/vi-notify-card");
    customElements.get("vi-notify-card") ?? customElements.define("vi-notify-card", ViNotifyCard);
    return mount("vi-notify-card", {}, hass);
  };
  it("a message of an unsubscribed subscription does not overwrite the new list", async () => {
    let cb!: (m: unknown) => void;
    const hass: any = { language: "en", states: {}, entities: {}, devices: {}, user: { is_admin: true }, callWS: async () => ({ issues: [] }), connection: { subscribeMessage: async (f: (m: unknown) => void) => { cb = f; return async () => undefined; } }, callService: async () => undefined };
    const el = await mkNotify(hass);
    await new Promise((r) => setTimeout(r, 0));
    const oldCb = cb;
    el.stopSub();
    oldCb({ type: "current", notifications: { x: { notification_id: "x", title: "stale", message: "m" } } });
    expect(el.notes.has("x")).toBe(false);
  });
  it("a failed older repairs request does not wipe a newer result", async () => {
    const calls: { ok: (v: unknown) => void; fail: () => void }[] = [];
    const hass: any = { language: "en", states: {}, entities: {}, devices: {}, user: { is_admin: true }, callWS: () => new Promise((ok, fail) => calls.push({ ok, fail: () => fail(new Error("x")) })), connection: { subscribeMessage: async () => async () => undefined }, callService: async () => undefined };
    const el = await mkNotify(hass);
    const p2 = el.loadRepairs();
    calls[1].ok({ issues: [{ domain: "a", issue_id: "b" }] });
    await p2;
    calls[0].fail();
    await new Promise((r) => setTimeout(r, 0));
    expect(el.repairs.length).toBe(1);
  });
});

describe("part 4 curve and mode", () => {
  it("curve: a confirmed optimistic value is dropped and does not reappear", async () => {
    const { curveNow, curveStep } = await import("../src/cards/vi-heating-curve-card");
    const host: any = { key: {}, hass: mkHass([st("number.s", "20", { min: 0, max: 40 })]), t: (k: string) => k, requestUpdate: vi.fn() };
    const c: any = { mode: "slope", slope: "number.s" };
    await curveStep(host, c, curveNow(host, c).values, () => undefined, vi.fn(), "slope", 1);
    host.hass = mkHass([st("number.s", "20.1", { min: 0, max: 40 })]);
    expect(curveNow(host, c).values.slope).toBe(20.1);
    host.hass = mkHass([st("number.s", "23", { min: 0, max: 40 })]);
    expect(curveNow(host, c).values.slope).toBe(23);
  });
  it("curve: quick steps keep a single redraw timer", async () => {
    const { curveNow, curveStep } = await import("../src/cards/vi-heating-curve-card");
    vi.useFakeTimers();
    const host: any = { key: {}, hass: mkHass([st("number.s", "1", { min: 0, max: 40 })]), t: (k: string) => k, requestUpdate: vi.fn() };
    const c: any = { mode: "slope", slope: "number.s" };
    for (let i = 0; i < 3; i++) await curveStep(host, c, curveNow(host, c).values, () => undefined, vi.fn(), "slope", 1);
    host.requestUpdate.mockClear();
    vi.advanceTimersByTime(6000);
    vi.useRealTimers();
    expect(host.requestUpdate).toHaveBeenCalledTimes(1);
  });
});

describe("round 2 small", () => {
  it("chargerPhase ignores surrounding spaces", async () => {
    const { chargerPhase } = await import("../src/cards/vi-charger-card");
    expect(chargerPhase("ready to charge ")).toBe(chargerPhase("ready to charge"));
    expect(chargerPhase(" ready to charge ")).toBe("disconnected");
  });
  it("notify: counters of removed ids are pruned after the update", async () => {
    const { ViNotifyCard } = await import("../src/cards/vi-notify-card");
    customElements.get("vi-notify-card") ?? customElements.define("vi-notify-card", ViNotifyCard);
    const hass: any = { language: "en", states: {}, entities: {}, devices: {}, user: { is_admin: true }, callWS: async () => ({ issues: [] }), connection: { subscribeMessage: async () => async () => undefined }, callService: async () => undefined };
    const el = await mount("vi-notify-card", {}, hass);
    const many = Object.fromEntries(Array.from({ length: 301 }, (_, i) => [`n${i}`, { notification_id: `n${i}`, title: "t", message: "m" }]));
    el.applyNotes({ type: "current", notifications: many });
    expect(el.evSeq.size).toBe(301);
    el.applyNotes({ type: "current", notifications: {} });
    expect(el.evSeq.size).toBe(0);
  });
});

describe("round 2 curve timer", () => {
  it("curve: the first unconfirmed step still redraws at its own expiry after a step in another row", async () => {
    const { curveNow, curveStep } = await import("../src/cards/vi-heating-curve-card");
    vi.useFakeTimers();
    const host: any = { key: {}, hass: mkHass([st("number.s", "1", { min: 0, max: 40 }), st("number.c", "1", { min: 0, max: 40 })]), t: (k: string) => k, requestUpdate: vi.fn() };
    const c: any = { mode: "slope", slope: "number.s", correction: "number.c" };
    await curveStep(host, c, curveNow(host, c).values, () => undefined, vi.fn(), "slope", 1);
    vi.advanceTimersByTime(4000);
    await curveStep(host, c, curveNow(host, c).values, () => undefined, vi.fn(), "correction", 1);
    host.requestUpdate.mockClear();
    vi.advanceTimersByTime(1200);   // 5,2 s od prvního kroku
    const early = host.requestUpdate.mock.calls.length;
    vi.advanceTimersByTime(6000);
    vi.useRealTimers();
    expect(early).toBeGreaterThanOrEqual(1);
  });
});


describe("second review round", () => {
  it("camera view: a stale HLS error does not disable HLS for the newer request", async () => {
    def("vi-camera-view", ViCameraView);
    vi.spyOn(HTMLVideoElement.prototype, "canPlayType").mockReturnValue("maybe");
    const rejects: ((e: unknown) => void)[] = [];
    const answers: ((v: unknown) => void)[] = [];
    const hass = mkHass([st("camera.q", "idle", { supported_features: 2, entity_picture: "/x?token=t", access_token: "t" })]);
    (hass as any).callWS = vi.fn(() => new Promise((res, rej) => { answers.push(res); rejects.push(rej); }));
    const el = document.createElement("vi-camera-view") as any;
    el.hass = hass; el.entity = "camera.q"; el.live = true; el.stream = "hls";
    document.body.appendChild(el);
    await el.updateComplete;
    el.visible = true;
    const p1 = el.startLive();
    el.starting = "";
    const p2 = el.startLive();
    rejects[0](new Error("old"));
    await p1;
    answers[1]({ url: "/new" });
    await p2;
    el.starting = "";
    void el.startLive();
    expect(hass.callWS).toHaveBeenCalledTimes(3);   // HLS se zkouší znovu
  });
  it("undo: changes of two different covers are two records", async () => {
    const hass = mkHass([st("cover.a", "open", { supported_features: 15, current_position: 50 }), st("cover.b", "open", { supported_features: 15, current_position: 60 })]);
    const el = await mount("vi-cover-card", { entity: "cover.a", undo: 10 }, hass);
    el.snapshot(["cover.a"]);
    el.snapshot(["cover.b"]);
    expect(el.cvUndo.live().length).toBe(2);
  });
  it("group slider: a lock blocks a target whose own direction is locked", async () => {
    const hass = mkHass([st("cover.b", "open", { supported_features: 15, current_position: 80 }), st("cover.a", "open", { supported_features: 15, current_position: 20 }), st("binary_sensor.x", "on")]);
    const el = await mount("vi-cover-card", { entity: "cover.b", covers: [{ entity: "cover.a" }], lock: [{ entity: "binary_sensor.x", state: "on", block: "open" }] }, hass);
    await el.setNumber("cover.b", "slider", 50);
    expect(hass.callService).not.toHaveBeenCalled();
  });
  it("sensitive confirmation follows a group inside a group", async () => {
    const hass = mkHass([st("cover.g1", "open", { supported_features: 15, entity_id: ["cover.g2"] }), st("cover.g2", "open", { supported_features: 15, entity_id: ["cover.x"] }), st("cover.x", "open", { supported_features: 15, device_class: "garage" })]);
    const el = await mount("vi-cover-card", { entity: "cover.g1" }, hass);
    el.tokenValue = (k: string) => (k === "confirm-sensitive" ? "always" : "");
    const gate = vi.spyOn(el, "confirmGate").mockResolvedValue(true);
    await el.confirmMove("cover.g1", "open", "G", "closed");
    expect(typeof gate.mock.calls[0]?.[0]).toBe("string");
  });
  it("action item editor keeps a chosen option when the new entity has no options loaded", async () => {
    const { changeEntity } = await import("../src/editor/action-item-editor");
    const hass: any = { states: { "select.b": st("select.b", "unavailable") } };
    expect(changeEntity({ type: "entity", entity: "select.a", option: "Eco" } as any, "select.b", hass).option).toBe("Eco");
    const hass2: any = { states: { "select.b": st("select.b", "x", { options: ["On"] }) } };
    expect(changeEntity({ type: "entity", entity: "select.a", option: "Eco" } as any, "select.b", hass2).option).toBeUndefined();
  });
});


describe("review after the first release", () => {
  const ctl = () => {
    const c: any = new UndoController({ addController() {}, requestUpdate() {} } as any, () => ({ id: "u", t: (k: string) => k, apply: async () => undefined }) as any);
    return c;
  };
  const rec = (c: any, ids: string[]) => c.push({ key: "pos", label: "x", text: "x", states: Object.fromEntries(ids.map((i) => [i, { current_position: 1 }])), attrs: ["current_position"] }, 10);
  it("undo: a group and then one of its members are two records", () => {
    const c = ctl();
    rec(c, ["a", "b"]);
    rec(c, ["a"]);
    expect(c.live().length).toBe(2);
  });
  it("undo: {a,b} then {a} then {a,b} does not merge over the newer record", () => {
    const c = ctl();
    rec(c, ["a", "b"]);
    rec(c, ["a"]);
    rec(c, ["a", "b"]);
    expect(c.live().length).toBe(3);
  });
  it("camera detection disabled by a card is not brought back by the cached dashboard", async () => {
    const cam = await import("../src/cards/vi-camera-card");
    def("vi-camera-card", cam.ViCameraCard);
    cam._resetDetect();
    const cfg = { type: "custom:vi-camera-card", entity: "camera.v", detections: ["binary_sensor.p"], detect_popup: { close_after: 5 } };
    const off = mkHass([st("camera.v", "idle"), st("binary_sensor.p", "off")]);
    (off as any).callWS = async () => ({ views: [{ cards: [cfg] }] });
    const on = mkHass([st("camera.v", "idle"), st("binary_sensor.p", "on")]);
    (on as any).callWS = (off as any).callWS;
    await cam._checkDetect(off);
    cam._registerDetect({ ...cfg, detect_popup: false } as never);
    await cam._checkDetect(on);
    expect(popup.isPopupOpen("vi-camera-detect-camera.v")).toBe(false);
    cam._resetDetect();
  });
  it("group slider: the lock follows the members of a native group", async () => {
    const hass = mkHass([st("cover.g", "open", { supported_features: 15, current_position: 50, entity_id: ["cover.m1", "cover.m2"] }), st("cover.m1", "open", { supported_features: 15, current_position: 80 }), st("cover.m2", "open", { supported_features: 15, current_position: 20 }), st("binary_sensor.x", "on")]);
    const el = await mount("vi-cover-card", { entity: "cover.g", lock: [{ entity: "binary_sensor.x", state: "on", block: "open" }] }, hass);
    await el.setNumber("cover.g", "slider", 50);
    expect(hass.callService).not.toHaveBeenCalled();
  });
  it("action item editor: a media player keeps its option, a select drops an unknown one", async () => {
    const { changeEntity } = await import("../src/editor/action-item-editor");
    const hass: any = { states: { "media_player.b": st("media_player.b", "on", { source_list: ["TV"] }) } };
    expect(changeEntity({ type: "entity", entity: "media_player.a", option: "Radio" } as any, "media_player.b", hass).option).toBe("Radio");
  });
});


describe("review of the supplement", () => {
  it("camera detection: a freshly loaded dashboard configuration applies again after a card disabled it", async () => {
    const cam = await import("../src/cards/vi-camera-card");
    def("vi-camera-card", cam.ViCameraCard);
    cam._resetDetect();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-16T10:00:00Z"));
    const cfg = { type: "custom:vi-camera-card", entity: "camera.v", detections: ["binary_sensor.p"], detect_popup: { close_after: 5 } };
    const mkH = (state: string) => { const h: any = mkHass([st("camera.v", "idle"), st("binary_sensor.p", state)]); h.callWS = async () => ({ views: [{ cards: [cfg] }] }); return h; };
    await cam._checkDetect(mkH("off"));
    cam._registerDetect({ ...cfg, detect_popup: false } as never);   // druhá stránka: karta téže kamery bez hlídání
    vi.setSystemTime(new Date("2026-12-16T10:00:20Z"));              // cache dashboardu vypršela
    await cam._checkDetect(mkH("off"));                               // čerstvá konfigurace obsahuje kartu se zapnutým hlídáním
    await cam._checkDetect(mkH("on"));
    vi.useRealTimers();
    expect(popup.isPopupOpen("vi-camera-detect-camera.v")).toBe(true);
    popup.closePopup("vi-camera-detect-camera.v");
    cam._resetDetect();
  });
  it("camera view: an old HLS error of another player does not disable HLS after a newer success", async () => {
    def("vi-camera-view", ViCameraView);
    vi.spyOn(HTMLVideoElement.prototype, "canPlayType").mockReturnValue("maybe");
    const mkView = async () => {
      const hass = mkHass([st("camera.z", "idle", { supported_features: 2, entity_picture: "/x?token=t", access_token: "t" })]);
      const calls: { ok: (v: unknown) => void; fail: (e: unknown) => void }[] = [];
      (hass as any).callWS = vi.fn(() => new Promise((ok, fail) => calls.push({ ok, fail })));
      const el = document.createElement("vi-camera-view") as any;
      el.hass = hass; el.entity = "camera.z"; el.live = true; el.stream = "hls";
      document.body.appendChild(el);
      await el.updateComplete;
      el.visible = true;
      return { el, hass, calls };
    };
    const a = await mkView();
    const b = await mkView();
    const pa = a.el.startLive();
    await new Promise((r) => setTimeout(r, 5));
    const pb = b.el.startLive();
    b.calls[0].ok({ url: "/hls" });
    await pb;
    a.calls[0].fail(new Error("old"));
    await pa;
    const c = await mkView();
    void c.el.startLive();
    expect(c.hass.callWS).toHaveBeenCalledTimes(1);   // HLS se zkouší, nebylo vypnuto
  });
  it("graph: panel -1 and 0 give the same load key", async () => {
    const { ViGraphCard } = await import("../src/cards/vi-graph-card");
    def("vi-graph-card", ViGraphCard);
    const keyOf = async (panel: number) => {
      const hass: any = mkHass([st("sensor.t", "5", { unit_of_measurement: "°C" })]);
      hass.callWS = async () => ({});
      const el = await mount("vi-graph-card", { entities: [{ entity: "sensor.t", panel }] }, hass);
      await new Promise((r) => setTimeout(r, 0));
      return el.loadKey as string;
    };
    const k0 = await keyOf(0);
    expect(k0).not.toBe("");
    expect(await keyOf(-1)).toBe(k0);
  });
  it("camera detection: a card of the same camera without detection does not switch off the one that has it", async () => {
    const cam = await import("../src/cards/vi-camera-card");
    def("vi-camera-card", cam.ViCameraCard);
    cam._resetDetect();
    const on = await mount("vi-camera-card", { entity: "camera.v", detections: ["binary_sensor.p"], detect_popup: { close_after: 5 } }, mkHass([st("camera.v", "idle")]));
    await mount("vi-camera-card", { entity: "camera.v" }, mkHass([st("camera.v", "idle")]));
    const h: any = mkHass([st("camera.v", "idle"), st("binary_sensor.p", "off")]);
    await cam._checkDetect(h);
    await cam._checkDetect(mkHass([st("camera.v", "idle"), st("binary_sensor.p", "on")]));
    expect(popup.isPopupOpen("vi-camera-detect-camera.v")).toBe(true);
    popup.closePopup("vi-camera-detect-camera.v");
    on.remove();
    cam._resetDetect();
  });
});

describe("camera detection ownership", () => {
  const cfg = (entity: string, sensor = "binary_sensor.review") => ({
    type: "custom:vi-camera-card", entity, detections: [sensor], detect_popup: { close_after: 5 },
  });
  const hass = (entity: string, sensor: string, state: string, dashboard?: unknown) => {
    const h: any = mkHass([st(entity, "idle"), st(sensor, state)]);
    if (dashboard) h.callWS = vi.fn(async () => dashboard);
    return h;
  };
  const reset = async () => {
    const cam = await import("../src/cards/vi-camera-card");
    const router = await import("../src/parts/popup-router");
    def("vi-camera-card", cam.ViCameraCard);
    router._resetPopupRouter();
    cam._resetDetect();
    return cam;
  };

  it("odstraněná karta ani karta nahrazená jinou kamerou nedrží hlídání", async () => {
    const cam = await reset();
    const a = cfg("camera.astra_removed");
    const el = await mount("vi-camera-card", a, hass(a.entity, "binary_sensor.review", "off"));
    await cam._checkDetect(hass(a.entity, "binary_sensor.review", "off"));
    el.remove();
    await Promise.resolve();
    await cam._checkDetect(hass(a.entity, "binary_sensor.review", "on"));
    expect(popup.isPopupOpen(`vi-camera-detect-${a.entity}`)).toBe(false);

    const b = cfg("camera.astra_replaced");
    const replacement = await mount("vi-camera-card", b, hass(b.entity, "binary_sensor.review", "off"));
    await cam._checkDetect(hass(b.entity, "binary_sensor.review", "off"));
    replacement.setConfig(cfg("camera.astra_other"));
    await cam._checkDetect(hass(b.entity, "binary_sensor.review", "on"));
    expect(popup.isPopupOpen(`vi-camera-detect-${b.entity}`)).toBe(false);
  });

  it("karta bez hlídání nepotlačí hlídání známé pouze z dashboardu", async () => {
    const cam = await reset();
    const c = cfg("camera.astra_dashboard");
    const dashboard = { views: [{ cards: [c] }] };
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "off", dashboard));
    await mount("vi-camera-card", { entity: c.entity }, hass(c.entity, "binary_sensor.review", "off"));
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "on", dashboard));
    expect(popup.isPopupOpen(`vi-camera-detect-${c.entity}`)).toBe(true);
    popup.closePopup(`vi-camera-detect-${c.entity}`);
  });

  it("dashboard načtený po vypnutí platí i při stejné milisekundě", async () => {
    const cam = await reset();
    const now = vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    const c = cfg("camera.astra_order");
    const dashboard = { views: [{ cards: [c] }] };
    try {
      cam._registerDetect({ ...c, detect_popup: false } as never);
      await cam._checkDetect(hass(c.entity, "binary_sensor.review", "off", dashboard));
      await cam._checkDetect(hass(c.entity, "binary_sensor.review", "on", dashboard));
      expect(popup.isPopupOpen(`vi-camera-detect-${c.entity}`)).toBe(true);
    } finally {
      popup.closePopup(`vi-camera-detect-${c.entity}`);
      now.mockRestore();
    }
  });

  it("změna setConfig vypne původní hlídání i během načítání dashboardu", async () => {
    const cam = await reset();
    const c = cfg("camera.astra_change");
    const el = await mount("vi-camera-card", c, hass(c.entity, "binary_sensor.review", "off"));
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "off"));
    let answer!: (value: unknown) => void;
    const pending = hass(c.entity, "binary_sensor.review", "on");
    (await import("../src/parts/popup-router"))._resetPopupRouter();   // dashboard z předchozí kontroly není v paměti
    cam._resetDetect();
    el.setConfig(c);
    pending.callWS = vi.fn(() => new Promise((resolve) => { answer = resolve; }));
    const check = cam._checkDetect(pending);
    el.setConfig({ ...c, detect_popup: false });
    answer({ views: [{ cards: [c] }] });
    await check;
    expect(popup.isPopupOpen(`vi-camera-detect-${c.entity}`)).toBe(false);
  });

  it("přesun v DOM zachová otevřené okno, hlídání i časovač", async () => {
    const cam = await reset();
    const c = cfg("camera.astra_move");
    const el = await mount("vi-camera-card", c, hass(c.entity, "binary_sensor.review", "off"));
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "off"));
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "on"));
    const id = `vi-camera-detect-${c.entity}`;
    expect(popup.isPopupOpen(id)).toBe(true);
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "off"));
    expect(cam._detectTimerCount()).toBe(1);
    el.remove();
    document.body.appendChild(el);
    await Promise.resolve();
    expect(popup.isPopupOpen(id)).toBe(true);
    expect(cam._detectTimerCount()).toBe(1);
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "on"));
    expect(cam._detectTimerCount()).toBe(0);
    popup.closePopup(id);
  });

  it("po přepnutí stránky platí dashboard a neztratí se první hrana jeho čidla", async () => {
    const cam = await reset();
    const entity = "camera.astra_page";
    const oldSensor = "binary_sensor.astra_old";
    const newSensor = "binary_sensor.astra_new";
    const dashboard = { views: [{ cards: [cfg(entity, newSensor)] }] };
    const page = await mount("vi-camera-card", cfg(entity, oldSensor), hass(entity, oldSensor, "off", dashboard));
    await cam._checkDetect(hass(entity, newSensor, "off", dashboard));
    page.remove();
    await Promise.resolve();
    await mount("vi-camera-card", { entity }, hass(entity, newSensor, "off", dashboard));
    await cam._checkDetect(hass(entity, newSensor, "off", dashboard));
    await cam._checkDetect(hass(entity, newSensor, "on", dashboard));
    expect(popup.isPopupOpen(`vi-camera-detect-${entity}`)).toBe(true);
    popup.closePopup(`vi-camera-detect-${entity}`);
  });

  it("dvě karty mají nezávislé vlastnictví; karta v okně a náhled editoru ho nepřebírají", async () => {
    const cam = await reset();
    const c = cfg("camera.astra_owners");
    const first = await mount("vi-camera-card", c, hass(c.entity, "binary_sensor.review", "off"));
    const second = await mount("vi-camera-card", c, hass(c.entity, "binary_sensor.review", "off"));
    await mount("vi-camera-card", { ...c, in_popup: true }, hass(c.entity, "binary_sensor.review", "off"));
    const preview = await mount("vi-camera-card", { entity: c.entity }, hass(c.entity, "binary_sensor.review", "off"));
    preview.setAttribute("data-in-editor", "");
    preview.setConfig(c);
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "off"));
    first.remove();
    await Promise.resolve();
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "on"));
    const id = `vi-camera-detect-${c.entity}`;
    expect(popup.isPopupOpen(id)).toBe(true);
    popup.closePopup(id);
    second.remove();
    await Promise.resolve();
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "off"));
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "on"));
    expect(popup.isPopupOpen(id)).toBe(false);
  });

  it("setConfig před připojením neregistruje kartu předčasně", async () => {
    const cam = await reset();
    const c = cfg("camera.astra_pending");
    const el: any = document.createElement("vi-camera-card");
    el.setConfig(c);
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "off"));
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "on"));
    expect(popup.isPopupOpen(`vi-camera-detect-${c.entity}`)).toBe(false);
    document.body.appendChild(el);
    el.setConfig(c);
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "off"));
    await cam._checkDetect(hass(c.entity, "binary_sensor.review", "on"));
    expect(popup.isPopupOpen(`vi-camera-detect-${c.entity}`)).toBe(true);
    popup.closePopup(`vi-camera-detect-${c.entity}`);
  });
});

describe("camera HLS success order", () => {
  it("úspěch novějšího požadavku ve stejné milisekundě přežije starší chybu", async () => {
    def("vi-camera-view", ViCameraView);
    vi.spyOn(HTMLVideoElement.prototype, "canPlayType").mockReturnValue("maybe");
    const now = vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    const entity = "camera.astra_hls_order";
    const calls: { ok: (v: unknown) => void; fail: (e: unknown) => void }[] = [];
    const make = async () => {
      const h: any = mkHass([st(entity, "idle", { supported_features: 2, access_token: "t" })]);
      h.callWS = vi.fn(() => new Promise((ok, fail) => calls.push({ ok, fail })));
      const el = document.createElement("vi-camera-view") as any;
      el.hass = h; el.entity = entity; el.live = true; el.stream = "hls";
      document.body.appendChild(el);
      await el.updateComplete;
      el.visible = true;
      return { el, h };
    };
    try {
      const a = await make();
      const b = await make();
      const older = a.el.startLive();
      const newer = b.el.startLive();
      calls[1].ok({ url: "/hls" });
      await newer;
      calls[0].fail(new Error("stará chyba"));
      await older;
      const next = await make();
      void next.el.startLive();
      expect(next.h.callWS).toHaveBeenCalledTimes(1);
    } finally {
      now.mockRestore();
    }
  });
});
describe("camera detection after the card is gone", () => {
  const entity = "camera.gone";
  const sensor = "binary_sensor.gone";
  const id = `vi-camera-detect-${entity}`;
  const enabled = { type: "custom:vi-camera-card", entity, detections: [sensor], detect_popup: { close_after: 5 } };
  const hs = (state: string, cards: unknown[] = []) => {
    const h: any = mkHass([st(entity, "idle"), st(sensor, state)]);
    h.callWS = vi.fn(async () => ({ views: [{ cards }] }));
    return h;
  };
  const setup = async () => {
    const cam = await import("../src/cards/vi-camera-card");
    const router = await import("../src/parts/popup-router");
    def("vi-camera-card", cam.ViCameraCard);
    router._resetPopupRouter();
    cam._resetDetect();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-16T10:00:00Z"));
    return cam;
  };
  const done = (cam: any) => { popup.closePopup(id); cam._resetDetect(); vi.useRealTimers(); };

  it("an open window still closes after quiet when the removed card is unknown to the dashboard", async () => {
    const cam = await setup();
    try {
      const a = await mount("vi-camera-card", enabled, hs("off"));
      await cam._checkDetect(hs("off"));
      await cam._checkDetect(hs("on"));
      expect(popup.isPopupOpen(id)).toBe(true);
      a.remove();
      await Promise.resolve();
      await cam._checkDetect(hs("off"));
      await cam._checkDetect(hs("off"));
      vi.setSystemTime(new Date("2026-12-16T10:00:10Z"));
      await cam._checkDetect(hs("off"));
      expect(popup.isPopupOpen(id)).toBe(false);
    } finally { done(cam); }
  });
  it("a card removed from the saved configuration is not resurrected by the cached dashboard", async () => {
    const cam = await setup();
    try {
      const a = await mount("vi-camera-card", enabled, hs("off", [enabled]));
      await cam._checkDetect(hs("off", [enabled]));
      a.remove();
      await Promise.resolve();
      await mount("vi-camera-card", { entity }, hs("off", [{ type: "custom:vi-camera-card", entity }]));
      await cam._checkDetect(hs("off", [{ type: "custom:vi-camera-card", entity }]));
      await cam._checkDetect(hs("on", [{ type: "custom:vi-camera-card", entity }]));
      expect(popup.isPopupOpen(id)).toBe(false);
    } finally { done(cam); }
  });
  it("a returning card does not take an old sensor state for a new edge", async () => {
    const cam = await setup();
    try {
      const a = await mount("vi-camera-card", enabled, hs("off"));
      await cam._checkDetect(hs("off"));
      a.remove();
      await Promise.resolve();
      await cam._checkDetect(hs("on"));
      await mount("vi-camera-card", enabled, hs("on"));
      await cam._checkDetect(hs("on"));
      expect(popup.isPopupOpen(id)).toBe(false);
    } finally { done(cam); }
  });
});
