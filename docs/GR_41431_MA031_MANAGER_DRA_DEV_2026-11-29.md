# GewitterRadar V4.14.31 DEV – MA-031 Standortverwaltung und DRA-Testkandidat

**Datum:** 29.11.2026  
**Repository / Branch:** `TheDaimos/gewitterradar` · `feature/v4.14-monitored-areas`  
**Freigabe:** Nur DEV VM109. Nicht nach `main`, `deploy/dev` oder PROD VM101 promoten; kein öffentliches DEV-Release.

## Ziel und Abgrenzung

MA-031 überführt das vom Betreiber beauftragte kompakte Layout der Standortverwaltung in die **tatsächlich ausgelieferte Frontend-Quelle**:

1. Vier goldene Aktionsschaltflächen **Aktualisieren**, **Sichtfenster**, **Neuer Standort**, **Profile & Freigaben** bilden eine gemeinsame Zeile auf Desktop/iPad; schmale Displays umbrechen in zwei Spalten. Filter und Sortierung bleiben separat.
2. Große Box `SQLite-Verwaltung aktiv` entfällt. Unauffälliger Betriebsmodus **SQLite** oder **Local To-do** wird im unteren rechten Footer angezeigt, mit zugänglicher ausführlicher Statusinformation. Migration bleibt Local To-do bis zum verifizierten `db_active`.
3. Einzelauswahlzähler steht jetzt pro Gruppe im Header (`Gespeicherte Orte · 39 · 0 ausgewählt` bzw. `Archivierte Orte · 4 · 0 ausgewählt`); Zähler berücksichtigt jeweils gefilterte Einträge und deren Selektion.
4. Die Sammelaktionen nutzen eine kompakte Desktop-Zeile; Bestätigungen, HA-Autorisierung, SQLite-Revisionslogik und bestehende Archiv-/Wiederherstellungslogik bleiben erhalten.
5. Scrollbereich, Premium-Rahmen und fixiertes Schließen-X bleiben unverändert.

## Eindeutige Paketidentität für DRA

| Eigenschaft | Wert |
|---|---|
| Produkt | GewitterRadar **V4.14.31 DEV** |
| Build | `V4.14.31-DEV-2026-11-29` |
| Runtime | `41431r1` |
| ModuleSet | `E414-31A1` |
| Native HA-Integration | `0.25.217` |
| DRA-Versionsfeld | `BUILD_VERSION = "4.14.31"` |
| DRA-Git-Quelle | Branch `feature/v4.14-monitored-areas` (nicht alter Release-Tag) |

Versionsidentität wird über `frontend/version.js`, `custom_components/gewitterradar/build_info.py`, `manifest.json`, `const.py`, `frontend/module-manifest.js`, `frontend/gewitterradar.js`, `frontend/panel.js`, Controls-/MA-Importrevisionen, Runtime-Manifest und DRA-Provenance synchronisiert.

## Nachweise / Abnahme

- Regression `tests/test_ma031_manager_compact_layout.mjs`, bestehende Standort-/Profil-/GeoPoint-/Migrationstests und konsolidierte MA-CI.
- `.github/workflows/ma-v41426-dev-build-sync.yml` baut die kanonische Frontend-Quelle und committed die Mirror-Dateien `custom_components/gewitterradar/frontend`, `dashboard/dist`, `SHA256SUMS_FRONTEND.txt` und `frontend/assets.json`.
- **CI-Nachweis: PASS** – [MA_V41431_CI_PASS.md](MA_V41431_CI_PASS.md), GitHub-Actions-Run `46247487957`, getesteter SHA `71c1a667b3968de722d050c7dd748dc00f12a1cd`. Alle einschlägigen MA-020/021/022/023/031-Regressionsprüfungen liefen durch; der Workflow hat den canonical Frontend-Build und die Auslieferungsspiegel aktualisiert.
- **Mirror-Prüfung: PASS** – `version.js`, `modules/monitored-areas/location-manager.js`, `modules/ui/controls.js`, `modules/ui/settings-vault-view.js` und `module-manifest.js` sind byteidentisch zwischen `frontend/`, `custom_components/gewitterradar/frontend/` und `dashboard/dist/`.
- **T2-Realabnahme:** DRA auf DEV VM109, Branch explizit auswählen und nach Versions-/SHA-Anzeige nur durch Betreiber installieren. Im Anschluss Standortverwaltung auf Desktop/iPad testen, Filter, Listen, Gruppenzähler, SQLite-Kennung und Profilzuordnung prüfen.
- PRODs, WR-Referenzmodule und öffentliche FINALs bleiben unverändert. Kein automatischer Datenbankimport, keine automatische Löschung.

## Rollback

Falls die neue Ansicht im DEV nicht funktioniert, den vorherigen erfolgreich getesteten V4.14.30 Stand per ausdrücklich gewähltem Commit/Restore oder DEV-Snapshot wiederherstellen. Keine Produktionsmigration auslösen.
