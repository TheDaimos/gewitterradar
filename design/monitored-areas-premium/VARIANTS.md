# Variantenvergleich und Empfehlung

**Christian Köhler – Projektinhaber und Auftraggeber. Konzeptübergabe, keine Produktimplementierung.**

Baseline: `4d80ec5643f905aa4c0036cb24cbe573bb78551c`. [Übergabebericht](CHATGPT_HANDOFF.md) · [Konzept](CONCEPT.md)

## 1. Ergebnis und Empfehlung

Empfohlen wird **Premium Compact (B) mit dem vertrauten One-Pager-Prinzip aus A**. Die dichte Standortliste, das ruhige Statusbild und die aufgabenbezogene MA-Navigation aus B verbessern den Alltag. Die Kontextspalte auf großen Displays sowie die bestehende Zwei-Ebenen-Navigation bleiben erhalten. Am Smartphone wechseln Liste und Details im selben Level 0; das erzeugt keine neue Fensterkette.

A ist die risikoärmere Alternative mit stärkerer Wiedererkennbarkeit. B ist nicht bloß eine skalierte Desktopansicht: Suche, Kontextaktionen und Ansichtswechsel sind auf die verfügbare Breite abgestimmt. Beide Varianten sind interaktiv im gleichen Atelier vergleichbar. Die Vorschau ist kein installierbares GewitterRadar und besitzt keinen HA-Zugang.

**Direkter Einstieg:** [Interaktive Vorschau](index.html). Varianten oben wechseln; auf einem echten schmalen Browserfenster prüfen oder das Formatmenü verwenden. Das Formatmenü stellt eine Zeichenfläche in CSS-Pixeln dar und simuliert weder eine Companion-App noch Android-Systemleisten. Nach Neuladen erscheinen wieder dieselben erfundenen Daten.
## 13. Gemessene Platzwirkung der Vorschau

Headless Edge, lokale Datei, CSS-Pixel, DPR 1, gleicher Beispielbestand. Vollständige Zeilen innerhalb des jeweiligen Listenscrollbereichs; Atelier-Steuerung ist in beiden Varianten identisch. Keine Übertragung auf reale Produktgeräte oder Produktionsdatensätze. Nachfolgend Zeilenhöhe / vollständig sichtbare Zeilen:

| Browsergröße | A · Evolution | B · Premium Compact |
|---|---|---|
| phone-portrait · 390 × 844 | 79 px / 3 | 62 px / 4 |
| phone-landscape · 844 × 390 | 66 px / 1 | 58 px / 1 |
| tablet-portrait · 768 × 1024 | 74 px / 5 | 58 px / 7 |
| tablet-landscape · 1180 × 820 | 74 px / 2 | 58 px / 3 |
| desktop · 1440 × 1000 | 74 px / 4 | 58 px / 7 |

B gewinnt auf den größeren Testflächen deutlich. Das sehr niedrige Querformat bleibt ein enger Sonderfall und zeigt im Atelier nur wenige vollständige Zeilen; aus diesem Lauf wird kein pauschaler Verdichtungsgewinn für jedes Format behauptet. Dort sind Headerreduktion und sichere Erreichbarkeit wichtiger als eine künstlich kleine Touchfläche.
## 14. Bewertungsmatrix

| Kriterium | A · Evolution | B · Premium Compact |
|---|---|---|
| Wiedererkennen | Sehr hoch, bestehende Fensterorganisation näher am Ist | Hoch bei Materialien/Assets, neue Gruppierung erfordert Orientierung |
| Platzbedarf | Größere Zeilen und Bedienabstände | Deutlich kompaktere Liste, reduzierte Wiederholungen |
| Alltag / Smartphone | Vertraut, aber mehr Scrollstrecke | Suche/Auswahl schneller; Kontextmenü ersetzt seltene Direkticons |
| Desktop / Tablet | Mehr Platz für Kontextspalte, weniger Navigationsbreite | Aufgaben gut auffindbar, Sidebar kostet horizontale Breite |
| Technischer Aufwand | Niedrig bis mittel: lokale Darstellung und Aktionsbündelung | Mittel bis hoch: MA-Shell, Routen-/Fokus-/Zustandserhalt und Rechteprojektion |
| Risiken | Bestehende Textlast bleibt teilweise | Neue Navigationszustände, Scroll-/Rückfokus- und Rollengates müssen verifiziert werden |
| Wiederverwendung | Sehr hoch für vorhandenen Manager/Dialoge | Hoch für Datenports/Leaf-Dialoge, neue Hülle streng isolieren |
| Barrierefreiheit | Weniger Verdichtung, dafür längere Navigation | Weniger Wege, aber eindeutige Labels und Fokusführung besonders wichtig |
| Bestehende Komponenten | Weniger Berührungspunkte | Größere UI-Aufteilung, jedoch kein Anlass für globale CSS-/Backendänderung |
| Gesamturteil | Gute Alternative bei minimalem Integrationsrisiko | Empfohlen mit A-Kontextprinzip und schrittweiser Umsetzung |

**Zwingend:** kein Funktionsverlust, Status-/Fehlerwahrheit, profilbezogenes Entfernen, klare Statistikbegriffe, 44-Pixel-Aktionen, stabiler Auswahl-/Scrollzustand, erreichbare Hilfe und sämtliche Schutzgrenzen. **Optional:** permanente Desktop-Sidebar, zusätzliche reine Übersichtskennzahlen, Haptik und kosmetische Lichtreflexe. Kein optionaler Effekt rechtfertigt neue Ressourcenzyklen oder eingeschränkte Bedienung.
