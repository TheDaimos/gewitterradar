# GewitterRadar V4.14 – Sammelliste: Standortdetails & Unterfenster (UI/UX)

Datum: 29.11.2026  
Branch: `feature/v4.14-monitored-areas`  
Status: **Betreiberfeedback gesammelt und technische Ausgangslage verifiziert; keine Freigabe zur Implementierung, kein neuer DEV-Build.**  
Referenz: sechs Betreiber-Screenshots vom 29.11.2026 (Standortdetails, Überwachung, Weitere Angaben, Standort, natives Umbenennen-Popup und „Über GewitterRadar“ mit markiertem Schriftrollen-Icon).

## Betreiberbefund

Die bisherige Standortdetail-Ansicht enthält Funktionskacheln **Standort**, **Überwachung**, **Blitzjournal** und **Weitere Angaben**, die optisch wie Datenfelder statt eindeutig aktivierbarer Schaltflächen wirken. Themen-Unterfenster sind auf Desktop/iPad im Verhältnis zum Inhalt teilweise zu breit und zu hoch (bei wenig Inhalt großflächiger Leerraum). „Zurück“ ist teilweise als normaler nativer Button sichtbar und nicht als vereinbarter unsichtbarer Klickbereich mit goldenem Chevron. „Standort“ bietet **Koordinaten kopieren** noch einmal, obwohl die Koordinaten in der übergeordneten Standortübersicht/den Standortdetails bereits erscheinen. Die Aktion **Umbenennen** führt in den nativen Browser-`prompt` (Screenshot mit IP/Port), nicht in das hochwertige GR-Design. Buttons zeigen nicht zuverlässig ein erkennbares gedrücktes Feedback.

## Anforderungen / verbindliche Zielgestaltung

1. **Funktionalität als Button sofort erkennbar.** Vier Funktionskacheln „Standort“, „Überwachung“, „Blitzjournal“ und „Weitere Angaben“ gestalterisch von den rein informativen Statusplatten (Koordinaten, Zustand) trennen. Tieferes Premium-Gold-/Metallrelief, deutliches Licht-/Glanzband, konturierte Kante, sanfter Schatten, geeignete kleine Chevron-Rechts-/Öffnen-Glyphe und nachvollziehbare Interaktionszustände. Beim ersten Blick muss „Hier konfigurieren / öffnen“ verständlich sein. Alle vorhandenen Texte/Funktionen behalten, keine neue Bildschirmtapete erzeugen. Das Oberflächenprofil **Clean/Detailliert** respektieren.
2. **Größen harmonisieren.** Standort-Unterfenster für „Standort“, „Weitere Angaben“, „Überwachung“, „Blitzjournal“ nicht auf volle Parent-/Viewport-Breite/-Höhe aufziehen, wenn der Inhalt kurz ist. Inhaltsabhängige Höhe und moderat begrenzte Breite (Desktop/iPad Querformat), Mindestgröße nur für sinnvolle Eingabe- und Touch-Bereiche; bei vielen Feldern innen scrollen. Header mit X immer sichtbar; Scrollinhalt muss an der inneren Rahmenkante sauber geclippt werden. Mobile responsiv, auf Desktop/iPad zuerst verproben. Die **Kartenübersicht** braucht weiterhin genug Breite für die Kartenvorschau; nicht blind alle Dialoge auf dieselbe Größe setzen.
3. **Einheitlicher Chevron-Zurück.** In jedem Unterfenster den bisherigen sichtbaren, browserartig gerahmten „Zurück“-Button durch das bereits in GR-Einstellungen etablierte Back-Pattern ersetzen: goldener, nach links zeigender Chevron + „Zurück“, darunter eine unsichtbare, 44px+-große Klickfläche. Back führt **eine Ebene** zurück in Standortdetails; Close-X schließt das Fenster gemäß bestehender Navigationshierarchie. Der bestehende funktionale `backNavigation()`-Helper aus `location-manager.js` und das Styling `MA_BACK_NAV_STYLES` sollen das Referenzpaar sein; auf CSS-Spezifität prüfen, damit keine native Button-Umrandung sichtbar bleibt.
4. **Koordinaten direkt kopieren.** Im Hauptfenster Standortdetails unmittelbar **rechts neben dem bestehenden Koordinatenwert** ein kompaktes, eindeutig erkennbares Copy-Icon als echter `button` einfügen. Unbedingt das **vorhandene** Asset `frontend/assets/gewitterradar-about-copy-scroll.webp` verwenden – die goldene Schriftrolle aus „Über GewitterRadar → Wichtiger Hinweis zum Home-Assistant-Recorder“ (markiertes Referenzbild), keine neue Ersatzgrafik. Tooltipp/Aria `Koordinaten kopieren`; Klick kopiert `Breitengrad, Längengrad` in der bestehenden sechsstelligen Präzision. Kurze Erfolgsmeldung/Feedback „Kopiert“, bei Fehler ohne falsche Erfolgsaussage. Das Feld „Zustand“ bleibt unverändert.
5. **Doppelten Copy-Button entfernen.** Den breiten Button **Koordinaten kopieren** im Unterfenster „Standort“ entfernen, weil Copy jetzt direkt neben der Koordinate verfügbar ist. Die vorhandene Aktion selbst und Clipboard-Fehlerbehandlung werden **nicht gestrichen**, sondern in den neuen Icon-Button verschoben. Optional keinen zweiten Copy-Einstieg in der technischen Detailansicht anzeigen, sofern er funktional redundant ist. „Auf Karte zeigen“ und „Umbenennen“ bleiben.
6. **Umbenennen im Premium-Fenster.** Den derzeitigen `window.prompt(t.renamePrompt, ...)` durch eine schlanke, GR-eigene Eingabemaske ersetzen. Vertrautes Metall-/Gold-Design, kontrollierte Breite, initialer Name vorausgefüllt/markiert, `Speichern` und `Abbrechen`, Enter/Escape, Fokussteuerung. Vorhandene 120-Zeichen-Grenze, No-op bei unverändertem Namen, Berechtigungsprüfung, HA-/SQLite-Fehlerbehandlung und Refresh müssen erhalten bleiben. Kein Browser-Dialog mit IP-Adresse.
7. **Gedrückt-Feedback für alle GR-Schaltflächen.** UI-weit ein gemeinsames, hochwertiges Zustandskonzept für die betroffenen Buttons: `:hover` (wo Pointer vorhanden), `:active` / Pointer-Down / Touch-Down mit erkennbarer **minimaler Einprägung** (z. B. geringere Höhe/Schatten, etwas dunkler/verkürzter Glanz, leicht eingezogen), sichtbarer `:focus-visible`, disabled/busy klar. Nach Aktionen mit Ergebnis kurzes bestätigendes Feedback am Button oder kleine Statusmeldung (z. B. Copy „Kopiert“, Speichern „Gespeichert“); Fehler optisch getrennt. Bei Toggles `aria-pressed`/Zustand, nicht jeden Klick als Erfolg behandeln. Schon laufende Schutz- und Premium-Stile nicht global überschreiben: additive, getestete Basisklassen/Selektoren und CSS-Scope. Touch/iPad darf nicht auf Hover angewiesen sein. `prefers-reduced-motion` beachten.
8. **Qualität und Regression.** Größen/Scroll/Back/Copy/Benennung/Presszustände auf Desktop und iPad quer zuerst, Mobile anschließend. Getrennte Tests für Clean- und Detailmodus, wenig/viel Inhalt, Unterfenster „Überwachung“ bei längerem Inhalt, Rücksprung mit erhaltenem Parent-Zustand, fehlgeschlagene Copy/HA-Speicherung, Tastatur-/Screenreader. Funktionierende GR/WR-Referenzmodule, HA-Backend-Daten, SQLite-Saga und Profile dürfen nicht beeinträchtigt werden.

## Screenshot-Zuordnung (Betreiber)

1. „Überwachung“: breites/hohes Fenster mit wenigen Feldern, sichtbarer grauer „Zurück“-Button, viel Leerraum.
2. „Standortdetails“: Karte, Koordinaten/Zustand, GeoPoint/Profile und vier Funktionsfelder. Diese vier wirken noch zu sehr wie Informationsfelder.
3. „Weitere Angaben“: sehr hohe/leere Ansicht mit vier Datenzeilen; gleicher Zurück-Fehler.
4. „Standort“: Koordinaten und Zustand sowie drei breite Aktionsschaltflächen, davon „Koordinaten kopieren“ künftig entbehrlich.
5. Browser-Prompt „Neuen Namen eingeben“ mit `192.168.10.195:8123`: kein GR-Premium-Dialog.
6. „Über GewitterRadar“: gelb markierte goldene Schriftrolle zum Kopieren der Recorder-Exclusions – verbindliches Copy-Asset.

## Technische IST-Stellen im Repository

- `frontend/modules/monitored-areas/location-manager.js`: `showDetails()` baut `gr-ma-detail-intro` und die Funktionskacheln `gr-ma-detail-theme`; `openTheme()` setzt `gr-ma-topic-overlay` über `position:absolute;inset:0`; das erklärt die ausgedehnte Unterfensterfläche. `backNavigation()` erzeugt bereits das gewünschte Chevron-Bedienelement, sein Aussehen ist offenbar nicht konsistent mit den Einstellungen. `mutate('rename')` nutzt `window.prompt`. Kopieren ist sowohl im technischen Bereich als auch im „Standort“-Themenfenster vorhanden.
- `frontend/assets/gewitterradar-about-copy-scroll.webp`: tatsächlich im Repository vorhandenes, zu verwendendes Schriftrollen-Asset.
- `frontend/modules/monitored-areas/location-overview.js` und `frontend/modules/monitored-areas/geopoint-window.js`: zur Regression von Navigation und Fenstergrößen mitprüfen.
- Verwandte Sammelliste: `docs/GR_V414_BLITZORTUNG_POPUPS_MULTI_LOCATION_SAMMELLISTE_2026-11-29.md`, dort entsprechende Premium-Rahmen-/Chevron- und Statusfarben-Anforderungen.

## Abnahme

**Optische Abnahme:** ein erkennbarer Unterschied zwischen statischem Datenfeld und anklickbarer Konfigurationskachel; kompakte Unterfenster ohne riesige Leerräume; Chevron-Back statt Rahmen-Button; Schriftrollen-Icon kopiert mit Ergebnisfeedback; native Browser-`prompt` verschwunden; alle Buttons vermitteln ein tatsächliches Drücken.

**Technische Abnahme:** sämtliche bestehenden Aktionen unverändert funktionsfähig, keine doppelten Copy-Einstiege, keine durch ein Fenster verdeckten Buttons, HA-/SQLite-Verträge intakt; geschützte GR-/WR-Referenzpaare unverändert.

**Arbeitsmodus:** Dokumentation und Sammlung, **kein Commit an Programmcode und kein DRA-Build**, bis der Betreiber die Umsetzung beauftragt.
