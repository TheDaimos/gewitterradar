# GewitterRadar V4.14.34 DEV – Premium Standortdetails, Navigation und Quell-Popups

**Datum:** 29.11.2026 · **Branch:** `feature/v4.14-monitored-areas`  
**Freigabe:** DEV VM109 über den bestehenden DRA-Feature-Branch. Weder öffentliche DEV-Releases noch PROD/FINAL verändern.

## Beauftragte Umsetzung (MA-034)

### Standortdetails und Unterfenster

1. **Vier hochwertige Funktionskacheln** („Standort“, „Überwachung“, „Blitzjournal“, „Weitere Angaben“) werden mit einem metallischen Relief, höheren Kanten, Lichtband, Schatten, rechtsgerichtetem Chevron und `aria-haspopup="dialog"` dargestellt. Es bleibt bei den vorhandenen Funktionen und zwei Ansichtsprofilen Clean/Detailliert.
2. **Kompakte Themenfenster:** Die ehemals `position:absolute;inset:0` flächig über die ganze Standortkarte gezogenen Unterseiten werden als echte **eigene, zentrierte, maximal 590 px breite und in der Höhe am Inhalt orientierte Dialoge** über der Standortkarte angezeigt. Langer Inhalt scrollt innerhalb des Rahmens; Header und Close-X bleiben sichtbar; schmale Displays bekommen ihre eigene Begrenzung.
3. **Chevron-Zurück:** Der vorhandene `MA_BACK_NAV_STYLES`-Block enthielt **doppelt maskierte Zeilenumbrüche** (`\\n`) in der JavaScript-Quelle. Dadurch entstanden ungültige CSS-Selektoren und sichtbare graue Standard-Buttons. Der Block ist in eine korrekt geparste CSS-Template-String-Definition überführt. Der bestehende GR-Back-Helper wird innerhalb aller Themenfenster mit transparentem Klickbereich und goldenen Chevron verwendet.
4. **Schriftrollen-Copy:** Die zuvor mehrfach vorhandene Aktion „Koordinaten kopieren“ sitzt nun direkt neben dem Koordinatenwert in den Standortdetails als 45×45-px-Button mit exakt dem originalen Asset `frontend/assets/gewitterradar-about-copy-scroll.webp`. Der Standort-Unterdialog enthält keinen zweiten breiten Copy-Button mehr. Es werden Breiten-/Längengrad mit sechs Dezimalstellen kopiert. Neben dem Feld erscheint erst nach erfolgreichem Schreiben die Meldung „Koordinaten kopiert“; bei Fehlern eine echte Fehlermeldung. Für HA-Zugriff über lokales HTTP ist ein sicheres, sofort wieder entferntes `textarea`-`execCommand('copy')`-Fallback vorgesehen, wenn die moderne Clipboard-API nicht verfügbar ist.
5. **Premium-Umbenennen:** `window.prompt` ist **vollständig aus der Standortverwaltung entfernt**. Das neue Fenster ist eine kompakte, metallisch-goldene Maske mit bisherigem Namen, Fokus/Markierung, maximal 120 Zeichen, „Speichern“, „Abbrechen“, Close-X, goldener Chevron-Navigation, Escape/Enter, Tastatur-Fokusgrenze und verifizierbarem Validierungsvertrag. **Persistiert weiterhin ausschließlich** durch die bestehende, profil- und SQLite-geschützte Home-Assistant-`rename(place,name)`-Funktion; keine eigene Datenhaltung, kein auto-save.
6. **Bedienfeedback:** Buttons in Standortverwaltung, Standortdetails, Unterdialogen und Umbenennen erhalten optisch wahrnehmbaren `:active`-Zustand mit eingezogenem Schatten/kurzem Tiefenversatz sowie eine kurze Nachleuchtphase für sehr schnelle Touch-Taps. `:focus-visible`, disabled/busy und `prefers-reduced-motion` sind berücksichtigt. Kontrollwerte wie „Pausiert“/„Aufzeichnung“ behalten ihre vorhandene echte HA-Speicherung und ihren bisherigen Status.

### Blitzortung.org / WeatherRouter (UI-Fix)

7. Beide Source-Popups werden bei geöffneter Konfiguration **in das vorhandene `#settings-backdrop.open` eingehängt**, statt hinter dieser Stacking-Context-Ebene als unmittelbare Kinder des ShadowRoots zu landen. Overlay, Status, Snapshot, Refresh und bestehende Tracker-/Zähler-Reparatur bleiben erhalten.
8. Beide Fenster erhalten einen goldenen, transparenten **Chevron-Zurück** im Header, weiterhin ein rundes Premium-Close-X, eine begrenzte Dialogbreite, echten **metallischen Verlaufsrahmen** und Tab-/Escape-Fokusführung.
9. Ein wirklich vorhandener und mit dem ausgewählten Blitzortung-Eintrag **verknüpfter** Tracker wird grün hervorgehoben. Existiert er, ist aber noch nicht gespeichert, bleibt er gelb; fehlt er, rot. Grün wird nicht allein aus dem Anzeigetext abgeleitet.
10. Die in V4.14.33 eingeführte **admin-bestätigte, dauerhafte Zuordnung** über die echte Blitzortung-ConfigEntry und die GR-Registry-ID wird **nicht verändert**. Die weitere automatisch bestätigte Tracker-Neuanlage pro Location bleibt ein eigener Backend-Entwicklungsauftrag: `GR_V414_BLITZORTUNG_POPUPS_MULTI_LOCATION_SAMMELLISTE_2026-11-29.md`. Sie ist **nicht Gegenstand des neuen UI-Builds** und wird nicht als funktionsfähig ausgegeben.

## Versions- und Liefervertrag

| Feld | Wert |
|---|---|
| Produkt | GewitterRadar **V4.14.34 DEV** |
| HA-Integrationsversion | **0.25.220** |
| Build | `V4.14.34-DEV-2026-11-29` |
| Runtime | `41434r1` |
| ModuleSet | `E414-34A1` |
| Quelle | `feature/v4.14-monitored-areas` |

### Prüfumfang

- `tests/test_ma034_location_premium_ui.mjs`: tatsächliche valide Renamenormalisierung inkl. 120-Zeichen-Grenze, funktionaler Chevron-Stylestring, Dialogportal, Navigation/Fokus, originales Copy-Asset, HTTP-Fallback, keine `window.prompt`, Rechte-/HA- und Kartenregression.
- `tests/test_ma034_source_popup_layer.mjs`: Source-Popup im Settings-Portal, Premium-Rahmen, Chevron, Fokus, grün/gelb/rot nach echter Zuordnung.
- Bestehende `tests/test_ma021_presentation_views.mjs`, `tests/test_ma026_navigation_geopoint.mjs`, `tests/test_ma025_mobile_layout.mjs`, `tests/test_ma031_manager_compact_layout.mjs`, Backend-Migration-/Profil- und Blitzortung-Binding-Regressionen bleiben Teil der CI.
- Die Branch-Buildpipeline muss `frontend`, `custom_components/gewitterradar/frontend`, `dashboard/dist` und SHA256-Kontrollen synchronisieren. **Kein PASS behaupten, bevor die jeweilige Run-ID und der Quell-SHA geprüft sind.**
- Betreiber-T2 auf VM109: Desktop/iPad Querformat; Unterdialoge einzeln, Back/Close, Map unverändert, HTTP Copy mit Schriftrolle, Standardbrowser-Prompt beseitigt, Rename-Speicherung auf einem Teststandort, Monitoring-Save, Scroll/Keyboard/Touch, Source-Popup vor Einstellungen. Reale UI-Abnahme ist separat.

## Schutzumfang und Rollback

Ausschließlich additive Frontend-Darstellung, Navigation und bestehende Schreibformulare. **Keine SQLite-Schemaänderung, automatische Standortmigration, Profile-Änderung, GR/WR-Produktionseingriffe oder automatische Blitzortung-Tracker-Anlage.** Rollback auf vorherigen getesteten DEV-Quell-SHA oder DEV-VM109-Snapshot, ohne PROD VM101 anzutasten.
