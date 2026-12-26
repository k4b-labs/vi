<a id="english"></a>

# Mode card

**Card type:** `custom:vi-mode-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

The most general card: a power switch, a round dial, presets and a slider in one. Use it for anything that has no card of its own – a party mode, a pump, a humidifier – or to put several entities of one thing together.

<p align="center"><img src="../snimky/navod-mode-en.png" width="380" alt="Mode card"></p>

<p align="center">
  <img src="../snimky/navod-mode-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-mode-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-mode-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **The dial and the slider work with** `input_number`, `number`, a light (brightness, white temperature, colour), a fan, a cover, a thermostat, a humidifier and a media player.
- **Presets** set the dial, the slider or any entity, or run an action.
- **Mode groups:** rows of buttons from several entities; the active one follows their states and priority.
- **Second arc** inside the dial for another value, with its own look.
- **More values, a mini graph, status chips** and ↶ Undo.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – sliders instead of the dial, no presets.
- **Minimal** (`layout: minimal`) – a low row with the icon, value and one slider. With *Height → Low* (`minimal: { height: low }`) the name, value and power switch (can be hidden) share one line and the slider sits below next to a smaller icon.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Switch (on / off), Dial (number, brightness, position…), Slider (number, brightness, position…).
- **Presets and values:** Show presets, + Add preset, + Mode group, + Add value.
- **Content → Card elements:** Vertical slider.
- **Layout:** Round slider, Classic slider.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

## Example

```yaml
type: custom:vi-mode-card
entity: input_boolean.party_mode
dial_entity: input_number.party_brightness
slider_entity: input_number.party_speed
subtitle: Garden
```

More examples (a light with brightness and color temperature, the simple layout with vertical sliders, the classic dial, state-based animations) are in [docs/priklady/vi-mode-card.yaml](../priklady/vi-mode-card.yaml).

## Options

| Option | Meaning |
| --- | --- |
| `entity` | The card's power switch (on / off). |
| `dial_entity`, `dial_attribute` | The round dial and what it controls (`brightness`, `color_temp`, `hue`, `percentage`, `position`, `tilt`, `temperature`, `humidity`, `volume`). |
| `slider_entity`, `slider_attribute` | The slider and what it controls. |
| `name`, `subtitle`, `icon`, `image` | The card's name, subtitle, icon or image. |
| `dial_name`, `dial_min_label`, `dial_max_label`, `slider_name` | Labels for the dial and the slider. |
| `presets` | `false` = no presets, or a list: `type` (`slider`, `dial`, `entity`, `state`), `name`, `value`, `entity`, `action`, `icon`, `confirm`, `tap_action`, `hold_action`, `animation_rules`. |
| `presets` → `state_entity` | A button by the state of another entity: on = lit and does its action (*Turn off*); off = `name_off`, `icon_off`, runs `entity_off` with `confirm_off` (*Turn on*). Without `entity_off` the button is inactive while off. |
| `layout` | `normal` or `compact` (the simple layout: sliders, no presets). |
| `minimal.height` | `low` = lower minimal layout: name and value in one line, slider below next to a smaller icon. |
| `dial_type` | `round` (round dial) or `slider` (a classic slider instead of the dial). |
| `vertical` | Vertical sliders: `slider`, `dial_slider` (`true` / `false`). |
| `order` | Order of the parts below the header: `dial`, `presets`, `slider`. |
| `elements` | Show / hide: `power_button`, `more_button`, `dial`, `presets`, `slider`. |
| `actions` | Tap and hold on the parts of the card (`icon`, `name`, `power`, `more`, `dial`, `slider`): `tap_action`, `hold_action` as in HA. |
| `confirm` | Confirmation before turning on / off (texts with `{name}`). |
| `sizes` | Thicknesses: `dial`, `dial_slider`, `slider`. |
| `style` | Custom look of the card (`--vi-*` tokens without the prefix, e.g. `dial-arc: "270"`, `slider-style: ruler`, `switch-style: press`). |
| `slider_tokens` | Look for a single slider only: `slider`, `dial_slider`. |
| `aura` | Glow around the card: `mode`, `when`, `entity`, `state`, `rules`. |
| `switch_rules` | Animation of the power switch based on an entity's state. |

State-based animation rule: `entity` (otherwise the element's entity), `attribute` (`state` or a value such as `brightness`, `color_temp`, ...), `op` (`eq`, `ne`, `gt`, `ge`, `lt`, `le`), `value`, `animation` (`static`, `pulse`, `breathe`, `blink`, `strobe`, `double`, `triple`, `flicker`, `heartbeat`), `speed` (100 ms - 30 s), `color`, `size` (px), `intensity` (0-100 %). The first matching rule applies.

Everything can also be set in the visual editor (the pencil on the card).

On every card, the round dial also supports a **second arc** and **- / +** buttons (the Dial section):

```yaml
second_entity: input_number.speed   # second (inner) arc, only displays the value
second_min: 0
second_max: 100
dial_inner_tokens: { dial-style: dots } # custom style of the second arc (same options as the main one)
elements: { stepper: true }            # - / + buttons below the dial
```

## Questions and answers

**Do I have to fill in all three entities?**<br>
No. Any of them can be missing; the card then leaves out that part.

**The dial controls something else than I want.**<br>
Set what it controls: `dial_attribute` (for example `color_temp` instead of `brightness`). The same goes for `slider_attribute`.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Režim

**Typ karty:** `custom:vi-mode-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Nejobecnější karta: vypínač, kruhový ovladač, předvolby a posuvník v jednom. Hodí se na vše, co nemá vlastní kartu – párty mód, čerpadlo, zvlhčovač – nebo když chceš spojit víc entit jedné věci.

<p align="center"><img src="../snimky/navod-mode-cs.png" width="380" alt="Karta Režim"></p>

<p align="center">
  <img src="../snimky/navod-mode-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-mode-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-mode-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Ovladač i posuvník umí** `input_number`, `number`, světlo (jas, teplota bílé, barva), ventilátor, roletu, termostat, zvlhčovač a přehrávač.
- **Předvolby** nastaví ovladač, posuvník nebo jakoukoli entitu, případně spustí akci.
- **Skupiny režimů:** řady tlačítek z několika entit; aktivní se pozná podle jejich stavů a přednosti.
- **Druhý oblouk** uvnitř ovladače pro další hodnotu, s vlastním vzhledem.
- **Další hodnoty, mini graf, stavové štítky** a ↶ Vrátit.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – posuvníky místo kruhového ovladače, bez předvoleb.
- **Minimalistická** (`layout: minimal`) – nízký řádek s ikonou, hodnotou a jedním posuvníkem. S volbou *Výška → Nízká* (`minimal: { height: low }`) je název, hodnota a vypínač (jde skrýt) v jednom řádku a pod ním posuvník vedle menší ikony.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Vypínač (zapnuto / vypnuto), Kruhový ovladač (číslo, jas, poloha…), Posuvník (číslo, jas, poloha…).
- **Předvolby a hodnoty:** Zobrazit předvolby, + Přidat předvolbu, + Skupina režimů, + Přidat hodnotu.
- **Obsah → Prvky karty:** Posuvník svisle.
- **Rozložení:** Kruhový posuvník, Klasický posuvník.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

## Příklad

```yaml
type: custom:vi-mode-card
entity: input_boolean.party_mod
dial_entity: input_number.party_jas
slider_entity: input_number.party_rychlost
subtitle: Zahrada
```

Další příklady (světlo s jasem a teplotou barvy, jednoduchá podoba se svislými posuvníky, klasický ovladač, animace podle stavu) jsou v [docs/priklady/vi-mode-card.yaml](../priklady/vi-mode-card.yaml).

## Volby

| Volba | Význam |
| --- | --- |
| `entity` | Vypínač karty (zapnuto / vypnuto). |
| `dial_entity`, `dial_attribute` | Kruhový ovladač a co ovládá (`brightness`, `color_temp`, `hue`, `percentage`, `position`, `tilt`, `temperature`, `humidity`, `volume`). |
| `slider_entity`, `slider_attribute` | Posuvník a co ovládá. |
| `name`, `subtitle`, `icon`, `image` | Název, podtitul, ikona nebo obrázek karty. |
| `dial_name`, `dial_min_label`, `dial_max_label`, `slider_name` | Popisky ovladače a posuvníku. |
| `presets` | `false` = bez předvoleb, nebo seznam: `type` (`slider`, `dial`, `entity`, `state`), `name`, `value`, `entity`, `action`, `icon`, `confirm`, `tap_action`, `hold_action`, `animation_rules`. |
| `presets` → `state_entity` | Tlačítko podle stavu jiné entity: zapnutá = svítí a dělá svou akci (*Vypnout*); vypnutá = platí `name_off`, `icon_off` a spustí se `entity_off` s potvrzením `confirm_off` (*Zapnout*). Bez `entity_off` je ve vypnutém stavu neaktivní. |
| `layout` | `normal` nebo `compact` (jednoduchá podoba: posuvníky, bez předvoleb). |
| `minimal.height` | `low` = nižší minimalistická podoba: název a hodnota v jednom řádku, pod nimi posuvník vedle menší ikony. |
| `dial_type` | `round` (kruhový) nebo `slider` (klasický posuvník místo ovladače). |
| `vertical` | Svislé posuvníky: `slider`, `dial_slider` (`true` / `false`). |
| `order` | Pořadí částí pod záhlavím: `dial`, `presets`, `slider`. |
| `elements` | Zobrazit / skrýt: `power_button`, `more_button`, `dial`, `presets`, `slider`. |
| `actions` | Ťuknutí a podržení částí karty (`icon`, `name`, `power`, `more`, `dial`, `slider`): `tap_action`, `hold_action` jako v HA. |
| `confirm` | Potvrzení před zapnutím / vypnutím (texty s `{name}`). |
| `sizes` | Tloušťky: `dial`, `dial_slider`, `slider`. |
| `style` | Vlastní vzhled karty (tokeny `--vi-*` bez předpony, např. `dial-arc: "270"`, `slider-style: ruler`, `switch-style: press`). |
| `slider_tokens` | Vzhled jen pro jeden posuvník: `slider`, `dial_slider`. |
| `aura` | Záře kolem karty: `mode`, `when`, `entity`, `state`, `rules`. |
| `switch_rules` | Animace přepínače zapnutí podle stavu entity. |

Pravidlo animace podle stavu: `entity` (jinak entita prvku), `attribute` (`state` nebo hodnota jako `brightness`, `color_temp`…), `op` (`eq`, `ne`, `gt`, `ge`, `lt`, `le`), `value`, `animation` (`static`, `pulse`, `breathe`, `blink`, `strobe`, `double`, `triple`, `flicker`, `heartbeat`), `speed` (100 ms – 30 s), `color`, `size` (px), `intensity` (0–100 %). Platí první splněné pravidlo.

Všechno jde nastavit i ve vizuálním editoru (tužka u karty). 

Kruhový ovladač umí u všech karet i **druhý oblouk** a tlačítka **− / +** (sekce Ovladač):

```yaml
second_entity: input_number.rychlost   # druhý (vnitřní) oblouk, jen ukazuje hodnotu
second_min: 0
second_max: 100
dial_inner_tokens: { dial-style: dots } # vlastní styl druhého oblouku (stejné volby jako hlavní)
elements: { stepper: true }            # tlačítka − / + pod ovladačem
```

## Časté otázky

**Musím vyplnit všechny tři entity?**<br>
Ne. Kterákoli může chybět a karta danou část vynechá.

**Ovladač řídí něco jiného, než chci.**<br>
Nastav, co ovládá: `dial_attribute` (třeba `color_temp` místo `brightness`). Stejně funguje `slider_attribute`.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
