// Musí odpovídat "version" v custom_components/vi/manifest.json (hlídá test/version.test.ts).
export const VI_VERSION = "1.3.0";
// Vývojová podoba mezi vydáními (scripts/deploy-ostry.ps1 nastaví VI_BUILD), jinak prázdné.
declare const __VI_BUILD__: string;
export const VI_BUILD: string = typeof __VI_BUILD__ === "string" ? __VI_BUILD__ : "";
