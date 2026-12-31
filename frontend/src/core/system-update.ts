// Entita aktualizace (update.*) v předvolbách (koment O397): co čeká, jestli ji Home Assistant umí nainstalovat a průběh.
import { fmtDecimals } from "./format-number";
import type { HassEntity } from "./types";

type T = (k: string, v?: Record<string, string>) => string;
const INSTALL = 1;

const running = (st: HassEntity): boolean => {
  const p = st.attributes?.in_progress;
  return p !== undefined && p !== null && p !== false;
};

/** Ťuknutí ji může nainstalovat: něco čeká, nic neběží a integrace instalaci umí. Jinak otevře podrobnosti. */
export function canInstall(st: HassEntity | undefined): boolean {
  return !!st && st.state === "on" && !running(st) && (Number(st.attributes?.supported_features ?? 0) & INSTALL) === INSTALL;
}

export function updateText(st: HassEntity | undefined, t: T, lang?: string): string {
  if (!st || ["unknown", "unavailable", ""].includes(st.state)) return "–";
  const a = st.attributes ?? {};
  if (running(st)) {
    const p = Number(a.update_percentage ?? (typeof a.in_progress === "number" ? a.in_progress : NaN));
    return Number.isFinite(p) ? `${fmtDecimals(p, lang, 0)} %` : t("update.busy");
  }
  if (st.state !== "on") return t(a.reboot_required === true ? "update.reboot" : "update.ok");
  // OpenMediaVault píše počet do verze: „7.7.24-7 (+3 packages)“.
  const latest = a.latest_version ? String(a.latest_version) : "";
  return /\(\+(\d+)\s/.exec(latest)?.[1] ?? (latest || t("update.available"));
}

/** Něco čeká na uživatele (balíčky nebo restart) = barva upozornění, jinak jen čitelný text. */
export function updateTone(st: HassEntity | undefined): "strong" | "warn" {
  return st && !running(st) && (st.state === "on" || (st.state === "off" && st.attributes?.reboot_required === true)) ? "warn" : "strong";
}

/** Spojení s HA spadlo: aktualizace serveru restartovala i Home Assistant, není to její chyba. */
export const connectionLost = (err: unknown): boolean => err === 3 || (err as { code?: unknown } | null)?.code === 3;
