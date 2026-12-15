// Hmatová odezva (sdílený díl, 14. 12. 2026): ovladač TV, posuvníky a kruhové ovladače (token haptic),
// podržení (parts/press.ts) a Topení.
// V aplikaci Home Assistant (Android, iOS) se pošle událost „haptic“, kterou aplikace převede
// na vibraci telefonu (stejně jako vestavěné karty HA). V prohlížeči navigator.vibrate
// (Chrome na Androidu); kde nejde (iPhone v Safari, počítač), tiše nic.
export type HapticKind = "light" | "medium" | "heavy" | "selection";

const MS: Record<HapticKind, number> = { selection: 8, light: 12, medium: 25, heavy: 45 };

/** Běží v aplikaci Home Assistant (má spojení s aplikací)? */
function inCompanionApp(): boolean {
  const w = window as unknown as { externalApp?: unknown; webkit?: { messageHandlers?: { externalBus?: unknown } } };
  return !!w.externalApp || !!w.webkit?.messageHandlers?.externalBus;
}

/** Zapnutá hmatová odezva ovládání (token motion-haptic z Nastavení Vi / Mého vzhledu / profilu zařízení)? */
export function hapticOn(el: Element | null | undefined): boolean {
  try {
    return !!el && getComputedStyle(el).getPropertyValue("--vi-motion-haptic").trim() === "on";
  } catch {
    return false;
  }
}

export function haptic(kind: HapticKind = "light"): void {
  try {
    if (inCompanionApp()) {
      window.dispatchEvent(new CustomEvent("haptic", { detail: kind }));
      return;
    }
    navigator.vibrate?.(MS[kind]);
  } catch {
    /* bez odezvy */
  }
}
