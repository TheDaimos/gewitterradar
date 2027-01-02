"""Long run of capture with mixed phases in an isolated HA core (not part of the normal test run).

SOAK_MINUTES=90 python -m pytest -q -s tests/soak_ma.py
Synthetic locations and strikes only; metrics are printed as one JSON line per sample.
"""
import asyncio
import json
import os
import random
import threading
import time
from uuid import uuid4

from custom_components.gewitterradar.monitored_areas.api import Api
from custom_components.gewitterradar.monitored_areas.capture import Capture
from custom_components.gewitterradar.monitored_areas.maintenance import Maintenance
from custom_components.gewitterradar.monitored_areas.storage.repositories import Repositories
from tests.test_ma_capture import add_location, add_source, confirm_cutover, db, sql, strike  # noqa: F401

LOCATIONS = int(os.environ.get("SOAK_LOCATIONS", "100"))
CONSUMERS = int(os.environ.get("SOAK_CONSUMERS", "5"))


class Vault:
    async def async_profile_belongs_to(self, user, profile):
        return (user, profile) == ("test-user", "test-profile")


def rss_mb():
    for line in open("/proc/self/status"):
        if line.startswith("VmRSS"):
            return int(line.split()[1]) // 1024


async def test_soak(hass, db):  # noqa: F811
    minutes = float(os.environ.get("SOAK_MINUTES", "5"))
    await confirm_cutover(db)
    random.seed(5)
    places = []
    for i in range(LOCATIONS):
        point = (0.0 + (i % 10) * 0.05, -30.0 + (i // 10) * 0.05)
        places.append(await add_location(db, point, f"S{i}", radius=10000))
    entry = add_source(hass, (0.25, -29.75), radius_km=300, tracked=500)
    repos = Repositories(db)
    capture = Capture(hass, repos)
    await capture.async_start()
    api = Api(db, Vault())
    api.capture = capture

    async def nothing():
        pass
    maintenance = api.maintenance = Maintenance(db, hass.config.config_dir, stop_writers=nothing,
                                                start_writers=nothing)

    async def call(op, payload=None):
        return await api.dispatch(actor_user_id="test-user", is_admin=True, op=op,
                                  request={"profile_id": "test-profile", "payload": payload or {}})

    alive, sent, errors, lags, reads = [], 0, {}, [0.0], {}
    unheard = 0  # sent while capture was not listening (a recorded gap)
    waits = []
    stop = time.monotonic() + minutes * 60

    async def lag():
        while time.monotonic() < stop:
            start = time.monotonic()
            await asyncio.sleep(0.1)
            lags.append(time.monotonic() - start - 0.1)

    async def reader():
        jobs = [("journal_list", {"location_id": places[0]}), ("consumer_status", {}),
                ("analysis", {"location_ids": places[:10], "time_zone": "Europe/Berlin"}),
                ("export_manifest", {"location_ids": places[:10]}), ("maintenance_status", {}),
                ("diagnostics_report", {}), ("locations_list", {})]
        turn = 0
        while time.monotonic() < stop:
            op, payload = jobs[turn % len(jobs)]
            turn += 1
            start = time.monotonic()
            try:
                await call(op, payload)
            except Exception as exc:
                key = f"{op}:{getattr(exc, 'code', type(exc).__name__)}"
                errors[key] = errors.get(key, 0) + 1
            reads[op] = max(reads.get(op, 0.0), time.monotonic() - start)
            await asyncio.sleep(2)

    async def consumer(number):
        """Poll the status every five seconds, as the consumer contract recommends."""
        await asyncio.sleep(number)
        while time.monotonic() < stop:
            start = time.monotonic()
            try:
                await call("consumer_status", {"hours": 24 if number % 2 else 1})
                waits.append((time.monotonic() - start) * 1000)
            except Exception as exc:
                key = f"consumer:{getattr(exc, 'code', type(exc).__name__)}"
                errors[key] = errors.get(key, 0) + 1
            await asyncio.sleep(5)

    def spread():
        ordered = sorted(waits)
        if not ordered:
            return None
        return {"n": len(ordered), "p50": round(ordered[len(ordered) // 2]),
                "p95": round(ordered[int(len(ordered) * 0.95)]), "max": round(ordered[-1])}

    async def sample():
        path = db._path
        wal = path.with_name(path.name + "-wal")
        started = time.monotonic()
        while time.monotonic() < stop:
            await asyncio.sleep(min(60, minutes * 6))
            print("SOAK " + json.dumps({
                "min": round((time.monotonic() - started) / 60, 1), "sent": sent, "pending": capture.pending,
                "stored": capture.counters["stored"], "lost": capture.counters["lost_overflow"],
                "rss_mb": rss_mb(), "db_mb": path.stat().st_size >> 20,
                "wal_mb": (wal.stat().st_size >> 20) if wal.exists() else 0, "threads": threading.active_count(),
                "tasks": len(asyncio.all_tasks()), "listeners": sum(hass.bus.async_listeners().values()),
                "fds": len(os.listdir("/proc/self/fd")), "states": len(hass.states.async_entity_ids()),
                "max_loop_lag_ms": round(max(lags) * 1000),
                "max_read_s": {k: round(v, 2) for k, v in reads.items()}, "errors": errors,
                "status_ms": spread(), "failing": capture.storage_failing}), flush=True)
            waits.clear()
            del lags[1:]
            reads.clear()

    async def feed():
        nonlocal sent, unheard
        phase_end, phase = 0.0, "calm"
        phases = ["normal", "calm", "burst", "normal", "outage", "normal", "restart", "normal", "backup"]
        index = -1
        nonlocal_capture = None
        while time.monotonic() < stop:
            if time.monotonic() >= phase_end:
                index += 1
                phase = phases[index % len(phases)]
                phase_end = time.monotonic() + {"burst": 20, "outage": 60, "restart": 30, "backup": 30}.get(phase, 90)
                entry.runtime_data.is_connected = phase != "outage"
                await capture.async_check()
                if phase == "restart":
                    await capture.async_stop()
                    await asyncio.sleep(3)
                    await capture.async_start()
                if phase == "backup":
                    try:
                        await call("backup_create")
                        listed = await call("backup_list")
                        for old in listed["backups"][2:]:
                            await call("backup_delete", {"name": old["name"], "confirm": old["name"]})
                    except Exception as exc:
                        key = f"backup:{getattr(exc, 'code', type(exc).__name__)}"
                        errors[key] = errors.get(key, 0) + 1
            rate = {"burst": 200, "calm": 0, "outage": 0}.get(phase, 8)
            for _ in range(int(rate / 4)):
                point = (random.uniform(-0.1, 0.55), random.uniform(-30.1, -29.45))
                if alive and random.random() < 0.15:     # redelivery of the same report
                    entity, point, when = random.choice(alive)
                    hass.states.async_remove(entity)
                else:
                    entity, when = f"geo_location.lightning_strike_{uuid4().hex}", None
                from datetime import datetime, timezone
                when = when or datetime.now(timezone.utc)
                strike(hass, point, when=when, entity=entity)
                alive.append((entity, point, when))
                sent += 1
                unheard += not capture.listening
            while len(alive) > 500:
                hass.states.async_remove(alive.pop(0)[0])
            await asyncio.sleep(0.25)

    await asyncio.gather(feed(), reader(), sample(), lag(), *(consumer(n) for n in range(CONSUMERS)))
    await capture.async_drain()
    integrity = await db.async_execute(
        lambda c: (c.execute("PRAGMA integrity_check").fetchall(), c.execute("PRAGMA foreign_key_check").fetchall(),
                   c.execute("SELECT count(*), count(DISTINCT report_id) FROM lightning_reports").fetchone(),
                   c.execute("SELECT count(*) FROM sessions WHERE status='open' GROUP BY location_id "
                             "HAVING count(*)>1").fetchall()), kind="read")
    # The incremental counts of the busy places must equal the reference at the end.
    from custom_components.gewitterradar.monitored_areas import consumer as status
    def compare(c):
        now, wrong, used = time.time_ns() // 1000, 0, 0
        for place in places:
            start = now - 24 * 3600 * 10**6
            revision = c.execute("SELECT revision FROM locations WHERE location_id=?", (place,)).fetchone()[0]
            cached = None if db.counters is None else db.counters.count(c, place, revision, 24, start, now + 1)
            if cached is not None:
                used += 1
                wrong += cached != status._strikes(c, place, start, now + 1)
        return {"cached_places": used, "different": wrong}
    counted = await db.async_read(compare)
    await capture.async_stop()
    await maintenance.async_close()
    print("SOAK-END " + json.dumps({"integrity": integrity, "counters": capture.counters, "errors": errors,
                                   "sent": sent, "unheard": unheard, "incremental": counted}), flush=True)
    assert integrity[0] == [("ok",)] and not integrity[1] and not integrity[3]
    assert not counted["different"] and sent - capture.counters["received"] == unheard
