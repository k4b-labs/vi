# Karta Rekuperace (`custom:vi-ventilation-card`)

*[English](../ventilation.md) · [Všechny karty](../../../README.cs.md#karty)*

Větrací jednotka s rekuperací jako entita ventilátoru (`fan`): stupeň větrání posuvníkem v %, předvolby jednotky (Auto, Boost, Noc…), čtyři teploty (venku, přívod, odtah, výfuk) s účinností ve stavu („Větrá 60 % · účinnost 92 %“), CO₂ a vlhkost. Štítky: filtr k výměně (podle čidla v % nebo ve zbývajících dnech, `filter_days`), bypass otevřený, porucha. Entity téhož zařízení karta najde sama (`auto_find`), v editoru jdou přepsat; vlastní Boost (`boost_entity`: přepínač, tlačítko, skript) přibude mezi předvolby. Účinnost se spočítá z teplot, nebo ji dá čidlo (`efficiency_entity`). Podoby: normální, zjednodušená (`layout: compact`) a minimalistická (`layout: minimal`).

**Boost na čas** (`boost_minutes`, výchozí 30, `boost_durations`): ťuknutí spustí Boost, další ho zastaví, podržení nabídne délky; tlačítko odpočítává. Po uplynutí vrátí předchozí stupeň integrace Vi (běží v HA, přežije restart). Hlásí-li zbývající čas jednotka, stačí `boost_remaining_entity`. **Stupnice CO₂ a vlhkosti** se zónami (`scales: none | co2 | humidity | both`, meze `co2_range`, `humidity_range`). **Graf teplot** (`graph: schema | details`, `graph_period: 24h | 7d`). **Filtr podle data** (`filter_months` od stisku Vynulovat nebo zápisu „filtr“ v servisní knize), termíny `services` a **servisní kniha** (`service_book: true`).

```yaml
type: custom:vi-ventilation-card
entity: fan.rekuperace
```

Další ukázky: [docs/priklady/vi-ventilation-card.yaml](../../priklady/vi-ventilation-card.yaml). Snímky: `docs/snimky/rekuperace-*.png`.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
