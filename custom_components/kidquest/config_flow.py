"""Setup wizard and options for KidQuest."""
from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    BooleanSelector,
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
    TimeSelector,
)
from homeassistant.helpers.storage import Store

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
    NAME,
    STORAGE_VERSION,
)

CURRENCIES = {
    "de": [("⭐", "Sterne"), ("🪙", "Münzen"), ("💎", "Diamanten"), ("🏅", "Punkte"), ("🍀", "Kleeblätter"),
           ("❤️", "Herzen"), ("🍪", "Kekse"), ("⚽", "Bälle"), ("🏆", "Pokale"), ("⚡", "Blitze")],
    "en": [("⭐", "Stars"), ("🪙", "Coins"), ("💎", "Gems"), ("🏅", "Points"), ("🍀", "Clovers"),
           ("❤️", "Hearts"), ("🍪", "Cookies"), ("⚽", "Balls"), ("🏆", "Trophies"), ("⚡", "Bolts")],
}

DASHBOARD_YAML = "type: custom:kidquest-card"


def _lang(hass) -> str:
    return "de" if str(hass.config.language or "").startswith("de") else "en"


def _split_names(text: str) -> list[str]:
    return [n.strip() for n in str(text or "").replace(";", ",").split(",") if n.strip()][:4]


def _pin_ok(pin: str) -> bool:
    return not pin or (pin.isdigit() and 4 <= len(pin) <= 8)


async def _user_options(hass) -> list[SelectOptionDict]:
    users = [
        u for u in await hass.auth.async_get_users()
        if u.is_active and not u.system_generated and not u.is_admin
    ]
    users.sort(key=lambda u: (u.name or u.id).casefold())
    return [SelectOptionDict(value=u.id, label=u.name or u.id) for u in users]


def _notify_options(hass) -> list[SelectOptionDict]:
    """Phones first, then every other notify service (Telegram, Alexa, e-mail …)."""
    names = [n for n in hass.services.async_services().get("notify", {})
             if n not in ("notify", "send_message", "persistent_notification")]
    names.sort(key=lambda n: (not n.startswith("mobile_app_"), n))
    out = []
    for name in names:
        label = name.removeprefix("mobile_app_").replace("_", " ")
        icon = "📱" if name.startswith("mobile_app_") else "✉️"
        out.append(SelectOptionDict(value=f"notify.{name}", label=f"{icon}  {label}"))
    return out


class KidQuestConfigFlow(ConfigFlow, domain=DOMAIN):
    """Four short steps: currency, children, parents, rules."""

    VERSION = 1

    def __init__(self) -> None:
        self._data: dict[str, Any] = {}

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return KidQuestOptionsFlow()

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        await self.async_set_unique_id(DOMAIN, raise_on_progress=False)
        self._abort_if_unique_id_configured()
        lang = _lang(self.hass)
        backup = await Store(self.hass, STORAGE_VERSION, f"{DOMAIN}.backup").async_load()

        if user_input is not None:
            if user_input.get("restore"):
                return self.async_create_entry(title=NAME, data={"restore": True})
            choice = user_input.get("currency", "0")
            if choice == "custom":
                self._data[CONF_CURRENCY_ICON] = user_input.get("custom_icon") or "⭐"
                self._data[CONF_CURRENCY_NAME] = user_input.get("custom_name") or CURRENCIES[lang][0][1]
            else:
                icon, name = CURRENCIES[lang][int(choice)]
                self._data[CONF_CURRENCY_ICON] = icon
                self._data[CONF_CURRENCY_NAME] = name
            return await self.async_step_children()

        options = [SelectOptionDict(value=str(i), label=f"{icon}  {name}")
                   for i, (icon, name) in enumerate(CURRENCIES[lang])]
        options.append(SelectOptionDict(value="custom", label="✏️  " + ("Eigene" if lang == "de" else "Custom")))
        schema: dict[Any, Any] = {}
        if backup:
            schema[vol.Optional("restore", default=False)] = BooleanSelector()
        schema[vol.Required("currency", default="0")] = SelectSelector(
            SelectSelectorConfig(options=options, mode=SelectSelectorMode.LIST)
        )
        schema[vol.Optional("custom_name")] = TextSelector()
        schema[vol.Optional("custom_icon")] = TextSelector()
        return self.async_show_form(step_id="user", data_schema=vol.Schema(schema))

    async def async_step_children(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            raw = user_input.get(CONF_CHILDREN) or ""
            if isinstance(raw, str):
                raw = raw.replace(";", ",").replace("\n", ",").split(",")
            names = [str(n).strip() for n in raw if str(n).strip()]
            if len({n.casefold() for n in names}) != len(names):
                errors[CONF_CHILDREN] = "duplicate_child"
            else:
                self._data[CONF_CHILDREN] = names
                return await self.async_step_parents()
        schema = vol.Schema({
            vol.Optional(CONF_CHILDREN, default=""): TextSelector(),
        })
        return self.async_show_form(step_id="children", data_schema=schema, errors=errors)

    async def async_step_parents(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            pin = str(user_input.get(CONF_PIN) or "").strip()
            if not _pin_ok(pin):
                errors[CONF_PIN] = "pin_format"
            else:
                self._data[CONF_PARENTS] = user_input.get(CONF_PARENTS, [])
                self._data[CONF_PIN] = pin
                self._data["parent_names"] = _split_names(user_input.get("parent_names", ""))
                return await self.async_step_notify()
        users = await _user_options(self.hass)
        schema: dict[Any, Any] = {}
        if users:
            schema[vol.Optional(CONF_PARENTS, default=[])] = SelectSelector(
                SelectSelectorConfig(options=users, multiple=True, mode=SelectSelectorMode.LIST)
            )
        schema[vol.Optional("parent_names", default="Mama, Papa" if _lang(self.hass) == "de" else "Mum, Dad")] = TextSelector()
        schema[vol.Optional(CONF_PIN)] = TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD))
        return self.async_show_form(step_id="parents", data_schema=vol.Schema(schema), errors=errors)

    async def async_step_notify(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """How parents want to hear about finished quests and purchases."""
        if user_input is not None:
            self._data.update(user_input)
            return await self.async_step_rules()
        options = _notify_options(self.hass)
        schema: dict[Any, Any] = {
            vol.Required("notify_persistent", default=True): BooleanSelector(),
        }
        if options:
            schema[vol.Optional("notify_services", default=[])] = SelectSelector(
                SelectSelectorConfig(options=options, multiple=True, mode=SelectSelectorMode.LIST)
            )
        schema[vol.Required("notify_done", default=True)] = BooleanSelector()
        schema[vol.Required("notify_purchase", default=True)] = BooleanSelector()
        return self.async_show_form(
            step_id="notify", data_schema=vol.Schema(schema),
            description_placeholders={"devices": "" if options else (
                "\n\n⚠️ Noch kein Handy mit der Home-Assistant-App gefunden. Das kannst du später ergänzen."
                if _lang(self.hass) == "de" else
                "\n\n⚠️ No phone with the Home Assistant app found yet. You can add one later.")},
        )

    async def async_step_rules(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            self._data.update(user_input)
            return await self.async_step_finish()
        schema = vol.Schema({
            vol.Required(CONF_STARTER, default=True): BooleanSelector(),
            vol.Required(CONF_APPROVAL, default=True): BooleanSelector(),
            vol.Required(CONF_SHOP_LOCK, default=False): BooleanSelector(),
            vol.Required(CONF_DAY_START, default="00:00:00"): TimeSelector(),
            vol.Required(CONF_SIDEBAR, default=True): BooleanSelector(),
        })
        return self.async_show_form(step_id="rules", data_schema=schema)

    async def async_step_finish(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            await self.async_set_unique_id(DOMAIN, raise_on_progress=False)
            self._abort_if_unique_id_configured()
            return self.async_create_entry(title=NAME, data=self._data)
        return self.async_show_form(
            step_id="finish",
            data_schema=vol.Schema({}),
            description_placeholders={"yaml": DASHBOARD_YAML},
        )


class KidQuestOptionsFlow(OptionsFlow):
    """Quick settings. Children, tasks and the shop live in the card itself."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self.async_show_menu(step_id="init", menu_options=["rules", "parents", "notify", "dashboard"])

    def _runtime(self):
        return self.config_entry.runtime_data

    async def _save(self, changes: dict[str, Any]) -> ConfigFlowResult:
        from .websocket import run_action  # pylint: disable=import-outside-toplevel

        if isinstance(changes.get("parent_names"), str):
            changes["parent_names"] = _split_names(changes["parent_names"])
            changes["parent_title"] = ""

        await run_action(self._runtime(), "settings", changes, is_parent=True, own_child=None)
        return self.async_create_entry(title="", data={})

    async def async_step_rules(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        settings = self._runtime().model.settings
        if user_input is not None:
            return await self._save(user_input)
        num = lambda lo, hi: NumberSelector(  # noqa: E731
            NumberSelectorConfig(min=lo, max=hi, step=1, mode=NumberSelectorMode.BOX)
        )
        schema = vol.Schema({
            vol.Required("currency_name", default=settings["currency_name"]): TextSelector(),
            vol.Required("currency_icon", default=settings["currency_icon"]): TextSelector(),
            vol.Optional("parent_names", default=", ".join(settings.get("parent_names") or [])): TextSelector(),
            vol.Required("approval_required", default=settings["approval_required"]): BooleanSelector(),
            vol.Required("kid_undo", default=settings["kid_undo"]): BooleanSelector(),
            vol.Required("shop_lock", default=settings["shop_lock"]): BooleanSelector(),
            vol.Required("carry_over", default=settings["carry_over"]): BooleanSelector(),
            vol.Required("day_start", default=f"{settings['day_start']}:00"): TimeSelector(),
            vol.Required("streak_days", default=settings["streak_days"]): num(0, 365),
            vol.Required("streak_bonus", default=settings["streak_bonus"]): num(0, 10000),
            vol.Required("show_leaderboard", default=settings["show_leaderboard"]): BooleanSelector(),
            vol.Required("sounds", default=settings["sounds"]): BooleanSelector(),
            vol.Required("confetti", default=settings["confetti"]): BooleanSelector(),
            vol.Required("sidebar", default=settings["sidebar"]): BooleanSelector(),
        })
        return self.async_show_form(step_id="rules", data_schema=schema)

    async def async_step_parents(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        runtime = self._runtime()
        settings = runtime.model.settings
        errors: dict[str, str] = {}
        if user_input is not None:
            pin = str(user_input.get(CONF_PIN) or "").strip()
            if user_input.get("remove_pin"):
                runtime.model.set_pin(None)
            elif pin:
                if not _pin_ok(pin):
                    errors[CONF_PIN] = "pin_format"
                else:
                    runtime.model.set_pin(pin)
            if not errors:
                return await self._save({"parents": user_input.get(CONF_PARENTS, [])})
        users = await _user_options(self.hass)
        valid = {u["value"] for u in users}
        schema: dict[Any, Any] = {}
        if users:
            schema[vol.Optional(CONF_PARENTS, default=[p for p in settings["parents"] if p in valid])] = (
                SelectSelector(SelectSelectorConfig(options=users, multiple=True, mode=SelectSelectorMode.LIST))
            )
        schema[vol.Optional(CONF_PIN)] = TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD))
        if settings.get("pin_hash"):
            schema[vol.Optional("remove_pin", default=False)] = BooleanSelector()
        return self.async_show_form(
            step_id="parents", data_schema=vol.Schema(schema), errors=errors,
            description_placeholders={"pin_state": "✅" if settings.get("pin_hash") else "—"},
        )

    async def async_step_notify(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        settings = self._runtime().model.settings
        if user_input is not None:
            return await self._save(user_input)
        options = _notify_options(self.hass)
        services = {o["value"] for o in options}
        current = [s for s in settings.get("notify_services", []) if s in services]
        schema: dict[Any, Any] = {}
        schema[vol.Required("notify_persistent", default=settings.get("notify_persistent", True))] = BooleanSelector()
        if options:
            schema[vol.Optional("notify_services", default=current)] = SelectSelector(
                SelectSelectorConfig(options=options, multiple=True, mode=SelectSelectorMode.LIST)
            )
        schema[vol.Required("notify_done", default=settings["notify_done"])] = BooleanSelector()
        schema[vol.Required("notify_purchase", default=settings["notify_purchase"])] = BooleanSelector()
        return self.async_show_form(step_id="notify", data_schema=vol.Schema(schema))

    async def async_step_dashboard(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(title="", data={})
        model = self._runtime().model
        lines = [DASHBOARD_YAML]
        for child in model.data["children"]:
            lines.append(f"\n# {child['name']}\ntype: custom:kidquest-card\nmode: kid\nchild: {child['name']}")
        lines.append("\n# Eltern / Parents\ntype: custom:kidquest-card\nmode: parent")
        return self.async_show_form(
            step_id="dashboard", data_schema=vol.Schema({}),
            description_placeholders={"yaml": "\n".join(lines)},
        )
