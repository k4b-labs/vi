// Plynulá změna rychlosti čar (koment O404). Čáry se stejnou rychlostí sdílejí jednu animaci (méně práce pro slabý tablet);
// při změně provozu čára přejde k jiné animaci. Všechny běží podle společných hodin stránky, proto je poloha vzoru
// kdykoli známá, a čára přejde až ve chvíli, kdy se vzory obou rychlostí kryjí: nic neposkočí.

/** Rychlost, kterou má čára teď (`v`), a za kolik ms to zkusit znovu, když na překrytí ještě čeká. */
export function paceNow(cur: number | undefined, want: number, cycle: (v: number) => number, now: number): { v: number; wait?: number } {
  if (cur === undefined || cur === want) return { v: want };
  // Kolikrát za ms jeden vzor druhý předběhne; celé číslo = kryjí se.
  const r = Math.abs(1 / cycle(cur) - 1 / cycle(want));
  if (!(r > 0) || !Number.isFinite(r)) return { v: want };
  const off = (now * r) % 1;
  // Časovač přijde o pár ms vedle: u velkého rozdílu rychlostí je dovolená odchylka větší.
  const near = Math.min(0.2, Math.max(0.03, r * 20));
  return off < near || off > 1 - near / 2 ? { v: want } : { v: cur, wait: Math.max(4, (1 - off) / r) };
}

/** Další krok k rychlosti `want`: drobný výkyv provozu rychlost nemění, větší změna jde po jednom kroku (rozjezd a brzdění). */
export function easeStep(cur: number | undefined, want: number): number {
  if (cur === undefined || Math.abs(want - cur) < 2) return cur ?? want;
  return cur + Math.sign(want - cur);
}

/** Jak dlouho čára po posledním provozu ještě pomalu teče: data chodí po 10 s a krátká nula by ji pořád zastavovala. */
export const FLOW_HOLD = 30_000;

/** Provoz pro animaci: krátká pauza je nejmenší provoz, ne nula. `alive` = kdy zařízení naposledy něco přeneslo. */
export function holdRates<R extends { down?: number; up?: number; sum?: boolean }>(rates: Map<string, R>, alive: Map<string, number>, now: number): Map<string, R> {
  const out = new Map(rates);
  for (const [id, r] of rates) {
    if (r.sum) continue;
    if ((r.down ?? 0) + (r.up ?? 0) > 0) alive.set(id, now);
    else if (now - (alive.get(id) ?? -Infinity) < FLOW_HOLD) out.set(id, { ...r, down: 1 });
  }
  return out;
}

/** Srovná animace v `root` na společné hodiny; nová nebo přesunutá čára by jinak začala od začátku. */
export function alignFlows(root: Element | null | undefined): void {
  for (const a of root?.getAnimations?.({ subtree: true }) ?? []) if (a.playState === "running" && a.startTime !== 0) a.startTime = 0;
}
