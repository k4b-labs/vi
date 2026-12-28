// @vitest-environment happy-dom
// Záložka HA typu Panel: karty Vi si nechají odstup, Fotorámeček a Kamera ne, jinde se nic nemění.
import { expect, it } from "vitest";
import { ViCalendarCard } from "../src/cards/vi-calendar-card";
import { ViCameraCard } from "../src/cards/vi-camera-card";
import { ViPhotoCard } from "../src/cards/vi-photo-card";
import { ViStackCard } from "../src/cards/vi-stack-card";

const T = { "zk-cal": ViCalendarCard, "zk-cam": ViCameraCard, "zk-photo": ViPhotoCard, "zk-stack": ViStackCard };
for (const [k, c] of Object.entries(T)) customElements.define(k, c as unknown as CustomElementConstructor);

const mark = (tag: string, view: string) => {
  const host = document.createElement(view);
  const card = document.createElement("hui-card");
  const el = document.createElement(tag);
  host.attachShadow({ mode: "open" }).append(card);
  card.append(el);
  document.body.append(host);
  return el.hasAttribute("data-panel-view");
};

it("odstup jen v záložce typu Panel a jen u karet, které nejsou přes celou obrazovku", () => {
  expect(Object.keys(T).map((t) => mark(t, "hui-panel-view"))).toEqual([true, false, false, true]);
  expect(Object.keys(T).map((t) => mark(t, "hui-grid-section"))).toEqual([false, false, false, false]);
});
