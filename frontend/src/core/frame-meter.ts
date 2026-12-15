// Sdílený díl: měření plynulosti vykreslování (snímky za sekundu a nejhorší snímky).
// Použije ho sonda 5 a později automatický režim nízkého výkonu.

export interface FrameStats {
  /** Průměrný počet snímků za sekundu. */
  fps: number;
  /** 95 % snímků bylo kratších než tato hodnota (ms). */
  p95Ms: number;
  /** Nejdelší snímek (ms). */
  worstMs: number;
  /** Podíl snímků delších než 1,5× cílového snímku (60 Hz → 25 ms), v procentech. */
  jankPct: number;
  frames: number;
}

/** Spočítá statistiku z časových razítek snímků (ms, vzestupně). */
export function statsFromTimestamps(stamps: number[]): FrameStats {
  if (stamps.length < 2) return { fps: 0, p95Ms: 0, worstMs: 0, jankPct: 0, frames: 0 };
  const deltas: number[] = [];
  for (let i = 1; i < stamps.length; i++) deltas.push(stamps[i] - stamps[i - 1]);
  const total = stamps[stamps.length - 1] - stamps[0];
  const sorted = [...deltas].sort((a, b) => a - b);
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  const jank = deltas.filter((d) => d > 25).length;
  const round1 = (n: number) => Math.round(n * 10) / 10;
  return {
    fps: round1((deltas.length * 1000) / total),
    p95Ms: round1(p95),
    worstMs: round1(sorted[sorted.length - 1]),
    jankPct: round1((jank * 100) / deltas.length),
    frames: deltas.length,
  };
}

/** Měří snímky po dobu durationMs pomocí requestAnimationFrame. */
export function measureFrames(durationMs: number): Promise<FrameStats> {
  return new Promise((resolve) => {
    const stamps: number[] = [];
    const tick = (t: number) => {
      stamps.push(t);
      if (t - stamps[0] < durationMs) requestAnimationFrame(tick);
      else resolve(statsFromTimestamps(stamps));
    };
    requestAnimationFrame(tick);
  });
}

/** Krátký popis zařízení pro zápis výsledků. coresLabel je přeložené slovo „jader“. */
export function deviceInfo(coresLabel: string): string {
  const chrome = /Chrome\/(\d+)/.exec(navigator.userAgent)?.[1] ?? "?";
  const android = /Android ([\d.]+)/.exec(navigator.userAgent)?.[1];
  const nav = navigator as Navigator & { deviceMemory?: number };
  return [
    `Chrome ${chrome}`,
    android ? `Android ${android}` : "",
    `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio}x`,
    `${navigator.hardwareConcurrency ?? "?"} ${coresLabel}`,
    nav.deviceMemory ? `${nav.deviceMemory} GB` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
