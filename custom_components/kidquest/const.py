"""Constants for KidQuest."""
from __future__ import annotations

DOMAIN = "kidquest"
NAME = "KidQuest"
VERSION = "1.0.0"

PLATFORMS = ["sensor"]

STORAGE_KEY = DOMAIN
STORAGE_VERSION = 1

SIGNAL_UPDATED = f"{DOMAIN}_updated"

STATIC_URL = "/kidquest_static"
CARD_FILENAME = "kidquest-card.js"
IMAGE_DIR = "kidquest_images"  # inside the HA config folder
IMAGE_URL = f"{STATIC_URL}/images"

PANEL_URL = "kidquest"
PANEL_ICON = "mdi:shield-star"

# Config-entry data keys (wizard)
CONF_CURRENCY_NAME = "currency_name"
CONF_CURRENCY_ICON = "currency_icon"
CONF_CHILDREN = "children"
CONF_PARENTS = "parents"
CONF_PIN = "pin"
CONF_APPROVAL = "approval_required"
CONF_SHOP_LOCK = "shop_lock"
CONF_DAY_START = "day_start"
CONF_SIDEBAR = "sidebar"
CONF_STARTER = "starter_pack"

TOKEN_LIFETIME = 15 * 60  # seconds a PIN unlock stays valid
PIN_MAX_ATTEMPTS = 5
PIN_LOCKOUT = 5 * 60

HISTORY_LIMIT = 600
PURCHASE_LIMIT = 300
INSTANCE_KEEP_DAYS = 35
MAX_IMAGE_BYTES = 3 * 1024 * 1024

CHILD_COLORS = [
    "#7c5cff", "#ff5c8a", "#22c3a6", "#ffb020",
    "#3b9cff", "#ff7a45", "#a855f7", "#10b981",
]
CHILD_AVATARS = ["🦊", "🐼", "🦁", "🐯", "🐸", "🦄", "🐙", "🐲"]
