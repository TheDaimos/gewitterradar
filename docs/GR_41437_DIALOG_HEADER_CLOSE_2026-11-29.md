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

## Verifizierte DEV-Auslieferung

**V4.14.37 DEV**, HA **0.25.223**, Runtime `41437r1`, Modulset `E414-37A1`.

- UI-Implementierung: `0815ff3f8a648a5e374ed9d3d05bfa57e719b84c`.
- Korrigierter Prüf-/Paketquellstand: `0cccac14614065e55aba745086adc8b3dbd4c167`. Zwei zusätzliche CI-Verträge verlangten noch die alte optionale Modulversion `0.2.1` bzw. das fehlende Wort „SQLite“ in der Provenienz. Der Versionstest prüft nun die tatsächliche Quell-Modulversion gegen das Runtime-Manifest; die Provenienz nennt die erhaltenen SQLite-Schutzregeln ausdrücklich. Keine Umgehung der Schutzprüfer und keine weitere UI-/Backendänderung.
- Automatischer Buildnachweis: `451d1b2ff1db427cc3d12c0b8f66ff6f2fccfcae`, ausschließlich aktualisierter CI-Bericht. Die installierbare Integration hat unverändert Git-Tree-ID `65e4e8d3515ff78306038919b4b275e80b72afad`.

| Prüfung | Verifizierter Run | Ergebnis |
|---|---|---|
| DEV-Build und strikte MA-Regression | [46287434697](https://github.com/TheDaimos/gewitterradar/actions/runs/46287434697) | success |
| SQLite/API, vier Chromium-Viewports, native HA-Prüfung und DEV-Paketierung | [46287434732](https://github.com/TheDaimos/gewitterradar/actions/runs/46287434732) | alle vier Jobs success |
| Allgemeine Integration, HACS, hassfest und Paketvertrag | [46287434724](https://github.com/TheDaimos/gewitterradar/actions/runs/46287434724) | success |
| Gemeinsames Frontend einschließlich beider Browser-Auslieferungsvarianten | [46287434760](https://github.com/TheDaimos/gewitterradar/actions/runs/46287434760) | success |
| MA-020 inklusive Erinnerung im Browser | [46287434765](https://github.com/TheDaimos/gewitterradar/actions/runs/46287434765) | success |
| Modulregistrierung nach Vertragskorrektur | [46287522162](https://github.com/TheDaimos/gewitterradar/actions/runs/46287522162) | success auf dokumentationsgleichem Buildnachweis-Commit `451d1b2f…` |

Das [verifizierte DEV-Artefakt](https://github.com/TheDaimos/gewitterradar/actions/runs/46287434732/artifacts/15320866635) (ID `15320866635`, 121.055.547 Byte) wurde über den GitHub-Connector tatsächlich erfolgreich heruntergeladen. Separates Chromium-Evidenzartefakt: `15320381779`, 4.789.987 Byte.

DRA-Repository-Contents auf `feature/v4.14-monitored-areas` liefert die tatsächlich geprüfte Version **4.14.37 / 0.25.223** und das neue PNG mit 1.505.813 Byte und Git-Blob `c73ec10425b9f412b3d910469bbb09fd2e5b305b`; beides stimmt mit dem lokalen Git-Bestand überein. Der neue Dateiname und die Runtime-Revision verhindern den Rückgriff auf die alte eckige Grafik. Keine Änderung der DRA-Update-Logik, keine Installation auf VM109 und kein Eingriff in PROD/FINAL.

Auch lokal wurden beide Pakete aus dem endgültigen Commit gebaut und die vollständigen ZIP-Inhalte gegen den Git-Bestand geprüft: [Paketmetadaten](evidence/gr-ma037/deployment.json), [SHA256](evidence/gr-ma037/SHA256SUMS-packages.txt), [CI-Verifikation](evidence/gr-ma037/ci-verification.json). Eine reale Geräte-/Betreiberabnahme bleibt getrennt.
