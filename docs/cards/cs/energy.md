# Karta Energie (`custom:vi-energy-card`)

*[English](../energy.md) · [Všechny karty](../../../README.cs.md#karty)*

Tok energie v domě: fotovoltaika (i po stringech), střídač, síť, baterie, dům a spotřebiče (auto, bazén, tepelné čerpadlo…). Stojí na kartě Topení: stejné dlaždice, podoby, štítky stavu, tlačítka a editor. Energie teče jen tam, kde je výkon; směr podle znaménka (síť odběr / přetok, baterie nabíjí / vybíjí, `invert: true` obrací). Toky mají barvy po skupinách (panely, síť, baterie, odběr – `energy_colors`). Dvě schémata: **Zjednodušené** (dlaždice se rozloží a propojí samy, trasy jde upravit) a **Vlastní** (obrázek domu, toky a značky se nakreslí prstem; bez vlastního obrázku karta použije vestavěnou fotku domu s rozmístěnými toky). V editoru ✎ **Upravit schéma** otevře úpravu přes celou obrazovku: posun dlaždic, ⚙ nastavení toku a dlaždice, Spojit s uzlem, spojovací body na odbočkách (táhnout, podržet = Rozpojit), přiblížení dvěma prsty nebo kolečkem, ↶ ↷. Pod schématem volitelně graf výkonu (`energy_graph`). Další podoby: Řádky, Zjednodušená (souhrn nebo dlaždice) a Minimalistická (pilulka nebo kruh). Přepínač **Teď / Dnes** v záhlaví ukáže místo výkonu energii od půlnoci (kWh: z entity `energy:` u části, jinak dopočet z historie výkonu; `energy_today: { toggle: false, default: today }`). Štítek **Soběstačnost** (`status: [{ kind: autarky }]`) spočítá karta sama, bez šablony. Baterie má ikonu s pěti dílky po 20 % (dole červený, nahoře zelený) a hodnotu barevně podle nabití (`temp_color`).

![Karta Energie](../../snimky/energie-640.png)

Celá ukázka je v [docs/priklady/vi-energy-card.yaml](../../priklady/vi-energy-card.yaml). Zkráceně:

```yaml
type: custom:vi-energy-card
parts:
  - { id: pv, type: pv, value: { entity: sensor.fve_vykon } }
  - { id: grid, type: grid, value: { entity: sensor.sit_vykon }, power: { entity: sensor.sit_vykon, invert: true } }
  - { id: bat, type: battery, value: { entity: sensor.baterie_soc }, power: { entity: sensor.baterie_vykon } }
  - { id: home, type: home, value: { entity: sensor.dum_vykon } }
  - { id: ev, type: load, name: Auto, icon: "vi:ev-charger", value: { entity: sensor.wallbox_vykon } }
energy_graph: { show: true, period: today }
view: schema        # schema / list / compact / minimal
```

Bez nastavení karta sama najde obvyklé entity výkonu (FVE, síť, baterie, dům).

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
