# Scenes and scripts card (`custom:vi-scenes-card`)

*[Česky](cs/scenes.md) · [All cards](../../README.md#cards)*

A grid of tiles that run scenes, scripts, buttons and automations (any other entity is toggled). The active scene is highlighted: until its lights change (the default; scenes with different lights can be active at the same time, and a newer scene sharing a light cancels the older one), the one last run from the card, or based on an `input_select` / `select` helper that the card switches itself when running. A running script pulses and a tap stops it; after running, the icon briefly shows ✓. Without a list of scenes, it makes tiles from the helper's options. Layouts: tiles, chips (`layout: compact`) and icons only (`layout: minimal`). Holding a tile opens the details. Optional: ↶ Restore the previous state of the lights (with several scenes, a choice of which one to restore), a brightness slider for the active scene, tapping the active scene turns off its lights, a window with the script's fields before running, groups by room, a state under the tile name, and a carousel (`arrange: wheel`): scenes on a rotating ring, dragging rotates it, tapping the middle one runs it, tapping a side one rotates and runs it (or only rotates, `side_tap: rotate`).

![Scenes and scripts card](../snimky/sceny-380.png)

```yaml
type: custom:vi-scenes-card
name: Living room
active_entity: input_select.mode   # optional: active scene based on a helper
active: until_change                # until_change (until the lights change) / last / entity / none
active_minutes: 0                   # the last one run stays active only for N minutes (0 = always)
transition: 2                       # scene transition in seconds
running_tap: stop                   # running script: stop / restart
active_tap: restart                 # active scene: restart (run again) / off (turn off its lights)
undo: 30                            # ↶ Restore: how many seconds after running (0 = no)
group_by: area                      # groups: area (by area) / custom (group on the tile)
arrange: wheel                      # grid (grid, default) / wheel (carousel; the earlier chips_scroll: true = carousel of chips)
side_tap: run                       # carousel, tapping a side scene: run (rotate and run) / rotate (rotate only)
elements: { brightness: true }      # brightness slider for the active scene
columns: 3                          # without it, follows the card width
texts: { item_state: true }         # state under the tile name: Active / Running / On / when it last ran
scenes:
  - scene.cinema
  - { entity: scene.evening, color: "#ba68c8", option: Evening }
  - { entity: script.good_night, data: { brightness: 30 }, confirm: { change: "Run Good night?" } }
  - { entity: script.heat_up, ask_fields: true, group: Living room }   # window with the script's fields (without it: when there is no data)
```

Run feedback (✓, a running script pulses and a tap stops it) is optionally available on the Entities and Button cards too: `run_feedback: true`.

More examples: [docs/priklady/vi-scenes-card.yaml](../priklady/vi-scenes-card.yaml).

---

<p align="center">
  Do you like Vi? I'll be glad for any support. ❤️<br>
  <a href="https://github.com/sponsors/k4b-labs"><img src="https://img.shields.io/badge/Sponsor_on-GitHub_Sponsors-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub Sponsors"></a>
</p>
