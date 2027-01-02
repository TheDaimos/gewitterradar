# GewitterRadar – Technische Schnittstellen Diagnose, Wartung, Fortschritt (Übergabe an Codex)

Stand: Master-Auftrag VII, Vertrag `gewitterradar.diagnostics.v1`. Alle Beispiele sind synthetisch.
Dieses Dokument beschreibt Daten und Zustände, nicht deren Darstellung.

## Aufruf

Home-Assistant-WebSocket: `{"type": "gewitterradar/monitored_areas/<befehl>", "schema": 1, "request": {"payload": {...}}}`.
Optional in `request`: `operation_id` (UUID, vom Client gewählt) – macht den Aufruf als Vorgang abfragbar.

| Befehl | Payload | Recht | während Wiederherstellung |
|---|---|---|---|
| `diagnostics_catalog` | `{}` | angemeldet | ja |
| `diagnostics_bundle` | `{"profile": "compact"\|"full"\|"support", "categories": [..]?}` (Standard `full`, alle) | Admin | ja (Kategorien können `unavailable` sein) |
| `database_analysis` | `{}` | Admin | nein |
| `maintenance_preview` | `{"action": ..}` | Admin | nein |
| `maintenance_run` | `{"action": .., "confirm": true?}` | Admin | nein |
| `operation_get` | `{"operation_id": ..}` | eigener Vorgang | ja |
| `operation_list` | `{}` | eigene Vorgänge | ja |
| `operation_cancel` | `{"operation_id": ..}` → `{"accepted": bool}` | eigener Vorgang | ja |

Bestehende Befehle (`diagnostics_report`, `backup_*`, Import/Export) bleiben unverändert.
Der HA-Download „Diagnosedaten“ enthält zusätzlich `monitored_areas.diagnosis` (Profil `full`).

## Zustände

Kategorie und Gesamtzustand: `ready`, `limited`, `faulty`, `disabled` (bewusst aus, kein Fehler),
`unavailable`, `unknown` (kein Erfolg), `checking`. Gesamtzustand = schlechtester vorhandener; bei
unvollständigem Bericht nie `ready`.

## Vollständigkeit

`completeness.complete`: alle angeforderten Kategorien geliefert. `covers_all_categories`: zusätzlich nichts
abgewählt. Nur dann darf ein Bericht „vollständig“ heißen. `failed`, `timed_out`, `cancelled`, `skipped`,
`stale` listen Kategorie-IDs. Eine fehlgeschlagene Kategorie kann `stale_data` und `stale_from` tragen.

## Kategorien

`versions, runtime, database, capture, sources, coverage, areas, sessions, gaps, push, events, consumer,
journal, transfer, backup, maintenance, operations, support`. Die Liste kommt aus `diagnostics_catalog.categories`
(`id`, `title`) und ist erweiterbar; unbekannte IDs anzeigen, nicht verwerfen.
`compact` enthält: versions, database, capture, sources, coverage. `support` befüllt zusätzlich `support`.
Orte erscheinen nur als laufende Nummer (`place`).

## Befunde und Hilfe

Befund: `code, component, severity, title, symptom, certainty (observed|possible), since, observed_at, place,
recoverability, recheck (Kategorie-ID), fix_state`. Hilfetexte: `help[code]` bzw. `diagnostics_catalog.catalog[code]`
mit `title, summary, possible_causes, affects` (je de/en), `steps[{kind: read|change|maintenance|external, de, en}]`,
`verify, severity, recoverability, recheck, module, admin_required, external`.
Nur `read` darf ohne Bestätigung ausgeführt werden.

Erfolgskontrolle: Bericht nur für `categories: [recheck]` neu anfordern. Code weg → behoben; noch da →
weiter vorhanden; anderer Zustand/Code → verändert; Kategorie `unknown`/`unavailable` → nicht prüfbar.

## Datenbankanalyse

`measured`: `schema_version, files{database_bytes, wal_bytes, backup_bytes, free_disk_bytes}, page_size, pages,
free_pages, free_page_bytes, counts{reports, repeated_receptions, imported_reports, counted_strikes, sessions,
gaps, locations}, distribution_bytes` (oder `null`, wenn SQLite keine Auskunft gibt).
`estimated`: `bytes_per_report`, `forecast` (`available:false` mit `reason`, solange weniger als 7 Tage Daten).
`hints`: `large_wal, many_free_pages_no_action_needed, low_space_for_backup`.

## Wartung

Aktionen: `check_database`, `check_backups`, `checkpoint`. Vorschau: `changes_database, deletes_data (immer false),
category, effect, expected_freed_bytes (null = keine Zusage), wal_bytes, backup_required, capture_impact,
requires_confirmation, cancellable`. Ohne `confirm: true` liefert eine bestätigungspflichtige Aktion
`confirmation_required`. Nicht vorhanden: VACUUM, Löschen historischer Daten, automatische Reparatur.

## Vorgänge (Fortschritt)

Felder: `operation_id, type, status (running|succeeded|partial|cancelled|failed|unknown), phase, done, total,
percent (null ohne echte Zählung), cancellable, cancel_requested, error, result (derzeit immer null – das Ergebnis
kommt als Antwort des auslösenden Aufrufs), started_at, updated_at, finished_at` (Mikrosekunden UTC).

- Anzeigeschwellen (Client): ab 0,5 s Aktivität, ab 2 s Details.
- Bekannte Phasen: `copying`, `verifying` (Sicherung), `counting`, `space`, `forecast` (Analyse),
  `integrity`, `foreign_keys` (Prüfung), Kategorie-IDs (Diagnosepaket). Unbekannte Phasen neutral anzeigen.
- Nur im Speicher, je Benutzer, beendete höchstens 15 Minuten. Nach Neustart oder Ablauf meldet
  `operation_get` `status: "unknown"` → Zustand neu prüfen, nicht als Erfolg werten.
- Verbindungsabbruch: Die Arbeit läuft serverseitig weiter (getestet); nach Wiederverbindung mit derselben
  `operation_id` abfragen. `unknown` mit `error: "connection_lost"` nur, wenn der Server den Aufruf abbricht.
- Das Ergebnis geht nur an die auslösende Verbindung. Nach einem Abbruch Bericht/Analyse neu anfordern.
- Sicherung, Wiederherstellung, Wartungsaktion und Diagnosepaket erscheinen auch ohne `operation_id` in
  `operation_list`; die übrigen nur mit.
- Abbrechen nur bei `cancellable: true` (derzeit Diagnosepaket, zwischen zwei Kategorien).
- Gleiche laufende `operation_id` → `operation_running`.

## Fehlercodes (neu)

`forbidden, invalid_request, confirmation_required, maintenance_running, operation_running, unavailable`.

## Synthetisches Beispiel (gekürzt)

```json
{
 "schema": "gewitterradar.diagnostics.v1",
 "schema_version": 1,
 "profile": "full",
 "started_at": "2027-01-02T09:41:28.332076+00:00",
 "finished_at": "2027-01-02T09:41:28.332252+00:00",
 "duration_ms": 0,
 "overall_state": "limited",
 "completeness": {
  "complete": false,
  "covers_all_categories": false,
  "expected": [
   "capture",
   "backup",
   "events"
  ],
  "succeeded": [
   "capture",
   "backup"
  ],
  "failed": [
   "events"
  ],
  "timed_out": [],
  "cancelled": [],
  "skipped": [],
  "stale": []
 },
 "categories": {
  "capture": {
   "state": "ready",
   "data": {
    "running": true,
    "listening": true,
    "pending": 0
   },
   "findings": [],
   "checked_at": "2027-01-02T09:41:28.332110+00:00",
   "title": "Capture"
  },
  "events": {
   "state": "unknown",
   "data": {},
   "findings": [
    {
     "code": "category_failed",
     "component": "events",
     "severity": "warning",
     "title": "Part of the diagnosis failed",
     "symptom": "RuntimeError",
     "certainty": "observed",
     "since": null,
     "observed_at": "2027-01-02T09:41:28.332241+00:00",
     "place": null,
     "recoverability": "retry",
     "recheck": "runtime",
     "fix_state": "open"
    }
   ],
   "checked_at": "2027-01-02T09:41:28.332245+00:00",
   "title": "Events"
  }
 },
 "findings": [
  {
   "code": "no_backup",
   "component": "backup",
   "severity": "warning",
   "title": "No backup",
   "symptom": null,
   "certainty": "observed",
   "since": null,
   "observed_at": "2027-01-02T09:41:28.332132+00:00",
   "place": null,
   "recoverability": "user",
   "recheck": "backup",
   "fix_state": "open"
  }
 ]
}
```

## Integrationspunkte und Grenzen

- Referenzablauf Client: `operation_id` erzeugen, Aufruf starten, nach 500 ms `operation_get` etwa alle
  500 ms, ab 2 s Details zeigen, beim Antworteingang oder Endstatus aufhören. Im Frontend noch **nicht** eingebaut.
- Der Diagnose-Download im Wartungsfenster enthält bereits `diagnosis`.
- Nicht anfassen ohne Not: `location-manager.js`, Navigation, Premium-CSS, gemeinsame Menüs, Dialoggestaltung, Symbole.
- Server ist die Quelle für Backend-Kategorien. Browserseitige Diagnosen (Module, Datenquellen, Karte,
  Wetter-Engine) bleiben an ihren bisherigen Einstiegspunkten; Zusammenführung siehe Abschlussbericht VII.
- Nicht umgesetzt: sichtbare Oberfläche, ZIP-Export, historischer Verlauf von Befunden (`since` meist null).
