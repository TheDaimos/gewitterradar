# V4.14.42 DEV – Premium-Feinschliff Runde 1

Ausgangsstand: getrackter Baum sauber, Feature-Branch `feature/v4.14-monitored-areas`, HEAD `7759a8f8c4512bf3ea17eb016ee7cfff3c6f0529`. Tatsächlicher V4.14.41-Produktcommit `dff6ac8b358f534fbbd81cff63f56788726225d2`, GR 4.14.41 / HA 0.25.227. Vorhandene unversionierte Arbeitsverzeichnisse bleiben erhalten. Der 4.14.40-Backup-Tag bleibt unverändert.

Vor Änderung geprüft: Bootstrap, Projekt-/Partner-Schutzregeln, geschütztes Referenzpaar, GR deploy/dev `5798b534dd35f69fc0ba2bf7d8a0d5f0df6b4897` und WR deploy/dev `850c3542a8b3b181edc5837205bbeb374ed72eab`. Keine Promotion, keine PROD-/FINAL-Änderung.

Betroffene Darstellung: MA-Manager, Profilfenster, gemeinsame MA-Premiumdialoge, Karten-/Geo-Informationsfenster. Unbetroffen: SQLite-Schema und Schreib-/Leseverträge, Kopieautorisierung, Blitzortung, Lightning, WR, Wetterrenderer, Eye-/Aura-Geometrie, originale Ortssuche. Gemeinsame Imports werden ausschließlich wegen tatsächlicher Cache-Abhängigkeiten neu versioniert; historische Isolation bleibt ausführbar.

Referenzprüfung: Die Ortssuche nutzt in `frontend/modules/ui/skeleton.js` den maskierten 1,6px-Materialrahmen mit acht Goldreflexionsstopps und Radius 18px. Genau diese Wirkung wird zentral im bestehenden MA-Premiumhelfer wiederverwendet; Ortssuche selbst bleibt unverändert. Die originalen goldenen Einstellungs-Chevrons sind CSS-Komponenten (`release-history-future-chevron`), keine eigenständigen Bitmap-Assets: 12px, zwei goldene Kanten und dunkler/warmer Reflexionsschatten. Profil-Selects behalten ihre native Semantik und erhalten diese vorhandene Darstellung als dekorativen Aufsatz.

Geplant: kompakte Standortzeile bei ausreichender Breite, Lat/Lon unverändert, vollständiger Name zugänglich; größerer vorhandener OSM-Hero statt zweier redundanter Kästen; echter Archivstatus im Hero; originale Eye-Grafik für den Ansichtsumschalter; Platinbeschriftung der erhaltenen Funktionsfelder; Profil-Zurück und sichtbares „Geo · Information“. Zwei Ebenen bleiben erhalten.


## Umsetzung der 16 Betreiberaspekte

| Punkt | Ergebnis |
|---|---|
| 1. Außenrahmen One-Pager | Maskierter Materialrahmen der echten Ortssuche, zentraler MA-Stil |
| 2. Rahmen Level 1 / Close-X | Gleicher Rahmen für Funktionen, Umbenennen, Profile, Atlas, Geo und bestehende Premiumhelfer; originale X-Dateien unverändert, kein Zusatzring |
| 3. Einzeilige Liste | Ab 380px tatsächlich verfügbarer Listenbreite; Container-Abfrage statt bloßer Bildschirmbreite |
| 4. Enger Platz | Kontrollierter Umbruch: Name/Aktionen und Koordinaten/Schriftrolle bleiben getrennt bedienbar |
| 5. Koordinaten | Weiterhin Breitengrad, Längengrad (Lat/Lon), sechs Dezimalstellen beim Kopieren |
| 6. Schriftrolle / Feedback | Originaldatei, Clipboard mit HTTP-Fallback, bestehende optische Erfolgs-/Fehlerrückmeldung im Footer |
| 7. Auswahl / Eye | Checkbox, blaue Aktivmarkierung, reversible Archivierung und originales Eye mit rotem Archivstreifen erhalten |
| 8. Lange Namen | Vollständiger Name als zugänglicher Buttonname und Tooltip; Zeile bei ausreichender Breite mit Ellipse, Kontext bleibt anwählbar |
| 9. Alphabet | Silber-/Platinreflexe, metallische Fläche, klarer aktiver/fokussierter/deaktivierter Zustand; keine neue Filterlogik |
| 10. Hero | Vorhandene OSM-Vorschau auf Desktop/iPad auf 144–180px vergrößert, Karten-/Attributionslogik erhalten |
| 11. Redundante Kästen | Koordinaten-/Zustandskästen und zweite Kopieraktion aus Level 0 entfernt; die bestehende Kopie im fokussierten Standortfenster bleibt erhalten |
| 12. Standortstatus | „Aktiv“/„Inaktiv“ aus echtem Archivstatus im Hero; auf schmalem Smartphone gleicher Textstatus im kompakten Kontextkopf |
| 13. Profil-Zurück | Vorhandenes Chevron-Muster unter Titel, direkt zu Level 0; Navigation während laufender Übertragung gesperrt wie das Close-X |
| 14. Geo-Bezeichnung | Sichtbar „Geo · Information“; IDs, Backend, Datenquelle unverändert |
| 15. Funktionen | Originales Hi-Res-Eye für den vorhandenen Ansichtsumschalter; drei Felder gleich hoch, Platintext vertikal zentriert, Goldakzente und Aufklappen erhalten |
| 16. Profil-Chevrons | Originale goldene CSS-Komponente für native Selects und Akkordeons, korrekte Richtung, Fokus und native Tastaturbedienung; Observer beim Schließen entfernt |

Keine neue Navigationsebene und keine zweite Standortanlage. Standortsuche und Wetter-/Lightning-Verarbeitung sind unverändert; SQLite-/Berechtigungsquellcode wurde nicht geändert. Angepasste Modelltests importieren wegen des zentralen ES-Modul-Stilhelfers reguläre Moduldateien statt isolierter Data-URLs; Sicherheitsassertionen bleiben erhalten.

## Browser und Regressionen

Lokale JavaScript-Verträge: 41/41 Aufrufe erfolgreich. Python: 31/34 erfolgreich; die drei nativen HA-Testdateien benötigen die lokal fehlende Home-Assistant-Installation und werden im vorhandenen CI-Job ausgeführt. Echte SQLite-Prüfungen für Ergänzen, bestätigtes Ersetzen, veraltete Vorschauen, Autorisierung, Rollback und letzten Profilzugriff bleiben erfolgreich. Vier Registrierungsprüfungen bestätigen GR 4.14.42 / HA 0.25.228, Runtime 41442r1 und E414-42A1.

Vollständiger Frontend-Build inklusive negativer Source-/Asset-/Spiegelproben, Deploy-Relay-Vertrag und exakter Modul-/Spiegelidentität erfolgreich. Browserprüfungen verwenden echten Chromium mit synthetischen HA-/Vault-Antworten; OSM-Tiles sind für reproduzierbare Tests absichtlich blockiert. Die Bilder zeigen deshalb den vorhandenen Karten-Fallback, keinen behaupteten erfolgreichen Live-Tileabruf.

Vorherbilder stammen aus der tatsächlich ausgeführten V4.14.41-Prüfung, Nachherbilder aus der V4.14.42-Prüfung mit gleichen Viewports und Testorten. [One-Pager vorher](evidence/gr-ma042/before/1024x768-clean.png) · [One-Pager nachher](evidence/gr-ma042/after/1024x768-clean.png) · [Profile vorher](evidence/gr-ma042/before/1024x768-profile-workspace.png) · [Profile nachher](evidence/gr-ma042/after/1024x768-profile-workspace.png) · [Smartphone nachher](evidence/gr-ma042/after/390x844-clean.png).

Physische iPad-/Android-Prüfung, Installation auf VM109 und Live-Blitzortung bleiben Betreiberabnahme. Keine neue Freigabe des geschützten Referenzpaares. Commit-/CI-/Paket-/Downloadnachweise werden nach tatsächlichem Abschluss ergänzt.


Abschließender lokaler Chromium-Lauf: 1440×1000, 1280×800, 1024×768, 390×844 und 740×360 bestanden, keine PageErrors. Zusätzlich geprüft: einzeilige Geometrie bei breiter Liste, erreichbare Kopierschaltfläche bei schmaler Liste, Clipboard-Fallback/Feedback, Modellstatus nach Archivierung, sichtbarer mobiler Status, Hero-Mindesthöhe, Materialrahmen ohne blockierende Klickfläche, Profil-Zurück und Pending-Write-Sperre. Die bestehende Filter-/Mehrfachauswahl-, Kopie-/Ersetzen-, Tastatur-/Touch-Simulations-, Karten-/Datumsgrenzen- und Zwei-Ebenen-Navigation bleibt Bestandteil desselben Laufs. [Ergebnisse](evidence/gr-ma042/results.json), [Level-1-Überwachung](evidence/gr-ma042/after/1024x768-monitoring.png).

Kompatibilität: Die progressive `select:open`-Darstellung besitzt eine separate CSS-Regel. Browser ohne diese Select-Pseudoklasse behalten dadurch weiterhin die funktionierende `[open]`-Drehung der Akkordeon-Chevrons. Keine zusätzliche Dropdown-Implementierung.
