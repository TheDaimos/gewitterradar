# Codex Premium Compact B+ — Arbeitszustand und Fortschrittsjournal
Operative Single Source of Truth. Zuerst dieses Dokument, danach [MASTER](GR_V414_CODEX_PREMIUM_COMPACT_BPLUS_MASTER.md) und [RESUME](GR_V414_CODEX_BPLUS_RESUME.md) lesen.

## Stand 2027-01-02
- Einziger Branch **feature/v4.14-monitored-areas**. Kein neuer Branch, kein Merge nach deploy/dev/main, kein Release, keine VM109-/PROD-Installation.
- Tatsächliche Eingangsbaseline **9b29a9fc380cea978474b2e6b9bb7b33aea0a534**, MASTER VII 4.14.87 / HA 0.25.273. Geschütztes deploy/dev beim Start 5798b534dd35f69fc0ba2bf7d8a0d5f0df6b4897.
- Aktuelle Produktidentität **4.14.88 DEV / HA 0.25.274 / 41488r1 / E414-88A1**, installierbarer Zwischenstand, noch KEIN abgeschlossener B+-Kandidat.
- P0 commit/push **6ba0a88906f5281f15b6ea562475b6c4c1b25bcc**; Journalkommit **2566368c507d3fac7b1de4857d08ebeb9a7203ca**.
- P1 commit/push **b01e2c56a97ebd205cdd7150c1945987f37cb7e3**, CI-Identitätskorrektur **bca49231405dd4cb24a2c56505167e68649ecd1e**.
- P2 commit/push **722add21196bc4982e7c6c905934d74ff26a4350**. P3 Code/Tests/Spiegel/Bilder/Journal werden als Paket committed; dessen vollständige SHA nach Commit mit git log feststellen und anschließend nachtragen.

## Pakete
| Paket | Stand | Nachweis / weiter offen |
|---|---|---|
| P0 | abgeschlossen | [Inventar/Verträge/Schutz](GR_V414_CODEX_BPLUS_P0.md), Guard 180/180, fünf Import-/Exporttests |
| P1 | implementiert, lokale Tests PASS, Gesamt-CI noch offen | [P1](GR_V414_CODEX_BPLUS_P1.md), Node 7/7, Produktions-DOM 21 Prüfungen/6 Größen, Build PASS |
| P2 | implementiert, lokale Tests PASS, Gesamt-CI noch offen | [P2](GR_V414_CODEX_BPLUS_P2.md), Node 5/5, SQLite Consumer 5/5, Produktions-DOM 33/6 Größen, Build/Guard PASS |
| P3 | implementiert, lokale Tests PASS, Gesamt-CI noch offen | [P3](GR_V414_CODEX_BPLUS_P3.md): 40/6 Größen, Node 5/5, alte Browser 036/044/045 auf je einem repräsentativen Viewport PASS |
| P4 | als nächstes | MA-Controls, Inline Tracker/HA-Entitäten nach realen Verträgen |
| P5 | offen | Erfassung/Push/Statistik/Chart, Journal/Profile/Transfer/Backup |
| P6 | offen | echte MASTER-VII-Diagnose/DB/Wartung/Operations |
| P7 | offen | MA-Hilfezentrale mit Suche/Anleitungen/Deep-Links |
| P8 | offen | vollständige relevante Regression/CI/DEV-Pakete/Abschlussbericht |

## Aktive Arbeit und Wiederaufnahme
P3 abschließen/pushen; dann **P4**. Relevante Quellen: location-manager.js, ha-entities.js, tracker-settings.js, tracker-filter.js, premium-dialog.js. HA-Entitätenansicht besitzt mittlerweile auch den getrennten HA-Events-Opt-in: erhalten, nicht auf eine Checkbox zurückbauen. Inline-Ansicht wiederverwendbar extrahieren, vorhandene Admin-/Profil-/Revisionsschutzregeln wahren. Tracker-Inventar ist ausdrücklich read_only: keine dauerhafte Trackerbindung/Apply-Erfolg erfinden.

P4-Adapter ohne Eingriff ins Hauptmenü möglich: MA-lokaler Kontexthelfer mit bestehendem createLocationPort({hass,profileId}), zuerst reconcileMode(), pro Request Benutzer-/Profilidentität vor UND nach await prüfen, Admin nur an vorhandenen Servergates. Bestehende entidadesGet/Set, eventsGet/Set, listBlitzortungInventory verwenden. Kein neues Backend. Das ist eine Untersuchungsempfehlung, noch nicht implementiert.

P3 geändert: bplus-location.js (Dezimalformat/Hero-CSS), location-manager.js (Hero/Copy/Status/Tile-Callback-Generation), bestehende Browser-/Quelltests auf genehmigte Navigation/Copy umgestellt. Keine weiteren Produktquellen außerhalb MA. Buildspiegel frisch generiert. Nächster konkreter Schritt P4: gemeinsame Inline-HA-Ansicht und lebenszeitgebundener Kontextadapter, dann reduzierte MA-Werkzeugleiste/Controls.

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
Allgemeines Konfigurationsmenü visuell/strukturell unverändert. 180 Quellhashes gegen originale Git-Blobs (kanonische LF). Einzige enge Ausnahme controls.js: MA-Importquery 41487r1 → 41488r1, im Guard normalisiert; kein Markup/CSS/Handler geändert. Backend unverändert außer Versionsmetadaten const.py/build_info.py. Premium-Chevron nur wiederverwendet; Original-Fadenkreuz bytegleich extrahiert, kein Neuentwurf. Keine Installation oder reale Datenoperation.

MASTER VII: fünf Browserdiagnosen weiterhin nicht integriert; Operations RAM/15min, nach Restart unknown, Ergebnis nur Originalantwort; Cancel nur Diagnose-Bundle. DB-Verteilung null ist nicht Nullbytes, Prognose erst ausreichende Datenbasis; keine Historienlöschung/VACUUM. Trackeransicht hat bisher KEINEN persistenten Tracker-Wechselvertrag: keinen Speicheraufruf erfinden, P4 ehrlich kennzeichnen. Archivierung bleibt profilbezogen, Rechte/letzter Link/Historie geschützt.

Vor Limitwechsel: sicheren Code und Tests, exakte offene Dateien/nächsten Schritt, lokale SHA und Pushstatus hier eintragen, committen und pushen. Kein Paket ohne Beleg als fertig markieren.

## P3 nach P2 ergänzt
Node 5/5; MA-021/034 PASS; Produktions-DOM 40 Prüfungen/6 Größen PASS. Playwright aus .bplus-work/browser-deps, MA_BROWSER_PATH auf vorhandenes Edge, NODE_PATH auf diesen lokalen Installationsordner. Standard-Pipe-Start scheiterte in Sandbox mit 80070005; außerhalb erfolgreich: 036 bei MA_VIEWPORT=1440x1000, 044 und 045 bei 390x844. 045 prüft zusätzlich historische Stacking-Reproduktion sowie native/settings Hosts. Keinen kompletten Mehrgrößenlauf daraus ableiten. Screenshotnachweise docs/bplus-evidence/p3. Guard 180/180 PASS, deterministischer vollständiger Frontend-Build PASS. Alle weiteren CI-Läufe auf P3-SHA nach Push prüfen, bestehende Alt-Nodefehler weiter getrennt behandeln.
