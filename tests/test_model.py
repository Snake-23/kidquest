"""Pure logic tests for the schedule engine and the shop."""
from datetime import datetime, timedelta, timezone

import pytest

from custom_components.kidquest.model import KidQuestError, KidQuestModel


class Clock:
    def __init__(self, dt):
        self.dt = dt

    def __call__(self):
        return self.dt


def make(start="2026-12-14T08:00:00+01:00", **settings):
    clock = Clock(datetime.fromisoformat(start))
    m = KidQuestModel(None, clock)
    m.update_settings(settings)
    m.rollover()
    return m, clock


def test_daily_streak_and_rollover():
    m, clock = make()
    m.update_settings({"approval_required": False, "streak_days": 2, "streak_bonus": 10})
    kid = m.add_child("Lio")
    m.add_task({"title": "Zähne", "points": 2, "schedule": "daily"})
    for day in range(2):
        inst = next(i for i in m.data["instances"] if i["status"] == "open")
        m.complete(inst["id"])
        clock.dt += timedelta(days=1)
        m.rollover()
    assert kid["streak"] == 2
    assert kid["points"] == 2 + 2 + 10
    # miss a day -> streak resets, open instance removed
    clock.dt += timedelta(days=1)
    m.rollover()
    assert kid["streak"] == 0
    assert sum(1 for i in m.data["instances"] if i["status"] == "open") == 1


def test_approval_flow_and_undo():
    m, _ = make()
    kid = m.add_child("Mia")
    m.add_task({"title": "Bett", "points": 3})
    inst = m.data["instances"][0]
    m.complete(inst["id"])
    assert inst["status"] == "pending" and kid["points"] == 0
    m.reject(inst["id"])
    assert inst["status"] == "open"
    m.complete(inst["id"])
    m.approve(inst["id"])
    assert kid["points"] == 3
    with pytest.raises(KidQuestError):
        m.undo(inst["id"], by_parent=False)
    m.undo(inst["id"], by_parent=True)
    assert kid["points"] == 0 and inst["status"] == "open"


def test_weekdays_weekly_monthly_once():
    m, clock = make("2026-12-14T08:00:00+01:00")  # Monday
    m.add_child("Lio")
    m.add_task({"title": "WE", "schedule": "weekdays", "days": [5, 6]})
    m.add_task({"title": "Woche", "schedule": "weekly"})
    m.add_task({"title": "Monat", "schedule": "monthly", "day_of_month": 31})
    once = m.add_task({"title": "Einmal", "schedule": "once"})
    titles = lambda: sorted(m.task(i["task_id"])["title"] for i in m.data["instances"] if i["status"] == "open")
    assert titles() == ["Einmal", "Woche"]
    clock.dt += timedelta(days=5)  # Saturday
    m.rollover()
    assert titles() == ["Einmal", "WE", "Woche"]
    clock.dt = datetime.fromisoformat("2026-12-31T09:00:00+01:00")
    m.rollover()
    assert "Monat" in titles()
    m.update_settings({"approval_required": False})
    inst = next(i for i in m.data["instances"] if i["task_id"] == once["id"])
    m.complete(inst["id"])
    clock.dt += timedelta(days=1)
    m.rollover()
    assert "Einmal" not in titles()
    assert once["active"] is False


def test_multi_per_day_and_penalty_and_day_start():
    m, clock = make("2026-12-14T02:00:00+01:00", approval_required=False, day_start="03:00")
    assert m.today().isoformat() == "2026-12-13"
    kid = m.add_child("Ben")
    t = m.add_task({"title": "Spülmaschine", "points": 1, "per_day": 2, "penalty": 0})
    first = m.data["instances"][0]
    m.complete(first["id"])
    opens = [i for i in m.data["instances"] if i["task_id"] == t["id"] and i["status"] == "open"]
    assert len(opens) == 1
    m.complete(opens[0]["id"])
    assert not [i for i in m.data["instances"] if i["status"] == "open"]
    p = m.add_task({"title": "Hausaufgaben", "points": 5, "penalty": 2})
    clock.dt += timedelta(days=1)
    m.rollover()
    assert kid["points"] == 2 - 2


def test_shop_rules():
    m, _ = make()
    kid = m.add_child("Lio")
    sis = m.add_child("Mia")
    item = m.add_item({"name": "Eis", "price": 5, "stock": 1, "child_ids": [kid["id"]]})
    with pytest.raises(KidQuestError) as err:
        m.buy(item["id"], kid["id"])
    assert err.value.key == "not_enough_points"
    m.adjust_points(kid["id"], 20)
    with pytest.raises(KidQuestError) as err:
        m.buy(item["id"], sis["id"])
    assert err.value.key == "item_not_for_child"
    m.update_settings({"shop_lock": True})
    m.add_task({"title": "Pflicht", "required": True})
    with pytest.raises(KidQuestError) as err:
        m.buy(item["id"], kid["id"])
    assert err.value.key == "shop_locked"
    m.update_settings({"shop_lock": False})
    pur = m.buy(item["id"], kid["id"])
    assert kid["points"] == 15 and item["stock"] == 0
    with pytest.raises(KidQuestError):
        m.buy(item["id"], kid["id"])
    m.refund(pur["id"])
    assert kid["points"] == 20 and item["stock"] == 1


def test_pin():
    m, _ = make()
    with pytest.raises(KidQuestError):
        m.set_pin("12a4")
    m.set_pin("4321")
    from custom_components.kidquest.model import check_pin
    assert check_pin("4321", m.settings["pin_hash"])
    assert not check_pin("4322", m.settings["pin_hash"])
    assert "pin_hash" not in m.snapshot()["settings"]


def test_multiple_slots_and_migration():
    m, clock = make()
    m.add_child("Lio")
    t = m.add_task({"title": "Zähne", "slots": ["evening", "morning"], "schedule": "daily"})
    assert t["slots"] == ["morning", "evening"]
    slots = sorted(i["slot"] for i in m.data["instances"] if i["task_id"] == t["id"])
    assert slots == ["evening", "morning"]
    m.update_task(t["id"], {"slots": ["morning"]})
    assert [i["slot"] for i in m.data["instances"] if i["task_id"] == t["id"]] == ["morning"]
    # old data without slots is migrated without creating duplicates
    old = {"tasks": [{"id": "t1", "title": "Alt", "slot": "morning", "schedule": "daily", "active": True,
                      "child_ids": [], "points": 1}],
           "children": [{"id": "c1", "name": "Mia", "points": 0}],
           "instances": [{"id": "i1", "task_id": "t1", "child_id": "c1", "period": "2026-12-14",
                          "date": "2026-12-14", "valid_until": "2026-12-14", "status": "open"}],
           "settings": {"last_rollover": "2026-12-14"}}
    m2 = KidQuestModel(old, clock)
    m2.ensure_instances()
    assert len(m2.data["instances"]) == 1
    assert m2.data["instances"][0]["period"] == "2026-12-14#morning"


def test_ratings_stars_custom_and_legacy():
    m, _ = make(approval_required=False)
    kid = m.add_child("Lio")
    stars = m.add_task({"title": "Tisch decken", "points": 2, "rating": "stars", "stars_bonus": {"5": 4, "4": 2}})
    custom = m.add_task({"title": "Zimmer", "points": 1, "rating": "custom",
                         "custom_levels": [{"label": "Blitzblank", "bonus": 5}, {"label": "", "bonus": 9},
                                           {"label": "Okay", "bonus": 0}]})
    legacy = m.add_task({"title": "Test", "points": 1, "grading": True})
    assert legacy["rating"] == "grade" and custom["custom_levels"][1]["label"] == "Okay"
    for t, key, expect in [(stars, "5", 2 + 4), (custom, "c0", 1 + 5), (legacy, "2", 1 + 3)]:
        inst = next(i for i in m.data["instances"] if i["task_id"] == t["id"])
        before = kid["points"]
        m.complete(inst["id"])
        assert inst["status"] == "pending"  # rated quests always wait for a parent
        m.approve(inst["id"], key)
        assert kid["points"] - before == expect
    assert any(h.get("label") == "Blitzblank" for h in m.data["history"])
    # no rating chosen: just the normal points
    t = m.add_task({"title": "Extra", "points": 3, "rating": "stars"})
    inst = next(i for i in m.data["instances"] if i["task_id"] == t["id"])
    before = kid["points"]
    m.complete(inst["id"]); m.approve(inst["id"], None)
    assert kid["points"] - before == 3


def test_streak_tasks_delivery_modes_and_parents():
    m, clock = make(approval_required=False, streak_days=0)
    kid = m.add_child("Lio")
    a = m.add_task({"title": "Zähne", "streak": True})
    m.add_task({"title": "Tisch", "streak": False})
    inst = next(i for i in m.data["instances"] if i["task_id"] == a["id"])
    m.complete(inst["id"])  # only the streak quest is done
    clock.dt += timedelta(days=1)
    m.rollover()
    assert kid["streak"] == 1
    # delivery modes
    it = m.add_item({"name": "Ausflug", "price": 0, "delivery_mode": "appointment", "delivery_note": "Am Wochenende", "giver": "Papa"})
    assert it["delivery"] is True
    p = m.buy(it["id"], kid["id"])
    assert p["delivery_mode"] == "appointment" and p["giver"] == "Papa" and p["delivered_at"] is None
    inst_item = m.add_item({"name": "Tablet", "price": 0, "delivery_mode": "instant"})
    assert m.buy(inst_item["id"], kid["id"])["delivered_at"]
    legacy = m.add_item({"name": "Alt", "price": 0, "delivery": False})
    assert legacy["delivery_mode"] == "instant"
    m.update_settings({"parent_names": ["Mama", " ", "Papa"]})
    assert m.settings["parent_names"] == ["Mama", "Papa"]
    m.update_child(kid["id"], avatar_anim="bounce")
    assert kid["avatar_anim"] == "bounce"
    t = m.add_task({"title": "Frei", "approval": False})
    assert t["approval"] == "no"


def test_no_carry_over_by_default():
    m, clock = make()
    kid = m.add_child("Lio")
    m.add_task({"title": "Zähne", "schedule": "daily"})
    m.add_task({"title": "Bett", "schedule": "daily"})
    first, second = [i for i in m.data["instances"]]
    m.complete(first["id"])  # waits for approval over night
    clock.dt += timedelta(days=1)
    m.rollover()
    today = m.today().isoformat()
    opens = [i for i in m.data["instances"] if i["status"] == "open"]
    assert all(i["date"] == today for i in opens)  # yesterday's open quest is gone
    assert first["status"] == "pending"  # parents can still approve it
    # carry over on: old open quests stay, switching it off removes them at once
    m.update_settings({"carry_over": True})
    clock.dt += timedelta(days=1)
    m.rollover()
    assert any(i.get("overdue") for i in m.data["instances"])
    m.update_settings({"carry_over": False})
    assert not any(i["status"] == "open" and i["valid_until"] < m.today().isoformat() for i in m.data["instances"])


def test_cooldown_between_rounds():
    m, clock = make(approval_required=False)
    kid = m.add_child("Lio")
    t = m.add_task({"title": "Spülmaschine", "points": 1, "per_day": 3, "cooldown": 120})
    first = m.data["instances"][0]
    m.complete(first["id"])
    nxt = next(i for i in m.data["instances"] if i["status"] == "open")
    assert nxt["available_at"]
    with pytest.raises(KidQuestError) as err:
        m.complete(nxt["id"])
    assert err.value.key == "cooldown"
    clock.dt += timedelta(minutes=121)
    m.complete(nxt["id"])
    assert kid["points"] == 2
    m.update_settings({"morning_end": "11:30", "slot_windows": False})
    assert m.settings["morning_end"] == "11:30" and m.settings["slot_windows"] is False
