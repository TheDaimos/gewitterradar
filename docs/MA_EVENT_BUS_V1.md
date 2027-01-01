# Monitored Areas – HA-Event-Bus, Vertrag Version 1

Ab Schema V12. **Pro Standort einzeln einschaltbar, Standard aus**, nur durch Administratoren
(Standortverwaltung). Alle HA-Benutzer und Automationen können Events sehen.

| Event | Wann | Zusätzliche Felder |
|---|---|---|
| `gewitterradar_ma_strike` | neuer, gezählter Blitz nach dem Speichern | `distance_m`, `suppressed` |
| `gewitterradar_ma_session_started` | neue Verlaufssitzung des Standorts | – |
| `gewitterradar_ma_session_ended` | Sitzung beendet | `status` (`closed`, `interrupted`, …), `event_count`, `min_distance_m` |
| `gewitterradar_ma_monitoring_disrupted` | Quellenausfall oder Verlust bestehender Abdeckung seit mindestens 60 s | `cause` |
| `gewitterradar_ma_monitoring_restored` | nach gemeldeter Störung wieder nachweislich abgedeckt | `cause` |

Immer enthalten: `version`, `location_id`, `location_name`, `at` (UTC, ISO 8601).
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
