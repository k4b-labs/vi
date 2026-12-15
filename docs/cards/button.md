# Button card (`custom:vi-button-card`)

*[Česky](cs/button.md) · [All cards](../../README.md#cards)*

A small card with just an icon or a state (a quarter of the width in sections). A tap turns it on / off, a hold opens the details; both can be configured, as can the confirmation and the state-based animations.

![Button card](../snimky/tlacitko-380.png)

```yaml
type: custom:vi-button-card
entity: light.living_room
texts: { icon: true, name: true, state: false }   # what to show (the older show / show_name are still read)
style:
  radius-button-from: icon   # card outline follows the icon (icon), the default (card), or custom (custom)
  space-button-gap: 8px      # gap between the outline and the icon
```

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
