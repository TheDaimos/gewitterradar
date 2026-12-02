# V4.14.45 DEV – Mobile Premium Polish und Dialoghierarchie

Ausgang: `6f845c76aec1fe2af5bf954eea5ae09ff59c218f`, GR 4.14.44 DEV / HA 0.25.230, getrackter Baum sauber auf `feature/v4.14-monitored-areas`. Vorhandene unversionierte Arbeitsverzeichnisse bewahren. GR deploy/dev `5798b534dd35f69fc0ba2bf7d8a0d5f0df6b4897`, WR deploy/dev `850c3542a8b3b181edc5837205bbeb374ed72eab` geprüft. Bootstrap, Partner-/Modulschutz und geschütztes Referenzpaar gelesen; V4.14.40-Rückfallstand bleibt geschützt.

Begrenzte Eingriffe: bestehende MA-Modal-Hosts und deren Fokus-/Inert-Lebenszyklus, mobile Listen-/Detaildarstellung, zweizeilige Atlas-Werkzeuge, bestehende Profiloberfläche und gemeinsame MA-Materialstile. Potenziell betroffen sind Fokus, Touch, Popover, Scroll-/Viewportkontexte und Modal-Cleanup; diese werden mit Stacking- und nativen Dialogsituationen geprüft. Backend, SQLite, ACL-/Kopiearchitektur, Ortssuche, Lightning, Wetterrenderer, Eye-Geometrie und Premium-Assets bleiben unverändert. Kein Raster-Neudesign und keine neue Kartenbibliothek. Wind-Langzeitabnahme bleibt ein eigener offener Betreiberprüfpunkt. Keine PROD-/FINAL-Änderung.

## Umsetzung dieser Iteration

GR **4.14.45 DEV / HA 0.25.231**, Runtime `41445r1`, Modulset `E414-45A1`. Die mobile Level-0-Umschaltung, Atlasinteraktionen und Sicherheitsverträge aus V4.14.44 werden weiterverwendet.

Die zuvor unabhängige Hostwahl von Manager, Atlas, Profilen, Geo-Information und Unterfenstern ist durch `mountLocationLayer` zentralisiert. Die nächste Ebene verwendet den aktiven nativen Dialog-/Einstellungs-Host, die vorhandene Stapelhöhe und spätere DOM-Reihenfolge. Der darunterliegende Dialog wird mit `inert` und `aria-hidden` gesperrt; vorhandene Attribute werden beim Zurückkehren wiederhergestellt. Offene Popover werden geschlossen, Rückkehrfokus bleibt erhalten. Das Schließen des Elternfensters entsorgt registrierte Unterfenster einschließlich Viewport-Listenern. Es gibt keine neue pauschale Z-Index-Maximalzahl. Der neue Browsertest reproduziert mit dem unveränderten Ausgangscommit eine kontrollierte Stapelkollision und prüft anschließend die Korrektur, native Top-Layer-Dialoge sowie transformierte Settings-Hosts.

Mobile Standortzeilen besitzen feste Bereiche für Checkbox, Name, Schriftrolle, Kontext und Eye. Aktionsflächen sind jeweils 40×40 CSS-Pixel groß, Namen bleiben in ihrer Spalte und die Zeile etwa 46 Pixel hoch. Originale Assets, Copy-Feedback und reversible Archivierung bleiben bestehen. Die mobile Detailansicht folgt ihrer Inhaltshöhe. Das Standort-Unterfenster erhält lesbare Koordinaten, freistehende Schriftrolle, kleine Statuszeile und kompakte Metallaktionen. Bei der Screenshotprüfung wurde eine durch das Portal entfallene Text-/Buttonvererbung erkannt und explizit wiederhergestellt; auch der HTTP-Clipboard-Fallback verwendet das aktive Fenster.

Die Atlaswerkzeuge bestehen mobil aus genau zwei Zeilen: Suche/Status sowie Plus/Minus/Einpassen/Welt. Der Fit-Button behält seine volle zugängliche Beschriftung. Statusfilter und Profilfelder verwenden die vorhandenen Premium-Chevrons. Gruppenwahl hat einen eigenen begrenzten Listenscroll; Überschrift und Schließen bleiben außerhalb dieses Scrollbereichs. Marker, Gruppierung, Pinch, Pan und stabile Datensatzzuordnung sind unverändert.

A–Z und ausgewählte MA-Aktionen erhalten gemeinsame, lokal begrenzte Platinflächen mit Lichtkanten, Schatten und Hover-/Pressed-/Fokuszuständen. Aktive Filter und Tabs bleiben blau. Keine externe Schrift, kein neues Rasterasset und keine dauernde Animation. Originale Close-X-Varianten bleiben ohne zusätzliche sichtbare Buttonumrahmung; Eye- und Scroll-Assets werden vom Metallstil ausgenommen. Desktop-/iPad-Struktur bleibt bestehen.

Profilnavigation steht vor dem Scrollbereich, mobil als einzeilige Freigaben/Kopieren/Verwaltung mit vollständigen zugänglichen Namen. Profilliste scrollt im begrenzten Inhaltsbereich; der Footer bleibt erreichbar. Die Viewportbindung berücksichtigt Höhe und Versatz des `visualViewport`, Safe Areas und entfernt beim Wechsel auf breite Ansichten nur ihre eigenen Layoutattribute. Autorisierung, Vorschau, Ergänzen/Ersetzen, Bestätigung, letzter Profilzugriff und SQLite-Transaktionen wurden fachlich nicht verändert.

## Tatsächlich ausgeführte Prüfungen

- 41 JavaScript-Verträge erfolgreich, einschließlich Modul-Isolation der 130 unabhängigen Dateien. Wetter-/Lightning-/Providerlogik unterscheidet sich nur durch erforderliche Versions-/Cacheidentitäten.
- 31 lokal ausführbare Python-Prüfprogramme erfolgreich, darunter elf SQLite-Kopie-/Rollback-/Autorisierungsfälle und acht Profilzugriffsprüfungen. Drei native HA-Prüfprogramme benötigen das hier fehlende Paket `homeassistant`; ihre Ausführung ist im bestehenden nativen CI-Gate vorgesehen.
- Neun Settings-Vault-Clienttests erfolgreich; deterministischer vollständiger Frontend-Build samt Negativproben, kanonischer Spiegel-/Hashvergleich und Deploy-Relay-Vertrag erfolgreich.
- Neuer Chromium-Lauf: 360×640, 390×844, 412×915, 430×932, iPad-Viewports 768×1024 und 1024×768 sowie Desktop 1280×800, jeweils DPR 2. Stacking-Reproduktion, Vordergrund-Hit-Test, Eingabesperre, Rückkehrfokus, Keyboard-Fokus, Scroll-/Mehrfachauswahl, kompakte Zeilen, zweizeilige Kartenwerkzeuge, Copy, Profil-Tabs und Footer bei 370px Höhe erfolgreich. Native Dialog-/Settings-Hosts und Eltern-Cleanup zusätzlich erfolgreich.
- Bestehender mobiler Atlaslauf an fünf Viewports erfolgreich: Such-/Alphabet-/Sortierzustand, Listen-/Detailswechsel, Kopie, Bestätigungen, Archivieren/Wiederherstellen, Gruppenwahl, Pinch und Drag ohne versehentliche Auswahl.
- Bestehender kompletter Navigations-/Premium-/Trackerfilterlauf an fünf Desktop-/Tablet-/kurzen Querformat-Viewports erfolgreich. Original-Close-X einschließlich Hover, Fokus und Pressed geprüft.
- Vollständiger Profilablauf: reales Frontend und API-Dienste mit diskbasierter Vault-/SQLite-Persistenz, synthetischer HA-Transport. Verlorene Bestätigung, Wiederholung, Read-after-write, Ersetzen-Bestätigung, letzter Zugriff, veraltete Vorschau und Serverautorisierung erfolgreich.

Das sind automatisierte Chromium-Tests mit synthetischen HA-Antworten, keine physische Android-/iPad-Abnahme. Die verkleinerte Browserfläche prüft die Layoutreaktion auf wenig Platz; sie ersetzt keine echte Android-Tastatur-/Companion-Prüfung. Screenshots und maschinenlesbare Nachweise werden unter `docs/evidence/gr-ma045` abgelegt.

## Offene Betreiberabnahme

Installation/Angebot auf VM109, physische Android-/iPad-Geräte, echte Tastatur/Systemleisten, Live-Lightning und mehrstündige Windnutzung bleiben offen. Der bestehende [Finalisierungs-Testplan](GR_414_PERFORMANCE_FINALIZATION_GATE.md) gilt weiter. Keine neue Betreiberreferenz oder pauschale Leistungsverbesserung wird behauptet.

## Lifecycle-Kurzlauf und sichtbare Ergebnisse

Isolierter Lauf mit tatsächlichem GR-Frontend, Leaflet und SnakeCanvas, synthetischem autorisiertem WR-Windfeld, Headless Chromium, Touch-Viewport 390×844, CPU-Faktor 1, explizite GC vor Speicherpunkten. Keine parallelen Browserbenchmarks. Nach 20 Managerzyklen, 30 Atlaszyklen und vier Rendererwechseln bleiben über alle fünf Messpunkte 75 globale Listener, fünf ResizeObserver, eine rAF-Anforderung sowie Karten-/Canvas-/Intervallzahlen stabil. Simulierte Unsichtbarkeit pausiert die visuellen Frames, Rückkehr startet sie erneut. Windqualität und Hintergrundverarbeitung wurden nicht verändert.

Dauer 68.65 s, gemessene Wind-Zeichnungen 29.09–30.16 FPS, Heap nach GC zuerst/zuletzt 9.44/10.03 MiB. Kein anwachsendes Dialog-Ressourcenleck in diesem Kurzszenario; keine belegte allgemeine Beschleunigung oder physische Wind-Langzeitabnahme. [Rohdaten](evidence/gr-ma045/performance-after.json).

Screenshots: [Liste/A–Z](evidence/gr-ma045/390-list-alphabet.png), [Standortfenster](evidence/gr-ma045/390-location.png), [Atlas/Gruppenwahl](evidence/gr-ma045/390-atlas.png), [Profile/Footer](evidence/gr-ma045/390-profile.png), [Tablet-One-Pager](evidence/gr-ma045/768-one-pager.png). Die Bilder zeigen synthetische Teststandorte. [Neue Browsermatrix](evidence/gr-ma045/premium-browser-results.json), [JavaScript-Verträge](evidence/gr-ma045/node-contracts.json), [Python-Prüfprogramme einschließlich drei lokaler Umgebungsgrenzen](evidence/gr-ma045/python-checks.json).
