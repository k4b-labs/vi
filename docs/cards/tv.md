<a id="english"></a>

# TV card

**Card type:** `custom:vi-tv-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

One card for one TV: what is on, the remote, channels, lock and timer. Pick the TV and Vi finds its remote, Kodi and YouTube by itself.

<p align="center"><img src="../snimky/navod-tv-en.png" width="380" alt="TV card"></p>

<p align="center">
  <img src="../snimky/navod-tv-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-tv-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-tv-4-en.jpg" height="300" alt="">
</p>

## What it can do

- **What is on the screen:** the programme from Kodi or YouTube with its picture and progress, otherwise the running app, live TV or HDMI.
- **The power button and volume always belong to the TV,** playback to whatever is playing.
- **Remote:** arrows or touchpad, buttons and apps for Android TV, Samsung, LG webOS, Apple TV, Roku and Philips. While Kodi is on the screen, the keys go straight to it (Info opens and closes the on-screen menu); Home, volume and power stay with the TV.
- **Channels from Kodi:** what is on every channel and how far it is; a tap switches.
- **Lock and timer:** the TV stays off, or turns off after a set time.

## Layouts

- **Normal** – everything above, the default.
- **Compact** (`layout: compact`) – header; the state shows what is on.
- **Minimal** (`layout: minimal`) – a tile with what is on and the volume.

## In the editor

The pencil on the card → the section → the field:

- **Entities:** TV. *TV connections* shows what the card works through, which integration is missing and what it is for (Add opens HA). Vi finds everything by area; a row for choosing an entity appears only where it found nothing. Other players (Plex, a console) can be added in YAML: `players: [{ entity: media_player.plex }]`; a list like this replaces the automatic search, so name Kodi and YouTube in it too.
- **On screen:** logo of the app that is playing (`playback: { logo: both }`; `state`, `background`, `none`), when to show it, programme picture, its place and size (`player: { cover: top, cover_size: 45 }`), progress, Stop button (`playback: { stop: false }` hides it), volume next to the playback buttons (`playback: { volume: true }`); for Kodi also next programme, description (opens with a tap on the title, or on *Next* for the next one) and source. Live TV shows the station logo and name first.
- **Remote:** arrows or touchpad, buttons, haptics.
- **Channels:** window, expand or always on the card; rows or tiles (Kodi only).
- **Presets and values:** apps (`tv: { apps: [{ name: Kodi, activity: org.xbmc.kodi }], apps_view: icons }`), picked from those on the TV, shown as icons or icons with names; TV inputs (HDMI): order, hiding, name, icon. Android TV reports no inputs; add the maker's integration (such as Philips TV) to the same area and Vi finds it, or choose it in TV connections (`sources: { entity: media_player.living_room_philips }`).
- **Lock and timer:** lock, timer, who may use them.
- **Content → Card elements:** what the card shows and in which order; the touchpad, remote buttons, apps, and lock move separately (`order: [tvbuttons, playback, tv]`).

The other sections are the same on every card: [Common to all cards](common.md).

## Example and options

```yaml
type: custom:vi-tv-card
entity: media_player.living_room_tv
tv: { control: pad, buttons: [back, home, info, ch_down, ch_up], guard: { lock: true, timer: true } }
channels: { show: true, next: true }
# players: [{ entity: media_player.kodi }]    # only when Vi does not find them; [] = none
```

More examples: [docs/priklady/vi-tv-card.yaml](../priklady/vi-tv-card.yaml)

## Questions and answers

**Kodi login**<br>
Picture, programme, progress of live TV and the channel list come straight from Kodi, so Vi needs its own login: **Settings → Devices & services → Vi → + Add: Kodi login**, choose the Kodi and fill in its address, port, user name and password (in Kodi: Settings → Services → Control → *Allow remote control via HTTP*). Vi does not use the login of the Kodi integration. The password stays in Home Assistant. Saved logins are listed on the Vi integration page, where you can edit or remove them. Without a login the card shows only what Home Assistant knows about Kodi and there are no channels. When Home Assistant cannot connect to Kodi and shows it as off, Vi asks Kodi directly through this login and the card keeps working.

---

<a id="cesky"></a>

# Karta Televize

**Typ karty:** `custom:vi-tv-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Jedna karta pro jednu televizi: co na ní běží, ovladač, kanály, zámek a časovač. Vybereš televizi a Vi k ní samo najde ovladač, Kodi a YouTube.

<p align="center"><img src="../snimky/navod-tv-cs.png" width="380" alt="Karta Televize"></p>

<p align="center">
  <img src="../snimky/navod-tv-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-tv-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-tv-4-cs.jpg" height="300" alt="">
</p>

## Co umí

- **Co je na obrazovce:** pořad z Kodi nebo YouTube s obrázkem a průběhem, jinak spuštěná aplikace, vysílání nebo HDMI.
- **Vypínač a hlasitost patří vždy televizi,** přehrávání tomu, co právě hraje.
- **Ovladač:** šipky nebo touchpad, tlačítka a aplikace pro Android TV, Samsung, LG webOS, Apple TV, Roku a Philips. Když je na obrazovce Kodi, jdou klávesy přímo do něj (ikona informací otevře a zavře OSD menu); Domů, hlasitost a vypínač patří televizi.
- **Kanály z Kodi:** co na kterém běží a jak daleko to je; ťuknutí přepne.
- **Zámek a časovač:** televize zůstane vypnutá, nebo se po zvolené době vypne.

## Podoby

- **Standardní** – vše výše, výchozí.
- **Zjednodušená** (`layout: compact`) – záhlaví; ve stavu je, co běží.
- **Minimalistická** (`layout: minimal`) – dlaždice s tím, co běží, a hlasitostí.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity:** Televize. *Propojení televize* ukáže, přes co karta funguje, která integrace chybí a k čemu je (Přidat otevře HA). Vi najde vše podle místnosti; řádek pro výběr entity se ukáže jen tam, kde nic nenašlo. Další přehrávače (Plex, konzole) jde přidat v YAML: `players: [{ entity: media_player.plex }]`; takový seznam nahradí hledání, takže do něj napiš i Kodi a YouTube.
- **Na obrazovce:** logo aplikace, ze které se hraje (`playback: { logo: both }`; `state`, `background`, `none`), kdy část ukázat, obrázek pořadu, jeho umístění a velikost (`player: { cover: top, cover_size: 45 }`), průběh, tlačítko Zastavit (`playback: { stop: false }` ho skryje), hlasitost u přehrávání (`playback: { volume: true }`); u Kodi i další pořad, popis (ukáže se ťuknutím na název pořadu, u následujícího ťuknutím na *Následující*) a zdroj. U živé televize je první logo a název stanice.
- **Ovladač:** šipky nebo touchpad, tlačítka, hmatová odezva.
- **Kanály:** okno, rozbalit, nebo stále na kartě; řádky nebo dlaždice (jen Kodi).
- **Předvolby a hodnoty:** aplikace (`tv: { apps: [{ name: Kodi, activity: org.xbmc.kodi }], apps_view: icons }`) vybrané z těch, které jsou v televizi, jako ikony nebo ikony s názvem; vstupy televize (HDMI): pořadí, skrytí, název, ikona. Android TV vstupy nehlásí; přidej do stejné místnosti i integraci výrobce (třeba Philips TV) a Vi ji najde, nebo ji vyber v Propojení televize (`sources: { entity: media_player.obyvak_philips }`).
- **Zámek a časovač:** zámek, časovač, kdo je smí používat.
- **Obsah → Prvky karty:** co karta ukazuje a v jakém pořadí; dotyková plocha, tlačítka ovladače, aplikace a zámek se přesouvají zvlášť (`order: [tvbuttons, playback, tv]`).

Ostatní sekce jsou u všech karet stejné: [Společné pro všechny karty](common.md#cesky).

## Příklad a volby

```yaml
type: custom:vi-tv-card
entity: media_player.tv_obyvak
tv: { control: pad, buttons: [back, home, info, ch_down, ch_up], guard: { lock: true, timer: true } }
channels: { show: true, next: true }
# players: [{ entity: media_player.kodi }]    # jen když je Vi nenajde; [] = žádné
```

Další příklady: [docs/priklady/vi-tv-card.yaml](../priklady/vi-tv-card.yaml)

## Časté otázky

**Přihlášení ke Kodi**<br>
Obrázek, pořad, průběh živého vysílání a seznam kanálů jsou přímo z Kodi, proto Vi potřebuje vlastní přihlášení: **Nastavení → Zařízení a služby → Vi → + Přidat: Přihlášení ke Kodi**, vyber Kodi a vyplň jeho adresu, port, jméno a heslo (v Kodi: Nastavení → Služby → Ovládání → *Povolit vzdálené ovládání přes HTTP*). Přihlášení integrace Kodi Vi nepoužívá. Heslo zůstává v Home Assistantu. Uložená přihlášení jsou vypsaná na stránce integrace Vi, tam je upravíš i odebereš. Bez přihlášení karta ukáže jen to, co o Kodi ví Home Assistant, a kanály chybí. Když se HA ke Kodi nepřipojí a ukazuje ho jako vypnuté, Vi se přes toto přihlášení zeptá přímo Kodi a karta funguje dál.
