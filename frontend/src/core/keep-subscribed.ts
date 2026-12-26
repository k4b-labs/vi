// Sdílený díl: odběr příkazu integrace Vi, který přežije restart HA (O260, O262).
//
// Po restartu HA se stránka připojí dřív, než integrace Vi naběhne. Knihovna HA zkusí odběr
// obnovit jen jednou, dostane chybu a dál už nepřijde nic. Proto se tu odběr obnovuje sám:
// po každém připojení znovu, a když integrace ještě neběží, zkouší to dál.
import type { HassConnection } from "./types";

const RETRY_MS = [1000, 2000, 3000, 5000, 5000, 10000, 10000, 15000, 30000, 30000, 60000, 60000];

/** Přihlásí odběr a hlídá ho. Vrací funkci pro odhlášení. onError se volá po každém neúspěšném pokusu. */
export function keepSubscribed<T>(
  connection: HassConnection,
  callback: (msg: T) => void,
  msg: Record<string, unknown>,
  onError?: (err: unknown) => void,
): () => void {
  let stopped = false;
  let generation = 0;
  let timer = 0;
  let unsub: (() => Promise<void>) | undefined;
  const drop = (f: (() => Promise<void>) | undefined) => {
    // Odhlášení po výpadku spojení může selhat, odběr už neexistuje.
    void Promise.resolve()
      .then(() => f?.())
      .catch(() => undefined);
  };
  const start = (attempt: number, gen: number): void => {
    void Promise.resolve()
      .then(() => connection.subscribeMessage<T>((m) => !stopped && gen === generation && callback(m), msg, { resubscribe: false }))
      .then(
        (f) => {
          if (stopped || gen !== generation) drop(f);
          else unsub = f;
        },
        (err) => {
          if (stopped || gen !== generation) return;
          onError?.(err);
          if (attempt < RETRY_MS.length) timer = window.setTimeout(() => start(attempt + 1, gen), RETRY_MS[attempt]);
        },
      );
  };
  const onReady = (): void => {
    window.clearTimeout(timer);
    drop(unsub);
    unsub = undefined;
    start(0, ++generation);
  };
  connection.addEventListener?.("ready", onReady);
  start(0, generation);
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    connection.removeEventListener?.("ready", onReady);
    drop(unsub);
    unsub = undefined;
  };
}
