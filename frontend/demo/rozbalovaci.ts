// Návrh 23 (1. 12. 2026): sjednocení rozbalovacích bloků podle editoru Grafu. Vykreslí skutečné
// editory karet v daném stavu; ?novy=1 jim dá jednotný vzhled (styly editoru Grafu, řádky seznamu
// přeskládané na ⠿ / tlačítko / ×). window.__clip(id) vrátí výřez pro snímek.
import "../src/index";

type St = { entity_id: string; state: string; attributes: Record<string, unknown> };
type Ed = HTMLElement & { hass?: unknown; setConfig(c: unknown): void; updateComplete?: Promise<unknown>; open?: Record<string, boolean>; editingGroups?: Set<string> };
const states: Record<string, St> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
add("climate.obyvak", "heat", { friendly_name: "Termostat", hvac_modes: ["off", "heat", "auto"], current_temperature: 21, temperature: 22, min_temp: 7, max_temp: 30 });
add("input_number.teplota", "22", { friendly_name: "Teplota", min: 15, max: 28, step: 0.5, unit_of_measurement: "°C" });
add("switch.topeni", "on", { friendly_name: "Topení" });
add("sensor.teplota", "21.4", { friendly_name: "Obývák", unit_of_measurement: "°C", device_class: "temperature" });
add("sensor.venku", "4.2", { friendly_name: "Venku", unit_of_measurement: "°C", device_class: "temperature" });
add("sensor.tc_tuv_teplota", "43.7", { unit_of_measurement: "°C", friendly_name: "TUV teplota" });
add("binary_sensor.tc_tuv_ohrev", "on", { friendly_name: "Ohřev TUV" });
add("sensor.tc_vykon", "62", { unit_of_measurement: "%", friendly_name: "Výkon" });
add("sensor.tc_dum_teplota", "22", { unit_of_measurement: "°C", friendly_name: "Dům" });
add("binary_sensor.kotel", "on", { friendly_name: "Kotel" });
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}), connection: { subscribeMessage: async () => () => undefined }, locale: { language: new URLSearchParams(location.search).get("lang") ?? "cs" }, user: { is_admin: true } };

const novy = new URLSearchParams(location.search).has("novy");
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Sample {
  id: string;
  tag: string;
  config: Record<string, unknown>;
  section: string;
  /** Rozbalit bloky s tímto začátkem nadpisu (v pořadí, i vnořené). */
  open?: string[];
  prepare?: (ed: Ed) => void;
  /** Co vyfotit: prvky (výřez obepne všechny). */
  clip: (root: ShadowRoot) => Element[];
}

const mode = { entity: "switch.topeni", slider_entity: "input_number.teplota", presets: [{ name: "Komfort", value: 22 }, { name: "Úspora", value: 19 }, { name: "Noc", value: 18 }] };
const heating = {
  view: "list",
  parts: [
    { id: "hp", type: "source", name: "Čerpadlo", value: { entity: "sensor.tc_vykon" }, run: { entity: "sensor.tc_vykon" } },
    { id: "tuv", type: "dhw", name: "TUV", value: { entity: "sensor.tc_tuv_teplota" }, run: { entity: "binary_sensor.tc_tuv_ohrev" } },
    { id: "house", type: "house", name: "Dům", value: { entity: "sensor.tc_dum_teplota" } },
  ],
};
const body = (r: ShadowRoot, id: string) => r.getElementById(`sec-${id}`);
const top = (r: ShadowRoot, id: string, sel: string) => [...(body(r, id)?.querySelectorAll(sel) ?? [])].filter((e) => !e.parentElement?.closest("details"));

const samples: Sample[] = [
  { id: "t1-rezim", tag: "vi-mode-card", config: mode, section: "appearance", open: ["Efekty", "Animace podle stavu", "Záře kolem karty"], clip: (r) => [...r.querySelectorAll("details.subsec")].filter((d) => d.querySelector(":scope > summary")?.textContent?.trim().startsWith("Efekty")) },
  { id: "t1-topeni", tag: "vi-heating-card", config: heating, section: "content", open: ["Záhlaví"], clip: (r) => top(r, "content", "details.subsec") },
  { id: "t1-graf", tag: "vi-graph-card", config: { entities: ["sensor.teplota"] }, section: "graph", open: ["Kurzor a porovnání"], clip: (r) => top(r, "graph", "details.part-item") },
  { id: "t2-topeni", tag: "vi-heating-card", config: heating, section: "schema", open: ["TUV"], clip: (r) => top(r, "schema", ".drow") },
  { id: "t2-okno", tag: "vi-settings-card", config: { sections: [{ title: "Komfort", rows: [{ type: "switch", entity: "switch.topeni", name: "Zapnuto" }, { type: "value", entity: "input_number.teplota", name: "Teplota" }] }, { title: "Úspora" }] }, section: "rows", clip: (r) => top(r, "rows", ".drow").slice(0, 1) },
  { id: "t2-graf", tag: "vi-graph-card", config: { entities: [{ entity: "sensor.teplota", name: "Obývák" }, "sensor.venku"], events: [{ entity: "binary_sensor.kotel", name: "Kotel" }] }, section: "entity", open: ["Obývák"], clip: (r) => top(r, "entity", ".drow") },
  { id: "t3-rezim", tag: "vi-mode-card", config: mode, section: "values", clip: (r) => [...r.querySelectorAll("vi-action-list")].slice(0, 1) },
  { id: "t3-otevrena", tag: "vi-mode-card", config: mode, section: "values", prepare: (ed) => ((ed as unknown as { openPreset: number }).openPreset = 1), clip: (r) => [...r.querySelectorAll("vi-action-list")].slice(0, 1) },
  { id: "t3-stitky", tag: "vi-heating-card", config: { ...heating, status: [{ kind: "fault", entity: "binary_sensor.kotel" }, { kind: "custom", entity: "binary_sensor.tc_tuv_ohrev", name: "Ohřev" }] }, section: "content", open: ["Stavové štítky"], prepare: (ed) => ((ed as unknown as { openItem: Record<string, number> }).openItem = { st: 0 }), clip: (r) => [...r.querySelectorAll("details.subsec")].filter((d) => d.querySelector(":scope > summary")?.textContent?.trim().startsWith("Stavové")) },
  { id: "t4-posuvnik", tag: "vi-mode-card", config: mode, section: "appearance", prepare: (ed) => (ed.editingGroups = new Set(["controls"])), open: ["Posuvníky"], clip: (r) => [...r.querySelectorAll("details.subsec")].filter((d) => d.querySelector(":scope > summary")?.textContent?.trim().startsWith("Posuvníky")) },
  { id: "t4-paleta", tag: "vi-mode-card", config: mode, section: "appearance", open: ["Paleta barev"], clip: (r) => [...r.querySelectorAll("details.subsec")].filter((d) => d.querySelector(":scope > summary")?.textContent?.trim().startsWith("Paleta barev")) },
];

/** Rozbalí bloky podle začátku nadpisu (i vnořené, po jednom kroku). */
async function openBy(ed: Ed, names: string[]) {
  for (const n of names) {
    const d = [...ed.shadowRoot!.querySelectorAll("details")].find((x) => {
      const s = x.querySelector(":scope > summary");
      return !x.open && s && (s.textContent ?? "").replace(/\s+/g, " ").trim().startsWith(n) && !x.closest("[hidden]");
    });
    if (d) d.open = true;
    await wait(120);
  }
}

/** Jednotný vzhled (návrh 23): styly editoru Grafu pro všechny rozbalovací bloky a řádky seznamu. */
function unify(ed: Ed) {
  const r = ed.shadowRoot!;
  const graph = customElements.get("vi-graph-card-editor") as unknown as { styles: { cssText: string }[] };
  const style = document.createElement("style");
  style.textContent = graph.styles[graph.styles.length - 1].cssText + EXTRA;
  r.append(style);
  // Typ 1 a 4: podsekce a výběr z galerie mají vzhled bloku Grafu.
  for (const d of r.querySelectorAll("details.subsec, details.look-pick, details.look-custom, details:has(> summary.group-title)")) d.classList.add("part-item");
  for (const s of r.querySelectorAll("summary.group-title")) {
    const b = s.querySelector("b");
    const name = (s.textContent ?? "").replace(b?.textContent ?? "", "").replace(/:\s*$/, "").replace(/\s+/g, " ").trim();
    s.classList.remove("group-title");
    s.textContent = "";
    const nm = document.createElement("span");
    nm.textContent = name;
    s.append(nm);
    if (b) {
      const sm = document.createElement("small");
      sm.className = "val";
      sm.textContent = b.textContent;
      s.append(sm);
    }
  }
  for (const s of r.querySelectorAll("details.part-item > summary .pal-count")) {
    const sm = document.createElement("small");
    sm.textContent = s.textContent;
    s.replaceWith(sm);
  }
  // Počet v závorce za názvem → šedé číslo.
  for (const s of r.querySelectorAll("details.part-item > summary > span:first-child")) {
    const m = /^(.*?)\s*\((\d+)\)$/.exec(s.textContent ?? "");
    if (m) {
      s.textContent = m[1];
      const sm = document.createElement("small");
      sm.textContent = m[2];
      s.after(sm);
    }
  }
  // Typ 3: seznam s otevřením zvlášť – název tučně jako u ostatních řádků.
  for (const l of r.querySelectorAll("vi-action-list")) {
    const st = document.createElement("style");
    st.textContent = ".name { font-weight: 600; } .sub { opacity: .75; }";
    l.shadowRoot?.append(st);
  }
  // Typ 2: řádek seznamu ⠿ / tlačítko s názvem a › / × samostatně (jako Entity v Grafu).
  for (const row of r.querySelectorAll(".drow:not(.gi)")) {
    const det = row.querySelector(":scope > details");
    const sum = det?.querySelector(":scope > summary");
    const handle = row.querySelector(":scope > .drag-handle");
    if (!det || !sum) continue;
    row.classList.remove("dfull");
    row.classList.add("gi");
    det.classList.add("part-item");
    const del = sum.querySelector(".part-del");
    const btn = document.createElement("span");
    btn.className = "sbtn";
    for (const n of [...sum.childNodes]) if (n !== del && n !== handle) btn.append(n);
    const first = btn.querySelector(":scope > span");
    first?.classList.add("nm");
    sum.textContent = "";
    if (handle) sum.append(handle);
    sum.append(btn);
    if (del) sum.append(del);
  }
}

/** Doplněk k vzhledu Grafu: hodnota výběru (Klasický) akcentem, ikona v tlačítku řádku. */
const EXTRA = `
  details.part-item > summary > small.val { margin-left: auto; color: var(--_accent); font-weight: normal; }
  details.part-item > summary > small.val + * { margin-left: 0; }
  .sbtn > vi-icon { flex: none; --vi-icon-size: 20px; }
  details.part-item > summary .badge { margin-left: auto; }
  .look-part { border: 0; padding: 0; background: none; margin: 0; }
  .group:has(> .look-part) { border: 0; padding: 0; background: none; }
  .look-part .look-custom { border-top: 0; }
  .look-part > details + details { margin-top: 8px; }
  details.part-item > summary > .badge + * { margin-left: 0; }
`;

async function run() {
  const host = document.getElementById("host")!;
  for (const s of samples) {
    await customElements.whenDefined(`${s.tag}-editor`);
    const Card = customElements.get(s.tag) as unknown as { getConfigElement(): HTMLElement | Promise<HTMLElement> };
    const ed = (await Card.getConfigElement()) as Ed;
    ed.className = "ed";
    ed.id = s.id;
    ed.hass = hass;
    ed.setConfig({ type: `custom:${s.tag}`, ...s.config });
    host.append(ed);
    await ed.updateComplete;
    (ed as unknown as { level: string }).level = "advanced";
    ed.open = { [s.section]: true };
    s.prepare?.(ed);
    await wait(200);
    await ed.updateComplete;
    if (s.open) await openBy(ed, s.open);
    if (novy) unify(ed);
  }
  (window as unknown as { __ready: boolean }).__ready = true;
}

(window as unknown as { __clip: (id: string) => { x: number; y: number; width: number; height: number } | null }).__clip = (id) => {
  const s = samples.find((x) => x.id === id);
  const ed = document.getElementById(id) as Ed | null;
  if (!s || !ed?.shadowRoot) return null;
  const els = s.clip(ed.shadowRoot);
  if (!els.length) return null;
  const rs = els.map((e) => e.getBoundingClientRect());
  const x = Math.min(...rs.map((q) => q.left)) - 8;
  const y = Math.min(...rs.map((q) => q.top)) - 8;
  return { x: Math.max(0, x + scrollX), y: Math.max(0, y + scrollY), width: Math.max(...rs.map((q) => q.right)) - x + 8, height: Math.max(...rs.map((q) => q.bottom)) - y + 8 };
};
(window as unknown as { __ids: string[] }).__ids = samples.map((s) => s.id);

void run();
