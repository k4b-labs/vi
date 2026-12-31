// Pruh nahoře v editoru: vybraná entita potřebuje vlastní přihlášení Vi (Kodi, UniFi Protect) a to chybí (29. 12. 2026).
// Uložená přihlášení jsou podpoložky integrace Vi; HA je vypíše správci (bez údajů). Ostatní uživatelé pruh nevidí.
import { css, html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { tv } from "../tokens/tokens";

export type LoginKind = "kodi" | "protect";
const PLATFORMS: Record<string, LoginKind> = { kodi: "kodi", unifiprotect: "protect" };
export const VI_PAGE = "/config/integrations/integration/vi";

interface Subentry {
  subentry_type: string;
  unique_id: string | null;
}

const kindOf = (hass: HomeAssistant | undefined, id: string): LoginKind | undefined => PLATFORMS[(hass?.entities?.[id] as { platform?: string } | undefined)?.platform ?? ""];

/** Která přihlášení vybraným entitám chybí. Kodi má každé svoje; přihlášení k UniFi stačí jedno, ale musí vidět kamery (`_c_`). */
export async function missingLogins(hass: HomeAssistant, ids: string[]): Promise<LoginKind[]> {
  const entry = (await hass.callWS!<{ entry_id: string }[]>({ type: "config_entries/get", domain: "vi" }))[0];
  if (!entry) return [];
  const have = await hass.callWS!<Subentry[]>({ type: "config_entries/subentries/list", entry_id: entry.entry_id });
  const out = new Set<LoginKind>();
  for (const id of ids) {
    const kind = kindOf(hass, id);
    if (kind === "protect" && !have.some((s) => s.subentry_type === "unifi_login" && !!s.unique_id?.startsWith("unifi_login_c_"))) out.add(kind);
    if (kind === "kodi") {
      const { id: reg } = await hass.callWS!<{ id: string }>({ type: "config/entity_registry/get", entity_id: id });
      if (!have.some((s) => s.subentry_type === "kodi_login" && s.unique_id === `kodi_login_${reg}`)) out.add(kind);
    }
  }
  return [...out];
}

export class LoginNotice {
  private key = "";
  private missing: LoginKind[] = [];

  constructor(private update: () => void) {}

  /** Návrat z jiné záložky, kde se uživatel mohl přihlásit: zeptat se znovu. */
  readonly recheck = (): void => {
    if (document.visibilityState === "hidden" || !this.key) return;
    this.key = "";
    this.update();
  };

  connect(): void {
    window.addEventListener("focus", this.recheck);
    document.addEventListener("visibilitychange", this.recheck);
  }

  disconnect(): void {
    window.removeEventListener("focus", this.recheck);
    document.removeEventListener("visibilitychange", this.recheck);
  }

  render(hass: HomeAssistant | undefined, entities: (string | undefined)[], t: (k: string) => string): TemplateResult | typeof nothing {
    const ids = [...new Set(entities.filter((id): id is string => !!id && !!kindOf(hass, id)))];
    if (!hass?.callWS || hass.user?.is_admin !== true || !ids.length) return nothing;
    const key = ids.join();
    if (key !== this.key) {
      this.key = key;
      missingLogins(hass, ids).then(
        (m) => {
          if (this.key !== key || m.join() === this.missing.join()) return;
          this.missing = m;
          this.update();
        },
        // Starší HA nebo výpadek spojení: raději nic než planý poplach.
        () => (this.missing = []),
      );
    }
    const kinds = new Set(ids.map((id) => kindOf(hass, id)));
    return html`${this.missing
      .filter((k) => kinds.has(k))
      .map(
        (k) => html`<div class="login-note" role="status">
          <vi-icon icon="mdi:alert" still></vi-icon>
          <div>
            <b>${t(`editor.login_${k}`)}</b>
            <span class="hint">${t(`editor.login_${k}_why`)}</span>
            <a href=${VI_PAGE} target="_blank" rel="noopener">${t("editor.login_go")}</a>
          </div>
        </div>`,
      )}`;
  }
}

export const loginNoticeStyles = css`
  .login-note {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 10px;
    align-items: start;
    margin: ${tv("space-panel")} 0;
    padding: ${tv("space-section")};
    border: ${tv("border-width")} solid var(--vi-color-field-warn, var(--warning-color, #ffa600));
    border-radius: ${tv("radius-row")};
    --vi-icon-size: 22px;
  }
  .login-note > vi-icon {
    color: var(--vi-color-field-warn, var(--warning-color, #ffa600));
  }
  .login-note .hint {
    display: block;
    margin-top: 4px;
  }
  .login-note a {
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;
    min-height: 44px;
    margin-top: 10px;
    padding: 0 16px;
    border: ${tv("border-width")} solid var(--_line);
    border-radius: ${tv("radius-row")};
    color: var(--_text);
    font-weight: ${tv("font-weight-label")};
    text-decoration: none;
  }
`;
