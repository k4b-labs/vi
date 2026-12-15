// Sdílené (návrh 29, bod 12): ikona rolety podle druhu (device_class) a stavu – karta Rolety, Entity a Tlačítko.
/** Ikona podle druhu rolety a stavu (otevřeno / zavřeno), jako ve vestavěných ikonách HA. */
export function coverIcon(deviceClass: string | undefined, open: boolean): string {
  const map: Record<string, [string, string]> = {
    awning: ["mdi:awning-outline", "mdi:awning-outline"],
    blind: ["mdi:blinds-horizontal", "mdi:blinds-horizontal-closed"],
    curtain: ["mdi:curtains", "mdi:curtains-closed"],
    damper: ["mdi:circle", "mdi:circle-slice-8"],
    door: ["mdi:door-open", "mdi:door-closed"],
    garage: ["mdi:garage-open", "mdi:garage"],
    gate: ["mdi:gate-open", "mdi:gate"],
    shade: ["mdi:roller-shade", "mdi:roller-shade-closed"],
    shutter: ["mdi:window-shutter-open", "mdi:window-shutter"],
    window: ["mdi:window-open", "mdi:window-closed"],
  };
  const pair = map[deviceClass ?? ""] ?? ["mdi:window-shutter-open", "mdi:window-shutter"];
  return open ? pair[0] : pair[1];
}

