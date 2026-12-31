<a id="english"></a>

# Common to all cards

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

What every Vi card can do, and where to find it. The guides of the individual cards describe only what is special about them.

**Contents:** [Adding a card](#adding-a-card) · [Editor](#the-visual-editor) · [Tap and hold](#tap-and-hold) · [Confirmation](#confirmation) · [Look](#look) · [Layouts and width](#layouts-and-width) · [More values](#more-values) · [Status chips](#status-chips) · [Animation by state](#animation-by-state) · [Own CSS](#own-css) · [Problems](#when-something-does-not-work)

## Adding a card

1. Open a dashboard and choose **Edit dashboard** (the pencil at the top right).
2. **Add card** → **Vi** → pick a card. Vi fills in a suitable entity.
3. Change what you need in the editor and press **Save**.

The same in YAML: `type: custom:vi-<name>-card`. The exact type is at the top of every guide.

## The visual editor

The pencil on a card opens the editor with a live preview. Every card has the same sections in the same order, and only the ones it uses:

| Section | What is in it |
| --- | --- |
| Entities | what the card controls and shows |
| Content | which texts are shown, your own name and texts, status chips |
| Behaviour | tap and hold, confirmation, undo |
| Presets and values | buttons with presets, more values |
| Appearance | colours, card shape, font, effects, icons, sliders and switches |
| Layout | width, layout, order and visibility of the parts |
| Advanced | own CSS, reset of the card |

Some cards have a section of their own, such as Diagram, Graph or Rooms.

- **Editor level** at the top – Essential, Basic, Advanced – decides how many options you see. Looking for something from a guide? Switch to Advanced.
- **The ⠿ handle** on the left changes the order of items by dragging.
- **The cross** in a field returns the default value.
- **Main icon** of the card can be turned off in Content → Main icon, in every layout.

## Tap and hold

Behaviour → **Tap and hold**: choose the part of the card (icon, name, power button, dial, slider…) and what a tap and a hold do: turn on or off, show the details, navigate to a page, open a popup, open a web address, or run any Home Assistant action.

```yaml
actions:
  icon:
    tap_action: { action: more-info }
    hold_action: { action: navigate, navigation_path: "#kitchen" }   # opens a Vi popup
```

Tapping the icon or the name usually opens the details of the entity.

## Confirmation

```yaml
confirm: { turn_on: true, turn_off: true }                           # ask before turning on / off
confirm_hours: { from: "22:00", to: "07:00", text: "Quiet hours ({from}-{to})." }   # always ask in this time
```

In the editor: *Behaviour → Confirm the power switch* (editor level Basic or Advanced). It works on every card with a power switch, also when its tap is set to *Toggle*; a confirmation set directly on the tap action wins.

Your own text of the question is in Behaviour; `{name}` inserts the name of the card. **Vi Settings → Behaviour** can require a confirmation for all sensitive actions (unlocking, gates, garages).

## Who can control the card

Behaviour → *Only selected people can control it* and tick the Home Assistant users (YAML `allowed_users:` with user ids). Others see a dimmed card with a lock and “No permission” instead of the state (on cards without a state as the last line; on narrow minimal cards only the lock); tap, hold and sliders do nothing, and an alarm window opened by the card cannot be used to disarm either. Available for Light, Switch, Button, Scenes, Mode, Thermostat, Heating, Pool, Ventilation, Fan, Covers, Lock, Alarm, Media, Robot, Charger and Irrigation; on the Network map it hides only the controls in the details. It limits the card, not the entity itself in Home Assistant.

## Own labels between parts

Content → Card elements → *Order of card parts* → *Add label*: text, font, size and colour; drag it with ⠿ where you need it. The other parts stay where they were. Available for every card with *Order of card parts*. In YAML:

```yaml
captions:
  - { id: "1", text: Quick choice }
order: [dial, label:1]
```

## Look

A card takes its look from **Vi Settings**. Appearance → **Use default look** is on; turn it off to change just this card, as a whole or only a group (colours, card shape, font, effects). Turning it on again removes the card's own look.

**Density** (Vi Settings): Compact, Normal or Airy sets the padding and gaps of all cards; the *Fine-tune density* slider below goes a little further both ways.

In YAML, `style` sets design tokens without the `--vi-` prefix:

```yaml
style:
  color-accent-1: "#35c6ff"
  radius-card: 18px
  font-size-title: 20px
```

**Order of priority:** own look of the card → device profile → my look → default look → built-in value.

**Glow around the card** can shine always, only when the card is on, or by a state:

```yaml
aura: { mode: "on", when: alert, entity: binary_sensor.water_leak }  # when: always / on / alert / state
```

## Layouts and width

Layout → **Card layout** switches between Normal, Compact and Minimal, on some cards also others (`layout: compact`, `layout: minimal`). Each guide says what they look like.

**Card width** is *Auto* by default: the card takes as much as its content needs to be readable. A fixed width in sections: `width: quarter`, `third`, `half`, `two_thirds` or `full`.

```yaml
layout: compact
width: half
order: [presets, dial, slider]        # order of the parts below the header
elements: { presets: false }          # hide a part
texts: { subtitle: false }            # hide a text
```

## System updates

Presets and values → preset (or **+ Preset block**) → **Entity**: choose an update entity (`update.*`). The preset shows the number of waiting packages or the new version. A tap installs it and always asks first; with nothing to install it opens the details.

```yaml
presets:
  - { name: Update, entity: update.server }
```

A server without its own integration can be added in Home Assistant as a template update entity. Call its install script directly, so Home Assistant shows the progress until it ends.

## More values

Presets and values → **More values** adds numbers below the header from any entity or attribute:

```yaml
values:
  - { entity: sensor.living_room_temperature, name: Temperature, decimals: 1 }
  - { attribute: last_changed, name: Turned on }
```

## Status chips

Content → **Status chips**: a small label that appears when something happens – a fault, low tariff, rain, or your own.

```yaml
status:
  - { kind: fault, entity: binary_sensor.boiler_fault }
  - { kind: custom, entity: switch.pump, for_hours: 4, name: "Running {hours} h" }   # after 4 hours
  - { kind: custom, entity: binary_sensor.window, name: Window open, show: active }  # active / always
status_pos: top                       # top / bottom / left / right
```

`state` can also be a comparison: `"< 20"`, `">= 5"`, `"!= ok"` (in the editor *Active when* → is less than… and the value).

Each card offers only the kinds that suit it.

## Animation by state

Appearance → Effects → **Animation by state**: the icon, the power switch, a preset or the glow around the card can blink or pulse by any entity. The first rule that applies is used.

```yaml
icon_rules:
  - { entity: sensor.freezer_temperature, op: gt, value: "-10", animation: blink, color: "#ff5d5d", speed: 800ms }
```

- `op`: `eq`, `ne`, `gt`, `ge`, `lt`, `le`; without `entity` the entity of the card is used; `attribute` compares an attribute.
- `animation`: `static`, `pulse`, `breathe`, `blink`, `strobe`, `double`, `triple`, `flicker`, `heartbeat`.
- `speed` e.g. `800ms` or `1s`, `size` in px, `intensity` in %.

Animations respect the *reduce motion* setting of the phone or computer.

## Own CSS

Advanced → **Custom CSS**, without card-mod. Use the `part` names of the card:

```yaml
css: |
  [part="head"] { padding-bottom: 4px; }
```

## When something does not work

**Vi is not in the card picker, or a card shows “Custom element doesn't exist”.**<br>
Refresh the page (Ctrl + F5; in the phone app Settings → Companion app → Debugging → Reset frontend cache). Check that the integration Vi is added in Settings → Devices & services.

**The card says the entity does not exist.**<br>
The entity was renamed or removed. Open the editor and pick it again.

**A change in Vi Settings is not visible on one card.**<br>
That card has its own look. Turn on *Use default look* in its Appearance section.

**I want to start over.**<br>
Advanced → *Reset card (keep entities only)*.

**Still nothing?**<br>
Open an [issue](https://github.com/k4b-labs/vi/issues) with the version of Vi and Home Assistant, the YAML of the card and a screenshot.

---

<a id="cesky"></a>

# Společné všem kartám

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Co umí každá karta Vi a kde to najdeš. Návody jednotlivých karet popisují jen to, co mají navíc.

**Obsah:** [Přidání karty](#přidání-karty) · [Editor](#vizuální-editor) · [Ťuknutí a podržení](#ťuknutí-a-podržení) · [Potvrzení](#potvrzení) · [Vzhled](#vzhled) · [Podoby a šířka](#podoby-a-šířka) · [Další hodnoty](#další-hodnoty) · [Stavové štítky](#stavové-štítky) · [Animace podle stavu](#animace-podle-stavu) · [Vlastní CSS](#vlastní-css) · [Potíže](#když-něco-nefunguje)

## Přidání karty

1. Otevři nástěnku a zvol **Upravit ovládací panel** (tužka vpravo nahoře).
2. **Přidat kartu** → **Vi** → vyber kartu. Vi doplní vhodnou entitu.
3. V editoru změň, co potřebuješ, a dej **Uložit**.

Totéž v YAML: `type: custom:vi-<název>-card`. Přesný typ je nahoře v každém návodu.

## Vizuální editor

Tužka na kartě otevře editor s živým náhledem. Každá karta má stejné sekce ve stejném pořadí, a jen ty, které využije:

| Sekce | Co v ní je |
| --- | --- |
| Entity | co karta ovládá a ukazuje |
| Obsah | které texty jsou vidět, vlastní název a texty, stavové štítky |
| Chování | ťuknutí a podržení, potvrzení, vrácení změny |
| Předvolby a hodnoty | tlačítka předvoleb, další hodnoty |
| Vzhled | barvy, tvar karty, písmo, efekty, ikony, posuvníky a přepínače |
| Rozložení | šířka, podoba, pořadí a viditelnost částí |
| Pokročilé | vlastní CSS, obnovení karty |

Některé karty mají i vlastní sekci, třeba Schéma, Graf nebo Místnosti.

- **Úroveň editoru** nahoře – Nezbytné, Základní, Pokročilé – určuje, kolik voleb vidíš. Hledáš něco z návodu? Přepni na Pokročilé.
- **Úchyt ⠿** vlevo mění pořadí položek tažením.
- **Křížek** v poli vrátí výchozí hodnotu.
- **Hlavní ikonu** karty vypneš v Obsah → Hlavní ikona, v každé podobě.

## Ťuknutí a podržení

Chování → **Ťuknutí a podržení**: vyber část karty (ikona, název, tlačítko zapnutí, ovladač, posuvník…) a co udělá ťuknutí a podržení: zapnout nebo vypnout, ukázat podrobnosti, přejít na stránku, otevřít popup, otevřít webovou adresu nebo spustit jakoukoli akci Home Assistantu.

```yaml
actions:
  icon:
    tap_action: { action: more-info }
    hold_action: { action: navigate, navigation_path: "#kuchyn" }    # otevře popup Vi
```

Ťuknutí na ikonu nebo název obvykle otevře podrobnosti entity.

## Potvrzení

```yaml
confirm: { turn_on: true, turn_off: true }                           # zeptat se před zapnutím / vypnutím
confirm_hours: { from: "22:00", to: "07:00", text: "Noční klid ({from}-{to})." }   # v tuto dobu se zeptat vždy
```

V editoru: *Chování → Potvrzení přepínače* (úroveň Základní nebo Pokročilé). Platí u každé karty s přepínačem, i když má ťuknutí nastavené na *Přepnout*; potvrzení nastavené přímo u akce má přednost.

Vlastní text dotazu je v sekci Chování; `{name}` vloží název karty. **Nastavení Vi → Chování** může vyžadovat potvrzení u všech citlivých akcí (odemknutí, brána, garáž).

## Kdo smí kartu ovládat

Chování → *Ovládat smí jen vybraní* a zaškrtni uživatele HA (v YAML `allowed_users:` s id uživatelů). Ostatní uvidí ztlumenou kartu se zámkem a „Nemáte oprávnění“ místo stavu (u karty bez stavu na posledním řádku, u úzké minimalistické jen zámek); ťuknutí, podržení ani posuvník nic neudělá a odjistit nejde ani v okně, které karta otevře při poplachu. Volbu mají Světlo, Přepínač, Tlačítko, Scény, Režim, Termostat, Topení, Bazén, Rekuperace, Ventilátor, Rolety, Zámek, Zabezpečení, Média, Robot, Nabíječka a Zavlažování; u Mapy sítě skryje jen ovládání v podrobnostech. Omezuje to kartu, ne samotnou entitu v HA.

## Vlastní popisky mezi částmi

Obsah → Prvky karty → *Pořadí částí* → *Přidat popisek*: text, písmo, velikost a barva; úchytem ⠿ ho přetáhneš, kam potřebuješ. Ostatní části zůstanou, kde byly. Volbu má každá karta s *Pořadím částí*. V YAML:

```yaml
captions:
  - { id: "1", text: Rychlá volba }
order: [dial, label:1]
```

## Vzhled

Karta bere vzhled z **Nastavení Vi**. Vzhled → **Převzít výchozí vzhled** je zapnuté; vypni ho a změníš jen tuto kartu, celou nebo jen skupinu (barvy, tvar karty, písmo, efekty). Zapnutím se vlastní vzhled karty zase smaže.

**Hustota** (Nastavení Vi): Kompaktní, Normální nebo Prostorná určí odsazení a mezery všech karet; posuvník *Doladit hustotu* pod ní jde ještě o kousek dál na obě strany.

V YAML nastavuje `style` tokeny bez předpony `--vi-`:

```yaml
style:
  color-accent-1: "#35c6ff"
  radius-card: 18px
  font-size-title: 20px
```

**Pořadí priorit:** vlastní vzhled karty → profil zařízení → můj vzhled → výchozí vzhled → vestavěná hodnota.

**Záře kolem karty** může svítit stále, jen u zapnuté karty, nebo podle stavu:

```yaml
aura: { mode: "on", when: alert, entity: binary_sensor.unik_vody }   # when: always / on / alert / state
```

## Podoby a šířka

Rozložení → **Podoba karty** přepíná Normální, Zjednodušenou a Minimalistickou, u některých karet i další (`layout: compact`, `layout: minimal`). Jak vypadají, říká každý návod.

**Šířka karty** je výchozí *Auto*: karta zabere tolik, aby byl její obsah čitelný. Pevná šířka v sekcích: `width: quarter`, `third`, `half`, `two_thirds` nebo `full`.

```yaml
layout: compact
width: half
order: [presets, dial, slider]        # pořadí částí pod záhlavím
elements: { presets: false }          # skrýt část
texts: { subtitle: false }            # skrýt text
```

## Aktualizace systému

Předvolby a hodnoty → předvolba (nebo **+ Blok předvoleb**) → **Entita**: vyber entitu aktualizace (`update.*`). Předvolba ukáže počet čekajících balíčků nebo novou verzi. Ťuknutí ji nainstaluje a vždy se zeptá; když není co instalovat, otevře podrobnosti.

```yaml
presets:
  - { name: Aktualizace, entity: update.server }
```

Server bez vlastní integrace jde do Home Assistantu přidat jako entita aktualizace ze šablony. Instalační skript v ní volej přímo, Home Assistant pak ukazuje průběh, dokud neskončí.

## Další hodnoty

Předvolby a hodnoty → **Další hodnoty** přidá pod záhlaví čísla z jakékoli entity nebo atributu:

```yaml
values:
  - { entity: sensor.obyvak_teplota, name: Teplota, decimals: 1 }
  - { attribute: last_changed, name: Zapnuto }
```

## Stavové štítky

Obsah → **Stavové štítky**: malý štítek, který se objeví, když se něco děje – porucha, nízký tarif, déšť nebo cokoli vlastního.

```yaml
status:
  - { kind: fault, entity: binary_sensor.kotel_porucha }
  - { kind: custom, entity: switch.cerpadlo, for_hours: 4, name: "Běží {hours} h" }   # až po 4 hodinách
  - { kind: custom, entity: binary_sensor.okno, name: Otevřené okno, show: active }   # active / always
status_pos: top                       # top / bottom / left / right
```

`state` může být i porovnání: `"< 20"`, `">= 5"`, `"!= ok"` (v editoru *Kdy je aktivní* → je menší než… a Hodnota).

Každá karta nabízí jen druhy, které se k ní hodí.

## Animace podle stavu

Vzhled → Efekty → **Animace podle stavu**: ikona, přepínač, předvolba nebo záře kolem karty může blikat či pulzovat podle jakékoli entity. Platí první splněné pravidlo.

```yaml
icon_rules:
  - { entity: sensor.mrazak_teplota, op: gt, value: "-10", animation: blink, color: "#ff5d5d", speed: 800ms }
```

- `op`: `eq`, `ne`, `gt`, `ge`, `lt`, `le`; bez `entity` se bere entita karty; `attribute` porovná atribut.
- `animation`: `static`, `pulse`, `breathe`, `blink`, `strobe`, `double`, `triple`, `flicker`, `heartbeat`.
- `speed` třeba `800ms` nebo `1s`, `size` v px, `intensity` v %.

Animace respektují nastavení *omezit pohyb* v telefonu nebo počítači.

## Vlastní CSS

Pokročilé → **Vlastní CSS**, bez card-mod. Použij názvy částí karty (`part`):

```yaml
css: |
  [part="head"] { padding-bottom: 4px; }
```

## Když něco nefunguje

**Vi není ve výběru karet, nebo karta píše „Custom element doesn't exist“.**<br>
Obnov stránku (Ctrl + F5; v aplikaci v telefonu Nastavení → Doprovodná aplikace → Řešení problémů → Obnovit mezipaměť frontendu). Zkontroluj, že je integrace Vi přidaná v Nastavení → Zařízení a služby.

**Karta píše, že entita neexistuje.**<br>
Entita se přejmenovala nebo zmizela. Otevři editor a vyber ji znovu.

**Změna v Nastavení Vi není na jedné kartě vidět.**<br>
Ta karta má vlastní vzhled. Zapni *Převzít výchozí vzhled* v její sekci Vzhled.

**Chci začít znovu.**<br>
Pokročilé → *Obnovit kartu (ponechat jen entity)*.

**Pořád nic?**<br>
Založ [issue](https://github.com/k4b-labs/vi/issues) s verzí Vi a Home Assistantu, YAML karty a snímkem obrazovky.
