// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { render } from "lit";
import { LoginNotice, missingLogins } from "../src/editor/login-notice";
import type { HomeAssistant } from "../src/core/types";

const ha = (subs: { subentry_type: string; unique_id: string }[], admin = true) =>
  ({
    user: { is_admin: admin },
    entities: { "camera.a": { platform: "unifiprotect" }, "media_player.k": { platform: "kodi" }, "media_player.x": { platform: "sonos" } },
    callWS: async (m: { type: string }) =>
      m.type === "config_entries/get" ? [{ entry_id: "e" }] : m.type === "config_entries/subentries/list" ? subs : { id: "r1" },
  }) as unknown as HomeAssistant;
const kodi = (id: string) => ({ subentry_type: "kodi_login", unique_id: `kodi_login_${id}` });

describe("chybějící přihlášení v editoru", () => {
  it("Kodi podle své entity, Protect podle konzole", async () => {
    const ids = ["camera.a", "media_player.k", "media_player.x"];
    expect(await missingLogins(ha([]), ids)).toEqual(["protect", "kodi"]);
    expect(await missingLogins(ha([kodi("jine"), { subentry_type: "unifi_login", unique_id: "unifi_login_c_n" }]), ids)).toEqual(["kodi"]);
    expect(await missingLogins(ha([kodi("r1"), { subentry_type: "unifi_login", unique_id: "unifi_login_n_s" }]), ids)).toEqual(["protect"]);
    expect(await missingLogins(ha([kodi("r1")]), ["media_player.k", "media_player.x"])).toEqual([]);
  });

  it("pruh jen správci; po přihlášení a návratu do okna zmizí", async () => {
    const subs: ReturnType<typeof kodi>[] = [];
    const box = document.createElement("div");
    let hass = ha(subs);
    const draw = () => render(n.render(hass, ["media_player.k", undefined], (k) => k), box);
    const n: LoginNotice = new LoginNotice(() => draw());
    const wait = () => new Promise((r) => setTimeout(r, 0));
    draw();
    await wait();
    expect(box.querySelector("a")?.getAttribute("href")).toBe("/config/integrations/integration/vi");
    subs.push(kodi("r1"));
    n.recheck();
    await wait();
    expect(box.querySelector(".login-note")).toBeNull();
    subs.length = 0;
    hass = ha(subs, false);
    n.recheck();
    await wait();
    expect(box.querySelector(".login-note")).toBeNull();
  });
});
