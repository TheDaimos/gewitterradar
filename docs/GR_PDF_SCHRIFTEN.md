# Schriften im PDF-Export

- Deutsch, Englisch und andere westeuropäische Texte nutzen die im PDF-Format eingebauten Schriften Helvetica und Times; es wird nichts eingebettet.
- Enthält das Dokument andere Zeichen (z. B. Polnisch, Tschechisch, Ungarisch, Griechisch, Kyrillisch in Standortnamen), werden Teilschriften eingebettet: „GR PDF Sans/Serif“, abgeleitet von Liberation 2.1.5.
- Lizenz: SIL Open Font License 1.1. Copyright-Hinweis und Lizenztext stehen in `frontend/assets/gewitterradar-pdf-fonts-v1.bin`. Die Teilschriften sind umbenannt, weil „Liberation“ ein geschützter Schriftname ist.
- Neu erzeugen: `python scripts/make-pdf-fonts.py <Ordner mit Liberation-TTF> <Datei mit OFL-Text>` (benötigt fontTools).
- Nicht unterstützt: Schriften mit Rechts-nach-links-Schreibung und ostasiatische Zeichen; sie erscheinen als „?“. Dateinamen bleiben auf ASCII beschränkt.
