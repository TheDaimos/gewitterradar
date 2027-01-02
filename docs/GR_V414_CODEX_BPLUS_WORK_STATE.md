# Codex Premium Compact B+ — Arbeitszustand und Fortschrittsjournal
**Operative Single Source of Truth für alle Codex-Sitzungen.** Bei jeder Wiederaufnahme **zuerst dieses Dokument** lesen. Aufgabenbeschreibung: [MASTER](GR_V414_CODEX_PREMIUM_COMPACT_BPLUS_MASTER.md). Wiederanlauf: [RESUME](GR_V414_CODEX_BPLUS_RESUME.md).

## Aktueller Stand (Initialisierung durch ChatGPT, 2027-01-02)
- **Status:** BEAUFTRAGT / NOCH NICHT BEGONNEN. Diese Commitserie enthält ausschließlich Arbeitsunterlagen, keine B+-Implementierung.
- **Zielbranch:** `feature/v4.14-monitored-areas`, keine zusätzlichen Branches.
- **Technische Baseline laut MASTER VII:** GR V4.14.87 DEV / HA 0.25.273, Code `86e2b148` (vor Beginn mit Remote-HEAD abgleichen).
- **Remote-HEAD vor Anlegen dieser Auftragsdateien:** `2510be7e7b5db123e10449446a03dcd87c26e918`. **Nach Dokumenten-Commit verändert; vor Beginn unbedingt live prüfen.**
- **Referenzdesign:** `design/monitored-areas-premium-concept` (nur lesen, kein Merge).
- **Verbot:** VM109/PROD-Installation, FINAL, zusätzliche dauerhafte Branches, Änderung des geschützten Haupt-Konfigurationsmenüs.
- **Letzter Code-Commit Codex:** noch keiner.
- **Letzter erfolgreich geprüfter Paketstand:** keiner.
- **Nächster erster Schritt:** P0: AGENTS/Bootstrap/Guard lesen, Remote/Local HEAD & Tree prüfen, MASTER-VII-Verträge, aktuelles Funktionsinventar und betroffen/unbetroffen Schutzmatrix dokumentieren.
- **Bekannte Backend-Restriktionen:** fünf Browserdiagnosen nicht integriert; Operations in RAM/15min, nach Restart unknown; Abbrechen nur Diagnose-Bundle; 19 historische Node-Fehler; DB-Historienlöschung nicht verfügbar. Keine dieser Einschränkungen stillschweigend wegdesignen.

## Etappen-Checkliste — erst nach nachweisbarem Abschluss markieren
| Paket | Umfang / Abnahme | Status | Code-Commit | Tests / Screenshots / offene Punkte |
|---|---|---|---|---|
| P0 | Repository/Verträge/MA-Funktionsinventar/Schutzmatrix/Version | ☐ offen | – | – |
| P1 | Sidebar dock/overlay; Navigation, Startübersicht, Back/State | ☐ offen | – | – |
| P2 | Liste, Auswahl, Fadenkreuz, Kontextmenü, echte Statuslogik | ☐ offen | – | – |
| P3 | Detail-Hero-Karte/Fade, Name/Status/Koordinaten, Copy | ☐ offen | – | – |
| P4 | Dropdowns/Buttons/Labels; Inline Tracker + HA-Entitäten | ☐ offen | – | – |
| P5 | Erfassung/Push/Journal/Analysen/Profile/Transfer/Backup | ☐ offen | – | – |
| P6 | Master-VII-Diagnose/DB-Analyse/Wartung/Operations-UI | ☐ offen | – | – |
| P7 | Hilfezentrale/Suche/Anleitungen/Diagnose-Deep-Links | ☐ offen | – | – |
| P8 | Responsive/CI/Regression/Preservation/Screenshots/DEV-Abschluss | ☐ offen | – | – |

**Statuswerte:** ☐ offen · ◐ in Arbeit · ☑ implementiert + Testnachweis · ⚠ blockiert/Teilstand. Ein „grün“ ohne Test/SHA ist nicht zulässig. Tests nur mit echter Ausführung als bestanden kennzeichnen.

## Aktuell aktive Arbeit
- **Aktives Paket:** keines (nächster Lauf beginnt P0).
- **Genauer letzter abgeschlossener Arbeitsschritt:** Einrichtung der Dokumente durch ChatGPT.
- **Offene/ungespeicherte Arbeitsdateien:** unbekannt; lokal zu prüfen.
- **Nächster minimaler Arbeitsblock:** aktuellen Remote-HEAD, working tree und Inventar prüfen; P0-Schutzmatrix schreiben.
- **Fremdänderungen erkannt:** keine Aussage möglich vor lokalem Git-Check.
- **Fehler/Blocker:** bisher keine gemeldet.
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

**Regel:** Nach jedem Paket und **vor Sitzungsende/Limit** den Zustand committen und auf dem einzigen Zielbranch pushen; wenn Push nicht möglich, lokale SHA + konkrete Ursache festhalten. Nicht den nächsten Lauf in einer unklaren halbfertigen Umschreibung zurücklassen.
