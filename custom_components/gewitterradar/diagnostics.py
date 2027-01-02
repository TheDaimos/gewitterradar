"""Home Assistant's "download diagnostics": no names, coordinates, users or devices."""
from __future__ import annotations

from .build_info import BUILD_VERSION


async def async_get_config_entry_diagnostics(hass, entry) -> dict:
    """Only what troubleshooting needs; never the entry data or options."""
    data = {"integration_version": BUILD_VERSION, "monitored_areas": None}
    runtime = getattr(getattr(entry, "runtime_data", None), "monitored_areas", None)
    if runtime is None:
        return data
    report = None
    if runtime.maintenance is not None:
        try:
            report = await runtime.maintenance.async_report()
        except Exception as exc:  # a broken database is when this is needed
            report = {"error": type(exc).__name__}
    data["monitored_areas"] = {"report": report, "capture": runtime._diagnostics()}
    hub = getattr(getattr(runtime, "api", None), "hub", None)
    if hub is not None:  # the same categories as in the app; older keys stay unchanged
        data["monitored_areas"]["diagnosis"] = await hub.bundle("full")
    return data
