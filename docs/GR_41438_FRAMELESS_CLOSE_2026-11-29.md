# V4.14.38 DEV – Schließen ohne zusätzliche Umrahmung

Vor Änderung: Feature-Basis `a99e2075416b1e9ebd4043daf8fe4a95bb9f2390`, remote bestätigt; GR deploy/dev `5798b534dd35f69fc0ba2bf7d8a0d5f0df6b4897`, WR deploy/dev `850c3542a8b3b181edc5837205bbeb374ed72eab`. Bootstrap, beide Modulschutzverträge und geschütztes Referenzpaar gelesen.

Der sichtbare zusätzliche Rahmen im Betreiberbild ist der rechteckige Tastatur-Fokusindikator des Schließen-Buttons. Er gehört nicht zum originalen runden Gold-X. Die Korrektur entfernt bei allen bekannten Schließen-Einstiegen zusätzliche Button-Border, Outline, Hintergrund, Inset-/Boxschatten und mobilen Tap-Hintergrund, einschließlich Hover/Fokus/Pressed. Die Grafik selbst bleibt unverändert. Tastaturfokus bleibt über direkte Aufhellung der Grafik erkennbar; keine neue Rahmenlinie und kein Rechteck.

Betroffen: gemeinsame Settings-/Premium-UI, MA-Dialoge und Quellenstatus; Risiken sind CSS-Spezifität, später geladene lokale Styles, Fokus- und Touchbedienung. Geschlossene Eye-Zustände, Info-, Minimize-, Dock-/Diagnoseschaltflächen werden nicht als Schließen behandelt. Keine Änderungen an Daten, ACL, Wetter- oder Kartenlogik; keine PROD-/FINAL-Änderung und keine neue Referenzfreigabe.

## Umsetzung und lokale Prüfungen

Die gemeinsame Regel `FRAMELESS_CLOSE_STYLES` in `premium-ui.js` benennt ausschließlich tatsächliche Close-Controls. Identische, markierte CSS-Fragmente sichern auch unabhängig montierte MA-/Quellenfenster sowie die normale Settings-Shell ab. `!important` mit ausreichender Spezifität verhindert, dass nachgeladene Fokus-/Pressed-Regeln wieder eine sichtbare Box erzeugen. Info-/Minimize-Buttons und die lediglich gleich benannten Dock-/Diagnosecontrols bleiben ausgenommen. Die Aura-Referenz wurde für die gemeinsame Legend-Close-Darstellung gelesen; Ringprojektion, Slot-/Pointer-Identität, Geometrie, Persistenz und Wetterlogik bleiben unverändert.

Die bestehenden 38 gezielten JavaScript-Aufrufe und die native Frontend-Registrierung (4/4) bestanden. Zusätzlich prüfen die erweiterten echten Chromium-Abläufe an 1440×1000, 1024×768, 390×844 und 740×360 jeweils die berechneten Stile der Schließen-Schaltflächen: `border-width:0`, `outline:none`, `box-shadow:none`, transparenter Hintergrund und kein Hintergrundbild – im Ausgangszustand, nach tatsächlichem Tab-Fokus, bei Hover, tatsächlichem Pointer-Down und den bestehenden Pressed-Datasets. Eine direkte Grafikaufhellung kennzeichnet den Tastaturfokus. Standortverwaltung, Details, Unterfenster, Umbenennen, GeoPoint, Overview/Create und beide Quellenfenster wurden durchlaufen; die bestehenden Navigations-/Datenaktionsprüfungen bleiben erhalten. HA-/Vault-Antworten sind im Browsertest simuliert, keine Hardwareabnahme.

Der Pressed-Test reproduzierte zunächst eine stärkere Quellenfensterregel mit Inset-Schatten. Nach gezielter Erhöhung der Close-Regel-Spezifität bestehen alle Zustandsprüfungen. Der Quelldiff-Isolationsschutz nimmt ausschließlich die markierten, ausdrücklich angeforderten Close-CSS-Fragmente und ihre Deklaration vom Vergleich aus; alle übrigen unabhängigen Funktionskörper bleiben geschützt.

Nachweise: [Quellenfenster mit echtem Tastaturfokus ohne Rechteck](evidence/gr-ma038/weather-router-keyboard-focus.png), [Umbenennen auf Mobilgröße](evidence/gr-ma038/mobile-rename.png), [vier Viewports](evidence/gr-ma038/chromium-results.json).

DEV-Ziel **4.14.38**, HA **0.25.224**, Runtime `41438r1`, Modulset `E414-38A1`. Commit-, CI- und Paketnachweise werden nach dem Push ergänzt.
