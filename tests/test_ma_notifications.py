"""MA-040/041 (B2): notify target selection, own settings and honest source status."""
from uuid import uuid4

import pytest
from homeassistant.config_entries import ConfigEntryState
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

from custom_components.gewitterradar.const import DEFAULT_OPTIONS, DOMAIN
from custom_components.gewitterradar.monitored_areas import api as api_module
from custom_components.gewitterradar.monitored_areas import notify_targets
from custom_components.gewitterradar.monitored_areas.api import Api
from custom_components.gewitterradar.monitored_areas.source_status import source_status
from custom_components.gewitterradar.monitored_areas.sources import Source

from .test_ma_capture import A, add_location, add_source, db, settle, sql, started, strike  # noqa: F401


SETTINGS = ("push_enabled", "critical_enabled", "notification_mode", "closure_enabled",
            "quiet_minutes", "status_push")
DEFAULTS = {"push_enabled": 0, "critical_enabled": 0, "notification_mode": "both", "closure_enabled": 0,
            "quiet_minutes": 15, "status_push": 0}


class Vault:
    def __init__(self, owners):
        self.owners = owners

    async def async_profile_belongs_to(self, user, profile):
        return profile in self.owners.get(user, set())


def device(key, name, critical=True):
    return {"key": key, "name": name, "critical_supported": critical}


ALICE, BOB, ALICE_2 = str(uuid4()), str(uuid4()), str(uuid4())
DEVICES = {"alice": [device("mobile_app:a1", "Phone A"), device("mobile_app:a2", "Tablet A", False)],
           "bob": [device("mobile_app:b1", "Phone B")]}


@pytest.fixture
async def env(db):  # noqa: F811
    devices = {user: list(items) for user, items in DEVICES.items()}
    api = Api(db, Vault({"alice": {ALICE, ALICE_2}, "bob": {BOB}}),
              list_notify_targets=lambda user: devices.get(user, []),
              read_source_status=lambda location: {"connection": "unknown"})
    location = await add_location(db, A, user="alice", profile=ALICE)
    await sql(db, "INSERT INTO profile_links (link_id,location_id,ha_user_id,vault_profile_id) VALUES (?,?,?,?)",
              (str(uuid4()), location, "bob", BOB))
    await sql(db, "INSERT INTO profile_preferences (link_id) SELECT link_id FROM profile_links WHERE ha_user_id='bob'")

    async def call(user, op, payload, *, profile=None, revision=None, admin=False, request_id=None):
        request = {"profile_id": profile or (ALICE if user == "alice" else BOB), "payload": payload}
        if revision is not None:
            request["expected_revision"] = revision
            request["request_id"] = request_id or str(uuid4())
        return await api.dispatch(actor_user_id=user, is_admin=admin, op=op, request=request)

    async def get(user, **kwargs):
        return await call(user, "notification_settings_get", {"location_id": location}, **kwargs)

    async def choose(user, keys, *, request_id=None, admin=False, **patch):
        current = await get(user)
        pref = current["preferences"]
        settings = {key: pref[key] for key in SETTINGS}
        settings.update(patch)
        return await call(user, "notification_settings_set",
                          {"link_id": current["link_id"], "targets": keys, "settings": settings},
                          revision=pref["revision"], request_id=request_id, admin=admin)

    return type("Env", (), dict(db=db, api=api, devices=devices, location=location,
                                call=staticmethod(call), get=staticmethod(get), choose=staticmethod(choose)))


async def rejected(awaitable, code):
    """The code a websocket client would receive."""
    with pytest.raises(Exception) as caught:
        await awaitable
    assert api_module._stable_code(caught.value) == code


async def test_nothing_is_preselected_or_enabled(env):
    for user in ("alice", "bob"):
        state = await env.get(user)
        assert state["targets"]["selected"] == [] and state["sending_enabled"] is False
        assert state["preferences"]["push_enabled"] == 0 and state["preferences"]["quiet_minutes"] == 15
        assert state["targets"]["push_effective"] is False
        assert [t["key"] for t in state["targets"]["available"]] == [t["key"] for t in DEVICES[user]]


async def test_shared_location_keeps_individual_devices_and_settings(env):
    await env.choose("alice", ["mobile_app:a1", "mobile_app:a2"], push_enabled=1, notification_mode="storm",
                     closure_enabled=1, quiet_minutes=45, critical_enabled=1, status_push=1)
    await env.choose("bob", ["mobile_app:b1"])
    alice, bob = await env.get("alice"), await env.get("bob")
    assert [t["key"] for t in alice["targets"]["selected"]] == ["mobile_app:a1", "mobile_app:a2"]
    assert [t["key"] for t in bob["targets"]["selected"]] == ["mobile_app:b1"]
    assert alice["targets"]["push_effective"] and alice["targets"]["critical_effective"]
    assert (bob["preferences"]["push_enabled"], bob["preferences"]["quiet_minutes"]) == (0, 15)
    shared = await sql(env.db, "SELECT revision,record_radius_m,record_enabled,paused FROM locations")
    assert shared == [(1, 10000, 1, 0)]                  # personal settings leave the location alone


@pytest.mark.parametrize("admin", [False, True])
async def test_foreign_targets_and_links_are_refused(env, admin):
    await rejected(env.choose("alice", ["mobile_app:b1"], admin=admin), "target_not_allowed")
    await rejected(env.choose("alice", ["notify.all"], admin=admin), "target_not_allowed")
    bobs = await env.get("bob")
    await rejected(env.call("alice", "notification_settings_set",
                            {"link_id": bobs["link_id"], "targets": [], "settings": DEFAULTS},
                            revision=1, admin=admin), "not_found")
    await rejected(env.call("alice", "preferences_update", {"link_id": bobs["link_id"], "push_enabled": 1},
                            revision=1, admin=admin), "not_found")
    await rejected(env.get("alice", profile=BOB, admin=admin), "profile_not_found")
    assert await sql(env.db, "SELECT count(*) FROM notification_targets") == [(0,)]


async def test_invalid_input(env):
    for keys in (["mobile_app:a1", "mobile_app:a1"], [f"mobile_app:{i}" for i in range(11)], [1], "mobile_app:a1"):
        await rejected(env.choose("alice", keys), "invalid_request")


@pytest.mark.parametrize("keys,patch,code", [
    (["mobile_app:a2", "mobile_app:b1"], {"push_enabled": 1}, "target_not_allowed"),
    (["mobile_app:a2"], {"push_enabled": 1, "quiet_minutes": 17}, "invalid_request"),
    (["mobile_app:a2"], {"quiet_minutes": 65}, "invalid_request"),
    (["mobile_app:a2"], {"quiet_minutes": "30"}, "invalid_request"),
    (["mobile_app:a2"], {"notification_mode": "everything"}, "invalid_request"),
    (["mobile_app:a2"], {"push_enabled": True}, "invalid_request"),
    (["mobile_app:a2"], {"status_push": 2}, "invalid_request"),
    ([], {"push_enabled": 1}, "target_required"),
])
async def test_a_refused_save_changes_neither_devices_nor_settings(env, keys, patch, code):
    await env.choose("alice", ["mobile_app:a1"], quiet_minutes=30)
    before = await env.get("alice")
    await rejected(env.choose("alice", keys, **patch), code)
    assert await env.get("alice") == before


async def test_failure_while_writing_rolls_everything_back(env, monkeypatch):
    await env.choose("alice", ["mobile_app:a1"], quiet_minutes=30)
    before = await env.get("alice")
    insert = api_module.sql._insert
    calls = []

    def fail_on_second(c, table, data):
        calls.append(table)
        if len(calls) == 2:
            raise RuntimeError("disk")
        return insert(c, table, data)

    monkeypatch.setattr(api_module.sql, "_insert", fail_on_second)
    with pytest.raises(Exception):
        await env.choose("alice", ["mobile_app:a1", "mobile_app:a2"], push_enabled=1, quiet_minutes=50)
    monkeypatch.setattr(api_module.sql, "_insert", insert)
    assert await env.get("alice") == before


async def test_two_sessions_cannot_overwrite_each_other(env):
    first, second = await env.get("alice"), await env.get("alice")

    def save(state, keys, quiet):
        return env.call("alice", "notification_settings_set",
                        {"link_id": state["link_id"], "targets": keys,
                         "settings": {**DEFAULTS, "push_enabled": 1, "quiet_minutes": quiet}},
                        revision=state["preferences"]["revision"])

    await save(first, ["mobile_app:a1"], 20)
    await rejected(save(second, ["mobile_app:a2"], 55), "revision_conflict")
    after = await env.get("alice")
    assert [t["key"] for t in after["targets"]["selected"]] == ["mobile_app:a1"]
    assert after["preferences"]["quiet_minutes"] == 20


async def test_removed_device_is_marked_kept_and_not_reusable_elsewhere(env):
    await env.choose("alice", ["mobile_app:a1", "mobile_app:a2"])
    env.devices["alice"] = [env.devices["alice"][1]]
    state = await env.get("alice")
    assert [(t["key"], t["available"]) for t in state["targets"]["selected"]] == [
        ("mobile_app:a1", False), ("mobile_app:a2", True)]
    await env.choose("alice", ["mobile_app:a1", "mobile_app:a2"])       # existing selection survives
    assert await sql(env.db, "SELECT target_key,verified_state FROM notification_targets ORDER BY 1") == [
        ("mobile_app:a1", "unavailable"), ("mobile_app:a2", "verified")]
    await env.choose("alice", [])
    await rejected(env.choose("alice", ["mobile_app:a1"]), "target_not_allowed")


async def test_profile_switch_persistence_and_replay(env):
    request_id = str(uuid4())
    first = await env.choose("alice", ["mobile_app:a1"], request_id=request_id)
    await rejected(env.get("alice", profile=ALICE_2), "not_found")     # other profile, no link
    await env.db.async_stop()
    await env.db.async_start()
    assert [t["key"] for t in (await env.get("alice"))["targets"]["selected"]] == ["mobile_app:a1"]
    state = await env.get("alice")
    payload = {"link_id": state["link_id"], "targets": ["mobile_app:a1"], "settings": DEFAULTS}
    again = await env.call("alice", "notification_settings_set", payload, revision=1, request_id=request_id)
    assert again == first
    await rejected(env.call("alice", "notification_settings_set", payload, revision=1), "revision_conflict")


def mobile(hass, entry_id, user, name, *, push=True, state=ConfigEntryState.LOADED, os_name="Android"):
    webhook = f"hook-{entry_id}"
    entry = MockConfigEntry(domain="mobile_app", entry_id=entry_id, title=name, data={
        "user_id": user, "device_name": name, "webhook_id": webhook, "os_name": os_name,
        "app_data": {"push_token": "t", "push_url": "https://example.invalid"} if push else {}})
    entry.add_to_hass(hass)
    entry.mock_state(hass, state)
    return webhook, entry


async def test_listing_offers_only_own_usable_mobile_apps(hass, monkeypatch):
    from homeassistant.components.mobile_app import util
    hooks = {}
    for args, kwargs in ((("own", "alice", "Own"), {}), (("other", "bob", "Other"), {}),
                         (("nopush", "alice", "No push"), {"push": False}),
                         (("off", "alice", "Unloaded"), {"state": ConfigEntryState.NOT_LOADED}),
                         (("nosvc", "alice", "No service"), {})):
        webhook, entry = mobile(hass, *args, **kwargs)
        hooks[webhook] = entry
    hass.data["mobile_app"] = {"config_entries": hooks}
    sent = async_mock_service(hass, "notify", "mobile_app_own")
    async_mock_service(hass, "notify", "mobile_app_other")
    async_mock_service(hass, "notify", "everyone")
    monkeypatch.setattr(util, "get_notify_service",
                        lambda hass, hook: None if hook == "hook-nosvc" else "mobile_app_" + hook[5:])
    assert notify_targets.list_targets(hass, "alice") == [
        {"key": "mobile_app:own", "name": "Own", "critical_supported": True}]
    assert notify_targets.list_targets(hass, "") == []
    assert sent == []


def test_source_states_stay_separate():
    covering = dict(lat=A[0], lon=A[1], radius_km=200.0, max_tracked=100)
    up, down = Source("a", True, True, **covering), Source("a", True, False, **covering)
    for sources, connection in (([up], "connected"), ([down], "disturbed"), ([Source("a", False)], "disturbed"),
                                ([Source("a", True)], "unknown"), ([], "unknown")):
        status = source_status(sources, *A, 1000)
        assert status["connection"] == connection
        assert status["data_coverage_proven"] is False and status["reception_proven"] is False
    proven = source_status([up], *A, 1000, 123)
    assert proven["reception_proven"] and proven["last_reception_at"] == 123
    assert source_status([up], 50.0, 9.0, 1000)["area_status"] == "not_covered"


async def test_reception_proof_needs_a_strike_and_ends_with_a_disconnect(hass, db):  # noqa: F811
    from custom_components.gewitterradar.monitored_areas import capture as module
    from homeassistant.helpers.dispatcher import async_dispatcher_send
    from .test_ma_capture import confirm_cutover
    await confirm_cutover(db)
    add_source(hass, A)
    await add_location(db, A)
    capture = await started(hass, db)
    assert capture.last_reception_at is None              # silence proves nothing either way
    strike(hass, A)
    await settle(hass, capture)
    assert capture.last_reception_at is not None
    async_dispatcher_send(hass, module.SOURCE_DISCONNECTED)
    await hass.async_block_till_done()
    assert capture.last_reception_at is None
    await capture.async_stop()


@pytest.mark.parametrize("enabled", [False, True])
async def test_websocket_respects_feature_flag_and_sends_nothing(hass, hass_ws_client, hass_admin_user,
                                                                 tmp_path, monkeypatch, enabled):
    hass.config.config_dir = str(tmp_path)
    notify = async_mock_service(hass, "notify", "mobile_app_phone")
    entry = MockConfigEntry(domain=DOMAIN, title="Gewitterradar",
                            options={**DEFAULT_OPTIONS, "monitored_areas_enabled": enabled})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    owners = Vault({hass_admin_user.id: {ALICE}})
    if enabled:                                              # the integration's own vault object
        monkeypatch.setattr(hass.data["gewitterradar_settings_vault"], "async_profile_belongs_to",
                            owners.async_profile_belongs_to)
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": "gewitterradar/monitored_areas/notification_settings_get",
                            "schema": 1, "request": {"profile_id": ALICE, "payload": {"location_id": str(uuid4())}}})
    reply = await client.receive_json()
    assert reply["success"] is False
    assert reply["error"]["code"] == ("not_found" if enabled else "unknown_command")
    if enabled:                                              # switched off again: refused
        hass.config_entries.async_update_entry(entry, options={**DEFAULT_OPTIONS,
                                                               "monitored_areas_enabled": False})
        assert await hass.config_entries.async_reload(entry.entry_id)
        await hass.async_block_till_done()
        await client.send_json({"id": 2, "type": "gewitterradar/monitored_areas/notification_settings_set",
                                "schema": 1, "request": {}})
        assert (await client.receive_json())["error"]["code"] == "feature_disabled"
    assert notify == []
    assert await hass.config_entries.async_unload(entry.entry_id)
