// @vitest-environment happy-dom
// Komenty O141–O148 (22. 12. 2026): kdo smí ovládat Tlačítko, poloha podle času bez viditelné entity Vi,
// písmo seznamu rolet a popisky v pořadí částí.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViButtonCard } from "../src/cards/vi-button-card";
import { ViCoverCard } from "../src/cards/vi-cover-card";
import { ViCoverCardEditor } from "../src/cards/vi-cover-card-editor";
import { toggleUser } from "../src/editor/users-field";
import type { HomeAssistant } from "../src/core/types";

const def = (n: string, c: CustomElementConstructor) => customElements.get(n) ?? customElements.define(n, c);
def("vi-button-card", ViButtonCard);
def("vi-cover-card", ViCoverCard);
def("vi-cover-card-editor", ViCoverCardEditor);
def("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));
const tick = () => new Promise((r) => setTimeout(r, 0));

const cover = (id: string, extra: Record<string, unknown> = {}, state = "open") => ({ entity_id: id, state, attributes: { friendly_name: id, supported_features: 15, current_position: 40, ...extra } });
const mk = (o: Partial<HomeAssistant> & Record<string, unknown> = {}) =>
  ({
    language: "cs",
    user: { id: "u1", name: "A", is_admin: true },
    states: { "input_boolean.x": { entity_id: "input_boolean.x", state: "off", attributes: { friendly_name: "Údržba" } }, "cover.a": cover("cover.a"), "cover.b": cover("cover.b"), "vacuum.v": { entity_id: "vacuum.v", state: "docked", attributes: {} } },
    callService: vi.fn(async () => undefined),
    ...o,
  }) as unknown as HomeAssistant;

type El = HTMLElement & { hass?: HomeAssistant; setConfig(c: never): void; updateComplete: Promise<unknown> };
async function mount(tag: string, cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement(tag) as El;
  el.hass = hass;
  el.setConfig(cfg as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("Tlačítko: ovládat smí jen vybraní (O141)", () => {
  const cfg = (allowed_users?: string[]) => ({ type: "custom:vi-button-card", entity: "input_boolean.x", show: "both", ...(allowed_users ? { allowed_users } : {}) });

  it("vybraný a karta bez omezení ovládají jako dřív", async () => {
    for (const list of [undefined, [], ["u1"]]) {
      const h = mk();
      const el = await mount("vi-button-card", cfg(list), h);
      expect(el.hasAttribute("data-denied")).toBe(false);
      el.shadowRoot!.querySelector<HTMLElement>(".tile")!.click();
      await tick();
      expect(h.callService).toHaveBeenCalledTimes(1);
    }
  });

  it("ostatní: „Nemáte oprávnění“, ťuknutí ani podržení nic neudělá", async () => {
    const h = mk();
    const el = await mount("vi-button-card", cfg(["u2"]), h);
    const info = vi.fn();
    const toast = vi.fn();
    document.body.addEventListener("hass-more-info", info);
    document.body.addEventListener("hass-notification", toast);
    expect(el.shadowRoot!.querySelector(".bstate")!.textContent).toBe("Nemáte oprávnění");
    const tile = el.shadowRoot!.querySelector<HTMLElement>(".tile")!;
    tile.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, button: 0 }));
    await new Promise((r) => setTimeout(r, 700));
    tile.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, composed: true }));
    tile.click();
    await tick();
    expect(h.callService).not.toHaveBeenCalled();
    expect(info).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledTimes(1);
  });

  it("poslední vybraný uživatel nejde odebrat (prázdný seznam = smí všichni)", () => {
    expect(toggleUser(["a"], "a", false)).toEqual(["a"]);
    expect(toggleUser(["a", "b"], "a", false)).toEqual(["b"]);
    expect(toggleUser(["a"], "b", true)).toEqual(["a", "b"]);
  });
});

describe("Rolety: texty (O144–O146)", () => {
  it("popisky v pořadí částí (O147): místo podle order, vlastní písmo, bez popisků beze změny", async () => {
    const base = { type: "custom:vi-cover-card", entity: "cover.a", covers: ["cover.b"] };
    const plain = await mount("vi-cover-card", base, mk());
    expect(plain.shadowRoot!.querySelector(".plabel")).toBeNull();
    const el = await mount("vi-cover-card", { ...base, captions: [{ id: "1", text: "Všechny screeny", font: { size: 19 } }], order: ["covers", "label:1", "modes", "label:9"] }, mk());
    const all = el.shadowRoot!.querySelectorAll(".plabel");
    expect(all.length).toBe(1);
    expect(all[0].textContent).toBe("Všechny screeny");
    expect(all[0].previousElementSibling!.querySelector(".cv-members")).not.toBeNull();
    expect(all[0].nextElementSibling!.querySelector(".cbar")).not.toBeNull();
    expect(el.shadowRoot!.querySelector("style")!.textContent).toContain('.plabel[data-l="1"] { font-size: 19px }');
  });

  it("editor: přidat, přesunout a odebrat popisek", async () => {
    const ed = (await mount("vi-cover-card-editor", { type: "custom:vi-cover-card", entity: "cover.a", covers: ["cover.b"] }, mk())) as El & { config: { captions?: unknown[]; order?: string[] }; renderOrder(): unknown };
    const { render } = await import("lit");
    const box = document.createElement("div");
    const draw = () => render(ed.renderOrder() as never, box);
    draw();
    box.querySelector<HTMLElement>("button.add")!.click();
    expect(ed.config.captions).toEqual([{ id: "1" }]);
    expect(ed.config.order![0]).toBe("label:1");
    draw();
    const list = box.querySelector("vi-action-list")!;
    list.dispatchEvent(new CustomEvent("item-move", { detail: { from: 0, to: 1 } }));
    expect(ed.config.order![1]).toBe("label:1");
    draw();
    list.dispatchEvent(new CustomEvent("item-remove", { detail: { index: 1 } }));
    expect(ed.config.captions).toBeUndefined();
    expect(ed.config.order).not.toContain("label:1");
  });

  it("písmo celého seznamu i jedné rolety", async () => {
    const el = await mount("vi-cover-card", { type: "custom:vi-cover-card", entity: "cover.a", covers: [{ entity: "cover.b", fonts: { name: { size: 21 } } }], fonts: { member_name: { size: 18 } } }, mk());
    const css = el.shadowRoot!.querySelector("style")!.textContent!;
    expect(css).toContain(".cv-mtitle { font-size: 18px }");
    expect(css).toContain('[data-m="cover.b"] .cv-mtitle { font-size: 21px }');
    expect(el.shadowRoot!.querySelector('[data-m="cover.b"] .cv-mtitle')).not.toBeNull();
  });
});

describe("Editor Rolet: poloha podle času (O142)", () => {
  type Ed = El & { config: { entity?: string }; timedToggle(s: string, on: boolean): Promise<void>; timedSource(id?: string): string | undefined; timed?: object };
  const ws = (items: Record<string, unknown>, calls: Record<string, unknown>[]) =>
    vi.fn(async (m: Record<string, unknown>) => {
      if (m.type === "vi/timed_cover/list") return { items };
      calls.push(m);
      return { entity_id: m.remove ? null : `cover.vi_${String(m.source).split(".")[1]}` };
    });

  it("víc klepnutí založí jednu entitu, pole dál ukazuje původní roletu, vypnutí ji smaže", async () => {
    const calls: Record<string, unknown>[] = [];
    const ed = (await mount("vi-cover-card-editor", { type: "custom:vi-cover-card", entity: "cover.a" }, mk({ callWS: ws({}, calls) } as never))) as Ed;
    await tick();
    await Promise.all([ed.timedToggle("cover.a", true), ed.timedToggle("cover.a", true), ed.timedToggle("cover.a", true)]);
    expect(calls).toEqual([{ type: "vi/timed_cover/set", source: "cover.a", open_s: 30, close_s: 30 }]);
    expect(ed.config.entity).toBe("cover.vi_a");
    expect(ed.timedSource(ed.config.entity)).toBe("cover.a");
    await ed.timedToggle("cover.a", false);
    expect(calls[1]).toEqual({ type: "vi/timed_cover/set", source: "cover.a", remove: true });
    expect(ed.config.entity).toBe("cover.a");
  });

  it("změna doby se uloží do integrace a HA o ní ví (jde Uložit, O148); vypnutí zápis smaže", async () => {
    const calls: Record<string, unknown>[] = [];
    const ed = (await mount("vi-cover-card-editor", { type: "custom:vi-cover-card", entity: "cover.vi_a" }, mk({ callWS: ws({ "cover.a": { open_s: 15, close_s: 14, tilt_deg: 90, entity_id: "cover.vi_a" } }, calls) } as never))) as Ed & { config: { timed?: unknown } };
    await tick();
    await ed.updateComplete;
    const changed = vi.fn();
    ed.addEventListener("config-changed", changed);
    const inp = ed.shadowRoot!.querySelector<HTMLInputElement>(".swb input")!;
    inp.value = "12.5";
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    inp.dispatchEvent(new Event("change", { bubbles: true }));
    expect(changed).toHaveBeenCalled();
    expect(ed.config.timed).toEqual({ open_s: 12.5, close_s: 14, tilt_deg: 90 });
    await new Promise((r) => setTimeout(r, 700));
    await ed.updateComplete;
    expect(calls).toEqual([{ type: "vi/timed_cover/set", source: "cover.a", open_s: 12.5, close_s: 14, tilt_deg: 90 }]);
    expect(ed.shadowRoot!.querySelector(".swb [role=status]")!.textContent).toContain("Uloženo");
    await ed.timedToggle("cover.a", false);
    expect(ed.config.timed).toBeUndefined();
  });

  it("nedostupná entita Vi (bez atributů) se pozná podle seznamu z integrace", async () => {
    const h = mk({ callWS: ws({ "cover.a": { open_s: 15, close_s: 14, entity_id: "cover.vi_a" } }, []) } as never);
    (h.states as Record<string, unknown>)["cover.vi_a"] = { entity_id: "cover.vi_a", state: "unavailable", attributes: {} };
    const ed = (await mount("vi-cover-card-editor", { type: "custom:vi-cover-card", entity: "cover.vi_a" }, h)) as Ed;
    await tick();
    await ed.updateComplete;
    expect(ed.timedSource("cover.vi_a")).toBe("cover.a");
    expect(ed.shadowRoot!.querySelector(".swb .tog.on")).not.toBeNull();
  });
});
