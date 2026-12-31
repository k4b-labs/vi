// Auto fullscreen po otočení telefonu: společné podmínky pro karty se schématem (Topení, Energie, Bazén, Mapa sítě, Port Manager).

/** Telefon na šířku (nízké okno). */
export const LANDSCAPE_PHONE = "(orientation: landscape) and (max-height: 560px)";

export function isLandscapePhone(): boolean {
  try {
    return window.matchMedia(LANDSCAPE_PHONE).matches;
  } catch {
    return false;
  }
}

/** Je otevřený dialog úprav karty v HA (editor karty)? Karta z nástěnky by ho přes celou obrazovku překryla. */
export function haEditDialogOpen(): boolean {
  try {
    // Zavřený dialog v DOM zůstává, jen je prázdný: otevřený má uvnitř ha-dialog (ověřeno v HA 2026.11).
    const ds = document.querySelector("home-assistant")?.shadowRoot?.querySelectorAll("hui-dialog-edit-card, hui-dialog-create-card") ?? [];
    return [...ds].some((d) => !!d.shadowRoot?.querySelector("ha-dialog, ha-md-dialog, ha-adaptive-dialog, ha-wa-dialog"));
  } catch {
    return false;
  }
}
