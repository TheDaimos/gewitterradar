"""Optional Monitored Areas lifecycle facade; no import-time HA actions."""

from __future__ import annotations

import logging
from typing import TYPE_CHECKING

from .config import is_capture_enabled, is_enabled, is_push_enabled, push_limit
from .runtime import MonitoredAreasRuntime

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import HomeAssistant

_LOGGER = logging.getLogger(__name__)


async def async_setup_monitored_areas(
    hass: HomeAssistant, entry: ConfigEntry
) -> MonitoredAreasRuntime | None:
    """Start only on explicit opt-in; isolate failures from the GR entry."""
    runtime = None
    try:
        if not is_enabled(entry.options):
            return None
        runtime = MonitoredAreasRuntime(hass)
        await runtime.async_start()
        if is_capture_enabled(entry.options):
            await runtime.async_start_capture(push=is_push_enabled(entry.options),
                                              limit=push_limit(entry.options))
    except Exception:
        _LOGGER.exception("Monitored Areas startup failed; Gewitterradar continues")
        await async_unload_monitored_areas(runtime)
        return None
    return runtime


async def async_unload_monitored_areas(
    runtime: MonitoredAreasRuntime | None,
) -> None:
    """Stop only the optional runtime; None is a no-op."""
    if runtime is None:
        return
    try:
        await runtime.async_stop()
    except Exception:
        _LOGGER.exception("Monitored Areas shutdown failed")
