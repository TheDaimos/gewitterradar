# ChatGPT-Übergabe – Monitored Areas Premium-Design I

**Christian Köhler – Projektverantwortlicher und ursprünglicher Schöpfer. Codex – Designausarbeitung und technische Übergabe.**

**Status: Designreview. Keine Implementierungs-, Merge-, Installations- oder Veröffentlichungsfreigabe für GewitterRadar.**

## 1. Identitäten und Reihenfolge

- Repository: TheDaimos/gewitterradar.
- Tatsächlicher Designbranch: `design/monitored-areas-premium-concept`.
- Unveränderte Konzeptbaseline: `4d80ec5643f905aa4c0036cb24cbe573bb78551c` (V4.14.80 DEV / HA 0.25.266).
- Vollständiger Artefakt-Ergebniscommit: `b528b7795cf980d3d8c08d117bf227118366889a`.
- Neu geprüfter Entwicklungs-HEAD bei Übergabe: `4f6eb83117ed85f675bc4551baf2f5aff67bdad1` (V4.14.83 DEV / HA 0.25.269).
- Der Artefaktcommit enthält Vorschau und Unterlagen. Ein anschließender reiner Dokument-/Paketcommit verankert seine SHA in diesem Bericht. Die tatsächliche endgültige Branch-SHA wird separat in der Abschlussmeldung genannt; so entsteht keine unmögliche Selbstreferenz auf den eigenen Git-Commit.

Der Designbranch zweigt vom festen Konzept-Snapshot ab. Produktdateien sind gegenüber dieser Baseline unverändert. Er ist **nicht** auf den neueren Feature-HEAD aktualisiert und darf nicht als Produktupdate oder zukünftige Mergebasis verwendet werden. Keine Übernahme oder Rücksetzung von Claudes Änderungen. Beim späteren Implementierungsauftrag ist eine neue aktuelle Basis erforderlich.

## 2. Direkter Einstieg und alle Unterlagen

| Unterlage | Link |
|---|---|
| Übersicht / Startanleitung | [README.md](README.md) |
| Zentrale interaktive Vorschau | [index.html](index.html) |
| Lesbarer lokaler Gesamtbericht | [bericht.html](bericht.html) |
| Konzeptdokument | [CONCEPT.md](CONCEPT.md) |
| Fertig / simuliert / offen | [COMPLETENESS.md](COMPLETENESS.md) |
| Vollständiges Funktionsinventar I01–I30 | [FUNCTION_INVENTORY.md](FUNCTION_INVENTORY.md) |
| Variantenvergleich und Empfehlung | [VARIANTS.md](VARIANTS.md) |
| Menüstruktur / Zugriffswege | [MENU.md](MENU.md) |
| Responsive Spezifikation | [RESPONSIVE.md](RESPONSIVE.md) |
| Späterer Implementierungsplan | [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) |
| Schutz- und Abgrenzungsmatrix | [PROTECTION_MATRIX.md](PROTECTION_MATRIX.md) |
| Selbständiges Vorschaupaket | [PREVIEW.zip](PREVIEW.zip) |
| Vorschau-Dateihashes | [PREVIEW_SHA256SUMS.txt](PREVIEW_SHA256SUMS.txt) |
| Veröffentlichbare Baselineangaben | [evidence/baseline.json](evidence/baseline.json) |
| Modul-/Quellblob-Inventar | [evidence/source-inventory.json](evidence/source-inventory.json) |
| Originalasset-Herkunft | [evidence/asset-provenance.json](evidence/asset-provenance.json) |
| Neu ausgeführter Vorschaucheck | [evidence/handoff-browser-results.json](evidence/handoff-browser-results.json) |
| Lokaler Paket-/Link-/Schutzcheck | [evidence/handoff-integrity.json](evidence/handoff-integrity.json) |
| Workflow-Prüfung | [evidence/workflow-review.json](evidence/workflow-review.json) |

**GitHub rendert die HTML-Vorschau als Quelltext, nicht als gehostete Anwendung.** PREVIEW.zip über „Download raw file“ herunterladen, entpacken und index.html im Browser öffnen; kein Server und keine Installation erforderlich. Alternativ nur das abgegrenzte Designverzeichnis auschecken/herunterladen. Es wurde kein GitHub-Pages-Dienst, Drittanbieter-Renderer oder öffentliches Release eingerichtet.

## 3. Visuelle Nachweise

### Desktop A / B

![Desktop A Evolution](evidence/desktop-a.png)
![Desktop B Premium Compact](evidence/desktop-b.png)

### Smartphone A / B

![Smartphone A Evolution](evidence/phone-portrait-a.png)
![Smartphone B Premium Compact](evidence/phone-portrait-b.png)

Weitere Ansichten: [Betrieb](evidence/desktop-operation-b.png), [Statistik](evidence/desktop-statistics-b.png), [Diagnose](evidence/desktop-diagnostics-b.png), [Backup](evidence/desktop-backup-b.png), [Menü](evidence/desktop-menu-b.png), [Restore-Bestätigung mobil](evidence/phone-restore-dialog-b.png), [Tablet A](evidence/tablet-landscape-a.png), [Tablet B](evidence/tablet-landscape-b.png). Alle Aufnahmen zeigen die lokale Vorschau mit erfundenen Daten, keine echten HA-Ansichten.

## 4. Varianten und Empfehlung

**A – Evolution:** größere Zeilen, vertraute Topnavigation und breitere Kontextspalte. Weniger Umgewöhnung, geringerer Integrationsaufwand, mehr Scrollstrecke.

**B – Premium Compact:** dichteres Listenbild, MA-Aufgabengruppen, ruhige Statuszeile, Listen-/Detailwechsel innerhalb Level 0 auf Smartphones. B verbessert die gemessene Listendichte auf größeren Testflächen; im engen Querformat besteht kein allgemeiner Verdichtungsnachweis. Die Aufgaben-Sidebar kostet horizontale Breite.

**Empfehlung:** B mit A-One-Pager-Kontext und schrittweiser Umsetzung. Originale Hi-Res-Assets bleiben erhalten. Die späteren Freigaben müssen die neue Navigation und die semantische Statusprojektion einschließen.

## 5. Tatsächlicher Fertigstellungsgrad

Die gesamte Ergebnisliste steht in COMPLETENESS.md. Fertig sind Quellinventar, Menü-/Status-/Hilfekonzepte, beide Designvarianten, fünf Formatvorgaben, interaktive Kernabläufe, Vorschauprüfung, Variantenbewertung und technische Empfehlung. Interaktive Kernabläufe: Suche/Filter/Auswahl, Pane-Wechsel, Scrollerhalt, Aus-/Ein- und Fehlerpfad, Hilfe, Kontextdialoge, profilspezifisches Entfernen/Wiederherstellen, Bestätigungen, Clusterwahl und Rückfokus.

**Ausdrücklich nicht fertig:** finale zusätzliche Premium-Hi-Res-Fadenkreuz-/Stiftassets; vollständige formale Statuskombinationstabelle für .83+; echte Geräte-/Screenreader-/vollständige Kontrastprüfung; i18n-Übertragung; vollständige Umsetzung aller Unterformulare, Export-/Import-/PDF-/Restore- und Profilfunktionen. Diese sind inventarisiert und mit Zugriffswegen versehen, aber nur soweit in der Vorschau vorhanden simuliert. Haptik ist eine Option, keine vorhandene Funktion.

## 6. Umsetzbarkeit und aktueller Claude-Abgleich

Der spätere Ansatz kann die bestehenden Datenports, Leaf-Dialoge, Request-/Revisionsschutz und den MA-Layerhost nutzen. Layout und Menü erhalten eine eigene MA-Stylegrenze. Keine neue Kartenbibliothek, kein zweiter Geocoder, keine eigenen Providerentscheidungen und kein beiläufiger Vault-Schlüssel.

Zwischen Baseline und neuem Remote-HEAD wurden insbesondere folgende Punkte lesend festgestellt:

- MASTER VI erweitert den Consumerstatus um session_state, capture_state, state_since und last_gap. Vor einer Umsetzung müssen diese Werte in die fachliche Statusdarstellung aufgenommen werden; die Baselinevorschau enthält keine vollständige Abbildung der neueren Zustände.
- Diagnose erweitert findings und status_latency. Keine pauschale Zusage, dass der Status immer unter 250 ms verfügbar wäre; der aktuelle Vertrag benennt eine verbleibende Messgrenze. Polling, Lade- und Stale-Verhalten müssen vor Integration abgestimmt werden.
- Import/Export verändert Paging und paketgrößenabhängige Aufteilung, inklusive import_too_large. Vorschau-/Teilfehler-/Fortsetzungstexte dürfen diese aktuellen Schutzpfade nicht verlieren.
- .83 aktualisiert viele Frontenddateien durch Runtime-/i18n-Verweise. Die UI-Blobs sind vor Implementierung erneut zu vergleichen; keine alten Module aus dem Designbranch zurückkopieren.
- Das allgemeine Einstellungsmenü ist laut MASTER-VI-Bericht ebenfalls nicht Gegenstand der Änderungen. Beide Aufträge bleiben getrennt.

Quellbelege des aktuellen Abgleichs: [MASTER VI](https://github.com/TheDaimos/gewitterradar/blob/4f6eb83117ed85f675bc4551baf2f5aff67bdad1/docs/GR_V414_MASTER_VI_ABSCHLUSSBERICHT_2027-01-02.md), [Consumervertrag](https://github.com/TheDaimos/gewitterradar/blob/4f6eb83117ed85f675bc4551baf2f5aff67bdad1/docs/MA_CONSUMER_SCHNITTSTELLE_V1.md), [Transfer](https://github.com/TheDaimos/gewitterradar/blob/4f6eb83117ed85f675bc4551baf2f5aff67bdad1/frontend/modules/monitored-areas/transfer.js). Diese Angaben sind Quell-/Dokumentbelege, keine selbst ausgeführten .83-Produkttests.

## 7. Offene Entscheidungen für Christian und ChatGPT

1. A, B oder empfohlene Kombination? Permanente Desktop-Sidebar oder aufrufbare Übersicht?
2. „Aus meinem Profil entfernen“ und „Entfernte Standorte“ als Nutzerbegriffe bestätigen?
3. Fachlich vollständige Statuspriorität unter Einbezug der .83+-Felder und Unsicherheit festlegen; „Ein“ bleibt ungleich „betriebsbereit“.
4. Zusätzliche Icon-Kandidaten gegen vorhandene Premiumfamilien prüfen und freigeben?
5. Getrennte Statistik-/Diagnoseansicht bei unveränderten Rollenrechten freigeben?
6. Temporärer Layoutzustand ausreichend oder später eigener Persistenzvertrag?
7. Aktuelle Claude-Änderungen und Geräte-/Sprachabnahme als Umsetzungsgate abstimmen?

## 8. Schutzbestätigung

**Das allgemeine Einstellungsmenü von GewitterRadar ist vollständig geschützt und nicht Teil des Redesigns.** Navigation, Struktur, Farben, Abstände, Rahmen, Animationen, Icons, Bedienung und Responsive-Verhalten wurden nicht verändert. Auch später dürfen globale Styles oder gemeinsam genutzte Komponenten nicht unkontrolliert verändert werden.

Alle neuen Commitpfade müssen ausschließlich unter `design/monitored-areas-premium/` liegen. Produktcode, Backend, Datenbank, API, Profile/Rechte, Kartenengine/PME, andere Premium-Effekte, WR, WSP, DRA und HA DEV/PROD bleiben unverändert. Der ursprüngliche lokale Feature-Checkout bleibt bei a5721d6978122a9984001937467260bc12e57ee4; Claudes Remotezweig wird nur gelesen. Keine Veröffentlichung eines Produkt-Releases, kein Merge, Rebase oder Force-Push.

## 9. Prüfumfang und Reproduzierbarkeit

Nur gezielte Vorschauprüfungen. Der Prüfer liegt unter checks/preview-browser.cjs (Node 24 und vorhandenes Edge unter Windows für die automatische Prüfung; zum Öffnen der Vorschau nicht benötigt). `node checks/preview-browser.cjs` prüft die Vorschau, `node checks/preview-browser.cjs --report-only` den Bericht. Temporäre Browserprofile landen ausschließlich im ignorierten checks-output-Verzeichnis und werden nicht veröffentlicht. Statischer Link-/Paket-/Hashcheck: `python checks/validate.py`.

Originalnachweis: 45 erfolgreiche Vorschau-Prüfgruppen und 10 Layoutläufe plus 2 Reportchecks. Neu zusammengeführte Übergabe wird separat protokolliert. Keine volle GR-CI. Die vorhandenen unbeschränkten Push-Workflows werden durch [skip ci] im Commit übersprungen; keine Workflow-Datei wird geändert und kein PR/Dispatch ausgelöst. Der tatsächliche Remote- und Actionstatus wird nach Push geprüft und in der Abschlussmeldung getrennt von lokalen Nachweisen genannt.
