<a id="english"></a>

# Light card

**Card type:** `custom:vi-light-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A card for a light, a light group or a fixture with two light sources. Brightness is on the round dial, presets next to it, and below them a switch **White | Colour** with a slider for the white temperature or the colour. The card only offers what the light can really do.

<p align="center"><img src="../snimky/navod-light-en.png" width="380" alt="Light card"></p>

<p align="center">
  <img src="../snimky/navod-light-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-light-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-light-4-en.jpg" height="300" alt="">
  <img src="../snimky/navod-light-5-en.jpg" height="300" alt="">
</p>

## What it can do

- **Glows in the real colour.** The arc, the status dot and the glow of the card follow the colour of the light.
- **Presets set several things at once:** brightness, white temperature, colour and effect (type `light`), or just brightness (type `dial`).
- **Fixtures with several parts** (`parts`): a slider for each light, with its own name and, if you like, its own icon. With two lights also Upper / Lower / Both.
- **Groups:** a list of the individual lights, each with its own control, and more lights can be added.
- **Colour** as a slider or a colour wheel (on the card, below it or in a window).
- Smooth transition, minimum brightness, effect picker, hiding the controls of a light that is off, and ↶ Undo.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – one slider instead of the dial, no presets.
- **Minimal** (`layout: minimal`) – a low row: icon, name, value, brightness slider and the power button; tap opens a window with all controls.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Light or light group, Fixture has several parts (+ Add light, names, Icon for each light), Add more lights to the list.
- **Behaviour:** Transition (s), Minimum brightness (%), Hide controls when the light is off, ↶ Undo previous setting.
- **Presets and values:** Show presets, + Add preset, Button width.
- **Dial:** − / + buttons below the dial, Slider, Wheel in a window, Wheel on the card, Wheel below.
- **Content → Card elements:** Vertical slider, Show the effect picker on the card.
- **Layout:** Round slider, Classic slider.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

```yaml
type: custom:vi-light-card
entity: light.living_room
transition: 1.5          # smooth change (s)
min_brightness: 5        # the light does not turn off at zero
hide_when_off: true      # a light that is off shows only the header
presets:
  - type: light          # brightness, white temperature, color and effect at once
    name: Reading
    brightness: 90
    kelvin: 4000
  - type: light
    name: Cinema
    brightness: 15
    color: "#3a5bff"
  - type: dial           # brightness only
    name: Evening
    value: 40
elements:
  recommendation: true   # a "Recommended now" chip based on the time of day (YAML only)
  effects: true          # effect picker (when the light has one)
  members: true          # individual lights of the group
```

A fixture made of several lights:

```yaml
type: custom:vi-light-card
entity: light.worktop
parts:                   # any number; the first one is the main light of the card
  - { entity: light.worktop, name: Worktop }
  - { entity: light.plinth, name: Plinth }
  - { entity: light.cabinets, name: Cabinets }
part_icons: true         # an icon in front of each slider
```

More options: `entity_2` and `entity_names` (the older way to write two parts, e.g. Hue Ensis; Hue Appear and the small Resonate are a single light) and everything from the [Mode card](mode.md) (`layout`, `vertical`, `dial_type`, `order`, `style`, `slider_tokens`, `actions`, `confirm`, `aura`, `switch_rules`, animation rules for presets).

`layout: minimal` (size `minimal_size: s | m | l`) is one low row: icon, name, value, brightness slider and an on/off button (`elements: { power_button: false }` hides it). Tapping the card opens a window with all controls (change it with `actions.card`). With `entity_2` there is one slider per part and the icon shows each part in its own colour and brightness.

## Questions and answers

**Why is there no colour slider?**<br>
The card shows it only for a light that reports a colour mode. A light with white temperature gets only the temperature slider, a dimmable one only brightness.

**The light turns off when I drag to zero.**<br>
Set the minimum brightness (`min_brightness: 5`); the dial then stops at that value.

**How do I make the same evening setting on one tap?**<br>
Add a preset of type `light` with `brightness` and `kelvin` or `color`.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Světlo

**Typ karty:** `custom:vi-light-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Karta pro světlo, skupinu světel nebo svítidlo se dvěma zdroji světla. Jas je na kruhovém ovladači, vedle něj předvolby a pod nimi přepínač **Bílá | Barva** s posuvníkem teploty bílé nebo barvy. Karta nabízí jen to, co světlo opravdu umí.

<p align="center"><img src="../snimky/navod-light-cs.png" width="380" alt="Karta Světlo"></p>

<p align="center">
  <img src="../snimky/navod-light-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-light-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-light-4-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-light-5-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Svítí skutečnou barvou.** Oblouk, tečka stavu i záře karty mají barvu světla.
- **Předvolba nastaví víc věcí najednou:** jas, teplotu bílé, barvu a efekt (typ `light`), nebo jen jas (typ `dial`).
- **Svítidla s více částmi** (`parts`): posuvník pro každé světlo, s vlastním názvem a na přání i vlastní ikonou. U dvou světel i Horní / Dolní / Obě.
- **Skupiny:** seznam jednotlivých světel, každé se svým ovládáním, a jde přidat další světla.
- **Barva** posuvníkem nebo barevným kolem (na kartě, pod ní nebo v okně).
- Plynulý přechod, nejmenší jas, výběr efektu, skrytí ovládání u zhasnutého světla a ↶ Vrátit.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – posuvník místo kruhového ovladače, bez předvoleb.
- **Minimalistická** (`layout: minimal`) – nízký řádek: ikona, název, hodnota, posuvník jasu a tlačítko zapnutí; ťuknutí otevře okno s celým ovládáním.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Světlo nebo skupina světel, Svítidlo má víc částí (+ Přidat světlo, názvy, Ikona ke každému světlu), Přidat další světla do seznamu.
- **Chování:** Přechod (s), Nejnižší jas (%), Skrýt ovládání, když je světlo vypnuté, ↶ Vrátit předchozí nastavení.
- **Předvolby a hodnoty:** Zobrazit předvolby, + Přidat předvolbu, Šířka tlačítek.
- **Ovladač:** Tlačítka − / + pod ovladačem, Posuvník, Kolo v okně, Kolo na kartě, Kolo pod kartou.
- **Obsah → Prvky karty:** Posuvník svisle, Ukázat výběr efektu na kartě.
- **Rozložení:** Kruhový posuvník, Klasický posuvník.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

```yaml
type: custom:vi-light-card
entity: light.obyvak
transition: 1.5          # plynulá změna (s)
min_brightness: 5        # na nule světlo nevypne
hide_when_off: true      # vypnuté světlo jen se záhlavím
presets:
  - type: light          # jas, teplota bílé, barva, efekt najednou
    name: Čtení
    brightness: 90
    kelvin: 4000
  - type: light
    name: Kino
    brightness: 15
    color: "#3a5bff"
  - type: dial           # jen jas
    name: Večer
    value: 40
elements:
  recommendation: true   # čip „Doporučeno teď“ podle denní doby (jen YAML)
  effects: true          # výběr efektu (když ho světlo má)
  members: true          # jednotlivá světla skupiny
```

Svítidlo složené z více světel:

```yaml
type: custom:vi-light-card
entity: light.linka
parts:                   # libovolný počet; první je hlavní světlo karty
  - { entity: light.linka, name: Linka }
  - { entity: light.sokl, name: Sokl }
  - { entity: light.skrinky, name: Skříňky }
part_icons: true         # ikona před každým posuvníkem
```

Další volby: `entity_2` a `entity_names` (druhé světlo svítidla, např. Hue Ensis; Hue Appear a malé Resonate jsou jedno světlo) a vše z karty [Režim](mode.md#cesky) (`layout`, `vertical`, `dial_type`, `order`, `style`, `slider_tokens`, `actions`, `confirm`, `aura`, `switch_rules`, pravidla animace u předvoleb).

`layout: minimal` (velikost `minimal_size: s | m | l`) je jeden nízký řádek: ikona, název, hodnota, posuvník jasu a tlačítko zapnutí (skryje ho `elements: { power_button: false }`). Ťuknutí na kartu otevře okno s celým ovládáním (změníš v `actions.card`). S `entity_2` má každá část svůj posuvník a ikona ukazuje každou část její barvou a jasem.

## Časté otázky

**Proč nevidím posuvník barvy?**<br>
Karta ho ukáže jen u světla, které barvu hlásí. Světlo s teplotou bílé má jen posuvník teploty, stmívatelné jen jas.

**Při tažení na nulu světlo zhasne.**<br>
Nastav nejmenší jas (`min_brightness: 5`); ovladač se zastaví na této hodnotě.

**Jak na jedno ťuknutí nastavit večerní světlo?**<br>
Přidej předvolbu typu `light` s `brightness` a `kelvin` nebo `color`.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
