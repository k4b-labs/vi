"""Ruční nabíjení domácí baterie „nabít do“ (komenty O209 a O210, karta Domácí baterie).

Karta pošle kroky zapnutí a vypnutí (výběr, přepínač, tlačítko, skript) a cílový stav nabití. Vi nabíjení
zapne a hlídá ho v HA (i se zavřenou kartou a po restartu): po dosažení cíle provede kroky vypnutí a opakuje
je, dokud střídač změnu nepotvrdí. Vypíná jen nabíjení, které samo zapnulo a které pořád běží.
"""

from __future__ import annotations

import asyncio
import logging
import re
import time
from collections.abc import Callable
from datetime import timedelta
from typing import Any

from homeassistant.core import CALLBACK_TYPE, Context, HomeAssistant, callback
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

DATA_CHARGE = f"{DOMAIN}_charge"
SOC_RE = re.compile(r"^(sensor|input_number|number)\.[a-z0-9_]{1,200}$")
STEP_RE = re.compile(r"^(select|input_select|switch|input_boolean|button|input_button|script)\.[a-z0-9_]{1,200}$")
MAX_STEPS = 6
MAX_DELAY = 60
TICK = 15
# Start, který střídač do 5 minut nepotvrdí, se vrátí zpět.
CONFIRM_S = 300
# Nejdelší nabíjení: pojistka, když čidlo baterie přestane chodit.
MAX_S = 24 * 3600
# Cíl 99–100 %: některé baterie skončí na 98–99 %; bez změny hodinu = plno.
FULL_S = 3600
# Cíl 99–100 %: jak dlouho baterii po dosažení držet plnou (min, koment O248). Nižší cíl se nedrží, střídač by nabíjel přes něj.
HOLD_FROM = 99
HOLD_MIN = 60
MAX_HOLD = 720
RETRY_S = 60
BAD = ("unknown", "unavailable", "")


def clean_steps(raw: Any) -> list[dict[str, str]] | None:
    """Kroky [{entity, value}]: výběr = možnost, přepínač = on/off, tlačítko a skript bez hodnoty."""
    if not isinstance(raw, list) or not 0 < len(raw) <= MAX_STEPS:
        return None
    out = []
    for step in raw:
        entity = step.get("entity") if isinstance(step, dict) else None
        if not isinstance(entity, str) or not STEP_RE.match(entity):
            return None
        domain = entity.split(".")[0]
        value = step.get("value")
        if domain in ("select", "input_select"):
            if not isinstance(value, str) or not value or len(value) > 255:
                return None
        elif domain in ("switch", "input_boolean"):
            if value not in ("on", "off"):
                return None
        else:
            value = ""
        out.append({"entity": entity, "value": value})
    return out


def step_call(step: dict[str, str]) -> tuple[str, str, dict[str, Any]]:
    entity, value = step["entity"], step["value"]
    domain = entity.split(".")[0]
    data: dict[str, Any] = {"entity_id": entity}
    if domain in ("select", "input_select"):
        return domain, "select_option", {**data, "option": value}
    if domain in ("switch", "input_boolean"):
        return domain, f"turn_{value}", data
    if domain == "script":
        return domain, "turn_on", data
    return domain, "press", data


class ManualCharge:
    """Běžící nabíjení {čidlo baterie: {target, start, stop, delay, phase, …}}."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.store: Store = Store(hass, 1, f"{DOMAIN}.charge")
        self.jobs: dict[str, dict[str, Any]] = {}
        self.last: dict[str, float] = {}
        self.error: dict[str, str] = {}
        self._listeners: list[Callable[[str], None]] = []
        self._unsub: CALLBACK_TYPE | None = None
        self._lock = asyncio.Lock()

    async def async_load(self) -> None:
        data = await self.store.async_load() or {}
        self.last = {k: v for k, v in (data.get("last") or {}).items() if isinstance(v, (int, float))}
        for soc, job in (data.get("jobs") or {}).items():
            if not isinstance(job, dict):
                continue
            start, stop = clean_steps(job.get("start")), clean_steps(job.get("stop"))
            if not SOC_RE.match(soc) or not start or not stop or not isinstance(job.get("target"), (int, float)):
                continue
            self.jobs[soc] = {**job, "start": start, "stop": stop, "off": 0, "tried": 0}

        async def _started(_hass: HomeAssistant) -> None:
            # Po startu dostane střídač znovu čas na potvrzení.
            for job in self.jobs.values():
                job["asked"] = time.time()
            self._arm()

        async_at_started(self.hass, _started)

    # ---- pro kartu ----

    def snapshot(self, soc: str) -> dict[str, Any]:
        job = self.jobs.get(soc)
        return {
            "active": job is not None,
            "phase": job["phase"] if job else None,
            "target": job["target"] if job else self.last.get(soc),
            "hold_until": job["full_at"] + job["hold"] * 60 if job and job.get("full_at") and job["phase"] == "running" else None,
        }

    @callback
    def async_listen(self, cb: Callable[[str], None]) -> CALLBACK_TYPE:
        self._listeners.append(cb)

        def _remove() -> None:
            if cb in self._listeners:
                self._listeners.remove(cb)

        return _remove

    def entities(self, soc: str) -> list[str]:
        job = self.jobs.get(soc)
        return [s["entity"] for s in [*job["start"], *job["stop"]]] if job else []

    async def async_start(self, soc: str, target: float, start: Any, stop: Any, delay: float, context: Context | None = None, hold: float = HOLD_MIN) -> str | None:
        """Zapne nabíjení; vrátí kód chyby, nebo None."""
        s, e = clean_steps(start), clean_steps(stop)
        if not s or not e or not SOC_RE.match(soc) or not 1 <= target <= 100 or not 0 <= delay <= MAX_DELAY or not 0 <= hold <= MAX_HOLD:
            return "invalid"
        async with self._lock:
            if soc in self.jobs:
                return "running"
            now = self._soc(soc)
            if now is None:
                return "no_soc"
            if now >= target:
                return "reached"
            if any(self._state(x["entity"]) is None for x in [*s, *e] if x["value"]):
                return "unavailable"
            t = time.time()
            # Nejdřív uložit, pak zapnout: restart uprostřed nenechá nabíjení bez dohledu.
            self.jobs[soc] = {"target": target, "start": s, "stop": e, "delay": delay, "hold": hold, "phase": "running", "confirmed": False, "before": {x["entity"]: self._state(x["entity"]) for x in s}, "started": t, "asked": t, "off": 0, "tried": 0, "top": now, "top_at": t}
            self.last[soc] = target
            await self._save()
            self._arm()
            self._notify(soc)
            try:
                undone = {x["entity"] for x in e}
                for i, step in enumerate(s):
                    await self._call(step, context)
                    # Přípravný krok, který vypnutí nevrací (odemčení střídače): dát mu čas, než přijde další.
                    if step["entity"] not in undone and i + 1 < len(s) and delay:
                        await asyncio.sleep(delay)
            except Exception as err:  # noqa: BLE001 – cokoli z integrace střídače
                _LOGGER.warning("Vi: ruční nabíjení se nepodařilo zapnout: %s", err)
                self.error[soc] = str(err)[:300]
                await self._stop(soc)
                return "failed"
        return None

    async def async_target(self, soc: str, target: float) -> bool:
        async with self._lock:
            job = self.jobs.get(soc)
            if not job or job["phase"] != "running" or not 1 <= target <= 100:
                return False
            job["target"] = self.last[soc] = target
            if target < HOLD_FROM:
                job.pop("full_at", None)
            await self._save()
            self._notify(soc)
        await self.async_tick()
        return True

    async def async_stop(self, soc: str, context: Context | None = None) -> None:
        async with self._lock:
            if soc in self.jobs:
                await self._stop(soc, context)

    # ---- hlídání ----

    async def async_tick(self, _now: Any = None) -> None:
        if self._lock.locked():
            return
        async with self._lock:
            for soc in list(self.jobs):
                try:
                    await self._check(soc, self.jobs[soc])
                except Exception:  # noqa: BLE001 – hlídání nesmí skončit
                    _LOGGER.exception("Vi: hlídání ručního nabíjení")

    async def _check(self, soc: str, job: dict[str, Any]) -> None:
        now = time.time()
        if job["phase"] == "stopping":
            on = self._still_on(job)
            if on is False:
                await self._finish(soc)
            elif on and now - job["asked"] >= RETRY_S:
                _LOGGER.warning("Vi: střídač nepotvrdil vypnutí ručního nabíjení, zkouším znovu")
                await self._stop(soc)
            return
        watch = self._watch(job)
        states = [self._state(s["entity"]) for s in watch]
        if None not in states:
            same = [st == s["value"] for st, s in zip(states, watch, strict=True)]
            if all(same):
                job["off"] = 0
                if not job["confirmed"]:
                    job["confirmed"] = True
                    await self._save()
            elif job["confirmed"] or self._foreign(job, watch, states):
                # Někdo střídač přepnul jinam: dvě kontroly po sobě, pak už nabíjení není naše.
                job["off"] += 1
                if job["off"] >= 2:
                    await self._release(soc, watch, states)
                return
        if not job["confirmed"] and now - job["asked"] > CONFIRM_S:
            _LOGGER.warning("Vi: střídač nepotvrdil zapnutí ručního nabíjení, vracím zpět")
            await self._stop(soc)
            return
        level = self._soc(soc)
        if level is not None and level != job.get("top"):
            job["top"], job["top_at"] = level, now
        if now - job.get("started", now) > MAX_S:
            await self._stop(soc)
            return
        if job["target"] >= HOLD_FROM and job.get("hold"):
            if not job.get("full_at") and level is not None and level >= job["target"]:
                job["full_at"] = now
                await self._save()
                self._notify(soc)
            if job.get("full_at"):
                # Drží se plná; pokles o procento (střídač dobíjí po kouskách) odpočet nevrací.
                if now - job["full_at"] >= job["hold"] * 60:
                    await self._stop(soc)
                return
        full = level is not None and job["target"] >= HOLD_FROM and level >= 98 and now - job.get("top_at", now) > FULL_S
        if (level is not None and level >= job["target"]) or full:
            await self._stop(soc)

    @staticmethod
    def _foreign(job: dict[str, Any], watch: list[dict[str, str]], states: list[str | None]) -> bool:
        """Ještě nepotvrzený start: cizí je hodnota, která nebyla před startem ani ji nechceme."""
        before = job.get("before") or {}
        return any(st != s["value"] and st != before.get(s["entity"]) for st, s in zip(states, watch, strict=True))

    async def _release(self, soc: str, watch: list[dict[str, str]], states: list[str | None]) -> None:
        """Přepnutou entitu nechat být. Když někdo změnil hlavní režim, vypnout zbylé povely, ať nabíjení nečeká na příště."""
        job = self.jobs[soc]
        held = {s["entity"] for st, s in zip(states, watch, strict=True) if st == s["value"]}
        if watch and watch[0]["entity"] not in held:
            for step in job["stop"]:
                if step["entity"] in held:
                    try:
                        await self._call(step)
                    except Exception as err:  # noqa: BLE001 – hlavní režim už nenabíjí
                        _LOGGER.warning("Vi: povel %s se nepodařilo vypnout: %s", step["entity"], err)
        await self._finish(soc)

    def _watch(self, job: dict[str, Any]) -> list[dict[str, str]]:
        """Kroky zapnutí, podle kterých jde poznat, že nabíjení běží (poslední hodnota každé entity)."""
        last = {s["entity"]: s for s in job["start"] if s["value"]}
        off = {s["entity"]: s["value"] for s in job["stop"]}
        out = [s for e, s in last.items() if off.get(e) != s["value"]]
        # Přípravný krok (odemčení střídače) se nehlídá, střídač se smí zase sám zamknout.
        return [s for s in out if s["entity"] in off] or out

    def _still_on(self, job: dict[str, Any]) -> bool | None:
        """Drží některá entita ještě hodnotu zapnutí? None = nedostupné, počkat."""
        off = {s["entity"] for s in job["stop"]}
        # Entitu, kterou kroky vypnutí nemění, nemá smysl čekat.
        states = [(self._state(s["entity"]), s["value"]) for s in self._watch(job) if s["entity"] in off]
        if any(st == v for st, v in states):
            return True
        return None if any(st is None for st, _ in states) else False

    async def _stop(self, soc: str, context: Context | None = None) -> None:
        job = self.jobs[soc]
        job["phase"] = "stopping"
        await self._save()
        self._notify(soc)
        ok = True
        for i, step in enumerate(job["stop"]):
            if i and job["delay"]:
                await asyncio.sleep(job["delay"])
            try:
                await self._call(step, context)
            except Exception as err:  # noqa: BLE001 – ostatní kroky se provedou, vypnutí se zopakuje
                ok = False
                _LOGGER.warning("Vi: krok vypnutí nabíjení %s se nepovedl: %s", step["entity"], err)
        job["asked"] = time.time()
        # Tlačítka a skripty stav nemají: po úspěšném volání je hotovo.
        if ok and not self._watch(job):
            await self._finish(soc)

    async def _finish(self, soc: str) -> None:
        self.jobs.pop(soc, None)
        await self._save()
        self._notify(soc)
        if not self.jobs:
            self.shutdown()

    async def _call(self, step: dict[str, str], context: Context | None = None) -> None:
        domain, service, data = step_call(step)
        await self.hass.services.async_call(domain, service, data, blocking=True, context=context)

    def _state(self, entity: str) -> str | None:
        st = self.hass.states.get(entity)
        return None if st is None or st.state in BAD else st.state

    def _soc(self, entity: str) -> float | None:
        try:
            value = float(self._state(entity) or "")
        except ValueError:
            return None
        return value if 0 <= value <= 100 else None

    def _arm(self) -> None:
        if self._unsub is None and self.jobs:
            self._unsub = async_track_time_interval(self.hass, self.async_tick, timedelta(seconds=TICK))

    def shutdown(self) -> None:
        if self._unsub:
            self._unsub()
            self._unsub = None

    def _notify(self, soc: str) -> None:
        for cb in list(self._listeners):
            cb(soc)

    async def _save(self) -> None:
        await self.store.async_save({"jobs": self.jobs, "last": self.last})


async def async_setup(hass: HomeAssistant) -> None:
    """Načte uložené nabíjení (jen jednou za běh HA)."""
    if DATA_CHARGE in hass.data:
        return
    manager = ManualCharge(hass)
    hass.data[DATA_CHARGE] = manager
    await manager.async_load()


def get(hass: HomeAssistant) -> ManualCharge | None:
    return hass.data.get(DATA_CHARGE)
