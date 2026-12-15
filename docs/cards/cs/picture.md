# Obrázková karta (`custom:vi-picture-card`)

*[English](../picture.md) · [Všechny karty](../../../README.cs.md#karty)*

Obrázek místnosti, domu nebo zahrady s **hodnotami, tlačítky a štítky na místech** (v editoru se přetahují: podržet a táhnout) a s **vrstvami podle stavu** (rozsvícená lampa se silou podle jasu, den a noc). Obrázek z cesty, z Médií HA, z entity, nebo vestavěný ukázkový pokoj. Tlačítka pod obrázkem, stavové štítky, ťuknutí a podržení na obrázek. Zjednodušená a minimalistická podoba otevřou ťuknutím celý obrázek v okně.

![Obrázková karta](../../snimky/obrazek-380.png)

Dále: **víc obrázků** (patra, místnosti) s přepínačem, **klikací plochy místností**, **záře v barvě světla** bez druhé fotky, prvek **jen jako ikona**, prvek **vidět jen při stavu nebo hodnotě**, společná velikost prvků, **přichytávání a posun šipkami** v úpravách a tlačítko **Celá obrazovka**. Jen ikona, podmínky, přichytávání a výběr a nahrání obrázku platí i pro schémata s vlastním obrázkem (Energie, Bazén).

```yaml
page_name: Přízemí                 # název prvního obrázku
pages:                             # další obrázky
  - { name: Patro, image: /local/vi/patro.jpg, marks: [] }
layers:
  - { type: glow, entity: light.lampa, x: 80, y: 45, size: 45 }
marks:
  - { id: m1, entity: binary_sensor.okno, show: icon, x: 20, y: 30, visible: { by: state } }
marks_size: 100                    # velikost všech prvků v %
flows:                             # plochy místností
  - { id: a1, area: true, name: Kuchyň, entity: light.kuchyn, points: [[5, 40], [45, 40], [45, 95], [5, 95]] }
elements: { fullscreen: true }
```

Příklad: `docs/priklady/vi-picture-card.yaml`.

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
