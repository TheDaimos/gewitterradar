# MA V4.14.87 CI regression diagnostics

Branch: feature/v4.14-monitored-areas
Workflow: ma-v41426-dev-build-sync.yml
These are test results, not operator database data.

~~~
TAP version 13
# Subtest: default OFF / invalid flags: no runtime start, no owner writes or listeners
ok 1 - default OFF / invalid flags: no runtime start, no owner writes or listeners
  ---
  duration_ms: 9.160461
  type: 'test'
  ...
# Subtest: ON: one runtime start, idempotent teardown and restart
ok 2 - ON: one runtime start, idempotent teardown and restart
  ---
  duration_ms: 25.323352
  type: 'test'
  ...
# Subtest: disconnect and OFF terminate active runtime, no restart
ok 3 - disconnect and OFF terminate active runtime, no restart
  ---
  duration_ms: 1.256903
  type: 'test'
  ...
# Subtest: optional initialization and teardown failures remain isolated
ok 4 - optional initialization and teardown failures remain isolated
  ---
  duration_ms: 1.162587
  type: 'test'
  ...
# Subtest: regular optional registration and exact inventory/mirror hashes
ok 5 - regular optional registration and exact inventory/mirror hashes
  ---
  duration_ms: 13.451254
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
# duration_ms 118.297995
PASS MA-023 model, mode gate, no implicit migration, UI integration and mirror
PASS MA-021 Havanna detail read-only geometry, drag and safety
PASS MA-021 real OSM tiles, clean/detailed view, Vault setting and topic editors
PASS MA-021 Desktop/iPad portrait+landscape/mobile layout, session positioning and read-only profile guard
PASS MA-021 profile-scoped SQLite detail read gate, no pending access and no mutation receipt
PASS MA-021 existing GeoPoint launch, correct coordinates, explicit success, no tracker shift
PASS MA-022 role-scoped batch UI, migration gate, explicit share and own preferences
PASS admin SQLite inventory, verified profile grant, revision, receipt and fail-closed UI
PASS Vault delete preview, confirmation, zero-link protection and verified recovery copy
PASS MA-022 typed link/prefs commands, mode gate, explicit revisions, actor profile binding
PASS MA-023 bulk selection, sorting, db mode and safe stop
PASS P04 Tracker setup relocated to weather-engine and guarded
PASS MA-024 overview projection, filter, overlaps, privacy and read-only
PASS MA-024 manual SQLite create scoped consent and duplicate preview
PASS MA-024 overview/create wiring, timestamps and visible-only selection
PASS mobile location administration labels, checkbox sizing and compact controls
PASS MA-031 compact manager, storage label, selection per group, responsive toolbar and confirmed batch flow
PASS MA-034 premium location controls, compact overlays, copy-scroll, HA HTTP clipboard and native-prompt removal
PASS MA-036 substring/diacritic/initial filters and empty/boundary radius validation
PASS MA-037 original 1254px round asset, inventory, every MA close, shared controls and two-row headers
PASS MA-039 circular contour, no rectangular frame; close states, glyph focus feedback and explicit control scope
PASS MA-039 default/multi/empty filters, preserved hidden selection, profile persistence and readable duplicates
PASS MA-040 setup states, no error-as-missing, original close variants and no decorative rings
PASS MA-041 one workspace, unchanged worldwide search, local atlas and slot-specific close asset
........
----------------------------------------------------------------------
Ran 8 tests in 0.576s

OK
Checking viewport 1440 1000
locator.fill: Timeout 12000ms exceeded.
Call log:
  - waiting for locator('#gr-ma-location-manager').locator('.gr-ma-panel').getByRole('searchbox')

    at /home/runner/work/gewitterradar/gewitterradar/scripts/test-ma-036-browser.cjs:95:16 {
  log: [
    "  - waiting for locator('#gr-ma-location-manager').locator('.gr-ma-panel').getByRole('searchbox')"
  ],
  name: 'TimeoutError'
}
~~~
