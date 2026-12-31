"""MA-044: the two administrator switches for capture and push.

The switches are the existing config entry options; this module only reads and
changes them and says honestly what is running. A change reloads the
integration, never Home Assistant, and is undone if the function does not start.
Profiles are never touched: every profile keeps its own push setting.
"""
from __future__ import annotations

import asyncio

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import callback

from .config import (CONF_MONITORED_AREAS_CAPTURE_ENABLED, CONF_MONITORED_AREAS_PUSH_ENABLED,
                     CONF_MONITORED_AREAS_PUSH_LIMIT, PUSH_LIMIT_MAX, PUSH_LIMIT_MIN,
                     is_capture_enabled, is_enabled, is_push_enabled, push_limit)

DOMAIN = "gewitterradar"
_REGISTERED = "gewitterradar_ma_activation_registered"
_LOCK = "gewitterradar_ma_activation_lock"


def _entry(hass):
    return next((e for e in hass.config_entries.async_entries(DOMAIN) if is_enabled(e.options)), None)


def _runtime(entry):
    return getattr(getattr(entry, "runtime_data", None), "monitored_areas", None)


async def async_state(hass, entry):
    from .event_store import EventStore, monitored
    from .sources import coverage_status, read_sources
    from .storage.repositories import Repositories

    runtime = _runtime(entry)
    database = getattr(runtime, "database", None)
    capture = getattr(runtime, "capture", None)
    sources = read_sources(hass)
    state = {
        "capture_requested": is_capture_enabled(entry.options),
        "push_requested": is_push_enabled(entry.options),
        "capture_running": capture is not None,
        "push_running": capture is not None and capture.notifier is not None,
        "storage_failing": bool(capture is not None and capture.storage_failing),
        "capture_error": getattr(runtime, "capture_error", None),
        "push_error": getattr(runtime, "push_error", None),
        "schema_version": None, "migration_confirmed": False,
        "sources_loaded": sum(1 for s in sources if s.loaded),
        "locations_monitored": 0, "locations_covered": 0, "deliveries": None,
        "push_limit": push_limit(entry.options),
    }
    if database is not None and runtime.api is not None:
        try:
            state["schema_version"], confirmed = await database.async_execute(
                lambda c: (c.execute("PRAGMA user_version").fetchone()[0],
                           c.execute("SELECT 1 FROM migration_finalizations WHERE state='verified'").fetchone()),
                kind="read")
            state["migration_confirmed"] = confirmed is not None
            active = [row for row in await EventStore(Repositories(database)).locations() if monitored(row)]
            state["locations_monitored"] = len(active)
            state["locations_covered"] = sum(
                coverage_status(sources, row["lat"], row["lon"], row["alarm_radius_m"]) == "covered"
                for row in active)
            if state["push_running"]:
                state["deliveries"] = await capture.notifier.summary()
        except Exception:
            state["storage_failing"] = True
    state["capture_blockers"] = _capture_blockers(runtime, state)
    state["push_blockers"] = _push_blockers(state)
    return state


def _capture_blockers(runtime, state):
    if getattr(runtime, "api", None) is None:
        return ["module_unavailable"]
    reasons = []
    if not state["migration_confirmed"]:
        reasons.append("migration_required")
    if not state["sources_loaded"]:
        reasons.append("source_missing")
    return reasons


def _push_blockers(state):
    return [] if state["capture_running"] else ["capture_off"]


async def async_set(hass, function, enabled):
    """Change one switch; return (error code or None, resulting state)."""
    async with hass.data.setdefault(_LOCK, asyncio.Lock()):
        entry = _entry(hass)
        if entry is None:
            return "module_unavailable", None
        state = await async_state(hass, entry)
        if enabled:
            blockers = state[f"{function}_blockers"]
            if blockers:
                return blockers[0], state
        old = dict(entry.options)
        new = dict(old)
        if function == "capture":
            new[CONF_MONITORED_AREAS_CAPTURE_ENABLED] = enabled
            if not enabled:  # push must be chosen again, never come back by itself
                new[CONF_MONITORED_AREAS_PUSH_ENABLED] = False
        else:
            new[CONF_MONITORED_AREAS_PUSH_ENABLED] = enabled
        if new == old:
            return None, state
        hass.config_entries.async_update_entry(entry, options=new)
        await hass.config_entries.async_reload(entry.entry_id)
        state = await async_state(hass, entry)
        if enabled and not state[f"{function}_running"]:
            error = state[f"{function}_error"] or "start_failed"
            hass.config_entries.async_update_entry(entry, options=old)
            await hass.config_entries.async_reload(entry.entry_id)
            return error, await async_state(hass, entry)
        return None, state


async def async_set_limit(hass, value):
    """Change the sending limit; it takes effect through an integration reload."""
    async with hass.data.setdefault(_LOCK, asyncio.Lock()):
        entry = _entry(hass)
        if entry is None:
            return "module_unavailable", None
        if value != push_limit(entry.options):
            hass.config_entries.async_update_entry(
                entry, options={**entry.options, CONF_MONITORED_AREAS_PUSH_LIMIT: value})
            await hass.config_entries.async_reload(entry.entry_id)
        return None, await async_state(hass, entry)


@websocket_api.require_admin
@websocket_api.websocket_command({
    "type": "gewitterradar/monitored_areas_activation_limit",
    vol.Required("value"): vol.All(int, vol.Range(min=PUSH_LIMIT_MIN, max=PUSH_LIMIT_MAX)),
})
@websocket_api.async_response
async def _ws_limit(hass, connection, msg):
    error, state = await async_set_limit(hass, msg["value"])
    if state is None:
        connection.send_error(msg["id"], error, "Monitored Areas is switched off")
        return
    connection.send_result(msg["id"], {"error": error, "state": state})


@websocket_api.require_admin
@websocket_api.websocket_command({"type": "gewitterradar/monitored_areas_activation"})
@websocket_api.async_response
async def _ws_get(hass, connection, msg):
    entry = _entry(hass)
    if entry is None:
        connection.send_error(msg["id"], "module_unavailable", "Monitored Areas is switched off")
        return
    connection.send_result(msg["id"], await async_state(hass, entry))


@websocket_api.require_admin
@websocket_api.websocket_command({
    "type": "gewitterradar/monitored_areas_activation_set",
    vol.Required("function"): vol.In(("capture", "push")),
    vol.Required("enabled"): bool,
})
@websocket_api.async_response
async def _ws_set(hass, connection, msg):
    error, state = await async_set(hass, msg["function"], msg["enabled"])
    if state is None:
        connection.send_error(msg["id"], error, "Monitored Areas is switched off")
        return
    connection.send_result(msg["id"], {"error": error, "state": state})


@callback
def register_activation_api(hass):
    if not hass.data.get(_REGISTERED):
        websocket_api.async_register_command(hass, _ws_get)
        websocket_api.async_register_command(hass, _ws_set)
        websocket_api.async_register_command(hass, _ws_limit)
        hass.data[_REGISTERED] = True
