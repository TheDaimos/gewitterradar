"""V12: what is known about one location, and which changes are outages.

Pure rules, no Home Assistant and no database. Three separate statements are
kept apart: is the location inside a configured reception area, is the source
available, and is either of them unknown. Missing lightning proves nothing.
"""
from __future__ import annotations

import hashlib
import json

PAUSED, DISABLED, LOST = "paused", "disabled", "coverage_lost"
INTENTIONAL = frozenset({PAUSED, DISABLED})
NOT_COVERED = frozenset({"not_covered", "no_source", LOST})
SOURCE_FAILURE = frozenset({"source_unavailable", "source_disconnected", "no_event_entities"})
UNKNOWN = frozenset({"coverage_unknown", "status_unknown"})
# Only these end an observation that had been proven to work.
ANNOUNCED = SOURCE_FAILURE | {LOST}
EVENT_DEBOUNCE_US = 60 * 1_000_000


def _digest(value):
    return hashlib.sha256(json.dumps(value, separators=(",", ":")).encode()).hexdigest()[:32]


def geometry_fingerprint(latitude, longitude, radius_m):
    return _digest([latitude, longitude, radius_m])


def source_fingerprint(sources):
    """Configured reception areas; None while any of them cannot be read."""
    if any(not s.loaded or not s.geometry_known for s in sources):
        return None
    return _digest(sorted([s.entry_id, s.lat, s.lon, s.radius_km] for s in sources))


def decide(status, previous, geometry, source):
    """status from the source check (or 'paused'/'disabled') -> stored cause.

    previous: the location_state row, or None. A loss of coverage is claimed only
    if coverage was proven before, the location itself is unchanged and the
    configured source areas demonstrably differ. None means observed.
    """
    if status == "covered":
        return None
    if status not in ("not_covered", "no_source"):
        return status
    if previous is None or previous["covered_at"] is None or previous["geometry_fingerprint"] != geometry:
        return status                       # never proven, or the user changed the location
    if previous["cause"] == LOST:
        return LOST
    if source is None:
        return "coverage_unknown"           # a source cannot be read: nothing is proven
    return LOST if source != previous["source_fingerprint"] else status


def coverage_of(cause):
    """'covered', 'not_covered' or 'unknown' for a monitored location."""
    if cause is None:
        return "covered"
    if cause in NOT_COVERED:
        return "not_covered"
    return "covered" if cause in SOURCE_FAILURE else "unknown"


def source_of(cause):
    """'available', 'disrupted' or 'unknown'."""
    if cause is None:
        return "available"
    return "disrupted" if cause in SOURCE_FAILURE else "unknown"
