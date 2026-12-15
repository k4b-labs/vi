# Karta Univerzální (`custom:vi-template-card`)

*[English](../template.md) · [Všechny karty](../../../README.cs.md#karty)*

Vlastní karta ze šablon Home Assistantu: hlavní a vedlejší text, ikona, barva ikony a zvýraznění podle šablony, k tomu hodnoty, předvolby a posuvník jako u každé karty Vi.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Univerzální, 280 px](../../snimky/univerzalni-280.png) | ![Karta Univerzální, 380 px](../../snimky/univerzalni-380.png) | ![Karta Univerzální, 640 px](../../snimky/univerzalni-640.png) |

## Příklad

```yaml
type: custom:vi-template-card
entity: binary_sensor.garazova_vrata
primary: "{{ 'Vrata otevřená' if is_state(entity, 'on') else 'Vrata zavřená' }}"
secondary: "Od {{ relative_time(states[entity].last_changed) }}"
icon: "{{ 'mdi:garage-open' if is_state(entity, 'on') else 'mdi:garage' }}"
icon_color: "{{ 'orange' if is_state(entity, 'on') else '' }}"
active: "{{ is_state(entity, 'on') }}"
```

V šablonách jsou proměnné `entity` (id entity) a `user` (přihlášený uživatel). Další příklady (uvítání bez entity, pračka s hodnotami): [`../../priklady/vi-template-card.yaml`](../../priklady/vi-template-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Volitelná entita; vstupuje do šablon a výchozího zvýraznění. |
| `primary` | Hlavní text (název), šablona. |
| `secondary` | Vedlejší text (stav), šablona. |
| `icon` | Ikona, text nebo šablona (např. `mdi:door-open`). |
| `icon_color` | Barva ikony: `#hex`, `rgb()`, název barvy nebo šablona. |
| `active` | Šablona, podle které karta „svítí“ (`true` / `on` / `1`); bez ní rozhoduje stav entity. |
| `name` | Vlastní název, když není `primary`. |
| `values` | Řádek Další hodnoty (sdílený blok). |
| `elements` | Zobrazení částí, např. `power_button: true` přidá vypínač entity. |
| `layout` | `compact` nebo `minimal` (malá dlaždice). |

Volby rozložení společné všem kartám Vi (`layout`, `width`, `order`, `style`, `actions`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md)).

## Tipy

- Funguje i bez entity: uvítání, hodiny, shrnutí počasí.
- S `tap_action` z ní uděláš tlačítko pro libovolnou službu nebo stránku.
- Šablony drž krátké; chyba v šabloně ukáže prázdný text, kartu nerozbije.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
