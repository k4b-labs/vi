<a id="english"></a>

# Port Manager UniFi

**Card type:** `custom:vi-ports-card`

*[Česky ↓](#cesky) · [All cards](../../README.md#cards)*

The front panel of your UniFi switch: what is plugged into which port, cable speed, power, network and traffic, with filters and a table.

<p align="center"><img src="../snimky/navod-ports-en.png" width="640" alt="Port Manager"></p>

<p align="center">
  <img src="../snimky/navod-ports-2-en.jpg" height="300" alt="">
  <img src="../snimky/navod-ports-3-en.jpg" height="300" alt="">
  <img src="../snimky/navod-ports-4-en.jpg" height="300" alt="">
</p>

## What you need

The same source as the [Network map](network.md#english); the card finds it by itself:

- **Vi's own login to UniFi** (*Settings → Devices & services → Vi → + Add: UniFi login*, the same one as for cameras). It knows all ports, the network of each port, the data total, STP and the power budget of the switch.
- Or the integration **UniFi Network Map** (on the Marketplace as *UniFi Network Maps*). It sends only ports in use; Vi fills in the free ones.

Controls and the sensors of a port come from the official **UniFi Network** integration.

## What it can do

- **Diagram of ports** laid out as on the switch: odd ports above, even below, SFP separately. On a wide card there are devices with their name and power at the ports.
- **Colour of a port** by cable speed, or by network (the palette button).
- **Marks:** ⚡ the port powers a device, ⌃ towards the internet, a triangle for a problem.
- **Problems:** an access point, a switch or the internet on a link below 1 Gb/s, and a port blocked because of a loop. They are also in the header.
- **Filters:** in use, free, with a warning, all, and by network. The others fade in the diagram and leave the table.
- **Table** with speed, power, network, IP, MAC, traffic and the data total. Tap a heading to sort. On a narrow card it becomes a list.
- **Tap a port or a row** for everything about it, the graph of the last 24 hours, renaming and controls. **Hold** a row for the Home Assistant window.
- **Several switches:** buttons above the diagram switch between them; the router and the access points are there too. The port of an access point is controlled on the switch that feeds it.
- **Controls** (off by default): power-cycle a port, turn its power or the whole port off and on, restart the device, block it. They always ask first and are never offered for the port to the internet.
- **Full screen** and **History** of the last 24 hours, as in the Network map.

## Layouts

- **Normal** – filters, diagram and table.
- **Compact** (`layout: compact`) – only the diagram.
- **Minimal** (`layout: minimal`) – a small tile with the number of ports in use, for example 17/52.

## In the editor

The pencil on the card → the section → the field:

- **Entities → Switch or router:** which one the card shows first, and buttons for the others.
- **Entities → Devices:** name, kind, icon, picture.
- **Content → Traffic** and **Replay the day.**
- **Content → Card elements:** port colour, warnings, devices at the ports, filter buttons, the port table and its columns.
- **Behaviour → Controls in details:** which controls are offered, and *Only selected people can control it*.
- **Layout:** normal, compact, minimal, full screen button, auto fullscreen after turning the phone.

The other sections (Appearance, Layout, Tap and hold, animations, own CSS) are the same on every card: [Common to all cards](common.md).

## Example

```yaml
type: custom:vi-ports-card
port_colors: vlan
controls:
  show: true
```

More examples: [`../priklady/vi-ports-card.yaml`](../priklady/vi-ports-card.yaml).

## Options

| Option | Description |
| --- | --- |
| `entity` | Source of the network; only needed with several networks. |
| `device` | MAC address of the switch or router (default: the one with the most ports in use). |
| `device_buttons` | Buttons for other switches (default `true`). |
| `port_colors` | `speed` (default) or `vlan`. |
| `port_devices` | Devices at the ports on a wide card (default `true`). |
| `warnings` | Warnings about problems (default `true`). |
| `filters` | Filter buttons (default `true`). |
| `table` | `{ show, ports, columns }`; `ports` is `used` (default) or `all`, `columns` any of `speed`, `poe`, `vlan`, `ip`, `mac`, `traffic`, `total`, `stp`, `label`. |
| `traffic`, `swap_traffic` | Traffic (default `true`), swap download and upload. |
| `pictures` | Own device pictures (default `true`); `false` = icons only. |
| `controls` | `{ show, restart, poe, port, block }`; `show: true` turns the controls on, the others are then on by default. |
| `devices` | Changes per device: `{ id, name, kind, icon, image }`; `id` is the MAC address. |
| `auto_fullscreen` | Phone in landscape: the card fills the screen by itself and closes when you turn the phone back (default `false`). |
| `elements.fullscreen` | Full screen button (default `true`). |
| `replay` | `{ show, style }`; `show: false` hides the history, `style` is `collapse` or `dim`. |
| `layout` | `compact` or `minimal`. |

Options shared by all Vi cards are described in [Common to all cards](common.md).

## Questions and answers

**Some columns are missing in the table.**<br>
They hide when they do not fit or when no port has the value. The data total, the networks of all ports and STP need Vi's own login.

**A control button is missing.**<br>
In the official UniFi Network integration the switches for ports and port power are disabled at first: enable them on the device page of the switch. While you watch the history, nothing can be controlled.

**A port in use shows no device.**<br>
The console does not know what is plugged in, or the device is asleep.

**The switch reports a free port at 10 Mb/s.**<br>
The console does this for empty ports. Without a device Vi shows such a port as free.

**Several devices are on one port.**<br>
There is a switch without management behind it. The card shows the first one and +N; the rest is in the details.

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>

---

<a id="cesky"></a>

# Karta Port Manager UniFi

**Typ karty:** `custom:vi-ports-card`

*[English ↑](#english) · [Všechny karty](../../README.md#karty)*

Čelní panel switche UniFi: co je v kterém portu, rychlost kabelu, napájení, síť a provoz, s filtry a tabulkou.

<p align="center"><img src="../snimky/navod-ports-cs.png" width="640" alt="Karta Port Manager"></p>

<p align="center">
  <img src="../snimky/navod-ports-2-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-ports-3-cs.jpg" height="300" alt="">
  <img src="../snimky/navod-ports-4-cs.jpg" height="300" alt="">
</p>

## Co je potřeba

Stejný zdroj jako u [Mapy sítě](network.md#cesky); karta ho najde sama:

- **Vlastní přihlášení Vi k UniFi** (*Nastavení → Zařízení a služby → Vi → + Přidat: Přihlášení k UniFi*, stejné jako pro kamery). Zná všechny porty, síť každého portu, přenesená data, STP a kolik wattů switch zvládne.
- Nebo integrace **UniFi Network Map** (v Marketplace *UniFi Network Maps*). Posílá jen obsazené porty, volné Vi doplní.

Ovládání a senzory portů jsou z oficiální integrace **UniFi Network**.

## Co umí

- **Schéma portů** jako na switchi: lichá nahoře, sudá dole, SFP zvlášť. Na široké kartě jsou u portů zařízení s názvem a příkonem.
- **Barva portu** podle rychlosti kabelu, nebo podle sítě (tlačítko s paletou).
- **Značky:** ⚡ port napájí zařízení, ⌃ směr k internetu, trojúhelník upozorňuje na potíž.
- **Potíže:** vysílač, switch nebo internet na lince pod 1 Gb/s a port zastavený kvůli smyčce. Jsou i v záhlaví.
- **Filtry:** obsazené, volné, s upozorněním, vše a podle sítě. Ostatní se ve schématu ztlumí a z tabulky zmizí.
- **Tabulka** s rychlostí, napájením, sítí, IP, MAC, provozem a přenesenými daty. Ťuknutí na nadpis sloupce ji seřadí. Na úzké kartě je z ní seznam.
- **Ťuknutí na port nebo řádek** ukáže vše o něm, graf posledních 24 hodin, přejmenování a ovládání. **Podržení** řádku otevře okno Home Assistantu.
- **Víc switchů:** tlačítka nad schématem mezi nimi přepínají, je tam i router a vysílače. Port vysílače se ovládá na switchi, ze kterého vede.
- **Ovládání** (výchozí vypnuto): restart napájení portu, vypnout a zapnout napájení nebo celý port, restart zařízení, zablokovat ho. Vždy se zeptá a u portu k internetu se nikdy nenabídne.
- **Celá obrazovka** a **Historie** posledních 24 hodin jako u Mapy sítě.

## Podoby

- **Běžná** – filtry, schéma a tabulka.
- **Zjednodušená** (`layout: compact`) – jen schéma.
- **Minimalistická** (`layout: minimal`) – malá dlaždice s počtem obsazených portů, třeba 17/52.

## V editoru

Tužka na kartě → sekce → pole:

- **Entity → Switch nebo router:** který karta ukáže nejdřív, a tlačítka dalších.
- **Entity → Zařízení:** název, druh, ikona, obrázek.
- **Obsah → Provoz** a **Přehrát den.**
- **Obsah → Prvky karty:** barva portů, upozornění na potíže, zařízení u portů, tlačítka filtrů, tabulka portů a její sloupce.
- **Chování → Ovládání v podrobnostech:** co se nabídne, a *Ovládat smí jen vybraní*.
- **Rozložení:** běžná, zjednodušená, minimalistická, Tlačítko Celá obrazovka, Auto fullscreen po otočení telefonu.

Ostatní sekce (Vzhled, Rozložení, Ťuknutí a podržení, animace, vlastní CSS) jsou u všech karet stejné: [Společné všem kartám](common.md#cesky).

## Příklad

```yaml
type: custom:vi-ports-card
port_colors: vlan
controls:
  show: true
```

Další příklady: [`../priklady/vi-ports-card.yaml`](../priklady/vi-ports-card.yaml).

## Volby

| Volba | Popis |
| --- | --- |
| `entity` | Zdroj sítě; jen když máš sítí víc. |
| `device` | Adresa MAC switche nebo routeru (výchozí ten s nejvíc obsazenými porty). |
| `device_buttons` | Tlačítka dalších switchů (výchozí `true`). |
| `port_colors` | `speed` (podle rychlosti, výchozí) nebo `vlan` (podle sítě). |
| `port_devices` | Zařízení u portů na široké kartě (výchozí `true`). |
| `warnings` | Upozornit na potíže (výchozí `true`). |
| `filters` | Tlačítka filtrů (výchozí `true`). |
| `table` | `{ show, ports, columns }`; `ports` je `used` (obsazené, výchozí) nebo `all` (vše), `columns` cokoli z `speed`, `poe`, `vlan`, `ip`, `mac`, `traffic`, `total`, `stp`, `label`. |
| `traffic`, `swap_traffic` | Rychlost provozu (výchozí `true`), prohodit stahování a odesílání. |
| `pictures` | Vlastní obrázky zařízení (výchozí `true`); `false` = jen ikony. |
| `controls` | `{ show, restart, poe, port, block }`; `show: true` ovládání zapne, ostatní jsou pak zapnuté. |
| `devices` | Úpravy zařízení: `{ id, name, kind, icon, image }`; `id` je adresa MAC. |
| `auto_fullscreen` | Telefon na šířku: karta se sama otevře přes celou obrazovku a po otočení zpět se zavře (výchozí `false`). |
| `elements.fullscreen` | Tlačítko Celá obrazovka (výchozí `true`). |
| `replay` | `{ show, style }`; `show: false` historii skryje, `style` je `collapse` nebo `dim`. |
| `layout` | `compact` nebo `minimal`. |

Volby společné všem kartám Vi popisuje návod [Společné všem kartám](common.md#cesky).

## Časté otázky

**V tabulce chybí sloupce.**<br>
Schovají se, když se nevejdou nebo když údaj nemá žádný port. Přenesená data, sítě všech portů a STP potřebují vlastní přihlášení Vi.

**Chybí tlačítko pro ovládání.**<br>
V oficiální integraci UniFi Network jsou vypínače portů a jejich napájení zpočátku vypnuté: zapni je na stránce zařízení switche. Při prohlížení historie se neovládá.

**Obsazený port neukazuje zařízení.**<br>
Konzole neví, co je v něm zapojené, nebo zařízení spí.

**Switch hlásí volný port s 10 Mb/s.**<br>
Konzole to tak u prázdných portů posílá. Bez zařízení ho Vi ukáže jako volný.

**Na jednom portu je víc zařízení.**<br>
Je za ním switch bez správy. Karta ukáže první a +N, zbytek je v podrobnostech.

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/K4BlOs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
