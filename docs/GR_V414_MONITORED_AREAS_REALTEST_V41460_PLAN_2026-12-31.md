# Monitored Areas – Realtestplan V4.14.60 DEV auf VM109

Stand: 31.12.2026, 22:30 (Europe/Berlin). **Nur vorbereitet.** (Aktueller Stand: Abschnitt 7.) Nichts installiert, nichts auf HA geändert, keine Sicherung ausgelöst.

## 1. Ausgangszustand (lesend erfasst, 22:23–22:30)

| Punkt | Wert |
|---|---|
| GewitterRadar | V4.14.59 laut Installation durch den Betreiber; das Journal liefert noch kein `repeat_status`, also nicht .60 |
| Home Assistant | 2026.12.4, Supervisor 2026.12.4, HA OS 18.4; `healthy` und `supported` |
| SQLite-Schema | 10, Migration bestätigt |
| Erfassung | angefordert und laufend, kein Fehler, keine Blocker |
| Push | nicht angefordert, läuft nicht |
| Quellen | 1 geladen; 2 Standorte überwacht, davon 1 abgedeckt |
| Teststandort | synthetisch; Überwachung und Aufzeichnung an, Modus `both`, Aufzeichnungs- und Alarmradius 50 km, Revision 2 |
| Profil am Teststandort | Push 0, kritisch 0, Entwarnung 0, Ruhezeit 15 min |
| Rohmeldungen Teststandort | 826 (um 22:24, wächst laufend) |
| Sitzungen / Datenlücken Teststandort | 1 / 1 |
| Zentrale Standorte | 91, je genau eine Profilverknüpfung; Prüfsumme lokal gespeichert für den Vorher-Nachher-Vergleich |

**Nicht über die API lesbar:** Sitzungsstatus, Sitzungszähler, Alarmfenster, Zeiten und Ursache der Datenlücke, Gesamtzahl aller Meldungen über alle Standorte. Dafür dient die SQL-Abfrage in Abschnitt 4.

Hinweis: Die Anzahlen stammen aus `history_reset_preview`. Der Aufruf löscht nichts; er erzeugt nur einen kurzlebigen Bestätigungscode, der nicht verwendet wurde. Für den Test wird stattdessen die SQL-Abfrage genutzt.

### Beobachtung aus den letzten 50 Journaleinträgen (22:07–22:20)

34 verschiedene Ereignisse, 16 davon doppelt: 14 im Abstand von 0,1–0,3 s, **2 im Abstand von 117 s**. Das liegt nur 3 s unter dem Schutzfenster von 120 s. Eine erste Zustellung kam 121 s nach der Ereigniszeit an. Die Stichprobe ist klein, aber Wiederholungen nach mehr als 120 s sind damit denkbar. Sie würden von .60 erneut gezählt. Der Test misst das mit; am Code wird vorher nichts geändert.

## 2. Sicherung (vor der Installation)

| Prüfung | Ergebnis |
|---|---|
| Vorhandener VM109-Klon | Nicht durch mich prüfbar. Er entstand vor Beginn der Erfassung und enthält die seither gespeicherten Meldungen nicht. |
| HA-Backup | Letztes: 31.12. 18:41 (4,65 GB, zwei Ablagen, ohne gemeldete Fehler). Älter als die Installation von .59 und die Erfassung. Wiederherstellbarkeit nicht getestet. |
| Freier Speicher im HA-Gast | ca. 72 GB von 117 GB. Speicher auf dem Proxmox-Host nicht prüfbar. |
| Rückfall .60 → .59 | Lokal geprüft: .59-Code öffnet eine von .60 geschriebene Datenbank (Schema 10), speichert weiter, Integritätsprüfung ok. Nicht auf HA geprüft. Gilt für Push aus. |

**Empfehlung:** Unmittelbar vor der Installation VM109 herunterfahren und neu vollständig klonen (Betreiber), Klon ausgeschaltet lassen. Erst damit sind Code und aktuelle SQLite-Daten gesichert. Keine zusätzlichen automatischen Backups.

## 3. Ablauf nach gesonderter Installationsfreigabe

1. Ausgangsabfrage (Abschnitt 4) ausführen und Ergebnis aufheben.
2. VM109 herunterfahren, klonen, starten.
3. V4.14.60 DEV / HA 0.25.246 installieren, HA neu starten. Blitzortung unverändert, Push aus.
4. Prüfen: Version, Schema weiterhin 10, Erfassung läuft, 91 Standorte mit unveränderter Prüfsumme, Rohmeldungen nicht weniger als vorher, Sitzungszähler alter Sitzungen unverändert.
5. Bei echten Blitzen im Testbereich beobachten, mindestens 15 Minuten.
6. Neustart während laufender Blitze, direkt nach einer beobachteten Wiederholung.
7. Abschlussabfrage und Bericht.

| Nr. | Prüfung | Nachweis | Bestanden, wenn |
|---|---|---|---|
| 1 | Rohmeldungen bleiben erhalten | SQL vor/nach Installation | Anzahl nach Installation nicht kleiner |
| 2 | Keine Korrektur alter Zähler | Sitzungsliste vorher/nachher | alte, geschlossene Sitzungen unverändert |
| 3 | Wiederholung ≤120 s bleibt Rohmeldung | Journal | beide Einträge vorhanden |
| 4 | `same_normalized_event` gespeichert und geliefert | Journal und SQL | zweiter Eintrag markiert |
| 5 | Zähler steigt nicht | SQL | `zugeordnete_rohmeldungen − sitzungszaehler` entspricht den Wiederholungen der Sitzung |
| 6 | Sitzung nicht verlängert | SQL | `letzter_blitz` folgt nur gezählten Meldungen |
| 7 | Alarmfenster nicht verlängert | SQL | wie 6 für das Alarmfenster |
| 8 | Nach 120 s wieder gezählt | Journal | identische Daten ohne Wiederholstatus und mit Zählung; nur belegbar, wenn ein solcher Fall eintritt |
| 9 | Neustart erhält Zustand | Journal | Wiederholung eines vor dem Neustart gezählten Blitzes, noch innerhalb 120 s, ist markiert |
| 10 | Neuer Blitz nach Neustart | SQL, Journal | wird gezählt |

**Werte im Bericht (getrennt):** empfangene Rohmeldungen, erkannte Wiederholungen, fachlich gezählte Meldungen (Rohmeldungen seit Installation minus Wiederholungen), Sitzungszähler, Sitzungsstatus.

**Grenzen:**
- Ohne echte Blitze sind 3–10 **nicht geprüft**. Kein Erfolg daraus ableiten.
- Nr. 9 wird nur gelingen, wenn der Neustart kürzer als das Restfenster ist. Sonst „nicht geprüft“.
- Beim ersten Start von .60 ist der Wiederholschutz leer: Eine Wiederholung einer vor der Installation empfangenen Meldung wird einmal gezählt. Das ist kein Fehler.
- Ersatz für fehlende Ereignisse: `tests/test_ma_repeats.py` (isoliert, synthetisch). Es gilt als lokaler Test, nicht als Realtest. Keine künstlichen MQTT-Nachrichten.

## 4. Lesende Abfrage für Sitzungswerte

Terminal-App „Advanced SSH & Web Terminal“ läuft. Ob `sqlite3` dort verfügbar ist, ist nicht geprüft.

`sqlite3 -readonly /config/gewitterradar/monitored_areas/monitored_areas.sqlite3 < ma_realtest_lesen.sql`

Liegt die Konfiguration unter `/homeassistant`, den Pfad anpassen. Die SQL-Datei enthält den Namen des Teststandorts und liegt deshalb nicht im öffentlichen Repository. Die Abfragen sind lokal gegen eine .60-Testdatenbank ausgeführt.

## 5. Abbruchbedingungen

Sofort abbrechen und zurückfallen bei:
- HA startet nicht oder die Integration lädt nicht.
- Schema nicht 10, `storage_failing` oder `capture_error` gesetzt, Erfassung läuft nach 5 Minuten nicht.
- Standortzahl oder Prüfsumme abweichend.
- Rohmeldungen oder alte Sitzungen fehlen oder sind verändert.
- Push ist angefordert oder läuft.
- Wiederholung innerhalb 120 s erhöht den Zähler (außer dem Fall direkt nach der Installation).
- Ein Blitz mit anderer Zeit oder Position wird als Wiederholung markiert.

Kein Abbruch, aber Befund: identische Daten nach mehr als 120 s werden erneut gezählt.

## 6. Rückfallweg

1. **Erste Wahl:** VM109 ausschalten, Klon aus Schritt 2 starten. Code und Daten haben dann den Stand vor der Installation; danach empfangene Meldungen fehlen. Nie beide VMs gleichzeitig betreiben.
2. **Nur falls die Daten seit der Installation erhalten bleiben sollen:** V4.14.59 erneut über den Deploy Relay Agent installieren und neu starten. Ob der Agent eine ältere Version annimmt, ist nicht geprüft.

Nach jedem Rückfall: Version, Schema, Erfassung, 91 Standorte und Prüfsumme kontrollieren.

## 7. Stand 22:51 und Freigabelage

**Die Installation ist gesperrt, bis der Betreiber den vollständigen Klon ausdrücklich bestätigt.** Die Installationsfreigabe vom 31.12. gilt nur unter dieser Bedingung.

### Versionsstand

| Version | Stand |
|---|---|
| V4.14.59 / HA 0.25.245 | auf HA DEV installiert (Betreiberangabe), Erfassung läuft, Push aus; Sitzungen, Datenlücken und Companion-Benachrichtigungen noch nicht abgenommen |
| V4.14.60 DEV / HA 0.25.246 | implementiert, lokal und in CI getestet, gepusht (`f56fdcf0`), vom Betreiber als Entwicklungsstand akzeptiert; **nicht** auf HA installiert oder geprüft |

### Kontrolle 22:50 (lesend)

- Erfassung läuft, kein Speicher- oder Erfassungsfehler, Schema 10, Push weder angefordert noch laufend.
- Kein GewitterRadar-Eintrag im HA-Systemlog.
- Letzter Treffer am Teststandort 22:36; der allgemeine Blitzzähler wurde 22:50 noch aktualisiert.
- Journal (letzte 50): 31 verschiedene Ereignisse, 19 mehrfach, davon 2 mit 117 s Abstand.

### Sicherungsnachweise

- Die Proxmox-Integration in HA DEV führt VM109 und einen Klon davon nicht auf. **Kein Klonnachweis.**
- Der angezeigte freie Speicher des Knotens ist nicht zwingend der Speicher, auf dem Klone liegen. In Proxmox selbst prüfen.
- HA-Backup 31.12. 18:41 enthält die seither erfassten Meldungen nicht.

### Vor der Installation

Vorher-Werte im HA-Terminal (nur lesend):

```
sqlite3 -readonly /config/gewitterradar/monitored_areas/monitored_areas.sqlite3 "PRAGMA user_version; PRAGMA integrity_check; SELECT count(*) AS rohmeldungen FROM lightning_reports; SELECT count(*) AS sitzungen, sum(event_count) AS gezaehlt FROM sessions; SELECT count(*) AS datenluecken FROM source_gaps; SELECT count(*) AS standorte FROM locations; SELECT count(*) AS verknuepfungen FROM profile_links;"
```

Lokal gegen das Schema 10 geprüft. Ist das zweite Ergebnis nicht `ok`, wird nicht installiert.

Produktstand für die Installation ist `f56fdcf0`. Spätere Commits auf dem Branch ändern nur Dokumentation.

Im Deploy Relay Agent den Branch `feature/v4.14-monitored-areas` wählen. Die hinterlegte Empfehlung `deploy/dev` steht auf HA 0.25.185.

### Offene Risiken

- Wiederholungen nach mehr als 120 s würden erneut gezählt; beobachtet sind bisher bis 117 s.
- Neustarttest möglicherweise nicht durchführbar.
- Rückfall über Deploy Relay Agent auf .59 ungeprüft; Rückfall über Klon verliert spätere Meldungen.
- Klon auf demselben Datenträger schützt nicht vor dessen Ausfall.
