# Codex Premium Compact B+ — Arbeitszustand und Fortschrittsjournal
**Operative Single Source of Truth für alle Codex-Sitzungen.** Bei jeder Wiederaufnahme **zuerst dieses Dokument** lesen. Aufgabenbeschreibung: [MASTER](GR_V414_CODEX_PREMIUM_COMPACT_BPLUS_MASTER.md). Wiederanlauf: [RESUME](GR_V414_CODEX_BPLUS_RESUME.md).

## Aktueller Stand (Codex, 2027-01-02)
- **Status:** P1 implementiert und lokal geprüft; 4.14.88 DEV / HA 0.25.274. P2 als nächstes.
- **Zielbranch:** `feature/v4.14-monitored-areas`, keine zusätzlichen Branches.
- **Technische Baseline laut MASTER VII:** GR V4.14.87 DEV / HA 0.25.273, Code `86e2b148` (vor Beginn mit Remote-HEAD abgleichen).
- **Remote-HEAD vor Anlegen dieser Auftragsdateien:** `2510be7e7b5db123e10449446a03dcd87c26e918`. **Nach Dokumenten-Commit verändert; vor Beginn unbedingt live prüfen.**
- **Referenzdesign:** `design/monitored-areas-premium-concept` (nur lesen, kein Merge).
- **Verbot:** VM109/PROD-Installation, FINAL, zusätzliche dauerhafte Branches, Änderung des geschützten Haupt-Konfigurationsmenüs.
- **Letzter Paket-Commit Codex:** `6ba0a88906f5281f15b6ea562475b6c4c1b25bcc` (P0), Push auf denselben Featurebranch bestätigt.
- **Letzter erfolgreich geprüfter Paketstand:** P0: 180 geschützte Quellhashes unverändert, fünf gezielte vorhandene Import-/Analyseexporttests bestanden. Keine Runtimeänderung, Version bleibt 4.14.87 / 0.25.273.
- **Nächster konkreter Schritt:** P1: MA-lokales Navigations-/Dock-Modell und Shell einführen, in `location-manager.js` vorhandene Bedienelemente ohne Semantikverlust einhängen. Modell- und Produktions-DOM-Tests; keinen Prototyp anstelle der echten Oberfläche liefern.
- **Bekannte Backend-Restriktionen:** fünf Browserdiagnosen nicht integriert; Operations in RAM/15min, nach Restart unknown; Abbrechen nur Diagnose-Bundle; 19 historische Node-Fehler; DB-Historienlöschung nicht verfügbar. Keine dieser Einschränkungen stillschweigend wegdesignen.

## Etappen-Checkliste — erst nach nachweisbarem Abschluss markieren
| Paket | Umfang / Abnahme | Status | Code-Commit | Tests / Screenshots / offene Punkte |
|---|---|---|---|---|
| P0 | Repository/Verträge/MA-Funktionsinventar/Schutzmatrix/Version | ☑ geprüft | 6ba0a88906f5281f15b6ea562475b6c4c1b25bcc | Guard 180/180; Import/Analyseexport 5/5; P0-Bericht |
| P1 | Sidebar dock/overlay; Navigation, Startübersicht, Back/State | ☑ geprüft | siehe P1-Bericht / Paket-Commit | Node 7/7, Browser 21/6 Viewports, Build PASS, Guard 180/180 |
| P2 | Liste, Auswahl, Fadenkreuz, Kontextmenü, echte Statuslogik | ☐ offen | – | – |
| P3 | Detail-Hero-Karte/Fade, Name/Status/Koordinaten, Copy | ☐ offen | – | – |
| P4 | Dropdowns/Buttons/Labels; Inline Tracker + HA-Entitäten | ☐ offen | – | – |
| P5 | Erfassung/Push/Journal/Analysen/Profile/Transfer/Backup | ☐ offen | – | – |
| P6 | Master-VII-Diagnose/DB-Analyse/Wartung/Operations-UI | ☐ offen | – | – |
| P7 | Hilfezentrale/Suche/Anleitungen/Diagnose-Deep-Links | ☐ offen | – | – |
| P8 | Responsive/CI/Regression/Preservation/Screenshots/DEV-Abschluss | ☐ offen | – | – |

**Statuswerte:** ☐ offen · ◐ in Arbeit · ☑ implementiert + Testnachweis · ⚠ blockiert/Teilstand. Ein „grün“ ohne Test/SHA ist nicht zulässig. Tests nur mit echter Ausführung als bestanden kennzeichnen.

## Aktuell aktive Arbeit
- **Aktives Paket:** P2.
- **Genauer letzter abgeschlossener Arbeitsschritt:** P0-Commit und Push; siehe `GR_V414_CODEX_BPLUS_P0.md`.
- **Offene Arbeitsdateien:** nur dieses Fortschrittsjournal; alte unversionierte Arbeitsordner erhalten, nicht übernehmen. Vor Fortsetzung erneut `git status --short` prüfen.
- **Nächster minimaler Arbeitsblock:** `bplus-navigation.js` mit reinem Dock-/History-Modell und isolierter Produktions-Shell; tatsächlichen Manager-DOM einhängen, Profile/Scroll/Fokus erhalten.
- **Fremdänderungen erkannt:** Eingang auf 9b29a9fc abgeglichen; kein Überschreiben. Remote vor jedem Push erneut prüfen, normaler Push ohne Force.
- **Fehler/Blocker:** keine fachlichen Blocker. Lokale .git-Schreibzugriffe und Netzwerk erfordern außerhalb der Sandbox ausgeführte genehmigte Git-Befehle.
- **Laufende Builds/Tests:** keine.

## Verpflichtendes Übergabeformat (vor jedem Limitwechsel)
In jeder folgenden Sitzung diesen Abschnitt mit **echten** Ergebnissen ersetzen/ergänzen:
- Datum/Uhrzeit und tatsächlicher Branch + Remote/local HEAD/SHA.
- Aktives Paket, nächster konkreter Dateipfad/Schritt.
- Bisherige Änderungen (Dateien, Semantik).
- Fertige Commits und Push-Bestätigung.
- Exakte ausgeführte Testbefehle + Resultate, CI-Läufe auf konkretem SHA.
- Bild-/Browser-/HA-Nachweise und ihre Grenzen.
- Noch offene Fehler, bekannte Regressionen, mögliche Daten-/Rechterisiken.
- Geschütztes Hauptkonfigurationsmenü unverändert? Welcher Nachweis?
- Sauberer/unsauberer Working Tree; nicht gespeicherte Änderungen benennen.
- Genaue Anweisung für nächsten Lauf inklusive repro-Befehl.
- Dokumentierte Abweichungen vom MASTER und deren Grund.

## Zwischenstandsprotokoll
| Zeitpunkt | Paket | Commit | Tatsächlicher Befund | Nächster Schritt |
|---|---|---|---|---|
| 2027-01-02 | Vorbereitung | Dokumentationscommit folgt | Master-Auftrag und Fortsetzungsstruktur angelegt; keine UI-Implementierung | P0 |
| 2027-01-02 | P0 | 6ba0a88906f5281f15b6ea562475b6c4c1b25bcc | Pflichtquellen gelesen, lokaler Branch per Fast-Forward aktualisiert; Backendverträge und Schutzmatrix dokumentiert; Guard 180/180, Node 5/5; Push bestätigt | P1 |

## Ausgeführte Prüfungen P0

- `node scripts/verify-bplus-preservation.mjs` → PASS, 180 geschützte Quellen gegen 9b29a9fc.
- `node --test tests/test_ma_import.mjs tests/test_ma_analysis_export.mjs` → 5 bestanden, 0 Fehler/Skips.
- Kein Browser-, HA-, VM109- oder Produkt-Gesamtregressionserfolg durch P0 behauptet. Die 19 historischen Node-Fehler wurden hier nicht erneut ausgeführt und nicht verändert.
- Hauptkonfigurationsmenü: sämtliche UI-Quellen einschließlich controls.js, skeleton.js, gr-select.js und gemeinsame Premium-/Fullscreen-/Weatherquellen im Byte-Guard. Spiegel/Versionsmetadaten sind nicht mit Originalquellen gleichzusetzen.

**Regel:** Nach jedem Paket und **vor Sitzungsende/Limit** den Zustand committen und auf dem einzigen Zielbranch pushen; wenn Push nicht möglich, lokale SHA + konkrete Ursache festhalten. Nicht den nächsten Lauf in einer unklaren halbfertigen Umschreibung zurücklassen.

## P1 — 2027-01-02
P1 produktiv implementiert, siehe [P1](GR_V414_CODEX_BPLUS_P1.md). Lokale Prüfungen Node 7/7, Produktions-DOM-Browser 21 in sechs Viewports, Guard 180/180, deterministischer Frontend-Build PASS. Reine MA-Importquery-Ausnahme controls.js im Guard dokumentiert; keine Menügestaltung/Logik geändert. Version 4.14.88 / HA 0.25.274. Keine Installation, keine Betreiberabnahme. Paket-Code und Spiegel werden gemeinsam committed; SHA/Push anschließend hier ergänzen. Alte unversionierte Arbeitsordner inklusive .bplus-work nicht übernehmen. Nächste Datei location-manager.js, Zeilenrenderer und Kontextmenü (P2). Keine laufenden Tests.

P1-Codecommit und Push bestätigt: b01e2c56a97ebd205cdd7150c1945987f37cb7e3. Remote-Gates Asset retention/Diagnostic contract bestanden. Runs 53303157814 und 53303157671 scheiterten ausschließlich an hartkodierter alter Version 4.14.87. Korrektur: Identitätsprüfungen verwenden kanonische Release-Metadaten und behalten DEV-/Modul-/Mirror-Gates. Lokal vier Registrationstests sowie Manager-/Geo-Navigation bestanden. P2-Dateien bleiben getrennt uncommitted in Arbeit und sind nicht Bestandteil dieses CI-Korrekturcommits.
