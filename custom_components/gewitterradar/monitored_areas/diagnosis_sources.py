"""The categories of the backend, built on the existing report and capture state."""
from __future__ import annotations

import asyncio
import platform
import re
import sqlite3

from ..build_info import BUILD_VERSION
from . import db_analysis, diagnosis
from .diagnosis import finding, result

SLOW_STATUS_MS = 500
_GAP_CODES = {"source_unavailable", "source_lost", "source_disconnected", "source_missing", "no_event_entities"}


def _numbers(version):
    return tuple(int(n) for n in re.findall(r"\d+", str(version))[:3])


def store_offer(states):
    """An update entity for GewitterRadar that offers less than is installed (read only)."""
    for state in states:
        attributes = state.attributes
        name = f"{attributes.get('title', '')} {attributes.get('friendly_name', '')}".lower()
        if "gewitterradar" not in name or state.state != "on":
            continue
        offered = attributes.get("latest_version")
        if offered and _numbers(offered) and _numbers(offered) < _numbers(BUILD_VERSION):
            return {"offered": str(offered), "recorded_by_store": str(attributes.get("installed_version")),
                    "installed": BUILD_VERSION}
    return None


def build(runtime, *, update_states=lambda: (), read_sources=lambda: None, operations=None):
    """runtime is the Monitored Areas runtime; every collector reads it at call time."""
    hub = diagnosis.Hub()
    shared = {}

    async def report():
        """The existing maintenance report, computed once for one bundle."""
        task = shared.get("report")
        if task is None or task.done():
            task = shared["report"] = asyncio.ensure_future(runtime.maintenance.async_report())
        return await asyncio.shield(task)

    async def cached_report():
        value = shared.get("last")
        if value is None:
            value = shared["last"] = await report()
        return value

    def category(name, title, *, compact=False):
        def add(function):
            hub.register(name, title, function, compact=compact)
            return function
        return add

    @category("versions", "Versions", compact=True)
    async def versions(_profile):
        shared.pop("last", None)  # a new bundle starts here
        state = runtime._diagnostics()
        value = await cached_report()
        offer = store_offer(update_states())
        findings = [] if offer is None else [finding(
            "store_offers_older_version", "update_store", observed=f"{offer['offered']} < {offer['installed']}")]
        return result("limited" if offer else "ready", {
            "gewitterradar": BUILD_VERSION, "home_assistant": state["home_assistant_version"],
            "backend_sha256": value["backend_sha256"], "schema_version": value["schema_version"],
            "store_offer": offer, "diagnosis_schema": diagnosis.SCHEMA}, findings)

    @category("runtime", "Runtime")
    async def environment(_profile):
        return result("ready", {"python": platform.python_version(), "machine": platform.machine(),
                                "system": platform.system(), "sqlite": sqlite3.sqlite_version,
                                "database_running": runtime.database.running})

    @category("database", "Database", compact=True)
    async def database(profile):
        value = await cached_report()
        check = runtime.database.check_state
        data = {"integrity": value["integrity"], "integrity_checked_at": value["integrity_checked_at"],
                "open_check": check, "rows": value["rows"], "space": value["space"]}
        findings, state = [], "ready"
        if check == "running":
            state = "checking"
            findings.append(finding("database_check_running", "database"))
        if check == "failed" or value["integrity"] not in ("ok", "unavailable", None):
            state = "faulty"
            findings.append(finding("database_integrity_failed", "database"))
        elif value["integrity"] != "ok" or not runtime.database.running:
            state = "unavailable"
            findings.append(finding("database_unavailable", "database"))
        if value["space"]["free_bytes"] < value["space"]["backup_needs_bytes"]:
            state = "limited" if state == "ready" else state
            findings.append(finding("insufficient_space", "database"))
        if profile != "compact" and state != "unavailable":
            path = runtime.database.path
            data["analysis"] = await runtime.database.async_read(lambda c: db_analysis.analyze(c, path))
        return result(state, data, findings)

    @category("capture", "Capture", compact=True)
    async def capture(_profile):
        live = runtime._diagnostics()
        findings, state = [], "ready"
        if not live["running"]:
            state = "faulty" if live["capture_error"] else "unavailable"
            findings.append(finding("capture_not_running", "capture", observed=live["capture_error"]))
        elif live.get("storage_failing"):
            state = "faulty"
            findings.append(finding("storage_write_failing", "capture", certainty="possible"))
        elif not live.get("listening"):
            state = "limited"
        data = {k: live.get(k) for k in ("running", "listening", "storage_failing", "pending", "capture_error",
                                         "counters")}
        last = live.get("last_reception_at")
        data["last_successful_activity_us"] = last
        return result(state, data, findings)

    @category("sources", "Sources", compact=True)
    async def sources(_profile):
        found = read_sources()
        if found is None:
            return result("unknown")
        usable = sum(1 for item in found if item.loaded and item.connected is not False)
        if not found:
            return result("unavailable", {"sources": 0}, [finding("source_missing", "blitzortung")])
        return result("ready" if usable == len(found) else "limited",
                      {"sources": len(found), "available": usable},
                      [] if usable else [finding("source_missing", "blitzortung")])

    @category("coverage", "Coverage", compact=True)
    async def coverage(_profile):
        running = runtime.capture
        if running is None:
            return result("unknown", {"reason": "capture_not_running"})
        counts = {}
        for value in running.locations.values():
            counts[value] = counts.get(value, 0) + 1
        bad = sum(n for key, n in counts.items() if key != "covered")
        findings = [finding("location_not_covered", "coverage", observed=f"{counts['coverage_lost']}")] \
            if counts.get("coverage_lost") else []
        return result("limited" if bad else "ready" if counts else "disabled", {"places_by_state": counts}, findings)

    @category("areas", "Monitored places")
    async def areas(_profile):
        value = await cached_report()
        places = value["places"]
        if places is None:
            return result("unavailable", findings=[finding("database_unavailable", "areas")])
        findings = [finding("monitoring_paused", "areas", place=p["place"])
                    for p in places if p["monitoring"] and p["paused"]]
        active = any(p["monitoring"] for p in places)
        return result("ready" if active else "disabled", {"places": places}, findings)

    @category("sessions", "Storm sessions")
    async def sessions(_profile):
        value = await cached_report()
        if value["places"] is None:
            return result("unavailable")
        return result("ready", {"open": sum(p["open_session"] for p in value["places"]),
                                "total": value["rows"].get("sessions")})

    @category("gaps", "Data gaps")
    async def gaps(_profile):
        value = await cached_report()
        if value["places"] is None:
            return result("unavailable")
        findings = [finding("monitoring_gap_open", "coverage", place=p["place"], observed=cause,
                            certainty="observed" if cause in _GAP_CODES else "possible")
                    for p in value["places"] if p["monitoring"] and not p["paused"] for cause in p["open_gaps"]]
        return result("limited" if findings else "ready",
                      {"total": value["rows"].get("source_gaps"), "open": len(findings)}, findings)

    @category("push", "Notifications")
    async def push(_profile):
        value = await cached_report()
        live = runtime._diagnostics()
        totals = value["totals"] or {}
        if live["push_error"]:
            return result("faulty", {"error": live["push_error"]},
                          [finding("push_unavailable", "notifications", observed=live["push_error"])])
        counters = live.get("counters") or {}
        unclear = {k: v for k, v in counters.items() if k.startswith("push") or k.startswith("notif")}
        return result("ready" if totals.get("with_push") else "disabled",
                      {"profiles_with_push": totals.get("with_push"), "counters": unclear})

    @category("events", "Events")
    async def events(_profile):
        value = await cached_report()
        if value["places"] is None:
            return result("unavailable")
        enabled = sum(p["events"] for p in value["places"])
        return result("ready" if enabled else "disabled",
                      {"places_with_events": enabled, "places_with_entities": sum(p["entities"] for p in value["places"])},
                      [] if enabled else [finding("events_disabled", "events")])

    @category("consumer", "Status interface")
    async def consumer(_profile):
        latency = dict(runtime.database.status_latency)
        slow = (latency["last_ms"] or 0) > SLOW_STATUS_MS
        return result("unknown" if not latency["count"] else "limited" if slow else "ready",
                      {"status_latency": latency},
                      [finding("status_slow", "consumer", observed=f"{latency['last_ms']} ms",
                               certainty="possible")] if slow else [])

    @category("journal", "Journal and analysis")
    async def journal(_profile):
        value = await cached_report()
        return result("unavailable" if value["rows"] is None else "ready",
                      {"stored_reports": (value["rows"] or {}).get("lightning_reports")})

    @category("transfer", "Import and export")
    async def transfer(_profile):
        value = await cached_report()
        totals = value["totals"]
        if totals is None:
            return result("unavailable")
        return result("ready", {"imports_marked_in_progress_or_interrupted": totals["interrupted_imports"]})

    @category("backup", "Backups")
    async def backup(_profile):
        value = await cached_report()
        data = value["backups"]
        findings = []
        if not data["count"]:
            findings.append(finding("no_backup", "backup"))
        if data["auto_error"]:
            findings.append(finding("automatic_backup_failed", "backup", observed=data["auto_error"]))
        return result("limited" if findings else "ready", data, findings)

    @category("maintenance", "Maintenance")
    async def maintenance(_profile):
        return result("checking" if runtime.maintenance.restoring else "ready",
                      {"restoring": runtime.maintenance.restoring, "actions": list(db_analysis.ACTIONS)})

    @category("operations", "Long running operations")
    async def running(_profile):
        items = [] if operations is None else operations.all()
        return result("ready", {"recent": [{"type": o.kind, "status": o.status, "phase": o.phase, "error": o.error,
                                            "started_at": o.started_at, "finished_at": o.finished_at}
                                           for o in items][:20]})

    @category("support", "Technical support")
    async def support(profile):
        if profile != "support":
            return result("disabled", {"reason": "support_profile_only"})
        return result("ready", {
            "contracts": {"consumer": 1, "diagnosis": diagnosis.SCHEMA},
            "reproduction": ["note_time_of_symptom", "run_full_diagnosis_twice", "compare_counters"],
            "category_ids": [c["id"] for c in hub.categories]})

    return hub
