# GewitterRadar V4.14.55 DEV (HA 0.25.241) · Monitored Areas A1–A3 · Bericht 31.12.2026

Freigabe: Christian, 31.12.2026 (lokale Entwicklung und isolierte Tests). Grundlage: `58e06502`, Zweig `feature/v4.14-monitored-areas`.

## Status

| Stufe | Stand |
|---|---|
| implementiert | ja, lokal |
| lokal getestet | ja, nur synthetische Testorte und nachgebildete Blitzortung-Quelle |
| auf HA DEV geprüft | nein |
| vom Betreiber abgenommen | nein |
| committet und gepusht | mit V4.14.55 DEV auf `feature/v4.14-monitored-areas` |
| installiert | nein (weder VM109 noch VM101), kein FINAL |

## Implementiert

- Zweites Opt-in `monitored_areas_capture_enabled` (nur `true`); Standard aus (siehe unten).
- A1: `capture.py` hört serverseitig auf neue `geo_location.lightning_strike_*`-Entitäten; beim Start vorhandene Entitäten zählen nicht. `sources.py` liest Blitzortung-Einträge nur lesend und meldet je Ort den Status.
- A2: `event_store.py` speichert je betroffenem Ort in einer Transaktion. Produktiv nur bei bestätigter SQLite-Migration und verknüpftem, verifiziertem Profil. `geo.py` rechnet WGS84 (Vincenty) ohne Rundung und ohne Toleranz.
- A3: Lücken bei Quellenausfall, fehlender Abdeckung, Verlusten sowie Neustart/Absturz; Speicherfehler werden wiederholt, nicht verworfen.

Nicht enthalten: Sitzungen, Alarmfenster, Benachrichtigungen, Status-API, Oberfläche, Historie/Export.

## Listener-Lifecycle

| Zustand | Ereignislistener |
|---|---|
| Modul aus oder Capture-Opt-in aus | keiner, keine Erfassung |
| kein aktiver Ort (alle aus, pausiert, Aufzeichnung aus, Migration unbestätigt, Profilverknüpfung archiviert) | keiner |
| aktiver Ort ohne geeignete Quelle (`no_source`, `not_covered`, `no_event_entities`, `coverage_unknown`) | keiner |
| mindestens ein Ort `covered` | registriert, genau einmal |
| nur vorübergehender Quellenausfall (`source_unavailable`) | bleibt registriert, damit nach der Wiederverbindung nichts verloren geht; Ort gilt nicht als überwacht, Lücke offen |
| Unload oder HA-Stopp | abgemeldet |

- Als „aktiv überwacht“ (`Capture.monitored`) gelten nur Orte mit Status `covered` bei registriertem Listener.
- Änderungen an Orten, Profilverknüpfungen und Migrationsstatus wirken sofort: temporäre SQLite-Trigger der laufenden Verbindung, nichts wird in der Datenbankdatei angelegt.
- Änderungen an Blitzortung-Einträgen wirken über das HA-Signal für Config Entries; Verbindungsstatus und Werte zusätzlich über die 30-s-Prüfung. Die Anzeige kann also bis zu 30 s nachlaufen.
- Solange ein anderer Ort den Listener hält, werden auch Meldungen für einen aktiven, nicht abgedeckten Ort gespeichert. Das ändert seinen Status und seine Lücke nicht.

## Zweites Opt-in: Speicherung, Berechtigung, Oberfläche

- **Speicherort:** Optionen des GewitterRadar-Config-Entrys (`monitored_areas_capture_enabled`), verwaltet von Home Assistant.
- **Berechtigung:** Der Options-Dialog einer Integration ist HA-Administratoren vorbehalten.
- **Heute:** Es gibt noch keinen Schalter; die Erfassung ist bei allen Installationen aus. Ein manuelles Bearbeiten von `.storage` ist kein vorgesehener Weg.
- **Geplant:** zweiter Schalter im vorhandenen Options-Dialog unter „Monitored Areas“; Speichern lädt die Integration neu. Bestehende Orte werden erst nach bestätigter SQLite-Migration erfasst.
- **Geplante Statusanzeige bei ausgeschalteter Erfassung:** „Erfassung deaktiviert – es findet keine Überwachung statt“ (Code `capture_disabled`). Noch nicht implementiert.

## Tests

- `tests/test_ma_capture.py`: 23 Testfälle bestanden, darunter alle Orte deaktiviert, letzter Ort pausiert, reaktiviert, Abdeckungsverlust, Modul aus, Opt-in aus, mehrfacher Start und Unload.
- `pytest tests` (gesamt), `scripts/test-ma-006/007/010/012/020-finalization/022-profiles/gate-p01/gate-p02.py`, Isolationswächter und die lokal ausführbaren Schritte aus `validate.yml`: bestanden.
- Nicht ausgeführt: hassfest, Browser-Prüfungen.

## Koordinatenpräzision und Radius 0 m

- Die MQTT-Binärnachricht der Blitzortung-Integration (Stand `ef60e39`) liefert Breite/Länge als float32; die Integration rundet auf 5 Nachkommastellen.
- Rechnerisch (30–70° Breite, ±40° Länge): float32 bis ca. 0,43 m Abweichung; Rundung auf 5 Stellen bei 50° bis ca. 0,66 m.
- Die Entfernungsrechnung löst ca. 1 mm auf. Bei Radius 0 m trifft ein Ereignis praktisch nur bei bitgleichen Koordinaten.
- Die Messgenauigkeit des Blitzortnetzes selbst ist nicht geprüft.
- Die fachliche Bedeutung von 0 m bleibt offen; Treffer werden mit `zero_radius: semantics_open` markiert und bestätigen keinen metergenauen Einschlag.
- 0 m bleibt wählbar; keine Ortungstoleranz. Größere Radien sind davon nicht betroffen.

## Doppelerkennung: Grenzen

- Sicher wiederholt gilt nur dieselbe Entität am selben Ort; sie zählt nicht erneut.
- Gleiche Zeit und Position aus einer anderen Meldung: beide bleiben gespeichert und werden als mögliches Duplikat markiert (zählt also doppelt).
- Kein Schutz, wenn dieselbe reale Entladung als neue Entität erneut gemeldet wird.
- **Für spätere Zähler:** Die Zahl gespeicherter Meldungen ist nicht die Zahl der Blitze. Anzeigen müssen Meldungen und als mögliches Duplikat markierte Paare unterscheiden. Die ursprünglichen Meldungen bleiben erhalten; es wird nichts zusammengeführt.
- **Vor Push-Funktion zu klären:** wie Mehrfachalarme durch überlappende Quellen vermieden werden, ohne echte verschiedene Blitze zu unterdrücken. Ein Ansatz zur Prüfung: Benachrichtigung je Alarmfenster statt je Meldung. Nicht entschieden.

## Offene Risiken

- Abdeckung ist nur Konfigurationsgeometrie und liest interne Attribute einer fremden Integration.
- Herkunft eines Ereignisses ist nur geografisch plausibel, nicht bewiesen.
- Nach Neustart beginnt die Lücke beim letzten Lebenszeichen (Prüfabstand 30 s); auch ein nach dem letzten Lauf neu aktivierter, älterer Ort kann eine Lücke erhalten.
- Ereignisse im Arbeitsspeicher gehen bei Absturz verloren (nur als Lücke sichtbar).
- Nicht wiederverwendbare Datenbank nach Fehler braucht einen Neustart.
- Der Zustand „covered“ bei 0 m sagt nur, dass die Quelle den Ort erfasst.
