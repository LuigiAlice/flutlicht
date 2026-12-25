# LaLiga-Daten · 2025/26

## Saison und Vereine

Die lokale Liga bildet die Saison 2025/26 mit diesen 20 Vereinen ab: FC Barcelona, Real Madrid, Atlético de Madrid, Real Betis, Villarreal CF, Athletic Club, Real Sociedad, Sevilla FC, RCD Espanyol, CA Osasuna, RCD Mallorca, Valencia CF, Deportivo Alavés, RC Celta, Rayo Vallecano, Girona FC, Getafe CF, Elche CF, Levante UD und Real Oviedo.

LALIGA bestätigte die 20 Teilnehmenden für 2025/26 und nannte den Aufstieg von Real Oviedo als letzten Platz der Liga. Die archivierte [Saisonübersicht 2025/26 von FootballSquads](https://www.footballsquads.co.uk/spain/2025-2026/spalali.htm) enthält die Mannschaften und verknüpft die saisonbezogenen Einzelkader. Die Vereinszugehörigkeit und ausgewählten Spielernamen in `src/data.ts` folgen diesen saisonbezogenen Listen.

- [LALIGA: Alle 20 Teams für 2025/26 stehen fest](https://www.laliga.com/en-US/news/key-insights-from-this-weeks-laliga-ea-sports-action)
- [FootballSquads: Spanish LaLiga 2025/26](https://www.footballsquads.co.uk/spain/2025-2026/spalali.htm)
- [LaLiga-Vereinsübersicht](https://www.laliga.com/laliga-easports/clubes)

## Verwendung im Spiel

Für jeden Verein sind 14 ausgewählte Namen aus dem Kader der Saison gespeichert. Die Namen bilden keine vollständige Lizenz- oder Registrierungsdatenbank. Die spielinternen Rückennummern 1 bis 14 dienen der Auswahl und Anzeige; die Position in der Liste bestimmt die Nummer. Im Spiel werden sie unter anderem bei Spielerwechseln angezeigt.

Die ersten acht Einträge bleiben unverändert, damit vorhandene Pokalstände dieselben Vereine meinen. Der Pokal verwendet weiterhin genau diese acht Clubs. Die Liga speichert stabile IDs statt der Listenpositionen und kann Mini-Liga-Ergebnisse beim Wechsel auf 20 Vereine übernehmen. Wappen, Trikots und Stadiongrafiken werden im Projektcode gestaltet; es werden keine externen Vereinsgrafiken eingebunden.
