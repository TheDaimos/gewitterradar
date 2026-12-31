# Monitored Areas: Wiederholschutz für Blitzmeldungen (V4.14.60 DEV)

## Befund

- Byte-identische Meldungen kamen mehrfach am MQTT-Eingang an, im Abstand von etwa 100 ms.
- Ähnliche Meldungen im Abstand von etwa 53 s wurden früher beobachtet; ihre Identität ist nicht nachgewiesen.
- Die Integration sieht nur Entity-Daten, weder den Payload noch eine Quell-Ereignis-ID.

## Drei Stufen

| Stufe | Kann GewitterRadar das feststellen? | Kennzeichnung |
|---|---|---|
| Identische MQTT-Nachricht | Nein | keine |
| Identische normalisierte Daten innerhalb 120 s | Ja (µs-Zeit, Position auf 5 Stellen) | `same_normalized_event`, nicht gezählt |
| Nur vermutetes Duplikat (nach 120 s) | Ja | `identical_publication_time_and_position`, gezählt |

`evidence_json.payload_compared` ist immer `false`. Neue Markierungen haben `rule_version` 2.

## Schutzfenster 120 s

Gewählter Schutzwert, **keine** aus den Daten abgeleitete Grenze. Er deckt die belegten 100 ms und die
beobachteten 53 s mit Reserve ab. Die Daten erlauben keine sichere Obergrenze. Das Fenster beginnt bei der
gezählten Meldung (Empfangszeit) und wird durch Wiederholungen nicht verlängert. Eine Wiederholung nach mehr
als 120 s wird deshalb erneut gezählt. Konstante: `REPEAT_WINDOW_US`.

## Wirkung

- Rohmeldung bleibt gespeichert (bei Standorten mit Aufzeichnung), mit `provenance_json.repeat_status`.
- Kein Sitzungszähler, keine Sitzungs- oder Alarmfensteränderung, keine Push-Planung.
- Die Push-Sperre je Gerät nutzt dasselbe Fenster.
- Ohne Blitzzeit wird nie zusammengefasst.

## Neustart und Nur-Alarm-Standorte

Je gezählter Meldung und Standort steht ein SHA-256-Wert mit Zeit in `request_receipts`
(Akteur `gewitterradar:repeat-guard`), in derselben Transaktion wie Zählung und Alarmfenster. Er enthält keine
lesbaren Blitzdaten; abgelaufene Einträge werden beim nächsten Ereignis gelöscht. Keine neue Schemaversion.

## Grenzen

- Zwei echte Blitze mit identischen normalisierten Werten innerhalb 120 s werden einmal gezählt.
- Der Wiederholzustand entsteht erst ab V4.14.60: Wiederholungen früherer Meldungen erkennt er nicht.
- Bereits gespeicherte Sitzungszähler werden nicht korrigiert.
- Das Journal liefert `repeat_status`, der Dialog zeigt ihn noch nicht an.

## Tests (lokal)

`tests/test_ma*.py`: 187 bestanden, 1 übersprungen. Nicht auf HA DEV geprüft.
