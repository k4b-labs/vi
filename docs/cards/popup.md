<a id="english"></a>

# Popup

**Card type:** `custom:vi-popup-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A pop-up window with cards inside (Vi cards and others). On the dashboard the card itself stays hidden; the window opens with a "Navigate" (or "Open popup") action to its address, e.g. `#kitchen`, from any card, even from another dashboard page. In the editor and in dashboard edit mode you see a full preview with an Open button.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

<img src="../snimky/popup-380.png" width="380" alt="">

## Example

```yaml
type: custom:vi-popup-card
hash: "#kitchen"
name: Kitchen
icon: mdi:silverware-fork-knife
close_on_action: true
auto_close: 60
cards:
  - type: custom:vi-light-card
    entity: light.kitchen
  - type: custom:vi-timer-card
    entity: timer.kitchen
```

Open it from any button with the action `navigate` and `navigation_path: "#kitchen"`.

## Options

| Option | Description |
| --- | --- |
| `hash` | Popup address, e.g. `#kitchen`. |
| `name`, `icon` | Title and icon in the window header; `show_name: false` hides the title. |
| `cards` | Cards inside the window (any Lovelace cards). |
| `width` | Window width in px or CSS on tablets and computers (otherwise the token `size-popup-width`); on phones the window slides up at full width. |
| `close_outside` | Close by tapping outside the window (default `true`). |
| `close_on_action` | Close after tapping a card, e.g. after picking a scene. |
| `auto_close` | Close automatically after this many seconds (0 or empty = never). |
| `trigger_entity`, `trigger_state`, `trigger_close` | Open by state: the popup opens when the entity changes to the given state (e.g. doorbell, motion at the door), `trigger_close` closes it when the state ends. |
| `open_action`, `close_action` | An action performed on open and on close. |
| `style`, `css`, `fonts` | Look of the window (tokens), own CSS and the font of the title; see the Mode card doc. |

Common options (`style`, `css` …) are described in the Mode card doc ([`mode.md`](mode.md)).

## Tips

- Use one popup per room and open it from the Room card with `tap_action: navigate` to `#room`.
- A popup triggered by a doorbell or motion sensor works on all open devices.
- Keep the address unique per dashboard; it must start with `#`.

---

<a id="cesky"></a>

# Karta Popup

**Typ karty:** `custom:vi-popup-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Vyskakovací okno s kartami (Vi i jinými). Na nástěnce je karta sama skrytá; okno se otevře akcí „Přejít na“ (nebo „Otevřít popup“) s jeho adresou, např. `#kuchyn`, z jakékoli karty, i z jiné stránky nástěnky. V editoru a v režimu úprav nástěnky je vidět celý náhled s tlačítkem Otevřít.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

<img src="../snimky/popup-380.png" width="380" alt="">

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

Společné volby (`style`, `css` …) jsou popsané u karty Režim ([`mode.md`](mode.md#cesky)).

## Tipy

- Pro každou místnost jeden popup; otevři ho z karty Místnost akcí `tap_action: navigate` na `#mistnost`.
- Popup spuštěný zvonkem nebo čidlem pohybu se otevře na všech otevřených zařízeních.
- Adresa musí být na nástěnce jedinečná a začínat `#`.
