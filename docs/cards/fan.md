<a id="english"></a>

# Fan

**Card type:** `custom:vi-fan-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Fan, air purifier or humidifier in one card: speed (dial or slider), presets, oscillation and direction, target humidity, and the air quality, humidity, temperature, filter and water tank sensors of the same device. The icon spins faster with higher speed, and chips such as "Refill water" or "Replace filter" appear when needed.

<p align="center"><img src="../snimky/navod-fan-en.png" width="380" alt="Fan"></p>

<p align="center">
  <img src="../snimky/navod-fan-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-fan-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-fan-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Speed** on a slider or a dial, **presets**, oscillation and direction.
- **Air purifier:** PM2.5 with a scale of the healthy zone, filter wear and a reset button.
- **Humidifier:** target humidity, modes and a “Refill water” chip.
- **Sensors of the same device** are found automatically.
- The icon spins faster with higher speed.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – one row with a slider.
- **Minimal** (`layout: minimal`) – a small tile. With *Height → Low* (`minimal: { height: low }`) the name, value and power switch (can be hidden) share one line and the slider sits below next to a smaller icon.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Fan or humidifier, Find the device's entities, Humidity, Temperature, PM2.5, Water, Filter sensor, Filter life (days), Filter replaced button or date.
- **Content → Card elements:** Slider, Humidity and PM2.5 scales, Icon spins with speed.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-fan-card
entity: fan.living_room
```

Presets, oscillation and direction show up when the fan supports them; the sensors of the same device are found automatically. More examples (purifier with hand-picked sensors, humidifier, compact form): [`../priklady/vi-fan-card.yaml`](../priklady/vi-fan-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | A `fan` or `humidifier` entity. |
| `name`, `icon`, `icon_off` | Own title and icons (the off icon is used when the device is off). |
| `auto_find` | Find the sensors of the same device automatically (default `true`). |
| `humidity_entity`, `temperature_entity`, `pm25_entity` | Hand-picked sensors shown as values (humidity and PM2.5 also get a scale of the ideal zone). |
| `filter_entity`, `filter_days`, `filter_reset` | Filter sensor (remaining %, time, or a binary "replace" sensor), filter life in days for time sensors (default 180), and a button entity that resets the filter. |
| `water_entity` | Water tank: binary sensor "empty" or a level in %. |
| `oscillate`, `direction` | Show the Oscillation and Direction items (default on when the fan supports them). |
| `spin_speed` | The icon spins faster with higher speed (default `true`). |
| `scales` | Ideal-zone scales under the values (default `true`). |
| `consumables`, `consumables_show`, `consumables_low` | Consumable parts list: own list, which to show (`low` / `all` / `hidden`) and the wear threshold in % (default 10). |
| `layout` | `compact` (one row with the dial replaced by a slider) or `minimal` (small tile). |
| `minimal.height` | `low` = lower minimal layout: name and value in one line, slider below next to a smaller icon. |

Options shared by all Vi cards (`layout`, `width`, `order`, `style`, `actions`, `css` …) are described in [Common to all cards](common.md).

## Tips

- Pick just the fan entity first; sensors, presets and filter are usually found on their own.
- A humidifier gets a dial for the target humidity and its modes; a "Refill water" chip appears when the tank is empty.
- Use `layout: compact` in a grid, `minimal` for a small tile.

## Questions and answers

**A sensor is missing on the card.**<br>
It belongs to another device in Home Assistant. Pick it by hand in Entities.

**The oscillation item is not there.**<br>
The fan does not report that it supports oscillation.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Ventilátor

**Typ karty:** `custom:vi-fan-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Ventilátor, čistička vzduchu nebo zvlhčovač v jedné kartě: rychlost (ovladač nebo posuvník), předvolby, kmitání a směr, cílová vlhkost a čidla téhož zařízení (kvalita vzduchu, vlhkost, teplota, filtr, nádržka na vodu). Ikona se točí rychleji s vyššími otáčkami; podle potřeby naskočí štítek „Doplnit vodu“ nebo „Vyměnit filtr“.

<p align="center"><img src="../snimky/navod-fan-cs.png" width="380" alt="Karta Ventilátor"></p>

<p align="center">
  <img src="../snimky/navod-fan-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-fan-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-fan-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Rychlost** na posuvníku nebo ovladači, **předvolby**, kmitání a směr.
- **Čistička:** PM2.5 se stupnicí zdravého pásma, opotřebení filtru a tlačítko vynulování.
- **Zvlhčovač:** cílová vlhkost, režimy a štítek „Doplnit vodu“.
- **Čidla stejného zařízení** se najdou sama.
- Ikona se točí tím rychleji, čím vyšší je rychlost.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – jeden řádek s posuvníkem.
- **Minimalistická** (`layout: minimal`) – malá dlaždice. S volbou *Výška → Nízká* (`minimal: { height: low }`) je název, hodnota a vypínač (jde skrýt) v jednom řádku a pod ním posuvník vedle menší ikony.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Ventilátor nebo zvlhčovač, Najít entity zařízení, Vlhkost, Teplota, PM2.5, Voda, Čidlo filtru, Životnost filtru (dny), Tlačítko nebo datum výměny filtru.
- **Obsah → Prvky karty:** Posuvník, Stupnice vlhkosti a PM2.5, Ikona se točí podle rychlosti.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-fan-card
entity: fan.obyvak
```

Předvolby, kmitání a směr se ukážou, když je ventilátor umí; čidla téhož zařízení se najdou sama. Další příklady (čistička s ručně zvolenými čidly, zvlhčovač, zjednodušená podoba): [`../priklady/vi-fan-card.yaml`](../priklady/vi-fan-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Entita `fan` nebo `humidifier`. |
| `name`, `icon`, `icon_off` | Vlastní název a ikony (ikona při vypnutí). |
| `auto_find` | Najít čidla téhož zařízení (výchozí `true`). |
| `humidity_entity`, `temperature_entity`, `pm25_entity` | Ručně zvolená čidla (vlhkost a PM2.5 mají i stupnici ideální zóny). |
| `filter_entity`, `filter_days`, `filter_reset` | Čidlo filtru (zbývá %, čas nebo binární „vyměnit“), životnost ve dnech u časových čidel (výchozí 180) a tlačítko na vynulování filtru. |
| `water_entity` | Nádržka: binární čidlo „prázdná“ nebo hladina v %. |
| `oscillate`, `direction` | Položky Kmitání a Směr (výchozí zapnuto, když je ventilátor umí). |
| `spin_speed` | Točení ikony podle rychlosti (výchozí `true`). |
| `scales` | Stupnice ideální zóny pod hodnotami (výchozí `true`). |
| `consumables`, `consumables_show`, `consumables_low` | Spotřební díly: vlastní seznam, co ukázat (`low` / `all` / `hidden`) a práh opotřebení v % (výchozí 10). |
| `layout` | `compact` (jeden řádek, posuvník místo ovladače) nebo `minimal` (malá dlaždice). |
| `minimal.height` | `low` = nižší minimalistická podoba: název a hodnota v jednom řádku, pod nimi posuvník vedle menší ikony. |

Volby společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) popisuje návod [Společné všem kartám](common.md#cesky).

## Tipy

- Stačí zadat entitu ventilátoru; čidla, předvolby i filtr se většinou najdou sama.
- Zvlhčovač dostane ovladač cílové vlhkosti a režimy; při prázdné nádržce naskočí štítek Doplnit vodu.
- V mřížce použij `layout: compact`, pro malou dlaždici `minimal`.

## Časté otázky

**Na kartě chybí čidlo.**<br>
V Home Assistantu patří k jinému zařízení. Vyber ho ručně v sekci Entity.

**Chybí položka kmitání.**<br>
Ventilátor nehlásí, že kmitání umí.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
