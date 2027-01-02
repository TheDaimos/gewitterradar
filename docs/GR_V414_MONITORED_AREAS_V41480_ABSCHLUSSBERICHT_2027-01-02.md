# Monitored Areas – Abschlussbericht Master-Auftrag V, V4.14.80 DEV (02.01.2027)

Begriffe: **implementiert** · **lokal** = automatisierte Tests in einer Test-Umgebung · **CI** = Branch-Läufe
auf GitHub · **VM109** = am echten DEV-System beobachtet · **Abnahme** = vom Betreiber bestätigt.
Die Stände 4.14.77–80 sind **nicht auf VM109 installiert** und dort weder geprüft noch abgenommen.

## 1. Auswertung der Realprüfung V4.14.74

| Befund | Einordnung | Stand |
|---|---|---|
| Keine GR-/SQLite-Fehler nach Neustart, Erfassung und Versand liefen, keine neuen Entitäten | auf VM109 in Ordnung | – |
| Integrität, Fremdschlüssel, Zählwerte ohne verknüpftes Profil nicht lesbar | Prüfung nicht möglich | behoben in 4.14.77 (Admin-Diagnose) |
| Installierter Commit nicht belegbar | Prüfung nicht möglich | Diagnose nennt `backend_sha256` (4.14.77) |
| Sicherung vor Datenbankumstellung erschien als „manuell“ | Fehler | behoben in 4.14.77 |
| Trennpunkt überlappt den Ortsnamen in der Kopfzeile | Fehler | behoben in 4.14.77, Sichtprüfung offen |
| Marketplace bietet ältere Version als „Update“ an | Risiko | **nicht ausführen**; DEV nur über DRA |
| Überwachte Orte anderer Profile für Admins nicht auffindbar | Verbesserung | offen |
| Auswahllisten und Fenster unter Systemleisten (4.14.75/76) | Fehler | behoben und am Telefon abgenommen |
| Blitzjournal | in Ordnung | am Telefon bestätigt |
| Übrige Punkte aus Abschnitt 11 der Realprüfung | nur am Telefon prüfbar | offen |

## 2./3. Behobene Fehler und neue Funktionen

- **Import (schwerwiegend, 4.14.79):** Anfragen über 16 KB wurden abgewiesen; ein Import mit echten Meldungen
  blieb unvollständig. Bisherige Tests riefen die Funktion direkt auf und sahen das nicht. Jetzt 4 MB für
  Import/Übernahme, belegt über eine echte Websocket-Verbindung mit 1.000 Meldungen.
- Zwei gleichzeitige Wartungsaufgaben: die zweite wird abgewiesen (4.14.79).
- Admins lesen Wartungsstatus, Sicherungsliste und Diagnose ohne eigenes Profil.
- Sicherungen tragen ihre Herkunft; ersetzte Datenbankstände lassen sich löschen (nur mit geprüfter Sicherung).
- Prüfung zusätzlich auf Fremdschlüssel; WAL-Datei wird auf 64 MB zurückgeschnitten.
- „Diagnose herunterladen“ in Home Assistant, ohne private Angaben.
- „Neuer Standort“: Hinweis bei gleichem Namen (zusätzlich zu gleichen Koordinaten), 19 Sprachen (4.14.80).
- Themenfenster und Übernahme-Assistent halten die Systemleisten frei (4.14.78).

## 4. Geänderte Dateien und Verträge

Backend: `monitored_areas/api.py`, `maintenance.py`, `storage/backup.py`, `storage/database.py`,
`capture_schema.py`, neu `diagnostics.py`. Oberfläche: `maintenance.js`, `location-create.js`, `i18n.js`,
`ui/skeleton.js`, `ui/gr-select.js`.

Verträge: neue Operation `replaced_delete`; `maintenance_status`, `backup_list`, `diagnostics_report` für Admins
ohne Profil; `backup_list` liefert `origin` und `replaced`; Diagnose zusätzlich `backend_sha256`, `wal_bytes`;
Sicherungs-Manifest zusätzlich `origin`. **Schema unverändert V12.** Zählregeln unverändert.

## 5. Nachweise Backend und Oberfläche

Backend: Tests in `tests/test_ma_master_v.py`, `test_ma_rights.py`, `test_ma_lifecycle.py`,
`test_ma_import_ws.py`. Oberfläche: Auslieferungs- und Übersetzungstests; die Fensterregeln aus 4.14.77/78/80
sind **nicht** an einem Gerät geprüft.

## 6. Datenbank und Wiederherstellung (lokal)

Gleichzeitig Import, Erfassung, Auswertung, Export und Sicherung ohne Verlust; Dateifehler während der
Wiederherstellung; Fremdschlüsselfehler werden erkannt; letzte geprüfte Sicherung bleibt geschützt.
Wiederherstellung erzeugt keine alten Benachrichtigungen (bestehende Tests).

## 7. Import und Export

Bestand bleibt bei Vorschau unverändert; Import legt nur neue Standorte an, ohne Überwachung und Push;
importierte Meldungen sind markiert und lösen nichts aus. Dateinamen enthalten bewusst nur ASCII
(griechische Zeichen entfallen), weil Telefon-Apps andere Zeichen teils verwerfen.

## 8. Dauer- und Leistungsmessung (lokal, ARM-Testumgebung, nicht VM109)

**100 Minuten, 100 Standorte** (Wechsel aus Normalbetrieb, Ruhe, Lastspitze mit 200 Blitzen/s, Quellenausfall,
Neustart der Erfassung, Sicherung). Der Lauf begann mit dem Code-Stand 4.14.77, nicht mit 4.14.80.

| Messwert | Ergebnis |
|---|---|
| Simulierte / empfangene Blitze | 72 740 / 72 720 (20 Differenz, vermutlich während der Neustartphasen) |
| Gespeicherte Meldungen (je Standort) | 373 095 |
| Überlaufverluste, abgewiesen, ungültig | 0 |
| `integrity_check`, Fremdschlüssel am Ende | ok, keine Fehler |
| Arbeitsspeicher des Testprozesses | 215 → 250 MB, ab der Mitte stabil |
| Datenbank / WAL | 521 MB / höchstens 18 MB |
| Threads · Listener · offene Dateien | 6 · 17 · 21–23 (kein Anwachsen) |
| Größte Verzögerung der Ereignisschleife | 50 ms |
| Größte Antwortzeit: Auswertung / Consumer-Status | 1,0 s / **2,8 s** |

Während laufender Sicherungen wurden 18 Status-/Diagnoseabfragen mit „Wartung läuft“ abgewiesen (erwartet).
Der Consumer-Status wird mit wachsendem Bestand spürbar langsamer – offener Optimierungspunkt.

Kurzläufe (je 2 Minuten, 718 Blitze, Stand 4.14.80) mit 1 / 10 / 50 Standorten: ohne Verluste, Datenbank ok,
207–209 MB, Ereignisschleife höchstens 2 ms, Abfragen unter 0,02 s.

## 9. Lifecycle

Neustart, Entladen/Laden und Abbruch sind durch bestehende Tests abgedeckt; während des Dauerlaufs werden
Neustarts der Datenbankschicht mitgeprüft. Ein HA-Neustart am echten System mit 4.14.80 steht aus.

## 10. Rechte und Datenschutz

Jede API-Operation (außer `location_create`, eigener Test) läuft durch einen Rechte-Durchlauf mit
Vollständigkeitsprüfung. Diagnose enthält keine Namen, Koordinaten, Profil- oder Gerätekennungen.
Aktivierte HA-Entitäten und Events sind für alle HA-Benutzer sichtbar (dokumentiert, standardmäßig aus).

## 11. Sprachen und PDF

19 Sprachvarianten, Dialekte nutzen Deutsch. Neue Texte sind maschinell übersetzt und **nicht
muttersprachlich geprüft**. PDF unverändert (`docs/GR_PDF_SCHRIFTEN.md`).

## 12./13. Tests, CI, Version

- Version **4.14.80 DEV** (HA 0.25.266), Commit `92fabae9`, danach CI-Spiegel `4e969e0845541e9d82ecc33036e45b026b000265`.
- Lokal: Python 382 Tests und 81 Teiltests bestanden; Node 275 bestanden, **24 schon vor diesem Auftrag
  fehlschlagende** Tests unverändert. Auslieferungs- und Isolationsprüfung bestanden.
- CI: alle 8 Läufe zu `92fabae9` grün.

## 14. FINAL-Readiness MA-001–056

Spalten: Impl. · lokal · CI · VM109 · Abnahme. „teilw.“ = einzelne Teile beobachtet. VM109-Angaben beziehen
sich auf frühere Stände (bis 4.14.76), nicht auf 4.14.80.

| MA | Thema | Impl. | lokal | CI | VM109 | Abnahme |
|---|---|---|---|---|---|---|
| 001–002 | Analyse, Architektur | dok. | – | – | – | – |
| 003–005 | Grundgerüst, Smoke-Tests | ja | ja | ja | teilw. | offen |
| 006–011 | Datenbank, Schema, Schreibfehler | ja | ja | ja | teilw. | offen |
| 012–017 | Standorte, Rechte, API, Suche | ja | ja | ja | teilw. | teilw. |
| 018–020 | Übernahme aus Local To-do | ja | ja | ja | teilw. | teilw. |
| 021–022 | Detailfenster, Freigaben | ja | ja | ja | offen | offen |
| 023–025 | Tracker, Kopplungsdiagnose | ja | ja | ja | offen | offen |
| 026 | parallele Realtests | – | – | – | offen | offen |
| 027–029 | Status, Radien, Erfassung | ja | ja | ja | teilw. | offen |
| 030 | WeatherRouter-Adapter | extern blockiert | – | – | – | – |
| 031–034 | Doppelzählung, Lücken, Sitzungen | ja | ja | ja | teilw. | offen |
| 035–038 | Push | ja | ja (Attrappen) | ja | teilw. | teilw. |
| 039 | historische Einzelereignisse (Journal) | ja | ja | ja | teilw. | ja |
| 040 | Auswertungen | ja | ja | ja | offen | offen |
| 041–043 | Spaltenprofile, CSV, PDF | ja | ja | ja | teilw. | teilw. |
| 044–045 | ZIP-Export und -Import | ja (Import legt nur neu an) | ja | ja | offen | offen |
| 046–049 | Entitäten, Events, Recorder-Hilfe | ja | ja | ja | offen | offen |
| 050 | Sicherungen (Automatik bewusst aus) | ja | ja | ja | offen | offen |
| 051–052 | Wiederherstellung, Fehleranzeige | ja | ja | ja | offen | offen |
| 053 | Premium-Endausbau | für Codex | – | – | – | – |
| 054 | Übersetzungen, Hilfe | ja | ja | ja | teilw. | teilw. |
| 055 | Testmatrix, Langzeittest | teilw. | ja | ja | offen | offen |
| 056 | Kandidat und Freeze | DEV-Kandidat, kein FINAL | – | – | – | offen |

## 15. Offene Risiken

- Kein Nachweis bei starkem echtem Gewitter und mit mehreren abgedeckten Orten gleichzeitig.
- Push: „von Home Assistant angenommen“ heißt nicht „auf dem Gerät angekommen“.
- Bei sehr großen Beständen dauert die Startprüfung mehrere Sekunden (gemessen unter 4.14.68).
- Admins sehen nicht, welche Orte anderer Profile überwacht, aber nicht abgedeckt sind.
- Consumer-Status bei großem Bestand langsam (siehe Abschnitt 8).
- Marketplace-Angebot einer älteren Version.
- Übersetzungen ungeprüft.

## 16. Benötigte Abnahmen am Telefon

Filter „Alle Standorte“ (Feld und Liste), Fenster „Sicherung & Wiederherstellung“ (Titel, Schließen, neue
Beschriftungen), Kopfzeile mit langem Ortsnamen, „Neuer Standort“ mit gleichem Namen, Themenfenster der
Standortverwaltung, Suche mit Filter, Journal, Auswertungen, CSV/PDF, Diagnose-Download.

## 17. Installations- und Rückfallplan (nur DEV, erst nach Freigabe)

1. Neue unabhängige Sicherung (Klon/Snapshot).
2. Commit `4e969e0845541e9d82ecc33036e45b026b000265` über DRA installieren, HA neu starten. Keine Datenbankumstellung (V12).
3. Rückfall: Dateien auf V4.14.76 zurücksetzen (gleiches Schema; zusätzliche Sicherungsangaben werden
   ignoriert) oder Sicherung zurückspielen. **Nicht** die Marketplace-Version v4.13 verwenden.

Release-Hinweise für die Abnahme: Punkte aus Abschnitt 2./3.

## 18. Abnahmeplan VM109 (schreibende Schritte nur nach Freigabe)

| # | Schritt | Erwartet |
|---|---|---|
| 1 | Sicherung, installieren, neu starten | Start ohne Fehler, Version 4.14.80 |
| 2 | „Diagnose herunterladen“ | Integrität ok, keine privaten Angaben, `backend_sha256` vorhanden |
| 3 | Telefonpunkte aus Abschnitt 16 | bedienbar, nichts verdeckt |
| 4 | Manuelle Sicherung erstellen, Liste prüfen | Herkunft richtig beschriftet |
| 5 | Export ZIP, danach Importvorschau | Bestand unverändert |
| 6 | Echte Blitze an überwachten Orten | je Ort einmal gezählt |
| 7 | Neustart | Lücke vermerkt, keine Entwarnung, keine Wiederholung alter Meldungen |
| 8 | Mehrtägig beobachten | Größe wächst nur mit Meldungen |
| 9 | Test-Push, Wiederherstellung | nur nach eigener Freigabe |

## 19./20. Dokumente

Öffentlich: dieser Bericht, `CHANGELOG.md`, `docs/CLAUDE_AENDERUNGEN_FUER_CHATGPT.md`.
Privat: zentrale Übergabe im Toolkit-Repository.
