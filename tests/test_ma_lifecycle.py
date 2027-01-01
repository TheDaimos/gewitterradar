"""Repeated reload leaves no listeners, timers or database threads behind."""
import threading
from types import SimpleNamespace

from custom_components.gewitterradar.monitored_areas import async_setup_monitored_areas, async_unload_monitored_areas
from custom_components.gewitterradar.monitored_areas import config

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
