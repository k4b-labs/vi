<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/vi-logo-dark.png">
    <img src="docs/brand/vi-logo-light.png" alt="Vi" width="320">
  </picture>
</p>

<p align="center">
  <a href="https://my.home-assistant.io/redirect/marketplace_repository/?owner=k4b-labs&repository=vi&category=integration"><img src="https://my.home-assistant.io/badges/marketplace_repository.svg" alt="Otevřít v Home Assistant Marketplace"></a>
  <a href="https://github.com/k4b-labs/vi/releases"><img src="https://img.shields.io/github/v/release/k4b-labs/vi" alt="Vydání"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/k4b-labs/vi" alt="Licence"></a>
</p>

# Vi – skleněný designový systém pro Home Assistant

**Vi** dá Home Assistantu jednotný vzhled tmavého skla: 40 karet pro světla, klima, energii, zabezpečení, média a další, stránku **Nastavení Vi**, která mění styl celého Home Assistantu, a vizuální editor u každé karty. Je to jedna integrace z Home Assistant Marketplace – bez card-mod, bez dalších zdrojů a bez načítání čehokoli z internetu.

*[English version](README.md)*

<p align="center">
  Líbí se vám moje práce? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>

<p align="center"><b><a href="#karty">Karty</a> · <a href="#instalace">Instalace</a> · <a href="#nastavení-vi">Nastavení Vi</a> · <a href="#přizpůsobení">Přizpůsobení</a> · <a href="#podpora-projektu">Podpora</a></b></p>

## Co umí

- **Jeden vzhled všude.** Tmavé sklo s akcentovým přechodem. Barvy, tvar, písmo, stíny a efekty jsou tokeny (`--vi-*`), nastavené jednou v Nastavení Vi a použité všemi kartami.
- **Výchozí vzhled, můj vzhled, vlastní vzhled.** Správce nastaví *výchozí vzhled* pro všechny, každý uživatel si může upravit *můj vzhled* (platí na všech jeho zařízeních) a každá karta může mít *vlastní vzhled*. *Převzít výchozí vzhled* vrátí kartu ke společnému stylu.
- **Vizuální editor u každé karty** s živým náhledem, třemi úrovněmi (Nezbytné, Základní, Pokročilé) a stejnými sekcemi na stejném místě: Entita, Obsah, Chování, Předvolby a hodnoty, Vzhled, Rozložení, Pokročilé.
- **Karty se přizpůsobí své šířce** (telefon, tablet, nástěnný panel), mají zjednodušenou a minimalistickou podobu, dotykové plochy 44 px, ovládání klávesnicí a respektují omezený pohyb.
- **Ošetřené všechny stavy:** zapnuto, vypnuto, nedostupné i chybějící entita – karta nikdy nerozbije přehled.
- **Funguje bez internetu i na starších tabletech** (Chrome / Android WebView 119 a novější).
- **12 jazyků** podle jazyka nastaveného v Home Assistantu.

## Karty

<!-- cards:start -->
### Světla a ovládání

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/svetlo-380.png"><img src="docs/snimky/svetlo-380.png" width="200" alt="Světlo"></a> | **[Světlo](docs/cards/cs/light.md)**<br>Jas na kruhovém ovladači, teplota bílé nebo barva, předvolby; i dvě světla v jednom svítidle. |
| <a href="docs/snimky/rezim-380.png"><img src="docs/snimky/rezim-380.png" width="200" alt="Režim"></a> | **[Režim](docs/cards/cs/mode.md)**<br>Vypínač, kruhový ovladač, posuvník a předvolby (párty mód, větrání, bazén). |
| <a href="docs/snimky/prepinac-380.png"><img src="docs/snimky/prepinac-380.png" width="200" alt="Přepínač"></a> | **[Přepínač](docs/cards/cs/switch.md)**<br>Zásuvka, vypínač, automatizace, ventilátor: velký přepínač, příkon a další hodnoty. |
| <a href="docs/snimky/tlacitko-380.png"><img src="docs/snimky/tlacitko-380.png" width="200" alt="Tlačítko"></a> | **[Tlačítko](docs/cards/cs/button.md)**<br>Malá karta jen s ikonou nebo stavem; ťuknutí zapne / vypne. |
| <a href="docs/snimky/sceny-380.png"><img src="docs/snimky/sceny-380.png" width="200" alt="Scény a skripty"></a> | **[Scény a skripty](docs/cards/cs/scenes.md)**<br>Mřížka dlaždic: scény, skripty, tlačítka. Aktivní scéna zvýrazněná, běžící skript jde zastavit. |
| <a href="docs/snimky/rolety-380.png"><img src="docs/snimky/rolety-380.png" width="200" alt="Rolety a pergola"></a> | **[Rolety a pergola](docs/cards/cs/cover.md)**<br>Rolety, žaluzie, markýzy, pergoly, vrata: poloha, lamely, předvolby |
| <a href="docs/snimky/ventilator-380.png"><img src="docs/snimky/ventilator-380.png" width="200" alt="Ventilátor"></a> | **[Ventilátor](docs/cards/cs/fan.md)**<br>Ventilátor, čistička vzduchu a zvlhčovač: rychlost, předvolby, kmitání, cílová vlhkost, kvalita vzduchu, filtr a voda. |
| <a href="docs/snimky/casovac-380.png"><img src="docs/snimky/casovac-380.png" width="200" alt="Časovač"></a> | **[Časovač](docs/cards/cs/timer.md)**<br>Časovač (minutka): velký odpočet s proužkem, spustit, pozastavit, zrušit, předvolby délek, přidat minutu a Hotovo. |

### Klima a voda

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/termostat-380.png"><img src="docs/snimky/termostat-380.png" width="200" alt="Termostat"></a> | **[Termostat](docs/cards/cs/thermostat.md)**<br>Termostat, klimatizace, termohlavice: cílová teplota na ovladači, − / +, předvolby a režimy. |
| <a href="docs/snimky/topeni-380.png"><img src="docs/snimky/topeni-380.png" width="200" alt="Topení"></a> | **[Topení](docs/cards/cs/heating.md)**<br>Schéma topné soustavy: čerpadlo, kotle, TUV, akumulace, dům, cirkulace, potrubí podle běhu |
| <a href="docs/snimky/krivka-380.png"><img src="docs/snimky/krivka-380.png" width="200" alt="Ekvitermní křivka"></a> | **[Ekvitermní křivka](docs/cards/cs/heating-curve.md)**<br>Ekvitermní křivka se dvěma body, korekcí a šipkami |
| <a href="docs/snimky/rekuperace-380.png"><img src="docs/snimky/rekuperace-380.png" width="200" alt="Rekuperace"></a> | **[Rekuperace](docs/cards/cs/ventilation.md)**<br>Větrací jednotka s rekuperací: stupeň větrání, předvolby (Auto, Boost), čtyři teploty s účinností, filtr, bypass, CO₂ a vlhkost. |
| <a href="docs/snimky/bazen-380.png"><img src="docs/snimky/bazen-380.png" width="200" alt="Bazén"></a> | **[Bazén](docs/cards/cs/pool.md)**<br>Bazén: teplota vody s ideální zónou, měření vody, zařízení s druhou entitou stavu |
| <a href="docs/snimky/zavlazovani-380.png"><img src="docs/snimky/zavlazovani-380.png" width="200" alt="Zavlažování"></a> | **[Zavlažování](docs/cards/cs/irrigation.md)**<br>Zóny zavlažování: co běží a kolik zbývá, délka zálivky, pauza kvůli dešti, štítek deště z předpovědi, vlhkost půdy, další zalévání a Zastavit vše. |

### Energie a zařízení

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/energie-380.png"><img src="docs/snimky/energie-380.png" width="200" alt="Energie"></a> | **[Energie](docs/cards/cs/energy.md)**<br>Fotovoltaika, baterie, síť a spotřebiče: tok energie ve schématu nebo na fotce domu. |
| <a href="docs/snimky/domaci-baterie-380.png"><img src="docs/snimky/domaci-baterie-380.png" width="200" alt="Domácí baterie"></a> | **[Domácí baterie](docs/cards/cs/storage.md)**<br>Domácí úložiště a BMS: stav nabití s cílem a rezervou, nabíjí / vybíjí, odhad času, statistiky, graf, články s vyvažováním, režimy střídače, nabít ze sítě, vybíjet a cílové SoC. |
| <a href="docs/snimky/nabijecka-380.png"><img src="docs/snimky/nabijecka-380.png" width="200" alt="Nabíječka"></a> | **[Nabíječka](docs/cards/cs/charger.md)**<br>Nabíječka auta (wallbox): stav, výkon a energie relace, start a stop, proud, režimy a baterie auta s limitem. |
| <a href="docs/snimky/auto-380.png"><img src="docs/snimky/auto-380.png" width="200" alt="Auto"></a> | **[Auto](docs/cards/cs/car.md)**<br>Auto: dojezd, baterie nebo palivo, nabíjení, zamykání, klimatizace, dveře a okna, pneumatiky |
| <a href="docs/snimky/baterie-380.png"><img src="docs/snimky/baterie-380.png" width="200" alt="Baterie"></a> | **[Baterie](docs/cards/cs/battery.md)**<br>Přehled baterií zařízení: najdou se samy, slabé nahoře, barva podle úrovně, jen slabé, výjimky. Domácí úložiště u fotovoltaiky má kartu Domácí baterie. |
| <a href="docs/snimky/spotrebic-380.png"><img src="docs/snimky/spotrebic-380.png" width="200" alt="Spotřebič"></a> | **[Spotřebič](docs/cards/cs/appliance.md)**<br>Pračka, sušička, myčka: stav programu, program, zbývá a hotovo v, průběh, dveře; spotřebič v zásuvce podle příkonu. |
| <a href="docs/snimky/robot-380.png"><img src="docs/snimky/robot-380.png" width="200" alt="Robot"></a> | **[Robot](docs/cards/cs/robot.md)**<br>Vysavač a sekačka: uklidit, pauza, domů, místnosti, baterie, spotřební díly, mapa |

### Zabezpečení

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/zamek-380.png"><img src="docs/snimky/zamek-380.png" width="200" alt="Zámek, brána a garáž"></a> | **[Zámek, brána a garáž](docs/cards/cs/lock.md)**<br>Zámky dveří, garážová vrata a brány: zamknout, odemknout, otevřít, kód, čidlo dveří |
| <a href="docs/snimky/zabezpeceni-380.png"><img src="docs/snimky/zabezpeceni-380.png" width="200" alt="Zabezpečení"></a> | **[Zabezpečení](docs/cards/cs/alarm.md)**<br>Alarm: zajistit doma, pryč, v noci, odjistit, velká klávesnice, otevřená okna |
| <a href="docs/snimky/kamera-380.png"><img src="docs/snimky/kamera-380.png" width="200" alt="Kamera"></a> | **[Kamera](docs/cards/cs/camera.md)**<br>Obraz kamery, okno s živým obrazem, přepínače pod obrazem, PTZ, pohyb |

### Média a obrázky

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/audio-380.png"><img src="docs/snimky/audio-380.png" width="200" alt="Média"></a> | **[Média](docs/cards/cs/media.md)**<br>Receiver, reproduktor, soundbar, televize: hlasitost na ovladači, ztlumení, zdroje, zvukové režimy, přehrávání a zóny. |
| <a href="docs/snimky/foto-380.png"><img src="docs/snimky/foto-380.png" width="200" alt="Fotorámeček"></a> | **[Fotorámeček](docs/cards/cs/photo.md)**<br>Fotky ze složek v Médiích, přechody, hodiny, spořič |
| <a href="docs/snimky/obrazek-380.png"><img src="docs/snimky/obrazek-380.png" width="200" alt="Obrázek"></a> | **[Obrázek](docs/cards/cs/picture.md)**<br>Obrázek místnosti s hodnotami, tlačítky a vrstvami podle stavu |
| <a href="docs/snimky/pocasi-380.png"><img src="docs/snimky/pocasi-380.png" width="200" alt="Počasí"></a> | **[Počasí](docs/cards/cs/weather.md)**<br>Teď, po hodinách a po dnech, srážky a radar |

### Přehledy

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/senzor-380.png"><img src="docs/snimky/senzor-380.png" width="200" alt="Senzor"></a> | **[Senzor](docs/cards/cs/sensor.md)**<br>Teplota, vlhkost, příkon, dveře: hodnota, trend, graf a barvy podle hodnoty. |
| <a href="docs/snimky/graf-380.png"><img src="docs/snimky/graf-380.png" width="200" alt="Graf"></a> | **[Graf](docs/cards/cs/graph.md)**<br>Historie, sloupce po dnech, pruhy a kruhy: více entit, kurzor, období, porovnání. |
| <a href="docs/snimky/entity-380.png"><img src="docs/snimky/entity-380.png" width="200" alt="Entity"></a> | **[Entity](docs/cards/cs/entities.md)**<br>Seznam řádků: přepínače, světla, senzory, rolety, scény. Nadpisy, čipy, přepínač všeho. |
| <a href="docs/snimky/kalendar-380.png"><img src="docs/snimky/kalendar-380.png" width="200" alt="Kalendář"></a> | **[Kalendář](docs/cards/cs/calendar.md)**<br>Agenda z více kalendářů po dnech, týdenní pás, přidání události a svoz odpadu jako dlaždice „zítra“, „za 5 dní“. |
| <a href="docs/snimky/upozorneni-380.png"><img src="docs/snimky/upozorneni-380.png" width="200" alt="Upozornění"></a> | **[Upozornění](docs/cards/cs/notify.md)**<br>Oznámení Home Assistantu se zavřením, opravy, dostupné aktualizace a vlastní upozornění z entit na jednom místě. |
| <a href="docs/snimky/osoba-380.png"><img src="docs/snimky/osoba-380.png" width="200" alt="Osoba"></a> | **[Osoba](docs/cards/cs/person.md)**<br>Kde jsou lidé: fotka, doma, pryč nebo zóna, od kdy a baterie telefonu. Jedna osoba i celá domácnost. |
| <a href="docs/snimky/mistnost-380.png"><img src="docs/snimky/mistnost-380.png" width="200" alt="Místnost"></a> | **[Místnost](docs/cards/cs/room.md)**<br>Oblast jako dlaždice: teplota a vlhkost, hodnoty, přítomnost, otevřená okna a dveře, co hraje a rychlé přepínače světel. Entity oblasti se najdou samy. |

### Stavební díly

| Náhled | Karta |
| --- | --- |
| <a href="docs/snimky/okno-380.png"><img src="docs/snimky/okno-380.png" width="200" alt="Okno nastavení"></a> | **[Okno nastavení](docs/cards/cs/settings.md)**<br>Řádky nastavení: vypínače, hodnoty, výběry, režimy, rozvrhy a graf |
| <a href="docs/snimky/univerzalni-380.png"><img src="docs/snimky/univerzalni-380.png" width="200" alt="Univerzální"></a> | **[Univerzální](docs/cards/cs/template.md)**<br>Vlastní karta ze šablon HA: hlavní a vedlejší text, ikona, barva ikony a zvýraznění podle šablony, k tomu hodnoty, předvolby a posuvník. |
| <a href="docs/snimky/skupiny.png"><img src="docs/snimky/skupiny.png" width="200" alt="Vertical / Horizontal"></a> | **[Vertical / Horizontal](docs/cards/cs/stacks.md)**<br>Jedna skleněná karta, uvnitř karty vedle sebe (Vi i jiné). |
| <a href="docs/snimky/popup-380.png"><img src="docs/snimky/popup-380.png" width="200" alt="Popup"></a> | **[Popup](docs/cards/cs/popup.md)**<br>Vyskakovací okno s kartami (Vi i jinými). Otevře se akcí „Přejít na“ s jeho adresou, např. #kuchyn. |
<!-- cards:end -->

Každý návod má snímky v šířkách 280, 380 a 640 px, příklad a všechny volby. Další příklady YAML jsou v [docs/priklady](docs/priklady).

## Instalace

1. Klikněte na tlačítko **Otevřít v Home Assistant Marketplace** nahoře (nebo v Home Assistantu otevřete **Marketplace** a vyhledejte **Vi**) a stáhněte ho.
2. Restartujte Home Assistant.
3. Otevřete **Nastavení → Zařízení a služby → Přidat integraci** a vyberte **Vi**.
4. Obnovte stránku prohlížeče. V postranním menu se objeví **Vi** (Nastavení Vi, jen pro správce) a ve výběru karet každého přehledu položka **Vi**.

**Požadavky:** Home Assistant 2026.11 nebo novější. Karty běží v každém současném prohlížeči i v aplikaci Home Assistant; nejstarší podporovaný je Chrome / Android WebView 119.

## Přidání karty

Upravit přehled → **Přidat kartu** → **Vi** → vyberte kartu. Vi doplní vhodnou entitu a otevře vizuální editor. Každá volba jde zapsat i v YAML; návod každé karty níže má příklad.

## Nastavení Vi

Postranní menu → **Vi** (adresa `/vi`). Vlevo jsou skupiny nastavení, vpravo živý náhled ukázkových karet ve třech velikostech (telefon, tablet, PC). Změna se v náhledu ukáže hned, jinde po **Uložit**.

| Záložka | Co se nastavuje |
| --- | --- |
| Vzhled | barevné sady, akcentový přechod, sklo (rozmazání, průhlednost), pozadí |
| Tvar a písmo | zaoblení, mezery, písmo a velikosti |
| Ovládací prvky | kruhové ovladače, posuvníky, vypínače a tlačítka |
| Efekty | záře, stín, animace |
| Chování | potvrzení citlivých akcí (odemknout, brána, garáž), hmatová odezva |
| Zařízení | profily pro telefon, tablet nebo nástěnný panel |
| Správa | záloha do souboru a zpět, obnovení vestavěného vzhledu, úroveň editorů karet |

Pořadí priority: vlastní vzhled karty → profil zařízení → můj vzhled → výchozí vzhled → vestavěná hodnota.

## Přizpůsobení

- **Vizuální editor:** každá karta má sekci **Vzhled** s přepínačem *Převzít výchozí vzhled* a skupinami Barvy, Tvar, Písmo a Efekty.
- **Tokeny v YAML:** `style:` (nebo `*_tokens` pro jednotlivé části) nastaví libovolný token `--vi-*` pro jednu kartu (bez předpony, např. `dial-arc: "270"`).
- **Vlastní CSS:** `css:` přidá CSS dovnitř karty (Shadow DOM), bez card-mod.

## Jazyky

Vi mluví jazykem nastaveným v Home Assistantu: čeština a angličtina (úplné), dále němčina, francouzština, španělština, italština, polština, nizozemština, portugalština, ukrajinština, slovenština a japonština. Co v jazyce chybí, ukáže se anglicky. Překlady jsou ve [frontend/src/i18n](frontend/src/i18n); opravy od rodilých mluvčích jsou vítané.

## Podpora projektu

Vi je zdarma a s otevřeným kódem. Pokud se vám moje práce líbí a šetří vám čas, budu rád za podporu přes GitHub Sponsors – jednorázově i měsíčně, GitHub si z darů od jednotlivců nebere žádný poplatek. Vi jednou za měsíc připomene podporu krátkým upozorněním v Home Assistantu; vypnete ho v nastavení integrace (**Nastavit**).

<p align="center"><a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a></p>

Našli jste chybu nebo máte nápad? Založte [issue](https://github.com/k4b-labs/vi/issues).

## Licence

[MIT](LICENSE) © K4B Labs
