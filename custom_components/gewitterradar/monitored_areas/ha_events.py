"""V12: Home Assistant event bus, opt-in per location (contract version 1).

Fired only after the cause is stored. Any HA user and automation can see them,
so they carry no strike coordinates and nothing about profiles, users or devices.
docs/MA_EVENT_BUS_V1.md
"""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from homeassistant.core import callback
from homeassistant.helpers.event import async_call_later

VERSION = 1
PREFIX = "gewitterradar_ma_"
STRIKE = "strike"
SESSION_STARTED, SESSION_ENDED = "session_started", "session_ended"
DISRUPTED, RESTORED = "monitoring_disrupted", "monitoring_restored"
STRIKE_INTERVAL_S = 10
# A delivery this much later than its publication time is history, not news.
LATE_US = 5 * 60 * 1_000_000


def _iso(us):
    return datetime.fromtimestamp(us / 1_000_000, timezone.utc).isoformat(timespec="milliseconds")


class Emitter:
    def __init__(self, hass):
        self._hass = hass
        # A new stream after every start: held counts of the old one may be missing.
        self._stream = uuid4().hex[:12]
        self._sequence = 0
        # location -> {"cancel": timer, "held": count, "data": latest held strike}
        self._windows: dict[str, dict] = {}

    @callback
    def fire(self, events):
        """events: {type, location_id, location_name, at, plus type fields}."""
        for event in events:
            data = {"version": VERSION, **{k: v for k, v in event.items() if k != "type"},
                    "at": _iso(event["at"])}
            if event["type"] == STRIKE:
                self._strike(data)
            else:
                self._emit(event["type"], data)

    @callback
    def _emit(self, kind, data):
        self._sequence += 1
        self._hass.bus.async_fire(PREFIX + kind, {**data, "stream": self._stream, "sequence": self._sequence})

    @callback
    def _strike(self, data):
        """At most one strike event per location in STRIKE_INTERVAL_S.

        Held strikes are counted in 'suppressed' of the next event, which carries
        the latest of them. Nothing is counted differently because of this.
        """
        location = data["location_id"]
        window = self._windows.get(location)
        if window is not None:
            window["held"] += 1
            window["data"] = data
            return
        self._send(data, 0)

    @callback
    def _send(self, data, suppressed):
        self._emit(STRIKE, {**data, "suppressed": suppressed})
        location = data["location_id"]

        @callback
        def due(_now=None):
            window = self._windows.pop(location, None)
            if window is not None and window["held"]:
                # The event itself is one of the held strikes.
                self._send(window["data"], window["held"] - 1)

        self._windows[location] = {"held": 0, "data": None,
                                   "cancel": async_call_later(self._hass, STRIKE_INTERVAL_S, due)}

    @callback
    def forget(self, enabled):
        """Drop held strikes of locations whose events were switched off."""
        for location in [loc for loc in self._windows if loc not in enabled]:
            self._windows.pop(location)["cancel"]()

    @callback
    def close(self):
        """Report held strikes now instead of losing their count."""
        windows, self._windows = self._windows, {}
        for window in windows.values():
            window["cancel"]()
            if window["held"]:
                self._emit(STRIKE, {**window["data"], "suppressed": window["held"] - 1})
