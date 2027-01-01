# Entwurf: Standort aus Import manuell ersetzen (nicht umgesetzt)

Stand 01.01.2027. **Nur Vorschlag – ohne Produktfreigabe wird nichts gebaut.** Heute legt der Import ausschließlich neue Standorte an.

## Ziel ohne Datenverlust

„Ersetzen“ heißt: die Einstellungen eines vorhandenen Standorts durch die aus der Datei ersetzen. **Blitzhistorie, Sitzungen,
Lücken und Freigaben werden weder gelöscht noch zusammengeführt.**

1. Nur Administratoren mit Zugriff auf den Standort, je Standort einzeln gewählt, nie vorausgewählt.
2. Vorschau mit Gegenüberstellung alt/neu je Feld (Name, Position, Radien, Aufzeichnung).
3. Vor dem Schreiben automatisch eine Sicherung; ohne Sicherung kein Ersetzen.
4. Positions- oder Radiusänderung erhöht die Standortrevision; ältere Berichte behalten ihre damalige Geometrie.
5. Überwachung, Push, Events und Entitäten bleiben wie am vorhandenen Standort.
6. Berichte aus der Datei werden nicht in die vorhandene Historie eingefügt. Wer sie braucht, legt den Standort als neuen an.
7. Eine Transaktion; Abbruch lässt den alten Stand unverändert.

## Zu entscheiden

- Soll die Position ersetzbar sein, obwohl die alte Historie dann zu einer anderen Stelle gehört? Empfehlung: nein, dafür neu anlegen.
