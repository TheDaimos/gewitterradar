# GewitterRadar V4.14.65 DEV – Gesamtstatus Monitored Areas (Abschlussphase 2)

Stand 01.01.2027. Kein FINAL.

## Installationskandidat
`feature/v4.14-monitored-areas`, Commit `8cb34e31f`: Version **4.14.65**, HA-Integration **0.25.251**, Laufzeit `41465r1`, Modulsatz `E414-65A1`. Programmstand `b67b5bb5b` mit 11 von 11 erfolgreichen CI-Läufen; `8cb34e31f` ergänzt nur den CI-Vermerk. Spätere Commits enthalten ausschließlich Dokumentation. 4.14.64 ist damit überholt und sollte nicht installiert werden.

## Stand je Bereich
| Bereich | Implementiert | Lokal getestet | Auf VM109 geprüft | Abgenommen |
|---|---|---|---|---|
| Datensicherheit (Opt-in, Speicherplatz, Wiederherstellung) | ja | ja, nur Wegwerf-Datenbanken | nein | nein |
| Seitenweises Journal, begrenzte Auswertung | ja | ja, 200.000 erzeugte Meldungen | nein | nein |
| ZIP-Export, Import-Vorschau (nur lesend) | ja | ja | nein | nein |
| CSV-Spaltenprofile, Diagnoseanzeige | ja | ja | nein | nein |
| Status an HA-Consumer und Entitäten | ja | ja | nein | nein |
| Ladeanimation | ja | ja (Headless-Browser) | nein | nein |
| 19 Sprachen (Journal, Auswertungen, Sicherung, Export, Entitäten) | ja | ja, Sichtprüfung Französisch und Griechisch | nein | nein |
| Event-Bus, schreibender Import, Schema V12 | nein, nur Vorschlag | – | – | – |

Lokal: 327 Python-Tests bestanden, 1 übersprungen; Node-Tests, Isolationsschutz und Handybreiten-Prüfung ohne Fehler. Vier „FAIL“ im lokalen Sammelskript sind bekannte Artefakte (pytest-Dateien, dort mit unittest gestartet).

## Datenbank und Rückweg
- Schema weiterhin 11. Keine Änderung an Bestandsdaten oder Zählregeln.
- Automatische Sicherung ist **aus**, bis sie eingeschaltet wird.
- Rückweg auf 4.14.61: Code zurückspielen genügt (gleiches Schema). Nicht erprobt.

## Messwerte (200.000 erzeugte Meldungen, Entwicklungsrechner)
- 30 Journaltage: rund 1,9 s, 3 MB.
- Filter „Häufige Einschlagorte“ beim ersten Mal: rund 11 s, 151 MB; danach zwischengespeichert.
- Auswertung über mehr als 200.000 Meldungen je Standort wird mit Hinweis abgelehnt.
Auf schwächerer Hardware ist mit längeren Zeiten zu rechnen.

## Offene Produktentscheidungen
Einzelheiten und Empfehlungen: `MA_ENTSCHEIDUNGSVORSCHLAEGE_IMPORT_SCHEMA_EVENTBUS.md`.
1. Schreibender Import: Umfang, Vorauswahl bei gleichen Koordinaten, ob „ersetzen“ angeboten wird.
2. Schema V12: entschieden (01.01.2027), noch nicht umgesetzt – siehe `docs/MA_ENTSCHEIDUNGSVORSCHLAEGE_IMPORT_SCHEMA_EVENTBUS.md`, Abschnitt 0.
3. Event-Bus: entschieden (je Standort, Opt-in), noch nicht umgesetzt – ebenda.
4. Kennzeichnung identischer Meldungen nach mehr als 24 h.
5. Entitäten nur durch Admin, Zähler über 24 h: so belassen?
6. Eigener `device_tracker` je Standort (im Konzept, nicht umgesetzt).

## Bekannte Grenzen und Restarbeiten
- Die älteren Fenster (Standortverwaltung, Anlegen, Freigaben, Benachrichtigungen, Aktivierung) sind weiterhin nur Deutsch/Englisch.
- Dialekte ersetzen nur einen Teil der Texte; der Rest bleibt Deutsch. Die Übersetzungen sind nicht muttersprachlich geprüft.
- PDF bei Polnisch, Tschechisch, Griechisch, Ungarisch auf Englisch (Schriftart der PDF-Erzeugung).
- Pausen werden nicht als Datenlücke gespeichert.
- Sicherungen lassen sich nicht in der Oberfläche löschen.
- Sehr große Exporte werden im Browser zusammengesetzt (Grenzen: 20.000 Journal-, 100.000 ZIP-Meldungen).
- Bei beschädigter Datenbank beim Start hilft nur das Offline-Werkzeug (`MA_SICHERUNG_UND_WIEDERHERSTELLUNG.md`).
- Premium-Endgestaltung (MA-053), Langzeittest (MA-055) und Release (MA-056) stehen aus.
- Älter offen: Abschlussmeldung auf dem Handy, erste Meldung ohne „kritisch“-Kennzeichen, Speichern der Dateien auf Android/iOS.

## Abnahmeplan VM109 (erst nach ausdrücklicher Freigabe)
Vorher ausgeschalteter, unabhängiger Klon. Keine Wiederherstellung und keine künstlichen Blitzmeldungen ohne gesonderte Freigabe.
1. Installation, Neustart: Version, Erfassung und Push wie vorher, Standorte vollständig, keine neuen Fehler.
2. Journal: ältere Tage laden, Spaltenprofil speichern und nach erneutem Öffnen prüfen, CSV und PDF öffnen.
3. Auswertungen: Tageszahlen mit dem Journal vergleichen, zwei Standorte vergleichen.
4. Sicherung: Automatik steht auf aus; manuell sichern; „Prüfen“ ansehen und **abbrechen**.
5. Export: ZIP herunterladen und als Vorschau wieder laden (es darf sich nichts ändern). Die Datei enthält Koordinaten.
6. Handy: Bedienbarkeit, Ladeanimation, eine zweite Sprache.
7. Optional mit Freigabe: HA-Entitäten für einen Standort ein- und ausschalten.
Ergebnis je Punkt PASS/FAIL/BLOCKED.
