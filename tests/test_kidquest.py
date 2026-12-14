"""End-to-end tests against a real Home Assistant core."""
from datetime import timedelta
from unittest.mock import patch

import pytest
from homeassistant import config_entries
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.util import dt as dt_util

from custom_components.kidquest.const import DOMAIN
from custom_components.kidquest.runtime import get_runtime


async def _run_wizard(hass: HomeAssistant, pin="1234"):
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert result["type"] is FlowResultType.FORM and result["step_id"] == "user"
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"currency": "0"})
    assert result["step_id"] == "children"
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"children": "Lio, Mia"})
    assert result["step_id"] == "parents"
    bad = await hass.config_entries.flow.async_configure(result["flow_id"], {"pin": "12"})
    assert bad["errors"] == {"pin": "pin_format"}
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"pin": pin})
    assert result["step_id"] == "notify"
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"notify_persistent": True, "notify_done": True, "notify_purchase": True}
    )
    assert result["step_id"] == "rules"
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {"starter_pack": True, "approval_required": True, "shop_lock": False,
         "day_start": "00:00:00", "sidebar": True},
    )
    assert result["step_id"] == "finish"
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    return result["result"]


async def test_wizard_and_game(hass: HomeAssistant, hass_ws_client, hass_admin_user, hass_read_only_user):
    await _run_wizard(hass)
    rt = get_runtime(hass)
    model = rt.model
    assert [c["name"] for c in model.data["children"]] == ["Lio", "Mia"]
    assert len(model.data["tasks"]) == 7
    assert len(model.data["shop"]) == 5
    assert model.data["instances"], "today's instances should exist"
    assert model.settings["currency_name"] in ("Stars", "Sterne")

    # sensors
    states = [s for s in hass.states.async_all("sensor")]
    names = sorted(s.entity_id for s in states)
    assert any("lio" in n for n in names), names
    assert any("pending" in n or "freigaben" in n for n in names), names

    # panel registered
    assert "kidquest" in hass.data["frontend_panels"]

    # websocket subscribe (admin = parent)
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "kidquest/subscribe"})
    msg = await ws.receive_json()
    assert msg["success"], msg
    msg = await ws.receive_json()
    snap = msg["event"]
    assert snap["me"]["is_parent"] is True
    assert snap["settings"]["has_pin"] is True
    assert "pin_hash" not in snap["settings"]

    lio = model.child("Lio")
    inst = next(i for i in model.data["instances"] if i["child_id"] == lio["id"])
    await ws.send_json({"id": 2, "type": "kidquest/action", "action": "complete",
                        "data": {"instance_id": inst["id"]}})
    res = await ws.receive_json()
    while res.get("type") == "event":
        res = await ws.receive_json()
    assert res["success"], res
    assert model.instance(inst["id"])["status"] == "pending"
    await hass.async_block_till_done()
    assert hass.states.get("sensor.kidquest_offene_freigaben") or hass.states.get("sensor.kidquest_pending_approvals")

    await ws.send_json({"id": 3, "type": "kidquest/action", "action": "approve",
                        "data": {"instance_id": inst["id"]}})
    res = await ws.receive_json()
    while res.get("type") == "event":
        res = await ws.receive_json()
    assert res["success"], res
    assert lio["points"] == inst["points"]

    # buy
    model.adjust_points(lio["id"], 50)
    item = model.data["shop"][1]
    await ws.send_json({"id": 4, "type": "kidquest/action", "action": "buy",
                        "data": {"item_id": item["id"], "child_id": lio["id"]}})
    res = await ws.receive_json()
    while res.get("type") == "event":
        res = await ws.receive_json()
    assert res["success"], res
    assert model.data["purchases"][-1]["name"] == item["name"]

    # upload a tiny PNG
    png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
    await ws.send_json({"id": 5, "type": "kidquest/upload", "content": "data:image/png;base64," + png})
    res = await ws.receive_json()
    while res.get("type") == "event":
        res = await ws.receive_json()
    assert res["success"], res
    assert res["result"]["url"].startswith("/kidquest_static/images/")
    await ws.send_json({"id": 6, "type": "kidquest/upload", "content": "aGVsbG8="})
    res = await ws.receive_json()
    while res.get("type") == "event":
        res = await ws.receive_json()
    assert not res["success"]

    # services
    await hass.services.async_call(DOMAIN, "add_points", {"child": "Mia", "points": 7, "reason": "Test"}, blocking=True)
    assert model.child("Mia")["points"] == 7
    resp = await hass.services.async_call(DOMAIN, "get_summary", {}, blocking=True, return_response=True)
    assert resp["children"][1]["points"] == 7


async def test_non_parent_and_pin(hass: HomeAssistant, hass_ws_client, hass_read_only_user):
    await _run_wizard(hass, pin="2468")
    rt = get_runtime(hass)
    model = rt.model
    client = await hass_ws_client(hass, access_token=await _token(hass, hass_read_only_user))
    await client.send_json({"id": 1, "type": "kidquest/subscribe"})
    assert (await client.receive_json())["success"]
    snap = (await client.receive_json())["event"]
    assert snap["me"]["is_parent"] is False

    # kid may not add a child
    await client.send_json({"id": 2, "type": "kidquest/action", "action": "add_child", "data": {"name": "X"}})
    res = await client.receive_json()
    assert not res["success"] and res["error"]["code"] == "parent_required"

    # wrong pin then right pin
    await client.send_json({"id": 3, "type": "kidquest/unlock", "pin": "0000"})
    res = await client.receive_json()
    assert not res["success"] and res["error"]["code"] == "wrong_pin"
    await client.send_json({"id": 4, "type": "kidquest/unlock", "pin": "2468"})
    res = await client.receive_json()
    assert res["success"]
    token = res["result"]["token"]
    await client.send_json({"id": 5, "type": "kidquest/action", "action": "add_child",
                            "data": {"name": "Ben"}, "token": token})
    res = await client.receive_json()
    while res.get("type") == "event":
        res = await client.receive_json()
    assert res["success"], res
    assert model.child("Ben")

    # link the read-only user to Lio: then only Lio's tasks
    lio, mia = model.child("Lio"), model.child("Mia")
    model.update_child(lio["id"], user_id=hass_read_only_user.id)
    mia_inst = next(i for i in model.data["instances"] if i["child_id"] == mia["id"])
    await client.send_json({"id": 6, "type": "kidquest/action", "action": "complete",
                            "data": {"instance_id": mia_inst["id"]}})
    res = await client.receive_json()
    while res.get("type") == "event":
        res = await client.receive_json()
    assert not res["success"] and res["error"]["code"] == "not_your_child"


async def _token(hass, user):
    refresh = await hass.auth.async_create_refresh_token(user, "https://example.com")
    return hass.auth.async_create_access_token(refresh)


async def test_options_and_unload(hass: HomeAssistant):
    entry = await _run_wizard(hass)
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["type"] is FlowResultType.MENU
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "rules"})
    assert result["step_id"] == "rules"
    data = {k: v for k, v in get_runtime(hass).model.settings.items()
            if k in ("currency_name", "currency_icon", "approval_required", "kid_undo", "shop_lock",
                     "carry_over", "streak_days", "streak_bonus", "show_leaderboard", "sounds",
                     "confetti")}
    data.update({"sidebar": False, "day_start": "03:00:00"})
    result = await hass.config_entries.options.async_configure(result["flow_id"], data)
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert "kidquest" not in hass.data["frontend_panels"]
    assert get_runtime(hass).model.settings["day_start"] == "03:00"

    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "dashboard"})
    assert "custom:kidquest-card" in result["description_placeholders"]["yaml"]

    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    assert get_runtime(hass) is None
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert get_runtime(hass).model.child("Lio")

    await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    # re-install offers restore
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert "restore" in [str(k) for k in result["data_schema"].schema]
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"currency": "0", "restore": True})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert get_runtime(hass).model.child("Mia")


async def test_german_entities_and_mobile_action(hass: HomeAssistant):
    hass.config.language = "de"
    calls = []

    async def fake_notify(call):
        calls.append(call.data)

    hass.services.async_register("notify", "mobile_app_keven", fake_notify)
    await _run_wizard(hass)
    rt = get_runtime(hass)
    model = rt.model
    assert model.settings["currency_name"] == "Sterne"
    assert model.data["tasks"][0]["title"] == "Zähne putzen"
    assert hass.states.get("sensor.kidquest_lio_punkte") is not None
    assert hass.states.get("sensor.kidquest_offene_freigaben") is not None

    model.update_settings({"notify_services": ["notify.mobile_app_keven"]})
    from custom_components.kidquest.websocket import run_action
    lio = model.child("Lio")
    inst = next(i for i in model.data["instances"] if i["child_id"] == lio["id"])
    await run_action(rt, "complete", {"instance_id": inst["id"]}, is_parent=False, own_child=None)
    await hass.async_block_till_done()
    assert calls and calls[0]["data"]["actions"][0]["action"] == f"KIDQUEST_APPROVE_{inst['id']}"
    assert "Lio" in calls[0]["title"]
    assert hass.states.get("sensor.kidquest_offene_freigaben").state == "1"

    hass.bus.async_fire("mobile_app_notification_action", {"action": f"KIDQUEST_APPROVE_{inst['id']}"})
    await hass.async_block_till_done()
    assert model.instance(inst["id"])["status"] == "done"
    assert hass.states.get("sensor.kidquest_lio_punkte").state == str(inst["points"])

    # a removed child loses its sensor
    await run_action(rt, "remove_child", {"child_id": model.child("Mia")["id"]}, is_parent=True, own_child=None)
    await hass.async_block_till_done()
    assert hass.states.get("sensor.kidquest_mia_punkte") is None


async def test_reward_timer_grade_and_persistent(hass: HomeAssistant):
    from homeassistant.setup import async_setup_component
    from pytest_homeassistant_custom_component.common import async_fire_time_changed
    from custom_components.kidquest.websocket import run_action

    assert await async_setup_component(hass, "input_boolean", {"input_boolean": {"switch_zeit": {"name": "Switch"}}})
    assert await async_setup_component(hass, "input_number", {"input_number": {"minuten": {"min": 0, "max": 300, "step": 5}}})
    await _run_wizard(hass)
    rt = get_runtime(hass)
    model = rt.model
    lio = model.child("Lio")
    model.adjust_points(lio["id"], 100)

    # timer reward: switch on, off after the minutes
    item = model.add_item({"name": "Switch 30 Min", "price": 10,
                           "action": {"type": "timer", "entity_id": "input_boolean.switch_zeit", "minutes": 30}})
    assert item["delivery"] is False
    await run_action(rt, "buy", {"item_id": item["id"], "child_id": lio["id"]}, is_parent=False, own_child=None)
    await hass.async_block_till_done()
    assert hass.states.get("input_boolean.switch_zeit").state == "on"
    assert len(model.data["timers"]) == 1
    # buying again extends instead of a second timer
    await run_action(rt, "buy", {"item_id": item["id"], "child_id": lio["id"]}, is_parent=False, own_child=None)
    assert len(model.data["timers"]) == 1
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(minutes=61))
    await hass.async_block_till_done()
    assert hass.states.get("input_boolean.switch_zeit").state == "off"
    assert model.data["timers"] == []
    notes = hass.states.async_all("persistent_notification") if hasattr(hass.states, "async_all") else []

    # number reward
    item2 = model.add_item({"name": "Bonusminuten", "price": 5,
                            "action": {"type": "number", "entity_id": "input_number.minuten", "value": 15}})
    await run_action(rt, "buy", {"item_id": item2["id"], "child_id": lio["id"]}, is_parent=False, own_child=None)
    await hass.async_block_till_done()
    assert float(hass.states.get("input_number.minuten").state) == 15

    # grade bonus
    task = model.add_task({"title": "Arbeitsblatt", "points": 2, "schedule": "once", "grading": True,
                           "grade_bonus": {"1": 5, "2": 3}})
    inst = next(i for i in model.data["instances"] if i["task_id"] == task["id"] and i["child_id"] == lio["id"])
    before = lio["points"]
    await run_action(rt, "complete", {"instance_id": inst["id"]}, is_parent=False, own_child=None)
    assert inst["status"] == "pending"  # grading always needs a parent
    await run_action(rt, "approve", {"instance_id": inst["id"], "grade": "1"}, is_parent=True, own_child=None)
    assert lio["points"] == before + 2 + 5
    assert model.data["history"][-1]["kind"] == "grade"
