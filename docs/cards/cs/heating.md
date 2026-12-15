# Karta Topení (`custom:vi-heating-card`)

*[English](../heating.md) · [Všechny karty](../../../README.cs.md#karty)*

Schéma topné soustavy z libovolných částí: zdroje (tepelné čerpadlo, kotel, krb), elektrokotel se stupni, ventily, zásobník TUV, akumulace, dům a cirkulace TUV. Každá část je dlaždice s ikonou Vi (nebo vlastním obrázkem), velkou hodnotou, až dvěma řádky, přepínačem (s potvrzením) a − / + (i vlastní akce, např. `mqtt.publish`; komfort / úspora podle stavu). Potrubí se trasuje samo mezi uzly, jen vodorovně a svisle, společné úseky se slévají. Voda teče jen tam, kudy opravdu proudí (běží-li jen elektrokotel, jde přes něj). U uzlů jde propojení změnit (Auto / Nepropojeno / s uzlem jiné části). Nahoře venkovní teplota a období, pod schématem tlačítka (noční režim…) a štítky stavu, animace podle stavu na kartu, schéma i části. Ťuknutí a podržení na části: akce, např. okno (`action: popup`, `popup: "#ekviterma"`), funguje s Popupem Vi i bubble-card.

![Karta Topení](../../snimky/topeni-640.png)

Celá ukázka je v [docs/priklady/vi-heating-card.yaml](../../priklady/vi-heating-card.yaml). Zkráceně:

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

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
