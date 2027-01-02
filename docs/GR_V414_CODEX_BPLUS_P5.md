# Premium Compact B+ — P5 Erfassung, Statistik und echte Zeitachse

2027-01-02. Aufbau auf P4 **a7c5baef373c2f26545439ecb82ed8384a69dd5c**, bestätigter Journalkommit **4aa3d863**. Produktidentität bleibt für diesen Paketfortschritt 4.14.89 DEV / HA 0.25.275.

## Umsetzung

Erfassung und Push-Versand sind klar getrennte Bereiche. Schalter zeigen die bestätigte Konfiguration; separat wird der tatsächliche Betrieb bewertet. Eingeschränkte Abdeckung ist bernstein, tatsächlicher Speicherfehler ein sichtbarer Alarm. Änderungen werden gemeinsam gesperrt/serialisiert, während die Serverantwort aussteht. Fehler werden erneut gelesen und nicht als bestätigte Änderung ausgegeben. Kein neuer Backendvertrag.

Versandstatistik: drei kompakte Hauptkennzahlen, weitere Kennzahlen einklappbar, bewusst separate Vollansicht mit sieben vorhandenen Zählkategorien. Die echte Zurück-Navigation stellt **dieselben** ursprünglichen Controls und die Scrollposition wieder her, ohne Daten neu zu laden. HA-Annahme bleibt ausdrücklich von Smartphone-Zustellung getrennt. Unbekannte Zahlen werden als nicht verfügbar angezeigt, bestätigte Nullen als Null. Einheiten sind Blitzmeldungen je Gerät in den letzten 24 Stunden.

Die bisherige MA-Analyse hatte Tabellen, keinen bestehenden SVG-Verlauf. Ergänzt wurde eine MA-lokale SVG-Darstellung derselben serverseitigen Perioden, ohne Chartbibliothek oder zweite Datenpipeline. Goldener Verlauf, adaptive Stunden-/Tages-/KW-/Monats-/Jahresticks und ausdrückliche Zeitzone. Hover, Klick, Tastatur und Touch/Halten zeigen das tatsächliche Zeitintervall, Zählwert und Erfassungsqualität. Keine Linien über fehlende Perioden, Lücken oder Teilbeobachtungen; Null in einer Datenlücke wird nicht als Nullmessung gezeichnet.

**Vertragsgrenze:** Das vorhandene Backend liefert day/week/month/year. Eine Stundenachse für einen kurzen Bereich erzeugt keine stündlichen Zählwerte. Die tatsächliche Einteilung steht sichtbar am Chart; nur gelieferte Perioden werden dargestellt. Außerhalb davon besteht keine Messung. Einzelquellen je Zeitraum und vollständige Abdeckung sind nicht belegt und werden nicht erfunden. Tabellen, Vergleich, Nachladen und CSV/PDF bleiben erhalten.

Sicherung/Wiederherstellung ist zusätzlich direkt aus der MA-Übersicht/Sidebar erreichbar, auch wenn Erfassung ausgeschaltet ist, mit demselben bestehenden Admin-/DB-/Profilvertrag. Journal, Profilfreigaben und Transfer bleiben ihre vorhandenen Funktionen. Loader in Journal/Analyse/Backup werden beim Schließen gestoppt. Premium-Dialoge verwenden lokal den unveränderten originalen silbernen Back-Chevron; das allgemeine Konfigurationsmenü wird nicht berührt.

## Tatsächliche Prüfungen

- `node --test tests/test_bplus_statistics.mjs tests/test_bplus_timeline.mjs tests/test_ma_analysis_export.mjs tests/test_ma_journal_export.mjs`: **15/15 PASS**. Zustände, unbekannt vs Null, ISO-KW/Zeitzone, unterbrochene Kurven, Intervalle sowie bisherige CSV/PDF-/Schrift-/Spaltenregression.
- `python -m unittest discover -s tests -p test_ma_analysis.py -v` mit lokalem `PYTHONPATH=.bplus-work/python-deps`: **6/6 PASS**, reale SQLite-Daten, eigener Zugriff, überlappende Lücken, lokaler Kalender, Sitzungen und Mengengrenze. Erster Lauf scheiterte wegen unter Windows fehlendem tzdata; ausschließlich lokale Testabhängigkeit ergänzt, keine Produkt-/HA-Installation und keine Codeänderung zur Umgehung des Fehlers.
- `node scripts/test-bplus-navigation-browser.cjs --p5`: **70 Prüfungen / sechs Viewports PASS**, Produktionsmodule mit synthetischen Callback-/Serverdaten. Statistik hin/zurück ohne Reload, verzögerte/fehlgeschlagene Bestätigung, Intervall-/Lückenauswahl, Tastatur und echte CDP-Touch-Simulation. Keine physische Geräte- oder HA-Abnahme.
- Vollständiger deterministischer Frontend-Build mit negativen Proben PASS; 180er Schutzguard PASS; ursprünglicher Compass-Assetvertrag direkt ausgeführt PASS; MA-037/038 PASS.

## Remote-Nachweis auf P4, keine Übertragung auf neue SHAs

Auf **a7c5baef373c2f26545439ecb82ed8384a69dd5c** sind die native HA-Validierung ([53310784737](https://github.com/TheDaimos/gewitterradar/actions/runs/53310784737)), Shared-Frontend-Gate ([53310784752](https://github.com/TheDaimos/gewitterradar/actions/runs/53310784752)) und Feature-Build ([53310784769](https://github.com/TheDaimos/gewitterradar/actions/runs/53310784769)) grün. Im konsolidierten Gate [53310784729](https://github.com/TheDaimos/gewitterradar/actions/runs/53310784729) waren **browser-ma, sqlite-and-api und native-ma ebenfalls grün**. Nur dev-package scheiterte nach erfolgreicher Mirror-/SHA-/DRA-Vertragsprüfung am hartkodierten alten BUILD_VERSION=4.14.87. P5 ersetzt diese redundante historische Prüfung durch den zusätzlichen Schutzguard; die vorangehende kanonische Identitätsprüfung bleibt streng. Artefaktname übernimmt die tatsächlich geprüfte Version. Paket-SHA muss danach erneut remote geprüft werden.

Nachweise `docs/bplus-evidence/p5/`, ausschließlich synthetische Daten. Noch offen: P6 Diagnose/DB/Wartung/Vorgänge, P7 Hilfezentrale, P8 vollständige End-SHA-Prüfung/DEV-Pakete/Abschluss. Keine Installation oder FINAL-Veröffentlichung.
