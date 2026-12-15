# Karta Auto (`custom:vi-car-card`)

*[English](../car.md) · [Všechny karty](../../../README.cs.md#karty)*

Elektromobil, hybrid i spalovací auto. Stačí vybrat jednu entitu auta (nejlépe zámek nebo polohu), ostatní karta najde u stejného zařízení; každou jde v editoru přepsat.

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

Další ukázky: [docs/priklady/vi-car-card.yaml](../../priklady/vi-car-card.yaml). Snímky: `docs/snimky/auto-*.png`.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
