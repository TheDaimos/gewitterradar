"""Central diagnosis, database analysis, safe maintenance and progress over the real WebSocket."""
import asyncio
import json
from uuid import uuid4

from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.gewitterradar.build_info import BUILD_VERSION
from custom_components.gewitterradar.const import DEFAULT_OPTIONS, DOMAIN
from custom_components.gewitterradar.monitored_areas import diagnosis, operations
from custom_components.gewitterradar.monitored_areas.config import CONF_MONITORED_AREAS_ENABLED
from custom_components.gewitterradar.monitored_areas.diagnosis_catalog import CATALOG

from .test_ma_capture import confirm_cutover

NAME = "Geheimort"


async def test_hub_isolates_broken_categories_and_says_what_is_missing():
    hub = diagnosis.Hub()
    calls = {"flaky": 0}

    async def fine(_profile):
        return diagnosis.result("ready", {"n": 1})

    async def broken(_profile):
        raise RuntimeError("secret text " + NAME)

    async def slow(_profile):
        await asyncio.sleep(5)

    async def wrong(_profile):
        return {"state": "great"}

    async def flaky(_profile):
        calls["flaky"] += 1
        if calls["flaky"] > 1:
            raise OSError
        return diagnosis.result("ready", {"old": True})

    hub.register("fine", "Fine", fine, compact=True)
    hub.register("broken", "Broken", broken)
    hub.register("slow", "Slow", slow, timeout=0.05)
    hub.register("wrong", "Wrong", wrong)
    hub.register("flaky", "Flaky", flaky)
    first = await hub.bundle()
    second = await hub.bundle()
    done = second["completeness"]
    assert (done["succeeded"], done["timed_out"]) == (["fine"], ["slow"])
    assert done["failed"] == ["broken", "wrong", "flaky"] and not done["complete"]
    assert second["categories"]["broken"]["state"] == "unknown" and NAME not in json.dumps(second)
    assert second["categories"]["flaky"]["stale_data"] == {"old": True} and done["stale"] == ["flaky"]
    assert first["overall_state"] == "unknown" and set(second["help"]) == {"category_failed", "category_timeout"}
    compact = await hub.bundle("compact")
    assert compact["completeness"]["expected"] == ["fine"] and compact["completeness"]["complete"]
    assert not compact["completeness"]["covers_all_categories"]
    chosen = await hub.bundle("full", ["fine"])
    assert chosen["overall_state"] == "ready" and len(chosen["completeness"]["skipped"]) == 4
    stopped = await hub.bundle(cancelled=lambda: True)
    assert stopped["completeness"]["cancelled"] and not stopped["completeness"]["complete"]
    for bad in ({"profile": "all"}, {"categories": ["nope"]}, {"categories": []}):
        try:
            await hub.bundle(**bad)
        except ValueError:
            continue
        raise AssertionError(bad)


def test_catalog_is_complete_in_both_languages():
    kinds = {"read", "change", "maintenance", "external"}
    for code, item in CATALOG.items():
        assert item["title"]["de"] and item["title"]["en"] and item["verify"]["en"], code
        assert all(step["kind"] in kinds and step["de"] and step["en"] for step in item["steps"]), code


def test_progress_shows_a_percentage_only_for_counted_work():
    registry = operations.Registry()
    item = registry.start("backup_create", "u1", operation_id="a", cancellable=False)
    token = registry.bind(item)
    operations.report_progress(phase="copying")
    assert item.as_dict()["percent"] is None
    operations.report_progress(done=1, total=4)
    assert item.as_dict()["percent"] == 25
    operations.report_progress(phase="verifying")
    assert item.as_dict()["percent"] is None
    registry.release(token)
    operations.report_progress(phase="ignored")
    assert item.phase == "verifying" and not registry.cancel("u1", "a") and registry.get("u2", "a") is None
    try:
        registry.start("x", "u1", operation_id="a")
    except ValueError:
        pass
    else:
        raise AssertionError("same running id")
    item.finish("succeeded")
    for number in range(80):
        registry.start("x", "u1", operation_id=str(number)).finish("succeeded")
    assert len(registry.list("u1")) <= operations.KEEP + 1


async def test_diagnosis_analysis_and_maintenance_over_the_websocket(
    hass, hass_ws_client, hass_access_token, hass_read_only_access_token, tmp_path
):
    assert await async_setup_component(hass, "websocket_api", {})
    assert await async_setup_component(hass, DOMAIN, {})
    hass.config.config_dir = str(tmp_path)
    entry = MockConfigEntry(domain=DOMAIN, title="GewitterRadar",
                            options={**DEFAULT_OPTIONS, CONF_MONITORED_AREAS_ENABLED: True})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    runtime = entry.runtime_data.monitored_areas
    admin = await hass_ws_client(hass, hass_access_token)
    reader = await hass_ws_client(hass, hass_read_only_access_token)

    async def send(client, op, payload=None, **extra):
        await client.send_json_auto_id({"type": "gewitterradar/monitored_areas/" + op, "schema": 1,
                                        "request": {"payload": payload or {}, **extra}})
        return await client.receive_json()

    await admin.send_json_auto_id({"type": "gewitterradar/settings/create", "schema": 1, "build": BUILD_VERSION,
                                   "request": {"requestId": uuid4().hex, "name": "own"}})
    profile = (await admin.receive_json())["result"]["profile"]["id"]
    await confirm_cutover(runtime.database,
                          hass.auth.async_validate_access_token(hass_access_token).user.id, profile)
    place = {"name": NAME, "lat": 47.1234, "lon": 8.4321, "record_radius_m": 80000, "alarm_radius_m": 80000}
    made = await send(admin, "import_commit", {"package": {"format": "gewitterradar-ma-export",
                      "format_version": 1, "locations": [place]}, "take": [0]},
                      profile_id=profile, request_id=str(uuid4()))
    assert made["success"], made

    catalog = (await send(reader, "diagnostics_catalog"))["result"]
    assert "capture" in [c["id"] for c in catalog["categories"]] and catalog["catalog"]
    for op, payload in (("diagnostics_bundle", {}), ("database_analysis", {}),
                        ("maintenance_run", {"action": "checkpoint", "confirm": True}),
                        ("maintenance_preview", {"action": "checkpoint"})):
        assert (await send(reader, op, payload))["error"]["code"] == "forbidden", op

    operation = str(uuid4())
    for kind in ("compact", "full", "support"):
        reply = await send(admin, "diagnostics_bundle", {"profile": kind},
                           operation_id=operation if kind == "full" else str(uuid4()))
        assert reply["success"], reply
        bundle = reply["result"]
        assert bundle["completeness"]["complete"], (bundle["completeness"], bundle["findings"])
        text = json.dumps(bundle)
        for secret in (NAME, "47.1234", "8.4321", profile, made["result"]["created"][0]["location_id"],
                       hass.auth.async_validate_access_token(hass_access_token).user.id):
            assert secret not in text, (kind, secret)
    assert bundle["categories"]["support"]["state"] == "ready"
    assert bundle["categories"]["database"]["data"]["analysis"]["measured"]["counts"]["locations"] == 1
    watched = (await send(admin, "operation_get", {"operation_id": operation}))["result"]
    assert watched["status"] == "succeeded" and watched["type"] == "diagnostics_bundle"
    assert (await send(reader, "operation_get", {"operation_id": operation}))["result"]["status"] == "unknown"
    assert (await send(reader, "operation_list"))["result"]["operations"] == []

    analysis = (await send(admin, "database_analysis"))["result"]
    assert analysis["estimated"]["forecast"] == {"available": False, "reason": "not_enough_data",
                                                 "observed_days": 0}
    plan = (await send(admin, "maintenance_preview", {"action": "checkpoint"}))["result"]
    assert plan["requires_confirmation"] and not plan["deletes_data"]
    refused = await send(admin, "maintenance_run", {"action": "checkpoint"})
    assert refused["error"]["code"] == "confirmation_required"
    assert (await send(admin, "maintenance_run", {"action": "vacuum"}))["error"]["code"] == "invalid_request"
    done = await send(admin, "maintenance_run", {"action": "checkpoint", "confirm": True})
    assert done["result"]["result"]["complete"], done
    assert (await send(admin, "maintenance_run", {"action": "check_database"}))["result"]["result"]["ok"]
    async def backups_found():
        reply = await send(admin, "diagnostics_bundle", {"categories": ["backup"]})
        return reply["result"]["categories"]["backup"]["data"]["count"]

    before = await backups_found()
    backup = str(uuid4())
    assert (await send(admin, "backup_create", operation_id=backup, profile_id=profile))["success"]
    seen = (await send(admin, "operation_get", {"operation_id": backup}))["result"]
    assert seen["status"] == "succeeded" and seen["phase"] == "verifying", seen
    assert await backups_found() == before + 1  # a recheck of one area reads anew
    checked = (await send(admin, "maintenance_run", {"action": "check_backups"}))["result"]["result"]
    assert checked["verified"] >= 1 and checked["broken"] == [] and checked["unrecognised_files"] == 0, checked
    listed = (await send(admin, "operation_list"))["result"]["operations"]
    assert {"backup_create", "maintenance_run", "diagnostics_bundle"} <= {o["type"] for o in listed}
    assert await hass.config_entries.async_unload(entry.entry_id)


def test_an_unchanged_database_is_checked_once_and_a_migrated_one_twice():
    import sqlite3

    from custom_components.gewitterradar.monitored_areas.storage.schema import initialize_schema

    c = sqlite3.connect(":memory:", isolation_level=None)
    seen = []
    c.set_trace_callback(seen.append)
    initialize_schema(c, checked=True)  # new: everything is created, so it is checked here
    assert "PRAGMA quick_check" in seen
    seen.clear()
    initialize_schema(c, checked=True)
    assert "PRAGMA quick_check" not in seen
    initialize_schema(c)  # other callers keep the check
    assert "PRAGMA quick_check" in seen


def test_the_store_offer_is_reported_only_when_it_is_older_than_the_installation():
    from types import SimpleNamespace

    from custom_components.gewitterradar.monitored_areas.diagnosis_sources import store_offer

    def entity(latest, state="on", title="GewitterRadar"):
        return SimpleNamespace(state=state, attributes={"title": title, "latest_version": latest,
                                                        "installed_version": "v4.08"})

    assert store_offer([entity("v4.13")])["offered"] == "v4.13"
    assert store_offer([entity("v99.0")]) is None
    assert store_offer([entity("v4.13", state="off")]) is None  # skipped or up to date
    assert store_offer([entity("v1.0", title="Something else")]) is None


def test_damaged_and_unknown_backup_files_are_reported_and_kept(tmp_path):
    from custom_components.gewitterradar.monitored_areas import db_analysis

    broken = tmp_path / "monitored_areas-v12-broken.sqlite3"
    broken.write_bytes(b"not a database")
    (tmp_path / "leftover.tmp").write_bytes(b"x")
    found = db_analysis.check_backups(tmp_path)
    assert found == {"verified": 0, "broken": [broken.name], "unrecognised_files": 1, "removed": 0}
    assert broken.exists() and (tmp_path / "leftover.tmp").exists()
    assert db_analysis.check_backups(tmp_path / "missing")["verified"] == 0


def test_a_passive_checkpoint_does_not_wait_for_a_reader(tmp_path):
    import sqlite3
    import time

    from custom_components.gewitterradar.monitored_areas import db_analysis

    path = tmp_path / "x.sqlite3"
    writer = sqlite3.connect(path, isolation_level=None)
    writer.execute("PRAGMA journal_mode=WAL")
    writer.execute("CREATE TABLE t(x)")
    reader = sqlite3.connect(path, isolation_level=None)
    reader.execute("BEGIN")
    reader.execute("SELECT * FROM t").fetchall()
    writer.execute("INSERT INTO t VALUES (1)")
    began = time.monotonic()
    assert db_analysis.checkpoint(writer)["complete"] is False
    assert time.monotonic() - began < 1
    reader.execute("ROLLBACK")
    assert db_analysis.checkpoint(writer)["complete"] is True


def test_growth_is_forecast_only_from_at_least_a_week():
    import sqlite3

    from custom_components.gewitterradar.monitored_areas import db_analysis

    c = sqlite3.connect(":memory:")
    c.execute("CREATE TABLE lightning_reports(received_at INTEGER,origin TEXT)")
    now = 100 * db_analysis.DAY_US
    c.executemany("INSERT INTO lightning_reports VALUES (?,'live')",
                  [(now - n * db_analysis.DAY_US // 10,) for n in range(100)])
    forecast = db_analysis._forecast(c, now, 1000, 10**9)
    assert forecast["available"] and forecast["estimated"] and 9 <= forecast["reports_per_day"] <= 11
    assert 90_000 <= forecast["days_until_full"] <= 112_000
    assert not db_analysis._forecast(c, now - 5 * db_analysis.DAY_US, None, 1)["available"]


async def test_a_running_diagnosis_can_be_cancelled_between_categories(
    hass, hass_ws_client, hass_access_token, tmp_path
):
    assert await async_setup_component(hass, "websocket_api", {})
    assert await async_setup_component(hass, DOMAIN, {})
    hass.config.config_dir = str(tmp_path)
    entry = MockConfigEntry(domain=DOMAIN, title="GewitterRadar",
                            options={**DEFAULT_OPTIONS, CONF_MONITORED_AREAS_ENABLED: True})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    api = entry.runtime_data.monitored_areas.api
    gate, reached = asyncio.Event(), asyncio.Event()

    async def slow(_profile):
        reached.set()
        await gate.wait()
        return diagnosis.result("ready")

    async def later(_profile):
        return diagnosis.result("ready")

    api.hub.register("slow", "Slow", slow)
    api.hub.register("later", "Later", later)
    admin = await hass_ws_client(hass, hass_access_token)
    operation, prefix = str(uuid4()), "gewitterradar/monitored_areas/"
    await admin.send_json_auto_id({"type": prefix + "diagnostics_bundle", "schema": 1, "request": {
        "payload": {"categories": ["slow", "later"]}, "operation_id": operation}})
    await reached.wait()
    await admin.send_json_auto_id({"type": prefix + "operation_cancel", "schema": 1,
                                   "request": {"payload": {"operation_id": operation}}})
    assert (await admin.receive_json())["result"] == {"accepted": True}
    gate.set()
    bundle = (await admin.receive_json())["result"]
    assert bundle["completeness"]["cancelled"] and not bundle["completeness"]["complete"]
    await admin.send_json_auto_id({"type": prefix + "operation_get", "schema": 1,
                                   "request": {"payload": {"operation_id": operation}}})
    assert (await admin.receive_json())["result"]["status"] == "cancelled"

    # The client goes away while work is running: a new connection learns the outcome.
    gate.clear()
    reached.clear()
    second = str(uuid4())
    leaving = await hass_ws_client(hass, hass_access_token)
    await leaving.send_json_auto_id({"type": prefix + "diagnostics_bundle", "schema": 1, "request": {
        "payload": {"categories": ["slow"]}, "operation_id": second}})
    await reached.wait()
    await leaving.close()
    gate.set()
    for _ in range(50):
        await admin.send_json_auto_id({"type": prefix + "operation_get", "schema": 1,
                                       "request": {"payload": {"operation_id": second}}})
        status = (await admin.receive_json())["result"]["status"]
        if status != "running":
            break
        await asyncio.sleep(0.02)
    assert status in ("succeeded", "unknown"), status
    print("DISCONNECT", status)
    assert await hass.config_entries.async_unload(entry.entry_id)
