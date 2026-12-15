# Karta Zabezpečení (`custom:vi-alarm-card`)

*[English](../alarm.md) · [Všechny karty](../../../README.cs.md#karty)*

Ústředna alarmu (entita `alarm_control_panel`). Řada **Odjistit** + režimy, které ústředna umí (výchozí Doma, Pryč, Noc; Dovolená a Vlastní po zapnutí), vybraný je aktuální stav a během odpočtu pulzuje cílový režim. Když ústředna chce kód, ukáže se **velká klávesnice** (u kódu s písmeny pole pro heslo); kód se nikam neukládá. Čidla oken a dveří: seznam otevřených, štítek „Otevřeno: …“ a před zajištěním otázka „Přesto zajistit?“. Poplach = červený štítek a houkačka, volitelně okno přes celou obrazovku s velkým Odjistit a klávesnicí (zavře se po odjištění). Ve stavu je kdy a kdo naposledy. Klávesnice může být natrvalo na kartě (panel na zdi). Na úzké kartě je malý nápis pod ikonou. Ústředna jde ovládat i v řádku karty Entity a v Tlačítku.

![Karta Zabezpečení](../../snimky/zabezpeceni-380.png)

```yaml
type: custom:vi-alarm-card
entity: alarm_control_panel.dum
modes: [disarm, home, away, night]       # pořadí a výběr; i vacation, custom
sensors: [binary_sensor.okno_kuchyn, { entity: binary_sensor.terasa, name: Terasa }]   # zapnuto = otevřeno
sensors_show: open                       # open (jen otevřená) / all / hidden
warn_open: true                          # zeptat se před zajištěním, když je něco otevřené
confirm: { turn_off: true }              # turn_on = zajistit, turn_off = odjistit
alarm_rules: { disarm: [{ value: triggered, animation: double }] }   # animace tlačítek podle stavu
layout: minimal                          # compact = řádek s ikonami, minimal = dlaždice s jedním tlačítkem
minimal_mode: away                       # co zajistí tlačítko minimalistické podoby
keypad: card                             # klávesnice natrvalo na kartě (výchozí dialog = v okně)
alarm_popup: true                        # poplach otevře okno přes celou obrazovku
texts: { changed: true, changed_by: true }   # kdy a kdo naposledy (výchozí zapnuto)
```

Příklady: `docs/priklady/vi-alarm-card.yaml`.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
