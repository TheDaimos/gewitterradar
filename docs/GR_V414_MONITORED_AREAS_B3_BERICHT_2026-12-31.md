# GewitterRadar Monitored Areas B3: Push, Probealarm und Aktivierungsschalter

Stand 31.12.2026, **V4.14.59 DEV** (HA 0.25.245) auf Basis V4.14.58 DEV (`23d115e1`). Commit und Push von Christian am 31.12.2026 freigegeben. **Nicht installiert, nicht auf HA DEV geprüft, nicht abgenommen, kein FINAL.**

## Implementiert

**Schalter** (Standortverwaltung, „Erfassung und Versand“, nur Administratoren)
- Erfassung und Push-Versand getrennt, beide standardmäßig aus; gespeichert in den bestehenden Integrationsoptionen.
- Änderung lädt die Integration neu, kein HA-Neustart. Startet die Funktion nicht, wird der Schalter zurückgesetzt und der Grund genannt.
- Gesperrt mit Meldung: SQLite-Umstellung nicht bestätigt, keine geladene Blitzortung-Quelle, Erfassung aus. Abdeckung wird als „x von y Orten“ angezeigt und sperrt nicht.
- Erfassung aus schaltet auch Push aus; Push muss neu gewählt werden. Profile werden nie verändert.

**Nachrichtenmodi**
- „Erste Meldung“: einmal je Alarmfenster. „Jede Blitzmeldung“: jeder qualifizierte Blitz. Beides: erste Meldung, danach jeder weitere. „Nur protokollieren“: kein Push.
- Derselbe Blitz aus zwei Quellen (gleiche Veröffentlichungszeit und Position) meldet nur einmal. Ohne Veröffentlichungszeit ist das nicht erkennbar.

## Versandbegrenzung (Überlastschutz)

- Standard 30 Blitzmeldungen je Profil, Standort und Minute; Administratoren können 5–60 einstellen. Die Änderung lädt die Integration neu.
- Begrenzt wird nur der Versand. Blitze werden unabhängig davon protokolliert, der Nachrichtenmodus bleibt unverändert.
- Jede zurückgehaltene Meldung steht als `skipped` mit Grund `overload` im Protokoll und wird nie nachgesendet. Eine wartende Folgemeldung verfällt nach 60 s; die Warteschlange ist dadurch begrenzt.
- Sichtbar: im Schalterdialog getrennt qualifiziert, angenommen, zurückgehalten, fehlgeschlagen, unklar, aus anderen Gründen nicht gesendet, wartend (Meldungen je Gerät, 24 h); im Profildialog die Zahl der zurückgehaltenen; einmal je Episode eine Warnung im HA-Protokoll; Hinweis in der nächsten Meldung.
- Der Profildialog weist bei „Jede Blitzmeldung“ auf Begrenzung und Tageslimit hin.

## Tagesbudget der Companion-App

- **Verfügbare Information:** Die unterstützte Schnittstelle (`notify.mobile_app_*`) liefert keinen Verbrauch zurück. Die Komponente `mobile_app` (HA 2026.9.0, im Quelltext geprüft) schreibt die Limitwerte nur ins Debug-Protokoll und fängt Cloud-Fehler samt Limitfehler selbst ab.
- Deshalb zählt GewitterRadar nur **eigene** Versandversuche je Gerät seit 00:00 UTC und sagt dazu, dass das nicht das Restbudget ist. Die Warnung bei Speicherfehlern zählt nicht mit; gelöschte Verknüpfungen nehmen ihre Einträge mit.
- Keine Wiederholungen. Meldet ein Dienst den Limitfehler doch zurück, steht `rate_limit` im Protokoll.
- Kritisch ist nur die erste Meldung eines Alarms und der Probealarm, damit „kritisch“ das normale Limit nicht umgeht.
- Vorauswahl: Die Datenbank hat als Standard „erste und jede Meldung“ ohne Abschluss. Der Dialog schlägt jetzt für noch nicht eingerichtete Profile den Abschluss vor und kennzeichnet „Erste Meldung“ als empfohlen; „Nur protokollieren“ bleibt ausgewählt, bis der Benutzer wählt.

**Versand**
- Vor jedem Versand erneut geprüft: Benutzer, Vault-Profil, Verknüpfung, Standort, Geräteauswahl und -verfügbarkeit, Push-Option, Modus, Alarmradius, Alarmfenster.
- Ein Versuch je Meldung und Gerät, keine Wiederholung. Folgemeldungen verfallen nach 60 s, alle anderen nach 5 Minuten.
- Protokollzustände: vorbereitet (`pending`), in Arbeit (`sending`), angenommen (`accepted`), fehlgeschlagen, unbekannt (Zeitüberschreitung oder Neustart), übersprungen mit Grund.
- Abschluss nur für angekündigte Fenster ohne Datenlücke; Quellenausfall nach 5 Minuten, nur wenn im Profil gewählt. Keine Entwarnung.
- Speicherfehler länger als 5 Minuten: einmalige Warnung an Profile mit Statusmeldung (Empfänger aus dem Arbeitsspeicher). Blitzmeldungen ohne Datenbank werden nicht gesendet.

## Schema V11

- Additiv: Tabelle `notification_outbox` nach dem Konzept aus `MONITORED_AREAS_V414_MA002_ARCHITEKTUR.md`. Das Konzept war nur beschrieben; eine vorhandene Versandtabelle gab es nicht.
- Ohne Versuchszähler und nächsten Versuch, weil nie wiederholt wird.
- Migration **nur** beim Einschalten des Push-Versands. Erfassung allein bleibt V10.
- Vorher Sicherung mit Integritäts- und Speicherplatzprüfung. Scheitert die Erweiterung, läuft die Erfassung auf V10 weiter.
- Keine Rückmigration, keine Löschung. Protokolleinträge werden nach 30 Tagen entfernt, solange Push aktiv ist.

### Wiederherstellung (geprüft)

1. Home Assistant stoppen.
2. `recovery_tool.py list <config>`, dann `verify <config> <name>`.
3. `recovery_tool.py restore <config> <name> --confirm <name>` mit der Sicherung `monitored_areas-v10-…`.

**Probe am 31.12.2026**
- Ausgangsstand: leere Testdatenbank, mit dem Stand V4.14.59 erst auf V10, dann auf V11 erweitert (Sicherung `monitored_areas-v10-…`).
- Umgebung: lokal unter Linux, Python 3.14, Home Assistant 2026.9.0 (Testpakete); kein laufendes HA.
- Ergebnis: V4.14.58 (`23d115e1`) lehnt V11 ab (`MigrationBlocked`), Datei unverändert. `verify` und `restore` mit dem Werkzeug aus V4.14.58 liefen fehlerfrei; danach öffnet V4.14.58 Schema 10, `integrity_check` = ok. Die V11-Datei bleibt als `replaced-…` erhalten.

Änderungen nach der Sicherung fehlen nach einer Wiederherstellung.

## Getestet (lokal, synthetische Daten)

- Vor den Nachforderungen: 163 Tests (`tests/test_ma*.py` und Manifest) und die erste Rückfallprobe bestanden.
- V4.14.59: `tests/test_ma*.py` und Manifest 166 bestanden, 1 übersprungen, 21 Teiltests; Ordner `tests` gesamt 248 bestanden, 1 übersprungen, 21 Teiltests (CI-nahe Umgebung; übersprungen ist die Browser-Testdatei).
- Die 4 Browser-Tests (Chromium, Desktop und Mobil, simulierte Serverantworten) separat bestanden.
- Schutzgrenze: genau 30, die 31. und folgende, Neustart im Zeitfenster, zwei Profile mit eigenen Zielen, Persistenz, Rohdaten trotz Begrenzung, kein Nachholen, Fehler und Limitfehler beim Notify-Dienst.
- Isolationswächter bestanden. Die fehlschlagenden Node-Skripte sind dieselben 111 wie auf der Basis; vier davon (V4.08-Builder) nennen nur einen anderen Prüfwert der Kartendatei.
- HACS-Staging 323 Dateien, `SHA256SUMS_FRONTEND.txt` passt.

**Nicht** auf HA DEV geprüft, **nicht** mit echtem Gerät, **nicht** abgenommen.

## Risiken und offene Punkte

1. **Tageslimit der Companion-App:** 500 Cloud-Pushs je Gerät und UTC-Tag ([Dokumentation](https://companion.home-assistant.io/docs/notifications/notification-details)), für alle HA-Meldungen zusammen; lokale Zustellung und kritische Meldungen zählen nicht. Bei 30 je Minute ist es nach gut 16 Minuten Dauerfeuer erreicht.
2. **„Angenommen“ ist schwach:** Cloud-Fehler einschließlich Limit erreichen GewitterRadar nicht.
3. Der Standardwert 30 je Minute ist eine Setzung.
4. Versand läuft nacheinander; ein hängendes Gerät verzögert die übrigen um bis zu 15 s.
5. Scheitert die erste Meldung, sendet „Erste Meldung“ für dieses Fenster nicht erneut.
6. Meldungstexte nur deutsch. Das Standortfeld `mode` wird nicht ausgewertet.

## Commitumfang

- Quellen: `__init__.py`; `monitored_areas/` mit neu `notifications.py`, `activation.py` und geändert `__init__`, `api`, `capture`, `config`, `event_store`, `notify_targets`, `runtime`, `storage/schema`, `storage/capture_schema`.
- Frontend: neu `activation-settings.js`; geändert `location-manager.js`, `location-port.js`, `notification-settings.js`, `controls.js`; `scripts/build-frontend.mjs`.
- Tests: `test_ma_push.py`, `test_ma_migration.py`, `test_ma_notification_dialog_ui.py`, `test_ma037`, `test_ma038`, Isolationswächter mit Fixture.
- Versionsanker 4.14.59, Spiegel, Prüfsummen, Doku und [VM109-Abnahmeplan](GR_V414_MONITORED_AREAS_VM109_ABNAHMEPLAN_2026-12-31.md).

## Veröffentlichung und CI

- Code: `eb73abd34a0180672fefd86bba5607f87bf90699`, danach Bot-Commit `909d3316` (nur `docs/MA_V41452_CI_PASS.md`).
- Öffentliche GitHub Actions auf `eb73abd3`: 24 ausgelöste Läufe, alle erfolgreich. Sie belegen keine Abnahme auf HA DEV oder an einem Gerät.
