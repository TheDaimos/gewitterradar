"""A full-size import batch passes the real HA WebSocket, schema and request limit."""
import json
from uuid import uuid4

from aiohttp import WSMsgType

from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.gewitterradar.build_info import BUILD_VERSION
from custom_components.gewitterradar.const import DOMAIN, DEFAULT_OPTIONS
from custom_components.gewitterradar.monitored_areas.config import CONF_MONITORED_AREAS_ENABLED

from .test_ma_capture import confirm_cutover


async def test_a_full_size_import_batch_passes_the_real_websocket(
    hass, hass_ws_client, hass_access_token, hass_read_only_access_token, tmp_path
):
    assert await async_setup_component(hass, "websocket_api", {})
    assert await async_setup_component(hass, DOMAIN, {})
    options={**DEFAULT_OPTIONS, CONF_MONITORED_AREAS_ENABLED: True}
    hass.config.config_dir = str(tmp_path)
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

    await confirm_cutover(entry.runtime_data.monitored_areas.database,
                          hass.auth.async_validate_access_token(hass_access_token).user.id, admin_profile)
    request = str(uuid4())
    place = {"name": "Synthetic", "lat": 40.0, "lon": 5.0, "record_radius_m": 80000, "alarm_radius_m": 80000}
    made = await send(admin, "import_commit", {"profile_id": admin_profile, "request_id": request, "payload": {
        "package": {"format": "gewitterradar-ma-export", "format_version": 1, "locations": [place]}, "take": [0]}})
    assert made["success"], made
    location = made["result"]["created"][0]["location_id"]
    at = 1_780_000_000_000_000
    reports = [{"report_id": f"r{n}", "source_key": "ha.geo_location", "observed_at": at + n, "received_at": at + n,
                "time_quality": "observed", "strike_lat": 40.0, "strike_lon": 5.0, "location_lat": 40.0,
                "location_lon": 5.0, "distance_m": 100, "record_radius_m": 80000, "alarm_radius_m": 80000,
                "provenance_json": "{}"} for n in range(1000)]
    added = await send(admin, "import_events", {"profile_id": admin_profile, "request_id": str(uuid4()),
        "payload": {"import_request_id": request, "location_id": location, "reports": reports}})
    assert added["success"] and added["result"]["added"] == 1000, added
    # Size classes on the same connection: import messages pass up to the limit,
    # everything else stays small, and a refusal leaves the connection usable.
    def batch(count, filler):
        rows = []
        for n in range(count):
            rows.append(dict(reports[n], report_id=f"s{filler}-{n}", provenance_json='{"p":"' + "x" * filler + '"}'))
        return {"profile_id": admin_profile, "request_id": str(uuid4()),
                "payload": {"import_request_id": request, "location_id": location, "reports": rows}}
    for count, filler, kib in ((40, 100, 16), (100, 150, 44), (150, 250, 78), (300, 600, 270),
                               (500, 1800, 1000), (900, 3700, 3600)):
        payload = batch(count, filler)
        assert len(json.dumps(payload)) >= kib * 1024 * 0.9
        reply = await send(admin, "import_events", payload)
        assert reply["success"], (kib, reply)
    refused = await send(admin, "import_events", dict(batch(1, 10), payload={
        "import_request_id": request, "location_id": location, "reports": batch(1, 10)["payload"]["reports"] * 1001}))
    assert not refused["success"] and refused["error"]["code"] == "invalid_request", refused
    assert (await send(admin, "locations_list", {"profile_id": admin_profile, "payload": {"query": "x" * 20_000}}))["success"]
    for size in (300_000, 1_000_000):
        reply = await send(admin, "locations_list", {"profile_id": admin_profile, "payload": {"query": "x" * size}})
        assert not reply["success"] and reply["error"]["code"] == "invalid_request"
    deep = value = {}
    for _ in range(200):
        value["a"] = {}
        value = value["a"]
    reply = await send(admin, "locations_list", {"profile_id": admin_profile, "payload": deep})
    assert not reply["success"] and reply["error"]["code"] == "invalid_request"
    assert (await send(admin, "locations_list", {"profile_id": admin_profile, "payload": {}}))["success"]
    # Above 4 MB Home Assistant itself closes the connection; nothing is written and
    # the next connection works. The client therefore stays below this limit.
    await admin.send_json_auto_id({"type": "gewitterradar/monitored_areas/import_events", "schema": 1,
                                   "request": batch(1000, 4000)})
    closed = await admin.receive()
    assert closed.type in (WSMsgType.CLOSE, WSMsgType.CLOSED, WSMsgType.CLOSING)
    again = await hass_ws_client(hass, hass_access_token)
    assert (await send(again, "locations_list", {"profile_id": admin_profile, "payload": {}}))["success"]
    assert await hass.config_entries.async_unload(entry.entry_id)
