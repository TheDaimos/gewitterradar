# Premium Compact B+ — P4 Inline-Controls und kompakte Querformatansicht

2027-01-02. Aufbau auf P3 **b9fea8877ebbbeea7a33276609cd11c56e731d2c**. Neuer zusammenhängender installierbarer Zwischenmeilenstein **4.14.89 DEV / HA 0.25.275 / 41489r1 / E414-89A1**. P5–P8 bleiben offen. Kein Deployment.

## Tatsächlich umgesetzt

- MA-lokale metallische Dropdowns, erkennbare Labels, primäres Übernehmen und sekundäres Verwerfen. Seltenere Erfassung-/Transfer-Werkzeuge über vorhandene Übersicht/Sidebar, statt doppelter dauerhaft großer Listenbuttons.
- Inline „Tracker & Quelle“: reale Blitzortung-Locations und serverklassifizierte Tracker. Nur bei geändertem Entwurf erscheinen Übernehmen/Verwerfen. Verwerfen schreibt nicht. Filter beeinflussen ausschließlich das Angebot; bestätigte ausgefilterte Referenzen bleiben sichtbar. Profilfilter wird erst nach erfolgreichem Vault-flush als bestätigt gemeldet.
- Übernehmen öffnet die vorhandene Premium-Bestätigung, nennt den **gemeinsamen Geltungsbereich für alle verwendenden Profile/Orte** und gegebenenfalls die Umstellung einer festen Koordinaten-Referenz. Danach genau der bestehende serverautorisierte `gewitterradar/blitzortung_assign` mit erwartetem bisherigen Wert. Erfolg erst bei saved:true **und** passendem erneuten Quellenabruf. Bei Fehler bleibt der letzte bestätigte Wert mit verständlichem Fehlerhinweis; keine internen IDs im Normaltext.
- Inline Home Assistant: vorhandene Standort-Entitäten und der mittlerweile ebenfalls vorhandene unabhängige Event-Opt-in bleiben erhalten. Dauerhafte Sichtbarkeits-/Rechtehinweise, zusätzliche Bestätigung beim Einschalten. Recorderhinweise/YAML einklappbar. Keine Dateiänderung in HA. Beide Schalter während einer Änderung gemeinsam gesperrt, neue gemeinsame Revision erneut gelesen. Kein falscher Erfolg bei fehlender Bestätigung.
- Derselbe HA-Renderer bleibt auch im bisherigen eigenständigen Einstieg verwendbar. Inline wird kein weiteres Modal erzeugt. Lifecycle stoppt Loader und ignoriert verspätete Antworten; MA-Kontext prüft Benutzer, Profil und Lebenszeit vor/nach Requests. Datenoperationen bleiben die bisherigen Ports/Verträge.
- Profilkopie eindeutig „Quellprofil – Von diesem Profil kopieren“ und „Zielprofil – In dieses Profil übernehmen“. Berechtigungssemantik/Preview/Bestätigungen unverändert.
- Reale CI-Regression bei **740×360** behoben: bisher verdeckten Werkzeuge/Footer Zeilenaktionen. Dasselbe mobile Listen-/Detailmodell gilt jetzt auch bei geringer Höhe bis 1000px Breite. Tabs neben Zurück, kompakte Werkzeugverteilung, eigene begrenzte Detailscrollfläche. Keine zusätzliche Navigationsebene. Suche bleibt im Querformat erreichbar.

## Präzisierung der P0/P3-Vertragsbewertung

`location-port.js/listBlitzortungInventory` und das alte `tracker-settings.js` sind tatsächlich rein diagnostisch; es gibt **keine eigene Trackerbindung je SQLite-Standort**. Die weitere Prüfung des geschützten Quellenfensters zeigte aber den bereits vorhandenen **gemeinsamen** Zuweisungsvertrag in `__init__.py` (`gewitterradar/blitzortung_assign`, Adminprüfung, CAS/stale_binding, Zählerzugehörigkeit, Reload/Rollback). Dieser wird wiederverwendet, ohne Backendänderung und ohne den gemeinsamen Geltungsbereich als lokale Standortzuordnung auszugeben. Die vorherige pauschale Formulierung „kein persistenter Tracker-Wechselvertrag“ ist deshalb zu eng und gilt nur für die SQLite-Standortbindung. Filter senden niemals diesen Aufruf.

## Prüfungen

- `node --test tests/test_bplus_context.mjs tests/test_bplus_location.mjs tests/test_bplus_navigation.mjs tests/test_ma039_filters_profiles.mjs`: **10/10 PASS**. Kontextwechsel/verspätete Antwort, DB-Mode-Gate, Admin/erwartete Referenz/Bestätigung, Filter, Status und Genauigkeit.
- `python -m unittest discover -s tests -p test_ma033_blitzortung_binding.py -v`: **9/9 isolierte Backend-Vertragstests PASS** einschließlich Admin, alte Referenz, unzulässiger/unverfügbarer Tracker, Zählerzugehörigkeit, Sensorumbenennung und Rollback. Kein nativer HA-/VM109-Test daraus ableiten.
- Produktions-DOM `node scripts/test-bplus-navigation-browser.cjs --p4`: **56 Prüfungen / sechs Viewports PASS**, zusätzlich Inline-Opt-ins, abgebrochene/ausstehende/bestätigte Speicherung, Fehler-Rücklesen, keine automatische Quellenzuordnung, Premium-Bestätigung, Filterpersistenz, mobile Scrollfläche und echte Querformat-Hitbox. Synthetische HA-Antworten, externe Tiles blockiert.
- Bestehender Playwright-Lauf `test-ma-036-browser.cjs` bei **740×360 PASS**, genau das zuvor rote Querformat. Archivgruppe im Test bewusst öffnen, bevor ein entfernter Eintrag angeklickt wird. Kein Force-Klick zur Umgehung von Clipping.
- Deterministischer vollständiger Frontend-Build einschließlich negativer Fail-closed-Proben PASS; vier Frontend-Registrationstests und vorhandene Manager-/Geo-Navigation PASS; MA-021/034/037/038 PASS; Schutzguard **180/180 PASS**.
- Lokale native Entity-/Event-Tests können mangels installiertem Home Assistant nicht importiert werden. Diese Fälle gehören in die Remote-HA-Suite auf dem endgültigen Paket-SHA; nicht als lokal bestanden ausgegeben.

## Schutz / verbleibende Abnahme

Keine Änderung des allgemeinen Konfigurationsmenüs in Gestaltung, Struktur oder Logik. Dessen einzige Ausnahme bleibt die technische MA-Importquery, jetzt 41489r1. Der Guard erlaubt exakt 41488r1/41489r1 für diese MA-Querys und vergleicht weiterhin mit den ursprünglichen 180 Quellhashes. Alle übrigen UI-/Weather-/Map-/Fullscreen-/Backendquellen erhalten. Nur MA nutzt die bestehenden gemeinsamen APIs.

Keine neuen Backendkommandos, kein Schema, keine Datenbereinigung/Installation/FINAL. Noch kein Ende-zu-Ende-Abschluss; vollständige CI/Mehrgeräteprüfung und DEV-Paketlieferung in P8. Screenshots unter `docs/bplus-evidence/p4/` zeigen ausschließlich synthetische Daten. P5 als nächstes: Erfassung/Versand, kompakte Statistik mit voller Ansicht/Zurück und echte Chart-Zeitachse samt Lücken.
