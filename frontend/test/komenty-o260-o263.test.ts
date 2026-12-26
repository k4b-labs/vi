// @vitest-environment happy-dom
// O260 a O262: odběr nastavení přežije restart HA, uložení platí hned. O263: náhled ukáže celé HA podle Vi.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keepSubscribed } from "../src/core/keep-subscribed";
import { getSettings, saveTokens } from "../src/core/settings-sync";
import { ViPanelPreview } from "../src/settings/panel-preview";
import { ViPopupCardEditor } from "../src/cards/vi-popup-card";
import { ViPanel } from "../src/settings/vi-panel";

const flush = () => vi.advanceTimersByTimeAsync(0);

describe("keepSubscribed", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("po novém připojení zkouší odběr, dokud integrace nenaběhne", async () => {
    let ready: () => void = () => undefined;
    let running = true;
    const cbs: ((m: number) => void)[] = [];
    const conn = {
      subscribeMessage: vi.fn(async (cb: (m: never) => void) => {
        if (!running) throw { code: "unknown_command" };
        cbs.push(cb as (m: number) => void);
        return async () => undefined;
      }),
      addEventListener: (_: string, l: () => void) => void (ready = l),
      removeEventListener: vi.fn(),
    };
    const got: number[] = [];
    const stop = keepSubscribed<number>(conn as never, (m) => got.push(m), { type: "x" });
    await flush();
    cbs[0](1);
    running = false;
    ready();
    await flush();
    await vi.advanceTimersByTimeAsync(1000);
    expect(cbs.length).toBe(1);
    running = true;
    await vi.advanceTimersByTimeAsync(2000);
    expect(cbs.length).toBe(2);
    cbs[0](99); // starý odběr už neplatí
    cbs[1](2);
    expect(got).toEqual([1, 2]);
    stop();
    cbs[1](3);
    expect(got).toEqual([1, 2]);
    expect(conn.removeEventListener).toHaveBeenCalled();
  });
});

const layers = (user: Record<string, string>, defaults: Record<string, string> = {}) => ({ user: { tokens: user }, defaults: { tokens: defaults } });
const hass = (store: { v: ReturnType<typeof layers> }) =>
  ({
    states: {},
    language: "cs",
    user: { is_admin: true, name: "x" },
    callWS: async (m: { scope: "user" | "defaults"; tokens: Record<string, string> }) => (store.v = { ...store.v, [m.scope]: { tokens: m.tokens } }),
  }) as never;

describe("Nastavení Vi bez odběru", () => {
  if (!customElements.get("vi-panel")) customElements.define("vi-panel", ViPanel);
  type P = { draft: Record<string, string>; dirty: boolean; setDraft(n: Record<string, string>): void; save(): Promise<void>; setScope(s: string): void };

  it("po uložení jde volbu zase vypnout a uložit", async () => {
    const store = { v: layers({}) };
    const h = hass(store);
    await saveTokens(h, "user", {});
    const el = document.createElement("vi-panel") as ViPanel;
    el.hass = h;
    document.body.append(el);
    await el.updateComplete;
    const p = el as unknown as P;
    p.setDraft({ "ha-theme": "on" });
    expect(p.dirty).toBe(true);
    await p.save();
    expect(getSettings()?.user.tokens).toEqual({ "ha-theme": "on" });
    expect(p.dirty).toBe(false);
    p.setDraft({});
    expect(p.dirty).toBe(true);
    await p.save();
    expect(store.v.user.tokens).toEqual({});
    // Změna odjinud: nerozpracovaný návrh se srovná, rozpracovaný zůstane.
    await saveTokens(h, "user", { "icon-tint": "on" });
    expect(p.draft).toEqual({ "icon-tint": "on" });
    expect(p.dirty).toBe(false);
    p.setDraft({ "icon-tint": "on", "ha-theme": "on" });
    await saveTokens(h, "user", { "icon-tint": "off" });
    expect(p.draft["ha-theme"]).toBe("on");
    await p.save();
    // Výchozí vzhled: u mě přebitá volba má upozornění.
    p.setScope("defaults");
    await el.updateComplete;
    expect(el.renderRoot.querySelectorAll(".mine-wins").length).toBe(1);
    el.remove();
    await saveTokens(h, "user", {});
  });
});

describe("náhled a popup", () => {
  it("náhled ukáže celé HA podle Vi jen při zapnutí v návrhu", async () => {
    if (!customElements.get("vi-panel-preview-t")) customElements.define("vi-panel-preview-t", class extends ViPanelPreview {});
    const el = document.createElement("vi-panel-preview-t") as ViPanelPreview;
    (el as unknown as { makeCards(): void }).makeCards = () => undefined;
    el.tokens = { "ha-theme": "on" };
    document.body.append(el);
    await el.updateComplete;
    expect(el.renderRoot.querySelector(".ha")).toBeTruthy();
    el.tokens = {};
    await el.updateComplete;
    expect(el.renderRoot.querySelector(".ha")).toBeNull();
    el.remove();
  });

  it("název psaný v editoru karet popupu se uloží jako název popupu (O261)", () => {
    if (!customElements.get("vi-popup-card-editor")) customElements.define("vi-popup-card-editor", ViPopupCardEditor);
    const ed = document.createElement("vi-popup-card-editor") as ViPopupCardEditor;
    ed.setConfig({ type: "custom:vi-popup-card", hash: "#a", name: "Kuchyň", cards: [] });
    expect((ed as unknown as { haPart(): unknown }).haPart()).toEqual({ type: "vertical-stack", title: "Kuchyň", cards: [] });
  });
});
