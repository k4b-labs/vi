// Záložka HA typu Panel (jedna karta) kreslí kartu od kraje ke kraji bez odstupu (27. 12. 2026). Karty Vi si
// tam nechají stejný odstup jako v Sekcích (proměnné HA, ať platí i úprava v motivu). Jinde kartu odsazuje HA.
import { css } from "lit";

/** Je karta přímo v záložce typu Panel? (Karta ve skupině Vi ne, odstup má skupina.) */
export function inPanelView(el: Element): boolean {
  if (el.parentElement?.tagName !== "HUI-CARD") return false;
  const root = el.getRootNode();
  return root instanceof ShadowRoot && root.host.tagName === "HUI-PANEL-VIEW";
}

export const panelViewStyles = css`
  :host([data-panel-view]) {
    margin: var(--ha-view-sections-row-gap, 24px) var(--ha-view-sections-column-gap, 32px);
  }
  @media (max-width: 600px) {
    :host([data-panel-view]) {
      margin-inline: var(--ha-view-sections-narrow-column-gap, 8px);
    }
  }
`;
