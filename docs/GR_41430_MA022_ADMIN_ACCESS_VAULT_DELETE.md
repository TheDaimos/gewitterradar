# GewitterRadar V4.14.30 DEV – SQLite-Standortrechte und Profil-Löschung

**Datum:** 29.11.2026 · **Branch:** `feature/v4.14-monitored-areas` · **DEV ausschließlich**, keine Änderung am öffentlichen FINAL oder PROD.

## Betreiberbefund

Der Android-Import der Local-To-do-Orte nach SQLite war bereits erfolgreich. Auf Desktop/iPad erscheint mit anderer Vault-Profil-ID eine leere Standortliste, obwohl der HA-Benutzer Admin ist. Die bisherige Freigabeoberfläche setzt mindestens einen bereits zum Quellprofil verknüpften SQLite-Ort voraus und war bei `migration_pending` gesperrt. Der Finalisierungsstatus war pro Benutzer und Profil definiert, sodass eine ordnungsgemäße Freigabe allein nicht immer `db_active` bewirkte.

Unter „GewitterRadar → Einstellungen → Userprofile & Sicherungen“ gab es bisher kein Löschen eines Profils.

## Umsetzung MA-022: zentrale Administration ohne stille Datenfreigabe

- Der vorhandene Backendstatus `db_active` bleibt pro Profil geschützt. Hat ein anderes Profil die MA-020-Migration **nachweislich verifiziert** und besitzt das aktuelle Profil einen gültigen SQLite-`profile_links`-Eintrag, ist SQLite auch für dieses neue Profil lesbar. Keine zweite To-do-Migration oder stille Änderung der Ursprungsdaten.
- Ein HA-Admin kann **Profile & Freigaben** auch auf einem Desktop-Profil ohne eigene SQLite-Orte öffnen. Eine rein lesende, paginierte SQL-Liste `admin_places_list` zeigt nach bestätigter globaler Migration vorhandene Orte und die Anzahl der Verknüpfungen. Die Administratoridentität stammt ausschließlich aus der authentifizierten HA-WebSocket-Verbindung. Nicht-Admins erhalten `forbidden`.
- Die Benutzer- und Vault-Profilauswahl per **zwei Dropdowns** ist auch beim noch leeren Admin-Profil verfügbar; keine internen UUIDs notwendig. Quellprofil und Zielprofil werden im HA/Vault serverseitig geprüft.
- Ausdrücklich markierte Orte können per **„Markierte Orte dem Zielprofil freigeben“** zugewiesen werden. Eine Zusammenfassung fragt vor jeder Änderung nach Bestätigung. Der Server verlangt `is_admin`, `explicit_final: true`, ein aktives HA-Konto, eine existierende Vault-Profil-ID, eine bereits global `verified` Migration, passende SQLite-Revision und individuelle UUID4-Anforderungskennung. Jede Zuweisung ist eine atomare Transaktion aus zusätzlicher `profile_links`-Zeile, Standard-`profile_preferences` und Revisionserhöhung. Vorhandene Ortsdaten, andere Links, Journal, Tracker und Local-To-do bleiben erhalten.
- Wiederholte Anfragen und parallele Änderungen sind durch Request-Receipt und erwartete Revision geschützt. Eine bereits existierende Zielverknüpfung wird nicht dupliziert. Vor bestätigter Migration findet kein Admin-Import und keine Neuanlage statt.

### Betreiberablauf

1. DEV VM109 aktualisieren; auf dem **Desktop** das eigene SettingsVault-Profil wählen.
2. **Standortverwaltung → Profile & Freigaben** öffnen, auch wenn dort zunächst keine Orte sichtbar sind.
3. Im Bereich **SQLite-Standorte · Admin-Zuweisung** die vorhandenen Orte lesen und markieren (z. B. 39).
4. **HA-Benutzer und Vault-Profil** anhand des sichtbaren Namens in den Dropdowns auswählen.
5. **Markierte Orte dem Zielprofil freigeben**; die Bestätigungsfrage mit Liste/Ziel prüfen und bestätigen.
6. Standortverwaltung schließen und erneut öffnen bzw. Profil neu laden. Erst nach serverseitigem ACK stehen die Orte im Zielprofil zur Verfügung. Beim ursprünglichen Profil bleiben alle Links und Orte erhalten.

## SettingsVault: Profile bewusst entfernen

- **Userprofile & Sicherungen → Profil verwalten → „Ausgewähltes Profil löschen …“**; das aktive Profil kann nicht gelöscht werden. Erst anderes Profil auswählen.
- Der Server liefert zunächst eine **lesende Löschvorschau** mit Profilname, Revision, Sicherungsanzahl und **aktuell verknüpften SQL-Standorten**. Bei verbleibenden SQLite-Verknüpfungen ist Löschen **gesperrt**, ebenso beim letzten Profil oder wenn die SQLite-Prüfung nicht verfügbar ist.
- Das Premium-Sicherheits-Pop-up bietet **Profil vorher exportieren**, nennt Profilname und Folgen, verlangt exakte Namenseingabe plus Checkbox und hat **Abbrechen** sowie eine gesonderte Löschschaltfläche.
- Das Backend prüft vor der transaktionalen Löschung erneut: authentifizierten VAULT-Eigentümer, exakte Profil-ID/Revision, Namensbestätigung, explizite Zustimmung, mindestens ein verbleibendes Profil und null SQLite-Verknüpfungen. Erfolgsanzeige erst nach verifiziertem Disk-Write und anschließendem `get` ohne Profil-ID.
- Beim bestätigten Löschen werden sowohl das Primärdokument als auch dessen prüfbare `.previous`-Kopie so aktualisiert, dass ein späterer Recovery-Fallback das entfernte Profil nicht unbemerkt zurückbringt.
- **Nie** SQL-Daten automatisch löschen oder Standort-Verknüpfungen beim Profil-Löschen automatisch lösen. Bei verknüpften Profilen müssen die Standorte zunächst ausdrücklich einem anderen Profil übertragen bzw. sicher entkoppelt werden.

## Sicherheitsgrenzen

Nur bestehende, global verifiziert migrierte Orte freigeben; keine automatische Admin-Selbstberechtigung. Auf fremde Einstellungen in SettingsVault dürfen Admins weiterhin nicht zugreifen. Ein vom Client übermitteltes Admin-Flag hat keine Bedeutung. SQL- und Vault-Schreibwege bleiben serverseitig, separat revisionsgesichert und eigenständig.

## Regressionen und Abnahme

`scripts/test-ma-022-profiles.py` (Admin-Inventar, Freigabe, SQLite-Inheritance, fremde Berechtigung verweigert, fehlende Migration, veraltete Revision, Idempotenz); `tests/test_ma022_admin_profile_access.mjs`, `tests/test_ma022_profile_sharing.mjs`, `tests/test_ma_vault_delete_contract.mjs` und `tests/test_settings_vault.py` (SQLite-Link-Sperre, Löschvorschau, verifizierter Neustart, keine Wiederbelebung aus der Recovery-Kopie).

**T2 offen:** echter Android-Quellprofil-/Desktop-/iPad-Zielprofil-Test mit deinem vorhandenen Bestand sowie Löschen eines **nicht** verknüpften Testprofils. Kein Löschen produktiv verwendeter Profile und kein SQL-Reset.

**Versionsziel:** GR **V4.14.30 DEV**, Runtime `41430r1`, ModuleSet `E414-30A1`, HA-Integration `0.25.216`. Bereitstellung via DRA nur nach vollständigem CI-/Paketnachweis auf exaktem Git-Commit; kein öffentliches DEV-Release.
