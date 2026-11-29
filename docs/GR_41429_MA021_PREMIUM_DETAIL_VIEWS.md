# GewitterRadar V4.14.29 DEV – MA-021 Premium-Standortdetails

Stand: 29. November 2026  
Branch: `feature/v4.14-monitored-areas`  
Status: **Code implementiert. T0/T1/CI und DRA-Paketidentität sind je Commit zu verifizieren; reale Betreiberabnahme (T2) auf DEV VM109 steht separat aus.**

## Auftrag / Ergebnis

Die bestehende, von der Betreiberreferenz „Havanna“ inspirierte Standortdetailansicht erhält eine klare, kompakte Alltagsansicht und eine detaillierte technische Ansicht. **In beiden Varianten bleibt derselbe Standort ausgewählt.** Die Oberfläche schaltet unmittelbar über ein kleines goldenes Icon neben dem hochwertigen Schließen-X um. Die Voreinstellung kann zudem unter **GewitterRadar → Einstellungen → Standort → Standortdetails · Darstellung** zwischen *Aufgeräumt* und *Detailliert* gewählt werden.

Die Einstellung wird über den vorhandenen **HA SettingsVault** mit dem strikt validierten Profil-Schlüssel `gewitterradar:ma:detail-presentation:v1` gespeichert. Sie ist profilbezogen und ersetzt **nicht** das geplante einheitliche SQLite-Settings-Projekt für V4.15. Wenn der Vault beim Wechsel nicht verfügbar ist, funktioniert der direkte Umschalter für die laufende Sitzung mit sichtbarem Hinweis, ohne unzulässigen lokalen Not-Speicherzugriff.

## Gestaltung und Bedienung

- Ein geografischer Premium-Header mit echtem, auf die **gespeicherten WGS84-Koordinaten** zentriertem Kartenausschnitt, dezent abgedunkelten vorhandenen **OpenStreetMap-Kacheln**, sichtbarer Copyright-Verlinkung, zentriertem goldmetallischem Ortsnamen, Standortmarker und Koordinaten. Maximal die für das sichtbare Rechteck benötigten Kacheln werden bei ausdrücklich geöffnetem Detailfenster geladen, ohne Hintergrundvorabruf. Bei Offline-/Kachelfehler bleibt eine verständliche Fallback-Fläche bestehen; keine künstlich erfundene Karte.
- **Aufgeräumt (Standard):** Kartenkopf, Status/Koordinaten, bestehende GeoPoint- und Freigabe-Schnellaktionen sowie vier Themen: Standort, Überwachung, Blitzjournal, Weitere Angaben. Für jedes Thema existiert ein zusammengefasstes Unterfenster mit Chevron-Zurück und Premium-Schließen-X. Keine einzelne Pop-up-Flut pro Feld.
- **Detailliert:** derselbe Kartenkopf und alle Schnellaktionen, dazu aufklappende technische Daten (Monitoring, Recorder, Radien, Herkunft/Revision) direkt im Detailfenster; die Themen bleiben auch hier erreichbar.
- **Überwachung:** bestehende SQLite-API `monitoring_update` via typisiertem Frontend-Port mit 0–50 km Radien, Status, Pause, Recorder, Modus Blitze/Gewitter, gekoppelten oder getrennten Alarmradien. Validierung, erwartete Revision, UUID4-Receipt, serverseitiger Profil-Link und HA-ACK vor Erfolgsanzeige. Das UI verspricht ausdrücklich **keine aktive Benachrichtigung oder bereits laufende Überwachung**: entsprechende Runtime-Capabilities bleiben unverändert deaktiviert.
- **Blitzjournal:** echte SQLite-Leseabfrage `journal_list`, maximal die letzten 50 Einträge, sortiert nach Empfangszeit, mit Ereigniszeit, Quelle und Blitzentfernung. Nur nach verifiziertem SQLite-Cutover und authentifizierter User-/Vault-Profil-Linkprüfung; kein fremder Profilzugriff und keine UI-Schreibfunktion.
- **Standort:** Kopieren, Hauptkarte, Status; Umbenennen nur über den bestehenden autorisierten Managerpfad. „Weitere Angaben“ bietet Herkunft und Revision ohne künstliche Werte.

## Responsive Grenzen

Die Fenster wachsen nicht proportional auf 47-Zoll-Displays: Detailfenster maximal 920 px breit, Höhe maximal 760 px/74 % auf Desktop, 720 px/78 % auf Tablets, 660 px/90 % auf Mobilgeräten. Nur der Inhalt scrollt; Kartenbild ~150 px mobil bzw. ~145–205 px auf großen Displays. Kopf, Schließen-X und Navigation bleiben erreichbar. Unterfenster werden im selben Fensterscope statt als Kette unbegrenzter modaler Ebenen dargestellt.

## Sicherheits-/Regressionvertrag

1. **Keine Veränderung** an bestehender MA-020-Finalisierung, Migration, To-do-Quellen, produktiven Trackern, WeatherRouter, OPERA/DWD/NASA, Mond-/Legend-Hub oder PROD. Kein automatisch aktiviertes Monitoring, kein Tracker-Mutieren, keine Standortfreigabe ohne explizite Benutzeraktion.
2. **No silent writes:** Alle Standortänderungen ausschließlich über den HA-WebSocket-Port, aktive SQLite-Autorität, profilgebunden, mit Revisionskontrolle und HA-ACK. Journal **nur lesend**. Kein direkter Browser-SQLite-Zugriff.
3. Der vorhandene GeoPoint-Inspector bleibt separat und erhält seine funktionierende Chevron-Zurück-Navigation. Das Detailfenster behält die transparente Zurück-Navigation, das Premium-X und seine begrenzte Drag-Positionierung.
4. Vorschaubilder verwenden den bereits vorhandenen OSM-Kacheldienst des Hauptkartenmoduls, nicht einen neuen Provider. Copyright und Offline-Fallback sind sichtbar; keine alternative Datenquelle oder API-Schlüssel notwendig.
5. Tests: `tests/test_ma021_presentation_views.mjs`, `scripts/test-ma-021-view-journal.py`, vorhandene `test_ma021_*.mjs`, MA-020- bis MA-026-Verträge sowie Build-/Spiegel-/SHA-Verifikation. Für DRA gilt ausschließlich der verifizierte exakte Commit nach erfolgreichem DEV-Workflow.

## Betreiberabnahme (DEV VM109, kein PROD)

- Android: Kartenkopf, goldene Ortsüberschrift, 44px Modusschalter, vollständige Themenliste, funktionierende Unterfenster, kein horizontaler Überlauf. Bei Offline-OSM verständlicher Platzhalter.
- iPad hoch und quer: Fensterhöhe kleiner als Bildschirm, kein Vollbild-Zwang; Wechsel Clean/Detailed erhält Standort, GeoPoint und Navigation.
- Desktop und sehr großer Monitor: Fenster maximal 920×760 px, keine unnötig groß gezogene Karte.
- Einstellungen: Modus unter Standort wählen, Fenster öffnen, umschalten, schließen/neu öffnen und auf gleichem Vault-Profil erneut anmelden – Vorgabe bleibt erhalten. Zweites Profil hat seine eigene Einstellung.
- Monitoring: zunächst lesen, Werte kontrolliert ändern, nur gültigen Radius speichern, HA-ACK und Revision prüfen; bei ungültigen Werten/Profilwechsel keine Speicherung.
- Journal: berechtigte Quelle zeigt echte Einträge oder korrekt „noch keine Daten“, fremdes Profil keinen Zugang; keine automatische Übertragung/To-do-Löschung.
- Quervergleich mit der ursprünglichen Havanna-Referenz und anschließend gezielter optischer Feinschliff.

**Version:** V4.14.29 DEV / Runtime `41429r1` / ModuleSet `E414-29A1` / HA-Integration `0.25.215`.  
**DRA:** Feature-Branch ausdrücklich wählen, DEV VM109; öffentliche GitHub-Releases ausschließlich FINAL.
