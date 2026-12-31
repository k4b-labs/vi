// Minimální typy objektu hass, které Vi používá. HA je neexportuje jako balíček.
export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  /** Kdy se naposledy změnil stav (ISO čas). */
  last_changed?: string;
  /** Kdy se naposledy změnil stav nebo atribut (ISO čas). */
  last_updated?: string;
}

/** Popis pole služby (skriptu) z hass.services. */
export interface HassServiceField {
  name?: string;
  description?: string;
  required?: boolean;
  default?: unknown;
  example?: unknown;
  selector?: Record<string, Record<string, unknown> | null>;
}

export interface HassConnection {
  subscribeMessage<T>(callback: (msg: T) => void, msg: Record<string, unknown>, options?: { resubscribe?: boolean }): Promise<() => Promise<void>>;
  /** „ready“ = spojení (znovu) navázané. */
  addEventListener?(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}

/** Nastavení Vi tak, jak je posílá integrace (custom_components/vi/store.py). */
export interface ViSettingsData {
  /** Výchozí vzhled (mění jen správce). */
  defaults: { tokens: Record<string, string> };
  /** Můj vzhled: osobní úpravy přihlášeného uživatele. */
  user: { tokens: Record<string, string> };
}

export type SettingsScope = "user" | "defaults";

export interface HomeAssistant {
  states: Record<string, HassEntity>;
  user?: { id: string; name: string; is_admin: boolean };
  language?: string;
  locale?: { language: string };
  themes?: { theme?: string; darkMode?: boolean };
  /** Registry z HA: entita → zařízení/místnost, zařízení → místnost, místnost → název. */
  entities?: Record<string, { area_id?: string | null; device_id?: string | null; translation_key?: string | null; entity_category?: string | null; hidden?: boolean; platform?: string }>;
  devices?: Record<string, { area_id?: string | null; name?: string | null; name_by_user?: string | null; model?: string | null; connections?: [string, string][]; identifiers?: [string, string][] }>;
  areas?: Record<string, { name: string; icon?: string | null }>;
  /** Popisy služeb (u skriptů i jejich pole). */
  services?: Record<string, Record<string, { name?: string; fields?: Record<string, HassServiceField> }>>;
  connection?: HassConnection;
  callService?: (domain: string, service: string, data?: Record<string, unknown>) => Promise<unknown>;
  callWS?: <T>(msg: Record<string, unknown>) => Promise<T>;
  callApi?: <T>(method: string, path: string, data?: Record<string, unknown>) => Promise<T>;
  fetchWithAuth?: (path: string, init?: RequestInit) => Promise<Response>;
  /** Překlady HA (např. názvy druhů senzorů). */
  localize?: (key: string, ...args: unknown[]) => string;
  /** Dočte překlady integrací, které HA na stránce ještě nemá (např. jejich názvy). */
  loadBackendTranslation?: (category: string, integration?: string | string[]) => Promise<unknown>;
  selectedTheme?: { theme?: string; dark?: boolean } | null;
}

export interface LovelaceCardConfig {
  type: string;
  [key: string]: unknown;
}
