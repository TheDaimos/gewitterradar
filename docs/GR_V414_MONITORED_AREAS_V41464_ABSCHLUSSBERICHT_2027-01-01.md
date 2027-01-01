# GewitterRadar V4.14.64 DEV – Abschlussbericht Master-Folgeauftrag Monitored Areas

Stand 01.01.2027. Installationskandidat: `feature/v4.14-monitored-areas`, Version 4.14.64, HA-Integration 0.25.250 (Commit: letzter Stand des Branches inkl. Build-Commit). Kein FINAL.

## Stand je Bereich
Legende: **I** implementiert, **L** lokal getestet, **CI** geprüft, **R** auf VM109 real getestet, **A** vom Betreiber abgenommen.

| Bereich | I | L | CI | R | A |
|---|---|---|---|---|---|
| A Auswertungen (Zeiträume, Vergleich, Sitzungen, Lücken, Einschlagorte, CSV/PDF) | ja | ja | ja | nein | nein |
| B Wiederholungs-/Mehrfachregeln (Prüfung, Grenztests) | unverändert | ja | ja | nein | nein |
| C Consumer-Status, optionale HA-Entitäten, Recorder-Hilfe | ja (ohne Event-Bus) | ja | siehe CI des Branches | nein | nein |
| D Sicherung, Prüfung, Wiederherstellung | ja | ja (nur Wegwerf-Datenbanken) | siehe CI des Branches | nein | nein |
| E/F Restlücken, Oberfläche | teilweise, siehe unten | ja | – | nein | nein |

Lokal: 308 Python-Tests bestanden, 1 übersprungen; Node-Exporttests und Isolationsschutz bestanden; neue Dialoge im Headless-Browser (390 px) ohne Fehler. Vier „FAIL“ im lokalen Sammelskript sind bekannte Artefakte (pytest-Dateien, dort mit unittest gestartet).

## Datenbank, Migration, Rückweg
- Kein neues Schema (weiterhin 11). Keine Änderung an Bestandsdaten oder Zählregeln.
- Neu nach Installation: Ordner `backups/` erhält **ab etwa 10 Minuten nach dem Start automatisch eine tägliche Sicherung** (Standard an, abschaltbar, 7 automatische bleiben).
- Neue Plattformen `sensor` und `binary_sensor`; ohne Einschalten entstehen keine Entitäten.
- Rückweg auf 4.14.61/.62: Code zurückspielen genügt, da das Schema gleich ist. Bereits angelegte Entitäten blieben als verwaiste Registry-Einträge zurück. Nicht erprobt.

## Offene Produktentscheidungen
1. Event-Bus (MA-048): braucht ein eigenes Opt-in je Standort, voraussichtlich Schema 12 (ältere Versionen könnten die Datenbank dann nicht öffnen).
2. Import aus JSON/ZIP mit Dublettenprüfung „verwenden/ersetzen/überspringen“ (MA-045): „ersetzen“ ändert Bestandsdaten. Export als JSON/ZIP (MA-044) sinnvoll zusammen damit.
3. Anzeige für identischen Inhalt nach mehr als 24 h: „Doppelter Einschlag“ oder „mögliches Duplikat“.
4. Entitäten: nur Admin darf einschalten; „Zähler“ = letzte 24 h. Beides so gewählt, änderbar.
5. Radius bis 100 km (bisheriges Todo, Schemaänderung).

## Bekannte Grenzen
- Pausen und ausgeschaltete Überwachung werden nicht als Datenlücke gespeichert; Vollständigkeit ist nie nachweisbar.
- Das Journal lädt je Standort alle Meldungen in den Speicher; die Auswertung ist auf 200 000 Meldungen je Standort begrenzt.
- Startet die Datenbank wegen Beschädigung nicht, gibt es keine Oberfläche dafür; Offline-Werkzeug `storage/recovery_tool.py`.
- Entladen der Integration während einer laufenden Wiederherstellung ist ungetestet.
- Noch nicht umgesetzt: Exportspalten-Profile (MA-041), 19 Sprachen (MA-054, neue Dialoge nur Deutsch/Englisch), Premium-Gestaltung (MA-053). Die vierte Karte „Home Assistant“ in den Standortdetails ist nicht visuell abgenommen.

## Abnahmeplan VM109 (erst nach ausdrücklicher Freigabe)
Vorher: ausgeschalteter, unabhängiger Klon. Keine Wiederherstellung und keine künstlichen Blitzmeldungen ohne gesonderte Freigabe.
1. Installation 4.14.64, Neustart; Version, Erfassungs- und Push-Status wie vorher, Standorte vollständig, keine neuen Fehler im Protokoll.
2. Journal: „Auswertungen“ öffnen, Zahlen eines Tages mit dem Journal vergleichen; Wochen/Monate; Vergleich zweier Standorte; CSV und PDF öffnen (Handy und PC).
3. Nach 10 Minuten: „Erfassung und Versand → Sicherung & Wiederherstellung“: automatische Sicherung vorhanden, manuell sichern, „Prüfen“ ansehen und **abbrechen**.
4. Optional, mit Freigabe: HA-Entitäten für einen Standort einschalten, sieben Entitäten prüfen, ausschalten (deaktiviert, nicht gelöscht), erneut einschalten.
5. Handy: Bedienbarkeit der neuen Dialoge, Recorder-Block kopieren.
Ergebnis je Punkt PASS/FAIL/BLOCKED.
