<a id="english"></a>

# Picture card

**Card type:** `custom:vi-picture-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

An image of a room, house or garden with **values, buttons and labels placed on it** (in the editor you drag them: press and hold, then drag) and with **layers by state** (a lit lamp with a strength based on brightness, day and night). The image comes from a path, from HA Media, from an entity, or is the built-in sample room. Buttons below the image, status labels, tap and hold on the image. The simplified and minimalist layouts open the full image in a window on tap.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

![Picture card](../snimky/obrazek-380.png)

Also: **several images** (floors, rooms) with a switch, **clickable room areas**, a **glow in the light's color** without a second photo, an element **as an icon only**, an element **visible only with a given state or value**, a common size for the elements, **snapping and nudging with arrows** while editing, and a **Full screen** button. Icon only, conditions, snapping and choosing and uploading an image also work for diagrams with your own image (Energy, Pool).

```yaml
page_name: Ground floor            # name of the first image
pages:                             # more images
  - { name: Upper floor, image: /local/vi/upper_floor.jpg, marks: [] }
layers:
  - { type: glow, entity: light.lamp, x: 80, y: 45, size: 45 }
marks:
  - { id: m1, entity: binary_sensor.window, show: icon, x: 20, y: 30, visible: { by: state } }
marks_size: 100                    # size of all elements in %
flows:                             # room areas
  - { id: a1, area: true, name: Kitchen, entity: light.kitchen, points: [[5, 40], [45, 40], [45, 95], [5, 95]] }
elements: { fullscreen: true }
```

Example: `docs/priklady/vi-picture-card.yaml`.

---

<a id="cesky"></a>

# Obrázková karta

**Typ karty:** `custom:vi-picture-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Obrázek místnosti, domu nebo zahrady s **hodnotami, tlačítky a štítky na místech** (v editoru se přetahují: podržet a táhnout) a s **vrstvami podle stavu** (rozsvícená lampa se silou podle jasu, den a noc). Obrázek z cesty, z Médií HA, z entity, nebo vestavěný ukázkový pokoj. Tlačítka pod obrázkem, stavové štítky, ťuknutí a podržení na obrázek. Zjednodušená a minimalistická podoba otevřou ťuknutím celý obrázek v okně.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

![Obrázková karta](../snimky/obrazek-380.png)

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
