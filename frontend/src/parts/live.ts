// Průběžné odesílání během tažení (koment 602): světlo, hlasitost apod. se mění pod prstem, ne až po puštění.
// Nejvýš jedna zpráva za LIVE_MS, ať se zařízení nezahltí; poslední poloha se vždy doručí.

export const LIVE_MS = 300;
/** Světla (jas, barva, teplota) častěji a s krátkým prolnutím, ať se mění plynule (koment 604). */
export const LIGHT_MS = 150;
export const LIGHT_FADE_S = 0.2;

/** Právě běží průběžné odeslání (volání služby k němu přidá prolnutí světla). */
export const liveSend = { active: false };

/**
 * Jak často posílat během tažení (ms); false = až po puštění (rolety, ventily a zámky: rozjížděl by se motor).
 */
export const liveMs = (entity: string | undefined): number | false => (!entity || /^(cover|valve|lock)\./.test(entity) ? false : entity.startsWith("light.") ? LIGHT_MS : LIVE_MS);

export class Throttle {
  private last = 0;
  private timer?: ReturnType<typeof setTimeout>;
  /** Už se během tohoto tažení něco odeslalo. */
  used = false;

  constructor(private ms = LIVE_MS) {}

  run(send: () => void): void {
    this.stop();
    const go = () => {
      this.last = Date.now();
      this.used = true;
      liveSend.active = true;
      try {
        send();
      } finally {
        liveSend.active = false;
      }
    };
    const wait = this.last + this.ms - Date.now();
    if (wait <= 0) go();
    else this.timer = setTimeout(go, wait);
  }

  stop(): void {
    clearTimeout(this.timer);
  }
}
