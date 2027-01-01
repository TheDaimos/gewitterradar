# V4.14.63 DEV – Prüfung der Wiederholungs- und Mehrfachblitzregeln

Stand 01.01.2027. Code geprüft und Grenzen mit synthetischen Daten lokal getestet (`tests/test_ma_repeat_bounds.py`, `tests/test_ma_repeats.py`). Nicht auf HA DEV geprüft. Keine Zählregel geändert, keine Bestandsdaten berührt.

## Regeln
| Fall | Verhalten | Grenze |
|---|---|---|
| Gleiche Quellzeit und Position (5 Nachkommastellen), je Standort | Wiederholung, zählt nicht | bis einschließlich 24 h nach der gezählten Meldung |
| Andere Quellzeit, auch nur 1 µs | eigener Blitz | – |
| Doppelt / mehrfach | Blitze höchstens 1 s und 1 km auseinander, auch als Kette | Grenzwerte zählen dazu |
| Ohne Quellzeit | nie zusammengeführt | – |
| Überlappende Radien / mehrere Standorte | jeder Standort entscheidet für sich | – |
| Datenlücke oder Neustart | ändert die Wiederholregel nicht | Zustand liegt in der Datenbank |
| Zwei Quelleninstanzen liefern denselben Blitz | einmal gezählt | – |

## Bewertung
- Die Regel ist eine Heuristik, kein Nachweis derselben physikalischen Entladung. Zwei echte Blitze mit identischer Quellzeit **und** Position wären nicht unterscheidbar und zählen einmal.
- Kein Hinweis, dass echte Blitze in relevanter Weise unterdrückt werden. Die Entitäten von Blitzortung erhalten je Blitz eine zufällige ID (Quellcode der Integration), der Neuzustellungs-Schutz über diese ID trifft daher keine neuen Blitze.
- Randfall ohne Änderung: Kommt identischer Inhalt nach mehr als 24 h erneut, zählt er wieder und erscheint wegen gleicher Quellzeit als „Doppelter Einschlag“; in der Datenbank ist er als mögliches Duplikat vermerkt. Ob die Anzeige hier „mögliches Duplikat“ heißen soll, ist eine offene Produktfrage.
- Altbestand ohne gespeicherte Markierung: Auswertungen über einen Ausschnitt können in einer seltenen Kette (Meldungen bei 0 h, 20 h, 40 h) anders zählen als das Journal über den ganzen Bestand.
