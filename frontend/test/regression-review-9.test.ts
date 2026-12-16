// @vitest-environment happy-dom
// Regression tests for the second review round (fixes on top of the 1.1.0 review fixes).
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

describe("lock card door camera popup", () => {
  it("passes lock and position limits to the nested card", async () => {
    const open = vi.spyOn(popup, "openPopup").mockImplementation((() => undefined) as never);
    const lock = [{ entity: "binary_sensor.x", state: "on", block: "open" }];
    const el = await mount("vi-lock-card", { entity: "cover.gate", camera_entity: "camera.door", lock, min_position: 10, max_position: 80, limit_buttons: false, invert: true, elements: { open_button: false }, confirm_hours: { from: "00:00", to: "23:59" }, style: { "confirm-sensitive": "always" } }, mkHass([st("cover.gate", "closed"), st("camera.door", "idle")]));
    el.openDoorCamera();
    const nested = (open.mock.calls[0][0] as any).cards[1];
    expect(nested.lock).toEqual(lock);
    expect([nested.min_position, nested.max_position]).toEqual([10, 80]);
    expect(nested.elements).toMatchObject({ open_button: false });
    expect([nested.limit_buttons, nested.invert, nested.confirm_hours, nested.style]).toEqual([false, true, { from: "00:00", to: "23:59" }, { "confirm-sensitive": "always" }]);
  });
});

describe("car card custom lock button", () => {
  it("asks when only confirm.change is set", async () => {
    const { ViCarCard } = await import("../src/cards/vi-car-card");
    def("vi-car-card", ViCarCard);
    const hass = mkHass([st("lock.trunk", "locked"), st("device_tracker.car", "home")]);
    const el = await mount("vi-car-card", { entity: "device_tracker.car", confirm: { change: true } }, hass);
    const ask = vi.spyOn(el.locker.d.confirm, "ask").mockResolvedValue(false);
    await el.runEntity("lock.trunk", "Trunk");
    expect(ask).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
  });
});

describe("cover card confirmation and locks", () => {
  const covers = () => mkHass([st("cover.a", "closed", { device_class: "shutter", supported_features: 15 }), st("cover.g", "closed", { device_class: "garage", supported_features: 15 })]);
  it("confirm_hours asks even without confirm text", async () => {
    const hass = covers();
    const el = await mount("vi-cover-card", { entity: "cover.a", confirm_hours: { from: "00:00", to: "23:59" } }, hass);
    const ask = vi.spyOn(el.confirm, "ask").mockResolvedValue(false);
    await el.press("open");
    expect(ask).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
  });
  it("a garage among the controlled covers makes the main button ask", async () => {
    const hass = covers();
    const el = await mount("vi-cover-card", { entity: "cover.a", covers: ["cover.g"] }, hass);
    el.tokenValue = (k: string) => (k === "confirm-sensitive" ? "always" : "");
    const ask = vi.spyOn(el.confirm, "ask").mockResolvedValue(false);
    await el.press("open");
    expect(ask).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
  });
  it("a HA cover group with a garage member asks", async () => {
    const hass = mkHass([st("cover.grp", "closed", { supported_features: 15, entity_id: ["cover.g"] }), st("cover.g", "closed", { device_class: "garage", supported_features: 15 })]);
    const el = await mount("vi-cover-card", { entity: "cover.grp" }, hass);
    el.tokenValue = (k: string) => (k === "confirm-sensitive" ? "always" : "");
    const ask = vi.spyOn(el.confirm, "ask").mockResolvedValue(false);
    await el.press("open");
    expect(ask).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
  });
  it("tilt is not queued when restoring the position failed", async () => {
    const hass = covers();
    hass.callService = vi.fn(async () => { throw new Error("x"); });
    const el = await mount("vi-cover-card", { entity: "cover.a" }, hass);
    await el.applyCoverUndo({ "cover.a": { current_position: 30, current_tilt_position: 50 } });
    expect(el.pendingTilt).toEqual([]);
  });
  it("tilt is not queued when the card disappears during the position call", async () => {
    const hass = covers();
    let done!: () => void;
    hass.callService = vi.fn(() => new Promise<void>((r) => { done = r; }));
    const el = await mount("vi-cover-card", { entity: "cover.a" }, hass);
    const p = el.applyCoverUndo({ "cover.a": { current_position: 30, current_tilt_position: 50 } });
    el.remove();
    done();
    await p;
    expect(el.pendingTilt).toEqual([]);
  });
  it("pending tilt is dropped when the card is disconnected", async () => {
    const el = await mount("vi-cover-card", { entity: "cover.a" }, covers());
    el.pendingTilt = [{ value: 5, entities: ["cover.a"], from: Date.now() }];
    el.remove();
    expect(el.pendingTilt).toEqual([]);
  });
});

describe("popup actions", () => {
  it("open action with confirmation asks before running", async () => {
    const home: any = document.createElement("home-assistant");
    home.hass = mkHass([]);
    document.body.appendChild(home);
    const open = vi.spyOn(popup, "openPopup").mockImplementation((() => undefined) as never);
    const ask = vi.fn(() => false);
    (window as any).confirm = ask;
    showPopupDef({ hash: "#x", name: "X", cards: [], open_action: { action: "perform-action", perform_action: "light.turn_on", confirmation: true } } as never);
    (open.mock.calls[0][0] as any).onOpened();
    await new Promise((r) => setTimeout(r, 0));
    expect(ask).toHaveBeenCalledTimes(1);
    expect(home.hass.callService).not.toHaveBeenCalled();
  });
});

describe("action item editor", () => {
  const t = (k: string) => k;
  const pick = (item: ActionItem, hass: any, to: string, change: (box: HTMLElement) => void) => {
    const box = document.createElement("div");
    let out: any;
    render(renderActionItemEditor({ t, hass, item, onChange: (i: ActionItem) => (out = i) } as any), box);
    change(box);
    void to;
    return out;
  };
  it("keeps the chosen option when the new select offers it", () => {
    const hass = mkHass([st("select.a", "A", { options: ["A", "B"] }), st("select.b", "A", { options: ["A", "C"] })]);
    const item = { type: "entity", entity: "select.a", action: "select_option", option: "A" } as ActionItem;
    const out = pick(item, hass, "select.b", (box) => (box.querySelector("vi-entity-picker") as any).dispatchEvent(new CustomEvent("value-changed", { detail: { value: "select.b" } })));
    expect(out).toMatchObject({ entity: "select.b", action: "select_option", option: "A" });
  });
  it("keeps confirmation and gestures when the item kind changes", () => {
    const hass = mkHass([st("light.a", "on")]);
    const item = { type: "entity", entity: "light.a", confirm: { change: true }, tap_action: { action: "none" }, icon: "mdi:x", show_name: false, show_icon: true, fonts: { name: { size: 12 } } } as unknown as ActionItem;
    const out = pick(item, hass, "state", (box) => [...box.querySelectorAll("button, input")].find((b) => (b.textContent ?? "").includes("item_kind_state") || (b as HTMLInputElement).value === "state")!.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(out).toMatchObject({ type: "state", tap_action: { action: "none" }, icon: "mdi:x", show_name: false, show_icon: true, fonts: { name: { size: 12 } } });
    expect(out.confirm).toEqual({ change: true });
  });
});

describe("camera view", () => {
  it("a late snapshot of the previous camera is not shown", async () => {
    def("vi-camera-view", ViCameraView);
    const imgs: any[] = [];
    vi.stubGlobal("Image", class { onload?: () => void; onerror?: () => void; set src(_v: string) { imgs.push(this); } });
    const el = document.createElement("vi-camera-view") as any;
    el.hass = mkHass([st("camera.a", "idle", { entity_picture: "/api/camera_proxy/camera.a?token=t" }), st("camera.b", "idle", { entity_picture: "/api/camera_proxy/camera.b?token=t" })]);
    el.entity = "camera.a";
    document.body.appendChild(el);
    await el.updateComplete;
    el.visible = true; el.loading = false; el.src = "";
    el.nextShot();
    el.entity = "camera.b";
    imgs[0].onload();
    expect(el.src).toBe("");
    expect(el.loading).toBe(false);
  });
  it("A to B to A: a late snapshot of the first request is ignored and does not free the loading flag", async () => {
    def("vi-camera-view", ViCameraView);
    const imgs: any[] = [];
    vi.stubGlobal("Image", class { onload?: () => void; onerror?: () => void; set src(_v: string) { imgs.push(this); } });
    const el = document.createElement("vi-camera-view") as any;
    el.hass = mkHass([st("camera.a", "idle", { entity_picture: "/api/camera_proxy/camera.a?token=t" }), st("camera.b", "idle", { entity_picture: "/api/camera_proxy/camera.b?token=t" })]);
    el.entity = "camera.a";
    document.body.appendChild(el);
    await el.updateComplete;
    el.visible = true; el.loading = false; el.src = "";
    el.nextShot();
    el.entity = "camera.b";
    el.nextShot();
    el.entity = "camera.a";
    el.nextShot();
    expect(imgs.length).toBe(3);
    imgs[0].onload();
    expect(el.src).toBe("");
    expect(el.loading).toBe(true);
    imgs[2].onload();
    expect(el.src).not.toBe("");
    expect(el.loading).toBe(false);
  });
  it("a snapshot finishing after stop() does not overwrite the source and stop frees the flag", async () => {
    def("vi-camera-view", ViCameraView);
    const imgs: any[] = [];
    vi.stubGlobal("Image", class { onload?: () => void; onerror?: () => void; set src(_v: string) { imgs.push(this); } });
    const el = document.createElement("vi-camera-view") as any;
    el.hass = mkHass([st("camera.a", "idle", { entity_picture: "/api/camera_proxy/camera.a?token=t" })]);
    el.entity = "camera.a";
    document.body.appendChild(el);
    await el.updateComplete;
    el.visible = true; el.loading = false; el.src = "";
    el.nextShot();
    el.stop();
    expect(el.loading).toBe(false);
    imgs[0].onload();
    expect(el.src).toBe("");
  });
  it("switching HLS to MJPEG while waiting for the stream address ignores the late answer", async () => {
    def("vi-camera-view", ViCameraView);
    vi.spyOn(HTMLVideoElement.prototype, "canPlayType").mockReturnValue("maybe");
    let answer!: (v: unknown) => void;
    const hass = mkHass([st("camera.a", "idle", { supported_features: 2, entity_picture: "/api/camera_proxy/camera.a?token=t", access_token: "t" })]);
    hass.callWS = vi.fn(() => new Promise((r) => { answer = r; }));
    const el = document.createElement("vi-camera-view") as any;
    el.hass = hass; el.entity = "camera.a"; el.live = true;
    document.body.appendChild(el);
    await el.updateComplete;
    el.visible = true;
    const run = el.startLive();
    el.stream = "mjpeg";
    answer({ url: "/api/hls/x.m3u8" });
    await run;
    expect(el.hls).toBe("");
  });
});

describe("undo", () => {
  it("merges with the newest entry of the same key after a scene in between", () => {
    const host: any = { addController: () => undefined, requestUpdate: () => undefined };
    const u = new UndoController(host, () => ({ id: "u" }) as any);
    const st = (v: number) => ({ "light.a": { brightness: v } });
    u.push({ key: "bri", label: "b", text: "", states: st(10), attrs: ["brightness"] }, 30);
    u.push({ key: "scene", label: "s", text: "", states: st(50), attrs: ["brightness"] }, 30, false);
    u.push({ key: "bri", label: "b", text: "", states: st(60), attrs: ["brightness"] }, 30);
    u.push({ key: "bri", label: "b", text: "", states: st(70), attrs: ["brightness"] }, 30);
    expect(u.live().filter((e) => e.key === "bri")).toHaveLength(2);
    u.clear();
  });
});

describe("media browser", () => {
  it("clearing the search drops the answer of the running search", async () => {
    let answer!: (v: unknown) => void;
    const hass: any = { callWS: vi.fn(() => new Promise((r) => { answer = r; })) };
    const b: any = new MediaBrowser(() => undefined);
    b.entity = "media_player.a";
    b.query = "abba";
    const run = b.search(hass);
    b.query = "";
    await b.search(hass);
    answer({ response: { "media_player.a": { result: [{ title: "x", media_content_id: "1", media_content_type: "m", can_play: true }] } } });
    await run;
    expect(b.results).toBeUndefined();
    expect(b.busy).toBe(false);
  });
});

describe("round 9: media failed state", () => {
  it("clearing the query or going back resets a failed search", async () => {
    const b: any = new MediaBrowser(() => undefined);
    b.entity = "media_player.a";
    b.failed = true; b.searched = true;
    b.query = "";
    await b.search(undefined);
    expect(b.failed).toBe(false);
    b.failed = true; b.searched = true;
    b.stack = [{ title: "x" }];
    const r = b.render({ hass: undefined, t: (k: string) => k, search: true, onPick: () => undefined } as any);
    expect(r).toBeTruthy();
  });
});

describe("round 9: icon settings", () => {
  it("warm white overrides a house-wide custom lamp colour", async () => {
    const { render } = await import("lit");
    const { renderIconSettings } = await import("../src/editor/icon-settings");
    const box = document.createElement("div");
    let out: any;
    const inh = (n: string) => (n === "color-lamp" ? "#ff0000" : n === "color-lamp-cool" ? "#dcecff" : "");
    render(renderIconSettings({ t: (k: string) => k, style: {}, inherited: inh, setStyle: (s: any) => (out = s) } as any, ), box);
    [...box.querySelectorAll("button")].find((b) => b.textContent?.includes("lamp_warm"))!.click();
    expect(out["color-lamp"]).toBe("#ffd9a6");
  });
  it("custom lamp colour chosen from warm stays custom; bulb writes no lamp colour", async () => {
    const { render } = await import("lit");
    const { renderIconSettings } = await import("../src/editor/icon-settings");
    const click = (inh: (n: string) => string, label: string) => {
      const box = document.createElement("div");
      let out: any;
      render(renderIconSettings({ t: (k: string) => k, style: {}, inherited: inh, setStyle: (s: any) => (out = s) } as any), box);
      [...box.querySelectorAll("button")].find((b) => b.textContent?.includes(label))!.click();
      return out;
    };
    const inh = (n: string) => (n === "color-lamp" ? "#ffd9a6" : n === "color-lamp-cool" ? "#dcecff" : "");
    const custom = click(inh, "lamp_custom");
    expect(custom["color-lamp"]).toBeTruthy();
    expect(custom["color-lamp"].toLowerCase()).not.toBe("#ffd9a6");
    expect(click((n) => (n === "color-lamp" ? "#ff0000" : inh(n)), "lamp_bulb")["color-lamp"]).toBeUndefined();
  });
});

describe("round 9: camera editor presets", () => {
  it("removing one switch keeps presets without entity and duplicates", async () => {
    const { ViCameraCardEditor } = await import("../src/cards/vi-camera-card-editor");
    customElements.get("vi-camera-card-editor") ?? customElements.define("vi-camera-card-editor", ViCameraCardEditor);
    const ed = document.createElement("vi-camera-card-editor") as any;
    ed.hass = { language: "en", states: {}, entities: {}, devices: {}, localize: () => "" };
    const presets = [{ tap_action: { action: "navigate", navigation_path: "/x" } }, { entity: "switch.a", name: "first" }, { entity: "switch.a", name: "second" }];
    ed.setConfig({ type: "custom:vi-camera-card", cameras: [{ entity: "camera.a", presets }] });
    ed.openCam = 0;
    document.body.appendChild(ed);
    await ed.updateComplete;
    const out: any[] = [];
    ed.addEventListener("config-changed", (e: any) => out.push(e.detail.config));
    const pickers = [...ed.shadowRoot.querySelectorAll("vi-entity-picker")].filter((p: any) => p.value === "switch.a");
    expect(pickers.length).toBe(2);
    pickers[1].dispatchEvent(new CustomEvent("value-changed", { detail: { value: "" } }));
    expect(out.at(-1).cameras[0].presets).toEqual([presets[0], presets[1]]);
  });
});

describe("round 9: graph editor", () => {
  it("removing the second-to-last panel moves its gestures to the card", async () => {
    const { ViGraphCardEditor } = await import("../src/cards/vi-graph-card-editor");
    customElements.get("vi-graph-card-editor") ?? customElements.define("vi-graph-card-editor", ViGraphCardEditor);
    const ed = document.createElement("vi-graph-card-editor") as any;
    ed.hass = { language: "en", states: {}, entities: {}, devices: {}, localize: () => "" };
    ed.setConfig({
      type: "custom:vi-graph-card",
      entities: [{ entity: "sensor.a" }, { entity: "sensor.b", panel: 1 }],
      panels: [{ tap_action: { action: "none" }, hold_action: { action: "navigate", navigation_path: "/x" } }, {}],
    });
    document.body.appendChild(ed);
    await ed.updateComplete;
    const out: any[] = [];
    ed.addEventListener("config-changed", (e: any) => { out.push(e.detail.config); ed.setConfig(e.detail.config); });
    const dels = [...ed.shadowRoot.querySelectorAll(".part-del")] as HTMLElement[];
    dels.filter((b) => /^Remove chart/.test(b.getAttribute("aria-label") ?? ""))[1].click();
    const last = out.at(-1);
    expect(last.panels).toBeUndefined();
    expect(last.actions.graph.tap_action).toEqual({ action: "none" });
    expect(last.actions.graph.hold_action).toEqual({ action: "navigate", navigation_path: "/x" });
  });
});

describe("round 9: graph statistics", () => {
  it("statistics of the same entity in different units do not overwrite each other", async () => {
    const { ViGraphCard } = await import("../src/cards/vi-graph-card");
    customElements.get("vi-graph-card") ?? customElements.define("vi-graph-card", ViGraphCard);
    const el = await mount("vi-graph-card", { entity: "sensor.t" }, mkHass([st("sensor.t", "1", { state_class: "measurement" })]));
    const x = { entity: "sensor.t" };
    const hourly = [{ t: 1, mean: 1 }];
    const daily = [{ t: 2, mean: 2 }];
    el.stats.set(el.statKey(x, "hour"), hourly);
    el.stats.set(el.statKey(x, "day"), daily);
    expect(el.statsOf(x, "hour")).toBe(hourly);
    expect(el.statsOf(x, "day")).toBe(daily);
    expect(el.statsOf(x, "week")).toEqual([]);
    expect(el.statsOf(x, undefined)).toBe(hourly);
  });
});

describe("round 9: history errors", () => {
  it("a failed history request is not cached as a success", async () => {
    const { loadHistory } = await import("../src/core/history");
    const callWS = vi.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce({ "sensor.err": [{ s: "5", lu: 1000 }] });
    const hass = { callWS } as any;
    expect(await loadHistory(hass, "sensor.err", 24, 5_000_000)).toEqual([]);
    const second = await loadHistory(hass, "sensor.err", 24, 5_000_001);
    expect(callWS).toHaveBeenCalledTimes(2);
    expect(second.length).toBe(1);
  });
});

describe("round 9: notify rollback", () => {
  it("failed dismiss does not overwrite a newer version of the notification", async () => {
    const { ViNotifyCard } = await import("../src/cards/vi-notify-card");
    customElements.get("vi-notify-card") ?? customElements.define("vi-notify-card", ViNotifyCard);
    let fail!: () => void;
    const hass: any = { language: "en", states: {}, entities: {}, devices: {}, user: { is_admin: true }, callWS: async () => ({ issues: [] }), connection: { subscribeMessage: async () => async () => undefined }, callService: () => new Promise((_, rej) => (fail = () => rej(new Error("x")))) };
    const el = await mount("vi-notify-card", {}, hass);
    el.notes = new Map([["n1", { notification_id: "n1", title: "old", message: "m" }]]);
    const p = el.dismiss({ kind: "notification", id: "n1" });
    el.notes.set("n1", { notification_id: "n1", title: "new", message: "m" });
    fail();
    await p;
    expect(el.notes.get("n1").title).toBe("new");
  });
});

describe("round 9: gemini follow-ups", () => {
  it("failed first dismiss after a successful second one does not bring the notification back", async () => {
    const { ViNotifyCard } = await import("../src/cards/vi-notify-card");
    customElements.get("vi-notify-card") ?? customElements.define("vi-notify-card", ViNotifyCard);
    const fails: (() => void)[] = [];
    const rets: (() => void)[] = [];
    let n = 0;
    const hass: any = { language: "en", states: {}, entities: {}, devices: {}, user: { is_admin: true }, callWS: async () => ({ issues: [] }), connection: { subscribeMessage: async () => async () => undefined }, callService: () => new Promise((res, rej) => { (n++ === 0 ? fails : rets).push(n === 1 ? () => rej(new Error("x")) : () => res(undefined)); }) };
    const el = await mount("vi-notify-card", {}, hass);
    el.notes = new Map([["n1", { notification_id: "n1", title: "old", message: "m" }]]);
    const p1 = el.dismiss({ kind: "notification", id: "n1" });
    const p2 = el.dismiss({ kind: "notification", id: "n1" });
    rets[0]();
    await p2;
    fails[0]();
    await p1;
    expect(el.notes.has("n1")).toBe(false);
  });
  it("history: a late older request does not overwrite the newer cache entry", async () => {
    const { loadHistory } = await import("../src/core/history");
    const resolvers: ((v: unknown) => void)[] = [];
    const hass = { callWS: vi.fn(() => new Promise((r) => resolvers.push(r))) } as any;
    const t0 = 9_000_000_000;
    const first = loadHistory(hass, "sensor.late", 24, t0);
    const second = loadHistory(hass, "sensor.late", 24, t0 + 6 * 60_000);   // po TTL: nový dotaz
    resolvers[1]({ "sensor.late": [{ s: "2", lu: 2000 }] });
    await second;
    resolvers[0]({ "sensor.late": [{ s: "1", lu: 1000 }] });
    await first;
    const again = await loadHistory(hass, "sensor.late", 24, t0 + 6 * 60_000 + 1);
    expect(again.map((p) => p.t)).toEqual([2_000_000]);
  });
});

describe("round 9: history loaders", () => {
  it("failed statistics are not cached as success", async () => {
    const { loadStatistics } = await import("../src/core/history");
    const callWS = vi.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce({ "sensor.s": [{ start: 1000, mean: 3 }] });
    const hass = { callWS } as any;
    expect(await loadStatistics(hass, "sensor.s", 1, 2, "hour")).toEqual([]);
    const second = await loadStatistics(hass, "sensor.s", 1, 2, "hour");
    expect(callWS).toHaveBeenCalledTimes(2);
    expect(second.length).toBe(1);
  });
  it("HistoryLoader: a late older answer does not overwrite newer data", async () => {
    const { HistoryLoader } = await import("../src/core/history");
    const res: ((v: unknown) => void)[] = [];
    const hass = { states: {}, callWS: vi.fn(() => new Promise((r) => res.push(r))) } as any;
    const l: any = new HistoryLoader(() => undefined);
    l.update(hass, [{ id: "sensor.h" }], 24);
    l.update(hass, [{ id: "sensor.h" }], 48);
    res[1]({ "sensor.h": [{ s: "2", lu: 2000 }] });
    await new Promise((r) => setTimeout(r, 0));
    res[0]({ "sensor.h": [{ s: "1", lu: 1000 }] });
    await new Promise((r) => setTimeout(r, 0));
    expect(l.data.get("sensor.h.").map((p: any) => p.t)).toEqual([2_000_000]);
  });
});

describe("round 9: notify rollback after server events", () => {
  it("a failed dismiss does not bring back a notification the server removed meanwhile", async () => {
    const { ViNotifyCard } = await import("../src/cards/vi-notify-card");
    customElements.get("vi-notify-card") ?? customElements.define("vi-notify-card", ViNotifyCard);
    let fail!: () => void;
    const hass: any = { language: "en", states: {}, entities: {}, devices: {}, user: { is_admin: true }, callWS: async () => ({ issues: [] }), connection: { subscribeMessage: async () => async () => undefined }, callService: () => new Promise((_, rej) => (fail = () => rej(new Error("x")))) };
    const el = await mount("vi-notify-card", {}, hass);
    el.notes = new Map([["n1", { notification_id: "n1", title: "old", message: "m" }]]);
    const p = el.dismiss({ kind: "notification", id: "n1" });
    el.applyNotes({ type: "removed", notifications: { n1: { notification_id: "n1" } } });
    fail();
    await p;
    expect(el.notes.has("n1")).toBe(false);
  });
  it("a failed dismissAll does not bring back what the server removed meanwhile", async () => {
    const { ViNotifyCard } = await import("../src/cards/vi-notify-card");
    customElements.get("vi-notify-card") ?? customElements.define("vi-notify-card", ViNotifyCard);
    let fail!: () => void;
    const hass: any = { language: "en", states: {}, entities: {}, devices: {}, user: { is_admin: true }, callWS: async () => ({ issues: [] }), connection: { subscribeMessage: async () => async () => undefined }, callService: () => new Promise((_, rej) => (fail = () => rej(new Error("x")))) };
    const el = await mount("vi-notify-card", {}, hass);
    el.confirmGate = async () => true;
    el.notes = new Map([["n1", { notification_id: "n1", title: "a", message: "m" }], ["n2", { notification_id: "n2", title: "b", message: "m" }]]);
    const p = el.dismissAll();
    await new Promise((r) => setTimeout(r, 0));
    el.applyNotes({ type: "removed", notifications: { n1: { notification_id: "n1" } } });
    fail();
    await p;
    expect([...el.notes.keys()]).toEqual(["n2"]);
  });
});
