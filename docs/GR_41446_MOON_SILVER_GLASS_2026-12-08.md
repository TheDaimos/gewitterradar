# V4.14.46 DEV – Mond-Silberglas aus der Weather Station

Ausgang: `a5721d6978122a9984001937467260bc12e57ee4`, GR 4.14.45 DEV / HA 0.25.231 auf `feature/v4.14-monitored-areas`. Auftrag des Betreibers (07.12.2026): Rahmen samt Animation und gläsernen Hintergrund des Weather-Station-Mondfensters (`EcoWitt_WS90_WeatherStation_Pub@develop/v3.5`, `glass-window.js`) als zusätzliche Designs in den Mond-Einstellungen anbieten. Entscheidung: wählbar für das ganze Mondfenster, das Mondphasen-Panel übernimmt den Look automatisch; beide Glasvarianten als eigene Optionen.

## Umsetzung

GR **4.14.46 DEV / HA 0.25.232**, Runtime `41446r1`, Modulset `E414-46A1` (erzeugt mit `scripts/sync-dev-release.mjs a5721d69…` und `scripts/build-frontend.mjs`).

- `moonUi.frameMaterial`: neuer Wert `silverGlass` („Leuchtendes Silberglas“). Konischer Silberrand als maskierter Ring, Lichthof, Eck-/Kantenreflexe mit 7-s-Funkeln (`grMoonGlint`), Glanzlauf über den Kopf bei jedem Öffnen und über den Mondphasen-Kopf bei jedem Aufklappen (`grMoonSheen`), Glas-Kachel mit Lichtkante für die aktuelle Phase.
- `moonUi.glass`: neue Werte `crystal` („Klares Kristallglas“, transparent mit Blur 14 px) und `frost` („Dunkles Milchglas“, Blur 16 px, tiefblaue Scheibe). Ohne `backdrop-filter` greift ein deckender Fallback.
- Alle neuen Regeln sind auf `[data-frame=silverGlass]` bzw. `[data-glass=crystal|frost]` begrenzt. Platin, Gold, Gold klassisch, Nacht- und Mineralglas sowie alle anderen Module bleiben unverändert. „Premium-Lichtreflexe“ aus und `prefers-reduced-motion` schalten Funkeln und Glanzlauf ab.
- Settings Vault: `vault_schema.py` akzeptiert die neuen Werte; unbekannte Werte fallen im Frontend auf Platin/Nachtglas zurück. 19 Sprachen ergänzt.
- Keine neue Datei im Modulbaum, keine neuen Assets, keine Änderung an Datenpfaden, Wind, Temperatur, Niederschlag, Synoptik, Eye, Touch oder WeatherRouter.

Geänderte Verhaltensdateien (in `tests/fixtures/moon41446-reviewed-changes.json` mit exakten Hashes freigegeben, von `scripts/test-ma-036-isolation.mjs` geprüft): `moon-legend.js`, `legend-hub-model.js`, `legend-hub-view.js`, `legend-hub-locales.js`, `vault_schema.py`. Alle übrigen Änderungen sind Versions-/Cache-Identitäten.

## Tatsächlich lokal ausgeführte Prüfungen (Chromium, synthetischer HA-Transport)

- Neu `scripts/test-moon-41446-silver-glass.cjs`: Desktop 1280×900, Phone 390×844 und Phone mit reduzierter Bewegung, DPR 2. Silberglas mit allen vier Gläsern, Platin mit Kristall/Milchglas, Phasen-Panel, aktuelle Phase, Glanzlauf beim erneuten Aufklappen, Reflexschalter, Settings-Auswahl über das echte Formular, Live-Vorschau, Fallback unbekannter Werte, keine neuen Regeln an den bisherigen Designs, Layout weiterhin ohne Scroll-Fallback. Bestanden. [Ergebnisse](evidence/gr-moon-41446/results.json), Screenshots: [Kristallglas](evidence/gr-moon-41446/phone-silverGlass-crystal.png), [Milchglas](evidence/gr-moon-41446/phone-silverGlass-frost.png), [Einstellungen](evidence/gr-moon-41446/desktop-settings-preview.png).
- Bestanden: `test-ma-036-browser`, `test-ma-044-mobile-atlas`, `test-ma-045-premium-polish`, `test-moon-legend-browser`, `test-ma-036-isolation` (130 Dateien), alle 43 Node-Verträge und alle Python-Prüfprogramme der MA-Workflows, `test-v412-vault-schema` (128 Kombinationen), `test-moon-4132-schema`, Settings-Vault-Client (9), `verify-current-frontend`, SHA256-Spiegel, Deploy-Relay-Vertrag, Modulregistrierung.
- Bereits auf dem Ausgangscommit rote historische Prüfungen (nicht Teil der aktuellen Workflows, unverändert rot): `test-moon-finish-model`, `test-v412-glass-model`, `test-moon-413-browser`, `test-moon-4132-visual` (Tastatur-Größenmenü). `test-moon-4132-visual` erwartet jetzt vier Rahmenoptionen.
- Native HA-Tests benötigen `homeassistant` und laufen im bestehenden CI-Gate.

## Offen

Installation über DRA auf VM109, Sichtprüfung auf Android/iPad und echter Karte. Keine FINAL-/PROD-Änderung, keine neue Betreiberreferenz.
