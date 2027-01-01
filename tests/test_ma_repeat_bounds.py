"""Exact limits of the repeat rule, the read-time status and the strike groups (synthetic)."""
import pytest

from custom_components.gewitterradar.monitored_areas import journal
from custom_components.gewitterradar.monitored_areas.event_store import EventStore
from custom_components.gewitterradar.monitored_areas.storage.repositories import Repositories

from .test_ma_capture import A, add_location, db, sql  # noqa: F401
from .test_ma_repeats import SEC, T0, message, near, state, store  # noqa: F401

DAY = 24 * 3600 * SEC


def entry(report, *, at=T0, observed=T0, lat=10.0, lon=20.0, repeat=False):
    return {"report_id": report, "source_key": "blitzortung", "received_at": at, "observed_at": observed,
            "strike_lat": lat, "strike_lon": lon, "repeat": repeat}


def statuses(*entries):
    entries = list(entries)
    journal._mark_repeats(entries)
    journal._mark_groups(entries)
    return [e["status"] for e in entries]


def test_day_limit_of_read_status():
    assert statuses(entry("a"), entry("b", at=T0 + DAY)) == ["counted", "repeat"]
    # Documented edge: identical data after more than a day counts again and, carrying
    # the same strike time, is shown as a double strike. It is only a suspicion.
    assert statuses(entry("a"), entry("b", at=T0 + DAY + 1)) == ["double", "double"]


@pytest.mark.parametrize("extra,expected", [(0, "double"), (1, "counted")])
def test_one_second_limit_of_groups(extra, expected):
    assert statuses(entry("a"), entry("b", observed=T0 + SEC + extra)) == [expected, expected]


def test_one_kilometre_limit_and_chains():
    step = 0.008                                      # about 890 m northwards
    assert statuses(entry("a"), entry("b", observed=T0 + 1, lat=10.0 + step),
                    entry("c", observed=T0 + 2, lat=10.0 + 2 * step)) == ["multiple"] * 3
    assert statuses(entry("a"), entry("b", observed=T0 + 1, lat=10.0095)) == ["counted"] * 2


def test_one_microsecond_apart_is_a_second_strike():
    assert statuses(entry("a"), entry("b", observed=T0 + 1)) == ["double", "double"]


def test_without_publication_time_nothing_is_judged():
    assert statuses(entry("a", observed=None), entry("b", observed=None)) == ["counted", "counted"]


@pytest.mark.parametrize("extra,repeat", [(0, 1), (1, 0)])
async def test_day_limit_of_stored_guard(db, store, extra, repeat):  # noqa: F811
    await add_location(db, A)
    await store.store_strike(message("e1"), near(A))
    result = await EventStore(Repositories(db)).store_strike(message("e2", at=T0 + DAY + extra), near(A))
    assert result[3] == repeat


async def test_a_data_gap_does_not_change_the_repeat_rule(db, store):  # noqa: F811
    await add_location(db, A)
    await store.store_strike(message("e1"), near(A))
    await sql(db, "INSERT INTO source_gaps(gap_id,source_key,location_id,started_at,ended_at,cause) "
                  "SELECT '00000000-0000-4000-8000-000000000001','blitzortung',location_id,?,?,'source_unavailable' FROM locations",
              (T0 + SEC, T0 + 60 * SEC))
    assert (await store.store_strike(message("e2", at=T0 + 90 * SEC), near(A)))[3] == 1
    assert (await state(db))["sessions"][0][0] == 1
