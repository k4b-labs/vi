# Karta Popup (`custom:vi-popup-card`)

*[English](../popup.md) · [Všechny karty](../../../README.cs.md#karty)*

Vyskakovací okno s kartami (Vi i jinými). Na nástěnce je karta sama skrytá; okno se otevře akcí „Přejít na“ (nebo „Otevřít popup“) s jeho adresou, např. `#kuchyn`, z jakékoli karty, i z jiné stránky nástěnky. V editoru a v režimu úprav nástěnky je vidět celý náhled s tlačítkem Otevřít.

<img src="../../snimky/popup-380.png" width="380" alt="">

## Příklad

```yaml
type: custom:vi-popup-card
hash: "#kuchyn"
name: Kuchyně
icon: mdi:silverware-fork-knife
close_on_action: true
auto_close: 60
cards:
  - type: custom:vi-light-card
    entity: light.kuchyn
  - type: custom:vi-timer-card
    entity: timer.kuchyn
```

Otevřeš ho z libovolného tlačítka akcí `navigate` s `navigation_path: "#kuchyn"`.

## Volby

| Volba | Popis |
| --- | --- |
| `hash` | Adresa popupu, např. `#kuchyn`. |
| `name`, `icon` | Název a ikona v záhlaví okna; `show_name: false` název skryje. |
| `cards` | Karty uvnitř okna (libovolné karty Lovelace). |
| `width` | Šířka okna v px nebo CSS na tabletech a počítačích (jinak token `size-popup-width`); na telefonu vyjede okno zespodu přes celou šířku. |
| `close_outside` | Zavřít klepnutím mimo okno (výchozí `true`). |
| `close_on_action` | Zavřít po klepnutí na kartu, např. po výběru scény. |
| `auto_close` | Zavřít samo po tolika sekundách (0 nebo prázdné = nezavírat). |
| `trigger_entity`, `trigger_state`, `trigger_close` | Otevření podle stavu: okno se otevře, když entita přejde do daného stavu (např. zvonek, pohyb u dveří); `trigger_close` ho zavře, když stav skončí. |
| `open_action`, `close_action` | Akce při otevření a při zavření. |
| `style`, `css`, `fonts` | Vzhled okna (tokeny), vlastní CSS a písmo názvu; viz karta Režim. |

Společné volby (`style`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md)).

## Tipy

- Pro každou místnost jeden popup; otevři ho z karty Místnost akcí `tap_action: navigate` na `#mistnost`.
- Popup spuštěný zvonkem nebo čidlem pohybu se otevře na všech otevřených zařízeních.
- Adresa musí být na nástěnce jedinečná a začínat `#`.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
