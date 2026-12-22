// Průběžné odesílání během tažení (koment 602): světlo, hlasitost apod. se mění pod prstem, ne až po puštění.
// Nejvýš jedna zpráva za LIVE_MS, ať se zařízení nezahltí; poslední poloha se vždy doručí.

export const LIVE_MS = 300;
/** Světla (jas, barva, teplota) častěji a s krátkým prolnutím, ať se mění plynule (koment 604). */
// Koment O66 (21. 12. 2026): s 150 ms a prolnutím 0,2 s jas po Zigbee skákal (zprávy se ve síti shlukují).
// Prolnutí delší než odstup zpráv: světlo se pořád plynule blíží k poloze prstu.
export const LIGHT_MS = 200;
export const LIGHT_FADE_S = 0.5;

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

  /** Poslední hodnota po puštění: po průběžném odesílání také s prolnutím, ať světlo na konci neskočí. */
  finish(send: () => void): void {
    this.stop();
    if (!this.used) return send();
    liveSend.active = true;
    try {
      send();
    } finally {
      liveSend.active = false;
    }
  }
}
