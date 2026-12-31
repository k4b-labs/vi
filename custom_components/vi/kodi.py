"""Co hraje Kodi: obrázek, pořad, kanál, doplněk, časy a další pořad (komenty O315, O325; docs/vyzkum/kodi.md).

Integrace Kodi v HA zahodí obrázek, který není uložený v Kodi (živá televize, doplňky), a u živého vysílání i délku.
Kodi samo to ví, proto se ho Vi zeptá přímo (JSON-RPC přes HTTP) s vlastním přihlášením, které uživatel zadá v nastavení
Vi (config_flow.py). Přihlášení integrace Kodi se nepoužívá; Kodi bez přihlášení ve Vi se přeskočí a karta ukáže jen to,
co ví HA. Ptá se, jen když Kodi hraje a někdo o to stojí: otevřená karta, nebo zapnuté entity (Nastavení → Zařízení
a služby → Vi → Nastavit). Povely: přepnutí kanálu ze seznamu na kartě (play) a v přímém režimu přehrávání (control).
Přímý režim (O381): televize má Kodi na obrazovce, ale HA se k němu nepřipojilo (port 9090) a hlásí ho vypnuté; karta
si o něj řekne a Vi se ptá i tak. Adresy obrázků mohou nést přihlašovací údaje, proto nejdou do
stavů, záznamů ani do prohlížeče; obrázek stáhne a podá HA.
"""

from __future__ import annotations

import asyncio
from collections import OrderedDict
from datetime import datetime, timedelta, timezone
import hashlib
import logging
import re
import time
import unicodedata
from typing import Any, Callable
from urllib.parse import quote

from aiohttp import BasicAuth, ClientError, ClientTimeout, web
from yarl import URL

from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.components.http import HomeAssistantView
from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_interval

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

KODI = "kodi"
DATA_KODI = f"{DOMAIN}_kodi"
CONF_KODI_ENTITIES = "kodi_entities"
# ID entity v registru → host, port, ssl, username, password
IMAGE_URL = "/api/vi/kodi_image/{entity_id}"
POLL = timedelta(seconds=30)
# V přímém režimu HA změny nehlásí, proto častěji (stejně často se ptá HA).
POLL_DIRECT = timedelta(seconds=10)
TIMEOUT = ClientTimeout(total=8)
MAX_IMAGE = 8 * 1024 * 1024
IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
ACTIVE = {"playing", "paused", "buffering"}
# Stavy, které HA ukazuje i u běžícího Kodi, když se k němu nepřipojí.
LOST = {"off", "unavailable", "unknown"}
# Povely přímého režimu: akce HA → metoda Kodi a její parametry.
CONTROLS: dict[str, tuple[str, dict[str, Any]]] = {
    "media_play_pause": ("Player.PlayPause", {}),
    "media_play": ("Player.PlayPause", {"play": True}),
    "media_pause": ("Player.PlayPause", {"play": False}),
    "media_stop": ("Player.Stop", {}),
    "media_next_track": ("Player.GoTo", {"to": "next"}),
    "media_previous_track": ("Player.GoTo", {"to": "previous"}),
    "media_seek": ("Player.Seek", {}),
}

ITEM_PROPS = [
    "title", "thumbnail", "fanart", "art", "showtitle", "plot", "genre", "season", "episode", "year", "duration",
    "artist", "album", "file", "channel", "channelnumber",
]
PLAYER_PROPS = [
    "time", "totaltime", "canseek", "live", "speed", "currentvideostream", "currentaudiostream", "currentsubtitle",
    "subtitleenabled",
]
GUIDE_PROPS = ["icon", "channelnumber", "hidden", "lastplayed", "broadcastnow", "broadcastnext"]
GUIDE_MAX_AGE = 180
GROUPS_MAX_AGE = 3600
ART_CACHE = 24 * 1024 * 1024
KODI_APP = "org.xbmc.kodi"
PHILIPS_KODI = "org.xbmc.kodi.Splash-org.xbmc.kodi"
START_WAIT = 75
PLOT_MAX = 280
CHANNEL_PROPS = ["icon", "thumbnail", "broadcastnow", "broadcastnext", "clientid"]

# Značky v názvech z doplňků: [COLOR red]…[/COLOR], [B], [CR]…
_BBCODE = re.compile(r"\[/?(?:COLOR|B|I|UPPERCASE|LOWERCASE|CAPITALIZE|LIGHT|CR)(?:[ =][^\]]*)?\]", re.IGNORECASE)
_PLUGIN = re.compile(r"plugin://([\w.\-]+)")

Listener = Callable[[], None]


# ---------- převod odpovědí Kodi (bez HA, testy v tests/test_kodi.py) ----------


def clean(value: Any) -> str:
    """Text bez značek Kodi."""
    return " ".join(_BBCODE.sub(" ", str(value or "")).split())


def seconds(value: Any) -> int | None:
    """{hours, minutes, seconds} → sekundy."""
    if not isinstance(value, dict):
        return None
    return int(value.get("hours") or 0) * 3600 + int(value.get("minutes") or 0) * 60 + int(value.get("seconds") or 0)


def utc(value: Any) -> str | None:
    """Čas z programu („2026-12-25 19:08:45“, vždy UTC) → ISO s časovou zónou."""
    try:
        when = datetime.strptime(str(value), "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
    except ValueError:
        return None
    return when.isoformat() if when.year > 1970 else None


def plugin_of(*texts: Any) -> str | None:
    """Id doplňku z adresy plugin://."""
    for text in texts:
        if found := _PLUGIN.search(str(text or "")):
            return found.group(1)
    return None


def images(item: dict[str, Any], channel: dict[str, Any] | None) -> list[str]:
    """Adresy obrázků od nejlepší: film plakát, jinak náhled pořadu, nakonec logo kanálu."""
    art = item.get("art") if isinstance(item.get("art"), dict) else {}
    now = (channel or {}).get("broadcastnow") or {}
    if channel is not None or item.get("type") == "channel":
        order = [item.get("thumbnail"), now.get("thumbnail"), art.get("thumb"), (channel or {}).get("icon"), art.get("icon")]
    elif item.get("type") == "movie":
        order = [art.get("poster"), item.get("thumbnail"), art.get("thumb"), item.get("fanart")]
    else:
        order = [item.get("thumbnail"), art.get("thumb"), art.get("poster"), art.get("tvshow.poster"), art.get("icon"), item.get("fanart")]
    out: list[str] = []
    for url in order:
        # Zástupné obrázky Kodi (DefaultVideo.png) nemají adresu.
        if isinstance(url, str) and "://" in url and "://Default" not in url and url not in out:
            out.append(url)
    return out


def launcher_of(hass: HomeAssistant, remote: str) -> str | None:
    """Entita Philips TV ve stejné místnosti jako ovladač: Kodi spustí i tam, kde ovladač Android TV ne (O344)."""
    entities, devices = er.async_get(hass), dr.async_get(hass)

    def area(entry: Any) -> str | None:
        device = devices.async_get(entry.device_id) if entry is not None and entry.device_id else None
        return (entry.area_id if entry is not None else None) or (device.area_id if device is not None else None)

    room = area(entities.async_get(remote))
    if room is None:
        return None
    found = [
        e.entity_id
        for e in entities.entities.values()
        if e.platform == "philips_js" and e.domain == "media_player" and not e.disabled_by and area(e) == room
    ]
    return found[0] if len(found) == 1 else None


def same_channel(name: Any) -> str:
    """Název kanálu k porovnání: „ČT1 HD“, „CT 1“ a „ČT1“ jsou tentýž kanál."""
    plain = unicodedata.normalize("NFKD", str(name or "")).encode("ascii", "ignore").decode().lower()
    plain = re.sub(r"\b(?:u?hd|fhd|sd|4k)\b", " ", plain)
    return re.sub(r"[^a-z0-9+&]", "", plain)


def art_key(url: Any) -> str | None:
    if not isinstance(url, str) or "://" not in url or "://Default" in url:
        return None
    return hashlib.sha256(url.encode()).hexdigest()[:16]


def programme(raw: Any, full: bool = True) -> dict[str, Any] | None:
    """Pořad z programu: název, začátek a konec v ms; u právě běžícího i popis a klíč obrázku."""
    if not isinstance(raw, dict) or not raw.get("title"):
        return None
    start, end = utc(raw.get("starttime")), utc(raw.get("endtime"))
    out = {
        "title": clean(raw.get("title")),
        "start": int(datetime.fromisoformat(start).timestamp() * 1000) if start else None,
        "end": int(datetime.fromisoformat(end).timestamp() * 1000) if end else None,
    }
    if not full:
        return out
    genre = raw.get("genre") or []
    plot = clean(raw.get("plot"))
    return {
        **out,
        "plot": (plot if len(plot) <= PLOT_MAX else plot[:PLOT_MAX].rsplit(" ", 1)[0] + "…") or None,
        "genre": ", ".join(clean(x) for x in (genre if isinstance(genre, list) else [genre]) if x) or None,
        "pic": art_key(raw.get("thumbnail")),
    }


def guide_channel(raw: dict[str, Any], groups: list[int]) -> dict[str, Any]:
    """Jeden kanál pro kartu; adresy obrázků jen jako klíče."""
    return {
        "id": raw.get("channelid"),
        "number": _number(raw.get("channelnumber")),
        "name": clean(raw.get("label")),
        "logo": art_key(raw.get("icon")),
        "last": str(raw.get("lastplayed") or "") or None,
        "groups": groups,
        "now": programme(raw.get("broadcastnow")),
        "next": programme(raw.get("broadcastnext"), full=False),
    }


def _number(value: Any) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) and value > 0 else None


def parse(
    item: dict[str, Any], props: dict[str, Any], channel: dict[str, Any] | None = None, source: str | None = None
) -> dict[str, Any]:
    """Odpovědi Kodi → jeden přehledný stav; adresy obrázků v něm nejsou."""
    now = (channel or {}).get("broadcastnow") or {}
    nxt = (channel or {}).get("broadcastnext") or {}
    live = bool(props.get("live")) or channel is not None
    start, end = utc(now.get("starttime")), utc(now.get("endtime"))
    duration = seconds(props.get("totaltime")) or None
    position = seconds(props.get("time"))
    # Délku dá i program, když ji přehrávač nezná.
    if not duration and start and end:
        begin = datetime.fromisoformat(start)
        duration = int((datetime.fromisoformat(end) - begin).total_seconds())
        position = max(0, int((datetime.now(timezone.utc) - begin).total_seconds()))
    video = props.get("currentvideostream") or {}
    audio = props.get("currentaudiostream") or {}
    sub = props.get("currentsubtitle") or {}
    genre = item.get("genre") or now.get("genre") or []
    artist = item.get("artist") or []
    return {
        "type": str(item.get("type") or "unknown"),
        "title": clean(item.get("title") or now.get("title") or item.get("label")),
        "show": clean(item.get("showtitle")) or None,
        "season": _number(item.get("season")),
        "episode": _number(item.get("episode")),
        "artist": ", ".join(clean(x) for x in artist if x) or None,
        "album": clean(item.get("album")) or None,
        "year": _number(item.get("year")) or _number(now.get("year")),
        "genre": ", ".join(clean(x) for x in (genre if isinstance(genre, list) else [genre]) if x) or None,
        "plot": clean(item.get("plot") or now.get("plot")) or None,
        "channel": clean(item.get("channel") or (channel or {}).get("label")) or None,
        "logo": art_key((channel or {}).get("icon")),
        "source": clean(source) or None,
        "live": live,
        "position": position,
        "duration": duration,
        "speed": props.get("speed") or 0,
        "can_seek": props.get("canseek") is True,
        "start": start,
        "end": end,
        "next": {"title": clean(nxt.get("title")), "start": utc(nxt.get("starttime")), "end": utc(nxt.get("endtime")), "plot": clean(nxt.get("plot")) or None} if nxt.get("title") else None,
        "video": f"{video['width']}×{video['height']}" if video.get("width") and video.get("height") else None,
        "video_codec": video.get("codec") or None,
        "audio": " · ".join(str(x) for x in (audio.get("language"), audio.get("codec"), f"{audio['channels']}.0" if audio.get("channels") in (1, 2) else f"{audio['channels'] - 1}.1" if audio.get("channels") else None) if x) or None,
        "subtitle": (sub.get("language") or sub.get("name") or None) if props.get("subtitleenabled") else None,
    }


# ---------- přihlášení z nastavení Vi ----------


def address(config: dict[str, Any]) -> tuple[str, BasicAuth | None]:
    """Základ adresy a přihlášení k webovému rozhraní Kodi."""
    host = str(config["host"])
    host = f"[{host}]" if ":" in host else host
    auth = BasicAuth(config["username"], config.get("password") or "") if config.get("username") else None
    return f"{'https' if config.get('ssl') else 'http'}://{host}:{config['port']}", auth


async def check(hass: HomeAssistant, config: dict[str, Any]) -> str | None:
    """Zkouška přihlášení při ukládání; None = v pořádku, jinak klíč chyby pro formulář."""
    base, auth = address(config)
    try:
        session = async_get_clientsession(hass, verify_ssl=False)
        async with session.post(f"{base}/jsonrpc", json={"jsonrpc": "2.0", "id": 1, "method": "JSONRPC.Ping"}, auth=auth, timeout=TIMEOUT) as res:
            if res.status in (401, 403):
                return "invalid_auth"
            data = await res.json(content_type=None) if res.status == 200 else None
    except (ClientError, TimeoutError, ValueError):
        return "cannot_connect"
    return None if isinstance(data, dict) and data.get("result") == "pong" else "cannot_connect"


# ---------- jedno Kodi ----------


class KodiPlayer:
    """Dotazy na jedno Kodi a poslední známý stav."""

    def __init__(self, hass: HomeAssistant, entity_id: str, config: dict[str, Any] | None) -> None:
        self.hass = hass
        self.entity_id = entity_id
        self.info: dict[str, Any] = {}
        self.updated = 0.0
        self.image_key: str | None = None
        self.listeners: list[Listener] = []
        # Kolik otevřených karet chce přímý režim.
        self.direct_wanted = 0
        self._image: tuple[str, bytes, str] | None = None
        self._busy = False
        self._again = False
        self._sources: dict[str, str] = {}
        self._guide: dict[str, Any] | None = None
        self.last_guide: dict[str, Any] | None = None
        self._guide_until = 0.0
        self._guide_lock = asyncio.Lock()
        self._groups: tuple[float, list[dict[str, Any]], dict[int, list[int]]] | None = None
        self._art_urls: dict[str, str] = {}
        self._art_old: dict[str, str] = {}
        # Logo právě puštěné stanice (seznam kanálů se kvůli němu nenačítá).
        self._logo: dict[str, str] = {}
        self._art: OrderedDict[str, tuple[bytes, str]] = OrderedDict()
        self._art_gate = asyncio.Semaphore(4)
        self._play_seq = 0
        self.base: str | None = None
        self.auth: BasicAuth | None = None
        self.connect(config)

    @callback
    def connect(self, config: dict[str, Any] | None) -> None:
        """Nové přihlášení z nastavení Vi; None = zrušené. Otevřené karty odebírají dál tentýž objekt."""
        self.base, self.auth = address(config) if config else (None, None)
        self._guide = self.last_guide = self._groups = None
        self._guide_until = 0.0

    @property
    def direct(self) -> bool:
        """Kodi je na obrazovce televize, ale HA k němu nemá spojení."""
        st = self.hass.states.get(self.entity_id)
        return self.direct_wanted > 0 and self.base is not None and (st is None or st.state in LOST)

    async def control(self, action: str, position: float | None = None) -> bool:
        """Povel přehrávání přímo do Kodi."""
        method, params = CONTROLS[action]
        if action == "media_seek":
            sec = max(0, int(position or 0))
            params = {"value": {"time": {"hours": sec // 3600, "minutes": sec % 3600 // 60, "seconds": sec % 60, "milliseconds": 0}}}
        try:
            players = await self._call("Player.GetActivePlayers")
            if not players:
                return False
            await self._call(method, {"playerid": players[0]["playerid"], **params})
        except (ClientError, TimeoutError, ValueError, KeyError, TypeError, AttributeError) as err:
            _LOGGER.debug("Kodi %s: povel selhal: %s", self.entity_id, type(err).__name__)
            return False
        self.hass.async_create_task(self._after_control())
        return True

    async def _after_control(self) -> None:
        # Kodi chvíli trvá, než povel provede.
        await asyncio.sleep(0.4)
        await self.refresh()

    async def _call(self, method: str, params: dict[str, Any] | None = None) -> Any:
        if self.base is None:
            raise ValueError("no login")
        body = {"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}}
        session = async_get_clientsession(self.hass, verify_ssl=False)
        async with session.post(f"{self.base}/jsonrpc", json=body, auth=self.auth, timeout=TIMEOUT) as res:
            res.raise_for_status()
            data = await res.json(content_type=None)
        if not isinstance(data, dict) or "result" not in data:
            raise ValueError(f"{method}: {(data or {}).get('error', {}).get('message', 'no result') if isinstance(data, dict) else 'no result'}")
        return data["result"]

    async def _try(self, method: str, params: dict[str, Any] | None = None) -> Any:
        """Doplňující dotaz: starší Kodi ho nemusí umět, zbytek platí dál."""
        try:
            return await self._call(method, params)
        except (ValueError, KeyError):
            return None

    async def _source(self, item: dict[str, Any], channel: dict[str, Any] | None) -> str | None:
        """Odkud se hraje: doplněk televize (PVR) nebo doplněk s videi."""
        if channel is not None:
            key = f"pvr{channel.get('clientid')}"
            if key not in self._sources:
                for c in (await self._try("PVR.GetClients") or {}).get("clients", []):
                    self._sources[f"pvr{c.get('clientid')}"] = str(c.get("label") or c.get("addonid") or "")
            return self._sources.get(key)
        addon = plugin_of(item.get("file"))
        if not addon:
            labels = await self._try("XBMC.GetInfoLabels", {"labels": ["Player.FilenameAndPath", "Player.PluginName"]}) or {}
            addon = plugin_of(labels.get("Player.FilenameAndPath")) or (str(labels.get("Player.PluginName") or "") or None)
        if not addon:
            return None
        if addon not in self._sources:
            details = (await self._try("Addons.GetAddonDetails", {"addonid": addon, "properties": ["name"]}) or {}).get("addon") or {}
            self._sources[addon] = str(details.get("name") or addon)
        return self._sources[addon]

    async def _read(self) -> tuple[dict[str, Any], list[str]]:
        players = await self._call("Player.GetActivePlayers")
        if not players:
            return {}, []
        pid = players[0]["playerid"]
        item = (await self._call("Player.GetItem", {"playerid": pid, "properties": ITEM_PROPS})).get("item") or {}
        props = await self._call("Player.GetProperties", {"playerid": pid, "properties": PLAYER_PROPS})
        channel = None
        if item.get("type") == "channel" and item.get("id"):
            channel = (await self._try("PVR.GetChannelDetails", {"channelid": item["id"], "properties": CHANNEL_PROPS}) or {}).get("channeldetails") or {}
            if (logo := art_key(channel.get("icon"))) is not None:
                self._logo = {logo: channel["icon"]}
        return parse(item, props, channel, await self._source(item, channel)), images(item, channel)

    async def refresh(self) -> None:
        """Zeptá se Kodi; souběžná žádost se provede jednou hned po té běžící."""
        if self._busy:
            self._again = True
            return
        self._busy = True
        try:
            while True:
                self._again = False
                await self._refresh_once()
                if not self._again:
                    return
        finally:
            self._busy = False

    async def _refresh_once(self) -> None:
        info: dict[str, Any] = {}
        urls: list[str] = []
        st = self.hass.states.get(self.entity_id)
        direct = self.direct
        if direct or (self.base is not None and st is not None and st.state in ACTIVE):
            try:
                info, urls = await self._read()
            except (ClientError, TimeoutError, ValueError, KeyError, TypeError, AttributeError) as err:
                # Bez textu chyby: mohla by v něm být adresa s přihlašovacími údaji.
                _LOGGER.debug("Kodi %s neodpovědělo: %s", self.entity_id, type(err).__name__)
                # Bez spojení HA by konec Kodi nikdo neohlásil: karta by ukazovala starý pořad napořád.
                if not direct:
                    return
                info, urls = {}, []
        self.updated = time.time()
        self.info = info
        key = hashlib.sha256("|".join(urls).encode()).hexdigest()[:16] if urls else None
        if key is None:
            self.image_key = None
        self._notify()
        # Nový obrázek se ohlásí, až když je stažený: karta nikdy neukáže rozbitý; nepovedený se zkusí příště znovu.
        if key is not None and key != self.image_key:
            self.image_key = key if await self._load(key, urls) else None
            self._notify()

    @callback
    def _notify(self) -> None:
        for listener in list(self.listeners):
            listener()

    async def _load(self, key: str, urls: list[str]) -> bool:
        for url in urls:
            if (got := await self._fetch(url)) is not None:
                self._image = (key, *got)
                return True
        return False

    def image(self) -> tuple[bytes, str] | None:
        """Obrázek toho, co hraje (drží se jen poslední)."""
        if self.image_key is None or self._image is None or self._image[0] != self.image_key:
            return None
        return self._image[1], self._image[2]

    # ---------- seznam kanálů ----------

    async def _read_groups(self) -> tuple[list[dict[str, Any]], dict[int, list[int]]]:
        """Skupiny kanálů a do kterých kanál patří; mění se zřídka."""
        if self._groups is not None and time.time() - self._groups[0] < GROUPS_MAX_AGE:
            return self._groups[1], self._groups[2]
        got = await self._try("PVR.GetChannelGroups", {"channeltype": "tv"})
        found = (got or {}).get("channelgroups") or []
        complete = bool(found)
        groups: list[dict[str, Any]] = []
        member: dict[int, list[int]] = {}
        sizes: dict[int, int] = {}
        for g in found:
            gid = g.get("channelgroupid")
            part = await self._try("PVR.GetChannels", {"channelgroupid": gid})
            complete = complete and part is not None
            ids = [c.get("channelid") for c in (part or {}).get("channels") or []]
            sizes[gid] = len(ids)
            groups.append({"id": gid, "name": clean(g.get("label"))})
            for cid in ids:
                member.setdefault(cid, []).append(gid)
        # Skupina se všemi kanály je totéž co celý seznam.
        groups = [g for g in groups if 0 < sizes[g["id"]] < len(member)]
        # Po startu Kodi televize teprve nabíhá: neúplné skupiny se neukládají.
        if complete:
            self._groups = (time.time(), groups, member)
        return groups, member

    async def guide(self) -> dict[str, Any]:
        """Kanály s tím, co na nich právě běží. Chyba spojení se vyhodí, rozhodne volající."""
        async with self._guide_lock:
            if self._guide is not None and time.time() < self._guide_until:
                return self._guide
            raw = (await self._call("PVR.GetChannels", {"channelgroupid": "alltv", "properties": GUIDE_PROPS})).get("channels") or []
            groups, member = await self._read_groups()
            shown = [c for c in raw if isinstance(c, dict) and not c.get("hidden")]
            urls = [u for c in shown for u in (c.get("icon"), (c.get("broadcastnow") or {}).get("thumbnail"))]
            # Předchozí seznam může být ještě na obrazovce, starší obrázky se zapomenou.
            self._art_old, self._art_urls = self._art_urls, {k: u for u in urls if (k := art_key(u)) is not None}
            channels = [guide_channel(c, member.get(c.get("channelid"), [])) for c in shown]
            now = time.time()
            ends = [c["now"]["end"] / 1000 for c in channels if c["now"] and c["now"]["end"] and c["now"]["end"] / 1000 > now]
            self._guide = {"groups": groups, "channels": channels}
            if channels:
                self.last_guide = self._guide
            self._guide_until = max(now + 20, min([now + GUIDE_MAX_AGE, *ends])) if channels else now
            return self._guide

    async def art(self, key: str) -> tuple[bytes, str] | None:
        """Logo kanálu nebo obrázek pořadu podle klíče ze seznamu; drží se v paměti jen do limitu."""
        if (got := self._art.get(key)) is not None:
            self._art.move_to_end(key)
            return got
        if (url := self._art_urls.get(key) or self._art_old.get(key) or self._logo.get(key)) is None:
            return None
        async with self._art_gate:
            got = self._art.get(key) or await self._fetch(url)
        if got is None:
            return None
        self._art[key] = got
        while sum(len(v[0]) for v in self._art.values()) > ART_CACHE:
            self._art.popitem(last=False)
        return got

    async def play(self, name: str, start: Callable[[], Any] | None = None, start_first: bool = False) -> bool:
        """Přepne na kanál podle názvu; když Kodi neběží (nebo není na obrazovce) a jde spustit, počká na něj.

        Novější volba starší zruší."""
        self._play_seq += 1
        seq = self._play_seq
        started = False
        seen = -1
        until = time.time() + START_WAIT
        if start is not None and start_first:
            started = True
            await start()
        while seq == self._play_seq:
            try:
                channels = (await self.guide())["channels"] if not started else (await self._fresh_guide())["channels"]
                hit = next((c for c in channels if c["name"] == name), None) or next((c for c in channels if same_channel(c["name"]) == same_channel(name)), None)
                if hit is not None:
                    await self._call("Player.Open", {"item": {"channelid": hit["id"]}})
                    return True
                # Při startu Kodi kanály přibývají: konec, až když se seznam už nemění.
                if not started or (channels and len(channels) == seen):
                    return False
                seen = len(channels)
            except (ClientError, TimeoutError, ValueError, KeyError, TypeError, AttributeError) as err:
                if start is None:
                    _LOGGER.debug("Kodi %s: přepnutí kanálu selhalo: %s", self.entity_id, type(err).__name__)
                    return False
                if not started:
                    started = True
                    await start()
            if time.time() > until:
                return False
            await asyncio.sleep(2)
        return False

    async def _fresh_guide(self) -> dict[str, Any]:
        self._guide_until = 0.0
        return await self.guide()

    async def _fetch(self, url: str) -> tuple[bytes, str] | None:
        if self.base is None:
            return None
        # Kodi umí podat i cizí obrázek, když se jeho adresa zabalí do image://; přímo jen zabezpečená adresa jako záloha.
        wrapped = url if url.startswith("image://") else f"image://{quote(url, safe='')}/"
        got = await self._get(f"{self.base}/image/{quote(wrapped, safe='')}", self.auth)
        if got is None and url.startswith("https://"):
            got = await self._get(url.split("|", 1)[0], None)
        return got

    async def _get(self, url: str, auth: BasicAuth | None) -> tuple[bytes, str] | None:
        try:
            session = async_get_clientsession(self.hass, verify_ssl=auth is None and not url.startswith(f"{self.base}/"))
            async with session.get(URL(url, encoded=True), auth=auth, timeout=TIMEOUT) as res:
                kind = (res.headers.get("Content-Type") or "").split(";")[0].strip().lower()
                if res.status != 200 or kind not in IMAGE_TYPES:
                    return None
                data = bytearray()
                async for part in res.content.iter_chunked(65536):
                    data += part
                    if len(data) > MAX_IMAGE:
                        return None
                return (bytes(data), kind) if data else None
        except (ClientError, TimeoutError, ValueError):
            return None


# ---------- všechna Kodi v HA ----------


class KodiManager:
    """Ptá se jen těch Kodi, která mají přihlášení v nastavení Vi a o která někdo stojí."""

    def __init__(self, hass: HomeAssistant, logins: dict[str, dict[str, Any]] | None = None) -> None:
        self.hass = hass
        self.logins = dict(logins or {})
        self.players: dict[str, KodiPlayer] = {}
        self.entities_on = False
        self.on_players: list[Callable[[KodiPlayer], None]] = []
        self._unsub: dict[str, CALLBACK_TYPE] = {}
        self._timer: CALLBACK_TYPE | None = None
        self._timer_direct: CALLBACK_TYPE | None = None

    def login(self, entity_id: str) -> dict[str, Any] | None:
        """Přihlášení z nastavení Vi; None = není Kodi, nebo pro něj přihlášení není vyplněné."""
        ent = er.async_get(self.hass).async_get(entity_id)
        if ent is None or ent.platform != KODI or not entity_id.startswith("media_player."):
            return None
        return self.logins.get(ent.id)

    def reachable(self, entity_id: str) -> bool:
        """Má Vi přihlášení k tomuto Kodi, nebo (u jiného přehrávače) aspoň k nějakému?"""
        kodis = self.all_ids()
        return any(self.login(i) for i in ([entity_id] if entity_id in kodis else kodis))

    def player(self, entity_id: str) -> KodiPlayer | None:
        """Kodi podle entity; None = entita nepatří integraci Kodi nebo k ní Vi nemá přihlášení."""
        if (login := self.login(entity_id)) is None:
            return None
        if (known := self.players.get(entity_id)) is not None:
            return known
        player = self.players[entity_id] = KodiPlayer(self.hass, entity_id, login)
        self._unsub[entity_id] = async_track_state_change_event(self.hass, [entity_id], self._changed)
        return player

    @callback
    def set_logins(self, logins: dict[str, dict[str, Any]]) -> None:
        """Změna v nastavení Vi platí hned i pro otevřené karty; po úplně prvním přihlášení je potřeba obnovit stránku."""
        old, self.logins = {i: self.login(i) for i in self.players}, dict(logins)
        for entity_id, player in self.players.items():
            if (login := self.login(entity_id)) != old[entity_id]:
                player.connect(login)
                if player.listeners:
                    self.hass.async_create_task(player.refresh())

    async def guide(self, entity_id: str, allowed: Callable[[str], bool]) -> tuple[KodiPlayer, dict[str, Any]] | None:
        """Program z daného Kodi; když neběží (nebo to Kodi není), z jiného, které uživatel smí vidět."""
        ids = [entity_id, *(i for i in self.all_ids() if i != entity_id and allowed(i))]
        for i in ids:
            st = self.hass.states.get(i)
            if (player := self.player(i)) is None or (not player.direct and (st is None or st.state in ("off", "unavailable"))):
                continue
            try:
                got = await player.guide()
            except (ClientError, TimeoutError, ValueError, KeyError, TypeError, AttributeError) as err:
                _LOGGER.debug("Kodi %s: seznam kanálů selhal: %s", i, type(err).__name__)
                continue
            if got["channels"]:
                return player, got
        # Neběží žádné Kodi: poslední známé kanály (bez prošlého programu), ať jde z karty jeden vybrat a Kodi spustit.
        for i in ids:
            known = self.player(i)
            if known is not None and known.last_guide is not None:
                return known, known.last_guide
        return None

    def all_ids(self) -> list[str]:
        return [e.entity_id for e in er.async_get(self.hass).entities.values() if e.platform == KODI and e.domain == "media_player" and not e.disabled_by]

    def _wanted(self, player: KodiPlayer) -> bool:
        return bool(player.listeners)

    @callback
    def _changed(self, event: Event) -> None:
        player = self.players.get(event.data["entity_id"])
        if player is not None and self._wanted(player):
            self.hass.async_create_task(player.refresh())

    async def _poll(self, _now: datetime) -> None:
        # Nový pořad v živém vysílání stav entity nezmění, proto i pravidelně, ale jen u toho, co hraje.
        for player in list(self.players.values()):
            st = self.hass.states.get(player.entity_id)
            if self._wanted(player) and st is not None and st.state in ACTIVE:
                await player.refresh()

    async def _poll_direct(self, _now: datetime) -> None:
        # Každé zvlášť: Kodi, které neodpovídá, nesmí zdržet ostatní.
        for player in self.players.values():
            if player.direct:
                self.hass.async_create_task(player.refresh())

    @callback
    def listen(self, player: KodiPlayer, listener: Listener, direct: bool = False) -> CALLBACK_TYPE:
        player.listeners.append(listener)
        if direct:
            player.direct_wanted += 1
            if self._timer_direct is None:
                self._timer_direct = async_track_time_interval(self.hass, self._poll_direct, POLL_DIRECT)
        if self._timer is None:
            self._timer = async_track_time_interval(self.hass, self._poll, POLL)
        self.hass.async_create_task(player.refresh())

        @callback
        def _remove() -> None:
            if listener in player.listeners:
                player.listeners.remove(listener)
                if direct:
                    player.direct_wanted -= 1
            if self._timer_direct is not None and not any(p.direct_wanted for p in self.players.values()):
                self._timer_direct()
                self._timer_direct = None
            if self._timer is not None and not any(p.listeners for p in self.players.values()):
                self._timer()
                self._timer = None

        return _remove

    @callback
    def unload(self) -> None:
        for unsub in self._unsub.values():
            unsub()
        self._unsub.clear()
        if self._timer is not None:
            self._timer()
            self._timer = None
        if self._timer_direct is not None:
            self._timer_direct()
            self._timer_direct = None


def get(hass: HomeAssistant) -> KodiManager | None:
    return hass.data.get(DATA_KODI)


def message(player: KodiPlayer, image: str | None) -> dict[str, Any]:
    """Zpráva pro kartu; now srovná hodiny prohlížeče."""
    return {**player.info, "direct": player.direct, "image": image, "updated": player.updated * 1000, "now": time.time() * 1000}


class KodiImageView(HomeAssistantView):
    """Obrázek pro kartu: jen přihlášený uživatel (podepsaná adresa) s právem číst přehrávač."""

    url = IMAGE_URL
    name = "api:vi:kodi_image"
    requires_auth = True

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass

    async def get(self, request: web.Request, entity_id: str) -> web.Response:
        user = request["hass_user"]
        manager = get(self.hass)
        if manager is None or not user.permissions.check_entity(entity_id, POLICY_READ):
            return web.Response(status=404)
        player = manager.players.get(entity_id)
        key = request.query.get("k")
        got = None if player is None else await player.art(key) if key else player.image()
        if got is None:
            return web.Response(status=404)
        return web.Response(body=got[0], content_type=got[1], headers={"Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff"})


@callback
def remove_empty_devices(hass: HomeAssistant, entry_id: str) -> None:
    """Zařízení Vi bez entit (po vypnutí volby Entity Kodi) by na stránce integrace zůstalo navždy (koment O382)."""
    devices, entities = dr.async_get(hass), er.async_get(hass)
    for device in list(dr.async_entries_for_config_entry(devices, entry_id)):
        if not er.async_entries_for_device(entities, device.id, include_disabled_entities=True):
            devices.async_remove_device(device.id)


@callback
def async_setup(hass: HomeAssistant, entities_on: bool, logins: dict[str, dict[str, Any]] | None = None) -> KodiManager:
    manager = hass.data[DATA_KODI] = KodiManager(hass, logins)
    manager.entities_on = entities_on
    if not hass.data.get(f"{DATA_KODI}_view"):
        hass.http.register_view(KodiImageView(hass))
        hass.data[f"{DATA_KODI}_view"] = True
    return manager
