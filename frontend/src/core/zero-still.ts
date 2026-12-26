// Ikona karty s číslem: při nule se nic neděje, ikona svítí, ale nehýbe se (koment O256).
import { noNegZero } from "./format-number";

/** Hodnota se na kartě ukazuje jako nula (0 W, 0 kWh…). U teploty je nula běžná hodnota, ne „nic“. */
export function stillAtZero(value: number | undefined, decimals: number | undefined, unit = ""): boolean {
  if (value === undefined || !Number.isFinite(value) || /°|^K$/.test(unit.trim())) return false;
  return noNegZero(value, decimals ?? 3) === 0;
}
