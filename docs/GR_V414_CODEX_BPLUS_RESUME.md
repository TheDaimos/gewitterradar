# Codex B+ — Wiederaufnahme- und Limitwechsel-Protokoll
**Zweck:** Nach Token-/Wochenlimit, neuem Codex-Chat, Context-Reset oder unterbrochener Sitzung ohne Auftragsschwund nahtlos fortsetzen.

## Sofortiger Wiedereinstieg (jede neue Sitzung)
1. Öffne `docs/GR_V414_CODEX_BPLUS_WORK_STATE.md` **zuerst**, dann `docs/GR_V414_CODEX_PREMIUM_COMPACT_BPLUS_MASTER.md`; lies zusätzlich `AGENTS.md`, `docs/PROJECT_BOOTSTRAP.md`, `docs/MODULE_PROVIDER_ISOLATION_GUARD_2026-11-13.md`, die MASTER-VII-Übergabe und aktuelle Branchregeln.
2. Bestimme `git status --short`, `git branch --show-current`, `git rev-parse HEAD`, `git fetch origin`, `git rev-parse origin/feature/v4.14-monitored-areas` (oder äquivalente GitHub-Connector-Aufrufe). Keine hartkodierte historische Baseline als HEAD behandeln.
3. Prüfe, ob WORK_STATE und Code mit den tatsächlichen Commits übereinstimmen. Fehlen Fortschrittscommits, anhand des Diffs rekonstruieren; **keine Arbeit stillschweigend verwerfen**. Bei parallelen fremden Änderungen: Konfliktbericht, sichere Abstimmung, nie Force-Push.
4. Bestimme das erste nicht nachweislich abgeschlossene P-Paket; arbeite **dort** weiter, nicht am Masteranfang. Prüfe dabei die zuletzt veränderten Verträge und gekoppelten Tests.
5. Nach kleinem funktionalem Block: gezielte Tests, Commit, Push, WORK_STATE fortschreiben. Keine CI-/VM109-Erfolge ohne echte Belege.
6. Bei absehbarem Limit: **Stoppe rechtzeitig neue Großumbauten**; beende vorhandenen diff in einen sicheren Zustand, notiere reproduzierbare Tests, committe/lege Arbeit nachvollziehbar ab, pushe WORK_STATE. Fehlenden Push als Blocker notieren.

## Git-/Repository-Konvention
- **Einziger Implementierungsbranch:** `feature/v4.14-monitored-areas`. Der Designbranch ist nur lesbare Referenz.
- Keine neue permanente Branch/PR-Landschaft, kein Merge zu `main`/`deploy/dev`, kein Release, keine Installation, keine echten Datenoperationen.
- Bei unvollständigem Paket nur ein nachvollziehbarer sicherer Zwischenschritt, nicht behaupten, es sei fertig.
- Ein Versionssprung erst nach überprüfbarem, installierbarem Meilenstein; Dokumentationscommits allein ändern keine Runtimeversion.
- Gezielte und verhältnismäßige Tests je Änderung; volle relevante Regression nach Integration, keine stündlichen Großtestläufe ohne Grund.
- Die geschützte allgemeine Konfigurationsoberfläche, Module und Git-Historie nicht umschreiben. Exakte Diffs gegen Ausgangsstand prüfen.

## Kritische Fakten, die nicht verloren gehen dürfen
- Statusliste: keine Koordinaten/Schriftrolle/Auge, Zeilenklick zeigt Details, Fadenkreuz zentriert Hauptkarte; Ellipse nur Umbenennen/Überwachung/Aus meinem Profil entfernen.
- Detailpanel: Name + zweite Zeile Status links/Koordinaten rechts, Tap kopiert `LAT, LON`, große **echte** Map-Hero-Fläche mit dunklem Overlay und Fade in Panelgrund; mobile responsive.
- Sidebar: Goldpin dock/overlay, Rotationsabsicht; Verwaltungsübersicht zentrale Anlaufstelle bei eingeklapptem Drawer.
- Premium-Menüschutz absolut; goldene kleine Vorwärts-Chevrons, detaillierte silberne Zurück-Chevrons.
- Tracker-Dropdown inline, „Auswahl übernehmen“/„Verwerfen“ nur bei Veränderung, serverbestätigte Änderung; HA-Entitäten-Checkbox inline mit Schutz-/Sichtbarkeitshinweis.
- Keine Erfolgsmeldung bei erfolgloser HA-Antwort; reale Diagnosen/DB/Progressverträge aus MASTER VII, keine Zweitimplementierung.
- Diagnosebundle/Profile aus `gewitterradar.diagnostics.v1`; 5 browserseitige Diagnosen noch offen. Keine historische Datenlöschung oder VACUUM; Operationsspeicher nur 15 Min/Server-RAM; Abbruch derzeit nur Diagnosepaket; 19 Alt-Nodefehler dokumentieren.
- Echte Hilfezentrale statt bloßer Statuslegende; Charts mit echter Zeitachse und sichtbaren Datenlücken.
- Auf VM109 noch keine Freigabe zur Installation oder Abnahme.

## Copy/Paste-Starttext für einen neuen Codex-Chat
> Setze den bereits begonnenen Auftrag „GewitterRadar V4.14 – Premium Compact B+“ **fort**, nicht neu auf. Zielbranch ausschließlich `feature/v4.14-monitored-areas`. Lies im Repository als Erstes `docs/GR_V414_CODEX_BPLUS_WORK_STATE.md`, anschließend `docs/GR_V414_CODEX_PREMIUM_COMPACT_BPLUS_MASTER.md` und `docs/GR_V414_CODEX_BPLUS_RESUME.md` sowie AGENTS/Bootstrap/Guard und MASTER-VII-Handoff. Ermittle echten HEAD, prüfe Commits/Arbeitsbaum, setze beim ersten offenen Paket fort, bewahre alle Schutzregeln. Vor Limit oder Sitzungsende dokumentiere genaue Änderungen, Tests, SHA, nächsten Schritt und Push im WORK_STATE. Kein neuer Branch, kein VM109-/PROD-Deployment, keine FINAL-Veröffentlichung.

## Abschluss / Übergabe an Betreiber
Erst nach P0–P8 inklusive echtem Code, Screenshots, Testbelegen, Änderungs-/Schutzmatrix und Abschlussbericht als **DEV-Kandidat zur Prüfung** melden. Keine automatische Benutzerabnahme. Sind einzelne Funktionen blockiert, explizit mit Ursache und technischem Vertrag dokumentieren; keine Scheinimplementierung.
