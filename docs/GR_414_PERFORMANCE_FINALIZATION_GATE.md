# V4.14 – Performance-Gate vor einer FINAL-Freigabe

Dieses Gate bereitet die Betreiberabnahme vor. Ein erfolgreicher automatisierter Kurzlauf ersetzt keine Langzeitmessung auf einem physischen Gerät und ist keine FINAL-Freigabe.

## Reproduzierbare Entwicklerprüfung

`scripts/test-ma-044-performance.cjs before` lädt den unveränderten V4.14.43-Quellbaum `5bcb7ca50f251045fdc2a814bb25ee2233cea8bb`. `after` lädt den aktuellen kanonischen Frontendstand. Benötigt werden Playwright/Chromium und die bereits verwendete Leaflet-Version 1.9.4 als Testabhängigkeit. Keine neue Kartenbibliothek im Produkt.

Beide Läufe nacheinander, ohne parallel gestartete Browser-Benchmarks ausführen. Bedingungen, Browserfassung, Laufzeit und Viewport werden in `.task41444/performance-before.json` beziehungsweise `performance-after.json` gespeichert. Der Test verwendet die tatsächliche GR-Karte und den tatsächlichen SnakeCanvas mit synthetischen autorisierten WR-Windfeldern. Er misst die tatsächlichen Zeichnungen über drei Sekunden je Messpunkt, Renderkosten, CDP-Skript-/Task-/Layoutzeiten, Heap nach expliziter GC, DOM-/Listenerzahlen, aktive globale Timer/Frames, ResizeObserver, sichtbare Canvas-/Kartenanzahl, Kachel- und Windabrufe sowie Worker-Metriken. Live-WebSocket-Subscriptions werden in dieser synthetischen Transportumgebung ausdrücklich nicht gemessen.

Messpunkte: erster stabiler Windlauf; 20 Manager-Öffnen/Schließen-Zyklen; 30 Atlas-Zyklen; vier Windrenderer-Detach/Resume-Zyklen; weitere 45 Sekunden Betrieb. Anschließend wird die Dokument-Unsichtbarkeit simuliert: visuelle Frames müssen anhalten und danach wieder anlaufen. Cleanup-Assertions verlangen konstante globale Listener/Observer/Intervalle/Canvases und begrenzte Frameanforderungen. Eine konservative Heap-Obergrenze von zusätzlich 16 MiB dient nur als Kurzlauf-Leckalarm, nicht als akzeptable Steigung im Langzeittest. Keine feste FPS-Zahl als hardwareunabhängiges Versprechen verwenden.

## Verbindliche spätere Betreiberprüfung

| Umgebung | Mindestablauf |
|---|---|
| Android / HA Companion | 60 Minuten normale Nutzung, danach 30 Minuten mit 30 Standort-/Atlas-/HA-Ansichtswechseln; anschließend App in Hintergrund/Vordergrund und Rotation |
| iPad | 60 Minuten, Hoch-/Querformat, Split View soweit unterstützt, 30 Dialogwechsel und Bildschirmtastatur |
| Desktop | 120 Minuten mit denselben Wind- und Effektoptionen, mehreren Karten-/Layerwechseln, getrennten Profilen und verstecktem Browser-Tab |

Je Umgebung Browser/Companion/HA/GR/WR-Version, Geräte-/GPU-Modell, Betriebssystem, Viewport, Energiesparmodus, Temperaturzustand, Effektoptionen und tatsächlich autorisierte Wetterfelder dokumentieren. Kalten Start und warmen Zustand getrennt messen. Kein Vergleich unterschiedlicher Qualitätseinstellungen als Leistungsgewinn ausgeben.

Nach 5, 15, 30 und 60 Minuten FPS/Framezeiten und Renderkosten, Long Tasks/Main-Thread-Zeiten, Heap/DOM nach vergleichbarer Ruhephase, Timer/Listener/Subscriptions, Karten-/Canvas-/WebGL-/Worker-Ressourcen und Netzwerkabrufe protokollieren. Bei Desktop zusätzlich nach 120 Minuten. Ressourcen sollten nach dem Schließen zum warmen Ausgangsniveau zurückkehren; begrenzte fachliche Feld-/Kachelcaches gesondert ausweisen. Keine lineare Zunahme mit der Anzahl geschlossener Dialoge akzeptieren.

Backend-Lightning-Empfang, Journaldaten und autorisierte Überwachungsfunktionen während verdeckter Ansichten anhand echter Ereignisse gesondert kontrollieren. Rein visuelle Pausen dürfen diese Pfade nicht beeinflussen. Vorhandene Wind-/Temperatur-/Niederschlags-/Synoptik-, Eye-/Legend-/Touch- und Profilberechtigungsregressionen bleiben Pflicht.

Bei Ruckeln einen Trace mit Zeitfenster, konkreter Aktion und Feld-/Layerzustand sichern. CPU/GPU, GC, Layout, Zeichnen und Netzwerk getrennt zuordnen. Erst nach reproduzierbarem Befund gezielt korrigieren. Kein Abschalten von Effekten, kein Verlust von Effekteinstellungen und kein Stoppen fachlicher Hintergrundaufgaben als Ersatz für die Ursachenanalyse. Offene reale Gerätefälle verhindern eine behauptete vollständige Performance-Abnahme.
