# Karta Robot (`custom:vi-robot-card`)

*[English](../robot.md) · [Všechny karty](../../../README.cs.md#karty)*

Robotický vysavač (`vacuum`) nebo sekačka (`lawn_mower`). Řada **Uklidit / Pauza / Domů** (jen co robot umí; Stop, Najít a Bodově volitelně), vybrané tlačítko = co robot dělá, během návratu do doku pulzuje. Ve stavu baterie a kdy naposledy („V doku · nabíjí se · 80 %“). **Místnosti** jako přepínače: vybrané zbělají a tlačítko se změní na „Uklidit (2)“. Robot s HA 2026 uklidí **oblasti HA** (`vacuum.clean_area`), jinak segmenty (`vacuum.send_command` `app_segment_clean` – Roborock, Xiaomi) nebo vlastní služba (Dreame, Valetudo). Baterii, chybu a **spotřební díly** (kartáče, filtr, čidla, mop) najde karta u zařízení robota sama; opotřebené díly ukáže s proužkem a tlačítkem Vynulovat, chyba a slabá baterie jsou štítky. Volitelně sací výkon a mapa (kamera nebo obrázek). Podoba **Velký obrázek** (`layout: picture`): místo ikony s názvem velká ikona robota nebo vlastní fotka (`image`), pod ní stav a ovládání. V editoru tlačítko **Načíst místnosti z robota** (HA 2026 `vacuum/get_segments` a přiřazené oblasti). Problémy hlášené zařízením (binární čidla „problem“: plná nádoba, málo vody) jsou štítky. Návrh 40: bez místností v editoru je karta **načte z robota sama**; při úklidu ve stavu **místnost, plocha a čas** a proužek **Uklizeno** (čidla zařízení); přepínače **Režim úklidu / Voda / Mop** (výběry zařízení); tlačítka **stanice** v doku; **mapa** nalezená u zařízení jako štítek (nebo na kartě, ve Velkém obrázku místo ikony); **uložené úklidy** jedním ťuknutím.

Ze stejného sdíleného dílu (`parts/device-info.ts`) mají **Zámek, Senzor a Zabezpečení** štítek slabé baterie a problémů zařízení (`battery_entity`, `battery_low`, `device_chips: false`), **Termostat, Bazén a Topení** spotřební díly (`consumables`, `consumables_show`, `consumables_low`) a **Zámek, Termostat a Spínač** podobu Velký obrázek (`layout: picture`, `texts: { name: true }`).

![Karta Robot](../../snimky/robot-380.png)

```yaml
type: custom:vi-robot-card
entity: vacuum.roborock
commands: [start, pause, dock]           # i stop, locate, spot
rooms:
  - area: obyvak                         # oblast HA (robot umí vacuum.clean_area)
  - { name: Kuchyň, segment: 17, icon: mdi:silverware-fork-knife }   # segment robota
  - { name: Koupelna, tap_action: { action: perform-action, perform_action: script.uklid_koupelny } }
rooms_service:                           # jiná značka: služba a data, zástupci {segments}, {repeat}, {entity}
  action: dreame_vacuum.vacuum_clean_segment
  data: { segments: "{segments}" }
rooms_repeat: 1
battery_entity: sensor.roborock_baterie  # bez volby = najde u zařízení
error_entity: sensor.roborock_chyba
consumables: [sensor.roborock_filtr, { entity: sensor.roborock_cidla, max: 30, reset: button.roborock_reset_cidla }]
consumables_show: low                    # low (jen opotřebené) / all / hidden
consumables_low: 10                      # opotřebený pod (%)
battery_low: 20
map_entity: image.roborock_mapa          # kamera nebo obrázek; bez volby = najde u zařízení
map_show: chip                           # card (na kartě) / chip (štítkem, okno) / hidden
picture: map                             # ve Velkém obrázku mapa místo ikony
info: { room: sensor.r_mistnost, area: sensor.r_plocha, time: sensor.r_doba, progress: sensor.r_prubeh }  # bez volby = u zařízení
selects: [select.roborock_mop_mode, select.roborock_mop_intensity]   # bez volby = výběry zařízení
station: [button.roborock_vysypat]       # bez volby = tlačítka stanice zařízení (jen v doku)
programs:
  - { name: Po obědě, icon: mdi:silverware-fork-knife, rooms: [Kuchyň], fan_speed: turbo, options: { select.roborock_mop_mode: deep }, repeat: 2 }
elements: { fan_speed: true }            # sací výkon pod tlačítky
confirm: { turn_on: true }               # turn_on = Uklidit, turn_off = Domů a Stop
robot_rules: { dock: [{ value: error, animation: double }] }
layout: picture                          # picture = velký obrázek, compact = řádek s ikonami, minimal = dlaždice (ťuknutí = uklidit / pauza)
```

Příklady: `docs/priklady/vi-robot-card.yaml`.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
