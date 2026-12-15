// Ukázka editoru Topení (27. 11. 2026): kde přesně je Malý graf historie a Posuvník místo − / +.
// Vlevo editor (Části → TUV), vpravo náhled karty v podobě Řádky. Hledaná pole jsou zvýrazněná.
import "../src/index";

type El = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void; updateComplete?: Promise<unknown> };
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
add("sensor.tc_tuv_teplota", "43.7", { unit_of_measurement: "°C", friendly_name: "TUV teplota" });
add("binary_sensor.tc_tuv_ohrev", "on", { friendly_name: "Ohřev TUV" });
add("number.tc_tuv_pozadovana_teplota", "48", { min: 30, max: 55, step: 1, unit_of_measurement: "°C", friendly_name: "TUV požadovaná teplota" });
add("sensor.tc_dum_teplota", "22", { unit_of_measurement: "°C" });
add("sensor.tc_vykon", "62", { unit_of_measurement: "%" });
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined, locale: { language: new URLSearchParams(location.search).get("lang") ?? "cs" } };
const which = new URLSearchParams(location.search).get("ukaz") ?? "graf";
let config: Record<string, unknown> = {
  type: "custom:vi-heating-card",
  view: "list",
  parts: [
    { id: "hp", type: "source", name: "Čerpadlo", value: { entity: "sensor.tc_vykon" }, run: { entity: "sensor.tc_vykon" } },
    { id: "tuv", type: "dhw", name: "TUV", value: { entity: "sensor.tc_tuv_teplota" }, run: { entity: "binary_sensor.tc_tuv_ohrev" }, step: { entity: "number.tc_tuv_pozadovana_teplota", ...(which === "posuvnik" ? { control: "slider" } : {}) }, ...(which === "graf" ? { row: { graph: true } } : {}) },
    { id: "house", type: "house", name: "Dům", value: { entity: "sensor.tc_dum_teplota" } },
  ],
};
const ed = document.getElementById("editor") as El;
const card = document.getElementById("card") as El;
ed.hass = hass;
card.hass = hass;
ed.setConfig(config);
card.setConfig(config);
ed.addEventListener("config-changed", (e) => {
  config = (e as CustomEvent).detail.config;
  card.setConfig(config);
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function open() {
  await wait(400);
  const root = ed.shadowRoot!;
  const sec = [...root.querySelectorAll<HTMLButtonElement>(".sec-head")].find((b) => /Části/.test(b.textContent ?? ""));
  if (sec && sec.getAttribute("aria-expanded") !== "true") sec.click();
  await wait(200);
  const part = root.querySelector<HTMLDetailsElement>('details.part-item[data-part="tuv"]');
  if (part) part.open = true;
  await wait(200);
  const want = which === "graf" ? /Řádek \(velikosti\)/ : /Ovládání/;
  const sub = [...part!.querySelectorAll<HTMLDetailsElement>("details.subsec")].find((d) => want.test(d.querySelector("summary")?.textContent ?? ""));
  if (sub) sub.open = true;
  await wait(200);
  const label = which === "graf" ? "Malý graf historie" : "Ovládání v Řádcích";
  const hit = [...root.querySelectorAll<HTMLElement>("*")].find((e) => e.children.length === 0 && e.textContent?.trim() === label);
  const box = hit?.closest<HTMLElement>(".field, .switch-row, label, .sw-field") ?? hit?.parentElement;
  const st = document.createElement("style");
  st.textContent = ".vi-hl { outline: 3px solid #3fcf7a !important; outline-offset: 4px; border-radius: 10px; box-shadow: 0 0 0 9999px rgba(0,0,0,0) }";
  root.append(st);
  box?.classList.add("vi-hl");
  sub?.querySelector("summary")?.classList.add("vi-hl");
  box?.scrollIntoView({ block: "center" });
}
void open();
