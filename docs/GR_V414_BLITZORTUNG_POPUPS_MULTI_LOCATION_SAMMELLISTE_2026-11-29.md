# GewitterRadar V4.14 — Sammelliste: Blitzortung-Statusfenster, Trackeranlage und Mehrstandort-Zuordnung

Datum: 29.11.2026 · Branch: `feature/v4.14-monitored-areas`
Status: **Anforderungen aufgenommen – nicht als implementiert oder getestet ausweisen.** Es gilt weiter der vom Betreiber gewünschte Sammelmodus. Die bestehende V4.14.33 DEV bleibt bis zur ausdrücklichen Umsetzungsfreigabe unverändert.

## Sichtbefund und UI-Vertrag

Referenz: Betreiber-Screenshot des Popups „Blitzortung.org · Status“ vom 29.11.2026 und derselbe Fehler beim WeatherRouter-Popup.

1. **Dialog-Layer:** Beim Klick öffnen beide Popups technisch bereits; sie liegen visuell **hinter** der GewitterRadar-Einstellungsansicht. Korrektur ist deshalb das Portal-/Stacking-Context-/Overlay-/Modal-Fokus-Management, nicht primär das Click-Binding. Beide Quellen-Popups müssen *vor* der Einstellungsansicht erscheinen; vorhandene Settings-Zustände bleiben erhalten. Backdrop, Fokusführung, ESC und iPad/Android/Desktop überprüfen, keine Click-throughs.
2. **Navigation:** Chevron **Zurück** links im Popup-Header nach dem vorhandenen GR-Einstellungsprinzip (Text/Chevron bilden die unsichtbare, großflächige Klickfläche). Premium-Close-X rechts bleibt. Zurück führt exakt in die vorherige Wetterdatenansicht, nicht zur Hauptkarte.
3. **Rahmen/Optik:** hochwertiger **metallisch-goldener Premium-Rahmen**, analog GewitterRadar-Einstellungen, kein einfacher flacher Goldstrich. Saubere Skalierung der Dialoggröße, feststehender Header, internes Scrollen des Inhalts, Footer/Schaltflächen bleiben erreichbar.
4. **Statusfarben:** gültiger vorhandener, aufgelöster und verknüpfter Tracker wird **grün** beschriftet bzw. mit dezent grünem Status dargestellt. Warnung gelb, fehlend/fehlerhaft rot. Grün niemals allein aus „Entity existiert“ ableiten: Zuordnung und Koordinaten-Verfügbarkeit getrennt verifizieren. Sensor empfangsbereit != nachgewiesene Blitzortung-Verbindung; das Popup muss diese Zustände differenzieren.

## Trackeranlage und Mehrstandort-Verwaltung

5. **Ersteinrichtung:** Falls kein geeigneter GR-Referenztracker gefunden wird, **Tracker automatisch anlegen** anbieten. Vor *jeder* solchen Erstellung ein verständliches Bestätigungs-Popup: „Darf GewitterRadar den Tracker `device_tracker.gewitterradar` anlegen?“ Den generierten/effektiven HA-Entity-Namen nach Erstellung anzeigen; mögliche Umbenennung oder Suffix durch HA respektieren. Ein existierender gültiger Tracker wird niemals dupliziert.
6. **Weitere Standorte:** Für jede relevante, vom Benutzer ausgewählte Blitzortung-Location einen **eigenen GR-verwalteten Tracker erstellen, auswählen, reparieren oder neu zuordnen** können. Bevorzugte Namenskonvention `device_tracker.gewitterradar_<location_slug>` (z. B. `device_tracker.gewitterradar_hamburg`), alternativ vom Betreiber `device_tracker.gr_<location_slug>` genannt. Einheitlich `gewitterradar_<location_slug>` empfehlen, weil selbsterklärend. Kollisionen, Sonderzeichen und Slugs mit gleichen Ortsnamen sauber behandeln. Der Ortsname ist ein Vorschlag, **nicht** der persistente Schlüssel; stabile Registry-ID / GR-Standort-ID / HA-Instanz berücksichtigen. Keine stillen Entitätserzeugungen ohne Zustimmung.
7. **Per-Location-Zuordnung:** Pro ausgewählter Blitzortung-Location und GR-Standort die referenzierte Tracker-Entity **hinterlegen und nachträglich ändern**. Bestehende Bindungen übernehmen, wenn korrekt; nur den ausdrücklich gewählten Datensatz ändern. Persistenz von Browser/iPad/Android unabhängig im HA-Backend, bei späteren HA-Area-/Entity-Umbenennungen über stabile IDs rekonstruierbar. Der neue pro-Standort-Vertrag darf den bisherigen V4.14.33-Stand (ein installationsweiter GR-Counter) nicht stillschweigend beschädigen: additive Migration mit Fallback.
8. **Blitzzähler je Location:** Gegenprobe mit dem Blitzortung-Quellcode (mrk-its/homeassistant-blitzortung): die Integration stellt einen **CounterSensor** in `sensor.py` als Sensor *des jeweiligen ConfigEntry* bereit und richtet seine Sensorplattform über `async_forward_entry_setups` ein. Daher **keinen künstlichen GewitterRadar-Counter erzeugen**, solange Blitzortung den zugehörigen Sensor bereitstellt. Nach Einrichtung / Reload den Counter der gewählten Blitzortung-Location über ihre ConfigEntry-Entity-Registry entdecken, automatisch zuordnen, mit tatsächlicher Entity-ID und stabilem Registry-Schlüssel speichern und Änderungen **manuell erlauben**. Wenn kein Sensor erscheint: klaren Status + Refresh/Diagnose anbieten, aber keine erfolgreiche Anlage vortäuschen.
9. **Rollen und Datenschutz:** automatische Trackeranlage und Änderungen am fremden Blitzortung-ConfigEntry ausschließlich nach bewusster Admin-Bestätigung, Backend-Validierung, Vergleichen vor Aktualisierung und Rollback bei Fehlern. Keine direkten `.storage`-Eingriffe oder unautorisierte Drittintegrationsänderungen. Andere Profile können ihren Status lesen, aber nicht unautorisiert ändern; Zuordnung HA-/Cluster-übergreifend nicht verwechseln.
10. **Leere/fehlerhafte Zustände:** fehlende Blitzortung-Integration, mehrfache Blitzortung-Locations, nicht verfügbarer Tracker, unbekannte Koordinaten, fehlender Zähler, umbenannter oder deaktivierter Counter, nicht autorisierter Benutzer, Reload-Fehler, Konflikt bei paralleler Änderung und Offline-Fälle explizit behandeln.

## Zielbild für das Popup

- Kopf: **Blitzortung.org · Status**, zurück-Chevron links, Premium-Close-X rechts.
- Statuskompaktbereich: Home Assistant, Blitzortung vorhanden / verbunden / eventseitig unbekannt, Anzahl Locations, letzter Prüfzeitpunkt.
- Pro Location klar sichtbare Zuordnung mit Aktionsschaltfläche **Tracker wählen**, **Tracker erstellen** (falls nötig), **Zuordnung speichern**; Counter automatisch erkannt mit optionaler Auswahl **Blitzzähler ändern**. Gültige Tracker grün.
- WeatherRouter erhält dieselbe Dialog-Ebene, Chevron-Navigation und Premium-Rahmung, aber ohne trackerbezogene Erzeugungslogik.
- Frühere Schaltflächen `Status aktualisieren` und `Tracker & Blitzortung prüfen` weiter nutzbar oder sinnvoll in die Hauptbedienung integriert, nicht verdeckt.

## Verifikations- und Abnahmebedingungen

- Popup erscheint *vor* Wetterdaten, Back-Pfeil zeigt korrekt zurück, Fenster ist auf iPad/Android/Desktop vollständig bedienbar.
- Kein Tracker vorhanden: Admin sieht explizite Create-Anfrage; Abbruch verändert nichts; Zustimmung erzeugt genau eine funktionsfähige native `device_tracker`-Entität mit stabiler Registry-ID und gültigen Koordinaten.
- Mindestens zwei Blitzortung-Entries mit verschiedenen Orten: jeder Entry erhält den korrekten Tracker und seinen Counter, einschließlich Neustart, Profilwechsel und HA-Area-Umbenennung.
- Automatisch erkannter Counter wird korrekt der passenden Blitzortung-Location zugeordnet; manuelles Rebinding erlaubt. Fehlende Counter lösen **keine erfundenen Sensoren** aus.
- Der aktuelle V4.14.33-Mechanismus für die einzelne Referenz- und Zählerbindung bleibt regressionsfrei; gesondert absichern.
- Echte HA-DEV VM109 Installation, Tests und Backout; keine öffentliche DEV-Freigabe/FINAL-Version ohne Betreiberabnahme.

## Technische IST-Grenzen, anhand Quellcode geprüft

- Derzeitiges Wetterquellen-Popup wird im `ShadowRoot` / optional `map-fullscreen-dialog` eingefügt: `frontend/modules/weather/consumer-client.js`; ein hoher `z-index` löst verschachtelte Stacking-Contexts nicht automatisch.
- Der native GR-`device_tracker` in `custom_components/gewitterradar/device_tracker.py` registriert bisher **genau einen** `GewitterradarReferenceTracker` pro GR-ConfigEntry. Er benötigt für mehrere Standorte eine echte Erweiterung der Plattform/Entity-Erzeugung, nicht bloß eine neue Checkbox im Frontend.
- `custom_components/gewitterradar/monitored_areas/blitzortung_inventory.py` liest fremde Entry-Sensoren und zeigt `counters` an, erstellt sie nicht.
- V4.14.33 kann einen gewählten Blitzortung-Entry reparieren und speichert dessen Counter **installationsweit** über die Registry-ID in der GR-ConfigEntry. Eine **pro-Location-Persistenz** ist damit noch nicht implementiert.
- Die Quell-Integration `mrk-its/homeassistant-blitzortung` stellt den Blitzzähler über ihre Sensorplattform/CounterSensor bereit. Dies ist fachlich vom GR-Referenztracker zu trennen.

**Arbeitsmodus:** Anforderungen bleiben in dieser Sammelliste, bis der Betreiber mit „umsetzen“, „leg los“ o. Ä. die Implementierung freigibt. Nicht als neue DEV-Version ausgeben.

## Verknüpfte UI-Sammellisten

- [Standortdetails: Premium-Funktionskacheln, kompakte Unterfenster, Chevron-Zurück, Schriftrollen-Kopiericon und Tast-/Klick-Feedback](GR_V414_STANDORTDETAILS_UI_FEINSCHLIFF_SAMMELLISTE_2026-11-29.md) – Betreiber-Screenshots vom 29.11.2026; getrennt von der Blitzortung-Backend-Reparatur gesammelt, bislang nicht implementiert.
