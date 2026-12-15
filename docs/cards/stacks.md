# Card stacks (`custom:vi-vertical-stack-card`, `custom:vi-horizontal-stack-card`)

*[Česky](cs/stacks.md) · [All cards](../../README.md#cards)*

Vi - Vertical (one below another) and Vi - Horizontal (side by side): a single glass card containing any cards (Vi or others). In Horizontal, wide cards are drawn at their normal width and scaled down to fit.

```yaml
type: custom:vi-horizontal-stack-card
borders: true      # each nested card with its own background and border
scale: true        # Horizontal only, on by default
card_width: 380    # width at which the card is drawn before scaling down
cards:
  - type: custom:vi-light-card
    entity: light.living_room
  - type: custom:vi-light-card
    entity: light.kitchen
```

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
