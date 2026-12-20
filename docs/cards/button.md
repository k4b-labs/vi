<a id="english"></a>

# Button card

**Card type:** `custom:vi-button-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A small card with just an icon, a state, or both. It takes a quarter of the width, so four of them fit in a row on a phone.

<p align="center"><img src="../snimky/navod-button-en.png" width="560" alt="Button card"></p>

## What it can do

- **Tap toggles, hold opens the details;** both can be any action, including opening a popup.
- Shows the **icon, name and state** in any combination.
- **Runs scenes and scripts** with a ✓ feedback (`run_feedback: true`).
- Controls an alarm panel, with a confirmation and state-based animations.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Entity.
- **Content:** When the state changed.
- **Behaviour:** Confirm between times, Tap and hold.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

```yaml
type: custom:vi-button-card
entity: light.living_room
texts: { icon: true, name: true, state: false }   # what to show (the older show / show_name are still read)
style:
  radius-button-from: icon   # card outline follows the icon (icon), the default (card), or custom (custom)
  space-button-gap: 8px      # gap between the outline and the icon
```

## Questions and answers

**How do I open another page with the button?**<br>
Behaviour → Tap and hold → Navigate and enter the address, e.g. `/dashboard-home/kitchen`, or `#kitchen` for a Vi popup.

**The outline is too large around the icon.**<br>
Set `radius-button-from: icon` and the gap `space-button-gap` as in the example.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Tlačítko

**Typ karty:** `custom:vi-button-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Malá karta jen s ikonou, stavem nebo obojím. Zabere čtvrtinu šířky, takže se na telefonu vejdou čtyři vedle sebe.

<p align="center"><img src="../snimky/navod-button-cs.png" width="560" alt="Karta Tlačítko"></p>

## Co umí

- **Ťuknutí přepne, podržení otevře podrobnosti;** obojí může být jakákoli akce, i otevření popupu.
- Ukáže **ikonu, název a stav** v libovolné kombinaci.
- **Spouští scény a skripty** s odezvou ✓ (`run_feedback: true`).
- Ovládá zabezpečení, umí potvrzení a animace podle stavu.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Entita.
- **Obsah:** Kdy se změnil stav.
- **Chování:** Potvrzení v čase od–do, Ťuknutí a podržení.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

```yaml
type: custom:vi-button-card
entity: light.obyvak
texts: { icon: true, name: true, state: false }   # co ukázat (starší show / show_name se čtou dál)
style:
  radius-button-from: icon   # obrys karty podle ikony (icon), výchozí (card), vlastní (custom)
  space-button-gap: 8px      # odstup obrysu od ikony
```

## Časté otázky

**Jak tlačítkem otevřít jinou stránku?**<br>
Chování → Ťuknutí a podržení → Navigovat a adresa, třeba `/dashboard-home/kitchen`, nebo `#kitchen` pro popup Vi.

**Obrys kolem ikony je moc velký.**<br>
Nastav `radius-button-from: icon` a mezeru `space-button-gap` jako v příkladu.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
