"""Výpis obrázků ve složce config/www (adresa /local/…) pro výběr obrázku v editoru karty."""

from __future__ import annotations

from pathlib import Path

from homeassistant.core import HomeAssistant

IMAGES = (".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".avif")
MAX_ITEMS = 500


def listing(hass: HomeAssistant, path: str) -> dict[str, list[str]]:
    """Podsložky a obrázky v jedné složce pod www. Mimo www se nikdy nedostane."""
    root = Path(hass.config.path("www")).resolve()
    folder = (root / path).resolve()
    out: dict[str, list[str]] = {"dirs": [], "files": []}
    if not folder.is_relative_to(root) or not folder.is_dir():
        return out
    for item in sorted(folder.iterdir(), key=lambda p: p.name.lower()):
        if item.name.startswith("."):
            continue
        if item.is_dir():
            out["dirs"].append(item.name)
        elif item.suffix.lower() in IMAGES:
            out["files"].append(item.name)
    return {key: names[:MAX_ITEMS] for key, names in out.items()}
