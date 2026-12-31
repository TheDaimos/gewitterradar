"""MA-041 (B2): what can honestly be said about the lightning source.

The Blitzortung integration reports its broker connection only. There is no
heartbeat for the lightning data itself, so silence is never an outage and
complete coverage is never proven.
"""
from __future__ import annotations

from .geo import circle_passes_source_filter
from .sources import coverage_status

CONNECTED = "connected"
DISTURBED = "disturbed"
UNKNOWN = "unknown"


def source_status(sources, latitude, longitude, radius_m, last_reception_at=None):
    """Three separate statements for one location; none implies another.

    connection: connected / disturbed / unknown (broker link)
    reception: time of the last strike received since the last disconnect, or None
    coverage: configured area only; data_coverage_proven is always False
    """
    area = coverage_status(sources, latitude, longitude, radius_m)
    # Judge the sources whose area includes the location, else all of them.
    relevant = [s for s in sources if s.loaded and s.geometry_known and circle_passes_source_filter(
        s.lat, s.lon, s.radius_km, latitude, longitude, radius_m)] or sources
    if any(s.loaded and s.connected is True for s in relevant):
        connection = CONNECTED
    elif any(not s.loaded or s.connected is False for s in relevant):
        connection = DISTURBED
    else:
        connection = UNKNOWN
    return {
        "connection": connection,
        "reception_proven": last_reception_at is not None,
        "last_reception_at": last_reception_at,
        "area_status": area,
        "data_coverage_proven": False,
    }
