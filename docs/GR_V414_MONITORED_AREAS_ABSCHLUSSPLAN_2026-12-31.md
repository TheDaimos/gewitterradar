# GewitterRadar V4.14 – Monitored Areas: Statusabgleich und Abschlussplan

Stand: 31.12.2026. Geprüft: `TheDaimos/gewitterradar`, Zweig `feature/v4.14-monitored-areas`, Commit `56b942b0` (4.14.54 DEV).
Art der Prüfung: Lesen von Code und Unterlagen. Kein Code geändert, keine Funktionstests ausgeführt, nichts auf HA DEV geprüft, nichts vom Betreiber abgenommen.

Maßgeblich bleiben `MONITORED_AREAS_V412_KONZEPT_2026-11-23.md` („Konzept“) und `MONITORED_AREAS_V414_MA002_ARCHITEKTUR.md` („MA-002“). Wo dieser Plan davon abweichen will, steht es ausdrücklich als offene Entscheidung da.

MA-Nummern beziehen sich hier auf `MONITORED_AREAS_V412_IMPLEMENTIERUNGSPLAN.md`. Gleichlautende Nummern in späteren 4.14-Commits (z. B. „ma035“) sind Arbeitskürzel und schließen diese Planaufgaben nicht ab.

## 1. Befund

**Die End-to-End-Überwachung fehlt.** Datenbank und Schreibfunktionen für Meldungen, Sitzungen, Lücken und Benachrichtigungsziele sind vorhanden, haben aber keinen produktiven Aufrufer (nur Tests). Im Backend gibt es kein Abo auf Blitzereignisse und keinen Benachrichtigungsaufruf. Das deckt sich mit `GR_41436_MASTER_AUDIT_2026-11-29.md`.

| Bereich | Stand | Vorhanden | Fehlt |
|---|---|---|---|
| Datenmodell (SQLite Schema V9) | implementiert | Orte, Profilverknüpfungen, Einstellungen, Meldungen, Sitzungen, Dubletten, Lücken, Checkpoint | Nutzung durch die Laufzeit |
| Laufzeit (`runtime.py`) | teilweise | öffnet Datenbank und API, Stop-Listener | Erfassung, Zustandsführung, Neustartlogik |
| Ortseinstellungen | implementiert (UI) | Ein/Aus, Pause, Protokollieren, Modus, Radien | Wirkung: nichts wertet sie aus |
| Blitzortung-Zuordnung | implementiert, T2 offen | Quellenerkennung, Zuordnung, Zählerbindung, ein `device_tracker` je Blitzortung-Eintrag | Verbindung zu den MA-Orten, Abdeckungsprüfung |
| Migration (MA-020) | implementiert | Vorschau, Import, Finalisierung; Android-Import laut 4.14.30-Bericht erfolgreich | reale, abgenommene Finalisierung auf VM109 ist in den gesichteten Unterlagen nicht belegt |
| Ereigniserfassung, Sitzungen (MA-028–034) | vorbereitet (Schema) | `store_report`, `create_session`, `create_gap` usw. | der gesamte Ablauf |
| Push (MA-035–038) | vorbereitet (Schema) | Tabellen für Ziele und Profileinstellungen | Zielauswahl, Versand, Test-Push |

Solange MA-020 nicht real abgeschlossen ist, bleibt die Local-To-do-Liste maßgeblich. Nichts automatisch löschen.

## 2. Wie die Blitze ankommen

Geprüft am Quellcode der Integration `mrk-its/homeassistant-blitzortung` (Stand `ef60e39`, 30.12.2026). Welche Version auf VM109 läuft, ist nicht geprüft.

- Jeder Blitzortung-Eintrag hat einen eigenen Koordinator mit eigenem Radius und eigener MQTT-Verbindung.
- Je Einschlag entsteht eine `geo_location`-Entität mit Koordinaten, Veröffentlichungszeit und `external_id`. Koordinaten sind auf 5 Nachkommastellen gerundet.
- Die Begrenzung (Standard 100 Stück, 120 Minuten) entfernt alte Entitäten. Sie beschränkt vor allem den Bestand beim Start, nicht den Empfang laufender `state_changed`-Ereignisse. Mit Begrenzung 0 entstehen keine Entitäten.
- Die Entitäten tragen keine Kennung des Eintrags. `external_id` wird je Entität zufällig erzeugt und taugt nicht als Ereignis-ID.
- Daneben gibt es den internen Empfänger `register_lightning_receiver` am Koordinator (je Eintrag, unabhängig von der Begrenzung, ohne Abmeldefunktion).

**Vorgehen nach MA-002:** `state_changed`-Listener auf `geo_location.lightning_strike_*`. Keine eigene MQTT-Verbindung, keine Änderung an fremden ConfigEntries. Beim Start vorhandene Zustände gelten als Bestand und lösen keinen Alarm aus. Fehlende oder auf 0 begrenzte Entitäten werden als „Quelle nicht nutzbar“ angezeigt.

**Vorhandene Abos:** Die GR-Zuordnung (Quellenerkennung, Zählerbindung, `device_tracker` je Blitzortung-Eintrag) liefert, welche Einträge es gibt und wo sie liegen. Daraus wird die Abdeckung je Ort berechnet. Die Zuordnung der Einschläge zu Orten erfolgt allein über die Koordinaten.

Der interne Empfänger wäre eine Abweichung von MA-002. Er kommt nur in Betracht, wenn der T2-Test Verluste zeigt oder eine Zuordnung je Eintrag nötig wird, und wird dann vorher zur Entscheidung vorgelegt.

**Abdeckung:** Ein Ort ist nur überwacht, wenn ein Blitzortung-Eintrag ihn samt Ortsradius einschließt. Sonst wird er als „nicht überwacht“ angezeigt, nie als ruhig. Das Konzept sieht je unabhängig beobachtetem Ort eine eigene Kopplung „ggf.“ mit eigenem Eintrag vor. Ob mehrere Orte sich einen Eintrag mit großem Radius (bis 1000 km) teilen dürfen, ist vor A1 zu entscheiden (Abschnitt 4, Zusatzpunkt).

## 3. Abschlussplan

Reihenfolge laut Betreiberfreigabe vom 31.12.2026:

| Nr. | Schritt | Pakete |
|---|---|---|
| 1 | Blitzortungsereignisse zuverlässig empfangen | A1 |
| 2 | Ereignisse den überwachten Standorten zuordnen | A2 |
| 3 | Rohereignisse dauerhaft in SQLite speichern | A2 |
| 4 | Überwachung unabhängig vom geöffneten Dashboard | A1, A4 |
| 5 | Neustart, Quellenausfall und Wiederaufnahme | A3 |
| 6 | Ereignissitzungen erzeugen und fortsetzen | B1 |
| 7 | Benutzerbezogene Benachrichtigungen | B2–B4 |
| 8 | Historie, Analyse und Export | C (MA-039–045) |
| 9 | Reale HA-DEV-Abnahme | Abschnitt „Abnahme“ |

Vorhandene Tracker-, SQLite-, Profil- und Standortfunktionen werden wiederverwendet. Premium-Karte, Mondengine, Wetterdarstellungen und Standortverwaltung bleiben unverändert. Keine weiteren großen Grafik- oder Engine-Arbeiten vorziehen.

### Meilenstein A – Erfassen und Protokollieren (ohne Push)

| Paket | Inhalt | Verwendet | Fertig, wenn |
|---|---|---|---|
| A1 Eingang und Abdeckung (MA-028, MA-026) | Adapter wie in Abschnitt 2; läuft serverseitig ohne offenes Dashboard und ohne Vault-Sitzung; begrenzte Warteschlange; Standard aus | `blitzortung_inventory`, Zuordnung aus `__init__.py` | zwei entfernte Orte empfangen unabhängig; ohne aktivierten Ort kein Listener |
| A2 Zuordnen und Speichern (MA-029) | nur `monitor_enabled` und nicht pausiert; Entfernung gegen `record_radius_m`; Protokollschalter beachten; Wiederholschlüssel aus Veröffentlichungszeit und Koordinaten | `store_report` | Wiederholung erzeugt keine zweite Zeile |
| A3 Lücken und Neustart (MA-032) | Verbindungsausfall, fehlende Quelle, HA-Neustart, Warteschlangenüberlauf; Funkstille allein ist kein Ausfall | `create_gap`, `close_gap`, `update_checkpoint` | Neustart auf DEV erzeugt eine nachvollziehbare Lücke |
| A4 Statusanzeige | je Ort: überwacht / pausiert / nicht abgedeckt / Quellfehler, letzte Meldung | vorhandene Lesewege der API und Oberfläche | Zustand ohne vorher geöffnetes Dashboard korrekt |
| A5 Mögliche Doppelzählungen (MA-031) | nur innerhalb eines Ortes und nur bei belegbarer Entsprechung; Originale behalten, keine starren Schwellen | `record_possible_duplicate` | Testfälle mit und ohne Beleg |

### Meilenstein B – Sitzungen und Alarm

| Paket | Inhalt | Verwendet | Fertig, wenn |
|---|---|---|---|
| B1 Sitzungen (MA-033, MA-034) | erster Blitz öffnet; jeder neue qualifizierte Blitz startet die Frist neu; Abschluss nur nach vollständig beobachteter Ruhezeit; nach Neustart oder Ausfall neues Fenster | `create_session`, `store_report` mit Sitzung, `update_session` | Ablauf mit Testuhr inkl. Lücke und Neustart |
| B2 Ziele und Einstellungen (MA-035, MA-036) | Geräteauswahl mit Rechteprüfung; Nachrichtenmodi erste Meldung + optionaler Abschluss / jede / nur protokollieren; keine festen Tagesruhezeiten | `notification_targets`, `profile_preferences`, `replace_notification_targets` | fremde Profile und Geräte werden abgewiesen |
| B3 Versand (MA-037) | Test-Push, Ereignis-Push; bei Datenbankfehler trotzdem alarmieren, mit Hinweis „nicht gespeichert“ | HA-`notify`-Dienste | Zustellung auf echtem Gerät vom Betreiber bestätigt |
| B4 Abschluss und Ausfall (MA-038) | Abschlussmeldung je Empfänger, Lücke und Wiederverfügbarkeit, keine Entwarnung | B1, A3 | kein Text behauptet Gefahrfreiheit |

### Meilenstein C – Historie, Analyse, Export (MA-039–045)

Beginnt nach B. Umfang laut Implementierungsplan.

### Abnahme

Je Paket T0/T1. T2 auf VM109 nach Meilenstein A und nach B, T3 vor einem Release. Installation auf VM109 nur nach gesonderter Freigabe, PROD VM101 bleibt unberührt. Für echte Blitze ohne Gewitter vor Ort: vorübergehend einen Testort mit eigenem Blitzortung-Eintrag in einer aktiven Gewitterregion anlegen und danach archivieren.

In Berichten getrennt ausweisen: implementiert, lokal getestet, auf HA DEV geprüft, vom Betreiber abgenommen, nur vorbereitet.

**Migration:** Die Local-To-do-Liste wird nicht beschädigt und nicht automatisch gelöscht. Die reale Finalisierung (MA-020) folgt `MONITORED_AREAS_MA020_DEV_ABNAHME.md`.

## 4. Entscheidungen

### Frage 1 – Radius 0 km (vor A2)

**Entschieden (Konzept, MA-002, Freigabe 31.12.2026):** 0 km bedeutet 0 m Abstand zur gespeicherten Koordinate, nicht „aus“. Keine erfundene Toleranz. Deaktiviert wird nur über Schalter. Messunsicherheit der Quelle wird gesondert und sichtbar behandelt.

**Offen:** Wie wird „gleich“ bei auf 5 Nachkommastellen gerundeten Quellkoordinaten verglichen? Welche Messunsicherheit hat die Quelle, und wie wird sie angezeigt (nicht belegt)?

**Vorschlag:** Ortskoordinate und Einschlag auf 5 Nachkommastellen runden und auf Gleichheit prüfen. Das ist ein Raster von rund 1 m und wird in der Hilfe so benannt. Keine weitere Toleranz. In der Oberfläche darauf hinweisen, dass 0 km praktisch selten trifft. Der frühere Vorschlag, 0 nicht mehr anzubieten, ist verworfen.

### Frage 2 – Ruhezeit und Sitzungen (vor B1)

**Entschieden (Konzept, Freigabe):** Default 15 Minuten, 15–60 in 5er-Schritten, je Profil und Ort; jeder neue qualifizierte Blitz startet neu; Abschluss nur nach vollständig beobachteter Ruhezeit; Lücken erzeugen keinen Abschluss; gilt auch nach Neustart.

**Offen:** Sitzungen gelten je Ort, die Ruhezeit je Profil. MA-002 schlägt zwei Ebenen vor und verlangt die fachliche Bestätigung vor MA-033.

**Vorschlag (wie MA-002):** gemeinsame Historien-Sitzung je Ort mit festen 15 Minuten; persönliche Alarmfenster je Profil mit dessen Ruhezeit. Ergänzend: für die Historien-Sitzung zählt der Protokollradius, für das Alarmfenster der Alarmradius. Das ersetzt den früheren Vorschlag „längste Ruhezeit der Profile“.

### Frage 3 – Mehrfach empfangene Meldungen (vor A2 und B3)

**Entschieden (Konzept):** Originäre Meldungen behalten, mögliche Doppelzählungen nur innerhalb eines Ortes markieren, keine starren Schwellen, kein stilles Abziehen zweifelhafter Einträge.

**Offen:** Liefern zwei überlappende Blitzortung-Einträge denselben Einschlag, ist das dann eine Wiederholung derselben Quellmeldung oder eine zweite Meldung?

**Vorschlag:** Bei exakt gleicher Veröffentlichungszeit und gleichen Koordinaten als Wiederholung derselben Quelle „Blitzortung“ behandeln: eine Zeile, ein Zählerwert, ein Alarm. Markierungen bleiben Fällen mit verschiedenen Quellen vorbehalten. Die zufällige `external_id` wird dafür nicht verwendet.

### Frage 4 – Entwickeln vor Abschluss von MA-020? (vor A1)

**Entschieden:** Die To-do-Liste bleibt unangetastet; keine VM109-Installation ohne Freigabe.

**Offen:** Darf die Erfassung vor belegtem `db_active` gebaut und getestet werden, und ab wann läuft sie produktiv?

**Vorschlag:** A1–A3 jetzt mit isolierten Testorten entwickeln; Überwachung echter Orte erst nach belegtem `db_active`.

### Zusatzpunkt – Abos je Ort (vor A1)

**Vorschlag:** Mehrere Orte dürfen sich einen Blitzortung-Eintrag teilen, wenn dessen Radius sie vollständig abdeckt; ein eigener Eintrag nur, wenn die Abdeckung fehlt. Rohdaten und Sitzungen bleiben je Ort getrennt.

## 5. Zurückgestellt

WR-Ereignisadapter (MA-030), HA-Entitäten und Event-Bus (MA-046–049), Premium-UI-Endausbau (MA-053). Vor einem FINAL bleiben Backup/Restore und Fehler-UI (MA-050–052) Pflicht.

## 6. Dokumentationsmängel

- `CHANGELOG.md` springt in der Überschriftenfolge von 4.13 FINAL auf 4.14.46.
- Das Statusdokument endet bei V4.14.26.
- `AGENTS.md` nennt `deploy/dev`, V4.14 liegt auf `feature/v4.14-monitored-areas`.

Bei der Umsetzung je Änderung `docs/CLAUDE_AENDERUNGEN_FUER_CHATGPT.md`, CHANGELOG und Einzelbericht fortschreiben. Das Repository ist öffentlich: keine Ortsnamen oder Koordinaten in Tests, Berichten und Logs.
