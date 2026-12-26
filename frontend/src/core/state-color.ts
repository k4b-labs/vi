// Barva stavu zvolená uživatelem (prahové hodnoty, šablona): přebarví i kresby, které mají jinak vlastní
// barvu významu (elektřina žlutá: dům, baterie; komenty O254 a O255).
export const stateColorVars = (color: string): string =>
  `--vi-state-color: ${color};--vi-icon-power-color: ${color};--vi-icon-bolt-color: var(--vi-color-light, #fff);--vi-icon-fill-opacity: 0.75`;
