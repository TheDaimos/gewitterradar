## V4.14.60 DEV · 2026/12 · Monitored Areas: Wiederholschutz für Blitzmeldungen · HA 0.25.246

- Meldungen mit identischen normalisierten Daten (Blitzzeit und Position) innerhalb von 120 s nach der gezählten Meldung zählen nicht erneut: keine Sitzungs- oder Alarmfensteränderung, kein Push. Status `same_normalized_event`; kein Nachweis identischer Rohnachricht oder desselben physikalischen Blitzes.
- Rohmeldungen bleiben erhalten. Nach Ablauf der 120 s wird wieder gezählt und nur als mögliches Duplikat markiert.
- Der Wiederholzustand übersteht einen Neustart, auch ohne Rohprotokollierung (Hash und Zeit in einer vorhandenen Tabelle). Keine Schemaänderung, keine Änderung an Bestandsdaten.
- Journal-API liefert `repeat_status`; die Anzeige im Dialog fehlt noch.
- Bericht: `docs/GR_V414_MONITORED_AREAS_WIEDERHOLSCHUTZ_2026-12-31.md`. Lokal getestet, nicht auf HA DEV geprüft. Nur DEV, kein FINAL.

## V4.14.61 DEV — 2027-01-01 (Monitored Areas: Blitzjournal)

- Blitzjournal als eigenes Fenster: ein einklappbarer Block je Kalendertag (Zeitzone von Home Assistant), Sortierung nach Uhrzeit oder Entfernung, Filter für Zeitraum, Entfernung und Wiederholungen, „Mehr laden“ in 100er-Schritten, Details je Zeile.
- Symbol je Blitz öffnet die Koordinaten in Google Maps (erst beim Antippen).
- Export als CSV und PDF für die Auswahl oder einen Tag (PDF mit GewitterRadar-PRO-Logo oben rechts), mit Karten-Links und getrennt aufgeführten Datenlücken; höchstens 20000 Meldungen je Export.
- Neue, ausschließlich lesende API-Befehle `journal_days` und `journal_page`. Keine Schemaänderung; `journal_list` bleibt unverändert.
- Titel „Blitzjournal · Standortname“, Übergabe: `docs/GR_V414_MONITORED_AREAS_V41461_UEBERGABE_2027-01-01.md`.
- Stand: lokal implementiert und mit Test-Daten im Headless-Browser geprüft. Nicht auf Home Assistant installiert, nicht vom Betreiber abgenommen. Speichern der Dateien in der Handy-App ist ungeprüft.

## V4.14.62 DEV — 2027-01-01 (Monitored Areas: Wiederholungen, Status, häufige Einschlagorte) · HA 0.25.248

- Wiederholschutz gilt 24 h statt 120 s: identische Einschlagzeit (Mikrosekunde) und Position derselben Quelle zählen nur einmal. Anlass: im Realtest kamen Nachlieferungen erst nach mehreren Minuten.
- Vier Status in Journal, CSV und PDF: „gezählt“, „Wiederholung“, „Doppelter Einschlag“ (zwei getrennte Einschläge innerhalb 1 s und 1 km), „Mehrfacher Einschlag“ (drei oder mehr). Berechnung bei der Anzeige; gespeicherte Daten und bereits gezählte Sitzungswerte bleiben unverändert.
- Neuer Filter „Häufige Einschlagorte“ über das ganze Journal (Aus/ab 2, 3, 5, 10 Treffern; Umkreis 500 m, 1 km, 2 km) mit Anzahl, Tagen und Kartenlink. Einschläge innerhalb 1 s zählen als ein Treffer. Positionen sind Näherungen.
- Behoben: veraltete Cache-Kennung beim Import von `location-port.js`; Fehlermeldung, wenn sich das Journal nicht öffnen lässt; deutsche Texte für Datenlücken.
- Stand: lokal implementiert und getestet. Nicht auf Home Assistant installiert, nicht vom Betreiber abgenommen.

## V4.14.59 DEV · 2026/12 · Monitored Areas: Push-Versand und Probealarm (standardmäßig aus) · HA 0.25.245

- **Neu (B3):** Blitz-, Abschluss- und Ausfallmeldungen an eigene Geräte der Home-Assistant-App, Probealarm nur auf Knopfdruck. Keine Meldung ist eine Entwarnung.
- Zwei Admin-Schalter „Erfassung“ und „Push-Versand“, beide standardmäßig aus; jedes Profil schaltet zusätzlich selbst ein.
- **Versandbegrenzung:** 30 Blitzmeldungen je Profil, Standort und Minute (einstellbar 5–60). Blitze werden trotzdem protokolliert; zurückgehaltene Meldungen werden gezählt und angezeigt, nicht nachgeholt.
- Kritisch ist nur die erste Meldung eines Alarms. Eigene Versandversuche je Gerät werden gezählt; das ist nicht das verbleibende Tageskontingent der Companion-App.
- **Datenbank V11:** nur beim Einschalten des Versands, nach geprüfter Sicherung. Keine automatische Rückmigration; V4.14.58 öffnet V11 nicht.
- Bericht: `docs/GR_V414_MONITORED_AREAS_B3_BERICHT_2026-12-31.md`. Lokal getestet, nicht auf HA DEV oder an einem echten Gerät geprüft. Nur DEV, kein FINAL.

## V4.14.58 DEV · 2026/12 · CI-Reparatur zu V4.14.57 · HA 0.25.244

- `mobile_app` als optionale Reihenfolge-Abhängigkeit (`after_dependencies`) im Manifest; GewitterRadar läuft weiterhin ohne Companion-App.
- Die CI-Testumgebung installiert die von `mobile_app` importierten Bibliotheken. Keine fachliche Änderung, keine Schemaänderung.
- Nur DEV, nicht auf HA DEV geprüft, kein FINAL.

## V4.14.57 DEV · 2026/12 · Monitored Areas: Benachrichtigungsziele und Profileinstellungen (noch kein Versand) · HA 0.25.243

- **Neu (B2):** je Profil und Standort eigene Geräte der Home-Assistant-App und eigene Einstellungen, neuer Dialog „Benachrichtigungen“; Geräte und Einstellungen werden gemeinsam gespeichert. Es wird nichts versendet.
- Quellenzustand getrennt angezeigt (Verbindung, nachgewiesener Empfang, Abdeckung nicht nachweisbar). Keine Schemaänderung.
- Bericht: `docs/GR_V414_MONITORED_AREAS_B2_BERICHT_2026-12-31.md`. Lokal getestet, nicht auf HA DEV abgenommen. Nur DEV, kein FINAL.

## V4.14.56 DEV · 2026/12 · Monitored Areas: Gewittersitzungen mit Migrationsschutz (standardmäßig aus) · HA 0.25.242

- **Neu (B1):** gemeinsame Historien-Sitzung je Ort (15 min) und eigenes Alarmfenster je Profil (15–60 min). Datenlücken werden nie als Ruhe gewertet. Noch keine Benachrichtigungen.
- **Datenbank V10:** nur beim Einschalten der Erfassung, nach geprüfter Sicherung. Manueller Rückfallweg (`recovery_tool.py`); V4.14.55 öffnet V10 nicht.
- Alarm ist auch ohne Blitzprotokollierung möglich. Die Quelle hat kein belegbares Lebenszeichen und gilt als „nicht verifiziert“.
- Bericht: `docs/GR_V414_MONITORED_AREAS_B1_BERICHT_2026-12-31.md`. Lokal getestet, nicht auf HA DEV abgenommen. Nur DEV, kein FINAL.

## V4.14.55 DEV · 2026/12 · Monitored Areas: serverseitige Ereigniserfassung (standardmäßig aus) · HA 0.25.241

- **Neu (A1–A3):** Blitzortung-Meldungen werden ohne offenes Dashboard je überwachtem Ort in SQLite gespeichert; Quellenausfall, fehlende Abdeckung, Neustart und Verluste bleiben als Datenlücken sichtbar.
- Standardmäßig aus (zweites Opt-in, noch ohne Schalter). Produktiv erst nach bestätigter SQLite-Migration. Listener nur bei aktivem, abgedecktem Ort.
- Noch keine Sitzungen, Benachrichtigungen oder Oberfläche. Blitzortung wird nur gelesen. Keine Änderung am Verhalten von Karte, Wetter, Mond oder Standortfunktionen.
- Bericht: `docs/GR_V414_MONITORED_AREAS_A1_A3_BERICHT_2026-12-31.md`. Lokal getestet, nicht auf HA DEV abgenommen. Rückfall V4.14.54 `58e06502`. Nur DEV, kein FINAL.

## V4.14.54 DEV · 2026/12 · Radar mit Premium Map Engine lädt zuverlässig und nur einmal · HA 0.25.240

- **Fehlerbehebung Niederschlagsradar mit Premium Map Engine** (Befund Christian, 30.12.2026, 18:37 Bilder vom Telefon): Ab Zoom 7 blieb die Karte schraffiert, bei Zoom 6–8 füllte nur das NASA-Satellitenbild die Lücken, das DWD-Radar verschwand wieder. Mit der bisherigen Leaflet-Karte trat das nicht auf. WeatherRouter lieferte dabei DWD und OPERA in rund 90 ms.
- Ursache 1, in der Premium Map Engine (behoben in PME 0.10.5): Jede neue Radarantwort ergab eine neue Ebene mit leerem Kachelvorrat, laufende Downloads wurden abgebrochen, abgebrochene Kacheln schraffiert.
- Ursache 2, in GewitterRadar (hier behoben): Die verdeckte Leaflet-Karte lud dieselben Radarkacheln ein zweites Mal, und die Engine bekam die Antwort erst, wenn Leaflet seine erste Kachel fertig hatte. Jetzt geht die geprüfte WeatherRouter-Antwort direkt an die Engine (`pme_handoff`), Leaflet lädt keine Radarkacheln und lädt nicht vor. Wird die Engine abgeschaltet, holt Leaflet das Radar sofort selbst.
- Unverändert: Anfragen an WeatherRouter, der Leaflet-Weg ohne Engine.
- Tests: neu `tests/test_gr_pme_radar_handoff.mjs` (3); geprüfter Änderungsnachweis `tests/fixtures/radar41454-reviewed-changes.json` (Kette `approved54` im Isolationswächter); Versionsanker in drei Tests und den Workflows auf 4.14.54. CI-Regressionsblock lokal 78/78.
- Braucht für zuverlässiges Laden die Premium Map Engine 0.10.5 (Integration 0.11.8); mit älterer läuft es, lädt aber nur einmal statt doppelt.
- Rückfall V4.14.53 `20ffebec`. Nur DEV, kein FINAL.

## V4.14.53 DEV · 2026/12 · Radar-Mosaik bricht bei Zoom 4–6 nicht mehr ab · HA 0.25.239

- **Fehlerbehebung Niederschlagsradar** (Befund Christian, 30.12.2026; HA-DEV-Log, Chrome Android): Beim Herauszoomen brach das Zeichnen einzelner Kartenkacheln mit `RangeError: Too many ordinary layers` ab (`raster-compositor.js`, Aufruf aus dem Satellitenteil der Mosaik-Ebene). Ursache: Die von WeatherRouter erteilten NASA-IMERG-Teilkacheln (`spatial_policy`, Zoom ≤ 6) wurden nicht als geplante Teilkacheln erkannt; bei Zoom 4–6 liegen bis zu 16 davon in einer Kartenkachel, erlaubt waren 4.
- Jetzt zählen erteilte Teilkacheln wie geplante Teilkacheln (`raster_plan`). Doppelte oder nicht erteilte Teilkacheln weist die Prüfung weiterhin ab; die Grenze von vier ungeplanten Ebenen bleibt.
- Tests: neu `tests/test_gr_nasa_grant_fragments.mjs` (2, stellt den Fehler nach); geprüfter Änderungsnachweis `tests/fixtures/radar41453-reviewed-changes.json` im Isolationswächter; Versionsanker in drei Tests und den Workflows auf 4.14.53. CI-Regressionsblock lokal 77/77, Compositor-Tests unverändert grün.
- Rückfall V4.14.52 `41fcbfde`. Nur DEV, kein FINAL.

## V4.14.52 DEV · 2026/12 · Mondengine zurück in GewitterRadar, echter Blutmond · HA 0.25.238

- **Neu: Dynamische Mondengine im Mondfenster** (Auftrag Christian, 30.12.2026). Die Weiterentwicklung aus Weather Station Premium 3.9.2 (Commit `7aed80f`) kommt zurück in GewitterRadar, wo die Mondengine entstanden ist. Statt 16 Phasenbildern zeichnet sie jede Phase aus zwei Mastern: dem GewitterRadar-Platin-Vollmond (in der höchsten Stufe verlustfrei, 1254 px) und dem registrierten Blutmond-Original.
- Der große Mond zeigt die tatsächliche Beleuchtung aus WeatherRouter und die Ausrichtung, wie man ihn über der Kartenmitte sieht. Er wird in der Größe gerechnet, in der er erscheint (bis 1254 px), also scharf bei jeder Fenstergröße und Pixeldichte. Die Phasenübersicht bleibt einheitlich ausgerichtet.
- **Blutmond:** Der Knopf „Mondfinsternis ansehen“ spielt eine totale Mondfinsternis mit Halb- und Kernschatten im großen Mond ab, als Simulation gekennzeichnet. Bei reduzierter Bewegung steht das Bild zur Totalität. Die Totalität ist für die große Darstellung so hell abgestimmt wie das Blutmond-Original.
- **Mondfinsternisse aus WeatherRouter** (ab 1.0.7.4): Neue Zeile „Nächste Mondfinsternis“ mit Art, Datum, Maximum und Totalität bzw. Kernschatten. Am Finsternistag heißt sie „Mondfinsternis heute“, während der Finsternis „Mondfinsternis jetzt“ samt Stufe. Dann zeigt der große Mond den echten Erdschatten nach Lage und Größe. Liegt der Mond zum Maximum unter dem Horizont, steht das dabei. Ältere WeatherRouter-Fassungen ohne diese Daten: keine Zeile, alles andere wie gehabt.
- Kartenhimmel der Premium Map Engine: Der Blutmond ist jetzt das echte Blutmond-Original statt eines rot eingefärbten Vollmonds.
- **Speicher:** Mondbilder je Lieferbaum 15,9 MB → 6,4 MB (rund 9,5 MB weniger je Baum, drei Bäume). Die acht Original-Phasenbilder bleiben unverändert in `docs/design/legend-hub/moon/`.
- Texte in allen 19 Sprachen. Geänderte Prüfungen dokumentiert: `test-moon-legend-contract.mjs` und `test-moon-legend-browser.cjs` prüfen jetzt die zwei Master und die Engine-Auflösung statt der 16 Phasenbilder. Neu sind `tests/test_gr_lunar_engine.mjs` und der Prüffall `moon41452-reviewed-changes.json`. [Prüfbericht](docs/GR_41452_LUNAR_ENGINE_2026-12-30.md)

## V4.14.51 DEV · 2026/12 · Gelände auf der Premiumkarte · HA 0.25.237

- **Neu: Gelände.** Einstellungen → Kartendarstellung → Gelände: Aus, Schattierung oder Schattierung und 3D, je Gerät (Auftrag Christian, 29.12.2026). Vorgabe ist die Schattierung. Höhen sind nicht überhöht.
- Daten: DGM200 des BKG für Deutschland (200 m), übriges Mitteleuropa rund 900 m (NASA SRTM30). Außerhalb bleibt die Karte flach. Einmal laden in der Premium Map Engine unter „Speicher“; fehlen sie, sagt das der Schalter.
- Die Quellenzeile nennt jede Quelle mit vollem Wortlaut, wie es die Lizenzen verlangen. Reicht sie bis unter den Standortknopf, rückt er darüber.
- Benötigt Premium Map Engine 0.10.4 (Integration 0.11.7). Ältere Fassungen laufen unverändert weiter. Die bisherige GewitterRadar-Karte bleibt unberührt.

## V4.14.50 DEV · 2026/12 · Kartenstile mit Vorschau, Gewitterwolken bei Nacht lesbar · HA 0.25.236

- Gewitterwolken bekommen bei Nacht mehr kühles Licht von oben, damit ihre Form erkennbar bleibt (Befund Christian, 29.12.2026, Japan). Am Tag ändert sich nichts.
- **Neu: Kartenstile mit Vorschaubild.** Alle zehn Stile stehen als kleine Karten nebeneinander, getrennt nach Dunkel und Hell (Wunsch Christian, 29.12.2026). Die Auswahlfelder des Betriebssystems in „Kartendarstellung“ sind durch eigene ersetzt, Ein und Aus durch Schalter. Bedienbar per Finger, Maus und Tastatur.
- Bei geneigter Karte verdecken Wolken die Ortsnamen dahinter; in der Draufsicht stehen die Namen weiter darüber.
- Benötigt Premium Map Engine 0.10.3 (Integration 0.11.6). Mit ihr bleiben die Wolken auch bei „Automatisch“ im Stand scharf, und Meeresnamen sind lesbar. Ältere Fassungen laufen unverändert weiter.

## V4.14.49 DEV · 2026/12 · Gewitterwolken mit fester Größe und eigenen Formen · HA 0.25.235

- **Behoben:** Gewitterwolken entstanden bei jeder Zoomstufe neu und wieder klein (Befund Christian, 29.12.2026). Eine Wolke behält jetzt Ort, Form, Richtung und Größe in Kilometern, solange dort Blitze gemeldet werden, und wächst beim Hineinzoomen durchgehend mit. Ganz nah blendet sie weich aus, damit die Karte frei bleibt.
- **Neu:** Sechs Gewitterformen in verschiedenen Richtungen, Höhen und Größen; direkte Nachbarn sehen nie gleich aus. Benötigt Premium Map Engine 0.10.2 (Integration 0.11.5). Mit älteren Fassungen bleiben Zoom, Größe und Richtung richtig, der Aufbau ist dort noch derselbe.
- Bis zu 16 Wolken zugleich, bei „Flüssig“ 8, bei „Hohe Qualität“ 24. Weiterhin reine Illustration.

## V4.14.48 DEV · 2026/12 · Premiumkarte ruhiger, mit Gewitterwolken · HA 0.25.234

- **Behoben:** Wind, Temperatur und Fronten wurden auf der Premiumkarte jede Sekunde neu aufgebaut, die Windlinien sprangen dabei zurück (Befund Christian, 28.12.2026). Neu gezeichnet wird nur noch bei neuen Daten.
- **Behoben:** Nach dem Verschieben verschwand das Radarbild, bis das neue geladen war. Jetzt bleibt das alte stehen und wird dann ersetzt.
- „Präzise“ gilt auch auf der Premiumkarte; das spart dort Rechenzeit je Radarkachel. Standortmarke und Aura entstehen nicht mehr mit jedem Blitz neu.
- **Neu: Gewitterwolken** mit Blitzen in den Wolken, dort wo in den letzten 30 Minuten Blitze gemeldet wurden. Reine Illustration und auf der Karte so benannt; Zählung, Cluster, Radien und Warnungen bleiben unberührt. Abschaltbar.
- **Neu: Satellitenwolken** aus dem Ebenenmenü auch auf der Premiumkarte.
- **Neu: Darstellung** Automatisch, Flüssig oder Hohe Qualität, je Gerät.

## V4.14.47 DEV · 2026/12 · Kartenengine wählbar · HA 0.25.233

- Einstellungen → Kartendarstellung: neue Wahl **Kartenengine**. Vorgabe bleibt die bisherige GewitterRadar-Karte; optional zeichnet die **Premium Map Engine** (eigene Integration). Gilt je Gerät, Umschalten ohne Neustart.
- Mit der Premium Map Engine: zehn Kartenstile (hell und dunkel, darunter Mitternachtsblau), Sonne, Mond, Sterne und Sternbilder für die aktuelle Zeit, Drehen und Neigen, Tasten für Norden, Neigen und Himmel.
- Cluster, Zählung, Radien, Aura, Warnungen, Cluster-Navigation und Wetterabrufe bleiben unverändert in GewitterRadar. Noch nicht dargestellte Ebenen werden benannt.
- Fällt die Premium Map Engine aus oder fehlt sie, zeichnet die bisherige Karte weiter, mit Grund und „Erneut verbinden“. [Bericht](docs/GR_41447_PREMIUM_MAP_ENGINE_2026-12-28.md)

## V4.14.46 DEV · 2026/12 · Mond-Silberglas aus der Weather Station · HA 0.25.232

- Mondlegende: neues wählbares Rahmenmaterial **Leuchtendes Silberglas** (aus dem Mondfenster der Weather Station übernommen): leuchtender Silberrand, Lichtreflexe mit sanftem Funkeln, Glanzlauf beim Öffnen des Fensters. Das Mondphasen-Panel übernimmt den Look automatisch (feiner Silberrand, Glas-Kachel der aktuellen Phase, Glanzlauf bei jedem Aufklappen).
- Zwei neue Glashintergründe: **Klares Kristallglas** (Karte bleibt durch das Glas sichtbar) und **Dunkles Milchglas**. Nachtglas und Mineralglas bleiben.
- Lange auf den Mond drücken → Einstellungen: Auswahl, Live-Vorschau und Speichern im Settings Vault (Schema erweitert, ältere Profile unverändert). Der Schalter „Premium-Lichtreflexe“ und „Reduzierte Bewegung“ schalten Funkeln und Glanzlauf ab.
- Platin, Gold, Gold klassisch, alle anderen Module, Backend-Daten und WeatherRouter unverändert. Neuer Browsertest `test-moon-41446-silver-glass.cjs`; Isolationsprüfung mit exakt freigegebenen Datei-Hashes.

## V4.13 FINAL · 2026/11 · Mondlegende / Legend Hub · HA 0.25.186

- Finale Auslieferung des abgenommenen 4.13.7-DEV-Funktionsumfangs: zusätzliche Mondlegende mit eigenen Design-/Skalenoptionen im Legend Hub.
- Legend-Hub-Mondslot, Premium-/Compact-Optik und vorhandene Wetterlegenden bleiben unabhängig bedienbar.
- Regressionstests und deterministische Auslieferung für zusätzliche Slot-Kategorien, Grafikpositionen und Menüdarstellung aktualisiert, geschützte Referenzen erhalten.
- Kanonische Versionsidentität `V4.13 FINAL`, intern `4.13.7`, Runtime `4137r2`, Modulset `E413-7A2`; native HA-Integration `0.25.186`.
- PRE-MERGE-Snapshot des alten `main` unabhängig außerhalb von GitHub per SHA256 verifiziert; technische Release-Gates und Golden Master bleiben für den exakten Veröffentlichungs-Commit verpflichtend.

## V4.12.6 DEV · 2026/11 · Einheitliche Temperaturfelder · HA 0.25.167

- Eine vollständig einheitliche Temperaturfläche behält ihren tatsächlichen Einzelwert. Die Legende erzeugt weder einen zusätzlichen oberen Wert noch einen künstlichen Farbverlauf.
- Abgebrochene native Slot-Drags verlieren ihr Drop-Ziel; keine versehentliche spätere Neuzuordnung.
- Übrige Legendenfunktionen und geschützte Aura-/Wetterlogik unverändert. Installierbarer DEV-Abschluss ist V4.12.6.

## V4.12.5 DEV · 2026/11 · Dialogfokus und lokalisierte Intervalle · HA 0.25.166

- Native Dialog-Fokusrückgabe erhalten; eine verspätete manuelle Rückgabe kann keinen anschließenden F2-Aufruf mehr auf ein vorheriges Icon umlenken.
- Advektionsintervalle in gemeinsamer Skalenbeschreibung und Tooltips verwenden die bestehende Intervallübersetzung. Native Werte, Grenzen und Paletten bleiben gleich.
- V4.12.4 bleibt als geprüfter Funktionskandidat nachvollziehbar; installierbarer DEV-Abschluss ist V4.12.5. Keine FINAL- oder PROD-Promotion.

## V4.12.4 DEV · 2026/11 · Legend Hub · HA 0.25.165

- Unabhängiger verschiebbarer Legend Hub mit zwei byteidentischen Original-PNGs, 1–12 Slots, Leerplätzen, Reihenfolge, Drag/Drop und Touch-Alternativen, gebundener Ausklapprichtung und Freiflächen-Autoschließen.
- Gemeinsame Premium-/Compact-Glass-Legenden für Niederschlag, Wind, Temperatur, Advektion, Synoptik und weitere vorhandene WR-Legenden. Wetter-Schalter und Providerpfade bleiben getrennt.
- Horizontale/vertikale Skalen, S/M/L/XL, drei Beschriftungsdichten, Clean/Precision/Thermometer Premium, fünf Strichmaterialien, unabhängige Text-/Strichpositionen und getrennte Innenzonen; lokale Kontrastwahl und automatische Invertierung.
- Additive Persistenz im bestehenden Settings Vault, native Positionen/Präferenzen erhalten, 19 Sprachvarianten. Beide Hi-Res-Master dauerhaft geschützt. Aura-Referenz v4.12.3-dev und V4.11.03 FINAL bleiben unverändert.
- Prüfbericht und tatsächliche Abnahmegrenzen: `docs/GR_412_LEGEND_REPORT_2026-11-22.md`. Ausschließlich DEV; keine Änderung an VM101.

## V4.12.3 DEV · 2026/11 · Sofortige Aura-Hindernisauflösung · HA 0.25.164

- Neu eingeblendete Kartenknöpfe bleiben sofort erreichbar. Normale Slotänderungen behalten ihre weichen Übergänge; eine notwendige Ausweichbewegung durch belegte Trefferflächen wird unmittelbar in eine sichere Lage korrigiert.
- Bestehende Synoptik-, Aura-, Rand- und Energie-Regressionsfälle lokal erneut geprüft. Weitere reine Testannahmen zu Runtime-/Modulkennungen und der bestehenden vollständigen Aura-Farbpalette aktualisiert; strenge About-Golden-Geometrie bleibt unverändert.

## V4.12.2 DEV · 2026/11 · Aura-CI-Nachlauf · HA 0.25.163

- Versions- und Cache-Vertragsprüfungen für die neue 4.12-Serie, einschließlich chronologisch korrekter Prüfung alter und neuer Modulrevisionen. Die breiten bestehenden Gates bleiben aktiv; die zusätzliche Aura-Matrix wird im öffentlichen Workflow aufgerufen.
- Bereits verwendeten Recorder als optionale Nachstart-Abhängigkeit deklariert. Aura-Geometrie, Wetterverträge und Benutzerprofile behalten das geprüfte 4.12.1-Verhalten. Öffentlicher CI-Nachweis vor Beginn des Legend Hubs erforderlich.

## V4.12.1 DEV · 2026/11 · Dynamische Aura-Anordnung · HA 0.25.162

- Separater Aura-Zwischenstand vor dem Legend Hub, ausgehend von V4.11.03 FINAL und dem aktuellen DEV-HEAD.
- Wählbare dynamische Ringkompaktierung in Slot-Reihenfolge, gleichmäßige Iconverteilung bei ausreichendem Platz und endliche Übergänge. Bestehende Profile behalten die feste Anordnung; reduzierte Bewegung wird berücksichtigt.
- Erhaltene Slot-/Pointer-Identität, Eye-Anker, Randpositionen, Touch-Recovery, Neon Fusion und unabhängige Wetterfunktionen. Profilpersistenz im bestehenden Vault, Texte für alle 19 Sprachvarianten.
- Technische Referenz und tatsächliche Prüfgrenzen: `docs/GR_412_AURA_REFERENCE_2026-11-22.md`. HA DEV VM109 und physisches Android bleiben gesondert abzunehmen. Kein FINAL und keine PROD-Änderung.

## V4.11.254 DEV · First-Steps-Checkbox und gespeicherter Profilzustand · HA 0.25.161

- Beim erneuten Öffnen von „First Steps & Useful Tips“ über „Hilfe und Hinweise“ zeigt die Checkbox den tatsächlich im aktiven Settings-Vault-Profil gespeicherten Zustand an.
- Entfernen des Hakens reaktiviert das automatische Öffnen bei einem späteren Anwendungsstart; die bestehende profilbezogene Speicherung und die anderen Onboarding-Fenster bleiben unverändert.
- Browser-Regressionstest für manuelles Wiederöffnen, persistierten Haken, Deaktivieren und erneutes automatisches Öffnen.

## V4.11.253 DEV · Klappbare First Steps mit Hintergrundinfos · HA 0.25.160

Alle vier Einrichtungspunkte werden als kompakte, einzeln aufklappbare Prüfpunkte mit sichtbarem Status dargestellt. Innerhalb des jeweiligen Einrichtungstexts öffnet das originale Hi-Res-Info-i mit Chevron eine gesonderte Begründung (Deutsch/Englisch). Die Recorder-Erläuterung benennt ausdrücklich die Daten von Blitzortung.org als Ursache des möglichen Datenbankwachstums und stellt klar, dass GewitterRadar selbst nicht von den Ausschlüssen betroffen ist. Die Local-To-do-Erklärung beschreibt die Liste „Gewitterradar Orte“ als Speicher der Ortsfavoriten. Kein Eingriff in Backend-Prüfungen, Wetterfunktionen oder bestehende Referenzstände; DRA-DEV-Sichtprüfung offen.

## V4.11.252 DEV · Administratorhinweis in Premium-Gold · HA 0.25.159

Der Hinweis zu erforderlichen HA-Administratorrechten im Einrichtungsdialog wird dezent im vorhandenen Premium-Gold dargestellt. Keine funktionalen Änderungen an Prüfungen, Dialogablauf, Providern oder Wetterdarstellung. Bereitstellung nur auf `deploy/dev` für DRA-Sichtprüfung, kein FINAL-Release.

## V4.11.251 DEV · First Steps & Useful Tips · HA 0.25.158

- Einheitlicher Titel „First Steps & Useful Tips“ und erneuter Aufruf über „Hilfe und Hinweise“, auch nach dem Ausblenden des automatischen Dialogs.
- Recorder-Prüfpunkt mit kurzem Hinweis „HA-Administratorrechte erforderlich“ (Deutsch und Englisch).
- Begrüßungsreihenfolge und Wetterfunktionen unverändert. Frontend-Build und Setup-Status-Tests bestanden; HA-DEV-/Browser-Realabnahme offen.

## V4.11.250 DEV · First steps & useful tips · HA 0.25.157

Zusätzliches Einrichtungsfenster nach Begrüßung und gegebenenfalls Pro-Hinweis, mit erkanntem Standard-/PRO-Branding, metallischem Goldrahmen und vier unabhängig geprüften Einrichtungspunkten. Bestätigte Punkte erscheinen grün mit Häkchen. Erneutes Prüfen und Ausblenden im Benutzer-/Geräteprofil sind möglich. Integration und Dashboard werden gemeinsam gebaut.

[Umsetzung, Schutzumfang und Prüfnachweise](docs/GR_FIRST_STEPS_411250_2026-11-21.md). Reale HA-DEV-/Android-Abnahme offen. V4.11 FINAL bleibt historisch unverändert.

## V4.11.165 DEV · Original-Niederschlagsicon · HA 0.25.72

Freigegebenes 1254-px-PNG bytegleich im Masterbestand und in beiden Installationspaketen. Frei verschiebbarer Kartenschalter mit kurzem Klick für die gemeinsame Niederschlagsebene, 600-ms-Long-Press für die vorhandenen Eye-Einstellungen und gespeicherten Positionen. Vier unabhängige Sichtbarkeitsmodi, synchron zum bestehenden Schnellzugriff. Wind, Temperatur und meteorologische Datenwege bleiben unverändert.

[Implementierung und Originalprüfsumme](docs/GR_PRECIPITATION_HIRES_ICON_01.md) · [Installierbares DEV-Release](https://github.com/TheDaimos/gewitterradar/releases/tag/v4.11.165-dev). Physische Companion-/HA-Abnahme offen.

## V4.11.163 DEV · Winddesign- & Animationsstudio · HA 0.25.70

Optionales Studio unter Experteneinstellungen: gemeinsame Live-/Offline-Vorschau, getrennte Entwürfe, geschützte Standardprofile und lokale Benutzerprofile mit JSON-/CSV-Austausch und CSV-Teilimport. Nur Auf Karte anwenden übernimmt Entwurfswerte. Der positiv begutachtete Schlangenrenderer, alle elf Parameter, die bisherigen Regler und deren Speicherung bleiben unverändert.

[Implementierung und Austauschformat](docs/GR_WIND_ANIMATION_STUDIO.md) · [Installierbares DEV-Release](https://github.com/TheDaimos/gewitterradar/releases/tag/v4.11.163-dev). Keine automatische Installation; physische Companion-/HA-Abnahme offen.

## V4.11.162 DEV · Snake Flow Fix 01 · HA 0.25.69

Synchronisierte Live-Schnellregler für Länge, Tempo und Dichte; Detailregler bleiben während Touch-/Mauszügen im DOM. Langer Körper mit voller Deckkraft, einstellbarer Schwanzbeginn bei standardmäßig 67 %. Höhere Dichte bis Faktor 5, Zoom-3-Anpassung, kontrollierte räumliche Auffüllung und nachvollziehbare temporäre Lastbegrenzung mit Erholung. Vorhandene Modi und Winddatenwege bleiben erhalten.

[Implementierung und Prüfungen](docs/GR_SNAKE_FLOW_FIX_01.md) · [Installierbares DEV-Release und aktualisierte Offline-Vorschau](https://github.com/TheDaimos/gewitterradar/releases/tag/v4.11.162-dev). Physische Companion-/HA-Abnahme bleibt offen.

## V4.11.161 DEV · Schlangenförmige Animation · HA 0.25.68

Zusätzlicher eigenständiger Windrenderer mit abgerundetem Kopf, verjüngtem Körper und transparentem Schwanz. Dieselben Partikel verlängern und verkürzen sich weich mit der lokalen WR-Windgeschwindigkeit. RK2, begrenzte geografische Historien und gemeinsamer Frame-Scheduler; zehn unabhängig gespeicherte Parameter im vorhandenen Premium-Windmenü. Bisherige Modi und Auswahl bleiben erhalten.

[Implementierung und gezielte Prüfungen](docs/GR_SNAKE_FLOW_ANIMATION.md) · [Installierbares DEV-Release und Offline-Vorschau](https://github.com/TheDaimos/gewitterradar/releases/tag/v4.11.161-dev). WeatherRouter unverändert; physische Companion-/HA-Abnahme offen.

> **GR 4.11.157 DEV / HA 0.25.64:** [Geschwungene Wind-/Advektionspfeile und dynamische Stromlinien](docs/GR_FLOW_CURVES_01_IMPLEMENTATION.md). Gemeinsame begrenzte Trajektoriengeometrie, gespeicherte Formen und 19 Sprachen. Klassische Modi bleiben Standard; WR 0.10.298 / Loader 301 unverändert. Manuelle VM109-Realabnahme offen.

## V4.11.160 DEV · Premium UI Fix 02 · HA 0.25.67

Eye-Header und metallische Einstellungsbereiche direkt wiederverwendet; Titel und Original-Chevrons einheitlich eingerückt. Long Press nach 600 ms mit nativer Callout-Unterdrückung, toleriertem Touch-Jitter und einem einzigen Aktivierungsweg für Kurzklick, getrennt von Drag. Bestehende Legenden, Wetterdaten und gespeicherte Einstellungen bleiben erhalten.

[Implementierung und Prüfungen](docs/GR_PREMIUM_UI_FIX_02.md) · [Installierbares DEV-Release](https://github.com/TheDaimos/gewitterradar/releases/tag/v4.11.160-dev). Physische Companion-/HA-Abnahme bleibt offen.


## V4.11.159 DEV · Premium UI Consolidation · HA 0.25.66

Gemeinsame Eye-Premium-Komponenten für Wind, Temperatur, Legenden und Kartenansicht. Reparierte Legenden mit getrennten Erklärungen, Skalen und gespeicherter Minimierung; lesbare Klassen und autoritative Advektions-Farbgrenzen. Unabhängige Wind-Schnellaktionen und sichere Klick-/Drag-/600-ms-Long-Press-Bedienung mit Originalicons. Wetterdatenwege und Renderer bleiben geschützt.

[Implementierung und gezielte Prüfungen](docs/GR_PREMIUM_UI_CONSOLIDATION_2026-11-08.md). [Installierbares DEV-Release](https://github.com/TheDaimos/gewitterradar/releases/tag/v4.11.159-dev). Physische Companion-/HA-Abnahme bleibt beim Betreiber.


> **GR 4.11.156 DEV / HA 0.25.63:** [Weltweite Temperatur, kohärente 850-hPa-Advektion, GeoPointContext und Celsius/Fahrenheit/Kelvin](docs/GR_TEMP_WORLD_01.md). Gemeinsame Auslieferung mit dem freigegebenen Original-Temperaturicon. Erfordert WR 0.10.298 / Loader 301; bestehender Wind-/Niederschlagspfad geschützt. Manuelle VM109-Abnahme offen.

## V4.11.153 DEV · 2026-11-07 · HA-Integration 0.25.60

- Drei freigegebene Original-PNGs unverändert als Hi-Res-Master erhalten; verlustfreie WebP-Laufzeitbilder für Kartenschalter, Einstellungs-Zahnrad und Windfahne. Vorbereitete Premium-UI-Commits übernommen, SVG-Master aufbewahrt und inaktiv.
- Direkter verschiebbarer Windschalter oben links mit gemeinsamem globalem Sichtbarkeitszustand. Alle Windoptionen einschließlich Farbfläche, Deckkraft und Pause bleiben erhalten; Windkachel und Einstellungsmenü synchron.
- Bestehende Drag-Architektur, Painter und gültiger 130-%-Puffer wiederverwendet. Keine versteckte Animationsarbeit oder unnötigen identischen Feldabrufe beim Umschalten.
- 41 gezielte Unit-/Vertragsprüfungen und fünf vollständige Desktop-/Android-/iPad-Browseransichten bestanden. Renderer/Interpolation unverändert; WeatherRouter 0.10.297 unverändert. Details: `docs/GR_WIND_QUICKTOGGLE_01.md`.

## V4.11.152 DEV · 2026-11-07 · HA-Integration 0.25.59

- Bestehenden Wind-Canvas intern optimiert: vorbereitete Projektion, wiederverwendete Partikelzustände, exakte U/V-Lookups und kurzzeitige visuelle Richtungsglättung; gleiche Dichte und Farbpalette.
- Begrenzter lokaler RAM-Puffer für 130 % Viewportbreite/-höhe, WR-Gültigkeit, LRU und World-Wrap. Nur sichtbare Fläche animiert; neue Generation samt vorbereiteter Farbfläche atomar übernehmen.
- Farbflächen kooperativ vorbereiten und Bildpuffer wiederverwenden; optionale Performanceanzeige und vorhandene goldene Windmenü-Icons mit 44-px-Touchzielen.
- 36 gezielte GR- und 15 lokale WR-Prüfungen, 15 vollständige Browseransichten. Kontrollierter Vergleich bei gleicher Dichte: mittlere Zeichenzeit 13,46→5,61 ms (CPU-Emulation), 5,81→1,85 ms (Desktop). Keine physische Geräte-/HA-Abnahme. Details: `docs/GR_WIND_PERF_01.md`.

## V4.11.151 DEV · 2026-11-07 · HA-Integration 0.25.58

- Additive WR-V2-Windfeldfähigkeit für zusammenhängende numerische U-/V-Modelldaten; WR 0.10.296 / Loader 299 entscheidet über Quelle, NoData, Abdeckung und Freigabe.
- Bestehender Canvas um kontinuierliche, sanft ein-/ausblendende Strömungssegmente und unabhängig schaltbare Beaufort-Windfarbfläche erweitert. Subpixelrichtung bei Übersichtszoom korrigiert.
- Vorhandene Windfahnen/Pfeile, acht Farben, Premium-Menüs, Windlegende und gespeicherte Einstellungen bleiben erhalten. Kein Druckfarbmodus ohne autoritative Klassifikation.
- Gezielte vollständige Browserprüfungen und geschützte Niederschlags-/Legendenvergleiche; keine private CI oder automatische HA-Installation. Details: `docs/GR_WIND_ANIM_01.md`.

## V4.11.139 DEV · 2026/11 · HA-Integration 0.25.46

- OPERA-Diagnosekarte verwendet die reguläre Niederschlagsebene und Consumer V2 statt des für registrierte Frames ungeeigneten Vorschaupfads.
- Normale WR-Lieferung wird separat von einer isolierten Originaldiagnose ausgewiesen. Anzeige übernimmt Quelle, Zeitstempel, Veraltet-Kennzeichnung und Auswahlgrund von WR; keine zusätzliche GR-Zeitpolitik.
- Veraltete Behauptungen einer grundsätzlich ungeprüften geografischen Orientierung entfernt. TEST69 bleibt abgeschlossen; einzelne ungültige Originale bleiben gesperrt.
- Authentifizierter Kacheltransport, vollständiger atomarer Generationswechsel und gezielte Wiederholung fehlgeschlagener Kacheln unverändert erhalten.
- Paarung mit WR 0.10.287 DEV. Integration und Dashboard bytegleich aus derselben Quelle gebaut; geschützte About-Inhalte unverändert. Neue Realabnahme auf VM109 ausstehend, VM101 unverändert.

## V4.11.138 DEV · 2026/11 · Integration 0.25.45

- OPERA als reguläre, ausschließlich von WeatherRouter ausgewählte Consumer-V2-Niederschlagsquelle.
- Authentifizierte same-origin RATE-Kacheln mit Bearer-Header und Blob-Dekodierung; keine Tokens in URLs.
- Neue Generationen laden verdeckt. Erfolgreiche Kacheln bleiben erhalten; ausschließlich fehlgeschlagene OPERA-Koordinaten werden mit begrenzter Parallelität erneut angefordert.
- Kein Abbruch einer laufenden OPERA-Generation durch Staging-/Watchdog-Zeitlimits; kein V1-Fallback wegen vorübergehender OPERA-Kachelfehler. Umschaltung erst bei vollständig darstellbarem Sichtfeld.
- WR-Metadaten bestimmen Gültigkeit und Veraltet-Kennzeichnung. Neue Radarzyklen und Policyänderungen lösen eine erzwungene V2-Aktualisierung aus.
- Integration und Dashboard werden deterministisch aus derselben Quelle gebaut. Geschützte About-Inhalte unverändert.
- DEV VM109: WR 0.10.286 und GR 0.25.45 per DRA installieren, HA neu starten, Frontend neu laden. Keine HA-Realabnahme; VM101 unverändert.

# Changelog

## 2026/10 – V4.11.87 DEV (P7-010 – WR 0.10.152 V2-Mosaik)

- Consumer V2 mit optionaler, ausdrücklich aktivierbarer älterer **globaler** Satellitengrundlage (bis 12 Std.) bei weiter strengem 15-Minuten-Limit für aktuelle Radarquellen.
- V2-Validator, Legende und Diagnose unterscheiden Bildzeit UTC, Datenalter, `current` und `older_background`. Bestehende räumliche Begrenzung und Kachelbudgets bleiben erhalten.
- Consumer V1 unterstützt begrenzte, vom WR-Katalog ausdrücklich zugelassene Ereigniszeitfenster, Ereignisstatus, Feed-Frische und Seitenaufteilung.
- V1-Rückfall und gemeinsame Korrelationskennung unverändert. Mehrquellen-Karten-Realtest und FLK-01-Geräteabnahme weiterhin offen.

## 2026/10 – V4.11.86 DEV (P7-010 V2-Datenalter-Vergleich)

- **Diagnose:** Zwei kontrollierte Consumer-V2-Anfragen (900 gegenüber 43200 Sekunden maximales Datenalter), ein gemeinsamer Kartenausschnitt und separate Korrelationskennungen zur Nachverfolgung im WR-API-Monitor.
- **Zeitqualität:** V2-Ergebnis enthält nur sichere Quellenmetadaten zu UTC-Gültigkeitszeit, tatsächlichem Alter, Messmethode, Quellenstatus und redigierten WR-Einschränkungen; getrennte JSON-Rubrik `v2_age_comparison`.
- **Kein Einfluss auf Kartenbetrieb:** Produktive 900-Sekunden-Altersgrenze, 180-Sekunden-Kohärenzfenster, Bildkacheln und V1-Rückfall bleiben unverändert.
- **Auslieferung:** V4.11.86 DEV / `41186r1` / `E411-86A1` / HA `0.25.4`; Regressionen und Realabnahme getrennt.
- **Realtests:** Zuerst V2-A/B-Diagnose mit zwei korrelierten WR-Monitoreinträgen; danach eigenständige Mosaikprüfung. Keine automatische Freigabe historischer NASA-Daten als aktueller Radarstand. FLK-01 separat.

## 2026/10 – V4.11.85 DEV (P7-010 Consumer API V2 – technischer Realtestkandidat)

- **API V2:** Eigenständiger Schnittstellentest in der Weather Engine mit kontrollierter WebSocket-Anfrage, verbindlicher Korrelationskennung, Antwortvalidierung und begrenztem JSON-Diagnoseexport.
- **Mehrquellenmosaik:** Bestehende P7-010-Mosaikmodule aktiv im Niederschlagskartenpfad; maximal zwölf Gesamtquellen und vier örtlich geeignete Quellen je Kachel. Bestehendes Quellenrouting verbleibt ausschließlich im WeatherRouter.
- **Rasterlebenszyklus:** Ersatzebenen warten zusätzlich auf den Leaflet-Ladeabschluss; beim Entfernen werden laufende Kachelabrufe und die gemeinsame Warteschlange beendet. Keine Neubewertung von Anbietern in GR.
- **Zeit und Ausfälle:** Unterscheidung von Transport-, Vertrags-, Vorbereitungs- und Darstellungsfehlern; zeitlich abweichende Teilmosaike werden diagnostiziert; gemeinsamer V1/V2-Korrelationsbezug; vorläufig 20 Sekunden Clientfrist.
- **Version:** V4.11.85 DEV / `41185r1` / `E411-85A1` / native Integration `0.25.3`. Automatisierte Prüfungen und HA-Realtests sind getrennt zu bewerten.
- **Abnahmegrenzen:** Echte API-V2-Monitor-Korrelation, geografisch korrektes Kuba–Atlantik–Europa-Mosaik und Geräteprüfung sind nicht allein durch den Code nachgewiesen. **FLK-01 bleibt offen.**

## 2026/10 – V4.11.84 DEV (FLK-01, Weather Engine)

- Niederschlag: Identische V1-Raster werden nicht neu erstellt; bei neuen Daten bleibt die bisherige Ebene bis zum vollständigen Laden erhalten. Veraltete, fehlerhafte oder abgebrochene Ersatzebenen werden sicher verworfen.
- Weather Engine: kompakteres responsives Einstellungsraster, aktive API V1/V2 getrennt vom WeatherRouter-V1-Verbindungsstatus.
- Versions-/DRA-Kennung: V4.11.84 DEV / 41184r1 / E411-84A1 / Integration 0.25.2. Geräte- und V2-Realabnahme ausstehend; Details in [Release Notes](docs/RELEASE_NOTES_V4_11_84_DEV.md).


## V4.11 DEV – zusammengeführter Entwicklungsstand bis V4.11.68 · 13.10.2026

**Ausführliche Entwicklungs- und Verbesserungsübersicht:** [V4.11-Gesamtchronik](docs/RELEASE_NOTES_V4_11_GESAMTCHRONIK_DEV.md). Diese ergänzt die bestehenden Einzelversionsberichte, ersetzt sie nicht und ist **keine FINAL-Freigabe**.

- **WeatherRouter:** Consumer-V1-Anbindung, providerneutraler Niederschlagsradar, räumliches Kachelvorladen, Zeitplayer mit Doppelpufferung; kompakte Legende, Transparenzregelung, Darstellungsprofile und konfigurierbares Aktualisierungsintervall. Weitere Wetterdienste und die vollständige WeatherRouter-Integration bleiben in Entwicklung.
- **Bedienung:** Zentrale Project-Hub-Einbindung, klassische und moderne Einstellungen, verbesserte horizontale Menüanimationen, mobile Standortlisten und verschiedene gerätespezifische Darstellungsfehler korrigiert.
- **Karte und Schutzfunktionen:** Android-3-Finger-Gestenschutz, dauerhaft wiederverwendete Cluster- und Einzelblitzmarker, bereinigte Moduldiagnose und stabilisierte Standort-Kamerafahrt.
- **Standortzoom:** Einstellbare automatische Radiuseinpassung oder feste Zielzoomstufen 5–18 nach gespeichertem Standortwechsel.
- **V4.11.68:** Schutz vor extrem großen grafischen Radiuskreisen/SVG-Auren. Anwender bestätigt in der Geräteprüfung flüssige Karte und moderne Menüführung, hohe Zoomstufen bis 18 und stabile Bedienung im bisherigen Testzeitraum. Die vorherige starke Verlangsamung wurde nicht mehr beobachtet. Akku- und Temperaturverbesserungen sind plausibel, aber noch nicht gemessen.
- **Zurückgestellt:** Auf Android kann nach Companion-App-Neustart und Änderung der Zielzoomstufe einzig der erste Standortwechsel einmalig die vorherige Stufe verwenden; danach funktioniert die Auswahl korrekt. Mehrfach reproduziert, geringe Priorität.

**Aktueller Stand:** V4.11.68 DEV · `41168r1` · `E411-68A1` · Integration `0.25.0`. Keine Änderung an `main` oder `deploy/dev` durch die Dokumentationsnachträge.

## V4.11.08 DEV · Project Hub Popup-Nachlauf · 2026-10-02

- `ui.project-hub` auf **1.1.1**: Host-Popup liegt jetzt auf der obersten reservierten Ebene `2147483647` und damit sicher vor Settings (`2147483645`) sowie Moduldiagnose (`2147483646`).
- Popup-Geometrie nutzt `visualViewport`/Viewport-Höhe dynamisch und darf auf großen Bildschirmen bis **1080 px** hoch werden; bei Rotation/Viewport-Änderung wird die Größe nachgeführt.
- Inhalt und zentrale Project-Hub-Runtime V0.2 RC1 bleiben unverändert.
- Modulsatz **E411-08A3**, native Integration **0.23.7**; gezielter Project-Hub-/Manifest-Cache-Buster **41108r3**.

## V4.11.08 DEV · Project Hub V0.2 RC1 Nachlauf · 2026-10-02

- `ui.project-hub` auf **1.1.0**: Signatur öffnet die lokale Project-Hub-Runtime unmittelbar als internes Host-Popup; kein verzögertes `window.open()` mehr.
- Health-Probe aktualisiert nur den Online-/Offline-Status; Remote-HTML/JS wird weiterhin nicht in Gewitterradar eingebettet.
- Zentralen Project-Hub-Stand **V0.2 RC1** übernommen: schlanke Runtime-HTML, lokale Retina-WebP-Assets, Desktop-Kopf weiter rechts, mobile Zentrierung.
- Projektkarten besitzen zwei vertikale Aktionen: **GitHub** und **Projektseite**. Gewitterradar verweist auf seine Pages-Projektseite; übrige Projektseiten zeigen deaktiviert `Projektseite · folgt`.
- Modulsatz **E411-08A2**, native Integration **0.23.6**. Produktversion und Runtime-Basis bleiben V4.11.08 / 41108r1.

## V4.11.08 DEV · 2026/10 (Entwicklung, kein öffentlicher Release)

- Daimos Project Hub als eigenständiges Laufzeitmodul `ui.project-hub@1.0.0`; die bestehende Signatur bleibt Darstellung und Einstiegspunkt.
- Passive HTTPS-Bildprobe auf `health.svg`; kein Remote-HTML/JavaScript im Gewitterradar-Kontext.
- Online wird die Pages-Root separat mit `noopener,noreferrer` geöffnet; offline/ungültig/Timeout nutzt die autarke lokale Miniansicht.
- Dashboard und native Integration erhalten denselben Modul-, Konfigurations- und Offlinebestand; DRA transportiert ihn über den bestehenden `replace_directory`-Vertrag.
- Rückfallpunkt: `freeze/v4.11-pre-project-hub-2026-10-02` auf `d5113b164046e478fe018cb12cea91eb85697a3f`.
- Identität: `4.11.08`, `V4.11.08 DEV`, `V4.11.08-DEV-2026-10-02`, Runtime `41108r1`, Modulsatz `E411-08A1`, native Integration `0.23.5`.
- `core.manifest` 1.2.54; **27 Laufzeitmodule**. About, Karte, Weather-Engine und Signaturgrafik bleiben unverändert.

## V4.11.05 DEV · 2026/10 (Entwicklung, kein öffentlicher Release)

- Erster providerneutraler **Radar-Zeitverlauf** direkt auf der Gewitterradar-Karte: Vergangenheit, aktueller Zeitpunkt und Vorhersage werden aus der vom WeatherRouter gelieferten Raster-Timeline abgeleitet.
- Bedienung mit Zurück/Vor, **Jetzt**, Wiedergabe/Pause und Zeitregler. Der Player erscheint nur, wenn die geroutete Quelle tatsächlich mehrere Radarzeitpunkte liefert; Einzelbild-Quellen bleiben vollständig nutzbar.
- Keine DWD-Sonderlogik im Gewitterradar: Anzahl und Zeitpunkte stammen vollständig aus Consumer V1. DWD kann aktuell bis zu 72 Analyse-/Vorhersageframes liefern, der Player nimmt jedoch keine feste Framezahl an.
- Framewechsel mit **Doppelpufferung**: der nächste Rasterzeitpunkt wird unsichtbar vorbereitet und erst nach erfolgreichem Laden eingeblendet, um leere/helle Zwischenbilder zu vermeiden.
- Während laufender Wiedergabe erhält die zeitliche Vorladung Vorrang vor dem großen räumlichen Zusatzpuffer; nach Pause oder manueller Auswahl wird der konfigurierte räumliche Puffer für den gewählten Zeitpunkt wieder aufgebaut.
- Kartenlegende zeigt abhängig vom gewählten Frame **Vergangenheit / Jetzt / Vorhersage** sowie die zugehörige Uhrzeit.
- Zeitplayer richtet seinen Abstand dynamisch nach der realen Höhe der Kartenlegende aus und wird in den Browserprofilen auf Desktop, iPad und Android auf Kartenbegrenzung und Überlappungsfreiheit geprüft.
- Weather-Engine zeigt zusätzlich den Status **Radar-Zeitverlauf** und die tatsächlich verfügbare Anzahl von Radarzeitpunkten.
- Kanonische DEV-Identität: Produkt `4.11.05`, Anzeige `V4.11.05 DEV`, Build `V4.11.05-DEV-2026-10-01`, Runtime `41105r1`, Modulsatz `E411-05A1`, native Integration `0.23.4`.
- `weather.precipitation-layer` auf `1.2.0`, `core.manifest` auf `1.2.51`; Gesamtzahl bleibt bei 26 Laufzeitmodulen.
- V4.11.04 bleibt die real abgenommene Radar-/Pufferbasis; V4.11.05 benötigt noch die reale Android-/DRA-Abnahme des Zeitverlaufs.

## V4.11.04 DEV · 2026/09 (Entwicklung, kein öffentlicher Release)

- Behebt einen real entdeckten V4.11.02/V4.11.03-Fehler: Das Modul `weather.precipitation-layer` war geladen und vollständig implementiert, aber sein Einstellungsblock wurde beim Aufbau des Dialogs nicht eingehängt.
- `ui.skeleton` ruft nun nach `_mountWeatherRouterSettings()` zusätzlich `_mountWeatherRadarSettings()` auf. Dadurch erscheinen in der Weather-Engine tatsächlich **„Niederschlagsradar · Kartenebene“** und **„Radar-Vorladebereich“**.
- Regressionstest verschärft: Beide Auslieferungen werden auf Desktop, iPad, iPad Pro, Android Hochformat und Android Querformat explizit auf Radar-Schalter, Pufferprofil und Pufferstatus geprüft.
- Kanonische DEV-Identität: Produkt `4.11.04`, Anzeige `V4.11.04 DEV`, Build `V4.11.04-DEV-2026-09-30`, Runtime `41104r1`, Modulsatz `E411-04A1`, native Integration `0.23.3`.
- `ui.skeleton` auf `1.1.17`, `core.manifest` auf `1.2.50`; Gesamtzahl bleibt bei 26 Laufzeitmodulen.
- Der bereits in V4.11.03 erfolgreich real geprüfte automatische Updatewächter bleibt unverändert und soll beim Wechsel V4.11.03 → V4.11.04 erneut im Realbetrieb bestätigt werden.
- Reale Android-Abnahme am 01.10.2026 bestanden: Radar-Schalter und Vorladepuffer sichtbar, DWD-Radardaten auf der Karte dargestellt, Attribution vorhanden und paralleler Blitzortung-/Instrumentenbetrieb ohne erkennbare Regression.

## V4.11.03 DEV · 2026/09 (Entwicklung, kein öffentlicher Release)

- Niederschlagsradar um einen **konfigurierbaren räumlichen Vorladepuffer** erweitert, damit beim Verschieben und Zoomen der Karte bereits angrenzende Radarkacheln bereitstehen können.
- Verständliche Pufferprofile: **Aus**, **Klein (+15 % je Seite)**, **Normal (+30 % je Seite, empfohlen)**, **Groß (+50 % je Seite)** und **Benutzerdefiniert (0–100 % je Seite)**.
- Der Prozentwert bezieht sich bewusst auf jede Seite des aktuell sichtbaren Kartenausschnitts. `Normal` entspricht damit theoretisch bis zu 2,56× sichtbarer Fläche; die tatsächliche Vorladung wird zusätzlich begrenzt.
- Harte Ressourcengrenzen verhindern unkontrolliertes Vorladen großer Ansichten: Klein max. 24 Zusatzkacheln / ca. 8 MiB, Normal 48 / ca. 16 MiB, Groß 96 / ca. 32 MiB, Benutzerdefiniert max. 128 Kacheln und ca. 40 MiB geschätzter dekodierter Bildspeicher.
- Die Speichergrenze berücksichtigt die reale Kachelgröße; bei 512px-Kacheln reduziert sich deshalb automatisch die zulässige Kachelanzahl.
- Maximal vier Vorladeanforderungen gleichzeitig; bei unsichtbarer Anwendung wird nicht aggressiv vorgeladen.
- Bereits fertig vorgeladene Kacheln werden beim späteren echten Kartenbedarf wiederverwendet; alte, nicht mehr relevante Einträge werden begrenzt verdrängt.
- Einstellungen zeigen Profil, Prozentwert, theoretischen Flächenfaktor, Kachel-/Speichergrenze sowie aktuelle Anzahl vorbereiteter und ladender Zusatzkacheln.
- Kanonische DEV-Identität: Produkt `4.11.03`, Anzeige `V4.11.03 DEV`, Build `V4.11.03-DEV-2026-09-30`, Runtime `41103r1`, Modulsatz `E411-03A1`, native Integration `0.23.2`.
- `weather.precipitation-layer` auf `1.1.0`, `core.manifest` auf `1.2.49`; Gesamtzahl bleibt bei 26 Laufzeitmodulen.
- Zeitliche Radar-Pufferung mehrerer Vergangenheit-/Vorhersageframes ist bewusst noch nicht Bestandteil dieses Schritts; V4.11.03 puffert räumlich den aktuellen Radarzeitstand.
- V4.10 FINAL und `main` bleiben unverändert; Entwicklungs-PR #28 bleibt Entwurf.

## V4.11.02 DEV · 2026/09 (Entwicklung, kein öffentlicher Release)

- Erster produktiver, providerneutraler **Niederschlagsradar als Kartenebene** über WeatherRouter Consumer V1 (`weather.radar.precipitation`, Ressourcentyp `raster_tile`).
- WeatherRouter entscheidet Quelle und Abdeckung; Gewitterradar enthält keine DWD-spezifische Routinglogik. XYZ- und WMS/BBOX-Kacheln werden unterstützt.
- Kartenebene mit eigenem Leaflet-Bereich, konservativer Kachelpufferung, nativer Zoomgrenze mit sauberem Hochskalieren, schaltbarer Darstellung sowie Quelle, Datenalter, Abdeckung, Attribution und optionaler Provider-Legende.
- Radar-Abfragen ressourcenschonend begrenzt: globaler Neuabruf, Ansichtswechsel und identische Ansichten besitzen getrennte Mindestintervalle; Kartenbewegungen werden entprellt.
- Neue Module `weather.precipitation-layer@1.0.0` und `core.update-watch@1.0.0`; insgesamt **26 Laufzeitmodule** mit vollständiger Modulansicht in allen 19 Sprach-/Dialektvarianten.
- Versions- und Cache-Vertrag vereinheitlicht: Produkt `4.11.02`, Anzeige `V4.11.02 DEV`, Build `V4.11.02-DEV-2026-09-30`, Runtime `41102r1`, Modulsatz `E411-02A1`, native Integration `0.23.1`.
- Neuer Laufzeit-Updatewächter prüft das installierte Laufzeitmanifest ohne Browsercache und kann nach einem DRA-Update einmalig kontrolliert neu laden; die stabile Home-Assistant-Ressource bleibt unverändert registriert.
- Der historische Browservertrag unterscheidet jetzt kanonische DEV-Laufzeiten von stabilen Veröffentlichungen, ohne den Schutz `stabile Version darf kein DEV tragen` aufzuweichen.
- WeatherRouter Consumer V1 wurde ergänzend korrigiert, damit bereits vorhandene sichere Raster-Legenden nicht mehr beim Normalisieren verworfen werden.
- Blitzortung bleibt als unabhängiger Datenpfad unverändert; die hybride Weather-Engine wird durch den neuen Radar-Layer nicht ersetzt.
- Entwicklungs-PR #28 bleibt Entwurf; `main` und die eingefrorene V4.10 FINAL bleiben unverändert.

## V4.11.01 DEV · 2026/09 (Entwicklung, kein öffentlicher Release)

- Start auf der eingefrorenen Veröffentlichung `v4.10` / `3111e9d27a62adf97d37cccb8066cc9a0803c128` im Zweig `feature/v4.11-development`; V4.10 FINAL bleibt unverändert.
- Eindeutige sichtbare DEV-Kennung aus dem Anwendungsmanifest; Hauptfenster, Build, DRA-`BUILD_VERSION`, Modul- und Laufzeitmanifest werden konsistent geprüft. Native Integration als Entwicklungsfassung 0.23.0.
- Eigenständiger, optionaler WeatherRouter-Consumer-V1-Adapter über den authentifizierten Home-Assistant-WebSocket-Kanal: Discovery, Capability-Abfrage, Resolve, Ressourcentyp-Validierung und kontrollierte fachliche Nichtverfügbarkeit.
- Neuer Einstellungsabschnitt „Weather-Engine“ mit Verbindungstest und expliziten, nur auf Anforderung ausgeführten Abfragen von Niederschlag, zusätzlichen Blitzbeobachtungen und amtlichen Warnungen, inklusive Quelle und Aktualität.
- Transparentes WeatherRouter-V004-Emblem aus dem WeatherRouter-Grafikarchiv als 256px-PNG in beiden Auslieferungen; separate geschützte 512px-Rendition. Originalmaster im WeatherRouter-Repository unverändert.
- Nun 24 Laufzeitmodule; Modulansicht für alle 19 Sprach-/Dialektvarianten um das WeatherRouter-Modul ergänzt.
- Keine automatische Blitzquellen-Umschaltung, keine neue Niederschlags-Kartenebene und keine Monitored-Area-Backendaktivierung durch diesen ersten DEV-Kandidaten. Realer externer WeatherRouter-Consumer-Test und DRA-Abnahme stehen noch aus.
- Entwicklungs-PR #28 bleibt Entwurf; weder `main` noch `v4.10` werden durch diesen Eintrag verändert.


## V4.10 FINAL · 2026/09 (2026-09-30)

- Öffentliche Produktversion V4.10 aus dem vollständig real abgenommenen technischen R40-Stand.
- Sichtbare Hauptfenster-Plakette V4.10; Release-Build V4.10-RELEASE-2026-09-30; native Integration 0.22.0.
- 23 Module; historische V4.10-Mengenangaben 28 Medaillon-Designs und 18 Pfeilvarianten unverändert.
- Sieben ausdrücklich geplante V4.11-Vorhaben im deutsch-/englischsprachigen Versionsverlauf.
- Reine Release-Normalisierung ohne funktionale Erweiterung der akzeptierten R40-Produktfunktionen.
- PRE-MERGE-, Post-Merge-, Diagnose-, Hi-Res- und Golden-Master-Gates bleiben verbindlich.


## V4.10.02 DEV – R33 · Mobile-Kompass & Hilfe-Feinschliff (2026-09-29)

- sehr schmale Touch-Anzeigen bis **520 px** nutzen nach Entfernung des alten Kompass-Selectors den frei gewordenen Kopfraum; Kompassfeld und nachfolgende Inhalte rücken geschlossen nach oben.
- iPad, Tablet und Desktop bleiben von dieser Geometrieänderung ausdrücklich unberührt; sichtbare Diagnose-Testtaster verhindern zusätzlich das mobile Zusammenklappen.
- im Hilfeabschnitt **„Kompass, Medaillon & Pfeile“** wurden die **Aura-Effekte ans Ende** verschoben, damit Auswahl und Bedienung der Instrumente zuerst zusammenhängend erklärt werden.
- neues Premium-Icon für den Instrument-Hilfeabschnitt ergänzt: eigener transparenter **2048×2048 Hi-Res/Vektor-Master** unter `artwork/help-icons/hires/`.
- für die tatsächliche Hilfeanzeige wird eine **68×68-PNG-Ableitung als 2× Retina für 34×34 CSS-Pixel** direkt eingebettet.
- der neue Hi-Res-Master ist in den verbindlichen Asset-Retentionsvertrag aufgenommen und damit dauerhaft geschützt.
- technischer Stand: **V4.10.02-MODULAR-DEV-R33-2026-09-29**, Runtime **41002r13**, Feature-Cache **41002r33**, Modulsatz **D33A-5E9B**.
- kein Merge nach `main` und keine öffentliche Veröffentlichung durch diese Änderung ausgelöst.

## V4.10.02 DEV – R32 · V4.10-Abschlussblock (2026-09-29)

- **Kompasswahl und Aura-Effekte entkoppelt:** Das gewählte Kompassdesign bleibt jetzt auch bei ausgeschalteten Aura-Effekten erhalten und kann weiterhin über das Kompass-Popup gewechselt werden.
- den alten Kompass-Selector oberhalb des Instruments entfernt; die Kompassauswahl erfolgt ausschließlich über das Instrument-Popup.
- den nicht mehr benötigten Punkt **Selector-Design** aus den Einstellungen entfernt.
- Kompass-Popup bleibt unabhängig vom Aura-Zustand vollständig bedienbar.
- **V4.10-Hilfe auf 19 Sprachvarianten erweitert:** eigener Abschnitt für Kompass-, Medaillon- und Pfeilauswahl, Aura-Trennung sowie verschiebbare und skalierbare Vollbild-Instrumente.
- **Mouse-over-/Tooltip-Audit:** alle benutzerseitigen festen Mouse-over-Texte der Hauptoberfläche auf die gewählte Sprache umgestellt beziehungsweise durch dynamisch übersetzte Texte abgesichert.
- sichtbare Bedienelemente der Kompass-/Medaillon-Auswahl wie Vollbild-Größe, Auswahl, Medaillon, Pfeil und Vorschau ebenfalls mehrsprachig gemacht.
- automatischen V4.10-Mehrsprachen-Vertrag erweitert: alle 19 Sprachvarianten müssen die neuen Picker-, Tooltip- und Hilfetexte vollständig enthalten.
- Versionshinweise zu V4.10 überarbeitet: **„Vom Monolithen zur modularen Architektur“**, Aufteilung in **23 Module** mit eigener Identität und Versionierung sowie zusätzlicher Abschnitt zu den sichtbaren UI- und Bedienverbesserungen.
- überzogene beziehungsweise interne Formulierungen wie „über Jahre gewachsen“, die 504er-Fit-Matrix und DRA aus dem öffentlichen V4.10-Beitrag entfernt.
- Roadmap bleibt nach V4.10 auf **„Implementierung von Wetterdiensten & Wetterereignissen durch WeatherRouter.“** fokussiert.
- technischer Stand: **V4.10.02-MODULAR-DEV-R32-2026-09-29**, Runtime **41002r14**, Feature-Cache **41002r32**, Modulsatz **D32A-5E9B**.
- kein Merge nach `main` und keine Veröffentlichung durch diesen Abschlussblock ausgelöst.

## V4.10.02 DEV – Roadmap-Bereinigung & V4.10-Beitrag (2026-09-29)

- Zukunfts-Roadmap in der Release-History auf einen einzigen nächsten Hauptblock reduziert: **Implementierung von Wetterdiensten & Wetterereignissen durch WeatherRouter**.
- unterschiedliche Medaillons sowie die verbesserte Kompass-/Medaillon-Auswahl sind ausdrücklich Bestandteil von V4.10 und keine zukünftigen Roadmap-Punkte mehr.
- neuer V4.10-Beitrag **„Vom Monolithen zum modularen Gewitterradar“** beschreibt Umfang und Bedeutung der Modularisierung einschließlich Modularchitektur, Instrumentenausbau, 28 Medaillons, 18 Pfeilvarianten, 504er-Fit-Matrix, Diagnose-/Regression-Schutz und DRA-Bereitstellung.
- englische Release-History parallel aktualisiert.
- `ui.skeleton` auf **1.1.8** angehoben und Frontend-Vertrag entsprechend nachgezogen.
- kein Merge nach `main`, keine Veröffentlichung und kein Release durch diese Änderung ausgelöst.

## V4.10.02 DEV – Modularisierungs-Schlachtplan offiziell abgeschlossen (2026-09-29)

- Nutzer hat den Gewitterradar-V4.10.02-Modularisierungs-Schlachtplan ausdrücklich als **offiziell abgeschlossen** erklärt.
- R31 bleibt der vollständig geprüfte technische DEV-Kandidat mit 5/5 zentralen CI-Prüfungen.
- iPad-Focus-/Tap-Ring-Fix real bestanden.
- ältere, durch spätere Schleifen überholte offene Zwischen-Checkboxen gelten nicht mehr als aktive Restarbeiten.
- neue Arbeiten beginnen als neuer separater Arbeitsblock.
- kein Merge nach `main`, keine Veröffentlichung und kein Release durch diesen Abschluss ausgelöst.

## V4.10.02 DEV R31 – iPad Trend-Fokusrahmen + Shared-Frontend-Vertrag (2026-09-29)

- iPad/WebKit-Fokus-/Tap-Artefakt an der Trendanzeige bereits in R31 produktiv korrigiert; keine erneute Ursachenanalyse oder Änderung der abgenommenen Medaillon-/Pfeil-Logik.
- `ui.skeleton` auf **1.1.7** mit explizitem Unterdrücken des blauen Tap-/Focus-Rings für `#trend-box` / `#trend-icon` und relevante Focus-Zustände.
- Touch-Pfad in `fullscreen.map-display` entfernt den Trendfokus vor dem Öffnen des Medaillon-/Pfeil-Pickers und stellt ihn beim Schließen auf groben Touch-Geräten nicht künstlich wieder her.
- Build `V4.10.02-MODULAR-DEV-R31-2026-09-29`, Feature-Cache `41002r31`, Runtime-Cache `41002r13`, Modulsatz `D31A-5E9B`.
- Modulstände: `core.manifest 1.2.37`, `fullscreen.map-display 1.0.29`, `ui.skeleton 1.1.7`, `diagnostics.cockpit 1.5.1`.
- veralteten Shared-Frontend-Testvertrag von `ui.skeleton 1.1.6` auf **1.1.7** aktualisiert.
- finaler technischer Kandidat `e2040a4afffa04da87d8cc4421becac7576217a7`: **5/5 zentrale CI-Prüfungen grün**.
- `deploy/dev` exakt auf diesen Kandidaten gesetzt und per Compare als **identical** verifiziert (0 voraus / 0 zurück).
- reale DRA-/iPad-Abnahme bestanden: Nach Tippen auf die Trendanzeige sowie Öffnen/Schließen des Medaillon-/Pfeil-Pickers tritt der blaue Focus-/Tap-Rahmen nicht wieder auf; Desktop-/Android-Regressionsgegenprobe bleibt offen.
- kein Merge nach `main` und keine Veröffentlichung erfolgt.

## V4.10.02 DEV R27 – Drag-Schutz bei Blitzupdates + weißerer Vorschau-Glow (2026-09-29)

- Vollbild-Drag für Lokations-Pille, Kompass und Trend/Medaillon gegen asynchrone Positions-Synchronisierung während aktiver Blitzereignisse geschützt.
- `_positionMapCompassOverlay()`, `_positionMapMedallionOverlay()` und `_positionMapLocationOverlay()` verändern die Position nicht mehr, solange der jeweilige Drag-Zustand aktiv ist.
- dadurch dürfen Blitz-/Resize-/Renderzyklen das gerade gezogene Instrument nicht mehr auf seine gespeicherte Ausgangsposition zurücksetzen.
- Vorschau-Umschalter **Starr / Animation** unter die aktive Chevron-Navigation verschoben und optisch zurückgenommen.
- Vorschau-Halo deutlich in Richtung Weiß verschoben: nahezu weißer Kern, warmweiße Zwischenzone, nur noch minimal warmer Außenanteil.
- zusätzlicher weißer Lichtsaum verbessert die Trennung des gold-/messingfarbenen Medaillons vom dunklen Hintergrund.
- Build `V4.10.02-MODULAR-DEV-R27-2026-09-29`, Feature-Cache `41002r27`, Runtime-Cache `41002r13`, Modulsatz `D31A-5E97`.
- Modulstände: `core.manifest 1.2.33`, `fullscreen.map-display 1.0.25`.
- technischer Kandidat `64b8805a661b7f7e7212fc1017ed1ece58cfe98c`: 5/5 zentrale CI-Prüfungen grün.
- `deploy/dev` exakt auf diesen Kandidaten gesetzt und als `identical` verifiziert.
- reale DRA-/HA-Abnahme unter echten Blitzereignissen bleibt offen.

## V4.10.02 DEV R26 – Vorschau unabhängig vom Live-Trend + kompakter Picker (2026-09-29)

- Medaillon-/Pfeil-Zähler im Auswahl-Pop-up auf reine `xx / xx`-Anzeige verkürzt; einzeilig und mit kompakterer Mittelspalte.
- neuer Vorschau-Umschalter **Starr / Animation**; Standard ist **Starr**.
- Pfeil im Auswahl-Pop-up ist außerhalb des Diagnosemodus immer sichtbar, auch wenn aktuell kein Gewittertrend vorhanden ist.
- Vorschau verwendet weiterhin die produktive 504er-Paar-Kalibrierung für Pfeilgröße und X/Y-Mittelpunkt.
- Animation nutzt die vorhandene Diagnose-Sweep-Bewegung, ohne den Live-Zustand der Karte zu verändern.
- Vorschau optisch mit dezentem warmweiß-goldenem Halo und zusätzlicher Tiefenwirkung veredelt.
- doppelte Prozentanzeige bei der Vollbild-Größe entfernt; Schnellwahl, 15–300-%-Regler und direkte Eingabe bleiben bestehen.
- Build `V4.10.02-MODULAR-DEV-R26-2026-09-29`, Feature-Cache `41002r26`, Runtime-Cache `41002r13`, Modulsatz `D31A-5E96`.
- Modulstände: `core.manifest 1.2.32`, `fullscreen.map-display 1.0.24`.
- technischer Kandidat `efabc9cbff47b29e0f173e557ad9d1338bc51a5d`: 5/5 zentrale CI-Prüfungen grün und exakt nach `deploy/dev` promotet.
- reale DRA-/HA-Sichtprüfung bleibt offen.

## V4.10.02 DEV R25 – kompakte Auswahl + robuste 15–300-%-Eingabe (2026-09-28)

- Medaillon-Pop-up auf einen kompakten Umschalter **Medaillon / Pfeil** umgestellt; nur die aktive Chevron-Navigation wird angezeigt.
- normale Hauptanzeige bewusst reduziert auf **Medaillon · x / 28** bzw. **Arrow · x / 18**.
- technische IDs erscheinen nur noch bei aktiver Diagnose als Zusatzzeile, z. B. **Medaillon: trend_17 · 17 / 28** bzw. **Pfeil: arrow_02 · 3 / 18**.
- zuletzt aktiver Auswahlmodus wird sitzungsbezogen gespeichert.
- freie Vollbild-Größeneingabe gegen laufende UI-Synchronisierung geschützt: das Feld darf während der Bearbeitung nicht mehr überschrieben werden.
- Prozentfeld als dreistelliges numerisches Textfeld umgesetzt, damit ein Wert wie `100` vollständig gelöscht und anschließend z. B. `300` eingegeben werden kann.
- Übernahme der Direkteingabe erst bei Enter oder Fokusverlust; Escape verwirft die noch nicht bestätigte Eingabe.
- Schieberegler 15–300 % bleibt für Live-Anpassung erhalten; Schnellwahltasten 50/75/100/125/150 % bleiben ebenfalls erhalten.
- produktive 504er-Medaillon-/Pfeilkalibrierung und geschützte Diagnosegeometrie bleiben unverändert getrennt.
- Build `V4.10.02-MODULAR-DEV-R25-2026-09-28`, Feature-Cache `41002r25`, Runtime-Cache `41002r13`, Modulsatz `D31A-5E95`.
- Modulstände: `core.manifest 1.2.31`, `fullscreen.map-display 1.0.23`.
- finaler technischer R25-Kandidat `860100d2e95ce706404b7fe8c93ad807e4a905e8`: **5/5 zentrale CI-Prüfungen grün**.
- `deploy/dev` exakt auf den R25-Kandidaten gesetzt und mit **ahead 0 / behind 0 / identical** verifiziert.
- reale DRA-/HA-Abnahme der neuen kompakten Auswahl und der Direkteingabe bleibt offen.

## V4.10.02 DEV R21 – produktive Medaillonkalibrierung + Vollbild-Instrumentskalierung (2026-09-28)

- finale reale Kalibrierung vollständig übernommen: 28/28 Augenreferenzen und 504/504 Medaillon-/Pfeil-Kombinationen.
- 504 bestätigte Paarwerte als stabile Produktdatenmodule integriert; bestehende `trend_XX`-/`arrow_XX`-IDs bleiben unverändert.
- Produktdarstellung verwendet nun paarweise Pfeilgröße sowie X/Y-Mittelpunkt aus dem final abgenommenen Datensatz.
- Diagnosegeometrie bleibt ausdrücklich entkoppelt und verwendet weiterhin die geschützte Referenzlage; produktive Kalibrierung beeinflusst Mess-/Diagnoseverträge nicht.
- Kompass- und Medaillon-Pop-up jeweils um **Vollbild-Größe** erweitert: 50 / 75 / 100 / 125 / 150 % sowie freie Eingabe 15–300 %.
- Kompass- und Medaillon-Skalierung werden getrennt persistent gespeichert und auf die responsive Vollbild-/Fenster-Ausgangsgröße angewendet.
- Build `V4.10.02-MODULAR-DEV-R21-2026-09-28`, Feature-Cache `41002r21`, Runtime-Cache `41002r13`, Modulsatz `D31A-5E91`.
- Modulstände: `core.manifest 1.2.27`, `fullscreen.map-display 1.0.20`, `ui.skeleton 1.1.4`.
- Finaler technischer R21-Kandidat `71d0ba949afa3ff6a2b31d91d8f88e9140379353`: 5/5 zentrale CI-Prüfungen grün.
- Reale DRA-/HA-Abnahme der produktiven Kalibrierung und der neuen 15–300-%-Vollbildskalierung bleibt als nächster Schritt offen.

## V4.10.02 DEV R16 – Pfeil/Auge-Geometriedatenbank (2026-09-27)

- Diagnose um eine persistente Geometriedatenbank für Medaillonaugen, Pfeilgeometrien und Kombinationen erweitert.
- **FIT-MATRIX** vermisst 28 Medaillons × 18 Pfeile = 504 Kombinationen.
- Je Kombination werden Pfeil/Auge-Ratio, empfohlene Skalierung, 360°-Containment, Freiraum/Überstand und ungünstigster Winkel ermittelt.
- **FIT-JSON** exportiert die vollständige Datenbank; Picker-Export verwendet `gewitterradar.picker-diagnostic.v2`.
- Augenmessung erfolgt aus dem echten Laufzeitasset; Pfeilgeometrie aus der sichtbaren Alpha-Kontur.
- Zwischenablagepfad für HA-WebViews robuster gemacht und Export-/Lognamen auf aktive Medaillon-/Pfeil-IDs umgestellt.
- Vollständige Matrix und automatische Anwendung der Messdaten bleiben bis zur realen DRA-Abnahme getrennt.
- Build `V4.10.02-MODULAR-DEV-R16-2026-09-27`, Modulsatz `F48F-1C26`; `core.manifest 1.2.21`, `fullscreen.map-display 1.0.16`, `instruments.medallion-designs 1.2.0`, `diagnostics.cockpit 1.2.0`.
- Finaler R16-Kandidat `ba3083c7d3ace5a986aeabe9327f1f5128122a59`: 5/5 Hauptprüfungen grün und exakt nach `deploy/dev` promoviert.

## V4.10.02 DEV R15 – Trendpfeilauswahl (2026-09-27)

- Medaillon-Pop-up um eine zweite, persistent gespeicherte Pfeilauswahl erweitert.
- Geschützter Standard `arrow_00` plus 17 eindeutig nummerierte Kandidaten `arrow_01`–`arrow_17`.
- Kandidaten als verlustfreie 264×264-WebP-Laufzeitgrafiken in Frontend, Dashboard und nativer Integration.
- Medaillon- und Pfeilnavigation verwenden die silbernen Hi-Res-Chevrons.
- Assetinventar, Laufzeitmanifest, Modulvertrag, Prüfsummen und Medaillon-/Pfeiltests erweitert.
- Hi-Res-Originale werden erst nach der finalen Auswahl in das Master-Repository übernommen.

## 2026/09 — V4.10.02 DEV
### R14 – Medaillon-Katalog auf 28 Varianten erweitert
- Zehn weitere Medaillons als `trend_19` bis `trend_28` ergänzt; bestehende IDs bleiben dauerhaft unverändert.
- Picker zählt dynamisch über den Katalog und zeigt die eindeutige ID, z. B. `trend_24 · 24 / 28`.
- Laufzeitgrafiken: 264 × 264 px, Alphakanal erhalten, verlustfreies WebP/VP8L, kein Beschnitt und keine Seitenverhältnisverzerrung.
- Die neuen Hi-Res-Quellen sind 1254 × 1254 px; Runtime-Derivate ersetzen die geschützten Masterquellen nicht.
- R14 erweitert die bestehende Modularisierung um `instruments.medallion-designs 1.0.0`; der bereits abgenommene Kern-Cache bleibt bewusst auf Runtime `41002r13`.
- Build `V4.10.02-MODULAR-DEV-R14-2026-09-26`, Runtime-Cache `41002r13`, finaler Modulsatz `477A-87C8`.
- Die spätere per-Medaillon-Geometrie für Schauglas und Trendpfeil wird aus Diagnoseexporten statt aus Screenshots abgeleitet.
- Die Modularisierung umfasst nun 23 Module; `instruments.medallion-designs 1.0.0` ist in der Modulansicht in allen 19 unterstützten Sprachen vollständig hinterlegt.
- Finaler R14-Kandidat `012fdfc62127b6db47cc1d87000217e5f286f7b0`: 5/5 Hauptprüfungen grün und exakt nach `deploy/dev` promoviert.

## 2026/09 — V4.10.02 DEV
### R13 – Medaillon-Katalog auf 18 Varianten erweitert
- Acht weitere Medaillons als `trend_11` bis `trend_18` ergänzt; `trend_01` bis `trend_10` bleiben unverändert erhalten.
- Picker zeigt die eindeutige ID direkt an, z. B. `trend_14 · 14 / 18`, damit spätere Auswahl/Aussortierung zweifelsfrei möglich ist.
- Laufzeitgrafiken: 264 × 264 px, freigestellt, verlustfreies WebP/VP8L, mindestens 2× Retina für die 132-px-Instrumentdarstellung.
- Kein Beschnitt und keine Seitenverhältnisverzerrung. `trend_18` wird wegen der nichtquadratischen 1284×1225-Quelle proportional auf 264×252 skaliert und transparent auf 264×264 zentriert.
- Runtime `41002r13`, Build `V4.10.02-MODULAR-DEV-R13-2026-09-26`, Modulsatz `C91E-5A27`.
- Eindeutige Zuordnung dauerhaft in `docs/MEDALLION_CATALOG.md` dokumentiert.
- Hi-Res-Originale bleiben verbindliche Masterquellen und werden später separat im Master-Repository abgelegt.


## 2026/09 — V4.10.02 DEV
### R12 – neun zusätzliche Trend-Medaillons
- Bestehendes `trend_01` unverändert beibehalten.
- Neue Varianten `trend_02` bis `trend_10` ergänzt.
- Freigestellte Laufzeitgrafiken als 264 × 264 px große 2x-Retina-Ableitungen integriert; verlustfreies WebP/VP8L, kein Beschnitt, keine Seitenverhältnisänderung.
- Assets byte-identisch in kanonischem Frontend, Dashboard und nativer Integration.
- Runtime `41002r12`, Build `V4.10.02-MODULAR-DEV-R12-2026-09-26`, Modulsatz `7A2C-91D4`.
- Hi-Res-Originale bleiben verbindliche Masterquellen und werden später separat im Master-Repository abgelegt.


## 2026/09 — V4.10.02 DEV
### R11 – experimenteller Vollbild-Dragversuch verworfen
- Nach der R10-Abnahme wurde ein kurzzeitig gemeldeter Drag-Aussetzer der Diagnosekonsole im Karten-Vollbild untersucht.
- Die reale R10-Nachprüfung bestätigte den Drag als funktionsfähig; R10 blieb der freigegebene DRA-Stand.
- Ein vorsorglicher R11-Zwischenstand wurde nie nach `deploy/dev` promoviert und zeigte im Shared-Frontend-Test selbst eine Desktop-Regression des bestehenden Vollbild-Dragvertrags.
- R11 wurde deshalb vollständig verworfen; Feature-Laufzeit, Tests, Manifeste, Ausleitungen und Prüfsummen wurden auf den real abgenommenen R10-Stand zurückgeführt. Dokumentations-/Abnahmefortschritte bleiben erhalten.
- Kanonische Referenz bleibt R10: Runtime `41002r10`, Modulsatz `CEA6-1ECF`, Kandidat `4f22f4be5841e47993226928405cc65cdd70e201`.

### R10 – interne Modul-Cachekennung vereinheitlicht
- Der in R9 neu eingeführte Abweichungsdialog wurde real über DRA/HA abgenommen; Darstellung und kontextbezogene Exporte funktionieren wie vorgesehen.
- Der R9-Export zeigte gemischte interne ES-Modul-URLs mit aktuellen und alten Cachekennungen (`r9`, `r1`, teilweise `r2`). Dadurch wurden `core.registry` und `core.runtime` mehrfach instanziiert.
- R10 setzt alle statischen internen Modulimporte einheitlich auf `41002r10`.
- Neuer Regressionstest verhindert künftig jede interne Cachekennung, die vom Loader-Cache abweicht.
- Finaler Kandidat `4f22f4be5841e47993226928405cc65cdd70e201` ist 5/5 CI-grün und nach `deploy/dev` promoviert.
- Reale Abnahme bestätigt: **22/22 Module geladen**, **Versionssatz konsistent**, **Modulsatz-ID `CEA6-1ECF`**, keine Abweichungen.

### Abschlussaudit R8 – Modulidentität und Schlachtplan
- Der vollständige Modularisierungs-Audit hat zwei interne Identitätsreste gefunden, die die bisherigen Funktions-/Browserprüfungen nicht sichtbar gemacht hatten.
- `core.manifest` führt seinen Sollstand und seine Selbstregistrierung nun identisch; die Selbstregistrierung war noch auf 1.2.10 stehen geblieben, während Soll-/Runtime-Manifest bereits 1.2.12 erwarteten.
- `core.base-context` trägt nun dieselbe aktuelle Buildkennung wie Loader und Runtime-Manifest; dort war intern noch die R5-Kennung vorhanden.
- Auditstand: Runtime `41002r8`, Modulsatz `3541-2967`, Build `V4.10.02-MODULAR-DEV-R8-2026-09-25`, `core.manifest 1.2.13`, `core.base-context 1.0.4`.
- Ein neuer Vertrag vergleicht alle 22 erwarteten Modulversionen mit den jeweiligen Selbstregistrierungen und bezieht das selbstregistrierende Manifest ausdrücklich ein.
- Der verbindliche Modularisierungs-Schlachtplan wurde gegen spätere reale DRA-/HA-/Browserabnahmen auditiert; alte Scheinoffenpunkte wurden geschlossen, ohne unbelegte Punkte künstlich abzuhaken.
- Radius-Kaskade und Kompass-Schließen-X wurden im Abschlussaudit aufgrund der ausdrücklichen realen Benutzerbestätigung als erledigt geschlossen.
- R8-Kandidat `8ee2b6fbc30213ead936e622cc886afd995dcff6` ist 5/5 CI-grün (Shared Frontend #2304, Integration #2323, Diagnostic #1007, Source Archive #548, Hi-Res #1539) und wurde exakt nach `deploy/dev` promoviert.
- Als reale Abschlussgates verbleiben nur noch die DRA-Installation von R8 mit 22/22-konsistenter Laufzeit sowie die Cluster-Jump-/Infinity-Abnahme auf Desktop, iPad und Android/HA Companion.

### Diagnose R7 – sofortiger Teardown im geöffneten Picker
- Behebt einen real auf Android/HA Companion gefundenen Randfall: Beim Beenden der globalen Diagnose in einem noch geöffneten Kompass-/Medaillon-Picker blieb das lokale Diagnose-Raster sichtbar, bis der Picker geschlossen wurde.
- Ursache war ein zuvor gesetztes `display:block !important` an den lokalen Diagnose-SVGs; `hidden=true` allein konnte diese Inline-Regel nicht übersteuern.
- Beim Diagnose-Ende werden nun `display`, `visibility`, `opacity` und `z-index` der lokalen Diagnoseebenen zurückgesetzt und die SVG-Inhalte sofort geleert.
- Der Picker bleibt geöffnet; bei erneutem Start der Diagnose werden Raster und Messhilfen regulär neu aufgebaut.
- Browserregression prüft den Diagnose-Ausstieg im geöffneten Medaillon-Picker inklusive sofortigem `display:none`, leerem SVG-Markup und anschließendem erfolgreichen Neustart der Diagnose.
- Runtime-Revision: `41002r7`; Modulstände: `diagnostics.cockpit 1.1.3`, `fullscreen.map-display 1.0.12`, `core.manifest 1.2.12`; Modulsatz `E2DF-E846`.
- R7 wurde anschließend über `deploy/dev` real in Home Assistant abgenommen. Das Beenden der Diagnose bei geöffnetem Picker entfernt Raster/Messhilfen sofort, ohne den Dialog zu schließen; die zuvor bestätigten R6-Funktionen (sichtbare TREND-Animation, absolute Winkel und sichtbare KP-/MP-Diagnose) bleiben intakt.

### Diagnose R6 – sichtbare Top-Layer-Messung, Winkelkonvention und Vollbild
- Reale R5-Abnahme zeigte drei zusätzliche Diagnosefehler: der Medaillon-Animationszustand war intern aktiv, ohne den sichtbaren Pfeil zu bewegen; die statischen Winkel bezogen sich fälschlich auf die bereits um 45° gedrehte Pfeilgrafik statt auf eine absolute Himmelsrichtung; lokale Raster/Messlinien waren trotz aktivem Diagnosezustand real nicht sichtbar.
- Die Diagnosewinkel verwenden nun verbindlich **0° = Nord, 90° = Ost, 180° = Süd, 270° = West, im Uhrzeigersinn**. Der Hi-Res-Pfeil besitzt dafür einen expliziten Asset-Nullpunktversatz von **−45°**; der Export dokumentiert Winkelkonvention und Assetversatz.
- Die TREND-Animation besitzt wieder einen tatsächlich animierbaren `transform`: die statische `!important`-Transformation gilt nicht mehr für ANIMATION/FREEZE. Der Diagnosesweep läuft absolut von Nord über Ost nach Süd und zurück.
- Picker-SVGs werden im nativen Dialog-Top-Layer mit expliziter Sichtbarkeit und oberster lokaler Stapelreihenfolge gerendert. Raster, Achsen, Diagonalen, Begrenzungen und Mittelpunktmarken folgen den globalen Diagnoseeinstellungen.
- Kompass- und Medaillon-Picker erhalten eindeutige lokale Rasterkennungen `KP-A1…KP-J10` bzw. `MP-A1…MP-J10`.
- Der Vollbildmodus erhält ein eigenes Diagnose-Raster `FS-A1…FS-J10`. Diagnose-Overlay und große Diagnosekonsole werden beim Eintritt in Vollbild in dessen nativen `<dialog>`-Top-Layer verschoben.
- Öffnet sich aus dem Vollbild heraus ein Kompass- oder Medaillon-Picker, folgt die große Diagnosekonsole dem obersten Picker-Dialog und kehrt beim Schließen wieder in den Vollbild-Dialog zurück.
- Der Browservertrag prüft jetzt tatsächliches SVG-Markup, lokale Rasterkennungen, die reale Änderung des berechneten Pfeil-Transforms während der Animation, die absolute Winkelkompensation sowie den Top-Layer-Hostwechsel in Vollbild und Picker.
- Runtime-Revision: `41002r6`; Modulstände: `diagnostics.cockpit 1.1.2`, `fullscreen.map-display 1.0.12`, `core.manifest 1.2.11`; Modulsatz `37F8-9357`.
### Diagnose – Kompass-/Medaillon-Picker und designfähige Medaillon-Profile
- Die globale Diagnose wird jetzt direkt **innerhalb** des geöffneten Kompass- und Medaillon-Pop-ups gespiegelt, damit die Messhilfen auch im nativen Dialog-Top-Layer sichtbar bleiben.
- Beide Picker erhalten lokale Achsen, Diagonalen, Bounding-Boxen, Mittelpunktmarken, Navigationsmessung und einen kompakten Live-Messwertblock.
- Die Kompassauswahl misst Instrumentzentrum, Pivot, Links-/Rechts-Symmetrie der silbernen Chivron, vertikale Ausrichtung, Abstand Instrument → Navigation und Überlauf.
- Die Medaillon-Auswahl misst Medaillonzentrum, profilspezifische Apertur, Soll-/Ist-Pfeilzentrum, Pfeilgröße, Links-/Rechts-Symmetrie der goldenen Chivron, vertikale Ausrichtung und Abstand Stage → Navigation.
- Picker-Diagnose folgt dem globalen Schalter **Diagnosedarstellung anzeigen/ausblenden** und bleibt bei ausgeschalteter Diagnose vollständig unsichtbar.
- Diagnose-Snapshots enthalten jetzt zusätzlich die aktuell geöffneten Picker-Messwerte.
- `MEDALLION_DESIGNS` trägt ab jetzt pro Medaillon ein eigenes `diagnosticProfile`; die Medaillon-Kalibrierung verwendet nicht mehr fest `MEDALLION_DESIGNS[0]`, sondern immer das aktuell ausgewählte Design.
- Das bestehende `trend_01`-Profil übernimmt unverändert die bereits abgenommenen Mittelpunkt-, Apertur-, Pfeil- und Skalierungswerte und dient als Vorlage für kommende Medaillons.
- Browser-Regression prüft Dashboard und native Integration auf Desktop und iPad mit sichtbarer/ausblendbarer Picker-Diagnose sowie Snapshot-Übernahme.
- Reale Nachprüfung: Medaillon-Diagnosezustände bleiben jetzt auch bei normalen Render-/Kalibrier-Synchronisierungen erhalten; **NORMAL** wird erst wiederhergestellt, wenn der Diagnosemodus tatsächlich beendet ist.
- Der Medaillon-Picker spiegelt LEER/PFEIL/TREND/FREEZE/NORMAL einschließlich Winkelsteuerung direkt im geöffneten Top-Layer-Dialog; damit können Zustände geprüft werden, ohne das Popup schließen zu müssen.
- Kompass- und Medaillon-Picker besitzen bei aktiver Diagnose eine kompakte lokale Werkzeugleiste im Popup. Beide bieten **KOPIEREN**, **JSON** und **CSV**; das Medaillon zusätzlich die vollständigen Diagnosezustands-, Pfeil-, Animations-, Freeze- und Winkelsteuerungen.
- CSV-Export ist semikolongetrennt und UTF-8/BOM-tauglich; Zwischenablage und JSON enthalten denselben strukturierten Picker-Messdatensatz einschließlich Build, Viewport, Design, Diagnosezustand, Messwerten und vorhandenem Kalibrierbericht.
- Kurze/Querformat-Viewports können die erweiterten Picker bei Bedarf intern scrollen, ohne die normale Popup-Geometrie zu verändern.
- Runtime-Revision: `41002r5`; Modulstände: `core.base-context 1.0.3`, `diagnostics.cockpit 1.1.1`, `fullscreen.map-display 1.0.11`, `core.manifest 1.2.10`; Modulsatz `EA13-2B8B`.
### Kompassauswahl – freigestellte Retina-Chevrons
- Die Kompassauswahl verwendet ausschließlich die freigestellten **Silber-Chivron**; die Messing-/Gold-Variante bleibt im Repository und wird von der analogen Medaillon-Auswahl verwendet.
- Die Laufzeitdarstellung ist als picker-lokale, verlustfreie WebP-Datenmodule (VP8L) gekapselt: 104×104 Pixel bei 52×52 CSS-Pixeln, also exakt 2× Retina; Dateigrößen ca. 8,6–11,1 KB.
- Die zuvor verwendeten nicht sauber freigestellten Runtime-SVGs wurden aus den drei Auslieferungsbäumen entfernt.
- Der Austausch ist technisch auf `fullscreen.map-display` und seine vier Picker-Datenmodule begrenzt; Chevron-Grafiken in Menüs, Akkordeons, Diagnose und sonstiger Oberfläche bleiben unverändert.
- Der damalige Retina-Zwischenstand war `41002r2`; der aktuelle Diagnose-/Picker-Stand ist oben separat dokumentiert.


### Frontend-Cache-Sicherheit & Modulsatz-ID

- Entkopple den internen ES-Modul-Cache von der sichtbaren Produktversion: Runtime-Revision `41002r1` erzwingt einen vollständigen, einheitlichen Modul-Neuladevorgang innerhalb V4.10.02.
- Ergänze eine kompakte **Modulsatz-ID**; aktueller Sollstand: `FAC5-4376`.
- Prüfe den geladenen Modulsatz gegen `assets/gewitterradar-runtime-manifest.json` mit ungecachtem Abruf. Ein bereits offenes Browser-/App-Fenster kann dadurch künftig einen auf Platte neueren Stand als **Frontend-Neuladung erforderlich** erkennen.
- Übersetze Modulsatz-ID, Installationsstatus und Neuladehinweis in alle 19 unterstützten Sprachvarianten.
- Halte die Chevron-Runtime-Derivate klein und verlustfrei; die vollständigen Hi-Res-Master bleiben außerhalb des ausgelieferten Frontends.


### Chevron-Materialvergleich im Kompass-Pop-up

- Keep the full Hi-Res Chevron family as non-delivered artwork source pending transfer to the dedicated master repository; it is not a Gewitterradar runtime dependency.
- Show two simultaneously active compass-navigation rows for direct visual acceptance: brass on top, aged silver directly below.
- Keep both material rows functionally identical for previous/next compass selection; only the material presentation differs.
- Deliver only reduced, lossless 256×256 runtime SVGs for brass/silver left/right, byte-identically across native integration and Dashboard; the four-direction Hi-Res masters stay outside the delivered package.


### Modularisierung · Abschlusskorrekturen

- Fix the radius cascade when lowering **Gewitterradius** below the persisted **Gefahrenradius**: the real Home Assistant danger state is now reduced first instead of trusting the already-previewed slider value, preventing `danger_radius <= storm_radius <= observation_radius` validation failures on Desktop, iPad and Android.
- Apply the same persisted-state safeguard to direct storm-radius writes from keypad/step controls so all Gewitterradar radius entry paths preserve the intended inner-radius cascade.
- Remove the unintended square focus/appearance frame around the premium compass-picker close control on iPad/Android while retaining a non-rectangular image glow as keyboard focus feedback.
- Add a dedicated **fullscreen Cluster-Jump pill** that mirrors the existing cluster-navigation state, can be freely moved by mouse/touch, starts directly left of the 3D layer selector, persists its position/visibility per browser and is toggled from the existing top-left instrument strip with the Hi-Res infinity symbol.
- Stabilize **Module & Versionen** so individual module rows can be opened, closed and reopened repeatedly without an immediate re-render closing them again.
- Preserve open module-detail rows across diagnostic list refreshes and isolate inner module toggles from the outer Settings accordion.
- Reduce the Module Details dialog from 780 px to **660 px** maximum width and from 860 px to **760 px** maximum desktop/tablet height while retaining viewport-aware mobile sizing.
- Reduce unnecessary bottom space in **Kalibrierung & Diagnose** after the single-scroll-owner Settings refactor.
- Complete the **Kartendarstellung** Settings translations across all **19 language variants**, including Default view, Last used, the per-device storage note and separate-map-window texts.
- Refresh the map-display UI immediately when the application language changes so no stale English labels remain visible.
- Complete a full dynamic **title / aria-label / mouse-over audit** across all **19 language variants** for cluster resolution, cluster-navigation session controls, map start view, separate map window, release-history badge, compass picker, fullscreen compass/medallion movement and the device compass.
- Remove the remaining hard-coded German cluster hover texts such as `Cluster-Auflösung · …`, `Zur Sitzungszeit wechseln` and `Auf unbegrenzt wechseln`; source-contract tests now reject these regressions explicitly.
- Stop rebuilding the Module Details list during ordinary render/translation synchronization when neither language nor diagnostic data changed; a stable content signature keeps the actual `<details>` nodes alive so clicks cannot be overwritten by a background refresh.
- Stress-test module rows with repeated click cycles while `_syncModuleView()` and translation synchronization run between clicks.
- Refine Portuguese cluster-resolution **Tarde → Tardia**.
- Extend browser regression coverage to reject English fallback text in non-English map-display and tooltip settings and to exercise repeated module-detail open/close/open behavior.
- Keep canonical frontend, native integration delivery and Dashboard delivery byte-identical; refresh module manifest, deterministic contract and frontend SHA256 inventory.
- Localize **all 22 Module Details entries end-to-end** across all 19 language variants: module display names and complete function lists now follow the active language while technical module IDs and file paths intentionally remain unchanged.
- Fix the Module Details status header so application version, loaded-module count and consistency state are separated explicitly and keep their spacing after the overlay is reparented outside the Settings section.
- Fix the **Standardansicht** custom dropdown lifecycle: closing Settings via backdrop, close control or accordion transition now always closes the detached startup-view dropdown and resets `aria-expanded`, preventing an orphaned menu from remaining above the map.
- Add browser regression coverage for both **Settings backdrop close** and **accordion switch** while the Standardansicht dropdown is open.

### Modulversionen

- `core.base-context` → **1.0.3**
- `core.card-lifecycle` → **1.0.1**
- `ui.skeleton` → **1.1.2**
- `ui.i18n-settings` → **1.2.2**
- `diagnostics.module-view` → **1.3.1**
- `diagnostics.cockpit` → **1.1.1**
- `fullscreen.map-display` → **1.0.11**
- `map.clusters-recent` → **1.0.2**
- `ui.render` → **1.0.1**
- `ui.controls` → **1.1.3**
- `core.manifest` → **1.2.10**
- `location.radii-map` → **1.0.1**
- `core.manifest` → **1.2.9**

## 2026/09 — V4.10.01 DEV

### Kompassauswahl

- Start the V4.10 development line at **V4.10.01** on top of the published V4.09 baseline.
- Open a dedicated premium compass picker by tapping/clicking the compass itself.
- Reuse the **Hi-Res premium close control** from “Über Gewitterradar” instead of a plain text ×.
- Reuse the established dark metallic **gold premium frame** and add polished gold left/right chevrons below the compass.
- Reparent the live compass instrument into the modal while it is open, so the preview always uses the real active compass geometry, frame and needle instead of a separate approximation.
- Switch cyclically through all existing compass designs and apply/persist the selection immediately without an additional Apply button.
- Preserve fullscreen mouse/touch dragging and distinguish a tap from a drag with a 6 px movement threshold; only a genuine tap opens the picker.
- Keep the first iteration intentionally free of new visible translation strings; existing compass previous/next translations are reused for accessibility labels.
- Keep all three frontend delivery paths byte-identical.


## 2026/09 — V4.09 FINAL / native integration 0.21.0

### Kartenansichten & separates Kartenfenster

- Add the direct map views **Standard**, **Groß** and **Vollbild** with a device-/browser-profile-specific **Standardansicht**.
- Add the compact 3D map-view selector with responsive placement and a fully localized 19-variant popup.
- Add the separate storm-map window using the currently selected map state and compass while keeping the normal Dashboard view independent.
- Replace the native device-specific map-view picker in Settings with the established Gewitterradar custom dropdown style.
- Refine the Settings action for the separate map window into a clearly recognizable premium button.
- Move **Cluster-Auflösung** and **Cluster-Navigation** to the top of **Kartendarstellung** while keeping their existing runtime bindings unchanged.
- Use a dedicated viewport-aware **Radien** scroll surface with touch/momentum scrolling and additional bottom space so the final danger-radius control remains fully reachable on short browser and WebView viewports.

### Vollbild-Instrumente & Standortbedienung

- Add independently showable/hideable **Kompass** and **Medaillon** instruments in fullscreen.
- Keep Compass and Medallion freely movable by mouse and touch without changing their accepted instrument sizes.
- Add the freely movable fullscreen location pill with locally stored position and an adaptive location menu.
- Open the location menu downward near the top, upward near the bottom and use responsive multi-column/scroll behavior where useful.
- Preserve the accepted top-layer behavior of map controls, radius dialogs and worldwide place search in fullscreen.
- Keep storm and danger warning animations visible inside the native fullscreen dialog instead of rendering behind the browser top layer.

### Standortsuche & Koordinateneingabe

- Add consistent `×` clear controls to the designation/name, latitude and longitude input fields without changing the existing location-search or coordinate-adoption behavior.
- Scope the protected Medallion calibration image/arrow lookup to the production `trend-icon` so the new fullscreen Medallion cannot be mistaken for the diagnostic target.

### Hilfe, Sprachen & Versionsverlauf

- Expand **Hilfe & Hinweise** with map display, Standard view, fullscreen controls, 3D selector and the separate map window.
- Synchronize the complete Help & Notes structure across **15 languages plus 4 German dialect variants = 19 variants**.
- Localize the compact map-view popup itself across all 19 variants and center its heading.
- Restore and protect the permanent **Zukünftige Entwicklungen · Geplant / Future Developments · Planned** section above the public Release History.
- Keep internal V4.09.xx DEV/TEST iterations out of the public Release History; the public history contains only released versions plus the future-planning section.

### Nächste geplante Entwicklung

- Unterschiedliche Medaillions bereitstellen.
- Verbesserungen der Kompass- und Medaillion-Auswahl.
- Implementierung von Wetterdiensten via WeatherRouter.

## 2026/09 — V4.08 FINAL / native integration 0.20.0

### Cluster-Auflösung & Cluster-Navigation

- Add the cluster-resolution profiles **Früh**, **Ausgewogen**, **Spät** and **Klassisch · V4.07.56** while preserving the protected classic fallback behavior.
- Rename the session control to **Cluster-Navigation · Sitzungszeit** and keep the accepted 5–3600 second plus unlimited navigation modes.
- Preserve the reliable pointer-down mode switch for countdown/unlimited operation without triggering an additional cluster navigation step.
- Keep the cluster browser session stable while navigating and reset it only for structural changes such as a profile switch.
- Document the V4.08 cluster behavior consistently in Help, Release History and the dedicated V4.08 project documentation.

### Repository- & Web-Dokumentation

- Refresh the repository landing page for HACS with HACS-safe absolute branding paths so the Gewitterradar logo renders reliably in the HACS detail view.
- Add the existing Gewitterradar hero artwork to the repository landing page without modifying protected master assets.
- Redesign the separate HTML installation/overview guide around installation first, a compact feature gallery, integrated image enlargement and 15 regular documentation languages.
- Prepare the documentation screenshots as lossless WebP assets to reduce repository/web payload while leaving the protected Hi-Res/master asset set untouched.
- Keep the detailed repository/web presentation changes documented in `docs/RELEASE_NOTES_V4_08_TEST.md` and `docs/HISTORY.md`.

## 2026/09 — V4.07.56 FINAL CANDIDATE / native integration 0.19.0

> **Noch nicht öffentlich veröffentlicht.** V4.07.56 ist der vom Benutzer abgenommene gemeinsame Produkt-/Diagnosestand. Die kontrollierte Promotion nach `main`, der post-merge Golden Master sowie der öffentliche Tag/HACS-/GitHub-Release stehen noch aus. V4.06 bleibt bis dahin die öffentliche Rückfallbasis.

### Added

- Add a Gewitterradar-owned modern GPS `device_tracker` as the movable reference adapter for worldwide locations.
- Add `gewitterradar.set_reference_coordinates` to atomically move the product-owned tracker and select it as the active Gewitterradar reference.
- Add read-only Blitzortung linkage diagnostics without mutating foreign ConfigEntries or `.storage`.
- Add `app_gewitterradar_v4_07_pkg.yaml` with a separate Dashboard Template `device_tracker` and coordinate-set script.
- Add worldwide place/postcode search with Open-Meteo as primary geocoder and a controlled OpenStreetMap Nominatim fallback.
- Add direct latitude/longitude input to the worldwide location workflow.
- Add local country autocomplete, explicit country filtering, country-grouped result presentation and global ranking safeguards.
- Add saved places through the local `Gewitterradar Orte` Local-To-do datastore, including `★` save, reversible `×` soft-delete and `↶` restore without duplicate creation.
- Add automatic map focus after location adoption and outside-click/tap closing for the location selector.
- Add a bilingual DE/EN Release History switch and update the V4.07 history entry from the former planning placeholder to the implemented scope.
- Add the Help section **Externe Dienste & Netzwerkfreigaben** with a fail-closed inventory for current runtime network targets.
- Add premium Help iconography, deterministic embedded SVG assets, network/service highlighting, radius-specific Help presentation and viewport/zoom-safe Help/Settings scrolling.
- Add the protected diagnostic master mode with pink active frame, movable/minimizable console, independent child-tool hiding and master hard-stop.
- Add deterministic virtual-storm scenarios `AUS`, `BEOBACHTUNG`, `GEWITTER`, `GEFAHR` and `GESAMT` through the normal production pipeline.
- Add deterministic **1–5 virtual storm cells** and the **EXTREM** diagnostic path without changing product thresholds or forcing the resulting cluster color.
- Add diagnostic grouped/individual strike rendering through the normal production renderer.
- Add protected Medallion diagnostic states **LEER / PFEIL / TREND / FREEZE / NORMAL** together with calibration, geometry, overlay, JSON/snapshot and performance tools.
- Add a dedicated V4.07.56 Golden/geometry contract for seven fixed browser profiles.
- Add a permanent fail-closed Hi-Res/master retention contract protecting current and legacy artwork content.

### Accepted normal product baseline

- V4.07.54 is the accepted normal UI/function baseline for the V4.07.56 finalization.
- Keep the accepted map, worldwide location search, languages, Help, radii, Settings, Compass, Medallion and normal interaction behavior unchanged while finalizing diagnostics and release protection.
- Preserve the complete product language scope of **15 languages + 4 German dialect variants = 19 variants**.
- Keep Deutsch and English native in the main JavaScript and load the remaining 17 variants from the external locale module.
- Preserve the accepted Android map/radius legend behavior and responsive Desktop/Tablet/Mobile presentation.

### Diagnostic protection

- Protect the accepted V4.07.56 diagnostic behavior with `tests/contracts/diagnostic-contract-v4.07.56.json` and `scripts/verify-diagnostic-contract.mjs`.
- Run the diagnostic contract through a dedicated GitHub Actions gate.
- Treat silent removal, semantic weakening or cleanup-driven loss of an accepted diagnostic capability as a release blocker.
- Require explicit user approval plus contract/documentation update and affected-function reacceptance for intentional diagnostic changes.

### Golden/browser protection

- Keep the historical V4.05 golden test intact as historical evidence.
- Add a dedicated V4.07.56 Golden contract using the exact accepted frontend identity.
- Freeze geometry across seven fixed profiles with a maximum tolerance of **0.02 px**.
- Compare Dashboard and Integration rendering pixel-wise within the same CI run instead of using unstable cross-run full-screen hashes as a release blocker.
- Distinguish the visible close symbol from its larger 44×44 touch target when checking visual overlap.
- Preserve the 44×44 touch target while validating the current accepted visible X geometry.
- Keep stricter automatic focus behavior on Desktop and explicitly focus the visible close control before keyboard activation in touch emulation.

### Hi-Res/master retention

- Permanently retain unused, superseded and legacy Hi-Res/master artwork in the current canonical repository state; Git history alone is not considered a sufficient archive.
- Protect **32 unique master/legacy content identities** across Help, worldwide location search and About controls.
- Allow a protected master to move into an approved `legacy/`/archive location only when the exact protected content remains present.
- Do not count runtime/package-derived copies as master retention.
- Fail closed when a protected master disappears or when new unique content appears in a protected Hi-Res/legacy area without being registered in the retention contract.
- Keep the original large About close/copy masters, earlier target variants and the retained V4.06 premium close artwork.

### Build, package and checksum alignment

- Canonical accepted frontend: **1,955,141 bytes**, SHA256 `249485f4bcf68c9b23b821cae9b507030ae09cff5a56f7e28d3d7f3b02eb4a1a`.
- External About/Help locale module SHA256: `997c4fe9b357935888fdb7bedc43cdd17f105b97241a000324891cea575dd436`.
- Canonical V4.07 Dashboard package SHA256: `1b705c5686e6a7be6dfb36717903df551d4f9f93787c39bd12bddf00aefae694`.
- Keep the historical V4.06 Dashboard package as retained fallback/migration material while also building and verifying the V4.07 package deterministically.
- Include both Dashboard packages in the canonical checksum inventory.
- Keep Integration and Dashboard frontend/locale/assets byte-identical.

### Validation and safeguards

- Deterministic frontend reconstruction and exact delivery parity are required.
- JavaScript syntax, About/Help locale, Recorder locale, diagnostic contract and Hi-Res retention checks are release gates.
- V4.07.56 Settings/Help browser profiles and the dedicated Golden contract are release gates.
- Both Dashboard and Integration complete browser suites have been exercised against the accepted V4.07.56 baseline.
- HACS integration validation, package contract, Hassfest and Home Assistant 2026.9.0 runtime tests are part of the final gate set.
- Do not use deprecated `device_tracker.see`.
- Do not rewrite Blitzortung ConfigEntries.
- Do not manipulate `.storage` or private/undocumented Home Assistant frontend APIs.
- Keep native and Dashboard tracker IDs distinct.
- Do not claim lightning-data-region synchronization merely because the Gewitterradar tracker or map moved; Blitzortung controls its own movement threshold and subscription lifecycle.
- Keep V4.06 immutable as the public fallback until V4.07.56 is promoted, revalidated on `main` and released.

### Promotion state

- The exact accepted V4.07.56 frontend is synchronized into the canonical product repository.
- The PRE-MERGE snapshot of the existing `main` has been created and retained outside GitHub according to the promotion audit.
- A Golden Master must only be generated from the fully tested **post-merge `main`** commit, never from this candidate branch or from the PRE-MERGE snapshot.
- `main` remains unchanged until explicit user approval.
- After promotion, all relevant release gates must run again on the actual new `main` commit before tagging or publishing.

### External environment checks kept separate

The following items concern the separately installed Blitzortung integration or special network environments and are not falsely reported as already completed product acceptance:

- real small/large reference-location movement and Blitzortung data-region resubscription behavior;
- real resubscription latency and restart/restore behavior with a configured Blitzortung `Location entity`;
- Recorder/database effects of repeated location changes;
- real DNS-filter, proxy, TLS-inspection or segmented-network verification where such an environment is available.

Whether these environment checks are mandatory before the public release or remain documented follow-up work is a separate release decision.

### Historical V4.07.31 consolidation point

V4.07.31 remains preserved as an important historical Near-Final point, but it is no longer the current candidate.

- Main JavaScript: **1,779,464 bytes**, SHA256 `2d13746361d52af29be279f0c273d7fc3ca381a531a82f26efe8c82f3a871b31`.
- External locale module: **401,387 bytes**, SHA256 `898182f61b59682cd34607219018437999081b67e171e7f8955df454ec3d7ccb`.
- GitHub Actions complete artifact `v407-test31-complete`: **2,238,710 bytes**, artifact ZIP SHA256 `91f4e615029040c1f01498355071871c693c771c5bf9d82efadc1586cf9d6917`.
- V4.07.31 completed the four dialect Help variants and the 19-variant Help schema regression.
- Detailed historical notes remain in `docs/RELEASE_NOTES_V4_07_31_TEST.md` and `docs/RELEASE_NOTES_V4_07_TEST.md`.

Detailed V4.07.56 final-candidate notes are recorded in `docs/RELEASE_NOTES_V4_07_56.md`.

## 2026/09 — V4.06 / native integration 0.18.0

### Added

- Add the localized premium Help & Notes dialog for **15 languages plus 4 dialect variants (19 variants total)**.
- Reuse the approved Settings signature in the Welcome footer and add the final release stamp `2026/09 · V4.06 · Gewitterradar · by CK`.
- Add `2026/09 · V4.06` to the lower-left Settings area and to the Release History header.
- Complete the visible Release History with V4.06 and the previously missing V4.05, and add `YYYY/MM` to all published history entries.
- Add `V4.07 · PLANNED — Worldwide location search` as the next planned development topic without presenting it as shipped functionality.
- Add dedicated V4.06 project history, milestone tracking, Recorder locale audit, binding release-process documentation and release notes.

### Improved

- Refine Settings/About premium hierarchy, localized About headers and language-onboarding readability.
- Strengthen the metallic gold frames and controlled shimmer in Settings and Help while preserving the accepted dark premium appearance.
- Harmonize the premium close control across Settings, Help and About using the approved close artwork and keep 44×44 interaction targets.
- Reuse the approved scroll artwork for Recorder YAML copy actions.
- Reuse the Welcome gear geometry/material in the Main view and Help, with device-independent rendering.
- Normalize Help icon alignment across Desktop, Android, iPad and iPad Pro; enlarge the prerequisites/home symbol for clearer balance.
- Keep the two premium Settings entry buttons side by side on mobile portrait where the available width permits it.
- Refine About accordion chevron placement and premium section hierarchy.
- Tune the German mobile-portrait dedication layout without changing other device layouts.
- Enlarge the Welcome radius value badges (`70 KM`, `30 KM`, `5 KM`) by about 25% and vertically center them with their respective rows.
- Align Welcome footer controls, signature, gear and version information for Desktop, Android and tablet layouts.
- Increase the personal signature presence on Android/mobile while preserving the exact approved signature artwork.
- Derive the visible `YYYY/MM` release stamp from the canonical `GEWITTERRADAR_BUILD` metadata instead of maintaining separate date strings.

### Fixed

- Fix iPad/iPad Pro WebKit focus artifacts around the About close control and around the reopened About dialog without changing the approved premium X asset.
- Keep the Welcome footer version line visible and footnote-like on iPad/iPad Pro.
- Fix the Greek About header on mobile portrait by letting the claim flow below the longer Greek subtitle instead of overlapping it; the Greek translation remains unchanged.
- Replace fixed Recorder sensor IDs with multi-device wildcard patterns.
- Restore V4.05 to the visible Release History so the public V4.00–V4.06 sequence is complete.

### Delivery and validation

- Version the dashboard helper package as `app_gewitterradar_v4_06_pkg.yaml` and verify its global language marker.
- Build the shared frontend, lazy locale module, assets and package deterministically into both delivery forms.
- Keep dashboard and native-integration frontend payloads byte-identical.
- Extend browser regression coverage across Desktop, iPad, iPad Pro, Android portrait and Android landscape for both delivery forms, including the Greek mobile-portrait header flow.
- Add dedicated browser checks for the final `YYYY/MM` release stamps and Release History chronology.
- Complete the real Android portrait acceptance of the Greek header-flow correction.
- Audit Recorder guidance across all 19 registered language variants: four current wildcard sources, existing-`recorder:` merge guidance, live-state behavior, historical-data behavior, multi-device semantics and localized copy texts.
- Add `scripts/test-recorder-locales.mjs` as a fail-closed CI gate against incomplete Recorder guidance or legacy fixed `sensor.home_lightning_*` Recorder IDs.
- Add a binding per-release chronology checklist in `docs/RELEASE_PROCESS.md` and mirror the rule in `PROJECT_DEFAULTS.md`.
- Validate Home Assistant runtime behavior, HACS, Hassfest, package contracts and deterministic frontend reconstruction independently before the final freeze.

## Shared V4.05 frontend and premium controls

- Import the frozen V4.05 frontend once into `frontend/`; derive integration and dashboard payloads with exact SHA-256 parity and a fail-closed approved-delta guard.
- Use the supplied transparent close/copy artwork while preserving all dialog and clipboard handlers, 44×44 hit targets, content and layout. Remove only the visible `DEV` label.
- Serve the integration-local payload using supported asynchronous HTTP static registration; resource registration remains manual.
- Add both-delivery browser coverage, frozen-reference comparison and native HTTP route tests.

## 0.17.0 — release-candidate preparation

Initial native Home Assistant integration release line.

### Added

- UI Config Flow with a single Config Entry.
- Persistent settings backed by `ConfigEntry.options`.
- Typed per-entry runtime state.
- 16 native configuration entities: 4 Selects, 5 Numbers and 7 Switches.
- Validation for configuration values and ordered observation/storm/danger radii.
- Dynamic `person.*` and `zone.*` reference-location choices.
- One-time, native-wins, non-destructive migration from supported legacy `lightning_detection_*` helpers.
- Package/helper-free fresh-install path.
- Documented unload/re-enable, deletion and rollback semantics.
- Integration-local Home Assistant brand icons.
- GPL-3.0-only software/documentation licensing with separate reserved branding policy.
- HACS Integration, Hassfest, deterministic package and Home Assistant runtime validation workflows.

### Fixed during public real-install validation

- Reclassified the Config Entry from Home Assistant `helper` to `service`. The 2026 frontend Integrations dashboard intentionally filters helper Config Entries out, which made a correctly loaded Gewitterradar entry appear to have disappeared after installation/restart.
- Replaced the direct `async_write_ha_state()` call in the dynamic reference-location listener with Home Assistant's thread-safe `schedule_update_ha_state()` path. This addresses the real-install `RuntimeError` reported when a location add/remove callback was dispatched outside the event loop.
- Added regression coverage for the user-visible integration classification and the thread-safe dynamic-location callback.
- Recorded the first real HACS installation findings and separated current-integration defects from historical Entity Registry/HACS leftovers.

### Real-install evidence

- Public HACS repository installation completed successfully.
- Config Entry reached `loaded` state.
- All 16 native configuration entities were present.
- Configuration values persisted unchanged across a full Home Assistant restart.
- HACS repository state changed from `pending-restart` to `installed` after the full restart.
- Public HACS repository validation passes all 9 checks.

### Compatibility

- Designed to coexist with the frozen Gewitterradar V4.04 Dashboard/Card migration baseline.
- Dashboard/Card distribution remains separate at `TheDaimos/gewitterradar-dashboard`.
- The Blitzortung.org Home Assistant integration remains the live lightning-event data source used by the Dashboard.

### Known limitation

- Historical `device_tracker.*` reference selections are not automatically migrated.
- Historical unavailable Entity Registry entries and stale HACS update entities are intentionally not deleted automatically by the native integration.

### Historical release-candidate gates

The following gates belonged to the earlier 0.17.0 candidate phase and are retained as historical evidence:

- HACS update to the corrected real-install candidate;
- full-restart verification that Gewitterradar remains visible under Devices & services → Integrations;
- trigger/re-check dynamic `person.*` / `zone.*` changes with no thread-safety error;
- real HACS rollback and re-update proof;
- final Android/iPad frontend spot checks, including Android last-compass persistence.


### V4.10.02 DEV R16P1 – DRA/CI parity acceptance
- Added `custom_components/gewitterradar/dra-deployment-provenance.json` as a DRA-managed provenance record for the R16 real fit-matrix acceptance path.
- Records the 28 × 18 = 504 expected fit matrix and `ci-offline-r16-parity` provenance without changing runtime fit behavior or automatically applying calibration data.


### V4.10.02 DEV R17 – Fit-Matrix Real/CI-Parität
- Erste reale 504er-FIT-JSON vollständig ausgewertet; 28 Medaillons, 18 Pfeile und 504 Fit-Schlüssel vorhanden.
- Reale R16-Matrix wegen R12-Provenance, 25/28 LOW-Confidence-Augenprofilen und massiver CI-Abweichung ausdrücklich nicht als Produktkalibrierung freigegeben.
- Browser- und CI-Augenmessung auf denselben neutralen Runtime-Asset-Seed `runtime-asset-center-parity-v1` vereinheitlicht.
- Seed-Radius als `87/264` der Runtime-Assetbreite festgelegt und im Export nachvollziehbar gemacht.
- HA/WebView-Provenance `ha-webview-r17-parity` ergänzt.
- Loader übergibt Build-/Versionsidentität explizit an den Modulkontext.
- FIT-MATRIX blockiert bei Loader-/Manifest-Mischstand statt eine falsch zuordenbare Matrix zu erzeugen.
- Keine automatische Anwendung von Fit-Ratios auf die Produktdarstellung.


### V4.10.02 DEV R18 – identischer Real-/CI-Augenalgorithmus
- Reale R17-FIT-JSON vollständig ausgewertet: 28 Medaillons, 18 Pfeile, 504/504 Fits.
- R17-Provenienz ist korrekt, Real-/CI-Parität aber weiterhin klar verfehlt.
- Root Cause auf unterschiedliche Augenalgorithmen eingegrenzt: HA/WebView `radial-color-edge-ellipse-v1` vs. CI `first-consistent-eye-ring-ellipse-v2`.
- CI-v2-Algorithmus 1:1 in die HA/WebView-Diagnose portiert.
- Suchbereich auf identische 18–36 % vereinheitlicht.
- Diagnosemodul auf 1.3.0, Medaillon-Designmodul auf 1.2.2 und Manifest auf 1.2.23 angehoben.
- Build `V4.10.02-MODULAR-DEV-R18-2026-09-27`, Modulsatz `A84D-29F7`.
- 14/14 CI-Prüfungen erfolgreich.
- Keine automatische Anwendung von Fit-Ratios auf die Produktdarstellung.


### V4.10.02 DEV R18 – Real-/CI-Fit-Parität bestanden
- Neue reale R18-Matrix vollständig ausgewertet: 28 Medaillons, 18 Pfeile, 504/504 Fits.
- 28/28 Augenprofile geometrisch exakt identisch zum CI-R18-Artefakt.
- Pfeilprofile identisch bis auf IEEE-754-Rundung im Bereich ~1e-14 px.
- Alle produktrelevanten 504 Fit-Metriken stimmen bis auf Maschinenrundung überein.
- Confidence real und CI: 26 HIGH / 2 MEDIUM.
- Scale real und CI: 0.4845504–0.9924283, Mittel 0.7065788.
- 504/504 Kombinationen überschreiten bei der bisherigen einheitlichen Pfeilgröße den 4-%-Sicherheitsbereich.
- Abweichende `worstAngleDeg`-Tie-Winkel bei 122 Kombinationen als numerisch gleichwertig und nicht produktrelevant klassifiziert.
- R18 Real-/CI-Parität technisch freigegeben.
- Produktive paarweise Pfeilskalierung bleibt separat und weiterhin deaktiviert.


### V4.10.02 DEV R18 – Real-/CI-Parität abgenommen
- Reale R18-FIT-Matrix vollständig mit dem CI-R18-Artefakt verglichen.
- 28/28 Medaillonprofile numerisch identisch.
- 504/504 Fits fachlich identisch; maximale Scale-Abweichung 3.33e-16.
- R18 Real-/CI-Parität bestanden.
- Worst-Angle-Abweichungen bei Gleichständen als numerisch unkritisch klassifiziert.
- Automatische Produktanwendung der Fit-Skalierung bleibt weiterhin gesperrt und benötigt eine getrennte Kalibrierungsfreigabe.


### V4.10.02 DEV R19 – Augenreferenz + visuelle Pfeilkalibrierung
- R18 Real-/CI-Parität als technische Grundlage beibehalten.
- Fit-Geometrie auf Schema `gewitterradar.medallion-arrow-geometry.v2` erweitert.
- Pfeil-Platzierung und tatsächlichen CSS-Rotationsursprung (`50% 50%`) getrennt.
- Fit-Matrix berechnet jetzt zusätzlich zentrierte Ratio und empfohlenes Pfeilzentrum X/Y.
- Pro Medaillon einen eigenen, manuell abnehmbaren Referenzkreis eingeführt: Mittelpunkt X/Y + Radius/Durchmesser.
- Gelben Referenzkreis im Picker direkt verschiebbar gemacht; Radius zusätzlich per Griff oder Regler einstellbar.
- Automatisch erkannte Augenellipse bleibt als Vergleichsdiagnose sichtbar.
- Nur abgenommene Referenzkreise ersetzen die automatische Ellipse in der 504er-Matrix.
- Änderung einer Augenreferenz invalidiert die 18 abhängigen Paar-Fits und hebt deren Sichtabnahme auf.
- AUGE-JSON für alle 28 Referenzkreise ergänzt.
- Paarweise Kalibrierung für Größe und Mittelpunkt X/Y mit AUTO/BASIS/ABNEHMEN/RESET/NÄCHSTER OFFEN beibehalten.
- KAL-JSON enthält zusätzlich die Medaillon-Augenreferenzen.
- Keine automatische Übernahme der Kalibrierung in die produktive Pfeildarstellung.

### V4.10.02 DEV R19 – Augen-Referenzkreis und manuelle Pfeilkalibrierung dokumentiert
- Automatische Augenellipse und fachlich abnehmbaren Referenzkreis als getrennte Diagnoseebenen dokumentiert.
- Direkte Kreisverschiebung, Radiusgriff und X/Y/Radius-Regler beschrieben.
- 4-%-Sicherheitsbereich als verbindliche Fit-Grenze nach Auswahl der aktiven Augenreferenz dokumentiert.
- Pfeil-Platzierung und tatsächlichen CSS-Rotationsursprung getrennt beschrieben.
- Automatisch empfohlenes und manuell korrigierbares Pfeilzentrum X/Y dokumentiert.
- Manuelle Pfeilgröße, AUTO/BASIS/ABNEHMEN/RESET/NÄCHSTER-OFFEN und persistente Paarwerte dokumentiert.
- Fit-Invalidierung nach Änderung einer abgenommenen Augenreferenz dokumentiert.
- AUGE-JSON, FIT-JSON und KAL-JSON/KAL-CSV samt Provenienz-/Abnahmeanforderungen dokumentiert.
- Querverweise in Geometriedatenbank, Katalog, Modularchitektur und README ergänzt.
- Projektneutrale Erkenntnisse parallel in `TheDaimos/home-assistant-dev-toolkit` übernommen.


### V4.10.02 DEV R20 – Medaillon-Diagnose kompakter
- Medaillon-Diagnose in vier einklappbare Akkordeonbereiche gegliedert.
- Bereiche: Darstellung/Testzustand, Augen-Referenzkreis, Pfeilgröße/Mittelpunkt sowie Fit-Matrix/Export.
- Beim ersten Öffnen sind alle Bereiche eingeklappt; maximal ein Bereich bleibt gleichzeitig geöffnet.
- Der zuletzt geöffnete Bereich wird für die laufende Browsersitzung gespeichert.
- Mess-, Fit- und Kalibrierungslogik aus R19 bleibt unverändert; keine automatische Produkt-Skalierung.
- Build `V4.10.02-MODULAR-DEV-R20-2026-09-28`, Modul-Set `D31A-5E90`.
- Finaler Kandidat `372ae36d27b5ac503fd9ab37c7542d4284575ac9` vollständig geprüft und über `deploy/dev` bereitgestellt.

## V4.14.63 DEV — 2027-01-01 (Monitored Areas: Auswertungen)

- Neues Fenster „Auswertungen“ (Knopf im Blitzjournal): Zeitraum frei oder vorgegeben, Einteilung nach Tag, Woche, Monat oder Jahr, Filter nach Entfernung, Vergleich von bis zu 10 eigenen Standorten.
- Kennzahlen: gezählte Blitze, doppelte und mehrfache Einschläge, mögliche Wiederholungen, Gewittersitzungen mit Dauer, vermerkte Datenlücken, Verteilung nach Entfernung und Tageszeit, häufige Einschlagorte mit Kartenlink.
- Jeder Zeitraum ist markiert: „Datenlücke“, „teilweise erfasst“ oder „keine Lücke vermerkt“. Vollständigkeit ist nicht nachweisbar: Zeiten mit ausgeschalteter oder pausierter Überwachung werden nicht als Lücke gespeichert.
- CSV- und PDF-Export der Auswertung. Grenze je Standort: 200 000 Meldungen pro Berechnung, darüber Hinweis „Zeitraum verkürzen“.
- Nur lesend, keine Schemaänderung. Lokal getestet (inkl. Headless-Browser mit synthetischen Daten), nicht auf HA DEV geprüft, nicht abgenommen.
- Ausgeblendete Filterfelder werden jetzt wirklich ausgeblendet.
- Consumer-Schnittstelle `consumer_status` (Vertrag 1, `docs/MA_CONSUMER_SCHNITTSTELLE_V1.md`): nur lesend, nur eigene Standorte.
- Optionale HA-Entitäten je Standort (`sensor.gr_*`, `binary_sensor.gr_*`), Standard aus, Einschalten nur durch Administratoren, Ausschalten deaktiviert in der Entity-Registry. Dialog mit Recorder-Ausschlussblock. „Zähler“ = gezählte Blitze der letzten 24 h. Kein Event-Bus (offene Entscheidung). Auf HA DEV nicht geprüft.
- Sicherung & Wiederherstellung (nur Administratoren, Knopf unter „Erfassung und Versand“): täglich automatisch (Standard an, die letzten 7 automatischen bleiben), manuell, Prüfung mit Prüfsumme/Integrität/Fremdschlüsseln, Wiederherstellung mit Bestätigung. Vorher wird der jetzige Stand gesichert, die ersetzte Datenbank bleibt erhalten, wartende Pushmeldungen werden nicht mehr gesendet. Kein Zusammenführen, kein automatisches Zurücksetzen. Auf HA nicht erprobt.

## V4.14.64 DEV — 2027-01-01

- Gleicher Funktionsstand wie oben, neue eindeutige Versionsnummer für den Installationskandidaten. Abschlussbericht: `docs/GR_V414_MONITORED_AREAS_V41464_ABSCHLUSSBERICHT_2027-01-01.md`.

## V4.14.65 DEV — 2027-01-01 (Monitored Areas: Datensicherheit, Skalierung, Import-Vorschau, Sprachen) · HA 0.25.251

- Automatische tägliche Sicherung ist jetzt standardmäßig aus (Opt-in). Speicherverbrauch und freier Platz werden angezeigt und vor einer Sicherung geprüft.
- Wiederherstellung gegen Entladen, Neustart und gleichzeitige Zugriffe abgesichert; Rückfall auf den vorherigen Stand, wenn die wiederhergestellte Datenbank nicht öffnet.
- Journal lädt serverseitig seitenweise (30 Tage je Schritt); große Auswertungen werden begrenzt.
- ZIP-Export (JSON, CSV, Manifest) und Import-Vorschau. Die Vorschau verändert nichts.
- CSV-Spaltenprofile je Profil und Standort; Anzeige zum Zustand der Erfassung; Entitäten während einer Wiederherstellung „nicht verfügbar“.
- Ladeanimation mit Fortschritt in Prozent, wo er messbar ist.
- Journal, Auswertungen, Sicherung, Export und Entitäten in 19 Sprachen (Dialekte ergänzen teilweise Deutsch; PDF bei Polnisch, Tschechisch, Griechisch und Ungarisch auf Englisch).
- Keine Schemaänderung (weiterhin 11). Nicht auf Home Assistant installiert, nicht vom Betreiber abgenommen.

## V4.14.66 DEV — 2027-01-01 (Monitored Areas: Schema V12, 100 km, Events, Import) · HA 0.25.252

- **Datenbankschema V12** (vorher 11). Beim ersten Start wird automatisch gesichert, geprüft und migriert. Ältere Versionen können die Datenbank danach nicht mehr öffnen.
- Erfassungs- und Alarmradius 0–100 km; vorhandene Einstellungen und Standardwerte unverändert.
- Abdeckung, Quellenverfügbarkeit, Pause, Ausschalten und „unbekannt“ werden getrennt erfasst und angezeigt.
- Standortverwaltung: Überwachungsfilter, Statusmarken, Kartenmarkierung.
- Optionale HA-Events je Standort (Standard aus, nur Admin), Vertrag Version 1.
- Schreibender Import: nur neue Standorte, zunächst ausgeschaltet, mit Pflichtsicherung; vorhandene werden nie ersetzt.
- Nicht auf Home Assistant installiert, nicht vom Betreiber abgenommen.

## V4.14.67 DEV — 2027-01-01 (Monitored Areas: Härtung nach Codeaudit) · HA 0.25.253

- Abgebrochener Import bleibt sichtbar als unvollständig markiert (Lücke „Import unvollständig“), unsinnige Zeitwerte und doppelte ZIP-Einträge werden abgelehnt.
- Push zu verspätet eingetroffenen Blitzen nennt das Alter; Zählung unverändert.
- Events tragen `stream` und `sequence`; `session_ended` zusätzlich `last_event_at` und `gap_seen`.
- Liegengebliebene Teilsicherungen werden nach einem Tag entfernt; leere Neuanlage trotz vorhandener Sicherungen wird protokolliert.
- Tagesübersicht bei langer Historie deutlich schneller (300.000 Meldungen: 2,7 s → 0,2–0,4 s, lokal gemessen).
- Klare Meldung `migrated_location_keep` beim Löschversuch eines übernommenen Standorts; höchstens zwei Sendeaufgaben gleichzeitig.
- Keine Schemaänderung (weiterhin V12). Neue Tests: Migration/Abbruch/Rückspielen, mehrere Standorte, Rechte-Negativtest, Neuladen.
- Nur DEV, nicht auf HA installiert oder geprüft, kein FINAL.
- Behoben: Das Speichern eines Blitzes durchsuchte die gesamte Historie des Standorts. Lokal mit 10 Standorten und 35.000 Meldungen: 18 → 360 Blitze je Sekunde; der Durchsatz hängt nicht mehr spürbar von der Datenmenge ab.
- Consumer-/Entitätenstatus liest importierte Meldungen nur noch für das betrachtete Zeitfenster.

## V4.14.68 DEV — 2027-01-01 (Monitored Areas: Langzeitbetrieb, Abbruchsicherheit, Wiederherstellung) · HA 0.25.254

- Erfassung: Vorfilter je Standort, Warteschlange 10.000 statt kleiner; verlorene Meldungen werden als Datenlücke `events_lost` festgehalten.
- Langer Stillstand unterbricht Sitzungen ohne neue Ereignisse oder Push. Wiederhergestellte Sitzungen melden keinen neuen Abschluss.
- Journal, Analyse, Sicherung und Wartung sparsamer bei sehr großen Datenbeständen. Keine Schemaänderung.
- Lokal getestet (synthetische Daten bis 2 Millionen Meldungen). Nicht auf Home Assistant geprüft.

## V4.14.69 DEV — 2027-01-01 (Monitored Areas: Übersetzungen) · HA 0.25.255

- Die älteren Dialoge (Standortverwaltung, Übersicht, Freigaben, Profilkopie, Filter, Tracker, Benachrichtigungen, Aktivierung, Blitzortung-Einrichtung, Übernahme) sind jetzt in 13 weiteren Sprachen übersetzt. Dialekte zeigen ohne eigene Formulierung Deutsch.
- Die neuen Übersetzungen sind maschinell erstellt und nicht von Muttersprachlern geprüft.
- Ein automatischer Test prüft Vollständigkeit und Platzhalter aller Einträge.
- Lokal getestet, auch im Headless-Browser auf Handybreite. Nicht auf Home Assistant geprüft, nicht abgenommen.

## V4.14.70 DEV — 2027-01-01 (Monitored Areas: PDF mit Sonderzeichen) · HA 0.25.256

- PDF-Export in allen angebotenen Sprachen: Polnisch, Tschechisch, Ungarisch und Griechisch müssen nicht mehr auf Englisch ausweichen. Schriften: siehe `docs/GR_PDF_SCHRIFTEN.md`.
- Behoben: „…“ und einige Anführungszeichen erschienen im PDF als „?“; die Datenlücke „Meldungen verloren“ erschien als interner Code.
- Lokal getestet (PDF gerendert und Text ausgelesen). Nicht auf Home Assistant geprüft.

## V4.14.71 DEV — 2027-01-01 (Monitored Areas: Sicherungen löschen) · HA 0.25.257

- Administratoren können eine einzelne ausgewählte Sicherung nach Bestätigung löschen. Die letzte geprüfte Sicherung und die aktive Datenbank werden nie gelöscht; automatisch wird dadurch nichts entfernt. Aufbewahrte ersetzte Stände sind nicht betroffen.
- Zusätzliche Wiederherstellungstests: fehlende Beschreibungsdatei, neueres Schema, Fehler beim Schreiben.
- Lokal getestet. Nicht auf Home Assistant geprüft.

## V4.14.72 DEV — 2027-01-01 (Monitored Areas: Import und Export) · HA 0.25.258

- Ein unterbrochener Import lässt sich mit derselben Datei fortsetzen; schon gespeicherte Meldungen werden nicht doppelt angelegt.
- Bricht die Verbindung beim Anlegen ab, meldet die Oberfläche das Ergebnis als unbekannt statt „nichts verändert“.
- Administratoren sehen vor dem Import, wenn dieselbe Stelle schon in einem anderen Profil überwacht wird (ohne Namen); solche Einträge sind nicht vorausgewählt.
- Exportdateien enthalten je Standort Zeitraum, gezählte und wiederholte Meldungen, importierte Meldungen, Datenlücken und unvollständige Importe.
- Garantien: Das Anlegen der Standorte ist eine einzige Transaktion mit vorheriger Sicherung. Die Meldungen folgen in Paketen zu 500; bis alle da sind, bleibt der Zeitraum als „Import unvollständig“ markiert. Bestehende Standorte werden nie verändert.
- Lokal getestet. Nicht auf Home Assistant geprüft.

## V4.14.73 DEV — 2027-01-01 (Monitored Areas: Diagnosebericht und Dauerbetrieb) · HA 0.25.259

- Administratoren können im Dialog „Sicherung & Wiederherstellung“ einen Diagnosebericht herunterladen (JSON): Versionen, Zustände, Zähler, UTC-Zeiten, Größen, Sicherungen. Standorte sind nur nummeriert; keine Namen, Koordinaten, Benutzer, Profile, Geräte oder Kennungen. Nichts wird automatisch versendet.
- Neue Tests: fehlgeschlagene Starts und wiederholte Quellenausfälle hinterlassen keine Listener, Threads oder Aufgaben; bei wirklich voller Datenbank (SQLite-Seitenlimit) geht keine wartende Meldung verloren.
- Lokal getestet. Nicht auf Home Assistant geprüft.

## V4.14.74 DEV — 2027-01-01 (Bedienung am Telefon) · HA 0.25.260

- Alle Auswahlfelder der Karte öffnen eine eigene Liste im GewitterRadar-Stil statt der Systemliste. Das native Feld bleibt die Datenquelle.
- Listen und Fenster halten Abstand zu Statusleiste und Navigationsleiste.
- Standortverwaltung: Das Feld „Alle Standorte“ ist breiter.
- Keine Änderung an Datenbank, Erfassung oder Versand.
- Stand: implementiert und lokal getestet (pytest, Node-Vergleich ohne neue Fehler, Browser-Nachbildung eines Android-Telefons). Nicht auf HA DEV geprüft, nicht vom Betreiber abgenommen.

## V4.14.79 DEV — 2027-01-02 (Master-Auftrag V, Paket 3) · HA 0.25.265
- **Fehler behoben (Import):** Der Server wies jede Anfrage über 16 KB ab. Der Import sendet Pakete zu 500 Meldungen – mit echten Daten brach er daher nach dem Anlegen der Standorte ab („unvollständig“). Import und Übernahme dürfen jetzt 4 MB senden, alle anderen Anfragen bleiben klein.
- Wartung: zwei gleichzeitig gestartete Aufgaben werden nicht mehr nacheinander ausgeführt, die zweite wird abgewiesen.
- Tests: Import, Erfassung, Auswertung, Export und Sicherung gleichzeitig; Dateifehler bei Wiederherstellung.
- Stand: implementiert und lokal getestet; nicht auf HA DEV geprüft oder abgenommen.

## V4.14.78 DEV — 2027-01-02 (Master-Auftrag V, Paket 2) · HA 0.25.264
- Fenster: auch Themenfenster der Standortverwaltung und Übernahme-Assistent halten die Systemleisten frei (nicht am Gerät geprüft).
- Tests: Rechte-Durchlauf deckt jeden API-Befehl ab (mit Vollständigkeitsprüfung); „Diagnose herunterladen“ in HA-Testkern auf private Angaben geprüft; Dauerlauf `tests/soak_ma.py`.
- Stand: implementiert und lokal getestet; nicht auf HA DEV geprüft oder abgenommen.

## V4.14.77 DEV — 2027-01-02 (Master-Auftrag V, Paket 1) · HA 0.25.263
- Diagnose: Administratoren lesen Zustand, Sicherungsliste und Diagnosebericht auch ohne eigenes GR-Profil; zusätzlich Home Assistants „Diagnose herunterladen“ (ohne Namen, Koordinaten, Benutzer, Geräte). Bericht enthält einen Fingerabdruck des installierten Backends.
- Prüfung: zur Schnellprüfung kommt die Fremdschlüsselprüfung.
- Sicherungen: Herkunft (manuell, automatisch, vor Datenbankumstellung, vor Wiederherstellung); ersetzte Datenbankstände sind sichtbar und einzeln löschbar, solange eine geprüfte Sicherung existiert.
- Datenbank: das Schreibprotokoll (WAL) wird nach Wachstum wieder auf 64 MB begrenzt.
- Kopfzeile: langer Ortsname wird gekürzt statt unter den Trennpunkt zu laufen.
- Stand: implementiert und lokal getestet; nicht auf HA DEV geprüft oder abgenommen.

## V4.14.76 DEV — 2027-01-01 (Fenster zwischen den Systemleisten) · HA 0.25.262
- Befund am Telefon mit V4.14.75: Das Konfigurationsfenster ragte unter Status- und Navigationsleiste, das Schließen-Kreuz war nicht erreichbar.
- Korrektur: Alle bildschirmfüllenden Fensterebenen halten die Abstände der Systemleisten ein; das Feld „Niederschlags-Vorladebereich“ nutzt die volle Breite.
- Stand: implementiert, in der Browser-Emulation geprüft (Konfigurationsfenster); noch nicht auf HA DEV geprüft oder abgenommen.

## V4.14.75 DEV — 2027-01-01 (Auswahllisten bleiben offen) · HA 0.25.261

- Befund am Telefon mit V4.14.74: Die Listen „Sortierung“ und „Alle Standorte“ in der Standortverwaltung waren nach dem Antippen nicht zu sehen.
- Die Liste schließt nicht mehr durch ein doppelt gemeldetes Antippen, durch Scrollen an anderer Stelle oder durch eine kleine Größenänderung.
- Stand: implementiert; die drei Auslöser in der Browser-Nachbildung mit der ganzen Karte nachgestellt (vorher zu, jetzt offen). Welcher davon am Telefon wirkt, ist nicht belegt. Nicht auf HA DEV geprüft, nicht abgenommen.

## V4.14.80 DEV — 2027-01-02 (Master-Auftrag V, Paket 4: Doppelstandorte) · HA 0.25.266
- „Neuer Standort“: Die Vorschau weist jetzt auch auf bestehende Einträge mit gleichem Namen hin (bisher nur gleiche Koordinaten). Nur Hinweis; nichts wird zusammengeführt oder gelöscht.
- Das Fenster ist in allen 19 Sprachen übersetzt (bisher nur Deutsch/Englisch; Dialekte nutzen Deutsch). Übersetzungen maschinell, nicht muttersprachlich geprüft.
- Stand: implementiert und lokal getestet; nicht auf HA DEV geprüft oder abgenommen.

## V4.14.87 DEV — 2027-01-02 (Master-Auftrag VII, Korrektur) · HA 0.25.273

Implementiert und lokal getestet; nicht auf HA DEV geprüft oder abgenommen.

- Nachprüfung einzelner Diagnosekategorien liest den Wartungsbericht neu (vorher konnte der alte Stand erneut erscheinen).

## V4.14.86 DEV — 2027-01-02 (Master-Auftrag VII, Paket 3: Download, Altfehler) · HA 0.25.272

Implementiert und lokal getestet; nicht auf HA DEV geprüft oder abgenommen.

- Der vorhandene Diagnose-Download im Wartungsfenster enthält zusätzlich `diagnosis` (gemeinsamer Bericht); Oberfläche unverändert.
- Dauertest-Differenz (24) geklärt: Sendungen beim Neustart vor Anmeldung des Empfangs; die Zeit ist als Lücke gespeichert (gezielter Test).
- Fünf veraltete Node-Erwartungen (Versionsschema, Schließen-Symbol) angepasst: 24 → 19 Fehler.

## V4.14.85 DEV — 2027-01-02 (Master-Auftrag VII, Paket 2: Statuszählung, Startzeit) · HA 0.25.271

Implementiert, lokal getestet und synthetisch gemessen; nicht auf HA DEV geprüft oder abgenommen.

- Statusabfrage zählt bei vielen Meldungen fortlaufend in Zeitfächern (Zwischenspeicher, Abgleich mit der Referenzrechnung getestet, Schema unverändert). 447k Meldungen/24 h, 100 Orte: P95 nach neuen Blitzen 1150 ms → 10 ms; erste Abfrage nach dem Start einmalig teurer (1,1 s → 1,7 s).
- Start: doppelte Datenbankprüfung entfernt; 3 Mio. Meldungen 19,4 s → 10,3 s. Die Prüfung vor dem ersten Schreiben bleibt.

## V4.14.84 DEV — 2027-01-02 (Master-Auftrag VII, Paket 1: Diagnose, Datenbankanalyse, Vorgänge) · HA 0.25.270

Implementiert und lokal getestet; nicht auf HA DEV geprüft oder abgenommen.

- Gemeinsamer Diagnosekern mit Kategorien, Zuständen, Fehlerisolierung, Profilen Compact/Full/Support und Vollständigkeitsnachweis; HA-Diagnosedownload nutzt ihn zusätzlich.
- Maßnahmenkatalog (de/en), Datenbankanalyse, sichere Wartung (Prüfung, Sicherungsprüfung, WAL-Checkpoint), Vorgangsfortschritt.
- Neue Admin-Befehle ohne sichtbare Oberfläche; Vertrag in `docs/GR_V414_MASTER_VII_CODEX_TECHNICAL_HANDOFF.md`.

## V4.14.83 DEV — 2027-01-02 (Master-Auftrag VI, Paket 3: Diagnose, Rechte) · HA 0.25.269

Implementiert und lokal getestet; nicht auf HA DEV geprüft oder abgenommen.

- Wartung/Diagnose: Zeilenzahlen werden auf eigenem Lesezugang gezählt und bremsen die Erfassung nicht mehr.
- Diagnosebericht: neue Liste `findings` in einheitlichem Format (Kategorie, Code, Schwere, Zeitpunkt, Komponente, Zustandswechsel, Ursache, Behebung, Platznummer) und `status_latency` (Anzahl, letzte, maximale Dauer). Keine Namen, Koordinaten oder Kennungen.
- Tests: 100 überlappende Standorte, entzogene Freigabe im Status, Fehlerformat.

## V4.14.82 DEV — 2027-01-02 (Master-Auftrag VI, Paket 2: Skalierung, Transportgrenzen) · HA 0.25.268

Implementiert und lokal getestet; nicht auf HA DEV geprüft oder abgenommen.

- Export: Seitenweises Lesen setzt direkt an der letzten Position fort, statt den Index ab Beginn erneut zu durchlaufen.
- Import: Nachrichten werden nach Größe geteilt (unter der 4-MB-Grenze von Home Assistant). Passt ein Standort nicht hinein, erscheint eine verständliche Meldung; es wird nichts geändert.
- Anfragen außer Import/Übernahme sind auf 256 KB und begrenzte Verschachtelung beschränkt.
- Tests: Größenklassen über echtes Websocket (16 KB bis 3,6 MB, Überschreitung, Verschachtelung), lange Leser und WAL, fremde Schreibsperre, schreibgeschützter Lesezugang.

## V4.14.81 DEV — 2027-01-02 (Master-Auftrag VI, Paket 1: Consumer-Status) · HA 0.25.267
- Consumer-Status und Aktualisierung der HA-Entitäten lesen neben der Erfassung statt in ihrem Schreibfaden; sie bremsen die Speicherung neuer Blitze nicht mehr.
- Schneller: schnellere Zählabfrage, größerer Lese-Cache, Wiederverwendung unveränderter Zählwerte; gleichzeitige gleiche Anfragen teilen sich eine Berechnung. Zählregel unverändert (Vergleichstest).
- Vertrag 1 erweitert: `session_state`, `capture_state`, `state_since`, `last_gap`; Fehlerantworten und Abfragehäufigkeit dokumentiert.
- Stand: implementiert und lokal getestet; nicht auf HA DEV geprüft oder abgenommen.
