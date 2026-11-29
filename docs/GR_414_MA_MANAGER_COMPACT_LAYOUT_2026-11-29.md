# GewitterRadar V4.14 – Standortverwaltung: kompaktes Layout

Datum: 29.11.2026  
Branch: `feature/v4.14-monitored-areas`  
Status: Frontend-Quellcode implementiert; UI-/Regressionsprüfung und Build-Mirror/DEV-Abnahme separat verifizieren.

## Umsetzung

- Die Filter-/Sortiersteuerung steht in einer eigenen Zeile. **Aktualisieren**, **Sichtfenster**, **Neuer Standort** und **Profile & Freigaben** stehen im Desktop-/iPad-Layout gemeinsam in **einer goldenen Aktionszeile** (vier gleichmäßige Spalten). Der optionale Migrationsaufruf bleibt nur bei tatsächlich ausstehender Migration verfügbar.
- Die großflächige Statusbox **„SQLite-Verwaltung aktiv“** wurde aus dem oberen Bereich entfernt. Stattdessen steht **SQLite** bzw. **Local To-do** rechts unter der unteren goldenen Trennlinie im Footer. Die konkrete Modusbeschreibung bleibt als zugänglicher Tooltip/ARIA-Name erhalten; `migration_pending` zeigt `Local To-do`, solange keine aktive SQLite-Finalisierung stattgefunden hat.
- Der freistehende Auswahlzähler wurde entfernt. Die **Gespeicherte Orte**- und **Archivierte Orte**-Header zeigen jeweils ihren eigenen Zähler neben dem gefilterten Listenbestand: `Gespeicherte Orte · 39     0 ausgewählt`. Beim Setzen/Entfernen einer Checkbox und bei Gruppen-/Filterwechseln berechnet die UI den Zähler pro Gruppe neu.
- Die vier Sammelaktionen nutzen eine kompakte Desktop-Zeile. Bei schmaleren Fenstern erfolgt ein responsiver Umbruch in zwei Spalten. Vorhandene Bestätigung, Berechtigungsprüfung, Archivierungs-/Wiederherstellungslogik, Listenfilter und SQLite-Finalisierungsvertrag bleiben erhalten.
- Scrollbereich und fixierter Header sowie das runde Premium-Schließen-X bleiben unverändert.

## Prüfvertrag

- `tests/test_ma031_manager_compact_layout.mjs`: Speicherstatus je Modus, gruppenspezifische Auswahlzähler, vollständige Aktionszeile, responsives Layout und unveränderte autorisierte Sammelaktionen.
- Angepasste bestehende Verträge: `tests/test_ma_sticky_dialog_layout.mjs` und `tests/test_ma025_mobile_layout.mjs`.
- Die Regression ist in beiden Branch-CI-Workflows registriert: `ma-v41426-dev-build-sync.yml` und `ma-v9-consolidated-regression.yml`.
- JavaScript-Parser und direkte pure-Funktionsprüfung: erfolgreich bei Quellstand `b3fcd757` (vier geprüfte Fälle).
- **Noch nicht belegt:** finale CI-Ergebnisse am jüngsten Branch-HEAD, synchronisierte DRA-Version und visuelle T2-Abnahme auf VM109. Keine ungeprüfte Bereitstellungszusage.

## Schutzumfang

Änderungen betreffen ausschließlich das MA-Frontend und dessen zielgerichtete Tests/Dokumentation; keine SQLite-Schema-, Migration-, API- oder Profilfreigabe-Änderungen. Funktionierende GR/WR-Referenzmodule werden nicht verändert.
