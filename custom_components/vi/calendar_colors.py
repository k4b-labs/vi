"""Barvy kalendářů ze zdroje (Google a další) a přidání události do Googlu s barvou a připomenutím pro kartu Kalendář.

Google: aktuální barvy ze seznamu kalendářů, přes přihlášení, které už má integrace Google v HA. HA sám barvu čte jen
při startu a ukládá jen nově přidaným kalendářům, takže změna v Googlu by se jinak projevila až po restartu.
Ostatní integrace: barva, kterou zná běžící entita (`initial_color`). Barvy Vi jen čte.
"""

from __future__ import annotations

import asyncio
import logging
import re
import time
from datetime import UTC, date, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

_LOGGER = logging.getLogger(__name__)

HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
GOOGLE = "google"
# Víc karet a otevřených stránek se ptá najednou; Googlu stačí jeden dotaz za minutu.
KEEP_S = 60
TIMEOUT_S = 10
# Kalendáře, které HA odvozuje z hlavního kalendáře účtu (mají jeho barvu).
DERIVED = ("-birthdays", "-work-location")

# Google přes rozhraní vrací původní paletu; ve svých aplikacích místo ní ukazuje novější odstíny (stejné pořadí barev).
# Vlastní barva kalendáře v paletě není a zůstane, jak je.
MODERN = {
    # kalendáře
    "#ac725e": "#795548", "#d06b64": "#e67c73", "#f83a22": "#d50000", "#fa573c": "#f4511e",
    "#ff7537": "#ef6c00", "#ffad46": "#f09300", "#42d692": "#009688", "#16a765": "#0b8043",
    "#7bd148": "#7cb342", "#b3dc6c": "#c0ca33", "#fbe983": "#e4c441", "#fad165": "#f6bf26",
    "#92e1c0": "#33b679", "#9fe1e7": "#039be5", "#9fc6e7": "#4285f4", "#4986e7": "#3f51b5",
    "#9a9cff": "#7986cb", "#b99aff": "#b39ddb", "#c2c2c2": "#616161", "#cabdbf": "#a79b8e",
    "#cca6ac": "#ad1457", "#f691b2": "#d81b60", "#cd74e6": "#8e24aa", "#a47ae2": "#9e69af",
    # události
    "#a4bdfc": "#7986cb", "#7ae7bf": "#33b679", "#dbadff": "#8e24aa", "#ff887c": "#e67c73",
    "#fbd75b": "#f6bf26", "#ffb878": "#f4511e", "#46d6db": "#039be5", "#e1e1e1": "#616161",
    "#5484ed": "#3f51b5", "#51b749": "#0b8043", "#dc2127": "#d50000",
}
# Barva události podle colorId 1–11.
EVENT_COLORS = ("#7986cb", "#33b679", "#8e24aa", "#e67c73", "#f6bf26", "#f4511e", "#039be5", "#616161", "#3f51b5", "#0b8043", "#d50000")
MAX_RANGE = timedelta(days=100)

# účet (entry_id) → (kdy, barvy podle ID kalendáře v Googlu)
_cache: dict[str, tuple[float, dict[str, str]]] = {}
_locks: dict[str, asyncio.Lock] = {}
# (účet, kalendář) → (kdy, barvy štítků událostí podle ID štítku)
_labels: dict[tuple[str, str], tuple[float, dict[str, str]]] = {}


def _hex(color: Any) -> str | None:
    return color.lower() if isinstance(color, str) and HEX.match(color) else None


async def _google(entry: Any) -> dict[str, str]:
    """Barvy kalendářů účtu; když Google neodpoví, platí poslední známé."""
    async with _locks.setdefault(entry.entry_id, asyncio.Lock()):
        at, known = _cache.get(entry.entry_id, (None, {}))
        if at is not None and time.monotonic() - at < KEEP_S:
            return known
        try:
            async with asyncio.timeout(TIMEOUT_S):
                result = await entry.runtime_data.service.async_list_calendars()
            known = {c.id: MODERN.get(color, color) for c in result.items if (color := _hex(c.background_color))}
        except Exception as err:  # noqa: BLE001 – bez internetu nebo přihlášení zůstanou poslední barvy
            _LOGGER.debug("Google calendar colors not available: %s", type(err).__name__)
        _cache[entry.entry_id] = (time.monotonic(), known)
        return known


async def colors(hass: HomeAssistant, entity_ids: list[str]) -> dict[str, str]:
    """Barva ze zdroje pro kalendáře, které ji mají; ostatní vynechá."""
    out: dict[str, str] = {}
    get: Any = getattr(hass.data.get("calendar"), "get_entity", None)
    if get is not None:
        for entity_id in entity_ids:
            if color := _hex(getattr(get(entity_id), "initial_color", None)):
                # Ostatní integrace (CalDAV…) mají barvu přesnou, paleta Googlu se jich netýká.
                out[entity_id] = color

    registry = er.async_get(hass)
    entries = {e.entry_id: e for e in hass.config_entries.async_loaded_entries(GOOGLE)}
    wanted: dict[str, list[tuple[str, str]]] = {}
    for entity_id in entity_ids:
        ent = registry.async_get(entity_id)
        if ent is None or ent.platform != GOOGLE or (entry := entries.get(ent.config_entry_id)) is None:
            continue
        # unique_id entity = „<účet>-<ID kalendáře>“, u odvozených ještě s příponou.
        calendar_id = str(ent.unique_id).removeprefix(f"{entry.unique_id}-")
        for suffix in DERIVED:
            calendar_id = calendar_id.removesuffix(suffix)
        wanted.setdefault(entry.entry_id, []).append((entity_id, calendar_id))
    for entry_id, found in zip(wanted, await asyncio.gather(*(_google(entries[i]) for i in wanted)), strict=True):
        for entity_id, calendar_id in wanted[entry_id]:
            if calendar_id in found:
                out[entity_id] = found[calendar_id]
    return out


async def _label_colors(entry: Any, calendar_id: str) -> dict[str, str]:
    """Barvy štítků událostí kalendáře; ptá se jen u kalendářů, kde nějaká událost štítek má."""
    key = (entry.entry_id, calendar_id)
    async with _locks.setdefault(f"{entry.entry_id}|{calendar_id}", asyncio.Lock()):
        at, known = _labels.get(key, (None, {}))
        if at is not None and time.monotonic() - at < KEEP_S:
            return known
        try:
            async with asyncio.timeout(TIMEOUT_S):
                calendar = await entry.runtime_data.service.async_get_calendar(calendar_id)
            labels = getattr(getattr(calendar, "label_properties", None), "event_labels", None) or []
            known = {x.id: MODERN.get(color, color) for x in labels if (color := _hex(x.background_color))}
        except Exception as err:  # noqa: BLE001 – platí poslední známé, jinak barva podle colorId
            _LOGGER.debug("Google event labels not available: %s", type(err).__name__)
        _labels[key] = (time.monotonic(), known)
        return known


async def event_colors(hass: HomeAssistant, entity_ids: list[str], start: str, end: str) -> dict[str, dict[str, str]]:
    """Barvy událostí, které mají v Googlu vlastní barvu: entita → „uid|opakování“ → barva.

    Události čte z paměti integrace Google (stejná data, jaká dává HA), HA jen barvu nepředává dál.
    """
    try:
        since, until = datetime.fromisoformat(start), datetime.fromisoformat(end)
        if since.tzinfo is None or until.tzinfo is None or not timedelta(0) < until - since <= MAX_RANGE:
            return {}
    except ValueError:
        return {}
    get: Any = getattr(hass.data.get("calendar"), "get_entity", None)
    if get is None:
        return {}
    registry = er.async_get(hass)
    entries = {e.entry_id: e for e in hass.config_entries.async_loaded_entries(GOOGLE)}
    out: dict[str, dict[str, str]] = {}
    for entity_id in entity_ids:
        ent = registry.async_get(entity_id)
        if ent is None or ent.platform != GOOGLE or (entry := entries.get(ent.config_entry_id)) is None:
            continue
        entity = get(entity_id)
        coordinator = getattr(entity, "coordinator", None)
        # Kalendáře s hledáním (YAML) nemají události v paměti; každý dotaz by šel do Googlu.
        if getattr(coordinator, "sync", None) is None:
            continue
        try:
            events = [e for e in await coordinator.async_get_events(since, until) if getattr(e, "color_id", None) or getattr(e, "event_label_id", None)]
        except Exception as err:  # noqa: BLE001 – ještě nenačteno; události zůstanou v barvě kalendáře
            _LOGGER.debug("Google events not available: %s", type(err).__name__)
            continue
        labels = await _label_colors(entry, entity.calendar_id) if any(getattr(e, "event_label_id", None) for e in events) else {}
        found: dict[str, str] = {}
        for e in events:
            number = str(e.color_id or "")
            by_id = EVENT_COLORS[int(number) - 1] if number.isdigit() and 1 <= int(number) <= len(EVENT_COLORS) else None
            if color := labels.get(getattr(e, "event_label_id", None) or "") or by_id:
                found[f"{e.ical_uuid}|{e.id if e.recurring_event_id else ''}"] = color
        if found:
            out[entity_id] = found
    return out


UNTIL = re.compile(r"UNTIL=(\d{8}T\d{6})(?!Z)")


def google_event(event: dict[str, Any], time_zone: str) -> dict[str, Any]:
    """Údaje události pro knihovnu Googlu; ValueError u neplatného data.

    Stejný tvar jako posílá HA, navíc barva (colorId) a připomenutí. Konec opakování s časem musí být v UTC.
    """
    zone = ZoneInfo(time_zone)
    start, end = str(event["dtstart"]), str(event["dtend"])
    if len(start) == 10:
        first, last = date.fromisoformat(start), date.fromisoformat(end)
        when = {"start": {"date": first}, "end": {"date": last}}
    else:
        first, last = (datetime.fromisoformat(x).replace(tzinfo=zone) for x in (start, end))
        when = {"start": {"date_time": first, "timezone": time_zone}, "end": {"date_time": last, "timezone": time_zone}}
    if last <= first:
        raise ValueError("end before start")
    out: dict[str, Any] = {"summary": event["summary"], **when}
    if rule := event.get("rrule"):
        until = lambda m: "UNTIL=" + datetime.strptime(m[1], "%Y%m%dT%H%M%S").replace(tzinfo=zone).astimezone(UTC).strftime("%Y%m%dT%H%M%SZ")  # noqa: E731
        out["recurrence"] = ["RRULE:" + UNTIL.sub(until, rule)]
    if color := event.get("color_id"):
        out["color_id"] = str(color)
    if "reminder" in event:
        minutes = event["reminder"]
        out["reminders"] = {"use_default": False, "overrides": [] if minutes is None else [{"method": "popup", "minutes": minutes}]}
    return out


async def create_event(hass: HomeAssistant, entity_id: str, event: dict[str, Any]) -> bool:
    """Založí událost v Googlu; False = není to zapisovatelný kalendář Google."""
    get: Any = getattr(hass.data.get("calendar"), "get_entity", None)
    ent = er.async_get(hass).async_get(entity_id)
    entity = get(entity_id) if get else None
    if ent is None or ent.platform != GOOGLE or entity is None or not int(entity.supported_features or 0) & 1:
        return False
    coordinator = entity.coordinator
    if getattr(coordinator, "sync", None) is None:
        return False
    # Knihovnu má HA jen s integrací Google, proto až tady.
    from gcal_sync.model import DateOrDatetime, Event, Reminders  # noqa: PLC0415

    data = google_event(event, hass.config.time_zone)
    recurrence = data.pop("recurrence", None)
    data |= {k: DateOrDatetime(**data[k]) for k in ("start", "end")}
    if "reminders" in data:
        data["reminders"] = Reminders(**data["reminders"])
    model = Event.model_validate(data)
    if recurrence:
        model.recurrence = recurrence
    await coordinator.sync.store_service.async_add_event(model)
    await coordinator.async_refresh()
    return True
