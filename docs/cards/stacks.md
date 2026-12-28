<a id="english"></a>

# Card stacks

**Card type:** `custom:vi-vertical-stack-card`, `custom:vi-horizontal-stack-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

One glass card with several cards inside: **Vertical** puts them under each other, **Horizontal** side by side. Any cards fit in, Vi or others.

<p align="center"><img src="../snimky/navod-stacks-en.png" width="400" alt="Card stacks"></p>

<p align="center">
  <img src="../snimky/navod-stacks-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-stacks-3-en.jpg" height="300" alt="">
</p>

## What it can do

- **One common glass** instead of several small ones, or each card with its own border (`borders: true`).
- **Horizontal scales wide cards down** so they fit side by side even on a phone.
- The group **glows in the colour of the card that is on** (e.g. a TV), as a single card does; not with `borders: true`.
- Widths of the cards (`width`) become their share of the row.

## In the editor

The pencil on the card → the section → the field:

- **Cards in the group:** the cards inside are written in the code editor (YAML).

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

```yaml
type: custom:vi-horizontal-stack-card
borders: true      # each nested card with its own background and border
# side_padding: false   # joined cards (without borders): no side padding, content as wide as outside the group
scale: true        # Horizontal only, on by default
card_width: 380    # width at which the card is drawn before scaling down
cards:
  - type: custom:vi-light-card
    entity: light.living_room
  - type: custom:vi-light-card
    entity: light.kitchen
```

## Questions and answers

**How do I add cards?**<br>
In the code editor, under `cards:`. Make each card first on the dashboard, copy its YAML and paste it.

**The cards in Horizontal are too small.**<br>
Lower `card_width`, or turn off `scale`.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Skupiny karet

**Typ karty:** `custom:vi-vertical-stack-card`, `custom:vi-horizontal-stack-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Jedna skleněná karta s několika kartami uvnitř: **Vertical** je dá pod sebe, **Horizontal** vedle sebe. Vejdou se jakékoli karty, Vi i jiné.

<p align="center"><img src="../snimky/navod-stacks-cs.png" width="400" alt="Skupiny karet"></p>

<p align="center">
  <img src="../snimky/navod-stacks-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-stacks-3-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Jedno společné sklo** místo několika malých, nebo každá karta s vlastním okrajem (`borders: true`).
- Skupina **svítí barvou karty, která je zapnutá** (třeba TV), jako samostatná karta; ne při `borders: true`.
- **Horizontal široké karty zmenší,** takže se vejdou vedle sebe i na telefonu.
- Šířka karet (`width`) určí jejich podíl v řadě.

## V editoru

Tužka na kartě → sekce → pole:

- **Karty ve skupině:** karty uvnitř se píšou v editoru kódu (YAML).

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

```yaml
type: custom:vi-horizontal-stack-card
borders: true      # každá vnořená karta s vlastním pozadím a rámečkem
# side_padding: false   # spojené karty (bez borders): bez bočního okraje, obsah široký jako mimo skupinu
scale: true        # jen Horizontal, výchozí zapnuto
card_width: 380    # šířka, ve které se karta kreslí před zmenšením
cards:
  - type: custom:vi-light-card
    entity: light.obyvak
  - type: custom:vi-light-card
    entity: light.kuchyn
```

## Časté otázky

**Jak přidám karty?**<br>
V editoru kódu pod `cards:`. Kartu si nejdřív nastav na nástěnce, zkopíruj její YAML a vlož ho.

**Karty v Horizontal jsou moc malé.**<br>
Sniž `card_width`, nebo vypni `scale`.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
