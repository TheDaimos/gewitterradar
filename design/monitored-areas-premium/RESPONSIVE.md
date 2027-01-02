# Responsive Spezifikation und Interaktion

**Christian Köhler – Projektinhaber und Auftraggeber. Konzeptübergabe, keine Produktimplementierung.**

Baseline: `4d80ec5643f905aa4c0036cb24cbe573bb78551c`. [Übergabebericht](CHATGPT_HANDOFF.md) · [Konzept](CONCEPT.md)

## 10. Premium-Bildsprache und Assets

Dunkle Petrol-/Nachtblauflächen; Gold/Bronze an Außenrahmen, priorisierten Aktionen und wenigen Details. Platin/Silber für Chevrons und sekundäre Navigation. Flächen erhalten leichte Lichtreflexe statt flächigem Gelbgold. Ruhige Sans-Serif-Typografie orientiert sich an der vorhandenen Ortssuche; keine neue globale Schriftsetzung. Warnungs-/Erfolgsfarben sind semantisch, kein dekoratives Dauerleuchten.

**Unverändert wiederverwendet:** rundes originales Gold-Close-X (1.254 Pixel), Eye (1.254 Pixel), Schriftrolle, Premium-Info-i, Markenicon. Originale linke/rechte Silber-Chevrons wurden verlustfrei aus den bestehenden Data-URI-Modulen entnommen. [Asset-Herkunft mit SHA256](evidence/asset-provenance.json).

Close-X: transparente 44-Pixel-Schaltfläche ohne sichtbaren zusätzlichen rechteckigen Rahmen. Die Kontur stammt aus dem vorhandenen Asset. Hover hellt nur leicht auf; Pressed ist kurz. Tastaturfokus erhält eine kreisförmige Markierung am Bild. Andere Close-X-Varianten und Eye-Slot-Entfernen bleiben außerhalb des Auftrags.

Weitere Linienzeichen der Vorschau (z. B. Stift, Fadenkreuz, Gruppennavigation) sind als **Icon-Kandidaten** gestaltete lokale SVG-Zeichen, keine behaupteten vorhandenen Hi-Res-Assets. Sie ersetzen im Produkt nichts. Vor Umsetzung: vorhandene passende Premium-Assetfamilie prüfen und Kandidaten gezielt freigeben; keine automatische Übernahme einer fremden Iconbibliothek.
## 11. Hilfe und Interaktion

Direkt sichtbar: Status, Aktion, knapp notwendige Wirkung und Fehler. Einklappbar: längere Erläuterungen, technische Details, Statistikdefinitionen und seltene Optionen. Ein gemeinsames Premium-Info-i je logischem Bereich statt vieler identischer Symbole neben jeder Zeile. Aufklappbereiche nutzen die vorhandenen hochwertigen Chevrons.

Touch-/Pressed-Feedback bleibt kurz, Hover ist kein Bedienvoraussetzung. Fokus ist sichtbar; Dialoge liegen im nativen Top-Layer über allen Vorschauansichten. Escape schließt, Tab bleibt im Dialog, Fokus kehrt zurück. Nicht gespeicherte Monitoring-Eingaben führen zur Verwerf-Abfrage; „Weiter bearbeiten“ behält die Eingaben. Unterdialoge ersetzen den Inhalt im gleichen Vorschau-Dialog mit Rückweg, statt modale Ketten aufzubauen.

Reduced Motion schaltet Animationen/Übergänge aus. Haptik ist eine optionale spätere Idee, in dieser Vorschau nicht verwendet. Sie wäre nur für unterstützte Plattformen und konkrete Aktionen sinnvoll; kein Pflichtrecht, keine Dauervibration.
## 12. Responsive Entwürfe

| Format | Entwurfsentscheidung |
|---|---|
| Smartphone Hochformat | Level-0-Tabs „Standorte / Standortdetails“, permanente Kurz-Navigation, Suche oben, Filter im Dialog, A–Z nur bei Bedarf, kompakte Kontextaktionen |
| Smartphone Querformat | Sehr flacher Header, Zugriff über Header-Menü, keine redundante Titelzeile, nebeneinander liegende Liste und scrollbare Details; größere Höhe nicht voraussetzen |
| Tablet Hochformat | B mit schmalerer MA-Navigation und Kontextspalte; A ohne Sidebar. Namen dürfen kürzen, Funktionen im Detail bleiben scrollbar. |
| Tablet Querformat | Liste + Kontextspalte, gruppierte Navigation, klare Mindestbreiten und eigenständige Scrollbereiche |
| Desktop | Ruhiger One-Pager mit begrenzter Gesamtbreite, sofortiger Kontext, Navigation und sekundäre Bereiche ohne modale Fensterketten |

Safe-Area-Abstände, dynamische Viewporthöhe und minimale Scrollbereiche sind als Entwurfsregeln berücksichtigt. Im Produkt muss die bestehende VisualViewport-Anbindung für Tastatur/Systemleisten erhalten bleiben. Das Atelier kann die Android-/iPad-Companion-Insets, Systemzoom oder eine echte Bildschirmtastatur nicht real abnehmen. Das Formatmenü ist kein Ersatz dafür. Große Schrift wird durch flexible Höhe/Umbruch in Details und Reflow statt starren Textboxen vorbereitet; ein physischer Textzoom-/Screenreader-Test bleibt offen.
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
