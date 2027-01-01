# Monitored Areas – HA-Event-Bus, Vertrag Version 1

Ab Schema V12. **Pro Standort einzeln einschaltbar, Standard aus**, nur durch Administratoren
(Standortverwaltung). Alle HA-Benutzer und Automationen können Events sehen.

| Event | Wann | Zusätzliche Felder |
|---|---|---|
| `gewitterradar_ma_strike` | neuer, gezählter Blitz nach dem Speichern | `distance_m`, `suppressed` |
| `gewitterradar_ma_session_started` | neue Verlaufssitzung des Standorts | – |
| `gewitterradar_ma_session_ended` | Sitzung beendet | `status` (`closed`, `interrupted`, …), `event_count`, `min_distance_m`, `last_event_at`, `gap_seen` |
| `gewitterradar_ma_monitoring_disrupted` | Quellenausfall oder Verlust bestehender Abdeckung seit mindestens 60 s | `cause` |
| `gewitterradar_ma_monitoring_restored` | nach gemeldeter Störung wieder nachweislich abgedeckt | `cause` |

Immer enthalten: `version`, `location_id`, `location_name`, `at` (UTC, ISO 8601), `stream`, `sequence`.
Nicht enthalten: Blitzkoordinaten, Profil-, Benutzer- und Gerätekennungen.

## Regeln

- Events entstehen erst nach erfolgreichem Speichern.
- `strike`: höchstens eines je Standort in 10 s. `suppressed` zählt die nicht einzeln
  gemeldeten Blitze seit dem vorigen Event; das Event selbst trägt den neuesten davon.
  Beim Beenden der Integration wird ein offener Rest noch gemeldet. Bei einem harten
  Abbruch (Stromausfall) gehen offene Zähler verloren; Verlauf und Sitzungen sind davon
  nicht betroffen.
- Kein `strike`/`session_started` für Wiederholungszustellungen, importierte Berichte,
  Wiederherstellungen und Lieferungen, die mehr als 5 Minuten nach ihrem
  Veröffentlichungszeitpunkt eintreffen.
- `at` ist bei `disrupted` der nachgewiesene Beginn, nicht der Meldezeitpunkt. Die
  Entprellung gilt nur für Events; Datenlücken werden sofort erfasst.
- Pausen, Ausschalten und „nie abgedeckt“ sind keine Störung.
- **Stille ist keine Entwarnung und kein Ausfallnachweis.**
- Events werden nicht nachgeliefert. Nach einem Neustart zählt der Zustand aus den
  Entitäten bzw. der Consumer-Schnittstelle, nicht die Event-Historie.

## Vollständigkeit erkennen

`stream` ist je Start der Erfassung neu, `sequence` zählt darin ab 1 über alle Standorte.

- Lückenlose `sequence` im selben `stream`: kein Event dieses Laufs ging am Empfänger vorbei.
- Neuer `stream` oder Lücke: Die eigene Zählung ist ab hier möglicherweise unvollständig. Die gespeicherten
  Zahlen liefert dann das Journal beziehungsweise die Consumer-Schnittstelle, nicht die Event-Historie.
- `session_ended` mit altem `last_event_at` oder `gap_seen: true` kann eine erst nach einem Ausfall
  geschlossene Sitzung sein und ist nicht als „gerade eben“ zu behandeln.

Die Felder `stream`, `sequence`, `last_event_at` und `gap_seen` sind Ergänzungen zu Vertrag 1;
bisherige Felder bleiben unverändert. Beispielcode: `docs/examples/ma_consumer_example.py`
(geprüft in `tests/test_ma_multi_location.py`).

## Beispiel

```yaml
trigger:
  - trigger: event
    event_type: gewitterradar_ma_strike
    event_data:
      location_name: Beispielort
action:
  - action: logbook.log
    data:
      name: Gewitter
      message: "Blitz in {{ trigger.event.data.distance_m }} m"
```
