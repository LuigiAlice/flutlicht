# Testplan und Entscheidungen

**Stand** · Die lokale Spielversion und automatisierte Prüfungen sind vorhanden. Ausgeführte Tests und offene Handprüfungen stehen im [Teststand](docs/Teststand.md).

| Test | Durchführung | Erwartung |
|---|---|---|
| Ballgefühl | Dieselbe Strecke gehen, laufen und sprinten | Höheres Tempo vergrößert den Abstand zum Ball erkennbar |
| Passwahl | Zwei Ziele in ähnlicher Richtung, eines zugestellt | Richtungswechsel beeinflusst die Auswahl, Gegner können abfangen |
| Torlinie | Ball teilweise und ganz über die Linie sowie seitlich ans Netz schießen | Nur das vollständige Überqueren innerhalb des Tores zählt, genau einmal |
| Torwart | Zentraler Schuss, Schuss ins Eck und Abpraller | Kein Sprung ohne Anlaufzeit, freie Abpraller bleiben spielbar |
| Umschalten | Bei einem Konter den Ball verlieren | Abwehr deckt das Zentrum, Kamera folgt ohne abrupten Sprung |
| Spielfortsetzung | Ball über jede Begrenzung spielen und nach einem Tor pausieren | Richtige Mannschaft setzt fort, Uhr und Ergebnis bleiben korrekt |
| Eingabe | Controller trennen, Tab wechseln und zurückkehren | Keine hängenden Eingaben, Partie kontrolliert fortsetzbar |
| Großfeld | Beim Abspiel auf gleicher Höhe, im Abseits und hinter dem Ball stehen | Nur strafbare Beteiligung aus Abseitsposition unterbricht das Spiel |
| Dauerlast | Je Browser 20 Minuten mit 6, 14 und 22 Figuren spielen | Bildzeiten, Speicherverlauf und Erwärmung je Stufe dokumentiert |
| Veröffentlichung | Leeren Browsercache verwenden, laden, spielen, neu starten | Ladebudget geprüft, keine fehlenden Medien oder verlorenen Einstellungen |

## Auswertung
Je Test Version, Browser, Gerät, Auflösung, Szene, Soll, Ist, Wiederholbarkeit und nächste Änderung dokumentieren. Neben dem Durchschnitt die langsamsten Bilder auswerten. Als Ziel für flüssiges Spiel sollen 95 Prozent der Bilder höchstens 16,7 Millisekunden benötigen, im reduzierten Modus höchstens 33,3 Millisekunden.

Drei neue Personen jeweils eine Partie ohne Hinweise spielen lassen. Danach fragen, wann sie die Kontrolle verloren haben, ob sie den Passempfänger vorhersehen konnten und ob sie eine Revanche spielen würden. Beobachtungen vor kosmetischen Wünschen bearbeiten.

## Entscheidungen und Risiken
| Zeitpunkt | Frage | Ausgangsvorschlag |
|---|---|---|
| Vor Umsetzung | Welche Optik ist allein machbar? | Stilisiert-realistische Proportionen, eigenes Abendstadion |
| Nach Training | Wie stark soll die Passhilfe sein? | Zwei Stufen im direkten Vergleich testen |
| Nach 3 gegen 3 | Wirkt das Spiel zu hektisch? | Zuerst Feldbreite und Antritt einzeln variieren |
| Vor 11 gegen 11 | Reicht das Leistungsbudget? | KI, Animation und Grafik getrennt messen, bei Bedarf Detailstufen senken |
| Vor Freigabe | Sind alle Inhalte und Kosten geklärt? | Lizenzliste, Hostingbedingungen und Datenverbrauch prüfen |
| Nach Veröffentlichung | Was bringt mehr Wiederspielwert? | Lokalen Pokal vor Onlinebetrieb anhand von Spieltests bewerten |
