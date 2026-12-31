"""MA-042/043 (B3): planned once, checked again before sending, recorded, never an all-clear."""
import sqlite3
from datetime import datetime, timezone
from uuid import uuid4

import pytest
from homeassistant.exceptions import HomeAssistantError
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

from custom_components.gewitterradar.const import DEFAULT_OPTIONS, DOMAIN
from custom_components.gewitterradar.monitored_areas import activation
from custom_components.gewitterradar.monitored_areas import api as api_module
from custom_components.gewitterradar.monitored_areas import notifications as n
from custom_components.gewitterradar.monitored_areas.api import Api
from custom_components.gewitterradar.monitored_areas.capture import Capture, _now_us
from custom_components.gewitterradar.monitored_areas.event_store import EventStore
from custom_components.gewitterradar.monitored_areas.storage import capture_schema, recovery_tool
from custom_components.gewitterradar.monitored_areas.storage.backup import MigrationBlocked
from custom_components.gewitterradar.monitored_areas.storage.repositories import Repositories

from .test_ma_capture import (A, B, add_location, add_source, confirm_cutover, db, settle,  # noqa: F401
                              sql, strike)

MINUTE = 60_000_000
ALICE, BOB = str(uuid4()), str(uuid4())


class Vault:
    def __init__(self):
        self.owners = {"alice": {ALICE}, "bob": {BOB}}

    async def async_profile_belongs_to(self, user, profile):
        return profile in self.owners.get(user, set())


@pytest.fixture
async def env(hass, db):  # noqa: F811
    await EventStore(Repositories(db)).ensure_capture_schema(push=True)   # V11 exists only with push
    await confirm_cutover(db, "alice", ALICE)
    add_source(hass, A)
    location = await add_location(db, A, "Testort", linked=False)
    links = {}
    for user, profile in (("alice", ALICE), ("bob", BOB)):
        links[user] = str(uuid4())
        await sql(db, "INSERT INTO profile_links (link_id,location_id,ha_user_id,vault_profile_id) "
                      "VALUES (?,?,?,?)", (links[user], location, user, profile))
        await sql(db, "INSERT INTO profile_preferences (link_id) VALUES (?)", (links[user],))

    class Env:
        vault = Vault()
        inactive: set = set()
        targets = {("alice", "mobile_app:a"): ("phone_a", "ios"), ("bob", "mobile_app:b"): ("phone_b", "android")}
        sent_a = async_mock_service(hass, "notify", "phone_a")
        sent_b = async_mock_service(hass, "notify", "phone_b")

    env = Env()
    env.db, env.location, env.links = db, location, links

    async def active(user):
        return user not in env.inactive

    env.notifier = n.Notifier(hass, Repositories(db), vault=env.vault, user_active=active,
                              resolve_target=lambda user, key: env.targets.get((user, key)), clock=_now_us)

    async def prefs(user, *, target=True, **values):
        values = {"push_enabled": 1, **values}
        await sql(db, f"UPDATE profile_preferences SET {','.join(k + '=?' for k in values)} WHERE link_id=?",
                  (*values.values(), links[user]))
        if target:
            await sql(db, "INSERT OR IGNORE INTO notification_targets (link_id,target_key) VALUES (?,?)",
                      (links[user], f"mobile_app:{user[0]}"))

    async def rows(columns="kind,status"):
        return await sql(db, f"SELECT {columns} FROM notification_outbox ORDER BY created_at, kind, link_id")

    async def plan(function, *args):
        await Repositories(db)._write(lambda c: function(c, *args))

    async def capture():
        running = Capture(hass, Repositories(db), notifier=env.notifier)
        await running.async_start()
        await hass.async_block_till_done()
        await running.async_check()
        return running

    async def hit(running, point=A):
        strike(hass, point, when=datetime.now(timezone.utc).isoformat())
        await settle(hass, running)
        await hass.async_block_till_done()

    env.prefs, env.rows, env.plan, env.capture, env.hit, env.hass = prefs, rows, plan, capture, hit, hass
    return env


async def test_every_strike_follows_the_chosen_mode(env):
    await env.prefs("alice", notification_mode="both")
    await env.prefs("bob", notification_mode="storm")
    running = await env.capture()
    for _ in range(3):
        await env.hit(running)
    assert len(env.sent_a) == 3 and len(env.sent_b) == 1        # every strike / first only
    assert env.sent_a[0].data["title"] == "GewitterRadar · Testort"
    assert [c.data["message"].split(" ")[0] for c in env.sent_a] == ["Blitz", "Weiterer", "Weiterer"]
    assert [r[0] for r in await env.rows("kind")].count("first") == 2
    for _ in range(2):                                  # one strike reported by two source entities
        strike(env.hass, A, when="2030-01-01T00:00:00+00:00")
    await settle(env.hass, running)
    await env.hass.async_block_till_done()
    assert len(env.sent_a) == 4 and len(env.sent_b) == 1
    await running.async_stop()


@pytest.mark.parametrize("mode", ["strikes", "both", "storm"])
async def test_overlapping_sources_do_not_double_a_message(env, mode):
    await env.prefs("alice", notification_mode=mode)
    key = n.strike_key({"observed_at": 1, "strike_lat": A[0], "strike_lon": A[1], "replay_key": "x"})
    assert key == n.strike_key({"observed_at": 1, "strike_lat": A[0], "strike_lon": A[1], "replay_key": "y"})
    now = _now_us()
    await sql(env.db, "INSERT INTO alarm_windows (window_id,link_id,started_at,last_event_at) VALUES (?,?,?,?)",
              (str(uuid4()), env.links["alice"], now, now))
    for _ in range(3):
        await env.plan(n.plan_strike, env.location, now, key, 100.0)
    await env.notifier.async_process()
    assert len(env.sent_a) == 1


async def test_overload_is_held_back_recorded_and_announced(env, monkeypatch):
    monkeypatch.setattr(n, "STRIKE_LIMIT", 2)
    await env.prefs("alice", notification_mode="strikes")
    now = _now_us()
    await sql(env.db, "INSERT INTO alarm_windows (window_id,link_id,started_at,last_event_at) VALUES (?,?,?,?)",
              (str(uuid4()), env.links["alice"], now, now))
    for number in range(5):
        await env.plan(n.plan_strike, env.location, now + number, str(number), 100.0)
    await env.notifier.async_process()
    assert len(env.sent_a) == 2 and "3 weitere Blitzmeldungen wurden nicht gesendet" in env.sent_a[0].data["message"]
    assert (await env.notifier.summary())["held_back"] == 3
    await env.plan(n.plan_strike, env.location, now + 61_000_000, "later", 100.0)
    await env.notifier.async_process()
    assert "nicht gesendet" not in env.sent_a[2].data["message"]      # announced once


async def test_disabled_profile_and_strikes_outside_the_alarm_radius_send_nothing(env, hass):
    await env.prefs("alice", push_enabled=0)
    await env.prefs("bob", target=False)                         # enabled but no device
    add_source(hass, B)
    await add_location(env.db, B, "Weit", radius=1000, linked=False)
    running = await env.capture()
    await env.hit(running)
    await env.hit(running, B)
    assert await env.rows() == [] and env.sent_a == env.sent_b == []
    await env.prefs("alice")
    await env.hit(running, (A[0] + 0.3, A[1]))                   # ~33 km, radius 10 km
    assert await env.rows() == []
    await running.async_stop()


@pytest.mark.parametrize("change,reason", [
    ("device", "no_usable_target"), ("user", "user_inactive"), ("profile", "profile_not_verified"),
    ("off", "push_disabled"), ("paused", "not_monitored"), ("archived", "link_archived"),
    ("unselected", "target_removed"), ("mode", "mode_changed"), ("radius", "outside_radius"),
    ("window", "window_closed")])
async def test_everything_is_checked_again_before_sending(env, change, reason):
    await env.prefs("alice", notification_mode="storm")
    now, window_id = _now_us(), str(uuid4())
    await sql(env.db, "INSERT INTO alarm_windows (window_id,link_id,started_at,last_event_at) VALUES (?,?,?,?)",
              (window_id, env.links["alice"], now, now))
    await env.plan(lambda c: n._add(c, env.links["alice"], "first", "first:x", now, window_id=window_id,
                                    detail={"distance_m": 500}))
    if change == "unselected":
        await sql(env.db, "DELETE FROM notification_targets")
    elif change == "mode":
        await env.prefs("alice", notification_mode="strikes")
    elif change == "radius":
        await sql(env.db, "UPDATE locations SET alarm_radius_linked=0, alarm_radius_m=100")
    elif change == "window":
        await sql(env.db, "UPDATE alarm_windows SET status='closed', closed_at=?", (now,))
    elif change == "device":
        env.targets.clear()
    elif change == "user":
        env.inactive.add("alice")
    elif change == "profile":
        env.vault.owners.clear()
    elif change == "off":
        await env.prefs("alice", push_enabled=0)
    elif change == "paused":
        await sql(env.db, "UPDATE locations SET paused=1")
    else:
        await sql(env.db, "INSERT INTO archived_profile_links (link_id,archived_at) VALUES (?,?)",
                  (env.links["alice"], _now_us()))
    await env.notifier.async_process()
    assert env.sent_a == []
    assert await env.rows("status, json_extract(detail_json,'$.reason')") == [("skipped", reason)]


@pytest.mark.parametrize("error,status,reason", [
    (HomeAssistantError("push server down"), "failed", "HomeAssistantError"), (TimeoutError(), "unknown", "timeout")])
async def test_failed_or_unclear_delivery_is_recorded_and_never_retried(env, hass, error, status, reason):
    await env.prefs("alice")
    calls = []

    async def broken(call):
        calls.append(call)
        raise error

    hass.services.async_register("notify", "phone_a", broken)
    await env.plan(n._add, env.links["alice"], "first", "first:x", _now_us())
    await env.notifier.async_process()
    await env.notifier.async_process()
    assert len(calls) == 1 and env.notifier.failures == 1
    assert await env.rows("status, json_extract(detail_json,'$.reason')") == [(status, reason)]


async def test_restart_and_stale_messages_are_not_sent_later(env):
    await env.prefs("alice")
    await env.plan(n._add, env.links["alice"], "first", "first:x", _now_us())
    await sql(env.db, "UPDATE notification_outbox SET status='sending'")     # stopped in the middle
    await env.plan(n._add, env.links["alice"], "first", "first:y", _now_us() - 6 * MINUTE)
    await env.notifier.async_start()
    await env.notifier.async_process()
    assert env.sent_a == []
    assert sorted(await env.rows("status, json_extract(detail_json,'$.reason')")) == [
        ("skipped", "stale"), ("unknown", "interrupted")]


async def test_database_failure_sends_no_strike_message_but_one_warning(env, monkeypatch):
    await env.prefs("alice", status_push=1)
    await env.prefs("bob")                                           # no status messages wanted
    await env.plan(n._add, env.links["alice"], "first", "first:x", _now_us())
    await env.notifier.remember_recipients()
    original = env.notifier._repo._write

    async def fail(operation):
        raise RuntimeError("disk")

    monkeypatch.setattr(env.notifier._repo, "_write", fail)
    await env.notifier.async_process()
    assert env.sent_a == [] and env.notifier.failures == 1
    await env.notifier.warn_storage()
    await env.notifier.warn_storage()
    assert [c.data["message"] for c in env.sent_a] == [n.STORAGE_WARNING] and env.sent_b == []
    monkeypatch.setattr(env.notifier._repo, "_write", original)
    await env.notifier.async_process()
    assert len(env.sent_a) == 2


async def test_storage_warning_only_after_five_minutes(env):
    await env.prefs("alice", status_push=1)
    running = await env.capture()
    running._write_failed = True
    now = _now_us()
    await running._watch_storage(now)
    assert env.sent_a == []
    await running._watch_storage(now + 6 * MINUTE)
    assert len(env.sent_a) == 1
    running._write_failed = False
    await running.async_stop()


async def window(env, user, *, status="closed", gap=0, announced="accepted"):
    now, window_id = _now_us(), str(uuid4())
    await sql(env.db, "INSERT INTO alarm_windows (window_id,link_id,started_at,last_event_at,status,closed_at,"
                      "gap_seen) VALUES (?,?,?,?,?,?,?)",
              (window_id, env.links[user], now - 20 * MINUTE, now - 16 * MINUTE, status,
               now if status == "closed" else None, gap))
    if announced:
        await env.plan(lambda c: n._add(c, env.links[user], "first", f"first:{window_id}", now - 20 * MINUTE,
                                        window_id=window_id))
        await sql(env.db, "UPDATE notification_outbox SET status=? WHERE window_id=?", (announced, window_id))


@pytest.mark.parametrize("kwargs,expected", [
    ({}, 1), ({"gap": 1}, 0), ({"status": "interrupted"}, 0), ({"announced": "failed"}, 0),
    ({"announced": None}, 0)])
async def test_closing_message_only_for_an_announced_window_without_gap(env, kwargs, expected):
    await env.prefs("alice", closure_enabled=1, critical_enabled=1)
    await window(env, "alice", **kwargs)
    await env.plan(n.plan_closures, _now_us())
    await env.plan(n.plan_closures, _now_us())
    await env.notifier.async_process()
    assert len(env.sent_a) == expected
    if expected:
        assert "keine Entwarnung" in env.sent_a[0].data["message"]
        assert "data" not in env.sent_a[0].data                   # never critical


async def test_source_status_after_five_confirmed_minutes_only(env):
    await env.prefs("alice", status_push=1)
    await env.prefs("bob")
    now = _now_us()
    await sql(env.db, "INSERT INTO source_gaps (gap_id,source_key,location_id,started_at,cause) "
                      "VALUES (?,?,?,?,?)", (str(uuid4()), "blitzortung", env.location, now - 9 * MINUTE,
                                             "source_unavailable"))
    await env.plan(n.plan_source, {env.location: now - 4 * MINUTE}, [], now)
    await env.plan(n.plan_source, {}, [env.location], now)        # silence while connected is nothing
    assert await env.rows() == []
    for _ in range(2):
        await env.plan(n.plan_source, {env.location: now - 6 * MINUTE}, [], now)
    await env.notifier.async_process()
    assert len(env.sent_a) == 1 and env.sent_b == []
    await env.plan(n.plan_source, {}, [env.location], now)        # gap still open: nothing
    await sql(env.db, "UPDATE source_gaps SET ended_at=?", (now,))
    for _ in range(2):
        await env.plan(n.plan_source, {}, [env.location], now)
    await env.notifier.async_process()
    assert len(env.sent_a) == 2 and "nicht belegt" in env.sent_a[1].data["message"]


async def test_critical_data_matches_the_platform(env):
    await env.prefs("alice", critical_enabled=1)
    await env.prefs("bob", critical_enabled=1)
    for user in ("alice", "bob"):
        await env.plan(n._add, env.links[user], "first", "first:x", _now_us())
    await env.notifier.async_process()
    assert env.sent_a[0].data["data"]["push"]["sound"]["critical"] == 1
    assert env.sent_b[0].data["data"] == {"ttl": 0, "priority": "high", "channel": "alarm_stream"}


async def test_test_alarm(env):
    api = Api(env.db, env.vault)
    await env.prefs("alice")

    async def call(user, profile, link, request_id):
        return await api.dispatch(actor_user_id=user, is_admin=True, op="notification_test", request={
            "profile_id": profile, "payload": {"link_id": link}, "request_id": request_id})

    async def refused(awaitable, code):
        with pytest.raises(Exception) as caught:
            await awaitable
        assert api_module._stable_code(caught.value) == code

    await refused(call("alice", ALICE, env.links["alice"], str(uuid4())), "sending_disabled")
    api.notifier = env.notifier
    await refused(call("alice", ALICE, env.links["bob"], str(uuid4())), "not_found")
    request_id = str(uuid4())
    result = await call("alice", ALICE, env.links["alice"], request_id)
    assert result == {"status": "accepted", "reason": None, "accepted": 1, "targets": 1}
    assert (await call("alice", ALICE, env.links["alice"], request_id))["status"] == "accepted"
    await refused(call("alice", ALICE, env.links["alice"], str(uuid4())), "too_soon")
    assert len(env.sent_a) == 1 and env.sent_b == []
    assert env.sent_a[0].data["message"].startswith("Probealarm")
    seen = await api.dispatch(actor_user_id="alice", is_admin=False, op="notification_settings_get", request={
        "profile_id": ALICE, "payload": {"location_id": env.location}})
    assert seen["push_limit"] == 30 and seen["usage"]["held_back_24h"] == 0


@pytest.mark.parametrize("push", [False, True])
async def test_sending_needs_its_own_switch(hass, tmp_path, push):
    hass.config.config_dir = str(tmp_path)
    entry = MockConfigEntry(domain=DOMAIN, title="Gewitterradar", options={
        **DEFAULT_OPTIONS, "monitored_areas_enabled": True, "monitored_areas_capture_enabled": True,
        "monitored_areas_push_enabled": push})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    runtime = entry.runtime_data.monitored_areas
    assert (runtime.capture.notifier is not None) is push
    assert (runtime.api.notifier is not None) is push
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


async def schema(runtime):
    return await runtime.database.async_execute(
        lambda c: c.execute("PRAGMA user_version").fetchone()[0], kind="read")


async def setup_entry(hass, tmp_path, **options):
    hass.config.config_dir = str(tmp_path)
    entry = MockConfigEntry(domain=DOMAIN, title="Gewitterradar", options={
        **DEFAULT_OPTIONS, "monitored_areas_enabled": True, **options})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


async def test_switches_start_off_and_say_why_they_cannot_be_used(hass, tmp_path):
    entry = await setup_entry(hass, tmp_path)
    state = await activation.async_state(hass, entry)
    assert not state["capture_requested"] and not state["push_requested"]
    assert state["capture_blockers"] == ["migration_required", "source_missing"]
    assert state["push_blockers"] == ["capture_off"]
    assert (await activation.async_set(hass, "capture", True))[0] == "migration_required"
    assert (await activation.async_set(hass, "push", True))[0] == "capture_off"
    assert "monitored_areas_capture_enabled" not in entry.options


async def test_switches_reload_without_restart_and_never_enable_profiles(hass, tmp_path):
    entry = await setup_entry(hass, tmp_path)
    await confirm_cutover(entry.runtime_data.monitored_areas.database, "alice", ALICE)
    add_source(hass, A)
    version = lambda: schema(entry.runtime_data.monitored_areas)  # noqa: E731
    assert await version() == 9                                   # nothing migrates by itself

    error, state = await activation.async_set(hass, "capture", True)
    assert error is None and state["capture_running"] and not state["push_running"]
    assert await version() == 10                                  # push off: no V11

    error, state = await activation.async_set(hass, "push", True)
    assert error is None and state["push_running"] and state["schema_version"] == 11
    assert state["deliveries"]["accepted"] == 0

    error, state = await activation.async_set(hass, "capture", False)
    assert error is None and not state["capture_running"] and not state["push_requested"]
    assert await version() == 11                                  # nothing is migrated back

    error, state = await activation.async_set(hass, "capture", True)
    assert state["capture_running"] and not state["push_running"]  # push stays off
    database = entry.runtime_data.monitored_areas.database
    assert await sql(database, "SELECT count(*) FROM profile_preferences WHERE push_enabled=1") == [(0,)]
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


async def test_blocked_v11_migration_keeps_capture_running_and_reverts_the_switch(hass, tmp_path, monkeypatch):
    entry = await setup_entry(hass, tmp_path)
    await confirm_cutover(entry.runtime_data.monitored_areas.database, "alice", ALICE)
    add_source(hass, A)
    assert (await activation.async_set(hass, "capture", True))[0] is None
    real = capture_schema.create_backup

    def no_space(*args, **kwargs):
        raise MigrationBlocked("insufficient_space")

    monkeypatch.setattr(capture_schema, "create_backup", no_space)
    error, state = await activation.async_set(hass, "push", True)
    assert error == "insufficient_space"
    assert state["capture_running"] and not state["push_requested"] and state["schema_version"] == 10
    monkeypatch.setattr(capture_schema, "create_backup", real)
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


async def test_switch_commands_are_for_administrators(hass, tmp_path, hass_ws_client, hass_read_only_access_token):
    entry = await setup_entry(hass, tmp_path)
    client = await hass_ws_client(hass, hass_read_only_access_token)
    for message in ({"type": "gewitterradar/monitored_areas_activation"},
                    {"type": "gewitterradar/monitored_areas_activation_set", "function": "capture", "enabled": True}):
        await client.send_json_auto_id(message)
        answer = await client.receive_json()
        assert answer["success"] is False and answer["error"]["code"] == "unauthorized"
    assert "monitored_areas_capture_enabled" not in entry.options
    admin = await hass_ws_client(hass)
    await admin.send_json_auto_id({"type": "gewitterradar/monitored_areas_activation"})
    answer = await admin.receive_json()
    assert answer["success"] and answer["result"]["capture_running"] is False


async def test_v10_and_v11_backup_restore_and_older_code(tmp_path, db):  # noqa: F811
    """A real rollback: V11 is left untouched by V10 code; the verified backup restores V10."""
    store = EventStore(Repositories(db))
    await store.ensure_capture_schema()
    assert await store.ensure_capture_schema() is None
    backup = await store.ensure_capture_schema(push=True)
    assert backup.name.startswith("monitored_areas-v10-")
    assert await store.ensure_capture_schema() is None             # push off again: stays V11
    path, config = db._path, db._root
    await db.async_stop()
    recovery_tool.restore(config, backup.name)
    with sqlite3.connect(path) as conn:
        assert conn.execute("PRAGMA user_version").fetchone()[0] == 10
        assert conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    assert list((path.parent / "backups").glob("replaced-*.sqlite3"))


async def open_window(env, user):
    now = _now_us()
    await sql(env.db, "INSERT INTO alarm_windows (window_id,link_id,started_at,last_event_at) VALUES (?,?,?,?)",
              (str(uuid4()), env.links[user], now, now))
    return now


async def burst(env, now, numbers):
    for number in numbers:
        await env.plan(n.plan_strike, env.location, now + number, str(number), 100.0)


def reasons(env):
    return env.rows("status, json_extract(detail_json,'$.reason'), count(*) OVER "
                    "(PARTITION BY status, json_extract(detail_json,'$.reason'))")


async def counted(env):
    return {(status, reason): number for status, reason, number in await reasons(env)}


async def test_exactly_thirty_go_out_and_the_thirty_first_is_held_back(env, caplog):
    assert n.STRIKE_LIMIT == 30
    await env.prefs("alice", notification_mode="strikes")
    now = await open_window(env, "alice")
    await burst(env, now, range(30))
    assert await counted(env) == {("pending", None): 30}
    await burst(env, now, range(30, 33))
    assert await counted(env) == {("pending", None): 30, ("skipped", "overload"): 3}
    assert caplog.text.count("sending limit of 30") == 1                  # said once, not per strike
    await env.notifier.async_process()
    await env.notifier.async_process()
    assert len(env.sent_a) == 30                                          # no later flood
    summary = await env.notifier.summary()
    assert summary["strikes"] == {"qualified": 33, "accepted": 30, "held_back": 3, "failed": 0,
                                  "unknown": 0, "pending": 0, "not_sent_other": 0}
    assert summary["limit_per_minute"] == 30 and summary["last_limit_at"] == now + 32


async def test_limit_survives_a_restart_and_counts_each_profile_alone(env, hass):
    await env.prefs("alice", notification_mode="strikes")
    await env.prefs("bob", notification_mode="strikes")
    now = await open_window(env, "alice")
    await open_window(env, "bob")
    await burst(env, now, range(30))
    await env.notifier.async_process()
    assert len(env.sent_a) == len(env.sent_b) == 30                       # one limit per profile
    restarted = n.Notifier(hass, Repositories(env.db), vault=env.vault, user_active=env.notifier._user_active,
                           resolve_target=env.notifier._resolve, clock=_now_us)
    await restarted.async_start()
    await burst(env, now, range(30, 31))
    await restarted.async_process()
    assert len(env.sent_a) == len(env.sent_b) == 30
    assert await counted(env) == {("accepted", None): 60, ("skipped", "overload"): 2}
    usage = await restarted.usage(env.links["alice"], ["mobile_app:a", "mobile_app:b"])
    assert usage == {"attempts_today": {"mobile_app:a": 30, "mobile_app:b": 30}, "held_back_24h": 1}


async def test_configured_limit_and_strikes_are_recorded_regardless(env):
    env.notifier.limit = 5
    await env.prefs("alice", notification_mode="strikes")
    running = await env.capture()
    for _ in range(8):
        await env.hit(running)
    assert len(env.sent_a) == 5
    assert await sql(env.db, "SELECT count(*) FROM lightning_reports WHERE location_id=?",
                     (env.location,)) == [(8,)]
    assert (await env.notifier.summary())["strikes"]["held_back"] == 3
    await running.async_stop()


async def test_a_slow_service_leaves_no_backlog(env):
    await env.prefs("alice", notification_mode="strikes")
    now = await open_window(env, "alice")
    await burst(env, now - 61_000_000, range(10))                         # waited longer than a minute
    await env.notifier.async_process()
    assert env.sent_a == []
    assert await counted(env) == {("skipped", "stale"): 10}


async def test_critical_only_for_the_first_message_of_an_alarm(env):
    await env.prefs("alice", notification_mode="strikes", critical_enabled=1)
    now = await open_window(env, "alice")
    await burst(env, now, range(3))
    await env.notifier.async_process()
    assert ["data" in c.data for c in env.sent_a] == [True, False, False]


async def test_companion_rate_limit_is_recorded_and_not_retried(env, hass):
    await env.prefs("alice")
    calls = []

    async def limited(call):
        calls.append(call)
        raise HomeAssistantError(translation_domain="mobile_app",
                                 translation_key="rate_limit_exceeded_sending_notification",
                                 translation_placeholders={"device_name": "x"})

    hass.services.async_register("notify", "phone_a", limited)
    await env.plan(n._add, env.links["alice"], "first", "first:x", _now_us())
    await env.notifier.async_process()
    await env.notifier.async_process()
    assert len(calls) == 1
    assert await env.rows("status, json_extract(detail_json,'$.reason')") == [("failed", "rate_limit")]


async def test_limit_is_an_admin_setting_that_applies_after_reload(hass, tmp_path, hass_ws_client,
                                                                   hass_read_only_access_token):
    entry = await setup_entry(hass, tmp_path)
    assert (await activation.async_state(hass, entry))["push_limit"] == 30
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json_auto_id({"type": "gewitterradar/monitored_areas_activation_limit", "value": 10})
    assert (await client.receive_json())["error"]["code"] == "unauthorized"
    admin = await hass_ws_client(hass)
    await admin.send_json_auto_id({"type": "gewitterradar/monitored_areas_activation_limit", "value": 1000})
    assert (await admin.receive_json())["success"] is False
    await confirm_cutover(entry.runtime_data.monitored_areas.database, "alice", ALICE)
    add_source(hass, A)
    assert (await activation.async_set(hass, "capture", True))[0] is None
    assert (await activation.async_set(hass, "push", True))[0] is None
    error, state = await activation.async_set_limit(hass, 10)
    assert error is None and state["push_limit"] == 10 and state["deliveries"]["limit_per_minute"] == 10
    assert entry.runtime_data.monitored_areas.api.push_limit == 10
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
