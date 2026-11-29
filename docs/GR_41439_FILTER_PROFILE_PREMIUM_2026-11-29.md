# V4.14.39 DEV – Trackerfilter und Profilberechtigungen

## Wiederaufnahme und Sicherung

Ausgangs-HEAD lokal und remote: `883022d960c28f5d9ac9fffca9a791fbc88aadc2`, Branch `feature/v4.14-monitored-areas`, Version 4.14.38 / HA 0.25.224. Keine Stashes, keine gestagten Änderungen und kein neuer Implementierungscommit. Tatsächlich vorgefunden: 21 geänderte sowie sieben neue Implementierungs-/Testdateien. Die genannte frühere Zahl 47 ließ sich im vorgefundenen Git-Zustand nicht bestätigen. Fremde unversionierte Arbeitsordner wurden weder verändert noch aufgenommen.

Vor weiteren Änderungen wurden diese 28 Dateien, der Binärdiff und die vorhandenen Testergebnislisten unter `.task41439/resume-prechange.zip`, `resume-prechange.patch` und einer SHA256-Dateiliste gesichert. Diese lokale Sicherung enthält keine pauschale Aufnahme fremder Arbeitsverzeichnisse.

Bereits vorhanden waren der Integrationseintragskatalog, der profilgebundene Filter, die gemeinsame Premium-Dialoghilfe und die serverseitige Berechtigungsvorschau mit atomarer Übernahme. Die ersten zehn Tests einschließlich echter SQLite-Transaktionen hatten bestanden. Diese Implementierungen wurden weiterverwendet.

## Nach der Wiederaufnahme ergänzt und korrigiert

- Zeichenkodierung des Browser-Testskripts repariert; anschließend tatsächliche Chromium-Prüfungen fortgesetzt.
- Fokus nach asynchroner Berechtigungsübernahme wiederhergestellt; Escape und Zurück führen zum Ausgangsfenster zurück. Chevron steht unter der Überschrift. Der Filterknopf steht kompakt neben der Standortreferenzauswahl.
- Vorschaubestätigung wird bei jeder neuen Vorschau zurückgesetzt; unvollständige oder identische Profilkombinationen bleiben gesperrt. Zwei lesbare Profilfelder ersetzen technische Identitäten in diesem Ablauf.
- Fehlende Blitzortung-Locations bieten erweiterte Filtersuche und den Einstieg in die HA-Integrationsverwaltung. Bestehende und vorläufig gewählte ausgefilterte Referenzen bleiben sichtbar, ohne eine Zuordnung zu verändern.
- Unterstützung alter und aktueller Blitzortung-Sensorschlüssel; Personen und Zonen können über den bestehenden, ausdrücklich bestätigten Admin-Zuordnungsweg als Standortreferenz dienen. Unverfügbare Referenzen werden nicht neu zugeordnet.
- Technische Standort-, Profil- und Verknüpfungskennungen aus normalen Beschriftungen entfernt bzw. in „Technische Details“ belassen. Doppelte Profil-/Quellnamen erhalten lesbare Zusätze.
- Buildinventar um drei abhängige UI-Helfer erweitert; weiterhin genau 38 registrierte Module, MA optional. Aktive Identitäts- und UI-Tests an die neue Version und die ausdrücklich geänderte runde Close-Kontur angepasst.

## Verträge und Schutz

Der Katalog liest HA ConfigEntries, Entity Registry und States. „Blitzortung“ basiert auf realen Integrationseinträgen und deren `location_entity` bzw. expliziter GR-Zuordnung, niemals auf einem Entitätsnamen. Koordinaten-Locations bleiben eigenständige auswählbare Integrationseinträge. Mehrere Locations können dieselbe Referenz nutzen; diese wird im Referenzdropdown einmal angeboten. Fehlende/abgeschaltete Entitäten bleiben im Inventar erkennbar. Eine erneute Quellenabfrage baut den Katalog aus der aktuellen HA-Konfiguration auf; sie ändert keine Registry und keinen Empfangspfad.

Primärquellen für die geprüfte Struktur: [Blitzortung-Konfiguration](https://github.com/mrk-its/homeassistant-blitzortung/blob/master/README.md), [Sensorschlüssel und stabile Unique-IDs](https://github.com/mrk-its/homeassistant-blitzortung/blob/master/custom_components/blitzortung/sensor.py), [Konstanten](https://github.com/mrk-its/homeassistant-blitzortung/blob/master/custom_components/blitzortung/const.py). Alte und aktuelle Schlüssel werden parallel unterstützt; eine ungeprüfte fremde Integration wird nicht automatisch umkonfiguriert.

Filterpersistenz: ausschließlich Vault-Profilschlüssel `gewitterradar:tracker-filter:v1`, serverseitig auf sechs Kategorien validiert. Standard nur Blitzortung, leere Auswahl zulässig. Filterübernahme verändert weder Trackerbindung noch Blitzempfang. Eine explizite spätere Zuordnung besitzt weiterhin die bestehende Adminbestätigung, CAS-Prüfung und Reload-Rollback.

Profilkopie: nur authentifizierte HA-Administratoren; aktives, Quell- und Zielprofil werden unabhängig im Vault verifiziert, beide Zielkonten müssen aktiv sein. Vorschau-Nonce ist zwei Minuten an Akteur, aktives Profil, Quelle, Ziel, Modus und SQLite-Snapshot gebunden. Commit und Request-Receipt liegen in einer SQLite-Transaktion. Wiederholung prüft aktuelle Autorisierung. Die neue Vault-Transaktionsschnittstelle hält die beteiligten Profile in sortierter Benutzer-Reihenfolge bis zum SQL-Commit gesperrt; eine gleichzeitige Profillöschung wartet und prüft danach die entstandenen SQL-Links. Ein nativer Parallelitätstest deckt diesen Lösch-/Kopierkonflikt ab. Ergänzen erhält Zielzugriffe; Ersetzen entfernt nur zusätzliche Zielverknüpfungen nach neuer expliziter Bestätigung. Ein letzter Standortzugriff wird geschützt, nicht stillschweigend gelöscht. Andere Profile, Orte, Messdaten, HA-Identitäten und HA-Adminrechte werden nicht kopiert oder gelöscht. Neue Links erhalten sichere persönliche Standardeinstellungen; persönliche Einstellungen bereits gemeinsamer Zugriffe bleiben erhalten. Beim expliziten Entzug eines zusätzlichen Zielzugriffs werden dessen verknüpfungsbezogene Einstellungen und Benachrichtigungsziele konsistent mit entfernt; andere Profile bleiben unverändert.

Die neueste Betreiberanweisung verlangt eine dezente **runde** Aktivierungskontur und ersetzt damit die frühere vollständig rahmenlose Vorgabe aus 4.14.38. Originales 1254px-Goldasset bleibt unverändert. Keine rechteckigen Close-Rahmen; runder Inset-Rand, Tastaturaufhellung und bestehendes dezentes Pressed-Feedback. Der historische Bericht 4.14.38 bleibt unverändert.

Unabhängige Wetterrenderer, Providerpolitik, Eye-/Aura-Geometrie und Datenempfang werden nicht erweitert. Der historische Isolationsvergleich bleibt gegen `bfd0aef8` bestehen. Acht ausdrücklich betroffene Dateien sind zusätzlich durch überprüfte normalisierte Vorher-/Nachher-Hashes in `tests/fixtures/ma039-reviewed-changes.json` gesichert; für den historischen Vergleich wird deren bisheriger Inhalt aus `883022d9` verwendet. Das ist keine neue Betreiberreferenz. Geschützt bleiben WR 0.10.320 / GR 4.11.195 sowie die bisherigen Eye-/Aura-Verträge. Geprüfte deploy/dev-HEADs: GR `5798b534dd35f69fc0ba2bf7d8a0d5f0df6b4897`, WR `850c3542a8b3b181edc5837205bbeb374ed72eab`.

## Tests und DEV-Auslieferung

Neue erzeugte Identität: **4.14.39 DEV / HA 0.25.225**, Runtime `41439r1`, Modulset `E414-39A1`.

Lokale SQLite- und Discovery-Prüfung: `scripts/test-ma-039.py` elf Tests erfolgreich, einschließlich Ergänzen, bestätigtem Ersetzen, veralteter Vorschau, Autorisierung, Transaktionsrollback nach teilweisem Einfügen und letztem Profilzugriff. Bestehende native Funktionsverträge: MA-033 neun und erweiterte MA-035 zwölf Tests erfolgreich. Diese führen Produktionsfunktionen mit HA-Vertragsfakes aus, keine laufende HA-Instanz.

Die echten Chromium-Abläufe verwenden simulierte HA-/Vault-Antworten. Vier Viewports: 1440×1000, 1024×768, 390×844, 740×360. Geprüft werden Standortaktionen, Filterstandard/Mehrfachauswahl/Persistenz, ausgefilterte Auswahl, Hit-Testing vor dem Ausgangsdialog, Rückkehrfokus, Escape/Zurück, ursprüngliches Hi-Res-Asset, Kreisrahmen in Ruhe/Fokus/Hover/Pointer-Down/Pressed, verständliche Profilauswahl, Vorschau und ausdrückliches Ersetzen. Kleine Viewports verwenden zusätzlich Chromium-Touchsimulation. Keine reale Android-/iPad-Abnahme.

39/39 MA-JavaScript-Prüfungen bestanden. Die letzte vollständige lokale Python-Runde bestand in 30/30 ohne HA ausführbaren Dateisuiten; drei weitere native HA-Dateien sind lokal mangels Home Assistant nicht ausführbar. Die anschließend erweiterten MA-039- und MA-035-Suiten bestanden ebenfalls. Frontend-Registrierung 4/4, aktuelle Modul-/DRA-Identität, Datenquellen-/Radiusisolation, 130-Dateien-Isolationsvergleich und Deploy-Relay-Vertrag bestanden. Der vollständige Frontend-Build und seine absichtlichen Manipulations-Negativproben wurden ausgeführt. Die vollständigen Abschlussresultate sowie Commit- und CI-/DRA-Nachweise stehen unten. Home Assistant ist lokal nicht installiert; die nativen HA-Tests wurden im vorhandenen CI-Harness tatsächlich erfolgreich ausgeführt. Keine VM109-Installation, kein PROD-Eingriff und keine FINAL-Promotion behauptet.

Browsernachweise: [iPad-Filter](evidence/gr-ma039/ipad-tracker-filter.png), [Berechtigungsvorschau](evidence/gr-ma039/ipad-profile-copy-preview.png), [Mobilfilter](evidence/gr-ma039/mobile-tracker-filter.png), [Viewportresultate](evidence/gr-ma039/chromium-results.json).

## Verifizierte Bereitstellung

Implementierungs-/Paketcommit: `fef8a897291e6a40874d5963a67a52edbf176542`. Automatischer Buildnachweis: `dc5230a69fad2aa84fb0ece0e6474d00e121edef` (ausschließlich Dokumentation). Installierbarer Integrationsteilbaum: `dc60f6db8d72e7ad24c0e9887ecfce889eff1dab`.

| Prüfung des Implementierungscommits | Nachweis | Ergebnis |
|---|---|---|
| Strikter DEV-Build und MA-Regression | [46313478384](https://github.com/TheDaimos/gewitterradar/actions/runs/46313478384) | success |
| SQLite/API, native HA, Chromium, vollständige DEV-Pakete | [46313478155](https://github.com/TheDaimos/gewitterradar/actions/runs/46313478155) | alle vier Jobs success |
| Allgemeine Integration, HACS, hassfest | [46313478220](https://github.com/TheDaimos/gewitterradar/actions/runs/46313478220) | success |
| Gemeinsames Frontend | [46313478362](https://github.com/TheDaimos/gewitterradar/actions/runs/46313478362) | success |
| Modulregistrierung | [46313478406](https://github.com/TheDaimos/gewitterradar/actions/runs/46313478406) | success |
| MA-020 und Erinnerung | [46313478200](https://github.com/TheDaimos/gewitterradar/actions/runs/46313478200) | success |

Im nativen HA-CI-Harness bestanden 17 gezielte Tests einschließlich der neuen Vault-Parallelitäts- und Profilpersistenztests. Die allgemeine Integration bestand mit 128 Tests plus 21 Untertests. Alle übrigen gestarteten gezielten MA-/Diagnose-/Hi-Res-Läufe wurden ebenfalls erfolgreich abgeschlossen.

Das [vollständige DEV-Artefakt](https://github.com/TheDaimos/gewitterradar/actions/runs/46313478155/artifacts/15331380302), ID `15331380302`, 121.087.202 Byte, wurde tatsächlich erfolgreich heruntergeladen. SHA256 des GitHub-Artefakts: `13cc7190c43c29111df7e0361ecca72326525c53801e89b1116623ac59998dee`. Separater [Chromium-CI-Nachweis](https://github.com/TheDaimos/gewitterradar/actions/runs/46313478155/artifacts/15330653821).

Lokaler Paketbau aus dem unveränderlichen Implementierungscommit: Integration 306 Dateien / 60.882.753 Byte, Dashboard 270 Dateien / 60.232.975 Byte. [Paketmetadaten](evidence/gr-ma039/deployment.json) und [Paket-Prüfsummen](evidence/gr-ma039/SHA256SUMS-packages.txt) dokumentieren den exakten Inhalt. Die ZIPs wurden gegen den Git-Bestand und die Frontend-Parität geprüft.

DRA-Bereitstellungsweg: bestehendes `repository_contents` auf `feature/v4.14-monitored-areas`. Version, Trackerfilter, Profilkopie und Premium-UI wurden remote über GitHub gelesen; ihre Git-Blobs entsprechen dem lokalen Build. Die komplette neue Version ist dort verfügbar. DRA-Konfiguration unverändert, keine Behauptung einer bereits erfolgten Installation auf VM109. [CI-/Readback-Metadaten](evidence/gr-ma039/ci-verification.json).

Offen bleibt die Betreiberabnahme auf einer tatsächlichen HA-DEV-Installation sowie physischen Android-/iPad-Geräten. Browser-Touchsimulation und native HA-CI ersetzen diese Geräteabnahme nicht. Keine öffentlichen FINAL-Releases und kein PROD-System wurden verändert.

Alle 20 gestarteten Workflows auf dem Implementierungscommit sind erfolgreich abgeschlossen: [vollständige Workflowliste](evidence/gr-ma039/workflow-results.json). Der Dokumentationsabschluss verändert den installierbaren Teilbaum nicht.
