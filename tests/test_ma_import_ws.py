"""A full-size import batch passes the real HA WebSocket, schema and request limit."""
from uuid import uuid4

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
    assert await hass.config_entries.async_unload(entry.entry_id)
