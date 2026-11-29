# V4.14.37 DEV – Dialogkopf und rundes Gold-X

Vor Änderung: Basis `42d3d707de1e6ff39a35c905a39335bc79e70cb2`, Feature-Branch unverändert remote bestätigt. GR deploy/dev `5798b534dd35f69fc0ba2bf7d8a0d5f0df6b4897`, WR deploy/dev `850c3542a8b3b181edc5837205bbeb374ed72eab`. Bootstrap, beide Schutzverträge und geschütztes Referenzpaar gelesen.

Betroffen sind ausschließlich Dialogdarstellung und die gemeinsame Schließen-Grafik: Titel oben, Chevron-Zurück darunter, Schließen oben rechts. Alle MA-Fenster einschließlich Umbenennen, Migration, Erinnerung, Profile und Tracker verwenden das vorhandene runde Gold-X. Auch gemeinsame Einstellungen-/Premium-/Quellenfenster erhalten dieselbe Grafik. Die unveränderte originale 1254×1254-PNG aus `artwork/location-search/hires/gewitterradar-close-premium-v1.png` wird als eigenes Runtime-Asset registriert; kein quadratisches Alt-Asset wird überschrieben. Alte Host-Schaltflächen können die neue Grafik nicht mehr ersetzen.

Geteilte Risiken: Cache-Identitäten, Runtime-/Assetinventar, Header-Clipping, Fokusreihenfolge und Schließen/Zurück. Provider, Meteorologie, SQLite, ACL, Profile und Hauptkartenverhalten bleiben fachlich unverändert. Die ausdrücklich angeforderte gemeinsame Iconkorrektur ist eine erlaubte Darstellungsänderung, keine neue geschützte Referenzfreigabe. PROD und FINAL bleiben unangetastet.

## Umsetzung und Prüfung

- Themenfenster (Standort, Überwachung, Journal, weitere Angaben), Umbenennen und Quellenstatus haben einen zweizeiligen Kopf: Titel oben links, rundes Gold-X oben rechts, Chevron-Zurück links darunter. Beide Zeilen bleiben außerhalb des scrollenden Inhalts. Overview/Create/GeoPoint und Standortdetails hatten Zurück bereits unter dem Titel und behalten diese Anordnung.
- Alle MA-Fenster, einschließlich Profilfreigabe, Tracker-Einstellungen, Migration und Erinnerung, laden direkt `assets/gewitterradar-close-round-gold-hires.png`. Der eingebettete quadratische Altbestand in `ABOUT_CLOSE_IMAGE` wurde auf dieselbe neue URL umgestellt; gemeinsame Premium-Dialoge verwenden sie ebenfalls. Der neue Dateiname verhindert die Wiederverwendung eines gecachten quadratischen Bildes. Das Alt-Asset bleibt als unreferenzierter historischer Bestand erhalten.
- Das neue Asset ist bytegleich zum vorhandenen Original, RGBA, **1254×1254 Pixel**. Die Schaltfläche behält 44 px Touchfläche und 34 px Grafikdarstellung.
- Neuer Regressionstest `tests/test_ma037_header_close.mjs`: Originalbytes, Bildabmessungen, SHA256-Inventar, sämtliche MA-Einstiege, kein Rückgriff auf ein falsches Host-X, gemeinsame Assetkonstanten und Headerzeilen.
- Bestehender echter Chromiumtest erweitert: an vier Viewports tatsächliche Titel-/Back-/Close-Geometrie und erfolgreich dekodierte 1254-px-Grafiken in Manager, Details, Themenfenster, Umbenennen, GeoPoint, Create und Overview. Zusätzlich realer gemeinsamer `createBaseContext` sowie beide Statusfenster (Blitzortung/WeatherRouter) mit Titel oberhalb von Zurück. Alle vier Durchläufe bestanden; HA/Vault werden im Test simuliert.
- Die 37 gezielten JavaScript-Aufrufe bestanden nach Anpassung der ausdrücklich geänderten Icon- und neuen Modulidentitätsverträge. Native Frontend-Registrierung 4/4, deterministischer Build mit negativen Manipulationsproben, exakte Runtime-/Spiegel-/SHA256-Prüfung und DRA-Vertragsprüfung bestanden. Keine Backendlogik geändert.
- Der bestehende Isolationsnachweis normalisiert zusätzlich ausschließlich die ausdrücklich beauftragte Close-Konstante/-URL und den markierten CSS-Headerblock. Die übrigen 130 unabhängigen Frontend-/Backenddateien bleiben gegen den ursprünglichen Auftragsstart geschützt; kein pauschales Überspringen gemeinsamer Module.

Visuell geprüft: [Überwachung auf Tablet](evidence/gr-ma037/tablet-monitoring.png), [Umbenennen auf Mobilgröße](evidence/gr-ma037/mobile-rename.png), [WeatherRouter-Status](evidence/gr-ma037/weather-router-dialog.png). [Chromiumergebnisse](evidence/gr-ma037/chromium-results.json). Keine Hardware- oder VM109-Sichtabnahme behauptet.

Versionsziel: **V4.14.37 DEV**, HA **0.25.223**, Runtime `41437r1`, Modulset `E414-37A1`. Remote-CI, Commit und Bereitstellungsnachweis werden nach dem Push ergänzt.
