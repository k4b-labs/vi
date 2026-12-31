<a id="english"></a>

# LED strip

**Card type:** `custom:vi-strip-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

A card for addressable LED strips: WLED, ESPHome, or any strip made of several lights. It shows the strip with its colours and movement, lets you pick a segment, and controls effects, palettes, colours, presets and playlists.

<p align="center"><img src="../snimky/navod-strip-en.png" width="380" alt="LED strip"></p>

<p align="center">
  <img src="../snimky/navod-strip-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-strip-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-strip-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **Strip preview** in the colours of the segments, with the length of each segment (WLED) and movement by the kind of effect. It is an illustration drawn by the card, not a live picture from the device.
- **Segments:** tap a part of the strip or its row to choose what the card controls; tap again or choose *Whole strip* to go back. The switch in the row turns only that segment on or off.
- **Effects** in a list with search, **palette, speed and intensity** for the chosen segment or for the whole strip. Speed and intensity are hidden for a plain colour, which does not use them.
- **Colours:** with WLED the three colours of a segment, on other strips a **blend** from the first segment to the last.
- **Strip presets and playlists,** night light, sound reaction and current draw.
- Everything the [Light card](light.md) can do: brightness, white temperature, colour wheel, your own presets, status chips.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – header, preview, brightness and colour.
- **Minimal** (`layout: minimal`) – a low row with one brightness slider; tap opens a window with the whole card.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** LED strip, Find the device's entities, Segments (⠿ order, name, own speed, intensity and palette), Main strip light, Preset, Playlist, Night light, Sound reactive, Current draw, Power.
- **Card elements:** Strip preview (single LEDs or smooth, height, motion), Segment list, Colours and blend, Effect picker, Palette, speed and intensity, Strip presets and playlists.

The other sections (Appearance, Layout, Tap and hold, status chips, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-strip-card
entity: light.tv_strip
```

With WLED any light of the strip is enough; the rest is found automatically. For other strips list the segments yourself:

```yaml
type: custom:vi-strip-card
entity: light.kitchen_left
name: Kitchen
segments:
  - light.kitchen_left
  - { entity: light.kitchen_middle, name: Middle }
  - light.kitchen_right
master_entity: light.kitchen_all   # power and brightness of the whole strip
elements: { fx: false, saved: false }
```

More examples: [`../priklady/vi-strip-card.yaml`](../priklady/vi-strip-card.yaml).

## Good to know

- The WLED integration in Home Assistant can set only the first colour. The second and third colour are sent by the Vi integration straight to the strip, at the address from its device page.
- Some WLED effects ignore the colours or the palette; that depends on the effect.
- WLED clears the selected preset after a colour or effect change, so the card then shows a dash.

---

<a id="cesky"></a>

# LED pásek

**Typ karty:** `custom:vi-strip-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Karta pro adresovatelné LED pásky: WLED, ESPHome nebo jakýkoli pásek z několika světel. Ukazuje pásek s jeho barvami a pohybem, dovolí vybrat segment a ovládá efekty, palety, barvy, předvolby a playlisty.

<p align="center"><img src="../snimky/navod-strip-cs.png" width="380" alt="LED pásek"></p>

<p align="center">
  <img src="../snimky/navod-strip-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-strip-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-strip-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Náhled pásku** v barvách segmentů, s délkou každého segmentu (WLED) a pohybem podle druhu efektu. Je to znázornění, které kreslí karta, ne živý obraz ze zařízení.
- **Segmenty:** ťuknutí na úsek pásku nebo na jeho řádek vybere, co karta ovládá; druhé ťuknutí nebo *Celý pásek* vrátí vše. Vypínač v řádku přepne jen ten segment.
- **Efekty** v seznamu s hledáním, **paleta, rychlost a intenzita** pro vybraný segment nebo celý pásek. U stálé barvy se rychlost a intenzita neukazují, protože je nepoužívá.
- **Barvy:** u WLED tři barvy segmentu, u jiných pásků **přechod** od prvního segmentu k poslednímu.
- **Předvolby a playlisty pásku,** noční světlo, reakce na zvuk a odběr proudu.
- Vše, co umí karta [Světlo](light.md#cesky): jas, teplota bílé, barevné kolo, vlastní předvolby, stavové štítky.

## Podoby

- **Normální** – vše výše, výchozí.
- **Zjednodušená** (`layout: compact`) – záhlaví, náhled, jas a barva.
- **Minimalistická** (`layout: minimal`) – nízký řádek s jedním posuvníkem jasu; ťuknutí otevře okno s celou kartou.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** LED pásek, Najít entity zařízení, Segmenty (pořadí ⠿, název, vlastní rychlost, intenzita a paleta), Hlavní světlo pásku, Předvolba, Playlist, Noční světlo, Reakce na zvuk, Odběr proudu, Příkon.
- **Prvky karty:** Náhled pásku (jednotlivé LED nebo souvislý, výška, pohyb), Seznam segmentů, Barvy a přechod, Výběr efektu, Paleta, rychlost a intenzita, Předvolby a playlisty pásku.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, stavové štítky, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-strip-card
entity: light.tv_strip
```

U WLED stačí kterékoli světlo pásku, ostatní se najde samo. U jiných pásků vypiš segmenty:

```yaml
type: custom:vi-strip-card
entity: light.kitchen_left
name: Kitchen
segments:
  - light.kitchen_left
  - { entity: light.kitchen_middle, name: Middle }
  - light.kitchen_right
master_entity: light.kitchen_all   # power and brightness of the whole strip
elements: { fx: false, saved: false }
```

Další příklady: [`../priklady/vi-strip-card.yaml`](../priklady/vi-strip-card.yaml).

## Dobré vědět

- Integrace WLED v Home Assistantu umí nastavit jen první barvu. Druhá a třetí barva posílá integrace Vi přímo pásku na adresu z jeho stránky zařízení.
- Některé efekty WLED barvy nebo paletu nepoužívají; záleží na efektu.
- Po změně barvy nebo efektu WLED předvolbu odznačí, karta pak ukáže pomlčku.
