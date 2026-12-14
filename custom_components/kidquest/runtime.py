"""Runtime object that binds the model to Home Assistant."""
from __future__ import annotations

import logging
import secrets
import time
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import (
    DOMAIN,
    PIN_LOCKOUT,
    PIN_MAX_ATTEMPTS,
    SIGNAL_UPDATED,
    STORAGE_KEY,
    STORAGE_VERSION,
    TOKEN_LIFETIME,
)
from .model import KidQuestModel, check_pin

_LOGGER = logging.getLogger(__name__)

NOTIFY_TEXT = {
    "de": {
        "done_title": "{avatar} {child} ist fertig",
        "done_msg": "„{task}“ wartet auf deine Freigabe (+{points} {cur}).",
        "approve": "✅ Freigeben",
        "reject": "↩️ Nochmal",
        "buy_title": "🎁 {child} hat etwas gekauft",
        "buy_msg": "„{item}“ für {price} {cur}.",
        "buy_msg_delivery": "„{item}“ für {price} {cur}. Bitte übergeben.",
    },
    "en": {
        "done_title": "{avatar} {child} is done",
        "done_msg": "“{task}” is waiting for your approval (+{points} {cur}).",
        "approve": "✅ Approve",
        "reject": "↩️ Redo",
        "buy_title": "🎁 {child} bought a reward",
        "buy_msg": "“{item}” for {price} {cur}.",
        "buy_msg_delivery": "“{item}” for {price} {cur}. Please hand it over.",
    },
}


class KidQuestRuntime:
    """Holds the model, persistence and transient security state."""

    def __init__(self, hass: HomeAssistant, entry_id: str) -> None:
        self.hass = hass
        self.entry_id = entry_id
        self.store: Store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.model = KidQuestModel(None, dt_util.now)
        self._tokens: dict[str, tuple[float, str | None]] = {}
        self._attempts: dict[str, list[float]] = {}

    async def async_load(self) -> bool:
        """Load saved data. Returns True when there was data on disk."""
        raw = await self.store.async_load()
        self.model = KidQuestModel(raw, dt_util.now)
        return raw is not None

    @callback
    def changed(self) -> None:
        """Persist and push the new state to every subscriber."""
        self.store.async_delay_save(lambda: self.model.data, 1.0)
        async_dispatcher_send(self.hass, SIGNAL_UPDATED)

    async def async_save_now(self) -> None:
        await self.store.async_save(self.model.data)

    @property
    def lang(self) -> str:
        return "de" if str(self.hass.config.language or "").startswith("de") else "en"

    # ------------------------------------------------------------ security
    async def async_is_parent(self, user_id: str | None) -> bool:
        if user_id is None:
            return True  # automations and scripts
        if user_id in self.model.settings.get("parents", []):
            return True
        user = await self.hass.auth.async_get_user(user_id)
        return bool(user and user.is_admin)

    def unlock(self, pin: str, user_id: str | None) -> str:
        key = user_id or "anon"
        now = time.monotonic()
        attempts = [t for t in self._attempts.get(key, []) if now - t < PIN_LOCKOUT]
        self._attempts[key] = attempts
        if len(attempts) >= PIN_MAX_ATTEMPTS:
            raise PermissionError("locked_out")
        if not check_pin(pin, self.model.settings.get("pin_hash")):
            attempts.append(now)
            raise PermissionError("wrong_pin")
        self._attempts[key] = []
        token = secrets.token_urlsafe(18)
        self._tokens[token] = (now + TOKEN_LIFETIME, user_id)
        return token

    def token_valid(self, token: str | None) -> bool:
        if not token:
            return False
        now = time.monotonic()
        for tok, (exp, _uid) in list(self._tokens.items()):
            if exp < now:
                self._tokens.pop(tok, None)
        entry = self._tokens.get(token)
        if not entry:
            return False
        # Sliding expiry while the parent keeps working.
        self._tokens[token] = (now + TOKEN_LIFETIME, entry[1])
        return True

    def lock(self, token: str | None) -> None:
        if token:
            self._tokens.pop(token, None)

    # ------------------------------------------------------- notifications
    async def async_notify(self, title: str, message: str, data: dict[str, Any] | None = None) -> None:
        for service in self.model.settings.get("notify_services", []):
            domain, _, name = service.partition(".")
            if domain != "notify" or not self.hass.services.has_service("notify", name):
                continue
            payload: dict[str, Any] = {"title": title, "message": message}
            if data:
                payload["data"] = data
            try:
                await self.hass.services.async_call("notify", name, payload, blocking=False)
            except Exception:  # noqa: BLE001 - a broken phone must not break the game
                _LOGGER.warning("KidQuest: notification via %s failed", service, exc_info=True)

    async def async_notify_pending(self, inst: dict[str, Any]) -> None:
        if inst.get("status") != "pending" or not self.model.settings.get("notify_done", True):
            return
        texts = NOTIFY_TEXT[self.lang]
        child = self.model.child(inst["child_id"])
        task = next((t for t in self.model.data["tasks"] if t["id"] == inst["task_id"]), {})
        cur = self.model.settings.get("currency_icon", "⭐")
        await self.async_notify(
            texts["done_title"].format(avatar=child.get("avatar", ""), child=child["name"]),
            texts["done_msg"].format(task=task.get("title", "?"), points=inst.get("points", 0), cur=cur),
            {
                "tag": f"kidquest_{inst['id']}",
                "group": "kidquest",
                "actions": [
                    {"action": f"KIDQUEST_APPROVE_{inst['id']}", "title": texts["approve"]},
                    {"action": f"KIDQUEST_REJECT_{inst['id']}", "title": texts["reject"]},
                ],
            },
        )

    async def async_notify_purchase(self, purchase: dict[str, Any]) -> None:
        if not self.model.settings.get("notify_purchase", True):
            return
        texts = NOTIFY_TEXT[self.lang]
        child = self.model.child(purchase["child_id"])
        cur = self.model.settings.get("currency_icon", "⭐")
        key = "buy_msg_delivery" if purchase.get("delivery") else "buy_msg"
        await self.async_notify(
            texts["buy_title"].format(child=child["name"]),
            texts[key].format(item=purchase["name"], price=purchase["price"], cur=cur),
            {"tag": f"kidquest_buy_{purchase['id']}", "group": "kidquest"},
        )

    async def async_clear_notification(self, inst_id: str) -> None:
        for service in self.model.settings.get("notify_services", []):
            _d, _s, name = service.partition(".")
            if self.hass.services.has_service("notify", name):
                try:
                    await self.hass.services.async_call(
                        "notify", name,
                        {"message": "clear_notification", "data": {"tag": f"kidquest_{inst_id}"}},
                        blocking=False,
                    )
                except Exception:  # noqa: BLE001
                    pass


def get_runtime(hass: HomeAssistant) -> KidQuestRuntime | None:
    """Return the runtime of the (single) loaded entry."""
    return hass.data.get(DOMAIN, {}).get("runtime")
