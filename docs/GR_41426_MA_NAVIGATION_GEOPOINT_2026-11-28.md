# GewitterRadar V4.14.26 DEV – Standort-Navigation und GeoPoint-Fenster

Datum 28.11.2026 · Branch `feature/v4.14-monitored-areas`. **DEV, kein FINAL.**

## Betreiberbefund V4.14.25
Android-Screenshots zeigen funktionierende SQLite-Standortverwaltung mit 39 aktiven Orten, Standort-Sichtfenster, Standortdetails, korrekter Kurzbezeichnung `GeoPoint`. Betreiber fordert die bereits im normalen GR-Einstellungsmenü vorhandene **Zurück-Navigation** mit goldenem Chevron, transparentem Interaktionsbereich statt dekorativem sichtbarem Button. Bei `GeoPoint` erscheint trotz Klick kein sichtbares Informationsfenster.

## Umsetzung
- **Zurück**: Im Standortverwaltungs-Hauptdialog führt es zum dahinterliegenden GewitterRadar; im Standort-Sichtfenster und bei der Neuanlage zurück zur Standortverwaltung; im Standortdetail zur Standortverwaltung. Premium-Schließen-X bleibt separat vorhanden.
- Gestaltung analog GR Einstellungen: goldener, nach links gerichteter Chevron und Schriftzug, ganze Zeile als unsichtbarer Button mit Tastaturfokus/44-px-Mindesthöhe. Im Standortdetail steht die Navigation **außerhalb** des scrollbaren Detailbereichs.
- **GeoPoint sichtbares Resultat**: Der vorhandene `weather.temperature-display`-Inspector wird über die unveränderte Methode `_weatherTemperatureOpenGeoPointAt` aufgerufen. Da der originale Ausgabebereich `weather-temperature-point` innerhalb `map-card` liegt und auf Android durch Standortdialoge/Fullscreen überdeckt sein kann, übernimmt `geopoint-window.js` **ausschließlich die tatsächlich gerenderten Strong/P-Felder** in ein sichtbares Premium-Fenster über den Standortebenen. Ursprungs-Panel wird nur als doppelte optische Anzeige versteckt. Auf `Zurück` im GeoPoint-Fenster wird wieder das Standortdetail beziehungsweise Standort-Sichtfenster sichtbar.
- Fehlende Wetterdaten werden vom bestehenden Provider als `unavailable` oder Quell-Fehler gemeldet, **nicht** synthetisch ergänzt. Kein Trackerwechsel, keine automatische Temperaturaktivierung, keine Kartennavigation und keine SQLite-/HA-Konfigurationsmutation.
- Die Zugriffskontrolle für Standortprofildaten und die bestehende WeatherRouter-/Provider-Isolation bleibt unverändert. GeoPoint-Fenster wird nur nach erfolgreichem autorisierten Aufruf angezeigt.

## Technik
Neue Version `4.14.26`, Runtime `41426r1`, ModuleSet `E414-26A1`, HA Integration `0.25.212`. Zusätzlich: Tests `test_ma026_navigation_geopoint.mjs`, aktualisierter MA-021-GeoPoint-Vertrag, neues Modul im Frontend-Inventar, synchronisierte Mirror-/DRA-Versionen. Erforderliche Gates: V4.14.26-DEV-Build, MA-V9, Home Assistant Runtime, Shared Frontend und Hi-Res auf dem tatsächlich gelieferten Build-SHA.

## Noch offen
DRA-Installation ausschließlich auf DEV VM109 nach Snapshot/Branch-/Vorschaukontrolle. Betreiber T2: GeoPoint mit/ohne aktive Wetterprovider, Standortdetails → GeoPoint → Zurück und Sichtfenster → GeoPoint → Zurück auf Android; anschließend iPad/Desktop. Bestehende 43 SQLite-Orte, PROD VM101 und WeatherRouter bleiben unberührt.

## Betreiberkorrektur 28.11.2026 nach Android-T2
- V4.14.26-Screenshots: GeoPoint-Inspector-Chevron funktioniert und bleibt unverändert.
- Im Standort-Sichtfenster war die vorhandene Navigation auf Android nicht sichtbar: Back-Zeile direkt zwischen fixiertem Header und Toolbar mit erzwungenem transparentem Inline-Flex, 44 px Touchfläche und ohne Button-Chrome.
- Im Standortdetail war Zurück als vollbreiter grauer Button sichtbar: eigener flexibler Navigationsstreifen mit linkem Gold-Chevron und Status-Badge rechts daneben. Der Status wurde aus dem Titelkopf in diesen Streifen versetzt; keine Veränderung an Daten/SQLite.
- Änderungen synchronisiert in `frontend/`, `custom_components/gewitterradar/frontend/` und `dashboard/dist/`; Regressionstest `tests/test_ma026_navigation_geopoint.mjs` entsprechend ergänzt.
- Reiner Quellcode-Fix auf dem Feature-Branch; **keine Behauptung über DRA-Bereitstellung oder installierten DEV-Build** ohne gesonderte Build-Verifikation.

## Build-Gate-Korrektur
Der bestehende Sticky-Dialog-Regressionstest prüfte noch die alte DOM-Reihenfolge `heading, detailBack, content`. Nach der Betreiberkorrektur gilt `heading, navigation, content` mit Chevron und Status nebeneinander; der Test wurde entsprechend aktualisiert. Der versionsgebundene Build-Workflow wird über diese Dokuänderung erneut ausgelöst. Auslieferung erst nach grünem Gate.

## V4.14.27 DEV – DRA-Kandidat für Navigationskorrektur
Auf Basis der nachgebesserten Android-Navigation wird ein eigenständiger neuer Kandidat aufgebaut: `4.14.27` / `V4.14.27 DEV` / `V4.14.27-DEV-2026-11-28`, Runtime `41427r1`, ModuleSet `E414-27A1`, native HA-Integration `0.25.213`. Cache-Revisionen wurden für das native Panel, das Karten-Frontend und das Standortverwaltungsmodul aktualisiert. Der vorhandene DRA-Vertrag bleibt unverändert: **Branch `feature/v4.14-monitored-areas` explizit wählen**, keine Promotion nach `deploy/dev`, kein öffentliches DEV-Release, kein Tag. Installation ausschließlich auf DEV VM109 nach Snapshot und positiv geprüften CI-Gates auf dem exakten Liefer-SHA. Die bereits funktionierende GeoPoint-Rücknavigation und SQLite-Daten werden nicht verändert.

- V4.14.27-Gate: MA-023-Testimport für den neuen Cache-Schlüssel `41427r1` aktualisiert; erneuter exakter Build-/CI-Durchlauf.

## Betreiberkorrektur 28.11.2026 · Standortverwaltung als oberste Ebene
Die Standortverwaltung besitzt bereits das Premium-Schließen-X und benötigt auf der obersten Dialogebene **keine zusätzliche Zurück-Navigation**. Der zusätzliche, auf Android sichtbare Zurück-Steuerbereich wird vollständig aus dem DOM entfernt, nicht bloß optisch versteckt. Das Schließen-X bleibt alleiniger regulärer Ausgang. Zurück in den Unterfenstern Standort-Sichtfenster, Standortdetails und GeoPoint Inspector bleibt unverändert. Quellmodule und Auslieferungsspiegel wurden synchronisiert; Tests `test_ma026_navigation_geopoint.mjs` und `test_ma_sticky_dialog_layout.mjs` prüfen die neue Kopfstruktur. Dieser nachträgliche Quellcode-Fix benötigt vor DRA-Nutzung einen neuen vollständig verifizierten Cache-/Versionsstand; der bereits installierte V4.14.27-Stand ist davon nicht automatisch aktualisiert.

## MA-022 Admin-Auswahllisten V4.14.28
Das folgende DEV-Build-Gate enthält die lesenden HA-Benutzer- und Vault-Profil-Dropdowns, die admingebundene Backend-Freigabe, einen begrenzten Freigabedialog sowie einen umbruchfesten Footer. Identität: V4.14.28 / `41428r1` / native HA `0.25.214`. Keine Freigabe, Übertragung oder Löschung ohne explizite Operatorbestätigung. Vor DRA-Installationsfreigabe alle Build- und Regessionsprüfungen prüfen.
