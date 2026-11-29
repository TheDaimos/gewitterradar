# MA V4.14.29 CI regression diagnostics

Branch: feature/v4.14-monitored-areas
Workflow: ma-v41426-dev-build-sync.yml
These are test results, not operator database data.

~~~
TAP version 13
# Subtest: default OFF / invalid flags: no runtime start, no owner writes or listeners
ok 1 - default OFF / invalid flags: no runtime start, no owner writes or listeners
  ---
  duration_ms: 113.628407
  type: 'test'
  ...
# Subtest: ON: one runtime start, idempotent teardown and restart
ok 2 - ON: one runtime start, idempotent teardown and restart
  ---
  duration_ms: 7.589564
  type: 'test'
  ...
# Subtest: disconnect and OFF terminate active runtime, no restart
ok 3 - disconnect and OFF terminate active runtime, no restart
  ---
  duration_ms: 1.197675
  type: 'test'
  ...
# Subtest: optional initialization and teardown failures remain isolated
ok 4 - optional initialization and teardown failures remain isolated
  ---
  duration_ms: 1.123446
  type: 'test'
  ...
# Subtest: regular optional registration and exact inventory/mirror hashes
ok 5 - regular optional registration and exact inventory/mirror hashes
  ---
  duration_ms: 12.397507
  type: 'test'
  ...
1..5
# tests 5
# suites 0
# pass 5
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 223.589689
PASS MA-023 model, mode gate, no implicit migration, UI integration and mirror
PASS MA-021 Havanna detail read-only geometry, drag and safety
PASS MA-021 real OSM tiles, clean/detailed view, Vault setting and topic editors
PASS MA-021 Desktop/iPad portrait+landscape/mobile layout, session positioning and read-only profile guard
PASS MA-021 profile-scoped SQLite detail read gate, no pending access and no mutation receipt
PASS MA-021 existing GeoPoint launch, correct coordinates, explicit success, no tracker shift
PASS MA-022 role-scoped batch UI, migration gate, explicit share and own preferences
PASS MA-022 typed link/prefs commands, mode gate, explicit revisions, actor profile binding
PASS MA-023 bulk selection, sorting, db mode and safe stop
PASS P04 Tracker setup relocated to weather-engine and guarded
PASS MA-024 overview projection, filter, overlaps, privacy and read-only
PASS MA-024 manual SQLite create scoped consent and duplicate preview
PASS MA-024 overview/create wiring, timestamps and visible-only selection
PASS mobile location administration labels, checkbox sizing and compact controls
PASS MA-026 Chevron Back navigation and existing GeoPoint source overlay
test_denies_forged_target_and_own_preferences (__main__.Profiles.test_denies_forged_target_and_own_preferences) ... ok
test_receipt_replay_share_and_conflict (__main__.Profiles.test_receipt_replay_share_and_conflict) ... ok
test_share_and_transfer_isolated_profiles (__main__.Profiles.test_share_and_transfer_isolated_profiles) ... ok

----------------------------------------------------------------------
Ran 3 tests in 0.091s

OK
test_configuration_requires_revision_ack (__main__.JournalTests.test_configuration_requires_revision_ack) ... ERROR
test_history_private_and_bounded (__main__.JournalTests.test_history_private_and_bounded) ... ok

======================================================================
ERROR: test_configuration_requires_revision_ack (__main__.JournalTests.test_configuration_requires_revision_ack)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/opt/hostedtoolcache/Python/3.13.18/x64/lib/python3.13/asyncio/runners.py", line 119, in run
    return self._loop.run_until_complete(task)
           ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~^^^^^^
  File "/opt/hostedtoolcache/Python/3.13.18/x64/lib/python3.13/asyncio/base_events.py", line 726, in run_until_complete
    return future.result()
           ~~~~~~~~~~~~~^^
  File "/home/runner/work/gewitterradar/gewitterradar/scripts/test-ma-021-view-journal.py", line 73, in test_configuration_requires_revision_ack
    result=await self.call("monitoring_update",{
           ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
    ...<3 lines>...
    },revision=1,request_id=uid())
    ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/home/runner/work/gewitterradar/gewitterradar/scripts/test-ma-021-view-journal.py", line 43, in call
    return await self.api.dispatch(actor_user_id=actor,is_admin=False,op=op,request=request)
           ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/home/runner/work/gewitterradar/gewitterradar/custom_components/gewitterradar/monitored_areas/api.py", line 578, in dispatch
    return await self._write(actor_user_id,op,request,mutate,is_admin=is_admin)
           ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/home/runner/work/gewitterradar/gewitterradar/custom_components/gewitterradar/monitored_areas/api.py", line 161, in _write
    return await self._repo._write(transaction)
           ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/home/runner/work/gewitterradar/gewitterradar/custom_components/gewitterradar/monitored_areas/storage/repositories.py", line 122, in _write
    return await self._db.async_execute(transaction, kind="write")
           ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/home/runner/work/gewitterradar/gewitterradar/custom_components/gewitterradar/monitored_areas/storage/database.py", line 220, in async_execute
    return await asyncio.wrap_future(result)
           ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/home/runner/work/gewitterradar/gewitterradar/custom_components/gewitterradar/monitored_areas/storage/database.py", line 93, in _worker
    value = op(conn)
  File "/home/runner/work/gewitterradar/gewitterradar/custom_components/gewitterradar/monitored_areas/storage/repositories.py", line 112, in transaction
    result = operation(c)
  File "/home/runner/work/gewitterradar/gewitterradar/custom_components/gewitterradar/monitored_areas/api.py", line 154, in transaction
    result = fn(c)
  File "/home/runner/work/gewitterradar/gewitterradar/custom_components/gewitterradar/monitored_areas/api.py", line 577, in mutate
    return {"location":sql._update(c,"locations",location_id,expected,patch)}
                       ~~~~~~~~~~~^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/home/runner/work/gewitterradar/gewitterradar/custom_components/gewitterradar/monitored_areas/storage/repositories.py", line 94, in _update
    raise ValueError("explicit nondecreasing updated_at required")
ValueError: explicit nondecreasing updated_at required

----------------------------------------------------------------------
Ran 2 tests in 0.045s

FAILED (errors=1)
~~~
