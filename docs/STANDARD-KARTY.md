# Standard karty Vi – návod pro každou další kartu

Stav k 23. 11. 2026. Vychází z karet Režim, Světlo, Tlačítko (One button), Popup a skupin Vertical / Horizontal.

**K čemu je:** Stačí napsat jen „udělej kartu Audio“. Claude podle tohoto návodu udělá průzkum, návrh a kartu se vším, co už Vi umí. Nemusí se u každé karty znovu říkat, že chce ťuknutí a podržení, volbu ikony, písma a podobně.

Podrobnosti vzhledu a pravidel jsou v `docs/DESIGN.md`. Tento návod říká, **co každá karta musí mít a jak to v editoru vypadá**.

---

## 1. Postup nové karty (vždy stejný)

> **Pořadí od 30. 11. 2026:** kartu nejdřív **postavit** (průzkum + vše, co umí hotové karty), nasadit do testovacího HA se zkušebními entitami a poslat postup. **Potom** návrh „co by mohlo být lépe a jinak“ se zaškrtáváním a ladění. Na schválení návrhu se před stavbou nečeká; body níže platí v tomto pořadí.

0. **Žádná karta není vzor (2. 12. 2026, CLAUDE.md bod 3):** všechny hotové karty jsou rovnocenné. Před stavbou projít přehled `docs/vyzkum/funkce-karet.md` (co umí která karta) a vzít z **každé** karty, co se hodí; do průzkumu karty zapsat „převzato z karty X“. Rozmístění a ovládání volím sám. Postavit, nasadit, autor napíše komenty. Návrh se zaškrtáváním jen na varianty a nejisté věci. Po dokončení opačný směr do všech hotových karet (i Režimu) jako návrh se zaškrtáváním a doplnit `funkce-karet.md`.
1. **Průzkum** → `docs/vyzkum/<karta>.md` se zdroji. Podklad je v katalogu `docs/vyzkum/katalog-karet.md`. Výsledek průzkumu:
   - co uživatelé chtějí hned,
   - co chtějí volitelně,
   - co je otravuje.
2. **Návrh ke schválení:**
   - seznam prvků karty (kapitola 3),
   - výchozí podoba, zjednodušená podoba (`layout: compact`) a minimalistická podoba (`layout: minimal`), pokud dává smysl,
   - snímky z ukázky,
   - **porovnání s hotovými bloky** (24. 11. 2026): projít editory všech hotových karet a jejich bloky (sekce a skupiny: texty v Obsahu, Ťuknutí a podržení, Potvrzení, seznam položek v Předvolbách a hodnotách, Písmo, Ikony, Efekty se Září a Animacemi podle stavu, Posuvníky, Přepínače…). U každého bloku říct: **hodí se** (použít), **nehodí se** (karta ho nemá) nebo **vylepšit / upravit**. Žádná karta není hranice: nová karta může dostat **nový blok** i novou hlavní sekci (např. Světlo → sekce **Seznam světel**, postavená jako Předvolby a hodnoty). U každé karty se ptát i obráceně: co už jsme udělali jinde (třeba Animace podle stavu) a hodilo by se i sem?
   - **rozdíl editoru**: stručně co přibude a kam, co odpadne a odkud. K tomu **klikací náhled editoru** (artefakt), kde jde rozbalovat sekce a položky; co přibude, je označené **zeleně**, co odpadne, **červeně** – jako změny v kódu.
3. **Stavba ze sdílených dílů** (kapitola 5). Nový díl jen tehdy, když žádný nevyhovuje, a s napsaným důvodem.
4. **Hotovo znamená** (kapitola 7): testy, překlady, ukázka, snímky 280, 380 a 640 px, YAML a README.

Bod 2 se schvaluje. Body 3 a 4 se dělají bez ptaní, po krocích a s nasazením do testovacího HA.

---

### Jak navrhuji a stavím kartu (Claude, schválil 24. 11. 2026)

Stačí říct jen „uděláme kartu X“ (nebo „pokračuj další kartou“ – pak beru další z katalogu). Celý návrh dělám sám:

1. **Průzkum** fóra HA, GitHub issues, recenzí a úprav přes card-mod u podobných karet → `docs/vyzkum/<karta>.md` se zdroji: co chtějí hned, co volitelně, co otravuje.
2. **Porovnání s bloky hotových karet** (Režim, Světlo, Tlačítko, Přepínač…): Hodí se / Nový blok / Vylepšit / Nehodí se. Ptám se i obráceně: co z nové karty se hodí ostatním (např. Ikona při vypnutí, Velikost přepínače) – to přidám všem.
3. **Návrh jako klikací artefakt:**
   - vzhled karty ve všech podobách a stavech (normální, zjednodušená, minimalistická, zapnuto / vypnuto, nedostupné),
   - co je na kartě hned a co volitelné (na kartě jen to potřebné),
   - bloky a editor proti hotovým kartám se zelenou (přibude) a červenou (odpadne), sekce jdou rozklikávat.
   - **vždy ve stejné šabloně** `docs/navrhy/SABLONA-navrhu-karty.html` (24. 11. 2026: návrhy musí vypadat stejně). Šablonu zkopírovat do `docs/navrhy/<karta>-navrh.html` a změnit jen obsah. Barvy a styl stránky se nemění.
   - **Před předáním návrh zkontrolovat:** `node scripts/check-navrh.mjs ../docs/navrhy/<karta>-navrh.html` (ve `frontend`). Kontrola hledá prvky, které přetékají z ukázkové karty, a sousední prvky, které se překrývají (24. 11. 2026: tlačítka mimo minimalistickou kartu). Rozměry ukázek přizpůsobit tak, aby vše vyšlo.
   - Pořadí na stránce: nadpis „Karta X – návrh“, úvod, box „Jak karta vypadá“ (ukázky s popisky a pod nimi body), box „Bloky z hotových karet“ (Hodí se / Nový blok / Vylepšit / Nehodí se), box „Editor proti hotovým kartám“ a klikací editor.
4. **Čekám na schválení**, pak stavím:
   - ze sdílených dílů; nový blok je sdílený a hned dostupný i ostatním kartám,
   - šířka **Auto = podle čitelnosti** (24. 11. 2026): karta odhadne, kolik místa potřebuje její obsah (název, hodnota, ovládání, počet grafů či hodnot), a vybere nejmenší šířku, ve které je čitelná i na telefonu (`autoColumns`, `textPx` v `core/card-base.ts`). Po vložení se karta nesmí ukázat smrsknutá; dlouhý obsah = celá šířka, malá dlaždice = čtvrtina. Jinou šířku si uživatel zvolí v Rozložení,
   - mezi částmi karty vždy odstup (nic se nedotýká), dotykové plochy 44 px, Chrome 119.
5. **Hotovo:** testy, ukázka `frontend/demo/<karta>.html`, snímky 280 / 380 / 640 px, návod `docs/cards/<slug>.md` (nahoře anglicky, pod tím česky od `<a id="cesky">`; stavba: nadpis, typ karty, úvod, jeden obrázek `navod-<slug>-en/cs.png`, Co umí, Podoby, V editoru, Příklad, Volby, Tipy, Časté otázky, podpora – vzor `docs/cards/fan.md`; společné věci jen odkazem na `docs/cards/common.md`), obrázek: přidat kartu do `frontend/scripts/guide-shots.mjs` a spustit `npm run guide-shots`, řádek v obou seznamech karet v `README.md` (anglická nahoře, česká dole), zkušební entity v `packages/vi_test.yaml`, nasazení do testovacího HA a postup „co vyzkoušet“.
   **Čitelnost ve všech stylech (27. 11. 2026: „vyberu styl z Vi a musí být použitelný vždy“):** barevný text (stav, hodnota, štítek) vždy přes `stateText("token")` / `stateTextStr(barva)` z `tokens/tokens.ts`, nikdy `color: tv("color-accent-…")` ani pevnou barvu; výplně dál `tv()`. Barvy z YAML použité jako text přes `fitTextOn(barva, this)` (`tokens/readable.ts`). Žádné pevné `rgba(255, 255, 255, …)` – jen tokeny. Kontrast dopočítává `tokens/readable.ts` (text, tlumený text, `state-text-mix`, `glass-floor` u Skla). Před předáním `npm run contrast` (zástupci všech skupin palet × tmavé / světlé HA × Plný / Sklo, mez 4,5 : 1).
   **Kontrola čitelnosti před předáním (24. 11. 2026: „tohle máš hlídat hned“):** `npm run readability` (při běžícím `npm run demo`) projde ukázky všech karet v šířkách 280, 380 a 640 px a hledá texty přes sebe, text přetékající z karty, technické názvy s podtržítkem, slova rozdělená uprostřed („Automatick | y“), ovládací prvky, které se dotýkají (− / + a pole režimů, předvolby, tlačítka), a ikony konců oblouku, které se oblouku dotýkají nebo jsou od něj dál než 16 px. Ukázka karty musí obsahovat i „těžké“ případy (mnoho režimů, dlouhé názvy, neznámé hodnoty od zařízení). Kombinovatelné styly ověřit mřížkou všech dvojic (`frontend/demo/oblouky.html`). **Editor na telefonu** (1. 12. 2026): ukázka karty má `?editor=1` a karta je v seznamu editorů v `check-readability.mjs`; kontrola zúží editor na 300 px, otevře postupně všechny sekce, první položky seznamů a bloky a hlásí vše, co přesahuje rozbalenou položku nebo sekci.
6. Commit po souhlasu; hned potom průzkum a návrh další karty z katalogu.

## 2. Co má každá karta automaticky (základ `core/card-base.ts`)

| Oblast | Co umí | Kde |
| --- | --- | --- |
| Vzhled ve vrstvách | vlastní vzhled karty → profil zařízení → můj vzhled → výchozí vzhled → vestavěná hodnota | `tokens/`, `core/card-base.ts` |
| Povrch | Plný / Sklo, palety (92), pozadí dashboardu | `style: glass-mode`, Nastavení Vi |
| Záře kolem karty | zapnout/vypnout, kdy svítí, animace podle stavu | `aura:` |
| Stavy | zapnuto, vypnuto, nedostupné, chybějící entita; karta nikdy nevyhodí výjimku | základ karty |
| Šířka | ¼, ⅓, ½, ⅔, celá (jen kde karta vyjde) | `width:` |
| Potvrzení | zapnutí, vypnutí a změny, vlastní text s {name} | `confirm:`, `parts/confirm.ts` |
| Vlastní CSS | `css:`, části `part=` u všech prvků | Pokročilé |
| Náhled v editoru | vždy skutečný obsah karty, i u skrytých karet (Popup) | `preview` |
| Dotyk | posuvníky, ovladače i vodorovně posuvné pásy se pohnou až po zřetelném tažení, ne ťuknutím ani rolováním stránky; nový pás přidat do `HSCROLL` | `parts/slider.ts`, `parts/dial.ts`, `parts/hscroll.ts` |
| Popupy | akce „Otevřít popup“ u každého ťuknutí a podržení | `core/actions.ts` |
| Jazyky | texty v `i18n/cs.json` a `en.json` (další jazyky později) | `i18n/` |
| Prohlížeč | Chrome 119 (Galaxy Tab S2), dotykové plochy 44 px, omezený pohyb | lint `check-features` |

---

## 3. Prvky karty a co jde u každého nastavit

Každá karta se skládá z **prvků**. Každý prvek má **druh** a druh určuje, co jde nastavit. U každé volby platí **Výchozí / Vlastní**: výchozí přebírá Nastavení Vi a vedle pole je vidět zděděná hodnota.

| Druh prvku | Příklady | Co jde nastavit |
| --- | --- | --- |
| **Text** | název, podtitul, stav, hodnota, popisek | zobrazit / skrýt · vlastní text (proměnné {name}, {state}) · písmo (velikost, tučnost) · barva · zarovnání · posun · ťuknutí a podržení (jen u klikacích textů) |
| **Ikona** | dlaždice karty, ikona položky | ikona nebo obrázek · Vi / klasická · tvar a velikost dlaždice · barvy · animace (i podle stavu) · probarvení barvou světla · ťuknutí a podržení |
| **Vypínač** | ⏻ | styl (galerie přepínačů) · tvar · animace podle stavu · potvrzení · ťuknutí a podržení |
| **Ovladač hodnoty** | kruhový ovladač, posuvník | co ovládá (entita, atribut) · vzhled (galerie a úpravy) · svisle / vodorovně · tloušťka · ochrana dotyku · ťuknutí a podržení na hodnotě |
| **Seznam položek** | předvolby, seznam světel, efekty, zdroje, scény | položky (entita, název, ikona, hodnota nebo stav) · podoba (seznam, tlačítka, menu, minimalistická) · u každé položky: akce, potvrzení, ťuknutí a podržení, animace podle stavu, „hlavní ikona karty“ |
| **Část karty** | ovladač, předvolby, posuvník, efekty, seznam světel | zobrazit / skrýt · pořadí přetahováním · u některých podoba |
| **Graf** (připravuje se) | mini graf, historie | entity · období · typ · barvy podle prahu |
| **Obraz** (připravuje se) | kamera, fotky, obrázek | zdroj · ořez · přechody · ťuknutí a podržení |

**Co nedává smysl, se nenabízí.** Animace podle stavu u názvu karty ani posuvník u textu se nenabízí. Editor ukáže jen volby, které druh prvku a entita umí.

### 3a. Vzhled Vi: jak vypadají stavy prvků (závazné, 1. 12. 2026)

Zdroj: `docs/DESIGN.md` „Vizuální DNA“ („nová karta se nepřestýluje, jen skládá stejné díly“) a hotové karty. **Před psaním CSS nové karty:** najdi stejný druh prvku v hotové kartě a převezmi jeho díl nebo třídy (`parts/`, `parts-styles.ts`). Vlastní CSS jen pro rozložení (mřížka, sloupce), nikdy pro vzhled stavů.

| Co | Jak vypadá ve Vi | Odkud |
|---|---|---|
| Skupina položek (předvolby, scény, efekty) | tmavý **panel**: `color-panel`, okraj `color-panel-border`, `radius-panel`, odsazení `space-panel`; položky v něm jsou **průhledné, bez vlastního okraje** | `.presets` |
| **Vybraná** položka (jedna z více) | **bílé pozadí vybrané položky** `var(--vi-color-selected, color-light)`, text `--vi-color-on-selected`, hodnota / ikona = barva stavu smíchaná 42 % s textem; s vypnutým pozadím vybrané položky (`.nohl`) jen tučně a hodnota v barvě stavu | `.preset.active`, `.phl`, `.lt-seg` |
| **Zapnuté tlačítko** (předvolba s entitou i vlastní tlačítko karty) | **bílé pozadí, text i ikona tmavé**; vypnuté bez pozadí; nikdy barva stavu ani palety | `.presets.onbg`, `--vi-color-selected`; hlídá `test/vi-rules.test.ts` |
| **Zapnuté tlačítko** (předvolba s entitou zapnuto / vypnuto) | **bílé pozadí, text i ikona tmavé, ikona nikdy barvou stavu**; vypnuté bez pozadí; u všech karet, dělá sdílený díl sám | `.presets.onbg .preset.on` |
| Zapnutý **čip** (Entity) | bílý rámeček (barva vybrané položky), text normální, ikona v barvě stavu; rámeček jde přepnout na barvu stavu nebo vlastní (`chip_border`) | `.echip.on` |
| **Ikona na pozadí vybrané položky** | světlé části ikony Vi se kreslí barvou textu vybrané položky (`--_selfg`), aby na bílém nezmizela; hlídá `npm run readability` | `parts-styles.ts` |
| **Kontrast každé ikony** (koment 690) | jednobarevná ikona má proti krycímu pozadí kontrast aspoň 2,5 : 1; řádkový přepínač (`.vsw`) svítí jen podle vlastního stavu, ne podle zapnuté karty; demo karty obsahuje každý stav přepínačů a vybraných položek; hlídá `npm run readability` | `parts-styles.ts`, `scripts/check-readability.mjs` |
| Vybraná položka – výchozí | **vždy bílá** (i tlačítka režimů, efekty, Ztlumit); barvu jde změnit a pozadí vypnout u všech položek, které jde vybrat; hodnota, která jen ukazuje stav, pozadí nemá | návrh 24 |
| Karta zapnutá | záře v rohu a tečka stavu, jen když je zapnutá entita karty nebo její ovládání (ne kvůli „aktivní“ volbě) | `.card.on` |
| Vypínač ⏻, hlavní tlačítko | bílé (`color-light`) | `renderPowerSwitch`, `.tb.main` |
| Vedlejší tlačítko | `color-control`, okraj `color-border`, `radius-row` | `.erun`, `.cbtns button` |
| Přepínač voleb | sdílený segment (Bílá / Barva) | `.lt-seg` |
| Nedostupné | `opacity-unavail`, nereaguje | `.card.unavailable` |

Barevný **okraj** podle stavu a barevné **pozadí** položky podle stavu se nepoužívají (výjimka: potvrzovací tlačítko OK). Hlídá to test `test/style-rules.test.ts`; známé starší odchylky jsou v něm vyjmenované a čekají na rozhodnutí.

### 3b. Anatomie karty podle referenčních obrázků (závazné pro každou novou kartu, 1. 12. 2026)

Předlohy: `reference/party-glass-card-vzhled.webp` (karta Párty mód = vzor karty Režim) a `reference/nuvi-karty-vzhled-2.jpg` (světlo, nedostupné světlo, přehrávač). Nová karta se z nich skládá stejnými díly; jinou podobu dostane jen prvek, který v předlohách není, a i ten musí působit stejně (sklo, panel, bílá vybraná položka, barva stavu).

| Část | Jak vypadá | Díl |
|---|---|---|
| Povrch | tmavé (neutrálně šedé) sklo, velké zaoblení, jemný světlý okraj; vnitřní panely tmavší | `.card`, tokeny skla |
| Záře zapnuté karty | velká měkká záře v barvě stavu z levého horního rohu přes půl karty (návrh 25); vypnutá karta bez záře | `.card.on::before` |
| Záhlaví | skleněná dlaždice s ikonou nebo obrázkem zařízení (po zapnutí svítí v barvě stavu), velký tučný název; pod ním tečka + stav v barvě stavu, za ním šedě „· místnost / podtitul“, poslední údaj smí být tučně; vpravo kulatá tlačítka (⏻ bílé, když je zapnuto; ⋯ skryté – podrobnosti otevře ťuknutí na ikonu nebo název) | `renderTile`, `.head`, `.status` |
| Kruhový ovladač | oblouk ~200° s přechodem (akcent, u světla od světlé k barvě světla), bílý knoflík s barevným okrajem, bílý střední kruh s velkou hodnotou a malým popiskem a trojúhelníkovým ukazatelem; na koncích ikona a popisek (Min / Max, Tlumené / Jasné) | `parts/dial.ts` |
| Seznam voleb (předvolby, zdroje, efekty, scény) | tmavý panel; řádek = název vlevo, hodnota vpravo šedě; vybraný řádek bílý, tučný tmavý název, hodnota v barvě stavu | `renderPresets`, kap. 3a |
| Přepínač dvou až tří voleb | segment v tmavém panelu, vybraný segment bílý s tmavým textem (Bílá / Barva) | `.lt-seg` |
| Popisek nad posuvníkem | vlevo tučně název, vpravo šedě hodnota slovem a tučně číslo („Středně · **50**“, „Teplá · **3000** K“) | `.srow` |
| Posuvník | vysoký zaoblený, bílý úzký palec, tečky na pozicích předvoleb; běžný posuvník vyplněný jednou barvou po palec; přechod po celé délce jen u posuvníků barvy a teploty (chromatičnosti) světla, obarvený podle toho, co nastavují (21. 11. a návrh 25) | `renderSlider` |
| Čip doporučení / informace | ikona + šedý text + šedý čip s tučnou hodnotou | `.rec` |
| Řádek nastavení | tmavý panel, ikona, název, vpravo šedě hodnota a › | řádek Okna nastavení |
| Seznam zařízení / entit | kulatá ikona, název, šedý popis; vpravo tečka se stavem a čas („před 8 h“) | Entity, Audio skupina |
| Nadpis sekce mimo kartu | malá dlaždice s ikonou, nadpis, šedý podtitul | samostatný díl |
| Vypnuto | bez záře, oblouk a posuvník odbarvené (šedé); vybraný řádek předvoleb zůstává bílý, číslo šedé (návrh 25) | `.slider.off`, `.card.off` |
| Nedostupné | celá karta odbarvená a ztlumená, stav „Nedostupné“, nereaguje; v kruhu „Vyp.“ / „Off“ | `.card.unavailable` |
| Písmo | dědí z tématu HA, čísla tučně (700) | tokeny písma |

Kontrola před předáním karty: snímek nové karty položit vedle obou předloh a projít tabulky 3a a 3b řádek po řádku; rozdíl buď opravit, nebo ho uživateli ukázat v návrhu (Teď / Po).

---

### 3c. Barvy kreslených ikon Vi (závazné, 24. 12. 2026)

Barva v ikoně říká, **co věc je**, ne jaká paleta je zvolená. Nikdy růžová nebo jiná akcentová barva palety u věci, která má svou barvu.

| Co ikona znázorňuje | Barva | Proměnná v `core/vi-icon.ts` |
|---|---|---|
| Elektřina (blesk, dům se spotřebou, náplň baterie, stožár, střídač, elektroměr) | žlutá | `--_power` |
| Voda, chlad, sníh | modrá | `--_cold` |
| Teplo (trouba, konvice) | oranžová | `--_heat` |
| Světlo | teplá bílá, volitelně podle žárovky | `--_light` |
| Kov a tělo výrobku | bílá a šedá, neprůhledná | `--_metal-light`, `--_metal-dark`, `--_shade` |
| Obecná kontrolka a obrazovka bez vlastního významu | barva stavu | `--_on` |

- **Barva z nastavení má přednost:** barva podle hodnoty (prahy) přebije žlutou, vždy přes `core/state-color.ts`.
- Uvnitř ikony žádné barevné pozadí ani záře za symbolem (blesk v domě je jen blesk).
- Symbol musí být čitelný i ve 48 px, zapnutý i vypnutý; na barevné náplni má kontrastní barvu.
- Díly se ve spojích překrývají, neprosvítá mezi nimi pozadí (`npm run joints`, DESIGN kap. 15).
- Nová ikona i změna barvy platí pro celou skupinu: opravit všechny ikony stejného významu najednou.

## 4. Jednotný editor: nastavení podle druhu, ne podle prvku

Sedm sekcí ve stejném pořadí u všech karet: **Entity, Obsah, Chování, Předvolby a hodnoty, Vzhled, Rozložení, Pokročilé**. Stejná věc je ve všech editorech na stejném místě (CLAUDE.md bod 9). Uvnitř sekcí jsou nastavení **seskupená podle druhu**, takže je vše po ruce na jednom místě:

| Sekce | Co v ní je |
| --- | --- |
| **Entity** | hlavní entita a další entity karty (druhá část svítidla, další světla, entity ovladačů) |
| **Obsah** | všechny texty karty: co se píše a jestli se zobrazí; na konci sbalený blok **Prvky karty** (co je vidět, volby k tomu a pořadí částí ⠿; v kódu `case "parts"`, blok vykreslí `editor-base.ts`) |
| **Chování** | **Ťuknutí a podržení:** výběr prvku (ikona, název, vypínač, ovladač, položky…) a pod ním obě akce, u každé výchozí nebo vlastní · **Potvrzení akce u hlavního tlačítka** (Animace podle stavu jsou ve Vzhled → Efekty) |
| **Předvolby a hodnoty** | seznamy položek (předvolby, scény, zdroje…), rozsahy a popisky ovladače |
| **Vzhled** | **Převzít výchozí vzhled** · Paleta · Barvy · Tvar · **Písma:** všechny texty karty v jedné tabulce (velikost, tučnost, barva, posun) · **Ikony:** všechny ikony karty · **Ovládací prvky:** posuvníky a ovladače · **Přepínače** · **Efekty:** Záře kolem karty a Animace podle stavu (všechny prvky, které je umí, na jednom místě) · všechny barvy přes výběr barvy Vi (HEX / RGB / RGBA) |
| **Rozložení** | podoba karty (normální, zjednodušená, minimalistická) · zobrazit / skrýt prvky · pořadí částí · šířka · svislé posuvníky |
| **Pokročilé** | vlastní CSS, reset karty |

**Jak se to postaví, aby to nové karty měly zadarmo:** karta jen **vyjmenuje své prvky**:

```ts
// každá karta
protected elements(): ElementSpec[] {
  return [
    { id: "name", kind: "text", label: "card.name", part: "title", clickable: true },
    { id: "icon", kind: "icon", label: "card.icon", part: "tile" },
    { id: "power", kind: "switch", label: "card.power" },
    { id: "volume", kind: "control", label: "audio.volume" },
    { id: "sources", kind: "list", label: "audio.sources" },
  ];
}
```

Ze seznamu prvků editor sám vytvoří:

- výběr prvků v Ťuknutí a podržení,
- tabulku Písma a seznam Ikon,
- Animace podle stavu,
- přepínače zobrazit / skrýt a pořadí částí.

Zápis v YAML zůstane po prvcích, například `actions.icon.tap_action` nebo `fonts.name.size`.

---

**Předvyplněné hodnoty (závazné, 29. 12. 2026, O377).** Každé pole každého editoru obsahuje hodnotu, která právě platí, jako text k úpravě: výchozí šedě, vlastní bíle. Zařídí to sdílená pole (`editor/fields.ts`, `prefill.ts`); nikdy vlastní `<input>` s nápovědou.

## 5. Sdílené díly (stavebnice)

| Díl | Soubor | K čemu |
| --- | --- | --- |
| Základ karty | `core/card-base.ts` | tokeny, stavy, záře, šířka, služby |
| Karta Režim | `cards/vi-mode-card.ts` | hlavička, ovladač, posuvník, předvolby, podoby; další karty z ní dědí (Světlo, Tlačítko) |
| Hlavička a dlaždice | `parts/header.ts` | ikona, název, stav, ⏻, ⋯ |
| Kruhový ovladač | `parts/dial.ts` | oblouk 200° a 270°, 13 vzhledů a středů |
| Posuvník | `parts/slider.ts` | 13 vzhledů, svislý, dotyková ochrana |
| Předvolby a seznamy | `parts/presets.ts` | bílý zvýrazněný řádek |
| Přepínač | `parts/switch.ts` | styly a tvary |
| Ťuknutí a podržení | `parts/press.ts`, `core/actions.ts` | gesta a akce HA i Vi (popup) |
| Animace podle stavu | `core/anim-rules.ts` | pravidla podmínka → animace |
| Potvrzení | `parts/confirm.ts` | dialog Vi |
| Plovoucí seznam | `parts/floating.ts` | rozbalovací nabídka nad kartou |
| Vypnout za | `parts/off-timer.ts` | řádek s délkami, vlastní délkou a odpočtem (Televize, Univerzální) |
| Okno popupu | `parts/popup.ts`, `parts/popup-router.ts` | popupy, adresy #nazev |
| Vytvoření karet | `core/create-card.ts` | karty uvnitř karet (skupiny, popup) |
| Editor | `editor/editor-base.ts`, `fields.ts`, `action-field.ts`, `action-item-editor.ts`, `appearance.ts`, `control-settings.ts`, `icon-settings.ts`, `anim-rules-editor.ts`, `vi-entity-picker.ts`, `vi-popup-picker.ts`, `vi-icon-picker.ts` | sekce, pole, výběry |

---

## 6. Audit: co dnes umí hotové karty (23. 11. 2026)

✅ = umí, ◐ = částečně, ✗ = chybí.

| Volba | Režim | Světlo | Tlačítko | Popup | Skupiny |
| --- | --- | --- | --- | --- | --- |
| 7 sekcí editoru | ✅ | ✅ | ✅ | ◐ (vlastní sekce) | ✗ (jen volby a editor HA) |
| Ťuknutí a podržení po prvcích | ✅ | ✅ | ✅ | – | – |
| Ťuknutí a podržení u položek seznamu | ✅ předvolby | ✅ seznam světel | – | – | – |
| Potvrzení u položek | ✅ | ✗ seznam světel | – | – | – |
| Animace podle stavu u položek | ✅ | ✗ seznam světel | – | – | – |
| Animace podle stavu u vypínače a záře | ✅ | ✅ | ✅ | – | – |
| Písma **po prvcích** (název zvlášť od stavu…) | ✗ jen globálně | ✗ | ✗ | ✗ | ✗ |
| Posun textu, zarovnání | ✗ | ✗ | ✗ | ✗ | ✗ |
| Ikony všech prvků na jednom místě | ◐ jen ikona karty | ◐ | ◐ | ✗ | – |
| Vzhled posuvníků a ovladače | ✅ | ✅ | – | – | – |
| Podoby normální / zjednodušená / minimalistická | ✅ | ✅ | – (sama malá) | – | – |
| Pořadí částí přetahováním | ✅ | ✅ | – | ✗ | ✗ |
| Vzhled karty (Převzít výchozí…) | ✅ | ✅ | ✅ | ✗ | ✗ |
| Náhled v editoru | ✅ | ✅ | ✅ | ✅ | ✅ |

**Hlavní mezery:**

1. Písma, posuny a zarovnání po jednotlivých textech.
2. Ikony všech prvků na jednom místě.
3. Položky seznamu světel neumí potvrzení a animace podle stavu (předvolby to umí).
4. Popup a skupiny nemají sekci Vzhled a jednotné sekce.

---

## 7. Hotovo znamená (kontrolní seznam karty)

- [ ] Průzkum `docs/vyzkum/<karta>.md` se zdroji, návrh schválený.
- [ ] Karta: prvky (`elements()`), stavy on/off/nedostupné/chybějící, žádná výjimka, žádné pevné hodnoty mimo `var()`.
- [ ] Editor: 7 sekcí, náhled, jen smysluplné volby, `getStubConfig`, položka ve výběru Vi.
- [ ] Ťuknutí a podržení u všech klikacích prvků; „Otevřít popup“ funguje.
- [ ] Animace podle stavu u ikony, vypínače, záře a položek.
- [ ] Písma, ikony, ovládací prvky: výchozí / vlastní.
- [ ] Zjednodušená, případně minimalistická podoba.
- [ ] Dotyk: 44 px, ochrana posuvníků; Chrome 119 (lint prošel).
- [ ] Překlady cs a en (+ výjimka v testu, dokud nejsou další jazyky).
- [ ] Testy (`npm run check` prošel), ukázka `frontend/demo/<karta>.html`, snímky 280, 380 a 640 px.
- [ ] **Panel karty v testovacím HA** (1. 12. 2026): běžný upravitelný panel ze zdroje `docs/panely/<karta>.yaml` (záložka Varianty se všemi podobami a volbami a popisem, co zkusit; ke každému návrhu nová záložka), nasadit `deploy.ps1`, Vi ho při načtení stránky založí. Vzor: `docs/panely/sceny.yaml`.
- [ ] **Zkoušení v testovacím HA:** přidat do testovacího HA entity a vše potřebné (balíček `packages/vi_test.yaml`), nasadit a uživateli poslat postup „co vyzkoušet“.
- [ ] Ukázkové YAML a README, zápis do `docs/STAV.md`, nasazení do testovacího HA.

---

## 8. Plán sjednocení bez rozbití hotových karet

Cíl: hotové karty i jejich YAML fungují dál. Nic se nepřepisuje naráz.

1. **Pojistka:** testy, které zafixují dnešní YAML hotových karet (každý klíč se dál čte stejně) a snímky ukázek před změnou a po ní.
2. **Model prvků:** do základu karty přidat `elements()` a `ElementSpec`. Režim, Světlo a Tlačítko jen vyjmenují své prvky; chování karet se nemění.
3. **Editor z modelu:** Ťuknutí a podržení, Animace podle stavu, Písma a Ikony se generují ze seznamu prvků. Staré klíče (`actions.icon…`, `switch_rules`, `animation_rules`) zůstávají a jen se čtou z nového místa.
4. **Písma a ikony po prvcích:** nové klíče `fonts.<prvek>` (velikost, tučnost, barva, posun, zarovnání) a `icons.<prvek>` jako tokeny prvku, výchozí z Nastavení Vi.
5. **Doplnit mezery:** potvrzení a animace podle stavu u seznamu světel, sekce Vzhled a jednotné sekce u Popupu a skupin.
6. **Nové karty** už jen podle tohoto návodu, v pořadí z katalogu.

Každý bod je samostatný krok: nasadit, ověřit a commitnout po schválení.
