# MA-030 – WeatherRouter als Quelle für Einzelblitze

Stand: 01.01.2027. Geprüft am WeatherRouter-Zweig `WR-1.0.7.xx` (nur gelesen, nicht verändert).

## Ergebnis: kein Adapter – extern blockiert

Monitored Areas zählt einzelne, datierte Einschläge. Aus Dichte- oder Rasterprodukten wird nichts abgeleitet.

| Kriterium | Befund |
|---|---|
| Einzelereignisse vorhanden | ja: `weather.lightning.observed.events` (Provider FMI Open Data) |
| Koordinaten, Zeit, Kennung | ja; die Kennung bildet WeatherRouter aus Zeit und Position |
| Abdeckung | nur Finnland und Nordeuropa; für Mitteleuropa keine Einzelereignisse |
| Satellit (GLM, MTG-LI), ECCC | Dateien, Raster oder Dichte – keine zählbaren Einzeleinschläge |
| Zustellung | Abfrage eines 20-Minuten-Fensters, höchstens 1000 Ereignisse, kein Abonnement |
| Zulässiger Zugriffsweg für einen Hintergrunddienst | **nein**: Vertrag `CONSUMER_API_V1` kennt nur den angemeldeten WebSocket der Oberfläche und verbietet Python-Importe und `hass.data` |

Monitored Areas erfasst ohne geöffnete Oberfläche. Ein Adapter bräuchte deshalb entweder ein gespeichertes
Zugriffstoken oder einen Bruch des Vertrags. Beides wird nicht gebaut.

## Was WeatherRouter bereitstellen müsste (eigener Auftrag dort)

1. Eine dokumentierte Schnittstelle im Backend (z. B. Dienst mit Antwort) für Ereignisfeeds.
2. Stabile Ereigniskennung, Beobachtungs- und Empfangszeit, Abdeckungsgebiet und Quellzustand.
3. Kennzeichnung, ob ein Anbieter neben Blitzortung läuft, damit derselbe Einschlag nicht doppelt zählt.

Bis dahin bleibt Blitzortung die einzige Quelle. Nachweis heißt hier: geprüfter Stand; spätere WeatherRouter-Versionen neu prüfen.
