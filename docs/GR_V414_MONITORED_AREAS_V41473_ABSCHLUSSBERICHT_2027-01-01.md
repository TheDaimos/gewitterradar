# Monitored Areas – Abschlussbericht Master-Auftrag IV, V4.14.73 DEV (01.01.2027)

HA 0.25.259, Datenbankschema V12 (unverändert seit 4.14.66). Nur synthetische Daten, Wegwerf-Datenbanken und
lokale Test-HA. **Nicht auf HA DEV/VM109 installiert, nicht abgenommen, kein FINAL.**

## 1. Abgeschlossene Bereiche

Langzeitskalierung, Abbruchsicherheit, sichere Wiederherstellung, Löschen einzelner Sicherungen, Import/Export,
Übersetzungen, PDF-Sonderzeichen, Diagnosebericht, Lifecycle-Tests.

## 2./3. Gefundene Fehler, Ursachen, Korrekturen

| Fehler | Ursache | Korrektur |
|---|---|---|
| Wiederhergestellte Sitzungen konnten später als neu beendet gemeldet werden | offene Sitzungen kamen unverändert zurück | nach Wiederherstellung und langem Stillstand werden sie unterbrochen, ohne Event und Push |
| Neustart konnte wartende Meldungen übergehen | Prüfpunkt lief an der Warteschlange vorbei | Prüfpunkt bleibt vor der ältesten wartenden Meldung |
| Überlast verlor Meldungen zu früh | kleine Warteschlange | 10.000 Plätze, Verlust als Datenlücke `events_lost` |
| Analyse über alle Daten scheiterte bei großer Historie | alles auf einmal | abschnittsweise Auswertung |
| Ältere Fenster nur deutsch | feste Texte | 13 vollständige Sprachtabellen |
| PDF: `?` statt Sonderzeichen, auch bei „…“ | nur eingebaute Schriften | eingebettete Schrift bei Bedarf |
| Datenlücke `events_lost` erschien als Code | Text fehlte | ergänzt |
| Abgebrochener Import nicht fortsetzbar | Standort galt als vorhanden | Fortsetzen mit derselben Datei |
| Nach Verbindungsabbruch „nichts verändert“ | jeder Fehler gleich behandelt | Ergebnis wird als unbekannt gemeldet |

## 4. Neue Funktionen

Sicherung einzeln löschen (nie die letzte geprüfte), Import fortsetzen, Zusammenfassung je Standort im Export,
Hinweis für Administratoren auf dieselbe Stelle in einem anderen Profil, Diagnosebericht, Unicode-PDF.

## 5./6. Leistung und Last (lokal, ARM-Testumgebung, nicht VM109; Stand 4.14.68)

| Messung | Wert |
|---|---|
| 2 Mio. Meldungen | Datenbank 1,68 GB (rund 840 Byte je Meldung) |
| Sicherung bei 2 Mio. | 51 s → 27 s |
| Auswertung „alle Daten“ | vorher Abbruch „Zeitraum zu groß“ → 250.000: 4,2 s; 1 Mio.: 15 s |
| Häufige Einschlagorte, Speicherspitze | 158 MB → 106 MB |
| `quick_check` / `integrity_check` bei 2 Mio. | 6,7 s / 26–29 s |
| 20 Standorte, 100 Blitze/s | kein Rückstau |
| Alle Standorte überlappend | rund 13–17 ms je Blitz |
| Stoß 4.000/s für 2 s | mit früherer Grenze 2.000: 4.457 verloren und als Lücke erfasst; Grenze jetzt 10.000 |
| 12 harte Prozessabbrüche | alle Meldungen vorhanden, Integrität und Verknüpfungen ok |

## 7. Datenbank und Wiederherstellung

Geprüft: gültige, veränderte, unvollständig beschriebene und zu neue Sicherung, Fehler beim Schreiben,
Fehler und Prozessabbruch beim Tausch, Rückrollen, zu wenig Platz bei automatischer Sicherung, echte
„Datenbank voll“-Meldung während der Erfassung. Eine Sicherung braucht den doppelten Platz der Datenbank.
Sieben automatische Sicherungen belegen bei 2 Mio. Meldungen rund 12 GB. Es wird nichts automatisch an Daten gelöscht.

## 8. Lifecycle

Mehrfaches Neuladen und Entladen, fehlgeschlagene Starts und zehnmaliger Quellausfall hinterlassen keine
zusätzlichen Listener, Threads oder Aufgaben.

## 9. Rechte und Datenschutz

Wartung, Import, Löschen und Diagnose nur für Administratoren. Diagnosebericht ohne Namen, Koordinaten,
Benutzer, Profile, Geräte, Entitäts- oder Dateinamen (durch Test geprüft). Events ohne Einschlagkoordinaten
und ohne Benutzer- oder Gerätedaten; sie enthalten Standortname und interne Standort-ID (Vertrag 1).

## 10. Import und Export

Anlegen der Standorte: eine Transaktion, vorher Sicherung. Meldungen: Pakete zu 500, wiederholbar ohne
Doppelte, bis zur Vollständigkeit als „Import unvollständig“ markiert. Bestehende Standorte werden nie
verändert oder zusammengeführt.

## 11. Sprachen (19)

Deutsch und Englisch stehen im Code; 13 Sprachen haben vollständige Tabellen (automatisch geprüft, maschinell
übersetzt, **nicht muttersprachlich geprüft**); vier Dialekte haben Teiltabellen und zeigen sonst Deutsch.
Ausnahme: das derzeit nicht aufrufbare Fenster „Neuer Standort“ kennt nur Deutsch und Englisch.

## 12. PDF

Siehe `GR_PDF_SCHRIFTEN.md`. Gerendert geprüft: Deutsch, Englisch, Polnisch, Tschechisch, Ungarisch,
Griechisch. Rechts-nach-links und ostasiatische Zeichen werden nicht unterstützt.

## 13. Event-Bus und Consumer

Unverändert Vertrag 1 mit `stream`/`sequence` zum Erkennen von Verlusten; keine Felderweiterung.

## 14. Tests und CI

Lokal: 367 Python-Tests (1 übersprungen), 50 Node-Tests, Isolationsschutz, MA-Skripttests und Oberflächen-
Durchläufe. Der Leistungs-Browsertest ist zeitabhängig und kann bei paralleler Last fehlschlagen; einzeln
läuft er durch. CI zu `adb1c144`: 21 von 21 ausgelösten Läufen erfolgreich.
Oberflächen-Durchläufe auf dem Endstand wiederholt.

## 15. FINAL-Readiness MA-001..056

**I** implementiert · **L** lokal geprüft · **CI** Branch-Lauf · **VM** VM109 · **A** vom Betreiber abgenommen.
Für 4.14.73 gilt durchgehend: VM und A offen.

| Punkte | Stand |
|---|---|
| MA-001–002 Analyse, Architektur | dokumentiert |
| MA-003–017 Grundgerüst, Schema, Rechte, Standorte | I, L, CI |
| MA-018–020 Übernahme aus Local To-do | I, L, CI |
| MA-021–025 Fenster, Freigaben, Tracker, Diagnose | I, L, CI |
| MA-026 parallele Realtests | offen, nur am echten System |
| MA-027–029 Status, Radien, Erfassung | I, L, CI |
| MA-030 WeatherRouter | extern blockiert |
| MA-031–034 Doppelzählung, Lücken, Sitzungen | I, L, CI |
| MA-035–038 Push | I, L mit Attrappen, CI; Zustellung auf Gerät offen |
| MA-039–044 Historie, Analyse, Export | I, L, CI |
| MA-045 Import | I (nur neue Standorte), L, CI |
| MA-046–049 Entitäten, Events, Recorder-Hilfe | I, L, CI |
| MA-050–052 Sicherung, Wiederherstellung, Fehleranzeige | I, L, CI |
| MA-053 Premium-Endausbau | zurückgestellt (Codex) |
| MA-054 Übersetzungen, Hilfe | I, L; sprachliche Prüfung offen |
| MA-055 Testmatrix, Langzeittest | automatisierte Tests L; mehrstündiger Lauf offen |
| MA-056 Kandidat und Freeze | DEV-Kandidat; kein FINAL |

Als tatsächlich fehlerhaft ist kein Punkt bekannt.

## 16. Offene Restrisiken

- Gleichzeitiges Importieren, Erfassen und Auswerten sowie Rechtefehler beim Wiederherstellen sind nur
  teilweise durch Tests abgedeckt.
- Kein Lauf über Stunden; Wachstum der WAL-Datei bei lange offenen Lesern nicht gezielt geprüft.
- Beim Start kostet die Schnellprüfung bei 2 Mio. Meldungen rund 7 s.
- Aufbewahrte ersetzte Datenbankstände (`replaced-…`) lassen sich nicht in der Oberfläche löschen.
- Griechische Zeichen entfallen in Download-Dateinamen (nur ASCII).
- Verhalten bei starkem echtem Gewitter, Zustellung auf Geräten und Bedienung am Telefon sind nicht am
  echten System nachgewiesen.

## 17. Installationskandidat (nur DEV)

`adb1c14426bda0806e8f67fc4cab8cb7198e973c` (V4.14.73), CI grün. Spätere Commits auf dem Zweig ändern nur
Dokumentation; `custom_components/` ist unverändert.

## 18. Migration und Rückweg

1. Unmittelbar vorher neue, vollständige Sicherung (Klon oder Snapshot der ausgeschalteten VM).
2. Genau den geprüften Commit über DRA installieren, HA neu starten. Von V11 aus wird einmal auf V12 migriert
   (vorher automatische Datenbanksicherung); von V12 aus keine Migration.
3. Rückweg: Sicherung zurückspielen. Nur die Dateien auf 4.14.67 zurückzusetzen ist ebenfalls möglich (gleiches
   Schema); dort erscheint die Lücke `events_lost` mit technischem Namen. Vor V12 braucht es die Sicherung.

## 19. Abnahmeplan VM109 (jeder schreibende Schritt nur nach Freigabe)

| # | Schritt | Erwartet |
|---|---|---|
| 1 | Version, `PRAGMA user_version`, Größe, Zeilen je Tabelle notieren | bekannt |
| 2 | Freien Platz prüfen | mindestens das Dreifache der Datenbank |
| 3 | Neue unabhängige Sicherung, dann installieren | Start ohne Fehler, Zeilen unverändert |
| 4 | Diagnosebericht herunterladen | `integrity` ok, keine privaten Angaben |
| 5 | Echte Blitze an mindestens zwei Standorten | je Standort einmal gezählt |
| 6 | Neustart | Lücke `restart`, keine Entwarnung, kein Push |
| 7 | Journal, Auswertung; CSV, PDF (auch zweite Sprache), ZIP | zügig, lesbar |
| 8 | Sicherung erstellen, eine ältere löschen | letzte geprüfte bleibt |
| 9 | Importvorschau der eigenen ZIP-Datei | Bestand unverändert |
| 10 | Sprachwechsel am Telefon durch Verwaltung und Einstellungen | bedienbar, nichts abgeschnitten |
| 11 | Push nur nach eigener Freigabe | genau eine erste Meldung je Fenster |
| 12 | Mehrtägiger Lauf; Größe und Protokoll prüfen | kein stetiges Wachstum außer Meldungen |
| 13 | Wiederherstellung nur nach eigener Freigabe | alte Sitzungen ohne neue Meldung |

## 20. Übergabedokumente

Öffentlich: dieser Bericht, `CHANGELOG.md`, `CLAUDE_AENDERUNGEN_FUER_CHATGPT.md`, `GR_PDF_SCHRIFTEN.md`.
Privat: zentrale Übergabe im Toolkit-Repository.
