# Schutz- und Abgrenzungsmatrix

**Christian Köhler – Projektinhaber und Auftraggeber. Konzeptübergabe, keine Produktimplementierung.**

Baseline: `4d80ec5643f905aa4c0036cb24cbe573bb78551c`. [Übergabebericht](CHATGPT_HANDOFF.md) · [Konzept](CONCEPT.md)

## 17. Geschützter Bestand und Abschlussnachweis

| Bereich | Schutz / Nachweis |
|---|---|
| Allgemeines GR-Einstellungsmenü vollständig | Keine Struktur-, Farb-, Rahmen-, Abstands-, Icon-, Animations-, Responsive- oder Bedienänderung. Original- und Snapshot-Produktbaum diff-frei. |
| Globale Styles / gemeinsam verwendete Komponenten | Keine Datei verändert/importiert; Vorschau lädt ausschließlich atelier.css und atelier.js im eigenen Dokument. |
| Kartenengine, Premium Map Engine, Atlas und Wetterebenen | Keine Produktmodule geladen oder verändert; schematische lokale SVG-Grafik in der Vorschau |
| Blitze, Wettereffekte, Wind, Temperatur, Niederschlag, Synoptik, Eye, Legend Hub | Keine fachliche oder optische Produktänderung; Assets nur unverändert kopiert |
| Backend, SQLite, Profile, Berechtigungen, API-Verträge, Vault | Keine Änderung und kein Aufruf. Darstellungs-/Interaktionsentwurf ist keine Vertragsfreigabe. |
| WeatherRouter, WSP, DRA | Nicht geändert, nicht installiert, nicht angesprochen |
| HA DEV / VM109 / PROD | Keine Verbindung, keine Installation, keine Abnahme behauptet |
| Claudes Arbeitsraum / Entwicklungsbranch | Nicht ausgecheckt, committed, gepusht oder gemergt; nur ursprünglicher Fetch aktualisierte lokale Remote-Tracking-Refs |
| Versions-/Releaseidentität | Keine Produktversionsnummer vergeben, kein Build/Release/Tag erzeugt; Konzept I ist ausschließlich Artefaktbezeichnung |

Ausgeführt wurden git diff/status im ursprünglichen Checkout und im getrennten Baseline-Clone: keine getrackten oder vorgemerkten Änderungen. Neue Dateien liegen ausschließlich im isolierten .design-ma-20270102-Arbeitsbereich. Historische lokale Arbeitsordner und die vorhandenen Worktrees wurden nicht entfernt.

**Das allgemeine Einstellungsmenü von GewitterRadar ist vollständig geschützt und nicht Teil des Redesigns.** Auch später keine unkontrollierten Änderungen an globalen Styles oder gemeinsam genutzten Komponenten.
