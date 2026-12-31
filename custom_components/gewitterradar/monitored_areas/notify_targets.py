"""MA-040 (B2): which Home Assistant notify targets a user may choose.

Only mobile app registrations owned by the signed-in user are offered. Other
notify services (groups, messengers) have no owner and are not offered. A
target is stored as "mobile_app:<config entry id>"; neither service names nor
webhook ids are persisted. Nothing is sent from here.
"""
from __future__ import annotations

PREFIX = "mobile_app:"
MAX_TARGETS = 10
# Platforms of the companion apps that know critical notifications.
_CRITICAL_OS = {"ios", "android"}


def list_targets(hass, user_id):
    """[{key, name, critical_supported}] currently usable by this user."""
    from homeassistant.config_entries import ConfigEntryState
    try:
        from homeassistant.components.mobile_app.util import get_notify_service, supports_push
    except ImportError:
        return []
    result = []
    for entry in hass.config_entries.async_entries("mobile_app"):
        data = entry.data
        if (not user_id or data.get("user_id") != user_id or entry.disabled_by
                or entry.state is not ConfigEntryState.LOADED):
            continue
        webhook_id = data.get("webhook_id")
        try:
            if not supports_push(hass, webhook_id):
                continue
            service = get_notify_service(hass, webhook_id)
        except (KeyError, TypeError):
            continue
        if not service or not hass.services.has_service("notify", service):
            continue
        result.append({"key": PREFIX + entry.entry_id,
                       "name": str(data.get("device_name") or entry.title)[:120],
                       "critical_supported": str(data.get("os_name", "")).lower() in _CRITICAL_OS})
    return sorted(result, key=lambda item: (item["name"].casefold(), item["key"]))


def resolve_target(hass, user_id, key):
    """(service, platform) of one target that is usable by this user right now, else None."""
    if not any(item["key"] == key for item in list_targets(hass, user_id)):
        return None
    from homeassistant.components.mobile_app.util import get_notify_service

    entry = hass.config_entries.async_get_entry(key.removeprefix(PREFIX))
    service = get_notify_service(hass, entry.data.get("webhook_id"))
    return service, str(entry.data.get("os_name", "")).lower()


def describe(stored_keys, available, preferences):
    """Merge stored selection with what is usable now; nothing is written."""
    usable = {item["key"]: item for item in available}
    selected = [usable[key] | {"available": True} if key in usable
                else {"key": key, "name": None, "critical_supported": False, "available": False}
                for key in stored_keys]
    reachable = [item for item in selected if item["available"]]
    critical = any(item["critical_supported"] for item in reachable)
    return {
        "selected": selected,
        "available": available,
        "push_effective": bool(preferences["push_enabled"] and reachable),
        "critical_effective": bool(preferences["push_enabled"] and preferences["critical_enabled"] and critical),
    }
