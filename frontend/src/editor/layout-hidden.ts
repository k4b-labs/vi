// Editor podle podoby karty (21. 12. 2026): v dané podobě skryje pole, která se v ní neuplatní (tabulka
// layout-hidden-table.ts). Jeden sdílený díl pro všechny editory: pole se hledají podle popisku (klíč překladu),
// takže funguje v každém jazyce. Pole se jen schová (atribut data-lh), konfigurace se nemění.
import { LAYOUT_HIDDEN, type LayoutHidden } from "./layout-hidden-table";

/** Co skrýt pro danou kartu a podobu (podoba = layout, u Topení a Energie view; bez nich „normal“). */
export function layoutHidden(config: { type?: unknown; layout?: unknown; view?: unknown } | undefined): LayoutHidden | undefined {
  if (!config) return undefined;
  const type = String(config.type ?? "").replace("custom:", "");
  // Bez layout / view = standardní podoba („normal“).
  const lay = String(config.layout ?? config.view ?? "") || "normal";
  return LAYOUT_HIDDEN[type]?.[lay];
}

/** Sekce, které jsou v podobě celé bez užitku („*“). */
export function hiddenSections(h: LayoutHidden | undefined): string[] {
  return h ? Object.keys(h).filter((s) => h[s]?.includes("*")) : [];
}

/**
 * Označí skrytá pole v otevřených sekcích. Pole přepínače s doplňujícím polem pod ním (blok .text-item,
 * např. Název + Vlastní text) se skryje celé. Pole uvnitř položek seznamu se neskrývají (patří položce).
 */
export function applyLayoutHidden(root: ShadowRoot | null, h: LayoutHidden | undefined, t: (key: string) => string): void {
  if (!root) return;
  root.querySelectorAll("[data-lh]").forEach((e) => e.removeAttribute("data-lh"));
  if (!h) return;
  for (const [sec, keys] of Object.entries(h)) {
    if (!keys?.length || keys.includes("*")) continue;
    const body = root.getElementById(`sec-${sec}`);
    if (!body) continue;
    const labels = new Set(keys.map((k) => t(k.replace(/^!/, "")).trim()));
    const alone = new Set(keys.filter((k) => k.startsWith("!")).map((k) => t(k.slice(1)).trim()));
    body.querySelectorAll<HTMLElement>(".field").forEach((f) => {
      const lab = f.querySelector(":scope > .label")?.textContent?.trim();
      if (!lab || !labels.has(lab)) return;
      if (f.closest(".list, .list-row, .part-body, .drow, [data-lh-keep]")) return;
      const p = f.parentElement;
      const box = !alone.has(lab) && p?.classList.contains("text-item") && p.firstElementChild === f ? p : f;
      box.setAttribute("data-lh", "");
    });
    // Rozbalovací blok, ve kterém už nic nezbylo, zmizí celý.
    body.querySelectorAll<HTMLElement>("details").forEach((d) => {
      const fields = [...d.querySelectorAll(".field")];
      if (fields.length && fields.every((f) => f.closest("[data-lh]"))) d.setAttribute("data-lh", "");
    });
  }
}
