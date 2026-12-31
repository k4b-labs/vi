// Sdílený díl (nový, koment O108 a O109): vodorovná časová osa záznamů kamery jako v UniFi Protect.
// Záhlaví Záznamy a malý přepínač ‹ Teď | Dnes › (kalendář), výběr kamery (víc kamer), filtr s názvy; pod tím osa s náhledy událostí, pruhy událostí a časy.
// Kolečko myši nebo dva prsty přiblíží, tažení posune i přes půlnoc do jiných dnů (O123, O124); klepnutí na náhled přehraje událost, klepnutí jinam
// souvislý záznam od toho času. Teď vrátí živý obraz. Víc kamer: přepínač (jedna osa) nebo osy pod sebou.
// Zdroj: UniFi Protect, Frigate, Reolink, jinak historie čidel kamery bez videa (camera-events: recordingCamera; koment O129).
// Podržení na Osoba ukáže jména osob, které UniFi Protect nebo Frigate poznal.
// Přehrává karta: prvek pošle událost `vi-timeline-play` ({ entity, url, at, label, cam } nebo bez url = živě).
// Nad osou filtr podle druhu detekce (ikony v běžné barvě, `filterKinds` = které ukázat; koment O127), pod osou
// legenda barev (koment O113); obojí jde vypnout (`filters`, `legend`).
// Jiný zdroj záznamů: událost `vi-timeline-unsupported` (karta ukáže tlačítko Záznamy). Nikdy výjimka.
import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import type { HomeAssistant } from "../core/types";
import { localize } from "../core/localize";
import { tv } from "../tokens/tokens";
import { placeIndicators, renderModes } from "./modes";
import { modesStyles, partsWheelStyles, segmentStyles } from "./parts-styles";
import { WheelController } from "./wheel";
import { press } from "./press";
import { AuthThumbs, CAT_ICONS, EVENT_CATS, type EventCat, recordingCamera, protectDay, protectVideoUrl, resolveMedia, type ProtectCamera, type TimelineEvent } from "./camera-events";

export const CAMERA_TIMELINE = "vi-camera-timeline";

export interface TimelineCam {
  entity: string;
  name: string;
  /** Čidla kamery (osa bez záznamů v HA). */
  sensors?: string[];
}

export interface TimelinePlay {
  entity?: string;
  url?: string;
  /** Začátek přehrávaného úseku (ms). */
  at?: number;
  label?: string;
  /** Souvislý záznam: kamera UniFi Protect (pro navázání další minuty). */
  cam?: ProtectCamera;
  /** Hned po ťuknutí, než přijde adresa záznamu (O398). */
  pending?: boolean;
}

const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Kousek osy za „teď“. */
const AHEAD = 5 * MIN;
/** Výchozí úsek osy: asi 2 hodiny zpět (koment O135). */
const SPAN = 2 * HOUR + AHEAD;
const STEPS = [MIN, 2 * MIN, 5 * MIN, 10 * MIN, 15 * MIN, 30 * MIN, HOUR, 2 * HOUR, 3 * HOUR, 6 * HOUR];
/** Délka úseku souvislého záznamu (1 min ≈ desítky MB u 4K kamer, další minuta se naváže). */
export const SEGMENT = MIN;

const midnight = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
const nextMidnight = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
};
const hm = (t: number) => {
  const d = new Date(t);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const hms = (t: number) => `${hm(t)}:${String(new Date(t).getSeconds()).padStart(2, "0")}`;

interface DayData {
  events: TimelineEvent[];
  gap?: { from: number; to?: number };
  clips?: { id: string; start: number; end: number }[];
  /** Načtení se nepovedlo: zkusí se znovu při další obnově. */
  failed?: boolean;
}

interface CamData {
  cam?: ProtectCamera;
  /** Načtené dny (klíč = půlnoc). */
  days: Map<number, DayData>;
  first?: number;
  can: Set<EventCat>;
  fast?: boolean;
  unsupported?: boolean;
}

/** Za kolik dnů zpět se hledají jména osob. */
const PEOPLE_DAYS = 7;

/** Kolik dnů si osa pamatuje (nejvzdálenější od ukázaného se zahodí). */
const KEEP_DAYS = 12;

export class ViCameraTimeline extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property({ attribute: false }) cameras: TimelineCam[] = [];
  @property() mode: "switch" | "stack" = "switch";
  /** Vlastní cesta v Médiích HA (recordings_root). */
  @property() root?: string;
  /** Co karta právě přehrává (svislá čára na ose). */
  @property({ attribute: false }) playEntity?: string;
  @property({ type: Number }) playAt?: number;
  /** Tlačítka filtru nad osou a legenda barev pod ní. */
  @property({ attribute: false }) filters = true;
  @property({ attribute: false }) legend = true;
  /** Druhy ve filtru; undefined = vše, co kamery umí rozpoznat. */
  @property({ attribute: false }) filterKinds?: EventCat[];
  /** Filtr v řadě přes celou šířku, nebo kolotoč (koment O122). */
  @property() filterLayout: "row" | "wheel" = "row";
  /** Karta má vypnuté pozadí vybrané položky (jen tučně v barvě textu). */
  @property({ attribute: false }) plain = false;

  /** Vybrané druhy (prázdné = vše). */
  @state() private pick: ReadonlySet<EventCat> = new Set();
  /** Vybraná jména osob (prázdné = kdokoli) a otevřený seznam jmen (koment O129). */
  @state() private pickWho: ReadonlySet<string> = new Set();
  @state() private whoOpen = false;
  @state() private whoBusy = false;
  /** Jména v kolotoči při posledním vykreslení. */
  private whoList: string[] = [];
  @state() private from = Date.now() - 2 * HOUR;
  @state() private to = Date.now() + AHEAD;
  @state() private sel = 0;
  @state() private width = 0;
  private data = new Map<string, CamData>();
  private pending = new Set<string>();
  private wheel = new WheelController(this);
  private thumbs = new AuthThumbs(() => this.requestUpdate());
  private ro?: ResizeObserver;
  private timer?: number;
  private unsupportedSent = false;
  private beat = 0;
  /** Osa drží „teď“ a posouvá se s časem; posun nebo jiný den ji pustí (koment O123). */
  @state() private follow = true;
  /** Půlnoc dneška při poslední obnově. */
  private today0 = midnight(Date.now());

  private t(key: string, vars?: Record<string, string>): string {
    return localize(this.hass, key, vars);
  }

  connectedCallback(): void {
    super.connectedCallback();
    // Dnešek: osa, která končí u „teď“, se posouvá s časem a dočítá nové události. Z integrace Vi každých 30 s
    // (jeden malý dotaz společný pro všechny kamery), z Médií HA jednou za minutu. Skrytá stránka se neptá.
    this.timer = window.setInterval(() => {
      this.beat++;
      const now = Date.now();
      const m = midnight(now);
      // Po půlnoci se dočte i konec předchozího dne.
      const old = this.today0 !== m ? this.today0 : undefined;
      this.today0 = m;
      if (document.hidden) return;
      if (this.follow) this.toNow(this.to - this.from);
      if (this.beat % 2 === 0 || this.cameras.every((c) => this.data.get(c.entity)?.fast)) {
        for (const c of this.cameras) {
          for (const d of this.visibleDays()) if (d === m || d === old || this.data.get(c.entity)?.days.get(d)?.failed) void this.load(c, d);
        }
      }
      this.requestUpdate();
    }, MIN / 2);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearInterval(this.timer);
    this.ro?.disconnect();
    this.ro = undefined;
    this.thumbs.clear();
  }

  protected firstUpdated(): void {
    const axes = this.renderRoot.querySelector<HTMLElement>(".axes");
    if (axes) {
      // Kolečko: přiblížení (svisle) a posun (vodorovně, touchpad); stránka se nad osou neroluje.
      axes.addEventListener("wheel", (e) => this.onWheel(e), { passive: false });
      if (typeof ResizeObserver === "function") {
        this.ro = new ResizeObserver(() => (this.width = axes.clientWidth));
        this.ro.observe(axes);
      }
      this.width = axes.clientWidth;
    }
  }

  protected updated(): void {
    placeIndicators(this.renderRoot);
  }

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has("cameras") && this.sel >= this.cameras.length) this.sel = 0;
    if (!this.hass) return;
    for (const c of this.cameras) for (const d of this.visibleDays()) if (!this.data.get(c.entity)?.days.has(d)) void this.load(c, d);
  }

  /** Dny, které jsou na ose vidět (půlnoci). */
  private visibleDays(): number[] {
    const out: number[] = [];
    const end = Math.min(this.to, Date.now());
    for (let d = midnight(this.from); d < end; d = nextMidnight(d)) out.push(d);
    return out;
  }

  /** Den ukázaný v tlačítku: dnešek, dokud je „teď“ na ose, jinak den uprostřed osy (koment O124). */
  private get day(): number {
    const now = Date.now();
    return midnight(this.to >= now ? now : (this.from + this.to) / 2);
  }

  private async load(c: TimelineCam, day: number): Promise<void> {
    const key = `${c.entity}|${day}`;
    if (this.pending.has(key)) return;
    let d = this.data.get(c.entity);
    if (d?.unsupported) return;
    if (!d) this.data.set(c.entity, (d = { days: new Map(), can: new Set() }));
    this.pending.add(key);
    try {
      const cam = await recordingCamera(this.hass, c.entity, c.name, this.root, c.sensors);
      if (!cam) {
        d.unsupported = true;
        if (!this.unsupportedSent && this.cameras.every((x) => this.data.get(x.entity)?.unsupported)) {
          this.unsupportedSent = true;
          this.dispatchEvent(new CustomEvent("vi-timeline-unsupported", { bubbles: true, composed: true }));
        }
        return;
      }
      // Zdroj se změnil (např. UniFi Protect se po startu HA teprve přihlásil): dny ze starého zdroje pryč.
      if (d.cam && d.cam.src !== cam.src) d.days.clear();
      d.cam = cam;
      const r = await protectDay(this.hass, cam, c.entity, day);
      d.days.set(day, { events: r.events, gap: r.gap, clips: r.clips });
      d.first = r.first ?? d.first;
      d.fast = r.fast;
      for (const k of r.can) d.can.add(k);
      if (d.days.size > KEEP_DAYS) {
        const far = [...d.days.keys()].sort((a, b) => Math.abs(b - this.from) - Math.abs(a - this.from));
        for (const x of far.slice(0, d.days.size - KEEP_DAYS)) d.days.delete(x);
      }
    } catch {
      // Obnova se nepovedla: osa si nechá, co už má, a zkusí to znovu.
      d.days.set(day, { ...(d.days.get(day) ?? { events: [] }), failed: true });
    } finally {
      this.pending.delete(key);
      this.requestUpdate();
    }
  }

  /** Události kamery na ukázaném úseku (i přes půlnoc), bez opakování. */
  private eventsOf(c: TimelineCam): TimelineEvent[] {
    const days = this.data.get(c.entity)?.days;
    if (!days) return [];
    const seen = new Set<string>();
    return [...days.keys()]
      .filter((d) => nextMidnight(d) > this.from - HOUR && d < this.to)
      .sort((a, b) => a - b)
      .flatMap((d) => days.get(d)!.events)
      .filter((e) => e.end >= this.from && e.start <= this.to && !seen.has(e.id) && !!seen.add(e.id));
  }

  /** Úseky, ze kterých události chybí. */
  private gapsOf(c: TimelineCam): { from: number; to: number }[] {
    const end = Math.min(Date.now(), this.to);
    return [...(this.data.get(c.entity)?.days ?? [])].flatMap(([d, x]) => {
      if (!x.gap) return [];
      const from = Math.max(this.from, x.gap.from);
      const to = Math.min(end, x.gap.to ?? nextMidnight(d));
      return to > from ? [{ from, to }] : [];
    });
  }

  /** Posune nebo přiblíží osu: nejdál kousek za „teď“ a zpět do prvního dne se záznamem. */
  private setWindow(from: number, to: number): void {
    const now = Date.now();
    const max = now + AHEAD;
    const min = this.firstDay() ?? -Infinity;
    const span = Math.min(DAY + HOUR, Math.max(10 * MIN, to - from), max - min);
    const f = Math.max(min, Math.min(from + (to - from - span) / 2, max - span));
    this.from = f;
    this.to = f + span;
    // Kousek od konce ještě drží „teď“, větší posun tlačítko Teď zhasne (koment O123).
    this.follow = max - this.to < span * 0.05;
  }

  private toNow(span: number): void {
    const to = Date.now() + AHEAD;
    this.from = to - span;
    this.to = to;
    this.follow = true;
  }

  /** Celý den; dnešek = výchozí úsek. */
  private setDay(day: number): void {
    const today = midnight(Date.now());
    const d = Math.min(today, Math.max(this.firstDay() ?? 0, day));
    if (d === today) return this.toNow(SPAN);
    this.from = d;
    this.to = nextMidnight(d);
    this.follow = false;
  }

  /** První den se záznamem (nejstarší z ukázaných kamer); neznámý = bez omezení (koment O111). */
  private firstDay(): number | undefined {
    const all = this.shown().map((c) => this.data.get(c.entity)?.first);
    const known = all.filter((x): x is number => typeof x === "number");
    return known.length && known.length === all.length ? midnight(Math.min(...known)) : undefined;
  }

  private shiftDay(n: number): void {
    const d = new Date(this.day);
    this.setDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime());
  }

  private pickDay(): void {
    const inp = this.renderRoot.querySelector<HTMLInputElement>("input.date");
    if (!inp) return;
    try {
      if (typeof inp.showPicker === "function") inp.showPicker();
      else inp.click();
    } catch {
      inp.click();
    }
  }

  private onDate(e: Event): void {
    const v = (e.target as HTMLInputElement).value;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (m) this.setDay(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime());
  }

  private now(): void {
    this.toNow(Math.min(SPAN, this.to - this.from));
    for (const c of this.cameras) void this.load(c, midnight(Date.now()));
    this.asked++;
    this.emit({});
  }

  private emit(p: TimelinePlay): void {
    this.dispatchEvent(new CustomEvent<TimelinePlay>("vi-timeline-play", { detail: p, bubbles: true, composed: true }));
  }

  /** Ťuknutí hned ohlásí kartě (odemkne video), adresu pošle, až přijde; platí jen poslední ťuknutí. */
  private async emitUrl(p: TimelinePlay, url: Promise<string | undefined>): Promise<void> {
    const n = ++this.asked;
    this.emit({ ...p, pending: true });
    const u = await url;
    if (n === this.asked) this.emit({ ...p, url: u });
  }
  private asked = 0;

  private async playEvent(c: TimelineCam, e: TimelineEvent): Promise<void> {
    const cam = this.data.get(c.entity)?.cam;
    if (cam?.src === "sensors") {
      // Bez záznamu: podrobnosti čidla.
      const entityId = e.id.split(":")[1];
      this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
      return;
    }
    const url = cam?.src === "frigate" ? protectVideoUrl(this.hass, cam, e.start, Math.max(e.end, e.start + 5_000)) : resolveMedia(this.hass, e.id);
    const what = [e.who?.join(", "), e.what].filter(Boolean).join(" · ");
    await this.emitUrl({ entity: c.entity, at: e.start, label: `${c.name} · ${hms(e.start)}${what ? ` · ${what}` : ""}` }, url);
  }

  private async playAtTime(c: TimelineCam, at: number): Promise<void> {
    const cam = this.data.get(c.entity)?.cam;
    if (!cam || cam.src === "sensors") return;
    if (cam.src === "reolink") {
      // Reolink přehrává celé soubory: ten, do kterého se klepnutí trefilo.
      const clip = [...(this.data.get(c.entity)?.days.values() ?? [])].flatMap((x) => x.clips ?? []).find((x) => at >= x.start && at <= x.end);
      if (clip) await this.emitUrl({ entity: c.entity, at: clip.start, label: `${c.name} · ${hms(clip.start)}` }, resolveMedia(this.hass, clip.id));
      return;
    }
    const end = Math.min(at + SEGMENT, Date.now() - 5_000);
    if (end <= at) return this.now();
    await this.emitUrl({ entity: c.entity, at, label: `${c.name} · ${hms(at)}`, cam }, protectVideoUrl(this.hass, cam, at, end));
  }

  // ---------- Tažení, přiblížení ----------
  private pts = new Map<number, { x: number; y: number }>();
  private startX = 0;
  private moved = false;
  private pinch?: { d: number; from: number; to: number; mid: number };
  private down?: { cam: number; ev?: string };

  private frac(clientX: number): number {
    const r = this.renderRoot.querySelector<HTMLElement>(".axes")?.getBoundingClientRect();
    return r && r.width ? Math.min(1, Math.max(0, (clientX - r.left) / r.width)) : 0.5;
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    const span = this.to - this.from;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      const d = (e.deltaX / Math.max(1, this.width)) * span;
      this.setWindow(this.from + d, this.to + d);
      return;
    }
    const f = this.frac(e.clientX);
    const at = this.from + f * span;
    const k = e.deltaY > 0 ? 1.25 : 0.8;
    const ns = span * k;
    this.setWindow(at - f * ns, at - f * ns + ns);
  }

  private onDown(e: PointerEvent): void {
    if (e.button !== undefined && e.button > 0) return;
    const path = e.composedPath() as HTMLElement[];
    const row = path.find((el) => el?.dataset?.cam !== undefined);
    const th = path.find((el) => el?.dataset?.ev !== undefined);
    if (this.pts.size === 0) this.down = { cam: Number(row?.dataset?.cam ?? 0), ev: th?.dataset.ev };
    this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Bez zachycení se táhne jen nad osou.
    }
    if (this.pts.size === 1) {
      this.startX = e.clientX;
      this.moved = false;
    } else if (this.pts.size === 2) {
      const [a, b] = [...this.pts.values()];
      this.pinch = { d: Math.max(10, Math.abs(a.x - b.x)), from: this.from, to: this.to, mid: this.frac((a.x + b.x) / 2) };
      this.moved = true;
    }
  }

  private onMove(e: PointerEvent): void {
    const p = this.pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.pts.size >= 2 && this.pinch) {
      const [a, b] = [...this.pts.values()];
      const d = Math.max(10, Math.abs(a.x - b.x));
      const span0 = this.pinch.to - this.pinch.from;
      const at = this.pinch.from + this.pinch.mid * span0;
      const ns = span0 * (this.pinch.d / d);
      this.setWindow(at - this.pinch.mid * ns, at - this.pinch.mid * ns + ns);
      return;
    }
    // Prst při ťuknutí o kousek ujede, to ještě není tažení (O398).
    if (!this.moved && Math.abs(e.clientX - this.startX) < (e.pointerType === "touch" ? 12 : 6)) return;
    this.moved = true;
    const d = -(dx / Math.max(1, this.width)) * (this.to - this.from);
    this.setWindow(this.from + d, this.to + d);
  }

  private onUp(e: PointerEvent): void {
    if (!this.pts.has(e.pointerId)) return;
    this.pts.delete(e.pointerId);
    if (this.pts.size) return;
    this.pinch = undefined;
    const down = this.down;
    this.down = undefined;
    if (this.moved || e.type === "pointercancel" || !down) return;
    const cams = this.shown();
    const c = cams[down.cam];
    if (!c) return;
    // Podle id, ne podle pořadí: filtr a obnova pořadí mění.
    const ev = down.ev !== undefined ? this.eventsOf(c).find((x) => x.id === down.ev) : undefined;
    if (ev) void this.playEvent(c, ev);
    else void this.playAtTime(c, this.from + this.frac(e.clientX) * (this.to - this.from));
  }

  private onKey(e: KeyboardEvent): void {
    const span = this.to - this.from;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const d = (e.key === "ArrowLeft" ? -0.2 : 0.2) * span;
      this.setWindow(this.from + d, this.to + d);
    } else if (e.key === "+" || e.key === "=" || e.key === "-") {
      const ns = span * (e.key === "-" ? 1.25 : 0.8);
      const mid = this.from + span / 2;
      this.setWindow(mid - ns / 2, mid + ns / 2);
    } else return;
    e.preventDefault();
  }

  // ---------- Vykreslení ----------
  private shown(): TimelineCam[] {
    if (this.mode === "stack" || this.cameras.length < 2) return this.cameras;
    const c = this.cameras[this.sel] ?? this.cameras[0];
    return c ? [c] : [];
  }

  private x(t: number): number {
    return ((t - this.from) / Math.max(1, this.to - this.from)) * 100;
  }

  private dayText(): string {
    const today = midnight(Date.now());
    if (this.day === today) return this.t("camera.tl_today");
    if (this.day === midnight(today - 1)) return this.t("camera.tl_yesterday");
    try {
      return new Date(this.day).toLocaleDateString(this.hass?.locale?.language ?? this.hass?.language, { weekday: "short", day: "numeric", month: "numeric" });
    } catch {
      return new Date(this.day).toLocaleDateString();
    }
  }

  private ticks(): TemplateResult[] {
    const span = this.to - this.from;
    const w = Math.max(1, this.width);
    const step = STEPS.find((s) => (s / span) * w >= 56) ?? 6 * HOUR;
    const out: TemplateResult[] = [];
    const tz = new Date(this.from).getTimezoneOffset() * MIN;
    // U značky Teď se popisky času vynechají, o půlnoci je místo času datum.
    const now = Date.now();
    const nowPx = now >= this.from && now <= this.to ? this.nowPx(now) : undefined;
    for (let t = Math.ceil((this.from - tz) / step) * step + tz; t <= this.to; t += step) {
      if (nowPx !== undefined && Math.abs((this.x(t) / 100) * w - nowPx) < this.nowHalf() + 22) continue;
      const mid = t === midnight(t);
      out.push(html`<span class="tick ${mid ? "mid" : ""}" style=${`left:${this.x(t)}%`}>${mid ? this.dateShort(t) : hm(t)}</span>`);
    }
    if (nowPx !== undefined) out.push(html`<span class="tick now" style=${`left:${nowPx}px`}>${this.t("camera.tl_now")}</span>`);
    return out;
  }

  /** Popisek Teď zůstane celý na ose i u jejího okraje. */
  private nowPx(now: number): number {
    const w = Math.max(1, this.width);
    const half = this.nowHalf();
    return Math.max(half, Math.min(w - half, (this.x(now) / 100) * w));
  }

  /** Půlka šířky popisku Teď (odhad podle délky slova: „Maintenant“ je širší než „Teď“). */
  private nowHalf(): number {
    return Math.max(14, Math.ceil(this.t("camera.tl_now").length * 3.7));
  }

  private dateShort(t: number): string {
    try {
      return new Date(t).toLocaleDateString(this.hass?.locale?.language ?? this.hass?.language, { day: "numeric", month: "numeric" });
    } catch {
      return hm(t);
    }
  }

  private wanted(e: TimelineEvent): boolean {
    return !this.pick.size || !this.filters || e.cats.some((k) => this.picked(e, k));
  }

  /** Druh je vybraný; u osoby i jméno, když je vybrané. */
  private picked(e: TimelineEvent, k: EventCat): boolean {
    return this.pick.has(k) && (k !== "person" || !this.pickWho.size || !!e.who?.some((n) => this.pickWho.has(n)));
  }

  /** Barva události: první druh, při filtru první vybraný. */
  private cat(e: TimelineEvent): EventCat {
    return (this.filters && this.pick.size ? e.cats.find((k) => this.picked(e, k)) : undefined) ?? e.cats[0] ?? "motion";
  }

  private catName(k: EventCat): string {
    return k === "audio" ? this.t("camera.tl_kind_audio") : this.t(`camera.kind_${k}`);
  }

  /** Druhy, které ukázané kamery umí nebo je dnes zachytily. */
  private cats(cams: TimelineCam[]): EventCat[] {
    const set = new Set<EventCat>(this.pick);
    for (const c of cams) {
      const d = this.data.get(c.entity);
      for (const k of d?.can ?? []) set.add(k);
      for (const x of d?.days.values() ?? []) for (const e of x.events) for (const k of e.cats) set.add(k);
    }
    return EVENT_CATS.filter((k) => set.has(k));
  }

  private togglePick(k?: EventCat): void {
    const s = new Set(this.pick);
    if (!k) s.clear();
    else if (!s.delete(k)) s.add(k);
    this.pick = s;
    // Lišta jmen patří k Osoba: bez ní (Vše, vypnutí, jen jiný druh) zmizí i s výběrem.
    if (!s.has("person")) this.closePeople();
  }

  /** Jména osob z načtených dnů ukázaných kamer (a vybraná). */
  private people(): string[] {
    const set = new Set<string>(this.pickWho);
    for (const c of this.shown()) for (const d of this.data.get(c.entity)?.days.values() ?? []) for (const e of d.events) for (const n of e.who ?? []) set.add(n);
    return [...set].sort((a, b) => a.localeCompare(b));
  }

  /** Zavřená lišta = žádný výběr jmen, ať osa nefiltruje podle něčeho, co není vidět. */
  private closePeople(): void {
    this.whoOpen = false;
    this.pickWho = new Set();
  }

  /** Podržení na Osoba: lišta jmen; dočte posledních 7 dní, den po dni. Další podržení ji zavře. */
  private async togglePeople(): Promise<void> {
    if (this.whoOpen) return this.closePeople();
    this.whoOpen = true;
    // Vždy začíná na Kdokoli (koment O136).
    this.wheel.reset("who");
    this.whoList = [];
    if (this.whoBusy) return;
    this.whoBusy = true;
    try {
      const d = new Date();
      for (let i = 0; i < PEOPLE_DAYS && this.whoOpen && this.isConnected; i++) {
        const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i).getTime();
        for (const c of this.shown()) if (!this.data.get(c.entity)?.days.has(day)) await this.load(c, day);
      }
    } finally {
      this.whoBusy = false;
    }
  }

  private toggleWho(n?: string): void {
    const s = new Set(this.pickWho);
    if (!n) s.clear();
    else if (!s.delete(n)) s.add(n);
    this.pickWho = s;
    if (s.size && !this.pick.has("person")) this.pick = new Set([...this.pick, "person"]);
    // Vybraná osoba na ukázaném úseku není: osa přejde na její poslední událost.
    const cams = this.shown();
    if (!s.size || cams.some((c) => this.eventsOf(c).some((e) => this.wanted(e)))) return;
    const last = Math.max(...cams.flatMap((c) => [...(this.data.get(c.entity)?.days.values() ?? [])].flatMap((d) => d.events.filter((e) => this.picked(e, "person")).map((e) => e.start))));
    if (!Number.isFinite(last)) return;
    const half = (this.to - this.from) / 2;
    this.setWindow(last - half, last + half);
  }

  /** Jména pod filtrem: vždy kolotoč, může jich být hodně. */
  private renderPeople(): TemplateResult {
    const names = this.people();
    const items = [undefined, ...names];
    // Přibylo jméno (dočítají se dny): uprostřed zůstane stejná osoba.
    const mid = this.whoList[this.wheel.center("who", this.whoList.length + 1) - 1];
    if (mid && names.indexOf(mid) !== this.whoList.indexOf(mid)) this.wheel.reset("who", names.indexOf(mid) + 1);
    this.whoList = names;
    this.wheel.ensure("who", 0);
    const h = this.wheel.handlers("who");
    const btn = (n: string | undefined, i: number, wheel: boolean) => {
      const on = n ? this.pickWho.has(n) : !this.pickWho.size;
      const click = () => {
        if (!wheel || this.wheel.tap("who", i, items.length)) this.toggleWho(n);
      };
      return html`<button type="button" class="mode ${on ? "active" : ""}" aria-pressed=${on ? "true" : "false"} title=${n ?? this.t("camera.tl_everyone")} @click=${click}><span class="fn">${n ?? this.t("camera.tl_everyone")}</span></button>`;
    };
    return html`<div class="fbox"><span class="cap">${this.t("camera.tl_people")}</span>
      ${names.length === 1
        ? // Jediné jméno: obě tlačítka se vejdou, není čím otáčet.
          html`<div class="modes fill filters" part="camera-timeline-people" role="group" aria-label=${this.t("camera.tl_people")}>${items.map((n, i) => btn(n, i, false))}</div>`
        : names.length
        ? html`<div class="pwheel-panel" part="camera-timeline-people">
            <div class="vwheel pwheel wide ${items.length < 5 ? "few" : ""}" data-wkey="who" role="group" aria-label=${this.t("camera.tl_people")} @pointerdown=${h.pointerdown} @pointermove=${h.pointermove} @pointerup=${h.pointerup} @pointercancel=${h.pointerup} @wheel=${h.wheel} @keydown=${h.keydown}>${items.map((n, i) => btn(n, i, true))}</div>
          </div>`
        : html`<span class="cap" role="status">${this.t(this.whoBusy ? "camera.tl_loading" : "camera.tl_people_none")}</span>`}
    </div>`;
  }

  private renderFilters(all: EventCat[]): TemplateResult | typeof nothing {
    const own = Array.isArray(this.filterKinds) ? this.filterKinds : undefined;
    // Vlastní výběr určuje i pořadí (koment O132).
    const cats = own ? [...new Set(own)].filter((k) => all.includes(k)) : all;
    if (!this.filters || !cats.length || (!own && cats.length < 2)) return nothing;
    const wheel = this.filterLayout === "wheel";
    const items: (EventCat | undefined)[] = [undefined, ...cats];
    const btn = (k: EventCat | undefined, i: number) => {
      const on = k ? this.pick.has(k) : !this.pick.size;
      const person = k === "person";
      const name = k ? this.catName(k) : this.t("camera.tl_all");
      const click = () => {
        if (!wheel || this.wheel.tap("filter", i, items.length)) this.togglePick(k);
      };
      const cls = `mode ${k ? `fil ${k}` : ""} ${on ? "active" : ""}`;
      const body = html`${k ? html`<vi-icon .icon=${CAT_ICONS[k]} exact still></vi-icon>` : nothing}<span class="fn">${name}</span>`;
      if (!person) return html`<button type="button" class=${cls} aria-pressed=${on ? "true" : "false"} title=${name} @click=${click}>${body}</button>`;
      // Osoba: podržení (nebo Shift + Enter) otevře seznam jmen; šipka jen když nějaká jména jsou.
      const p = press(click, () => void this.togglePeople());
      return html`<button type="button" class=${cls} aria-pressed=${on ? "true" : "false"} aria-expanded=${this.whoOpen ? "true" : "false"} title=${`${name} – ${this.t("camera.tl_people_hint")}`} @pointerdown=${p.down} @pointermove=${p.move} @pointerup=${p.up} @pointercancel=${p.up} @click=${p.click} @contextmenu=${p.contextmenu} @keydown=${p.keydown}>
        ${body}${this.people().length ? html`<svg class="wmore" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>` : nothing}
      </button>`;
    };
    // Vypadá jako tlačítka režimů, vybrat jde ale víc druhů najednou.
    const label = this.t("camera.tl_filter");
    if (wheel) this.wheel.ensure("filter", 0);
    const h = wheel ? this.wheel.handlers("filter") : undefined;
    return html`<div class="fbox">
      ${h
        ? html`<div class="pwheel-panel" part="camera-timeline-filters">
            <div class="vwheel pwheel wide ${items.length < 5 ? "few" : ""}" data-wkey="filter" role="group" aria-label=${label} @pointerdown=${h.pointerdown} @pointermove=${h.pointermove} @pointerup=${h.pointerup} @pointercancel=${h.pointerup} @wheel=${h.wheel} @keydown=${h.keydown}>${items.map(btn)}</div>
          </div>`
        : html`<div class="modes fill filters" part="camera-timeline-filters" role="group" aria-label=${label}>${items.map(btn)}</div>`}
    </div>
    ${this.whoOpen && cats.includes("person") ? this.renderPeople() : nothing}`;
  }

  /** Legenda barev; šrafování jen když na ose opravdu je (limit UniFi Protect). */
  private renderLegend(cats: EventCat[], cams: TimelineCam[]): TemplateResult | typeof nothing {
    const gap = cams.some((c) => this.gapsOf(c).length > 0);
    if (!this.legend || (!cats.length && !gap)) return nothing;
    return html`<div class="legend" part="camera-timeline-legend">
      ${cats.map((k) => html`<span class="lg"><i class=${k}></i>${this.catName(k)}</span>`)}
      ${gap ? html`<span class="lg"><i class="miss"></i>${this.t("camera.tl_missing")}</span>` : nothing}
    </div>`;
  }

  private row(c: TimelineCam, i: number, stack: boolean): TemplateResult {
    const d = this.data.get(c.entity);
    const evs = this.eventsOf(c).filter((e) => this.wanted(e));
    const w = Math.max(1, this.width);
    const thumbW = 68;
    // Náhledy: od nejnovějšího, jen ty, které se nepřekrývají.
    // Na okrajích zůstane náhled celý na ose (nejnovější událost je hned u „teď“).
    const placed: { k: number; px: number }[] = [];
    // Bez záznamů (jen čidla) je místo náhledu ikona druhu.
    const icons = d?.cam?.src === "sensors";
    let lastLeft = Infinity;
    for (let k = evs.length - 1; k >= 0; k--) {
      const e = evs[k];
      if (!e.thumb && !icons) continue;
      const px = Math.max(0, Math.min(w - thumbW + 4, (this.x(e.start) / 100) * w));
      if (px + thumbW <= lastLeft) {
        placed.push({ k, px });
        lastLeft = px;
      }
    }
    const playing = this.playEntity === c.entity && this.playAt !== undefined && this.playAt >= this.from && this.playAt <= this.to;
    const now = Date.now();
    const loading = this.visibleDays().some((x) => !d?.days.has(x));
    return html`<div class="row" data-cam=${i}>
      ${stack ? html`<span class="rname">${c.name}</span>` : nothing}
      <div class="thumbs">
        ${placed.map(({ k, px }) => {
          const e = evs[k];
          const src = e.thumb ? this.thumbs.src(this.hass, e.thumb) : undefined;
          const label = `${hms(e.start)} · ${e.cats.map((q) => this.catName(q)).join(", ")}${e.who?.length ? ` (${e.who.join(", ")})` : ""}${e.what ? ` – ${e.what}` : ""}`;
          return html`<button
            type="button"
            class="th ${this.cat(e)}"
            data-ev=${e.id}
            style=${`left:${px}px`}
            aria-label=${label}
            title=${label}
            @click=${(ev: MouseEvent) => ev.detail === 0 && void this.playEvent(c, e)}
          >
            ${src ? html`<img src=${src} alt="" draggable="false" />` : icons ? html`<vi-icon .icon=${CAT_ICONS[this.cat(e)]} exact still></vi-icon>` : nothing}
          </button>`;
        })}
      </div>
      <div class="track">
        ${evs.map((e) => html`<i class="ev ${this.cat(e)}" style=${`left:${this.x(e.start)}%;width:${Math.max(0.3, this.x(e.end) - this.x(e.start))}%`}></i>`)}
        ${this.gapsOf(c).map((g) => html`<i class="gap" style=${`left:${this.x(g.from)}%;width:${this.x(g.to) - this.x(g.from)}%`}></i>`)}
        ${now <= this.to ? html`<i class="future" style=${`left:${this.x(now)}%`}></i>` : nothing}
      </div>
      ${now >= this.from && now <= this.to ? html`<i class="nowl" style=${`left:${this.x(now)}%`}></i>` : nothing}
      ${playing ? html`<i class="head" style=${`left:${this.x(this.playAt!)}%`}></i>` : nothing}
      ${evs.length ? nothing : html`<span class="msg">${this.t(d?.unsupported ? "camera.tl_unsupported" : loading ? "camera.tl_loading" : "camera.tl_none")}</span>`}
    </div>`;
  }

  render() {
    const cams = this.shown();
    const stack = this.mode === "stack" && this.cameras.length > 1;
    const today = midnight(Date.now());
    const first = this.firstDay();
    const cats = this.cats(cams);
    const iso = (t: number) => {
      const d = new Date(t);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };
    // Kalendář u dne a tečka živého obrazu u Teď říkají, co tlačítka dělají (koment O118). Živě = Teď; jiný den nebo přehrávaný záznam = tlačítko dne (otevře kalendář).
    const live = !this.playEntity && this.follow;
    return html`<div class="tl ${this.plain ? "plain" : ""}" part="camera-timeline" role="group" aria-label=${this.t("camera.tl_label")}>
      <div class="thead">
      <span class="ttl">${this.t("camera.recordings")}</span>
      <div class="days ${this.nowHalf() > 24 ? "long" : ""}">
        <button type="button" class="nav" ?disabled=${first !== undefined && this.day <= first} aria-label=${this.t("camera.tl_prev_day")} title=${this.t("camera.tl_prev_day")} @click=${() => this.shiftDay(-1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"></path></svg>
        </button>
        <div class="tdtog"><div class="lt-seg anim" role="radiogroup" aria-label=${this.t("camera.tl_pick_day")}>
          <span class="mode-ind" aria-hidden="true"></span>
          <button type="button" role="radio" class="now ${live ? "on" : ""}" aria-checked=${live ? "true" : "false"} @click=${() => this.now()}><i class="ldot" aria-hidden="true"></i>${this.t("camera.tl_now")}</button>
          <button type="button" role="radio" class="day ${live ? "" : "on"}" aria-checked=${live ? "false" : "true"} title=${this.t("camera.tl_pick_day")} @click=${() => this.pickDay()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14v14H5zM5 10.5h14M9 3.5v4M15 3.5v4"></path></svg>${this.dayText()}</button>
          <input class="date" type="date" tabindex="-1" aria-hidden="true" .value=${iso(this.day)} min=${first !== undefined ? iso(first) : ""} max=${iso(today)} @change=${(e: Event) => this.onDate(e)} />
        </div></div>
        <button type="button" class="nav" ?disabled=${this.day >= today} aria-label=${this.t("camera.tl_next_day")} title=${this.t("camera.tl_next_day")} @click=${() => this.shiftDay(1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"></path></svg>
        </button>
      </div>
      </div>
      ${!stack && this.cameras.length > 1
        ? renderModes({
            items: this.cameras.map((c, i) => ({ id: String(i), label: c.name })),
            active: String(this.sel),
            label: this.t("camera.tl_cameras"),
            lang: this.hass?.locale?.language ?? this.hass?.language,
            onSelect: (id) => (this.sel = Number(id)),
          })
        : nothing}
      ${this.renderFilters(cats)}
      <div
        class="axes"
        tabindex="0"
        aria-label=${this.t("camera.tl_axis", { from: hm(this.from), to: hm(this.to) })}
        @pointerdown=${(e: PointerEvent) => this.onDown(e)}
        @pointermove=${(e: PointerEvent) => this.onMove(e)}
        @pointerup=${(e: PointerEvent) => this.onUp(e)}
        @pointercancel=${(e: PointerEvent) => this.onUp(e)}
        @keydown=${(e: KeyboardEvent) => this.onKey(e)}
      >
        ${cams.map((c, i) => this.row(c, i, stack))}
        <div class="ticks" aria-hidden="true">${this.ticks()}</div>
      </div>
      ${this.renderLegend(cats, cams)}
    </div>`;
  }

  static styles = [modesStyles, segmentStyles, partsWheelStyles, css`
    :host {
      display: block;
      container-type: inline-size;
      color: ${tv("color-text")};
      font-family: ${tv("font-body")};
    }
    .tl {
      display: grid;
      /* Dlouhá slova (francouzština) nesmí mřížku roztáhnout přes okraj karty. */
      grid-template-columns: minmax(0, 1fr);
      gap: ${tv("space-gap-small")};
    }
    /* Rozestupy řeší mřížka osy. */
    .modes,
    .lt-seg {
      margin-top: 0;
    }
    .days {
      display: flex;
      align-items: center;
      min-width: 0;
      margin-inline-start: auto;
    }
    /* Záhlaví: Záznamy vlevo, den vpravo; na úzké kartě pod sebou (koment O118). */
    .thead {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0 ${tv("space-gap-small")};
    }
    .ttl {
      font-size: calc(${tv("font-size-body")} * 1.2);
      font-weight: ${tv("font-weight-title")};
    }
    .days .lt-seg {
      position: relative;
    }
    .days .lt-seg button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.4em;
      white-space: nowrap;
    }
    /* Stejná šířka pro Dnes, Včera i datum: šipky pod prstem neutíkají. */
    .days .lt-seg .day {
      min-width: 7.6em;
    }
    /* Dlouhé „Teď“ (Maintenant): na úzké kartě bez ikony kalendáře, ať zbude místo na obě šipky. */
    @container (max-width: 300px) {
      .days.long .day svg {
        display: none;
      }
      .days.long .lt-seg .day {
        min-width: 5em;
      }
      /* Šipky ustoupí jen o tolik, kolik chybí. */
      .days {
        max-width: 100%;
      }
      .days .tdtog {
        flex: none;
      }
      .days .nav.nav {
        flex: 0 1 auto;
        min-width: 24px;
      }
    }
    .day svg {
      width: 1.2em;
      height: 1.2em;
    }
    .ldot {
      width: 0.55em;
      height: 0.55em;
      border-radius: 50%;
      background: ${tv("status-crit")};
    }
    .fbox {
      display: grid;
      gap: ${tv("space-status-top")};
      min-width: 0;
    }
    .cap {
      font-size: ${tv("font-size-small")};
      color: ${tv("color-text-muted")};
    }
    /* Šipky dne: jen znak, ať nepřebijí přepínač; plocha zůstává dotyková. */
    .nav {
      flex: none;
      box-sizing: border-box;
      display: grid;
      place-items: center;
      width: ${tv("size-touch")};
      height: ${tv("size-touch")};
      padding: 0;
      border: 0;
      border-radius: ${tv("radius-row")};
      background: transparent;
      color: ${tv("color-text")};
      cursor: pointer;
    }
    .nav[disabled] {
      opacity: 0.4;
      cursor: default;
    }
    .nav svg {
      width: 20px;
      height: 20px;
    }
    .nav svg,
    .day svg {
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .mode:focus-visible,
    .lt-seg button:focus-visible,
    .nav:focus-visible,
    .th:focus-visible,
    .axes:focus-visible {
      outline: ${tv("focus-width")} solid ${tv("color-light")};
      outline-offset: ${tv("focus-offset")};
    }
    input.date {
      position: absolute;
      inset: 0 0 0 auto;
      width: 50%;
      height: 100%;
      opacity: 0;
      pointer-events: none;
      border: 0;
      padding: 0;
    }
    .axes {
      position: relative;
      display: grid;
      gap: ${tv("space-gap-small")};
      padding: ${tv("space-gap-small")} 0 0;
      border-radius: ${tv("radius-panel")};
      touch-action: pan-y;
      user-select: none;
      -webkit-user-select: none;
      cursor: grab;
      outline: none;
    }
    .axes:active {
      cursor: grabbing;
    }
    .row {
      position: relative;
      display: grid;
      gap: 4px;
    }
    .rname {
      font-size: ${tv("font-size-small")};
      font-weight: ${tv("font-weight-label")};
      color: ${tv("color-text-muted")};
    }
    .thumbs {
      position: relative;
      height: var(--vi-camera-timeline-thumb-height, 36px);
    }
    .th {
      position: absolute;
      top: 0;
      box-sizing: border-box;
      width: var(--vi-camera-timeline-thumb-width, 64px);
      height: var(--vi-camera-timeline-thumb-height, 36px);
      padding: 0;
      border: ${tv("border-width")} solid var(--_tlc, ${tv("color-text-muted")});
      border-radius: ${tv("radius-tile-small")};
      background: ${tv("color-panel")};
      overflow: hidden;
      cursor: pointer;
    }
    .th img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
    }
    .th vi-icon {
      position: absolute;
      inset: 0;
      margin: auto;
      width: 20px;
      height: 20px;
      --vi-icon-size: 20px;
      font-size: 20px;
      color: ${tv("color-text")};
      pointer-events: none;
    }
    .track {
      position: relative;
      height: var(--vi-camera-timeline-track, 10px);
      border-radius: ${tv("radius-button")};
      background: ${tv("color-track")};
      overflow: hidden;
    }
    .ev {
      position: absolute;
      top: 0;
      bottom: 0;
      min-width: 2px;
      background: var(--_tlc, ${tv("color-text-muted")});
    }
    .person {
      --_tlc: var(--vi-camera-kind-person, ${tv("color-accent-1")});
    }
    .car {
      --_tlc: var(--vi-camera-kind-car, ${tv("color-accent-3")});
    }
    .animal {
      --_tlc: var(--vi-camera-kind-animal, ${tv("status-ok")});
    }
    .package {
      --_tlc: var(--vi-camera-kind-package, #b48cff);
    }
    .ring {
      --_tlc: var(--vi-camera-kind-ring, ${tv("color-accent-2")});
    }
    .audio {
      --_tlc: var(--vi-camera-kind-audio, #ff7a59);
    }
    .motion {
      --_tlc: var(--vi-camera-kind-motion, ${tv("color-text-muted")});
    }
    /* Filtr nad osou: ikona a vždy i název, řada přes celou šířku (komenty O118, O122). */
    .modes.filters .mode {
      flex: 1 1 auto;
      min-width: ${tv("size-touch")};
      padding-inline: ${tv("space-preset-x")};
    }
    .fil.active vi-icon {
      color: inherit;
      --vi-color-light: var(--vi-color-on-selected, ${tv("color-on-light")});
    }
    .wmore {
      flex: none;
      width: 14px;
      height: 14px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2.4;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    /* Bez pozadí vybrané položky (Vzhled → Barvy): vybraná jen tučně. */
    .plain .mode-ind {
      display: none;
    }
    .plain .mode.active,
    .plain .lt-seg button.on {
      background: transparent;
      color: ${tv("color-text")};
      font-weight: ${tv("font-weight-title")};
    }
    .plain .fil.active vi-icon {
      --vi-color-light: ${tv("color-text")};
    }
    .pwheel-panel {
      margin-top: 0;
    }
    .pwheel .mode {
      padding-inline: ${tv("space-panel")};
    }
    .pwheel .mode .fn {
      display: block;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    /* Vypnuté pozadí vybrané položky: vybraná se liší jen písmem, pozadí mají všechny stejné. */
    .plain .pwheel .mode.active {
      background: color-mix(in srgb, ${tv("color-text")} 8%, transparent);
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: ${tv("space-status-top")} ${tv("space-gap")};
      font-size: ${tv("font-size-small")};
      color: ${tv("color-text-muted")};
    }
    .lg {
      display: inline-flex;
      align-items: center;
      gap: 0.4em;
      white-space: nowrap;
    }
    .lg i {
      width: 0.65em;
      height: 0.65em;
      border-radius: 50%;
      background: var(--_tlc);
    }
    .lg i.miss {
      width: 1.4em;
      border-radius: 2px;
      background: repeating-linear-gradient(90deg, color-mix(in srgb, ${tv("status-warn")} 45%, transparent) 0 2px, transparent 2px 5px);
    }
    .future {
      position: absolute;
      top: 0;
      bottom: 0;
      right: 0;
      background: repeating-linear-gradient(135deg, transparent 0 4px, color-mix(in srgb, ${tv("color-text")} 10%, transparent) 4px 6px);
    }
    .gap {
      position: absolute;
      top: 0;
      bottom: 0;
      background: repeating-linear-gradient(90deg, color-mix(in srgb, ${tv("status-warn")} 45%, transparent) 0 2px, transparent 2px 8px);
    }
    .head {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 2px;
      margin-left: -1px;
      background: ${tv("color-light")};
      pointer-events: none;
    }
    /* Teď na ose: světle modrá čára (komenty O125, O128). */
    .nowl {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 2px;
      margin-left: -1px;
      background: var(--vi-camera-timeline-now, ${tv("color-cool")});
      pointer-events: none;
    }
    .ticks {
      position: relative;
      height: 1.4em;
      font-size: ${tv("font-size-small")};
      color: ${tv("color-text-muted")};
      font-variant-numeric: tabular-nums;
      pointer-events: none;
    }
    .tick {
      position: absolute;
      top: 0;
      transform: translateX(-50%);
      white-space: nowrap;
    }
    .tick.now,
    .tick.mid {
      color: ${tv("color-text")};
      font-weight: ${tv("font-weight-title")};
    }
    .tick.now {
      color: var(--vi-camera-timeline-now, ${tv("color-cool")});
    }
    .msg {
      position: absolute;
      left: 0;
      right: 0;
      top: 0;
      height: var(--vi-camera-timeline-thumb-height, 36px);
      display: grid;
      place-items: center;
      font-size: ${tv("font-size-small")};
      color: ${tv("color-text-muted")};
      pointer-events: none;
    }
    .row:has(.rname) .msg {
      top: 1.4em;
    }
  `];
}
