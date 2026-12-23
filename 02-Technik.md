# Technik und Produktion

## Arbeitsplatz und Veröffentlichung
Referenzgerät ist das vorhandene MacBook Air M4 mit 10 Grafikkernen, 16 GB gemeinsamem Speicher und bei der Bestandsaufnahme rund 97 GB freiem Speicherplatz. Für den Start ist kein Hardwarekauf eingeplant.

Vorgeschlagen ist der [PlayCanvas-Editor](https://developer.playcanvas.com/user-manual/editor/) für Szenen, JavaScript und Vorschau im Browser. Zunächst Desktop mit Safari und Chrome, WebGL 2 als Basis. Später weitere Browser und mobile Geräte getrennt prüfen. Vor einer Veröffentlichung Projektzugriff, Hostingkosten und Exportmöglichkeiten klären. Die erste Testfassung soll über einen Link erreichbar sein.

## Aufbau des Spiels
| Bereich | Verantwortung |
|---|---|
| Eingabe | Tastatur und Controller auf dieselben Spielaktionen abbilden, kurze Eingaben zwischen Bildern puffern |
| Simulation | Feste Zeitschritte von zunächst 1/60 Sekunde, Positionen, Geschwindigkeit, Kontakte und Ballbesitz |
| Spielleitung | Anstoß, laufendes Spiel, Aus, Tor, Neustart, Pause, Halbzeit und Ende eindeutig unterscheiden |
| Mannschaften | Rollen, Zielpositionen, Entscheidungen, Wechsel des kontrollierten Spielers |
| Darstellung | Zwischen Simulationsständen interpolieren, Kamera, Animation, Ton und Anzeigen synchronisieren |
| Daten | Spielerwerte, Feldgröße, Regeln und Schwierigkeitsstufen getrennt einstellbar halten |

Der Ball bleibt ein unabhängiger Körper. Dribbling besteht aus dosierten Berührungen. Geschwindigkeit, Bodenreibung, Sprungverhalten und später Drall getrennt abstimmen. Bei schnellen Schüssen den gesamten Weg zwischen zwei Positionen prüfen. Tor und Aus nur einmal pro Ereignis auslösen. Kontaktzeitpunkte in Animation und Simulation gemeinsam definieren.

## Mannschaftsintelligenz
Im 3 gegen 3 bietet sich der freie Feldspieler seitlich oder in der Tiefe an. Defensiv setzt der nähere Spieler den Gegner unter Druck, der zweite sichert das Zentrum. Der Keeper verkürzt den Winkel, entscheidet zwischen Fangen und Abwehren und eröffnet nach sicherem Fang das Spiel.

Für größere Teams leitet jede Mannschaft aus Ballposition und Spielphase eine verschobene Grundordnung ab. Zunächst 4-4-2 gegen 4-3-3 testen. Rollen reservieren Räume, damit mehrere Spieler nicht denselben Laufweg wählen. Taktische Entscheidungen seltener als Ballkontakte berechnen. Schwierigkeit über Reaktionszeit, Passwahl und Stellungsspiel verändern. Gleiche physikalische Grenzen für beide Teams.

## Grafik und Leistungsbudget
- Erst einfache Körper und Platzmarkierungen, dann ein gemeinsames Skelett mit Lauf-, Dreh-, Pass-, Schuss-, Zweikampf- und Torwartbewegungen. Fußrutschen und sichtbaren Kontakt am Ball prüfen.
- Eigene oder passend lizenzierte 3D-Modelle im GLB-Format, gemeinsame Materialien, kleine Texturen und vereinfachte Zuschauer. Herkunft, Lizenz, Bearbeitungen und erforderliche Namensnennung je Asset dokumentieren.
- Ziel bei 1600 × 900 interner Auflösung auf dem Referenzgerät sind 60 Bilder pro Sekunde. Für schwächere Geräte 30 als Untergrenze anstreben. Zuerst Schatten, Zuschauer und Auflösung reduzieren, dann erneut messen. Spiellogik unverändert lassen.
- Erste Partie mit höchstens 20 MB komprimierten Startdaten anstreben. Bei 20 Mbit/s rund acht Sekunden reine Übertragungszeit einplanen. Zusätzliche Arenen und Wiederholungen erst bei Bedarf laden.
- Einstellungen lokal speichern. Beim Fokusverlust die Einzelspielerpartie pausieren und gedrückte Tasten zurücksetzen. Audio nach der ersten Benutzereingabe aktivieren.

## Soloarbeit mit KI
Pro Arbeitsschritt eine konkrete Spielsituation, das gewünschte Verhalten und einen reproduzierbaren Test festhalten. KI kann später kleine Änderungen und Prüffälle ausarbeiten. Der Entwickler beurteilt Steuerung, Kamera und Fairness im Spiel. Nach jeder abgenommenen Etappe eine wiederherstellbare Projektversion inklusive Szenen und Assets sichern und das Wiederherstellen testen.

Online-Mehrspieler wäre ein eigener technischer Abschnitt mit verbindlichem Server-Spielstand, Latenzausgleich, Betriebskosten und Tests bei Verbindungsabbrüchen. Für das erste schnelle Spiel reicht lokale Simulation.
