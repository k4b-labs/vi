// Vlastní názvy zařízení na Mapě sítě, uložené v integraci Vi (vi/names/*): společné pro všechny uživatele a karty,
// mění je správce ťuknutím na zařízení. Do UniFi ani do jiných integrací Vi nic nezapisuje.
import type { HomeAssistant } from "./types";

export type NetNames = Readonly<Record<string, string>>;

const EMPTY: NetNames = {};
/** Podle spojení s HA (na stránce je jedno). */
const store = new WeakMap<object, { names: NetNames; ready: boolean }>();
const listeners = new Set<() => void>();

const clean = (v: unknown): NetNames => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter((x): x is [string, string] => typeof x[1] === "string" && !!x[1])) : EMPTY);
const keyOf = (hass: HomeAssistant): object => (hass.connection as object | undefined) ?? hass;
const put = (key: object, v: unknown) => {
  store.set(key, { names: clean(v), ready: true });
  for (const l of listeners) l();
};

/** Názvy; první volání je načte a pak ohlásí odběratelům. */
export function netNames(hass: HomeAssistant | undefined): NetNames {
  if (!hass?.callWS) return EMPTY;
  const key = keyOf(hass);
  const old = store.get(key);
  if (old) return old.names;
  store.set(key, { names: EMPTY, ready: false });
  void hass.callWS<unknown>({ type: "vi/names/get" }).then(
    (v) => put(key, v),
    () => undefined,
  );
  return EMPTY;
}

/** Přejmenovat smí správce, a jen když integrace Vi názvy umí ukládat (po aktualizaci čeká na restart HA). */
export const canRename = (hass: HomeAssistant | undefined): boolean => !!hass && hass.user?.is_admin === true && store.get(keyOf(hass))?.ready === true;

/** Prázdný název vrátí původní. Chybu (odmítnutí) předá volajícímu. */
export async function renameNet(hass: HomeAssistant, device: string, name: string): Promise<void> {
  put(keyOf(hass), await hass.callWS!<unknown>({ type: "vi/names/set", device, name: name.trim() }));
}

export function onNetNames(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
