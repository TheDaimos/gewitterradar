"""Example consumer of the Monitored Areas interfaces (consumer contract 1, event contract 1).

Standard library only, no Weather Station Premium needed. It shows how to read
the answers safely; feed `describe` with the rows of
`gewitterradar/monitored_areas/consumer_status` and `EventLog` with event data.
"""
from __future__ import annotations


def describe(row):
    """One of: storm, quiet, off, paused, not_covered, disrupted, unknown.

    'quiet' is only claimed for a location that is observed, covered and
    recording. It is never an all-clear.
    """
    if row["storm_session_active"]:
        return "storm"
    if row["monitoring"] != "on":
        return row["monitoring"]
    if row["source_state"] == "disrupted":
        return "disrupted"
    if row["coverage"] == "not_covered":
        return "not_covered"
    if row["coverage"] == "covered" and row["source_state"] == "available" and row["recording"]:
        return "quiet"
    return "unknown"


class EventLog:
    """Notices whether every event of the running integration was seen."""

    def __init__(self):
        self.stream = None
        self.sequence = 0
        self.complete = False     # events before the first one seen are unknown
        self.strikes = {}

    def add(self, event_type, data):
        if data["stream"] != self.stream:
            # Restart: held strikes of the old stream may never have been sent.
            self.complete = self.stream is None and data["sequence"] == 1
            self.stream, self.sequence = data["stream"], data["sequence"] - 1
        if data["sequence"] != self.sequence + 1:
            self.complete = False
        self.sequence = data["sequence"]
        if event_type == "gewitterradar_ma_strike":
            location = data["location_id"]
            self.strikes[location] = self.strikes.get(location, 0) + 1 + data["suppressed"]
