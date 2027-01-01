# Monitored Areas – Entscheidungsvorschläge (Import, Schema V12, Event-Bus)

Stand 01.01.2027. **Nichts davon ist implementiert oder aktiviert.** Jeder Punkt braucht eine Entscheidung des Betreibers.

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

## 2. Schema V12

Ein neues Schema ist **nicht** für sich selbst nötig, sondern nur, wenn eine der folgenden Funktionen beschlossen wird:

| Funktion | Neue Felder/Tabellen |
|---|---|
| Event-Bus je Standort | `locations.events_enabled` (Standard 0) |
| Radius bis 100 km | Prüfbedingungen der Radiusfelder; Tabelle muss neu aufgebaut werden |
| Importkennzeichnung | `lightning_reports.origin` |
| Pausen als Lücken | neue Ursache in `coverage_gaps` |

Vorschlag: alle beschlossenen Punkte in **einer** Migration bündeln. Ablauf: Pflicht-Sicherung → Migration in einer Transaktion → Integritätsprüfung → bei Fehler Rückfall auf die Sicherung. Kein Downgrade: Ältere Versionen öffnen eine V12-Datenbank nicht; zurück geht es nur mit der Sicherung (oder VM-Klon). Deshalb vor der ersten Installation ein ausgeschalteter Klon.

## 3. HA-Event-Bus (MA-048)

### Vorschlag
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

### Zu entscheiden
1. Aktivieren je Standort (Empfehlung, braucht V12) oder global in den Integrationsoptionen (ohne Schema).
2. Rate 10 s oder jede Meldung.
3. Standortname in der Nutzlast ja (Empfehlung) oder nur ID.

## 4. Weitere offene Produktentscheidungen
- Kennzeichnung identischer Meldungen nach mehr als 24 h.
- Entitäten nur durch Admin schaltbar und Zähler über 24 h (heutiger Stand) beibehalten?
- Eigener `device_tracker` je Standort (im Konzept genannt, nicht umgesetzt).
- Radius 100 km (siehe Schema V12).
