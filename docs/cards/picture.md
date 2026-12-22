<a id="english"></a>

# Picture card

**Card type:** `custom:vi-picture-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A picture of a room, house or garden with values, buttons and labels placed right on it. You place them by dragging in the editor; a lit lamp or the day and night can change the picture.

<p align="center"><img src="../snimky/navod-picture-en.png" width="380" alt="Picture card"></p>

<p align="center">
  <img src="../snimky/navod-picture-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-picture-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-picture-4-en.jpg" height="300" alt="">
</p>

## Your room comes alive

Take a photo of your living room, upload it straight from the phone (*⬆ Upload a picture from this device*) and place lights, sensors, switches and values on it. Add a second photo taken with the lamp on and the room **lights up together with the light**, as strongly as its brightness – or just use a glow in the colour of the light. Several floors or rooms with a switch, clickable areas, elements visible only in a given state.

## What it can do

- **Values, buttons, labels and Vi icons,** also as an icon only or visible only in a given state.
- **Layers by state:** another photo or a glow in the colour of the light, as strong as its brightness.
- **Several pictures** (floors, rooms) with a switch.
- **Clickable areas** of rooms and a full-screen button.
- The picture can be **uploaded right in the editor;** a sample room is built in.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – a row; tap opens the picture.
- **Minimal** (`layout: minimal`) – a tile; tap opens the picture.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** + Pick a picture, ⬆ Upload a picture from this device, + Add another picture, Dim image (%), + Add layer.
- **Presets and values:** ✎ Edit values and buttons, ＋ Label, ＋ Pill, ＋ Button, ＋ Vi icon, Size of all items (%).
- **Layout:** Full screen button.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example and options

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

Example: [vi-picture-card.yaml](../priklady/vi-picture-card.yaml).

## Questions and answers

**How do I move an item?**<br>
✎ Edit values and buttons, then press and hold the item and drag. Arrows move it precisely.

**How do I make the lamp light up?**<br>
Add a layer of type *Light glow*, or take a second photo with the lamp on and add it as a layer.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Obrázková karta

**Typ karty:** `custom:vi-picture-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Obrázek místnosti, domu nebo zahrady s hodnotami, tlačítky a popisky přímo na něm. V editoru je rozmístíš tažením; rozsvícená lampa nebo den a noc můžou obrázek měnit.

<p align="center"><img src="../snimky/navod-picture-cs.png" width="380" alt="Obrázková karta"></p>

<p align="center">
  <img src="../snimky/navod-picture-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-picture-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-picture-4-cs.jpg" height="300" alt="">
</p>

## Váš pokoj ožije

Vyfoťte obývák, nahrajte fotku rovnou z telefonu (*⬆ Nahrát obrázek z počítače nebo telefonu*) a rozmístěte na ni světla, čidla, vypínače a hodnoty. Přidejte druhou fotku s rozsvícenou lampou a pokoj se **rozsvítí spolu se světlem**, tak silně, jak svítí – nebo stačí záře v barvě světla. Víc pater nebo pokojů s přepínačem, klikací oblasti, prvky viditelné jen v určitém stavu.

## Co umí

- **Hodnoty, tlačítka, popisky a ikony Vi,** i jen jako ikona nebo viditelné jen v daném stavu.
- **Vrstvy podle stavu:** jiná fotka nebo záře v barvě světla, silná podle jasu.
- **Víc obrázků** (patra, místnosti) s přepínačem.
- **Klikací plochy** místností a tlačítko Celá obrazovka.
- Obrázek jde **nahrát přímo v editoru;** ukázková místnost je vestavěná.

## Podoby

- **Normální** – vše uvedené výše, výchozí.
- **Zjednodušená** (`layout: compact`) – řádek; ťuknutí otevře obrázek.
- **Minimalistická** (`layout: minimal`) – dlaždice; ťuknutí otevře obrázek.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** + Vybrat obrázek, ⬆ Nahrát obrázek z počítače nebo telefonu, + Přidat další obrázek, Ztmavení obrázku (%), + Přidat vrstvu.
- **Předvolby a hodnoty:** ✎ Upravit hodnoty a tlačítka, ＋ Štítek, ＋ Pilulka, ＋ Tlačítko, ＋ Ikona Vi, Velikost všech prvků (%).
- **Rozložení:** Tlačítko Celá obrazovka.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad a volby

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

Příklad: [vi-picture-card.yaml](../priklady/vi-picture-card.yaml).

## Časté otázky

**Jak přesunu prvek?**<br>
✎ Upravit hodnoty a tlačítka, pak prvek podrž a táhni. Šipkami ho posuneš přesně.

**Jak udělat, aby se lampa rozsvítila?**<br>
Přidej vrstvu typu *Záře světla*, nebo vyfoť místnost s rozsvícenou lampou a přidej fotku jako vrstvu.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
