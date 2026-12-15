<a id="english"></a>

# Car card

**Card type:** `custom:vi-car-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

An electric car, a hybrid or a combustion car. Just pick one car entity (ideally the lock or the location) and the card finds the rest on the same device; each one can be overridden in the editor.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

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

---

<a id="cesky"></a>

# Karta Auto

**Typ karty:** `custom:vi-car-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Elektromobil, hybrid i spalovací auto. Stačí vybrat jednu entitu auta (nejlépe zámek nebo polohu), ostatní karta najde u stejného zařízení; každou jde v editoru přepsat.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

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
