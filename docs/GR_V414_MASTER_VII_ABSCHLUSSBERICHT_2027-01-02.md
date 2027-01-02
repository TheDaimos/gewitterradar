# Monitored Areas – Abschlussbericht Master-Auftrag VII (02.01.2027)

Begriffe: **implementiert** · **lokal** = automatisierte Tests in einer Testumgebung · **CI** = Branch-Läufe
auf GitHub · **VM109** = am echten DEV-System · **Abnahme** = vom Betreiber bestätigt.
**Nichts aus diesem Auftrag ist auf VM109 installiert, dort geprüft oder abgenommen. Kein FINAL.**
Messungen: ARM-Testumgebung, synthetische Daten.

## 1.–3. Versionen, Commits, Arbeitspakete

Start: V4.14.83 DEV (HA 0.25.269), `47ac1c81`. Ende: **V4.14.87 DEV (HA 0.25.273)**, installierbarer Stand `86e2b148`.

| Version | Commit | Inhalt |
|---|---|---|
| 4.14.84 | `ed7b69d7` | Diagnosekern, Profile, Katalog, DB-Analyse, Wartung, Vorgänge |
| 4.14.85 | `69b0bc29` | fortlaufende Statuszählung, einfache Prüfung beim Start |
| 4.14.86 | `fbe98f8c` | Diagnose im vorhandenen Download, Altfehler, Dauertest-Differenz |
| nur Tests/Doku | `f2235fde` | Wartungs-Randfälle, Abbruch, Verbindungsabbruch |
| 4.14.87 | `5d688701` | Korrektur: Nachprüfung einzelner Kategorien liest neu |

## 4. Bestandsinventur Diagnose und Export

| Einstieg | Quelle | Format | Recht / Inhalt | Lücke, Überschneidung | Stand nach VII |
|---|---|---|---|---|---|
| Wartungsfenster „Diagnosebericht“ | Backend `diagnostics_report` | JSON v1 | Admin, ohne Namen/Koordinaten | nur MA-Speicher und Erfassung | zusätzlich `diagnosis` |
| HA „Diagnosedaten herunterladen“ | `diagnostics.py` | JSON | HA-Admin | wie oben | zusätzlich `diagnosis` |
| Modulübersicht | Browser, `module-view.js` | Kopie, JSON | Modul Soll/Ist | nur Frontend | unverändert |
| Datenquellen | Browser, `data-sources.js` | JSON | Quellen der Karte | nur Browserzustand | unverändert |
| Kartendiagnose | Browser, `map-diagnostics.js` | JSON `gewitterradar.map-diagnostic.v1` | Kartenzustand, kann Ausschnitt/Koordinaten enthalten | nicht datenschutzgefiltert wie MA | unverändert |
| Wetter-Engine, OPERA | Browser, `consumer-client.js` | JSON v1 | WeatherRouter-Anbindung | nur Frontend | unverändert |
| Raster-Labor, Cockpit-Kalibrierung | Browser | JSON/CSV | Entwicklungs-/Kalibrierdaten | keine Betriebsdiagnose | unverändert |

Settings-Vault-Export ist eine Einstellungssicherung, keine Diagnose.

## 5.–8. Architektur, Profile, Modul- und Statusverträge

Ein Backend-Kern (`diagnosis.py`): registrierte Kategorien liefern Zustand, Daten, Befunde; jede ist gegen
Ausnahme und Zeitüberschreitung isoliert; Teilberichte sind gekennzeichnet. Profile `compact`, `full`
(Standard), `support`; Kategorienauswahl unabhängig davon. Zustände `ready, limited, faulty, disabled,
unavailable, unknown, checking`. Vertrag: `gewitterradar.diagnostics.v1`, Details in der Codex-Übergabe.

**Nicht erfüllt:** Die fünf Browser-Diagnosen speisen den gemeinsamen Bericht noch nicht. Es gibt keinen
ZIP-Export, kein „seit wann“ je Befund (meist leer) und keine begrenzte Fehlerhistorie im Support-Profil
(es enthält Vertragsstände, Kategorienliste, Reproduktionshinweise).

## 9. Datenschutz

Test über die echte Websocket-Verbindung: In Compact, Full und Support erscheinen weder Ortsname noch
Koordinaten, Profil-, Orts- oder Benutzerkennung. Orte sind Nummern. Ausnahmetexte werden nicht
übernommen, nur der Fehlertyp. Alle neuen Befehle außer Katalog und eigenen Vorgängen sind Admin-Befehle.
Nicht geprüft: die unveränderten Browser-Exporte (siehe Punkt 4).

## 10. Geführte Störungssuche

Katalog (de/en) mit Bedeutung, Ursachen, Auswirkung, Schritten (lesen, ändern, Wartung, extern),
Erfolgskontrolle und Nachprüfkategorie. Nichts wird automatisch repariert. Noch ohne eigene Befunde:
persönliche Benachrichtigung aus, fehlendes Mobilgerät, unvollständiger Import, gesperrte Wiederherstellung.

## 11.–13. Datenbankanalyse und Wartung

Analyse: Dateien, Seiten, freie Seiten, Zeilen nach Art, Verteilung (nur wenn SQLite `dbstat` anbietet),
Prognose erst ab 7 Tagen Daten und als Schätzung. Nicht enthalten: Indexnutzung.
Wartung: vollständige Prüfung, Prüfung aller Sicherungen, passiver WAL-Checkpoint, jeweils mit Vorschau.
Beschädigte oder unbekannte Dateien werden gemeldet, nie entfernt.
**Bewusst nicht umgesetzt:** VACUUM, Löschen alter Daten, Entfernen verwaister Dateien, automatische
Reparatur, Statistikoptimierung (`PRAGMA optimize`). Löschen historischer Daten bräuchte Auswahl,
Vorschau, geprüfte Sicherung und eigene Freigabe; dafür ist nur der Rahmen (Vorschau/Bestätigung) vorhanden.

## 14./15. Fortschritt und Abbruch

Vorgänge mit Kennung, Art, Phase, erledigt/gesamt, Prozent nur bei echter Zählung (Sicherungskopie,
Sicherungsprüfungen), Endstatus. Nur im Speicher, 15 Minuten; unbekannte Kennung heißt „neu prüfen“.
Abbrechbar ist nur das Diagnosepaket zwischen zwei Kategorien.
**Offen:** Die vorhandene Oberfläche schickt noch keine `operation_id` und zeigt keinen neuen Fortschritt
(Codex). Import, Export und Auswertung melden nur Beginn und Ende, keine Anzahl.

## 16. Consumer-Performance (ms; 24 h, Median/P95)

| Meldungen / Orte | vorher: neue Blitze | nachher: neue Blitze | erste Abfrage vorher → nachher |
|---|---|---|---|
| 100 000 / 100 | 127 / 130 | 8 / 8 | 132 → 275 |
| 226 000 / 100 | 433 / 440 | 10 / 10 | 434 → 771 |
| 447 000 / 100 | 1130 / 1150 | 10 / 10 | 1100 → 1670 |
| 370 000 / 10 | 831 / 857 | 2 / 2 | 816 → 1324 |
| 3 000 000 / 100 (2 % im Zeitraum) | 90 / 91 | 8 / 9 | 89 → 181 |

Reiner Lesezugriff ohne gleichzeitige Erfassung; Werte unter Last im Dauertest (Punkt 21). Die erste
Abfrage nach einem Start ist einmalig teurer. Zwischenspeicher mit Obergrenze (1 Mio. Einträge), darüber
rechnet wieder die direkte Abfrage. Schema unverändert V12. Gleichheit mit der Referenzrechnung in
Zufallstests (neue, doppelte, importierte Meldungen, Fensterwechsel, Verlaufslöschung).

## 17. Startzeit (3 Mio. Meldungen, 1,5 GB)

Vorher 19,4 s, nachher 10,3 s: Dieselbe Schnellprüfung lief zweimal. Rest: Prüfung rund 9,6 s,
Fremdschlüssel 0,5 s. Keine Hintergrundprüfung: Beschädigung soll vor dem ersten Schreiben bekannt sein.

## 18. Differenz 86 794 / 86 770

Gezielter Test: Eine Meldung zwischen Start der Erfassung und Anmeldung des Empfangs wird nicht
empfangen; die Zeit liegt in einer gespeicherten Datenlücke. 12 Neustartphasen × 2 Sendungen im ersten
Takt ergeben rechnerisch 24. Der neue Dauertest zählt solche Sendungen mit (Punkt 21).

## 19. Altfehler in Node: 24 → 19

| Anzahl | Gruppe | Einordnung |
|---|---|---|
| 5 | Versionsschema 4.11–4.13, altes Schließen-Symbol | veraltete Erwartung, angepasst |
| 12 | Byte-Vergleich mit früheren Referenzdateien | Referenz veraltet (spätere gewollte Änderungen); unverändert gelassen |
| 6 | OPERA-Diagnose, früherer Vertrag | Tests beschreiben eine abgelöste Schnittstelle; Sperre „nicht freigegeben“ weiter vorhanden |
| 1 | feste Version 4.11.107 | Momentaufnahme eines alten Builds |

Einen Produktfehler habe ich darin nicht gefunden; die 12 Byte-Vergleiche habe ich nicht Zeile für Zeile
bewertet. Nebenbefund: `src/p7-010/` ist ein veralteter Quellordner, ausgeliefert wird `frontend/`.

## 20. HA-Lifecycle

Bestehende Tests (Neuladen, fehlgeschlagene Starts, Quellenausfall) laufen. Neu: Laden/Entladen mit
Diagnosekern, Verbindungsabbruch während eines Vorgangs. Nicht geprüft: echter HA-Neustart.

## 21. Dauertest

**120 Minuten** auf `fbe98f8c` (4.14.86; 4.14.87 ändert nur die Diagnose-Nachprüfung): 100 Orte, 5 Statusabfrager
alle 5 s, Journal, Auswertung, Export, Diagnose, Phasen mit Spitze, Quellenausfall, Neustart, Sicherung.

| Messwert | Ergebnis |
|---|---|
| Gesendet / empfangen / beim Neustart ungehört | 86 814 / 86 790 / **24** (geht auf) |
| Gespeicherte Meldungen | 446 631, Kennungen eindeutig |
| Überlauf, abgewiesen, ungültig | 0 |
| Integrität, Fremdschlüssel, doppelt offene Sitzungen | ok, keine, keine |
| Fortlaufende Zählung gegen Referenz am Ende | 100 Orte, 0 Abweichungen |
| Arbeitsspeicher | 219 → 371 MB |
| Datenbank / WAL | 623 / höchstens 31 MB |
| Warteschlange · Threads · Listener · offene Dateien | höchstens 7 (Stichproben) · 6 · 17 · 25 |
| Größte Verzögerung der Ereignisschleife | 74 ms |
| „Wartung läuft“ während Sicherungen | 22 Abfragen (erwartet) |

Statusabfrage unter Last (Minutenstichprobe beim jeweiligen Bestand, Vergleich Auftrag VI):

| Gespeicherte Meldungen | VI Median / P95 | VII Median / P95 |
|---|---|---|
| 38 000 | 56 / 73 ms | 53 / 72 ms |
| 115 000 | 265 / 515 ms | 12 / 34 ms |
| 226 000 | 548 / 853 ms | 13 / 55 ms |
| 402 000 | 992 / 1 206 ms | 22 / 205 ms |
| 447 000 | 1 206 / 2 192 ms | 25 / 66 ms |

Über alle 120 Minutenstichproben: P95 im Median 32 ms, höchster P95 374 ms, Höchstwert 475 ms.
**Das Ziel P95 unter 500 ms ist in diesem Lauf erfüllt**, auf echter Hardware noch nicht gemessen. CPU nicht gemessen.

## 22. Sicherheit

Rechte-Durchlauf mit Vollständigkeitsprüfung um alle neuen Befehle erweitert. Abgelehnte Aufrufe erzeugen
keinen Vorgang. Keine neuen Netzwerkziele, keine neuen Abhängigkeiten, kein zweiter Speicher.

## 23. Geänderte Dateien

Neu: `monitored_areas/{diagnosis,diagnosis_catalog,diagnosis_sources,operations,db_analysis,counters}.py`.
Geändert: `api.py`, `consumer.py`, `runtime.py`, `diagnostics.py`, `storage/{database,schema,backup}.py`,
`frontend/modules/monitored-areas/maintenance.js`, Tests, Versions- und Spiegeldateien.
Einstellungsmenü, Standortverwaltung, Premium-CSS, Karte, Wetterebenen: nur Versionskennungen in Importen.

## 24./25. Tests, CI, Versionsstand

Lokal: Python 421 Tests und 89 Teiltests bestanden, Node 281 bestanden / 19 Altfehler, Auslieferungs-
und Versionsprüfung bestanden (V4.14.87, E414-87A1, 41487r1). CI: Läufe zu `fbe98f8c` (16, ein abgelöster abgebrochen), `f2235fde` und `5d688701` (21) erfolgreich; `86e2b148` ist der
automatische Spiegel-Commit dazu.

## 26. Bekannte Grenzen

Siehe Punkte 5–8, 10, 11–15, 16. Außerdem: kein Nachweis bei echtem Gewitter; CPU nicht gemessen;
Übersetzungen maschinell; Diagnose-Download auf einem Telefon nicht geprüft; HACS bietet weiterhin eine
ältere Version an (die Diagnose meldet das jetzt als `store_offers_older_version`).

## 27. MA-001–056

VII ändert keinen Abnahmestatus. Betroffen sind 031–034 und 055 (zusätzliche Tests) sowie 053
(technische Verträge liegen vor, Gestaltung offen).

| MA | Thema | Impl. | lokal | CI | VM109 (bis .76) | Abnahme |
|---|---|---|---|---|---|---|
| 001–002 | Analyse, Architektur | dok. | – | – | – | – |
| 003–005 | Grundgerüst | ja | ja | ja | teilw. | offen |
| 006–011 | Datenbank, Schema | ja | ja | ja | teilw. | offen |
| 012–017 | Standorte, Rechte, API | ja | ja | ja | teilw. | teilw. |
| 018–020 | Übernahme Local To-do | ja | ja | ja | teilw. | teilw. |
| 021–025 | Details, Freigaben, Tracker | ja | ja | ja | offen | offen |
| 026 | parallele Realtests | testbar (Plan unten) | – | – | offen | offen |
| 027–029 | Status, Radien, Erfassung | ja | ja | ja | teilw. | offen |
| 030 | WeatherRouter-Adapter | extern blockiert | – | – | – | – |
| 031–034 | Doppelzählung, Lücken, Sitzungen | ja | ja | ja | teilw. | offen |
| 035–038 | Push | ja | ja (Attrappen) | ja | teilw. | teilw. |
| 039 | Journal | ja | ja | ja | teilw. | ja |
| 040 | Auswertungen | ja | ja | ja | offen | offen |
| 041–043 | Spaltenprofile, CSV, PDF | ja | ja | ja | teilw. | teilw. |
| 044–045 | ZIP-Export, -Import | ja (legt nur neu an) | ja | ja | offen | offen |
| 046–049 | Entitäten, Events, Recorder | ja | ja | ja | offen | offen |
| 050–052 | Sicherung, Wiederherstellung | ja | ja | ja | offen | offen |
| 053 | Premium-Endausbau | für Codex | – | – | – | – |
| 054 | Übersetzungen, Hilfe | ja | ja | ja | teilw. | teilw. |
| 055 | Testmatrix, Langzeittest | Dauertest lokal | ja | ja | offen | offen |
| 056 | Kandidat und Freeze | DEV-Kandidat | – | – | – | offen |

### MA-026: ausführbarer Realtest (nur nach Freigabe)

1. Zwei überwachte, von Blitzortung abgedeckte Orte mit überlappenden Radien.
2. Zwei Telefone mit verschiedenen Profilen, je ein Ort mit Push.
3. Bei echtem Gewitter: je Ort jeder Blitz einmal im Journal; je Profil nur die eigene Meldung.
4. Währenddessen auf dem einen Telefon Auswertung öffnen, auf dem anderen exportieren.
5. Bestanden: keine doppelten oder fehlenden Einträge, Diagnose ohne `findings` der Schwere `error`.

## 28. Offene Entscheidungen des Betreibers

1. Installation von 4.14.87 auf VM109.
2. Browser-Diagnosen in den gemeinsamen Bericht aufnehmen (Frontend-Arbeit, sinnvoll mit Codex).
3. Byte-Schutztests auf neue Referenzstände setzen oder entfernen.
4. Regeln für das Löschen alter Daten (oder weiterhin nie).
5. HACS-Update überspringen oder später passende Release veröffentlichen.

## 29. Installation und Rückfall (nur nach Freigabe)

DRA: Branch `feature/v4.14-monitored-areas`, Commit `86e2b148`, vorher Sicherung prüfen und
VM-Snapshot, danach HA neu starten und App einmal vollständig neu laden. Prüfen: Version 4.14.87 /
0.25.273, Diagnose `integrity` ok, Orte und Journal vollständig, Erfassung läuft.
Das HACS-Angebot „v4.13“ nicht ausführen; Repository in HACS nicht entfernen.
Rückfall: Code auf 4.14.83 (`47ac1c81`) oder 4.14.76, Schema unverändert V12, keine Datenbankaktion.
Bei beschädigter Datenbank geprüfte Sicherung zurückspielen, im Zweifel VM-Snapshot.

## 30. Codex-Übergabe und FINAL-Readiness

Übergabe: `docs/GR_V414_MASTER_VII_CODEX_TECHNICAL_HANDOFF.md`.
**Nicht FINAL-bereit:** Es fehlen Realprüfung und Abnahme ab 4.14.77, der parallele Realtest (MA-026), ein
mehrtägiger Lauf am echten System, die Gestaltung durch Codex (MA-053) und die oben offenen Punkte.
