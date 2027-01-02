# Premium Compact B+ — P3 Detail-Hero und präzise Koordinaten

2027-01-02. Aufbau auf P2 **722add21196bc4982e7c6c905934d74ff26a4350**. Produktidentität bleibt für diesen Paketfortschritt 4.14.88 DEV / HA 0.25.274; kein separater Versionssprung pro UI-Schritt.

## Umsetzung

Echte vorhandene OSM-Tileplanung des ausgewählten Datensatzes als größere Hero-Fläche, keine zweite Map Engine. Dunkles Kontrast-Overlay und Fade in die Panel-Grundfarbe. Name in Zeile 1, echter Consumer-Status und rechts Koordinaten in Zeile 2; schmal responsive umgebrochen. Keine separate Koordinaten-/Statusplatte oder Schriftrolle. Vollständige Namen im Titel/Tooltip erreichbar.

Koordinatentext ist die Kopierfläche (Touch, Tastatur, aria-label). Kopiert die tatsächliche numerische Genauigkeit als LAT, LON ohne feste Rundung, Gradzeichen, Gruppierung oder Exponentialnotation. Erfolg erst nach Clipboard-Bestätigung; HTTP-Fallback und Fehlerweg erhalten. Währenddessen aria-busy, Doppelaktionen unterdrückt. Kein nachträglich gestarteter Feedbacktimer nach Unmount. Tile-Callbacks verworfener Größen/geschlossener Fenster dürfen die neue Darstellung nicht ändern; vorhandener Observer-Cleanup bleibt erhalten.

Status kommt aus Consumer-Daten. Ein Konfigurationsfeld oder ein nicht pausierter Standort ist kein Bereitschaftsnachweis. Zusätzliche Konfigurationswerte bleiben in den bestehenden technischen Details erreichbar. Alle bisherigen fachlichen Funktionen erhalten.

## Tatsächliche Prüfungen

- `node --test tests/test_bplus_location.mjs tests/test_bplus_navigation.mjs`: 5/5 PASS, inklusive hoher Präzision, negativen/Null-/sehr kleinen Dezimalwerten und Statuslogik.
- `node scripts/test-bplus-navigation-browser.cjs --p3`: **40 Prüfungen / sechs Viewports PASS**. Produktions-DOM mit synthetischen HA-Callbacks, blockierten externen Tiles; verzögerte Clipboard-Antwort, Verweigerung, Fallback, echte Fehleranzeige, mobiler Hero und vorherige Navigation/Listentests. Kein echter HA-/Gerätenachweis.
- Bestehende MA-021/MA-034-Verträge auf B+-Tap-to-copy angepasst und bestanden; Originalvalidierung/HTTP-Fallback/Revisions-/Modalprüfungen erhalten.
- Bestehender Playwright-Produktionslauf `test-ma-036-browser.cjs`, Viewport 1440×1000 PASS. `test-ma-044-mobile-atlas.cjs` bei 390×844 mit Touch-Simulation PASS. `test-ma-045-premium-polish.cjs` bei 390×844 sowie den zusätzlich immer ausgeführten historischen Portal-/nativen Dialogfällen PASS. Neue Navigation, Kopie und profilbezogenes Entfernen ersetzen explizit alte Listen-Copy-/Eye-Erwartungen. Keine Testfälle übersprungen, breiter Mehrgrößenlauf bleibt P8.
- Playwright nur in `.bplus-work/browser-deps` installiert. Ausführung mit lokalem Edge außerhalb der Sandbox, weil dessen Playwright-Pipe dort mit Zugriff verweigert beendet wurde. Keine Veränderung der Produktabhängigkeiten.

Bilder `docs/bplus-evidence/p3/`: synthetische Daten, Tile-Nichtverfügbarkeit ausdrücklich erkennbar. Sie beweisen Layout/Fehlerpfad, nicht Live-Kartenabdeckung. P4 als nächstes: MA-lokale Controls, Inline HA-Entitäten und Quellenkarte. Ein persistenter Tracker-Wechsel ist im bestehenden Backend nicht verfügbar; keine Speicherfunktion erfinden.
