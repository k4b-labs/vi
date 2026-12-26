// Sdílený díl: synchronizace Nastavení Vi s integrací přes websocket.
//
// Po načtení balíčku počká na připojení HA a přihlásí se k odběru vi/settings/subscribe.
// Integrace pošle výchozí vzhled a můj vzhled hned a pak po každé změně,
// která se přihlášeného uživatele týká. Vrstvy se spojí podle priority
// (můj vzhled > výchozí vzhled > vestavěné hodnoty) a předají motoru tokenů.
// Když integrace neběží, zůstanou hodnoty z cache.
import { applyTokens } from "../tokens/engine";
import { keepSubscribed } from "./keep-subscribed";
import type { HassConnection, HomeAssistant, ViSettingsData, SettingsScope } from "./types";

type Listener = (settings: ViSettingsData) => void;

let settings: ViSettingsData | undefined;
let started = false;
const listeners = new Set<Listener>();

function findHass(): HomeAssistant | undefined {
  const root = document.querySelector("home-assistant") as (Element & { hass?: HomeAssistant }) | null;
  return root?.hass;
}

/** Spojí vrstvy: hodnota z mého vzhledu přepíše výchozí vzhled. */
export function mergeLayers(data: ViSettingsData | undefined): Record<string, string> {
  return { ...(data?.defaults?.tokens ?? {}), ...(data?.user?.tokens ?? {}) };
}

/** Odkud pochází hodnota tokenu. */
export function tokenSource(data: ViSettingsData | undefined, name: string): "user" | "defaults" | "builtin" {
  if (data?.user?.tokens?.[name] !== undefined) return "user";
  if (data?.defaults?.tokens?.[name] !== undefined) return "defaults";
  return "builtin";
}

function receive(data: ViSettingsData): void {
  settings = {
    defaults: { tokens: data?.defaults?.tokens ?? {} },
    user: { tokens: data?.user?.tokens ?? {} },
  };
  applyTokens(mergeLayers(settings));
  listeners.forEach((l) => {
    try {
      l(settings as ViSettingsData);
    } catch (err) {
      console.error("Vi:", err);
    }
  });
}

function subscribe(connection: HassConnection): void {
  // Odběr přežije i restart HA (keep-subscribed.ts): jinak by stránka o uložených změnách nevěděla.
  keepSubscribed<ViSettingsData>(connection, receive, { type: "vi/settings/subscribe" }, (err) =>
    console.warn("Vi: nastavení z integrace zatím nejsou dostupná, použije se cache.", err),
  );
}

/** Spustí synchronizaci (stačí jednou, další volání nic nedělají). */
export function startSettingsSync(pollMs = 300): void {
  if (started) return;
  started = true;
  const tryConnect = (): void => {
    const connection = findHass()?.connection;
    if (connection) subscribe(connection);
    else window.setTimeout(tryConnect, pollMs);
  };
  tryConnect();
}

export function getSettings(): ViSettingsData | undefined {
  return settings;
}

/** Odběr změn nastavení. Vrací funkci pro odhlášení. */
export function onSettingsChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Zapíše tokeny jedné vrstvy (nahradí ji celou).
 * "user" smí každý uživatel pro sebe, "defaults" jen správce (jinak chyba "unauthorized").
 */
export async function saveTokens(
  hass: HomeAssistant,
  scope: SettingsScope,
  tokens: Record<string, string>,
): Promise<ViSettingsData> {
  if (!hass.callWS) throw new Error("callWS not available");
  const saved = await hass.callWS<ViSettingsData>({ type: "vi/settings/set", scope, tokens });
  // Odpověď platí hned, nečeká se na zprávu z odběru.
  if (saved?.user && saved.defaults) receive(saved);
  return saved;
}
