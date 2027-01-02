"""One diagnosis source for all entry points (contract docs/GR_V414_MASTER_VII_CODEX_TECHNICAL_HANDOFF.md).

Every category is collected on its own, with a time limit; a broken one is
named and does not stop the others. Only counts, codes and versions: no names,
coordinates, users, profiles, devices or secrets.
"""
from __future__ import annotations

import asyncio
import logging
import time
from datetime import datetime, timezone

from .diagnosis_catalog import CATALOG, entry
from .operations import report_progress

_LOGGER = logging.getLogger(__name__)

SCHEMA = "gewitterradar.diagnostics.v1"
STATES = ("ready", "limited", "faulty", "disabled", "unavailable", "unknown", "checking")
PROFILES = ("compact", "full", "support")
TIMEOUT = 20.0


def _now():
    return datetime.now(timezone.utc).isoformat()


def result(state, data=None, findings=(), checked=None):
    if state not in STATES:
        raise ValueError(state)
    return {"state": state, "data": data or {}, "findings": list(findings), "checked_at": checked or _now()}


def finding(code, component, *, since=None, place=None, observed=None, certainty="observed"):
    """certainty: observed (the cause is proven) or possible (one explanation)."""
    known = entry(code)
    return {"code": code, "component": component, "severity": known["severity"], "title": known["title"]["en"],
            "symptom": observed, "certainty": certainty, "since": since, "observed_at": _now(), "place": place,
            "recoverability": known["recoverability"], "recheck": known["recheck"], "fix_state": "open"}


class Hub:
    """Registry of categories. A collector returns result(...) and gets the profile."""

    def __init__(self):
        self._categories = {}
        self._last = {}  # category -> last successful result, for stale values

    def begin(self):
        """Called before each bundle; sources drop what they cached for the last one."""

    def register(self, category, title, collect, *, compact=False, timeout=TIMEOUT):
        self._categories[category] = (title, collect, compact, timeout)

    @property
    def categories(self):
        return [{"id": key, "title": title, "compact": compact}
                for key, (title, _, compact, _) in self._categories.items()]

    async def _one(self, category, profile):
        title, collect, _, timeout = self._categories[category]
        try:
            value = await asyncio.wait_for(collect(profile), timeout)
            if not isinstance(value, dict) or value.get("state") not in STATES:
                raise TypeError("invalid category result")
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # isolation: the other categories must still be reported
            outcome = "timeout" if isinstance(exc, (TimeoutError, asyncio.TimeoutError)) else "failed"
            _LOGGER.warning("Diagnosis category %s %s: %s", category, outcome, type(exc).__name__)
            previous = self._last.get(category)
            failed = result("unknown", findings=[finding("category_" + outcome, category,
                                                          observed=type(exc).__name__)])
            if previous is not None:  # clearly marked as old
                failed.update(stale_data=previous["data"], stale_from=previous["checked_at"])
            return outcome, dict(failed, title=title)
        self._last[category] = value
        return "ok", dict(value, title=title)

    async def bundle(self, profile="full", categories=None, *, cancelled=lambda: False):
        if profile not in PROFILES:
            raise ValueError("profile")
        if categories is not None and (not isinstance(categories, (list, tuple)) or not categories
                                       or not set(categories) <= set(self._categories)):
            raise ValueError("categories")
        self.begin()
        expected = [key for key, value in self._categories.items()
                    if (categories is None or key in categories) and (profile != "compact" or value[2])]
        started, begin = _now(), time.monotonic()
        done, outcomes = {}, {"ok": [], "failed": [], "timeout": [], "cancelled": []}
        for number, category in enumerate(expected):
            if cancelled():
                outcomes["cancelled"] = expected[number:]
                break
            report_progress(phase=category, done=number, total=len(expected))
            outcome, value = await self._one(category, profile)
            outcomes[outcome].append(category)
            done[category] = value
        findings = [f for value in done.values() for f in value["findings"]]
        order = ("faulty", "limited", "unknown", "checking", "unavailable", "ready", "disabled")
        states = [value["state"] for value in done.values()]
        overall = next((s for s in order if s in states), "unknown")
        skipped = [key for key in self._categories if key not in expected]
        complete = len(outcomes["ok"]) == len(expected)
        return {
            "schema": SCHEMA, "schema_version": 1, "profile": profile,
            "started_at": started, "finished_at": _now(), "duration_ms": round((time.monotonic() - begin) * 1000),
            "overall_state": overall if complete or overall != "ready" else "unknown",
            "completeness": {
                "complete": complete,
                "covers_all_categories": complete and not skipped,
                "expected": expected, "succeeded": outcomes["ok"], "failed": outcomes["failed"],
                "timed_out": outcomes["timeout"], "cancelled": outcomes["cancelled"], "skipped": skipped,
                "stale": [key for key, value in done.items() if "stale_from" in value],
            },
            "categories": done,
            "findings": findings,
            "help": {code: CATALOG[code] for code in sorted({f["code"] for f in findings})},
        }
