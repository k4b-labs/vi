"""Platforma cover integrace Vi: rolety s polohou podle času (timed_cover.py, koment O86)."""

from __future__ import annotations

import logging
from typing import Any

from homeassistant.components.cover import ATTR_POSITION, CoverEntity, CoverEntityFeature
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.event import async_call_later, async_track_time_interval
from homeassistant.helpers.restore_state import RestoreEntity

from .timed_cover import DATA_TIMED, TICK, Motion, TimedCovers, now

_LOGGER = logging.getLogger(__name__)


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    mgr: TimedCovers | None = hass.data.get(DATA_TIMED)
    if mgr is not None:
        mgr.attach(async_add_entities)


class TimedCover(CoverEntity, RestoreEntity):
    """Roleta Vi: ovládá původní roletu, polohu počítá z doby chodu."""

    _attr_should_poll = False
    _attr_assumed_state = True
    _attr_supported_features = (
        CoverEntityFeature.OPEN | CoverEntityFeature.CLOSE | CoverEntityFeature.STOP | CoverEntityFeature.SET_POSITION
    )

    def __init__(self, mgr: TimedCovers, source: str, item: dict[str, Any]) -> None:
        self.mgr = mgr
        self.source = source
        self._attr_unique_id = f"vi_timed_{source}"
        self.entity_id = f"cover.vi_{source.split('.', 1)[1]}"
        self.motion = Motion(item["open_s"], item["close_s"])
        self.item = item
        self._end: CALLBACK_TYPE | None = None
        self._tick: CALLBACK_TYPE | None = None
        self._stop_at_end = False

    # ---------- nastavení a stav ----------

    def configure(self, item: dict[str, Any]) -> None:
        self.item = item
        self.motion.open_s = item["open_s"]
        self.motion.close_s = item["close_s"]
        if self.hass is not None:
            self.async_write_ha_state()

    @property
    def name(self) -> str:
        if self.item.get("name"):
            return str(self.item["name"])
        st = self.hass.states.get(self.source) if self.hass is not None else None
        base = st.attributes.get("friendly_name") if st is not None else None
        return str(base or self.source.split(".", 1)[1].replace("_", " "))

    @property
    def device_class(self) -> str | None:
        st = self.hass.states.get(self.source) if self.hass is not None else None
        return st.attributes.get("device_class") if st is not None else None

    @property
    def available(self) -> bool:
        st = self.hass.states.get(self.source) if self.hass is not None else None
        return st is not None and st.state != "unavailable"

    @property
    def current_cover_position(self) -> int:
        return int(round(self.motion.current(now())))

    @property
    def is_closed(self) -> bool:
        return not self.motion.dir and self.motion.current(now()) <= 0.5

    @property
    def is_opening(self) -> bool:
        return self.motion.dir > 0

    @property
    def is_closing(self) -> bool:
        return self.motion.dir < 0

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        out: dict[str, Any] = {
            "vi_timed_source": self.source,
            "open_time": self.item["open_s"],
            "close_time": self.item["close_s"],
        }
        if tilt := self.item.get("tilt_deg"):
            out["tilt_deg_max"] = tilt
            out["tilt_degrees"] = round(self.motion.current(now()) / 100.0 * tilt, 1)
        return out

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        last = await self.async_get_last_state()
        pos = last.attributes.get("current_position") if last is not None else None
        try:
            self.motion.pos = min(100.0, max(0.0, float(pos))) if pos is not None else 0.0
        except (TypeError, ValueError):
            self.motion.pos = 0.0

    async def async_will_remove_from_hass(self) -> None:
        self.cancel()

    def cancel(self) -> None:
        if self._end:
            self._end()
            self._end = None
        if self._tick:
            self._tick()
            self._tick = None

    # ---------- pohyb ----------

    async def _send(self, service: str) -> None:
        await self.hass.services.async_call(
            "cover", service, {"entity_id": self.source}, blocking=False, context=self.mgr.context()
        )

    def _run(self, direction: int, target: float | None, send_stop: bool) -> None:
        """Sleduje pohyb; na konci (cíl) pošle stop, na kraji motor zastaví sám."""
        self.cancel()
        secs = self.motion.start(direction, now(), target)
        self._stop_at_end = send_stop
        self._end = async_call_later(self.hass, max(0.0, secs), self._arrived)
        self._tick = async_track_time_interval(self.hass, self._on_tick, TICK)
        self.async_write_ha_state()

    @callback
    def _on_tick(self, _now: Any) -> None:
        self.async_write_ha_state()

    async def _arrived(self, _now: Any) -> None:
        self._end = None
        stop = self._stop_at_end and self.motion.dir != 0
        self.motion.finish()
        self.cancel()
        self.async_write_ha_state()
        if stop:
            await self._send("stop_cover")

    async def async_open_cover(self, **kwargs: Any) -> None:
        await self._send("open_cover")
        self._run(1, None, False)

    async def async_close_cover(self, **kwargs: Any) -> None:
        await self._send("close_cover")
        self._run(-1, None, False)

    async def async_stop_cover(self, **kwargs: Any) -> None:
        if not self.motion.dir:
            return  # v klidu by stop u Somfy RTS poslal roletu do oblíbené polohy (My)
        self.cancel()
        self.motion.halt(now())
        await self._send("stop_cover")
        self.async_write_ha_state()

    async def async_set_cover_position(self, **kwargs: Any) -> None:
        want = float(kwargs.get(ATTR_POSITION, 0))
        if want >= 99.5:
            await self.async_open_cover()
            return
        if want <= 0.5:
            await self.async_close_cover()
            return
        cur = self.motion.current(now())
        if abs(want - cur) < 1:
            return
        direction = 1 if want > cur else -1
        # Mění-li se směr za pohybu, motor nejdřív zastavit.
        if self.motion.dir and self.motion.dir != direction:
            self.motion.halt(now())
            await self._send("stop_cover")
        if self.motion.dir != direction:
            await self._send("open_cover" if direction > 0 else "close_cover")
        self._run(direction, want, True)

    async def async_calibrate(self) -> None:
        """Srovnat: počítá s úplně otevřenou roletou a úplně ji zavře (konec = 0 %)."""
        self.cancel()
        self.motion.halt(now())
        self.motion.pos = 100.0
        await self.async_close_cover()

    @callback
    def external(self, service: str, data: dict[str, Any]) -> None:
        """Příkaz pro původní roletu odjinud přes HA: poloha se sleduje, nic se neposílá."""
        if service == "open_cover":
            self._run(1, None, False)
        elif service == "close_cover":
            self._run(-1, None, False)
        elif service == "stop_cover" and self.motion.dir:
            self.cancel()
            self.motion.halt(now())
            self.async_write_ha_state()
