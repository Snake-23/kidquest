"""Sensors: one points sensor per child plus a pending-approvals counter."""
from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, NAME, SIGNAL_UPDATED, VERSION
from .runtime import KidQuestRuntime


def _device(entry: ConfigEntry) -> DeviceInfo:
    return DeviceInfo(
        identifiers={(DOMAIN, entry.entry_id)},
        name=NAME,
        manufacturer="KidQuest",
        model="Family quests",
        sw_version=VERSION,
        entry_type=DeviceEntryType.SERVICE,
    )


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    runtime: KidQuestRuntime = entry.runtime_data
    known: dict[str, ChildPointsSensor] = {}

    @callback
    def _sync() -> None:
        current = {c["id"]: c for c in runtime.model.data["children"]}
        new = [ChildPointsSensor(runtime, entry, cid) for cid in current if cid not in known]
        for ent in new:
            known[ent.child_id] = ent
        if new:
            async_add_entities(new)
        registry = er.async_get(hass)
        for cid in [c for c in known if c not in current]:
            ent = known.pop(cid)
            if ent.entity_id:
                registry.async_remove(ent.entity_id)

    async_add_entities([PendingSensor(runtime, entry)])
    _sync()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_UPDATED, _sync))


class _Base(SensorEntity):
    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, runtime: KidQuestRuntime, entry: ConfigEntry) -> None:
        self.runtime = runtime
        self._attr_device_info = _device(entry)

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_UPDATED, self._refresh))

    @callback
    def _refresh(self) -> None:
        if self.hass is not None and self.entity_id:
            self.async_write_ha_state()


class ChildPointsSensor(_Base):
    _attr_translation_key = "points"
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_icon = "mdi:star-circle"

    def __init__(self, runtime: KidQuestRuntime, entry: ConfigEntry, child_id: str) -> None:
        super().__init__(runtime, entry)
        self.child_id = child_id
        self._attr_unique_id = f"{entry.entry_id}_{child_id}_points"
        self._attr_translation_placeholders = {"child": self._child().get("name", "?")}

    def _child(self) -> dict[str, Any]:
        return next((c for c in self.runtime.model.data["children"] if c["id"] == self.child_id), {})

    @property
    def available(self) -> bool:
        return bool(self._child())

    @property
    def native_value(self) -> int | None:
        child = self._child()
        return int(child.get("points", 0)) if child else None

    @property
    def native_unit_of_measurement(self) -> str | None:
        return self.runtime.model.settings.get("currency_name")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        child = self._child()
        if not child:
            return {}
        stats = self.runtime.model.child_stats(self.child_id)
        return {
            "child_id": self.child_id,
            "child": child.get("name"),
            "avatar": child.get("avatar"),
            "color": child.get("color"),
            "streak": child.get("streak", 0),
            "best_streak": child.get("best_streak", 0),
            "earned_total": child.get("earned_total", 0),
            "open_tasks": stats["open"],
            "pending_tasks": stats["pending"],
            "done_today": stats["done_today"],
            "open_required": self.runtime.model.open_required(self.child_id),
        }


class PendingSensor(_Base):
    _attr_translation_key = "pending"
    _attr_icon = "mdi:clipboard-check-outline"

    def __init__(self, runtime: KidQuestRuntime, entry: ConfigEntry) -> None:
        super().__init__(runtime, entry)
        self._attr_unique_id = f"{entry.entry_id}_pending"

    @property
    def native_value(self) -> int:
        model = self.runtime.model
        tasks = sum(1 for i in model.data["instances"] if i["status"] == "pending")
        deliveries = sum(1 for p in model.data["purchases"]
                         if p.get("delivery") and not p.get("delivered_at"))
        return tasks + deliveries

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        model = self.runtime.model
        return {
            "approvals": sum(1 for i in model.data["instances"] if i["status"] == "pending"),
            "deliveries": sum(1 for p in model.data["purchases"]
                              if p.get("delivery") and not p.get("delivered_at")),
        }
