# Spätere Umsetzung: keine Implementierungsfreigabe

**Christian Köhler – Projektinhaber und Auftraggeber. Konzeptübergabe, keine Produktimplementierung.**

Baseline: `4d80ec5643f905aa4c0036cb24cbe573bb78551c`. [Übergabebericht](CHATGPT_HANDOFF.md) · [Konzept](CONCEPT.md)

## 8. Statuskonzept: Einstellung und Betrieb getrennt

| Zustand | Kompakte Anzeige | Bedingung / Grenze |
|---|---|---|
| Aktiv und nachgewiesen bereit | Grün + „Betriebsbereit“ | Nur bei passenden bestätigten Betriebsfakten; „Ein“ allein reicht nicht |
| Bewusst ausgeschaltet | Grau + „Aus“ | Kein Fehler und keine rote Warnfläche |
| Bewusst pausiert | Kühles Blau/Grau + „Pausiert“ | Eigenständiger Zustand; nicht als kaputte Quelle behandeln |
| Eingeschränkte / nicht belegte Coverage | Amber + „Eingeschränkt“ | Bekannte Teilabdeckung direkt anzeigen; keine Vollabdeckung erfinden |
| Tatsächlicher Quellen-/Speicher-/Betriebsfehler | Rot + konkrete Bezeichnung | Fehlermeldung bleibt sichtbar, auch bei geschlossener Hilfe |
| Unbekannt / Prüfung läuft | Neutrale gestrichelte Kontur + „Ungeprüft“ | Kein Grün und keine fiktive Bestätigung |
| Gewitter aktiv | Separater fachlicher Hinweis | Nicht mit Fehler oder allgemeiner Betriebsbereitschaft verwechseln |

Die Quelle bietet bereits monitoring, coverage, source_state und storm_session_active; Erfassung hat requested/running/blockers/error. Diese Fakten bleiben in Details eigenständig. Ein zusammenfassender Listenstatus ist ein Darstellungsentwurf mit konservativer Priorisierung, kein neues Wahrheitsmodell. Vor Implementierung muss jede Kombination gegen die dann aktuellen Serverantworten spezifiziert werden. Rot ist echten Fehlern vorbehalten; fehlende Erkenntnis ist nicht automatisch ein Fehler.

Farben sind nie der einzige Träger: Kurztext, Form, zugänglicher Name und gegebenenfalls separate Meldung begleiten sie. Wichtige Fehler erscheinen außerhalb von Akkordeons. Ein Filter macht seine aktive Einschränkung sichtbar.
## 9. Erfassung, Versand und Zählwerte

Zwei voneinander abgegrenzte Karten für Admins: „Blitzmeldungen erfassen“ und „Push-Versand erlauben“. Jede enthält Zweck in einem Satz, angeforderten Zustand, echten Betriebsstatus und den zugeordneten Schalter. Binäre Funktionen werden nicht als künstliche Mehrfachauswahl gestaltet. Benachrichtigungsmodus (erste/jede/beide) und Versandbegrenzung bleiben echte Auswahlfelder.

Eine Freigabe startet nicht stillschweigend persönliche Benachrichtigungen. Standortüberwachung und Aufzeichnung bleiben gesondert. Ein Schalter wartet auf die bestätigte Antwort, zeigt einen kurzen Ladezustand, und kehrt bei Fehler nicht zu einem vermeintlichen Erfolg zurück. In der Vorschau ist die Antwort ausschließlich ein klar markierter lokaler Simulationsschritt; „Nächste Änderung scheitert“ macht den Fehlerpfad bedienbar.

Kennzahlen: Qualifiziert, von HA angenommen, zurückgehalten, fehlgeschlagen, wartend. Unklar und andere Gründe sind zusätzlich im aufklappbaren Detail erreichbar. Die Begriffe werden nicht in „zugestellt“ umbenannt. Die Demonstrationswerte addieren sich korrekt: 1.240 + 42 + 3 + 9 + 6 + 8 = 1.308 qualifizierte Meldungen. „Von Home Assistant angenommen ≠ bestätigte Zustellung“ bleibt direkt sichtbar. Die Zählung ist keine Anzeige eines verbleibenden Companion-Kontingents. Keine ausgedachten Smartphone-Zustellquoten.
## 15. Technisch realisierbare spätere Umsetzung

1. Nach Freigabe den dann aktuellen Remote-HEAD erneut prüfen und Claudes MASTER-AUFTRAG VI vollständig abgleichen. Diese Konzeptbaseline nicht als neuen Produktstand zurückmergen.
2. Separaten Implementierungsbranch vom dann aktuellen Stand erstellen. Inventar I01–I30 als Funktions-/Zugriffscheckliste gegen aktuelle Änderungen aktualisieren.
3. MA-spezifische, eindeutig benannte Shell/Stylegrenze verwenden. Keine globalen Selektoren, kein Umschreiben von ui/skeleton oder gemeinsamer Einstellungen-/Close-Komponenten. Falls ein Shared-Change nötig erscheint, isolierte MA-Alternative bevorzugen.
4. Vorhandene Ports, Rechteprüfung, Revisionen, Request-Identitäten und fachlichen Operationen wiederverwenden. Neue Routen teilen Ansichten, ändern aber keine APIs oder Transaktionen. Status aus bestätigten Serverwerten; keine eigene Provider-/Coverageinterpretation.
5. Zuerst kompakte Liste, Statusprojektion und Auswahlfußzeile isoliert prüfen. Dann Betrieb/Statistik und Navigation. Dialoghost, Abbruch/Profilwechsel, Browserzurück-/Rückfokus, Safe Areas, Tastatur und Scrollposition pro Ansicht erhalten.
6. Mobile/Tablet/Desktop-, Rollen-, Profilwechsel-, Fehler-/Timeout-/Teilfehler-, Legacy-/Migration-/db_active- und i18n-Regressionen auf exakter Implementierungs-SHA ausführen. Journal/CSV/PDF, Importfortsetzung, Backup/Restore und Freigaben gesondert erhalten. Unberührtes allgemeines Einstellungsmenü durch vorher/nachher Vergleich absichern.
7. Erst danach ausdrücklich genehmigte DEV-Installation und Geräteabnahme. Dieser Bericht erteilt keine solche Freigabe.

Neue UI-Präferenzen dürfen nicht beiläufig neue Vault-Schlüssel oder Datenmigrationen erzeugen. Innerhalb des geöffneten Managers reicht temporärer Zustand. Gewünschte dauerhafte Layoutpräferenzen benötigen eine eigene Vertragsentscheidung. Keine neue Kartenbibliothek und keine fremden CSS-/UI-Frameworks.
## 18. Vor Implementierung gemeinsam zu entscheiden

1. B mit A-One-Pager-Kontext übernehmen, A vollständig bevorzugen oder einzelne Elemente kombinieren?
2. Soll die Desktop-Sidebar dauerhaft stehen oder nur als Verwaltungsübersicht geöffnet werden? Muss Tablet Hochformat eher A entsprechen?
3. Welche priorisierte Kurzbezeichnung ist für jede Kombination aus angefordert/läuft/pausiert/Quelle/Coverage korrekt? „Betriebsbereit“ nur bei nachweislich vollständigen erforderlichen Fakten.
4. „Aus meinem Profil entfernen“ als Button und „Entfernte Standorte“ als Filter freigeben? Die technische Archivwirkung bleibt unverändert.
5. Welche zusätzlichen Icon-Kandidaten passen zur freigegebenen Premiumfamilie? Original-Hi-Res-Assets werden bevorzugt; Fadenkreuz/Stift nicht ungeprüft finalisieren.
6. Statistik und Diagnose als eigene MA-Ansichten bei bisherigen Rollenrechten freigeben? Keine zusätzlichen personenbezogenen Auswertungen.
7. Soll die Darstellung dauerhaft profilbezogen gespeichert werden? Falls ja, eigener Persistenzvertrag statt stiller Vault-Erweiterung.
8. Welche aktuellen Änderungen aus MASTER-AUFTRAG VI müssen ins Inventar aufgenommen werden, und welche Geräte-/Sprachabnahme bildet das Implementierungsgate?

**Endzustand:** Konzept, interaktive Vorschau und Entscheidungsvorlage vorhanden. Produktimplementierung erst nach ausdrücklicher gemeinsamer Freigabe.
