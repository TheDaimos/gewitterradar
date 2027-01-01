# GewitterRadar V4.14.66 DEV – Gesamtstatus Monitored Areas

Stand 01.01.2027. DEV-Installationskandidat, **kein FINAL**. Version 4.14.66, HA-Integration 0.25.252, Laufzeit `41466r1`, Modulsatz `E414-66A1`, Zweig `feature/v4.14-monitored-areas`. Commit und CI-Ergebnis: Abschnitt „CI“.

## Statusebenen
| Ebene | Stand |
|---|---|
| Implementiert | Funktionen unten |
| Lokal getestet | 342 Python-Tests (1 übersprungen), 48 Node-Tests, Isolationsschutz, Handybreiten im Headless-Browser |
| CI | grün, siehe „CI“ |
| Auf HA DEV (VM109) geprüft | **nichts** aus diesem Stand |
| Vom Betreiber abgenommen | **nichts** aus diesem Stand |

## Funktionen nach MA-Nummern
| MA | Stand in diesem Kandidaten |
|---|---|
| 001–022 | vorhanden (Grundgerüst, Datenbank, Rechte, Übernahme, Verwaltung); 002/007–010 auf Schema V12 erweitert, 014 Löschen mit Datenlücken ergänzt |
| 023–025 | vorhanden |
| 026 | Parallel-Realtest mit mehreren Orten: **offen** (VM109) |
| 027 | Radien jetzt 0–100 km; Überwachungsfilter und Statusmarken neu |
| 028, 029, 031 | vorhanden |
| 030 | Ereignisadapter für WeatherRouter: **nicht umgesetzt**; kein geeigneter Ereignisanbieter belegt |
| 032 | erweitert: Abdeckung/Quelle getrennt, Pause, Ausschalten, Beginn-Sicherheit |
| 033–043 | vorhanden; Journal und Export kennen Herkunft und neue Lückenarten |
| 044 | vorhanden |
| 045 | neu: schreibender Import Stufe 1. „Ersetzen“ nicht umgesetzt (nicht freigegeben) |
| 046, 047 | vorhanden; Zustandsattribute neu, „unbekannt“ statt falschem „aus“ |
| 048 | neu: [Event-Bus V1](MA_EVENT_BUS_V1.md) |
| 049 | vorhanden |
| 050–052 | vorhanden; automatische Sicherung bewusst Opt-in (abweichend vom ursprünglichen „Standard EIN“) |
| 053 | Premium-Endgestaltung: **offen**, für Codex |
| 054 | 19 Varianten; maschinell übersetzt, nicht muttersprachlich geprüft, ältere Fenster teils nur Deutsch/Englisch |
| 055, 056 | Langzeittest und Release: **offen** |

## Schema V11 → V12
- `locations.events_enabled` (Standard 0), `lightning_reports.origin` (`live`/`imported`, Bestand = `live`).
- `source_gaps.start_quality`, `source_gaps.evidence_json`; Index `idx_source_gaps_open`.
- Neue Tabelle `location_state`.
- Radiusgrenzen in `locations` und `lightning_reports` von 50.000 auf 100.000 m, ohne Neuaufbau der Tabellen.
- Keine Werte geändert, keine rückwirkenden Datenlücken.
- Ablauf: Speicherplatz prüfen (2 × Datenbank + 8 MB), Sicherung, Prüfung, Migration in einer Transaktion. Schlägt etwas fehl, bleibt Schema 11 und Monitored Areas startet nicht.

## Messungen (Entwicklungsrechner, erzeugte Daten)
| Meldungen | Datenbank | Migration inkl. Sicherung und Prüfung | Integrität |
|---|---|---|---|
| 1.001 | 1 MB | 0,03 s | ok |
| 200.001 | 137 MB | 6,3 s | ok |
| 2.000.001 | 1.370 MB | 89 s | ok |

Die Sicherung ist so groß wie die Datenbank. Auf VM109 ist mit anderen Zeiten zu rechnen.

Leistung bei 200.000 Meldungen: 30 Journaltage 1,7 s, „Häufige Einschlagorte“ erstmalig 3,0 s. Die früher genannten 11 s enthielten den Aufwand der Speichermessung; der Code wurde hier **nicht** beschleunigt (Spitze rund 151 MB). Auswertungen über mehr als 200.000 Meldungen je Standort werden abgelehnt.

## Wirkungskette
Erfassung → Normalisierung → Wiederholungsschutz → Zuordnung → Sitzung → Alarmfenster → Push → Journal → Event ist mit Testdaten geprüft, nicht mit echten Blitzen. Ein Wechsel der Ursache innerhalb eines Ausfalls erzeugt keinen zweiten Störungs-Push. „Vom Dienst angenommen“ bedeutet nicht „auf dem Gerät zugestellt“.

## Bekannte Grenzen
- Import: nur Admin; Meldungen werden in Blöcken zu 500 gespeichert (je Block atomar, Wiederholen fügt nichts doppelt ein). Sitzungen, offene Lücken, Push-Ziele und Tracker werden nicht übernommen.
- Events: nicht nachgeliefert; zurückgehaltene Zähler gehen bei hartem Stromausfall verloren.
- PDF bei Polnisch, Tschechisch, Griechisch, Ungarisch auf Englisch.
- Sicherungen lassen sich nicht in der Oberfläche löschen. Sehr große Exporte werden im Browser zusammengesetzt.
- Offen zur Entscheidung: Import „ersetzen“; Kennzeichnung identischer Meldungen nach mehr als 24 h; eigener `device_tracker` je Standort.

## Installationsplan VM109 (nur nach ausdrücklicher Freigabe)
1. Aktuelle, konsistente Sicherung der **unmittelbar vorher** vorhandenen Daten: ausgeschalteter, unabhängiger Klon. Der ältere Klon bleibt unangetastet und genügt nicht, weil er neuere Blitzdaten nicht enthält.
2. Freien Platz prüfen (mindestens 2 × Datenbank + 8 MB, besser deutlich mehr).
3. Den im Abschnitt „CI“ genannten Commit über DRA installieren, Neustart.
4. Prüfen: Version 4.14.66, Schema 12, Standorte und Einstellungen unverändert, Erfassung läuft, keine neuen Fehler. Events und neue Schalter sind aus.

## Rückfallplan
Code allein zurückspielen **reicht nicht**: 4.14.65 und älter öffnen Schema 12 nicht. Entweder den Klon aus Schritt 1 starten oder den alten Code zusammen mit der automatisch erstellten V11-Sicherung verwenden (offline, siehe `MA_SICHERUNG_UND_WIEDERHERSTELLUNG.md`). In beiden Fällen gehen nach der Sicherung erfasste Daten verloren. Noch nicht auf echter Hardware erprobt; jede Wiederherstellung braucht eine eigene Freigabe.

## Abnahmeplan
Je Punkt PASS/FAIL/BLOCKED. Keine künstlichen Blitzmeldungen.
1. Migration: Zeitdauer, Anzahl Standorte und Meldungen vorher/nachher gleich.
2. Echte Blitzdaten: Journal, Entfernung, Sitzung, Wiederholungen beim nächsten Gewitter.
3. Zustände: Pause, Ausschalten, Filter und Karte auf dem Handy.
4. Benachrichtigungen: erst nach gesonderter Freigabe.
5. Events: für einen Standort einschalten, in den Entwicklerwerkzeugen mithören, wieder ausschalten.
6. Import: nur Vorschau und Abbrechen; schreibender Import erst mit eigener Freigabe und synthetischem Ort.
7. Export: CSV, PDF, ZIP öffnen (enthalten Koordinaten, nicht veröffentlichen).

## CI
Installationskandidat: Commit `e84f947d373df22ad4a1f09a154360402da86638`.

Auf diesem Commit 11 von 11 ausgelösten Läufen erfolgreich; MA-006, MA-007, MA-010, MA-GATE-P01 und P02 erfolgreich auf dem Vorgänger `ab60b0b9` (danach nur Kommentare in Testdateien). Nach dem ersten Push waren zwölf Läufe rot, weil alte Einzelprüfungen noch Schema 9 erwarteten; angepasst wurden nur diese Erwartungen.

Nicht von diesen Läufen abgedeckt: `scripts/test-ma-003.py` und `scripts/test-ma-005-browser.cjs` schlagen lokal schon auf dem Stand vor diesem Auftrag bzw. ohne passende Umgebung fehl und wurden nicht geändert.
