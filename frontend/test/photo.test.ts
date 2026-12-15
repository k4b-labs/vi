// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "../src/index";
import { PhotoPlayer, collectFolders, dateFromName, folderId, listItems, orderPhotos, LOCAL_MEDIA } from "../src/parts/photo-source";
import { captionText, mixEffect } from "../src/parts/photo-view";
import { folderLabel } from "../src/editor/media-folders";
import type { HomeAssistant } from "../src/core/types";
import { parseExif, zoneName } from "../src/parts/exif";
import { memoryYears, withMemories } from "../src/parts/photo-source";
import { isNight } from "../src/cards/vi-photo-card";
// @ts-expect-error pomocný skript bez typů
import { withExif } from "../scripts/exif-seg.mjs";

const tree: Record<string, { title: string; children: object[] }> = {
  [`${LOCAL_MEDIA}a`]: {
    title: "a",
    children: [
      { title: "2.jpg", media_content_id: `${LOCAL_MEDIA}a/2.jpg`, media_class: "image", can_expand: false },
      { title: "film.mp4", media_content_id: `${LOCAL_MEDIA}a/film.mp4`, media_class: "video", can_expand: false },
      { title: "b", media_content_id: `${LOCAL_MEDIA}a/b`, can_expand: true },
    ],
  },
  [`${LOCAL_MEDIA}a/b`]: { title: "b", children: [{ title: "1.JPG", media_content_id: `${LOCAL_MEDIA}a/b/1.JPG`, can_expand: false }] },
};
const hass = {
  language: "cs",
  states: {},
  callWS: async (m: { media_content_id: string }) => {
    const d = tree[m.media_content_id];
    if (!d) throw new Error("not found");
    return d;
  },
} as unknown as HomeAssistant;

describe("zdroje fotek", () => {
  it("krátká cesta se doplní na místní média", () => {
    expect(folderId("/media/fotky")).toBe(`${LOCAL_MEDIA}fotky`);
    expect(folderId("media-source://immich/x")).toBe("media-source://immich/x");
  });

  it("složka i s podsložkami, jen obrázky; chybějící složka nevadí", async () => {
    expect((await collectFolders(hass, [`${LOCAL_MEDIA}a`])).map((p) => p.title)).toEqual(["2", "1"]);
    expect((await collectFolders(hass, [`${LOCAL_MEDIA}a`], false)).map((p) => p.title)).toEqual(["2"]);
    expect(await collectFolders(hass, [`${LOCAL_MEDIA}neni`])).toEqual([]);
  });

  it("čitelný název složky v editoru", () => {
    expect(folderLabel(`${LOCAL_MEDIA}fotky/Moře`)).toBe("fotky/Moře");
    expect(folderLabel("media-source://media_source/zkouska/.")).toBe("zkouska");
    expect(folderLabel(`${LOCAL_MEDIA}.`)).toBe("local");
  });

  it("pořadí podle názvu a od konce", () => {
    const items = listItems(hass, ["/local/b10.jpg", "/local/b2.jpg"]);
    expect(orderPhotos(items, "name").map((p) => p.title)).toEqual(["b2", "b10"]);
    expect(orderPhotos(items, "reverse").map((p) => p.title)).toEqual(["b10", "b2"]);
  });

  it("datum z názvu souboru", () => {
    expect(dateFromName("IMG_20260715_090500")?.getDate()).toBe(15);
    expect(dateFromName("2026-05-02 jaro")?.getMonth()).toBe(4);
    expect(dateFromName("foto 123456789")).toBeUndefined();
    expect(dateFromName("20261340")).toBeUndefined();
  });

  it("popisek: složka a datum", () => {
    const shown = { url: "x", item: { id: "x", kind: "url" as const, title: "IMG_20260715_1", folder: "Moře" } };
    expect(captionText(shown, "folder_date", "cs")).toContain("Moře · ");
    expect(captionText(shown, "none", "cs")).toBe("");
  });

  it("bez zdroje hlásí prázdno", async () => {
    const p = new PhotoPlayer();
    p.hass = hass;
    p.configure({}, 20);
    await Promise.resolve();
    expect(p.status).toBe("empty");
  });
});

describe("karta Fotorámeček", () => {
  type Card = HTMLElement & { hass?: unknown; setConfig(c: unknown): void; updateComplete: Promise<unknown>; getGridOptions(): { columns: number } };
  const make = async (cfg: object): Promise<Card> => {
    const c = document.createElement("vi-photo-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-photo-card", ...cfg });
    document.body.appendChild(c);
    await c.updateComplete;
    return c;
  };

  it("bez entity se vykreslí fotka, bez záhlaví", async () => {
    const c = await make({});
    expect(c.shadowRoot!.querySelector("vi-photo-view")).toBeTruthy();
    expect(c.shadowRoot!.querySelector(".head")).toBeNull();
    c.remove();
  });

  it("záhlaví jde zapnout; minimalistická je čtvrtinová", async () => {
    const a = await make({ header_place: "above", name: "Album" });
    expect(a.shadowRoot!.textContent).toContain("Album");
    const m = await make({ layout: "minimal" });
    expect(m.shadowRoot!.querySelector("vi-photo-view")).toBeNull();
    expect(m.getGridOptions().columns).toBeLessThanOrEqual(4);
    a.remove();
    m.remove();
  });
});

describe("přechod Mix", () => {
  it("nikdy neopakuje poslední přechod a vystřídá všechny", () => {
    for (const last of ["fade", "slide", "zoom"] as const) {
      const got = [0, 0.49, 0.5, 0.999].map((r) => mixEffect(last, r));
      expect(got).not.toContain(last);
      expect(new Set(got).size).toBe(2);
    }
  });
});

describe("návrh 41", () => {
  it("datum a poloha z EXIF, zóna HA", () => {
    const jpeg = withExif(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), { date: "2023:07:14 18:30:00", lat: 50.1, lon: 14.4 });
    const info = parseExif(jpeg.buffer as ArrayBuffer);
    expect(info.taken?.getFullYear()).toBe(2023);
    expect(info.lat).toBeCloseTo(50.1, 4);
    const h = { states: { "zone.home": { state: "0", attributes: { latitude: 50.1, longitude: 14.4, radius: 100, friendly_name: "Doma" } } } } as unknown as HomeAssistant;
    expect(zoneName(h, info.lat, info.lon)).toBe("Doma");
    expect(zoneName(h, 49, 14)).toBe("");
    expect(parseExif(new Uint8Array([1, 2, 3]).buffer)).toEqual({});
  });

  it("vzpomínky: tento týden minulých let, i přes Nový rok", () => {
    expect(memoryYears(new Date(2023, 11, 10), new Date(2026, 11, 8))).toBe(3);
    expect(memoryYears(new Date(2024, 11, 31), new Date(2026, 0, 2))).toBe(1);
    expect(memoryYears(new Date(2026, 11, 8), new Date(2026, 11, 8))).toBeUndefined();
    expect(memoryYears(new Date(2023, 5, 1), new Date(2026, 11, 8))).toBeUndefined();
  });

  it("vzpomínky přednostně a jen ony; bez nich se nic nemění", () => {
    const items = listItems(hass, ["/local/a.jpg", "/local/IMG_20231208_1.jpg", "/local/b.jpg"]);
    const today = new Date(2026, 11, 8);
    expect(withMemories(items, "first", today)[0].title).toBe("IMG_20231208_1");
    expect(withMemories(items, "only", today)).toHaveLength(1);
    expect(withMemories(items, "only", new Date(2026, 5, 1))).toHaveLength(3);
    expect(orderPhotos(items, "list").map((p) => p.title)).toEqual(["a", "IMG_20231208_1", "b"]);
  });

  it("noc přes půlnoc", () => {
    const at = (h: number) => new Date(2026, 11, 8, h, 30);
    expect(isNight(undefined, undefined, at(23))).toBe(true);
    expect(isNight(undefined, undefined, at(3))).toBe(true);
    expect(isNight(undefined, undefined, at(12))).toBe(false);
    expect(isNight("13:00", "14:00", at(13))).toBe(true);
  });

  it("hodnoty a počasí na fotce, další zůstanou pod ní", async () => {
    const states = {
      "weather.x": { entity_id: "weather.x", state: "sunny", attributes: { temperature: 3.4 } },
      "sensor.a": { entity_id: "sensor.a", state: "1", attributes: { friendly_name: "A" } },
      "sensor.b": { entity_id: "sensor.b", state: "2", attributes: { friendly_name: "B" } },
      "sensor.c": { entity_id: "sensor.c", state: "3", attributes: { friendly_name: "C" } },
    };
    const c = document.createElement("vi-photo-card") as HTMLElement & { hass?: unknown; setConfig(x: unknown): void; updateComplete: Promise<unknown> };
    c.hass = { ...hass, states };
    c.setConfig({ type: "custom:vi-photo-card", weather_entity: "weather.x", values_place: "overlay", values: [{ entity: "sensor.a" }, { entity: "sensor.b" }, { entity: "sensor.c" }] });
    document.body.appendChild(c);
    await c.updateComplete;
    const view = c.shadowRoot!.querySelector("vi-photo-view") as HTMLElement & { info?: { weather?: { text: string }; values: unknown[] } };
    expect(view.info?.weather?.text).toBe("3°");
    expect(view.info?.values).toHaveLength(2);
    expect(c.shadowRoot!.textContent).toContain("C");
    c.remove();
  });
});
