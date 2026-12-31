"""Síť UniFi pro karty Mapa sítě a Port Manager: vlastní přihlášení Vi ke konzoli (config_flow.py), jen čtení.

Čte se zařízení, klienti, Wi-Fi a sítě a prohlížeči se pošle jen výběr polí (nikdy hesla Wi-Fi ani nastavení konzole).
Zátěž: jedno čtení pro všechny karty; s otevřenou kartou po LIVE_S, jinak po IDLE_S.
Kartě zdroj ukazuje senzor (sensor.py): kdo ho smí číst, smí vidět i mapu.
"""

from __future__ import annotations

import asyncio
import logging
import time
from collections.abc import Callable
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er

from .unifi_console import Console, ConsoleClient, ConsoleError, shared

_LOGGER = logging.getLogger(__name__)

DATA_HUBS = "vi_network_hubs"
DATA_WATCH = "vi_network_watch"
UNIQUE = "vi_network_"
LIVE_S = 10
IDLE_S = 60
# Názvy sítí a zapnuté Wi-Fi se mění zřídka.
CONF_S = 60
BANDS = {"ng": "2.4", "na": "5", "6e": "6"}


def _dicts(value: Any) -> list[dict[str, Any]]:
    return [x for x in value if isinstance(x, dict)] if isinstance(value, list) else []


def _dict(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _num(value: Any) -> int | float | None:
    if isinstance(value, bool) or value is None:
        return None
    try:
        n = float(value)
    except (TypeError, ValueError):
        return None
    return None if n != n or abs(n) == float("inf") else int(n) if n == int(n) else n


def _bits(value: Any) -> int | None:
    """Konzole udává rychlost v bajtech za sekundu."""
    n = _num(value)
    return None if n is None else round(n * 8)


def _text(value: Any) -> str | None:
    return value.strip() or None if isinstance(value, str) else None


def _mac(value: Any) -> str | None:
    return value.lower() if isinstance(value, str) and value else None


def _role(d: dict[str, Any]) -> str:
    kind = str(d.get("type") or "")
    if kind in ("ugw", "uxg", "udm", "ucg"):
        return "gateway"
    if kind == "uap" or (kind != "usw" and d.get("radio_table")):
        return "ap"
    return "switch"


def _clean(item: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in item.items() if v is not None and v != []}


def _port(p: dict[str, Any], vlans: dict[str, int]) -> dict[str, Any] | None:
    if (idx := _num(p.get("port_idx"))) is None:
        return None
    up = p.get("up") is True
    return _clean({
        "port": idx,
        "name": _text(p.get("name")),
        "up": up,
        "speed": (_num(p.get("speed")) or None) if up else None,
        "sfp": str(p.get("media") or "").upper().startswith("SFP") or None,
        "poe_on": p.get("poe_enable") is True or None,
        "poe": _num(p.get("poe_power")) or None,
        "poe_cap": p.get("port_poe") is True or None,
        "disabled": p.get("enable") is False or None,
        "uplink": p.get("is_uplink") is True or str(p.get("network_name") or "").lower().startswith("wan") or None,
        "stp": _text(p.get("stp_state")) if up else None,
        "vlan": vlans.get(str(p.get("native_networkconf_id"))),
        # Port vysílá směrem k zařízení, to je jeho stahování.
        "down": _bits(p.get("tx_bytes-r")),
        "up_bits": _bits(p.get("rx_bytes-r")),
        # Celkem v bajtech od posledního restartu switche.
        "down_total": _num(p.get("tx_bytes")) or None,
        "up_total": _num(p.get("rx_bytes")) or None,
    })


def _device(d: dict[str, Any], vlans: dict[str, int]) -> dict[str, Any]:
    role = _role(d)
    radios = {r.get("radio"): r for r in _dicts(d.get("radio_table"))}
    link = _dict(d.get("uplink")) or _dict(d.get("last_uplink"))
    wireless = link.get("type") == "wireless"
    state = _num(d.get("state"))
    return _clean({
        "mac": _mac(d["mac"]),
        "name": _text(d.get("name")),
        "role": role,
        "model": _text(d.get("model")),
        "ip": _text(d.get("ip")) if role != "gateway" else None,
        "state": "online" if state == 1 else "offline" if state == 0 else None,
        "stp": _num(d.get("stp_priority")) if role != "ap" else None,
        "version": _text(d.get("version")),
        "poe_max": _num(d.get("total_max_power")) or None,
        "parent": None if role == "gateway" else _mac(link.get("uplink_mac")),
        "port": None if wireless else _num(link.get("uplink_remote_port")),
        "port_in": None if wireless else _num(link.get("port_idx")),
        "speed": None if wireless else _num(link.get("speed")) or None,
        "wireless": wireless or None,
        "ports": [x for p in _dicts(d.get("port_table")) if (x := _port(p, vlans))],
        "wifis": [
            _clean({"ssid": v["essid"], "band": BANDS.get(str(v.get("radio"))), "channel": _num(v.get("channel")), "width": _num(_dict(radios.get(v.get("radio"))).get("ht"))})
            for v in _dicts(d.get("vap_table"))
            if v.get("up") is not False and _text(v.get("essid"))
        ],
    })


def _client_name(c: dict[str, Any]) -> str | None:
    """Název od uživatele, název zařízení UniFi (kamery z Protect), nebo síťové jméno; `xn--` je zakódovaná diakritika."""
    own = next((n for k in ("unifi_device_info_from_ucore", "unifi_device_info") if (n := _text(_dict(c.get(k)).get("name")))), None)
    if name := _text(c.get("name")) or own:
        return name
    host = _text(c.get("hostname"))
    if host and "xn--" in host.lower():
        try:
            host = host.encode("ascii").decode("idna")
        except UnicodeError:
            pass
        host = host[:1].upper() + host[1:]
    return host or _text(c.get("device_name"))


def _client(c: dict[str, Any], vlans: dict[str, int]) -> dict[str, Any]:
    wired = c.get("is_wired") is True
    rx, tx = ("wired-rx_bytes-r", "wired-tx_bytes-r") if wired else ("rx_bytes-r", "tx_bytes-r")
    vlan = _num(c.get("vlan"))
    out: dict[str, Any] = {
        "mac": _mac(c["mac"]),
        "name": _client_name(c),
        "ip": _text(c.get("ip")),
        "vlan": vlan if vlan is not None else vlans.get(str(c.get("network_id"))),
        "down": _bits(c.get(tx)),
        "up_bits": _bits(c.get(rx)),
    }
    if wired:
        out |= {"parent": _mac(c.get("sw_mac")), "port": _num(c.get("sw_port")), "speed": _num(c.get("wired_rate_mbps")) or None}
    else:
        out |= {
            "parent": _mac(c.get("ap_mac")),
            "wireless": True,
            "ssid": _text(c.get("essid")),
            "signal": _num(c.get("signal")),
            "channel": _num(c.get("channel")),
            "width": _num(c.get("channel_width")),
            "band": BANDS.get(str(c.get("radio"))),
            "proto": _text(c.get("radio_proto")),
        }
    return _clean(out)


def _wan(devices: list[dict[str, Any]]) -> dict[str, Any]:
    gw = next((d for d in devices if _role(d) == "gateway"), {})
    link = _dict(gw.get("uplink"))
    first = _dict(gw.get("wan1"))
    seen = _dict(_dict(gw.get("uptime_stats")).get("WAN"))
    latency = next((n for v in (link.get("latency"), first.get("latency"), seen.get("latency_average")) if (n := _num(v))), None)
    rate = lambda key: next((n for x in (link, first) if (n := _bits(x.get(key))) is not None), None)  # noqa: E731
    # Router z internetu přijímá: rx je stahování.
    return _clean({"latency": latency, "down": rate("rx_bytes-r"), "up_bits": rate("tx_bytes-r")})


def shape(devices: Any, clients: Any, wlans: Any, networks: Any) -> dict[str, Any]:
    """Odpovědi konzole → jen to, co mapa kreslí."""
    devs = [d for d in _dicts(devices) if _mac(d.get("mac")) and d.get("adopted") is not False]
    nets = [n for n in _dicts(networks) if n.get("purpose") not in ("wan", "remote-user-vpn", "site-vpn", "vpn-client")]
    vlans = {str(n.get("_id")): int(_num(n.get("vlan")) or 1) for n in nets}
    return {
        "devices": [_device(d, vlans) for d in devs],
        "clients": [_client(c, vlans) for c in _dicts(clients) if _mac(c.get("mac"))],
        "vlans": [{"id": vlans[str(n.get("_id"))], "name": _text(n.get("name"))} for n in nets if _text(n.get("name"))],
        "wlans": [{"name": w["name"], "on": w.get("enabled") is not False} for w in _dicts(wlans) if _text(w.get("name"))],
        "wan": _wan(devs),
    }


class NetworkClient(ConsoleClient):
    """Čtení sítě z aplikace UniFi Network."""

    APP = "network"

    async def _list(self, path: str) -> list[dict[str, Any]]:
        data = await self._get(path)
        if not isinstance(data, dict) or not isinstance(data.get("data"), list):
            raise ConsoleError("cannot_connect")
        return _dicts(data["data"])

    async def site(self) -> dict[str, str]:
        sites = await self._list("self/sites")
        site = next((s for s in sites if s.get("name") == "default"), sites[0] if sites else None)
        if site is None or not site.get("_id") or not site.get("name"):
            raise ConsoleError("no_access")
        return {"id": str(site["_id"]), "key": str(site["name"]), "name": _text(site.get("desc")) or "UniFi"}

    async def devices(self, key: str) -> list[dict[str, Any]]:
        return await self._list(f"s/{key}/stat/device")

    async def clients(self, key: str) -> list[dict[str, Any]]:
        return await self._list(f"s/{key}/stat/sta")

    async def conf(self, key: str, what: str) -> list[dict[str, Any]]:
        """Názvy sítí a Wi-Fi; účet jen pro čtení je vidět nemusí, mapa bez nich funguje."""
        try:
            return await self._list(f"s/{key}/rest/{what}")
        except ConsoleError as err:
            if err.code != "no_access":
                raise
            return []


async def check(hass: HomeAssistant, config: dict[str, Any], console: Console | None = None) -> tuple[str | None, str, str, str]:
    """Zkouška přihlášení při ukládání: chyba (nebo None), ID, název a klíč sítě."""
    client = NetworkClient(hass, config, console)
    try:
        site = await client.site()
        devices = await client.devices(site["key"])
        await client.clients(site["key"])
    except ConsoleError as err:
        return err.code, "", "", ""
    finally:
        client.close()
    if not devices:
        return "no_access", "", "", ""
    return None, site["id"], site["name"], site["key"]


class NetworkHub:
    """Průběžné čtení jedné sítě, společné pro senzor a všechny karty."""

    def __init__(self, hass: HomeAssistant, ident: str, config: dict[str, Any]) -> None:
        self.hass = hass
        self.ident = ident
        self.config = dict(config)
        self.client = NetworkClient(hass, config, shared(hass, config))
        self.payload: dict[str, Any] | None = None
        self.error: str | None = None
        self.update: Callable[[], None] | None = None
        self._conf: tuple[float, Any, Any] | None = None
        self._wake = asyncio.Event()
        self._task: asyncio.Task[None] | None = None

    @callback
    def start(self) -> None:
        self._task = self.hass.async_create_background_task(self._loop(), f"vi network {self.ident}")

    @callback
    def close(self) -> None:
        if self._task:
            self._task.cancel()
        self.client.close()

    @callback
    def wake(self) -> None:
        self._wake.set()

    def _watchers(self) -> set[Callable[[dict[str, Any]], None]]:
        return self.hass.data.get(DATA_WATCH, {}).get(self.ident, set())

    def message(self) -> dict[str, Any] | None:
        """Poslední stav pro kartu; None = ještě se nečetlo."""
        if self.error:
            return {"error": self.error}
        return None if self.payload is None else {"payload": self.payload}

    async def refresh(self) -> None:
        key = str(self.config.get("site") or "default")
        try:
            devices, clients = await asyncio.gather(self.client.devices(key), self.client.clients(key))
            if self._conf is None or time.monotonic() - self._conf[0] > CONF_S:
                wlans, networks = await asyncio.gather(self.client.conf(key, "wlanconf"), self.client.conf(key, "networkconf"))
                self._conf = (time.monotonic(), wlans, networks)
            self.payload = shape(devices, clients, self._conf[1], self._conf[2])
            self.error = None
        except ConsoleError as err:
            self.error = err.code
        except Exception as err:  # noqa: BLE001 – nečekaný tvar odpovědi nesmí čtení ukončit
            if self.error != "unknown":
                _LOGGER.warning("UniFi Network data could not be read: %s", type(err).__name__)
            self.error = "unknown"
        if self.update:
            self.update()
        if (msg := self.message()) is not None:
            for send in list(self._watchers()):
                send(msg)

    async def _loop(self) -> None:
        while True:
            self._wake.clear()
            await self.refresh()
            try:
                await asyncio.wait_for(self._wake.wait(), LIVE_S if self._watchers() else IDLE_S)
            except TimeoutError:
                pass


@callback
def async_setup(hass: HomeAssistant, logins: dict[str, dict[str, Any]] | None) -> bool:
    """Čtení podle nastavení Vi; nezměněné běží dál. Vrací, zda přibyla nebo ubyla síť, nebo se změnilo přihlášení."""
    hubs: dict[str, NetworkHub] = hass.data.setdefault(DATA_HUBS, {})
    changed = False
    for ident in [i for i, h in hubs.items() if (logins or {}).get(i) != h.config]:
        hubs.pop(ident).close()
        changed = True
    for ident, config in (logins or {}).items():
        if ident not in hubs:
            hubs[ident] = NetworkHub(hass, ident, config)
            hubs[ident].start()
            changed = True
    return changed


@callback
def async_unload(hass: HomeAssistant) -> None:
    for hub in hass.data.pop(DATA_HUBS, {}).values():
        hub.close()


@callback
def subscribe(hass: HomeAssistant, entity_id: str, send: Callable[[dict[str, Any]], None]) -> Callable[[], None] | None:
    """Odběr sítě podle senzoru; odběratelé přežijí i změnu přihlášení. None = to není senzor sítě Vi."""
    ent = er.async_get(hass).async_get(entity_id)
    if ent is None or ent.platform != "vi" or not str(ent.unique_id).startswith(UNIQUE):
        return None
    ident = str(ent.unique_id)[len(UNIQUE):]
    watch: set[Callable[[dict[str, Any]], None]] = hass.data.setdefault(DATA_WATCH, {}).setdefault(ident, set())
    first = not watch
    watch.add(send)
    if (hub := hass.data.get(DATA_HUBS, {}).get(ident)) is not None:
        if (msg := hub.message()) is not None:
            send(msg)
        # Nikdo se nedíval: data mohou být až minutu stará.
        if first:
            hub.wake()

    @callback
    def unsubscribe() -> None:
        watch.discard(send)

    return unsubscribe
