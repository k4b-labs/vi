<a id="english"></a>

# Button card

**Card type:** `custom:vi-button-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A small card with just an icon, a state, or both. It takes a quarter of the width, so four of them fit in a row on a phone.

<p align="center"><img src="../snimky/navod-button-en.png" width="560" alt="Button card"></p>

<p align="center">
  <img src="../snimky/navod-button-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-button-3-en.jpg" height="300" alt="">
</p>

## What it can do

- **Tap toggles, hold opens the details;** both can be any action, including opening a popup.
- Shows the **icon, name and state** in any combination.
- **Runs scenes and scripts** with a ✓ feedback (`run_feedback: true`).
- Controls an alarm panel, with a confirmation and state-based animations.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** Entity.
- **Content:** When the state changed.
- **Behaviour:** Confirm between times, Only selected people can control it, Tap and hold.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

```yaml
type: custom:vi-button-card
entity: light.living_room
texts: { icon: true, name: true, state: false }   # what to show (the older show / show_name are still read)
width: full   # half, two_thirds or full: button across the width, icon left, name and state next to it
style:
  radius-button-from: icon   # card outline follows the icon (icon), the default (card), or custom (custom)
  space-button-gap: 8px      # gap between the outline and the icon
```

## Questions and answers

**How do I open another page with the button?**<br>
Behaviour → Tap and hold → Navigate and enter the address, e.g. `/dashboard-home/kitchen`, or `#kitchen` for a Vi popup.

**Only some people should be able to use the button.**<br>
Behaviour → *Only selected people can control it* and tick the Home Assistant users (YAML `allowed_users:` with user ids). Others see a dimmed button with a lock and “No permission”; tap and hold do nothing. This limits the card, not the entity itself in Home Assistant.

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

<p align="center">
  <img src="../snimky/navod-button-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-button-3-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Ťuknutí přepne, podržení otevře podrobnosti;** obojí může být jakákoli akce, i otevření popupu.
- Ukáže **ikonu, název a stav** v libovolné kombinaci.
- **Spouští scény a skripty** s odezvou ✓ (`run_feedback: true`).
- Ovládá zabezpečení, umí potvrzení a animace podle stavu.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Entita.
- **Obsah:** Kdy se změnil stav.
- **Chování:** Potvrzení v čase od–do, Ovládat smí jen vybraní, Ťuknutí a podržení.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

```yaml
type: custom:vi-button-card
entity: light.obyvak
texts: { icon: true, name: true, state: false }   # co ukázat (starší show / show_name se čtou dál)
width: full   # half, two_thirds nebo full: tlačítko přes celou šířku, ikona vlevo, název a stav vedle ní
style:
  radius-button-from: icon   # obrys karty podle ikony (icon), výchozí (card), vlastní (custom)
  space-button-gap: 8px      # odstup obrysu od ikony
```

## Časté otázky

**Jak tlačítkem otevřít jinou stránku?**<br>
Chování → Ťuknutí a podržení → Navigovat a adresa, třeba `/dashboard-home/kitchen`, nebo `#kitchen` pro popup Vi.

**Tlačítko smí používat jen někdo.**<br>
Chování → *Ovládat smí jen vybraní* a zaškrtni uživatele HA (v YAML `allowed_users:` s id uživatelů). Ostatní uvidí ztlumené tlačítko se zámkem a „Nemáte oprávnění“; ťuknutí ani podržení nic neudělá. Omezuje to kartu, ne samotnou entitu v HA.

**Obrys kolem ikony je moc velký.**<br>
Nastav `radius-button-from: icon` a mezeru `space-button-gap` jako v příkladu.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
