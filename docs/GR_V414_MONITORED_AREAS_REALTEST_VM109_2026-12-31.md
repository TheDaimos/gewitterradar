# GewitterRadar V4.14.59 DEV – Realtest auf HA DEV (Zwischenstand 31.12.2026)

Umgebung: HA DEV (VM109), HA 2026.12.4, Blitzortung-Integration 1.9.1, Installation durch den Betreiber. Keine Codeänderung, keine neue Version. Push AUS. Ortsnamen, Koordinaten und IDs sind hier absichtlich weggelassen. **Nicht vom Betreiber abgenommen.**

## Geprüft auf HA DEV

| Prüfung | Ergebnis | Beobachtung |
|---|---|---|
| Schema bei Aktivierung der Erfassung | PASS | V9 → V10 |
| Kette Blitzortung → `geo_location` → Zuordnung → SQLite | PASS | neue Ereignisse am synthetischen Testort, keine Altentitäten importiert |
| Neustart: Start und automatische Fortsetzung der Erfassung | PASS | keine Logeinträge zu GewitterRadar nach dem Start |
| Meldungen vorher / nachher | PASS | 221 → 230, gemeinsame Journaleinträge identisch |
| Sitzungsanzahl | PASS (nur Anzahl) | 1 → 1 |
| Datenlücke | PASS (nur Anzahl) | 0 → 1 |
| Schema | PASS | V10 → V10 |
| Zentraler Standortbestand | PASS | 91 → 91, Inhalt und Revisionen identisch |
| Push | PASS | vor und nach dem Neustart AUS |
| Beginn, Ende, Ursache der Lücke | BLOCKED | kein lesender Zugriff |
| Sitzungsstatus, Zeiten, Alarmfenster, keine falsche Entwarnung | BLOCKED | kein lesender Zugriff |
| Automatische V9-Sicherung | BLOCKED | kein Dateizugriff |
| Probealarm, Push, Quellenausfall, Sitzungsabschluss | offen | noch nicht durchgeführt |

## Zählgröße 91
Zeilen der zentralen Standorttabelle, jede mit genau einer Profilverknüpfung. 48 verschiedene Kombinationen aus Name und Position: 43 kommen doppelt vor, 5 einmal (darunter 3 Testorte) = 86 + 5. Die 43 entspricht zahlenmäßig dem historisch dokumentierten Bestand; dass er doppelt (z. B. in zwei Profilen) vorliegt, ist eine **ungeprüfte Vermutung**. Keine Bereinigung.

## Doppelmeldungen

### Messung (je die 50 neuesten Meldungen eines Testorts, Stichprobe)
| | vor Neustart | nach Neustart |
|---|---|---|
| verschiedene Zeit+Position | 30 | 36 |
| Wiederholung nach 0,1–1,6 s (Gruppen) | 9 | 12 |
| Wiederholung nach ca. 50–53 s (Gruppen) | 9 | 0 |
| Erstempfang nach Blitzzeit, Median / Max | 8,9 s / 57,8 s | 56,7 s / 58,8 s |

Es gibt also Meldungen, die nach wenigen Sekunden, und solche, die erst nach knapp einer Minute eintreffen.

### Quellcode (Blitzortung 1.9.1)
- MQTT-Nutzlast: 16 Byte (`lat`, `lon` float32, `time` int64 ns). Keine Ereignis-ID.
- Jede Nachricht erzeugt eine neue Entität mit zufälliger UUID; `external_id` ist diese UUID. Keine Deduplizierung.
- `publication_date` ist die Zeit aus der Nutzlast (keine Batch-Zeit; eine frühere gegenteilige Vermutung ist damit widerlegt).
- Abonnement mit QoS 0, Kacheln gleicher Stufe, doppeltes Abonnieren ist abgesichert: ein zweiter interner Verarbeitungsweg oder eine Broker-Neuzustellung ist nach Codelage unwahrscheinlich.
- Der mitgelieferte Serverteil (`ws_client`) veröffentlicht jede Websocket-Meldung ohne Deduplizierung.
- **Vermutung:** Die Wiederholung entsteht vor Home Assistant (Quelle oder mehrere Zulieferer am Broker). Nicht belegt.

### Einordnung
| Klasse | Stand |
|---|---|
| Rohmeldungen | alle bleiben gespeichert |
| nachweislich wiederholte Zustellung | noch keine (Rohbytes nicht gesehen) |
| vermutete Duplikate | gleiche Zeit (µs) und Position (5 Stellen), in `possible_duplicates` markiert |
| verschiedene Blitze | alle übrigen; auch dicht benachbarte werden nicht zusammengeführt |

### Vorgeschlagene Korrektur (nicht umgesetzt)
1. **Zuerst Nachweis:** wenige Minuten DEBUG-Log für `custom_components.blitzortung` und Nutzlasten byteweise vergleichen (Laufzeiteinstellung, braucht Freigabe).
2. Bei byteidentischen Wiederholungen, in `event_store.store_strike`: Meldung weiter speichern und markieren, aber Sitzungszähler nicht erhöhen und weder Sitzung noch Alarmfenster verlängern. Reine Alarm-Orte (ohne Speicherung) brauchen dafür einen kurzlebigen Schlüsselspeicher. Keine Zeitfenster, keine Schemaänderung, keine Umrechnung alter Zähler.
3. Anzeige: „Meldungen“ und „Meldungen ohne exakte Wiederholungen“ getrennt benennen.

Push dedupliziert bereits über Zeit und Position.

## Lesender Diagnoseweg (vorbereitet, nicht ausgeführt)
Im bereits laufenden Terminal-Add-on, nichts installieren oder starten. Ob `sqlite3` dort vorhanden ist, ist ungeprüft. Pfad ggf. `/homeassistant` statt `/config`. `<TESTORT>` ersetzen.

```sh
cd /config/gewitterradar/monitored_areas
ls -l backups
sqlite3 -readonly monitored_areas.sqlite3 <<'SQL'
.headers on
.mode column
-- nur SELECT; keine Koordinaten
PRAGMA user_version;
SELECT s.status, datetime(s.started_at/1000000,'unixepoch','localtime') AS beginn, datetime(s.last_event_at/1000000,'unixepoch','localtime') AS letzter_blitz, datetime(s.closed_at/1000000,'unixepoch','localtime') AS geschlossen, s.event_count AS meldungen, s.gap_seen FROM sessions s JOIN locations l USING(location_id) WHERE l.name='<TESTORT>' ORDER BY s.started_at;
SELECT w.status, datetime(w.started_at/1000000,'unixepoch','localtime') AS beginn, datetime(w.last_event_at/1000000,'unixepoch','localtime') AS letzter_blitz, datetime(w.closed_at/1000000,'unixepoch','localtime') AS geschlossen, w.gap_seen FROM alarm_windows w JOIN profile_links p USING(link_id) JOIN locations l USING(location_id) WHERE l.name='<TESTORT>' ORDER BY w.started_at;
SELECT datetime(g.started_at/1000000,'unixepoch','localtime') AS beginn, datetime(g.ended_at/1000000,'unixepoch','localtime') AS ende, g.cause AS ursache, g.coverage_confidence FROM source_gaps g JOIN locations l USING(location_id) WHERE l.name='<TESTORT>' ORDER BY g.started_at;
SELECT count(*) AS doppel_markierungen FROM possible_duplicates d JOIN locations l USING(location_id) WHERE l.name='<TESTORT>';
SQL
```
Für die V9-Sicherung zusätzlich, mit dem von `ls` gezeigten Dateinamen:

```sh
sqlite3 -readonly "backups/<DATEI>" "PRAGMA user_version; PRAGMA integrity_check;"
```
Die vier Abfragen wurden lokal gegen ein leeres Schema V11 geprüft.

## Nachtrag 1 – Debug-Fenster und Standortanalyse (31.12.2026)

### Blitzortung-Debug: nicht aussagekräftig
- Zeitraum ca. 21:15:30–21:17:25 (MEZ), nur Logger `custom_components.blitzortung.mqtt`.
- Vorher wirksam WARNING; danach wieder auf `warning` gesetzt (als ausdrücklicher Eintrag bis zum nächsten Neustart).
- Im Fenster entstand keine neue Blitz-Entität; im Log war keine DEBUG-Zeile des Loggers zu finden. Neue Ereignisse erschienen erst wieder kurz nach dem Zurücksetzen.
- Damit **kein Nachweis und keine Widerlegung** identischer Quellmeldungen. Ob DEBUG-Zeilen über diesen Log-Zugang überhaupt sichtbar werden, ist ungeprüft. Nicht verlängert.
- Erfassung lief weiter, Push AUS.

### Standortbestand (nur lesend)
- 91 Datensätze mit 91 verschiedenen IDs; keiner ist mit zwei Profilen verknüpft.
- Zwei Profile desselben HA-Benutzers: Profil A 47, Profil B 43, dazu 1 im Testprofil.
- Alle 43 Orte aus Profil B kommen mit gleichem Namen und gleicher Position auch in Profil A vor. Profil A hat 4 weitere (davon 2 Testorte).
- Die Profilkopie ist als Ursache nach Codelage ausgeschlossen: sie legt nur Verknüpfungen an.
- **Plausibel, nicht belegt:** dieselbe Quellliste wurde je Profil einmal übernommen. `migration_commit` sucht Bestand nur im eigenen Profil und legt mit „create“ neue Zeilen an.
- Erfassung überwacht 2 Orte (1 Testort, 1 weiterer außerhalb der Abdeckung). Revision überall 1, bis auf einen Datensatz in Profil B (3).
- Tracker, Einstellungen und Blitzhistorie je Datensatz fremder Profile: BLOCKED (kein lesender Zugriff).
- Nichts bereinigt, zusammengeführt oder umverknüpft; keine erneute Migration.

### GitHub Actions zum Dokumentationscommit 49ffa911
Validate Gewitterradar integration: success. Validate shared Gewitterradar frontend: success. Hi-Res asset retention: success.
