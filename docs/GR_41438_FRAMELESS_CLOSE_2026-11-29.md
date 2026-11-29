# V4.14.38 DEV – Schließen ohne zusätzliche Umrahmung

Vor Änderung: Feature-Basis `a99e2075416b1e9ebd4043daf8fe4a95bb9f2390`, remote bestätigt; GR deploy/dev `5798b534dd35f69fc0ba2bf7d8a0d5f0df6b4897`, WR deploy/dev `850c3542a8b3b181edc5837205bbeb374ed72eab`. Bootstrap, beide Modulschutzverträge und geschütztes Referenzpaar gelesen.

Der sichtbare zusätzliche Rahmen im Betreiberbild ist der rechteckige Tastatur-Fokusindikator des Schließen-Buttons. Er gehört nicht zum originalen runden Gold-X. Die Korrektur entfernt bei allen bekannten Schließen-Einstiegen zusätzliche Button-Border, Outline, Hintergrund, Inset-/Boxschatten und mobilen Tap-Hintergrund, einschließlich Hover/Fokus/Pressed. Die Grafik selbst bleibt unverändert. Tastaturfokus bleibt über direkte Aufhellung der Grafik erkennbar; keine neue Rahmenlinie und kein Rechteck.

Betroffen: gemeinsame Settings-/Premium-UI, MA-Dialoge und Quellenstatus; Risiken sind CSS-Spezifität, später geladene lokale Styles, Fokus- und Touchbedienung. Geschlossene Eye-Zustände, Info-, Minimize-, Dock-/Diagnoseschaltflächen werden nicht als Schließen behandelt. Keine Änderungen an Daten, ACL, Wetter- oder Kartenlogik; keine PROD-/FINAL-Änderung und keine neue Referenzfreigabe.

## Umsetzung und lokale Prüfungen

Die gemeinsame Regel `FRAMELESS_CLOSE_STYLES` in `premium-ui.js` benennt ausschließlich tatsächliche Close-Controls. Identische, markierte CSS-Fragmente sichern auch unabhängig montierte MA-/Quellenfenster sowie die normale Settings-Shell ab. `!important` mit ausreichender Spezifität verhindert, dass nachgeladene Fokus-/Pressed-Regeln wieder eine sichtbare Box erzeugen. Info-/Minimize-Buttons und die lediglich gleich benannten Dock-/Diagnosecontrols bleiben ausgenommen. Die Aura-Referenz wurde für die gemeinsame Legend-Close-Darstellung gelesen; Ringprojektion, Slot-/Pointer-Identität, Geometrie, Persistenz und Wetterlogik bleiben unverändert.

Die bestehenden 38 gezielten JavaScript-Aufrufe und die native Frontend-Registrierung (4/4) bestanden. Zusätzlich prüfen die erweiterten echten Chromium-Abläufe an 1440×1000, 1024×768, 390×844 und 740×360 jeweils die berechneten Stile der Schließen-Schaltflächen: `border-width:0`, `outline:none`, `box-shadow:none`, transparenter Hintergrund und kein Hintergrundbild – im Ausgangszustand, nach tatsächlichem Tab-Fokus, bei Hover, tatsächlichem Pointer-Down und den bestehenden Pressed-Datasets. Eine direkte Grafikaufhellung kennzeichnet den Tastaturfokus. Standortverwaltung, Details, Unterfenster, Umbenennen, GeoPoint, Overview/Create und beide Quellenfenster wurden durchlaufen; die bestehenden Navigations-/Datenaktionsprüfungen bleiben erhalten. HA-/Vault-Antworten sind im Browsertest simuliert, keine Hardwareabnahme.

Der Pressed-Test reproduzierte zunächst eine stärkere Quellenfensterregel mit Inset-Schatten. Nach gezielter Erhöhung der Close-Regel-Spezifität bestehen alle Zustandsprüfungen. Der Quelldiff-Isolationsschutz nimmt ausschließlich die markierten, ausdrücklich angeforderten Close-CSS-Fragmente und ihre Deklaration vom Vergleich aus; alle übrigen unabhängigen Funktionskörper bleiben geschützt.

Nachweise: [Quellenfenster mit echtem Tastaturfokus ohne Rechteck](evidence/gr-ma038/weather-router-keyboard-focus.png), [Umbenennen auf Mobilgröße](evidence/gr-ma038/mobile-rename.png), [vier Viewports](evidence/gr-ma038/chromium-results.json).

## Verifizierte DEV-Auslieferung

**4.14.38 DEV**, HA **0.25.224**, Runtime `41438r1`, Modulset `E414-38A1`.

Implementierungs-/Paketcommit `e8f1cef4c8cd16c11ed84df27bfab14c81809a35`; automatischer Buildnachweis `969fd3ca554c7e6fb8212f170666709c9033ea2a` (nur Dokumentation). Installierbarer Integrationsteilbaum unverändert `99320f2ab25929014d1224539cd52ab8ad1a7c92`.

| Prüfung auf Implementierungscommit | Run | Ergebnis |
|---|---|---|
| DEV-Build und strikte MA-Regression | [46289815270](https://github.com/TheDaimos/gewitterradar/actions/runs/46289815270) | success |
| SQLite/API, native HA-Tests, vier Chromium-Viewports, DEV-Pakete | [46289815275](https://github.com/TheDaimos/gewitterradar/actions/runs/46289815275) | alle vier Jobs success |
| Allgemeine Integration/HACS/hassfest | [46289815308](https://github.com/TheDaimos/gewitterradar/actions/runs/46289815308) | success |
| Gemeinsames Frontend einschließlich beider Browser-Auslieferungsvarianten | [46289815382](https://github.com/TheDaimos/gewitterradar/actions/runs/46289815382) | success |
| Modulregistrierung | [46289815338](https://github.com/TheDaimos/gewitterradar/actions/runs/46289815338) | success |
| MA-020 / Erinnerung im Browser | [46289816116](https://github.com/TheDaimos/gewitterradar/actions/runs/46289816116) | success |

Das [DEV-Artefakt](https://github.com/TheDaimos/gewitterradar/actions/runs/46289815275/artifacts/15321332935), ID `15321332935`, 121.066.301 Byte, wurde tatsächlich erfolgreich über den GitHub-Connector heruntergeladen. Browsernachweis-Artefakt `15320559498` enthält die Zustands-/Viewportbilder und Ergebnisse.

Der DRA-Repository-Contents-Weg `feature/v4.14-monitored-areas` liefert die korrekte Version **4.14.38 / 0.25.224** und die rahmenlose Premium-Stylesheetregel. Remote-Blobs entsprechen lokal: `frontend/version.js` im Integrationsteilbaum `a03c80cc696dc86dddf9f7081fc578606ada220b`, Premium-UI `467ded42ffee6a703c2a582d2010b6b3f28b171e`. DRA-Logik unverändert; keine reale VM109-/Geräteinstallation und kein PROD-/FINAL-Eingriff behauptet.

Beide Pakete wurden zusätzlich lokal aus dem unveränderlichen Commit gebaut und vollständig gegen den Git-Bestand geprüft: [Paketmetadaten](evidence/gr-ma038/deployment.json), [SHA256](evidence/gr-ma038/SHA256SUMS-packages.txt), [CI-Verifikation](evidence/gr-ma038/ci-verification.json). Frontend-Build einschließlich negativer Manipulationsproben sowie Isolationsprüfung aller 130 unabhängigen Frontend-/Backenddateien bestanden.
