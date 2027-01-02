# GewitterRadar – Monitored Areas Premium-Design I

**Christian Köhler – Projektverantwortlicher. Konzept und Übergabe: Codex.**

**Nur Konzept. Keine Implementierungsfreigabe. Das allgemeine Einstellungsmenü ist vollständig geschützt und nicht Teil dieses Redesigns.**

## Hier beginnen

1. [ChatGPT-Übergabebericht](CHATGPT_HANDOFF.md) lesen.
2. [PREVIEW.zip](PREVIEW.zip) über „Download raw file“ herunterladen und entpacken.
3. `index.html` doppelklicken. Kein Server, Build, npm oder HA-Zugang nötig.
4. A/B oben wechseln. Bildschirmformat wählen oder Browserfenster anpassen. Die Variante B ist anfangs ausgewählt.
5. Über „Bericht & Entscheidung“ zur lesbaren [HTML-Dokumentation](bericht.html).

GitHub zeigt [index.html](index.html) als Quelltext. Es gibt keine gehostete Pages-URL. Die Vorschau läuft nach dem Download vollständig lokal; alle Werte sind Demonstrationsdaten, alle Änderungen nur im Speicher. Kein echter Import, Versand, Backup oder Restore. Der JSON-Beispieldownload ist absichtlich kein GR-Importformat.

## Unterlagen

- [Vollständigkeit und ausdrücklich offene Punkte](COMPLETENESS.md)
- [Gesamtkonzept](CONCEPT.md) und [Funktionsinventar I01–I30](FUNCTION_INVENTORY.md)
- [Variantenvergleich](VARIANTS.md), [Menüarchitektur](MENU.md), [Responsive-Spezifikation](RESPONSIVE.md)
- [Umsetzungsempfehlung](IMPLEMENTATION_PLAN.md) und [Schutzmatrix](PROTECTION_MATRIX.md)
- [Browsernachweis der neu bereitgestellten Vorschau](evidence/handoff-browser-results.json)
- [Assetherkunft](evidence/asset-provenance.json) und [Vorschau-Dateihashes](PREVIEW_SHA256SUMS.txt)

## Identität

Konzeptbaseline `4d80ec5643f905aa4c0036cb24cbe573bb78551c` · V4.14.80 DEV. Designbranch `design/monitored-areas-premium-concept`.
Artefakt-Ergebniscommit `b528b7795cf980d3d8c08d117bf227118366889a`. Neu beobachtete Entwicklung: .83 unter `4f6eb83117ed85f675bc4551baf2f5aff67bdad1`; nicht in die Konzepte integriert. Vor Implementierung erneut abgleichen.

## Repräsentative Ansichten

![A Evolution Desktop](evidence/desktop-a.png)
![B Premium Compact Desktop](evidence/desktop-b.png)

Automatische Prüfungen benötigen nur bei eigener Wiederholung Node/Edge bzw. Python; die Vorschau selbst benötigt sie nicht. Die zusätzliche SVG-Linienikonografie (z. B. Fadenkreuz/Stift) ist ein Kandidat und noch kein freigegebenes neues Hi-Res-Asset. Original-Hi-Res-Assets sind mit Herkunft dokumentiert. Das Projekt-Lizenz-/Assetregime bleibt unverändert.
