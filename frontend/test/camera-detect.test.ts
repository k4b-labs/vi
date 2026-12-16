import { readFileSync } from "node:fs";
import * as ts from "typescript";
import { afterEach, expect, it, vi } from "vitest";

type Cam = {
  entity: string;
  ids: string[];
  detect_popup: { close_after: number };
};
type Hass = { states: Record<string, { state: string }> };

const source = readFileSync(new URL("../src/cards/vi-camera-card.ts", import.meta.url), "utf8");
const file = ts.createSourceFile("vi-camera-card.ts", source, ts.ScriptTarget.Latest, true);

const functions = ["checkDetect", "unregisterDetect"].map((name) => {
  const node = file.statements.find(
    (statement) =>
      ts.isFunctionDeclaration(statement) && statement.name?.text === name,
  );
  if (!node) throw new Error(`Chybí ${name}`);
  return node.getText(file);
}).join("\n");

const compiled = ts.transpileModule(functions, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.None,
  },
}).outputText;

function rig(responses: Promise<Cam[]>[]) {
  let now = 0;
  vi.spyOn(Date, "now").mockImplementation(() => now);
  const open = new Set<string>();
  const dashboardConfig = vi.fn(() => responses.shift() ?? Promise.resolve([]));

  const make = new Function("deps", `
    const {
      dashboardConfig, walkCameraCards, detectPopupIds, isPopupOpen,
      openPopup, closePopup, inHours, liveCardConfig, invalidateDashboardConfig,
      window
    } = deps;
    const detectCards = new Map();
    const detectOwner = new Map();
    const detectOff = new Map();
    const detectPrev = new Map();
    const detectQuiet = new Map();
    const detectKnown = new Map();
    const detectTimers = new Map();
    let detectHass;
    let detectDash;
    let detectRevision = 0;
    let detectRun = 0;
    ${compiled}
    return { checkDetect, unregisterDetect, detectCards, detectOwner };
  `);

  const api = make({
    dashboardConfig,
    walkCameraCards: (cfg: Cam[]) => cfg,
    detectPopupIds: (cam: Cam) => cam.ids,
    isPopupOpen: (id: string) => open.has(id),
    openPopup: ({ id }: { id: string }) => { open.add(id); },
    closePopup: (id: string) => { open.delete(id); },
    inHours: () => true,
    liveCardConfig: () => ({}),
    invalidateDashboardConfig: () => {},
    // Časovač se v testu nespouští sám; kontrolu po uplynutí času vyvoláme.
    window: { clearTimeout: () => {}, setTimeout: () => 1 },
  }) as {
    checkDetect: (hass: Hass) => Promise<void>;
    unregisterDetect: (owner: object) => void;
    detectCards: Map<string, Cam>;
    detectOwner: Map<object, Cam>;
  };

  return { ...api, open, advance: (ms: number) => { now += ms; } };
}

afterEach(() => vi.restoreAllMocks());

it("po zavření okna nebere návrat neznámé kamery jako náběžnou hranu", async () => {
  const cam: Cam = {
    entity: "camera.a",
    ids: ["binary_sensor.a"],
    detect_popup: { close_after: 5 },
  };
  const hass: Hass = { states: { "binary_sensor.a": { state: "off" } } };
  const r = rig([Promise.resolve([])]);
  const popup = "vi-camera-detect-camera.a";

  r.detectCards.set(cam.entity, cam);
  await r.checkDetect(hass);
  hass.states["binary_sensor.a"].state = "on";
  await r.checkDetect(hass);
  expect(r.open.has(popup)).toBe(true);

  r.detectCards.delete(cam.entity);
  hass.states["binary_sensor.a"].state = "off";
  await r.checkDetect(hass);
  r.advance(5_001);
  await r.checkDetect(hass);
  expect(r.open.has(popup)).toBe(false);

  r.detectCards.set(cam.entity, cam);
  hass.states["binary_sensor.a"].state = "on";
  await r.checkDetect(hass);
  expect(r.open.has(popup)).toBe(false);
});

it("zastaralý dashboard nepřepíše čidlo použité k zavření otevřeného okna", async () => {
  const oldCam: Cam = {
    entity: "camera.a",
    ids: ["binary_sensor.old"],
    detect_popup: { close_after: 5 },
  };
  const newCam: Cam = {
    entity: "camera.a",
    ids: ["binary_sensor.new"],
    detect_popup: { close_after: 5 },
  };
  const hass: Hass = {
    states: {
      "binary_sensor.old": { state: "off" },
      "binary_sensor.new": { state: "off" },
    },
  };
  let resolveOld!: (cams: Cam[]) => void;
  const oldResponse = new Promise<Cam[]>((resolve) => { resolveOld = resolve; });
  const r = rig([
    oldResponse,
    Promise.resolve([newCam]),
    Promise.resolve([]),
  ]);
  const popup = "vi-camera-detect-camera.a";

  const pending = r.checkDetect(hass);
  const owner = {};
  r.detectOwner.set(owner, oldCam);
  r.unregisterDetect(owner); // zneplatní první, dosud čekající načtení

  await r.checkDetect(hass); // nový dashboard: výchozí stav čidla
  hass.states["binary_sensor.new"].state = "on";
  await r.checkDetect(hass);
  expect(r.open.has(popup)).toBe(true);

  resolveOld([oldCam]);
  await pending; // stará odpověď nesmí přepsat newCam v detectKnown

  const removedOwner = {};
  r.detectOwner.set(removedOwner, newCam);
  r.unregisterDetect(removedOwner);
  await r.checkDetect(hass); // dashboard už kameru neobsahuje
  r.advance(5_001);
  await r.checkDetect(hass);

  // Aktuální čidlo je stále zapnuté: okno se nesmí zavřít podle starého.
  expect(r.open.has(popup)).toBe(true);
});
