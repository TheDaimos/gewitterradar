# Monitored Areas – Entscheidungsvorschläge (Import, Schema V12, Event-Bus)

Stand 01.01.2027. **Nichts davon ist implementiert oder aktiviert.** Schema V12 und Event-Bus sind entschieden (Abschnitt 0); die übrigen Punkte brauchen noch eine Entscheidung des Betreibers.

## 0. Verbindliche Entscheidungen des Betreibers (01.01.2027)

> **Umsetzungsstand:** in V4.14.66 DEV umgesetzt und lokal getestet; nicht installiert, nicht auf VM109 migriert. Die Abschnitte 1–3 sind der frühere Vorschlagsstand. Details: [Gesamtstatus V4.14.66](GR_V414_MONITORED_AREAS_V41466_GESAMTSTATUS_2027-01-01.md).

Für den nächsten Großauftrag. V4.14.65 bleibt unverändert. Entwicklung und Prüfung zuerst lokal mit Testdatenbanken; Migration auf der DEV-Instanz erst nach gesonderter Freigabe.

### Umfang Schema V12

| Funktion | Entscheidung |
|---|---|
| Erfassungsradius und Alarmradius | 0–100 km (bisher 50 km) |
| SQLite-Grenzen | Bei Standorten **und** Blitzmeldungen anpassen |
| Bestehende Daten und Einstellungen | Unverändert; Standardwerte und vorhandene 50 km nicht automatisch erhöhen |
| Event-Bus | Je Standort, Standard aus, nur durch Admin; Blitz, Sitzungsbeginn, Sitzungsende, Unterbrechung, Wiederaufnahme; mit Ratenbegrenzung |
| Herkunft | Jede Meldung `live` oder `imported`; Importe lösen nie Push oder Ereignisse aus. Der schreibende Import bleibt eine gesondert abgesicherte Funktion |
| Unterbrechungsarten | Unterscheiden: manuell pausiert, bewusst deaktiviert, fehlende Abdeckung, Quellenausfall, Neustart/technisch. Absichtliche Pausen sind kein Fehler, bleiben aber sichtbar |
| Migration | Einmalig, atomar, mit Sicherung und geprüftem Rückfall |

Die eingestellte Obergrenze sagt nichts über die tatsächliche Blitzortung-Abdeckung; diese wird weiterhin separat betrachtet.

### Zusätzliche Anforderungen
- Vor der Migration den temporären Speicherbedarf abschätzen, ausreichend Reserve verlangen, sonst nicht beginnen; bei Fehlern sicher abbrechen.
- Neue Unterbrechungsarten erzeugen keine rückwirkenden Datenlücken; Erfassung erst ab Aktivierung der Funktion.
- Performance-Test mit großen Beständen (100 km = vierfache Fläche; die tatsächliche Meldungszahl hängt von Gewitteraktivität und Abdeckung ab).

### Freigegebene Details
1. Die Ereignisse „Unterbrochen“ und „Wiederaufgenommen“ nur bei technischen Ursachen; eine manuelle Pause löst keine Störungsmeldung aus.
2. Neustart während einer Pause: die Lücke bleibt „pausiert“.
3. Höchstens ein Blitzereignis je Standort in 10 s, mit Zähler der zurückgehaltenen.
4. Nutzlast mit Standortname und ID, ohne Blitzkoordinaten und Benutzerdaten.

### Abdeckung, Quelle und Datenlücken (verbindlich)
- Fehlende Abdeckung von Anfang an heißt „Nicht abgedeckt“ und ist kein technischer Alarm.
- Geht eine bestehende Abdeckung während aktiver Überwachung verloren, ist das eine technische Unterbrechung (Event „Unterbrochen“, falls eingeschaltet). Die Wiederherstellung schließt die Lücke („Wiederaufgenommen“).
- Stille ist kein Nachweis. Ein Neustart macht aus „nicht abgedeckt“ keinen neuen Ausfall.
- Abdeckung und Quellenverfügbarkeit sind verschiedene Zustände; Wechsel werden mit Ursache, Zeit und Nachweis festgehalten. Wiederherstellung nur bei nachgewiesener Verfügbarkeit.
- Datenlücken werden sofort ab dem belegbaren Beginn erfasst; entprellt werden nur Events. Ist der Beginn unbekannt, gilt der früheste belegbare Zeitpunkt mit Unsicherheitsvermerk.
- Diese Zustände gelten auch ohne Event-Bus für Journal, Diagnose, Entitäten und Consumer.

### Weiterhin offen
- „Vorhandenen Standort ersetzen“ beim Import ist **nicht** freigegeben und nicht umgesetzt.

### Technische Hinweise zur Umsetzung
- 50-km-Grenzen u. a. in `storage/schema.py` (`locations` **und** `lightning_reports`), `transfer.py` (Importvorschau), `location-manager.js` (Regler), `location-port.js` (Validierung). `analysis.py` braucht ein Entfernungsband 50–100 km. Vor Beginn erneut vollständig suchen.
- Umgesetzt ohne Neuaufbau der Tabellen: nur die CHECK-Grenzen werden im Schema angepasst.
- `source_gaps.cause` nimmt neue Ursachen ohne Schemaänderung an; Aufwand liegt in Journal, Auswertung, Entitäten und Consumer-Schnittstelle.
- Vorhandene Meldungen erhalten `live` (bisher gibt es keinen schreibenden Import).
- Geklärt: nur der **Verlust** bestehender Abdeckung ist eine technische Ursache.

## 1. Datenverändernder Import (MA-045)

Vorhanden ist nur die Vorschau. Vorschlag für den schreibenden Import:

| Punkt | Vorschlag | Alternative |
|---|---|---|
| Umfang Stufe 1 | Nur Standorte und eigene Einstellungen, keine Blitzdaten | Standorte und Blitzdaten zusammen |
| Neuer Standort | Anlegen mit neuer ID, Überwachung, Push und Entitäten aus | Einstellungen aus der Datei übernehmen |
| Gleiche Koordinaten (≤ 5 m) | Vorauswahl „vorhandenen verwenden“ (keine Änderung) | „überspringen“ als Vorauswahl |
| „Ersetzen“ | Nur Name, Radien und Anzeigeeinstellungen. Historie bleibt immer erhalten | Ersetzen ganz weglassen |
| Nahe (≤ 200 m) | Hinweis, neu anlegen nur nach Auswahl | – |
| Sicherheit | Vorher Pflicht-Sicherung, alles in einer Transaktion, Abbruch ändert nichts | – |
| Berechtigung | Nur eigene Standorte des Profils; Dateien anderer Profile verleihen keine Rechte | Nur Admin |
| Blitzdaten (Stufe 2) | Nur in neu angelegte Standorte, als „importiert“ gekennzeichnet; lösen nie Push, Sitzung oder Ereignis aus | Zusammenführen mit vorhandener Historie (nicht empfohlen: Doppelzählung) |

Das ZIP enthält heute nur die für den Export nötigen Felder. Stufe 2 braucht ein erweitertes, versioniertes Format (`format_version` 2); Version-1-Dateien bleiben lesbar.

## 2. Schema V12 – entschieden

Umfang siehe Abschnitt 0. Ablauf: Speicherprüfung → Pflicht-Sicherung → Migration in einer Transaktion → Integritätsprüfung → bei Fehler Rückfall. Kein Downgrade: Ältere Versionen öffnen eine V12-Datenbank nicht; zurück geht es nur mit der Sicherung (oder VM-Klon), seither erfasste Meldungen fehlen dann. Vor der ersten Installation ein ausgeschalteter Klon.

## 3. HA-Event-Bus (MA-048) – entschieden, noch nicht umgesetzt

### Festlegung
- Ein Ereignistyp je Anlass: `gewitterradar_ma_strike`, `gewitterradar_ma_session_started`, `gewitterradar_ma_session_ended`, `gewitterradar_ma_monitoring_disrupted`, `gewitterradar_ma_monitoring_restored`.
- Nutzlast: `version` (1), `location_id`, `location_name`, `at` (UTC), beim Blitz `distance_m`, bei der Sitzung `event_count`. **Keine** Blitzkoordinaten, Benutzer-, Profil- oder Geräteangaben, keine Alarmfenster.
- Je Standort einzeln einschaltbar, Standard aus, nur durch Admin (Ereignisse sind wie Entitäten für alle HA-Benutzer sichtbar).
- Ratenbegrenzung: höchstens ein Blitzereignis je Standort in 10 s, mit `suppressed`-Zähler im nächsten Ereignis.
- Erst nach erfolgreicher Speicherung; Wiederholungen, Nachlieferungen älter als 5 Minuten, Importe und Wiederherstellungen lösen nichts aus.

### Rückwärtskompatibilität
- Rein zusätzlich: Entitäten, Consumer-Vertrag 1 und Push bleiben unverändert.
- Innerhalb `version: 1` kommen nur Felder hinzu; Bedeutungsänderungen erhöhen die Version.
- Automationen dürfen Ereignisse nicht als vollständige Liste behandeln; dafür ist das Journal da.
- Recorder: Ereignisse werden von HA gespeichert. Dokumentierter freiwilliger Ausschluss: `recorder: exclude: event_types: [gewitterradar_ma_strike]`.

## 4. Weitere offene Produktentscheidungen
- Kennzeichnung identischer Meldungen nach mehr als 24 h.
- Entitäten nur durch Admin schaltbar und Zähler über 24 h (heutiger Stand) beibehalten?
- Eigener `device_tracker` je Standort (im Konzept genannt, nicht umgesetzt).
