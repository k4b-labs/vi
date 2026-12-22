// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { html } from "lit";
import { ViCardBase, entityStatus } from "../src/core/card-base";
import { TOKEN_DEFAULTS, tokenGroup, tv, type TokenName } from "../src/tokens/tokens";
import { cardBaseStyles } from "../src/core/card-styles";
import type { HomeAssistant, LovelaceCardConfig } from "../src/core/types";

const hass = (states: Record<string, string>, callService?: HomeAssistant["callService"]) =>
  ({
    states: Object.fromEntries(Object.entries(states).map(([id, s]) => [id, { entity_id: id, state: s, attributes: {} }])),
    callService,
    language: "cs",
  }) as unknown as HomeAssistant;

class TestCard extends ViCardBase<LovelaceCardConfig & { entity?: string; boom?: boolean }> {
  renders = 0;
  protected validateConfig(c: { entity?: string }) {
    return c.entity === "bad" ? "card.error_config" : "";
  }
  protected watchedEntities() {
    return [this.config?.entity];
  }
  protected renderCard() {
    this.renders++;
    if (this.config?.boom) throw new Error("boom");
    return html`<div class="card">${this.heldValue("v", this.stateOf(this.config?.entity)?.state)}</div>`;
  }
  // zpřístupnění pro test
  holdPublic(v: unknown) {
    this.hold("v", v);
  }
  call(...a: Parameters<ViCardBase["callService"]>) {
    return this.callService(...a);
  }
}
customElements.define("vi-test-card", TestCard);

async function mount(config: Record<string, unknown>, h: HomeAssistant) {
  const el = document.createElement("vi-test-card") as TestCard;
  el.hass = h;
  el.setConfig({ type: "custom:vi-test-card", ...config });
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}
const text = (el: TestCard) => el.shadowRoot?.textContent?.trim() ?? "";

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("tokeny", () => {
  it("všechny názvy jsou ve tvaru skupina-název a mají vestavěnou hodnotu", () => {
    for (const [name, value] of Object.entries(TOKEN_DEFAULTS)) {
      expect(name).toMatch(/^[a-z]+(-[a-z0-9]+)+$/);
      expect(String(value).length).toBeGreaterThan(0);
    }
  });

  it("tv() dá var() s vestavěnou hodnotou", () => {
    expect(tv("radius-card").cssText).toBe("var(--vi-radius-card, 28px)");
  });

  it("skupiny pro Převzít výchozí vzhled", () => {
    expect(tokenGroup("color-accent-1")).toBe("colors");
    expect(tokenGroup("radius-card")).toBe("shape");
    expect(tokenGroup("font-size-title")).toBe("font");
    expect(tokenGroup("glass-blur")).toBe("effects");
    // Posuvníky a ovladač mají vlastní skupinu (vzhledy posuvníků, 22. 11. 2026).
    expect(tokenGroup("size-slider")).toBe("controls");
    expect(tokenGroup("dial-fill")).toBe("controls");
    expect(tokenGroup("radius-card")).toBe("shape");
    expect(tokenGroup("opacity-unavail" as TokenName)).toBeUndefined();
  });

  it("společné styly karty nemají pevné barvy mimo var()", () => {
    const withoutVars = cardBaseStyles.cssText.replace(/var\([^()]*(\([^()]*\)[^()]*)*\)/g, "");
    expect(withoutVars).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });
});

describe("stav entity", () => {
  it("rozliší zapnuto, vypnuto, nedostupné, chybějící a bez entity", () => {
    const h = hass({ "light.a": "on", "light.b": "off", "light.c": "unavailable", "sensor.t": "21.5" });
    expect(entityStatus(h, "light.a")).toBe("on");
    expect(entityStatus(h, "light.b")).toBe("off");
    expect(entityStatus(h, "light.c")).toBe("unavailable");
    expect(entityStatus(h, "light.x")).toBe("missing");
    expect(entityStatus(h, undefined)).toBe("none");
    expect(entityStatus(h, "sensor.t")).toBe("on");
  });
});

describe("základ karty", () => {
  it("chybná konfigurace se ukáže v kartě, výjimka nevznikne", async () => {
    const el = await mount({ entity: "bad" }, hass({}));
    expect(text(el)).toContain("Konfigurace karty není v pořádku");
  });

  it("chyba při vykreslení se ukáže v kartě", async () => {
    const el = await mount({ entity: "light.a", boom: true }, hass({ "light.a": "on" }));
    expect(text(el)).toContain("Kartu se nepodařilo vykreslit");
  });

  it("drží novou hodnotu do potvrzení z HA, nejvýš 2 s", async () => {
    vi.useFakeTimers();
    const el = await mount({ entity: "input_number.x" }, hass({ "input_number.x": "20" }));
    el.holdPublic("70");
    await el.updateComplete;
    expect(text(el)).toBe("70");
    // HA ještě posílá starou hodnotu: drží se nová
    el.hass = hass({ "input_number.x": "20" });
    await el.updateComplete;
    expect(text(el)).toBe("70");
    // Po 2 s bez potvrzení se vrátí skutečná hodnota
    vi.advanceTimersByTime(2100);
    el.hass = hass({ "input_number.x": "21" });
    await el.updateComplete;
    expect(text(el)).toBe("21");
  });

  it("nepřekresluje se při změně cizí entity", async () => {
    const el = await mount({ entity: "light.a" }, hass({ "light.a": "on", "light.b": "off" }));
    const before = el.renders;
    const states = { ...el.hass!.states, "light.b": { entity_id: "light.b", state: "on", attributes: {} } };
    el.hass = { ...el.hass!, states } as HomeAssistant;
    await el.updateComplete;
    expect(el.renders).toBe(before);
  });

  it("chyba služby vrátí drženou hodnotu a ukáže hlášku", async () => {
    const call = vi.fn(async () => {
      throw new Error("x");
    });
    const el = await mount({ entity: "input_number.x" }, hass({ "input_number.x": "20" }, call));
    el.holdPublic("70");
    const ok = await el.call("input_number", "set_value", { value: 70 }, ["v"]);
    await el.updateComplete;
    expect(ok).toBe(false);
    expect(text(el)).toBe("20");
  });
});

describe("překreslení na žádost karty", () => {
  it("nový hass ve stejném okamžiku žádost nespolkne (okno potvrzení se musí otevřít)", async () => {
    const h = hass({ "light.a": "on" });
    const el = await mount({ entity: "light.a" }, h);
    const n = el.renders;
    el.hass = { ...h };
    await el.updateComplete;
    expect(el.renders).toBe(n); // sledovaná entita beze změny
    el.requestUpdate();
    el.hass = { ...h };
    await el.updateComplete;
    expect(el.renders).toBe(n + 1);
    el.hass = { ...h };
    await el.updateComplete;
    expect(el.renders).toBe(n + 1); // žádost platí jen jednou
  });
});
