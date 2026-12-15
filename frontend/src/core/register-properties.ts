// Registrace proměnných, které mají plynule přecházet (barva stavu, síla záře).
// @property uvnitř Shadow DOM nefunguje, proto se registrují jednou z JS pro celý dokument.
// Chrome 119 CSS.registerProperty umí (od verze 78).

const PROPERTIES: PropertyDefinition[] = [
  { name: "--vi-state-color", syntax: "<color>", inherits: true, initialValue: "#ff4fa3" },
  { name: "--vi-glow-level", syntax: "<number>", inherits: true, initialValue: "1" },
];

export function registerViProperties(): void {
  if (typeof CSS === "undefined" || typeof CSS.registerProperty !== "function") return;
  for (const p of PROPERTIES) {
    try {
      CSS.registerProperty(p);
    } catch {
      // Už registrováno (balíček načtený dvakrát): v pořádku.
    }
  }
}
