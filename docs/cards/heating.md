<a id="english"></a>

# Heating card

**Card type:** `custom:vi-heating-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A live diagram of your heating system built from any parts: heat pump, boilers, fireplace, valves, hot water tank, buffer tank, the house and a circulation loop. Water moves in the pipes only where it really flows.

<p align="center"><img src="../snimky/navod-heating-en.png" width="640" alt="Heating card"></p>

<p align="center">
  <img src="../snimky/navod-heating-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-heating-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-heating-4-en.jpg" height="300" alt="">
  <img src="../snimky/navod-heating-5-en.jpg" height="300" alt="">
</p>

## Your own system, built from parts

Put together exactly the system you have: heat pump, electric or gas boiler, hot water tank, buffer, circulation, the house and more. Add the parts and the pipes **route and join by themselves**; shared sections are drawn once. In the editor preview hold a tile, a node or a pipe for a moment and drag it until the diagram looks like your boiler room. Each pipe lights up and flows when the part it serves is running, and a tile can show your own image instead of the Vi icon.

## What it can do

- **Parts are tiles** with a Vi icon or your own image, a large value, up to two lines, a switch and − / +.
- **Pipes route themselves** and merge shared sections; you can drag tiles, nodes and pipes by hand.
- **Water temperature as a colour,** also relative to the target temperature.
- **COP** from an entity or computed from output and input.
- **Temperature graph** under the diagram and a **replay of the day** with adjustable speed; in full screen on a phone its controls sit beside the diagram, with a vertical timeline.
- **Windows** for settings and the heating curve on hold, night mode buttons, status chips.

## Layouts

- **Normal** – everything above, the default.
- **Rows** – rows instead of the diagram (`view: list`).
- **Compact** – a summary or tiles (`view: compact`).
- **Minimal** – a pill, a ring or a row of values (`view: minimal`).

## In the editor

The pencil on the card → the section → the field:

- **Diagram:** ✎ Edit schema, ↺ Straighten pipes, 🔓 Layout unlocked, Show graph, + Add node. In the full-screen editor, **Snap** aligns tiles and buttons with each other; turn it off to place them freely. A button in the diagram gets a coloured border when on; turn it off in Content → Buttons → Coloured border when on (`ring: false`).

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

The full sample is in [docs/priklady/vi-heating-card.yaml](../priklady/vi-heating-card.yaml). In short:

```yaml
type: custom:vi-heating-card
outdoor_entity: sensor.outdoor_temperature
parts:
  - { id: hp, type: source, run: { entity: sensor.hp_power }, value: { entity: sensor.hp_power }, switch: { entity: switch.hp_run } }
  - { id: dhw, type: dhw, value: { entity: sensor.dhw }, step: { entity: number.dhw_target }, temp_color: { on: true } }
  - { id: buffer, type: buffer, value: { entity: sensor.buffer }, hold_action: { action: popup, popup: "#heating-curve" } }
  - { id: house, type: house, run: { entity: binary_sensor.house_heating }, value: { entity: sensor.house } }
buttons: [{ entity: switch.night_mode, name: Night mode, icon: mdi:weather-night }]
rules: [{ entity: switch.emergency_mode, anim: pulse, color: "#ff3c3c", target: card }]
view: schema        # schema / list (rows) / compact (one row) / minimal (tile)
mobile: fit         # fit (shrink) / scroll (scroll with a finger) / landscape (landscape across the whole screen)
```

A temperature graph can be turned on below the diagram (`temp_graph: { show: true, series: [outdoor, dhw], period: today }`, series are part ids (the default DHW tank is `dhw`); by default all tiles with a value and the outdoor temperature). Windows: on a part or button, `hold_window: comfort` opens a window from `windows` (the Settings window card in a Vi popup), `hold_window: curve` opens the heating curve from `curve`. In the editor preview, a part, a node and a pipe can be dragged after holding for 0.4 s (layout lock, Undo, Straighten pipes); a short tap on a part opens its settings.

A tile can run by several entities too (tile editor → What to show → Runs when): `run: [{ entity: sensor.mode, state: heating }, { entity: binary_sensor.pump }]`, `run_mode: any` or `all`. Extra text rows and the value have their own **text size**.

When a pipe flows: by default by the part it serves. Your own condition: tap the pipe in the diagram editor → When the pipe flows, or `pipe_settings: { "dhw.cout>hp.ret": { run: [{ entity: binary_sensor.dhw_heating }, { entity: sensor.mode, state: dhw }], run_mode: any } }` (`any` or `all`). It applies to the whole route; a section shared with other pipes moves when any of them flows. Dragged tiles and nodes snap to other tiles and nodes.

## Questions and answers

**How do I start?**<br>
Add the card, go to Diagram and add the parts one by one. For each choose the entity with the large value and the one that tells when it runs.

**The water flows where it should not.**<br>
Open Edit schema, tap the pipe and set *When the pipe flows* to your own entity.

**The diagram is too small on a phone.**<br>
Set `mobile: scroll` or `mobile: landscape`, or use the list layout there.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Topení

**Typ karty:** `custom:vi-heating-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Živé schéma tvého topení poskládané z libovolných částí: tepelné čerpadlo, kotle, krb, ventily, zásobník teplé vody, akumulace, dům a cirkulace. Voda se v potrubí hýbe jen tam, kde opravdu teče.

<p align="center"><img src="../snimky/navod-heating-cs.png" width="640" alt="Karta Topení"></p>

<p align="center">
  <img src="../snimky/navod-heating-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-heating-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-heating-4-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-heating-5-cs.jpg" height="300" alt="">
</p>

## Vaše soustava z dílů

Poskládejte přesně tu soustavu, kterou máte: tepelné čerpadlo, elektrokotel nebo plynový kotel, zásobník TUV, akumulaci, cirkulaci, dům a další. Přidejte díly a potrubí se **samo povede a spojí**; společné úseky jsou nakreslené jednou. V náhledu editoru chvíli podržte dlaždici, uzel nebo trubku a posuňte ji, až schéma vypadá jako vaše kotelna. Každá trubka se rozsvítí a teče, když běží díl, kterému slouží, a dlaždice může místo ikony Vi ukázat váš vlastní obrázek.

## Co umí

- **Části jsou dlaždice** s ikonou Vi nebo vlastním obrázkem, velkou hodnotou, až dvěma řádky, vypínačem a − / +.
- **Potrubí se vede samo** a společné úseky spojí; dlaždice, uzly i trubky jde přetáhnout ručně.
- **Teplota vody jako barva,** i podle požadované teploty.
- **COP** z entity nebo spočítané z výkonu a příkonu.
- **Graf teplot** pod schématem a **přehrání dne** s volitelnou rychlostí; na telefonu přes celou obrazovku je ovládání po stranách schématu a časová osa je svislá.
- **Okna** s nastavením a ekvitermní křivkou po podržení, tlačítka jako Noční režim, stavové štítky.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Řádky** – řádky místo schématu (`view: list`).
- **Zjednodušená** – souhrn nebo dlaždice (`view: compact`).
- **Minimalistická** – pilulka, kruh nebo řada hodnot (`view: minimal`).

## V editoru

Tužka na kartě → sekce → pole:

- **Schéma:** ✎ Upravit schéma, ↺ Srovnat potrubí, 🔓 Rozložení odemčené, Zobrazit graf, + Přidat uzel. V úpravě přes celou obrazovku zarovnává **Přichytávat** dlaždice a tlačítka k sobě; vypni ho a umístíš je volně. Zapnuté tlačítko ve schématu má barevný rámeček; vypneš ho v Obsah → Tlačítka → Barevný rámeček zapnutého (`ring: false`).

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

Celá ukázka je v [docs/priklady/vi-heating-card.yaml](../priklady/vi-heating-card.yaml). Zkráceně:

```yaml
type: custom:vi-heating-card
outdoor_entity: sensor.venkovni_teplota
parts:
  - { id: hp, type: source, run: { entity: sensor.tc_vykon }, value: { entity: sensor.tc_vykon }, switch: { entity: switch.tc_provoz } }
  - { id: tuv, type: dhw, value: { entity: sensor.tuv }, step: { entity: number.tuv_cil }, temp_color: { on: true } }
  - { id: an, type: buffer, value: { entity: sensor.an }, hold_action: { action: popup, popup: "#ekviterma" } }
  - { id: house, type: house, run: { entity: binary_sensor.dum_topi }, value: { entity: sensor.dum } }
buttons: [{ entity: switch.nocni_rezim, name: Noční režim, icon: mdi:weather-night }]
rules: [{ entity: switch.nouzovy_provoz, anim: pulse, color: "#ff3c3c", target: card }]
view: schema        # schema / list (řádky) / compact (jeden řádek) / minimal (dlaždice)
mobile: fit         # fit (zmenšit) / scroll (posouvat prstem) / landscape (na šířku přes celou obrazovku)
```

Pod schéma jde zapnout graf teplot (`temp_graph: { show: true, series: [outdoor, tuv], period: today }`, výchozí všechny dlaždice s hodnotou a venkovní teplota). Okna: u části nebo tlačítka `hold_window: komfort` otevře okno z `windows` (karta Okno nastavení v popupu Vi), `hold_window: curve` otevře ekvitermní křivku z `curve`. V náhledu editoru jde část, uzel i potrubí po podržení 0,4 s táhnout (zámek rozložení, Zpět, Srovnat potrubí); krátké ťuknutí na část otevře její nastavení.

I dlaždice může běžet podle více entit (editor dlaždice → Co zobrazit → Běží, když): `run: [{ entity: sensor.rezim, state: topi }, { entity: binary_sensor.cerpadlo }]`, `run_mode: any` nebo `all`. Řádky s textem i hodnota mají vlastní **velikost textu**.

Kdy potrubí teče: samo podle části, které veze teplo. Vlastní podmínka: ťukni na potrubí v editoru schématu → Kdy potrubí teče, nebo `pipe_settings: { "tuv.cout>hp.ret": { run: [{ entity: binary_sensor.ohrev_tuv }, { entity: sensor.rezim, state: tuv }], run_mode: any } }` (`any` kterákoli, `all` všechny). Platí pro celou trasu; úsek společný s jiným potrubím se hýbe, když teče kterékoli z nich. Tažené dlaždice a uzly se přichytávají k ostatním.

## Časté otázky

**Jak začít?**<br>
Vlož kartu, v sekci Schéma přidávej části jednu po druhé. U každé zvol entitu s velkou hodnotou a tu, podle které se pozná, že běží.

**Voda teče, kde nemá.**<br>
Otevři Upravit schéma, ťukni na trubku a nastav, kdy trubka teče, podle vlastní entity.

**Na telefonu je schéma moc malé.**<br>
Nastav `mobile: scroll` nebo `mobile: landscape`, případně tam použij řádky.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
