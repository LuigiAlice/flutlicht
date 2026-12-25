# Architektur

## Komponenten

| Datei | Verantwortung |
|---|---|
| `src/contracts.ts` | Gemeinsame Typen für Spieler, Ball, Eingaben, Regeln und Pokal |
| `src/data.ts` | Vereine, Spielfeldgrößen, Standardeinstellungen und Speicherung |
| `src/simulation.ts` | Fester 60-Hz-Schritt, Ballkontakte, Spielphasen, Standards und Wechsel |
| `src/tactics.ts` | Mannschaftspositionen, Pressing, Absicherung und Unterstützung |
| `src/stadium.ts` | Three.js-Szene, Figuren, Kamera, Stadion und Qualitätseinstellungen |
| `src/controls.ts` | Tastatur, Gamepad, Eingabepuffer und synthetischer Ton |
| `src/touch-controls.ts` | Mehrfinger-Eingaben, virtueller Stick und Touch-Tasten |
| `src/cup.ts` | Pokalbaum, lokale Speicherung und Elfmeterschießen |
| `src/league.ts` | Saisonspielplan, simulierte Ergebnisse, Tabelle und lokale Liga-Migration |
| `src/diagnostics.ts` | Bildzeitmessung, geführter Dauerlasttest und lokaler JSON-Export |
| `src/main.ts` | Oberfläche, Zustandswechsel, Zeitschleife und Ereignisse |
| `scripts/` | Entwicklungsserver, Build, Browserprüfung, Aufgabenverwaltung und Releaseprüfung |
| `tests/` | Deterministische Prüfungen der Simulation und des Pokals |

## Datenfluss

Der Eingabepuffer liefert pro Simulationsschritt eine Eingabe. Die Simulation aktualisiert den unabhängigen Ball und die Spieler. Ereignisse steuern Anzeigen und Ton. Die Darstellung liest den Spielstand und rendert ihn mit WebGL 2.

Die Spielphasen sind `playing`, `goal`, `restart`, `halftime` und `finished`. Pause ist ein separates Flag. Der Browser setzt bei Fokusverlust die Eingaben zurück und pausiert eine laufende Partie. Liga und Pokal sind getrennte lokale Spielstände. Die Liga verwendet stabile Vereinskennungen; der erste Saisonabschnitt läuft mit acht Teams, die Erweiterung auf 20 erhält bereits gespeicherte Ergebnisse.

Die Mannschaftsziele werden gemeinsam berechnet und kurz zwischengespeichert. Spielweise und Ballbesitz beeinflussen Breite, Tiefe, Pressing und Unterstützung. Wechsel ersetzen bei einer Unterbrechung einen Spieler durch eine neue Spielidentität. Ballannahme, Drall und Grätschen werden in der Simulation berechnet und in der Szene dargestellt.

## Erweiterungen

Neue Spielregeln werden zuerst in der Simulation und in Tests ergänzt. Die Oberfläche erhält nur die benötigten Zustandsinformationen. Neue Feldgrößen und Vereine stehen in `src/data.ts`.

Die Entwicklung lädt TypeScript über den lokalen Server als JavaScript. Der Produktionsbuild enthält übersetzte Module und statische Dateien. Die Third-Party-Laufzeit in `vendor/` wird unverändert ausgeliefert.

Das Releasearchiv enthält die Webfassung, das Quellprojekt und ein Prüfsummenverzeichnis. Die Wiederherstellungsprüfung baut die archivierte Quelle und vergleicht das Ergebnis mit der Webfassung.
