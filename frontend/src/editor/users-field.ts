// Sdílený díl editoru: výběr uživatelů HA. „Ovládat smí jen vybraní“ (allowed_users, koment O141) a seznam
// uživatelů pro zámek a časovač TV (karta Média). Seznam uživatelů HA vydá jen správci.
import { html, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { switchField } from "./fields";
import { switchBlock } from "./row-drag";

export interface HaUser {
  id: string;
  name: string;
  admin: boolean;
}

let cache: Promise<HaUser[]> | undefined;

/** Aktivní uživatelé HA bez systémových (načtou se jednou; po chybě se zkusí znovu). */
export function loadUsers(hass: HomeAssistant): Promise<HaUser[]> {
  type U = { id: string; name: string; is_active?: boolean; system_generated?: boolean; group_ids?: string[] };
  cache ??= Promise.resolve(hass.callWS!<U[]>({ type: "config/auth/list" }))
    .then((all) =>
      (Array.isArray(all) ? all : [])
        .filter((u) => !u.system_generated && u.is_active !== false)
        .map((u) => ({ id: u.id, name: u.name, admin: (u.group_ids ?? []).includes("system-admin") })),
    )
    .catch((e) => {
      cache = undefined;
      throw e;
    });
  return cache;
}

/** Přidá nebo odebere uživatele; poslední zůstane (prázdný seznam by znamenal „smí všichni“). */
export function toggleUser(list: string[], id: string, on: boolean): string[] {
  const rest = list.filter((x) => x !== id);
  return on ? [...rest, id] : rest.length ? rest : list;
}

/** Blok s přepínačem „Ovládat smí jen vybraní“; zapnutí rovnou vybere přihlášeného uživatele. */
export function allowedUsersField(o: {
  t: (key: string) => string;
  hass: HomeAssistant | undefined;
  value: string[] | undefined;
  /** Načtení uživatelé; undefined = ještě se nenačetli, null = nepodařilo se. */
  users: HaUser[] | null | undefined;
  onChange: (v: string[] | undefined) => void;
}): TemplateResult {
  const list = Array.isArray(o.value) ? o.value : [];
  const me = o.hass?.user;
  return switchBlock({
    label: o.t("editor.allowed"),
    checked: list.length > 0,
    onChange: (v) => o.onChange(v && me ? [me.id] : undefined),
    body: () => html`<span class="hint">${o.t("editor.allowed_hint")}</span>
      ${me?.is_admin !== true
        ? html`<span class="hint">${o.t("audio.guard_users_admin")}</span>`
        : o.users === null
          ? html`<span class="hint">${o.t("audio.guard_users_failed")}</span>`
          : (o.users ?? []).map((u) => switchField({ label: u.name, checked: list.includes(u.id), onChange: (v) => o.onChange(toggleUser(list, u.id, v)) }))}`,
  });
}
