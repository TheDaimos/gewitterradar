# Monitored Areas – Abschlussbericht Master-Auftrag VI (02.01.2027)

Begriffe: **implementiert** · **lokal** = automatisierte Tests in einer Test-Umgebung · **CI** = Branch-Läufe
auf GitHub · **VM109** = am echten DEV-System · **Abnahme** = vom Betreiber bestätigt.
**V4.14.81–83 sind nicht auf VM109 installiert, dort nicht geprüft und nicht abgenommen. Kein FINAL.**
Alle Messungen: ARM-Testumgebung, synthetische Daten.

## 1./2. Versionen und Commits

Start: V4.14.80 DEV, `4e969e0845541e9d82ecc33036e45b026b000265`.
Ende: **V4.14.83 DEV** (HA 0.25.269), installierbarer Stand `47ac1c811551120534e800e65673ce1adaad87ff`
(Branch `feature/v4.14-monitored-areas`; spätere Commits enthalten nur Tests und Dokumente).

## 3. Arbeitspakete

| Version / Commit | Inhalt |
|---|---|
| 4.14.81 | Consumer-Status: Ursache behoben, Statusvertrag erweitert |
| 4.14.82 | Export-Paging, Importpakete nach Größe, Grenze für Anfragen, Skalierungstests |
| 4.14.83 | Einheitliches Fehlerformat, Statuslaufzeit, Zeilenzählung nicht mehr auf dem Schreib-Thread |
| nur Tests | 100 überlappende Standorte, entzogene Freigabe, Dauertest mit mehreren Abfragern |

## 4./5. Behobene Fehler und Ursachen

| Fehler | Ursache |
|---|---|
| Consumer-Status bis 2,8 s, bremst die Erfassung | lief auf dem Schreib-Thread; Zählung wuchs linear mit allen Meldungen des Zeitraums |
| Export großer Orte unnötig langsam | jede Seite durchlief den Index wieder von vorn |
| Import konnte an der 4-MB-Grenze scheitern (viele Lücken, lange Quellangaben) | Pakete nur nach Anzahl geteilt |
| Leseanfragen ohne Größengrenze | nur Änderungen waren begrenzt |
| Wartungsansicht/Diagnose bremst die Erfassung | alle Zeilen wurden auf dem Schreib-Thread gezählt |

## 6./7. Neue Funktionen und API-Änderungen (nur additiv)

- Status: `session_state`, `capture_state`, `state_since`, `last_gap`. Vertrag mit Typen, Fehlercodes,
  Verhalten je Zustand und empfohlener Abfragefrequenz: `docs/MA_CONSUMER_SCHNITTSTELLE_V1.md`.
- Diagnosebericht: `findings` und `status_latency`.
- Anfragen außer Import/Übernahme: höchstens 256 KB und 32 Ebenen, sonst `invalid_request`.
- Keine Änderung am Einstellungsmenü, kein Redesign. Neu sichtbar ist nur eine Importmeldung.

## 8./9. Schema und Migration

Schema unverändert **V12** (seit 4.14.66). Keine Migration nötig.

## 10. Consumer-Performance vorher → nachher (ms)

Spalten: kalt · unverändert (Median) · mit neuen Blitzen (P95). 24-Stunden-Fenster.

| Meldungen / Orte | vorher | nachher |
|---|---|---|
| 10 000 / 100 | 14 · 14 · 20 | 16 · 4 · 17 |
| 100 000 / 100 | 223 · 223 · 264 | 152 · 12 · 143 |
| 370 000 / 100 (alle in 24 h) | 903 · 897 · 1065 | 760 · 39 · 779 |
| 1 000 000 / 100 (2 % in 24 h) | 42 · 41 · 52 | 32 · 5 · 34 |
| 3 000 000 / 100 (2 % in 24 h) | 166 · 164 · 194 | 111 · 10 · 106 |

**Ziel nicht erreicht:** unter 250 ms bei sehr vielen Meldungen *innerhalb* des Zeitraums mit neuen
Blitzen (370 000: rund 780 ms). Gleichzeitige gleiche Abfragen teilen sich eine Berechnung; die
Erfassung wird nicht mehr blockiert. Preis: höchster Arbeitsspeicher im Messlauf 212 statt 145 MB.

## 11. Datenbankleistung

Verlauf je Ort (ms, 100 000 / 30 000 Meldungen je Ort): Tagesliste 118 / 16 · Monat 126 / 24 ·
Jahr 1336 / 237 · alles 1782 / 524 · Hotspots 1039 / 323 · Export aller Seiten (100 000) 516.

3 Mio. Meldungen (1,56 GB): **Start inklusive Schnellprüfung 19,5 s**, vollständige Integritätsprüfung
44,7 s, Fremdschlüssel 0,5 s, Kopie 1,2 s.

Speicher: rund 0,5–1,4 KB je gespeicherter Meldung (synthetisch), also etwa 1–1,4 GB je Million als
vorsichtige Schätzung. Jede Sicherung ist eine volle Kopie. Keine Aufbewahrungsgrenze, nichts wird
automatisch gelöscht.

Nicht eingebaut: ein abdeckender Index (Zählen 142 statt 383 ms, Datenbank +26 %). Er braucht Schema V13.

## 12./13. Transportgrenzen, Import und Export

Über eine echte Websocket-Verbindung: Importpakete von 16 KB bis 3,6 MB angenommen; mehr als 1000
Meldungen je Paket abgewiesen; über 4 MB schließt Home Assistant selbst die Verbindung (nichts wird
geschrieben, Neuverbindung funktioniert). Die Oberfläche teilt bei etwa 1 MB und meldet
`import_too_large` vor jeder Änderung. Wiederholung, Abbruch und Fortsetzen: bestehende Tests.

## 14. Sicherung und Wiederherstellung

- **Ältere Version und neue Sicherungsangaben:** V4.14.76-Code prüft und listet Sicherungen mit dem Feld
  `origin` fehlerfrei (ausgeführt). Das heißt **nicht**, dass Code vor Schema V12 die Datenbank öffnen kann.
- **Code vor V12** (≤ 4.14.65) verweigert eine V12-Datenbank mit `unsupported schema version 12` und lässt
  sie unverändert (ausgeführt).
- Gleichzeitigkeit, volle Platte, Dateifehler beim Wiederherstellen: bestehende Tests.

## 15. Lifecycle

Fünfmaliges Neuladen, fehlgeschlagene Starts, flatternde Quelle, Neustart der Erfassung: bestehende
Tests ohne übrige Listener oder Aufgaben. Nicht geprüft: HA-Neustart am echten System mit .83,
Update aus einem Browser mit altem Zwischenspeicher.

## 16./17. Rechte und Sicherheit

Jede API-Operation läuft weiter durch den Rechte-Durchlauf mit Vollständigkeitsprüfung. Die
Status-Zwischenspeicherung ist je Benutzer und Profil getrennt und wird bei jeder anderen Operation
verworfen; eine entzogene Freigabe verschwindet sofort. Diagnose nennt nur Codes und Platznummern.
Keine neuen Sicherheitsbefunde außer den Größengrenzen oben.

## 18./19. Dauertest, Arbeitsspeicher, CPU

**120 Minuten** auf Stand `9332e802` (Code wie .83): 100 Standorte, 5 Statusabfrager alle 5 s, Journal,
Auswertung, Export, Diagnose; Phasen Normal, Ruhe, Spitze (200 Blitze/s), Quellenausfall, Neustart der
Erfassung, Sicherung.

| Messwert | Ergebnis |
|---|---|
| Simulierte / empfangene Blitze | 86 794 / 86 770 (24 Differenz, vermutlich Neustartphasen) |
| Gespeicherte Meldungen (je Standort) | 446 583, alle Kennungen eindeutig |
| Überlauf, abgewiesen, ungültig | 0 |
| Integrität, Fremdschlüssel, doppelt offene Sitzungen | ok, keine, keine |
| Arbeitsspeicher | 216 → 365 MB, ab etwa Minute 60 praktisch gleichbleibend |
| Datenbank / WAL | 624 MB / höchstens 64 MB (Begrenzung) |
| Warteschlange · Threads · Listener · offene Dateien | höchstens 79, am Ende 0 · 7 · 17 · 25 |
| Größte Verzögerung der Ereignisschleife | 79 ms |
| Abfragen während Sicherungen mit „Wartung läuft“ abgewiesen | 26 (erwartet) |

Statusabfrage (alle Meldungen liegen im 24-Stunden-Fenster):

| Gespeicherte Meldungen | Median | P95 |
|---|---|---|
| 38 000 | 56 ms | 73 ms |
| 115 000 | 265 ms | 515 ms |
| 226 000 | 548 ms | 853 ms |
| 402 000 | 992 ms | 1,2 s |
| 447 000 | 1,2 s | 2,2 s |

**Das Ziel „P95 unter 500 ms unter Last“ ist ab etwa 115 000 Meldungen im Zeitraum nicht erfüllt.**
Auftrag V maß 2,8 s Höchstwert bei 373 000; jetzt sind es höchstens 1,5 s bei 400 000 und die Erfassung wird
nicht mehr gebremst. Die CPU-Auslastung wurde nicht verwertbar gemessen.

## 20. Verbleibende Risiken und nicht Erreichtes

- Statusziele (250 ms / P95 500 ms) bei sehr vielen Meldungen im Zeitraum verfehlt (Punkte 10 und 18).
- Startprüfung verzögert den Integrationsstart bei großem Bestand (Punkt 11).
- Kein Nachweis bei echtem starkem Gewitter mit mehreren abgedeckten Orten.
- Push: „angenommen“ heißt nicht „auf dem Gerät angekommen“.
- Übersetzungen maschinell, nicht muttersprachlich geprüft.
- 24 Node-Tests schlugen schon vor diesem Auftrag fehl und tun es unverändert.
- HACS bietet eine ältere Version als Update an (Punkt 24).
- Nicht gemessen: CPU je Einzeloperation; Diagnose-Download auf einem Telefon.

## 21. MA-001–056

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

## 22./23. CI und Stand

Läufe zu `9332e802` (Integration, gemeinsame Oberfläche, Hi-Res-Dateien) erfolgreich; `47ac1c81` ist der
automatische Spiegel-Commit. Lokal: Python 403 Tests und 81 Teiltests bestanden, Node 276 bestanden /
24 Altfehler, Auslieferungs- und Isolationsprüfung bestanden.

## 24. Installation über DRA und der HACS-Hinweis

DRA: Branch `feature/v4.14-monitored-areas`, Commit `47ac1c81…`, installieren, HA neu starten.

**HACS-Angebot „v4.13“ nicht ausführen.** Ursache: DRA ersetzt die Dateien an HACS vorbei, HACS führt
einen alten installierten Stand; die neueste reguläre Release ist v4.13 (Vorabversionen zählen nicht).
Ein „Update“ würde Monitored Areas mit älterem Code überschreiben. Gefahrlos ist „Überspringen“ dieses
Updates. Das Repository in HACS **nicht entfernen**, das kann die Integrationsdateien löschen.

## 25. Abnahmeplan VM109 (nichts davon wurde ausgeführt)

Voraussetzung: Alte Daten im Browser nicht als aktuell werten – App einmal vollständig neu laden.

| # | Schritt | Erwartet |
|---|---|---|
| 1 | Sicherungen prüfen | aktuelle, geprüfte Sicherung vorhanden |
| 2 | VM-Snapshot | angelegt |
| 3 | In DRA Version 4.14.83 wählen | – |
| 4 | Commit prüfen | `47ac1c81…` |
| 5 | Installieren | ohne Fehler |
| 6 | HA neu starten | keine GR-Fehler im Protokoll |
| 7 | Backend-Version | 4.14.83 / 0.25.269 |
| 8 | Oberflächen-Version | 4.14.83 |
| 9 | Diagnose | `integrity` ok, keine `findings` der Schwere `error` |
| 10 | Erfassung | läuft, Orte vollständig |
| 11 | Journal | alte und neue Einträge |
| 12 | Consumer-Status | antwortet, neue Felder vorhanden |
| 13 | Telefonoberfläche | nichts verdeckt, Menü unverändert |

Funktional: Ortsfilter, zwei abgedeckte Orte, Blitzortung-Eingang, Wiederholungen, Sitzungen,
Push-Einstellungen (Test-Push nur nach eigener Zustimmung), Event-Bus, Diagnose, Export,
Sicherungsliste, Download am Telefon, Quellenzustand, Update-Erkennung in DRA.

Vorher/nachher festhalten: Anzahl Orte, Meldungen, Sitzungen, Sicherungen, Datenbankgröße.

## 26. Rückfallmatrix

| Lage | Vorgehen |
|---|---|
| Fehler in Code/Oberfläche, Daten in Ordnung | Code auf .80 oder .76 zurück (gleiches Schema V12, keine Datenbankaktion) |
| Älter als 4.14.66 | nur zusammen mit einer V11-Sicherung; neuere Meldungen gehen dabei verloren |
| Datenbank beschädigt | geprüfte Sicherung über die Oberfläche zurückspielen; ersetzter Stand bleibt erhalten |
| HA startet nicht / unklar | VM-Snapshot zurück |
| Migration von V11 abgebrochen | Datenbank bleibt V11, erneuter Start wiederholt (Test vorhanden) |

Rückfall nötig bei: Integrität nicht ok, fehlende Orte, sinkende Meldungszahl, Erfassung startet nicht.
Kein automatischer Rückfall auf ein älteres Schema.

## 27. Offene Entscheidungen des Betreibers

1. Installation von .83 auf VM109 (ja/nein).
2. Abdeckender Index mit Schema V13, falls sehr große Zeiträume schneller werden sollen.
3. Schnellprüfung beim Start im Hintergrund statt davor (schnellerer Start, spätere Erkennung).
4. HACS-Update überspringen oder später eine passende Release veröffentlichen.
5. Nächster Entwicklungsschritt für den Status: Zählung fortschreiben statt neu berechnen (ohne
   Schemaänderung denkbar, mit eigenen Gleichheitstests). Nicht begonnen.

## 28. Technische FINAL-Readiness

**Nicht FINAL-bereit.** Der DEV-Stand ist lokal und in CI geprüft. Es fehlen Realprüfung und Abnahme von
4.14.77–83, der parallele Realtest (MA-026), ein mehrtägiger Lauf am echten System und die Gestaltung
durch Codex (MA-053).
