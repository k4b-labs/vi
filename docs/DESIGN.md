# Zadání nového stylu pro Home Assistant

Nov 20, 2026 · K4B Labs

## Souhrn

Stavíme jeden balíček pro Home Assistant, který se instaluje jedním klikáním z Marketplace a dá celému HA jednotný skleněný vzhled: sadu karet, **panel Vi** pro nastavení stylu celého HA a vizuální editor u každé karty.

Referencí je hotová a v HA 2026.11.2 ověřená karta `party-glass-card`. Tento dokument je vstup pro každý další chat nebo Claude Code: co se staví, jaká pravidla platí vždy a jak zadat novou kartu, aby vypadala stejně.

- **Tokeny:** všechny barvy, zaoblení, stíny a písma jsou proměnné, ne pevné hodnoty v kartách.
- **Karty:** jedna sada komponent, každá karta skládaná ze stejných stavebních dílů.
- **Nastavení Vi:** jedno místo, kde se styl mění pro všechny karty najednou, i s živým náhledem.
- **Distribuce:** veřejný repozitář na GitHubu, instalace přes Marketplace.

HACS už na HA 2026.11 není samostatně: [Marketplace](https://contributors.home-assistant.io/marketplace/) ho nahradil, používá stejný katalog a stejný soubor `hacs.json`. Doplňky nejsou potřeba, takže to funguje i na Docker instalaci.

## Název stylu

**Rozhodnuto: Vi** (vyslovuje se nu-vi). Předpona tokenů `--vi-`, doména integrace `vi`, repozitář `vi`, karty `vi-<typ>-card`. V Home Assistantu žádný projekt tohoto jména není; stejné jméno nese starší řada navigací Garmin (nüvi) a marketingový software Vi, v oblasti domácí automatizace ale nekoliduje. Stránka nastavení stylu je v menu jako položka Vi a v textu se jí říká Nastavení Vi; pracovní název Studio byl opuštěn, pletl by se s názvy místností. Text níže je původní výběr a zůstává jako záznam.

Doporučuji **Opalo** (opál je průsvitný kámen s jemnou hrou barev, přesně to sklo s přechodem) a jako druhou volbu **Veyla**. Žádný z návrhů zatím není ověřený jako volný, rozhodnout se má až po kontrole níže.

Kritéria: nejvýš tři slabiky, bez hlásek ř, ch a th, stejná výslovnost česky, anglicky, německy i španělsky, žádný nepříjemný význam, nezabraná jména na GitHubu a v doméně, žádný existující projekt kolem Home Assistantu.

| Název | Výslovnost | Proč | Na co si dát pozor |
| --- | --- | --- | --- |
| Opalo | o-PA-lo | opál, průsvitnost, jemná hra barev | španělsky a italsky "opál", běžné slovo |
| Veyla | VEJ-la | závoj, jemnost, sklo | nemá žádný význam, je nutné vymyslet příběh |
| Lumio | LU-mi-o | světlo, domov, hravé | podobný název používá jiná značka svítidel |
| Velora | ve-LO-ra | samet a aura, měkkost | delší, trochu parfémové |
| Mirra | MIR-ra | zrcadlo, hladký povrch | v češtině připomíná myrhu |

Jediné rychlé hledání mezi projekty kolem Home Assistantu žádný z těchto názvů nenašlo, ale to není důkaz. Před rozhodnutím:

- [ ] Volné jméno repozitáře a organizace na GitHubu a v hledání Marketplace.
- [ ] Volná doména (.com nebo .app) a profil na sociálních sítích.
- [ ] Rychlá kontrola ochranných známek v EU a USA v oblasti software a chytré domácnosti.
- [ ] Výslovnost zkouší aspoň tři lidé různých jazyků.

Po rozhodnutí se název použije všude stejně: předpona tokenů `--<název>-`, značky karet `<název>-light-card` a podobně, repozitář a doména integrace. Do pevné části promptu se dosadí na místo `<NÁZEV>`.

Proč na názvu záleží u Marketplace: složka dashboardového balíčku se pojmenovává podle repozitáře a dva stejné názvy vedle sebe nejdou nainstalovat, takže jméno musí být jedinečné.

## Základní princip: tokeny a dědění nastavení

Každá vlastnost vzhledu se vyřeší v pevném pořadí a karty nikdy nemají pevně zadané barvy ani rozměry, jen čtou proměnné (tokeny).

Pořadí od nejsilnějšího:

1. **Vlastní vzhled karty**, jen když je u karty vypnuto "Převzít výchozí vzhled".
2. **Profil zařízení** z Nastavení Vi (nástěnný tablet, telefon). Přijde ve fázi 3.
3. **Můj vzhled:** osobní úpravy přihlášeného uživatele. Upravit si ho smí každý uživatel, platí jen pro něj, a to na všech jeho zařízeních.
4. **Výchozí vzhled** z Nastavení Vi. Měnit ho smí jen správce.
5. **Vestavěná hodnota stylu**, aby karta fungovala i bez integrace.

Co uživatel ve svém vzhledu nenastaví, převezme z výchozího vzhledu. Tlačítko „Převzít výchozí vzhled“ osobní úpravy smaže. Správce v Nastavení Vi přepíná, jestli upravuje svůj vzhled, nebo výchozí vzhled.

Slovník pro prompty (vždy stejný):

- **Nastavení Vi je stránka s globálním nastavením stylu celého HA; v postranním menu je jako položka Vi, adresa /vi (anglicky Vi Settings)**.
- **Výchozí vzhled** (anglicky Default look) je společný vzhled pro všechny uživatele, nastavený v Nastavení Vi. Mění ho jen správce.
- **Můj vzhled** je osobní úprava výchozího vzhledu pro jednoho uživatele.
- **Vlastní vzhled** je nastavení jedné karty, které se liší od výchozího.
- **Převzít výchozí vzhled** (anglicky Use default look) smaže vlastní úpravy. V Nastavení Vi je to tlačítko, které smaže můj vzhled. V editoru karty je to přepínač: zapnutí smaže vlastní hodnoty karty a karta se okamžitě srovná s Nastavením Vi (můj vzhled, jinak výchozí vzhled).

Přepínač má hlavní úroveň a čtyři podskupiny (Barvy, Tvar, Písmo, Efekty), takže jde přebírat třeba jen barvy a tvar zachovat vlastní.

| Skupina | Příklady tokenů | Co ovládá |
| --- | --- | --- |
| Barvy | accent-1, accent-2, accent-3, surface, text, text-muted | přechod akcentu, povrch, text |
| Stavy | status-on, status-off, status-warn, status-crit, status-unavail | barvy stavů a výstrah |
| Sklo | blur, saturate, surface-opacity, tint, noise | průhlednost a rozostření |
| Tvar | radius-card, radius-control, radius-tile, border-width, border-visible | zaoblení a okraje |
| Stín | shadow-color, shadow-blur, shadow-y, shadow-opacity, glow | stín a záře aktivního stavu |
| Písmo | font-body, font-display, font-scale, weight-title | rodina, velikost, váha |
| Rozložení | density (compact, comfortable, spacious) | odsazení a mezery |
| Pohyb | motion-enabled, motion-speed | animace |

Pravidla:

- Změna v Nastavení Vi se projeví živě na všech zařízeních bez reloadu.
- Karta ukládá do YAML jen to, co se liší od výchozího vzhledu (blok `style:`), takže je YAML čisté.
- Tokeny se cachují v prohlížeči a použijí se při prvním vykreslení, aby při načítání neblikal výchozí styl.
- Tokeny mají jednotný předponu názvu stylu, např. `--<název>-radius-card`.

## Vizuální DNA podle referenční karty

Styl je tmavé sklo s měkkým barevným přechodem. Soubor `party-glass-card.js` je závazná předloha tvaru, struktury a chování: nová karta se nepřestýluje, jen skládá stejné díly.

| Prvek | Hodnota v referenci |
| --- | --- |
| Povrch karty | přechod 160° z rgba(255,255,255,.22) přes .08 do .05, okraj 1 px rgba(255,255,255,.22), blur 22 px, saturate 140 % |
| Zaoblení | karta 28 px, dlaždice ikony 18 px, panel 18 px, posuvník 16 px, řádek seznamu 12 px |
| Stín | 0 12px 32px rgba(0,0,0,.35) a vnitřní světlý okraj 0 1px 0 rgba(255,255,255,.14) |
| Akcent | azurová #35c6ff, růžová #ff4fa3, jantarová #ffb43a (tři tokeny accent-1 až accent-3) |
| Hlavička | dlaždice ikony 56 px, název 22 px váha 650, stavový řádek 14 px s tečkou, kulatá tlačítka 40 px (⋯ a ⏻) |
| Aktivní stav | záře za ikonou s pomalou změnou odstínu (14 s), měkká akcentová záře vlevo nahoře, tlačítko ⏻ bílé |
| Kruhový ovladač | oblouk 200°, tloušťka 30, bílý střední kruh s hodnotou velikosti 34 |
| Posuvník | výška 46 px, bílý palec 16 × 46 px, tečky na pozicích předvoleb, přechod barev zleva doprava |
| Seznam předvoleb | tmavý panel rgba(10,12,20,.38), aktivní řádek bílý s akcentovou hodnotou |
| Vypnuto | oblouk 50 % průhlednosti, posuvník odbarvený; nedostupné: celá karta 55 % a nereaguje |
| Písmo | dědí z tématu HA, čísla váha 700 |

Anatomie každé karty:

1. **Hlavička:** dlaždice ikony, název, stavový řádek, tlačítka vpravo.
2. **Tělo:** hlavní ovládání (kruhový ovladač, velký posuvník, přepínač) a volitelně boční panel s předvolbami.
3. **Patři:** druhé ovládání, řádky s hodnotou a šipkou, posuvníky.
4. **Chybový stav:** chybějící entita se vypíše do karty, karta nikdy nespadne.

### Reference 2: karta světla a přehrávače

Soubor `reference/vi-karty-vzhled-2.jpg` (dodal 20. 11. 2026) je druhá závazná předloha. Platí stejně jako referenční karta. Co z ní plyne:

- **Barva stavu podle zařízení.** U světla se záře v rohu karty, tečka a slovo „Zapnuto“ barví barvou světla (teplá bílá je jantarová, barevné světlo jeho barvou). Akcentový přechod zůstává pro ovládací prvky bez vlastní barvy (režim, posuvník rychlosti).
- **Dlaždice ikony s obrázkem.** Místo ikony může být obrázek zařízení (lampa, televize). Po zapnutí za ním svítí měkká záře v barvě světla.
- **Stavový řádek:** tečka, stav, místnost, model, například „Obývák · IKEA LAUTERS — **E27 CWS**“. Poslední údaj je tučně. Druhý řádek podtitulu je dovolený (přehrávač: „Emby · 3 obrazovky · 2 online“).
- **Kruhový ovladač světla:** oblouk má přechod od světlé k barvě světla a bílý knoflík s barevným okrajem. V bílém kruhu uprostřed je hodnota („70 %“) a **malý trojúhelníkový ukazatel**, který obíhá po vnitřním okraji kruhu směrem ke knoflíku. Na koncích jsou ikony slunce (malé a velké) s popisky „Tlumené“ a „Jasné“. Ve vypnutém stavu je oblouk šedý a v kruhu je šedé „Vyp.“.
- **Segmentový přepínač „Bílá | Barva“** (bílý segment je aktivní). Vpravo je popis teploty, například „Chladnější než teplá · **3003** K“.
- **Posuvník teploty barvy:** přechod od oranžové přes krémovou k modrobílé, tečky na pozicích předvoleb a bílý palec. Světlo jen s bílou (WS) má místo přepínače nadpis „Teplota“.
- **Čip doporučení:** „☼ Doporučeno teď · **Teplá · 3000 K**“ (podle denní doby). Klepnutím se doporučení použije.
- **Řádek nastavení se šipkou:** ikona, název a hodnota s „›“, například „Po výpadku proudu · Zapnuto · Denní světlo“. Otevře výběr.
- **Předvolby světla** mají hodnotu v % nebo K. Aktivní řádek je bílý a jeho hodnota je v barvě světla.
- **Nedostupné:** celá karta je odbarvená a ztlumená, předvolby šedé, stav „Nedostupné“.
- **Nadpis sekce mimo kartu:** malá dlaždice s ikonou, nadpis a podtitul („Právě streamuje · Emby · LG OLED…“). Jde o samostatný díl.
- **Přehrávač:** panel „Právě hraje“ s plakátem (bez obsahu ikona filmu), název a popis. Pod ním seznam zařízení po řádcích: kulatá ikona, název, popis a vpravo tečka se stavem (Vyp. / Nečinné / Offline) a čas („před 8 h“).
- **Povrch:** neutrálně šedé sklo, výraznější světlý okraj, vnitřní panely tmavší. Na tmavě modrozeleném pozadí působí jako matné sklo.

### Animace

Animují se jen `transform` a `opacity` a barvy přes registrované proměnné (`@property`). `filter` se nikdy neanimuje, protože na Tab S2 způsoboval trhání.

**Omezený pohyb v systému** vypne všechny animace. **Úsporný režim** ponechá krátké přechody (do 300 ms), protože jsou levné. Vypne nekonečné animace (otáčení odstínu, ekvalizér) a záři kreslí bez rozostření.

| Kde | Animace | Délka |
|---|---|---|
| Zapnutí světla | Z ikony lampy „vyteče“ světlo: záře za dlaždicí se zvětší z 60 % na 100 % a rozsvítí. Současně se v rohu karty rozsvítí záře v barvě světla a oblouk se dokreslí od začátku k hodnotě. Číslo napočítá k cíli. | 500–700 ms |
| Vypnutí | Totéž pozpátku. Oblouk přejde do šedé a v kruhu se hodnota prolne do „Vyp.“. | 400 ms |
| Tažení jasu | Síla záře (dlaždice i roh karty) živě sleduje jas. | průběžně |
| Změna barvy nebo teploty | Záře, tečka, slovo stavu a okraj knoflíku plynule přejdou do nové barvy (`@property` color). | 300 ms |
| Ukazatel v kruhu | Trojúhelník doběhne k úhlu knoflíku s mírným dopružením. | 250 ms |
| Bílá / Barva | Bílý segment přejede pod druhý popisek. Posuvník prolne přechod teplot do duhy. | 250 ms |
| Předvolby | Bílý zvýrazňovací pruh přejede na nový řádek, neskáče. | 250 ms |
| Palec posuvníku | Při stisku se zvětší na 1,05× a zesílí se mu stín. Na předvolbě se lehce přichytí. | 120 ms |
| Čekání na HA | Do potvrzení (nejvýš 2 s) jemně pulzuje knoflík nebo hodnota. Když HA změnu odmítne, vrátí se zpět s krátkým zatřesením. | — |
| Nedostupné | Karta prolne do ztlumeného stavu. | 300 ms |
| Kulaté tlačítko | Po stisku se zmenší na 0,94×. ⏻ se při zapnutí prolne do bílé. | 100–250 ms |
| Přehrávač | Tenký pruh postupu přehrávání, malý ekvalizér u hrajícího zařízení (v úsporném režimu stojí). | průběžně |
| PC: najetí myší | Karta se zvedne o 2 px a zesílí se jí okraj. | 150 ms |

Neměnná pravidla:

- Shadow DOM, žádný vnější margin, žádná závislost na card-mod.
- Jen tokeny. Pevné hodnoty smí být jen jako výchozí hodnota samotného tokenu.
- Šířka řízená container queries: do 300 px jeden sloupec, 300 až 560 px normálně, od 560 px prostorně.
- Dotyk: plocha ovládacího prvku nejméně 44 × 44 px (reference má 40 px tlačítka, plochu je potřeba zvětšit).
- Pointer události, hodnota se odesílá po puštění, nová hodnota se drží v kartě 2 s do potvrzení ze stavu HA.
- Zpřístupnění: role a aria atributy, viditelný focus, respektování omezeného pohybu v systému.
- Všechny české texty v souboru překladu, ne přímo v kódu.

## Editor každé karty

Každá karta má vizuální editor, který se otevře ikonou tužky; YAML zůstává jako záložní cesta, ne jako jediná.

Technicky karta dodává tři věci: `static getConfigElement()` (vrací editor jako vlastní element, který dostane `setConfig` a `hass` a posílá událost `config-changed`), `static getStubConfig()` (funkční výchozí konfigurace) a zápis do `window.customCards`, aby se karta objevila v nabídce karet s náhledem. Popis rozhraní je v dokumentaci [Custom cards and more](https://contributors.home-assistant.io/frontend/custom-ui/) a [Custom card](https://developers.home-assistant.io/docs/frontend/custom-ui/custom-card/).

Sekce editoru, ve všech kartách ve stejném pořadí:

1. **Entity:** výběr s hledáním podle názvu, místnosti a ID, filtr domén, kontrola kompatibility (světlo bez barvy nenabízí výběr barvy).
2. **Obsah:** název, podtitul, ikona, zapnutí a vypnutí prvků (tlačítko ⏻, ⋯, seznam předvoleb, patřiční řádky, graf).
3. **Chování:** akce při klepnutí a podržení, potvrzovací dialog s vlastním textem, zámek proti náhodnému dotyku.
4. **Předvolby a hodnoty:** vlastní předvolby (název a hodnota), minimum, maximum a krok se berou z entity.
5. **Vzhled:** přepínač "Převzít výchozí vzhled" a podskupiny Barvy, Tvar, Písmo, Efekty. Při vlastním vzhledu jsou stejné ovládací prvky jako v Nastavení Vi a u každého je vidět hodnota z Nastavení Vi.
6. **Rozložení:** velikost (kompaktní, normální, velká), pořadí prvků, viditelnost podle velikosti obrazovky (telefon, tablet, PC).
7. **Pokročilé:** náhled YAML, reset karty, export a import nastavení.

Pravidla editoru:

- Živý náhled: karta v dialogu reaguje na každou změnu ještě před uložením.
- Zobrazuj jen to, co entita umí. Nepodporovaná volba se skryje a místo ní je krátké vysvětlení.
- Do YAML se zapisují jen odchylky od výchozího nastavení a neznámé klíče, které uživatel dopsal ručně, se zachovávají.
- Chyba v poli se vypíše u pole, ne přes celou kartu.
- Texty editoru jsou česky a anglicky podle jazyka HA.
- Editor nepoužívá vnitřní prvky HA s názvem `ha-*` (kontejnery pro výběr entit, ikon, formuláře), protože HA neslíbil, že zůstanou stejné. Výběr entit, ikon a barev se vyrobí vlastní a zabalí se do balíčku.
- Editor je ovladatelný klávesnicí a má popisky pro čtečky obrazovky.

**Vzor editoru (21. 11. 2026):** editor karty Režim je vzor pro všechny další karty; u nich se doladí jen to, co karta potřebuje navíc. Patří k němu:

- Sekce jako samostatné rámečky s ikonou v nadpisu; otevřená sekce má zvýrazněný rámeček a nadpis (`editor/editor-base.ts`, `editor-styles.ts`).
- U každého pole vpravo křížek pro vymazání, vidět vždy (u prázdného pole ztlumený).
- Předvolby: seznam s přetahováním (`editor/vi-action-list.ts`) a podmenu „‹ Zpět“ s typy hodnota posuvníku, hodnota kruhového ovladače, ovládat entitu a zobrazit stav (`editor/action-item-editor.ts`). Ukazují se jen pole, která mají pro zvolený typ smysl.
- Potvrzení u každé změny stavu jedním sdíleným polem (`editor/confirm-field.ts`): texty předvyplněné i s proměnnými ({name}, {action}) a náhled pod polem.
- Ťuknutí a podržení u každé klikací části karty (`tap_action`, `hold_action` jako v HA): sdílené díly `core/actions.ts`, `parts/press.ts` a pole `editor/action-field.ts`; v Chování výběr části karty a pod ním obě akce.
- Vzhled posuvníků, kruhového ovladače a jeho středu: galerie vzhledů a vlastní úpravy (`editor/control-settings.ts`), v editoru karty ve Vzhledu („Posuvníky: převzít výchozí“).

### Potvrzení zapnutí a vypnutí (požadavek uživatele, 20. 11. 2026)

Každá karta s vypínačem (⏻, velký vypínač, zámek, brána…) umí potvrzení zvlášť pro zapnutí a pro vypnutí, s vlastním textem.

**V editoru, sekce Chování:**

- Segmentový přepínač **Potvrzení: Ne | Při zapnutí | Při vypnutí | Vždy**.
- Podle volby se ukáže jedno nebo dvě textová pole: **Text při zapnutí** a **Text při vypnutí**. Prázdné pole použije výchozí text „Opravdu zapnout {name}?“ nebo „Opravdu vypnout {name}?“ podle jazyka.
- V textu jde použít **{name}** (název karty) a **{state}** (aktuální stav). Pod polem je živý náhled výsledné věty.

**V YAML** se zapíše jen to, co je zapnuté:

```yaml
confirm:
  turn_on: "Opravdu si přejete ZAPNOUT {name}?"   # vlastní text
  turn_off: true                                  # výchozí text
```

**Potvrzovací dialog** je sdílený díl ve stylu Vi, ne prvek HA:
- Má tlačítka Zrušit a Potvrdit. Výchozí volba je Zrušit, Esc zavře dialog a fokus se vrátí na vypínač.
- U vypnutí je tlačítko Potvrdit zvýrazněné barvou stavu, u nebezpečných akcí (zámek, brána) barvou výstrahy.

## Postup návrhu karty: průzkum a jen to potřebné

Rozhodnutí uživatele z 21. 11. 2026. Autor nemá všechny spotřebiče, proto každý návrh stojí na průzkumu podobných karet a toho, co si uživatelé upravují.

1. **Průzkum** do `docs/vyzkum/<karta>.md` se zdroji:
   - recenze a vlákna na fóru HA
   - GitHub issues a diskuse u podobných karet (Mushroom, Bubble Card, button-card, tile karta HA, mini-graph a další)
   - časté úpravy přes card-mod

   Výstupem je seznam: co uživatelé chtějí ve výchozím stavu, co chtějí volitelně a co je otravuje.
2. **Výchozí karta ukazuje jen to, co je potřeba.** Všechno ostatní jde zapnout v editoru nebo přes `elements:`. Pravidla napříč kartami:
   - Tlačítko ⋯ je skryté. Podrobnosti entity otevře klepnutí na ikonu nebo název.
   - Předvoleb je tolik, kolik uživatel nastaví. Výchozí počet je co nejmenší rozumný (u Režimu tři).
3. **Zjednodušená podoba každé karty** (rozhodnutí uživatele, 21. 11. 2026). Ne každý chce vysoké nebo široké karty.
   - Volba `layout: compact` v YAML a v editoru, sekce Rozložení: „Normální | Zjednodušená“.
   - Zjednodušená karta má hlavičku a nejdůležitější ovládání ve štíhlé podobě. Velké prvky se nahradí menšími (kruhový ovladač posuvníkem) a doplňky zmizí (předvolby, panely, čipy, řádky nastavení).
   - Zachovává styl, stavy, potvrzení a přizpůsobení (`style:`, `css:`, `elements:`).
   - Každý návrh karty ukazuje obě podoby.
4. **Předvedení:**
   - snímky z ukázkové stránky ve všech stavech a šířkách, normální i zjednodušená podoba
   - proč karta vypadá ve výchozím stavu takto
   - co by uživatel mohl chtít a jak to přidá nebo upraví (editor, `elements:`, `style:`, `css:`)

## Přizpůsobení karet (vizuální nastavení i YAML)

Rychlé věci se nastavují vizuálně: výchozí vzhled v Nastavení Vi, vlastní vzhled a rozložení v editoru karty. Pokročilí uživatelé mají tři úrovně přizpůsobení v YAML. Žádná z nich nepotřebuje card-mod.

1. **Tokeny karty (`style:`)** mění barvy, velikosti, zaoblení, písmo a efekty jen pro jednu kartu. Jsou to stejné tokeny jako v Nastavení Vi, bez předpony `--vi-`. Platí jen při vypnutém „Převzít výchozí vzhled“ (u skupiny, do které token patří).
   ```yaml
   style:
     color-accent-2: "#ff7a00"
     font-size-title: 26px
     size-tile: 64px
   ```
2. **Prvky karty (`elements:`)** umí u každého prvku skrýt nebo ukázat, změnit text a ikonu a určit pořadí. Volby jsou stejné jako v editoru, sekce Obsah a Rozložení.
   ```yaml
   elements:
     more_button: false
     presets: { position: left }
     slider: { label: "Rychlost", icon: mdi:speedometer }
   ```
3. **Vlastní CSS (`css:`)** posune, zvětší nebo přebarví cokoli. Píše se proti **stálým názvům částí**, které jsou u každé karty zdokumentované a mezi verzemi se nemění (stejné pravidlo jako u klíčů konfigurace). Části mají i atribut `part`, takže je jde stylovat z vlastního motivu přes `::part()`.
   ```yaml
   css: |
     .title { font-size: 28px; letter-spacing: 0; }
     .tile  { transform: translateY(4px); }
     .dial  { max-width: 200px; }
   ```
   - CSS se vloží jen do této karty, přes `adoptedStyleSheets`, bez HTML.
   - `@import` a adresy `url(http…)` se zahodí (žádné požadavky na internet).
   - Vlastní CSS se použije až po stylu karty, takže vyhrává.

### Rozsahy hodnot tokenů (schválil 21. 11. 2026: „dovolit i drobné prvky, ale ne moc“)

Ruční úprava nesmí kartu rozbít, drobné prvky jsou ale dovolené. Rozsahy platí stejně pro Nastavení Vi, editor karty i `style:` v YAML. Kód je v `frontend/src/tokens/limits.ts`.

- **Hodnota mimo rozsah se nezahodí, ale posune na nejbližší mez.** Například `size-slider: 1px` dá 12 px. V konzoli prohlížeče je varování a v editoru u pole bude upozornění „Upraveno na 12 px (rozsah 12–72 px)“.
- **Rozměry jsou v `px`.** Číslo bez jednotky se bere jako px. Jiné jednotky a nesmysly (`2em`, `abc`) se zahodí a platí hodnota z vyšší vrstvy.
- **Dotyková plocha je vždy aspoň 44 px**, i u tenkého posuvníku nebo malého tlačítka. Neviditelná plocha se zvětší a vystředí sama. `size-touch` nejde pod 44 px.
- **Barvy:** jakákoli platná barva CSS. Když text na povrchu nedosáhne kontrastu 4,5 : 1, editor i Nastavení Vi upozorní, ale změnu nezakáží.
- **Ovladače** v Nastavení Vi a v editoru se dají posunout jen v rozsahu.
- **Řádky seznamu předvoleb** smí být nižší než 44 px, nejméně 24 px. Leží těsně pod sebou a odpovídají WCAG 2.2 AA, cíl je aspoň 24 px.

| Tokeny | Rozsah |
|---|---|
| `size-slider` | 12–72 px |
| `size-thumb` | 6–32 px |
| `size-tile` | 32–96 px, `size-tile-small` 28–80 px |
| `size-button` | 24–64 px |
| `size-touch` | 44–72 px |
| `size-icon` | 12–48 px, `size-button-icon` 12–40 px, `size-end-icon` 10–32 px |
| `size-dial-max` | 120–400 px |
| `size-preset-row` | 24–64 px |
| `size-dot` | 4–16 px, `size-tick` 2–10 px |
| `font-size-title` | 12–40 px (malý 11–36 px, velký 12–48 px) |
| `font-size-body`, `font-size-status` | 10–24 px |
| `font-size-small`, `font-size-caption` | 9–18 px |
| `font-size-value` | 16–64 px, `font-size-unit` 9–32 px |
| `font-weight-*` | 300–900 |
| `radius-*`, `space-*` | 0–48 px |
| `border-width` | 0–4 px, `focus-width` 1–4 px |
| `glass-blur` | 0–40 px, `glass-saturate` 100–200 % |
| `opacity-unavail` | 0,2–1, `glow-*opacity` 0–1 |
| `motion-*` (délky) | 0–2 s, `motion-glow-duration` 4–60 s |
| `color-*`, `status-*` | platná barva |
| stíny, písmo, křivka pohybu | volný text bez znaků `; { } < >` |

**Palety (fáze 3):** paleta je sada barevných tokenů, které k sobě ladí: akcenty, povrch skla, **tmavý panel předvoleb (`color-panel`)**, text, okraje a stavy. Výběrem palety se změní všechny najednou. Každý z nich jde dál přepsat v Mém vzhledu, ve vlastním vzhledu karty i v `style:`.

**Dokumentace pro uživatele** (část „Hotovo“ každé karty):
- `docs/karty/<typ>.md` obsahuje popis karty, snímky, ukázkové YAML a tabulku všech voleb (název, typ, výchozí hodnota, popis). Dále tabulku **stálých názvů částí** pro `css:` s náčrtem karty, kde je která část, a seznam tokenů, které karta používá.
- `docs/prizpusobeni.md` je společný návod: tři úrovně přizpůsobení, všechny tokeny s výchozími hodnotami, vzorové recepty (větší písmo pro tablet, jiná barva jen pro jednu kartu, skrytí tlačítka ⋯, posunutí ikony) a přechod z card-mod.
- README odkazuje na oba dokumenty. Dokumentace je česky i anglicky.

## Nastavení Vi: styl celého HA

Nastavení Vi je jedna stránka v postranním menu (položka Vi), kde se mění vzhled všech karet najednou: vlevo ovládací prvky, vpravo živý náhled na ukázkových kartách ve třech velikostech (telefon, tablet, PC).

Rozložení panelu Vi:

- **Horní lišta:** přepínač rozsahu (celý dům, tento prohlížeč, profil), Zpět, Znovu, Porovnat s předchozím, Uložit.
- **Levá část:** skupiny nastavení s hledáním, režimy Jednoduchý a Pokročilý.
- **Pravá část:** živý náhled; změna se jinde projeví až po uložení, v náhledu hned.

### 1. Barevné sady

- **Palety (stav 21. 11. 2026, kód `tokens/palettes.ts`):** 68 palet v osmi skupinách, seřazených od tmavých ke světlým: Tmavé sklo, Vesmírné, Espresso, Mléčné, Zemité, Pastelové, Světlé, Světlé barevné.
  - Světlých podkladů je o něco víc než tmavých. Mléčných je víc, Espresso je zúžené (přání uživatele).
  - V každé skupině je první základní paleta a pak následují palety podle barevného kruhu.
  - Každá paleta má vlastní název. Původní seznam „zhruba dvanáct“ je nahrazený tímto stavem.
- **Úprava vybrané palety:** po výběru palety zůstanou všechny její hodnoty předvyplněné. Kromě hlavních barev jsou to i povrch skla, dráha posuvníku, okraje a další. Uživatel upraví jen detail, ostatní zůstane podle palety. Platí v editoru karty i v Nastavení Vi, kde se po výběru palety nastavení výchozího vzhledu předvyplní její hodnotami.
- Vlastní sada: tři akcenty (přechod), povrch, text, barvy stavů; generátor celé palety z jedné barvy; výběr barev z obrázku pozadí.
- Režim: tmavý, světlý, podle systému, podle slunce (`sun.sun`), podle času.
- Kontrola kontrastu s varováním pod úrovní WCAG AA.
- Barvy podle typu entity (světla jantarová, topení červená, bezpečnost zelená), jde vypnout.

### 2. Povrch a sklo

- Styl povrchu: sklo, matné sklo, plný, plochý.
- Průhlednost, rozostření, sytost, odstín, jemný šum, vnitřní světlý okraj zap a vyp.
- Pozadí dashboardu: barva, přechod nebo obrázek, ztmavení a rozostření, jiné pozadí podle místnosti a podle dne a noci.
- Režim nízkého výkonu: vypne rozostření pro slabé tablety.

### 3. Tvar

- Okraj karty: žádný, jemný, výrazný; šířka, průhlednost, barva (neutrální nebo akcent).
- Okraj ovládacích prvků (vypínače, tlačítka): žádný, tenký, silný.
- Zaoblení karty, ovládacích prvků a dlaždice ikony (0 až 40 px) a rychlé předvolby Hranatý, Jemný, Oblý, Pilulka.
- Tvar dlaždice ikony: čtverec, zaoblený čtverec, kruh.
- Hustota: kompaktní, normální, prostorná.

### 4. Stín a záře

- Stín pod kartami zap a vyp; barva, průhlednost, rozostření, velikost, posun X a Y; úrovně Plochý, Nízký, Střední, Vysoký.
- Záře aktivního stavu: intenzita, barva podle akcentu, animace zap a vyp.

### 5. Písmo

- Rodina zvlášť pro text a pro nadpisy (systémové, Inter, Manrope, Poppins, patkové nadpisy, neproporcionální číslice). Písma jsou součástí balíčku, nic se nestahuje z internetu.
- Měřítko písma 80 až 130 %, velikost názvu karty, velikost čísel, váha, prostrkání, tabulkové číslice.
- Velká písmena u malých popisků zap a vyp.

### 6. Ovládací prvky

- Styl posuvníku (pilulka, tenká linka, oblouk), tvar palce, tečky předvoleb.
- Styl přepínače, tlačítek a kruhového ovladače (nebo místo něj posuvník).
- Předvolby jako seznam nebo jako čipy.
- Velikost dotykových ploch: normální, velké pro nástěnný tablet.
- Potvrzovací dialogy pro citlivé akce (zámky, brány, garáž) zap a vyp pro všechny karty, vibrace při dotyku.

### 7. Pohyb

- Animace zap a vyp, rychlost (pomalá, normální, rychlá), respektování omezeného pohybu v systému, animace záře ikony, přechody mezi stránkami.

### 8. Rozložení a zařízení

- Profily: tento prohlížeč, uživatel, zařízení (nástěnný tablet).
- Hranice šířek pro telefon, tablet a PC (výchozí 600 a 1280 px, jde upravit).
- Režim nástěnného tabletu: velké dotykové plochy, hodiny, ochrana proti vypálení (jemný posun, ztlumení v noci), návrat na úvodní stránku po nečinnosti.
- Navigace: boční menu, spodní lišta pro telefon, skrytá.

### 9. Ikony, jazyk a jednotky

- Styl dlaždice ikony (akcent, podle stavu, neutrální), velikost ikon.
- Jazyk podle HA nebo vlastní, formát času, jednotky teploty.

### 10. Obrázky místností

- Správa obrázků (nahrání, ořez, varianty den a noc), přiřazení k místnosti.

### 11. Správa

- Export a import nastavení (JSON), sdílení vlastní sady, historie změn s vrácením, reset skupiny nebo všeho.
- Přehled karet: kolik jich převzalo výchozí vzhled, které mají vlastní, tlačítko Vrátit všechny k výchozímu.
- Oprávnění: změny pro celý dům jen správce, osobní profil si může změnit každý.
- Diagnostika: verze, test výkonu, test kontrastu, test na hranicích šířek.

### 12. Dosah na vestavěné prvky HA

- **Úroveň 1, výchozí:** jen karty tohoto stylu, bezpečné.
- **Úroveň 2:** tokeny se mapují na proměnné tématu HA, takže se přebarví i postranní menu, hlavička a vestavěné karty.
- **Úroveň 3:** hluboká úprava cizích prvků, experimentální a ve výchozím stavu vypnutá, protože se při aktualizacích HA snadno rozbije.

**Rozhodnutí uživatele (21. 11. 2026): celé HA má vypadat jako Vi.** První verze proto obsahuje:
- **Úroveň 2:**
  - Téma HA vytvořené z tokenů a aktuální palety: pozadí (přechod nebo fotka), postranní menu, horní lišta, barvy, písmo, dialogy, okna podrobností a vestavěné karty.
  - Mění se samo se změnou v Nastavení Vi a jde vypnout jedním přepínačem.
- **Karty Navigace** (pruh s ikonami a popisky na PC a tabletu, lišta dole na telefonu, menu HA lze skrýt) a **Hodiny a hlavička** (datum, velký nadpis, čipy). Dashboard tak může vypadat jako jeden celek.
- Úroveň 3 v první verzi není.

### 13. Sklo i pro ostatní karty (Mushroom, tile, vestavěné…)

Rozhodnutí uživatele z 21. 11. 2026. Vi nastaví proměnné, které tyto karty samy čtou: povrch, rozostření, zaoblení, okraj a stín. Ovládání a rozložení karet se nemění. Karty s vlastním card-mod si svůj vzhled nechají.

1. **Globálně:** přepínač v Nastavení Vi, ve výchozím stavu vypnuto.
2. **Po dashboardech:** výběr dashboardů, na kterých se sklo použije.
3. **U jednotlivé karty:** karta **„Vi obal“**, do které se vloží libovolná karta. Má volbu „Sklo: podle Vi / zapnuto / vypnuto“ a mění jen povrch, zaoblení, okraj a stín.

### 14. Záře kolem karty a stín karty

Rozhodnutí uživatele z 21. 11. 2026, vzor je v jeho příkladu s červenou září.
- **Záře kolem karty** kopíruje okraj karty včetně zaoblení v rozích. Nastavuje se globálně v Nastavení Vi i u každé karty v sekci Vzhled → Efekty:
  - zapnuto nebo vypnuto
  - kdy svítí: vždy, jen když je zapnuto, nebo při výstraze z vybrané entity
  - barva (výběr nebo z palety)
  - šířka a intenzita
  - animace: žádná, pulzování nebo dýchání, s rychlostí
- **Úsporný režim** animaci zastaví. Animuje se jen průhlednost vrstvy se září, ne samotný stín.
- **Stín karty** jde zadat kódem (`0 12px 32px rgba(…)`) i výběrem: barva, rozostření, posun a intenzita. Obě cesty jsou propojené.

### 15. Ikony

Rozhodnutí uživatele z 21. 11. 2026.
- **Kreslené ikony Vi** podle tvaru výrobku. Řady výrobků (Philips Hue, IKEA, Nanoleaf…) jsou pojmenované podle modelu. Ikony `mdi:`, `hue:` (Hass Hue Icons) a `phu:` (custom-brand-icons) se převádějí samy. Cizí kresby se nekopírují (Hass Hue Icons má licenci jen pro osobní použití).
- **Spoje dílů bez mezer** (7. 12. 2026): kde na sebe díly navazují (trubka a tělo, nožka a nádrž, motor a spirála čerpadla, závit a sklo), nesmí mezi nimi prosvítat pozadí. Navazující díl sahá pod sousední (kreslí se dřív a končí uvnitř něj), takže hranu spoje tvoří vždy jen horní díl. Zaoblený roh nikdy nekončí na hraně jiného dílu a díly se nedotýkají jen hranou nebo bodem (kruh na rovné trubce dostane hrdlo). Vzor: ventil (`water-valve`), oběhové čerpadlo Grundfos. Kontrola: `npm run joints` (při běžícím `npm run demo`) najde nové klínky pozadí; záměrné mezery (žebra, lopatky, vločka) jsou v `scripts/icon-joints-ok.json`.
- **Světlo z ikony:** výchozí teplá bílá (token `color-lamp`), intenzita podle jasu žárovky (nejméně 3 %). Volitelně barva podle žárovky (RGB, odstín, teplota bílé).
- **Nastavení (skupina Ikony)** v Nastavení Vi i v editoru karty (Vzhled → Ikony, s přepínačem Převzít výchozí vzhled):
  - tvar dlaždice: zaoblená, kruh, hranatá, bez dlaždice
  - styl: Vi nebo klasické
  - barva světla: teplá bílá nebo podle žárovky
  - animace zapnuto nebo vypnuto
  - zaoblení, velikost dlaždice, velikost ikony v dlaždici, barva a okraj dlaždice, záře za ikonou, barva a síla světla
- **Výběr ikony** zůstává v sekci Obsah (co karta ovládá); jak ikony vypadají, patří do Vzhledu.
- **Obecné ikony v mnoha variantách (21. 11. 2026, podle jeho fotek):** několik druhů od každého typu svítidla, například lampy se stínidlem, trojnožkou nebo ramenem, lineární závěsné světlo, LED pásek do S. Dál designové filamentové žárovky (globe, trubka, spirálové vlákno) a ikony pro všechny běžné spotřebiče a entity.

**Vzhled panelu (21. 11. 2026):** současný panel je předběžný. Výsledný panel má vypadat jako karty Vi: skleněné bloky, náhledy u každé volby a živý náhled karet. Ne jen seznam vypínačů s popisky. Bude se ladit.

## Katalog karet

Nejdřív se staví 13 karet priority 1, které pokryjí většinu domu včetnì univerzální karty pro libovolnou entitu. Priorita 2 a 3 přibývá podle potřeby; pořadí vychází ze zařízení, která máš doma (světla, pergola, bazén, tepelné čerpadlo, zámek, garáž, přehrávače).

| Karta | Pro co | Hlavní ovládání | Priorita |
| --- | --- | --- | --- |
| Světlo | light, skupiny světel | kruhový ovladač jasu, teplota bílé, barva, scény | 1 |
| Přepínač | switch, input\_boolean, automation | velký vypínač, stav, volitelný časovač | 1 |
| Režim se dvěma ovladači | input\_boolean a dva input\_number (párty mód, větrání, bazén) | vypínač, kruhový ovladač, posuvník, předvolby | 1 |
| Rolety a pergola | cover (rolety, lamely, markýzy) | poloha, náklon, otevřít, zavřít, stop, předvolby | 1 |
| Zámek | lock | zamknout a odemknout s potvrzením, barvy stavů | 1 |
| Brána a garáž | cover a senzor otevřeno | otevřít a zavřít s potvrzením, stavy otevírá a zavírá | 1 |
| Klima a topení | climate, water\_heater | kruhový termóstat, režimy, předvolby, vlhkost | 1 |
| Senzor | sensor, binary\_sensor | hodnota, mini graf, min a max, barvy podle prahu | 1 |
| Scény a skripty | scene, script, button | mřížka dlaždic na jedno klepnutí | 1 |
| Přehrávač | media\_player (TV, Emby) | přehrávání, hlasitost, zdroje, Pávě hraje | 1 |
| Počasí | weather, sun | aktuální stav, předpověď, den a noc | 1 |
| Místnost | area | fotka, čipy světel a teploty, odkaz na detail | 1 |
| Univerzální karta | libovolná entita | sáma vybere vzhled podle domény | 1 |
| Navigace | postranní a spodní lišta | odkazy na stránky, tablet a telefon | 2 |
| Obrazová místnost | fotka místnosti nebo domu | vrstvy světel, den a noc, překryv počasí | 2 |
| Kamera | camera | náhled, živý obraz, události, PTZ | 2 |
| Alarm | alarm\_control\_panel | režimy, klávesnice kódu | 2 |
| Energie | senzory výkonu a spotřeby | tok energie, dnešní cena, graf cen | 2 |
| Ventilátor a odvlhčovač | fan, humidifier | rychlosti, režimy, časovač | 2 |
| Robotický vysavač | vacuum | start, dok, místnosti | 2 |
| Bazén | filtrace, topení, teploty | stav, plán, teploty | 2 |
| Tepelné čerpadlo | senzory a nastavení Tecomat | stav, režim, ekvitermní křivka | 2 |
| Osoba | person, device\_tracker | kdo je doma, kde | 2 |
| Kalendář a svoz odpadu | calendar | nejbližší události | 2 |
| Hodiny a hlavička | čas, datum, pozdrav | nástěnný tablet | 2 |
| Graf historie | sensor | čára, sloupce, období | 2 |
| Seznam úkolů | todo | položky, přidání | 3 |
| Časovač | timer | odpočet, start, pauza | 3 |
| Baterie a zdraví | baterie, nedostupná zařízení | přehled slabých baterií | 3 |
| Aktualizace | update | dostupné aktualizace | 3 |
| Spotřebiče | pračka, sušička | zbývající čas, stav cyklu | 3 |
| Zavlažování | valve, switch | zóny, plán | 3 |
| Nabíječka auta | EV | stav, výkon, plán | 3 |
| 3D tiskárna | senzory tiskárny | postup, teploty, kamera | 3 |
| Upozornění | persistent\_notification, události | seznam s akcemi | 3 |
| Text a nadpis | markdown | sekce a poznámky | 3 |

Stavební díly, ze kterých se karty skládají (jedna sdílená knihovna, nová karta nic nekopíruje):

- Povrch skla, hlavička, kulaté tlačítko, dlaždice ikony, stavová tečka.
- Kruhový ovladač, posuvník, seznam předvoleb, čipy, segmentovaný přepínač.
- Mini graf, barevné vzorky, potvrzovací dialog, hlášení.
- Výběr entity, výběr ikony, výběr barvy (pro editor i Nastavení Vi).

Celek doplňuje **strategie dashboardu**, která jedním klikáním vytvoří celý dashboard podle místností z karet tohoto stylu.

## Architektura a distribuce

Doporučuji jednu integraci v jednom repozitáři: nese karty, Nastavení Vi i úložiště nastavení a instaluje se jedním klikáním. Dvě oddělené instalace (karty zvlášť, integrace zvlášť) by znamenaly dvě verze, které se rozejdou.

&#91;embedded content: architektura · prohlížeč, integrace, jádro HA\]

Karty, Nastavení Vi a motor tokenů běží v prohlížeči, integrace drží nastavení a rozesílá změny, vše stojí na jádru HA.

Proč jedna integrace:

- Nastavení Vi potřebuje místo, kam zapsat globální nastavení, a cestu, jak změny rozeslat na všechna zařízení. To umí integrace v Pythonu, ne samotná karta.
- Stejně je postavený [Fluvy](https://community.home-assistant.io/t/fluvy-a-premium-theme-and-card-library-for-home-assistant/1026602): integrace přidá panel do postranního menu, načte styl na každé stránce a nainstaluje téma.
- Čistě dashboardový balíček (jen JavaScript) by uměl uložit nastavení jen v prohlížeči nebo v pomocných entitách, nikoli čiste a spolehlivě pro celý dům.

Rozdělení práce:

- **Úložiště:** soubor v `.storage` přes pomocníka HA Store, s verzí schématu a migrací.
- **API:** příkazy přes websocket pro čtení, zápis a odběr změn; zápis globálních hodnot jen správce.
- **Doručení:** integrace zpřístupní sestavený balíček JavaScriptu a načte ho na každé stránce.
- **Tokeny:** skript nastavuje proměnné na kořenovém prvku a mapuje je na proměnné tématu HA.

Pravidla Marketplace, která platí pro vydaní (zdroje na konci dokumentu):

- Repozitář je veřejný na GitHubu a obsahuje `hacs.json`. Marketplace instaluje první složku v `custom_components/`, manifest musí mít `version` a `issue_tracker`.
- Marketplace nic nesestavuje: uživatel dostane přesně ten soubor, který je ve vydání. Sestavit se tedy musí v GitHub Action a přiložit k vydání, knihovny (např. Lit) se zabalí dovnitř.
- Kdyby se karty vydávaly zvlášť, je dashboardový balíček jeden soubor JavaScriptu pojmenovaný podle repozitáře, a dva repozitáře se stejným názvem vedle sebe nainstalovat nelze. Proto je název repozitáře jedinečný.
- README musí mít snímky obrazovky (katalog to kontroluje), živé demo na vlastní stránce se doporučuje.
- Změny v jádře HA mohou integraci rozbít: testovat proti beta verzi a v `hacs.json` nastavit nejnižší podporovanou verzi HA.

Ověřit hned na začátku (technické sondy, každá maximálně den práce):

1. Tokeny nastavené skriptem přežijí změnu tématu HA a přechod mezi dashboardy.
2. Integrace nainstalovaná přes Marketplace na Docker instalaci sáma načte JavaScript a zaregistruje panel Vi.
3. Websocket posílá změnu z Nastavení Vi na ostatní otevřená zařízení bez reloadu a zápis odmítne ne-správce.
4. Editor karty funguje s vlastními výběry entit a ikon a posílá `config-changed`.
5. Rozostření (`backdrop-filter`) běží plynule na nejslabším nástěnném tabletu.

## Responzivita, přístupnost, výkon, jazyky

Telefon, tablet i PC se řeší od první karty, ne dodatečně. Pravidlo: karta reaguje na šířku svého místa (container queries), dashboard reaguje na šířku obrazovky.

| Zařízení | Šířka | Navigace | Charakter |
| --- | --- | --- | --- |
| Telefon | do 600 px | spodní lišta | jeden sloupec, velké dotykové plochy, čipy místo seznamů |
| Tablet | 601 až 1279 px | postranní menu nebo lišta | dva až tři sloupce, plnošírkové karty místností |
| PC | 1280 px a víc | postranní menu | více sloupců, hustší rozložení, myš a klávesnice |
| Nástěnný tablet | podle zařízení | bez navigace nebo skrytá | velké čísla, hodiny, ochrana proti vypálení, návrat domů po nečinnosti |

Hranice jsou výchozí a upravují se v Nastavení Vi. Dashboardy se skládají v zobrazení Sekce, kde jde podle velikosti obrazovky určit, co se zobrazí.

Přístupnost:

- Kontrast textu aspoň 4,5 : 1 (WCAG AA), Nastavení Vi varuje u vlastních barev.
- Dotyková plocha aspoň 44 × 44 px, na nástěnném tabletu větší.
- Role a popisky pro čtečky obrazovky, viditelný focus, ovládání klávesnicí u kruhového ovladače i posuvníku.
- Stav nikdy jen barvou: vždy i text nebo ikona.
- Omezený pohyb v systému vypne animace.

Výkon:

- Rozostření je nejdražší efekt. Režim nízkého výkonu ho nahradí plným povrchem, případně se zapne sám na slabších zařízeních.
- **Zásada úsporného režimu (rozhodnutí uživatele, 20. 11. 2026): úspora vypíná efekty, ne styl.**
  - Plný vzhled je výchozí. Zařízení s dostatečným výkonem se úsporný režim nikdy netýká.
  - Úsporný režim se zapne jen na zařízení, které změřeně nestačí. Uživatel ho může pro své zařízení zapnout nebo vypnout ručně. Volby jsou česky Auto / Plný režim / Úsporný režim, anglicky Auto / Full mode / Low mode.
  - Zůstává vždy: tvary a zaoblení, akcentový přechod, okraje a světlý vnitřní okraj, stíny, písmo, rozložení, ovládací prvky a stavy.
  - Mění se jen drahé efekty, a to na co nejpodobnější levnou náhradu: skutečné rozostření nahradí „malované sklo“ (poloprůhledný tónovaný přechod se stejným okrajem a odleskem) a pohyblivá záře se zastaví na místě.
  - Úsporný vzhled se schvaluje podle snímků vedle plného vzhledu. Karta musí být na první pohled stejný styl.
- Při změně stavu se překreslí jen změněná hodnota, ne celá karta.
- Celý balíček má rozpočet velikosti (např. do 250 kB komprimovaně) a žádné vnější požadavky: písma, ikony i obrázky jsou uvnitř.
- Bez cloudu a telemetrie, vzhled funguje i bez internetu.

Podporované prohlížeče (nejnižší hranice Chromium 119):

- Vi musí plně fungovat v **Chromium 119**. Je to prohlížeč nejslabšího podporovaného zařízení, tabletu Samsung Galaxy Tab S2 (SM-T810, Android 7). Aplikace HA tam jako WebView používá Chrome 119.0.6045.193.
- Cíl sestavení (Vite/esbuild, Lit) je `chrome119`. Výstup nesmí obsahovat syntaxi, kterou Chrome 119 nezná.
- CSS a JS funkce novější než Chrome 119 se nepoužívají. Výjimkou je funkce se záložním řešením, které na starém zařízení tiše vypadne a vzhled ani ovládání nerozbije. Jde například o vnořené CSS bez `&` (Chrome 120), anchor positioning (125), `light-dark()` (123), relativní syntaxi barev (122), metody `Set` jako `union` (122), iterator helpers (122) a `Array.fromAsync` (121).
- Použít se dají například container queries, `:has()`, `color-mix()`, vnořené CSS s `&`, `@property`, `backdrop-filter`, `popover` a `@scope` (Chrome 118).
- Testy obsahují automatickou kontrolu (browserslist `chrome >= 119` pro lint JS i CSS), která na novější funkce upozorní.
- Tablet Galaxy Tab S2 je zároveň měřítkem pro režim nízkého výkonu (sonda 5).

Zařízení pro testování:

| Zařízení | Role |
| --- | --- |
| Samsung Galaxy S23+ (SM-S916B/DS) | hlavní telefon |
| Samsung Galaxy Tab S2 (SM-T810, 2015, Android 7, Chrome 119) | nejslabší podporované zařízení, nástěnný tablet |
| HP Omen 17 (i9-13900HX, RTX 4090, 2560 × 1440) | PC rozložení |

Výkon skla závisí na zařízení s prohlížečem, ne na serveru HA.

Jazyky:

- Začínat češtinou a angličtinou, každý text pod klíčem v souboru překladu; další jazyky přidá komunita.
- Jazyk se bere z HA, v Nastavení Vi jde přepsat.
- Formát času, data a jednotky podle nastavení HA.

## Kvalita, testování, verzování a migrace

Každá karta je hotová až po splnění stejného kontrolního seznamu, a právě ten seznam patří do každého zadání.

Kontrolní seznam karty:

- [ ] Vzhled odpovídá reference: snímky v šířkách 280, 380 a 640 px a ve stavech zapnuto, vypnuto, nedostupné, chybějící entita.
- [ ] Jen tokeny: žádná pevná barva ani rozměr mimo výchozí hodnoty tokenů.
- [ ] Editor se otevře tužkou, má všech sedm sekcí, živý náhled a čistý YAML.
- [ ] Přepínač Převzít výchozí vzhled funguje v obou směrech a zapnutí smaže vlastní hodnoty.
- [ ] Změna v Nastavení Vi se na kartě projeví živě bez reloadu.
- [ ] Dotyk, klávesnice, popisky a kontrast splňují pravidla přístupnosti.
- [ ] Všechny texty jsou v souboru překladu (česky a anglicky).
- [ ] Stav unavailable, unknown a chybějící atribut nezpůsobí chybu.
- [ ] Test se simulovaným `hass` ověřuje, že se volá správná služba se správnými parametry.
- [ ] README má snímky, příklad YAML a seznam voleb; velikost balíčku je v rozpočtu.

Testovací zázemí:

- **Headless prohlížeč (Playwright)** se simulovaným `hass`, snímky na třech šířkách, tmavý a světlý režim, porovnání s předchozími snímky. Takto byla ověřena referenční karta.
- **Jednotkové testy logiky:** pořadí tokenů, zaokrouhlování hodnot, přepočet úhlu ovladače.
- **Testovací instance HA:** druhý kontejner v Portaineru na jiném portu s vlastní konfigurací, nikdy ne ostře na domě.
- **Sestavení:** TypeScript, jeden balíček, kontrola velikosti v CI.
- **CI na GitHubu:** lint, typy, testy, validace HACS, hassfest, sestavení, vydání s přiloženým souborem.

Verzování a migrace:

- Semver. Klíče v konfiguraci karty se nepřejmenovávají, starý klíč zůstává jako alias minimálně dvě hlavní verze.
- Uložené nastavení má číslo schématu a migraci při načtení, před migrací se vytvoří záloha.
- Každé vydání má changelog. HA vychází měsíčně, proto se testýje proti beta verzi.

Bezpečnost a soukromí:

- Zápis globálních hodnot jen pro správce.
- Importovaný JSON se ověří podle schématu, žádný `eval` ani vkládané skripty.
- Žádná telemetrie a žádné vzdálené požadavky.

## Šablona promptu pro nový chat nebo Claude Code

Prompt se skládá z pevné části, která je stejná pro každou kartu, a z proměnné části, která zadává jednu konkrétní kartu. Pevná část se vkládá jednou do Projektu nebo do souboru `CLAUDE.md`, ne do každého chatu.

| Část promptu | Co musí obsahovat | Druh |
| --- | --- | --- |
| 1. Cíl a prostředí | název stylu, HA 2026.11+, Docker, distribuce přes Marketplace | pevná |
| 2. Slovník | Nastavení Vi, Výchozí vzhled, Vlastní vzhled, Převzít výchozí vzhled | pevná |
| 3. Vizuální DNA | tabulka hodnot a odkaz na referenční kartu, kterou se nemění | pevná |
| 4. Tokeny a pořadí | názvy tokenů, čtyři úrovně priority, pravidlo "žádné pevné hodnoty" | pevná |
| 5. Anatomie karty | hlavička, tělo, patní řádky, chybový stav, sdílené stavební díly | pevná |
| 6. Editor | sedm sekcí editoru a jeho pravidla | pevná |
| 7. Technická pravidla | Shadow DOM, container queries, přístupnost, překlady, žádné vnější závislosti | pevná |
| 8. Entity a služby | skutečná ID entit, čtené atributy, volané služby | proměnná |
| 9. Ovládání a předvolby | co se čím nastavuje, hodnoty předvoleb, potvrzení akcí | proměnná |
| 10. Stavy a barvy | vzhled každého stavu | proměnná |
| 11. Volby v editoru | co jde zapnout a vypnout, výchozí hodnoty | proměnná |
| 12. Texty a okrajové případy | české a anglické texty, nedostupné a chybějící hodnoty | proměnná |
| 13. Výstup a hotovo | soubory, snímky, testy, kontrolní seznam z kapitoly Kvalita | pevná |
| 14. Pravidlo dotazů | nejvýše tři otázky, jinak rozumný předpoklad napsat | pevná |

Pevná část (vložit do Instructions Projektu nebo do `CLAUDE.md`):

```markdown
# Kontext: styl <NÁZEV> pro Home Assistant

Stavíme designový systém <NÁZEV> pro Home Assistant 2026.11 a novější (Marketplace, Docker instalace). Řiď se přiloženým dokumentem "Zadání nového stylu pro Home Assistant" a referenční kartou `party-glass-card.js`. Referenci nepřepisuj: kopíruj z ní strukturu, tokeny, rozměry a chování.

## Neměnná pravidla
1. Vzhled je tmavé sklo s akcentovým přechodem; hodnoty a anatomie jsou v sekci "Vizuální DNA".
2. Žádné pevné barvy, rozměry, stíny ani písma. Vše přes tokeny `--<název>-*`, pevná hodnota smí být jen výchozí hodnota uvnitř `var()`.
3. Priorita nastavení: vlastní vzhled karty (jen při vypnutém "Převzít výchozí vzhled") > profil zařízení > můj vzhled > výchozí vzhled > vestavěná hodnota.
4. Karta je vlastní element se Shadow DOM, bez vnějšího marginu, bez card-mod a bez prvků `ha-*` kromě `ha-icon` (s náhradou).
5. Vizuální editor: getConfigElement, getStubConfig a zápis do window.customCards, sedm sekcí: Entity, Obsah, Chování, Předvolby a hodnoty, Vzhled, Rozložení, Pokročilé.
6. Responzivita podle šířky karty (container queries 300 a 560 px), dotykové plochy alespoň 44 px, přístupnost, omezený pohyb.
7. Stavy zapnuto, vypnuto, nedostupné a chybějící entita se vždy ošetří, karta nikdy nevyhodí výjimku.
8. Všechny texty v souboru překladu (cs, en). Terminologie: Nastavení Vi (v menu položka Vi), Výchozí vzhled, Vlastní vzhled, Převzít výchozí vzhled.
9. Používej sdílené stavební díly. Nový díl přidej jen tehdy, když žádný nevyhovuje, a napiš to.
10. Žádné vnější závislosti a žádné požadavky na internet.

## Hotovo
Splň kontrolní seznam z kapitoly Kvalita. Dodej kód, překlady, editor, testy, snímky v šířkách 280, 380 a 640 px, ukázkové YAML a část README.

## Dotazy
Než začneš psát kód, zeptej se nejvýše na tři věci, které opravdu chybí. Jinak předpokládej rozumnou hodnotu a napiš ji.
```

Proměnná část (nový text pro každou kartu):

```markdown
# Zadání karty: <název karty>

## Účel
<jedna věta: co karta dělá>

## Entity a služby
- Hlavní entita: <např. light.obyvak_strop> (doména light)
- Další entity: <...>
- Čtené atributy: <brightness, color_temp_kelvin, supported_color_modes, ...>
- Volané služby: <light.turn_on s brightness_pct, ...>
- Moje skutečné entity pro test: <seznam ID>

## Ovládání
- Hlavní ovládání: <kruhový ovladač | posuvník | přepínač> nastavuje <co>
- Další ovládání: <...>
- Předvolby: <název = hodnota, ...>
- Potvrzení akce: <ano nebo ne, text dialogu>

## Stavy a barvy
- <stav> = <vzhled>

## Volby v editoru
- <volba: výchozí hodnota>

## Texty
- <klíč: česky / anglicky>

## Okrajové případy
- <unavailable, unknown, chybějící atribut, ...>

## Odchylky od reference
- <nic, nebo co a proč>
```

Jak to používat:

1. V claude.ai vytvoř Projekt s názvem stylu. Pevnou část vlož do instrukcí projektu a do znalostí nahraj tento dokument (export do Markdownu) a `party-glass-card.js`.
2. Pro každou novou kartu otevři nový chat v tomto Projektu a vlož jen proměnnou část. Jeden chat je jedna karta.
3. V Claude Code je to totéž v repozitáři: pevná část jako `CLAUDE.md`, tento dokument jako `docs/DESIGN.md`, reference ve složce `reference/`. Prompt je proměnná část.
4. Kdykoli vznikne nový sdílený stavební díl, přidej ho do reference a do dokumentu, aby další karty vycházely z aktuální verze.

## Doplňující body, rizika a otevřená rozhodnutí

Největší rizika jsou technická (nestabilní vnitřní prvky HA, přežití proměnných při změně motivu) a produktová (podobný hotový projekt už existuje).

Konkurence a odlišení:

- [Fluvy](https://community.home-assistant.io/t/fluvy-a-premium-theme-and-card-library-for-home-assistant/1026602) je hotový podobný projekt: téma, karty, panel nastavení, automatický dashboard, jazyky angličtina, španělština, němčina, nizozemština, francouzština, italština a brazilská portugalština. Čeština v seznamu chybí.
- Odlišením může být skleněný vzhled, přepínač Převzít výchozí vzhled po skupinách u každé karty, editor u každé karty, obrazové místnosti a čeština od prvního vydání.
- Rozhodnutí: stavět samostatně, nebo část z toho řešit jako rozšíření existujícího projektu.

Technická rizika:

- Prvky `ha-*` nejsou veřejné rozhraní a mohou se v kterémkoli vydání změnit. Referenční karta používá `ha-icon`, proto se nahradí vlastní sadou ikon (výřez cest z Material Design Icons) nebo záložní variantou.
- Úprava vestavěných prvků HA (úroveň 2 a 3 v Nastavení Vi) je nejkřehčí část. Výchozí je úroveň 1.
- HA vychází měsíčně. Změny pomocníků, které integrace používají z jádra, se ohlašují s dvanáctiměsíční lhůtou, přesto se testuje proti beta verzi.

Body, na které se snadno zapomene:

- Blikání výchozího stylu při načtení stránky: tokeny se cachují v prohlížeči.
- Obrázky místností: formát webp, dvě velikosti, varianty den a noc, původ a licence u obrázků z AI.
- Převod existujících karet (Mushroom, tile) na karty tohoto stylu, ať se nepřepisují ručně.
- Nástěnný tablet: ochrana proti vypálení displeje a noční režim.
- Záloha a obnova Nastavení Vi a export mezi testovací a ostrou instancí.
- Nastavení Vi otevřené pro změny celého domu jen správci, ostatní mají osobní profil.
- Karta musí fungovat i bez načtené integrace (vestavěné výchozí hodnoty).
- Dokumentace, živé demo na GitHub Pages, snímky v README, šablony hlášení chyb, překlady od komunity.
- Licence a model: GPL-3.0 jako Fluvy, nebo MIT; všechno zdarma, nebo část funkcí pro podporovatele.

Fáze stavby:

1. **Základ:** tokeny, motor tokenů, tři karty (světlo, režim, přepínač), minimální Nastavení Vi s několika nastaveními, testovací HA.
2. **Jádro karet:** všech 13 karet priority 1 s editorem.
3. **Plné Nastavení Vi:** sady, profily, historie změn, export.
4. **První vydání:** README, snímky, demo, validace, instalace přes Marketplace.
5. **Priorita 2:** obrazové místnosti, energie, kamera a strategie dashboardu.

Otevřená rozhodnutí:

- [ ] Název stylu (kapitola Název stylu).
- [ ] Licence a model financování.
- [ ] Nejnižší podporovaná verze HA (návrh: 2026.11, kdy vznikl Marketplace).
- [ ] Jedna integrace, nebo dva repozitáře (návrh: jedna).
- [x] Dosah na vestavěné prvky HA při prvním vydání: úroveň 2 a karty Navigace a Hodiny a hlavička (21. 11. 2026).
- [ ] Jazyky prvního vydání (návrh: čeština a angličtina).
- [ ] Samostatný projekt, nebo spolupráce s existujícím.

## Kde na stylu pracovat s Claude Pro

Návrh a rozhodnutí dělej v Projektu na claude.ai, stavbu repozitáře v Claude Code v aplikaci Claude pro Windows a ověřování na samostatné testovací instanci HA na serveru. Ostrý dům se nedotkne, dokud není vydání hotové.

| Místo | K čemu | Co v něm žije |
| --- | --- | --- |
| Projekt na claude.ai | návrh nové karty, rozhodnutí, prototyp jedné karty v jednom souboru, kontrola snímků | pevná část promptu, tento dokument, referenční karta |
| Claude Code, záložka Code v aplikaci pro Windows | repozitář: sestavení, editor, Nastavení Vi, integrace, testy, vydání | `CLAUDE.md`, `docs/DESIGN.md`, `reference/`, zdrojové kódy |
| Testovací HA na serveru | ověření v reálném HA | druhý kontejner v Portaineru, jiný port, vlastní konfigurace |
| Ostrý HA | jen hotové vydání přes Marketplace | váš dům |

Postup:

1. Na notebooku vytvoř složku repozitáře a git repozitář na GitHubu, do něj `CLAUDE.md` (pevná část promptu), `docs/DESIGN.md` (tento dokument) a `reference/party-glass-card.js`.
2. V aplikaci Claude otevři záložku Code, vyber Local a složku repozitáře. [Podle dokumentace](https://code.claude.com/docs/en/desktop) aplikace obsahuje Claude Code (Node.js ani CLI instalovat nemusíš) a na Windows pro místní relace vyžaduje nainstalovaný Git for Windows; po instalaci aplikaci restartuj.
3. Testovací HA nastav jako druhý kontejner v Portaineru s vlastní složkou konfigurace. Nasazení řeš skriptem (například kopírování přes scp nebo sdílená složka), který Claude Code umí spustit.
4. Aplikace umí i relaci přes SSH na stroj, který spravuješ. Hodí se pro úpravy konfigurace HA přímo na serveru, pro vývoj balíčku není nutná.
5. Až bude repozitář veřejný na GitHubu (Marketplace vyžaduje veřejný repozitář), instaluj testovací vydání do testovací instance přes Marketplace, stejně jako to později udělají ostatní.

Pracovní dělba mezi chatem a Claude Code:

- Jedna nová karta začíná jako prototyp v jednom chatu Projektu, podobně jako dnešní karta. Hotový a odsouhlasený soubor se přenese do repozitáře.
- Cokoli, co sahá do více souborů (editor, Nastavení Vi, integrace, překlady, testy, vydání), patří do Claude Code.
- Modely: na návrh architektury a těžké části (editor, Nastavení Vi, integrace) silnější model, na ladění karet a stylů stačí Sonnet. V Claude Code je pro to přepínač `/model` a alias `opusplan`, kde silnější model plánuje a Sonnet provádí. Které modely máte v plánu Pro k dispozici, ověřte v nabídce modelů a v Claude Code příkazem `/model`; dřívější oficiální text uváděl, že Pro nemá v Claude Code Opus.

Limity plánu Pro:

- Limit je sdílený mezi chatem a Claude Code a funguje jako [okno na pět hodin plus týdenní limit](https://support.claude.com/en/articles/8324991-about-claude-s-pro-plan-usage) napříč modely. Pro lze rozšířit o doplatek za další použití ([Pro plan](https://support.claude.com/en/articles/8325606-what-is-the-pro-plan)).
- Silnější model a dlouhé relace spotřebují limit rychleji. Proto: krátké soustředěné relace, jedna karta jedna relace, krátký `CLAUDE.md`, příkaz `/usage` na kontrolu zůstatku.
- Pokud na limit narážíš opakovaně, je to signál ke zvážení vyššího plánu nebo doplatku, ne k lepšímu promptu.

### Zdroje

- [Marketplace, přehled](https://contributors.home-assistant.io/marketplace/) a [balíček pro dashboard](https://contributors.home-assistant.io/marketplace/guides/dashboard/) a [vlastní integrace](https://contributors.home-assistant.io/marketplace/guides/integrations/)
- [Custom cards and more](https://contributors.home-assistant.io/frontend/custom-ui/) a [Custom card](https://developers.home-assistant.io/docs/frontend/custom-ui/custom-card/)
- [Fluvy na fóru HA](https://community.home-assistant.io/t/fluvy-a-premium-theme-and-card-library-for-home-assistant/1026602)
- [Claude Code Desktop](https://code.claude.com/docs/en/desktop)
- [Pro plan, využití](https://support.claude.com/en/articles/8324991-about-claude-s-pro-plan-usage)

Stav k 20. 11. 2026.
