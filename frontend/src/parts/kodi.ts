// Co hraje Kodi (komenty O315, O325; průzkum docs/vyzkum/kodi.md). Integrace Kodi v HA neposílá obrázek živé televize
// a doplňků ani délku živého vysílání; Vi se Kodi zeptá sama (custom_components/vi/kodi.py) a karta to odebírá.
import { keepSubscribed } from "../core/keep-subscribed";
import { recall, remember } from "../core/last-data";
import type { HassEntity, HomeAssistant } from "../core/types";

export interface KodiNow {
  type?: string;
  title?: string;
  show?: string | null;
  season?: number | null;
  episode?: number | null;
  artist?: string | null;
  year?: number | null;
  plot?: string | null;
  channel?: string | null;
  /** Logo stanice (podepsaná adresa). */
  logo?: string | null;
  source?: string | null;
  live?: boolean;
  position?: number | null;
  duration?: number | null;
  speed?: number;
  can_seek?: boolean;
  next?: { title: string; start?: string | null; end?: string | null; plot?: string | null } | null;
  image?: string | null;
  /** Vi se ptá přímo Kodi, protože HA k němu nemá spojení (O381). */
  direct?: boolean;
  /** Kdy to platilo, v hodinách tohoto zařízení (ms). */
  updated?: number;
}

/** Patří přehrávač integraci Kodi? */
export const isKodi = (hass: HomeAssistant | undefined, id: string | undefined): boolean => !!id && (hass?.entities?.[id] as { platform?: string } | undefined)?.platform === "kodi";

/** „S01E02“, „E05“, nebo nic. */
export function episodeText(k: KodiNow): string {
  const two = (n: number) => String(n).padStart(2, "0");
  if (!k.episode) return "";
  return `${k.season ? `S${two(k.season)}` : ""}E${two(k.episode)}`;
}

/** Druhý řádek: seriál a díl, interpret, kanál, rok; bez opakování názvu. */
export function kodiSub(k: KodiNow): string {
  const show = [k.show, episodeText(k)].filter(Boolean).join(" ");
  const parts = [show, k.artist, k.channel, k.live ? undefined : k.year ? String(k.year) : undefined];
  return parts.filter((x, i): x is string => !!x && x !== k.title && parts.indexOf(x) === i).join(" · ");
}

/** Poloha v sekundách; při hraní se dopočítá podle rychlosti. */
export function kodiPosition(k: KodiNow | undefined, playing: boolean, now = Date.now()): { pos: number; dur: number } | undefined {
  const dur = Number(k?.duration);
  if (!k || !Number.isFinite(dur) || dur <= 0 || typeof k.position !== "number") return undefined;
  const run = playing && k.updated ? ((now - k.updated) / 1000) * (k.speed || 1) : 0;
  return { pos: Math.min(dur, Math.max(0, k.position + run)), dur };
}

const LOST = new Set(["off", "unavailable", "unknown"]);
/** Co jde v přímém režimu ovládat: pauza, přeskočení, předchozí, další, stop, přehrát (jako integrace Kodi). */
const DIRECT_FEATURES = 1 | 2 | 16 | 32 | 4096 | 16384;
export const DIRECT_ACTIONS = new Set(["media_play_pause", "media_play", "media_pause", "media_stop", "media_next_track", "media_previous_track", "media_seek"]);

/** Kodi, ke kterému se HA nepřipojilo: televize ho má na obrazovce, ale jeho entita je vypnutá nebo nedostupná (O381). */
export function lostKodi(hass: HomeAssistant | undefined, players: (string | undefined)[], app: unknown): string | undefined {
  if (app !== "org.xbmc.kodi") return undefined;
  const id = players.find((p) => isKodi(hass, p));
  return id && LOST.has(hass?.states?.[id]?.state ?? "") ? id : undefined;
}

/** Stav, jaký by HA hlásilo, kdyby se ke Kodi připojilo; karta s ním pracuje jako s každým jiným. */
export function directState(st: HassEntity, k: KodiNow): HassEntity {
  return { ...st, state: k.speed ? "playing" : "paused", attributes: { ...st.attributes, media_title: k.title, supported_features: DIRECT_FEATURES } };
}

/** Odběr z integrace pro jeden přehrávač; u jiné integrace než Kodi se neptá. */
export class KodiLink {
  private info?: KodiNow;
  private entity = "";
  private direct = false;
  private unsub?: () => void;

  constructor(private onChange: () => void) {}

  sync(hass: HomeAssistant | undefined, entity: string | undefined, direct = false): void {
    const key = isKodi(hass, entity) ? entity! : "";
    if ((key === this.entity && direct === this.direct) || (key && !hass?.connection)) return;
    this.stop();
    this.entity = key;
    this.direct = direct;
    if (!key || !hass?.connection) return;
    // V přímém režimu jen čerstvá odpověď: zapamatovaný pořad by ukázal Kodi, které už nehraje.
    if (!direct) this.info = recall<KodiNow>(`kodi|${key}`);
    this.unsub = keepSubscribed<KodiNow & { now?: number }>(hass.connection, (m) => this.apply(m), { type: "vi/kodi/subscribe", entity_id: key, ...(direct ? { direct: true } : {}) });
  }

  stop(): void {
    this.unsub?.();
    this.unsub = undefined;
    this.entity = "";
    this.direct = false;
    this.info = undefined;
  }

  apply(m: (KodiNow & { now?: number }) | undefined): void {
    if (!m) return;
    const { now, ...k } = m;
    this.info = { ...k, updated: (Number(m.updated) || 0) + (Number(now) ? Date.now() - Number(now) : 0) };
    if (this.entity) remember(`kodi|${this.entity}`, this.info);
    this.onChange();
  }

  /** Co hraje; nic, když Kodi nehraje nebo integrace Vi data nemá. */
  now(): KodiNow | undefined {
    return this.info?.title ? this.info : undefined;
  }

  /** Kodi, které podle HA neběží, ale samo odpovídá, že hraje. */
  directId(): string | undefined {
    return this.direct && this.info?.direct && this.info.title ? this.entity : undefined;
  }

  /** Po posunutí hned nová poloha, než ji Kodi potvrdí. */
  seek(pos: number): void {
    if (this.info) this.info = { ...this.info, position: pos, updated: Date.now() };
  }
}
