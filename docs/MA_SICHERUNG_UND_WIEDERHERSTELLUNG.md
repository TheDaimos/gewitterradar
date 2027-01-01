# Monitored Areas: Sicherung und Wiederherstellung

## Bedienung (nur Administratoren)
„Erfassung und Versand → Sicherung & Wiederherstellung“. Die tägliche automatische Sicherung ist **aus**, bis sie eingeschaltet wird. Eingeschaltet bleiben die letzten 7 automatischen Sicherungen; eigene und ersetzte Stände werden nie automatisch gelöscht. Sie liegen unter `/config/gewitterradar/monitored_areas/backups/` und zählen zu den HA-Backups.

## Speicherplatz
Eine Sicherung braucht mindestens die doppelte Datenbankgröße plus 8 MB frei. Automatische Sicherungen lassen zusätzlich 512 MB frei. Der Dialog zeigt Größe der Datenbank, Sicherungen, ersetzten Stände und den freien Platz. Nicht mehr benötigte Dateien löscht der Betreiber selbst (jeweils Datei samt `.json`/`.auto`).

## Was eine Wiederherstellung tut
1. Sicherung prüfen (Prüfsumme, Integrität, Verknüpfungen, Schema nicht neuer).
2. Jetzigen Stand sichern. Nur wenn die Datenbank beschädigt ist, geschieht das nicht; die Datei bleibt dann trotzdem als `replaced-*` erhalten.
3. Erfassung anhalten, Datenbank schließen, atomar ersetzen. Die Datenbankdatei ist zu keinem Zeitpunkt abwesend.
4. Wartende Push-Meldungen des alten Stands werden nicht mehr gesendet.
5. Datenbank öffnen; gelingt das nicht, kommt automatisch der vorherige Stand zurück.

Entladen/Neuladen der Integration wartet auf eine laufende Sicherung oder Wiederherstellung. Eine verlorene Browser-Verbindung bricht sie nicht ab. Andere Zugriffe werden währenddessen mit `maintenance_running` abgewiesen.

Ein Stromausfall oder hartes Beenden von HA kann nicht abgewartet werden: Dann ist entweder der alte oder der neue Stand vorhanden.

## Fehlerzustände
| Meldung | Bedeutung / nächster Schritt |
|---|---|
| `insufficient_space` | Platz schaffen; nichts wurde geändert |
| `backup_checksum_mismatch`, `backup_unreadable`, `integrity_check_failed` | Sicherung ist unbrauchbar, andere wählen |
| `backup_newer_than_database` | Sicherung stammt aus neuerer Version |
| `database_in_use` | Ein anderes Programm hält die Datei offen |
| `restore_failed` | Nicht ersetzt |
| `restore_rolled_back` | Neuer Stand ließ sich nicht öffnen, alter Stand ist aktiv |

## Wenn das Modul nicht mehr startet
Das Protokoll nennt das. HA beenden (Container/Core stoppen), dann im Integrationsordner `monitored_areas/storage/`:

    python3 recovery_tool.py list    /config
    python3 recovery_tool.py verify  /config NAME
    python3 recovery_tool.py restore /config NAME --confirm NAME

Der ersetzte Stand bleibt erhalten. Nichts wird automatisch zurückgesetzt.
