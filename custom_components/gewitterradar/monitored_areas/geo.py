"""MA-028/029: traceable distance and Blitzortung coverage geometry.

Distances use Home Assistant's WGS84 Vincenty solution on the coordinates as
received. No coordinate rounding and no tolerance is applied.
"""
from __future__ import annotations

import math

from homeassistant.util.location import vincenty

_EARTH_KM = 6371.0
_BEARINGS = 72


def distance_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float | None:
    """Geodesic distance in metres (1 mm resolution); None if it cannot converge."""
    km = vincenty((lat1, lon1), (lat2, lon2))
    return None if km is None else km * 1000.0


def source_filter_km(center_lat: float, center_lon: float, lat: float, lon: float) -> float:
    """The Blitzortung integration's own receive filter (equirectangular, 0.1 km)."""
    dy = math.radians(lat - center_lat)
    dx = math.radians(lon - center_lon) * math.cos(math.radians(center_lat))
    return round(math.hypot(dx, dy) * _EARTH_KM, 1)


def _destination(lat: float, lon: float, bearing: float, km: float) -> tuple[float, float]:
    d = km / _EARTH_KM
    p1, l1 = math.radians(lat), math.radians(lon)
    p2 = math.asin(math.sin(p1) * math.cos(d) + math.cos(p1) * math.sin(d) * math.cos(bearing))
    l2 = l1 + math.atan2(math.sin(bearing) * math.sin(d) * math.cos(p1),
                         math.cos(d) - math.sin(p1) * math.sin(p2))
    return math.degrees(p2), (math.degrees(l2) + 540.0) % 360.0 - 180.0


def circle_passes_source_filter(center_lat, center_lon, source_radius_km,
                                lat, lon, radius_m) -> bool:
    """True if the whole location circle would pass the source's receive filter.

    Evidence from configuration geometry only, not proof of actual reception.
    The circle is widened by 0.5 % to stay conservative against the spherical
    approximation used to construct its sample points.
    """
    km = radius_m / 1000.0 * 1.005
    points = [(lat, lon)]
    if km > 0:
        points += [_destination(lat, lon, 2 * math.pi * i / _BEARINGS, km) for i in range(_BEARINGS)]
    return all(source_filter_km(center_lat, center_lon, a, o) < source_radius_km for a, o in points)
