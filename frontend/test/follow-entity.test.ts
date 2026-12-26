// Nová karta se drží vybrané entity (koment O257).
import { describe, expect, it } from "vitest";
import { ViEntitiesCard } from "../src/cards/vi-entities-card";
import { ViModeCard } from "../src/cards/vi-mode-card";
import { followEntity } from "../src/editor/editor-base";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-entities-card")) customElements.define("vi-entities-card", ViEntitiesCard);
if (!customElements.get("vi-mode-card")) customElements.define("vi-mode-card", ViModeCard);

const st = (id: string) => ({ entity_id: id, state: "1", attributes: {} });
const hass = { states: Object.fromEntries(["light.a", "light.b", "input_boolean.x", "input_number.n", "number.min_soc"].map((i) => [i, st(i)])) } as unknown as HomeAssistant;
const pick = (prev: Record<string, unknown>) => followEntity(prev, { ...prev, entity: "number.min_soc" }, "number.min_soc", hass);

describe("followEntity", () => {
  it("Entity: ukázkový řádek nahradí vybraná entita", () => {
    expect(pick({ type: "custom:vi-entities-card", ...ViEntitiesCard.getStubConfig(hass) }).rows).toEqual(["number.min_soc"]);
  });
  it("Entity: vlastní řádky zůstanou", () => {
    expect(pick({ type: "custom:vi-entities-card", rows: ["light.b"] }).rows).toEqual(["light.b"]);
  });
  it("Režim: ukázkový ovladač a posuvník zmizí, vlastní zůstane", () => {
    const stub = { type: "custom:vi-mode-card", ...ViModeCard.getStubConfig(hass) };
    expect(pick(stub)).toEqual({ type: "custom:vi-mode-card", entity: "number.min_soc" });
    expect(pick({ ...stub, dial_entity: "number.min_soc" }).dial_entity).toBe("number.min_soc");
  });
});
