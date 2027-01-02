> Historischer Konzeptbericht vom 02.01.2027 auf festem Snapshot. Für den Übergabestand, Vollständigkeit und den neueren Remote-Vergleich zuerst [ChatGPT-Übergabe](CHATGPT_HANDOFF.md) und [Vollständigkeitsprüfung](COMPLETENESS.md) lesen. Lokale Pfade und frühere Arbeitsraumangaben sind keine Clone-Anleitung.

# GewitterRadar V4.14 · Monitored Areas
## Designauftrag I · Entscheidungsbericht

**Auftraggeber und ursprünglicher Schöpfer: Christian Köhler. Konzeptausarbeitung: Codex.**

**Konzeptstand: 02.01.2027. Ausschließlich Design und isolierte Vorschau.**

## 1. Ergebnis und Empfehlung

Empfohlen wird **Premium Compact (B) mit dem vertrauten One-Pager-Prinzip aus A**. Die dichte Standortliste, das ruhige Statusbild und die aufgabenbezogene MA-Navigation aus B verbessern den Alltag. Die Kontextspalte auf großen Displays sowie die bestehende Zwei-Ebenen-Navigation bleiben erhalten. Am Smartphone wechseln Liste und Details im selben Level 0; das erzeugt keine neue Fensterkette.

A ist die risikoärmere Alternative mit stärkerer Wiedererkennbarkeit. B ist nicht bloß eine skalierte Desktopansicht: Suche, Kontextaktionen und Ansichtswechsel sind auf die verfügbare Breite abgestimmt. Beide Varianten sind interaktiv im gleichen Atelier vergleichbar. Die Vorschau ist kein installierbares GewitterRadar und besitzt keinen HA-Zugang.

**Direkter Einstieg:** [Interaktive Vorschau](index.html). Varianten oben wechseln; auf einem echten schmalen Browserfenster prüfen oder das Formatmenü verwenden. Das Formatmenü stellt eine Zeichenfläche in CSS-Pixeln dar und simuliert weder eine Companion-App noch Android-Systemleisten. Nach Neuladen erscheinen wieder dieselben erfundenen Daten.

## 2. Verifizierte Git-Ausgangslage

| Merkmal | Tatsächlich festgestellt |
|---|---|
| Repository / Remote | TheDaimos/gewitterradar · https://github.com/TheDaimos/gewitterradar.git |
| Entwicklungszweig | feature/v4.14-monitored-areas |
| Remote-HEAD zum Fetch / feste Baseline | **4d80ec5643f905aa4c0036cb24cbe573bb78551c** |
| Baseline-Version | 4.14.80 DEV / HA 0.25.266 · Runtime 41480r1 · E414-80A1 |
| Baseline-Tree | 4d1f5c0dcd0479d4660ae516f666cc8c10488715 |
| Ursprünglicher lokaler HEAD | a5721d6978122a9984001937467260bc12e57ee4 · 4.14.45 |
| Abweichung | Lokal 0 eigene / 139 fehlende Commits gegenüber dem Snapshot |
| Original-Working-Tree | Keine getrackten oder vorgemerkten Änderungen; zahlreiche alte unversionierte Arbeitsordner erhalten |
| Worktrees vor Konzept | Gewitterradar-public auf Featurebranch; gr-411194-check detached bei e994212c1becf0f60d9b559e61eb7e8f057bee89 |
| Isolation | Separater Clone ohne Hardlinks, eigener .git-Ordner, detached exakter SHA; Vorschau als Geschwisterordner außerhalb des Produktbaums |
| Weiterarbeit Claude | Darf unabhängig weitergehen. Diese Baseline wird nicht fortlaufend aktualisiert. |

`git fetch` hat die Remote-Referenzen aktualisiert. Kein Pull, Reset, Rebase oder Löschen. Der lokale Clone war aufgrund der großen Historie aufwendiger; nach einem Windows-Sandboxfehler wurde der autorisierte Clone erfolgreich erstellt. Ausgangsbranch und bestehende Worktrees wurden nicht ausgecheckt oder verändert. Der im Auftrag genannte Commit 4e969e08 ist Vorfahr des dokumentierten Abschlusscommits 4d80ec56, nicht der hier verwendete HEAD.

Vollständige Zustandsinventur: [baseline.json](evidence/baseline.json). Modul-/Entry-Point-Inventar mit Blob-IDs: [source-inventory.json](evidence/source-inventory.json). Die Inventur beruht auf dem zum Konzeptstart abgerufenen Quellcode. Die neuere Remote-Prüfung bei der Übergabe ist in CHATGPT_HANDOFF.md separat ausgewiesen.

## 3. Untersuchungsgrenze und fachlicher Bestand

Inventarisiert wurden alle 29 Dateien unter frontend/modules/monitored-areas; die UI-Einstiege, relevante Aufrufer/Backend-Semantik sowie der vorhandene Abschlussbericht Master-Auftrag V wurden gezielt untersucht. Die folgende Tabelle ordnet jede Funktion einem künftigen Zugriffsweg zu. **Bestand** bedeutet im Snapshot vorhandener Code, nicht vollständige Geräteabnahme. Tatsächliche HA-Verwaltungsfenster wurden in diesem Auftrag nicht live geöffnet. Die Browserprüfung betrifft ausschließlich die neue lokale Vorschau.

Der Baseline-Abschlussbericht weist ausdrücklich aus, dass 4.14.77–80 nicht auf VM109 installiert oder abgenommen sind. Bereits dort genannte rote Frontendtests bleiben Fremdbefunde; es wurden keine Produkt-CI oder Produkt-Gesamttests ausgeführt. Daraus wird keine neue Freigabe abgeleitet.

## 4. Vollständiges Funktions- und Fensterinventar

Alle Dateipfade in der Tabelle beziehen sich auf frontend/modules/monitored-areas am festen Snapshot. Zeilen sind Einstiegspunkte; die maschinenlesbare Inventur enthält exakte Blob-Identitäten. Export-/Hilfsmodule sind ohne eigenes Fenster ebenfalls erfasst.

| ID | Fenster / Funktion | Quellbeleg | Vorhandene Bedienelemente und Zustände | Vorgeschlagener Zugriff / Erhalt |
|---|---|---|---|---|
| I01 | Standortverwaltung | location-manager.js:327 | Suche/Teilstring, Name A–Z/Z–A/zuletzt geändert, Alphabet, aktive/archivierte Listen, Einzelauswahl, Mehrfachauswahl, Aktualisieren, Karte, Umbenennen, Archivieren/Wiederherstellen; Modus-/Profilprüfung. | Standorte → Liste; Filter → Sortierung/Entfernte; Kontextaktionen und Auswahlleiste. |
| I02 | Standortdetails / One-Pager | location-manager.js:634 | Standortname, Koordinaten und Schriftrollen-Copy mit Feedback; Karten-Hero, Betriebsinformationen, kompakt/ausführlich, technische Herkunft; Funktionszugänge. | Desktop/Tablet Kontextspalte; Smartphone Details-Tab innerhalb Level 0. |
| I03 | Standort-Themenfenster | location-manager.js:825 | Standort/Koordinaten/Hauptkarte/Umbenennen; Journal-Kurzansicht; separate Überwachung; kontextbezogene Rücknavigation. | Details → Standort, Überwachung, Journal. Keine zusätzliche modale Ebene. |
| I04 | Überwachung | location-manager.js:890 | monitor_enabled, paused, record_enabled, Modus Blitze/Gewitter/beide, Erfassungsradius 0–100 km, Alarmradius und Kopplung, revisionsgebundenes Speichern. | Details → Überwachung; binäre Werte als Schalter/Checkbox, echte Mehrfachwahl als Select. |
| I05 | Überwachungsfilter & Chips | location-manager.js:292 | Alle/überwacht/nicht überwacht/pausiert/nicht abgedeckt/Quellenfehler/unbekannt/Gewitter aktiv; Quelle und Coverage eigenständig. | Listenfilter; reduzierte Zeilenanzeige mit ausgeschriebenem Zustand; alle Fakten im Detail. |
| I06 | Neuer SQLite-Standort | location-create.js:19 | Name, Koordinaten, Validierung/Vorschau; Warnung bei gleichen Koordinaten UND Namen; explizite Bestätigung; kein Tracker wird angelegt. | Neuer Standort → vorhandenen Erstellungsablauf nutzen. Die Vorschau zeigt nur ein Teilmodell. |
| I07 | Vorhandene weltweite Ortssuche | location-manager.js:327 / openSearch | Bestehender Callback zur Suche und Standortübernahme; keine zweite Suchimplementierung. | Neuer Standort → Ort/PLZ; Original bleibt Integrationsgrenze. In der Demo kein Geocoding. |
| I08 | Geografisches Sichtfenster | location-overview.js:35 | Lokaler Atlas, Suche/Scope, aktive/archivierte Standorte, Markergruppen, Zoom/Verschieben, stabile Auswahl, Details/Hauptkarte/Geo. | Standorte → Standortauswahl. Vorschaukarte ist ausdrücklich schematisch; Atlas/Engine unverändert. |
| I09 | Erfassung und Versand | activation-settings.js:28 | Admin: capture_requested/running, push_requested/running, Blocker/Fehler; Versandlimit; Coverage-Zähler, Migrationserklärung, Wartungseinstieg. | Betrieb → Erfassung & Versand; angefordert/läuft/blockiert getrennt. Bestehende Limits erhalten. |
| I10 | Versandstatistiken | activation-settings.js:12 | Bereits als Text: qualified, accepted, held_back, failed, unknown, not_sent_other, pending, last_limit_at; je Gerät, 24 h. | Betrieb → Versandstatistik, zusätzlich kompakte Kennzahlenkarte. Eigene Ansicht ist ein DARSTELLUNGSVORSCHLAG, kein neuer Datenvertrag. |
| I11 | Persönliche Benachrichtigungen | notification-settings.js:25 | Off/storm/strikes/both, eigene Geräte inkl. fehlender, Abschluss, Ruhezeit 15–60 min, kritische erste Meldung, Quellenunterbrechung, Minutenlimit und Versuchszähler, Probealarm/Teilannahme/unklar. | Betrieb → Benachrichtigungen; gleicher Zugang aus Standortdetails. Alle erweiterten Optionen erhalten. |
| I12 | Blitzjournal | journal.js:46 | Zeitraum/Sortierung/Entfernung/Wiederholungen, häufige Einschlagorte und Radius, Tagesgruppen, Nachladen, Datenlücken, Quellen/Navigation, Tag/Auswahl CSV und PDF. | Verlauf → Blitzjournal; seltene Filter zusammenfassen, nicht entfernen. Detail-/Tagesauswahl erhalten. |
| I13 | Auswertungen | analysis.js:33 | 7/30/365 Tage/Jahr/alles/eigener Zeitraum, Tages-/Wochen-/Monats-/Jahresgruppierung, Entfernungsfilter, weitere Orte vergleichen, Summen, Lücken, CSV/PDF. | Verlauf → Analysen; Journal bleibt direkter Einstieg. Chart nur andere Darstellung vorhandener Werte. |
| I14 | CSV-Spaltenprofile | column-profile.js:13 | Voll/Standard/Benutzerdefiniert, Spaltenwahl und Reihenfolge, profilspezifisches Speichern pro Ort. | Journal → CSV-Spalten & Exportprofil; keine neue Persistenz. |
| I15 | PDF-/CSV-Erstellung | journal-export.js / analysis-export.js | Bestehende Exportsemantik, vollständiger Zeitraum, vorhandene PDF-Schriften/Logo/Links, Unicode und Dateinamenregeln. | Unverändert über Journal/Analyse. Die Demo erzeugt keine angeblich echten Berichte. |
| I16 | Export & Import | transfer.js:114 | Bis 100 Standorte/Paket; optional Blitze, Sitzungen, Lücken; ZIP/CSV/Manifest, Datei prüfen ohne Mutation, Auswahl, Übernahme, Teilfehler und Fortsetzung; Import ohne Überwachung/Push. | Verwaltung → Import & Export, kontextuelle Auswahl bleibt. Beispiel-Download ist absichtlich KEIN importierbares GR-Paket. |
| I17 | Sicherung & Wiederherstellung | maintenance.js:14 | Automatisch täglich, manuell, Herkunft pre_migration/pre_restore/automatisch/manuell, Integrität/FK, Speicherplatz, Prüfung/Bestätigung/Restore, gesicherter Vorzustand, Fehler/Rollback. | Verwaltung → Sicherung & Wiederherstellung; Prüfen und Auswirkungen vor irreversiblen Aktionen. |
| I18 | Backup-Aufbewahrung / ersetzte Stände | maintenance.js:51 | Sicherung löschen mit Bestätigung; einzige geprüfte Sicherung geschützt; ersetzte Datenbankstände nur mit geprüftem Backup löschen. | Backup → Aufbewahrung & ersetzte Stände. Kein neuer Löschpfad, kein Reset-Button. |
| I19 | Diagnose und Betriebsstatus | maintenance.js:29 / :66 | Vorhandene Integritäts-/Fremdschlüssel-/Zähl-/Platz-/Erfassungswerte, Fehler, Diagnosedownload ohne private Angaben; Admin auch ohne eigenes Profil. | System → Diagnose. Eigenständige Aufteilung der vorhandenen Wartungsansicht ist VORSCHLAG; Admin-Rechte unverändert. |
| I20 | Standortfreigaben | profile-sharing.js:87 | Standortsuche/Auswahl, Zielprofile, geprüfte Freigabe/Übertragung mit Bestätigung, eigene Vorgaben, aktuelle Verknüpfungen. | Verwaltung → Profile & Freigaben; Standortkontext mitnehmen. Verträge und Transaktionen erhalten. |
| I21 | Erweiterte Profilverwaltung | profile-sharing.js:207 | Admin-SQL-Liste, Seitennachladen, Standortzuweisung, Nutzer-/Vaultprofilverzeichnis, technische Details, persönliche Vorgaben und Verknüpfungsprüfung. | Profile & Freigaben → Erweiterte Verwaltung, entsprechend tatsächlicher Rolle. In der Demo textlich abgegrenzt, nicht vollständig nachgebaut. |
| I22 | Berechtigungen kopieren | profile-copy.js:34 | Quell-/Zielprofil, verständliche Namen/Duplikate, Ergänzen/Ersetzen, betroffene Orte, Bestätigung, veraltete Vorschau, Timeout/Prüfen desselben Vorgangs, Schutz letzten Zugriffs. | Profile → Kopieren (Admin). Oberfläche vereinfachen, niemals Serverautorisierung oder Preview-Vertrag ersetzen. |
| I23 | Tracker-/Namensdiagnose | tracker-settings.js:22 | Name prüfen, Entitäts-ID kopieren, echte Blitzortung-Locations, Tracker/Counter/Distanz/weitere Sensoren, Status; technische IDs einklappbar; Diagnoseauswahl ohne dauerhafte Bindungsänderung. | System → Tracker & Quelle; normale Ansicht zeigt Namen/Status, Details behalten Kennungen. |
| I24 | Trackerfilter | tracker-filter.js:20 | Blitzortung als Standard; GR/Geräte/Personen/Orte/Sonstige; Mehrfachwahl, gespeicherte ausgeschlossene Auswahl erhalten. | Neben Trackerwahl. Keine neue Zuordnungs- oder Empfangslogik. |
| I25 | Blitzortung-Einrichtung | blitzortung-setup.js:10 | Einrichtungshinweise, tatsächlich geladene Quelle, Status-/Erinnerungspfad und vorhandene Setup-Aktionen. | System → Tracker & Quelle → Blitzortung. Kurzer Hinweis direkt, Rest Hilfebereich. |
| I26 | SQLite-Opt-in / Migration | migration-wizard.js:35 | Explizites Opt-in, Legacy-/Vorschau-/Migrations-/db_active-Zustände, Standortübernahme und Konflikte, Prüfungen/Bestätigung, Teilfehler, Profil-/Kontextschutz. | System → SQLite & Standortübernahme. Keine automatische Migration als Nebeneffekt neuer Navigation. |
| I27 | Aufräumerinnerung | index.js:51 | Nach bestätigter Übernahme Anleitung zur alten Local-To-do-Liste, Nicht-mehr-anzeigen im Profilvertrag, Erklärung der Grenzen. | Kontextuelle Meldung beibehalten; System/Hilfe als Wiederfindbarkeit vorschlagen. Keine automatische To-do-Löschung. |
| I28 | Geo · Information | geopoint-window.js:11 | Nur vorhandene GeoInspector-Ausgabe lesen; keine eigenen Wetterdaten oder Provider; Rückkehr zum Ursprung. | Standortdetails → Geo · Information. Technische Platzhalter sauber umbrechen, fehlende Daten ehrlich anzeigen. |
| I29 | Home-Assistant-Entitäten | ha-entities.js:14 | Admin-Schalter für optionale Standortentitäten, Sichtbarkeit für HA-Nutzer, Recorder-Hinweis und vorhandene Statuswerte. | Standortdetails → Home Assistant, zusätzlich System-Einstieg. Standard bleibt aus, keine neuen Entitäten. |
| I30 | Dialog-, Mobile- und Ladearchitektur | premium-dialog.js:8/:72; mobile-workspace.js:50/:69; loading.js:24 | Layer-Stack/native Dialoghosts, inert/Rückfokus, Escape/Tab, Safe Areas/VisualViewport, Listen-/Detailpane, verzögerter Loader, Abbruch/Profilkontext. | MA-spezifische Hülle weiterverwenden. Isolation zum allgemeinen Menü ist zwingender späterer Nachweis. |

## 5. Menüarchitektur ausschließlich innerhalb MA

| Gruppe | Alltagseinstieg | Weitere Wege |
|---|---|---|
| Standorte | Liste, Suche, Auswahl, Neuer Standort | Standortauswahl/Sichtfenster, Filter, Entfernte Standorte |
| Betrieb | Erfassung & Versand (Admin) | Persönliche Benachrichtigungen, Versandstatistik (Admin) |
| Verlauf | Blitzjournal | Analysen, Vergleich, CSV-/PDF-Ausgabe und Spaltenprofile |
| Verwaltung | Profile & Freigaben | Kopieren/Erweitert nach Rolle, Import & Export, Sicherung & Wiederherstellung (Admin) |
| System & Hilfe | Diagnose (Admin), Tracker & Quelle | Blitzortung-Einrichtung, SQLite-/Übernahmeassistent, kontextuelle Hilfe |

Häufige Standortaktionen bleiben in der Liste oder direkt im Detail erreichbar. Sidebar, mobile Kurzleiste und Verwaltungsübersicht sind alternative Einstiege auf dieselben Ansichten. Es entsteht kein zweites Funktionssystem. In schmaler Ansicht sind „Standorte“, „Betrieb“ und „Menü“ dauerhaft erreichbar. In sehr niedriger Queransicht ersetzt ein Header-Menü die zusätzliche Navigationszeile. Tiefer gruppiert werden Wartung, Import/Export und seltene technische Optionen, mit ausgeschriebenen, nachvollziehbaren Zugriffswegen.

Die vorgeschlagene eigene Statistik- und Diagnoseansicht zerlegt vorhandene Inhalte. Sie benötigt keine neuen Operationen oder Rechte. Falls vorhandene Antwortverträge einen Wert nicht liefern, wird dieser nicht ergänzt oder erfunden. Admin-Funktionen bleiben rollenabhängig; eine Navigation ist niemals Autorisierung.

## 6. Standortzeile, Aktionen und Mehrfachauswahl

**B:** 58–62 CSS-Pixel pro normale Zeile, Name und sehr kurze Kontextzeile; keine Chip-Leiste in voller Zeilenbreite. **A:** 74–79 Pixel, mehr Luft und vertraute Gewichtung. Das sind Entwurfsmaße, keine produktseitige Performanceverbesserung.

Name erhält den größten flexiblen Platz. Ellipse verhindert horizontales Schieben; vollständiger Name steht im Titel/zugänglichen Namen und nach Antippen im Detail. Gleiche Namen werden über Beispielregion/Standortkontext unterscheidbar, intern bleibt die stabile ID entscheidend. Koordinaten sind nachrangig, bleiben aber über Schriftrolle und Details erreichbar. Keine User-, Device-, Config-Entry- oder Profil-ID wird als normale Beschriftung verwendet.

Desktop: Schriftrolle, Fadenkreuz, Eye und Kontextmenü, vertikal zentriert. Smartphone: Schriftrolle, Eye und Kontextmenü; Fadenkreuz und Stift im Kontextmenü. Die Icons werden nicht auf Touch-unbrauchbare Größen zusammengeschoben. Aktionsflächen und Auswahl-Label sind in der Vorschau mindestens 44 × 44 CSS-Pixel. Das Bild selbst kann kleiner sein. Die Schriftrolle erhält nur bei erfolgreichem Zwischenablagezugriff das bekannte „Kopiert“-Feedback; bei fehlender Berechtigung gibt es eine ehrliche Alternative oder Fehlermeldung.

Die kontextuelle Auswahlleiste belegt die bereits vorhandene Listenfußzeile und hält deren Höhe konstant. Ohne Auswahl zeigt sie Anzahl/Orientierung; mit Auswahl Anzahl/Aktion/Aufheben. Filter dürfen markierte, momentan ausgeblendete Standorte nicht unbemerkt löschen. Bei einer Mehrfachaktion werden die betroffenen Namen vor Bestätigung angezeigt. Originale Konflikt-, Revisions- und Teilfehlerbehandlung bleibt maßgeblich; die Demo simuliert keine neue Transaktion.

## 7. „Standort entfernen“ mit ehrlicher Wirkung

Im Snapshot ist location_archive **profilspezifisches, reversibles Archivieren der Verknüpfung**. Quellbeleg: custom_components/gewitterradar/monitored_areas/api.py:890–910. Standort, Sensorzustand und unveränderliche Blitzhistorie bleiben bestehen; andere Profile werden nicht mitentfernt.

Vorgeschlagener Dialogtext: „Standort aus meinem Profil entfernen? Die Verknüpfung wird archiviert. Standort, Blitzhistorie und andere Profilverknüpfungen bleiben erhalten. Dies ist keine vollständige Datenlöschung.“ Der Wiederherstellungsweg lautet „Filter → Entfernte Standorte → Wiederherstellen“. Keine Behauptung, dass durch Archivieren auch globale Erfassung oder Versand automatisch ausgeschaltet würde. Eine weitergehende Änderung wäre fachlich und technisch außerhalb dieses Auftrags.

## 8. Statuskonzept: Einstellung und Betrieb getrennt

| Zustand | Kompakte Anzeige | Bedingung / Grenze |
|---|---|---|
| Aktiv und nachgewiesen bereit | Grün + „Betriebsbereit“ | Nur bei passenden bestätigten Betriebsfakten; „Ein“ allein reicht nicht |
| Bewusst ausgeschaltet | Grau + „Aus“ | Kein Fehler und keine rote Warnfläche |
| Bewusst pausiert | Kühles Blau/Grau + „Pausiert“ | Eigenständiger Zustand; nicht als kaputte Quelle behandeln |
| Eingeschränkte / nicht belegte Coverage | Amber + „Eingeschränkt“ | Bekannte Teilabdeckung direkt anzeigen; keine Vollabdeckung erfinden |
| Tatsächlicher Quellen-/Speicher-/Betriebsfehler | Rot + konkrete Bezeichnung | Fehlermeldung bleibt sichtbar, auch bei geschlossener Hilfe |
| Unbekannt / Prüfung läuft | Neutrale gestrichelte Kontur + „Ungeprüft“ | Kein Grün und keine fiktive Bestätigung |
| Gewitter aktiv | Separater fachlicher Hinweis | Nicht mit Fehler oder allgemeiner Betriebsbereitschaft verwechseln |

Die Quelle bietet bereits monitoring, coverage, source_state und storm_session_active; Erfassung hat requested/running/blockers/error. Diese Fakten bleiben in Details eigenständig. Ein zusammenfassender Listenstatus ist ein Darstellungsentwurf mit konservativer Priorisierung, kein neues Wahrheitsmodell. Vor Implementierung muss jede Kombination gegen die dann aktuellen Serverantworten spezifiziert werden. Rot ist echten Fehlern vorbehalten; fehlende Erkenntnis ist nicht automatisch ein Fehler.

Farben sind nie der einzige Träger: Kurztext, Form, zugänglicher Name und gegebenenfalls separate Meldung begleiten sie. Wichtige Fehler erscheinen außerhalb von Akkordeons. Ein Filter macht seine aktive Einschränkung sichtbar.

## 9. Erfassung, Versand und Zählwerte

Zwei voneinander abgegrenzte Karten für Admins: „Blitzmeldungen erfassen“ und „Push-Versand erlauben“. Jede enthält Zweck in einem Satz, angeforderten Zustand, echten Betriebsstatus und den zugeordneten Schalter. Binäre Funktionen werden nicht als künstliche Mehrfachauswahl gestaltet. Benachrichtigungsmodus (erste/jede/beide) und Versandbegrenzung bleiben echte Auswahlfelder.

Eine Freigabe startet nicht stillschweigend persönliche Benachrichtigungen. Standortüberwachung und Aufzeichnung bleiben gesondert. Ein Schalter wartet auf die bestätigte Antwort, zeigt einen kurzen Ladezustand, und kehrt bei Fehler nicht zu einem vermeintlichen Erfolg zurück. In der Vorschau ist die Antwort ausschließlich ein klar markierter lokaler Simulationsschritt; „Nächste Änderung scheitert“ macht den Fehlerpfad bedienbar.

Kennzahlen: Qualifiziert, von HA angenommen, zurückgehalten, fehlgeschlagen, wartend. Unklar und andere Gründe sind zusätzlich im aufklappbaren Detail erreichbar. Die Begriffe werden nicht in „zugestellt“ umbenannt. Die Demonstrationswerte addieren sich korrekt: 1.240 + 42 + 3 + 9 + 6 + 8 = 1.308 qualifizierte Meldungen. „Von Home Assistant angenommen ≠ bestätigte Zustellung“ bleibt direkt sichtbar. Die Zählung ist keine Anzeige eines verbleibenden Companion-Kontingents. Keine ausgedachten Smartphone-Zustellquoten.

## 10. Premium-Bildsprache und Assets

Dunkle Petrol-/Nachtblauflächen; Gold/Bronze an Außenrahmen, priorisierten Aktionen und wenigen Details. Platin/Silber für Chevrons und sekundäre Navigation. Flächen erhalten leichte Lichtreflexe statt flächigem Gelbgold. Ruhige Sans-Serif-Typografie orientiert sich an der vorhandenen Ortssuche; keine neue globale Schriftsetzung. Warnungs-/Erfolgsfarben sind semantisch, kein dekoratives Dauerleuchten.

**Unverändert wiederverwendet:** rundes originales Gold-Close-X (1.254 Pixel), Eye (1.254 Pixel), Schriftrolle, Premium-Info-i, Markenicon. Originale linke/rechte Silber-Chevrons wurden verlustfrei aus den bestehenden Data-URI-Modulen entnommen. [Asset-Herkunft mit SHA256](evidence/asset-provenance.json).

Close-X: transparente 44-Pixel-Schaltfläche ohne sichtbaren zusätzlichen rechteckigen Rahmen. Die Kontur stammt aus dem vorhandenen Asset. Hover hellt nur leicht auf; Pressed ist kurz. Tastaturfokus erhält eine kreisförmige Markierung am Bild. Andere Close-X-Varianten und Eye-Slot-Entfernen bleiben außerhalb des Auftrags.

Weitere Linienzeichen der Vorschau (z. B. Stift, Fadenkreuz, Gruppennavigation) sind als **Icon-Kandidaten** gestaltete lokale SVG-Zeichen, keine behaupteten vorhandenen Hi-Res-Assets. Sie ersetzen im Produkt nichts. Vor Umsetzung: vorhandene passende Premium-Assetfamilie prüfen und Kandidaten gezielt freigeben; keine automatische Übernahme einer fremden Iconbibliothek.

## 11. Hilfe und Interaktion

Direkt sichtbar: Status, Aktion, knapp notwendige Wirkung und Fehler. Einklappbar: längere Erläuterungen, technische Details, Statistikdefinitionen und seltene Optionen. Ein gemeinsames Premium-Info-i je logischem Bereich statt vieler identischer Symbole neben jeder Zeile. Aufklappbereiche nutzen die vorhandenen hochwertigen Chevrons.

Touch-/Pressed-Feedback bleibt kurz, Hover ist kein Bedienvoraussetzung. Fokus ist sichtbar; Dialoge liegen im nativen Top-Layer über allen Vorschauansichten. Escape schließt, Tab bleibt im Dialog, Fokus kehrt zurück. Nicht gespeicherte Monitoring-Eingaben führen zur Verwerf-Abfrage; „Weiter bearbeiten“ behält die Eingaben. Unterdialoge ersetzen den Inhalt im gleichen Vorschau-Dialog mit Rückweg, statt modale Ketten aufzubauen.

Reduced Motion schaltet Animationen/Übergänge aus. Haptik ist eine optionale spätere Idee, in dieser Vorschau nicht verwendet. Sie wäre nur für unterstützte Plattformen und konkrete Aktionen sinnvoll; kein Pflichtrecht, keine Dauervibration.

## 12. Responsive Entwürfe

| Format | Entwurfsentscheidung |
|---|---|
| Smartphone Hochformat | Level-0-Tabs „Standorte / Standortdetails“, permanente Kurz-Navigation, Suche oben, Filter im Dialog, A–Z nur bei Bedarf, kompakte Kontextaktionen |
| Smartphone Querformat | Sehr flacher Header, Zugriff über Header-Menü, keine redundante Titelzeile, nebeneinander liegende Liste und scrollbare Details; größere Höhe nicht voraussetzen |
| Tablet Hochformat | B mit schmalerer MA-Navigation und Kontextspalte; A ohne Sidebar. Namen dürfen kürzen, Funktionen im Detail bleiben scrollbar. |
| Tablet Querformat | Liste + Kontextspalte, gruppierte Navigation, klare Mindestbreiten und eigenständige Scrollbereiche |
| Desktop | Ruhiger One-Pager mit begrenzter Gesamtbreite, sofortiger Kontext, Navigation und sekundäre Bereiche ohne modale Fensterketten |

Safe-Area-Abstände, dynamische Viewporthöhe und minimale Scrollbereiche sind als Entwurfsregeln berücksichtigt. Im Produkt muss die bestehende VisualViewport-Anbindung für Tastatur/Systemleisten erhalten bleiben. Das Atelier kann die Android-/iPad-Companion-Insets, Systemzoom oder eine echte Bildschirmtastatur nicht real abnehmen. Das Formatmenü ist kein Ersatz dafür. Große Schrift wird durch flexible Höhe/Umbruch in Details und Reflow statt starren Textboxen vorbereitet; ein physischer Textzoom-/Screenreader-Test bleibt offen.

## 13. Gemessene Platzwirkung der Vorschau

Headless Edge, lokale Datei, CSS-Pixel, DPR 1, gleicher Beispielbestand. Vollständige Zeilen innerhalb des jeweiligen Listenscrollbereichs; Atelier-Steuerung ist in beiden Varianten identisch. Keine Übertragung auf reale Produktgeräte oder Produktionsdatensätze. Nachfolgend Zeilenhöhe / vollständig sichtbare Zeilen:

| Browsergröße | A · Evolution | B · Premium Compact |
|---|---|---|
| phone-portrait · 390 × 844 | 79 px / 3 | 62 px / 4 |
| phone-landscape · 844 × 390 | 66 px / 1 | 58 px / 1 |
| tablet-portrait · 768 × 1024 | 74 px / 5 | 58 px / 7 |
| tablet-landscape · 1180 × 820 | 74 px / 2 | 58 px / 3 |
| desktop · 1440 × 1000 | 74 px / 4 | 58 px / 7 |

B gewinnt auf den größeren Testflächen deutlich. Das sehr niedrige Querformat bleibt ein enger Sonderfall und zeigt im Atelier nur wenige vollständige Zeilen; aus diesem Lauf wird kein pauschaler Verdichtungsgewinn für jedes Format behauptet. Dort sind Headerreduktion und sichere Erreichbarkeit wichtiger als eine künstlich kleine Touchfläche.

## 14. Bewertungsmatrix

| Kriterium | A · Evolution | B · Premium Compact |
|---|---|---|
| Wiedererkennen | Sehr hoch, bestehende Fensterorganisation näher am Ist | Hoch bei Materialien/Assets, neue Gruppierung erfordert Orientierung |
| Platzbedarf | Größere Zeilen und Bedienabstände | Deutlich kompaktere Liste, reduzierte Wiederholungen |
| Alltag / Smartphone | Vertraut, aber mehr Scrollstrecke | Suche/Auswahl schneller; Kontextmenü ersetzt seltene Direkticons |
| Desktop / Tablet | Mehr Platz für Kontextspalte, weniger Navigationsbreite | Aufgaben gut auffindbar, Sidebar kostet horizontale Breite |
| Technischer Aufwand | Niedrig bis mittel: lokale Darstellung und Aktionsbündelung | Mittel bis hoch: MA-Shell, Routen-/Fokus-/Zustandserhalt und Rechteprojektion |
| Risiken | Bestehende Textlast bleibt teilweise | Neue Navigationszustände, Scroll-/Rückfokus- und Rollengates müssen verifiziert werden |
| Wiederverwendung | Sehr hoch für vorhandenen Manager/Dialoge | Hoch für Datenports/Leaf-Dialoge, neue Hülle streng isolieren |
| Barrierefreiheit | Weniger Verdichtung, dafür längere Navigation | Weniger Wege, aber eindeutige Labels und Fokusführung besonders wichtig |
| Bestehende Komponenten | Weniger Berührungspunkte | Größere UI-Aufteilung, jedoch kein Anlass für globale CSS-/Backendänderung |
| Gesamturteil | Gute Alternative bei minimalem Integrationsrisiko | Empfohlen mit A-Kontextprinzip und schrittweiser Umsetzung |

**Zwingend:** kein Funktionsverlust, Status-/Fehlerwahrheit, profilbezogenes Entfernen, klare Statistikbegriffe, 44-Pixel-Aktionen, stabiler Auswahl-/Scrollzustand, erreichbare Hilfe und sämtliche Schutzgrenzen. **Optional:** permanente Desktop-Sidebar, zusätzliche reine Übersichtskennzahlen, Haptik und kosmetische Lichtreflexe. Kein optionaler Effekt rechtfertigt neue Ressourcenzyklen oder eingeschränkte Bedienung.

## 15. Technisch realisierbare spätere Umsetzung

1. Nach Freigabe den dann aktuellen Remote-HEAD erneut prüfen und Claudes MASTER-AUFTRAG VI vollständig abgleichen. Diese Konzeptbaseline nicht als neuen Produktstand zurückmergen.
2. Separaten Implementierungsbranch vom dann aktuellen Stand erstellen. Inventar I01–I30 als Funktions-/Zugriffscheckliste gegen aktuelle Änderungen aktualisieren.
3. MA-spezifische, eindeutig benannte Shell/Stylegrenze verwenden. Keine globalen Selektoren, kein Umschreiben von ui/skeleton oder gemeinsamer Einstellungen-/Close-Komponenten. Falls ein Shared-Change nötig erscheint, isolierte MA-Alternative bevorzugen.
4. Vorhandene Ports, Rechteprüfung, Revisionen, Request-Identitäten und fachlichen Operationen wiederverwenden. Neue Routen teilen Ansichten, ändern aber keine APIs oder Transaktionen. Status aus bestätigten Serverwerten; keine eigene Provider-/Coverageinterpretation.
5. Zuerst kompakte Liste, Statusprojektion und Auswahlfußzeile isoliert prüfen. Dann Betrieb/Statistik und Navigation. Dialoghost, Abbruch/Profilwechsel, Browserzurück-/Rückfokus, Safe Areas, Tastatur und Scrollposition pro Ansicht erhalten.
6. Mobile/Tablet/Desktop-, Rollen-, Profilwechsel-, Fehler-/Timeout-/Teilfehler-, Legacy-/Migration-/db_active- und i18n-Regressionen auf exakter Implementierungs-SHA ausführen. Journal/CSV/PDF, Importfortsetzung, Backup/Restore und Freigaben gesondert erhalten. Unberührtes allgemeines Einstellungsmenü durch vorher/nachher Vergleich absichern.
7. Erst danach ausdrücklich genehmigte DEV-Installation und Geräteabnahme. Dieser Bericht erteilt keine solche Freigabe.

Neue UI-Präferenzen dürfen nicht beiläufig neue Vault-Schlüssel oder Datenmigrationen erzeugen. Innerhalb des geöffneten Managers reicht temporärer Zustand. Gewünschte dauerhafte Layoutpräferenzen benötigen eine eigene Vertragsentscheidung. Keine neue Kartenbibliothek und keine fremden CSS-/UI-Frameworks.

## 16. Browserprüfung, Einschränkungen und behobene Entwurfsfehler

**Tatsächlich ausgeführt:** 45 erfolgreiche Browser-Prüfgruppen, 10 Layoutläufe (5 Größen × 2 Varianten), zusätzliche Ansichten-/Dialogscreenshots, native Tab-/Escape-Führung, emulierte Touchauswahl, Markergruppe, Filter und Mehrfachauswahl, Scrollwiederherstellung, Entfernen/Wiederherstellen im Beispielspeicher, Zustellbegriffe, Rollenansicht, Restore-/Ersetzen-Bestätigung, DPR 2, Reduced Motion und Reflow bei 720 Pixeln. Direkter file:-Start lädt Bilder und Script; keine externen HTTP-/WebSocket-Anfragen, keine ungefangenen Browserfehler. [Messprotokoll](evidence/browser-results.json).

Bei der Prüfung korrigiert: zu wenig Listenfläche im Querformat, um drei Pixel springende Auswahlfußzeile, verlorene Scrollposition beim Rückwechsel aus einem versteckten Panel sowie nicht erhaltene Formwerte beim Abbrechen der Verwerf-Abfrage. Das waren ausschließlich Fehler der neuen Vorschau, keine Produktreparaturen.

**Nicht durchgeführt:** Live-HA/VM109/PROD, echte Android-/iPad-Geräte, echte Tastatur-/Companion-Safe-Area-Abnahme, vollständiger Screenreader-/Kontrast-Audit, Last-/Langzeit-/Backend-/SQLite-/Produktregression. Die sachgerechte Anwendung aller bestehenden Rollenverträge wird in der Demo nur ausschnittsweise visualisiert und bleibt Implementierungsgate. Die Miniaturkarte ist ein erfundenes Schaubild, nicht Premium Map Engine oder ein Ersatzatlas. Produkt-PDF/ZIP/Formate und alle erweiterten Unterformulare sind bewusst nicht nachimplementiert.

## 17. Geschützter Bestand und Abschlussnachweis

| Bereich | Schutz / Nachweis |
|---|---|
| Allgemeines GR-Einstellungsmenü vollständig | Keine Struktur-, Farb-, Rahmen-, Abstands-, Icon-, Animations-, Responsive- oder Bedienänderung. Original- und Snapshot-Produktbaum diff-frei. |
| Globale Styles / gemeinsam verwendete Komponenten | Keine Datei verändert/importiert; Vorschau lädt ausschließlich atelier.css und atelier.js im eigenen Dokument. |
| Kartenengine, Premium Map Engine, Atlas und Wetterebenen | Keine Produktmodule geladen oder verändert; schematische lokale SVG-Grafik in der Vorschau |
| Blitze, Wettereffekte, Wind, Temperatur, Niederschlag, Synoptik, Eye, Legend Hub | Keine fachliche oder optische Produktänderung; Assets nur unverändert kopiert |
| Backend, SQLite, Profile, Berechtigungen, API-Verträge, Vault | Keine Änderung und kein Aufruf. Darstellungs-/Interaktionsentwurf ist keine Vertragsfreigabe. |
| WeatherRouter, WSP, DRA | Nicht geändert, nicht installiert, nicht angesprochen |
| HA DEV / VM109 / PROD | Keine Verbindung, keine Installation, keine Abnahme behauptet |
| Claudes Arbeitsraum / Entwicklungsbranch | Nicht ausgecheckt, committed, gepusht oder gemergt; nur ursprünglicher Fetch aktualisierte lokale Remote-Tracking-Refs |
| Versions-/Releaseidentität | Keine Produktversionsnummer vergeben, kein Build/Release/Tag erzeugt; Konzept I ist ausschließlich Artefaktbezeichnung |

Ausgeführt wurden git diff/status im ursprünglichen Checkout und im getrennten Baseline-Clone: keine getrackten oder vorgemerkten Änderungen. Neue Dateien liegen ausschließlich im isolierten .design-ma-20270102-Arbeitsbereich. Historische lokale Arbeitsordner und die vorhandenen Worktrees wurden nicht entfernt.

## 18. Vor Implementierung gemeinsam zu entscheiden

1. B mit A-One-Pager-Kontext übernehmen, A vollständig bevorzugen oder einzelne Elemente kombinieren?
2. Soll die Desktop-Sidebar dauerhaft stehen oder nur als Verwaltungsübersicht geöffnet werden? Muss Tablet Hochformat eher A entsprechen?
3. Welche priorisierte Kurzbezeichnung ist für jede Kombination aus angefordert/läuft/pausiert/Quelle/Coverage korrekt? „Betriebsbereit“ nur bei nachweislich vollständigen erforderlichen Fakten.
4. „Aus meinem Profil entfernen“ als Button und „Entfernte Standorte“ als Filter freigeben? Die technische Archivwirkung bleibt unverändert.
5. Welche zusätzlichen Icon-Kandidaten passen zur freigegebenen Premiumfamilie? Original-Hi-Res-Assets werden bevorzugt; Fadenkreuz/Stift nicht ungeprüft finalisieren.
6. Statistik und Diagnose als eigene MA-Ansichten bei bisherigen Rollenrechten freigeben? Keine zusätzlichen personenbezogenen Auswertungen.
7. Soll die Darstellung dauerhaft profilbezogen gespeichert werden? Falls ja, eigener Persistenzvertrag statt stiller Vault-Erweiterung.
8. Welche aktuellen Änderungen aus MASTER-AUFTRAG VI müssen ins Inventar aufgenommen werden, und welche Geräte-/Sprachabnahme bildet das Implementierungsgate?

**Endzustand:** Konzept, interaktive Vorschau und Entscheidungsvorlage vorhanden. Produktimplementierung erst nach ausdrücklicher gemeinsamer Freigabe.
