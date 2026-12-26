// Audit editorů (sjednocení hotových karet, 28. 11. 2026): pro každou kartu otevře všechny sekce
// a rozbalovací skupiny a vypíše osnovu (sekce → skupiny → popisky polí) do window.__audit.
import "../src/index";
import { VI_CARDS } from "../src/cards/vi-chooser-card";

type St = { entity_id: string; state: string; attributes: Record<string, unknown> };
const states: Record<string, St> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
add("light.obyvak", "on", { friendly_name: "Obývák", brightness: 180, supported_color_modes: ["hs", "color_temp"], color_mode: "hs", hs_color: [30, 60], min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500, effect_list: ["Duha"] });
add("switch.zasuvka", "on", { friendly_name: "Zásuvka" });
add("climate.obyvak", "heat", { friendly_name: "Termostat", hvac_modes: ["off", "heat", "auto"], current_temperature: 21, temperature: 22, min_temp: 7, max_temp: 30, preset_modes: ["eco", "comfort"], preset_mode: "eco" });
add("sensor.teplota", "21.4", { friendly_name: "Teplota", unit_of_measurement: "°C", device_class: "temperature" });
add("sensor.vykon", "1200", { friendly_name: "Výkon", unit_of_measurement: "W", device_class: "power" });
add("media_player.obyvak", "playing", { friendly_name: "Repro", volume_level: 0.4, media_title: "Píseň", supported_features: 65535, source_list: ["TV", "HDMI 1", "Spotify"], source: "TV", sound_mode_list: ["Film", "Hudba"] });
add("input_select.rezim", "Doma", { friendly_name: "Režim", options: ["Doma", "Pryč", "Noc"] });
add("select.rezim", "Doma", { friendly_name: "Režim", options: ["Doma", "Pryč", "Noc"] });
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}), connection: { subscribeMessage: async () => () => undefined }, locale: { language: new URLSearchParams(location.search).get("lang") ?? "cs" }, user: { is_admin: true } };

const types = new URLSearchParams(location.search).get("karty")?.split(",") ?? VI_CARDS.map((c) => c.type.replace(/^vi-|-card$/g, ""));
/** Bohatší nastavení, ať se ukážou i volitelné části (pořadí, skupiny). */
const extra: Record<string, Record<string, unknown>> = {
  audio: { zones: [{ entity: "media_player.obyvak", name: "Zóna 2" }], device_image: "/local/a.png", volume: { presets: [{ name: "Tiše", value: 20 }] }, eq: { bass: "number.bass" }, group: { show: true }, tv: { remote: "remote.tv" }, viz: { kind: "bars" } },
};
/** ?podoba=minimal: editory v dané podobě (nabízí jen to, co se uplatní). */
const podoba = new URLSearchParams(location.search).get("podoba");
/** ?uroven=basic: osnova v dané úrovni editoru (výchozí Pokročilé = vše). */
const uroven = new URLSearchParams(location.search).get("uroven") ?? "advanced";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function roots(n: Node, out: (Element | ShadowRoot)[] = []): (Element | ShadowRoot)[] { return out; }
void roots;

/** Projde strom včetně stínových kořenů a vrátí prvky v pořadí dokumentu. */
function* walk(n: Node): Generator<Element> {
  const kids = n instanceof Element && n.shadowRoot ? [...n.shadowRoot.childNodes] : [...n.childNodes];
  for (const k of kids) {
    if (k instanceof Element) {
      yield k;
      yield* walk(k);
      if (k.shadowRoot) { /* walk už šel do shadowRoot místo light DOM; slotované děti */ for (const c of k.children) { yield c; yield* walk(c); } }
    }
  }
}
const txt = (e: Element | null | undefined) => (e?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60);

async function openAll(ed: HTMLElement) {
  const ids = [...ed.shadowRoot!.querySelectorAll(".sec-body")].map((b) => b.id.replace(/^sec-/, ""));
  (ed as unknown as { open: Record<string, boolean> }).open = Object.fromEntries(ids.map((id) => [id, true]));
  await wait(150);
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (const e of walk(ed)) {
      if (e instanceof HTMLDetailsElement && !e.open) { e.open = true; changed = true; }
    }
    await wait(150);
    if (!changed) break;
  }
}

function outline(ed: HTMLElement): string[] {
  const lines: string[] = [];
  for (const e of walk(ed)) {
    if (e.closest?.("[hidden], [data-lh]")) continue;
    // ?uroven=basic: pole skrytá úrovní (styl display: none) do osnovy nepatří.
    if (uroven !== "advanced" && !(e as HTMLElement).getClientRects().length) continue;
    if (e.classList.contains("sec-title")) lines.push(`# ${txt(e)}`);
    else if (e.tagName === "SUMMARY") {
      let d = 0; let p: Node | null = e.parentNode;
      while (p) { if (p instanceof HTMLDetailsElement) d++; p = p instanceof ShadowRoot ? p.host : p.parentNode; }
      lines.push(`${"  ".repeat(d)}▸ ${txt(e)}`);
    } else if (e.tagName === "H4" || e.classList.contains("group-title") || e.classList.contains("sub-title")) lines.push(`  ## ${txt(e)}`);
    else if (!e.children.length && !(e instanceof HTMLStyleElement) && !e.closest("summary, option, select, .hint, .pal-name, .chev, .sec-head, svg") && txt(e).length > 1 && txt(e).length < 60) lines.push(`      · ${txt(e)}`);
  }
  return lines;
}

async function run() {
  const host = document.getElementById("host")!;
  const res: Record<string, string[]> = {};
  for (const t of types) {
    const tag = `vi-${t}-card`;
    await customElements.whenDefined(tag);
    const Card = customElements.get(tag) as unknown as { getStubConfig(h: unknown): Record<string, unknown>; getConfigElement(): HTMLElement | Promise<HTMLElement> };
    try {
      const stub = { type: `custom:${tag}`, ...Card.getStubConfig(hass), ...extra[t], ...(podoba ? { layout: podoba } : {}) };
      const ed = (await Card.getConfigElement()) as HTMLElement & { hass?: unknown; setConfig(c: unknown): void };
      ed.className = "ed"; host.append(ed);
      ed.hass = hass; ed.setConfig(stub);
      const lv = ed as unknown as { level?: string };
      // Úroveň Nezbytné (fáze 3): v Obsahu a Rozložení jen pole označená ess, v Rozložení aspoň jedno.
      lv.level = "essential";
      await wait(300);
      await openAll(ed);
      const sr = ed.shadowRoot!;
      const vis = (e: Element) => (e as HTMLElement).getClientRects().length > 0;
      // Filtr platí jen u editorů ze sdíleného základu a jen když karta nemá nastavené nic z vyšší úrovně.
      const on = ed.getAttribute("lvl") === "essential";
      // Přepínač Název u pole názvu (stejný blok) patří k názvu.
      const ok = (f: Element) => f.closest(".lv-ess") || f.querySelector(".lv-ess") || (f.parentElement && !f.parentElement.classList.contains("sec-body") && f.parentElement.querySelector(".lv-ess"));
      const extraEss = on ? [...sr.querySelectorAll("#sec-content .field, #sec-layout .field")].filter((f) => vis(f) && !ok(f)) : [];
      const essLayout = !on || !sr.querySelector("#sec-layout") || [...sr.querySelectorAll("#sec-layout .lv-ess")].filter(vis).length;
      res[`${t}:essential`] = [...extraEss.map((f) => `NAVÍC ${txt(f.querySelector(".label"))}`), ...(essLayout ? [] : ["CHYBÍ podoba/šířka v Rozložení"])];
      // Osnova vždy celého editoru (Pokročilé).
      lv.level = uroven;
      await wait(300);
      await openAll(ed);
      res[t] = outline(ed);
    } catch (err) { res[t] = [`CHYBA ${String(err)}`]; }
  }
  (window as unknown as { __audit: unknown }).__audit = res;
}
void run();
