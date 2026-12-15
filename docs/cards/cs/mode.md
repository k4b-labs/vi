# Karta Režim (`custom:vi-mode-card`)

*[English](../mode.md) · [Všechny karty](../../../README.cs.md#karty)*

Vypínač, kruhový ovladač, předvolby a posuvník v jedné kartě. Ovladač i posuvník umí `input_number`, `number`, světlo (jas, teplota barvy, barva), ventilátor, roletu, termostat, zvlhčovač a přehrávač.

| 280 px | 380 px | 640 px |
| --- | --- | --- |
| ![Karta Režim, 280 px](../../snimky/rezim-280.png) | ![Karta Režim, 380 px](../../snimky/rezim-380.png) | ![Karta Režim, 640 px](../../snimky/rezim-640.png) |

Snímky ukazují stavy zapnuto, vypnuto, nedostupné, chybějící entita a podoby jednoduchá, svislý posuvník a klasický ovladač. Vytvoří je `npm run snapshots` (ve složce `frontend`, při spuštěném `npm run demo`).

## Příklad

```yaml
type: custom:vi-mode-card
entity: input_boolean.party_mod
dial_entity: input_number.party_jas
slider_entity: input_number.party_rychlost
subtitle: Zahrada
```

Další příklady (světlo s jasem a teplotou barvy, jednoduchá podoba se svislými posuvníky, klasický ovladač, animace podle stavu) jsou v [docs/priklady/vi-mode-card.yaml](../../priklady/vi-mode-card.yaml).

## Volby

| Volba | Význam |
| --- | --- |
| `entity` | Vypínač karty (zapnuto / vypnuto). |
| `dial_entity`, `dial_attribute` | Kruhový ovladač a co ovládá (`brightness`, `color_temp`, `hue`, `percentage`, `position`, `tilt`, `temperature`, `humidity`, `volume`). |
| `slider_entity`, `slider_attribute` | Posuvník a co ovládá. |
| `name`, `subtitle`, `icon`, `image` | Název, podtitul, ikona nebo obrázek karty. |
| `dial_name`, `dial_min_label`, `dial_max_label`, `slider_name` | Popisky ovladače a posuvníku. |
| `presets` | `false` = bez předvoleb, nebo seznam: `type` (`slider`, `dial`, `entity`, `state`), `name`, `value`, `entity`, `action`, `icon`, `confirm`, `tap_action`, `hold_action`, `animation_rules`. |
| `layout` | `normal` nebo `compact` (jednoduchá podoba: posuvníky, bez předvoleb). |
| `dial_type` | `round` (kruhový) nebo `slider` (klasický posuvník místo ovladače). |
| `vertical` | Svislé posuvníky: `slider`, `dial_slider` (`true` / `false`). |
| `order` | Pořadí částí pod záhlavím: `dial`, `presets`, `slider`. |
| `elements` | Zobrazit / skrýt: `power_button`, `more_button`, `dial`, `presets`, `slider`. |
| `actions` | Ťuknutí a podržení částí karty (`icon`, `name`, `power`, `more`, `dial`, `slider`): `tap_action`, `hold_action` jako v HA. |
| `confirm` | Potvrzení před zapnutím / vypnutím (texty s `{name}`). |
| `sizes` | Tloušťky: `dial`, `dial_slider`, `slider`. |
| `style` | Vlastní vzhled karty (tokeny `--vi-*` bez předpony, např. `dial-arc: "270"`, `slider-style: ruler`, `switch-style: press`). |
| `slider_tokens` | Vzhled jen pro jeden posuvník: `slider`, `dial_slider`. |
| `aura` | Záře kolem karty: `mode`, `when`, `entity`, `state`, `rules`. |
| `switch_rules` | Animace přepínače zapnutí podle stavu entity. |

Pravidlo animace podle stavu: `entity` (jinak entita prvku), `attribute` (`state` nebo hodnota jako `brightness`, `color_temp`…), `op` (`eq`, `ne`, `gt`, `ge`, `lt`, `le`), `value`, `animation` (`static`, `pulse`, `breathe`, `blink`, `strobe`, `double`, `triple`, `flicker`, `heartbeat`), `speed` (100 ms – 30 s), `color`, `size` (px), `intensity` (0–100 %). Platí první splněné pravidlo.

Všechno jde nastavit i ve vizuálním editoru (tužka u karty). Velikost balíčku: asi 200 kB gzip (rozpočet 250 kB), bez vnějších závislostí.

Kruhový ovladač umí u všech karet i **druhý oblouk** a tlačítka **− / +** (sekce Ovladač):

```yaml
second_entity: input_number.rychlost   # druhý (vnitřní) oblouk, jen ukazuje hodnotu
second_min: 0
second_max: 100
dial_inner_tokens: { dial-style: dots } # vlastní styl druhého oblouku (stejné volby jako hlavní)
elements: { stepper: true }            # tlačítka − / + pod ovladačem
```

---

<p align="center">
  Líbí se vám Vi? Budu rád za jakoukoli podporu. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Podpořit_na-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Podpořit na GitHub Sponsors"></a>
</p>
