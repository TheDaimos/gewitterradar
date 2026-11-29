# GewitterRadar V4.14.33 DEV – Blitzortung-Tracker reparieren und Zähler fest zuordnen

Datum: 29.11.2026 · Repository: `TheDaimos/gewitterradar` · Branch: `feature/v4.14-monitored-areas`.  
**Nur DEV VM109; öffentliche FINAL- und PROD-Versionen unverändert.**

## Betreiberbefund / Ursache

Home Assistant kann die Entity-ID des GewitterRadar-Referenztrackers ändern, z. B. bei einem neuen Bereich „Draußen“ oder „3rd Party Apps“. Das virtuelle Gerät besitzt weiterhin seine stabile Entity-Registry-Identität, aber die **Blitzortung-Integration speichert eine textuelle Referenz** in der ConfigEntry-Eigenschaft `data.location_entity`. Diese kann weiterhin auf `device_tracker.gewitterradar` zeigen, während HA inzwischen z. B. `device_tracker.draussen_gewitterradar` führt. Das ist keine neue Blitzortung-Location und kein Problem des neuen SQL-Standortregisters, sondern eine **stale ConfigEntry-Verknüpfung**.

Es ist nicht ausreichend, die gefundenen Tracker nur lesend im GR-Popup zu zeigen. Repariert werden muss die tatsächliche, von Blitzortung verwendete Location-Entity-ID. Bei gleicher Gelegenheit muss GewitterRadar einen vom Standardnamen abweichenden **Blitzzähler dauerhaft verwenden können**.

## Tatsächliche Umsetzung

### Backend, HA-authentifiziert

- Das bestehende admin-gesteuerte `gewitterradar/data_sources` meldet neben den Blitzortung-Entries jetzt **alle vorhandenen, koordinatentauglichen `device_tracker.*`**, den ausgewählten Quellen-Entry und den gebundenen Zähler.
- Ein neues **Admin-geschütztes** WS-Kommando `gewitterradar/blitzortung_assign` nimmt `entry_id`, `tracker_entity_id`, `expected_location_entity` und `counter_entity_id` entgegen.
- Die Zuordnung wird nur mit ausdrücklicher Nutzerbestätigung gestartet. Backend verifiziert den echten Blitzortung-ConfigEntry, den aktuellen textuellen Standort (Compare-and-swap), ein derzeit existierendes Device-Tracker-Objekt mit gültigen Koordinaten und, falls ausgewählt, einen **aktiven, exakt zu dieser Blitzortung-Integration gehörenden Counter-Sensor**.
- Die Backend-Schreiboperation benutzt ausschließlich **Home Assistants ConfigEntry-API**, nicht `.storage` oder interne Datenbanktabellen. Nach Änderung von `data.location_entity` wird die gewählte Blitzortung-Integration neu geladen. Falls das fehlschlägt, wird ihre vorherige Konfiguration wiederhergestellt und ein erneuter Reload versucht. Bei einer Störung wird die Änderung nicht als erfolgreich gemeldet.
- Für Zähler wird in der **eigenen GewitterRadar-ConfigEntry** die stabile **Entity-Registry-ID** zusammen mit der Blitzortung-Entry-ID gespeichert. Damit kann GewitterRadar nach HA-Umbenennungen auch die aktuelle Zähler-Entity-ID auflösen, ohne an der alten `sensor.*`-Zeichenkette festzuhängen.
- `gewitterradar/source_binding` liefert allen angemeldeten Home-Assistant-Nutzern ausschließlich die effektive Quellzuordnung für die Anzeige und den laufenden Zähler, keine Geheimnisse oder Konfigurationsdetails.

### Frontend und Bedienung

- In **Wetterdaten → Blitzortung.org** öffnet die Schaltfläche das Status-/Reparatur-Popup. Es zeigt vorhandene Blitzortung-Locations, die bisherige `location_entity`, die verfügbaren Tracker und die sensorseitig zugehörigen Zähler.
- Der Nutzer wählt **Blitzortung-Location**, **aktuellen Tracker** und **Zähler für GewitterRadar** aus; `Zuordnung speichern & Blitzortung neu laden` fragt ausdrücklich nach Bestätigung.
- Die geänderte Tracker-Entity-ID wird direkt in der betroffenen Blitzortung-Integration gespeichert; die Zählerbindung in GewitterRadar. Ein Neustart von HA und ein Wechsel zwischen Browsern/iPad/Android darf die Auswahl nicht auf die früheren festkodierten Namen zurücksetzen.
- Der bisherige Default (`sensor.home_lightning_counter`) und bestehende manuelle `counter_entity`-Konfigurationen bleiben als Fallback erhalten. Bestehende Wetter-Layer, Source-Status, Blitzaufnahme und andere Datenmodelle bleiben erhalten.
- Unbekannte oder nicht geladene Tracker, Counter aus fremden Entries, veraltete Popup-Auswahl und Blitzortung-Konfigurationen im Koordinatenmodus werden **nicht umgeschrieben**. Die betreffende Auswahl ist dann mit konkreter Fehlermeldung zu korrigieren.
- Damit funktioniert die Reparatur **ohne abgeschlossenen MA-020 SQLite-Cutover**: SQLite-Standortverwaltung und Blitzortung-Integrationsverknüpfung sind unabhängig.

## Prüfungen

- `tests/test_ma033_blitzortung_binding.py` führt die tatsächlichen Python-Funktionskörper isoliert mit Home-Assistant-ConfigEntry-Mocks aus: gespeicherte Zuordnung, Counter mit stabiler Entity-ID nach Umbenennung, Stale-CAS, Fremd-Counter-Ablehnung, Tracker-Validierung und Rollback bei fehlgeschlagenem Reload.
- `tests/test_ma033_blitzortung_binding.mjs`: tatsächlicher Popup-Speicherpfad, Admin-Check, Bestätigungsdialog, aktive HA-Anbindung und ausgewählte Entity-IDs.
- Beide wurden der V4.14.33-Build-CI und dem konsolidierten MA-Gate hinzugefügt. Syntax- und Build-Regressionsprüfungen laufen ebenfalls.
- V4.14.33 DEV / HA **0.25.219**, Runtime **41433r1**, ModuleSet **E414-33A1**.
- **CI-/DRA-Nachweis: PASS** – [MA_V41433_CI_PASS.md](MA_V41433_CI_PASS.md), Workflow `Build V4.14.33 MA opt-in and migration DEV mirrors`, Run `46249710220`, getesteter SHA `923603ed23afe4fd93379c1bccc6a69c6e35805f`. MA-020 bis MA-033-Regressionen einschließlich der echten Backend-Write-/Rollback-Mocks erfolgreich. Quelle und erzeugte Spiegel `custom_components/gewitterradar/frontend` sowie `dashboard/dist` wurden für die sechs maßgeblichen JS-Dateien byteidentisch verifiziert; V4.14.32 ist NICHT die Reparaturversion.
- **Realtests VM109:** 1) Tracker in neuem HA-Bereich umbenennen; 2) Blitzortung-ConfigEntry zeigt alten `location_entity`; 3) Reparatur im Popup bestätigen; 4) ConfigEntry neu geladen, neuer Entity-Name gespeichert, GR-Events sichtbar; 5) Counter-Entity unter HA umbenennen, GR-Zähler folgt über Registry-ID; 6) simulierten Reload-Fehler und Rollback prüfen.

## Abschließende CI- und Paketabnahme

- **Build- und Mirror-Synchronisation PASS:** GitHub Actions [Run 46250112511](https://github.com/TheDaimos/gewitterradar/actions/runs/46250112511), Quell-SHA `dd8a3aaf44278e2bb345ea068847e2899afa94e0`.
- **Konsolidierte Regression und DEV-Paket PASS:** [Run 46250112439](https://github.com/TheDaimos/gewitterradar/actions/runs/46250112439) auf demselben Quell-SHA; beide Jobs `sqlite-and-api` und `dev-package` erfolgreich.
- **Verifiziertes Installationspaket:** GitHub Actions Artifact `GR-V4.14.33-DEV-verified-dd8a3aaf44278e2bb345ea068847e2899afa94e0` (ID `15306330009`), SHA256-/Paketprüfung bestanden.
- **DRA-Buildstand:** `feature/v4.14-monitored-areas`, Version `4.14.33`, HA-Integration `0.25.219`; Native- und Dashboard-Spiegel sind byteidentisch. Kein öffentliches DEV-Release.
- **Noch offen:** Installations-/Sichttest mit einem tatsächlich umbenannten Tracker in DEV VM109. Das Paket wurde erstellt und geprüft, aber der Betreiberinstallation/Live-Integrationstest kann nicht aus GitHub Actions abgeleitet werden.

## Sicherheit / Schutzregeln

Der Schreibvorgang wird **nicht automatisch**, sondern nur vom bestätigenden HA-Administrator ausgeführt. Er beschränkt sich auf einen ausdrücklich gewählten Blitzortung-ConfigEntry und die eigene GR-Quellenbindung. Kein automatischer Tracker-Neubau, keine Änderung an MA-SQLite, keine heimliche Migration, keine Änderungen an WeatherRouter oder dem öffentlichen FINAL. Die Zuordnung für mehrere Blitzortung-Locations kann einzeln repariert werden; der aktive Zähler wird in GR installationsweit festgelegt.

Es ist möglich, dass externe Blitzortung-Versionen bei einem ConfigEntry-Reload ein eigenes Neustart- oder Folgeverhalten haben. Die tatsächliche T2-Abnahme in DEV VM109 bleibt daher verpflichtend. Der konsolidierte CI-Gate wurde ergänzend an den kanonischen Build vor Spiegelvergleich angepasst; parallel gestartete Prüfläufe auf noch nicht synchronisierten Quellcommits können vorher temporär rot gewesen sein.
