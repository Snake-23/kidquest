"""KidQuest data model and game logic.

This module is deliberately free of Home Assistant imports so that it can be
unit tested on its own. All time handling goes through ``now_fn`` which must
return a timezone aware datetime in the user's local time zone.
"""
from __future__ import annotations

import calendar
import copy
import hashlib
import secrets
from datetime import date, datetime, timedelta
from typing import Any, Callable
from uuid import uuid4

from .const import (
    CHILD_AVATARS,
    CHILD_COLORS,
    HISTORY_LIMIT,
    INSTANCE_KEEP_DAYS,
    PURCHASE_LIMIT,
)

SCHEDULES = ("once", "daily", "weekdays", "weekly", "monthly")
SLOTS = ("any", "morning", "noon", "evening")
GRADES = ("1", "2", "3", "4", "5", "6")
DEFAULT_GRADE_BONUS = {"1": 5, "2": 3, "3": 1}
STARS = ("1", "2", "3", "4", "5")
DEFAULT_STARS_BONUS = {"5": 5, "4": 3, "3": 1}
RATINGS = ("none", "grade", "stars", "custom")
DELIVERY_MODES = ("pickup", "bring", "appointment", "instant", "auto")
HANDOVER_MODES = ("pickup", "bring", "appointment")
REWARD_ACTIONS = ("none", "timer", "number", "script")
ANIMATIONS = ("none", "float", "wiggle", "pulse", "spin", "sparkle", "bounce", "swing", "jelly",
              "tada", "heartbeat", "flip", "rainbow", "shine", "glow", "zoom", "shake", "rocket")
APPROVAL = ("inherit", "yes", "no")


class KidQuestError(Exception):
    """Error with a translation key the frontend understands."""

    def __init__(self, key: str, **params: Any) -> None:
        super().__init__(key)
        self.key = key
        self.params = params


def _id() -> str:
    return uuid4().hex[:12]


def _clean_str(value: Any, limit: int = 80) -> str:
    return str(value or "").strip()[:limit]


def _int(value: Any, default: int = 0, lo: int = -100000, hi: int = 100000) -> int:
    try:
        num = int(round(float(value)))
    except (TypeError, ValueError):
        return default
    return max(lo, min(hi, num))


def _time_or_none(value: Any) -> str | None:
    if not value:
        return None
    text = str(value).strip()[:5]
    try:
        hour, minute = text.split(":")
        hour_i, minute_i = int(hour), int(minute)
    except ValueError:
        return None
    if not (0 <= hour_i < 24 and 0 <= minute_i < 60):
        return None
    return f"{hour_i:02d}:{minute_i:02d}"


def hash_pin(pin: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(8)
    digest = hashlib.sha256(f"{salt}:{pin}".encode()).hexdigest()
    return f"{salt}${digest}"


def check_pin(pin: str, stored: str | None) -> bool:
    if not stored or "$" not in stored or not pin:
        return False
    salt, _digest = stored.split("$", 1)
    return secrets.compare_digest(hash_pin(str(pin), salt), stored)


DEFAULT_SETTINGS: dict[str, Any] = {
    "currency_name": "Sterne",
    "currency_icon": "⭐",
    "approval_required": True,
    "shop_lock": False,
    "day_start": "00:00",
    "carry_over": False,
    "streak_bonus": 5,
    "streak_days": 7,
    "kid_undo": True,
    "show_leaderboard": True,
    "sounds": True,
    "confetti": True,
    "notify_services": [],
    "notify_persistent": True,
    "parent_title": "",
    "parent_names": [],
    "slot_windows": True,
    "morning_end": "12:00",
    "evening_start": "17:00",
    "notify_done": True,
    "notify_purchase": True,
    "sidebar": True,
    "parents": [],
    "pin_hash": None,
    "last_rollover": None,
}


def empty_data() -> dict[str, Any]:
    return {
        "settings": copy.deepcopy(DEFAULT_SETTINGS),
        "children": [],
        "tasks": [],
        "instances": [],
        "shop": [],
        "purchases": [],
        "history": [],
        "timers": [],
    }


class KidQuestModel:
    """All family data plus the rules that change it."""

    def __init__(self, data: dict[str, Any] | None, now_fn: Callable[[], datetime]):
        self.now_fn = now_fn
        self.data = empty_data()
        if data:
            for key, value in data.items():
                if key == "settings":
                    self.data["settings"].update(value or {})
                else:
                    self.data[key] = value or []
        self._migrate()

    def _migrate(self) -> None:
        """Bring data from older versions up to date."""
        tasks = {}
        for task in self.data["tasks"]:
            if "slots" not in task:
                task["slots"] = [task.get("slot") or "any"]
            task.setdefault("grading", False)
            task.setdefault("grade_bonus", {})
            if "rating" not in task:
                task["rating"] = "grade" if task.get("grading") else "none"
            task.setdefault("stars_bonus", dict(DEFAULT_STARS_BONUS))
            task.setdefault("custom_levels", [])
            tasks[task["id"]] = task
        for inst in self.data["instances"]:
            if "slot" in inst:
                continue
            task = tasks.get(inst["task_id"], {})
            slot = (task.get("slots") or ["any"])[0]
            inst["slot"] = slot
            if task.get("schedule") in ("daily", "weekdays") and slot != "any" and "#" not in inst["period"]:
                inst["period"] = f"{inst['period']}#{slot}"
        for task in self.data["tasks"]:
            task.setdefault("streak", bool(task.get("required", True)))
        for item in self.data["shop"]:
            item.setdefault("action", {"type": "none"})
            item.setdefault("animation", "none")
            if "delivery_mode" not in item:
                if (item.get("action") or {}).get("type", "none") != "none":
                    item["delivery_mode"] = "auto"
                else:
                    item["delivery_mode"] = "pickup" if item.get("delivery", True) else "instant"
            item.setdefault("delivery_note", "")
            item.setdefault("giver", "")
        for child in self.data["children"]:
            child.setdefault("avatar_anim", "none")
        if not self.settings.get("parent_names") and self.settings.get("parent_title"):
            self.settings["parent_names"] = [self.settings["parent_title"]]

    # ------------------------------------------------------------------ time
    @property
    def settings(self) -> dict[str, Any]:
        return self.data["settings"]

    def today(self) -> date:
        """The family's logical date (a new day starts at ``day_start``)."""
        now = self.now_fn()
        start = _time_or_none(self.settings.get("day_start")) or "00:00"
        hour, minute = (int(x) for x in start.split(":"))
        shifted = now - timedelta(hours=hour, minutes=minute)
        return shifted.date()

    def _ts(self) -> str:
        return self.now_fn().isoformat(timespec="seconds")

    # ------------------------------------------------------------- lookups
    def child(self, ident: str) -> dict[str, Any]:
        ident_s = str(ident or "").strip()
        for child in self.data["children"]:
            if child["id"] == ident_s:
                return child
        low = ident_s.casefold()
        for child in self.data["children"]:
            if child["name"].casefold() == low:
                return child
        raise KidQuestError("unknown_child")

    def task(self, task_id: str) -> dict[str, Any]:
        for task in self.data["tasks"]:
            if task["id"] == task_id:
                return task
        raise KidQuestError("unknown_task")

    def instance(self, inst_id: str) -> dict[str, Any]:
        for inst in self.data["instances"]:
            if inst["id"] == inst_id:
                return inst
        raise KidQuestError("unknown_instance")

    def shop_item(self, item_id: str) -> dict[str, Any]:
        for item in self.data["shop"]:
            if item["id"] == item_id:
                return item
        raise KidQuestError("unknown_item")

    def purchase(self, purchase_id: str) -> dict[str, Any]:
        for pur in self.data["purchases"]:
            if pur["id"] == purchase_id:
                return pur
        raise KidQuestError("unknown_purchase")

    def child_for_user(self, user_id: str | None) -> dict[str, Any] | None:
        if not user_id:
            return None
        for child in self.data["children"]:
            if child.get("user_id") == user_id:
                return child
        return None

    # ------------------------------------------------------------ history
    def log(self, kind: str, child_id: str | None, title: str, delta: int = 0, **extra: Any) -> None:
        entry = {"id": _id(), "ts": self._ts(), "kind": kind, "child_id": child_id,
                 "title": title, "delta": delta}
        entry.update(extra)
        self.data["history"].append(entry)
        if len(self.data["history"]) > HISTORY_LIMIT:
            del self.data["history"][: len(self.data["history"]) - HISTORY_LIMIT]

    def _award(self, child: dict[str, Any], delta: int) -> None:
        child["points"] = int(child.get("points", 0)) + int(delta)
        if delta > 0:
            child["earned_total"] = int(child.get("earned_total", 0)) + int(delta)

    # ------------------------------------------------------------ children
    def add_child(self, name: str, avatar: str | None = None, color: str | None = None,
                  user_id: str | None = None) -> dict[str, Any]:
        name = _clean_str(name, 40)
        if not name:
            raise KidQuestError("name_required")
        if any(c["name"].casefold() == name.casefold() for c in self.data["children"]):
            raise KidQuestError("name_exists")
        idx = len(self.data["children"])
        child = {
            "id": _id(),
            "name": name,
            "avatar": _clean_str(avatar, 16) or CHILD_AVATARS[idx % len(CHILD_AVATARS)],
            "color": _clean_str(color, 9) or CHILD_COLORS[idx % len(CHILD_COLORS)],
            "user_id": user_id or None,
            "points": 0,
            "earned_total": 0,
            "streak": 0,
            "best_streak": 0,
            "daily_goal": 0,
            "avatar_anim": "none",
        }
        self.data["children"].append(child)
        self.ensure_instances()
        return child

    def update_child(self, child_id: str, **changes: Any) -> dict[str, Any]:
        child = self.child(child_id)
        if "name" in changes:
            name = _clean_str(changes["name"], 40)
            if not name:
                raise KidQuestError("name_required")
            if any(c["name"].casefold() == name.casefold() and c["id"] != child["id"]
                   for c in self.data["children"]):
                raise KidQuestError("name_exists")
            child["name"] = name
        if "avatar" in changes:
            child["avatar"] = _clean_str(changes["avatar"], 16) or child["avatar"]
        if "avatar_anim" in changes:
            child["avatar_anim"] = changes["avatar_anim"] if changes["avatar_anim"] in ANIMATIONS else "none"
        if "color" in changes:
            child["color"] = _clean_str(changes["color"], 9) or child["color"]
        if "user_id" in changes:
            uid = changes["user_id"] or None
            if uid:
                for other in self.data["children"]:
                    if other["id"] != child["id"] and other.get("user_id") == uid:
                        other["user_id"] = None
            child["user_id"] = uid
        if "daily_goal" in changes:
            child["daily_goal"] = _int(changes["daily_goal"], 0, 0, 100)
        return child

    def remove_child(self, child_id: str) -> None:
        child = self.child(child_id)
        cid = child["id"]
        self.data["children"] = [c for c in self.data["children"] if c["id"] != cid]
        self.data["instances"] = [i for i in self.data["instances"] if i["child_id"] != cid]
        for task in self.data["tasks"]:
            task["child_ids"] = [x for x in task.get("child_ids", []) if x != cid]
        for item in self.data["shop"]:
            item["child_ids"] = [x for x in item.get("child_ids", []) if x != cid]

    def adjust_points(self, child_id: str, delta: int, reason: str = "") -> dict[str, Any]:
        child = self.child(child_id)
        delta = _int(delta, 0)
        if delta == 0:
            raise KidQuestError("zero_points")
        self._award(child, delta)
        self.log("adjust", child["id"], _clean_str(reason, 80), delta)
        return child

    def set_points(self, child_id: str, points: int) -> dict[str, Any]:
        child = self.child(child_id)
        new = _int(points, 0, 0)
        delta = new - int(child.get("points", 0))
        child["points"] = new
        self.log("reset", child["id"], "", delta)
        return child

    # --------------------------------------------------------------- tasks
    def _normalize_task(self, raw: dict[str, Any], base: dict[str, Any] | None = None) -> dict[str, Any]:
        task = dict(base or {})
        if "title" in raw or base is None:
            title = _clean_str(raw.get("title"), 60)
            if not title:
                raise KidQuestError("title_required")
            task["title"] = title
        if "description" in raw or base is None:
            task["description"] = _clean_str(raw.get("description"), 240)
        if "icon" in raw or base is None:
            task["icon"] = _clean_str(raw.get("icon"), 40) or "✅"
        if "points" in raw or base is None:
            task["points"] = _int(raw.get("points", 1), 1, 0, 10000)
        if "child_ids" in raw or base is None:
            valid = {c["id"] for c in self.data["children"]}
            task["child_ids"] = [c for c in (raw.get("child_ids") or []) if c in valid]
        if "schedule" in raw or base is None:
            sched = raw.get("schedule") if raw.get("schedule") in SCHEDULES else "daily"
            task["schedule"] = sched
        if "days" in raw or base is None:
            days = sorted({_int(d, -1, -1, 6) for d in (raw.get("days") or [])} - {-1})
            task["days"] = days or [0, 1, 2, 3, 4]
        if "day_of_month" in raw or base is None:
            task["day_of_month"] = _int(raw.get("day_of_month", 1), 1, 1, 31)
        if "slots" in raw or "slot" in raw or base is None:
            wanted = raw.get("slots")
            if not isinstance(wanted, list):
                wanted = [raw.get("slot") or "any"]
            slots = [s for s in SLOTS if s in wanted and s != "any"]
            task["slots"] = slots or ["any"]
            task["slot"] = task["slots"][0]
        if "rating" in raw or "grading" in raw or base is None:
            rating = raw.get("rating")
            if rating not in RATINGS:
                rating = "grade" if raw.get("grading") else "none"
            task["rating"] = rating
            task["grading"] = rating != "none"
        if "stars_bonus" in raw or base is None:
            sb = raw.get("stars_bonus")
            if not isinstance(sb, dict):
                sb = dict(DEFAULT_STARS_BONUS)
            task["stars_bonus"] = {k: _int(sb.get(k, sb.get(int(k), 0)), 0, 0, 10000) for k in STARS}
        if "custom_levels" in raw or base is None:
            levels = []
            for lvl in (raw.get("custom_levels") or [])[:6]:
                if not isinstance(lvl, dict):
                    continue
                label = _clean_str(lvl.get("label"), 40)
                if label:
                    levels.append({"label": label, "bonus": _int(lvl.get("bonus", 0), 0, 0, 10000)})
            task["custom_levels"] = levels
        if "grade_bonus" in raw or base is None:
            bonus = raw.get("grade_bonus")
            if not isinstance(bonus, dict):
                bonus = dict(DEFAULT_GRADE_BONUS)
            task["grade_bonus"] = {g: _int(bonus.get(g, bonus.get(int(g), 0)), 0, 0, 10000) for g in GRADES}
        if "due_time" in raw or base is None:
            task["due_time"] = _time_or_none(raw.get("due_time"))
        if "approval" in raw or base is None:
            appr = raw.get("approval")
            if isinstance(appr, bool):
                appr = "yes" if appr else "no"
            if appr not in APPROVAL:
                appr = "inherit"  # follows the global default until a parent decides per task
            task["approval"] = appr
        if "streak" in raw or base is None:
            task["streak"] = bool(raw.get("streak", raw.get("required", True)))
        if "required" in raw or base is None:
            task["required"] = bool(raw.get("required", True))
        if "penalty" in raw or base is None:
            task["penalty"] = _int(raw.get("penalty", 0), 0, 0, 10000)
        if "per_day" in raw or base is None:
            task["per_day"] = _int(raw.get("per_day", 1), 1, 1, 10)
        if "cooldown" in raw or base is None:
            task["cooldown"] = _int(raw.get("cooldown", 0), 0, 0, 1440)
        if "active" in raw or base is None:
            task["active"] = bool(raw.get("active", True))
        return task

    def add_task(self, raw: dict[str, Any]) -> dict[str, Any]:
        task = self._normalize_task(raw)
        task["id"] = _id()
        task["created"] = self._ts()
        task["once_done"] = []
        self.data["tasks"].append(task)
        self.ensure_instances()
        return task

    def update_task(self, task_id: str, raw: dict[str, Any]) -> dict[str, Any]:
        task = self.task(task_id)
        old_children = set(task.get("child_ids", []))
        new = self._normalize_task(raw, task)
        task.clear()
        task.update(new)
        # Refresh open instances with the new presentation details.
        removed = old_children - set(task["child_ids"]) if task["child_ids"] else set()
        keep = []
        for inst in self.data["instances"]:
            if inst["task_id"] == task["id"] and inst["status"] == "open":
                if inst["child_id"] in removed or not task["active"]:
                    continue
                if (task["schedule"] in ("daily", "weekdays")
                        and inst.get("slot", "any") not in task["slots"]):
                    continue
                inst["points"] = task["points"]
                inst["due_time"] = task["due_time"]
            keep.append(inst)
        self.data["instances"] = keep
        self.ensure_instances()
        return task

    def delete_task(self, task_id: str) -> None:
        task = self.task(task_id)
        self.data["tasks"] = [t for t in self.data["tasks"] if t["id"] != task["id"]]
        self.data["instances"] = [
            i for i in self.data["instances"]
            if not (i["task_id"] == task["id"] and i["status"] in ("open",))
        ]

    def reorder(self, collection: str, ids: list[str]) -> None:
        if collection not in ("tasks", "shop", "children"):
            raise KidQuestError("invalid")
        order = {i: n for n, i in enumerate(ids)}
        self.data[collection].sort(key=lambda x: order.get(x["id"], 10_000))

    # ----------------------------------------------------- schedule engine
    @staticmethod
    def _period(task: dict[str, Any], day: date) -> tuple[str, date | None, date | None] | None:
        """Return (period_key, start, valid_until) if the task is due on ``day``."""
        sched = task.get("schedule", "daily")
        if sched == "once":
            return ("once", day, None)
        if sched == "daily":
            return (day.isoformat(), day, day)
        if sched == "weekdays":
            if day.weekday() in task.get("days", []):
                return (day.isoformat(), day, day)
            return None
        if sched == "weekly":
            start = day - timedelta(days=day.weekday())
            return (f"W{start.isoformat()}", start, start + timedelta(days=6))
        if sched == "monthly":
            last = calendar.monthrange(day.year, day.month)[1]
            target = min(task.get("day_of_month", 1), last)
            if day.day < target:
                return None
            return (f"M{day.year}-{day.month:02d}", day.replace(day=target), day.replace(day=last))
        return None

    def _targets(self, task: dict[str, Any]) -> list[str]:
        ids = task.get("child_ids") or []
        if not ids:
            return [c["id"] for c in self.data["children"]]
        return ids

    def _new_instance(self, task: dict[str, Any], child_id: str, period: str,
                      start: date | None, until: date | None, slot: str = "any") -> dict[str, Any]:
        inst = {
            "slot": slot,
            "id": _id(),
            "task_id": task["id"],
            "child_id": child_id,
            "period": period,
            "date": (start or self.today()).isoformat(),
            "valid_until": until.isoformat() if until else None,
            "due_time": task.get("due_time"),
            "points": task.get("points", 0),
            "status": "open",
            "completed_at": None,
            "approved_at": None,
            "overdue": False,
        }
        self.data["instances"].append(inst)
        return inst

    def ensure_instances(self) -> int:
        """Create the open instances that are due today. Returns how many were added."""
        today = self.today()
        existing: dict[tuple[str, str, str], int] = {}
        for inst in self.data["instances"]:
            key = (inst["task_id"], inst["child_id"], inst["period"])
            existing[key] = existing.get(key, 0) + 1
        added = 0
        for task in self.data["tasks"]:
            if not task.get("active", True):
                continue
            period = self._period(task, today)
            if period is None:
                continue
            base_key, start, until = period
            slots = task.get("slots") or ["any"]
            if task.get("schedule") not in ("daily", "weekdays"):
                slots = ["any"]
            for slot in slots:
                key_p = base_key if slot == "any" else f"{base_key}#{slot}"
                for cid in self._targets(task):
                    if task.get("schedule") == "once" and cid in task.get("once_done", []):
                        continue
                    if existing.get((task["id"], cid, key_p), 0) > 0:
                        continue
                    self._new_instance(task, cid, key_p, start if key_p != "once" else today, until, slot)
                    existing[(task["id"], cid, key_p)] = 1
                    added += 1
        return added

    def needs_approval(self, task: dict[str, Any] | None) -> bool:
        if (task or {}).get("rating", "grade" if (task or {}).get("grading") else "none") != "none":
            return True  # a parent has to rate it
        mode = (task or {}).get("approval", "inherit")
        if mode == "yes":
            return True
        if mode == "no":
            return False
        return bool(self.settings.get("approval_required", True))

    # ------------------------------------------------------- task actions
    def complete(self, inst_id: str) -> dict[str, Any]:
        inst = self.instance(inst_id)
        if inst["status"] != "open":
            raise KidQuestError("already_done")
        if inst.get("available_at") and self.now_fn() < datetime.fromisoformat(inst["available_at"]):
            raise KidQuestError("cooldown")
        task = next((t for t in self.data["tasks"] if t["id"] == inst["task_id"]), None)
        child = self.child(inst["child_id"])
        inst["completed_at"] = self._ts()
        title = task["title"] if task else "?"
        if self.needs_approval(task):
            inst["status"] = "pending"
            self.log("submitted", child["id"], title, 0)
        else:
            self._finish(inst, task, child, approved_by_parent=False)
        # Allow several completions per period.
        if task and task.get("per_day", 1) > 1:
            same = [i for i in self.data["instances"]
                    if i["task_id"] == task["id"] and i["child_id"] == child["id"]
                    and i["period"] == inst["period"]]
            if len(same) < task["per_day"]:
                until = date.fromisoformat(inst["valid_until"]) if inst.get("valid_until") else None
                nxt = self._new_instance(task, child["id"], inst["period"],
                                         date.fromisoformat(inst["date"]), until, inst.get("slot", "any"))
                if task.get("cooldown"):
                    nxt["available_at"] = (self.now_fn() + timedelta(minutes=int(task["cooldown"]))).isoformat(
                        timespec="seconds")
        return inst

    def _finish(self, inst: dict[str, Any], task: dict[str, Any] | None,
                child: dict[str, Any], approved_by_parent: bool) -> None:
        inst["status"] = "done"
        inst["approved_at"] = self._ts()
        points = int(inst.get("points", 0))
        self._award(child, points)
        title = task["title"] if task else "?"
        self.log("approved" if approved_by_parent else "done", child["id"], title, points)
        if task and task.get("schedule") == "once":
            done = set(task.get("once_done", []))
            done.add(child["id"])
            task["once_done"] = sorted(done)
            if set(self._targets(task)) <= done:
                task["active"] = False

    def approve(self, inst_id: str, grade: str | int | None = None) -> dict[str, Any]:
        inst = self.instance(inst_id)
        if inst["status"] != "pending":
            raise KidQuestError("not_pending")
        task = next((t for t in self.data["tasks"] if t["id"] == inst["task_id"]), None)
        child = self.child(inst["child_id"])
        self._finish(inst, task, child, approved_by_parent=True)
        level = self.rating_level(task, grade)
        if level:
            key, label, bonus = level
            inst["grade"] = key
            inst["level_label"] = label
            inst["bonus"] = bonus
            if bonus:
                self._award(child, bonus)
            self.log("grade", child["id"], task["title"], bonus, grade=key, label=label,
                     rating=task.get("rating", "grade"))
        return inst

    @staticmethod
    def rating_level(task: dict[str, Any] | None, key: Any) -> tuple[str, str, int] | None:
        """Translate a chosen rating level into (key, label, bonus)."""
        if not task or key in (None, ""):
            return None
        key = str(key)
        rating = task.get("rating", "grade" if task.get("grading") else "none")
        if rating == "grade" and key in GRADES:
            return key, key, int((task.get("grade_bonus") or {}).get(key, 0))
        if rating == "stars" and key in STARS:
            return key, "★" * int(key), int((task.get("stars_bonus") or {}).get(key, 0))
        if rating == "custom" and key.startswith("c") and key[1:].isdigit():
            levels = task.get("custom_levels") or []
            idx = int(key[1:])
            if idx < len(levels):
                return key, levels[idx]["label"], int(levels[idx].get("bonus", 0))
        return None

    def approve_all(self, child_id: str | None = None) -> int:
        count = 0
        for inst in list(self.data["instances"]):
            if inst["status"] == "pending" and (not child_id or inst["child_id"] == child_id):
                self.approve(inst["id"])
                count += 1
        return count

    def reject(self, inst_id: str) -> dict[str, Any]:
        inst = self.instance(inst_id)
        if inst["status"] != "pending":
            raise KidQuestError("not_pending")
        inst["status"] = "open"
        inst["completed_at"] = None
        task = next((t for t in self.data["tasks"] if t["id"] == inst["task_id"]), None)
        self.log("rejected", inst["child_id"], task["title"] if task else "?", 0)
        return inst

    def undo(self, inst_id: str, by_parent: bool) -> dict[str, Any]:
        inst = self.instance(inst_id)
        task = next((t for t in self.data["tasks"] if t["id"] == inst["task_id"]), None)
        if inst["status"] == "pending":
            if not by_parent and not self.settings.get("kid_undo", True):
                raise KidQuestError("forbidden")
        elif inst["status"] == "done":
            if not by_parent:
                raise KidQuestError("forbidden")
            child = self.child(inst["child_id"])
            child["points"] = int(child.get("points", 0)) - int(inst.get("points", 0))
            child["earned_total"] = max(0, int(child.get("earned_total", 0)) - int(inst.get("points", 0)))
            self.log("undone", child["id"], task["title"] if task else "?", -int(inst.get("points", 0)))
            if task and task.get("schedule") == "once":
                task["once_done"] = [c for c in task.get("once_done", []) if c != child["id"]]
                task["active"] = True
        else:
            raise KidQuestError("not_done")
        # Drop a spare open copy created by a multi-completion task.
        spare = next((i for i in self.data["instances"]
                      if i is not inst and i["task_id"] == inst["task_id"]
                      and i["child_id"] == inst["child_id"] and i["period"] == inst["period"]
                      and i["status"] == "open"), None)
        if spare:
            self.data["instances"].remove(spare)
        inst["status"] = "open"
        inst["completed_at"] = None
        inst["approved_at"] = None
        return inst

    # ------------------------------------------------------------ rollover
    def rollover(self) -> bool:
        """Run day-change housekeeping. Returns True when something changed."""
        today = self.today()
        last_s = self.settings.get("last_rollover")
        if last_s == today.isoformat():
            return self.ensure_instances() > 0
        last = date.fromisoformat(last_s) if last_s else None

        if last is not None and last < today:
            self._evaluate_streaks(last)
            carry = bool(self.settings.get("carry_over"))
            keep = []
            for inst in self.data["instances"]:
                until = inst.get("valid_until")
                if inst["status"] == "open" and until and date.fromisoformat(until) < today:
                    task = next((t for t in self.data["tasks"] if t["id"] == inst["task_id"]), None)
                    title = task["title"] if task else "?"
                    penalty = int((task or {}).get("penalty", 0))
                    if not inst.get("overdue"):
                        child = next((c for c in self.data["children"] if c["id"] == inst["child_id"]), None)
                        if child and penalty:
                            child["points"] = int(child.get("points", 0)) - penalty
                        if child:
                            self.log("missed", child["id"], title, -penalty if penalty else 0)
                    if carry:
                        inst["overdue"] = True
                        keep.append(inst)
                    continue
                keep.append(inst)
            self.data["instances"] = keep

        # Forget old finished instances.
        cutoff = (today - timedelta(days=INSTANCE_KEEP_DAYS)).isoformat()
        self.data["instances"] = [
            i for i in self.data["instances"]
            if i["status"] != "done" or (i.get("date") or "") >= cutoff
        ]
        if len(self.data["purchases"]) > PURCHASE_LIMIT:
            self.data["purchases"] = self.data["purchases"][-PURCHASE_LIMIT:]
        self.settings["last_rollover"] = today.isoformat()
        self.ensure_instances()
        return True

    def _evaluate_streaks(self, day: date) -> None:
        day_s = day.isoformat()
        for child in self.data["children"]:
            tasks = {t["id"]: t for t in self.data["tasks"]}
            due = [i for i in self.data["instances"]
                   if i["child_id"] == child["id"] and i.get("valid_until") == day_s
                   and i.get("date") == day_s
                   and tasks.get(i["task_id"], {}).get("streak", True)]
            if not due:
                continue  # free day keeps the streak
            if all(i["status"] in ("done", "pending") for i in due):
                child["streak"] = int(child.get("streak", 0)) + 1
                child["best_streak"] = max(int(child.get("best_streak", 0)), child["streak"])
                every = int(self.settings.get("streak_days") or 0)
                bonus = int(self.settings.get("streak_bonus") or 0)
                if every > 0 and bonus > 0 and child["streak"] % every == 0:
                    self._award(child, bonus)
                    self.log("streak", child["id"], str(child["streak"]), bonus)
            else:
                child["streak"] = 0

    # ---------------------------------------------------------------- shop
    def _normalize_item(self, raw: dict[str, Any], base: dict[str, Any] | None = None) -> dict[str, Any]:
        item = dict(base or {})
        if "name" in raw or base is None:
            name = _clean_str(raw.get("name"), 60)
            if not name:
                raise KidQuestError("name_required")
            item["name"] = name
        if "description" in raw or base is None:
            item["description"] = _clean_str(raw.get("description"), 200)
        if "price" in raw or base is None:
            item["price"] = _int(raw.get("price", 10), 10, 0, 1_000_000)
        if "icon" in raw or base is None:
            item["icon"] = _clean_str(raw.get("icon"), 40) or "🎁"
        if "image" in raw or base is None:
            img = _clean_str(raw.get("image"), 300)
            item["image"] = img or None
        if "image_fit" in raw or base is None:
            item["image_fit"] = raw.get("image_fit") if raw.get("image_fit") in ("contain", "cover") else "contain"
        if "stock" in raw or base is None:
            stock = raw.get("stock")
            item["stock"] = None if stock in (None, "", -1) else _int(stock, 0, 0, 9999)
        if "child_ids" in raw or base is None:
            valid = {c["id"] for c in self.data["children"]}
            item["child_ids"] = [c for c in (raw.get("child_ids") or []) if c in valid]
        if "delivery_mode" in raw or "delivery" in raw or base is None:
            mode = raw.get("delivery_mode")
            raw_act = raw.get("action") if isinstance(raw.get("action"), dict) else {}
            if mode not in DELIVERY_MODES:
                if raw_act.get("type", "none") in REWARD_ACTIONS and raw_act.get("type", "none") != "none":
                    mode = "auto"
                else:
                    mode = "pickup" if raw.get("delivery", True) else "instant"
            item["delivery_mode"] = mode
        if "delivery_note" in raw or base is None:
            item["delivery_note"] = _clean_str(raw.get("delivery_note"), 120)
        if "giver" in raw or base is None:
            item["giver"] = _clean_str(raw.get("giver"), 30)
        if "active" in raw or base is None:
            item["active"] = bool(raw.get("active", True))
        if "color" in raw or base is None:
            item["color"] = _clean_str(raw.get("color"), 9) or None
        if "animation" in raw or base is None:
            item["animation"] = raw.get("animation") if raw.get("animation") in ANIMATIONS else "none"
        if "action" in raw or base is None:
            act = raw.get("action") if isinstance(raw.get("action"), dict) else {}
            typ = act.get("type") if act.get("type") in REWARD_ACTIONS else "none"
            entity = _clean_str(act.get("entity_id"), 120)
            if typ != "none" and "." not in entity:
                typ = "none"
            item["action"] = {
                "type": typ,
                "entity_id": entity if typ != "none" else "",
                "minutes": _int(act.get("minutes", 30), 30, 1, 1440),
                "value": _int(act.get("value", 30), 30, -100000, 100000),
            }
        if item.get("delivery_mode") == "auto" and (item.get("action") or {}).get("type", "none") == "none":
            item["delivery_mode"] = "instant"
        if (item.get("action") or {}).get("type", "none") != "none" and item.get("delivery_mode") != "auto":
            item["action"]["type"] = "none"  # only automatic rewards run an action
        item["delivery"] = item.get("delivery_mode") in HANDOVER_MODES
        return item

    def add_item(self, raw: dict[str, Any]) -> dict[str, Any]:
        item = self._normalize_item(raw)
        item["id"] = _id()
        self.data["shop"].append(item)
        return item

    def update_item(self, item_id: str, raw: dict[str, Any]) -> dict[str, Any]:
        item = self.shop_item(item_id)
        new = self._normalize_item(raw, item)
        item.clear()
        item.update(new)
        return item

    def delete_item(self, item_id: str) -> dict[str, Any]:
        item = self.shop_item(item_id)
        self.data["shop"] = [i for i in self.data["shop"] if i["id"] != item["id"]]
        return item

    def open_required(self, child_id: str) -> int:
        today = self.today().isoformat()
        count = 0
        for inst in self.data["instances"]:
            if inst["child_id"] != child_id or inst["status"] == "done":
                continue
            task = next((t for t in self.data["tasks"] if t["id"] == inst["task_id"]), None)
            if not task or not task.get("required", True):
                continue
            if inst["status"] == "open" and (inst.get("date") or today) <= today:
                count += 1
        return count

    def buy(self, item_id: str, child_id: str) -> dict[str, Any]:
        item = self.shop_item(item_id)
        child = self.child(child_id)
        if not item.get("active", True):
            raise KidQuestError("item_inactive")
        if item.get("child_ids") and child["id"] not in item["child_ids"]:
            raise KidQuestError("item_not_for_child")
        if item.get("stock") is not None and item["stock"] <= 0:
            raise KidQuestError("sold_out")
        if self.settings.get("shop_lock") and self.open_required(child["id"]) > 0:
            raise KidQuestError("shop_locked")
        if int(child.get("points", 0)) < int(item["price"]):
            raise KidQuestError("not_enough_points")
        child["points"] = int(child["points"]) - int(item["price"])
        if item.get("stock") is not None:
            item["stock"] -= 1
        purchase = {
            "id": _id(),
            "item_id": item["id"],
            "child_id": child["id"],
            "name": item["name"],
            "icon": item.get("icon"),
            "image": item.get("image"),
            "price": item["price"],
            "ts": self._ts(),
            "delivery": bool(item.get("delivery")),
            "delivery_mode": item.get("delivery_mode", "pickup"),
            "delivery_note": item.get("delivery_note", ""),
            "giver": item.get("giver", ""),
            "delivered_at": None if item.get("delivery") else self._ts(),
            "refunded": False,
            "action": dict(item.get("action") or {"type": "none"}),
        }
        self.data["purchases"].append(purchase)
        self.log("purchase", child["id"], item["name"], -int(item["price"]))
        return purchase

    def deliver(self, purchase_id: str) -> dict[str, Any]:
        pur = self.purchase(purchase_id)
        if not pur.get("delivered_at"):
            pur["delivered_at"] = self._ts()
            self.log("delivered", pur["child_id"], pur["name"], 0)
        return pur

    def refund(self, purchase_id: str) -> dict[str, Any]:
        pur = self.purchase(purchase_id)
        if pur.get("refunded"):
            raise KidQuestError("already_refunded")
        pur["refunded"] = True
        self.data["timers"] = [t for t in self.data["timers"] if t.get("purchase_id") != pur["id"]]
        pur["delivered_at"] = pur.get("delivered_at") or self._ts()
        child = next((c for c in self.data["children"] if c["id"] == pur["child_id"]), None)
        if child:
            child["points"] = int(child.get("points", 0)) + int(pur["price"])
        for item in self.data["shop"]:
            if item["id"] == pur["item_id"] and item.get("stock") is not None:
                item["stock"] += 1
        self.log("refund", pur["child_id"], pur["name"], int(pur["price"]))
        return pur

    # -------------------------------------------------------------- timers
    def add_timer(self, purchase: dict[str, Any], entity_id: str, minutes: int, now: datetime) -> dict[str, Any]:
        """Start or extend a reward timer. Buying twice adds the minutes up."""
        for timer in self.data["timers"]:
            if timer["entity_id"] == entity_id and timer["child_id"] == purchase["child_id"]:
                ends = max(datetime.fromisoformat(timer["ends"]), now) + timedelta(minutes=minutes)
                timer["ends"] = ends.isoformat(timespec="seconds")
                timer["purchase_id"] = purchase["id"]
                return timer
        timer = {
            "id": _id(),
            "purchase_id": purchase["id"],
            "child_id": purchase["child_id"],
            "entity_id": entity_id,
            "name": purchase["name"],
            "icon": purchase.get("icon"),
            "ends": (now + timedelta(minutes=minutes)).isoformat(timespec="seconds"),
        }
        self.data["timers"].append(timer)
        return timer

    def remove_timer(self, timer_id: str) -> dict[str, Any] | None:
        for timer in self.data["timers"]:
            if timer["id"] == timer_id:
                self.data["timers"].remove(timer)
                return timer
        return None

    def clear_history(self) -> None:
        self.data["history"] = []
        self.data["purchases"] = [p for p in self.data["purchases"]
                                  if p.get("delivery") and not p.get("delivered_at")]

    # ------------------------------------------------------------ settings
    EDITABLE = {
        "currency_name": lambda v: _clean_str(v, 20) or "Sterne",
        "currency_icon": lambda v: _clean_str(v, 8) or "⭐",
        "approval_required": bool,
        "shop_lock": bool,
        "day_start": lambda v: _time_or_none(v) or "00:00",
        "carry_over": bool,
        "streak_bonus": lambda v: _int(v, 0, 0, 10000),
        "streak_days": lambda v: _int(v, 7, 0, 365),
        "kid_undo": bool,
        "show_leaderboard": bool,
        "sounds": bool,
        "confetti": bool,
        "notify_done": bool,
        "notify_purchase": bool,
        "notify_services": lambda v: [str(x) for x in (v or []) if str(x).startswith("notify.")][:10],
        "notify_persistent": bool,
        "parent_title": lambda v: _clean_str(v, 40),
        "parent_names": lambda v: [n for n in (_clean_str(x, 30) for x in (v or [])) if n][:4],
        "slot_windows": bool,
        "morning_end": lambda v: _time_or_none(v) or "12:00",
        "evening_start": lambda v: _time_or_none(v) or "17:00",
        "sidebar": bool,
        "parents": lambda v: [str(x) for x in (v or [])][:20],
    }

    def update_settings(self, changes: dict[str, Any]) -> dict[str, Any]:
        for key, value in (changes or {}).items():
            conv = self.EDITABLE.get(key)
            if conv is None:
                continue
            self.settings[key] = conv(value)
        if "carry_over" in (changes or {}) and not self.settings.get("carry_over"):
            self.drop_expired()
        return self.settings

    def drop_expired(self) -> int:
        """Remove open quests whose day is over (used when carry-over gets switched off)."""
        today = self.today().isoformat()
        before = len(self.data["instances"])
        self.data["instances"] = [
            i for i in self.data["instances"]
            if not (i["status"] == "open" and i.get("valid_until") and i["valid_until"] < today)
        ]
        return before - len(self.data["instances"])

    def set_pin(self, pin: str | None) -> None:
        pin = str(pin or "").strip()
        if not pin:
            self.settings["pin_hash"] = None
            return
        if not pin.isdigit() or not 4 <= len(pin) <= 8:
            raise KidQuestError("pin_format")
        self.settings["pin_hash"] = hash_pin(pin)

    # ------------------------------------------------------------ snapshot
    def snapshot(self) -> dict[str, Any]:
        settings = {k: v for k, v in self.settings.items() if k not in ("pin_hash",)}
        settings["has_pin"] = bool(self.settings.get("pin_hash"))
        today = self.today()
        recent = (today - timedelta(days=14)).isoformat()
        instances = [i for i in self.data["instances"]
                     if i["status"] != "done" or (i.get("approved_at") or "")[:10] >= recent
                     or (i.get("date") or "") >= recent]
        children = []
        for child in self.data["children"]:
            info = dict(child)
            info["open_required"] = self.open_required(child["id"])
            children.append(info)
        return {
            "today": today.isoformat(),
            "settings": settings,
            "children": children,
            "tasks": self.data["tasks"],
            "instances": instances,
            "shop": self.data["shop"],
            "purchases": self.data["purchases"][-120:],
            "history": self.data["history"][-200:],
            "timers": self.data["timers"],
        }

    def child_stats(self, child_id: str) -> dict[str, Any]:
        today = self.today().isoformat()
        todays = [i for i in self.data["instances"] if i["child_id"] == child_id
                  and (i.get("date") or "") <= today
                  and (i.get("valid_until") is None or i["valid_until"] >= today
                       or i["status"] != "done")]
        return {
            "open": sum(1 for i in todays if i["status"] == "open"),
            "pending": sum(1 for i in todays if i["status"] == "pending"),
            "done_today": sum(1 for i in self.data["instances"] if i["child_id"] == child_id
                              and i["status"] == "done" and (i.get("approved_at") or "")[:10] == today),
        }


STARTER = {
    "de": {
        "tasks": [
            {"title": "Zähne putzen", "icon": "🪥", "points": 1, "slots": ["morning", "evening"], "schedule": "daily"},
            {"title": "Bett machen", "icon": "🛏️", "points": 1, "slot": "morning", "schedule": "daily"},
            {"title": "Hausaufgaben", "icon": "📚", "points": 3, "slot": "noon", "schedule": "weekdays", "grading": False,
             "days": [0, 1, 2, 3, 4]},
            {"title": "Tisch decken", "icon": "🍽️", "points": 2, "slot": "evening", "schedule": "daily",
             "required": False},
            {"title": "Zimmer aufräumen", "icon": "🧸", "points": 5, "slot": "any", "schedule": "weekly"},
            {"title": "Arbeitsblatt / Test", "icon": "📝", "points": 2, "schedule": "once", "rating": "grade",
             "required": False, "active": False},
            {"title": "Zimmer besonders ordentlich", "icon": "✨", "points": 2, "schedule": "weekly", "rating": "custom",
             "custom_levels": [{"label": "Blitzblank 🌟", "bonus": 5}, {"label": "Ordentlich 👍", "bonus": 2},
                               {"label": "Ganz okay", "bonus": 0}], "required": False, "active": False},
        ],
        "shop": [
            {"name": "30 Minuten Tablet", "icon": "📱", "price": 10, "delivery_mode": "instant"},
            {"name": "Überraschung", "icon": "🎁", "price": 25, "animation": "wiggle"},
            {"name": "Eis essen", "icon": "🍦", "price": 15},
            {"name": "Film aussuchen", "icon": "🍿", "price": 25},
            {"name": "Ausflug nach Wahl", "icon": "🎢", "price": 80, "delivery_mode": "appointment"},
        ],
    },
    "en": {
        "tasks": [
            {"title": "Brush teeth", "icon": "🪥", "points": 1, "slots": ["morning", "evening"], "schedule": "daily"},
            {"title": "Make the bed", "icon": "🛏️", "points": 1, "slot": "morning", "schedule": "daily"},
            {"title": "Homework", "icon": "📚", "points": 3, "slot": "noon", "schedule": "weekdays",
             "days": [0, 1, 2, 3, 4]},
            {"title": "Set the table", "icon": "🍽️", "points": 2, "slot": "evening", "schedule": "daily",
             "required": False},
            {"title": "Tidy your room", "icon": "🧸", "points": 5, "slot": "any", "schedule": "weekly"},
            {"title": "Worksheet / test", "icon": "📝", "points": 2, "schedule": "once", "rating": "grade",
             "required": False, "active": False},
            {"title": "Extra tidy room", "icon": "✨", "points": 2, "schedule": "weekly", "rating": "custom",
             "custom_levels": [{"label": "Spotless 🌟", "bonus": 5}, {"label": "Tidy 👍", "bonus": 2},
                               {"label": "Okay", "bonus": 0}], "required": False, "active": False},
        ],
        "shop": [
            {"name": "30 minutes tablet", "icon": "📱", "price": 10, "delivery_mode": "instant"},
            {"name": "Surprise", "icon": "🎁", "price": 25, "animation": "wiggle"},
            {"name": "Ice cream", "icon": "🍦", "price": 15},
            {"name": "Pick the movie", "icon": "🍿", "price": 25},
            {"name": "Day trip of your choice", "icon": "🎢", "price": 80, "delivery_mode": "appointment"},
        ],
    },
}
