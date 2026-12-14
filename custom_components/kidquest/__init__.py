"""KidQuest – chores, stars and rewards for the whole family."""
from __future__ import annotations

from datetime import timedelta
import logging
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import Event, HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse
from homeassistant.exceptions import HomeAssistantError, Unauthorized
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.storage import Store
from homeassistant.helpers.typing import ConfigType

from .const import (
    CONF_APPROVAL,
    CONF_CHILDREN,
    CONF_CURRENCY_ICON,
    CONF_CURRENCY_NAME,
    CONF_DAY_START,
    CONF_PARENTS,
    CONF_PIN,
    CONF_SHOP_LOCK,
    CONF_SIDEBAR,
    CONF_STARTER,
    DOMAIN,
    PLATFORMS,
    STORAGE_VERSION,
)
from .frontend import async_setup_frontend, async_sync_panel, remove_panel
from .model import STARTER, KidQuestError
from .runtime import KidQuestRuntime, get_runtime
from . import websocket

_LOGGER = logging.getLogger(__name__)

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
BACKUP_KEY = f"{DOMAIN}.backup"

SERVICE_ADD_POINTS = "add_points"
SERVICE_APPROVE_ALL = "approve_all"
SERVICE_COMPLETE_TASK = "complete_task"
SERVICE_ADD_TASK = "add_task"
SERVICE_SUMMARY = "get_summary"


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    hass.data.setdefault(DOMAIN, {})
    websocket.async_register(hass)
    return True


def _apply_wizard(runtime: KidQuestRuntime, data: dict[str, Any]) -> None:
    """Turn the answers from the setup wizard into the first data set."""
    model = runtime.model
    model.update_settings(
        {
            "currency_name": data.get(CONF_CURRENCY_NAME),
            "currency_icon": data.get(CONF_CURRENCY_ICON),
            "approval_required": data.get(CONF_APPROVAL, True),
            "shop_lock": data.get(CONF_SHOP_LOCK, False),
            "day_start": data.get(CONF_DAY_START, "00:00"),
            "sidebar": data.get(CONF_SIDEBAR, True),
            "parents": data.get(CONF_PARENTS, []),
            "parent_names": data.get("parent_names", []),
            "notify_persistent": data.get("notify_persistent", True),
            "notify_services": data.get("notify_services", []),
            "notify_done": data.get("notify_done", True),
            "notify_purchase": data.get("notify_purchase", True),
        }
    )
    if data.get(CONF_PIN):
        try:
            model.set_pin(data[CONF_PIN])
        except KidQuestError:
            _LOGGER.warning("KidQuest: ignoring invalid PIN from setup")
    for name in data.get(CONF_CHILDREN, []) or []:
        try:
            model.add_child(name)
        except KidQuestError:
            continue
    if data.get(CONF_STARTER):
        pack = STARTER[runtime.lang]
        for task in pack["tasks"]:
            model.add_task(task)
        for item in pack["shop"]:
            model.add_item(item)
    model.rollover()


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    runtime = KidQuestRuntime(hass, entry.entry_id)
    had_data = await runtime.async_load()
    if not had_data:
        if entry.data.get("restore"):
            backup = await Store(hass, STORAGE_VERSION, BACKUP_KEY).async_load()
            if backup:
                await runtime.store.async_save(backup)
                await runtime.async_load()
        else:
            _apply_wizard(runtime, dict(entry.data))
        await runtime.async_save_now()

    hass.data.setdefault(DOMAIN, {})["runtime"] = runtime
    entry.runtime_data = runtime

    if runtime.model.rollover():
        runtime.changed()

    await async_setup_frontend(hass)
    await async_sync_panel(hass)
    runtime.schedule_all_timers()
    entry.async_on_unload(runtime.cancel_all_timers)

    async def _tick(_now) -> None:
        model = runtime.model
        if model.settings.get("last_rollover") != model.today().isoformat():
            model.rollover()
            runtime.changed()

    entry.async_on_unload(async_track_time_interval(hass, _tick, timedelta(minutes=1)))

    async def _on_mobile_action(event: Event) -> None:
        action = str(event.data.get("action", ""))
        if not action.startswith("KIDQUEST_"):
            return
        rt = get_runtime(hass)
        if rt is None:
            return
        user_id = event.context.user_id
        if user_id and not await rt.async_is_parent(user_id):
            return
        kind, _, inst_id = action.removeprefix("KIDQUEST_").partition("_")
        try:
            if kind == "APPROVE":
                await websocket.run_action(rt, "approve", {"instance_id": inst_id},
                                           is_parent=True, own_child=None)
            elif kind == "REJECT":
                await websocket.run_action(rt, "reject", {"instance_id": inst_id},
                                           is_parent=True, own_child=None)
        except KidQuestError:
            pass  # already handled on another device

    entry.async_on_unload(hass.bus.async_listen("mobile_app_notification_action", _on_mobile_action))

    _register_services(hass)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if ok:
        runtime: KidQuestRuntime = entry.runtime_data
        await runtime.async_save_now()
        remove_panel(hass)
        hass.data[DOMAIN].pop("runtime", None)
        for service in (SERVICE_ADD_POINTS, SERVICE_APPROVE_ALL, SERVICE_COMPLETE_TASK,
                        SERVICE_ADD_TASK, SERVICE_SUMMARY):
            hass.services.async_remove(DOMAIN, service)
    return ok


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Keep a backup so a re-install can restore points and rewards."""
    store = Store(hass, STORAGE_VERSION, DOMAIN)
    data = await store.async_load()
    if data:
        await Store(hass, STORAGE_VERSION, BACKUP_KEY).async_save(data)
    await store.async_remove()


# --------------------------------------------------------------------- services
async def _check_parent(hass: HomeAssistant, call: ServiceCall) -> KidQuestRuntime:
    runtime = get_runtime(hass)
    if runtime is None:
        raise HomeAssistantError("KidQuest is not loaded")
    if not await runtime.async_is_parent(call.context.user_id):
        raise Unauthorized(context=call.context)
    return runtime


def _wrap(err: Exception) -> HomeAssistantError:
    key = getattr(err, "key", str(err))
    return HomeAssistantError(
        translation_domain=DOMAIN, translation_key="action_failed", translation_placeholders={"error": key}
    )


def _register_services(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, SERVICE_ADD_POINTS):
        return

    async def add_points(call: ServiceCall) -> None:
        runtime = await _check_parent(hass, call)
        try:
            await websocket.run_action(
                runtime, "adjust_points",
                {"child_id": runtime.model.child(call.data["child"])["id"],
                 "delta": call.data["points"], "reason": call.data.get("reason", "")},
                is_parent=True, own_child=None,
            )
        except (KidQuestError, PermissionError) as err:
            raise _wrap(err) from err

    async def approve_all(call: ServiceCall) -> None:
        runtime = await _check_parent(hass, call)
        try:
            child_id = runtime.model.child(call.data["child"])["id"] if call.data.get("child") else None
            await websocket.run_action(runtime, "approve_all", {"child_id": child_id},
                                       is_parent=True, own_child=None)
        except (KidQuestError, PermissionError) as err:
            raise _wrap(err) from err

    async def complete_task(call: ServiceCall) -> None:
        runtime = await _check_parent(hass, call)
        model = runtime.model
        try:
            child = model.child(call.data["child"])
            wanted = str(call.data["task"]).strip().casefold()
            tasks = {t["id"]: t for t in model.data["tasks"]}
            inst = next(
                (i for i in model.data["instances"]
                 if i["child_id"] == child["id"] and i["status"] == "open"
                 and (i["task_id"] == call.data["task"]
                      or tasks.get(i["task_id"], {}).get("title", "").casefold() == wanted)),
                None,
            )
            if inst is None:
                raise KidQuestError("no_open_task")
            await websocket.run_action(runtime, "complete", {"instance_id": inst["id"]},
                                       is_parent=True, own_child=None)
        except (KidQuestError, PermissionError) as err:
            raise _wrap(err) from err

    async def add_task(call: ServiceCall) -> None:
        runtime = await _check_parent(hass, call)
        model = runtime.model
        try:
            children = [model.child(c)["id"] for c in call.data.get("children", [])]
            await websocket.run_action(
                runtime, "add_task",
                {"title": call.data["title"], "points": call.data.get("points", 1),
                 "icon": call.data.get("icon", "✅"), "child_ids": children,
                 "schedule": call.data.get("schedule", "once"),
                 "due_time": call.data.get("due_time")},
                is_parent=True, own_child=None,
            )
        except (KidQuestError, PermissionError) as err:
            raise _wrap(err) from err

    async def get_summary(call: ServiceCall) -> ServiceResponse:
        runtime = get_runtime(hass)
        if runtime is None:
            raise HomeAssistantError("KidQuest is not loaded")
        model = runtime.model
        tasks = {t["id"]: t for t in model.data["tasks"]}
        result = []
        for child in model.data["children"]:
            stats = model.child_stats(child["id"])
            open_titles = [tasks.get(i["task_id"], {}).get("title", "?")
                           for i in model.data["instances"]
                           if i["child_id"] == child["id"] and i["status"] == "open"
                           and (i.get("date") or "") <= model.today().isoformat()]
            result.append({"name": child["name"], "points": child.get("points", 0),
                           "streak": child.get("streak", 0), "open_tasks": open_titles, **stats})
        return {"children": result}

    child_field = vol.All(cv.string, vol.Length(min=1))
    hass.services.async_register(
        DOMAIN, SERVICE_ADD_POINTS, add_points,
        schema=vol.Schema({vol.Required("child"): child_field, vol.Required("points"): vol.Coerce(int),
                           vol.Optional("reason", default=""): cv.string}),
    )
    hass.services.async_register(
        DOMAIN, SERVICE_APPROVE_ALL, approve_all,
        schema=vol.Schema({vol.Optional("child"): cv.string}),
    )
    hass.services.async_register(
        DOMAIN, SERVICE_COMPLETE_TASK, complete_task,
        schema=vol.Schema({vol.Required("child"): child_field, vol.Required("task"): cv.string}),
    )
    hass.services.async_register(
        DOMAIN, SERVICE_ADD_TASK, add_task,
        schema=vol.Schema({
            vol.Required("title"): cv.string,
            vol.Optional("points", default=1): vol.Coerce(int),
            vol.Optional("icon", default="✅"): cv.string,
            vol.Optional("children", default=[]): vol.All(cv.ensure_list, [cv.string]),
            vol.Optional("schedule", default="once"): vol.In(["once", "daily", "weekly"]),
            vol.Optional("due_time"): cv.string,
        }),
    )
    hass.services.async_register(
        DOMAIN, SERVICE_SUMMARY, get_summary, schema=vol.Schema({}),
        supports_response=SupportsResponse.ONLY,
    )
