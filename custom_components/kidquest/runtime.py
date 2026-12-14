"""Runtime object that binds the model to Home Assistant."""
from __future__ import annotations

import logging
import secrets
import time
from typing import Any

from datetime import datetime

from homeassistant.components import persistent_notification
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_point_in_time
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
        "parents": "Mama oder Papa",
        "done_title": "{avatar} {child} hat eine Aufgabe erledigt",
        "done_msg": "„{task}“ wartet auf deine Freigabe (+{points} {cur}).",
        "done_msg_grade": "„{task}“ wartet auf deine Freigabe. Bewerte die Aufgabe dabei, dann gibt es den passenden Bonus.",
        "approve": "✅ Freigeben",
        "reject": "↩️ Nochmal",
        "buy_title": "🎁 {child} hat eine Belohnung eingelöst",
        "buy_msg": "„{item}“ für {price} {cur}.",
        "buy_msg_delivery": "„{item}“ für {price} {cur}. {child} möchte die Belohnung bei {giver} abholen.",
        "buy_msg_bring": "„{item}“ für {price} {cur}. Bitte bringt sie {child} vorbei.",
        "buy_msg_appointment": "„{item}“ für {price} {cur}. Macht zusammen einen Termin aus.",
        "giver_any": "euch",
        "buy_msg_timer": "„{item}“ für {price} {cur}. {entity} ist jetzt {minutes} Minuten freigegeben.",
        "buy_msg_action": "„{item}“ für {price} {cur}. Die verknüpfte Aktion wurde ausgeführt.",
        "timer_end_title": "⏱️ Zeit abgelaufen",
        "timer_end_msg": "{child}: „{item}“ ist vorbei, {entity} wurde ausgeschaltet.",
    },
    "en": {
        "parents": "mum or dad",
        "done_title": "{avatar} {child} finished a quest",
        "done_msg": "“{task}” is waiting for your approval (+{points} {cur}).",
        "done_msg_grade": "“{task}” is waiting for your approval. Rate it while approving to award the matching bonus.",
        "approve": "✅ Approve",
        "reject": "↩️ Redo",
        "buy_title": "🎁 {child} redeemed a reward",
        "buy_msg": "“{item}” for {price} {cur}.",
        "buy_msg_delivery": "“{item}” for {price} {cur}. {child} would like to pick it up from {giver}.",
        "buy_msg_bring": "“{item}” for {price} {cur}. Please bring it to {child}.",
        "buy_msg_appointment": "“{item}” for {price} {cur}. Find a date together.",
        "giver_any": "you",
        "buy_msg_timer": "“{item}” for {price} {cur}. {entity} is now enabled for {minutes} minutes.",
        "buy_msg_action": "“{item}” for {price} {cur}. The linked action was run.",
        "timer_end_title": "⏱️ Time is up",
        "timer_end_msg": "{child}: “{item}” has ended, {entity} was switched off.",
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
        self._timer_unsubs: dict[str, Any] = {}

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
    def _entity_name(self, entity_id: str) -> str:
        state = self.hass.states.get(entity_id)
        return (state and state.attributes.get("friendly_name")) or entity_id

    async def async_notify(self, title: str, message: str, data: dict[str, Any] | None = None,
                           tag: str | None = None) -> None:
        """Send to every chosen channel: HA notification bell and/or notify services."""
        settings = self.model.settings
        if settings.get("notify_persistent", True):
            persistent_notification.async_create(
                self.hass, message, title=title, notification_id=tag or f"kidquest_{secrets.token_hex(4)}"
            )
        for service in settings.get("notify_services", []):
            domain, _, name = service.partition(".")
            if domain != "notify" or not self.hass.services.has_service("notify", name):
                continue
            payload: dict[str, Any] = {"title": title, "message": message}
            if data and name.startswith("mobile_app_"):
                payload["data"] = data  # buttons and grouping only work in the companion app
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
        key = "done_msg_grade" if task.get("grading") else "done_msg"
        await self.async_notify(
            texts["done_title"].format(avatar=child.get("avatar", ""), child=child["name"]),
            texts[key].format(task=task.get("title", "?"), points=inst.get("points", 0), cur=cur),
            {
                "tag": f"kidquest_{inst['id']}",
                "group": "kidquest",
                "actions": [
                    {"action": f"KIDQUEST_APPROVE_{inst['id']}", "title": texts["approve"]},
                    {"action": f"KIDQUEST_REJECT_{inst['id']}", "title": texts["reject"]},
                ],
            },
            tag=f"kidquest_{inst['id']}",
        )

    async def async_notify_purchase(self, purchase: dict[str, Any]) -> None:
        if not self.model.settings.get("notify_purchase", True):
            return
        texts = NOTIFY_TEXT[self.lang]
        child = self.model.child(purchase["child_id"])
        cur = self.model.settings.get("currency_icon", "⭐")
        action = purchase.get("action") or {}
        if action.get("type") == "timer":
            key = "buy_msg_timer"
        elif action.get("type") in ("number", "script"):
            key = "buy_msg_action"
        else:
            key = {"pickup": "buy_msg_delivery", "bring": "buy_msg_bring",
                   "appointment": "buy_msg_appointment"}.get(purchase.get("delivery_mode")
                                                             or ("pickup" if purchase.get("delivery") else ""),
                                                             "buy_msg")
        await self.async_notify(
            texts["buy_title"].format(child=child["name"]),
            (texts[key] + (" 📝 " + purchase["delivery_note"].replace("{", "{{").replace("}", "}}") if purchase.get("delivery_note") else "")).format(
                              item=purchase["name"], price=purchase["price"], cur=cur, child=child["name"],
                              giver=purchase.get("giver") or texts["giver_any"],
                              entity=self._entity_name(action.get("entity_id", "")),
                              minutes=action.get("minutes", 0)),
            {"tag": f"kidquest_buy_{purchase['id']}", "group": "kidquest"},
            tag=f"kidquest_buy_{purchase['id']}",
        )

    async def async_clear_notification(self, inst_id: str) -> None:
        persistent_notification.async_dismiss(self.hass, f"kidquest_{inst_id}")
        for service in self.model.settings.get("notify_services", []):
            _d, _s, name = service.partition(".")
            if name.startswith("mobile_app_") and self.hass.services.has_service("notify", name):
                try:
                    await self.hass.services.async_call(
                        "notify", name,
                        {"message": "clear_notification", "data": {"tag": f"kidquest_{inst_id}"}},
                        blocking=False,
                    )
                except Exception:  # noqa: BLE001
                    pass

    # ------------------------------------------------------ reward actions
    async def async_run_reward_action(self, purchase: dict[str, Any]) -> None:
        """Run what a reward is linked to in Home Assistant (timer, number, script)."""
        child = self.model.child(purchase["child_id"])
        self.hass.bus.async_fire(
            "kidquest_purchase",
            {"child": child["name"], "child_id": child["id"], "reward": purchase["name"],
             "price": purchase["price"], "purchase_id": purchase["id"]},
        )
        action = purchase.get("action") or {}
        typ = action.get("type", "none")
        entity_id = action.get("entity_id") or ""
        if typ == "none" or "." not in entity_id:
            return
        domain = entity_id.split(".", 1)[0]
        try:
            if typ == "timer":
                await self._switch(entity_id, True)
                timer = self.model.add_timer(purchase, entity_id, int(action.get("minutes", 30)), dt_util.now())
                self.schedule_timer(timer)
            elif typ == "number":
                state = self.hass.states.get(entity_id)
                try:
                    current = float(state.state) if state else 0.0
                except ValueError:
                    current = 0.0
                value = current + float(action.get("value", 0))
                if state is not None:
                    lo, hi = state.attributes.get("min"), state.attributes.get("max")
                    if lo is not None:
                        value = max(float(lo), value)
                    if hi is not None:
                        value = min(float(hi), value)
                service_domain = domain if domain in ("number", "input_number") else "number"
                await self.hass.services.async_call(
                    service_domain, "set_value", {"entity_id": entity_id, "value": value}, blocking=True
                )
            elif typ == "script":
                variables = {"child": child["name"], "reward": purchase["name"],
                             "minutes": action.get("minutes"), "price": purchase["price"]}
                if domain == "automation":
                    await self.hass.services.async_call(
                        "automation", "trigger", {"entity_id": entity_id, "variables": variables}, blocking=False
                    )
                elif domain == "scene":
                    await self.hass.services.async_call("scene", "turn_on", {"entity_id": entity_id}, blocking=False)
                else:
                    await self.hass.services.async_call(
                        "script", "turn_on", {"entity_id": entity_id, "variables": variables}, blocking=False
                    )
        except Exception:  # noqa: BLE001 - never lose the purchase because a device is offline
            _LOGGER.warning("KidQuest: reward action for %s failed", entity_id, exc_info=True)

    async def _switch(self, entity_id: str, on: bool) -> None:
        domain = entity_id.split(".", 1)[0]
        service = "turn_on" if on else "turn_off"
        if not self.hass.services.has_service(domain, service):
            domain = "homeassistant"
        await self.hass.services.async_call(domain, service, {"entity_id": entity_id}, blocking=True)

    @callback
    def schedule_timer(self, timer: dict[str, Any]) -> None:
        old = self._timer_unsubs.pop(timer["id"], None)
        if old:
            old()
        ends = datetime.fromisoformat(timer["ends"])

        async def _expired(_now) -> None:
            self._timer_unsubs.pop(timer["id"], None)
            await self.async_end_timer(timer["id"])

        self._timer_unsubs[timer["id"]] = async_track_point_in_time(self.hass, _expired, ends)

    @callback
    def schedule_all_timers(self) -> None:
        for timer in list(self.model.data.get("timers", [])):
            self.schedule_timer(timer)

    async def async_end_timer(self, timer_id: str, notify: bool = True) -> None:
        timer = self.model.remove_timer(timer_id)
        unsub = self._timer_unsubs.pop(timer_id, None)
        if unsub:
            unsub()
        if not timer:
            return
        try:
            await self._switch(timer["entity_id"], False)
        except Exception:  # noqa: BLE001
            _LOGGER.warning("KidQuest: could not switch off %s", timer["entity_id"], exc_info=True)
        child = next((c for c in self.model.data["children"] if c["id"] == timer["child_id"]), {})
        self.model.log("timer_end", timer["child_id"], timer["name"], 0)
        self.changed()
        if notify and self.model.settings.get("notify_purchase", True):
            texts = NOTIFY_TEXT[self.lang]
            await self.async_notify(
                texts["timer_end_title"],
                texts["timer_end_msg"].format(child=child.get("name", "?"), item=timer["name"],
                                              entity=self._entity_name(timer["entity_id"])),
                tag=f"kidquest_timer_{timer['id']}",
            )

    @callback
    def cancel_all_timers(self) -> None:
        for unsub in self._timer_unsubs.values():
            unsub()
        self._timer_unsubs.clear()


def get_runtime(hass: HomeAssistant) -> KidQuestRuntime | None:
    """Return the runtime of the (single) loaded entry."""
    return hass.data.get(DOMAIN, {}).get("runtime")
