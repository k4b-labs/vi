<a id="english"></a>

# Car card

**Card type:** `custom:vi-car-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

An electric car, a hybrid or a combustion car. Pick one entity of the car, ideally the lock or the location, and the card finds the rest on the same device.

<p align="center"><img src="../snimky/navod-car-en.png" width="380" alt="Car card"></p>

<p align="center">
  <img src="../snimky/navod-car-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-car-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-car-4-en.jpg" height="300" alt="">
  <img src="../snimky/navod-car-5-en.jpg" height="300" alt="">
</p>

## What it can do

- **Picture of the car** that changes by state: a cable while charging, a top-down view with the open doors.
- **Range,** battery or fuel bar, charging power, time to full and the charge limit.
- **Lock / Unlock** with a confirmation, climate, charging, flash lights, horn.
- **Warnings:** open doors and windows, low tyre pressure, low battery or fuel, service.
- **Tabs and statistics:** consumption, charging, refuelling log, battery health, trips.

## Layouts

- **Normal** – everything above, the default.
- **Overview** (`layout: overview`) – only the picture, range and bars.
- **Statistics** (`layout: stats`) – consumption, charging and trips.
- **Compact** (`layout: compact`) – one row.
- **Minimal** (`layout: minimal`) – a tile.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Car (any of its entities), Battery (%), Range, Fuel (%), Charge limit, Departure time, + Add door or window, + Add tyre, Picture (address), ✎ Draw on picture.
- **Behaviour:** Battery capacity (kWh), Tank volume (l), Price per kWh, Price per litre, Confirm unlocking and locking.
- **Layout:** Overview, Statistics, Car picture, Top view, When open.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

- the default Vi car image (with a cable while charging; it can be replaced with your own from the `www` folder or from an entity), and with doors open a top-down view with blinking parts,
- range, a battery / fuel bar with a limit marker,
- charging: power, time to full, a limit slider (by default only with the cable plugged in),
- Lock / Unlock (confirmation, code), switches for Climate, Charging, Flash lights, Honk,
- open doors and windows, low tire pressure, labels for low battery, fuel and service,
- layouts: normal, **Overview** (only the image, range and bars), **Statistics**, simplified and minimalist.

Everything else is optional: a top-down view, a wide bar, effects and a different image by state, elements and drawing on the image, tiles and custom buttons, a map, a panel and charging modes, a departure schedule, limit and climate presets, tabs and statistics (consumption, refueling, refueling log, charging, battery, trips). The graphs need sensors with HA long-term statistics; the refueling log is stored by the Vi integration (restart HA after updating).

```yaml
type: custom:vi-car-card
entity: lock.my_car
car_image: /local/car.png
confirm:
  turn_on: true
```

More samples: [docs/priklady/vi-car-card.yaml](../priklady/vi-car-card.yaml). Screenshots: `docs/snimky/auto-*.png`.

## Questions and answers

**How do I use a photo of my car?**<br>
Put a PNG with a transparent background into the `www` folder and enter `/local/car.png` as the picture.

**The statistics are empty.**<br>
They need sensors with long-term statistics in Home Assistant and some time to collect data.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Auto

**Typ karty:** `custom:vi-car-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Elektromobil, hybrid nebo auto se spalovacím motorem. Vyber jednu entitu auta, nejlépe zámek nebo polohu, a karta zbytek najde u stejného zařízení.

<p align="center"><img src="../snimky/navod-car-cs.png" width="380" alt="Karta Auto"></p>

<p align="center">
  <img src="../snimky/navod-car-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-car-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-car-4-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-car-5-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Obrázek auta,** který se mění podle stavu: kabel při nabíjení, pohled shora s otevřenými dveřmi.
- **Dojezd,** proužek baterie nebo paliva, výkon nabíjení, čas do plna a limit nabití.
- **Zamknout / Odemknout** s potvrzením, klimatizace, nabíjení, blikačky, klakson.
- **Upozornění:** otevřené dveře a okna, nízký tlak pneumatik, slabá baterie nebo málo paliva, servis.
- **Záložky a statistiky:** spotřeba, nabíjení, deník tankování, zdraví baterie, jízdy.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Přehled** (`layout: overview`) – jen obrázek, dojezd a proužky.
- **Statistiky** (`layout: stats`) – spotřeba, nabíjení a jízdy.
- **Zjednodušená** (`layout: compact`) – jeden řádek.
- **Minimalistická** (`layout: minimal`) – dlaždice.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Auto (kterákoli jeho entita), Baterie (%), Dojezd, Palivo (%), Limit nabíjení, Čas odjezdu, + Přidat dveře nebo okno, + Přidat pneumatiku, Obrázek (adresa), ✎ Kreslit na obrázku.
- **Chování:** Kapacita baterie (kWh), Objem nádrže (l), Cena za kWh, Cena za litr, Potvrzení odemknutí a zamknutí.
- **Rozložení:** Přehled, Statistiky, Obrázek auta, Pohled shora, Když je otevřeno.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

- výchozí obrázek auta od Vi (s kabelem při nabíjení; jde nahradit vlastním ze složky `www` nebo z entity), při otevřených dveřích pohled shora s blikajícími díly,
- dojezd, proužek baterie / paliva se značkou limitu,
- nabíjení: výkon, čas do nabití, posuvník limitu (výchozí jen s kabelem),
- Zamknout / Odemknout (potvrzení, kód), přepínače Klimatizace, Nabíjení, Bliknout, Zatroubit,
- otevřené dveře a okna, podhuštěné pneumatiky, štítky slabé baterie, paliva a servisu,
- podoby normální, **Přehled** (jen obrázek, dojezd a proužky), **Statistiky**, zjednodušená a minimalistická.

Vše další je volitelné: pohled shora, široký proužek, efekty a jiný obrázek podle stavu, prvky a kreslení na obrázku, dlaždice a vlastní tlačítka, mapa, panel a režimy nabíjení, plán odjezdu, předvolby limitu a klimatizace, záložky a statistiky (spotřeba, tankování, kniha tankování, nabíjení, baterie, jízdy). Grafy potřebují čidla s dlouhodobou statistikou HA; knihu tankování ukládá integrace Vi (po aktualizaci restartuj HA).

```yaml
type: custom:vi-car-card
entity: lock.enyaq
car_image: /local/auto.png
confirm:
  turn_on: true
```

Další ukázky: [docs/priklady/vi-car-card.yaml](../priklady/vi-car-card.yaml). Snímky: `docs/snimky/auto-*.png`.

## Časté otázky

**Jak použít fotku svého auta?**<br>
Dej PNG s průhledným pozadím do složky `www` a jako obrázek zadej `/local/car.png`.

**Statistiky jsou prázdné.**<br>
Potřebují čidla s dlouhodobou statistikou v Home Assistantu a chvíli, než se data nasbírají.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
