"""WebSocket API used by the KidQuest card."""
from __future__ import annotations

import base64
import binascii
import logging
from pathlib import Path
from typing import Any
from uuid import uuid4

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from .const import IMAGE_DIR, IMAGE_URL, MAX_IMAGE_BYTES, SIGNAL_UPDATED, VERSION
from .model import KidQuestError
from .runtime import KidQuestRuntime, get_runtime

_LOGGER = logging.getLogger(__name__)

# Actions a child may trigger without parent rights.
KID_ACTIONS = {"complete", "undo", "buy"}

MAGIC = {
    b"\x89PNG": "png",
    b"\xff\xd8\xff": "jpg",
    b"GIF8": "gif",
    b"RIFF": "webp",
}


def async_register(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, ws_subscribe)
    websocket_api.async_register_command(hass, ws_action)
    websocket_api.async_register_command(hass, ws_unlock)
    websocket_api.async_register_command(hass, ws_lock)
    websocket_api.async_register_command(hass, ws_users)
    websocket_api.async_register_command(hass, ws_upload)


async def _me(runtime: KidQuestRuntime, user) -> dict[str, Any]:
    child = runtime.model.child_for_user(user.id if user else None)
    return {
        "user_id": user.id if user else None,
        "name": user.name if user else None,
        "is_parent": await runtime.async_is_parent(user.id if user else None),
        "is_admin": bool(user and user.is_admin),
        "child_id": child["id"] if child else None,
    }


@websocket_api.websocket_command({vol.Required("type"): "kidquest/subscribe"})
@websocket_api.async_response
async def ws_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    runtime = get_runtime(hass)
    if runtime is None:
        connection.send_error(msg["id"], "not_loaded", "KidQuest is not set up")
        return
    user = connection.user

    async def _send() -> None:
        rt = get_runtime(hass)
        if rt is None:
            return
        payload = rt.model.snapshot()
        payload["me"] = await _me(rt, user)
        payload["version"] = VERSION
        connection.send_message(websocket_api.event_message(msg["id"], payload))

    @callback
    def _updated() -> None:
        hass.async_create_task(_send())

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(hass, SIGNAL_UPDATED, _updated)
    connection.send_result(msg["id"])
    await _send()


async def run_action(
    runtime: KidQuestRuntime,
    action: str,
    data: dict[str, Any],
    *,
    is_parent: bool,
    own_child: str | None,
) -> Any:
    """Execute an action. Shared by the websocket API and the services."""
    model = runtime.model
    if not is_parent:
        if action not in KID_ACTIONS:
            raise PermissionError("parent_required")
        target = None
        if action == "buy":
            target = model.child(data.get("child_id", ""))["id"]
        else:
            target = model.instance(data.get("instance_id", ""))["child_id"]
        if own_child and target != own_child:
            raise PermissionError("not_your_child")

    result: Any = None
    notify_pending = None
    notify_purchase = None
    clear_note = None

    if action == "complete":
        inst = model.complete(data["instance_id"])
        result = inst
        notify_pending = inst
    elif action == "undo":
        result = model.undo(data["instance_id"], by_parent=is_parent)
        clear_note = data["instance_id"]
    elif action == "approve":
        result = model.approve(data["instance_id"], data.get("grade"))
        clear_note = data["instance_id"]
    elif action == "reject":
        result = model.reject(data["instance_id"])
        clear_note = data["instance_id"]
    elif action == "approve_all":
        result = model.approve_all(data.get("child_id"))
    elif action == "buy":
        result = model.buy(data["item_id"], data["child_id"])
        await runtime.async_run_reward_action(result)
        notify_purchase = result
    elif action == "deliver":
        result = model.deliver(data["purchase_id"])
    elif action == "refund":
        timers = [t["id"] for t in model.data["timers"] if t.get("purchase_id") == data["purchase_id"]]
        for tid in timers:
            await runtime.async_end_timer(tid, notify=False)
        result = model.refund(data["purchase_id"])
    elif action == "add_child":
        result = model.add_child(data.get("name", ""), data.get("avatar"), data.get("color"),
                                 data.get("user_id"))
    elif action == "update_child":
        cid = data.pop("child_id")
        result = model.update_child(cid, **data)
    elif action == "remove_child":
        model.remove_child(data["child_id"])
    elif action == "adjust_points":
        result = model.adjust_points(data["child_id"], data.get("delta", 0), data.get("reason", ""))
    elif action == "set_points":
        result = model.set_points(data["child_id"], data.get("points", 0))
    elif action == "add_task":
        result = model.add_task(data)
    elif action == "update_task":
        tid = data.pop("task_id")
        result = model.update_task(tid, data)
    elif action == "delete_task":
        model.delete_task(data["task_id"])
    elif action == "add_item":
        result = model.add_item(data)
    elif action == "update_item":
        iid = data.pop("item_id")
        old = model.shop_item(iid).get("image")
        result = model.update_item(iid, data)
        if old and old != result.get("image"):
            await _delete_image(runtime, old)
    elif action == "delete_item":
        item = model.delete_item(data["item_id"])
        if item.get("image"):
            await _delete_image(runtime, item["image"])
    elif action == "reorder":
        model.reorder(data.get("collection", ""), data.get("ids", []))
    elif action == "settings":
        result = model.update_settings(data)
        from .frontend import async_sync_panel  # pylint: disable=import-outside-toplevel
        await async_sync_panel(runtime.hass)
    elif action == "set_pin":
        model.set_pin(data.get("pin"))
    elif action == "end_timer":
        await runtime.async_end_timer(data["timer_id"])
    elif action == "clear_history":
        model.clear_history()
    elif action == "new_day":
        model.ensure_instances()
    else:
        raise KidQuestError("unknown_action")

    runtime.changed()
    if notify_pending:
        runtime.hass.async_create_task(runtime.async_notify_pending(notify_pending))
    if notify_purchase:
        runtime.hass.async_create_task(runtime.async_notify_purchase(notify_purchase))
    if clear_note:
        runtime.hass.async_create_task(runtime.async_clear_notification(clear_note))
    return result


@websocket_api.websocket_command(
    {
        vol.Required("type"): "kidquest/action",
        vol.Required("action"): str,
        vol.Optional("data", default={}): dict,
        vol.Optional("token"): vol.Any(str, None),
    }
)
@websocket_api.async_response
async def ws_action(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    runtime = get_runtime(hass)
    if runtime is None:
        connection.send_error(msg["id"], "not_loaded", "KidQuest is not set up")
        return
    user = connection.user
    uid = user.id if user else None
    is_parent = await runtime.async_is_parent(uid) or runtime.token_valid(msg.get("token"))
    own = runtime.model.child_for_user(uid)
    action = msg["action"]
    if action in ("set_pin", "settings") and not is_parent:
        connection.send_error(msg["id"], "parent_required", "parent_required")
        return
    try:
        result = await run_action(
            runtime, action, dict(msg.get("data") or {}),
            is_parent=is_parent, own_child=own["id"] if own and not is_parent else None,
        )
    except KidQuestError as err:
        connection.send_error(msg["id"], err.key, err.key)
        return
    except PermissionError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    except KeyError as err:
        connection.send_error(msg["id"], "missing_field", str(err))
        return
    connection.send_result(msg["id"], {"result": result if isinstance(result, (dict, int, list)) else None})


@websocket_api.websocket_command({vol.Required("type"): "kidquest/unlock", vol.Required("pin"): str})
@websocket_api.async_response
async def ws_unlock(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    runtime = get_runtime(hass)
    if runtime is None:
        connection.send_error(msg["id"], "not_loaded", "KidQuest is not set up")
        return
    uid = connection.user.id if connection.user else None
    if await runtime.async_is_parent(uid):
        connection.send_result(msg["id"], {"token": None, "parent": True})
        return
    if not runtime.model.settings.get("pin_hash"):
        connection.send_error(msg["id"], "no_pin", "no_pin")
        return
    try:
        token = runtime.unlock(msg["pin"], uid)
    except PermissionError as err:
        connection.send_error(msg["id"], str(err), str(err))
        return
    connection.send_result(msg["id"], {"token": token, "parent": True})


@websocket_api.websocket_command({vol.Required("type"): "kidquest/lock", vol.Optional("token"): vol.Any(str, None)})
@callback
def ws_lock(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    runtime = get_runtime(hass)
    if runtime:
        runtime.lock(msg.get("token"))
    connection.send_result(msg["id"])


@websocket_api.websocket_command({vol.Required("type"): "kidquest/users", vol.Optional("token"): vol.Any(str, None)})
@websocket_api.async_response
async def ws_users(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    runtime = get_runtime(hass)
    uid = connection.user.id if connection.user else None
    if runtime is None or not (await runtime.async_is_parent(uid) or runtime.token_valid(msg.get("token"))):
        connection.send_error(msg["id"], "parent_required", "parent_required")
        return
    users = [
        {"id": u.id, "name": u.name or u.id, "is_admin": u.is_admin}
        for u in await hass.auth.async_get_users()
        if u.is_active and not u.system_generated
    ]
    users.sort(key=lambda u: u["name"].casefold())
    notify = sorted(f"notify.{name}" for name in hass.services.async_services().get("notify", {})
                    if name not in ("notify", "send_message", "persistent_notification"))
    connection.send_result(msg["id"], {"users": users, "notify": notify})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "kidquest/upload",
        vol.Required("content"): str,
        vol.Optional("token"): vol.Any(str, None),
    }
)
@websocket_api.async_response
async def ws_upload(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    runtime = get_runtime(hass)
    uid = connection.user.id if connection.user else None
    if runtime is None or not (await runtime.async_is_parent(uid) or runtime.token_valid(msg.get("token"))):
        connection.send_error(msg["id"], "parent_required", "parent_required")
        return
    content = msg["content"]
    if "," in content[:100]:
        content = content.split(",", 1)[1]
    try:
        raw = base64.b64decode(content, validate=True)
    except (binascii.Error, ValueError):
        connection.send_error(msg["id"], "invalid_image", "invalid_image")
        return
    if len(raw) > MAX_IMAGE_BYTES:
        connection.send_error(msg["id"], "image_too_large", "image_too_large")
        return
    ext = next((e for sig, e in MAGIC.items() if raw.startswith(sig)), None)
    if ext == "webp" and raw[8:12] != b"WEBP":
        ext = None
    if ext is None:
        connection.send_error(msg["id"], "invalid_image", "invalid_image")
        return
    name = f"{uuid4().hex[:16]}.{ext}"
    folder = Path(hass.config.path(IMAGE_DIR))

    def _write() -> None:
        folder.mkdir(parents=True, exist_ok=True)
        (folder / name).write_bytes(raw)

    await hass.async_add_executor_job(_write)
    connection.send_result(msg["id"], {"url": f"{IMAGE_URL}/{name}"})


async def _delete_image(runtime: KidQuestRuntime, url: str) -> None:
    """Remove an uploaded image unless something still uses it."""
    if not url or not url.startswith(IMAGE_URL + "/"):
        return
    name = url.rsplit("/", 1)[1].split("?", 1)[0]
    if "/" in name or name.startswith("."):
        return
    model = runtime.model
    if any(i.get("image") == url for i in model.data["shop"]):
        return
    if any(p.get("image") == url for p in model.data["purchases"]):
        return  # still shown in the kids' reward history
    path = Path(runtime.hass.config.path(IMAGE_DIR)) / name

    def _rm() -> None:
        try:
            path.unlink()
        except FileNotFoundError:
            pass

    await runtime.hass.async_add_executor_job(_rm)
