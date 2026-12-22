// Ikony zadané v nastavení karty (koment O72, 21. 12. 2026): ikona `mdi:…`, kterou uživatel sám zvolil,
// se vždy kreslí jako standardní ikona HA. Kresba Vi místo ní jen u výchozích ikon entit
// (přezdívky v icons/catalog.ts); kresbu Vi si uživatel zvolí jako `vi:…`.
const byHost = new WeakMap<Element, Set<string>>();

/** Zapamatuje všechny ikony `mdi:…` z konfigurace karty (i vnořené: položky, předvolby…). */
export function markExplicitIcons(host: Element, config: unknown): void {
  const set = new Set<string>();
  const walk = (v: unknown, depth: number): void => {
    if (depth > 8 || v === null || v === undefined) return;
    if (typeof v === "string") {
      if (/^mdi:[\w-]+$/.test(v)) set.add(v);
    } else if (Array.isArray(v)) for (const x of v) walk(x, depth + 1);
    else if (typeof v === "object") for (const x of Object.values(v as object)) walk(x, depth + 1);
  };
  try {
    walk(config, 0);
  } catch {
    /* nic */
  }
  byHost.set(host, set);
}

/** Je ikona zvolená v nastavení některé karty nad tímto prvkem (přes Shadow DOM)? */
export function isExplicitIcon(el: Element, icon: string): boolean {
  let n: Node | null = el;
  for (let i = 0; i < 12 && n; i++) {
    const root = n.getRootNode();
    const host: Element | null = root instanceof ShadowRoot ? root.host : null;
    if (!host) return false;
    if (byHost.get(host)?.has(icon)) return true;
    n = host;
  }
  return false;
}
