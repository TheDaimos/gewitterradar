# Abnahmeplan VM109: Monitored Areas Ende-zu-Ende (V4.14.59 DEV)

Stand 31.12.2026. **Nur vorbereitet, nichts ausgeführt.** Installation und jede Änderung an VM109 brauchen Christians Freigabe. VM101 bleibt unberührt.

Grundregeln: nur ein synthetischer Teststandort, keine realen Benutzerstandorte ändern, Local-To-do-Daten vorher sichern und nachher vergleichen, nur das eigene Testgerät als Ziel. Bei jeder Abweichung anhalten.

## 0. Sicherung und Rückfallstand
1. Installierte GR-Version und Stand notieren; HA-Version notieren.
2. Proxmox-Snapshot von VM109 und zusätzlich ein vollständiges HA-Backup außerhalb der VM.
3. Local-To-do-Listen exportieren, Einträge je Liste zählen.
4. Rückfall: Snapshot zurückspielen (bevorzugt). Nur Datenbank: `recovery_tool.py restore` mit der Sicherung `monitored_areas-v10-…` bei gestopptem HA.

## 1. Installation und Ausgangszustand
1. V4.14.59 über DRA installieren, HA neu starten.
2. Erwartet: beide Schalter „Aus“, keine Meldung, keine Fehler von `gewitterradar` im Protokoll.
3. Datenbank `gewitterradar/monitored_areas/monitored_areas.sqlite3`: `PRAGMA user_version` unverändert, `PRAGMA integrity_check` = ok. Abfragen nur an einer Kopie oder schreibgeschützt.

## 2. Bisherige SQLite-Migration
1. „Erfassung und Versand“ öffnen. Meldet er, dass die Umstellung fehlt: erst den vorhandenen Assistenten durchführen.
2. Danach Local-To-do-Zahlen und Standortliste mit Schritt 0 vergleichen.

## 3. Teststandort und Erfassung
1. Echte Ereignisse brauchen ein laufendes Gewitter; im Winter liegt das meist außerhalb Europas. Dafür eine **zweite, befristete** Blitzortung-Instanz um ein aktives Gebiet anlegen (eigene Zustimmung; bestehende Instanz nicht ändern).
2. Teststandort in diesem Gebiet anlegen, Alarmradius innerhalb der Abdeckung, nur Testprofil.
3. Erfassung einschalten. Erwartet: „Aktiv“, Schema 10, Sicherung `monitored_areas-v9-…` vorhanden, „Quelle deckt … ab“ enthält den Teststandort.

## 4. Empfang echter Ereignisse
1. 10–15 Minuten beobachten.
2. Erwartet: neue Zeilen in `lightning_reports` nur für den Teststandort; Stichprobe: Zeit und Entfernung plausibel gegenüber der Blitzortung-Karte.

## 5. Persistenz nach Neustart
1. Zeilenzahlen (`lightning_reports`, `sessions`) notieren, HA neu starten.
2. Erwartet: Zahlen nicht kleiner, in `source_gaps` eine geschlossene Lücke mit Ursache `restart`, Erfassung läuft wieder.

## 6. Gewittersitzung
1. Erwartet in `sessions`/`alarm_windows`: Sitzung zum Teststandort, Alarmfenster zum Testprofil.
2. Nach der Ruhezeit: Fenster geschlossen. Bei Neustart im Fenster: keine Entwarnung, keine Abschlussmeldung.

## 7. Versand und Probealarm
1. Versandbegrenzung zunächst auf 5 stellen. Push-Versand einschalten. Erwartet: Schema 11, Sicherung `monitored_areas-v10-…`, keine Meldung.
2. Im Testprofil eigenes Companion-Gerät wählen, „Erste Meldung“ mit Abschluss, speichern.
3. Probealarm senden. Am Gerät prüfen: angekommen, Text nennt keinen Blitz. Zweiter Versuch innerhalb 30 s wird abgelehnt.
4. Bei laufendem Gewitter: genau eine erste Meldung je Fenster, danach ggf. Abschluss ohne Entwarnung.
5. Kurz auf „Jede Blitzmeldung“ stellen: höchstens 5 je Minute, Zähler „zurückgehalten“ steigt, `lightning_reports` wächst weiter. Danach zurückstellen.

## 8. Deaktivierung
1. Push-Versand ausschalten, Gewitter läuft weiter.
2. Erwartet: 10 Minuten lang keine Meldung, keine neuen `accepted`-Zeilen in `notification_outbox`, Erfassung läuft.
3. Erfassung ausschalten. Erwartet: keine neuen Blitzzeilen; Daten bleiben erhalten.

## 9. Zustände von Quelle und Datenbank
1. Bei eingeschaltetem Versand und „Bei Unterbrechung informieren“: Test-Instanz deaktivieren. Erwartet: nach 5 Minuten genau eine Ausfallmeldung, Lücke in `source_gaps`; nach Reaktivierung eine Meldung zur Wiederherstellung ohne Vollständigkeitsversprechen.
2. Ruhe ohne Blitze darf nie als Ausfall gemeldet werden.
3. Dialog und HA-Protokoll auf Speicher- oder Schemafehler prüfen. Speicherfehler werden auf VM109 nicht absichtlich erzeugt (nur lokal getestet).

## 10. Abschluss
1. Testgerät abwählen, Teststandort entfernen, zweite Blitzortung-Instanz löschen.
2. Local-To-do und reale Standorte mit Schritt 0 vergleichen.
3. Ergebnis je Schritt als bestanden, fehlgeschlagen oder nicht prüfbar festhalten. V11 bleibt bestehen; wer zurück will, nutzt den Rückfall aus Schritt 0.
