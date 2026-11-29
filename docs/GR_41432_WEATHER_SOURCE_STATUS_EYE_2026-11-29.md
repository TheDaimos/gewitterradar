# GewitterRadar V4.14.32 DEV – Eye-Darstellung und Wetterquellen-Statusfenster

Datum: 29.11.2026  
Branch: `feature/v4.14-monitored-areas`  
Status: Quellcode implementiert; GitHub-CI und kanonische Auslieferungsspiegel PASS. DEV VM109 Betreiber-Sichttest noch ausstehend; kein PROD/FINAL.

## Funktionale Änderungen

### Eye · Darstellung

- Die bestehende Wetterdarstellung in **1. Wetterdaten** erhält den Kopf **Eye · Darstellung** mit Settings-Grade-Chevron.
- Der gesamte vorhandene Inhalt wird in einem animierten Grid-Accordion (0fr/1fr, 320 ms) geklappt, ohne die Eventhandler, Slider oder gespeicherten Wetterdarstellungswerte neu zu initialisieren.
- Klick, Tastatur, `aria-expanded`, `aria-controls`, `aria-hidden`, `inert` und `prefers-reduced-motion` sind berücksichtigt.
- Die letzte Auf-/Zu-Entscheidung bleibt während der aktuellen Sitzung erhalten; im Erstzustand ist die Gruppe geschlossen und spart Platz.

### Blitzortung.org / WeatherRouter

- Die bestehenden Statuskarten in der Weather-Engine werden zu zugänglichen **Schaltflächen** (keine neue Datenquelle).
- Beide öffnen ein eigenes Premium-Popup mit aktuellem Status aus den vorhandenen Statusmodellen und passenden Details.
- Blitzortung.org: Home-Assistant-Verbindung, Installations-/Entry-Status, zugeordneter Blitzzähler, Prüfung-Zeitstempel sowie verfügbare Referenztracker mit zustandsbezogener Auswahl zur **Inspektion**.
- WeatherRouter: Home-Assistant- und Consumer-Schnittstellenstatus, Integrationsverfügbarkeit, letzte Prüfung. „Status aktualisieren“ nutzt den bestehenden WeatherRouter-Discovery-Pfad.
- Für Blitzortung löst „Tracker & Blitzortung prüfen“ das **bestehende admin-/SQLite-geschützte** P04-Setup aus. Dort können die aus dem authentifizierten Blitzortung-Inventar stammenden Tracker und Counter einzeln im Dropdown gewählt und deren aktuelle HA-Zustände inspiziert werden.
- **Sicherheitsgrenze:** P04 liefert gegenwärtig eine autorisierte, lesende Inventar- und Diagnoseauswahl. Diese Iteration verändert **weder Blitzortung-ConfigEntries noch GR-SQLite-Bindings**. Eine verbindliche Tracker-Umstellung benötigt einen gesonderten autorisierten Schreib-/Rollbackvertrag. Kein Dropdown täuscht eine gespeicherte Zuordnung vor.

### Regression / Verteilung

- Neuer Test: `tests/test_ma032_weather_source_controls.mjs`, zusätzlich `node --check` für die drei geänderten Module.
- Vorhandene Monitored-Areas- und Weather-Engine-Tests bleiben in der CI, die Feature-Branch-Pipeline synchronisiert `frontend/`, `custom_components/gewitterradar/frontend/` und `dashboard/dist/`.
- Zielidentität: **V4.14.32 DEV**, HA Integration **0.25.218**, Runtime **41432r1**, ModuleSet **E414-32A1**.
- **GitHub-CI PASS:** [MA_V41432_CI_PASS.md](MA_V41432_CI_PASS.md), Run `46248331054`, getesteter SHA `685c6204c25e5207cb536c4c80dd2a0821818e22` (neuer Quellstand V4.14.32). Kein offener V4.14.32-Diagnosefehler dokumentiert.
- **Auslieferungsspiegel PASS:** Die neuesten Versionen von `version.js`, `module-manifest.js`, `modules/weather/display-menu.js`, `modules/weather/consumer-client.js` und `modules/monitored-areas/tracker-settings.js` sind byteidentisch zwischen `frontend`, nativer HA-Integration und Dashboard-Dist.
- **DRA-Bereitstellung:** Git-Branch `feature/v4.14-monitored-areas` explizit in DRA laden, nicht einen früheren DEV-Tag. Die Anzeige/Installation auf VM109 bleibt eine eigenständige Betreiberabnahme.
- Release-Referenzen in öffentlichem `main` und `deploy/dev` bleiben unberührt.
