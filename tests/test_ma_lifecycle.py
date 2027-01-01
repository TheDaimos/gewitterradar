"""Repeated reload leaves no listeners, timers or database threads behind."""
import asyncio
import json
import threading
from types import SimpleNamespace
from unittest import mock

from homeassistant.config_entries import ConfigEntryState

from custom_components.gewitterradar.monitored_areas import async_setup_monitored_areas, async_unload_monitored_areas
from custom_components.gewitterradar import diagnostics
from custom_components.gewitterradar.monitored_areas import config
from custom_components.gewitterradar.monitored_areas.capture import Capture
from custom_components.gewitterradar.monitored_areas.maintenance import Maintenance

from .test_ma_capture import A, add_location, add_source, confirm_cutover


def snapshot(hass):
    return (dict(hass.bus.async_listeners()),
            sum(t.name.startswith("gewitterradar") and t.is_alive() for t in threading.enumerate()))


async def test_five_reloads_return_to_the_starting_state(hass, tmp_path):
    hass.config.config_dir = str(tmp_path)      # never into the shared test configuration
    add_source(hass, A)
    entry = SimpleNamespace(options={config.CONF_MONITORED_AREAS_ENABLED: True,
                                     config.CONF_MONITORED_AREAS_CAPTURE_ENABLED: True,
                                     config.CONF_MONITORED_AREAS_PUSH_ENABLED: True})
    seed = await async_setup_monitored_areas(hass, entry)
    await confirm_cutover(seed.database)
    await add_location(seed.database, A, "home")
    await async_unload_monitored_areas(seed)
    first = await async_setup_monitored_areas(hass, entry)
    await first.capture.async_check()
    assert first.capture.listening
    await async_unload_monitored_areas(first)
    await hass.async_block_till_done()
    before = snapshot(hass)
    for _ in range(5):
        runtime = await async_setup_monitored_areas(hass, entry)
        await runtime.capture.async_check()
        assert runtime.capture.listening
        await async_unload_monitored_areas(runtime)
        await async_unload_monitored_areas(runtime)      # a second unload is harmless
        await hass.async_block_till_done()
    assert snapshot(hass) == before
    assert before[1] == 0


async def test_failed_starts_and_a_flapping_source_leave_nothing_behind(hass, tmp_path):
    hass.config.config_dir = str(tmp_path)
    source = add_source(hass, A)
    entry = SimpleNamespace(options={config.CONF_MONITORED_AREAS_ENABLED: True,
                                     config.CONF_MONITORED_AREAS_CAPTURE_ENABLED: True})
    seed = await async_setup_monitored_areas(hass, entry)
    await confirm_cutover(seed.database)
    await add_location(seed.database, A, "home")
    await async_unload_monitored_areas(seed)
    await hass.async_block_till_done()
    before = snapshot(hass)

    with mock.patch.object(Capture, "async_start", side_effect=RuntimeError("synthetic")):
        for _ in range(3):
            runtime = await async_setup_monitored_areas(hass, entry)
            assert (runtime.capture, runtime.capture_error) == (None, "start_failed")
            await async_unload_monitored_areas(runtime)
    await hass.async_block_till_done()
    assert snapshot(hass) == before

    runtime = await async_setup_monitored_areas(hass, entry)
    await runtime.capture.async_check()
    tasks = None
    for turn in range(10):                  # the source goes away and comes back
        source.mock_state(hass, ConfigEntryState.NOT_LOADED)
        await runtime.capture.async_check()
        source.mock_state(hass, ConfigEntryState.LOADED)
        await runtime.capture.async_check()
        await hass.async_block_till_done()
        if turn == 0:
            tasks = (snapshot(hass), len(asyncio.all_tasks()))
    assert runtime.capture.listening
    assert (snapshot(hass), len(asyncio.all_tasks())) == tasks

    def open_gaps(c):
        return c.execute("SELECT count(*) FROM source_gaps WHERE ended_at IS NULL").fetchone()[0]
    assert await runtime.database.async_execute(open_gaps, kind="read") == 0
    await async_unload_monitored_areas(runtime)
    await hass.async_block_till_done()
    assert snapshot(hass) == before


async def test_the_ha_diagnostics_download_holds_no_private_data(hass, tmp_path):
    hass.config.config_dir = str(tmp_path)
    add_source(hass, A)
    entry = SimpleNamespace(options={config.CONF_MONITORED_AREAS_ENABLED: True,
                                     config.CONF_MONITORED_AREAS_CAPTURE_ENABLED: True})
    runtime = await async_setup_monitored_areas(hass, entry)
    try:
        await confirm_cutover(runtime.database)
        await add_location(runtime.database, A, "Geheimort")
        if runtime.maintenance is None:  # the test core has no settings vault, hence no API
            async def nothing():
                pass
            runtime.maintenance = Maintenance(runtime.database, str(tmp_path), stop_writers=nothing,
                                              start_writers=nothing)
        found = await diagnostics.async_get_config_entry_diagnostics(
            hass, SimpleNamespace(runtime_data=SimpleNamespace(monitored_areas=runtime)))
        text = json.dumps(found)
        report = found["monitored_areas"]["report"]
        assert report["integrity"] == "ok" and len(report["backend_sha256"]) == 64
        assert report["places"][0]["monitoring"] is True
        for secret in ("Geheimort", "test-user", "test-profile", "-30.0"):
            assert secret not in text
    finally:
        await async_unload_monitored_areas(runtime)
    off = await diagnostics.async_get_config_entry_diagnostics(hass, SimpleNamespace(runtime_data=None))
    assert off["monitored_areas"] is None
