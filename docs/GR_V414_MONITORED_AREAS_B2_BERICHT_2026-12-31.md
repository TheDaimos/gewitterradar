# GewitterRadar V4.14.57 DEV · Monitored Areas B2: Benachrichtigungsziele und Profileinstellungen

Stand 31.12.2026. Vom Betreiber zum Commit und Push freigegeben (31.12.2026, mit Korrektur „atomar speichern“). **Nicht installiert.** Basis: `8bc6fbcc` (V4.14.56). HA-Integration 0.25.243.

## Implementiert

- Je Benutzerprofil und Standort: eigene Zielgeräte (höchstens 10) und eigene Einstellungen. Bestehende Tabellen `profile_preferences` und `notification_targets`, **keine Schemaänderung**.
- Angeboten werden nur Geräte der Home-Assistant-App, die dem angemeldeten Benutzer gehören, aktiv und geladen sind, Push unterstützen und einen registrierten Dienst haben. Keine Vorauswahl, keine festen Gerätenamen. Gespeichert wird nur `mobile_app:<Config-Entry-ID>`, keine Webhook-ID und kein Dienstname.
- Serverseitige Rechteprüfung über Profil-Link und Vault. Adminrechte geben hier keine zusätzlichen Rechte.
- Nicht mehr verfügbare Geräte bleiben zugeordnet und sind markiert; nach Abwahl können sie nicht erneut gewählt werden.
- Zuordnung der Optionen: Push aus = nur protokollieren; `storm` mit/ohne Abschluss; `strikes` = jede Blitzmeldung; `both`; kritisch; Ruhezeit 15–60 min; Statusmeldung bei Unterbrechung.
- Geräte und Einstellungen werden mit **einer** Anfrage (`notification_settings_set`) in **einer** SQLite-Transaktion gespeichert. Rechte, Geräte und alle Werte werden vorher geprüft; „Push an“ ohne nutzbares eigenes Gerät wird abgelehnt. Revisionskonflikte zwischen zwei Sitzungen werden abgewiesen.
- Dialog „Benachrichtigungen“ in der Standort-Detailansicht (nur bei aktiver SQLite-Datenbank).
- **Kein Versand.** Die API meldet `sending_enabled: false`.
- Die gemeinsame Standort-Historie bleibt von persönlichen Einstellungen unberührt.

## Quellenzustand

Geprüft an der installierten Blitzortung-Integration (HA DEV, v1.9.0, nur gelesen; v1.9.1 hat dieselbe Schnittstelle).

| Zustand | Grundlage |
|---|---|
| Verbindung besteht / gestört / unbekannt | Broker-Verbindung der Integration (`is_connected`, Verbinden-/Trennen-Signale) |
| Blitzempfang nachgewiesen | seit der letzten Unterbrechung kam mindestens ein Ereignis an |
| Datenabdeckung | nie als sicher nachweisbar gemeldet |

Ein Lebenszeichen des Datenstroms gibt es nicht. Ausbleibende Blitze gelten nicht als Ausfall.

## Getestet (lokal, synthetische Daten)

- 125 pytest-Tests und 21 Teiltests (`tests/test_ma*.py`) bestanden. Neu darunter: abgelehnte oder mitten im Schreiben abgebrochene Speicherung lässt Geräte und Einstellungen unverändert; fehlende Berechtigung; zwei Sitzungen; entferntes Companion-Gerät; Profilwechsel; Neustart; kein Versand.
- `test_ma_notification_dialog_ui.py`: Dialog in Chromium bei 1280×800 und 390×844 mit simulierten Serverantworten: speichern, Fehlerfall, erneut öffnen, Schließen über X, Zurück und Escape, Profilwechsel. Wird ohne Chromium übersprungen.
- Isolationswächter bestanden (130 Dateien), Änderungsnachweis `ma-notify-settings-reviewed-changes.json`.
- 213 in den Workflows referenzierte Node-Skripte: 111 schlagen fehl. Liste und Fehlermeldungen entsprechen dem unveränderten Stand `8bc6fbcc`; Abweichungen nur in der Prüfsumme der Loader-Datei, die die Meldung nennt (Versionsanker). Sie wurden nicht repariert.
- `test_ma037`/`test_ma038`: neues Modul in die Liste der Dialoge aufgenommen, die den Schließen-Knopf an `premiumDialog` delegieren.
- Spiegel identisch mit `frontend/`, `SHA256SUMS_FRONTEND.txt` vollständig OK, Build reproduzierbar.

**Nicht** auf HA DEV geprüft, **nicht** vom Betreiber abgenommen.

## Offene Risiken

1. Die ältere Operation `preferences_update` erlaubt weiterhin „Push an“ ohne Gerät. B3 sendet ohne nutzbares Ziel nicht.
2. Der Dialog ist nicht mit echtem Home Assistant und echtem Companion-Gerät geprüft.
3. Gerätebesitz muss beim Versand erneut geprüft werden.
4. Andere Notify-Dienste als die Home-Assistant-App sind nicht wählbar.
5. Der Nachweis „Blitzempfang“ liegt nur im Arbeitsspeicher und beginnt nach Neustart neu.

## CI-Ergebnis und Reparatur (V4.14.58)

- V4.14.57 (`50072ca1`, Bot-Commit `c3b1604c`): 18 Läufe erfolgreich, 1 fehlgeschlagen („Validate Gewitterradar integration“).
- Ursachen: `hassfest` – `mobile_app` fehlte in `after_dependencies`; `home-assistant-runtime` – dem Testaufbau fehlten die von `mobile_app` importierten Bibliotheken.
- `after_dependencies` statt `dependencies`: GewitterRadar bleibt ohne Companion-App nutzbar; die Geräteliste ist dann leer.
- Reparatur V4.14.58 (`05f2eab6`, Bot-Commit `56bf1387`): Manifest, `test_manifest.py`, Installationsschritt in `validate.yml`, Versionsanker und Spiegel. Lokal 205 Tests bestanden, 1 übersprungen (Browser-Test ohne Playwright).
- Öffentliche CI zu `05f2eab6`: 11 ausgelöste Läufe, alle erfolgreich, darunter der vorher rote. Die übrigen Workflows wurden durch diesen Push nicht ausgelöst.
- Nicht auf HA DEV geprüft, nicht abgenommen.

## Entscheidungen für B3 (Betreiber, 31.12.2026)

- Ein empfangener und zugeordneter Blitz darf auch bei unsicherem Quellenstatus melden; der Status wird nicht beschönigt.
- Abschlussmeldung beschreibt nur registrierte Aktivität, keine Entwarnung; bei Erfassungslücke kein regulärer Abschluss.
- Statusmeldung bei nachgewiesenem Verbindungsverlust nach 5 min (konfigurierbar), nur wenn aktiviert. Fehlende Blitze sind kein Ausfall.
- Nur Companion-App-Geräte, nur eigene; Prüfung erneut vor jedem Versand.

## Commitumfang

| Kategorie | Dateien |
|---|---|
| Quellcode (inkl. Build-Skript und Provenienz) | 11 |
| Tests (inkl. Fixture und Isolationswächter) | 9 |
| Dokumentation | 3 |
| Nur Versionsanker (inkl. zweier Workflow-Dateien) | 59 |
| Generierte Spiegel und Prüfsummen | 115 |
