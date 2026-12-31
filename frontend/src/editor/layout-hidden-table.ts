// Editor podle podoby (21. 12. 2026): pole, která se v dané podobě karty
// neuplatní. Zjištěno sondou `scripts/probe-podoby.mjs` (změna pole mění kartu v normální podobě, v této ne) a ověřeno v kódu.
// Podoba „normal“ = standardní (bez layout/view). Klíče = klíče překladů popisků polí; "*" = celá sekce; "!klíč" = jen samotné pole (doplňující pole pod ním se uplatní). Pole se jen skryje: uložená hodnota zůstává a v ostatních podobách
// je vidět. Volby, které karta předává do okna (Kamera živě, Světlo, schéma Topení a Energie), se neskrývají. Chování (potvrzení, ťuknutí) se tu neskrývá: platí i tam, kde ho karta nevykreslí.
export type LayoutHidden = Partial<Record<string, string[]>>;

export const LAYOUT_HIDDEN: Record<string, Record<string, LayoutHidden>> = {
  "vi-pool-card": {
    compact: { content: ["editor.text_slider_preset", "pool.ed_water_name"], values: ["*"], layout: ["pool.water", "pool.devices", "pool.ed_devices_width", "pool.ed_devices_panel", "editor.values_title", "mode.presets", "pool.ed_graph", "editor.values_width", "heat.ed_values_dividers"] },
    minimal: { content: ["editor.text_name", "editor.text_state", "editor.text_subtitle", "editor.text_slider_name", "editor.text_slider_value", "pool.ed_water_name"], values: ["*"], layout: ["pool.ed_el_power", "pool.water", "pool.devices", "pool.ed_devices_width", "pool.ed_devices_panel", "pool.target", "editor.values_title", "mode.presets", "pool.ed_graph"] },
  },
  "vi-clock-card": {
    compact: { content: ["clock.ed_greeting", "clock.ed_greeting_name", "clock.ed_seconds"], layout: ["clock.ed_clock", "clock.ed_temp"] },
    minimal: { content: ["clock.ed_greeting", "clock.ed_greeting_name", "clock.ed_date", "clock.ed_seconds"], layout: ["clock.ed_clock", "clock.ed_temp"] },
  },
  "vi-network-card": {
    minimal: { content: ["editor.text_name", "editor.text_state", "editor.text_subtitle"], layout: ["net.ed_pictures"] },
  },
  "vi-ports-card": {
    minimal: { content: ["editor.text_name", "editor.text_state", "editor.text_subtitle"] },
  },
  "vi-zigbee-card": {
    minimal: { content: ["editor.text_name", "editor.text_state", "editor.text_subtitle"] },
  },
  "vi-calendar-card": {
    month: { content: ["calendar.ed_max"], layout: ["calendar.week"] },
    compact: { layout: ["calendar.week", "calendar.add", "calendar.ed_delete"] },
    minimal: { content: ["editor.text_name", "editor.text_state", "editor.text_subtitle"], layout: ["calendar.week"] },
  },
  "vi-camera-card": {
    compact: { layout: ["camera.presets"], advanced: ["camera.ed_rec_root"] },
    minimal: { content: ["editor.text_name", "editor.text_state", "editor.text_subtitle"], layout: ["camera.presets", "editor.el_more"], advanced: ["camera.ed_rec_root"] },
  },
  "vi-room-card": {
    normal: { layout: ["room.ed_chip_lights"] },
    compact: { values: ["*"], layout: ["mode.presets", "editor.values_title"] },
    minimal: { content: ["editor.text_name", "editor.text_state", "editor.text_subtitle"], values: ["*"], layout: ["room.occupied", "room.ed_chip_windows", "room.playing", "room.ed_chip_lights", "mode.presets", "editor.values_title"] },
  },
  // Entity předvoleb a intenzity skryje editor pásku sám (vi-strip-card-editor.ts).
  "vi-strip-card": {
    compact: { layout: ["mode.presets"] },
  },
  "vi-charger-card": {
    compact: { values: ["*"], layout: ["mode.presets"] },
    minimal: { content: ["editor.text_name", "charger.ed_status"], values: ["*"], layout: ["editor.el_slider", "mode.presets", "editor.el_more"] },
  },
  "vi-person-card": {
    compact: { entity: ["person.phone_battery", "person.ed_since"] },
    minimal: { entity: ["person.phone_battery", "person.ed_since"], content: ["editor.text_name", "editor.text_state"] },
  },
  "vi-weather-card": {
    compact: { layout: ["editor.values_title", "editor.values_width", "heat.ed_values_dividers"] },
    minimal: { content: ["editor.text_name", "editor.text_state", "editor.text_subtitle"], layout: ["weather.el_rain_note"] },
  },
  "vi-ventilation-card": {
    compact: { values: ["*"], layout: ["vent.ed_show_temps", "mode.presets", "vent.ed_graph"] },
  },
  "vi-robot-card": {
    picture: { content: ["!editor.text_name"], layout: ["robot.map", "editor.el_more"] },
    compact: { layout: ["editor.el_more"] },
    minimal: { layout: ["editor.el_more"] },
  },
  "vi-cover-card": {
    compact: { content: ["cover.text_position"], values: ["editor.presets_show", "editor.buttons_width"], layout: ["editor.el_more"] },
    minimal: { content: ["cover.text_position"], values: ["editor.presets_show", "editor.buttons_width"], layout: ["editor.el_more"] },
  },
  "vi-scenes-card": {
    minimal: { content: ["scenes.text_item_name"] },
  },
  "vi-sensor-card": {
    graph: { content: ["!editor.text_name"] },
    minimal: { content: ["sensor.text_trend", "switch.ed_changed", "editor.text_subtitle"], values: ["*"], graph: ["*"], layout: ["editor.section_graph"] },
  },
  "vi-appliance-card": {
    compact: { values: ["*"], layout: ["mode.presets"] },
    minimal: { content: ["editor.text_name", "editor.text_state", "editor.text_subtitle"], values: ["*"], layout: ["appliance.ed_progress", "mode.presets", "editor.el_more"] },
  },
  "vi-thermostat-card": {
    compact: { content: ["thermo.text_last", "thermo.text_current"], values: ["*"], dial: ["*"], modes: ["*"], graph: ["*"], layout: ["editor.el_power", "editor.el_more", "editor.el_dial", "thermo.el_stepper", "mode.presets", "editor.section_modes"] },
    minimal: { content: ["thermo.text_state", "thermo.text_current"], values: ["*"], dial: ["*"], modes: ["*"], graph: ["*"], layout: ["editor.el_power", "editor.el_more", "editor.el_dial", "thermo.el_stepper", "mode.presets", "editor.section_modes"] },
  },
  "vi-printer-card": {
    compact: { values: ["*"], layout: ["mode.presets", "printer.ed_image"] },
    minimal: { content: ["editor.text_name", "editor.text_state", "editor.text_subtitle"], values: ["*"], layout: ["mode.presets", "editor.el_more", "printer.ed_image", "appliance.ed_progress"] },
  },
  "vi-heating-curve-card": {
    compact: { content: ["curve.ed_outdoor_header"] },
  },
  "vi-template-card": {
    minimal: { layout: ["template.ed_power"] },
  },
  "vi-notify-card": {
    compact: { layout: ["notify.dismiss_all"] },
    minimal: { content: ["editor.text_state"], layout: ["notify.dismiss_all"] },
  },
  "vi-fan-card": {
    compact: { values: ["*"], layout: ["mode.presets", "fan.ed_scales"] },
    minimal: { content: ["editor.text_name", "editor.text_state", "editor.text_subtitle"], values: ["*"], layout: ["editor.el_slider", "mode.presets", "fan.oscillate", "fan.reverse", "editor.el_more"] },
  },
  "vi-alarm-card": {
    minimal: { layout: ["editor.el_more"] },
  },
  "vi-lock-card": {
    minimal: { layout: ["editor.el_more"] },
  },
  "vi-irrigation-card": {
    compact: { values: ["*"], layout: ["mode.presets"] },
    minimal: { content: ["editor.text_name", "editor.text_state", "editor.text_subtitle", "editor.text_slider_name", "editor.text_slider_value"], values: ["*"], layout: ["editor.el_slider", "mode.presets", "editor.el_more"] },
  },
  "vi-media-card": {
    normal: { playback: ["audio.pb_shuffle"] },
    player: { content: ["audio.text_sound_mode", "editor.text_subtitle"], values: ["*"], dial: ["audio.control"], modes: ["*"], layout: ["audio.cover_place", "editor.el_more", "editor.el_dial", "audio.el_buttons", "audio.mute", "audio.sources", "audio.sound_modes", "editor.section_playback"] },
    compact: { values: ["audio.sources_show", "audio.sources_arrange"], modes: ["audio.modes_show"], layout: ["audio.el_buttons", "audio.mute", "audio.sources", "audio.sound_modes"], playback: ["audio.pb_shuffle"] },
    minimal: { content: ["audio.text_state", "audio.text_source", "audio.text_sound_mode"], values: ["audio.sources_show", "audio.sources_arrange"], modes: ["audio.modes_show"], layout: ["editor.el_power", "editor.el_more", "editor.el_dial", "audio.el_buttons", "audio.sources", "audio.sound_modes"] },
  },
  "vi-tv-card": {
    compact: { content: ["audio.text_source"], screen: ["tv.picture", "tv.picture_place", "audio.cover_size", "tv.progress", "tv.screen_volume", "audio.pb_kodi_next", "audio.pb_kodi_plot", "audio.pb_kodi_source"], remote: ["*"], channels: ["*"], guard: ["*"], values: ["audio.sources_show", "audio.sources_arrange"], layout: ["audio.el_buttons", "audio.mute", "editor.section_remote", "audio.channels", "audio.sources"] },
    minimal: { content: ["editor.text_state", "audio.text_source", "editor.text_subtitle"], screen: ["tv.picture", "tv.picture_place", "audio.cover_size", "tv.progress", "tv.screen_volume", "audio.pb_kodi_next", "audio.pb_kodi_plot", "audio.pb_kodi_source"], remote: ["*"], channels: ["*"], guard: ["*"], values: ["*"], layout: ["editor.el_power", "editor.el_more", "editor.el_dial", "audio.el_buttons", "editor.section_remote", "audio.channels", "audio.sources", "editor.values_title"] },
  },
  "vi-car-card": {
    compact: { content: ["car.ed_show_location"], layout: ["editor.el_more"] },
    minimal: { content: ["car.ed_show_location", "car.ed_show_changed"], layout: ["editor.el_more"] },
  },
  "vi-battery-card": {
    chips: { content: ["editor.text_name", "entities.text_count"], layout: ["entities.el_header"] },
  },
  "vi-storage-card": {
    compact: { values: ["*"], layout: ["storage.ed_graph", "storage.ed_graph_source", "storage.ed_cells", "mode.presets"] },
    minimal: { content: ["editor.text_name", "editor.text_state", "editor.text_subtitle"], values: ["*"], layout: ["storage.ed_graph", "storage.ed_graph_source", "storage.ed_cells", "editor.el_slider", "mode.presets", "editor.el_more"] },
  },
  "vi-entities-card": {
    chips: { content: ["entities.text_count"], layout: ["entities.el_header", "entities.switch_all"] },
  },
  "vi-photo-card": {
    compact: { content: ["photo.ed_interval"] },
    minimal: { content: ["photo.ed_interval"] },
  },
};
