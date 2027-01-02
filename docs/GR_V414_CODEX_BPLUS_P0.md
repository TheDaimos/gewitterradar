# Premium Compact B+ · P0 · verifizierte Arbeitsbasis

Christian Köhler – Auftraggeber. 02.01.2027. Implementierungsmandat ausschließlich auf `feature/v4.14-monitored-areas`.

## Git und Sicherung

- Remote/Arbeitsbasis: `9b29a9fc380cea978474b2e6b9bb7b33aea0a534`.
- Tatsächliche Runtime: V4.14.87 DEV / HA 0.25.273, installierbarer MASTER-VII-Stand `86e2b148`.
- Der vorherige lokale Checkout `a5721d6978122a9984001937467260bc12e57ee4` war getrackt unverändert und wurde ausschließlich per Fast-Forward aktualisiert. Alte unversionierte Arbeitsordner wurden erhalten. Kein Reset, kein Clean, kein neuer Branch.
- Konzeptbranch bleibt reine Referenz; kein Merge/Cherry-pick seiner Produktdateien. Der aktuelle Code und MASTER VII sind maßgeblich.
- `deploy/dev` wird nicht verändert. VM109/PROD, WR, WSP, PME/AIE und FINAL bleiben außerhalb des Auftrags.

## Gelesene Pflichtquellen

WORK_STATE → MASTER → RESUME; AGENTS; PROJECT_BOOTSTRAP; MODULE_PROVIDER_ISOLATION_GUARD; geschütztes WR/GR-Referenzpaar; MASTER-VII-Abschlussbericht und technischer Handoff. Partner-Guard ebenfalls vom privaten WR-deploy/dev gelesen (Blob `78a837c1d556ed3ffbcc11728a6be19076d6b211`).

## Funktionsinventar und Integrationsgrenzen

| Bereich | Aktuelle Quelle | B+-Paket / Grenze |
|---|---|---|
| Manager, Auswahl, Sortierung/A–Z, archivierte Profileinträge | location-manager.js, location-port.js | P1/P2; stabile UID, revisionsgebundene bestehende Operationen |
| Mobilzustand, VisualViewport, Layer/Fokus | mobile-workspace.js, premium-dialog.js | P1/P8; keine globalen Styles oder Listener ohne Cleanup |
| Detailkarte, Koordinaten, Monitoring | location-manager.js | P3; dieselbe bestehende Tile-/Hauptkartenlogik, kein PME-Eingriff |
| Tracker/Quellendiagnose und Filter | tracker-settings.js, tracker-filter.js, blitzortung-setup.js | P4; diagnostische Auswahl ist bisher ausdrücklich keine persistente Bindungsänderung. Keine neue Speicheroperation erfinden. |
| Persönliche Pushregeln und Serverfreigaben | notification-settings.js, activation-settings.js | P5; requested/running sowie HA-Annahme/Telefonzustellung getrennt |
| Journal, Analyse, Spalten, CSV/PDF | journal*, analysis*, column-profile.js, pdf-fonts.js | P5; eigene Daten, Lücken, Zeitzone, Vergleich, Nachladen und Exportgrenzen erhalten |
| Profile/Verknüpfungen/Kopie | profile-sharing.js, profile-copy.js | P4/P5; Quelle/Ziel, Preview/Bestätigung/Admin-/Last-Link-Schutz |
| Transfer | transfer.js, zip.js | P5; .83-Paketgrenzen, Preview, Importfortsetzung, keine historischen Pushs |
| Backup/Restore | maintenance.js | P5/P6; Originalprüfungen, letzte geprüfte Sicherung, explizite Bestätigung |
| Geo und optionale Entitäten | geopoint-window.js, ha-entities.js | P4; reale Inspector-Ausgabe, Admin/Sichtbarkeit/Recorderhinweis |
| Migration/Legacy/Opt-in/Erinnerung | migration-wizard.js, index.js | vorhandene Gates unverändert, alle Einstiegswege erhalten |
| Zentrale Diagnose und Vorgänge | MASTER-VII-Vertrag, diagnosis.py, operations.py, api.py | P6; ausschließlich vorhandene Calls und echte Ergebnisse |
| Hilfe | neue MA-lokale Ansichten auf vorhandenen Informationen | P7; keine Änderung allgemeiner GR-Hilfe |

## Verbindliche Verträge aus MASTER VII

- `gewitterradar.diagnostics.v1`: Katalog dynamisch; unknown IDs erhalten; compact/full/support; beide Vollständigkeitsflags prüfen. Teil-/stale-/Timeoutbericht ist kein vollständiger Erfolg.
- DB `distribution_bytes:null` = nicht messbar, keine Null-Bytes; Prognose erst bei ausreichender Datenbasis ≥7 Tage.
- Wartung ausschließlich check_database/check_backups/checkpoint, Preview und Bestätigung; kein VACUUM, keine Historienlöschung oder Reparatur.
- Operations nur RAM, beendete Vorgänge max. 15 Minuten, nach Neustart unknown. Ergebnis nur in Antwort des auslösenden Aufrufs; kein Erfolg aus result:null ableiten. Cancel nur wenn tatsächlich cancellable.
- Fünf Browser-Diagnosefamilien bleiben bislang außerhalb des gemeinsamen Berichts. 19 historische Node-Fehler sind nicht behoben und keine B+-Regression, solange nicht im geänderten Pfad neu verursacht.

## Schutzmatrix

| Pfad/Funktionsfamilie | Nachweis / zulässige Berührung |
|---|---|
| Allgemeines Konfigurationsmenü inkl. CSS, Gr-Select, Hilfe, UI-Struktur | Byte-Guard der UI-Quellen; keine visuelle/strukturelle Änderung |
| Weather/Map/Fullscreen/Lunar-/Instrumentmodule, Assets/Chevrons | Byte-Guard; nur MA-lokale Wiederverwendung |
| Backend einschließlich MA-Rechte und Datenoperationen | Byte-Guard aller Python-Quellen außer reinen Versionsmetadaten const.py/build_info.py; keine Backendänderung geplant |
| Frontend-MA | Paketweise gezielte Modell-/DOM-/Browsertests; Scope lokal |
| UI controls.js | zunächst vollständig geschützt; spätere zwingende MA-Adapteränderung nur mit begrenzter dokumentierter Ausnahme und Tests; keine Menügestaltung |
| Version/Manifest/Spiegel/Buildinventar | Installierbare Meilensteine konsistent erzeugen und prüfen; Spiegel sind keine Änderung der unbetroffenen Originalquellen |

`scripts/verify-bplus-preservation.mjs` prüft die eingefrorenen öffentlichen Quellhashes. Kein grüner Guard ersetzt Geräte-/HA-Abnahme. P0 enthält keine Runtimeänderung und keinen Versionssprung. Der erste installierbare UI-Meilenstein erhält eine neue tatsächliche DEV-/HA-Version.
