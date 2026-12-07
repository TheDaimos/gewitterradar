# MA V4.14.46 CI regression diagnostics

Branch: feature/v4.14-monitored-areas
Workflow: ma-v41426-dev-build-sync.yml
These are test results, not operator database data.

~~~
TAP version 13
# Subtest: default OFF / invalid flags: no runtime start, no owner writes or listeners
ok 1 - default OFF / invalid flags: no runtime start, no owner writes or listeners
  ---
  duration_ms: 8.00444
  type: 'test'
  ...
# Subtest: ON: one runtime start, idempotent teardown and restart
ok 2 - ON: one runtime start, idempotent teardown and restart
  ---
  duration_ms: 7.378829
  type: 'test'
  ...
# Subtest: disconnect and OFF terminate active runtime, no restart
ok 3 - disconnect and OFF terminate active runtime, no restart
  ---
  duration_ms: 1.071963
  type: 'test'
  ...
# Subtest: optional initialization and teardown failures remain isolated
ok 4 - optional initialization and teardown failures remain isolated
  ---
  duration_ms: 1.865303
  type: 'test'
  ...
# Subtest: regular optional registration and exact inventory/mirror hashes
ok 5 - regular optional registration and exact inventory/mirror hashes
  ---
  duration_ms: 9.950346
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
# duration_ms 90.714966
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
Ran 8 tests in 0.393s

OK
Checking viewport 1440 1000
Checking viewport 1280 800
Checking viewport 1024 768
Checking viewport 820 1180
Checking viewport 740 360
PASS MA-036..042 Chromium two-level workspace: 5 viewports; circular close initial/focus/hover/pointer-down/pressed; tracker filters, persistence, touch simulation, profile copy preview/confirmation; stacked headers, both sources and location workflows; mocked HA/Vault
PASS MA-043 full frontend/API/persistent Vault+SQLite/readback; synthetic HA transport
Mobile/atlas viewport { width: 390, height: 844 }
Mobile/atlas viewport { width: 360, height: 640 }
Mobile/atlas viewport { width: 414, height: 736 }
Mobile/atlas viewport { width: 1024, height: 768 }
Mobile/atlas viewport { width: 1280, height: 800 }
PASS MA-044 mobile state, compact rows, copy, batch archive, atlas groups/pan/select and desktop/iPad
Premium polish { width: 360, height: 640 }
Premium polish { width: 390, height: 844 }
Premium polish { width: 412, height: 915 }
Premium polish { width: 430, height: 932 }
Premium polish { width: 768, height: 1024 }
Premium polish { width: 1024, height: 768 }
Premium polish { width: 1280, height: 800 }
PASS MA-045 layering, DPR2, touch geometry, atlas toolbar, scroll and selection, content height, profile tabs/footer and native modal hosts
Error: Cannot find module 'leaflet/dist/leaflet.js'
Require stack:
- /home/runner/work/gewitterradar/gewitterradar/scripts/wind-perf-browser-fixture.cjs
- /home/runner/work/gewitterradar/gewitterradar/scripts/temperature-browser-fixture.cjs
- /home/runner/work/gewitterradar/gewitterradar/scripts/test-moon-41446-silver-glass.cjs
    at Function._resolveFilename (node:internal/modules/cjs/loader:1430:15)
    at Function.resolve (node:internal/modules/helpers:157:19)
    at fixture (/home/runner/work/gewitterradar/gewitterradar/scripts/wind-perf-browser-fixture.cjs:49:48)
    at temperatureFixture (/home/runner/work/gewitterradar/gewitterradar/scripts/temperature-browser-fixture.cjs:3:71)
    at /home/runner/work/gewitterradar/gewitterradar/scripts/test-moon-41446-silver-glass.cjs:9:20
    at Object.<anonymous> (/home/runner/work/gewitterradar/gewitterradar/scripts/test-moon-41446-silver-glass.cjs:36:229)
    at Module._compile (node:internal/modules/cjs/loader:1781:14)
    at Object..js (node:internal/modules/cjs/loader:1913:10)
    at Module.load (node:internal/modules/cjs/loader:1505:32)
    at Function._load (node:internal/modules/cjs/loader:1309:12) {
  code: 'MODULE_NOT_FOUND',
  requireStack: [
    '/home/runner/work/gewitterradar/gewitterradar/scripts/wind-perf-browser-fixture.cjs',
    '/home/runner/work/gewitterradar/gewitterradar/scripts/temperature-browser-fixture.cjs',
    '/home/runner/work/gewitterradar/gewitterradar/scripts/test-moon-41446-silver-glass.cjs'
  ]
}
~~~
