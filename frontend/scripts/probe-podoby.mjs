// Sonda „co se v které podobě uplatní“ (21. 12. 2026, NAPADY: editor jen s tím, co se uplatní).
// Projde ukázky karet (běžící `npm run demo`), u každé karty v jiné než normální podobě otevře editor
// (úroveň Pokročilé, vše rozbalené, bez Vzhledu), postupně změní každé pole a porovná vykreslenou kartu:
//   L = změní se karta v této podobě?  N = změní se stejná změna v normální podobě?
// Pole s L=ne a N=ano v podobě nic nedělá (kandidát na skrytí). Ťuknutí a podržení DOM nemění: hlásí se zvlášť.
// Použití: node scripts/probe-podoby.mjs [výstup.json] [stránky oddělené čárkou] [typy karet oddělené čárkou]
import { chromium } from "playwright-core";
import { writeFileSync, readdirSync } from "node:fs";

const out = process.argv[2] ?? "probe-podoby.json";
const pages = process.argv[3]
  ? process.argv[3].split(",")
  : readdirSync(new URL("../demo/", import.meta.url)).filter((f) => f.endsWith(".html")).map((f) => f.replace(/\.html$/, ""))
      .filter((p) => !/^(index|audit-editoru|editor-topeni|oblouky|palety|porovnani|rozbalovaci|sirky|sklo|skupiny|snimky|styly|vzhled-vi|topeni-podoby|popupy-tecomat)$/.test(p));
const onlyTypes = process.argv[4] ? process.argv[4].split(",") : undefined;
// PROBE_SKIP=schema,parts vynechá sekce (části schématu zkouší zvlášť), PROBE_CAP = nejvíc polí na podobu.
const skipSec = (process.env.PROBE_SKIP ?? "").split(",").filter(Boolean);
const cap = Number(process.env.PROBE_CAP ?? 400);
// PROBE_CHECK=1: nic nemění, jen vypíše pole a sekce, které editor v podobě skryl (layout-hidden).
// PROBE_NORMAL=1: standardní podoba (bez layout/view); L = změní se karta, N se nepočítá.
const normal = process.env.PROBE_NORMAL === "1";
const check = process.env.PROBE_CHECK === "1" ? (process.env.PROBE_LANG ?? true) : false;

async function probePage({ seen, onlyTypes, skipSec, cap, check, normal }) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const SKIP = /^vi-(stack|vertical-stack|horizontal-stack|popup|chooser|probe)-card$/;
  const cards = [];
  const find = (root) => root.querySelectorAll("*").forEach((e) => {
    if (/^vi-.*-card$/.test(e.localName) && !SKIP.test(e.localName)) cards.push(e);
    if (e.shadowRoot && !/^vi-.*-card$/.test(e.localName)) find(e.shadowRoot);
  });
  find(document);
  const box = document.createElement("div");
  box.style.cssText = "position:absolute;left:0;top:0;width:420px;opacity:0;pointer-events:none";
  document.body.appendChild(box);
  const ser = (el) => {
    let s = [...el.attributes].map((a) => `${a.name}=${a.value}`).join(" ") + "|";
    const rec = (n) => {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) { const t = c.textContent.trim(); if (t) s += `"${t}"`; }
        else if (c.nodeType === 1) {
          if (c.localName === "style") continue;
          s += `<${c.localName}`;
          for (const a of c.attributes) s += ` ${a.name}=${a.value}`;
          s += ">";
          if (c.shadowRoot) rec(c.shadowRoot);
          rec(c);
          s += "</>";
        }
      }
    };
    rec(el.shadowRoot ?? el);
    return s;
  };
  const render = async (tag, cfg, hass) => {
    try {
      const el = document.createElement(tag);
      el.setConfig(structuredClone(cfg));
      el.hass = hass;
      box.appendChild(el);
      await el.updateComplete;
      await wait(40);
      await el.updateComplete;
      const s = ser(el);
      el.remove();
      return s;
    } catch (e) {
      return `ERR ${e?.message}`;
    }
  };
  const txt = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 50);
  function* walk(n) {
    const kids = n.shadowRoot ? [...n.shadowRoot.childNodes] : [...n.childNodes];
    for (const k of kids) if (k.nodeType === 1) { yield k; yield* walk(k); }
  }
  const openEditor = async (Card, cfg, hass) => {
    const ed = await Card.getConfigElement();
    ed.hass = hass;
    ed.setConfig(structuredClone(cfg));
    box.appendChild(ed);
    ed.level = "advanced";
    await ed.updateComplete;
    const ids = [...ed.shadowRoot.querySelectorAll(".sec-body")].map((b) => b.id.replace(/^sec-/, ""));
    ed.open = Object.fromEntries(ids.map((id) => [id, true]));
    await ed.updateComplete;
    await wait(30);
    for (let pass = 0; pass < 6; pass++) {
      let changed = false;
      for (const e of walk(ed)) if (e instanceof HTMLDetailsElement && !e.open && !e.closest?.("#sec-appearance")) { e.open = true; changed = true; }
      await wait(30);
      if (!changed) break;
    }
    return ed;
  };
  const sectionOf = (e) => {
    let p = e;
    while (p) {
      if (p.classList?.contains("sec-body")) return p.id.replace(/^sec-/, "");
      p = p.parentNode instanceof ShadowRoot ? p.parentNode.host : p.parentNode;
    }
    return "?";
  };
  const pathOf = (e) => {
    const parts = [];
    let p = e;
    while (p) {
      if (p instanceof HTMLDetailsElement) { const s = p.querySelector(":scope > summary"); if (s) parts.unshift(txt(s)); }
      if (p.classList?.contains("sec-body")) { const t = p.parentNode?.querySelector?.(".sec-title"); parts.unshift(t ? txt(t) : p.id); break; }
      p = p.parentNode instanceof ShadowRoot ? p.parentNode.host : p.parentNode;
    }
    const f = e.closest?.(".field");
    const lab = f?.querySelector(".label") ?? e.closest?.("[aria-label]");
    parts.push(lab ? (lab.getAttribute?.("aria-label") && !lab.classList?.contains("label") ? lab.getAttribute("aria-label") : txt(lab)) : txt(e));
    return parts.join(" › ");
  };
  const controls = (ed) => {
    const list = [];
    for (const e of walk(ed)) {
      if (e.closest?.("[hidden]") || sectionOf(e) === "appearance" || skipSec.includes(sectionOf(e))) continue;
      if (e.matches("button[role=switch]")) list.push({ e, kind: "switch" });
      else if (e.matches("div.seg[role=radiogroup]")) list.push({ e, kind: "seg" });
      else if (e.matches("input[type=text], textarea")) list.push({ e, kind: "text" });
      else if (e.matches("input[type=number]")) list.push({ e, kind: "num" });
      else if (e.matches("select")) list.push({ e, kind: "select" });
    }
    return list;
  };
  const act = (c) => {
    const e = c.e;
    if (c.kind === "switch") e.click();
    else if (c.kind === "seg") { const b = [...e.querySelectorAll("button[role=radio]")].find((x) => x.getAttribute("aria-checked") !== "true"); if (!b) return false; b.click(); }
    else if (c.kind === "text") { e.value = e.value === "Zkouška 7" ? "Zkouška 8" : "Zkouška 7"; e.dispatchEvent(new Event("input")); e.dispatchEvent(new Event("change")); }
    else if (c.kind === "num") { const b = parseFloat(e.value) || parseFloat(e.placeholder) || 5; e.value = String(b * 2 + 1); e.dispatchEvent(new Event("input")); e.dispatchEvent(new Event("change")); }
    else if (c.kind === "select") { const o = [...e.options].find((x) => !x.disabled && !x.selected && x.value); if (!o) return false; e.value = o.value; e.dispatchEvent(new Event("change")); }
    return true;
  };
  const strip = (cfg) => { const c = structuredClone(cfg); delete c.layout; delete c.view; return c; };
  const res = [];
  for (const card of cards) {
    const cfg = card.config ?? card._config;
    if (!cfg) continue;
    const tag = card.localName;
    if (onlyTypes && !onlyTypes.includes(tag.replace(/^vi-|-card$/g, ""))) continue;
    const lay = normal ? "normal" : (cfg.layout ?? cfg.view);
    if (!lay) continue;
    const key = `${tag}|${lay}`;
    if (seen.includes(key)) continue;
    seen.push(key);
    const Card = customElements.get(tag);
    const hass = card.hass;
    if (!Card?.getConfigElement || !hass) continue;
    const base = normal ? strip(cfg) : structuredClone(cfg);
    const b1 = await render(tag, base, hass);
    const b2 = await render(tag, base, hass);
    // Karta se mění sama (čas, animace): porovnává se bez číslic; když ani tak nesedí, výsledek chybí.
    const dg = (x) => x.replace(/[0-9]+/g, "#");
    const noisy = b1 !== b2 ? (dg(b1) === dg(b2) ? "digits" : true) : false;
    const nb = await render(tag, strip(base), hass);
    const nb2 = await render(tag, strip(base), hass);
    const nNoisy = nb !== nb2 ? (dg(nb) === dg(nb2) ? "digits" : true) : false;
    // PROBE_LANG=en: editor v jiném jazyce (kontrola, že tabulka skrývá podle klíčů, ne podle češtiny).
    const lang = check && check !== true ? check : undefined;
    let ed = await openEditor(Card, base, lang ? { ...hass, language: lang, locale: { ...(hass.locale ?? {}), language: lang } } : hass);
    if (check) {
      if (lang) { await wait(400); ed.requestUpdate(); await ed.updateComplete; }
      await wait(60);
      const all = [];
      for (const e of walk(ed)) {
        if (e.closest?.("[hidden]") || sectionOf(e) === "appearance") continue;
        if (e.matches("button[role=switch], div.seg[role=radiogroup], input[type=text], textarea, input[type=number], select"))
          all.push({ path: pathOf(e), sec: sectionOf(e), hidden: !!e.closest("[data-lh]"), vis: e.checkVisibility() });
      }
      const secs = [...ed.shadowRoot.querySelectorAll(".sec-body")].map((b) => b.id.replace(/^sec-/, ""));
      ed.remove();
      res.push({ key, secs, fields: all });
      continue;
    }
    const n = Math.min(controls(ed).length, cap);
    ed.remove();
    const rows = [];
    for (let k = 0; k < n; k++) {
      ed = await openEditor(Card, base, hass);
      const list = controls(ed);
      const c = list[k];
      if (!c) { ed.remove(); continue; }
      const path = `${pathOf(c.e)} [${c.kind}]`;
      let got;
      const on = (ev) => { got = ev.detail?.config; };
      ed.addEventListener("config-changed", on);
      const ok = act(c);
      await wait(20);
      ed.removeEventListener("config-changed", on);
      ed.remove();
      if (!ok || !got) { rows.push({ path, sec: sectionOf(c.e), cfg: false }); continue; }
      const sameLayout = normal ? !(got.layout ?? got.view) : (got.layout ?? got.view) === lay;
      const diff = (a, b, nz) => (nz === "digits" ? dg(a) !== dg(b) : a !== b);
      const L = noisy === true ? null : diff(await render(tag, got, hass), b1, noisy);
      const N = normal ? null : !sameLayout || nNoisy === true ? null : diff(await render(tag, strip(got), hass), nb, nNoisy);
      rows.push({ path, sec: sectionOf(c.e), L, N, layoutChange: !sameLayout || undefined });
    }
    res.push({ key, noisy, nNoisy, rows });
  }
  box.remove();
  return res;
}

const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
p.on("pageerror", () => {});
const seen = [];
const all = [];
for (const pg of pages) {
  try {
    await p.goto(`http://localhost:5173/demo/${pg}.html`, { waitUntil: "load" });
    await p.waitForTimeout(2000);
    const r = await p.evaluate(probePage, { seen, onlyTypes: onlyTypes ?? null, skipSec, cap, check, normal });
    for (const x of r) { seen.push(x.key); all.push({ page: pg, ...x }); }
    console.log(`${pg}: ${r.map((x) => `${x.key}(${(x.rows ?? x.fields).length})`).join(", ") || "–"}`);
    writeFileSync(out, JSON.stringify(all, null, 1));
  } catch (e) {
    console.log(`${pg}: CHYBA ${e.message.split("\n")[0]}`);
  }
}
await b.close();
console.log(`Hotovo: ${all.length} podob, ${out}`);
