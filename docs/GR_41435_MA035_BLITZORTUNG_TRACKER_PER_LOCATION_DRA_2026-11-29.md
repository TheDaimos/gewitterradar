# GewitterRadar V4.14.35 DEV – Blitzortung-Tracker je Location und Quellen-Zähler

**Datum:** 29.11.2026 · **Repo:** `TheDaimos/gewitterradar` · **Branch:** `feature/v4.14-monitored-areas`.  
**Bereitstellung:** Nur DEV VM109 per DRA-Feature-Branch. Weder Main/PROD noch öffentliche DEV-Releases verändern.

## Betreiberanforderung und tatsächliche Implementierung

Die vorhandene Blitzortung-Status- und Zuordnungsansicht konnte bisher lediglich bereits vorhandene Tracker wählen. Wenn Home Assistant `device_tracker.gewitterradar` durch eine Bereichszuordnung umbenennt oder zusätzliche Blitzortung-Locations eigene Tracker benötigen, fehlte eine sichere **automatische tatsächliche HA-Tracker-Erzeugung**. Die Auswahl der **Blitzzähler** soll pro Location automatisch und dauerhaft erfolgen, aber auch manuell änderbar sein.

Die vorliegende Iteration ergänzt:

1. **Tracker pro Blitzortung-ConfigEntry erstellen.** Die native GR-Integration erweitert ihre `device_tracker`-Plattform um den echten GPS-Entity-Typ `GewitterradarBlitzortungLocationTracker`. Die neue Registry-Unique-ID hängt von der eigenen GR-ConfigEntry und der stabilen Blitzortung-ConfigEntry-ID ab, nicht vom angezeigten Namen oder HA-Raum. Die vorgeschlagene HA-Entity-ID lautet `device_tracker.gewitterradar_<location_slug>`, bei fehlenden vorhandenen GPS-Trackern auf ausdrückliche Bestätigung ggf. `device_tracker.gewitterradar`; maßgeblich ist **immer die tatsächlich registrierte ID**, nicht der Namensvorschlag. Namenskonflikte werden durch einen Quell-ID-Suffix behandelt.
2. **Admin-/Einwilligungsgrenze.** `gewitterradar/blitzortung_tracker_create` ist **HA-Admin-only**; nur nach einem eigens gestalteten goldenen Bestätigungsdialog erfolgt ein Schreibvorgang in der **eigenen GR-ConfigEntry**. Die Eingaben Standortname, Längengrad und Breitengrad müssen gültig sein. Die native Device-Tracker-Plattform legt nach GR-Reload die echte Entity an. Wiederholte Anfragen für dieselbe Blitzortung-Entry erzeugen keinen zweiten Tracker. Fehlerhafte Reloads stellen die vorherigen GR-Optionen wieder her.
3. **Direkte Zuordnung zu Blitzortung.** Wenn der neue Tracker tatsächlich aktiv verfügbar ist, kann der bereits etablierte Admin-/Compare-and-swap-Zuweisungspfad die originale Blitzortung-ConfigEntry `location_entity` aktualisieren und die Blitzortung-Integration neu laden. Bei Misserfolg werden die ursprünglichen Einstellungen wiederhergestellt. **Kein bloßes Vorzeige-Dropdown.**
4. **Blitzzähler automatisch je Entry.** Die Integration `mrk-its/homeassistant-blitzortung` stellt pro Entry selbst einen `CounterSensor` mit stabilem `unique_id`-Suffix `-lightning_counter` bereit. GR erzeugt daher **keinen künstlichen Zähler**. Der echte Counter wird über HA Entity Registry und Quell-ConfigEntry-ID erkannt und beim Bestätigen automatisch gebunden, wenn kein Counter manuell gewählt wurde. Manuelle Auswahl anderer aktiver Counter **derselben Blitzortung-Entry** bleibt erlaubt. Persistenz pro Quelle: `CONF_BLITZORTUNG_COUNTER_BINDINGS`; beim HA-Raum-/Entity-Umbenennen wird die aktuelle Sensor-ID anhand der stabilen Registry-ID rekonstruiert. Die bisherige **installationsweite** Counter-Bindung aus V4.14.33 bleibt kompatibel.
5. **Konvertierung vorhandener GPS-Locations.** Blitzortung-Locations im Typ `coordinates` bleiben unberührt, bis der Administrator die explizite Umstellung auf `entity` **im Premium-Bestätigungsfenster** erlaubt. Backend verlangt `allow_coordinates_conversion=true`; die alte Quell-ConfigEntry wird bei fehlgeschlagenem Reload zurückgestellt. Vorhandene ursprüngliche Koordinaten bleiben in der Datenstruktur erhalten.
6. **Quellen-Popup bleibt hochwertig.** Gold-Metallrahmen, vorne über der Wetterdaten-Einstellung geöffnet, Zurück-Chevron, X, Status-Refresh, grün bei vorhandener *und* verknüpfter Entity, gelb bei noch nicht gebundener aber gültiger Entity, rot bei fehlender Entity. Erkennung/Erzeugung je Blitzortung-Location; Name, Koordinaten und Auswahl bleiben für jede Location separat.
7. **Schutzumfang:** keine direkte Manipulation von HA-`.storage`-Dateien, keine automatischen HA-Geräte ohne Admin-Bestätigung, keine SQLite-Schemaänderung, kein To-do-Import, keine Änderung an WR-Providerlogik oder bestehenden GR-Referenzpaaren. Standorte der Monitored-Areas-SQLite und Blitzortung-ConfigEntries sind unabhängige Identitäten; diese Iteration erzeugt **Tracker pro Blitzortung-Location**, nicht ungefragt 43 MA-Tracker.

## Test- und Auslieferungsvertrag

- `tests/test_ma035_blitzortung_multi_tracker.py` führt die *tatsächlichen* nativen Python-Funktionen mit Home-Assistant-Registry-/Reload-Mocks aus: Erstellung von Tracker-Entity, keine doppelte Erstellung, sichere Slugs, zweiter Standort mit gleichem Namen, Berechtigungs-/Validierungsgrenzen, Zurückrollen bei Reload-Fehler, `coordinates`-zu-`entity`-Konvertierung nur mit Einwilligung, tatsächliche CounterSensor-Bindung und Umbenennung.
- `tests/test_ma035_blitzortung_multi_tracker.mjs`: tatsächliche UI-Knopflogik einschließlich Premium-Bestätigung, `create`-, `assign`-WebSocket-Aufrufe, No-Tracker-Defaultnamen und Statusanzeige. Frühere MA-033-/MA-034-Regressionen bleiben erhalten.
- Release-Ziel: **V4.14.35 DEV**, HA Integration **0.25.221**, Runtime **41435r1**, ModuleSet **E414-35A1**. Die Branch-Pipeline muss beide Frontend-Spiegel und alle SHA256-Summen synchronisieren, die konsolidierte CI ein verifiziertes DEV-Paket bereitstellen.
- **Unabhängige Realtests weiterhin nötig auf VM109:** anfangs kein Tracker, Admin-Bestätigung und echte HA-Entity-Registierung, zwei Blitzortung-Locations, CounterSensor nach Reload, HA-Umbenennung und erneutes Bindungslesen, Fehler-/Rollbackpfad, anderer nicht-administrativer Nutzer, Desktop/iPad/Android, sowie bereits bestätigte MA-034-Premiumoberfläche. GitHub-Mocks allein ersetzen keinen solchen DEV-Integrations-Sichttest.
- Fehlerfall: Wer bei der Tracker-Erstellung keine aktive Entity bekommt, erhält den Zustand „Tracker registriert, aber nicht aktiv“; GR behauptet dann keine erfolgreiche Blitzortung-Zuordnung. Kein stilles Anlegen von ConfigEntry-Sensoren.

### Prüfnachweis

Die endgültigen GitHub-Actions-Run-IDs, SHAs und das DEV-Paket werden **erst nach CI PASS und nachweislich byteidentischen Auslieferungsspiegeln** hier ergänzt.

## Sicherheit / Rollback

Admin schreibt nur die nach Bestätigung angeforderte GR-Tracker-Konfiguration und ausgewählte Blitzortung-Entry. Änderungen an fremden Blitzortung-Einträgen sind CAS-geschützt, von HA neu geladen und im Fehlerfall zurückgesetzt; die native GR-Tracker-Registrierung ist durch stabile Unique IDs idempotent. Rückfall auf die zuvor funktionierende V4.14.34 DEV oder VM109-Snapshot ohne PROD-Eingriff.
