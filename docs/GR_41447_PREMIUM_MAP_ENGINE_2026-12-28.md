# GR 4.14.47 bis 4.14.50 DEV · Kartenengine wählbar

**Auftrag:** Christian Köhler, 28.12.2026, 18:49. **Grundlage und Rückfall:** 4.14.46 DEV, `27b3996`. **Status:** REVIEW, Geräteprüfung auf VM109 offen. Keine Installation, keine FINAL-Freigabe.

## Bedienung
Einstellungen → Kartendarstellung. Die Wahl gilt je Gerät (`gewitterradar:map-engine:v1` im Browser, nicht im Settings Vault).

| Einstellung | Werte | Vorgabe |
|---|---|---|
| Kartenengine | GewitterRadar-Karte, Premium Map Engine | GewitterRadar-Karte |
| Kartenstil | fünf dunkle, fünf helle | Mitternachtsblau |
| Gewitterwolken (ab 4.14.48) | Ein, Aus | Ein |
| Sonne und Mond | Ein, Aus | Ein |
| Sterne | Sterne und Sternbilder, Nur Sterne, Aus | Sterne und Sternbilder |
| Darstellung (ab 4.14.48) | Automatisch, Flüssig, Hohe Qualität | Automatisch |

Auf der Premiumkarte: zwei Finger drehen und neigen; Tasten für Norden, Neigen und Himmel. Bei hellen Stilen wird die Karte nachts dunkler, solange „Sonne und Mond“ eingeschaltet ist.

## Aufbau
- `modules/map/map-engine.js` und `map-engine-locales.js` (19 Sprachen) sind neu. Bestehende Module bekamen nur Haken: Einstellungen einhängen, Start und Ende im Kartenlebenszyklus, Griff an der Grundkarte, Ausnahme in der Gestenrettung.
- **Leaflet bleibt das führende Kartenmodell.** Cluster-Browser, Standortflug, Radien, Wetterabrufe, Legenden und Eye arbeiten unverändert mit `card._map`. Zeichnet die PME, ist Leaflets Bild unsichtbar, die OpenStreetMap-Kacheln ruhen, die Animationen von Wind und Temperatur auch. Beide Kameras laufen gekoppelt.
- Die PME bekommt nur fertige Ergebnisse der Module, höchstens einmal je Sekunde und nur bei Änderung. Keine eigenen Wetterabrufe, keine Bewertung. WeatherRouter unverändert.
- Rückfall bei jeder Störung auf die bisherige Karte, mit Grund und „Erneut verbinden“; höchstens drei selbsttätige Versuche.

## Auf der Premiumkarte
| Gezeichnet | Noch nicht gezeichnet (wird in den Einstellungen genannt) |
|---|---|
| Blitze, Cluster, Radien, Aura, Radar, Windströmung, Temperaturfläche, Isobaren, Druckzentren, Fronten, Sonne, Mond, Sterne; ab 4.14.48 Satellitenwolken und Gewitterwolken (Illustration) | Windkarte des Modells, Windfarben, Temperaturadvektion, Windpfeile an Einzelpunkten |

Wind, Temperatur und Radar sehen dort anders aus als auf der bisherigen Karte; die Schlangenoptik gibt es nur auf der bisherigen. Die verborgene bisherige Karte lädt Radarkacheln weiter mit.

## 3-Finger-Joe
- Premiumkarte: Schutz kommt mit der PME (ab 0.11.4-dev, auf Christians Gerät bestätigt).
- Bisherige Karte: keine Änderung. Das am 28.12. gemessene Muster (Abbruch nennt nur einen von drei Fingern) wurde nachgestellt; die vorhandene Gestenrettung fängt es ab. Drei Berührungen danach verschieben, keine zoomt.

## Prüfungen
| Prüfung | Ergebnis |
|---|---|
| 76 Prüfungen des Entwicklungszweigs, Browser eingeschlossen | bestanden |
| `scripts/test-ma-036-isolation.mjs` | 130 unabhängige Dateien unverändert |
| `tests/test_gr_map_engine.mjs` | 7 von 7 |
| PME-Repository `tests/ha/gr.py`: beide Integrationen in echtem Home Assistant, Rechner und Handyformat; Blitze, Wetter und Finger erfunden | 0 Fehler |

**Offen:** Android, iPhone, iPad, echte Wetterdaten, Leistung auf dem Gerät, eigenes Kartenfenster. Übersetzungen sind nicht von Muttersprachlern geprüft.

**Älterer Befund, nicht geändert:** Vor der Profilauswahl wirft `monitored-areas/blitzortung-setup.js` (`busy`, Zeile 41) einmal „Cannot read properties of undefined“, weil die Karte noch kein Shadow DOM hat.

## 4.14.48: Befund vom Gerät und Änderung
Grundlage: zwei Videos von Christian, 28.12.2026, 22:34 und 22:37.

| Befund | Ursache | Änderung |
|---|---|---|
| Windlinien springen jede Sekunde zurück | Der Abgleich verglich eine neu verpackte Antwort statt des Ergebnisses; Wind, Temperatur und Synoptik entstanden jede Sekunde neu | Verglichen wird das Ergebnis des Moduls (`from`) |
| Radar nach dem Verschieben kurz weg | Eine geänderte Antwort verwarf alle Kacheln sofort | zwei Ebenen im Wechsel, Tausch erst nach dem Laden, spätestens nach 8 s |
| Stocken beim Bewegen, bis zu 6 stehende Bilder | vermutlich weicher Saum je Radarkachel und der Aufbau im Sekundentakt | „Präzise“ wird übernommen, „Flüssig“ senkt Pixeldichte, Wolkenstufe und Windlinien. Wirkung auf dem Gerät noch nicht gemessen |
| Keine Wolken und Gewitter | nicht angebunden | `stormAreas()`: höchstens zehn Wolken an gemeldeten Blitzen, Neuaufbau höchstens alle 30 s; Satellitenkacheln aus dem Ebenenmenü. Für das Aufleuchten Blitzmodus `combined`: `cluster` und `single` zeichnen kein Licht |

Weiter offen: Die verborgene bisherige Karte lädt Radarkacheln mit. Das Zusammensetzen der Radarkacheln läuft in der PME im Hauptprozess des Browsers.

## 4.14.49: feste Gewitterwolken
Grundlage: Video von Christian, 29.12.2026, 12:50.

| Befund | Ursache | Änderung |
|---|---|---|
| Beim Hineinzoomen werden die Wolken groß, verschwinden und stehen wieder klein da | Raster und Größe hingen an der Zoomstufe (60 Bildpunkte), jede Stufe gab neue Kennungen | `stormAreas(strikes,{now,known})` schreibt einen Bestand fort: feste Kennung, Form und Richtung, 25 bis 69 km Halbmesser, höchstens 0,8 km Bewegung und 0,6 km Größenänderung je 30 s |
| Alle Wolken gleich | Der Bauplan der Engine hatte feste Turmplätze und eine Richtung | `form` und `bearingDeg` je Wolke; Form nie wie bei den beiden nächsten Nachbarn |

`visibleStorms()` wählt für den Ausschnitt aus und behält schon gezeigte Wolken. `stormOpacity()` blendet zwischen Zoom 8,8 und 10,4 der Premiumkarte aus (in der Anzeige 9,8 bis 11,4).

## 4.14.50: Nacht und Ortsnamen
Die Wolken-Ebene erhält `nightLight: 0.75`. `setBaseMap({occlude:true})` wird nur gesetzt, wenn die Engine die Angabe kennt (ab 0.10.3). Die Schärfe bei „Automatisch“ regelt allein die Engine.

**Auswahl in den Einstellungen:** `mountMapEngineSettings()` baut Auswahl (`radiogroup`) und Schalter (`switch`) selbst. Vorschaubilder: `frontend/assets/gr-map-styles-240.webp`, fünf mal zwei Bilder in der Reihenfolge von `THEMES`, von der Premium Map Engine 0.10.3 aus Natural Earth gezeichnet. Ein neuer Stil braucht dort ein weiteres Bild.

## 4.14.51: Gelände
`terrain: off | shade | 3d` je Gerät, Vorgabe `shade`. `terrainScene()` übersetzt in `setScene({shading, shadingStrength, terrain, exaggeration: 1})`; dunkle Stile zeichnen mit 1,7-facher, helle mit 0,8-facher Stärke. Angefragt wird `terrain.relief3d` als Wunschfunktion: Fehlt sie im Profil, bleibt die Karte flach. `getScene().terrainAvailable` entscheidet, ob der Hinweis auf fehlende Höhendaten erscheint. GewitterRadar lädt selbst keine Höhen.
