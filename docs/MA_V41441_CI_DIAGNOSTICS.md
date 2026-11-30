# MA V4.14.41 CI regression diagnostics

Branch: feature/v4.14-monitored-areas
Workflow: ma-v41426-dev-build-sync.yml
These are test results, not operator database data.

~~~
TAP version 13
# Subtest: default OFF / invalid flags: no runtime start, no owner writes or listeners
ok 1 - default OFF / invalid flags: no runtime start, no owner writes or listeners
  ---
  duration_ms: 9.2411
  type: 'test'
  ...
# Subtest: ON: one runtime start, idempotent teardown and restart
ok 2 - ON: one runtime start, idempotent teardown and restart
  ---
  duration_ms: 6.914868
  type: 'test'
  ...
# Subtest: disconnect and OFF terminate active runtime, no restart
ok 3 - disconnect and OFF terminate active runtime, no restart
  ---
  duration_ms: 1.007074
  type: 'test'
  ...
# Subtest: optional initialization and teardown failures remain isolated
ok 4 - optional initialization and teardown failures remain isolated
  ---
  duration_ms: 1.899003
  type: 'test'
  ...
# Subtest: regular optional registration and exact inventory/mirror hashes
ok 5 - regular optional registration and exact inventory/mirror hashes
  ---
  duration_ms: 11.930753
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
# duration_ms 97.232114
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
fatal: path 'frontend/modules/ui/controls.js' exists on disk, but not in '5be1a6388479c5656ef9ac768c94f90eccbb5c2d'
node:internal/errors:983
  const err = new Error(message);
              ^

Error: Command failed: git show 5be1a6388479c5656ef9ac768c94f90eccbb5c2d:frontend/modules/ui/controls.js
fatal: path 'frontend/modules/ui/controls.js' exists on disk, but not in '5be1a6388479c5656ef9ac768c94f90eccbb5c2d'

    at genericNodeError (node:internal/errors:983:15)
    at wrappedFn (node:internal/errors:537:14)
    at checkExecSyncError (node:child_process:916:11)
    at execFileSync (node:child_process:952:15)
    at file:///home/runner/work/gewitterradar/gewitterradar/tests/test_ma041_workspace.mjs:8:16
    at ModuleJob.run (node:internal/modules/esm/module_job:343:25)
    at async onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:681:26)
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:117:5) {
  status: 128,
  signal: null,
  output: [
    null,
    '',
    "fatal: path 'frontend/modules/ui/controls.js' exists on disk, but not in '5be1a6388479c5656ef9ac768c94f90eccbb5c2d'\n"
  ],
  pid: 3146,
  stdout: '',
  stderr: "fatal: path 'frontend/modules/ui/controls.js' exists on disk, but not in '5be1a6388479c5656ef9ac768c94f90eccbb5c2d'\n"
}

Node.js v22.23.5
~~~
