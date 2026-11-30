# V4.14.40 DEV – Betreiberfeedback zu V4.14.39

Ausgangsstand: `3d1c22dbf43bcde48f8b29a9556702d4c5df82c8`, Feature-Branch sauber. GR deploy/dev `5798b534dd35f69fc0ba2bf7d8a0d5f0df6b4897`, WR deploy/dev `850c3542a8b3b181edc5837205bbeb374ed72eab` geprüft. Geschütztes Betreiberpaar, Eye-/Aura-Geometrie, Wetterrenderer und Profilrechte bleiben erhalten. Keine neue Betreiberreferenz.

## Designkorrektur

Historischer Beleg: `0815ff3f^:frontend/modules/weather/premium-ui.js` verwendet `gewitterradar-about-close-premium.webp` für die Wetter-Funktionsaktionen. Genau dieser bestehende Komponentenpfad und der Eye-Header verwenden wieder das eckige Original. `PREMIUM_CLOSE` bleibt rund für MA-/Profil-/Einrichtungsdialoge. Silberne Originalgrafiken werden nicht ersetzt. Der in 4.14.39 hinzugefügte Inset-Außenkreis ist aus den synchronen Close-Regeln entfernt; die Originalgrafiken bleiben bytegleich. Tastaturfokus wird weiterhin durch Aufhellung sichtbar.

Standortverwaltung links um acht Pixel eingerückt; GeoPoint-Fenster heißt sichtbar „GeoPoint Information“. Standortdetails besitzen den geöffneten Abschnitt „Funktionen“ mit Standort, Blitzjournal und Überwachung. Kompakte Aktionen umbrechen responsiv. Der separate Weitere-Angaben-Dialog entfällt. Koordinaten besitzen auch im Standort-Unterfenster Copy-Icon und Rückmeldung. Herkunft/Revision bleiben intern, verschwinden aus der normalen Ansicht. Überwachung verwendet auf breiten Fenstern zwei Spalten. Die Blitzortung-Statustabelle bekommt eine proportionale linke Spalte; unterschiedliche Sensorfunktionen erhalten keine künstliche Nummerierung mehr, gleiche Namen bleiben unterscheidbar. Manuelle Counterzuordnung prüft serverseitig Integration, Unique-ID-Funktion und Verfügbarkeit; Nicht-Counter sind im Dropdown nicht auswählbar.

## Einrichtung

Neuer Admin-WS-Lesecheck nutzt den öffentlichen HA-Loader zur Unterscheidung zwischen installiertem Integrationscode, fehlender Integration und unbekanntem Fehler. Nach HA-/Vault-Bereitschaft prüft der asynchrone Startcheck die echten ConfigEntries, Ladezustände, Referenzen und verfügbaren Counter. Laufende/fehlgeschlagene Ladezustände sowie API-/Berechtigungsfehler werden nicht als fehlende Einrichtung ausgegeben. Kein Empfangspfad wird durch den Check blockiert.

Einrichtungshinweis höchstens einmal pro Browser-Sitzung und Profil; sichtbare Dialoge haben Vorrang. „Später erinnern“ bleibt sitzungsbezogen. Dauerhaft manuell wird im Vault-Profil unter `gewitterradar:blitzortung-setup:v1` gespeichert. In der Wetter-Engine kann der Hinweis wieder aktiviert werden (erneut in einer folgenden Sitzung). Die neue Location-Einrichtung bleibt zusätzlich jederzeit manuell erreichbar.

Der Assistent bietet HA-Standardstandort, geladene GR-Standorte oder manuelle Koordinaten; Name GewitterRadar ist editierbar. Gewünschte GR-Vorlagenwerte: 1000 km, 120 Minuten, 100 Blitze. Das sind ausdrücklich keine allgemeinen Blitzortung-Defaults.

Sicherer Fallback: offizielle HA-Integrationsverwaltung mit Anleitung und Kopiervorlage. Es werden keine privaten Dateien manipuliert und keine versionsabhängigen fremden ConfigEntries versteckt angelegt. Die tatsächlich installierte Integration validiert ihre unterstützten Wertebereiche im offiziellen Konfigurations-/Optionsfluss; bei Meileneinheiten ist entsprechend umzurechnen. Nach Abschluss kann die Location erneut erkannt und über den vorhandenen bestätigungspflichtigen Zuordnungsdialog verbunden werden. Verfügbare Parameter werden gelesen; zum Bearbeiten führt ein Link zur offiziellen Integrationskonfiguration. Ein geöffneter Assistent oder kopierte Werte werden niemals als erfolgreiche Installation ausgegeben.

Primärquelle: [Blitzortung Config-/Optionsflow](https://github.com/mrk-its/homeassistant-blitzortung/blob/master/custom_components/blitzortung/config_flow.py). Dort werden Location-Erstellung und Parameteroptionen getrennt verarbeitet. Ohne Kenntnis der real installierten Fremdversion wird keine automatische Erstellung behauptet.

## Prüfungen und Grenzen

Lokale MA-JavaScript-Suiten, echte SQLite-Verträge, native Funktionsverträge, Spiegel-/Modulidentität sowie echter Chromium mit synthetischen HA-/Vault-Antworten werden geprüft. Der zusätzliche MA-040-Hashvertrag begrenzt die ausdrücklich autorisierten Änderungen gegenüber 4.14.39; der frühere MA-039-Vertrag bleibt unverändert erhalten. Keine neue ungetestete HEAD-Referenz.

Reale VM109-/Android-/iPad-Abnahme und das Durchlaufen einer tatsächlichen fremden Blitzortung-Konfiguration bleiben Betreiberprüfungen. Kein PROD-/FINAL-Eingriff. Native HA-CI, vollständige DEV-Pakete, Commit- und Downloadnachweise sind unten dokumentiert.


## DEV-Auslieferung

Neue Identität: **GR 4.14.40 DEV / HA 0.25.226**, Runtime `41440r1`, Modulset `E414-40A1`. Implementierungs-/Paketcommit `5be1a6388479c5656ef9ac768c94f90eccbb5c2d`; automatischer Dokumentations-Buildnachweis `82512506e25db32efb274c4a5a93cf4668293664`. Installierbarer Integrationsteilbaum `4af383b3f43d0cfd5a6837deba0c3bed15bbef9a`.

Lokal: 40/40 MA-JavaScript-Aufrufe, elf MA-039-SQLite-/Discoverytests, neun MA-033- und 13 MA-035-Funktionsvertragsprüfungen sowie vier Registrierungsprüfungen bestanden. Vollständiger Build inklusive absichtlicher Negativproben, Modul-/Spiegelidentität und echter Chromium an vier Viewports bestanden. Browser verwendet synthetische HA-/Vault-Antworten; Kartenkacheln werden für reproduzierbare Tests absichtlich blockiert. [Browserergebnisse](evidence/gr-ma040/results.json), [kompakte Funktionen](evidence/gr-ma040/1024x768-detailed.png), [Überwachung](evidence/gr-ma040/1024x768-monitoring.png), [Einrichtung mobil](evidence/gr-ma040/390x844-blitzortung-setup.png).

Native HA-CI: 17 Tests bestanden, einschließlich des neuen Admin-WS-Installationschecks für vorhanden/fehlend/Fehler/fehlende Rechte. Allgemeine Integration: 129 Tests plus 21 Untertests bestanden. [DEV-Build](https://github.com/TheDaimos/gewitterradar/actions/runs/46385464939), [SQLite/API, Chromium, native HA und Paket-Gate](https://github.com/TheDaimos/gewitterradar/actions/runs/46385464967), [allgemeine Integration/HACS/hassfest](https://github.com/TheDaimos/gewitterradar/actions/runs/46385464898). Auch die [gemeinsame Frontend-CI einschließlich beider Auslieferungsbrowser](https://github.com/TheDaimos/gewitterradar/actions/runs/46385465322) ist erfolgreich abgeschlossen.

Das [vollständige DEV-Artefakt](https://github.com/TheDaimos/gewitterradar/actions/runs/46385464967/artifacts/15359924676), 121.094.061 Byte, wurde tatsächlich erfolgreich heruntergeladen. [Paketmetadaten](evidence/gr-ma040/deployment.json), [Prüfsummen](evidence/gr-ma040/SHA256SUMS-packages.txt), [CI-/Readback-Nachweis](evidence/gr-ma040/ci-verification.json). Beide lokalen ZIPs wurden aus dem unveränderlichen Commit gebaut und gegen den Git-Bestand geprüft.

DRA: vollständige Version auf dem bestehenden Repository-Contents-Kanal `feature/v4.14-monitored-areas` verfügbar. Version und neuer Einrichtungsassistent remote gelesen; Git-Blobs stimmen mit lokal überein. Keine DRA-Konfigurationsänderung und keine behauptete Installation auf VM109.

Alle 13 gestarteten Workflows auf dem Implementierungscommit sind erfolgreich: [vollständige Workflowliste](evidence/gr-ma040/workflow-results.json). Der Dokumentationsabschluss verändert keine installierbaren Dateien.
