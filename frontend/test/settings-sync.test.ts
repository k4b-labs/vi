// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { mergeLayers, tokenSource } from "../src/core/settings-sync";

const data = (defaults: Record<string, string>, user: Record<string, string>) => ({
  defaults: { tokens: defaults },
  user: { tokens: user },
});

describe("vrstvy nastavení", () => {
  it("můj vzhled přepíše výchozí vzhled, zbytek se převezme", () => {
    expect(
      mergeLayers(data({ "color-accent-1": "#35c6ff", "radius-card": "20px" }, { "color-accent-1": "#ff4fa3" })),
    ).toEqual({ "color-accent-1": "#ff4fa3", "radius-card": "20px" });
  });

  it("určí původ hodnoty", () => {
    const d = data({ "radius-card": "20px" }, { "color-accent-1": "#ff4fa3" });
    expect(tokenSource(d, "color-accent-1")).toBe("user");
    expect(tokenSource(d, "radius-card")).toBe("defaults");
    expect(tokenSource(d, "glass-blur")).toBe("builtin");
    expect(tokenSource(undefined, "glass-blur")).toBe("builtin");
  });
});

describe("synchronizace Nastavení Vi", () => {
  it("počká na hass, přihlásí odběr a spojené vrstvy předá motoru tokenů i odběratelům", async () => {
    vi.resetModules();
    const sync = await import("../src/core/settings-sync");
    const engine = await import("../src/tokens/engine");

    let push: ((d: unknown) => void) | undefined;
    const subscribeMessage = vi.fn(async (cb: (d: unknown) => void) => {
      push = cb;
      return async () => undefined;
    });
    const seen: string[] = [];
    sync.onSettingsChange((s) => seen.push(sync.mergeLayers(s)["color-accent-1"] ?? "-"));

    sync.startSettingsSync(5);
    // home-assistant se objeví až později, jako při skutečném načítání
    await new Promise((r) => setTimeout(r, 12));
    const root = document.createElement("home-assistant") as HTMLElement & { hass?: unknown };
    root.hass = { connection: { subscribeMessage } };
    document.body.appendChild(root);
    await vi.waitFor(() => expect(subscribeMessage).toHaveBeenCalledTimes(1));
    expect(subscribeMessage.mock.calls[0][1]).toEqual({ type: "vi/settings/subscribe" });

    push?.(data({ "color-accent-1": "#35c6ff" }, {}));
    push?.(data({ "color-accent-1": "#35c6ff" }, { "color-accent-1": "#7dff6b" }));
    push?.({ defaults: { tokens: { "radius-card": "12px" } } }); // chybějící "user" nevadí
    expect(seen).toEqual(["#35c6ff", "#7dff6b", "-"]);
    expect(engine.getTokens()).toEqual({ "radius-card": "12px" });

    engine.stopTokenEngine();
  });

  it("zápis posílá vi/settings/set se scope a tokeny", async () => {
    const sync = await import("../src/core/settings-sync");
    const callWS = vi.fn(async () => data({}, {}));
    await sync.saveTokens({ states: {}, callWS } as never, "user", { "color-accent-1": "#35c6ff" });
    expect(callWS).toHaveBeenCalledWith({
      type: "vi/settings/set",
      scope: "user",
      tokens: { "color-accent-1": "#35c6ff" },
    });
  });
});
