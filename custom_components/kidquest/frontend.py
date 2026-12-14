"""Serve the card, uploaded images and the sidebar panel."""
from __future__ import annotations

import logging
from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant

from .const import (
    CARD_FILENAME,
    DOMAIN,
    IMAGE_DIR,
    IMAGE_URL,
    NAME,
    PANEL_ICON,
    PANEL_URL,
    STATIC_URL,
    VERSION,
)
from .runtime import get_runtime

_LOGGER = logging.getLogger(__name__)

CARD_URL = f"{STATIC_URL}/{CARD_FILENAME}"


def card_module_url() -> str:
    return f"{CARD_URL}?v={VERSION}"


async def async_setup_frontend(hass: HomeAssistant) -> None:
    """Register static paths and the card module once per HA run."""
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("frontend_ready"):
        return
    card_path = Path(__file__).parent / "www" / CARD_FILENAME
    image_path = Path(hass.config.path(IMAGE_DIR))
    await hass.async_add_executor_job(lambda: image_path.mkdir(parents=True, exist_ok=True))
    await hass.http.async_register_static_paths(
        [
            StaticPathConfig(CARD_URL, str(card_path), cache_headers=False),
            StaticPathConfig(IMAGE_URL, str(image_path), cache_headers=True),
        ]
    )
    # Loads the card on every dashboard – no manual resource needed,
    # works in storage and YAML mode alike.
    frontend.add_extra_js_url(hass, card_module_url())
    domain_data["frontend_ready"] = True


async def async_sync_panel(hass: HomeAssistant) -> None:
    """Show or hide the sidebar entry according to the settings."""
    runtime = get_runtime(hass)
    want = bool(runtime and runtime.model.settings.get("sidebar", True))
    domain_data = hass.data.setdefault(DOMAIN, {})
    have = domain_data.get("panel", False)
    if want and not have:
        await panel_custom.async_register_panel(
            hass,
            frontend_url_path=PANEL_URL,
            webcomponent_name="kidquest-panel",
            sidebar_title=NAME,
            sidebar_icon=PANEL_ICON,
            module_url=card_module_url(),
            embed_iframe=False,
            require_admin=False,
            config={},
        )
        domain_data["panel"] = True
    elif have and not want:
        frontend.async_remove_panel(hass, PANEL_URL, warn_if_unknown=False)
        domain_data["panel"] = False


def remove_panel(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("panel"):
        frontend.async_remove_panel(hass, PANEL_URL, warn_if_unknown=False)
        domain_data["panel"] = False
