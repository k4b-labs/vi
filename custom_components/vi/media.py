"""Nová složka v Médiích HA (Home Assistant to sám neumí): třeba pro fotky jednoho fotorámečku."""

from __future__ import annotations

from pathlib import Path

from homeassistant.core import HomeAssistant

PREFIX = "media-source://media_source/"
BAD = set('/\\:*?"<>|')


def make_folder(hass: HomeAssistant, parent: str, name: str) -> str:
    """Založí složku uvnitř složky Médií a vrátí její media-source cestu. ValueError = nejde."""
    name = name.strip()
    if not name or len(name) > 80 or name.startswith(".") or BAD & set(name) or any(ord(c) < 32 for c in name):
        raise ValueError("invalid_name")
    if not parent.startswith(PREFIX):
        raise ValueError("invalid_parent")
    source, _, path = parent[len(PREFIX) :].partition("/")
    if source not in hass.config.media_dirs:
        raise ValueError("invalid_parent")
    root = Path(hass.config.media_dirs[source]).resolve()
    folder = (root / path).resolve()
    if not folder.is_relative_to(root) or not folder.is_dir():
        raise ValueError("invalid_parent")
    new = folder / name
    try:
        new.mkdir()
    except FileExistsError as err:
        raise ValueError("exists") from err
    except OSError as err:
        raise ValueError("failed") from err
    return f"{PREFIX}{source}/{new.relative_to(root).as_posix()}"
