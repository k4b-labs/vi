// Karta přes celou obrazovku (Obrázková karta, koment 600): ne okno, ale celá plocha. Prohlížeč se požádá o
// režim celé obrazovky a otočení na šířku; kde to neumí (aplikace v telefonu), otočí se obrázek sám.
import { tv } from "../tokens/tokens";

export interface FullStage {
  card: HTMLElement;
  close: () => void;
}

/** `ratio` = výška / šířka obrázku (mění se po načtení obrázku). */
export function openFullStage(o: { card: HTMLElement; label: string; ratio: () => number; onClosed?: () => void }): FullStage {
  const host = document.createElement("div");
  host.className = "vi-full-stage";
  host.setAttribute("role", "dialog");
  host.setAttribute("aria-modal", "true");
  host.style.cssText = `position:fixed;inset:0;z-index:100;overflow:hidden;touch-action:none;background:var(--vi-color-full-bg, #000);`;
  const stage = document.createElement("div");
  stage.style.cssText = "position:absolute;top:50%;left:50%;display:flex;align-items:center;justify-content:center;";
  const x = document.createElement("button");
  x.type = "button";
  x.textContent = "×";
  x.setAttribute("aria-label", o.label);
  x.style.cssText = `position:absolute;top:8px;z-index:2;width:44px;height:44px;padding:0;border-radius:50%;border:1px solid ${String(tv("color-border"))};background:rgba(0,0,0,0.6);color:#fff;font-size:26px;line-height:1;cursor:pointer;`;
  stage.append(o.card, x);
  host.append(stage);

  const layout = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const r = Math.max(0.1, o.ratio());
    // Telefon na výšku a obrázek na šířku: otočit o čtvrt kruhu.
    const turn = vh > vw && r < 1;
    const w = turn ? vh : vw;
    const h = turn ? vw : vh;
    // Po otočení je levý horní roh scény vpravo nahoře na displeji.
    x.style.left = turn ? "8px" : "auto";
    x.style.right = turn ? "auto" : "8px";
    stage.style.width = `${w}px`;
    stage.style.height = `${h}px`;
    stage.style.transform = `translate(-50%, -50%)${turn ? " rotate(90deg)" : ""}`;
    // Co je v kartě mimo obrázek (název, přepínač obrázků, tlačítka), se od výšky odečte.
    const extra = o.card.offsetHeight && o.card.offsetWidth ? Math.max(0, o.card.offsetHeight - o.card.offsetWidth * r) : 0;
    const width = Math.floor(Math.min(w, (h - extra) / r));
    if (Math.abs(width - o.card.offsetWidth) > 1) o.card.style.width = `${width}px`;
    // Prvky na obrázku rostou s ním.
    o.card.style.setProperty("--_zoom", String(Math.min(2.2, Math.max(1, width / 420))));
  };
  const ro = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => requestAnimationFrame(layout));

  let closed = false;
  let wasFull = false;
  const close = () => {
    if (closed) return;
    closed = true;
    ro?.disconnect();
    window.removeEventListener("resize", layout);
    window.removeEventListener("keydown", key);
    window.removeEventListener("popstate", close);
    window.removeEventListener("location-changed", close);
    document.removeEventListener("fullscreenchange", change);
    if (document.fullscreenElement === host) void document.exitFullscreen?.().catch(() => undefined);
    host.remove();
    o.onClosed?.();
  };
  const key = (e: KeyboardEvent) => e.key === "Escape" && close();
  // Zpět na telefonu ukončí režim celé obrazovky: tím se zavře i obrázek.
  const change = () => {
    if (document.fullscreenElement === host) wasFull = true;
    else if (wasFull) close();
    layout();
  };
  x.addEventListener("click", close);
  // Podrobnosti entity patří Home Assistantu a byly by pod obrázkem: nejdřív zavřít, pak je otevřít.
  host.addEventListener("hass-more-info", (e) => {
    e.stopPropagation();
    const detail = (e as CustomEvent).detail;
    close();
    document.querySelector("home-assistant")?.dispatchEvent(new CustomEvent("hass-more-info", { detail, bubbles: true, composed: true }));
  });
  window.addEventListener("resize", layout);
  window.addEventListener("keydown", key);
  window.addEventListener("popstate", close);
  window.addEventListener("location-changed", close);
  document.addEventListener("fullscreenchange", change);

  document.body.appendChild(host);
  ro?.observe(o.card);
  layout();
  void host
    .requestFullscreen?.()
    ?.then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.(o.ratio() < 1 ? "landscape" : "portrait"))
    .catch(() => undefined);
  return { card: o.card, close };
}
