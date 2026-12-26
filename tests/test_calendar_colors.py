"""Kalendář: barvy ze zdroje, aktuální barvy z Googlu bez restartu, jen kalendáře, které uživatel smí číst."""

import asyncio
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

from ha_stubs import load

cal, ws = load("calendar_colors", "websocket")

ENT = {
    "calendar.google": SimpleNamespace(initial_color="#9FE1E7"),
    "calendar.tajny": SimpleNamespace(initial_color="#123456"),
    "calendar.mistni": SimpleNamespace(initial_color=None),
    "calendar.stary": SimpleNamespace(),
    "calendar.divny": SimpleNamespace(initial_color="red;}"),
}
REG = {
    "calendar.google": SimpleNamespace(platform="google", unique_id="ja@x.cz-rodina@group", config_entry_id="g1"),
    "calendar.ja": SimpleNamespace(platform="google", unique_id="ja@x.cz-ja@x.cz", config_entry_id="g1"),
    "calendar.narozeniny": SimpleNamespace(platform="google", unique_id="ja@x.cz-ja@x.cz-birthdays", config_entry_id="g1"),
    "calendar.odpojeny": SimpleNamespace(platform="google", unique_id="b-c", config_entry_id="g2"),
    "calendar.mistni": SimpleNamespace(platform="local_calendar", unique_id="z", config_entry_id="l"),
}
cal.er = SimpleNamespace(async_get=lambda _h: SimpleNamespace(async_get=REG.get))


def answer(**colors):
    return SimpleNamespace(items=[SimpleNamespace(id=i, background_color=c) for i, c in colors.items()])


def home(service=None):
    entry = SimpleNamespace(entry_id="g1", unique_id="ja@x.cz", runtime_data=SimpleNamespace(service=service))
    return SimpleNamespace(
        data={"calendar": SimpleNamespace(get_entity=ENT.get)},
        config_entries=SimpleNamespace(async_loaded_entries=lambda d: [entry] if d == "google" and service else []),
    )


class Colors(unittest.TestCase):
    def setUp(self):
        cal._cache.clear()
        cal._locks.clear()
        cal._labels.clear()

    def test_entity_color_only_valid(self):
        r = asyncio.run(cal.colors(home(), [*ENT, "calendar.neni"]))
        self.assertEqual(r, {"calendar.google": "#9fe1e7", "calendar.tajny": "#123456"})

    def test_google_change_without_restart(self):
        items = {"rodina@group": "#AA0000", "ja@x.cz": "#00aa00"}
        service = SimpleNamespace(async_list_calendars=AsyncMock(side_effect=lambda: answer(**items)))
        h, ids = home(service), list(REG)

        async def run():
            first, _ = await asyncio.gather(cal.colors(h, ids), cal.colors(h, ids))
            self.assertEqual(first, {"calendar.google": "#aa0000", "calendar.ja": "#00aa00", "calendar.narozeniny": "#00aa00"})
            self.assertEqual(service.async_list_calendars.await_count, 1)
            items["rodina@group"] = "#0000bb"
            at, known = cal._cache["g1"]
            cal._cache["g1"] = (at - cal.KEEP_S - 1, known)
            self.assertEqual((await cal.colors(h, ids))["calendar.google"], "#0000bb")
            # Výpadek: zůstanou poslední barvy a Google se nezahltí dotazy.
            service.async_list_calendars.side_effect = OSError("offline")
            cal._cache["g1"] = (at - cal.KEEP_S - 1, cal._cache["g1"][1])
            for _ in range(3):
                self.assertEqual((await cal.colors(h, ids))["calendar.google"], "#0000bb")
            self.assertEqual(service.async_list_calendars.await_count, 3)

        asyncio.run(run())

    def test_modern_palette(self):
        service = SimpleNamespace(async_list_calendars=AsyncMock(return_value=answer(**{"rodina@group": "#B99AFF", "ja@x.cz": "#123123"})))
        r = asyncio.run(cal.colors(home(service), ["calendar.google", "calendar.ja"]))
        self.assertEqual(r, {"calendar.google": "#b39ddb", "calendar.ja": "#123123"})

    def test_event_colors(self):
        def ev(uid, color=None, label=None, series=None):
            return SimpleNamespace(ical_uuid=uid, id=f"{uid}_1", recurring_event_id=series, color_id=color, event_label_id=label)

        events = [ev("a"), ev("b", "8", "neznamy", "b"), ev("c", "1", "L1"), ev("d", "99")]
        coordinator = SimpleNamespace(sync=object(), async_get_events=AsyncMock(return_value=events))
        label = SimpleNamespace(id="L1", background_color="#ABCDEF")
        service = SimpleNamespace(async_get_calendar=AsyncMock(return_value=SimpleNamespace(label_properties=SimpleNamespace(event_labels=[label]))))
        h = home(service)
        h.data["calendar"].get_entity = {"calendar.google": SimpleNamespace(coordinator=coordinator, calendar_id="rodina@group")}.get
        args = ("2026-12-01T00:00:00.000Z", "2027-01-04T00:00:00.000Z")
        want = {"calendar.google": {"b|b_1": "#616161", "c|": "#abcdef"}}
        self.assertEqual(asyncio.run(cal.event_colors(h, ["calendar.google", "calendar.mistni", "calendar.odpojeny"], *args)), want)
        # Štítky se nenačtou: platí colorId.
        cal._labels.clear()
        service.async_get_calendar.side_effect = OSError("offline")
        self.assertEqual(asyncio.run(cal.event_colors(h, ["calendar.google"], *args))["calendar.google"], {"b|b_1": "#616161", "c|": "#7986cb"})
        for bad in (("x", "y"), (args[1], args[0]), ("2026-01-01T00:00:00Z", "2030-01-01T00:00:00Z")):
            self.assertEqual(asyncio.run(cal.event_colors(h, ["calendar.google"], *bad)), {})

    def test_new_event(self):
        e = cal.google_event({"summary": "x", "dtstart": "2026-07-01T17:00:00", "dtend": "2026-07-01T18:00:00", "rrule": "FREQ=DAILY;UNTIL=20260731T170000", "color_id": 8, "reminder": 30}, "Europe/Prague")
        self.assertEqual(e["recurrence"], ["RRULE:FREQ=DAILY;UNTIL=20260731T150000Z"])
        self.assertEqual(e["color_id"], "8")
        self.assertEqual(e["reminders"]["overrides"], [{"method": "popup", "minutes": 30}])
        day = cal.google_event({"summary": "x", "dtstart": "2026-07-01", "dtend": "2026-07-02", "reminder": None}, "Europe/Prague")
        self.assertEqual(day["reminders"], {"use_default": False, "overrides": []})
        self.assertNotIn("color_id", day)
        for bad in ({"dtstart": "2026-07-02", "dtend": "2026-07-01"}, {"dtstart": "2026-13-01", "dtend": "2026-13-02"}):
            self.assertRaises(ValueError, cal.google_event, {"summary": "x", **bad}, "Europe/Prague")

    def test_create_needs_control_and_google(self):
        c = MagicMock()
        c.user.permissions.check_entity = lambda _e, p: p == "read"
        msg = {"id": 1, "entity": "calendar.mistni", "event": {"summary": "x", "dtstart": "2026-07-01", "dtend": "2026-07-02"}}
        asyncio.run(ws.ws_calendar_create(home(), c, msg))
        self.assertEqual(c.send_error.call_args.args[1], ws.websocket_api.ERR_UNAUTHORIZED)
        c.user.permissions.check_entity = lambda *_: True
        asyncio.run(ws.ws_calendar_create(home(), c, msg))
        self.assertEqual(c.send_error.call_args.args[1], "not_supported")
        c.send_result.assert_not_called()

    def test_read_permission(self):
        c = MagicMock()
        c.user.permissions.check_entity = lambda e, _p: e != "calendar.tajny"
        asyncio.run(ws.ws_calendar_colors(home(), c, {"id": 1, "entities": ["calendar.google", "calendar.tajny"]}))
        c.send_result.assert_called_once_with(1, {"colors": {"calendar.google": "#9fe1e7"}})


if __name__ == "__main__":
    unittest.main()
