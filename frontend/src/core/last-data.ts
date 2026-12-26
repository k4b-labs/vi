// Sdílený díl: poslední načtená data (koment O303). HA při každé změně v editoru vytvoří náhled karty znovu; karta,
// která si data načítá sama (předpověď, šablony, kalendář…), by do jejich příchodu byla chvíli prázdná a náhled by
// problikl. Nový prvek proto začne posledními daty a nová si načte jako vždy. Jen v paměti stránky.
const MAX = 200;
const last = new Map<string, unknown>();

export function remember(key: string, value: unknown): void {
  last.delete(key);
  last.set(key, value);
  if (last.size > MAX) last.delete(last.keys().next().value as string);
}

export function recall<T>(key: string): T | undefined {
  return last.get(key) as T | undefined;
}
