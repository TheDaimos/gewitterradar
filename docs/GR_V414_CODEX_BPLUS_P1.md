# Premium Compact B+ — P1 Navigation

2027-01-02. Baseline 9b29a9fc380cea978474b2e6b9bb7b33aea0a534, einziger Branch feature/v4.14-monitored-areas.

## Implementiert

MA-lokale Verwaltungsübersicht und Sidebar auf dem bestehenden Produktionsmanager. Vorhandene Werkzeuge, Liste und Details werden als dieselben DOM-Knoten eingehängt. Navigation lädt keine Daten neu. Reales Zurück erhält Filter, Auswahl, Listenposition, offene Hilfen und Fokus. Verfügbare Eintrittspunkte behalten ihre bisherigen Berechtigungsprüfungen. Nicht verfügbare Funktionen werden nicht als neue Funktion vorgetäuscht.

Goldener Pin trennt Nutzerabsicht von möglicher Darstellung: ab 1180 × 540 gedockt mit eigener Inhaltsbreite, darunter geschlossen bzw. temporäres Overlay. Rotation stellt den Pin wieder her. Escape schließt zunächst den Drawer; Hintergrund wird inert. Listener und ResizeObserver werden beim Schließen entfernt. Detaillierter silberner Original-Zurück-Chevron wird nur wiederverwendet.

Installierbarer Zwischenmeilenstein: **4.14.88 DEV / HA 0.25.274 / 41488r1 / E414-88A1**. Noch keine B+-Gesamtabnahme: P2–P8 offen. Keine Installation oder Veröffentlichung.

## Eng begrenzte Schutzausnahme

`frontend/modules/ui/controls.js`: ausschließlich Versionsquerys der MA-Imports 41487r1 → 41488r1, damit Cache und neue Module kohärent laden. Kein Markup, CSS, Menüeintrag, Eventhandler oder Verhalten des allgemeinen Konfigurationsmenüs geändert. Der Guard normalisiert ausschließlich diese expliziten MA-Querys vor dem Vergleich mit dem ursprünglichen Git-Blob. Alle 180 geschützten Quellen werden mit kanonischen LF geprüft; keine Hashes aus veränderten Arbeitsdateien übernommen. Buildinventar und Metadaten/Spiegel sind separat geprüft.

## Tatsächliche Prüfungen

- `node --test tests/test_bplus_navigation.mjs tests/test_ma_import.mjs tests/test_ma_analysis_export.mjs`: 7 bestanden, 0 Fehler/Skips.
- `node scripts/test-bplus-navigation-browser.cjs`: 21 Prüfungen, 6 Viewports bestanden; 2560×1440, 1440×900, 1180×820, 768×1024, 390×844, 844×390. Produktionsmodule im headless Edge mit synthetischen Callback-/Ortsdaten. Keine HA-Verbindung, OSM-Tiles im Test blockiert. Nachweise reproduzierbar unter `.bplus-work/p1-browser/`.
- `node scripts/verify-bplus-preservation.mjs`: 180/180 PASS.
- `node scripts/test-frontend-build.mjs`: deterministischer vollständiger Frontend-Rebuild einschließlich negativer Fail-closed-Proben PASS.
- Beim ersten Build veraltete Asset-Prüfsumme entdeckt und korrigiert. Verifier verlangte historischen MA-020/VM109-Text: für B+ wird jetzt explizit NOT FINAL und **keine VM109-/Produktionsinstallation** geprüft; alte Versionsprüfungen unverändert.

Keine physischen Android-/iPad-Tests, keine VM109-Abnahme. Die 19 historischen Node-Fehler sind damit nicht als behoben ausgewiesen. Nächstes Paket P2: echte kompakte Listenzeile, differenzierter Status, Fadenkreuz und profilbezogenes Kontextmenü.
