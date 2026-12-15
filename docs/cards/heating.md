<a id="english"></a>

# Heating card

**Card type:** `custom:vi-heating-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A diagram of a heating system built from any parts: sources (heat pump, boiler, fireplace), an electric boiler with stages, valves, a domestic hot water (DHW) tank, a buffer tank, the house and a DHW circulation loop. Each part is a tile with a Vi icon (or your own image), a large value, up to two lines, a switch (with confirmation) and - / + (also custom actions, e.g. `mqtt.publish`; comfort / eco by state). The pipes route themselves between nodes, only horizontally and vertically, and shared sections merge. Water flows only where it really flows (if only the electric boiler is running, it goes through it). For nodes, the connection can be changed (Auto / Not connected / with a node of another part). At the top are the outdoor temperature and the season, below the diagram buttons (night mode...) and status labels, and state-based animations for the card, the diagram and the parts. Tap and hold on a part: actions, e.g. a window (`action: popup`, `popup: "#heating-curve"`), which works with the Vi Popup and with bubble-card.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

![Heating card](../snimky/topeni-640.png)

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

A temperature graph can be turned on below the diagram (`temp_graph: { show: true, series: [outdoor, tuv], period: today }`, series are part ids (the default DHW tank is `tuv`); by default all tiles with a value and the outdoor temperature). Windows: on a part or button, `hold_window: comfort` opens a window from `windows` (the Settings window card in a Vi popup), `hold_window: curve` opens the heating curve from `curve`. In the editor preview, a part, a node and a pipe can be dragged after holding for 0.4 s (layout lock, Undo, Straighten pipes); a short tap on a part opens its settings.

---

<a id="cesky"></a>

# Karta Topení

**Typ karty:** `custom:vi-heating-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Schéma topné soustavy z libovolných částí: zdroje (tepelné čerpadlo, kotel, krb), elektrokotel se stupni, ventily, zásobník TUV, akumulace, dům a cirkulace TUV. Každá část je dlaždice s ikonou Vi (nebo vlastním obrázkem), velkou hodnotou, až dvěma řádky, přepínačem (s potvrzením) a − / + (i vlastní akce, např. `mqtt.publish`; komfort / úspora podle stavu). Potrubí se trasuje samo mezi uzly, jen vodorovně a svisle, společné úseky se slévají. Voda teče jen tam, kudy opravdu proudí (běží-li jen elektrokotel, jde přes něj). U uzlů jde propojení změnit (Auto / Nepropojeno / s uzlem jiné části). Nahoře venkovní teplota a období, pod schématem tlačítka (noční režim…) a štítky stavu, animace podle stavu na kartu, schéma i části. Ťuknutí a podržení na části: akce, např. okno (`action: popup`, `popup: "#ekviterma"`), funguje s Popupem Vi i bubble-card.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

![Karta Topení](../snimky/topeni-640.png)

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
