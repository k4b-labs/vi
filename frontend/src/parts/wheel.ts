// Sdílený díl: kolotoč (návrh 28, karta Scény; komentář 356). Položky leží na otáčejícím se kruhu:
// prostřední je velká, boční menší, natočené a průhlednější. Tažení otočí kruhem a po puštění dojede na
// nejbližší položku; kolečko myši a šipky ← → otáčí po jedné. Ochrana proti náhodnému spuštění: tažení
// začne až po 8 px (pak se ťuknutí nepočítá) a 300 ms po tažení se žádné ťuknutí nepočítá (suppressed).
// Použití: kontejner `.vwheel` s data-wkey a obsluhami z handlers(key), položky = přímí potomci.
// Rozmístění píše přímo do stylu položek po každém překreslení (hostUpdated), během tažení bez překreslení.
import type { ReactiveController, ReactiveControllerHost } from "lit";

const DRAG_PX = 8;
const AFTER_DRAG_MS = 300;
const ANIM_MS = 550;
/** Po otočení bez ťuknutí se kolotoč po této době vrátí na aktivní (naposledy spuštěnou) položku. */
const RETURN_MS = 5000;
const SIDE_SCALE = 0.82;
// Komenty 359–362: natočení jen „zepředu“ (boční položky se stáčí od diváka, žádné položky ze zadní strany),
// vidět je jen prostřední a sousedé (když se vejde jen jeden soused, stojí u okraje panelu jako náznak dalších),
// tažení zruší podržení na položce a po chvíli bez ťuknutí se kolotoč vrátí na aktivní scénu (home).

type Host = ReactiveControllerHost & HTMLElement & { renderRoot: ParentNode };

export class WheelController implements ReactiveController {
  private pos = new Map<string, number>();
  private gap = new Map<string, number>();
  private drag?: { key: string; el: HTMLElement; target: EventTarget | null; id: number; x: number; start: number; moved: boolean };
  private quietUntil = 0;
  private wheelAt = 0;
  private homes = new Map<string, number>();
  private returns = new Map<string, number>();
  private pendingHome = new Set<string>();
  private cancelling = false;
  private rafs = new Map<string, number>();
  private target = new Map<string, number>();
  /** Karta v HA dostane konečnou šířku až po prvním vykreslení: při změně šířky se kolotoč rozmístí znovu. */
  private ro = typeof ResizeObserver === "function" ? new ResizeObserver((es) => es.forEach((e) => this.layout(e.target as HTMLElement))) : undefined;
  private watched = new WeakSet<Element>();

  constructor(private host: Host) {
    host.addController(this);
  }

  hostUpdated(): void {
    this.host.renderRoot.querySelectorAll<HTMLElement>(".vwheel").forEach((el) => {
      if (this.ro && !this.watched.has(el)) {
        this.watched.add(el);
        this.ro.observe(el);
      }
      this.layout(el);
    });
    // Aktivní položka se změnila (ťuknutí, jiná karta, automatizace): kolotoč na ni dojede.
    this.pendingHome.forEach((key) => {
      const h = this.homes.get(key);
      if (h !== undefined && !this.drag && !this.returns.has(key)) this.goTo(key, h);
    });
    this.pendingHome.clear();
  }

  hostDisconnected(): void {
    this.returns.forEach((t) => clearTimeout(t));
    this.returns.clear();
    this.rafs.forEach((r) => cancelAnimationFrame(r));
    this.rafs.clear();
    this.target.clear();
    this.ro?.disconnect();
    this.watched = new WeakSet();
  }

  /** Domovská položka (aktivní nebo naposledy spuštěná), -1 = žádná. Volá se při každém vykreslení. */
  home(key: string, index: number): void {
    const prev = this.homes.get(key);
    if (index < 0) {
      this.homes.delete(key);
      return;
    }
    this.homes.set(key, index);
    if (prev !== undefined && prev !== index) this.pendingHome.add(key);
  }

  /** Po otočení bez ťuknutí: za chvíli zpět na domovskou položku. */
  idle(key: string): void {
    clearTimeout(this.returns.get(key));
    this.returns.set(
      key,
      window.setTimeout(() => {
        this.returns.delete(key);
        const el = this.el(key);
        const h = this.homes.get(key);
        if (!el || h === undefined || this.drag?.key === key) return;
        if (this.center(key, el.children.length) !== h) this.goTo(key, h);
      }, RETURN_MS),
    );
  }

  /** Ukončí rozjeté tažení (puštění, podržení položky otevřelo okno). Kolotoč dojede na nejbližší položku. */
  release(): void {
    const d = this.drag;
    this.drag = undefined;
    if (!d?.moved) return;
    d.el.classList.remove("drag");
    try {
      d.el.releasePointerCapture(d.id);
    } catch {
      /* nebylo zachycené */
    }
    this.quietUntil = Date.now() + AFTER_DRAG_MS;
    this.snap(d.key, d.el, Math.round(this.pos.get(d.key) ?? 0));
    this.idle(d.key);
  }

  /** Ťuknutí položku spustilo: návrat se ruší (domovskou se stane ona). */
  settle(key: string): void {
    clearTimeout(this.returns.get(key));
    this.returns.delete(key);
  }

  /** Výchozí natočení (aktivní položka) při prvním vykreslení. */
  ensure(key: string, index: number): void {
    if (!this.pos.has(key)) this.pos.set(key, Math.max(0, index));
  }

  /** Hned natočí na položku `index` (nově otevřený kolotoč, změněný seznam), bez animace. */
  reset(key: string, index = 0): void {
    this.stop(key);
    this.settle(key);
    this.pos.set(key, Math.max(0, index));
  }

  /** Index prostřední položky. */
  center(key: string, n: number): number {
    if (n <= 0) return -1;
    const r = Math.round(this.pos.get(key) ?? 0);
    return ((r % n) + n) % n;
  }

  /** Ťuknutí na položku j (sdílené pro Scény, předvolby Režimu a Audia, čipy Entit; komenty 359–361, 412):
   *  boční se otočí doprostřed a hned spustí, „Jen otočit“ (rotateOnly) čeká na další ťuknutí.
   *  Vrací true, když se má položka spustit. */
  tap(key: string, j: number, n: number, rotateOnly = false): boolean {
    if (this.suppressed()) return false;
    const side = this.center(key, n) !== j;
    if (side) this.goTo(key, j);
    if (side && rotateOnly) {
      this.idle(key);
      return false;
    }
    this.settle(key);
    return true;
  }

  /** Ťuknutí se nepočítá (právě se táhlo). */
  suppressed(): boolean {
    return !!this.drag?.moved || Date.now() < this.quietUntil;
  }

  private el(key: string): HTMLElement | null {
    return this.host.renderRoot.querySelector<HTMLElement>(`.vwheel[data-wkey="${key}"]`);
  }

  private wrap(d: number, n: number): number {
    return n >= 3 ? ((((d + n / 2) % n) + n) % n) - n / 2 : d;
  }

  /** Otočí na položku i (nejkratší cestou). */
  goTo(key: string, i: number): void {
    const el = this.el(key);
    if (!el) return;
    const n = el.children.length;
    const cur = this.aim(key);
    this.snap(key, el, n >= 3 ? cur + this.wrap(i - cur, n) : Math.max(0, Math.min(n - 1, i)));
  }

  /** Dojetí na natočení `to`: plynule snímek po snímku (ne přechodem CSS), takže položka přeskakující
   *  na druhou stranu kolotoče nikdy nepluje přes střed (komentář 364, „zadní dlaždice v protisměru“). */
  private snap(key: string, el: HTMLElement, to: number): void {
    const n = el.children.length;
    if (n < 3) to = Math.max(0, Math.min(n - 1, to));
    this.stop(key);
    this.target.set(key, to);
    const from = this.pos.get(key) ?? 0;
    if (from === to || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      this.pos.set(key, to);
      this.target.delete(key);
      this.layout(el);
      return;
    }
    const t0 = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / ANIM_MS);
      const e = 1 - Math.pow(1 - t, 3);
      this.pos.set(key, from + (to - from) * e);
      this.layout(el);
      if (t < 1) this.rafs.set(key, requestAnimationFrame(frame));
      else {
        this.rafs.delete(key);
        this.target.delete(key);
      }
    };
    this.rafs.set(key, requestAnimationFrame(frame));
  }

  /** Zastaví rozjeté dojetí (natočení zůstane, kde je). */
  private stop(key: string): void {
    const r = this.rafs.get(key);
    if (r !== undefined) cancelAnimationFrame(r);
    this.rafs.delete(key);
    this.target.delete(key);
  }

  private aim(key: string): number {
    return this.target.get(key) ?? Math.round(this.pos.get(key) ?? 0);
  }

  private step(key: string, el: HTMLElement, dir: number): void {
    this.snap(key, el, this.aim(key) + dir);
    this.idle(key);
    // Kolotoč dojíždí animací, proto cílová položka, ne ta, která je zrovna uprostřed.
    const n = el.children.length;
    const c = el.children[((this.aim(key) % n) + n) % n] as HTMLElement | undefined;
    if (el.contains(this.host.shadowRoot?.activeElement ?? document.activeElement)) c?.focus({ preventScroll: true });
  }

  handlers(key: string) {
    return {
      pointerdown: (e: PointerEvent) => {
        if (e.button !== 0) return;
        const wel = e.currentTarget as HTMLElement;
        // Položka, na kterou se stisklo (cílem může být ikona nebo text uvnitř).
        let item = e.target as HTMLElement | null;
        while (item && item.parentElement !== wel) item = item.parentElement;
        this.drag = { key, el: wel, target: item, id: e.pointerId, x: e.clientX, start: this.pos.get(key) ?? 0, moved: false };
      },
      pointermove: (e: PointerEvent) => {
        const d = this.drag;
        if (!d || d.key !== key || d.id !== e.pointerId) return;
        // Komentář 367: tlačítko myši už není stisknuté (puštění se ztratilo, např. v okně podrobností po podržení).
        if (e.pointerType === "mouse" && e.buttons === 0) return this.release();
        const dx = e.clientX - d.x;
        if (!d.moved) {
          if (Math.abs(dx) <= DRAG_PX) return;
          d.moved = true;
          // Tažení během dojetí: pokračuje odtud, kde kolotoč právě je.
          this.stop(key);
          d.start = this.pos.get(key) ?? 0;
          d.x = e.clientX;
          // Tažení: podržení na dlaždici se zruší a události dál chodí kontejneru. Komenty 359–361: zrušení dřív
          // šlo na ikonu uvnitř dlaždice a nebublalo, takže otáčení po půl sekundě otevřelo podrobnosti.
          this.cancelling = true;
          d.target?.dispatchEvent(new PointerEvent("pointercancel", { pointerId: e.pointerId, bubbles: true }));
          this.cancelling = false;
          this.settle(key);
          try {
            d.el.setPointerCapture(e.pointerId);
          } catch {
            /* bez zachycení */
          }
          d.el.classList.add("drag");
        }
        this.pos.set(key, d.start - dx / (this.gap.get(key) || 80));
        this.layout(d.el);
      },
      pointerup: (e: PointerEvent) => {
        if (this.cancelling) return; // vlastní zrušení podržení na položce, tažení pokračuje
        const d = this.drag;
        if (!d || d.key !== key || d.id !== e.pointerId) return;
        this.release();
      },
      wheel: (e: WheelEvent) => {
        const dv = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (!dv) return;
        e.preventDefault();
        if (Date.now() - this.wheelAt < 250) return;
        this.wheelAt = Date.now();
        this.step(key, e.currentTarget as HTMLElement, Math.sign(dv));
      },
      keydown: (e: KeyboardEvent) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        this.step(key, e.currentTarget as HTMLElement, e.key === "ArrowRight" ? 1 : -1);
      },
    };
  }

  /** Rozmístí položky podle natočení: posun, zmenšení, natočení a průhlednost podle vzdálenosti od středu. */
  layout(el: HTMLElement): void {
    const key = el.dataset.wkey ?? "";
    const items = [...el.children] as HTMLElement[];
    const n = items.length;
    if (!n) return;
    const pos = this.pos.get(key) ?? 0;
    const space = parseFloat(getComputedStyle(el).columnGap) || 8;
    const half = el.clientWidth / 2;
    const w = items.map((it) => it.offsetWidth);
    const scale = (ad: number) => (ad <= 1 ? 1 - ad * (1 - SIDE_SCALE) : SIDE_SCALE - Math.min(0.2, (ad - 1) * 0.1));
    const idx = (k: number) => (n >= 3 ? ((k % n) + n) % n : k);
    // Kolik sousedů na každé straně je vidět: kolik se jich vejde, nejvýš 3 (komentář 368) a tak, aby položka přeskakující
    // při otáčení z jedné strany na druhou byla vždy neviditelná (žádné „zadní“ položky v protisměru).
    // Komentář 369: s data-wfill="width" (ikony) určí počet sousedů šířka karty – celá 3, ⅔ 2, ½ a ⅓ 1 (komentář 372), ¼ žádný.
    const cw = (this.host as HTMLElement).getBoundingClientRect().width;
    const fill = el.dataset.wfill === "width";
    const cap = fill ? (cw >= 360 ? 3 : cw >= 260 ? 2 : cw >= 130 ? 1 : 0) : 3;
    const maxSide = Math.min(cap, n >= 3 ? Math.max(1, Math.min(3, Math.floor(n / 2 - 0.5))) : Math.max(1, n - 1));
    // Klidové rozmístění, když je položka c uprostřed: sousedé podle svých (zmenšených) šířek. Když se vejde
    // jen jeden soused, stojí u okraje panelu (náznak dalších položek, kolotoč vyplní panel).
    const rest = (c: number): { m: Map<number, number>; side: number } => {
      const m = new Map<number, number>([[idx(c), 0]]);
      const span = n >= 3 ? Math.floor((n - 1) / 2) : n;
      let side = maxSide;
      for (const dir of [1, -1]) {
        let x = 0;
        const lim = n >= 3 ? (dir === 1 ? n - 1 - span : span) : dir === 1 ? n - 1 - c : c;
        for (let k = 1; k <= lim; k++) {
          const a = idx(c + dir * (k - 1));
          const b = idx(c + dir * k);
          if (b < 0 || b >= n || m.has(b)) break;
          x += (w[a] * scale(k - 1) + w[b] * scale(k)) / 2 + space;
          if (!fill && k >= 2 && k <= side && x + (w[b] * scale(k)) / 2 > half) side = k - 1;
          m.set(b, dir * x);
        }
      }
      // Komenty 359–364: kolotoč vyplní panel – poslední viditelný soused stojí u okraje, bližší sousedé
      // se rozestoupí poměrně; skryté položky se posunou s ním, aby přijížděly zpoza okraje.
      for (const dir of [1, -1]) {
        const b = idx(c + dir * side);
        const x = m.get(b);
        if (x === undefined || b === idx(c) || Math.sign(x) !== dir) continue;
        // Ikony 1 + 1 (komentář 372): krajní kousek od okraje (o polovinu své šířky), ne až u něj.
        const edge = half - (w[b] * scale(side)) / 2 - (fill && side === 1 ? (w[b] * scale(1)) / 2 : 0);
        let to = edge;
        if (Math.abs(x) > edge) {
          // Jediný soused přesahuje okraj (úzká karta, komentář 369): přisune se k okraji, mezera se zúží,
          // nejvýš tak, aby se s prostřední položkou nepřekrýval.
          // Ikony (fill): počet určuje šířka karty (komentář 371), sousedé se stáhnou poměrně k okraji.
          if (side !== 1 && !fill) continue;
          to = side === 1 ? Math.max(edge, (w[idx(c)] + w[b] * scale(1)) / 2 + space / 2) : edge;
          if (to >= Math.abs(x)) continue;
        }
        const k = to / Math.abs(x);
        const shift = to - Math.abs(x);
        const near = new Set<number>();
        for (let j = 1; j <= side; j++) near.add(idx(c + dir * j));
        m.forEach((v, j) => {
          if (j === idx(c) || Math.sign(v) !== dir) return;
          m.set(j, near.has(j) ? v * k : v + dir * shift);
        });
      }
      return { m, side };
    };
    const c0 = Math.floor(pos);
    const f = pos - c0;
    const r0 = rest(c0);
    const r1 = f > 0 ? rest(c0 + 1) : r0;
    const side = Math.min(r0.side, r1.side);
    // Zmizení za posledním sousedem: plynule, ale nejpozději v místě, kde položka přeskočí na druhou stranu.
    const fade = n >= 3 ? Math.max(0.3, Math.min(1, n / 2 - side)) : 1;
    const avg = w.reduce((a, b) => a + b, 0) / n;
    const x01 = r0.m.get(idx(c0 + 1));
    this.gap.set(key, x01 !== undefined && x01 > 0 ? x01 : avg * 0.9 + space);
    items.forEach((it, i) => {
      const d = this.wrap(i - pos, n);
      const ad = Math.abs(d);
      const x0 = r0.m.get(i);
      const x1 = r1.m.get(i);
      // Položka na hraně přeskoku má v obou klidových rozmístěních opačnou stranu: nesmí se prolnout přes
      // střed (komentář 364), pokračuje dál na své straně podle rozmístění, které odpovídá její straně.
      const flip = x0 !== undefined && x1 !== undefined && Math.sign(x0) !== Math.sign(x1) && x0 !== 0 && x1 !== 0;
      const xs = flip ? (Math.sign(x0!) === Math.sign(d) ? { x: x0!, dm: this.wrap(i - c0, n) } : { x: x1!, dm: this.wrap(i - c0 - 1, n) }) : undefined;
      const x = xs ? (xs.x * d) / (xs.dm || 1) : x0 !== undefined && x1 !== undefined ? x0 + (x1 - x0) * f : (x0 ?? x1 ?? d * avg);
      const sc = scale(ad);
      // Natočení jen zepředu: boční položky se stáčí od diváka (vnější okraj dozadu), jako přední strana válce.
      const rot = Math.max(-35, Math.min(35, d * 24));
      // Průhlednost: sousedé méně, za posledním viditelným sousedem rychle zmizí (skok na druhou stranu je skrytý).
      let op = ad <= side ? 1 - ad * 0.22 : Math.max(0, (1 - side * 0.22) * (1 - (ad - side) / fade));
      // Položka se nikdy neukáže uříznutá okrajem (komentář 355).
      const hw = (w[i] * sc) / 2;
      const room = half - (Math.abs(x) + hw);
      // Úzký panel (komenty 361, 364): soused smí vykouknout zpoza okraje (u okraje je prolnutí .vwheel),
      // zmizí, až je z něj vidět méně než asi polovina.
      if (ad > 0.5 && room < 0) op *= Math.max(0, Math.min(1, (room + 2 * hw) / Math.max(1, hw * 1.1)));
      it.style.transform = `translateX(${x.toFixed(1)}px) rotateY(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
      it.style.opacity = op.toFixed(3);
      it.style.zIndex = String(10 - Math.round(ad * 2));
      it.style.pointerEvents = op < 0.15 ? "none" : "";
      it.style.visibility = op <= 0 ? "hidden" : "";
      it.tabIndex = ad < 0.5 ? 0 : -1;
      it.toggleAttribute("data-wcenter", ad < 0.5);
    });
  }
}
