# GewitterRadar · Änderungen von Claude – Übergabe für ChatGPT

GewitterRadar · Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Diese Datei listet **alle Änderungen, die Claude an GewitterRadar vorgenommen hat**, damit ChatGPT sie kennt und nachvollziehen kann. Auftrag Christian vom 30.12.2026: **Jede weitere GewitterRadar-Änderung von Claude wird hier fortgeschrieben** (neueste oben), zusätzlich zu CHANGELOG und Einzelbericht.

- Zweig: `feature/v4.14-monitored-areas` (nicht `deploy/dev`). Installation auf HA DEV (VM109) nur durch Christian über DRA. Kein FINAL, keine Installation auf VM101.
- „Inhaltlich geändert“ heißt: mehr als die Versionsanker (`?v=…`, Versionsnummern). Diese Dateilisten sind dieselben, die der Isolationswächter `scripts/test-ma-036-isolation.mjs` über geprüfte Änderungsnachweise (`tests/fixtures/*-reviewed-changes.json`) mit exakten Prüfsummen zulässt. Alle übrigen Module sind nach Normalisierung der Versionsanker unverändert.
- Commits von Claude tragen den Autor „Claude“; die nachfolgenden `build(gr): regenerate …`-Commits stammen vom CI-Bot (Lieferspiegel und SHA256).

---

## V4.14.81–83 DEV · 02.01.2027 · Status-Performance, Skalierung, Transportgrenzen, Diagnose (Master-Auftrag VI)

- **Stand:** implementiert und lokal getestet, auf `feature/v4.14-monitored-areas` gepusht. Nicht installiert, nicht auf HA DEV geprüft, nicht abgenommen. Schema V12 unverändert.
- **Commits:** `ed6d361b` (.81), `05bf45c4` (.82), `13773224` (.83); installierbar `47ac1c81` (CI-Spiegel).
- **Wichtig für neue Arbeit:** Statusabfragen laufen über `Database.async_read(..., status=True)` mit `database.memo`; lange Lesevorgänge nie auf dem Schreib-Thread ausführen. Neue API-Operationen brauchen einen Fall in `tests/test_ma_rights.py`.
- **Inhalt:** siehe CHANGELOG. **Bericht:** [Abschlussbericht VI](GR_V414_MASTER_VI_ABSCHLUSSBERICHT_2027-01-02.md).

---

## V4.14.74–80 DEV · 01./02.01.2027 · Auswahllisten, Fenster, Import-Fehler, Diagnose

- **Stand:** 4.14.74–76 von Christian installiert; Auswahllisten und Fenster am Telefon abgenommen. 4.14.77–80 (Master-Auftrag V) implementiert und lokal getestet, CI grün, nicht installiert. Kein Schemawechsel (V12).
- **Commits:** `bb89da68` (.77), `9c7c3b7f` (.78), `a94bdab9` (.79), `92fabae9` (.80).
- **Wichtig:** 4.14.79 behebt einen echten Importfehler (Anfragen über 16 KB wurden abgewiesen).
- **Inhalt:** siehe CHANGELOG. **Bericht:** [Abschlussbericht V](GR_V414_MONITORED_AREAS_V41480_ABSCHLUSSBERICHT_2027-01-02.md).

---

## V4.14.68–73 DEV · 01.01.2027 · Langzeitbetrieb, Übersetzungen, PDF, Sicherungen, Import, Diagnose

- **Stand:** implementiert und lokal getestet; nicht installiert, nicht auf HA DEV geprüft, nicht abgenommen. Kein Schemawechsel (V12).
- **Commits:** `c8b9aa94` (.68), `fd18bcc4` (.69), `063b1c12` (.70), `e213ea0d` (.71), `11e40ee6` (.72), `adb1c144` (.73).
- **Inhalt:** siehe CHANGELOG. Neue Dateien: `frontend/modules/monitored-areas/pdf-fonts.js`, `frontend/assets/gewitterradar-pdf-fonts-v1.bin`, `scripts/make-pdf-fonts.py`.
- **Bericht:** [Abschlussbericht](GR_V414_MONITORED_AREAS_V41473_ABSCHLUSSBERICHT_2027-01-01.md).

## V4.14.66 DEV · 01.01.2027 · Schema V12, 100 km, Zustände, Events, Import

- **Stand:** implementiert und lokal getestet; nicht installiert, nicht auf HA DEV geprüft, nicht abgenommen.
- **Inhaltlich geändert:** `monitored_areas/` (`storage/schema.py`, `capture_schema.py`, `storage/database.py`, `storage/repositories.py`, `runtime.py`, `states.py` neu, `event_store.py`, `ha_events.py` neu, `capture.py`, `api.py`, `permissions.py`, `transfer.py`, `analysis.py`, `consumer.py`, `entities.py`, `notifications.py`, `journal.py`), `sensor.py`; Frontend `monitored-areas/`, `ui/controls.js`.
- **Bericht:** [Gesamtstatus](GR_V414_MONITORED_AREAS_V41466_GESAMTSTATUS_2027-01-01.md).

## V4.14.59 DEV · 31.12.2026 · B3: Push, Probealarm, Aktivierungsschalter

- **Stand:** implementiert, lokal getestet, committet und gepusht (`eb73abd3`, Bot `909d3316`), öffentliche CI 24/24 ausgelöste Läufe grün; nicht installiert, nicht auf HA DEV geprüft, nicht abgenommen.
- **Inhalt:** zwei Admin-Schalter (aus), V11 nur bei aktiviertem Versand, `notification_outbox`, Versandbegrenzung 30/Minute (5–60 einstellbar), getrennte Zählung, eigene Versandversuche je Gerät, kritisch nur erste Meldung.
- **Bericht:** [`GR_V414_MONITORED_AREAS_B3_BERICHT_2026-12-31.md`](GR_V414_MONITORED_AREAS_B3_BERICHT_2026-12-31.md).
- **Nächster Schritt:** [VM109-Abnahmeplan](GR_V414_MONITORED_AREAS_VM109_ABNAHMEPLAN_2026-12-31.md), nur vorbereitet; Installation braucht Christians Freigabe. B4 erst nach dieser Prüfung.

## V4.14.58 DEV · 31.12.2026 · CI-Reparatur zu B2

- **Stand:** committet, gepusht (`05f2eab6`, Bot `56bf1387`), öffentliche CI 11/11 ausgelöste Läufe grün; nicht auf HA DEV geprüft, nicht abgenommen.
- **Inhalt:** `mobile_app` in `after_dependencies`, `test_manifest.py`, Bibliotheks-Installationsschritt in `validate.yml`, Versionsanker und Spiegel. Keine fachliche Änderung, keine Schemaänderung.
- **B3:** nicht enthalten; wird lokal weiterentwickelt.

## V4.14.57 DEV · 31.12.2026 · Monitored Areas B2: Ziele und Profileinstellungen

- **Stand:** implementiert, lokal getestet, zum Commit freigegeben; nicht auf HA DEV geprüft, nicht abgenommen. Kein Versand.
- **Inhaltlich geändert:** `monitored_areas/api.py`, `capture.py`, `runtime.py`, neu `notify_targets.py`, `source_status.py`; `location-manager.js`, `location-port.js`, `ui/controls.js`, neu `notification-settings.js`; `build-frontend.mjs`; Tests `test_ma_notifications.py`, `test_ma_notification_dialog_ui.py`, `test_ma037`, `test_ma038`.
- **Bericht:** [`GR_V414_MONITORED_AREAS_B2_BERICHT_2026-12-31.md`](GR_V414_MONITORED_AREAS_B2_BERICHT_2026-12-31.md).

## V4.14.56 DEV · 31.12.2026 · Monitored Areas B1: Sitzungen und Schema V10

- **Stand:** implementiert und lokal getestet, Rückfall isoliert durchgespielt; nicht auf HA DEV geprüft, nicht abgenommen.
- **Inhaltlich geändert (`monitored_areas/`):** `capture.py`, `event_store.py`, `runtime.py`, `storage/schema.py`; neu `sessions.py`, `storage/backup.py`, `storage/capture_schema.py`, `storage/recovery_tool.py`; Tests `test_ma_sessions.py`, `test_ma_migration.py`.
- **Bericht:** [`GR_V414_MONITORED_AREAS_B1_BERICHT_2026-12-31.md`](GR_V414_MONITORED_AREAS_B1_BERICHT_2026-12-31.md).

## V4.14.55 DEV · 31.12.2026 · Monitored Areas A1–A3: Ereigniserfassung

- **Stand:** implementiert und lokal getestet; nicht auf HA DEV geprüft, nicht abgenommen. Standard aus (zweites Opt-in).
- **Bericht:** [`GR_V414_MONITORED_AREAS_A1_A3_BERICHT_2026-12-31.md`](GR_V414_MONITORED_AREAS_A1_A3_BERICHT_2026-12-31.md) (Umfang, Tests, Grenzen, Risiken).
- **Inhaltlich geändert:** neu `monitored_areas/{capture,event_store,geo,sources}.py`; Hooks in `monitored_areas/{__init__,config,runtime}.py`; `tests/test_ma_capture.py`, `tests/fixtures/ma-capture-reviewed-changes.json`, `scripts/test-ma-036-isolation.mjs`. Alles Übrige sind Versionsanker und gebaute Spiegel (HA 0.25.241, `41455r1`).
- **Freigabe:** Christian, 31.12.2026. Rückfall: V4.14.54 (`58e06502`).

## Dokumentation · 31.12.2026 · Monitored Areas: Statusabgleich und Abschlussplan (ohne Versionswechsel)

- **Neu:** [`docs/GR_V414_MONITORED_AREAS_ABSCHLUSSPLAN_2026-12-31.md`](GR_V414_MONITORED_AREAS_ABSCHLUSSPLAN_2026-12-31.md), Commit `0710c336ef2f802b780f8bf2d03fddd2f538a46a`.
- **Zweck:** hält fest, was an Monitored Areas wirklich vorhanden ist, und plant die fehlende End-to-End-Überwachung (Empfang, Zuordnung, SQLite, Neustart/Ausfall, Sitzungen, Push, Historie/Export, DEV-Abnahme).
- **Kernbefund:** Schema und Schreibfunktionen sind da, haben aber keinen produktiven Aufrufer; kein Ereignis-Listener, kein Benachrichtigungsaufruf.
- **Entscheidungen:** Abschnitt 4 trennt Entschiedenes (Konzept, Freigabe 31.12.2026) von offenen Details mit Vorschlägen. Die Vorschläge sind nicht abgenommen.
- **Stand:** nur Dokumentation. Kein Code geändert, nicht auf HA DEV geprüft, keine Installation, kein FINAL. CHANGELOG und Versionsanker unverändert.
- **CI auf `29e608a20af13c7e62eea7995bc02cd8fa634845`:** 3 von 3 ausgelösten Läufen erfolgreich: [Validate Gewitterradar integration](https://github.com/TheDaimos/gewitterradar/actions/runs/52968728619), [Validate shared Gewitterradar frontend](https://github.com/TheDaimos/gewitterradar/actions/runs/52968728538), [Hi-Res asset retention](https://github.com/TheDaimos/gewitterradar/actions/runs/52968728572). Die MA-Workflows haben Pfadfilter und liefen nicht; die CI belegt keine Monitored-Areas-Funktion.

## V4.14.54 DEV · 30.12.2026 · Radar mit Premium Map Engine: kein Doppelladen mehr

- **Befund:** Bilder Christian 18:37 (Chrome Android, Premium Map Engine aktiv): ab Zoom 7 alles schraffiert, DWD-Radar fehlt oder verschwindet; mit Leaflet in Ordnung. WR-Monitor auf DEV: 41 Mosaik-Anfragen in rund 4 min, je ~90 ms, immer DWD + OPERA.
- **Ursachen:** (1) Premium Map Engine ≤ 0.10.4 legte je Antwort eine neue Radarebene mit leerem Vorrat an, brach laufende Downloads ab und zeichnete abgebrochene Kacheln schraffiert; behoben zentral in PME 0.10.5 (gemeinsamer Kachelvorrat `createTileStore` in `src/layers/radar-tiles.js`). (2) In GewitterRadar lud die verdeckte Leaflet-Karte dieselben Kacheln zusätzlich; die Engine bekam `v2Snapshot` erst nach Leaflets erster Kachel.
- **Änderung:** `_weatherRadarTryMosaic`: Nach der Vertragsprüfung und bei aktiver Engine (`_weatherRadarPmeActive()` → `mapEngineView`) wird die Leaflet-Ebene verworfen, eine bestehende entfernt und `v2Snapshot` direkt gesetzt (`pme_handoff`, `state.pmeHandoff`). Kein 8-s-Kaltstart-Takt, solange die Engine zeichnet. `_weatherRadarRunPreload` ruht bei aktiver Engine. `map-engine.js` `stop()`: Abschalten der Engine löst `_scheduleWeatherRadarRefresh('map-engine-off',0,{force:true})` aus.
- **Inhaltlich geändert:** `frontend/modules/weather/precipitation-layer.js`, `frontend/modules/map/map-engine.js`
- **Tests:** neu `tests/test_gr_pme_radar_handoff.mjs` (in beiden Workflows); Nachweis `tests/fixtures/radar41454-reviewed-changes.json`, Kette `approved54` in `scripts/test-ma-036-isolation.mjs`; Versionsanker 4.14.54 / `41454r1` / 0.25.240 in `tests/test_ma_frontend_module_registration.py`, `tests/test_ma026_navigation_geopoint.mjs`, `tests/test_ma_location_manager.mjs` und beiden Workflows.
- **Nachweis:** CI-Regressionsblock lokal 78/78. Stresstest gegen die echte PME (12 Antworten in 8 s, langsame Kacheln): PME 0.10.4 startete 72 Downloads für 6 Kacheln und zeigte während der Bewegung kein Radar; PME 0.10.5 lud 6 und zeigte das Radar durchgehend.
- **Offen:** Abnahme am Gerät durch Christian; Leistung auf dem Telefon kann nur er beurteilen.
- **Nachtrag:** Mit `87b14318` gerieten lokale Prüfausgaben (`.task41443`–`.task41446`, 142 Testbilder) ins Repo; die CI erzeugt sie neu, der Bot-Commit scheiterte deshalb an „unstaged changes“. Folgecommit entfernt sie aus dem Repo und trägt `.task4*/` in `.gitignore` ein.

## V4.14.53 DEV · 30.12.2026 · Radar-Mosaik bricht bei Zoom 4–6 nicht mehr ab

- **Befund:** HA-DEV-Systemlog, Chrome Android: `RangeError: Too many ordinary layers` in `drawVerifiedRasterMosaicTile` (`raster-compositor.js`), Aufruf aus `repaint` → Satellitenteil (`lastNASAResult=…`) der Mosaik-Ebene in `raster-mosaic-grid-layer.js`.
- **Ursache:** Mehr als 4 Bilder je Kachel sind nur für „geplante Teilkacheln“ erlaubt. Erkannt wurde nur `raster_plan`. Die NASA-IMERG-Teilkacheln sind aber über `spatial_policy` (`exclusive_tiles_v1` / `radar_mask_v2`, Zoom ≤ 6) von WeatherRouter erteilt (`nasa-spatial.js`, `sourceTileGrants`). Bei Zoom 4–6 liegen bis zu 16 davon in einer Kartenkachel → Abbruch der ganzen Kachel.
- **Änderung:** In `drawVerifiedRasterMosaicTile` gilt ein Plan aus `raster_plan` **oder** aus `spatial_policy` dieser beiden Arten. Weiterhin abgewiesen: doppelte Teilkacheln, nicht erteilte Teilkacheln, falsche Zoomstufe; die Grenze von 4 ungeplanten Ebenen bleibt.
- **Inhaltlich geändert:** `frontend/modules/weather/p7-010/raster-compositor.js`
- **Tests:** neu `tests/test_gr_nasa_grant_fragments.mjs` (stellt den Fehler nach; prüft auch, dass Duplikate, nicht erteilte und ungeplante Ebenen weiter abgewiesen werden). Nachweis `tests/fixtures/radar41453-reviewed-changes.json` (Kette `approved53` im Isolationswächter). Versionsanker 4.14.53 / `41453r1` / 0.25.239 in `tests/test_ma_frontend_module_registration.py`, `tests/test_ma026_navigation_geopoint.mjs`, `tests/test_ma_location_manager.mjs` und beiden Workflows.
- **Nachweis:** CI-Regressionsblock lokal 77/77; GitHub-CI auf `0b732795` alle 10 Läufe grün, Spiegel-Commit `82a6970c`.
- **Offen:** Abnahme am Gerät durch Christian.

## V4.14.52 DEV · 30.12.2026 · Dynamische Mondengine zurück, echter Blutmond, Mondfinsternisse

- **Auftrag:** Die Mondengine wurde in GewitterRadar entwickelt, in Weather Station Premium 3.9.2 weiterentwickelt (Commit `7aed80f`) und kommt zurück. Bilder „absolut brillant“, Silber wie Blutmond; Ausrichtung „tatsächlich“.
- **Neu:** `frontend/modules/lunar-engine/` (7 Module, Herkunftszeile mit WSP-Commit): `lunar-assets.js` (wörtliche `new URL('../../assets/moon/engine/…',import.meta.url)`, nötig für den Asset-Scanner des Builds), `lunar-cache.js`, `lunar-eclipse.js`, `lunar-engine.js`, `lunar-geometry.js`, `lunar-masters.js`, `lunar-renderer.js`. Bilder `frontend/assets/moon/engine/{silver,blood}-{normal,high,extra}.webp`. Entfernt aus allen drei Laufzeitbäumen: 16 Phasen-PNGs und Platin-Master (Originale bleiben in `docs/design/legend-hub/moon/`, Blutmond-Original in `docs/design/lunar-engine/`).
- **Inhaltlich geändert:** `frontend/modules/weather/moon-legend.js` (großer Mond über `lunarNow`, gerechnet in der angezeigten Größe, Neuzeichnen bei > 12 % Größenänderung; Phasenübersicht über `canonicalPhase`; Knopf „Mondfinsternis ansehen“ als gekennzeichnete Simulation; Zeile „Nächste Mondfinsternis“ aus WeatherRouter), `frontend/modules/weather/legend-hub-locales.js` (17 Schlüssel × 19 Sprachen), `frontend/modules/map/map-engine.js` (Kartenhimmel nutzt das echte Blutmond-Original), `scripts/build-frontend.mjs` (Modulliste ab Patch 52).
- **Abhängigkeit:** WeatherRouter ≥ 1.0.7.4 für Mondfinsternisse (`lunar_eclipse` im Mondvertrag `weather_router.moon.v1`), optional.
- **Tests:** neu `tests/test_gr_lunar_engine.mjs`; angepasst und begründet `scripts/test-moon-legend-contract.mjs`, `scripts/test-moon-legend-browser.cjs` (Engine statt Phasen-PNGs); Nachweis `tests/fixtures/moon41452-reviewed-changes.json`.
- **Speicher:** Mondbilder je Lieferbaum 15,9 MB → 6,4 MB.
- **Stolperstein Lieferung:** `scripts/sync-dev-release.mjs` setzt `purpose` in `custom_components/gewitterradar/dra-deployment-provenance.json` zurück; die CI verlangt `/MA-020.*DEV VM109.*NOT FINAL/` und `/MA-020.*SQLite.*NOT FINAL/` (Folgecommit `8bf62a1f`).
- Bericht: `docs/GR_41452_LUNAR_ENGINE_2026-12-30.md`.

## V4.14.51 DEV · 29.12.2026 · Gelände auf der Premiumkarte

- Einstellungen → Kartendarstellung → Gelände: Aus / Schattierung / Schattierung und 3D, je Gerät; Vorgabe Schattierung, keine Überhöhung. Daten über die Premium Map Engine (DGM200 BKG, sonst SRTM30). Quellenzeile mit vollem Lizenzwortlaut; Standortknopf rückt darüber.
- **Inhaltlich geändert:** `frontend/modules/map/map-engine.js`, `frontend/modules/map/map-engine-locales.js`.
- Benötigt Premium Map Engine 0.10.4 (Integration 0.11.7); ältere laufen unverändert. Bisherige GR-Karte unberührt.
- Folgecommit `368118a4`: `purpose` der Lieferherkunft (wie oben).

## V4.14.50 DEV · 29.12.2026 · Kartenstile mit Vorschau, Gewitterwolken nachts lesbar

- Gewitterwolken bekommen nachts kühles Oberlicht; bei geneigter Karte verdecken Wolken Ortsnamen dahinter.
- Kartenstile als Karten mit Vorschaubild (dunkel/hell getrennt); eigene Auswahlfelder statt Betriebssystem-Auswahl, Schalter für Ein/Aus; Finger, Maus, Tastatur.
- **Inhaltlich geändert:** `frontend/modules/map/map-engine.js`; Tests `tests/test_gr_map_engine.mjs`.
- Benötigt Premium Map Engine 0.10.3 (Integration 0.11.6).

## V4.14.49 DEV · 29.12.2026 · Gewitterwolken mit fester Größe und eigenen Formen

- Behoben: Wolken entstanden je Zoomstufe neu und klein. Jetzt fester Ort, Form, Richtung und Größe in km, solange dort Blitze gemeldet sind; sechs Formen; bis zu 16 Wolken (Flüssig 8, Hohe Qualität 24). Reine Illustration.
- **Inhaltlich geändert:** `frontend/modules/map/map-engine.js`; Tests `tests/test_gr_map_engine.mjs`.
- Benötigt Premium Map Engine 0.10.2 (Integration 0.11.5).

## V4.14.48 DEV · 28.12.2026 · Premiumkarte ruhiger, mit Gewitterwolken

- Behoben: Wind, Temperatur, Fronten wurden jede Sekunde neu aufgebaut; Radarbild verschwand nach dem Verschieben bis zum neuen Bild.
- Neu: Gewitterwolken-Illustration mit Blitzen (letzte 30 min, abschaltbar, als Illustration benannt; Zählung, Cluster, Radien, Warnungen unberührt), Satellitenwolken, Darstellung Automatisch / Flüssig / Hohe Qualität.
- **Inhaltlich geändert:** `frontend/modules/map/map-engine.js`, `frontend/modules/map/map-engine-locales.js`, `frontend/modules/core/card-lifecycle.js`, `frontend/modules/location/radii-map.js`, `frontend/modules/weather/layer-menu.js` (Haken für die Premiumkarte; Nachweis `tests/fixtures/pme41447-reviewed-changes.json`). Folgecommit `1f4f0614`: Blitze erhellen die Wolken.

## V4.14.47 DEV · 28.12.2026 · Kartenengine wählbar (Premium Map Engine optional)

- Einstellungen → Kartendarstellung → Kartenengine. Vorgabe bleibt die bisherige GR-Karte; optional zeichnet die Premium Map Engine (eigene Integration): zehn Kartenstile, Sonne, Mond, Sterne, Drehen/Neigen. Bei Ausfall zeichnet die bisherige Karte weiter, mit Grund und „Erneut verbinden“.
- **Neu:** `frontend/modules/map/map-engine.js`, `frontend/modules/map/map-engine-locales.js`; `scripts/build-frontend.mjs` (Modulliste ab Patch 47).
- **Inhaltlich geändert (Haken):** `frontend/modules/core/card-lifecycle.js`, `frontend/modules/location/radii-map.js`, `frontend/modules/weather/layer-menu.js`; Nachweis `tests/fixtures/pme41447-reviewed-changes.json`. Tests `tests/test_gr_map_engine.mjs`.
- CI-Folgecommit `dc94a3e1`: Identitätsprüfungen und `habluetooth`-Pin für den HA-2026.9-Testaufbau (`.github/workflows/ma-v9-consolidated-regression.yml`, `.github/workflows/validate.yml`, `scripts/test-v41169-data-sources.mjs`).
- Bericht: `docs/GR_41447_PREMIUM_MAP_ENGINE_2026-12-28.md`.

## V4.14.46 DEV · 08.12.2026 · Mond-Silberglas aus der Weather Station

- Neues Rahmenmaterial „Leuchtendes Silberglas“, Glashintergründe „Klares Kristallglas“ und „Dunkles Milchglas“; Auswahl per langem Druck auf den Mond, gespeichert im Settings Vault (Schema erweitert, alte Profile unverändert).
- **Inhaltlich geändert:** `custom_components/gewitterradar/vault_schema.py`, `frontend/modules/weather/moon-legend.js`, `legend-hub-locales.js`, `legend-hub-model.js`, `legend-hub-view.js`; Nachweis `tests/fixtures/moon41446-reviewed-changes.json`. Tests `scripts/test-moon-41446-silver-glass.cjs`, `scripts/test-moon-4132-schema.py`, `scripts/test-moon-4132-visual.cjs`, `scripts/test-v412-vault-schema.py`. CI-Folgecommit `b09230e1` (Leaflet für den Browsertest).
- Bericht: `docs/GR_41446_MOON_SILVER_GLASS_2026-12-08.md`.

---

## Lieferablauf, wie Claude ihn anwendet

1. Änderung, dann `node scripts/sync-dev-release.mjs <Commit vor der Änderung>` (Version, Laufzeitrevision, Versionsanker aller Module).
2. `purpose` in `dra-deployment-provenance.json` auf den CI-Wortlaut setzen (siehe V4.14.52).
3. `node scripts/build-frontend.mjs`; neue Module brauchen den Eintrag in der Modulliste von `build-frontend.mjs`, neue Bilder wörtliche `new URL(...)`-Verweise und `frontend/assets.json`.
4. Geänderte fremde Module: geprüfter Nachweis `tests/fixtures/<name>-reviewed-changes.json` und Kettenglied in `scripts/test-ma-036-isolation.mjs`.
5. Versionsanker in den drei Tests und beiden Workflows nachziehen; CI-Regressionsblock lokal (77 Prüfungen); CHANGELOG; Push nur nach Christians Bestätigung; der CI-Bot erzeugt die Lieferspiegel.

## Verwandte WeatherRouter-Änderungen von Claude (Zweig `WR-1.0.7.xx`)

GewitterRadar ist Verbraucher. Wichtig zum Verständnis:
- **1.0.7.4:** Mondfinsternisse im Mondvertrag (`lunar_eclipse`, astronomy-engine), genutzt von V4.14.52.
- **1.0.7.5:** neuer Befehl `weather_router/consumer/road_ring` (Straßenmessstellen); Fehlerbehebung `station_ring` (lieferte auf echtem HA nie Werte); 5-Minuten-Prüfung, sobald eine DWD-Veröffentlichung fällig ist.
- **1.0.7.6:** DWD-SYNOP (`weather/weather_reports/synoptic/germany/`, rollierend etwa alle 5 min) als schnellere Quelle der DWD-10-Minuten-Stationswerte, zentral in WeatherRouter gepuffert; jede Stationsabfrage liefert den neueren Wert derselben Station. Ohne Verbraucheränderung wirksam.

## Offene Punkte (Stand 30.12.2026)

- Christian meldet, die Leistung in GewitterRadar sei „nicht mehr so gut“. Noch nicht untersucht; erst nach seinem Update und mit Angabe von Situation und Gerät. Behauptungen zur Leistung auf dem Telefon nur durch Christian.
- Radarfarben fehlten in der Regionalkarte von **Weather Station Premium** (nicht GewitterRadar). WeatherRouter-Antwort, DWD-Kacheln und Premium Map Engine sind im Browser geprüft und in Ordnung; Live-Nachstellung mit WR-Abfrageprotokoll steht aus.

## 31.12.2026 – Realtest V4.14.59 auf HA DEV (nur Dokumentation)
Ergebnisse, Doppelmeldungsanalyse und Korrekturvorschlag: `docs/GR_V414_MONITORED_AREAS_REALTEST_VM109_2026-12-31.md`. Kein Code geändert, nicht vom Betreiber abgenommen.
Hinweis zum VM109-Abnahmeplan: Schritt 2 (bisherige SQLite-Migration) und die zweite Blitzortung-Instanz in Schritt 3 sind durch die Freigabe zur Realabnahme eingeschränkt.

## V4.14.60 DEV: Wiederholschutz für Blitzmeldungen (31.12.2026)

Stand: **implementiert und lokal getestet**. Nicht installiert, nicht auf HA DEV geprüft, nicht abgenommen.

- Details, Begründung und Grenzen: `GR_V414_MONITORED_AREAS_WIEDERHOLSCHUTZ_2026-12-31.md`.
- Code: `monitored_areas/event_store.py`, `notifications.py`, `sessions.py`, `capture.py`, `api.py`. Tests: `tests/test_ma_repeats.py`.
- `session_reports` kann mehr Zeilen haben als `event_count`.
- CI: Der erste Lauf auf `d51378b5` scheiterte im Isolationswächter, weil der Review-Eintrag fehlte. Ergänzt mit `tests/fixtures/ma-repeat-reviewed-changes.json` und in `scripts/test-ma-036-isolation.mjs`; Produktdateien unverändert, Version bleibt 4.14.60.
- Offen: Anzeige von `repeat_status` im Journal-Dialog, Realtest auf VM109.

## V4.14.60 DEV: Realtest vorbereitet, Installation gesperrt (31.12.2026, 22:51)

Stand: **nur vorbereitet**. Testplan, Sicherungsbedingungen, Abfrage und Risiken: `GR_V414_MONITORED_AREAS_REALTEST_V41460_PLAN_2026-12-31.md`.

- Betreiberfreigabe zur Installation gilt erst nach ausdrücklich bestätigtem Vollklon von VM109.
- VM109 läuft unverändert mit .59, Erfassung aktiv, Push aus. Nichts installiert oder geändert.
- Deploy Relay Agent: Branch `feature/v4.14-monitored-areas` wählen, nicht die Empfehlung `deploy/dev`.

## 2027-01-01 — V4.14.61 DEV: Blitzjournal mit Tagesansicht und Export

- Implementiert: `monitored_areas/journal.py` (lesend), API `journal_days`/`journal_page`; `frontend/modules/monitored-areas/journal.js` und `journal-export.js` (CSV und PDF ohne Fremdbibliothek). Setzt MA-042/MA-043 um; MA-044 (JSON/ZIP) ist nicht enthalten.
- Getestet (lokal): `tests/test_ma_journal.py`, `tests/test_ma_journal_export.mjs`, bisherige MA-Suite, Isolationsprüfung (neue Freigabe-Datei `ma-journal-reviewed-changes.json`), Sichtprüfung im Headless-Browser mit künstlichen Daten.
- Nicht geprüft: Installation auf HA DEV, echte Daten, Dateispeichern in der Companion-App, Anzeige und Links in PDF-Programmen auf dem Handy.
- Offen: Radius bis 100 km (braucht Schemaänderung).

Ausführliche Übergabe: `docs/GR_V414_MONITORED_AREAS_V41461_UEBERGABE_2027-01-01.md`. PDF-Gestaltung am Beispiel vom Betreiber für gut befunden.

## 2027-01-01 — V4.14.62 DEV: 24-h-Wiederholschutz, Status, häufige Einschlagorte

Implementiert und lokal getestet; nicht installiert, nicht abgenommen. Übergabe: `docs/GR_V414_MONITORED_AREAS_V41462_UEBERGABE_2027-01-01.md`.

## V4.14.63 DEV – Paket A des Master-Folgeauftrags (01.01.2027)

- Neu: `monitored_areas/analysis.py` (nur lesend), WS-Operation `analysis` (1–10 Standorte, jeder gegen das Profil geprüft), `frontend/modules/monitored-areas/analysis.js` und `analysis-export.js`; PDF-Objektaufbau in `journal-export.js` als `assemblePdf` gemeinsam genutzt.
- Implementiert und lokal getestet: ja. HA DEV geprüft: nein. Betreiberabnahme: nein.
- Bekannte Grenze: Pausen/ausgeschaltete Überwachung hinterlassen keine Lückeneinträge; Zeiträume heißen deshalb nie „vollständig“.
- Das Journal selbst lädt je Standort weiterhin alle Meldungen in den Speicher (1-Eintrag-Cache); bei sehr großen Beständen noch zu prüfen.

## V4.14.63 – Pakete B und C (01.01.2027)

- B: Wiederholregeln geprüft und Grenzen getestet, keine Regeländerung (`docs/GR_V414_MONITORED_AREAS_WIEDERHOLREGELN_PRUEFUNG_2027-01-01.md`).
- C: `consumer.py` (Op `consumer_status`), `entities.py` + `entity_base.py`, Plattformen `sensor.py`/`binary_sensor.py`, Ops `entities_get`/`entities_set` (nur Admin), Dialog `ha-entities.js` (vierte Karte „Home Assistant“ in den Standortdetails, noch nicht visuell abgenommen).
- Getroffene, leicht änderbare Entscheidungen: nur Admin darf Entitäten einschalten; Zähler = letzte 24 h; „kein Gewitter“ nur bei abgedecktem, aufgezeichnetem Standort, sonst unbekannt.
- Offen (MA-048 Event-Bus): braucht ein eigenes Opt-in je Standort, dafür Speicherplatz (voraussichtlich Schema 12, ältere Versionen könnten die Datenbank dann nicht öffnen). Nicht umgesetzt.
- Lokal getestet (auch mit echter HA-Testinstanz für die Entitäten); HA DEV: nein; abgenommen: nein.

## V4.14.63 – Paket D (01.01.2027)

- `monitored_areas/maintenance.py`, Ops `maintenance_status`, `backup_list/create/check/restore`, `backup_auto_set` (alle nur Admin), Dialog `maintenance.js`. Nutzt `storage/backup.py` und `storage/recovery_tool.restore`. Kein Schemawechsel.
- Nur mit Wegwerf-Datenbanken getestet; keine Wiederherstellung auf VM109.
- Grenzen: Startet die Datenbank wegen Beschädigung gar nicht, ist der Dialog nicht erreichbar; dann gilt weiter das Offline-Werkzeug `storage/recovery_tool.py` (HA gestoppt). Wird die Integration genau während einer Wiederherstellung entladen, ist das Verhalten ungetestet.
- Gewählt und leicht änderbar: Aufbewahrung 7 automatische Sicherungen; Sicherungen liegen neben der Datenbank (kein Ersatz für HA-Backups oder Klone).

## 2027-01-01 — V4.14.65 (Abschlussphase 2)
Implementiert, lokal getestet, CI grün; nicht auf HA DEV geprüft, nicht abgenommen. Stand, offene Entscheidungen und Installationskandidat: `docs/GR_V414_MONITORED_AREAS_V41465_GESAMTSTATUS_2027-01-01.md`. Neue Texte in `frontend/modules/monitored-areas/i18n.js` (Schlüssel = englischer Text).

## 2027-01-01 — Entscheidungen zu Schema V12 und Event-Bus (nur Dokumentation)
Vom Betreiber freigegeben, nicht implementiert. Verbindlich: Abschnitt 0 in `docs/MA_ENTSCHEIDUNGSVORSCHLAEGE_IMPORT_SCHEMA_EVENTBUS.md`. Ältere Angaben, diese Punkte seien offen, sind damit überholt. V4.14.65 unverändert.

## 01.01.2027 – V4.14.67 DEV: Codeaudit und Stabilisierung

Vollständig in `GR_V414_MONITORED_AREAS_V41467_PRUEFBERICHT_2027-01-01.md` (Fehler, Verträge, Messwerte, Matrix,
Abnahmeplan). Wichtig: Abfragen auf `lightning_reports` mit `INDEXED BY idx_reports_observed` nicht entfernen
(`tests/test_ma_query_plans.py`). Implementiert und lokal getestet; nicht auf HA DEV geprüft, nicht abgenommen.

## 2027-01-02 – Master-Auftrag VII (V4.14.84–87)

Diagnosekern mit Profilen und Katalog, Datenbankanalyse, sichere Wartung, Vorgangsfortschritt, fortlaufende
Statuszählung, halbierte Startprüfung. Lokal und in CI geprüft, Dauertest 120 Minuten synthetisch;
**nicht auf VM109 installiert, nicht abgenommen, kein FINAL.** Installierbar: `86e2b148`.
Bericht: `GR_V414_MASTER_VII_ABSCHLUSSBERICHT_2027-01-02.md`; Verträge für Codex:
`GR_V414_MASTER_VII_CODEX_TECHNICAL_HANDOFF.md`.
