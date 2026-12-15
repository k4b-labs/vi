# Karta Zámek, brána a garáž (`custom:vi-lock-card`)

*[English](../lock.md) · [Všechny karty](../../../README.cs.md#karty)*

Zámky dveří (entity `lock`), garážová vrata a brány (`cover`). U zámku řada Zamknout / Odemknout / Otevřít (Otevřít jen u zámků se západkou a jde i ze zamčeného stavu), stav Zamčeno / Odemčeno / Zamyká se / **Zaseknuto** (červený štítek), zadání kódu u zámků, které ho chtějí (kód se nikam neukládá), čidlo dveří a seznam dalších zámků (hlavní tlačítka pak zamknou nebo odemknou všechny). Nová karta má předvolenou animaci: zaseknutý zámek dvakrát červeně blikne. Vrata a brány se chovají jako karta Rolety (brána s polohou má předvolbu Pro pěší, garáž Větrání). Nová karta má předvyplněné potvrzení odemknutí (u vrat otevření i zavření).

![Karta Zámek, brána a garáž](../../snimky/zamek-380.png)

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

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
