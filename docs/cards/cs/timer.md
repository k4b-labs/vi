# Karta Časovač (`custom:vi-timer-card`)

*[English](../timer.md) · [Všechny karty](../../../README.cs.md#karty)*

Minutka pro pomocníka Home Assistantu `timer`: velký odpočet s proužkem průběhu, Spustit, Pozastavit, Zrušit, předvolby délek, tlačítko „přidat minutu“ a štítek Hotovo po doběhnutí.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Časovač, 280 px](../../snimky/casovac-280.png) | ![Karta Časovač, 380 px](../../snimky/casovac-380.png) | ![Karta Časovač, 640 px](../../snimky/casovac-640.png) |

## Příklad

```yaml
type: custom:vi-timer-card
entity: timer.kuchyn
name: Minutka
durations: [1, 3, 5, 8, 12, 20]
add_minutes: 2
cancel: false
```

Bez dalších voleb jsou předvolby 5, 10, 15 a 30 minut. Další příklady: [`../../priklady/vi-timer-card.yaml`](../../priklady/vi-timer-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Pomocník `timer`. |
| `name`, `icon` | Vlastní název a ikona. |
| `durations` | Předvolby délek v minutách (výchozí 5, 10, 15, 30). |
| `add_minutes` | Kolik minut přidá tlačítko +; 0 ho skryje (výchozí 1). |
| `cancel` | Tlačítko Zrušit u běžícího časovače (výchozí `true`). |
| `done_seconds` | Jak dlouho po doběhnutí svítí štítek Hotovo, v sekundách (výchozí 120, 0 = vůbec). |
| `presets_layout` | Rozložení předvoleb délek (výchozí v řádku). |
| `elements` | Zobrazení částí, např. `progress: false` skryje proužek. |
| `layout` | `compact` (záhlaví a proužek) nebo `minimal` (malá dlaždice). |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md)).

## Tipy

- Časovač založ v Nastavení → Zařízení a služby → Pomocníci; karta nic dalšího nepotřebuje.
- Krátké vlastní `durations` (např. 1, 3, 5) se hodí na kuchyňský tablet.
- Více časovačů vedle sebe v mřížce: `compact`.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
