<a id="english"></a>

# Lock, gate and garage card

**Card type:** `custom:vi-lock-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

Door locks (`lock` entities), garage doors and gates (`cover`). For a lock, a row of Lock / Unlock / Open (Open only for locks with a latch, and it works even from the locked state), the state Locked / Unlocked / Locking / **Jammed** (a red label), code entry for locks that need one (the code is not stored anywhere), a door sensor and a list of other locks (the main buttons then lock or unlock all of them). A new card has an animation preset: a jammed lock flashes red twice. Garage doors and gates behave like the Blinds card (a gate with a position has a Pedestrian preset, a garage has Venting). A new card has an unlock confirmation pre-filled (for garage doors, both opening and closing).

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

![Lock, gate and garage card](../snimky/zamek-380.png)

```yaml
type: custom:vi-lock-card
entity: lock.front_door
door_entity: binary_sensor.front_door_contact   # on = open: state "door open", a label when locked + open
confirm: { turn_on: true }               # turn_on = unlock and open, turn_off = lock
locks: [lock.back_door, { entity: lock.gate, name: Gate }]   # list of locks; without entity: a "Locks" card
values: [{ entity: sensor.front_door_battery }]
buttons_show: icon                       # both / icon / text
elements: { open_button: false }
lock_rules: { unlock: [{ value: unlocked, animation: pulse }] }  # button animations by state
layout: compact                          # compact = a row with buttons, minimal = a tile with one button
```

Examples: `docs/priklady/vi-lock-card.yaml`.

---

<a id="cesky"></a>

# Karta Zámek, brána a garáž

**Typ karty:** `custom:vi-lock-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Zámky dveří (entity `lock`), garážová vrata a brány (`cover`). U zámku řada Zamknout / Odemknout / Otevřít (Otevřít jen u zámků se západkou a jde i ze zamčeného stavu), stav Zamčeno / Odemčeno / Zamyká se / **Zaseknuto** (červený štítek), zadání kódu u zámků, které ho chtějí (kód se nikam neukládá), čidlo dveří a seznam dalších zámků (hlavní tlačítka pak zamknou nebo odemknou všechny). Nová karta má předvolenou animaci: zaseknutý zámek dvakrát červeně blikne. Vrata a brány se chovají jako karta Rolety (brána s polohou má předvolbu Pro pěší, garáž Větrání). Nová karta má předvyplněné potvrzení odemknutí (u vrat otevření i zavření).

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

![Karta Zámek, brána a garáž](../snimky/zamek-380.png)

```yaml
type: custom:vi-lock-card
entity: lock.vchod
door_entity: binary_sensor.vchod_dvere   # zapnuto = otevřeno: stav „dveře otevřené“, štítek při zamčeno + otevřeno
confirm: { turn_on: true }               # turn_on = odemknout a otevřít, turn_off = zamknout
locks: [lock.zadni, { entity: lock.branka, name: Branka }]   # seznam zámků; bez entity: karta „Zámky“
values: [{ entity: sensor.vchod_baterie }]
buttons_show: icon                       # both / icon / text
elements: { open_button: false }
lock_rules: { unlock: [{ value: unlocked, animation: pulse }] }  # animace tlačítek podle stavu
layout: compact                          # compact = řádek s tlačítky, minimal = dlaždice s jedním tlačítkem
```

Příklady: `docs/priklady/vi-lock-card.yaml`.
