# Codex Premium Compact B+ — Arbeitszustand und Fortschrittsjournal
Operative Single Source of Truth. Zuerst dieses Dokument, danach [MASTER](GR_V414_CODEX_PREMIUM_COMPACT_BPLUS_MASTER.md) und [RESUME](GR_V414_CODEX_BPLUS_RESUME.md) lesen.

## Stand 2027-01-02
- Einziger Branch **feature/v4.14-monitored-areas**. Kein neuer Branch, kein Merge nach deploy/dev/main, kein Release, keine VM109-/PROD-Installation.
- Tatsächliche Eingangsbaseline **9b29a9fc380cea978474b2e6b9bb7b33aea0a534**, MASTER VII 4.14.87 / HA 0.25.273. Geschütztes deploy/dev beim Start 5798b534dd35f69fc0ba2bf7d8a0d5f0df6b4897.
- Aktuelle Produktidentität **4.14.89 DEV / HA 0.25.275 / 41489r1 / E414-89A1**, installierbarer Zwischenstand, noch KEIN abgeschlossener B+-Kandidat.
- P0 commit/push **6ba0a88906f5281f15b6ea562475b6c4c1b25bcc**; Journalkommit **2566368c507d3fac7b1de4857d08ebeb9a7203ca**.
- P1 commit/push **b01e2c56a97ebd205cdd7150c1945987f37cb7e3**, CI-Identitätskorrektur **bca49231405dd4cb24a2c56505167e68649ecd1e**.
- P2 commit/push **722add21196bc4982e7c6c905934d74ff26a4350**. P3 commit/push **b9fea8877ebbbeea7a33276609cd11c56e731d2c**. P4 commit/push **a7c5baef373c2f26545439ecb82ed8384a69dd5c**, Push bestätigt; danach tracked Arbeitsbaum sauber.

## Pakete
| Paket | Stand | Nachweis / weiter offen |
|---|---|---|
| P0 | abgeschlossen | [Inventar/Verträge/Schutz](GR_V414_CODEX_BPLUS_P0.md), Guard 180/180, fünf Import-/Exporttests |
| P1 | implementiert, lokale Tests PASS, Gesamt-CI noch offen | [P1](GR_V414_CODEX_BPLUS_P1.md), Node 7/7, Produktions-DOM 21 Prüfungen/6 Größen, Build PASS |
| P2 | implementiert, lokale Tests PASS, Gesamt-CI noch offen | [P2](GR_V414_CODEX_BPLUS_P2.md), Node 5/5, SQLite Consumer 5/5, Produktions-DOM 33/6 Größen, Build/Guard PASS |
| P3 | implementiert, lokale Tests PASS, Gesamt-CI noch offen | [P3](GR_V414_CODEX_BPLUS_P3.md): 40/6 Größen, Node 5/5, alte Browser 036/044/045 auf je einem repräsentativen Viewport PASS |
| P4 | implementiert, lokale Tests PASS, Gesamt-CI noch offen | [P4](GR_V414_CODEX_BPLUS_P4.md): Node 10/10, Binding 9/9, DOM 56/6, Querformat 740×360 PASS, Build/Guard PASS |
| P5 | als nächstes | Erfassung/Push/Statistik/Chart, Journal/Profile/Transfer/Backup |
| P6 | offen | echte MASTER-VII-Diagnose/DB/Wartung/Operations |
| P7 | offen | MA-Hilfezentrale mit Suche/Anleitungen/Deep-Links |
| P8 | offen | vollständige relevante Regression/CI/DEV-Pakete/Abschlussbericht |

## Aktive Arbeit und Wiederaufnahme
Aktiv **P5**, noch kein P5-Produktcode geändert: activation-settings.js, notification-settings.js, analysis.js und vorhandene Journal-/Transfer-/Maintenance-Einstiege. Erfassung/Versand fachlich getrennt; kompakte Versandstatistik + bewusst volle Ansicht mit echtem Zurück; Analysen echte Zeitachse (Zeitzone), Tastatur/Touch/Hover und Lücken nicht als Null. Baseline-Analyse zeigt Tabellen; vorhandene Serverperioden start/end/count/coverage nutzen, keine fehlenden Stundenwerte erfinden. Backendgranularitäten ausschließlich day/week/month/year; 24h-Achsenticks dürfen keine stündliche Zählauflösung vortäuschen. Bestehende Export-/Backup-/Profilverträge beibehalten, keine Parallel-Engine. Danach P6 (MASTER VII), P7 (Hilfe) und P8.

P4-Implementierung: bplus-context.js (bestehende Ports, User/Profil/Lifetime-Guard und exakt vorhandenes globales blitzortung_assign), bplus-settings.js (Inline Quellen/Filter/Bestätigung/Readback), ha-entities.js (wiederverwendbar inline, Privacy-Opt-ins, gemeinsamer Schreiblock/Revision), mobile-workspace.js (niedriges Querformat), manager/profile Labels, reine Ladequerys/Versionsmetadaten und Spiegel. Kein Backend geändert. Wichtig: P0/P3-Pauschalaussage zur Trackerpersistenz korrigiert: keine **SQLite-Ortsbindung**, aber vorhandene **gemeinsame Blitzortung-Zuweisung** ist verfügbar; ihre globale Wirkung wird ausdrücklich bestätigt. Siehe P4-Bericht.

Zuletzt erfolgreicher Repro: node scripts/test-bplus-navigation-browser.cjs --p4, 56/6. Playwright MA_VIEWPORT=740x360 (036) lokal PASS mit MA_BROWSER_PATH Edge und NODE_PATH .bplus-work/browser-deps/node_modules. Voller Mehrgrößenlauf bleibt P8; CI-Ergebnis nur auf exaktem neuen SHA beurteilen.

Keine laufenden Tests zum Dokumentationszeitpunkt. Alte unversionierte Arbeitsordner, .codex-attachments, .design-ma-20270102, .task178-deps, .wr-fronts-work, _task178_delivery.py und .bplus-work **nicht pauschal committen oder löschen**. Nur explizite Paketdateien vormerken. Tracked Änderungen nach Paketcommit prüfen; eventuelle GitHub-Actions-Dokumentationscommits erst lesen, dann konfliktfrei fast-forward übernehmen. Kein Reset/Clean/Force/Rebase.

## Tatsächliche Prüfungen / Reproduktion
- node --test tests/test_bplus_location.mjs tests/test_bplus_navigation.mjs tests/test_ma023_batch_location.mjs → 5 PASS.
- python -m unittest discover -s tests -p test_ma_consumer.py -v → 5 PASS (reale SQLite).
- node scripts/test-bplus-navigation-browser.cjs --p2 → 33 PASS, 6 Viewports. Produktions-DOM, synthetische Callback-/Ortsdaten, headless Edge. OSM im Test blockiert. KEIN HA-/Android-/iPad-Gerätenachweis.
- node scripts/test-frontend-build.mjs → deterministischer vollständiger Rebuild + negative Fail-closed-Proben PASS.
- node scripts/verify-bplus-preservation.mjs → 180/180 PASS.
- MA-031/041/039, MA-037/038, test-v411-identity lokal PASS. Direkter runpy-Aufruf des Compass-Assetvertrags PASS; lokales pytest scheitert vor Sammlung wegen fehlendem pytest_homeassistant_custom_component (nicht als HA-Test ausgeben).
- Bilder docs/bplus-evidence/p2, vollständige reproduzierbare lokale Ergebnisse .bplus-work/p2-browser.

## Remote-CI: genau unterscheiden
- Auf b01e2c56: Asset retention und Diagnostic contract PASS, Versionsgates noch auf .87 festgesetzt → bca49231 korrigiert.
- bca49231: Registration/Retention PASS. Native HA-Suite 416 PASS / 1 neuer Fehler (explizite Chevron-Verbraucherliste) / 1 Skip / 89 Subtests. Exakte MA-Wiederverwendung hier in P2-Testvertrag zugelassen, Originalasset unverändert. Neu remote wiederholen.
- Runs 53304363818/53304363898/53304363801 zusätzlich: neuer Hilfsmodulname fälschlich als eigenständiges Close-X-Fenster geprüft; zweiter Identitätstest historischer MA-020-Text; Browser wartet auf direkt sichtbare Liste statt neuer Übersicht. Erstere zwei in P2 korrigiert. Browserprüfungen auf B+-Einstieg und neuen Copy-Vertrag in P3/P8 umstellen, weiterhin echte Regression prüfen. NICHT als historische 19 Fehler abtun.
- Bekannte **19 Alt-Nodefehler** getrennt dokumentiert, keine pauschale grüne Gesamt-CI behaupten. CI-End-SHA später erneut nachweisen.

## Schutz und fachliche Grenzen
Allgemeines Konfigurationsmenü visuell/strukturell unverändert. 180 Quellhashes gegen originale Git-Blobs (kanonische LF). Einzige enge Ausnahme controls.js: MA-Importquery 41487r1 → 41488r1/41489r1, im Guard eng normalisiert; kein Markup/CSS/Handler geändert. Backend unverändert außer Versionsmetadaten const.py/build_info.py. Premium-Chevron nur wiederverwendet; Original-Fadenkreuz bytegleich extrahiert, kein Neuentwurf. Keine Installation oder reale Datenoperation.

MASTER VII: fünf Browserdiagnosen weiterhin nicht integriert; Operations RAM/15min, nach Restart unknown, Ergebnis nur Originalantwort; Cancel nur Diagnose-Bundle. DB-Verteilung null ist nicht Nullbytes, Prognose erst ausreichende Datenbasis; keine Historienlöschung/VACUUM. Tracker-Inventar hat KEINEN SQLite-Ortsbindungsvertrag. P4 nutzt den vorhandenen gemeinsamen blitzortung_assign-Vertrag, ausschließlich nach expliziter Bestätigung seiner globalen Wirkung, Admin/CAS/Readback. Keine neue Backendsemantik erfinden. Archivierung bleibt profilbezogen, Rechte/letzter Link/Historie geschützt.

Vor Limitwechsel: sicheren Code und Tests, exakte offene Dateien/nächsten Schritt, lokale SHA und Pushstatus hier eintragen, committen und pushen. Kein Paket ohne Beleg als fertig markieren.

## P3 nach P2 ergänzt
Node 5/5; MA-021/034 PASS; Produktions-DOM 40 Prüfungen/6 Größen PASS. Playwright aus .bplus-work/browser-deps, MA_BROWSER_PATH auf vorhandenes Edge, NODE_PATH auf diesen lokalen Installationsordner. Standard-Pipe-Start scheiterte in Sandbox mit 80070005; außerhalb erfolgreich: 036 bei MA_VIEWPORT=1440x1000, 044 und 045 bei 390x844. 045 prüft zusätzlich historische Stacking-Reproduktion sowie native/settings Hosts. Keinen kompletten Mehrgrößenlauf daraus ableiten. Screenshotnachweise docs/bplus-evidence/p3. Guard 180/180 PASS, deterministischer vollständiger Frontend-Build PASS. Alle weiteren CI-Läufe auf P3-SHA nach Push prüfen, bestehende Alt-Nodefehler weiter getrennt behandeln.

## P4 nach P3 ergänzt
4.14.89 DEV / HA 0.25.275. Siehe P4-Bericht und docs/bplus-evidence/p4. Zehn Node-Tests, neun isolierte vorhandene Backend-Binding-Vertragstests, vier Registrationstests, Manager/Geo/MA-021/034/037/038, deterministischer vollständiger Build und 180er Guard PASS. Produktions-DOM 56 Prüfungen / sechs Viewports; Quelle explizit bestätigt und erneut gelesen; HA-Entität/Events unabhängig, Privacybestätigung, gesperrte parallele Änderungen, Fehler-Rücklesen. Querformat 740×360 vorher CI-rot wegen verdeckter Zeilen, jetzt bestehender Playwrightlauf PASS. Native lokale Entity/Event-Tests scheitern beim Import an fehlendem homeassistant, Remote-Suite nach Paketpush erforderlich. Keine physische Geräte-/HA-/VM109-Abnahme behaupten. Keine laufenden Tests nach Sammeln der Resultate; Fremd-/Altordner nicht übernehmen.
