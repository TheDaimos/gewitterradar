# Monitored Areas – Codeaudit und Stabilisierung, V4.14.67 DEV (01.01.2027)

HA 0.25.253, Datenbankschema V12 (unverändert zu 4.14.66). Nur synthetische Daten, Wegwerf-Datenbanken und
lokale Test-HA. Nicht auf HA DEV/VM109 installiert. Kein FINAL.

## 1. Behobene Fehler

| Fehler | Ursache | Korrektur |
|---|---|---|
| Erfassung wird mit wachsender Historie immer langsamer (10 Standorte, 35.000 Meldungen: 18 Blitze/s) | SQLite wählte für die Suche nach derselben Blitzzeit den Empfangsindex und las die ganze Historie | Index vorgegeben; 360/s, Regressionstest auf den Abfrageplan |
| Tagesübersicht bei langer Historie träge | gleiche Art: Suche nach Meldungen ohne Zeit durchlief alles je Tag | 2,7 s → 0,2–0,4 s bei 300.000 Meldungen |
| Abgebrochener Import sah vollständig aus | Standorte und Berichte kommen in getrennten Schritten | gespeicherte Lücke „Import unvollständig“, bis alle angekündigten Berichte da sind |
| Unmögliche Zeitwerte aus Importdateien konnten Anzeigen brechen | Grenze 2^62 µs | Grenze Jahr 2100 |
| Verspäteter Blitz wurde wie ein aktueller gepusht | Alter nicht im Text | Text nennt das Alter; Zählregel unverändert |
| Teilsicherungen blieben nach Abbruch liegen | keine Bereinigung | Reste älter als ein Tag werden entfernt |
| Löschversuch eines übernommenen Standorts meldete nur „ungültig“ | Fremdschlüssel | `migrated_location_keep` |
| Doppelte Dateinamen im ZIP überschrieben sich still | Leser | Datei wird abgelehnt |
| Zwei alte Skripttests rot bzw. hängend | veraltete Annahmen (relativer Import im Testaufbau; bewusst geladene, wirkungslose Dateien) | Tests angepasst, Anforderung „keine Wirkung bei Aus“ bleibt geprüft |

## 2. Neu / geänderte Verträge

- Events: zusätzlich `stream`, `sequence`; `session_ended` mit `last_event_at`, `gap_seen` (`MA_EVENT_BUS_V1.md`).
- Neue Lückenursache `import_incomplete`; Import nimmt je Standort optional `incoming` an.
- Beispiel-Consumer `docs/examples/ma_consumer_example.py`.
- Keine Schemaänderung, keine neue Migration. Zurück auf 4.14.66 ist mit derselben Datenbank möglich; dort
  erscheint eine vorhandene Lücke `import_incomplete` mit ihrem technischen Namen.

## 3. Nachgewiesene Sicherheitsregeln (lokale Tests)

- Ein Benutzer ohne Verknüpfung liest und ändert über die WebSocket-Befehle nichts (Durchlauf über die Befehle, `test_ma_rights.py`);
  auch Administratoren lesen ohne Verknüpfung keine Historie.
- Import legt nur neue, ausgeschaltete Standorte an; vorher Sicherung; Berichte nur in selbst angelegte Standorte.
- Migration V11→V12: Werte und Beziehungen bleiben, Grenzen wirken weiter, Prozessabbruch hinterlässt V11, Wiederholung gelingt.
- Fünfmaliges Neuladen hinterlässt keine Listener und Datenbank-Threads.

Entitäten und Events sind nach Einschalten für alle HA-Benutzer sichtbar (so im Dialog beschrieben).

## 4. Messwerte (lokal, ARM-Testumgebung, nicht VM109)

| Messung | Wert |
|---|---|
| 1/10/50/100 Standorte unter einem Einschlag (100 Blitze) | 303/126/31/15 Blitze/s vor der Indexkorrektur bei leerer Datenbank; Ereignisschleife p99 < 5 ms |
| 10 Standorte, 35.000 Meldungen nach Korrektur | 362 Blitze/s |
| Statusabfrage 100 Standorte | 142 ms |
| 300.000 Meldungen an einem Standort | DB 177 MB, Exportseite 29 ms, Monatsauswertung 1,8 s |
| Häufige Einschlagorte über 200.000 Meldungen | 9 s und 150 MB Spitze (eigene Leseverbindung, Erfassung läuft weiter) |

Ein zweiminütiger Dauerlauf vor der Korrektur ließ die Warteschlange stetig wachsen und führte zur Ursache.
Ein Langzeitlauf über Stunden fand nicht statt.

## 5. Offen, zurückgestellt, blockiert

- MA-030 extern blockiert (`MA_030_WEATHERROUTER_EREIGNISSE.md`).
- Ältere Fenster (Standortverwaltung, Anlegen, Freigaben, Profilübernahme, Benachrichtigungen, Aktivierung, Einrichtung)
  sind weiterhin nur deutsch; grob über 200 Texte. Nicht übersetzt.
- PDF: Zeichen außerhalb von Westeuropa (z. B. Polnisch, Griechisch) erscheinen als `?`, betroffene Sprachen erhalten
  Englisch. Keine Schrift eingebettet. Lösungsweg: freie Schrift (DejaVu-Teilmenge) einbetten und Layout prüfen.
- Übersetzungen sind nicht muttersprachlich geprüft.
- Ersetzen vorhandener Standorte: nur Entwurf (`MA_ENTSCHEIDUNG_STANDORT_ERSETZEN_ENTWURF.md`).
- Premium-Oberfläche: Codex.
- Wiederherstellung aus Sicherung: offene Push-Einträge werden verworfen; alte Sitzungen können später als beendet
  gemeldet werden (an `last_event_at`/`gap_seen` erkennbar).

## 6. FINAL-Readiness MA-001..056

Stufen: **L** lokal nachgewiesen · **CI** siehe Branch-Lauf zum Commit · **DEV** HA-DEV-Prüfung offen · **A** Benutzerabnahme offen.
Frühere Stände wurden teils auf VM109 beobachtet; für 4.14.67 gilt durchgehend DEV und A offen.

| Punkte | Stand |
|---|---|
| MA-001, 002 | Analyse und Architektur dokumentiert |
| MA-003–017 Grundgerüst, Schema, Rechte, Standorte | implementiert, L; DEV, A offen |
| MA-018–020 Übernahme aus Local To-do | implementiert, L; A offen |
| MA-021–025 Fenster, Freigaben, Tracker, Diagnose | implementiert, L; DEV, A offen |
| MA-026 parallele Realtests | offen (nur am echten System möglich) |
| MA-027–029 Status, Radien bis 100 km, Erfassung | implementiert, L; DEV, A offen |
| MA-030 WeatherRouter | **blockiert** (extern) |
| MA-031–034 Doppelzählung, Lücken, Sitzungen | implementiert, L; DEV, A offen |
| MA-035–038 Push | implementiert, L mit Attrappen; Zustellung auf Gerät offen |
| MA-039–044 Historie, Analyse, Export | implementiert, L; PDF-Zeichensatz eingeschränkt; A offen |
| MA-045 Import | implementiert (nur neue Standorte), L; DEV, A offen |
| MA-046–049 Entitäten, Events, Recorder-Hilfe | implementiert, L; DEV, A offen |
| MA-050–052 Sicherung, Wiederherstellung, Fehleranzeige | implementiert, L; Rückspielen nur mit eigener Freigabe |
| MA-053 Premium-Endausbau | **zurückgestellt** (Codex) |
| MA-054 Übersetzungen, Hilfe | teilweise: neue Fenster 19 Sprachen, ältere nur deutsch |
| MA-055 Testmatrix, Langzeittest | automatisierte Tests L; Langzeit offen |
| MA-056 Kandidat und Freeze | DEV-Kandidat; kein FINAL |

## 7. Installation und Rückweg (erst nach eigener Freigabe)

1. Neue, vollständige Sicherung unmittelbar vorher (Klon oder Snapshot der ausgeschalteten VM); ältere Klone
   ersetzen sie nicht.
2. Genau den geprüften Commit über DRA installieren, HA neu starten.
3. Rückweg: Sicherung zurückspielen. Nur die Dateien auf 4.14.66 zurückzusetzen ist ebenfalls möglich (gleiches Schema);
   ein Schritt zurück vor Schema V12 braucht die Sicherung. Keine automatische Rückmigration.

## 8. Gebündelter Abnahmeplan VM109

| # | Schritt | Erwartet |
|---|---|---|
| 1 | Stand, Version, `PRAGMA user_version`, Datenbankgröße notieren | bekannt |
| 2 | Freien Platz auf Proxmox und in HA prüfen | mindestens das Dreifache der Datenbank |
| 3 | Neue unabhängige Rückfallsicherung | vorhanden und benannt |
| 4 | Installieren; Schema V11→V12, falls noch V11 | Sicherung angelegt, `integrity_check` ok |
| 5 | Vorher/Nachher: Zeilen je Tabelle, Standorte, Radien | unverändert |
| 6 | Echte Blitze beobachten | plausible neue Meldungen |
| 7 | Zwei oder mehr beobachtete Standorte | je Standort einmal gezählt |
| 8 | Filter und Karte | Zustände stimmen |
| 9 | Pause und Quellausfall | Lücke mit richtiger Ursache, keine Entwarnung |
| 10 | Event-Bus für einen Standort einschalten | Events mit `stream`/`sequence` |
| 11 | Entitäten für einen Standort | Werte passen zum Journal |
| 12 | Beispiel-Consumer | Zustand wie Anzeige |
| 13 | Push nur nach eigener Freigabe | genau eine erste Meldung je Fenster |
| 14 | Journal und Auswertungen | Reaktion zügig |
| 15 | CSV, PDF, ZIP | lesbar, vollständig |
| 16 | Importvorschau; Testimport nur mit eigener Freigabe | Bestand unverändert |
| 17 | Neustart, Neuladen, Entladen | keine Fehler, Lücke `restart` |
| 18 | Wiederherstellung nur mit eigener Freigabe | – |
| 19 | Telefon (hoch/quer) und Desktop | bedienbar |
| 20 | Mehrtägiger Lauf, Größe und Protokoll prüfen | kein stetiges Wachstum außer Meldungen |

## 9. Restrisiken

Verhalten bei starkem echtem Gewitter auf VM109, Zustellung auf Geräten, Langzeitverhalten und Bedienung sind
nicht nachgewiesen. Häufige Einschlagorte kosten bei sehr langer Historie viel Speicher.

## 10. Tests, CI und Installationskandidat

Lokal: 354 Python-Tests (1 übersprungen), 48 Node-Tests, Isolationsschutz, alle MA-Skripttests und die
Oberflächen-Durchläufe ohne Fehler. Das lokale Sammelskript meldet vier bekannte Scheinfehler („NO TESTS RAN“).
Browser-Skripte außerhalb von MA (Eye/Radar) schlagen lokal fehl und wurden nicht untersucht.

CI: `039c110a` 19 Läufe grün, 1 rot (MA-005, ungepinnte Testabhängigkeit `habluetooth`); behoben in
`95b82c92`, dort alle 4 ausgelösten Läufe grün. Pfadgefilterte Läufe liefen nur zu `039c110a`.

**Installationskandidat (nur DEV):** `95b82c92ebd3b4ce5a6373b2bcc20829357d6370`, V4.14.67.
