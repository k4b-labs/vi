// Vstupní bod balíčku Vi.
import { viFirstInCardPicker } from "./core/card-picker-first";
import { VI_VERSION } from "./const";
import { define } from "./core/define";
import { ensureFonts } from "./core/fonts";
import { localize, preloadLanguage } from "./core/localize";
import { ViPanel } from "./settings/vi-panel";
import { ViProbeCard, PROBE_CARD_EDITOR, PROBE_CARD_TYPE } from "./cards/vi-probe-card";
import { ViProbeCardEditor } from "./cards/vi-probe-card-editor";
import { ViIcon } from "./core/vi-icon";
import { MODE_CARD_EDITOR, MODE_CARD_TYPE, ViModeCard } from "./cards/vi-mode-card";
import { ViModeCardEditor } from "./cards/vi-mode-card-editor";
import { LIGHT_CARD_EDITOR, LIGHT_CARD_TYPE, ViLightCard } from "./cards/vi-light-card";
import { ViSwitchCard, SWITCH_CARD_EDITOR, SWITCH_CARD_TYPE } from "./cards/vi-switch-card";
import { ViSwitchCardEditor } from "./cards/vi-switch-card-editor";
import { ViSensorCard, SENSOR_CARD_EDITOR, SENSOR_CARD_TYPE } from "./cards/vi-sensor-card";
import { ViSensorCardEditor } from "./cards/vi-sensor-card-editor";
import { ViGraphCard, GRAPH_CARD_EDITOR, GRAPH_CARD_TYPE } from "./cards/vi-graph-card";
import { ViGraphCardEditor } from "./cards/vi-graph-card-editor";
import { ENTITIES_CARD_EDITOR, ENTITIES_CARD_TYPE, ViEntitiesCard } from "./cards/vi-entities-card";
import { ViEntitiesCardEditor } from "./cards/vi-entities-card-editor";
import { SCENES_CARD_EDITOR, SCENES_CARD_TYPE, ViScenesCard } from "./cards/vi-scenes-card";
import { ViScenesCardEditor } from "./cards/vi-scenes-card-editor";
import { ViVentilationCard, VENT_CARD_EDITOR, VENT_CARD_TYPE } from "./cards/vi-ventilation-card";
import { ViVentilationCardEditor } from "./cards/vi-ventilation-card-editor";
import { ViFanCard, FAN_CARD_EDITOR, FAN_CARD_TYPE } from "./cards/vi-fan-card";
import { ViFanCardEditor } from "./cards/vi-fan-card-editor";
import { ViTimerCard, TIMER_CARD_EDITOR, TIMER_CARD_TYPE } from "./cards/vi-timer-card";
import { ViTimerCardEditor } from "./cards/vi-timer-card-editor";
import { ViApplianceCard, APPLIANCE_CARD_EDITOR, APPLIANCE_CARD_TYPE } from "./cards/vi-appliance-card";
import { ViApplianceCardEditor } from "./cards/vi-appliance-card-editor";
import { ViBatteryCard, BATTERY_CARD_EDITOR, BATTERY_CARD_TYPE } from "./cards/vi-battery-card";
import { ViBatteryCardEditor } from "./cards/vi-battery-card-editor";
import { ViNotifyCard, NOTIFY_CARD_EDITOR, NOTIFY_CARD_TYPE } from "./cards/vi-notify-card";
import { ViNotifyCardEditor } from "./cards/vi-notify-card-editor";
import { ViChargerCard, CHARGER_CARD_EDITOR, CHARGER_CARD_TYPE } from "./cards/vi-charger-card";
import { ViChargerCardEditor } from "./cards/vi-charger-card-editor";
import { ViStorageCard, STORAGE_CARD_EDITOR, STORAGE_CARD_TYPE } from "./cards/vi-storage-card";
import { ViStorageCardEditor } from "./cards/vi-storage-card-editor";
import { ViStripCard, STRIP_CARD_EDITOR, STRIP_CARD_TYPE } from "./cards/vi-strip-card";
import { ViStripCardEditor } from "./cards/vi-strip-card-editor";
import { ViCalendarCard, CALENDAR_CARD_EDITOR, CALENDAR_CARD_TYPE } from "./cards/vi-calendar-card";
import { ViCalendarCardEditor } from "./cards/vi-calendar-card-editor";
import { ViNetworkCard, NETWORK_CARD_EDITOR, NETWORK_CARD_TYPE } from "./cards/vi-network-card";
import { ViNetworkCardEditor } from "./cards/vi-network-card-editor";
import { ViPortsCard, PORTS_CARD_EDITOR, PORTS_CARD_TYPE } from "./cards/vi-ports-card";
import { ViPortsCardEditor } from "./cards/vi-ports-card-editor";
import { ViZigbeeCard, ZIGBEE_CARD_EDITOR, ZIGBEE_CARD_TYPE } from "./cards/vi-zigbee-card";
import { ViZigbeeCardEditor } from "./cards/vi-zigbee-card-editor";
import { ViRoomCard, ROOM_CARD_EDITOR, ROOM_CARD_TYPE } from "./cards/vi-room-card";
import { ViRoomCardEditor } from "./cards/vi-room-card-editor";
import { ViPersonCard, PERSON_CARD_EDITOR, PERSON_CARD_TYPE } from "./cards/vi-person-card";
import { ViPersonCardEditor } from "./cards/vi-person-card-editor";
import { ViIrrigationCard, IRRIGATION_CARD_EDITOR, IRRIGATION_CARD_TYPE } from "./cards/vi-irrigation-card";
import { ViIrrigationCardEditor } from "./cards/vi-irrigation-card-editor";
import { ViTemplateCard, TEMPLATE_CARD_EDITOR, TEMPLATE_CARD_TYPE } from "./cards/vi-template-card";
import { ViTemplateCardEditor } from "./cards/vi-template-card-editor";
import { ViClockCard, CLOCK_CARD_EDITOR, CLOCK_CARD_TYPE } from "./cards/vi-clock-card";
import { ViClockCardEditor } from "./cards/vi-clock-card-editor";
import { ViPrinterCard, PRINTER_CARD_EDITOR, PRINTER_CARD_TYPE } from "./cards/vi-printer-card";
import { ViPrinterCardEditor } from "./cards/vi-printer-card-editor";
import { ViThermostatCard, THERMOSTAT_CARD_EDITOR, THERMOSTAT_CARD_TYPE } from "./cards/vi-thermostat-card";
import { ViCoverCard, COVER_CARD_EDITOR, COVER_CARD_TYPE } from "./cards/vi-cover-card";
import { ViCoverCardEditor } from "./cards/vi-cover-card-editor";
import { ViLockCard, LOCK_CARD_EDITOR, LOCK_CARD_TYPE } from "./cards/vi-lock-card";
import { ViLockCardEditor } from "./cards/vi-lock-card-editor";
import { ViAlarmCard, ALARM_CARD_EDITOR, ALARM_CARD_TYPE } from "./cards/vi-alarm-card";
import { ViAlarmCardEditor } from "./cards/vi-alarm-card-editor";
import { ViRobotCard, ROBOT_CARD_EDITOR, ROBOT_CARD_TYPE } from "./cards/vi-robot-card";
import { ViRobotCardEditor } from "./cards/vi-robot-card-editor";
import { ViCarCard, CAR_CARD_EDITOR, CAR_CARD_TYPE } from "./cards/vi-car-card";
import { ViCarCardEditor } from "./cards/vi-car-card-editor";
import { ViCarStats } from "./parts/car-stats-view";
import { ViCare } from "./parts/care";
import { ViCameraCard, CAMERA_CARD_EDITOR, CAMERA_CARD_TYPE } from "./cards/vi-camera-card";
import { CAMERA_RECORDINGS, ViCameraRecordings } from "./parts/camera-recordings";
import { ViCameraCardEditor } from "./cards/vi-camera-card-editor";
import { ViPhotoCard, PHOTO_CARD_EDITOR, PHOTO_CARD_TYPE } from "./cards/vi-photo-card";
import { ViPhotoCardEditor } from "./cards/vi-photo-card-editor";
import { ViWeatherCard, WEATHER_CARD_EDITOR, WEATHER_CARD_TYPE } from "./cards/vi-weather-card";
import { ViWeatherCardEditor } from "./cards/vi-weather-card-editor";
import { ViPictureCard, PICTURE_CARD_EDITOR, PICTURE_CARD_TYPE } from "./cards/vi-picture-card";
import { ViPictureCardEditor } from "./cards/vi-picture-card-editor";
import { ViPoolCard, POOL_CARD_EDITOR, POOL_CARD_TYPE } from "./cards/vi-pool-card";
import { ViPoolCardEditor } from "./cards/vi-pool-card-editor";
import { ViThermostatCardEditor } from "./cards/vi-thermostat-card-editor";
import { ViHeatingCard, HEATING_CARD_EDITOR, HEATING_CARD_TYPE } from "./cards/vi-heating-card";
import { ViHeatingCardEditor } from "./cards/vi-heating-card-editor";
import { ViEnergyCard, ENERGY_CARD_EDITOR, ENERGY_CARD_TYPE } from "./cards/vi-energy-card";
import { ViEnergyCardEditor } from "./cards/vi-energy-card-editor";
import { ViPoolSchema, POOL_SCHEMA_TYPE, POOL_SCHEMA_EDITOR } from "./cards/vi-pool-schema";
import { ViVentSchema, VENT_SCHEMA_TYPE, VENT_SCHEMA_EDITOR } from "./cards/vi-vent-schema";
import { ViVentSchemaEditor } from "./cards/vi-vent-schema-editor";
import { ViPoolSchemaEditor } from "./cards/vi-pool-schema-editor";
import { ViHeatingCurveCard, CURVE_CARD_EDITOR, CURVE_CARD_TYPE } from "./cards/vi-heating-curve-card";
import { ViHeatingCurveCardEditor } from "./cards/vi-heating-curve-card-editor";
import { ViSettingsCard, SETTINGS_CARD_EDITOR, SETTINGS_CARD_TYPE } from "./cards/vi-settings-card";
import { ViSettingsCardEditor } from "./cards/vi-settings-card-editor";
import { ViMediaCard, MEDIA_CARD_EDITOR, MEDIA_CARD_TYPE } from "./cards/vi-media-card";
import { ViMediaCardEditor } from "./cards/vi-media-card-editor";
import { TV_CARD_EDITOR, TV_CARD_TYPE, ViTvCard } from "./cards/vi-tv-card";
import { ViTvCardEditor } from "./cards/vi-tv-card-editor";
import { ViLightCardEditor } from "./cards/vi-light-card-editor";
import { BUTTON_CARD_EDITOR, BUTTON_CARD_TYPE, ViButtonCard } from "./cards/vi-button-card";
import { ViButtonCardEditor } from "./cards/vi-button-card-editor";
import { CHOOSER_CARD_EDITOR, CHOOSER_CARD_TYPE, ViChooserCard, ViChooserEditor } from "./cards/vi-chooser-card";
import { HSTACK_CARD_TYPE, ViHorizontalStackCard, ViStackCardEditor, ViVerticalStackCard, STACK_EDITOR, VSTACK_CARD_TYPE } from "./cards/vi-stack-card";
import { ViPopupCard, ViPopupCardEditor, POPUP_CARD_EDITOR, POPUP_CARD_TYPE } from "./cards/vi-popup-card";
import { startPopupRouter } from "./parts/popup-router";
import { startDev } from "./dev-hooks";
import { ViPerfProbe } from "./settings/vi-perf-probe";
import { ViPanelPreview, PANEL_PREVIEW } from "./settings/panel-preview";
import { ViEntityPicker } from "./editor/vi-entity-picker";
import { ViPopupPicker } from "./editor/vi-popup-picker";
import { ViIconPicker } from "./editor/vi-icon-picker";
import { ViColorPicker } from "./editor/color-picker";
import { ViActionList } from "./editor/vi-action-list";
import { ViGridLayout } from "./editor/vi-grid-layout";
import { ViControlPreview } from "./editor/control-settings";
import { applyCachedTokens } from "./tokens/engine";
import { applyPerfMode } from "./core/perf-mode";
import { startAutoCalibration } from "./core/perf-auto";
import { registerViProperties } from "./core/register-properties";
import { startSettingsSync } from "./core/settings-sync";

// Jazyk uživatele se načte dřív, než se karty zaregistrují (jinak by první vykreslení bylo anglicky).
await preloadLanguage();

interface CustomCardEntry {
  type: string;
  name: string;
  description?: string;
  preview?: boolean;
  documentationURL?: string;
}

declare global {
  interface Window {
    customCards?: CustomCardEntry[];
  }
}

// Proměnné s plynulým přechodem (barva stavu, síla záře).
registerViProperties();
// Tokeny z cache hned na začátku, aby při načítání neblikal vestavěný vzhled.
applyCachedTokens();
// Plný, nebo úsporný režim podle volby tohoto zařízení.
applyPerfMode();
// Volba Auto: jednou na zařízení (a po nové verzi) změří výkon a případně zapne úsporný režim.
startAutoCalibration();
// Pak nastavení z HA: přijdou hned po připojení a znovu po každé změně.
startSettingsSync();

define("vi-panel", ViPanel);
define(PROBE_CARD_TYPE, ViProbeCard);
define(PROBE_CARD_EDITOR, ViProbeCardEditor);
define("vi-icon", ViIcon);
define(MODE_CARD_TYPE, ViModeCard);
define(MODE_CARD_EDITOR, ViModeCardEditor);
define(LIGHT_CARD_TYPE, ViLightCard);
define(LIGHT_CARD_EDITOR, ViLightCardEditor);
define(SWITCH_CARD_TYPE, ViSwitchCard);
define(SWITCH_CARD_EDITOR, ViSwitchCardEditor);
define(SENSOR_CARD_TYPE, ViSensorCard);
define(SENSOR_CARD_EDITOR, ViSensorCardEditor);
define(GRAPH_CARD_TYPE, ViGraphCard);
define(GRAPH_CARD_EDITOR, ViGraphCardEditor);
define(ENTITIES_CARD_TYPE, ViEntitiesCard);
define(ENTITIES_CARD_EDITOR, ViEntitiesCardEditor);
define(SCENES_CARD_TYPE, ViScenesCard);
define(SCENES_CARD_EDITOR, ViScenesCardEditor);
define(THERMOSTAT_CARD_TYPE, ViThermostatCard);
define(THERMOSTAT_CARD_EDITOR, ViThermostatCardEditor);
define(VENT_CARD_TYPE, ViVentilationCard);
define(VENT_CARD_EDITOR, ViVentilationCardEditor);
define(FAN_CARD_TYPE, ViFanCard);
define(FAN_CARD_EDITOR, ViFanCardEditor);
define(TIMER_CARD_TYPE, ViTimerCard);
define(TIMER_CARD_EDITOR, ViTimerCardEditor);
define(APPLIANCE_CARD_TYPE, ViApplianceCard);
define(APPLIANCE_CARD_EDITOR, ViApplianceCardEditor);
define(BATTERY_CARD_TYPE, ViBatteryCard);
define(BATTERY_CARD_EDITOR, ViBatteryCardEditor);
define(NOTIFY_CARD_TYPE, ViNotifyCard);
define(NOTIFY_CARD_EDITOR, ViNotifyCardEditor);
define(CHARGER_CARD_TYPE, ViChargerCard);
define(CHARGER_CARD_EDITOR, ViChargerCardEditor);
define(STORAGE_CARD_TYPE, ViStorageCard);
define(STORAGE_CARD_EDITOR, ViStorageCardEditor);
define(STRIP_CARD_TYPE, ViStripCard);
define(STRIP_CARD_EDITOR, ViStripCardEditor);
define(CALENDAR_CARD_TYPE, ViCalendarCard);
define(CALENDAR_CARD_EDITOR, ViCalendarCardEditor);
define(NETWORK_CARD_TYPE, ViNetworkCard);
define(NETWORK_CARD_EDITOR, ViNetworkCardEditor);
define(PORTS_CARD_TYPE, ViPortsCard);
define(PORTS_CARD_EDITOR, ViPortsCardEditor);
define(ZIGBEE_CARD_TYPE, ViZigbeeCard);
define(ZIGBEE_CARD_EDITOR, ViZigbeeCardEditor);
define(ROOM_CARD_TYPE, ViRoomCard);
define(ROOM_CARD_EDITOR, ViRoomCardEditor);
define(PERSON_CARD_TYPE, ViPersonCard);
define(PERSON_CARD_EDITOR, ViPersonCardEditor);
define(IRRIGATION_CARD_TYPE, ViIrrigationCard);
define(IRRIGATION_CARD_EDITOR, ViIrrigationCardEditor);
define(TEMPLATE_CARD_TYPE, ViTemplateCard);
define(TEMPLATE_CARD_EDITOR, ViTemplateCardEditor);
define(CLOCK_CARD_TYPE, ViClockCard);
define(CLOCK_CARD_EDITOR, ViClockCardEditor);
define(PRINTER_CARD_TYPE, ViPrinterCard);
define(PRINTER_CARD_EDITOR, ViPrinterCardEditor);
define(COVER_CARD_TYPE, ViCoverCard);
define(COVER_CARD_EDITOR, ViCoverCardEditor);
define(LOCK_CARD_TYPE, ViLockCard);
define(LOCK_CARD_EDITOR, ViLockCardEditor);
define(ALARM_CARD_TYPE, ViAlarmCard);
define(ALARM_CARD_EDITOR, ViAlarmCardEditor);
define(ROBOT_CARD_TYPE, ViRobotCard);
define(ROBOT_CARD_EDITOR, ViRobotCardEditor);
define(CAR_CARD_TYPE, ViCarCard);
define(CAR_CARD_EDITOR, ViCarCardEditor);
define("vi-car-stats", ViCarStats);
define("vi-care", ViCare);
define(CAMERA_CARD_TYPE, ViCameraCard);
define(CAMERA_CARD_EDITOR, ViCameraCardEditor);
define(CAMERA_RECORDINGS, ViCameraRecordings);
define(PHOTO_CARD_TYPE, ViPhotoCard);
define(PHOTO_CARD_EDITOR, ViPhotoCardEditor);
define(WEATHER_CARD_TYPE, ViWeatherCard);
define(WEATHER_CARD_EDITOR, ViWeatherCardEditor);
define(PICTURE_CARD_TYPE, ViPictureCard);
define(PICTURE_CARD_EDITOR, ViPictureCardEditor);
define(POOL_CARD_TYPE, ViPoolCard);
define(POOL_CARD_EDITOR, ViPoolCardEditor);
define(HEATING_CARD_TYPE, ViHeatingCard);
define(HEATING_CARD_EDITOR, ViHeatingCardEditor);
define(ENERGY_CARD_TYPE, ViEnergyCard);
define(ENERGY_CARD_EDITOR, ViEnergyCardEditor);
define(POOL_SCHEMA_TYPE, ViPoolSchema);
define(POOL_SCHEMA_EDITOR, ViPoolSchemaEditor);
define(VENT_SCHEMA_TYPE, ViVentSchema);
define(VENT_SCHEMA_EDITOR, ViVentSchemaEditor);
define(CURVE_CARD_TYPE, ViHeatingCurveCard);
define(CURVE_CARD_EDITOR, ViHeatingCurveCardEditor);
define(SETTINGS_CARD_TYPE, ViSettingsCard);
define(SETTINGS_CARD_EDITOR, ViSettingsCardEditor);
define(MEDIA_CARD_TYPE, ViMediaCard);
define(MEDIA_CARD_EDITOR, ViMediaCardEditor);
define(TV_CARD_TYPE, ViTvCard);
define(TV_CARD_EDITOR, ViTvCardEditor);
define(BUTTON_CARD_TYPE, ViButtonCard);
define(BUTTON_CARD_EDITOR, ViButtonCardEditor);
define(CHOOSER_CARD_TYPE, ViChooserCard);
define(CHOOSER_CARD_EDITOR, ViChooserEditor);
define(VSTACK_CARD_TYPE, ViVerticalStackCard);
define(HSTACK_CARD_TYPE, ViHorizontalStackCard);
define(STACK_EDITOR, ViStackCardEditor);
define(POPUP_CARD_TYPE, ViPopupCard);
define(POPUP_CARD_EDITOR, ViPopupCardEditor);
// Popupy podle adresy #nazev, i z jiné stránky dashboardu.
startPopupRouter();

// Připomínky a návrhy (jen vývojové sestavení pro testovací HA).
startDev();
define("vi-perf-probe", ViPerfProbe);
define(PANEL_PREVIEW, ViPanelPreview);
define("vi-entity-picker", ViEntityPicker);
define("vi-popup-picker", ViPopupPicker);
define("vi-icon-picker", ViIconPicker);
define("vi-color-picker", ViColorPicker);
define("vi-action-list", ViActionList);
define("vi-grid-layout", ViGridLayout);
define("vi-control-preview", ViControlPreview);

// Seznam karet pro výběr v HA. Jazyk z prohlížeče, protože hass tu ještě není.
// Písma Vi (hodnoty a popisky) ze složky integrace.
ensureFonts();

window.customCards = window.customCards ?? [];
// Ve výběru karet HA jen jedna položka „Vi“ (bez velkého náhledu); konkrétní kartu Vi
// uživatel vybere v jejím editoru (22. 11. 2026). Ostatní typy fungují dál podle YAML.
if (!window.customCards.some((c) => c.type === CHOOSER_CARD_TYPE)) {
  window.customCards.push({
    type: CHOOSER_CARD_TYPE,
    name: localize(undefined, "chooser.name"),
    description: localize(undefined, "chooser.description"),
    preview: true,
  });
}

viFirstInCardPicker(CHOOSER_CARD_TYPE);

console.info(`%c VI %c ${VI_VERSION} `, "background:#35c6ff;color:#000", "");
