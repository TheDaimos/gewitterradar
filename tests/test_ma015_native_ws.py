"""MA-015: real HA WebSocket connection identity and Vault ownership smoke."""
from uuid import uuid4

from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.gewitterradar.build_info import BUILD_VERSION
from custom_components.gewitterradar.const import DOMAIN, DEFAULT_OPTIONS
from custom_components.gewitterradar.monitored_areas.config import CONF_MONITORED_AREAS_ENABLED


async def test_ma015_ws_uses_authenticated_identity_and_rejects_profile_spoofing(
    hass, hass_ws_client, hass_access_token, hass_read_only_access_token
):
    assert await async_setup_component(hass, "websocket_api", {})
    assert await async_setup_component(hass, DOMAIN, {})
    options={**DEFAULT_OPTIONS, CONF_MONITORED_AREAS_ENABLED: True}
    entry=MockConfigEntry(domain=DOMAIN,title="GewitterRadar",options=options)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.runtime_data.monitored_areas is not None
    assert entry.runtime_data.monitored_areas.api is not None
    reader=await hass_ws_client(hass,hass_read_only_access_token)
    admin=await hass_ws_client(hass,hass_access_token)

    async def settings_create(client, name="own profile", **fields):
        await client.send_json_auto_id({
            "type":"gewitterradar/settings/create","schema":1,
            "build":BUILD_VERSION,
            "request":{"requestId":uuid4().hex,"name":name, **fields},
        })
        reply=await client.receive_json()
        assert reply["success"],reply
        return reply["result"]["profile"]["id"]

    reader_profile=await settings_create(reader)
    admin_profile=await settings_create(admin)
    async def send(client, op, request):
        await client.send_json_auto_id({
            "type":"gewitterradar/monitored_areas/"+op,"schema":1,"request":request,
        })
        return await client.receive_json()

    created=await send(reader,"location_create",{
        "profile_id":reader_profile,"request_id":str(uuid4()),
        "payload":{"name":"Synthetic","lat":0,"lon":0},
    })
    assert created["success"],created
    location_id=created["result"]["location"]["location_id"]
    own=await send(reader,"location_get",{"profile_id":reader_profile,
                                         "payload":{"location_id":location_id}})
    assert own["success"],own
    forged=await send(admin,"location_get",{"profile_id":reader_profile,
                                          "payload":{"location_id":location_id}})
    assert not forged["success"]
    assert forged["error"]["code"]=="profile_not_found"
    separate=await send(admin,"locations_list",{"profile_id":admin_profile,"payload":{}})
    assert separate["success"] and separate["result"]["locations"]==[]
    access=await send(reader,"profile_access_list",{"profile_id":reader_profile,"payload":{}})
    assert access["success"] and access["result"]["places"][0]["uid"]==location_id
    assert access["result"]["places"][0]["linked_to_profile"] is True
    forged_inventory=await send(reader,"profile_access_list",{"profile_id":reader_profile,
        "payload":{"target_user_id":"not-this-user","target_profile_id":admin_profile}})
    assert not forged_inventory["success"] and forged_inventory["error"]["code"]=="forbidden"
    # Client-supplied admin/actor fields are never authorization.
    spoiled=await send(reader,"locations_list",{
        "profile_id":reader_profile,"payload":{"admin":True,"actor_user_id":"spoofed"}})
    assert not spoiled["success"] and spoiled["error"]["code"]=="invalid_request"
    from unittest.mock import AsyncMock, patch
    from homeassistant.loader import IntegrationNotFound
    for available, expected in ((object(), True), (IntegrationNotFound("blitzortung"), False)):
        mocked = AsyncMock(side_effect=available) if isinstance(available, Exception) else AsyncMock(return_value=available)
        with patch("homeassistant.loader.async_get_integration", mocked):
            await admin.send_json_auto_id({"type":"gewitterradar/blitzortung_setup_status"})
            status=await admin.receive_json()
            assert status["success"] and status["result"]["installed"] is expected
    with patch("homeassistant.loader.async_get_integration", AsyncMock(side_effect=RuntimeError("offline"))):
        await admin.send_json_auto_id({"type":"gewitterradar/blitzortung_setup_status"})
        status=await admin.receive_json()
        assert not status["success"] and status["error"]["code"]=="setup_unknown"
    await reader.send_json_auto_id({"type":"gewitterradar/blitzortung_setup_status"})
    assert not (await reader.receive_json())["success"]
    # MA-043: native authenticated WS -> Vault Store/SQLite -> independent read.
    authenticated = hass.auth.async_validate_access_token(hass_access_token)
    assert authenticated is not None and authenticated.user.is_admin
    source = await settings_create(admin, "Xiaomi17U", legacy={
        "gewitterradar:tracker-filter:v1": '["blitzortung","persons"]'})
    target = await settings_create(admin, "iPas")
    vault = hass.data["gewitterradar_settings_vault"]
    vault._loaded.clear()  # Read the persisted Store, as after backend restart.
    await admin.send_json_auto_id({"type":"gewitterradar/settings/get","schema":1,
        "build":BUILD_VERSION,"request":{"profileId":source}})
    saved = await admin.receive_json()
    assert saved["success"], saved
    assert saved["result"]["profile"]["settings"]["gewitterradar:tracker-filter:v1"] == ["blitzortung", "persons"]
    ids = set()
    for i in range(43):
        result = await send(admin, "location_create", {"profile_id":source,"request_id":str(uuid4()),
            "payload":{"name":"afrika" if i < 2 else f"Ort {i}","lat":i,"lon":10}})
        assert result["success"], result
        ids.add(result["result"]["location"]["location_id"])
    def verified(c):
        c.execute("INSERT INTO migration_finalizations(finalization_id,actor_user_id,vault_profile_id,source_entity_id,source_digest,item_count,state,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)",
            (str(uuid4()),authenticated.user.id,source,"todo.gewitterradar_orte","c"*64,43,"verified",1760000000000000,1760000000000000))
    await entry.runtime_data.monitored_areas.api._repo._write(verified)
    data = {"source_user_id":authenticated.user.id,"source_profile_id":source,
        "target_user_id":authenticated.user.id,"target_profile_id":target,"mode":"append"}
    forbidden = await send(reader, "profile_copy_preview", {"profile_id":reader_profile,"payload":data})
    assert not forbidden["success"] and forbidden["error"]["code"] == "forbidden"
    for mode in ("append", "replace"):
        data["mode"] = mode
        preview = await send(admin, "profile_copy_preview", {"profile_id":source,"payload":data})
        assert preview["success"], preview
        proof = preview["result"]
        assert set(proof["expected_target_ids"]) == ids
        if mode == "append":
            assert len(proof["add"]) == 43
            assert len({r["location_id"] for r in proof["add"] if r["name"] == "afrika"}) == 2
        commit = {"profile_id":source,"request_id":str(uuid4()),
            "payload":{**data,"nonce":proof["nonce"],"explicit_final":mode == "replace"}}
        if mode == "replace":
            missing = await send(admin, "profile_copy_commit", {**commit,"payload":{**commit["payload"],"explicit_final":False}})
            assert not missing["success"] and missing["error"]["code"] == "confirmation_required"
        result = await send(admin, "profile_copy_commit", commit)
        assert result["success"], result
        assert set(result["result"]["target_location_ids"]) == ids
        replay = await send(admin, "profile_copy_commit", commit)
        assert replay["success"] and replay["result"] == result["result"]
        readback = await send(admin, "profile_access_list", {"profile_id":source,
            "payload":{"target_user_id":authenticated.user.id,"target_profile_id":target}})
        assert readback["success"], readback
        assert {r["uid"] for r in readback["result"]["places"] if r["linked_to_profile"]} == ids
    # Existing routes must become inert after unload, even though HA keeps WS registrations.
    assert await hass.config_entries.async_unload(entry.entry_id)
    disabled=await send(reader,"locations_list",{"profile_id":reader_profile,"payload":{}})
    assert not disabled["success"] and disabled["error"]["code"]=="feature_disabled"
    # The HA fixture reuses testing_config for subsequent native OFF checks.
    # Remove ONLY this test's newly created SQLite artifacts after full unload.
    from pathlib import Path
    db_path=Path(hass.config.path("gewitterradar","monitored_areas","monitored_areas.sqlite3"))
    for suffix in ("","-wal","-shm","-journal"):
        db_path.with_name(db_path.name+suffix).unlink(missing_ok=True)
    for directory in (db_path.parent,db_path.parent.parent):
        try:
            directory.rmdir()
        except OSError:
            pass

