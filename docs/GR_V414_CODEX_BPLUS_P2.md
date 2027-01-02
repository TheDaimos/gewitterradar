# Premium Compact B+ — P2 Standortliste

2027-01-02. Aufbau auf P1 b01e2c56a97ebd205cdd7150c1945987f37cb7e3 und CI-Identitätskorrektur bca49231405dd4cb24a2c56505167e68649ecd1e.

## Umsetzung

- Kompakte echte Managerzeilen mit Auswahl, gekürztem Namen/Tooltip, einem textlich erläuterten Status, Original-Premium-Fadenkreuz und Ellipse. Keine Koordinaten, Schriftrolle oder Eye in Listenzeilen. Stabile UID bleibt intern Auswahlgrundlage. Doppelte Namen: tatsächliche Region, ansonsten stabile verständliche Nummerierung.
- Fadenkreuz nutzt unverändert den bisherigen Hauptkarten-Callback. Asset ist bytegleich aus V407_COORDINATE_TARGET_TAB_ICON übernommen: SHA256 0f6b6fee23f7a19d43cf6013449cc8af9970da4cc7f5225c70261ebb02f86ae9. Keine Neugestaltung der Quelle.
- Kontext genau Umbenennen / Überwachung / Aus meinem Profil entfernen. Desktop am Anker, Smartphone Sheet im vorhandenen Premium-Portal. Escape, Außenklick und Fokus-Rückgabe; keine Scroll-Clipping-Abhängigkeit, Cleanup bei Schließen/Neurender.
- Entfernen verwendet denselben bestätigungspflichtigen Archive-Port. Nur eigene Profilzuordnung, keine globale Orts-/Historienlöschung. Bereits entfernte Einträge und vorhandene Mehrfach-Wiederherstellung bleiben erreichbar. Legacy/Migration schreiben nicht.
- Grün nur bei nachgewiesener Abdeckung, verfügbarer Quelle und capture_state ready. Off grau, Pause blaugrau, unbekannt neutral, Einschränkung bernstein, tatsächlicher Quellen-/Speicherfehler rot. session_state uncertain ist keine lückenlose Beobachtung. Null Blitze ist kein Quellenbeweis.

## Nachweise

- `node --test tests/test_bplus_location.mjs tests/test_bplus_navigation.mjs tests/test_ma023_batch_location.mjs`: 5/5 PASS.
- `python -m unittest discover -s tests -p test_ma_consumer.py -v`: fünf reale SQLite-Tests PASS.
- Produktions-DOM-Browser: `node scripts/test-bplus-navigation-browser.cjs --p2` → 33 Prüfungen / sechs Viewports PASS. Prüft echte bestehende Rename-/Monitoringfenster, abgebrochene und bestätigte Archivierung, wiederauffindbare entfernte Einträge, Hauptkarten-Callback, Sheet/Focus/Escape. Synthetische Daten/Callbacks, keine HA-Verbindung oder Geräteabnahme.
- Deterministischer Frontend-Build PASS; vorhandene MA-031/041/039-Tests PASS; Schutzguard 180/180 PASS.
- Bilder reproduzierbar `.bplus-work/p2-browser/{desktop-list,phone-actions}.png`, ausgewählte Nachweise im Unterverzeichnis `docs/bplus-evidence/p2/`.

## CI-Arbeit und Grenzen

P1 Remote-CI identifizierte zusätzlich fehlende explizite Zulassung des vorhandenen silbernen Back-Assets für den MA-Verbraucher und generische Close-Tests, die neue Hilfsmodule fälschlich als eigenständige Fenster behandelten. Exakte Verbraucherzulassung ergänzt, Close-Gates behalten; Hilfsmodule ohne eigenes Close-X aus deren Fensterliste ausgenommen. Zweiter Identitätstest auf B+-NOT-FINAL/Installationsverbot angepasst. Keine Produkt-Schutzprüfung deaktiviert.

Historische Browserprüfungen müssen den neuen zentralen Einstieg verwenden; noch bestehende Erwartungen an Listen-Copy/Eye werden in P3/P8 auf den neuen genehmigten Vertrag umgestellt, nicht durch alte Produktbedienung erfüllt. Daher keine pauschal grüne Gesamt-CI behauptet. Lokales vollständiges pytest mangels pytest_homeassistant_custom_component nicht ausführbar; native Remote-HA-Suite auf bca49231 hatte 416 PASS, einen neuen Asset-Verbraucher-Gatefehler (hier korrigiert), einen Skip und 89 Subtests. Neue End-SHA erneut remote prüfen.

P3 als nächstes: echte Hero-Karte, exakte anklickbare Koordinaten ohne Schriftrolle, Betriebsstatus im Detail statt Konfiguration als Bereitschaft auszugeben.
