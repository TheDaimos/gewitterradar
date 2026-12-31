"""MA-028: read-only view of Blitzortung sources and location coverage.

Only reads public config entry state and the coordinator's current values.
It never changes a foreign config entry, radius or subscription.
"""
from __future__ import annotations

from dataclasses import dataclass
from math import isfinite

from .geo import circle_passes_source_filter

DOMAIN = "blitzortung"


@dataclass(frozen=True, slots=True)
class Source:
    entry_id: str
    loaded: bool
    connected: bool | None = None
    max_tracked: int | None = None
    lat: float | None = None
    lon: float | None = None
    radius_km: float | None = None

    @property
    def geometry_known(self) -> bool:
        return all(isinstance(v, (int, float)) and not isinstance(v, bool) and isfinite(v)
                   for v in (self.lat, self.lon, self.radius_km))


def read_sources(hass) -> list[Source]:
    result = []
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.disabled_by is not None:
            continue
        if getattr(entry.state, "name", None) != "LOADED":
            result.append(Source(entry.entry_id, False))
            continue
        coordinator = getattr(entry, "runtime_data", None)
        connected = getattr(coordinator, "is_connected", None)
        tracked = getattr(coordinator, "max_tracked_lightnings", None)
        result.append(Source(
            entry.entry_id, True,
            connected if isinstance(connected, bool) else None,
            tracked if type(tracked) is int else None,
            getattr(coordinator, "latitude", None),
            getattr(coordinator, "longitude", None),
            getattr(coordinator, "radius", None),
        ))
    return result


def coverage_status(sources: list[Source], lat: float, lon: float, radius_m: int) -> str:
    """Return one status; only 'covered' means capture can currently be expected.

    'covered' is a configuration-geometry statement, not proof of completeness.
    """
    if not sources:
        return "no_source"
    loaded = [s for s in sources if s.loaded]
    if not loaded:
        return "source_unavailable"
    unknown = [s for s in loaded if not s.geometry_known or s.connected is None or s.max_tracked is None]
    covering = [s for s in loaded if s not in unknown and circle_passes_source_filter(
        s.lat, s.lon, s.radius_km, lat, lon, radius_m)]
    if any(s.connected and s.max_tracked > 0 for s in covering):
        return "covered"
    if any(s.max_tracked > 0 for s in covering):
        return "source_unavailable"
    if covering:
        return "no_event_entities"
    return "coverage_unknown" if unknown else "not_covered"
