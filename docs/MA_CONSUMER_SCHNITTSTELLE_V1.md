# Monitored Areas – Consumer-Schnittstelle, Vertrag 1

Nur lesend. Für spätere Nutzer im Frontend (z. B. Weather Station Premium). Ab V4.14.63 DEV, erweitert in V4.14.66 DEV; lokal getestet, nicht auf HA DEV geprüft.

## Aufruf
WebSocket `gewitterradar/monitored_areas/consumer_status` mit `schema: 1` und `request: {profile_id, payload: {hours}}`; `hours` 1–720, Standard 24. Geliefert werden nur die eigenen, nicht archivierten Standorte des angemeldeten Benutzers und seines Vault-Profils.

## Antwort
`{read_only, contract: 1, generated_at, locations: [...]}`, Zeiten in Mikrosekunden seit 1970 (UTC).

| Feld | Bedeutung |
|---|---|
| `location_id`, `name` | Standort |
| `monitoring` | `on`, `paused`, `off` |
| `paused` | manuell pausiert |
| `coverage` | `covered`, `not_covered`, `unknown` (geografische Abdeckung); `null`, wenn nicht überwacht |
| `source_state` | `available`, `disrupted`, `unknown` (Verfügbarkeit der Quelle); `null`, wenn nicht überwacht |
| `events_enabled` | HA-Events für den Standort eingeschaltet |
| `recording` | Historie wird gespeichert |
| `covered` | von der Blitzortung-Quelle abgedeckt; `null`, wenn nicht überwacht |
| `coverage_state` | Zustand der laufenden Erfassung oder `null` |
| `source_disrupted` | Quelle, Erfassung oder Speicher gestört; `null`, wenn nicht überwacht |
| `last_strike_at`, `last_strike_distance_m` | letzter gezählter, gespeicherter Blitz |
| `storm_session_active` | offene Gewittersitzung |
| `session_state` | `none`, `active`, `uncertain` (offen, aber mit unbeobachteter Zeit), `closed`, `interrupted` (Ende unbekannt) – ab 4.14.81 |
| `capture_state` | `ready`, `limited` (nicht abgedeckt oder ohne Aufzeichnung), `interrupted`, `failed` (Speicher); `null`, wenn nicht überwacht – ab 4.14.81 |
| `state_since` | seit wann der aktuelle Grund aus `coverage_state` gespeichert ist; `null`, wenn nicht bekannt – ab 4.14.81 |
| `last_gap` | neueste vermerkte Lücke `{started_at, ended_at, cause}` (`ended_at: null` = offen) oder `null` – ab 4.14.81 |
| `period_hours`, `period_strikes` | gezählte Blitze im Zeitraum; `null` ohne Aufzeichnung |
| `period_has_gap` | vermerkte Datenlücke im Zeitraum |
| `own_alarm_window_open` | nur das eigene Alarmfenster; `null`, solange nie erfasst wurde |

## Fehlerantworten

| Code | Bedeutung | Erneut versuchen? |
|---|---|---|
| `invalid_request` | Nutzlast oder `hours` ungültig | nein |
| `profile_not_found` | Profil gehört nicht dem angemeldeten Benutzer | nein |
| `migration_pending` | Umstellung auf die Datenbank nicht abgeschlossen | später |
| `maintenance_running` | Wiederherstellung läuft | ja, nach einigen Sekunden |
| `range_too_large` | Zeitraum zu groß | mit kleinerem Zeitraum |
| Speicherfehler (`busy`, `storage_unavailable`) | Datenbank nicht lesbar | später, mit Abstand |

Eine Fehlerantwort ist nie „ruhig“.

## Erholung je Zustand

- `interrupted` durch Quellenausfall: erholt sich ohne Eingriff, sobald die Quelle wieder liefert.
- `not_covered` / `coverage_lost`: braucht eine geänderte Blitzortung-Konfiguration oder einen anderen Standort.
- `failed`: Speicher prüfen; Diagnose herunterladen.

## Leistung und Häufigkeit (ab 4.14.81)

- Gelesen wird neben der Erfassung, nicht in ihrem Schreibfaden. Lange Exporte und Auswertungen blockieren den Status nicht.
- Gleichzeitige gleiche Anfragen eines Profils teilen sich eine Berechnung. Nach jedem anderen API-Aufruf wird neu gelesen.
- Zählwerte werden nur wiederverwendet, solange sich die zugrunde liegenden Meldungen nicht geändert haben (höchstens 10 s).
- Empfohlen: höchstens eine Abfrage je 5 Sekunden; für schnelle Reaktion die HA-Events nutzen.
- Gemessene Grenze: Ab etwa 115 000 Meldungen im Abfragezeitraum kann die Antwort länger als 500 ms dauern (bei 450 000 bis etwa 2 s). Abnehmer brauchen ein Zeitlimit von mehreren Sekunden.

## Regeln
- `null` heißt „unbekannt“, nie „ruhig“.
- Abdeckung und Quellenverfügbarkeit sind getrennt: „nicht abgedeckt“ ist keine Störung, Stille kein Ausfallnachweis.
- Importierte Meldungen zählen weder bei `last_strike_at` noch bei `period_strikes`.
- `period_has_gap: false` beweist keine Vollständigkeit; `covered` ist eine Geometrieprüfung, kein Empfangsnachweis.
- Innerhalb von Vertrag 1 kommen nur Felder hinzu.
- Persönliche Alarmfenster werden nicht als HA-Entität veröffentlicht, weil Entitäten für alle HA-Benutzer sichtbar sind.

## HA-Entitäten (optional, Standard aus)
`sensor.gr_monitor_status_*` hat die Werte `covered`, `paused`, `off`, `disrupted`, `not_covered` oder „unbekannt“, dazu die Attribute `coverage`, `source_state`, `coverage_state`, `recording`, `period_has_gap`, `events_enabled`. `binary_sensor.gr_lightning_active_*` ist nur dann `off`, wenn der Standort nachweislich abgedeckt ist und aufzeichnet, sonst „unbekannt“.

## Sichere Nutzung (z. B. Weather Station Premium)
- „Kein Gewitter“ nur anzeigen, wenn `monitoring: on`, `coverage: covered`, `source_state: available` und `recording: true`.
- In allen anderen Fällen den Zustand benennen, nie als ruhig darstellen.
- Kein Wert ist eine Entwarnung.
- Nach einem Neustart den Zustand hier lesen; Events werden nicht nachgeliefert ([Event-Bus V1](MA_EVENT_BUS_V1.md)).

## Lokaler Beispiel-Consumer

`docs/examples/ma_consumer_example.py` wertet die Antwort ohne Weather Station Premium aus
(`describe`: Gewitter, ruhig, aus, pausiert, nicht abgedeckt, gestört, unbekannt). „Ruhig“ gilt nur bei
eingeschalteter, abgedeckter und aufzeichnender Überwachung und ist keine Entwarnung.
