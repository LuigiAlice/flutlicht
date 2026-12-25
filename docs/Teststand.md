# Teststand

## Verbesserungsplan T12–T19 · 25. Dezember 2026

- `npm run verify` bestanden: TypeScript-Prüfung, 64 Tests, Build, Ladebudget und gültiges Aufgabenregister. Dazu gehören die 8-Team-Mini-Liga, 20-Team-Hin- und Rückrunde, deterministische Spielergebnisse, Ergebnismigration, getrennte Pokalablage und Torwiederholungseingaben.
- `npm run test:browser` mit Chrome bestanden. Geprüft wurden Spielmenü, Touch-Skalierung und Touch in Hoch- und Querformat, Pokal, direkte 20-Team-Saisonwahl, Mini-Liga-Wahl, Tabellenanzeige, Taktik, Wechsel und acht vollständig simulierte Partien. Der Dauerlasttest wurde gestartet, aber nicht als vollständiger 20-Minuten-Lauf gemessen.
- Die ersten acht Vereinsdaten bleiben für gespeicherte Pokale gleich. Alle 20 Vereine und 14 ausgewählte Spielernamen pro Club sind in `src/data.ts` erfasst. Quellen stehen in [LaLiga-Daten 2025/26](LaLiga-2025-26-Daten.md).
- Echte Handys und Tablets, die Bedienung durch drei neue Personen und Spielgefühl bleiben offen. Diese reale Handabnahme steht als T14 im Aufgabenregister.

## Review-Fixes · 25. Dezember 2026

- `npm run verify` bestanden: TypeScript-Prüfung, 48 automatisierte Tests, Build, Ladebudget und Aufgabenregister.
- Neue Simulationstests prüfen Torwartfang und Zweikampfverhalten am Strafraumrand, Abseits vor einem direkten Kopfball und den Abstoß nach Platzverweis des Torwarts.
- `npm run test:browser` mit Chrome bestanden. Der Test prüfte Steuerung, Touch in Hoch- und Querformat, Taktik, Wechsel, Pokal, acht simulierte Partien und den Dauerlaststart.

## 23. Dezember 2026

- `npm run verify` bestand mit strikter TypeScript-Prüfung, 33 automatisierten Tests, Build, Ladebudget und gültigem Aufgabenregister.
- Tests prüfen unter anderem Ballführung beim Laufen und Bremsen, zehn flache Schüsse, Pfosten und Latte, Doppelpass, abgefangenen Pass, Nachschuss, Standards, Abseits, Karten, Wechsel, Formationen und Pokalfortschritt.
- `SMOKE_BUILD=1 npm run test:browser` bestand mit Chrome. Geprüft wurden Menü, Tastenbelegung, Training, Pause, Taktik, Wechsel, Pokalstart, Dauerlaststart und acht beschleunigt simulierte Partien mit allen Feldgrößen.
- Safari wurde auf dem Mac visuell geöffnet. 3D-Ansicht, Trainingsstart, Bewegung, Schuss nach Ballführung und Pause wurden geprüft. Safari WebDriver meldete deaktivierte Fernsteuerung. Die Einstellung blieb unverändert.
- `npm run budget` meldete rund 0,23 MB gzip für 14 Dateien. Die Summe setzt serverseitige Kompression voraus.
- `npm run release:verify` stellte das lokale Archiv wieder her und erzeugte eine identische Webfassung.
- Chrome erkannte die M4-Hardwaregrafik. Ein kurzer Diagnoseprobelauf erzeugte einen ausdrücklich unvollständigen Bericht. Der anschließende Dauerlastlauf wurde auf Wunsch übersprungen.
- Die veröffentlichte [GitHub-Pages-Fassung](https://luigialice.github.io/flutlicht/) bestand den Chrome-Smoke-Test in einem frischen Profil. Geprüft wurden Steuerung, Taktik, Wechsel, Pokal und acht simulierte Partien.

## Automatische Spielerwahl

Sechs zusätzliche Tests prüfen Ballbesitz, Verteidigerwahl, Ballbahn, manuellen Wechsel, abgefangene Pässe und ausgeschlossene Spieler. `npm run verify` mit 39 Tests und `npm run test:browser` mit Chrome bestanden. Das Spielgefühl der automatischen Wechsel wurde noch nicht manuell abgenommen.

## Touch-Steuerung

Automatisierte Tests prüfen Stick, Mehrfingereingaben, Sprint, Abbruch und gespeicherte Einstellungen. Der Chrome-Smoke-Test prüft emulierte Touch-Eingaben im Hoch- und Querformat einschließlich Schuss und Pause. Eine Prüfung auf echten Handys und Tablets steht noch aus.

## Offene Abnahmen

- Zehn gespielte Angriffe je Browser sowie fünf vollständige gespielte Kleinfeldpartien je Browser. Kamera, Torwartreaktionen und freie Abpraller im Spiel beurteilen.
- Drei neue Testpersonen spielen ohne Erklärung. Beobachtungen zu Steuerung, Lesbarkeit und Spielabschluss dokumentieren.
- Flügelspiel, Standards, Karten, Wechsel und Formationsverhalten im vollständigen Spiel beurteilen.
- 20-Minuten-Lasttests für 3, 7 und 11 Spieler pro Team in Chrome und Safari auf dem Referenzgerät. Bildzeiten und Gerätezustand dokumentieren. Eine vollständige Messung auf dem MacBook Air M4 liegt noch nicht vor.
- Eine Rückkehr zu einer früheren Fassung auf dem Hosting wurde noch nicht erprobt. Die lokale Releaseprüfung ist unter [Release](Release.md) beschrieben.

## Geführter Dauerlasttest

Die lokale Adresse mit `?diagnostics=1` öffnen. Spielerzahl wählen und den 20-Minuten-Test starten. Die Seite im Vordergrund lassen. Der Test spielt mit KI-Mannschaften und startet nach einem Abpfiff die nächste Partie. Bei Fokusverlust oder Abbruch wird der Lauf als unterbrochen gespeichert. Nach Abschluss `Messung speichern` wählen. Der JSON-Bericht enthält Bildzeiten, Bildrate, Auflösung und Browserkennung. Speicherwerte werden nur erfasst, wenn der Browser sie bereitstellt.

Für jeden Lauf zusätzlich Version, Gerät, Browser, Auflösung, Temperatur und Beobachtungen festhalten. Ziel sind auf dem Referenzgerät höchstens 16,7 ms für 95 Prozent der Bilder. Für reduzierte Grafik gelten höchstens 33,3 ms als Ziel.

Für Chrome startet `npm run benchmark:chrome` drei aufeinanderfolgende 20-Minuten-Läufe in einem getrennten Browserprofil. Der Test prüft Hardwaregrafik und eine Zeichenfläche von 1600 × 900. Berichte landen in `artifacts/benchmarks/`. Chrome läuft dabei ohne sichtbares Fenster. Mit `npm run benchmark:chrome -- --probe` lässt sich die Grafik erkennen. Mit `--size=11` kann ein einzelner Lauf gewählt werden. Die Ergebnisse enthalten Browsermodus und Grafikangaben zur Einordnung. Safari wird über die geführte Messung geprüft.
