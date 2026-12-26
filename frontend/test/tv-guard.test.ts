// @vitest-environment happy-dom
// Zámek TV a časovač vypnutí (14. 12. 2026): stav drží integrace Vi, karta ho odebírá,
// ukazuje a mění jen tomu, kdo smí (can_edit); ostatní vidí stav zámku a zbývající čas.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViMediaCard } from "../src/cards/vi-media-card";
import { TvGuardLink, guardTimes, minutesText } from "../src/parts/tv-guard";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-media-card") ?? customElements.define("vi-media-card", ViMediaCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const t = (k: string, v?: Record<string, string>) => `${k}${v ? JSON.stringify(v) : ""}`;

describe("díl tv-guard", () => {
  it("délky v nabídce a jejich text", () => {
    expect(guardTimes(undefined)).toEqual([30, 60, 90, 120]);
    expect(guardTimes({ times: [45, -1, 0, 9999, 15] })).toEqual([45, 15]);
    expect(minutesText(90, t)).toBe('audio.guard_hm{"h":"1","m":"30"}');
    expect(minutesText(120, t)).toBe('audio.guard_h{"h":"2"}');
    expect(minutesText(45, t)).toBe('audio.guard_m{"m":"45"}');
  });

  it("odpočet přepočte na hodiny zařízení (rozdíl času serveru)", () => {
    // Hodiny stojí: jinak by milisekunda mezi apply a left občas zaokrouhlila na 61 s.
    vi.useFakeTimers({ now: 1_800_000_000_000 });
    const l = new TvGuardLink(() => undefined);
    const now = Date.now();
    // Server jde o 10 s napřed: konec za 60 s podle serveru = za 60 s i tady.
    l.apply({ locked: false, end: now + 10000 + 60000, now: now + 10000, minutes: 1, can_edit: true, can_timer: true });
    expect(l.left(now)).toBe(60);
    l.apply({ locked: true, end: 0, now });
    expect(l.left(now)).toBe(0);
    expect(l.state?.locked).toBe(true);
    vi.useRealTimers();
  });
});

type Sub = (m: Record<string, unknown>) => void;
function hassWith(snap: Record<string, unknown>) {
  let push: Sub = () => undefined;
  const ws = vi.fn(async (m: Record<string, unknown>) => ({ ...snap, ...m, now: Date.now() }));
  const subscribe = vi.fn(async (cb: Sub) => {
    push = cb;
    cb({ ...snap, now: Date.now() });
    return async () => undefined;
  });
  const hass = {
    language: "cs",
    user: { id: "u1", name: "Filip", is_admin: false },
    states: { "media_player.tv": { entity_id: "media_player.tv", state: "on", attributes: { friendly_name: "TV", device_class: "tv", supported_features: 0 } } },
    callService: vi.fn(async () => undefined),
    callWS: ws,
    connection: { subscribeMessage: subscribe },
  } as unknown as HomeAssistant;
  return { hass, ws, subscribe, push: (m: Record<string, unknown>) => push({ ...snap, ...m, now: Date.now() }) };
}

async function mount(cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement("vi-media-card") as ViMediaCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-media-card", entity: "media_player.tv", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  await new Promise((r) => setTimeout(r, 0));
  await el.updateComplete;
  return el;
}

describe("Karta Média – zámek a časovač TV", () => {
  it("kdo smí: přepínač zámku a nabídka délek; zamknout po potvrzení", async () => {
    const h = hassWith({ locked: false, end: 0, minutes: 0, protected: true, can_edit: true, can_timer: true });
    const el = await mount({ tv: { remote: "remote.tv", guard: { lock: true, timer: true, confirm: false } } }, h.hass);
    expect(h.subscribe).toHaveBeenCalledWith(expect.any(Function), { type: "vi/tv/subscribe", entity_id: "media_player.tv" }, { resubscribe: false });
    const r = el.shadowRoot!;
    expect(r.querySelector(".tvg-lock b")!.textContent).toBe("Odemknuto");
    (r.querySelector(".tvg-lock .rbtn") as HTMLButtonElement).click();
    await new Promise((x) => setTimeout(x, 0));
    expect(h.ws).toHaveBeenCalledWith({ type: "vi/tv/set", entity_id: "media_player.tv", remote: "remote.tv", locked: true });
    // Nabídka délek je plovoucí vrstva (popover); happy-dom ji nemá, řádek je pak jen ke čtení.
    expect(r.querySelector(".tvg-timer")).not.toBeNull();
  });

  it("ostatní vidí jen stav zámku a odpočet, bez přepínače a nabídky", async () => {
    const h = hassWith({ locked: true, end: 0, minutes: 0, protected: true, can_edit: false, can_timer: false });
    const el = await mount({ tv: { guard: { lock: true, timer: true } } }, h.hass);
    const r = el.shadowRoot!;
    expect(r.querySelector(".tvg-lock.locked b")!.textContent).toBe("Zapnutí zakázáno");
    expect(r.querySelector(".tvg-lock .rbtn")).toBeNull();
    expect(r.querySelector("button.tvg-timer")).toBeNull();
    expect(r.querySelector(".tvg-timer.ro b")!.textContent).toBe("Nečinný");
    h.push({ end: Date.now() + 90 * 60000, minutes: 90, locked: false });
    await el.updateComplete;
    expect(r.querySelector(".tvg-timer.run b")!.textContent).toMatch(/^1:(29|30):\d\d$/);
    expect(r.querySelector(".tvg-bar")).not.toBeNull();
  });

  it("bez zámku a časovače se nic neodebírá; malé tlačítko časovače ustoupí", async () => {
    const h = hassWith({});
    let el = await mount({ sleep: true, tv: { remote: "remote.tv" } }, h.hass);
    expect(h.subscribe).not.toHaveBeenCalled();
    expect(el.shadowRoot!.querySelector(".tvguard")).toBeNull();
    document.body.innerHTML = "";
    el = await mount({ sleep: true, tv: { guard: { timer: true } } }, hassWith({ can_timer: true, can_edit: false }).hass);
    expect(el.shadowRoot!.querySelector(".stp.sleepb")).toBeNull();
  });
});
