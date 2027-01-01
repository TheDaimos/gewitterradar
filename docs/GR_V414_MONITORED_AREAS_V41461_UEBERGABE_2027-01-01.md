# Übergabe Monitored Areas – V4.14.61 DEV (Stand 01.01.2027)

Für die Weiterarbeit (ChatGPT / Claude). Branch `feature/v4.14-monitored-areas`, Integration 0.25.247.

## Stand nach Nachweisgrad

| Punkt | Stand |
|---|---|
| Blitzjournal als eigenes Fenster, CSV, PDF | implementiert |
| Backend, Export, bisherige MA-Tests, Isolationsprüfung | lokal getestet |
| Fenster (Handy- und Desktopbreite) und PDF | Headless-Browser, erfundene Daten |
| PDF-Gestaltung (Logo, Kopfbereich, Titel, Tabelle) | vom Betreiber am Beispiel-PDF für gut befunden |
| Installation auf HA DEV | **nicht erfolgt, nicht freigegeben** |
| Echte Daten, Dateispeichern in der Companion-App, PDF-Links am Handy | ungeprüft |

Auf HA DEV läuft V4.14.60 DEV (Schema V11).

## Installationskandidat
- **Commit `8cffee7c`** auf `feature/v4.14-monitored-areas`: V4.14.61 DEV, Integration 0.25.247. Produktcode wie `579f0fb7`, dazu CI-Spiegel `94c74323` und eine Testkorrektur (Baujahr).
- CI: auf `579f0fb7` 18 von 19 Läufen grün, der eine Fehler war der Jahreswechsel-Test; auf `8cffee7c` alle 3 ausgelösten Läufe grün.
- Keine Schemaänderung gegenüber V4.14.60. Rückweg: V4.14.60 (`5a1ee0f3`) erneut ausrollen.
- Installation noch nicht freigegeben.

## Dateien
- `custom_components/gewitterradar/monitored_areas/journal.py` – lesende Abfragen; API `journal_days`, `journal_page` in `api.py`. `journal_list` bleibt unverändert.
- `frontend/modules/monitored-areas/journal.js` – Fenster: Tagesblöcke, Sortieren, Filtern, Nachladen, Maps-Symbol.
- `frontend/modules/monitored-areas/journal-export.js` – CSV und PDF ohne Fremdbibliothek; Titel „Blitzjournal · Standortname“.
- Einstieg: `location-manager.js` (Thema Journal) und `modules/ui/controls.js` (`openJournal`, lazy geladen).
- Tests: `tests/test_ma_journal.py`, `tests/test_ma_journal_export.mjs`.

## Arbeitshinweise
- Nach jedem Push erzeugt der CI-Bot einen Folgecommit: vor Weiterarbeit den Branch neu holen.
- Änderungen an unabhängigen Dateien brauchen exakte Hashes in `tests/fixtures/*-reviewed-changes.json` (hier `ma-journal-reviewed-changes.json`), geprüft von `scripts/test-ma-036-isolation.mjs`.
- Spiegel und Prüfsummen: `node scripts/build-frontend.mjs`. Neue Module dort eintragen.
- `scripts/test-ma-043-profile-flow.cjs` fiel lokal zweimal aus und lief danach in allen Wiederholungen durch (Ursache ungeklärt). Schlägt die CI nur dort fehl, Lauf wiederholen und Ursache prüfen.
- Datenbank: Schema V11 ändert sich mit V4.14.61 nicht.

## Offen
1. Installation V4.14.61 auf HA DEV (nur nach Freigabe des Betreibers), danach Abnahme mit echten Daten.
2. Radius von 50 km auf 100 km anheben: braucht Schema-Migration (CHECK-Grenzen in `storage/schema.py`).
3. Beim nächsten neuen Alarm prüfen: erste Meldung als kritisch; Abschlussmeldung nach Ruhezeit.
4. Wiederholungserkennung nach mehr als 120 s erneut zählen.
5. Journal-Fenster: Logo nur im PDF, auf Wunsch auch im Fenster.
6. Aufräumen der Testorte, des Referenztrackers und des Push-Schalters erst nach Rückfrage.
