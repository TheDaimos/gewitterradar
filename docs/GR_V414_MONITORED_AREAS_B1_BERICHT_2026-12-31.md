# GewitterRadar V4.14.56 DEV · Monitored Areas B1: Gewittersitzungen (HA 0.25.242)

Freigabe: Christian, 31.12.2026 („Freigabe B1 mit Migrationsschutz“). Basis: `4708a292`.

## Stand

| Stufe | Status |
|---|---|
| Implementiert | ja |
| Lokal getestet | ja (isolierte HA-Testumgebung, synthetische Orte) |
| Rückfall durchgespielt | ja, isoliert mit dem echten V4.14.55-Speichercode |
| Auf HA DEV geprüft | nein |
| Vom Betreiber abgenommen | nein |

Keine Installation auf VM109, keine Änderung an VM101, kein FINAL.

## Umfang

- **Historien-Sitzung je Standort:** Protokollradius, Ruhezeit fest 15 Minuten; Beginn, letzter Blitz, Anzahl, kürzeste Entfernung; neustartfest. Rohereignisse bleiben einzeln erhalten.
- **Alarmfenster je Profil und Standort:** Alarmradius, Ruhezeit 15–60 Minuten in 5er-Schritten (Default 15, durch das bestehende Schema erzwungen).
- **Alarm ohne Protokollierung:** bei `record_enabled=0` entstehen nur Alarmfenster, keine Rohereignisse und keine Historie. Master-Schalter aus oder Pause: keine Alarmfenster.
- **Ruhezeit geändert:** gilt ab dem nächsten Prüflauf, gerechnet ab dem letzten Blitz. Eine überschrittene neue Frist schließt nur bei lückenlos beobachteter Zeit; jedes Fenster schließt höchstens einmal.
- Noch **keine** Benachrichtigungen, Abschlussmeldungen oder Oberfläche.

## Datenlücken

- Ursachen mit Zeitpunkt in `source_gaps`: Quellenausfall, fehlende Abdeckung, Trennsignal der Quelle, HA-Neustart bzw. unsauberes Ende, Warteschlangenverlust, verspäteter Prüflauf (über 2 Minuten).
- Während einer offenen Lücke wird nichts geschlossen. Danach beginnt die volle Ruhezeit neu. Die Sitzung trägt dauerhaft `gap_seen`.
- Neuer Blitz: Fortsetzung nur, wenn seit dem letzten Blitz weniger als die Ruhezeit vergangen ist. Sonst mit Lücke dazwischen: alte Sitzung `interrupted`, neue Sitzung.
- `closed` heißt nur: im beobachteten Zeitfenster keine weiteren qualifizierten Blitze. Es ist **keine meteorologische Entwarnung**.

## Schema V10 und Sicherung

- Additiv: Tabelle `alarm_windows` und ein Index. Vorhandene Tabellen bleiben unverändert.
- **Zeitpunkt:** erst beim Start der Erfassung (zweites Opt-in). Ohne Erfassung bleibt die Datenbank V9, auch bei aktivem Modul. (Der erste, nie veröffentlichte B1-Stand hätte schon beim Modulstart migriert, weil der Schritt im allgemeinen Schema-Initialisierer lag.)
- **Warum beim Start der Erfassung und nicht erst beim ersten Blitz:** Neustartlücken und der periodische Prüflauf arbeiten von Anfang an mit der neuen Tabelle.
- Vorher: Integritäts- und Fremdschlüsselprüfung, Speicherplatzprüfung (doppelte Größe plus 8 MiB), Kopie über die SQLite-Backup-API, Prüfung der Kopie (Integrität, Version, Zeilenzahlen), SHA-256-Begleitdatei.
- Ablage: `config/gewitterradar/monitored_areas/backups/monitored_areas-v9-<UTC>-<id>.sqlite3`. Nie überschrieben, nie automatisch gelöscht.
- Schlägt Sicherung oder Migration fehl, bleibt die Datenbank V9; Monitored Areas ist als Ganzes nicht verfügbar (Fehlercode im Log), GewitterRadar lädt normal.
- Unbekannte neuere Version: wird abgelehnt und nicht verändert.

## Rückfall (nur manuell)

V4.14.55 und älter öffnen eine V10-Datenbank nicht.

1. Home Assistant Core anhalten.
2. Erfassung ausschalten oder V4.14.55 installieren (sonst migriert V4.14.56 beim Start erneut).
3. Im Ordner `config/custom_components/gewitterradar/monitored_areas/storage/` (bei installiertem V4.14.55 eine vorher gesicherte Kopie von `recovery_tool.py` und `backup.py` verwenden):
   - `python3 recovery_tool.py list /config`
   - `python3 recovery_tool.py verify /config <Name>`
   - `python3 recovery_tool.py restore /config <Name> --confirm <Name>`
4. Home Assistant starten.

Die ersetzte V10-Datenbank bleibt als `replaced-<UTC>-<id>.sqlite3` erhalten. **Änderungen seit der Sicherung sind im wiederhergestellten V9-Stand nicht enthalten.**

**Durchgespielt (31.12.2026):** V4.14.55-Code legt V9 an → V4.14.56 sichert und migriert, ändert Daten → V4.14.55 lehnt V10 ab (`UnsupportedSchema`) → `list`, `verify`, `restore` als eigenständiges Skript → V4.14.55 öffnet V9 mit dem ursprünglichen Wert.

## Quellenzustand

Geprüft wurde der öffentliche Quellcode der Blitzortung-Integration (`mrk-its`, Commit `ef60e39`), **nicht** die installierte Version.

- Vorhanden: `is_connected` (Verbindung zum MQTT-Broker) und die internen Signale `blitzortung_mqtt_connected`/`_disconnected`. Das Trennsignal wird jetzt gelesen, damit auch kurze Unterbrechungen zur Lücke werden.
- Nicht vorhanden: ein belegbares Lebenszeichen des Blitzdatenstroms. `last_time` ändert sich nur bei Blitzen im eigenen Radius.
- Folge: Quellenstatus gilt als `unverified`. **Eine stille Quelle ist von Ruhe nicht unterscheidbar.** Muss vor produktivem Push gelöst sein. Keine eigene MQTT-Verbindung aufgebaut.

## Weitere bekannte Grenzen

- Blitze, die nur im Alarmradius ohne Protokollierung liegen, haben nur im Arbeitsspeicher einen Wiederholungsschutz.
- Die Trennsignale sind interne Schnittstellen der Fremdintegration und können sich ändern.
- Der Quellenstatus ist noch nicht in Oberfläche oder HA-Diagnose sichtbar.
- Sicherungen werden nicht aufgeräumt.

## Tests

`tests/test_ma_migration.py` (Migration mit Bestandsdaten, fehlerhafte Sicherung, Platzmangel, Schemaschaden, Abbruch mit Rollback, neuere Version, Wiederherstellung, veränderte Sicherung, Erfassung aus/an/blockiert) und `tests/test_ma_sessions.py` (getrennte Profile und Radien, Alarm ohne Protokoll, Ruhezeitänderung, Lücke vor Abschluss, langer Ausfall, Neustart, Quelle nicht verfügbar, keine doppelten Abschlüsse). Uhr simuliert.

## CI

Ergebnisse, Commits und Remote-Stand stehen in der zentralen Übergabe; sie liegen erst nach dem Push vor.
