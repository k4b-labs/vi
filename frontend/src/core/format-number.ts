// Sdílený zápis čísla: nikdy „-0“ (koment O251) a na přání celé číslo bez zbytečných nul (koment O253).

/** Číslo, které by se po zaokrouhlení ukázalo jako „-0“, je nula. */
export const noNegZero = (n: number, max = 3): number => (Number(n.toFixed(Math.min(20, Math.max(0, max)))) === 0 ? 0 : n);

/**
 * Číslo s danými desetinnými místy. `whole`: když je po zaokrouhlení celé, ukáže se bez nich
 * (0,00 → 0; 2,5 → 2,50).
 */
export function fmtDecimals(n: number, lang: string | undefined, decimals: number, whole = false): string {
  const v = noNegZero(n, decimals);
  const d = whole && Number.isInteger(Number(v.toFixed(Math.min(20, decimals)))) ? 0 : decimals;
  return v.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
}
