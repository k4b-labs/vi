// Automatika volby Auto: jednou na každém zařízení (a znovu po nové verzi Vi) krátce změří,
// jak zařízení zvládá plný režim, a při nízké plynulosti zapne úsporný režim.
//
// Klidná stránka nic nevykresluje, takže by naměřila 60 FPS i na slabém tabletu. Proto se
// na 2,5 s vloží téměř neviditelná zátěž: skleněné karty s rozmazanou otáčející se září nad
// pohyblivým pozadím (stejné jako v testu výkonu, kde Tab S2 měl 13 FPS a S23+ 120 FPS).
import { VI_VERSION } from "../const";
import { measureFrames } from "./frame-meter";
import { getAutoResult, getPerfChoice, setAutoResult, type AutoResult, type PerfMode } from "./perf-mode";

/** Pod touto hodnotou (FPS v plném režimu) se zapne úsporný režim. */
export const LOW_MODE_FPS_THRESHOLD = 45;
const START_DELAY_MS = 4000;
const SETTLE_MS = 500;
const MEASURE_MS = 2000;
const CARDS = 12;

export function decideMode(fps: number): PerfMode {
  return fps < LOW_MODE_FPS_THRESHOLD ? "low" : "full";
}

/** Je potřeba měřit? Jen při volbě Auto a když chybí výsledek pro tuto verzi. */
export function needsCalibration(): boolean {
  return getPerfChoice() === "auto" && getAutoResult()?.version !== VI_VERSION;
}

// Zátěž odpovídá plnému režimu (pevné hodnoty: měření nesmí ovlivnit vlastní vzhled uživatele).
const WORKLOAD_CSS = `
:host { position: fixed; inset: 0; z-index: 2147483647; pointer-events: none; opacity: 0.02; overflow: hidden; contain: strict; }
.bg { position: absolute; inset: 0; }
.blob { position: absolute; width: 60vmax; height: 60vmax; border-radius: 50%; filter: blur(40px); opacity: .6; animation: drift 3s ease-in-out infinite alternate; }
.b1 { background: #35c6ff; left: -10vmax; top: -10vmax; }
.b2 { background: #ff4fa3; right: -15vmax; bottom: -15vmax; animation-direction: alternate-reverse; }
@keyframes drift { to { transform: translate(15vw, 12vh); } }
.grid { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; padding: 16px; }
.card { height: 150px; border-radius: 28px; border: 1px solid rgba(255,255,255,.22);
  background: linear-gradient(160deg, rgba(255,255,255,.22), rgba(255,255,255,.08) 50%, rgba(255,255,255,.05));
  backdrop-filter: blur(22px) saturate(140%); box-shadow: 0 12px 32px rgba(0,0,0,.35); position: relative; }
.glow { position: absolute; left: 24px; top: 24px; width: 40px; height: 40px; border-radius: 50%;
  background: linear-gradient(135deg, #35c6ff, #ff4fa3, #ffb43a); filter: blur(8px); animation: hue 3s linear infinite; }
@keyframes hue { to { filter: blur(8px) hue-rotate(360deg); } }
`;

function mountWorkload(): HTMLElement {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.setAttribute("data-vi-calibration", "");
  const root = host.attachShadow({ mode: "open" });
  const cards = Array.from({ length: CARDS }, () => '<div class="card"><span class="glow"></span></div>').join("");
  root.innerHTML = `<style>${WORKLOAD_CSS}</style><div class="bg"><span class="blob b1"></span><span class="blob b2"></span></div><div class="grid">${cards}</div>`;
  document.body.appendChild(host);
  return host;
}

let running: Promise<AutoResult | undefined> | undefined;

/** Změří zařízení hned (např. tlačítkem „Změřit znovu“). Nikdy nevyhodí výjimku. */
export function calibrateNow(): Promise<AutoResult | undefined> {
  if (running) return running;
  running = (async () => {
    let host: HTMLElement | undefined;
    try {
      if (document.visibilityState !== "visible") return undefined;
      host = mountWorkload();
      await new Promise((r) => setTimeout(r, SETTLE_MS));
      const stats = await measureFrames(MEASURE_MS);
      // Stránka mezitím přešla do pozadí: měření neplatí.
      if (document.visibilityState !== "visible" || stats.frames < 5) return undefined;
      const result: AutoResult = { mode: decideMode(stats.fps), fps: stats.fps, version: VI_VERSION };
      setAutoResult(result);
      return result;
    } catch (err) {
      console.warn("Vi: měření výkonu se nepovedlo.", err);
      return undefined;
    } finally {
      host?.remove();
      running = undefined;
    }
  })();
  return running;
}

/** Po načtení stránky počká, až se HA usadí, a změří zařízení, pokud je to potřeba. */
export function startAutoCalibration(delayMs = START_DELAY_MS): void {
  if (!needsCalibration()) return;
  window.setTimeout(() => {
    if (needsCalibration()) void calibrateNow();
  }, delayMs);
}
