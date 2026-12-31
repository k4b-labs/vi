"""Vlastní přihlášení Vi ke konzoli UniFi: společný základ pro UniFi Protect (protect.py) a síť (network.py).

Pro jeden účet drží Vi jediné přihlášení (`Console`), sdílejí ho kamery i síť.
Účet zadává uživatel v nastavení Vi; přihlášení ani spojení jiných integrací se nepoužívá. Vi jen čte (GET).
Heslo ani cookie nejdou do záznamů, stavů ani do prohlížeče.
"""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Any

from aiohttp import ClientError, ClientTimeout, CookieJar

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.aiohttp_client import async_create_clientsession

_LOGGER = logging.getLogger(__name__)

TIMEOUT = ClientTimeout(total=20)
# Po odmítnutém přihlášení se chvíli nezkouší znovu, ať konzole účet nezamkne.
REFUSED_S = 300
DATA_CONSOLES = "vi_unifi_consoles"


class ConsoleError(Exception):
    """Konzole neodpověděla, nebo odmítla přihlášení (`code` = klíč chyby pro formulář)."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


class Console:
    """Jedno přihlášení k jedné konzoli."""

    def __init__(self, hass: HomeAssistant, config: dict[str, Any]) -> None:
        self.config = config
        self.users = 0
        host = str(config["host"])
        self.base = f"https://{f'[{host}]' if ':' in host else host}:{config['port']}"
        # Vlastní cookies: společné spojení HA by je míchalo a u IP adresy zahodilo.
        self.session = async_create_clientsession(hass, verify_ssl=config.get("verify_ssl") is True, auto_cleanup=False, cookie_jar=CookieJar(unsafe=True))
        self._lock = asyncio.Lock()
        self.login = 0
        self._refused = 0.0

    @callback
    def close(self) -> None:
        self.session.detach()

    async def authenticate(self, seen: int) -> None:
        """Přihlásí se; `seen` = kolikáté přihlášení volající použil (souběžné dotazy se přihlásí jen jednou)."""
        async with self._lock:
            if self.login != seen:
                return
            if time.monotonic() < self._refused:
                raise ConsoleError("invalid_auth")
            self.session.cookie_jar.clear()
            body = {"username": self.config["username"], "password": self.config["password"], "rememberMe": False}
            async with self.session.post(f"{self.base}/api/auth/login", json=body, timeout=TIMEOUT, allow_redirects=False) as res:
                status = res.status
            if status != 200:
                # 401/403 špatné údaje, 499 účet s druhým ověřením, 429 příliš mnoho pokusů.
                refused = status in (401, 403, 429, 499)
                if refused:
                    self._refused = time.monotonic() + REFUSED_S
                    _LOGGER.warning("The UniFi console refused the login saved in Vi (status %s); check it in the Vi settings", status)
                raise ConsoleError("invalid_auth" if refused else "cannot_connect")
            self.login += 1


def _key(config: dict[str, Any]) -> tuple[Any, ...]:
    return tuple(config.get(k) for k in ("host", "port", "username", "password")) + (config.get("verify_ssl") is True,)


@callback
def shared(hass: HomeAssistant, config: dict[str, Any]) -> Console:
    """Běžící přihlášení ke stejné konzoli stejným účtem, nebo nové."""
    pool: dict[tuple[Any, ...], Console] = hass.data.setdefault(DATA_CONSOLES, {})
    if (console := pool.get(_key(config))) is None:
        console = pool[_key(config)] = Console(hass, config)
    return console


class ConsoleClient:
    """Čtení z jedné aplikace konzole (`APP`)."""

    APP = ""

    def __init__(self, hass: HomeAssistant, config: dict[str, Any], console: Console | None = None) -> None:
        self.config = dict(config)
        self._hass = hass
        self._console = console or Console(hass, config)
        self._console.users += 1

    @callback
    def close(self) -> None:
        """Spojení zavře až poslední, kdo ho používá."""
        self._console.users -= 1
        if self._console.users > 0:
            return
        self._console.close()
        pool = self._hass.data.get(DATA_CONSOLES, {})
        if pool.get(_key(self.config)) is self._console:
            pool.pop(_key(self.config))

    async def _get(self, path: str, params: list[tuple[str, str]] | None = None) -> Any:
        try:
            if not self._console.login:
                await self._console.authenticate(0)
            for last in (False, True):
                seen = self._console.login
                async with self._console.session.get(f"{self._console.base}/proxy/{self.APP}/api/{path}", params=params, timeout=TIMEOUT, allow_redirects=False) as res:
                    if res.status == 200:
                        return await res.json(content_type=None)
                    status = res.status
                if status != 401 or last:
                    raise ConsoleError("no_access" if status in (401, 403) else "cannot_connect")
                # Přihlášení vypršelo: jednou znovu.
                await self._console.authenticate(seen)
        except (ClientError, TimeoutError, ValueError) as err:
            # Bez původní chyby: mohla by nést adresu konzole.
            raise ConsoleError("cannot_connect") from err
