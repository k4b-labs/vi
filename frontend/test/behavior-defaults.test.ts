// Nastavení Vi → Chování: výchozí hodnoty pro všechny karty; vlastní nastavení karty má přednost.
import { describe, expect, it } from "vitest";
import { sensitiveConfirm } from "../src/parts/confirm";
import { TOKEN_DEFAULTS } from "../src/tokens/tokens";

describe("Chování: výchozí hodnoty", () => {
  it("vestavěné hodnoty = dosavadní chování karet", () => {
    expect(TOKEN_DEFAULTS["confirm-sensitive"]).toBe("card");
    expect(TOKEN_DEFAULTS["motion-haptic"]).toBe("off");
  });

  it("potvrzení: karta s vlastním nastavením vyhrává, bez něj rozhodne výchozí", () => {
    expect(sensitiveConfirm(undefined, false)).toBeUndefined();
    expect(sensitiveConfirm(undefined, true)).toEqual({ turn_on: true });
    expect(sensitiveConfirm({ turn_on: false }, true)).toEqual({ turn_on: false });
    expect(sensitiveConfirm({ turn_off: true }, false)).toEqual({ turn_off: true });
  });
});
