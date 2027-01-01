# Monitored Areas – Consumer-Schnittstelle, Vertrag 1

Nur lesend. Für spätere Nutzer im Frontend (z. B. Weather Station Premium). Ab V4.14.63 DEV, lokal getestet, nicht auf HA DEV geprüft.

## Aufruf
WebSocket `gewitterradar/monitored_areas/consumer_status` mit `schema: 1` und `request: {profile_id, payload: {hours}}`; `hours` 1–720, Standard 24. Geliefert werden nur die eigenen, nicht archivierten Standorte des angemeldeten Benutzers und seines Vault-Profils.

## Antwort
`{read_only, contract: 1, generated_at, locations: [...]}`, Zeiten in Mikrosekunden seit 1970 (UTC).

| Feld | Bedeutung |
|---|---|
| `location_id`, `name` | Standort |
| `monitoring` | `on`, `paused`, `off` |
| `recording` | Historie wird gespeichert |
| `covered` | von der Blitzortung-Quelle abgedeckt; `null`, wenn nicht überwacht |
| `coverage_state` | Zustand der laufenden Erfassung oder `null` |
| `source_disrupted` | Quelle, Erfassung oder Speicher gestört; `null`, wenn nicht überwacht |
| `last_strike_at`, `last_strike_distance_m` | letzter gezählter, gespeicherter Blitz |
| `storm_session_active` | offene Gewittersitzung |
| `period_hours`, `period_strikes` | gezählte Blitze im Zeitraum; `null` ohne Aufzeichnung |
| `period_has_gap` | vermerkte Datenlücke im Zeitraum |
| `own_alarm_window_open` | nur das eigene Alarmfenster; `null`, solange nie erfasst wurde |

## Regeln
- `null` heißt „unbekannt“, nie „ruhig“.
- `period_has_gap: false` beweist keine Vollständigkeit; `covered` ist eine Geometrieprüfung, kein Empfangsnachweis.
- Innerhalb von Vertrag 1 kommen nur Felder hinzu.
- Persönliche Alarmfenster werden nicht als HA-Entität veröffentlicht, weil Entitäten für alle HA-Benutzer sichtbar sind.
