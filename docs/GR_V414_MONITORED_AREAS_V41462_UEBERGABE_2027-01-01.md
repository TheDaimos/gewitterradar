# V4.14.62 DEV – Übergabe (01.01.2027)

Stand: **implementiert und lokal getestet**. Nicht installiert, nicht auf HA DEV geprüft, nicht abgenommen. HA 0.25.248, runtimeRevision 41462r1, Schema V11 unverändert.

## Änderungen
- `monitored_areas/journal.py`: Status (`counted`, `repeat`, `double`, `multiple`) und häufige Einschlagorte, beides rein lesend. Optionale Parameter `hotspot_min` (2–100) und `hotspot_radius_m` (100–5000).
- `monitored_areas/event_store.py`: Wiederholschutz 24 h (`journal.REPEAT_SPAN_US`), Bereinigung höchstens stündlich. Push-Entdopplung (120 s) unverändert.
- Oberfläche: Statusnamen, Filter und Tabelle der Einschlagorte, deutsche Lückentexte, Fehlermeldung beim Öffnen, Cache-Kennung `location-port.js`.

## Regeln und Grenzen
- „Wiederholung“: gleiche Quelle, Einschlagzeit und Position innerhalb von 24 h. Bestandszeilen werden nur in der Anzeige so eingestuft.
- Bereits gezählte Sitzungs- und Alarmwerte werden nicht nachträglich korrigiert; sie können höher sein als die Zahl der nicht wiederholten Journalzeilen.
- Häufige Einschlagorte: Gruppierung über Rasterzellen, Näherung; Genauigkeit der Quellpositionen nicht belegt.

## Geprüft (lokal)
pytest, Exporttest, Isolationsprüfung, Sichtprüfung im Headless-Browser (390 px und Desktop).

## Offen
Installation und Realprüfung auf HA DEV, Speichern auf Android/iOS, Push-Tests (gesonderte Freigabe), Abgleich mit dem Implementierungsplan, Radius bis 100 km.
