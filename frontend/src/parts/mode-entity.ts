// Sdílený díl (návrh 36 Bazén → návrh 37 Přepínač a Entity): druhá entita stavu zařízení, třeba ruční režim
// pro automatizaci (input_boolean). Text Ruční / Automatika (jde přepsat) a tečka stavu zařízení:
// zelená = zařízení běží, oranžová = ruční režim, šedá = stojí. Ťuknutí na text přepne druhou entitu.
import { css, html, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";
import { tv } from "../tokens/tokens";

export interface ModeEntityOptions {
  /** Druhá entita stavu (zapnuto = ruční režim). */
  mode_entity?: string;
  /** Texty druhé entity (zapnuto / vypnuto); výchozí Ruční / Automatika. */
  mode_on_text?: string;
  mode_off_text?: string;
}

const ON = ["on", "open", "home", "playing", "heat", "cool", "auto"];

/** Je druhá entita zapnutá (ruční režim)? */
export function modeIsOn(hass: HomeAssistant | undefined, id: string | undefined): boolean {
  return !!id && ON.includes(String(hass?.states?.[id]?.state));
}

/** Text režimu: vlastní, jinak Ruční / Automatika. */
export function modeWord(o: ModeEntityOptions, manual: boolean, t: (k: string) => string): string {
  return (manual ? o.mode_on_text : o.mode_off_text) || t(manual ? "mode_entity.manual" : "mode_entity.auto");
}

/** Tečka stavu zařízení (u ručního režimu oranžová přes třídu .man na předkovi nebo na tečce). */
export function renderModeDot(devOn: boolean, manual = false): TemplateResult {
  return html`<i class="mdot ${devOn ? "on" : ""} ${manual ? "man" : ""}" aria-hidden="true"></i>`;
}

/** Pilulka „● Automatika“ (Přepínač v záhlaví, řádek Entit): ťuknutí přepne druhou entitu. */
export function renderModePill(o: { text: string; devOn: boolean; manual: boolean; label: string; disabled?: boolean; onTap: () => void }): TemplateResult {
  return html`<button
    type="button"
    class="mpill ${o.manual ? "man" : ""}"
    part="mode-pill"
    aria-label=${o.label}
    aria-pressed=${o.manual ? "true" : "false"}
    ?disabled=${o.disabled}
    @click=${(e: Event) => {
      e.stopPropagation();
      o.onTap();
    }}
  >
    ${renderModeDot(o.devOn, o.manual)}<span class="mpt">${o.text}</span>
  </button>`;
}

/** Přepnout druhou entitu (input_boolean, switch…). */
export function modeServiceDomain(id: string): string {
  const d = id.split(".")[0];
  return ["input_boolean", "switch", "light", "fan", "automation"].includes(d) ? d : "homeassistant";
}

export const modeEntityStyles = css`
  .mdot {
    flex: none;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: ${tv("color-text-muted")};
    opacity: 0.6;
  }
  .mdot.on {
    background: ${tv("status-on")};
    opacity: 1;
    box-shadow: 0 0 6px ${tv("status-on")};
  }
  .man .mdot,
  .mdot.man {
    background: ${tv("status-warn")};
    box-shadow: 0 0 6px ${tv("status-warn")};
    opacity: 1;
  }
  .mpill {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: ${tv("space-gap-small")};
    min-height: 44px;
    max-width: 14em;
    padding: 0 12px;
    border: 0;
    border-radius: ${tv("radius-preset")};
    background: ${tv("color-control")};
    color: ${tv("color-text-muted")};
    font: inherit;
    font-size: ${tv("font-size-status")};
    font-weight: ${tv("font-weight-label")};
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .mpill.man {
    color: ${tv("color-text")};
  }
  .mpill:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .mpill:focus-visible {
    outline: ${tv("focus-width")} solid ${tv("color-light")};
    outline-offset: ${tv("focus-offset")};
  }
  .mpt {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;
