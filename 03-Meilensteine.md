# Entwicklungsplan

Die Spielversion enthält Training, 3 gegen 3 bis 11 gegen 11, Taktik, Wechsel und den lokalen Pokal. Automatisierte Prüfungen und offene spielerische Abnahmen stehen in [Teststand](docs/Teststand.md) und im [Aufgabenregister](project/tasks.json). Die Etappen beschreiben die ursprüngliche Reihenfolge der Abnahme.

| Etappe | Umfang | Wann geht es weiter? |
|---|---|---|
| 1 · Trainingsplatz | Ein Spieler, Ball, Tor, Kamera, Laufen, Bremsen, Sprint, Schuss und Reset | Zehn Angriffe aus verschiedenen Winkeln ohne verlorenen Ball, falsches Tor oder Kamerafehler |
| 2 · Zusammenspiel | Zweiter Spieler, Pässe, Laufwege, Spielerwechsel, Abfangen und Torwart | Doppelpass, abgefangener Pass und Nachschuss funktionieren reproduzierbar |
| 3 · Erste Partie | 3 gegen 3, zwei Teams, Kleinfeldregeln, Uhr, Ergebnis, Revanche | Fünf vollständige Partien in jedem Zielbrowser ohne blockierten Neustart |
| 4 · Spielbare Demo | Eigene Trikots, Animationen, Ton, Menü, Eingabehilfen, Qualitätsstufen | Neue Testspieler können ohne Erklärung passen, schießen und eine Partie beenden |
| 5 · 5 gegen 5 | Breiteres Feld, Flügelspiel, Flanken, Zweikämpfe und Standards | Mehrere Angriffswege führen zu Chancen, Verteidiger sichern das Zentrum |
| 6 · 7 gegen 7 | Abseits, Formationslinien, Radar, längere Pässe und Lasttest mit 22 Figuren | Kamera und Übersicht bleiben lesbar, Leistungsziel für den Ausbau geprüft |
| 7 · 11 gegen 11 | Großfeld, vollständige Mannschaften, Regelumfang aus dem Konzept, Taktiken und Wechsel | Komplette Partien inklusive Standards, Wechsel und Abpfiff in beiden Browsern bestanden |
| 8 · Veröffentlichung | Anleitung, Ladeoptimierung, Rechteprüfung, Spieltests, Wiederherstellung und Freigabe | Frischer Browser lädt das Spiel per Link, die letzte stabile Version lässt sich wiederherstellen |

## Ursprüngliche Aufgaben für den Trainingsplatz
1. Leere Testszene in beiden Browsern messen und Ausgangswerte dokumentieren.
2. Platzmaß, Toröffnung, Ballgröße und Kamerabereich festlegen.
3. Laufen und Bremsen ohne Ball testen, anschließend kontrollierte Ballkontakte ergänzen.
4. Schussstärke, Pfostenabpraller, Torlinie und Reset getrennt prüfen.
5. Zehn Angriffe protokollieren und entscheiden, ob die Ballführung bereits einen zweiten Spieler verträgt.

## Umfang steuern
Wenn die Trainingsszene wenig Spaß macht, zuerst Antritt, Ballabstand und Kamera ändern. Wenn das 3 gegen 3 funktioniert, diese Version als eigenständig spielbaren Zwischenstand erhalten. Bei Leistungseinbrüchen vor dem Großfeld zunächst eine Szene ohne Publikum mit 22 Figuren messen. Erst nach bestandener Messung zusätzliche Stadiondetails planen.

Für eine erste Veröffentlichung können Wiederholungen, dynamisches Wetter, Kommentatoren, Ligen, Transfers, Mobilsteuerung und Onlinebetrieb entfallen. Sie bleiben mögliche Erweiterungen nach einem stabilen Einzelspiel.
