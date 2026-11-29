# GewitterRadar V4.14.21 DEV – MA-022 Profil- und Freigabeoberfläche

Stand: 27. November 2026  
Branch: `feature/v4.14-monitored-areas`
Status: **MA-022 Quellimplementierung abgeschlossen; DEV-Workflow und Tests verankert. Build-Readback und HA-DEV-T2-Abnahme separat nachweisen.**

## Verbindlicher Auftrag

Nach `docs/MONITORED_AREAS_V412_IMPLEMENTIERUNGSPLAN.md` umfasst **MA-022**: *Mehrfachauswahl, Verknüpfen/Freigeben/Übertragen, direkte Speicherung und Fehlerfeedback*. MA-021 bezeichnet das Havanna-Detailfenster. MA-020 (Local-To-do/SQLite-Finalisierung) ist weiterhin nicht durch Betreiber freigegeben.

## Implementiert

### 1. Neue eigenständige Premium-UI

`frontend/modules/monitored-areas/profile-sharing.js`: Goldmetall-Rahmen und originales Settings-Close-WebP, fester Titel/Footer mit unabhängig scrollbarerer Inhaltsebene, zweispaltiges Desktop-/iPad-Layout und einspaltige Mobile-Darstellung.

Der neue Eintrag **„Profile & Freigaben“** befindet sich in der Toolbar von **„Standorte verwalten“** (`location-manager.js`) und ist sichtbar, jedoch bis zur serverbestätigten SQLite-Finalisierung **deaktiviert**.

- Aktive und archivierte Profil-Standorte werden angezeigt; Mehrfachauswahl, Teilstringsuche, „Sichtbare auswählen“ und „Auswahl aufheben“ sind möglich.
- Benutzer und Ziel-Vault-Profil werden explizit gewählt. Für das eigene HA-Konto können bestehende eigene Vault-Profile im Dropdown ausgewählt werden. Fremde Profilnamen werden nicht offengelegt; dafür werden die zugehörigen Benutzer-/Profil-IDs benötigt, die serverseitig überprüft werden.
- **Freigeben** erstellt zusätzliche Links zu den ausgewählten Standorten; **Übertragen** entfernt nach bestätigter Übertragung den bisherigen Profil-Link. Beide Aktionen verlangen eine gesonderte zusammenfassende Bestätigung mit Ziel und Standorten. Es gibt **keine** Aktion zum Entfernen der letzten Verknüpfung in dieser Oberfläche.
- Im Dialog können Linkanzahl und eigene Link-ID eingesehen werden, ohne fremde Profil-IDs offenzulegen.
- Persönliche Benachrichtigungsvorgaben pro Profil-Link können gelesen und mit Revision/ACK gespeichert werden. Die DEV-UI erklärt ausdrücklich, dass **der Benachrichtigungsversand noch nicht aktiv** ist.
- Bei Batch-Aktionen wird jeder Datensatz separat mit eigener UUID4 und erwarteter Revision bestätigt; **keine stillen oder automatischen Wiederholungen**. Teilfehler und bereits erfolgreiche Freigaben werden getrennt angezeigt. Keine voreilige Erfolgsmeldung.
- Geprüfter HA-Benutzer und aktive Vault-Profil-ID werden in `frontend/modules/ui/controls.js` **vor und nach** jedem API-Aufruf erneut kontrolliert.

### 2. Bestehende Backend-Rechte wiederverwenden, ergänzen

`custom_components/gewitterradar/monitored_areas/api.py` hatte bereits die atomaren `links_share`, `links_transfer`, `links_list` und `preferences_update`-Operationen mit Zielprofil-/HA-Benutzerprüfung, ACL, Revisionskontrolle und idempotenten Receipts.

Ergänzt:
- `preferences_get`: **ausschließlich** Einstellungen der aktuellen authentifizierten HA-Benutzer- und Vault-Profilverknüpfung; keine Enumeration von anderen Profilen.
- Backend-Sperre: `links_share`, `links_transfer`, `preferences_update` **vor bestätigtem `db_active` gesperrt**, wenn der produktive MA-020-Finalisierer konfiguriert ist. Ein bloßes Frontend-Flag reicht nicht.
- Identisches Quell-/Zielprofil wird mit `target_is_source` verweigert; UI prüft diesen Fall ebenfalls.
- `frontend/modules/monitored-areas/location-port.js` ergänzt `listLinks`, `getPreferences`, `updatePreferences`, `shareLocation` mit strikten UUID-, Revision-, Zielprofil-, DB-Mode- und Antwortverträgen. Direkte SQLite- oder Local-To-do-Aufrufe aus dem Browser existieren nicht.

### 3. Tests

- `tests/test_ma022_profile_sharing.mjs`: Multi-Selection-/Filtermodell, Zielvalidierung, Zustimmungs-/Fehler-/Datenschutzverträge, keine To-do-/Löschpfade. Aus aktuell gelesenen Repositorydateien nach Abschluss isoliert ausgeführt: **34/34 PASS**.
- `tests/test_ma022_port.mjs`: selbstständiger WebSocket-Porttest einschließlich `migration_pending`-Schreibsperre, Auth-Profil, UUID und erwarteter Revision. Aus aktuell gelesener Quelle isoliert ausgeführt: **23/23 PASS**.
- `scripts/test-ma-022-profiles.py`: SQLite-Integrationstests mit echten Versionstabellen und drei simulierten HA-Benutzern: Share/Transfer, Cross-Profil-Vertraulichkeit, persönliche Preferences, Revisionsfehler, Zielprofilvalidierung, Request-Receipt-Idempotenz.
- `scripts/test-ma-020-finalization.py`: Regression: bei noch nicht finalisierter SQLite-Datenmigration sind sämtliche MA-022-Mutationen serverseitig gesperrt; alte To-do-Liste bleibt unangetastet.
- CI: `.github/workflows/ma-v41421-dev-build-sync.yml`, danach Quell-/Installationsspiegel-/SHA-Vergleich. Bisherige V4.14.20-Pipeline historisch auf `workflow_dispatch` gestellt.

## Abschließende CI- und Distributionsprüfung

- **Strict Regression PASS:** GitHub-Actions-Lauf **46048762763**, Commit `b4ffa2b0fc8d9655ec27d1af905c01681d92e334`. Der Workflow führt alle MA-020-, MA-021- und MA-022-JavaScript- und Python-Testbefehle mit `set -e -o pipefail` aus, sodass ein einzelner fehlgeschlagener Test den Lauf verhindert. Verifizierbarer automatisch erstellter Nachweis: [MA_V41421_CI_PASS.md](MA_V41421_CI_PASS.md). Kein Fehlerprotokoll erzeugt.
- Der zunächst fehlende `profile-sharing.js`-Eintrag im kanonischen Source-Inventar von `scripts/build-frontend.mjs` wurde ergänzt. Danach hat der vollständige Frontend-Build beide HA-Installations-/Dashboard-Spiegel regeneriert.
- **12 von 12** geprüfte repräsentative Frontend-Dateien haben identische Git-Blob-SHAs in `frontend/`, `custom_components/gewitterradar/frontend/` und `dashboard/dist/`. Darunter ist das neue `profile-sharing.js`, das Location-Port-Modul sowie das Location-Management und die MA-020-Oberfläche.
- **10 SHA256SUMS-Einträge** für fünf MA-Module über zwei installierbare Spiegel; Produkt/Runtime/HA/DRA-Metadaten `4.14.21` / `41421r1` / `0.25.207` / `4.14.21` konsistent.
- Nachgelagerte UI-Vertragsprobe **34/34 PASS**, Port-Vertragsprobe **23/23 PASS**. Alle Python-SQLite-Integrations- und Finalisierungsregressionen wurden durch den strikten Actions-Lauf erfolgreich abgeschlossen.
- Korrekturen: Profilwechsel schließt die Freigabeoberfläche und entfernt Listener; Havanna erlaubt eine einmalige, gültige Profil-Orts-Vorauswahl; nach bestätigter Freigabe lädt der Dialog neue autoritative SQLite-Revisionen, entfernt übertragene Orte aus der aktuellen Auswahl und hält den Havanna-Auswahlscope begrenzt.

**Grenze:** Ein erfolgreich synchronisierter DEV-Build bestätigt nicht automatisch, dass DRA das Update auf der Betreiber-VM109 bereits erkannt und installiert hat oder dass echte HA-Mehrbenutzerinteraktionen getestet wurden. Diese Tests stehen als T2 noch aus.

## Release-Identität und Abnahme

`V4.14.21 DEV`, Runtime `41421r1`, ModuleSet `E414-21A1`, HA-Integration `0.25.207`, DRA-`BUILD_VERSION = "4.14.21"`. Ausschließlich isolierter Feature-Branch, kein öffentlicher DEV-Release.

**Abnahmeschritte auf DEV VM109 nach DRA-Update und HA-Neustart (neue WebSocket-Operation):**
1. **MA-020 noch nicht finalisiert:** „Profile & Freigaben“ muss im Fenster „Standorte verwalten“ sichtbar, aber deaktiviert sein. Keine Standort-/Profilfreigabe darf stattfinden.
2. **Nach ausdrücklich autorisiertem MA-020-Cutover**: Aktive und archivierte Standorte prüfen, zwei Teststandorte auswählen, nach Teilstring filtern und Auswahl erhalten.
3. Mit zwei kontrollierten HA-Testbenutzern/Vault-Profilen einen Standort freigeben, Linkzähler nach ACK prüfen. Keine Fremdprofile auflisten.
4. Eine Übertragung bewusst bestätigen und den Zugriffsverlust im Quellprofil sowie den Empfang im Zielprofil prüfen; andere Freigaben bleiben erhalten.
5. Eigene Profilpräferenzen laden/ändern/speichern, Revision/ACK und Fehlerfall kontrollieren. Kein Benachrichtigungsversand wird vorweggenommen.
6. Ungültige Profil-ID, bereits vorhandener Link, Ziel=Quelle und veraltete Revision sollen ohne Änderung scheitern.
7. Mobile, iPad Hoch/Quer, Desktop: Goldrahmen, feststehender Header/Footer, bedienbare Liste und Close. Keine Local-To-do-Leerung.

**T2-Gate P03:** Ohne Live-Test, autorisierte SQLite-Finalisierung und echte HA-Testprofile kann MA-022 **nicht** als vom Betreiber abgenommen bezeichnet werden. MA-020 bleibt separat IN_PROGRESS. Kein PROD/FINAL.

## V4.15

Der vom Betreiber gewünschte spätere **Unified Settings & Profiles (SQLite)**-Umbau ist eigenständig für **V4.15** unter [GR_V415_TODO_UNIFIED_SETTINGS_PROFILES.md](GR_V415_TODO_UNIFIED_SETTINGS_PROFILES.md) vorgemerkt. Der bestehende SettingsVault wird in V4.14 nicht ersetzt.

## Nachbesserung: Admin-Dropdowns und mobile Footer (29.11.2026)

Betreiberbefund: Auf Android sind eine `HA-Benutzer-ID` und eine 32-stellige Vault-Profil-ID im Freigabedialog nicht praktikabel; der Footer-Status bricht auf wenige Zeichen pro Zeile um. Der Nutzer erwartet verständliche auswählbare Namen für Benutzer und ihre Vault-Profile.

- Neue ausschließlich **lesende, adminbeschränkte** HA-WebSocket-Operation `gewitterradar/monitored_areas/share_targets`: erst nach geprüftem `db_active` und aktiver/zugeordneter Quell-Vault-Identität. Ohne Ziel-ID liefert sie aktive nicht-systemgenerierte Home-Assistant-Konten als `id/name`, mit Ziel-ID nur dessen aktive Vault-Profil-IDs und Namen. Keine Einstellungen, Geheimnisse oder gespeicherten Orte werden offengelegt. Nicht-Administratoren erhalten `forbidden`.
- Die neue SettingsVault-Methode `async_shareable_profiles` liest fremde Profillisten nur über den vertrauenswürdigen Serverpfad und nicht aus einem Browser. Ein Recovery-Dokument gewährt keine Zielauswahl. Der eigentliche `links_share`-Pfad kontrolliert weiterhin Autorisierung, Zielprofil, Revision und ausdrückliche Bestätigung; die Auswahl selbst erstellt keinen Link.
- MA-022 Oberfläche: zwei asynchron gefüllte Dropdowns für HA-Benutzer und Vault-Profil, intern werden gültige IDs verwendet. Raw-ID-Felder dienen nur als Fallback, wenn das geschützte Verzeichnis nicht zugänglich ist. Bei Benutzerwechsel wird die alte Profilwahl sofort geleert; ausstehende Antworten können keine falsche Auswahl nachträglich setzen.
- Mobile Footer: Status und Aktionsschaltflächen können jeweils in eigenen horizontalen Zeilen umbrechen und bleiben lesbar.
- Keine automatische Standortfreigabe, keine Änderung an SQLite-Daten oder bestehenden Referenztrackern.

**T2 noch offen**: Admin-/Nicht-Admin-Sichtbarkeit, iPad-Fremdprofil, echte 39-Orte-Freigabe, Android/iPad Footer und DRA-Update auf DEV VM109. Der aktuelle Code ist ein Feature-Branch-Stand, kein abgenommener FINAL-Release.

## V4.14.28 DEV – DRA-Abnahmekandidat

Eigenständige DEV-Version zur Betreiberprüfung der HA-Benutzer-/Vault-Profil-Auswahl und des lesbaren Android-Footers: Version `4.14.28`, Runtime `41428r1`, ModuleSet `E414-28A1`, Integration `0.25.214`. Source-Branch `feature/v4.14-monitored-areas`. Keine Promotion nach `deploy/dev`, kein öffentliches Release, keine Anwendung auf PROD. Backend prüft unverändert alle Mutationen; Listenabfrage erfordert admin + aktives Quellprofil + SQLite `db_active`. Der SHA des DRA-Kandidaten ist erst nach abgeschlossenem Build und Paritätsprüfung gültig.
